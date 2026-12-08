import { NextResponse } from "next/server";

export interface RateLimitConfig {
  /** Namespace isolates counters across distinct endpoints cleanly. */
  namespace: string;
  key: string;
  windowMs: number;
  maxRequests: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const MAX_BUCKET_ENTRIES = 5_000;
const buckets = new Map<string, number[]>();

function pruneOldestIfNeeded() {
  if (buckets.size < MAX_BUCKET_ENTRIES) return;
  const oldestKey = buckets.keys().next().value;
  if (oldestKey !== undefined) {
    buckets.delete(oldestKey);
  }
}

/**
 * Resolves a best-effort client identifier from proxy headers without trusting
 * user-supplied payloads so rate-limit keys stay independent of request bodies.
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "local";
}

/**
 * Enforces an in-memory sliding-window rate limit per namespace + client key.
 * Bounded at MAX_BUCKET_ENTRIES to prevent unbounded memory growth under flood traffic.
 */
export function checkRateLimit(config: RateLimitConfig, now = Date.now()): RateLimitResult {
  const bucketKey = `${config.namespace}:${config.key}`;
  const recent = (buckets.get(bucketKey) ?? []).filter((ts) => now - ts < config.windowMs);

  if (recent.length >= config.maxRequests) {
    const oldest = recent[0] ?? now;
    const retryAfterMs = Math.max(1_000, config.windowMs - (now - oldest));
    buckets.set(bucketKey, recent);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  recent.push(now);
  pruneOldestIfNeeded();
  buckets.set(bucketKey, recent);

  return {
    allowed: true,
    remaining: Math.max(0, config.maxRequests - recent.length),
    retryAfterSeconds: 0,
  };
}

/** Builds a standardized HTTP 429 response with Retry-After and remaining count headers. */
export function rateLimitResponse(message: string, retryAfterSeconds: number): NextResponse {
  return NextResponse.json(
    { error: message },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSeconds),
        "X-RateLimit-Remaining": "0",
      },
    }
  );
}

/** Clears rate-limit state for deterministic unit testing. */
export function resetRateLimitBuckets(namespace?: string): void {
  if (!namespace) {
    buckets.clear();
    return;
  }
  const prefix = `${namespace}:`;
  for (const key of buckets.keys()) {
    if (key.startsWith(prefix)) {
      buckets.delete(key);
    }
  }
}
