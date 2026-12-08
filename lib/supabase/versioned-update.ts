/**
 * @module lib/supabase/versioned-update
 *
 * Architecture: Optimistic concurrency control (OCC) for shared collaborative records.
 * Every mutable record (`stops`, `expenses`) carries a monotonic `version` integer.
 * Writes execute an atomic compare-and-swap (`WHERE id = $id AND version = $version`,
 * advancing `version` to `version + 1`). When zero rows match—meaning a peer committed
 * or deleted the row in the meantime—we fetch the latest authoritative row and raise
 * a typed `ConflictError` carrying `{ mine, theirs }` so the UI can display a diff
 * dialog instead of silently clobbering peer edits ("Last-Write-Wins" avoided).
 */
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

async function performVersionedRowUpdate<TTable extends VersionedTable>(
  table: TTable,
  id: string,
  version: number,
  payload: Record<string, unknown>
): Promise<{ data: Database["public"]["Tables"][TTable]["Row"] | null }> {
  const supabase = createClient();
  // Supabase's strongly typed `.from(union)` cannot unify table Update types cleanly,
  // so we dispatch the strongly typed table call while sharing error & conflict handling.
  const query =
    table === "stops"
      ? supabase
          .from("stops")
          .update(payload as Database["public"]["Tables"]["stops"]["Update"])
          .eq("id", id)
          .eq("version", version)
          .select("*")
          .maybeSingle()
      : supabase
          .from("expenses")
          .update(payload as Database["public"]["Tables"]["expenses"]["Update"])
          .eq("id", id)
          .eq("version", version)
          .select("*")
          .maybeSingle();

  const { data, error } = await query;
  if (error) {
    throw new Error(error.message);
  }
  return { data: data as Database["public"]["Tables"][TTable]["Row"] | null };
}

async function fetchLatestVersionedRow<TTable extends VersionedTable>(
  table: TTable,
  id: string
): Promise<Record<string, unknown> | null> {
  const supabase = createClient();
  const query =
    table === "stops"
      ? supabase.from("stops").select("*").eq("id", id).maybeSingle()
      : supabase.from("expenses").select("*").eq("id", id).maybeSingle();
  const { data } = await query;
  return (data as Record<string, unknown> | null) ?? null;
}

/**
 * Updates a versioned row atomically (`WHERE id = $id AND version = $version`) or throws a
 * typed `ConflictError` containing both the caller's patch and the server's latest state.
 */
export async function updateWithVersion<TTable extends VersionedTable>(
  table: TTable,
  id: string,
  version: number,
  patch: Database["public"]["Tables"][TTable]["Update"]
): Promise<Database["public"]["Tables"][TTable]["Row"]> {
  const updatePayload = {
    ...patch,
    version: version + 1,
    updated_at: new Date().toISOString(),
  };

  const { data } = await performVersionedRowUpdate(table, id, version, updatePayload);

  if (!data) {
    const latest = await fetchLatestVersionedRow(table, id);
    throw new ConflictError({
      table,
      id,
      expectedVersion: version,
      mine: patch as Record<string, unknown>,
      theirs: latest,
    });
  }

  return data;
}
