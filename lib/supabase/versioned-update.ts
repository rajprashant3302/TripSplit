import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";

export type VersionedTable = "stops" | "expenses";

export interface ConflictDetails<T = Record<string, unknown>> {
  table: VersionedTable;
  id: string;
  expectedVersion: number;
  mine: Record<string, unknown>;
  theirs: T | null;
}

export class ConflictError<T = Record<string, unknown>> extends Error {
  readonly details: ConflictDetails<T>;

  constructor(details: ConflictDetails<T>, message?: string) {
    super(
      message ??
        `Version conflict on ${details.table} (${details.id}): expected v${details.expectedVersion}.`
    );
    this.name = "ConflictError";
    this.details = details;
  }
}

/**
 * Performs an optimistic-locked UPDATE (`WHERE id = $id AND version = $version`)
 * incrementing `version` to `version + 1`.
 * When 0 rows match, fetches the latest row and throws a typed `ConflictError`
 * containing both `mine` (attempted patch) and `theirs` (latest server row).
 */
export async function updateWithVersion<TTable extends VersionedTable>(
  table: TTable,
  id: string,
  version: number,
  patch: Database["public"]["Tables"][TTable]["Update"]
): Promise<Database["public"]["Tables"][TTable]["Row"]> {
  const supabase = createClient();

  const updatePayload = {
    ...patch,
    version: version + 1,
    updated_at: new Date().toISOString(),
  };

  if (table === "stops") {
    const { data, error } = await supabase
      .from("stops")
      .update(updatePayload as Database["public"]["Tables"]["stops"]["Update"])
      .eq("id", id)
      .eq("version", version)
      .select("*")
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    if (!data) {
      const { data: latest } = await supabase.from("stops").select("*").eq("id", id).maybeSingle();
      throw new ConflictError({
        table: "stops",
        id,
        expectedVersion: version,
        mine: patch as Record<string, unknown>,
        theirs: (latest as Record<string, unknown> | null) ?? null,
      });
    }

    return data as Database["public"]["Tables"][TTable]["Row"];
  }

  const { data, error } = await supabase
    .from("expenses")
    .update(updatePayload as Database["public"]["Tables"]["expenses"]["Update"])
    .eq("id", id)
    .eq("version", version)
    .select("*")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    const { data: latest } = await supabase.from("expenses").select("*").eq("id", id).maybeSingle();
    throw new ConflictError({
      table: "expenses",
      id,
      expectedVersion: version,
      mine: patch as Record<string, unknown>,
      theirs: (latest as Record<string, unknown> | null) ?? null,
    });
  }

  return data as Database["public"]["Tables"][TTable]["Row"];
}
