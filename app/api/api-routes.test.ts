import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as healthGET } from "./health/route";
import { POST as parsePOST } from "./parse-expense/route";
import { POST as suggestPOST } from "./suggest/route";

describe("API routes (health, parse-expense, suggest)", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.unstubAllGlobals();
  });

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  it("GET /api/health returns 503 unconfigured when env is missing, and 200 healthy when Supabase responds OK", async () => {
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    const unconfigured = await healthGET();
    expect(unconfigured.status).toBe(503);

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key-123";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200 }));

    const healthy = await healthGET();
    expect(healthy.status).toBe(200);
    const json = (await healthy.json()) as { ok: boolean; status: string };
    expect(json.ok).toBe(true);
    expect(json.status).toBe("healthy");

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("connect ECONNREFUSED")));
    const errorRes = await healthGET();
    expect(errorRes.status).toBe(503);
  });

  it("POST /api/parse-expense returns 404 when AI is disabled, 400 on invalid input, and 200 parsed offline when enabled", async () => {
    delete process.env.ENABLE_AI;
    delete process.env.NEXT_PUBLIC_ENABLE_AI;
    const disabledReq = new NextRequest("http://localhost:3000/api/parse-expense", {
      method: "POST",
      body: JSON.stringify({ text: "Dinner 1200", members: [] }),
    });
    expect((await parsePOST(disabledReq)).status).toBe(404);

    process.env.ENABLE_AI = "true";
    const badReq = new NextRequest("http://localhost:3000/api/parse-expense", {
      method: "POST",
      body: JSON.stringify({ text: "x", members: [] }),
    });
    expect((await parsePOST(badReq)).status).toBe(400);

    const req = new NextRequest("http://localhost:3000/api/parse-expense", {
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.1" },
      body: JSON.stringify({
        text: "Dinner 1200 paid by Aman",
        members: [{ id: "m1", name: "Aman" }],
      }),
    });
    const res = await parsePOST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { amountMinor: number };
    expect(body.amountMinor).toBe(120000);
  });

  it("POST /api/suggest returns 404 when AI is disabled, 400 on missing stopName, and 200 static fallback for Jaipur", async () => {
    delete process.env.ENABLE_AI;
    delete process.env.NEXT_PUBLIC_ENABLE_AI;
    const disabledReq = new Request("http://localhost:3000/api/suggest", {
      method: "POST",
      body: JSON.stringify({ stopName: "Jaipur" }),
    });
    expect((await suggestPOST(disabledReq)).status).toBe(404);

    process.env.ENABLE_AI = "true";
    const badReq = new Request("http://localhost:3000/api/suggest", {
      method: "POST",
      body: JSON.stringify({ stopName: "" }),
    });
    expect((await suggestPOST(badReq)).status).toBe(400);

    const req = new Request("http://localhost:3000/api/suggest", {
      method: "POST",
      headers: { "x-real-ip": "10.0.0.2" },
      body: JSON.stringify({ stopName: "Jaipur", prevStopName: "Delhi", nextStopName: "Ajmer" }),
    });
    const res = await suggestPOST(req);
    expect(res.status).toBe(200);
    const body = (await res.json()) as { placesToVisit: string[] };
    expect(body.placesToVisit.length).toBe(3);
  });

  it("POST /api/parse-expense and /api/suggest enhance via Gemini when GEMINI_API_KEY is configured", async () => {
    process.env.ENABLE_AI = "true";
    process.env.GEMINI_API_KEY = "test-gemini-key";

    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (String(url).includes("generativelanguage.googleapis.com")) {
          return {
            ok: true,
            json: async () => ({
              candidates: [
                {
                  content: {
                    parts: [
                      {
                        text: JSON.stringify({
                          title: "Chai & Snacks",
                          amountRupees: 250,
                          category: "food",
                          paidByMemberId: "m1",
                          participantIds: ["m1"],
                          stopName: "Pushkar",
                          source: "gemini",
                          travelTimeHint: "Short drive from Ajmer.",
                          placesToVisit: ["Pushkar Lake", "Brahma Temple", "Savitri Hill"],
                          localFoods: ["Malpua", "Kachori", "Falafel"],
                          tip: "Visit sunset point.",
                        }),
                      },
                    ],
                  },
                },
              ],
            }),
          };
        }
        return { ok: false, status: 500 };
      })
    );

    const parseReq = new NextRequest("http://localhost:3000/api/parse-expense", {
      method: "POST",
      headers: { "x-forwarded-for": "10.0.0.99" },
      body: JSON.stringify({
        text: "tea snacks at highway dhaba",
        members: [{ id: "m1", name: "Aman" }],
      }),
    });
    const parsedRes = await parsePOST(parseReq);
    expect(parsedRes.status).toBe(200);
    const parsedJson = (await parsedRes.json()) as { confidence: string };
    expect(parsedJson.confidence).toBe("ai");

    const suggestReq = new Request("http://localhost:3000/api/suggest", {
      method: "POST",
      headers: { "x-real-ip": "10.0.0.98" },
      body: JSON.stringify({ stopName: "Pushkar" }),
    });
    const sugRes = await suggestPOST(suggestReq);
    expect(sugRes.status).toBe(200);
  });
});
