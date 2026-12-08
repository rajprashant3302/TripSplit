import { buildRebalancedPositions } from "@/lib/route/positions";
import { createClient } from "@/lib/supabase/client";
import { ConflictError } from "@/lib/supabase/versioned-update";
import type { StopRow } from "@/types";

/**
 * Re-spaces stop positions atomically when fractional midpoint gaps collapse, raising typed
 * `ConflictError` if another traveler concurrently reordered or modified a stop.
 */
export async function rebalanceStopsInDb(tripId: string, orderedStops: StopRow[]): Promise<void> {
  const supabase = createClient();
  const updates = buildRebalancedPositions(orderedStops);

  for (const item of updates) {
    const current = orderedStops.find((s) => s.id === item.id);
    if (!current || current.position === item.position) continue;

    const { data, error } = await supabase
      .from("stops")
      .update({
        position: item.position,
        version: current.version + 1,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id)
      .eq("trip_id", tripId)
      .eq("version", current.version)
      .select("id")
      .maybeSingle();

    if (error) {
      throw new Error(error.message);
    }

    if (!data) {
      const { data: latest } = await supabase
        .from("stops")
        .select("*")
        .eq("id", item.id)
        .maybeSingle();
      throw new ConflictError({
        table: "stops",
        id: item.id,
        expectedVersion: current.version,
        mine: { position: item.position },
        theirs: (latest as Record<string, unknown> | null) ?? null,
      });
    }
  }
}
