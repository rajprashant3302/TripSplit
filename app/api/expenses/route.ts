import { NextResponse } from "next/server";
import { z } from "zod";

import {
  buildShares,
  type Expense as EngineExpense,
  type Member as EngineMember,
} from "@/lib/engine";
import type { Json } from "@/lib/supabase/database.types";
import { checkRateLimit, getClientIp, rateLimitResponse, sanitizeText } from "@/lib/security";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const EXPENSES_RATE_WINDOW_MS = 60_000;
const EXPENSES_RATE_MAX_REQUESTS = 60;

async function parseJsonSafely(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function enforceExpenseRateLimit(request: Request): NextResponse | null {
  const limit = checkRateLimit({
    namespace: "expenses-write",
    key: getClientIp(request),
    windowMs: EXPENSES_RATE_WINDOW_MS,
    maxRequests: EXPENSES_RATE_MAX_REQUESTS,
  });
  if (limit.allowed) return null;
  return rateLimitResponse(
    "Too many expense write requests. Please slow down.",
    limit.retryAfterSeconds
  );
}

const categorySchema = z.enum(["stay", "food", "transport", "activities", "shopping", "other"]);
const splitTypeSchema = z.enum(["equal", "exact"]);
const kindSchema = z.enum(["actual", "planned"]);

const clientShareSchema = z.object({
  member_id: z.string().uuid(),
  share_minor: z.number().int().nonnegative(),
  forced: z.boolean().optional(),
});

const upsertExpenseSchema = z.object({
  id: z.string().uuid(),
  trip_id: z.string().uuid(),
  title: z
    .string()
    .trim()
    .transform(sanitizeText)
    .pipe(z.string().min(1, "Title is required").max(120)),
  amount_minor: z
    .number()
    .int()
    .positive("Amount must be greater than 0")
    .max(1_000_000_000, "Amount exceeds maximum supported limit"),
  category: categorySchema,
  spent_at: z.string().datetime({ offset: true }),
  paid_by: z.string().uuid(),
  split_type: splitTypeSchema,
  kind: kindSchema,
  participants: z.array(z.string().uuid()).min(1, "Select at least one person").max(100),
  exact: z.record(z.string().uuid(), z.number().int().nonnegative().max(1_000_000_000)).optional(),
  forced: z.array(z.string().uuid()).max(100).optional(),
  client_shares: z.array(clientShareSchema).max(100).optional(),
  expected_version: z.number().int().positive().optional(),
});

const deleteExpenseSchema = z.object({
  id: z.string().uuid(),
  expected_version: z.number().int().positive(),
});

async function computeAndVerifyShares(
  supabase: Awaited<ReturnType<typeof createServerSupabaseClient>>,
  payload: z.infer<typeof upsertExpenseSchema>,
  userId: string
) {
  const [tripRes, membersRes] = await Promise.all([
    supabase.from("trips").select("id, status, timezone").eq("id", payload.trip_id).single(),
    supabase.from("members").select("*").eq("trip_id", payload.trip_id),
  ]);

  if (tripRes.error || !tripRes.data) {
    return { ok: false as const, status: 404, error: "Trip not found or access denied" };
  }

  if (tripRes.data.status === "closed") {
    return { ok: false as const, status: 403, error: "Trip is closed; expenses are locked" };
  }

  const dbMembers = membersRes.data ?? [];
  const actorMember = dbMembers.find((m) => m.user_id === userId);
  if (!actorMember) {
    return { ok: false as const, status: 403, error: "Only trip members can record expenses" };
  }

  const actorIsAdmin = actorMember.role === "admin";

  const engineMembers: EngineMember[] = dbMembers.map((m) => ({
    id: m.id,
    name: m.name,
    joinedAt: m.joined_at,
    leftAt: m.left_at,
    role: m.role,
  }));

  const engineExpense: EngineExpense = {
    id: payload.id,
    amountMinor: payload.amount_minor,
    spentAt: payload.spent_at,
    paidBy: payload.paid_by,
    splitType: payload.split_type,
    kind: payload.kind,
    participants: payload.participants,
    exact: payload.exact,
    forced: payload.forced,
    category: payload.category,
  };

  const sharesResult = buildShares(
    engineExpense,
    engineMembers,
    actorIsAdmin,
    tripRes.data.timezone || "Asia/Kolkata"
  );

  if (!sharesResult.ok) {
    const status = sharesResult.error.code === "INELIGIBLE_MEMBER" ? 403 : 400;
    return { ok: false as const, status, error: sharesResult.error.message };
  }

  // Reject any mismatch between client-computed shares and server engine shares
  if (payload.client_shares) {
    const serverByMember = new Map(
      sharesResult.value.map((s) => [s.memberId, { amount: s.amountMinor, forced: s.forced }])
    );
    const clientByMember = new Map(
      payload.client_shares.map((s) => [
        s.member_id,
        { amount: s.share_minor, forced: Boolean(s.forced) },
      ])
    );

    if (serverByMember.size !== clientByMember.size) {
      return {
        ok: false as const,
        status: 400,
        error: "Share count mismatch with deterministic engine",
      };
    }

    for (const [memberId, srv] of serverByMember.entries()) {
      const cli = clientByMember.get(memberId);
      if (!cli || cli.amount !== srv.amount || cli.forced !== srv.forced) {
        return {
          ok: false as const,
          status: 400,
          error: `Client shares mismatch server computation for member ${memberId}`,
        };
      }
    }
  }

  const rpcShares = sharesResult.value.map((s) => ({
    member_id: s.memberId,
    share_minor: s.amountMinor,
    forced: s.forced,
  }));

  return { ok: true as const, rpcShares };
}

function isPermissionOrClosedError(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("closed") ||
    lower.includes("not a member") ||
    lower.includes("only trip admins") ||
    lower.includes("permission denied") ||
    lower.includes("row-level security")
  );
}

export async function POST(request: Request) {
  const limited = enforceExpenseRateLimit(request);
  if (limited) return limited;

  try {
    const body = await parseJsonSafely(request);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }
    const parsed = upsertExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid expense payload" },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const verified = await computeAndVerifyShares(supabase, parsed.data, user.id);
    if (!verified.ok) {
      return NextResponse.json({ error: verified.error }, { status: verified.status });
    }

    const { data, error } = await supabase.rpc("create_expense_with_shares", {
      p_id: parsed.data.id,
      p_trip_id: parsed.data.trip_id,
      p_title: parsed.data.title,
      p_amount_minor: parsed.data.amount_minor,
      p_category: parsed.data.category,
      p_spent_at: parsed.data.spent_at,
      p_paid_by: parsed.data.paid_by,
      p_split_type: parsed.data.split_type,
      p_kind: parsed.data.kind,
      p_shares: verified.rpcShares as unknown as Json,
    });

    if (error) {
      return NextResponse.json(
        { error: error.message },
        { status: isPermissionOrClosedError(error.message) ? 403 : 400 }
      );
    }

    return NextResponse.json({ expense: data, shares: verified.rpcShares }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save expense" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  const limited = enforceExpenseRateLimit(request);
  if (limited) return limited;

  try {
    const body = await parseJsonSafely(request);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }
    const parsed = upsertExpenseSchema.safeParse(body);
    if (!parsed.success || parsed.data.expected_version === undefined) {
      return NextResponse.json(
        {
          error: !parsed.success
            ? (parsed.error.issues[0]?.message ?? "Invalid expense update payload")
            : "expected_version is required for edits",
        },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const verified = await computeAndVerifyShares(supabase, parsed.data, user.id);
    if (!verified.ok) {
      return NextResponse.json({ error: verified.error }, { status: verified.status });
    }

    const { data, error } = await supabase.rpc("update_expense_with_shares", {
      p_id: parsed.data.id,
      p_expected_version: parsed.data.expected_version,
      p_title: parsed.data.title,
      p_amount_minor: parsed.data.amount_minor,
      p_category: parsed.data.category,
      p_spent_at: parsed.data.spent_at,
      p_paid_by: parsed.data.paid_by,
      p_split_type: parsed.data.split_type,
      p_kind: parsed.data.kind,
      p_shares: verified.rpcShares as unknown as Json,
    });

    if (error) {
      if (error.message.includes("VERSION_CONFLICT")) {
        const { data: latest } = await supabase
          .from("expenses")
          .select("*, expense_shares(*)")
          .eq("id", parsed.data.id)
          .maybeSingle();
        return NextResponse.json({ error: error.message, latest: latest ?? null }, { status: 409 });
      }
      return NextResponse.json(
        { error: error.message },
        { status: isPermissionOrClosedError(error.message) ? 403 : 400 }
      );
    }

    return NextResponse.json({ expense: data, shares: verified.rpcShares }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to update expense" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: Request) {
  const limited = enforceExpenseRateLimit(request);
  if (limited) return limited;

  try {
    const body = await parseJsonSafely(request);
    if (body === null) {
      return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
    }
    const parsed = deleteExpenseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid delete payload" },
        { status: 400 }
      );
    }

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { error } = await supabase.rpc("soft_delete_expense", {
      p_id: parsed.data.id,
      p_expected_version: parsed.data.expected_version,
    });

    if (error) {
      if (error.message.includes("VERSION_CONFLICT")) {
        const { data: latest } = await supabase
          .from("expenses")
          .select("*, expense_shares(*)")
          .eq("id", parsed.data.id)
          .maybeSingle();
        return NextResponse.json({ error: error.message, latest: latest ?? null }, { status: 409 });
      }
      return NextResponse.json(
        { error: error.message },
        { status: isPermissionOrClosedError(error.message) ? 403 : 400 }
      );
    }

    return NextResponse.json({ deleted: true }, { status: 200 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to delete expense" },
      { status: 500 }
    );
  }
}
