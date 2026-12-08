import { NextResponse } from "next/server";

import { isAiFeaturesEnabled } from "@/lib/ai/config";
import { getSupabaseEnv, isSupabaseConfigured } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export async function GET() {
  const supabaseConfigured = isSupabaseConfigured();
  const aiEnabled = isAiFeaturesEnabled();

  if (!supabaseConfigured) {
    return NextResponse.json(
      {
        ok: false,
        status: "unconfigured",
        service: "tripsplit",
        timestamp: new Date().toISOString(),
        env: {
          supabaseConfigured: false,
          aiEnabled,
          geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        },
      },
      { status: 503 }
    );
  }

  try {
    const { url, anonKey } = getSupabaseEnv();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);

    let supabaseReachable = false;
    let authStatus: number | null = null;
    try {
      const res = await fetch(`${url}/auth/v1/health`, {
        method: "GET",
        headers: { apikey: anonKey },
        signal: controller.signal,
        cache: "no-store",
      });
      authStatus = res.status;
      supabaseReachable = res.ok;
    } finally {
      clearTimeout(timeout);
    }

    return NextResponse.json(
      {
        ok: supabaseReachable,
        status: supabaseReachable ? "healthy" : "degraded",
        service: "tripsplit",
        timestamp: new Date().toISOString(),
        env: {
          supabaseConfigured: true,
          aiEnabled,
          geminiKeyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        },
        checks: {
          supabaseReachable,
          supabaseAuthHttpStatus: authStatus,
        },
      },
      { status: supabaseReachable ? 200 : 503 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        status: "error",
        service: "tripsplit",
        timestamp: new Date().toISOString(),
        error: err instanceof Error ? err.message : "Health check failed",
      },
      { status: 503 }
    );
  }
}
