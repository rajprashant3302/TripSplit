import { NextResponse } from "next/server";
import { z } from "zod";

import { isServerAiEnabled } from "@/lib/ai/config";
import {
  getFallbackStopSuggestion,
  stopSuggestionSchema,
  type StopSuggestion,
} from "@/lib/ai/stop-suggestions";

const requestSchema = z.object({
  stopName: z.string().trim().min(1, "stopName is required").max(80),
  prevStopName: z.string().trim().max(80).optional().nullable(),
  nextStopName: z.string().trim().max(80).optional().nullable(),
});

// Simple bounded in-memory LRU cache (keyed by stop + neighbors)
const MAX_CACHE_SIZE = 200;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const cache = new Map<string, { value: StopSuggestion; expiresAt: number }>();

function getCached(key: string): StopSuggestion | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    cache.delete(key);
    return null;
  }
  // Refresh LRU recency
  cache.delete(key);
  cache.set(key, hit);
  return hit.value;
}

function setCached(key: string, value: StopSuggestion) {
  if (cache.size >= MAX_CACHE_SIZE) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) cache.delete(oldestKey);
  }
  cache.set(key, { value, expiresAt: Date.now() + CACHE_TTL_MS });
}

// Per-IP sliding window rate limiter: max 15 requests per 60 seconds
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 15;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const timestamps = (ipHits.get(ip) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (timestamps.length >= RATE_MAX_REQUESTS) {
    ipHits.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  ipHits.set(ip, timestamps);
  return false;
}

const geminiPayloadSchema = z.object({
  travelTimeHint: z.string().min(1),
  placesToVisit: z.array(z.string().min(1)).length(3),
  localFoods: z.array(z.string().min(1)).length(3),
  tip: z.string().min(1),
});

async function queryGeminiSuggest(
  stopName: string,
  prevStopName?: string | null,
  nextStopName?: string | null
): Promise<StopSuggestion | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);

  const neighborContext = [
    prevStopName ? `Previous stop: ${prevStopName}` : null,
    nextStopName ? `Next stop: ${nextStopName}` : null,
  ]
    .filter(Boolean)
    .join(". ");

  const prompt = [
    `Give concise practical travel suggestions for stop "${stopName}".`,
    neighborContext,
    `Respond ONLY with valid JSON matching: {"travelTimeHint": string, "placesToVisit": [string, string, string], "localFoods": [string, string, string], "tip": string}.`,
    `Keep each item brief (under 12 words).`,
  ]
    .filter(Boolean)
    .join(" ");

  try {
    const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.0-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json",
        },
      }),
      signal: controller.signal,
    });

    if (!res.ok) return null;

    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsedJson = JSON.parse(rawText) as unknown;
    const validated = geminiPayloadSchema.safeParse(parsedJson);
    if (!validated.success) return null;

    return stopSuggestionSchema.parse({
      stopName,
      source: "gemini",
      ...validated.data,
    });
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function POST(request: Request) {
  if (!isServerAiEnabled()) {
    return NextResponse.json(
      { error: "AI suggestions are disabled by feature flag." },
      { status: 404 }
    );
  }

  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    request.headers.get("x-real-ip") ||
    "local";

  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many suggestion requests. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = requestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid request" },
        { status: 400 }
      );
    }

    const { stopName, prevStopName, nextStopName } = parsed.data;
    const cacheKey = `${stopName.toLowerCase()}|${(prevStopName ?? "").toLowerCase()}|${(
      nextStopName ?? ""
    ).toLowerCase()}`;

    const cached = getCached(cacheKey);
    if (cached) {
      return NextResponse.json(cached, { status: 200 });
    }

    const geminiResult = await queryGeminiSuggest(stopName, prevStopName, nextStopName);
    const finalResult =
      geminiResult ?? getFallbackStopSuggestion(stopName, prevStopName, nextStopName);

    setCached(cacheKey, finalResult);
    return NextResponse.json(finalResult, { status: 200 });
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload" }, { status: 400 });
  }
}
