#!/usr/bin/env node
/**
 * TripSplit Demo Seed / Reset Helper
 *
 * Provisions or resets a fresh private copy of "Rajasthan Trip" (Day 1-6) and
 * "Cycle Test" (circular debt A->B->C->A = 0 transfers) by authenticating
 * anonymously as Aman and calling the `seed_demo_trips` Supabase RPC.
 *
 * Usage:
 *   npm run demo:seed
 *   npm run demo:reset
 */

import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

async function main() {
  const cwd = process.cwd();
  loadEnvFile(path.join(cwd, ".env.local"));
  loadEnvFile(path.join(cwd, ".env"));

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !anonKey) {
    console.error(
      "Missing NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env or .env.local"
    );
    process.exit(1);
  }

  const reset = process.argv.includes("--reset");
  const supabase = createClient(url, anonKey);

  const startedAt = Date.now();
  const { data: authData, error: authError } = await supabase.auth.signInAnonymously({
    options: { data: { display_name: "Aman" } },
  });

  if (authError || !authData.user) {
    console.error("Failed to create anonymous demo user:", authError?.message || "Unknown error");
    process.exit(1);
  }

  const { data, error } = await supabase.rpc("seed_demo_trips", { p_reset: reset });
  if (error) {
    console.error("Failed to run seed_demo_trips RPC:", error.message);
    process.exit(1);
  }

  const elapsedMs = Date.now() - startedAt;
  console.log(
    JSON.stringify(
      {
        ok: true,
        reset,
        elapsedMs,
        userId: authData.user.id,
        ...data,
        appUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/trip/${data?.rajasthan_trip_id}`,
      },
      null,
      2
    )
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
