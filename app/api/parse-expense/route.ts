import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { isServerAiEnabled } from "@/lib/ai/config";
import { parseNaturalExpense, type ParsedNaturalExpense } from "@/lib/ai/nlp-expense-parser";
import { parseRupeesToPaise } from "@/lib/expenses/amount";

const requestSchema = z.object({
  text: z.string().trim().min(2).max(240),
  members: z
    .array(
      z.object({
        id: z.string().min(1).max(80),
        name: z.string().trim().min(1).max(80),
      })
    )
    .max(50),
  eligibleIds: z.array(z.string().min(1).max(80)).max(50).optional(),
});

const llmExpenseSchema = z.object({
  title: z.string().trim().min(1).max(80).nullable(),
  amountRupees: z.number().positive().max(10_000_000).nullable(),
  category: z.enum(["stay", "food", "transport", "activities", "shopping", "other"]).nullable(),
  paidByMemberId: z.string().nullable(),
  participantIds: z.array(z.string()).nullable(),
});

const GEMINI_TIMEOUT_MS = 6_000;
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 20;

const rateBucket = new Map<string, { count: number; resetAt: number }>();

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") ?? "local";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateBucket.get(ip);
  if (!entry || entry.resetAt <= now) {
    rateBucket.set(ip, { count: 1, resetAt: now + RATE_WINDOW_MS });
    return false;
  }
  if (entry.count >= RATE_MAX_REQUESTS) return true;
  entry.count += 1;
  return false;
}

async function enhanceWithGemini(
  text: string,
  members: Array<{ id: string; name: string }>
): Promise<z.infer<typeof llmExpenseSchema> | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const memberRoster = members.map((m) => `${m.id}: ${m.name}`).join(", ");
  const prompt = [
    "Extract expense fields for an Indian group trip tracker.",
    `Input text: "${text}"`,
    `Members (id: name): ${memberRoster || "none"}`,
    "Return ONLY valid JSON with exact keys:",
    '- "title": short clean description string or null',
    '- "amountRupees": number in INR (e.g. 2400 or 450.5) or null',
    '- "category": one of "stay" | "food" | "transport" | "activities" | "shopping" | "other" or null',
    '- "paidByMemberId": matching member id from list or null',
    '- "participantIds": array of matching member ids included in split, or null if unclear',
  ].join("\n");

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
            maxOutputTokens: 256,
          },
        }),
      }
    );
    if (!res.ok) return null;

    const payload = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsedJson = JSON.parse(rawText);
    const validated = llmExpenseSchema.safeParse(parsedJson);
    return validated.success ? validated.data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: NextRequest) {
  if (!isServerAiEnabled()) {
    return NextResponse.json({ error: "AI features are disabled." }, { status: 404 });
  }

  const ip = getClientIp(request);
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many parse requests. Please wait a minute." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsedReq = requestSchema.safeParse(body);
  if (!parsedReq.success) {
    return NextResponse.json(
      { error: "Please enter a natural-language expense description." },
      { status: 400 }
    );
  }

  const { text, members, eligibleIds } = parsedReq.data;
  const regexResult = parseNaturalExpense(text, members, eligibleIds);

  // Use deterministic parser first; only invoke LLM if GEMINI_API_KEY is present
  // and at least one key field wasn't confidently parsed.
  const needsEnhancement =
    regexResult.amountMinor === null ||
    regexResult.paidByMemberId === null ||
    regexResult.participantIds === null ||
    regexResult.category === null;

  if (!needsEnhancement || !process.env.GEMINI_API_KEY?.trim()) {
    return NextResponse.json(regexResult);
  }

  const llm = await enhanceWithGemini(text, members);
  if (!llm) {
    return NextResponse.json(regexResult);
  }

  const memberSet = new Set(members.map((m) => m.id));
  const llmAmountMinor =
    llm.amountRupees !== null ? parseRupeesToPaise(llm.amountRupees.toFixed(2)) : null;

  const mergedParticipantIds =
    regexResult.participantIds ??
    (llm.participantIds ? llm.participantIds.filter((id) => memberSet.has(id)) : null);

  const merged: ParsedNaturalExpense = {
    title: regexResult.title ?? llm.title,
    amountMinor: regexResult.amountMinor ?? llmAmountMinor,
    category: regexResult.category ?? llm.category,
    paidByMemberId:
      regexResult.paidByMemberId ??
      (llm.paidByMemberId && memberSet.has(llm.paidByMemberId) ? llm.paidByMemberId : null),
    participantIds:
      mergedParticipantIds && mergedParticipantIds.length > 0 ? mergedParticipantIds : null,
    splitAll: regexResult.splitAll,
    confidence: "ai",
    matchedNotes: regexResult.matchedNotes,
  };

  return NextResponse.json(merged);
}
