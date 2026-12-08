import { parseRupeesToPaise } from "@/lib/expenses/amount";
import type { DbExpenseCategory } from "@/lib/supabase/database.types";

export interface NlpMemberOption {
  id: string;
  name: string;
}

export interface ParsedNaturalExpense {
  title: string | null;
  amountMinor: number | null;
  category: DbExpenseCategory | null;
  paidByMemberId: string | null;
  participantIds: string[] | null;
  splitAll: boolean;
  confidence: "regex" | "ai";
  matchedNotes: string[];
}

const CATEGORY_KEYWORDS: Array<{
  category: DbExpenseCategory;
  keywords: string[];
}> = [
  {
    category: "stay",
    keywords: [
      "hotel",
      "hostel",
      "resort",
      "stay",
      "room",
      "airbnb",
      "homestay",
      "lodge",
      "villa",
      "check-in",
      "checkin",
      "accommodation",
      "booking",
    ],
  },
  {
    category: "food",
    keywords: [
      "dinner",
      "lunch",
      "breakfast",
      "brunch",
      "coffee",
      "chai",
      "tea",
      "cafe",
      "restaurant",
      "food",
      "meal",
      "snacks",
      "drinks",
      "bar",
      "pizza",
      "biryani",
      "thali",
      "dhaba",
      "maggi",
      "water",
    ],
  },
  {
    category: "transport",
    keywords: [
      "cab",
      "taxi",
      "uber",
      "ola",
      "rapido",
      "auto",
      "rickshaw",
      "bus",
      "train",
      "flight",
      "petrol",
      "diesel",
      "fuel",
      "toll",
      "parking",
      "ferry",
      "metro",
      "scooter",
      "bike",
      "rental",
      "car",
    ],
  },
  {
    category: "activities",
    keywords: [
      "ticket",
      "tickets",
      "entry",
      "museum",
      "fort",
      "palace",
      "safari",
      "trek",
      "boating",
      "boat",
      "kayak",
      "paragliding",
      "guide",
      "tour",
      "show",
      "temple",
      "park",
      "activity",
      "activities",
    ],
  },
  {
    category: "shopping",
    keywords: [
      "shopping",
      "shop",
      "souvenir",
      "souvenirs",
      "gift",
      "gifts",
      "market",
      "clothes",
      "spices",
      "grocery",
      "groceries",
      "supplies",
    ],
  },
];

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prevPrev = Array.from<number>({ length: n + 1 }).fill(0);
  let prev = Array.from<number>({ length: n + 1 }).fill(0);
  let curr = Array.from<number>({ length: n + 1 }).fill(0);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let val = Math.min((prev[j] ?? 0) + 1, (curr[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        val = Math.min(val, (prevPrev[j - 2] ?? 0) + 1);
      }
      curr[j] = val;
    }
    const nextRow = prevPrev;
    prevPrev = prev;
    prev = curr;
    curr = nextRow;
  }
  return prev[n] ?? 0;
}

/**
 * Fuzzy-matches a single spoken/typed name token (or multi-word chunk) against trip members.
 */
export function matchMemberByName(
  query: string,
  members: NlpMemberOption[]
): NlpMemberOption | null {
  const cleanQuery = normalizeText(query);
  if (!cleanQuery || members.length === 0) return null;

  let best: { member: NlpMemberOption; score: number } | null = null;

  for (const member of members) {
    const full = normalizeText(member.name);
    if (!full) continue;
    const first = full.split(" ")[0] ?? full;

    // Exact match on full name or first name
    if (full === cleanQuery || first === cleanQuery) {
      return member;
    }

    // Prefix match (e.g., "riy" -> "Riya")
    if (cleanQuery.length >= 2 && (first.startsWith(cleanQuery) || full.startsWith(cleanQuery))) {
      const score = 1;
      if (!best || score < best.score) best = { member, score };
      continue;
    }

    // Substring match inside name
    if (cleanQuery.length >= 3 && full.includes(cleanQuery)) {
      const score = 1.5;
      if (!best || score < best.score) best = { member, score };
      continue;
    }

    // Levenshtein fuzzy match on first name or full name (1 typo for <=5 chars, 2 typos for longer)
    const maxDist = Math.max(first.length, cleanQuery.length) >= 6 ? 2 : 1;
    const dist = Math.min(levenshtein(cleanQuery, first), levenshtein(cleanQuery, full));
    if (dist <= maxDist && dist < cleanQuery.length) {
      const score = 2 + dist;
      if (!best || score < best.score) best = { member, score };
    }
  }

  return best?.member ?? null;
}

function matchMembersInSegment(segment: string, members: NlpMemberOption[]): NlpMemberOption[] {
  const parts = segment
    .split(/\s*(?:,|&|\band\b|\bwith\b|\+)\s*/i)
    .map((p) => p.trim())
    .filter(Boolean);

  const matched: NlpMemberOption[] = [];
  const seen = new Set<string>();

  for (const part of parts) {
    // Also try multi-word directly, then word-by-word fallback
    const direct = matchMemberByName(part, members);
    if (direct && !seen.has(direct.id)) {
      seen.add(direct.id);
      matched.push(direct);
      continue;
    }

    const words = part.split(/\s+/);
    for (const w of words) {
      if (w.length < 2) continue;
      const m = matchMemberByName(w, members);
      if (m && !seen.has(m.id)) {
        seen.add(m.id);
        matched.push(m);
      }
    }
  }

  return matched;
}

export function inferCategoryFromText(text: string): DbExpenseCategory | null {
  const normalized = ` ${normalizeText(text)} `;
  for (const entry of CATEGORY_KEYWORDS) {
    for (const kw of entry.keywords) {
      if (normalized.includes(` ${kw} `)) {
        return entry.category;
      }
    }
  }
  return null;
}

function toTitleCase(text: string): string {
  return text
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\b[a-z]/g, (ch) => ch.toUpperCase());
}

/**
 * Deterministic regex-first parser for natural-language quick add inputs such as:
 * "Dinner 2400 paid by Riya split among all"
 * "Uber ₹450 paid by Aman except Neha"
 */
export function parseNaturalExpense(
  rawInput: string,
  members: NlpMemberOption[],
  eligibleIds?: string[]
): ParsedNaturalExpense {
  const input = rawInput.trim();
  if (!input) {
    return {
      title: null,
      amountMinor: null,
      category: null,
      paidByMemberId: null,
      participantIds: null,
      splitAll: false,
      confidence: "regex",
      matchedNotes: [],
    };
  }

  const matchedNotes: string[] = [];
  let working = input;

  // 1. Extract amount (supports ₹, Rs, INR prefix and comma-grouped decimals)
  let amountMinor: number | null = null;
  const amountRegex = /(?:₹|rs\.?|inr)?\s*(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.(\d{1,2}))?\b/i;
  const amountMatch = working.match(amountRegex);
  if (amountMatch?.[1]) {
    const rawNum = amountMatch[2] ? `${amountMatch[1]}.${amountMatch[2]}` : amountMatch[1];
    const parsed = parseRupeesToPaise(rawNum.replace(/,/g, ""));
    if (parsed !== null && parsed > 0) {
      amountMinor = parsed;
      matchedNotes.push(`amount`);
      working = working.replace(amountMatch[0], " ");
    }
  }

  // 2. Extract "paid by <name>" (or "by <name>" at phrase boundary)
  let paidByMemberId: string | null = null;
  const paidByRegex =
    /\b(?:paid\s+by|payer\s*:?|paid)\s+([a-z][a-z\s]{0,30}?)(?=\s+(?:split|among|with|between|except|excluding|minus|for|all|everyone)\b|$)/i;
  const paidByMatch = working.match(paidByRegex);
  if (paidByMatch?.[1]) {
    const candidate = paidByMatch[1].trim();
    const matched = matchMemberByName(candidate, members);
    if (matched) {
      paidByMemberId = matched.id;
      matchedNotes.push(`paid by ${matched.name}`);
    }
    working = working.replace(paidByMatch[0], " ");
  }

  // 3. Extract "except / excluding / minus / without <names>"
  const basePool = eligibleIds && eligibleIds.length > 0 ? eligibleIds : members.map((m) => m.id);
  let participantIds: string[] | null = null;
  let splitAll = false;

  const exceptRegex =
    /\b(?:except|excluding|exclude|without|minus|w\/o)\s+([^.;]+?)(?=$|\s+\b(?:paid|by)\b)/i;
  const exceptMatch = working.match(exceptRegex);
  if (exceptMatch?.[1]) {
    const excluded = matchMembersInSegment(exceptMatch[1], members);
    const excludedSet = new Set(excluded.map((m) => m.id));
    if (excludedSet.size > 0) {
      participantIds = basePool.filter((id) => !excludedSet.has(id));
      matchedNotes.push(`except ${excluded.map((m) => m.name).join(", ")}`);
    }
    working = working.replace(exceptMatch[0], " ");
  }

  // 4. Extract "split among / between / with <all | names>"
  const splitRegex =
    /\b(?:split\s*(?:among|amongst|between|with|for)?|among|between|for)\s+(everyone|everybody|all(?:\s+members)?|[^.;]+?)$/i;
  const splitMatch = working.match(splitRegex);
  if (splitMatch?.[1]) {
    const target = splitMatch[1].trim();
    if (/^(all(?:\s+members)?|everyone|everybody)$/i.test(target)) {
      splitAll = true;
      if (!participantIds) {
        participantIds = [...basePool];
        matchedNotes.push("split among all");
      }
      working = working.replace(splitMatch[0], " ");
    } else {
      const included = matchMembersInSegment(target, members);
      if (included.length > 0 && !participantIds) {
        participantIds = included.map((m) => m.id);
        matchedNotes.push(`split among ${included.map((m) => m.name).join(", ")}`);
        working = working.replace(splitMatch[0], " ");
      }
    }
  } else if (/\b(all|everyone|everybody)\b/i.test(working) && !participantIds) {
    splitAll = true;
    participantIds = [...basePool];
    matchedNotes.push("split among all");
    working = working.replace(/\b(?:split\s+)?(?:all|everyone|everybody)\b/gi, " ");
  }

  // Clean trailing connector words like "split"
  working = working
    .replace(/\b(?:split|among|between|paid)\b/gi, " ")
    .replace(/[₹,]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // 5. Category & Title from remaining descriptive phrase (or full text fallback)
  const category = inferCategoryFromText(working || input);
  if (category) {
    matchedNotes.push(`category ${category}`);
  }

  const title = working.length >= 2 ? toTitleCase(working) : null;

  return {
    title,
    amountMinor,
    category,
    paidByMemberId,
    participantIds,
    splitAll,
    confidence: "regex",
    matchedNotes,
  };
}
