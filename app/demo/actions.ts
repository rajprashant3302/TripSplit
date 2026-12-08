"use server";

import { z } from "zod";

import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const createDemoOptionsSchema = z
  .object({
    reset: z.boolean().optional(),
  })
  .optional();

export interface CreateDemoTripResult {
  rajasthanTripId: string;
  cycleTripId: string;
  created: boolean;
}

/**
 * Server action that provisions (or resets) a private, idempotent copy of the
 * "Rajasthan Trip" and "Cycle Test" demo workspaces for the current visitor as Aman (admin).
 */
export async function createDemoTrip(options?: { reset?: boolean }): Promise<CreateDemoTripResult> {
  const parsedOptions = createDemoOptionsSchema.safeParse(options);
  if (!parsedOptions.success) {
    throw new Error("Invalid demo provisioning parameters.");
  }
  const reset = Boolean(parsedOptions.data?.reset);

  if (!isSupabaseConfigured()) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const supabase = await createServerSupabaseClient();

  let {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    const { data: anonData, error: anonError } = await supabase.auth.signInAnonymously({
      options: {
        data: {
          display_name: "Aman",
        },
      },
    });
    if (anonError || !anonData.user) {
      throw new Error(
        anonError?.message ??
          "Could not start a guest session for the demo (enable Anonymous Auth in Supabase)."
      );
    }
    user = anonData.user;
  }

  const { data, error } = await supabase.rpc("seed_demo_trips", {
    p_reset: reset,
  });

  if (error) {
    if (error.message.toLowerCase().includes("seed_demo_trips")) {
      throw new Error(
        "Database function seed_demo_trips is missing. Run supabase/migrations/009_demo_trips_rpc.sql and 010_demo_all_possibilities.sql in Supabase SQL Editor."
      );
    }
    throw new Error(error.message);
  }

  const payload = data as {
    rajasthan_trip_id?: string;
    cycle_trip_id?: string;
    created?: boolean;
  } | null;

  if (!payload?.rajasthan_trip_id || !payload?.cycle_trip_id) {
    throw new Error("Demo seed RPC did not return trip IDs.");
  }

  return {
    rajasthanTripId: payload.rajasthan_trip_id,
    cycleTripId: payload.cycle_trip_id,
    created: Boolean(payload.created),
  };
}
