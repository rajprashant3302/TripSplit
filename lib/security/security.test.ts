import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterEach, describe, expect, it } from "vitest";

import {
  checkRateLimit,
  escapeHtml,
  getClientIp,
  rateLimitResponse,
  resetRateLimitBuckets,
  safeExternalHref,
  sanitizeText,
  serializeSafeJsonLd,
} from "./index";

describe("Security utilities and HTTP headers", () => {
  afterEach(() => {
    resetRateLimitBuckets();
  });

  it("enforces sliding-window rate limits per namespace and key", () => {
    for (let i = 0; i < 3; i++) {
      const res = checkRateLimit(
        { namespace: "test-ns", key: "192.0.2.1", windowMs: 10_000, maxRequests: 3 },
        1000 + i
      );
      expect(res.allowed).toBe(true);
    }

    const blocked = checkRateLimit(
      { namespace: "test-ns", key: "192.0.2.1", windowMs: 10_000, maxRequests: 3 },
      2000
    );
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);

    // Different namespace or IP remains unblocked
    expect(
      checkRateLimit(
        { namespace: "other-ns", key: "192.0.2.1", windowMs: 10_000, maxRequests: 3 },
        2000
      ).allowed
    ).toBe(true);
  });

  it("extracts client IP and builds HTTP 429 response with Retry-After", async () => {
    const req = new Request("http://localhost:3000/api/expenses", {
      headers: { "x-forwarded-for": "203.0.113.5, 10.0.0.1" },
    });
    expect(getClientIp(req)).toBe("203.0.113.5");

    const res = rateLimitResponse("Too many requests", 12);
    expect(res.status).toBe(429);
    expect(res.headers.get("Retry-After")).toBe("12");
    expect(res.headers.get("X-RateLimit-Remaining")).toBe("0");
    await expect(res.json()).resolves.toEqual({ error: "Too many requests" });
  });

  it("escapes HTML, strips control characters, hardens JSON-LD, and validates external URLs", () => {
    expect(escapeHtml(`<img src="x" onerror='alert(\`1\`)'>`)).toBe(
      "&lt;img src=&quot;x&quot; onerror=&#39;alert(&#96;1&#96;)&#39;&gt;"
    );

    expect(sanitizeText("  Dinner\u0000 at Hawa Mahal\u0007  ")).toBe("Dinner at Hawa Mahal");

    const jsonLd = serializeSafeJsonLd({ name: "</script><script>alert(1)</script>" });
    expect(jsonLd).not.toContain("<");
    expect(jsonLd).toContain("\\u003c/script\\u003e");

    expect(safeExternalHref("upi://pay?pa=aman@upi&am=100.00", ["upi:"])).toBe(
      "upi://pay?pa=aman@upi&am=100.00"
    );
    expect(safeExternalHref("javascript:alert(1)", ["upi:", "https:"])).toBe("#");
    expect(safeExternalHref("data:text/html,<script>alert(1)</script>", ["https:"])).toBe("#");
  });

  it("exposes CSP (with frame-ancestors), X-Content-Type-Options, Referrer-Policy, and Permissions-Policy in next.config", async () => {
    const configUrl = pathToFileURL(path.resolve(process.cwd(), "next.config.mjs")).href;
    const mod = (await import(/* @vite-ignore */ configUrl)) as {
      default: {
        headers: () => Promise<
          Array<{ source: string; headers: Array<{ key: string; value: string }> }>
        >;
      };
    };
    const rules = await mod.default.headers();
    expect(rules.length).toBeGreaterThanOrEqual(1);
    const headerMap = new Map(rules[0]?.headers.map((h) => [h.key, h.value]) ?? []);

    const csp = headerMap.get("Content-Security-Policy") ?? "";
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(headerMap.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headerMap.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headerMap.get("Permissions-Policy")).toContain("camera=()");
    expect(headerMap.get("X-Frame-Options")).toBe("DENY");
  });
});
