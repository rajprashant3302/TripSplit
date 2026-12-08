import { buildShares } from "./split";
import { simplifyDebts, type NetInput } from "./settle";
import type { Expense, Member, Transfer } from "./types";

export interface SettlementStep {
  step: number;
  from: string;
  to: string;
  amountMinor: number;
  debtorBefore: number;
  creditorBefore: number;
  debtorAfter: number;
  creditorAfter: number;
}

export interface ExplainedSettlement {
  transfers: Transfer[];
  steps: SettlementStep[];
}

export interface FairnessScoreResult {
  /** Integer score from 0 to 100 (100 = everyone consumed the exact same amount). */
  score: number;
  meanMinor: number;
  maxDeviationMinor: number;
  explanation: string;
}

/**
 * Counts how many unsimplified non-self pairwise debts exist across actual expenses
 * (i.e. before net cancellation and graph simplification), for comparison banners like
 * "3 payments instead of 9".
 */
export function countNaivePairwiseTransfers(
  expenses: readonly Expense[],
  members: readonly Member[],
  timeZone = "UTC"
): number {
  let count = 0;
  for (const exp of expenses) {
    if (exp.kind !== "actual") continue;
    const res = buildShares(exp, members, true, timeZone);
    if (!res.ok) continue;
    for (const share of res.value) {
      if (share.memberId !== exp.paidBy && share.amountMinor > 0) {
        count += 1;
      }
    }
  }
  return count;
}

/**
 * Produces the exact step-by-step greedy settlement trace matching `simplifyDebts`
 * so UI accordions can explain every transfer in plain numbers.
 */
export function explainSimplifyDebts(net: NetInput): ExplainedSettlement {
  const transfers = simplifyDebts(net);

  const running: Record<string, number> = {};
  if (Array.isArray(net)) {
    for (const item of net) {
      running[item.memberId] = item.net;
    }
  } else {
    for (const [id, val] of Object.entries(net)) {
      running[id] = typeof val === "number" ? val : val.net;
    }
  }

  const steps: SettlementStep[] = transfers.map((t, index) => {
    const debtorBefore = running[t.from] ?? 0;
    const creditorBefore = running[t.to] ?? 0;
    const debtorAfter = debtorBefore + t.amountMinor;
    const creditorAfter = creditorBefore - t.amountMinor;
    running[t.from] = debtorAfter;
    running[t.to] = creditorAfter;

    return {
      step: index + 1,
      from: t.from,
      to: t.to,
      amountMinor: t.amountMinor,
      debtorBefore,
      creditorBefore,
      debtorAfter,
      creditorAfter,
    };
  });

  return { transfers, steps };
}

/**
 * Computes a 0–100 Fairness Score from per-person consumption minor units,
 * measuring how close everyone's actual trip share was to an equal split.
 */
export function computeFairnessScore(
  consumptionByMember: Record<string, number>
): FairnessScoreResult {
  const values = Object.values(consumptionByMember);
  const n = values.length;
  if (n <= 1) {
    return {
      score: 100,
      meanMinor: values[0] ?? 0,
      maxDeviationMinor: 0,
      explanation: "Single-member trip — 100% balanced.",
    };
  }

  const total = values.reduce((acc, v) => acc + v, 0);
  if (total === 0) {
    return {
      score: 100,
      meanMinor: 0,
      maxDeviationMinor: 0,
      explanation: "No actual expenses recorded yet — everyone sits equally at ₹0.",
    };
  }

  const meanMinor = Math.round(total / n);
  let absDevSum = 0;
  let maxDeviationMinor = 0;

  for (const v of values) {
    const dev = Math.abs(v - meanMinor);
    absDevSum += dev;
    if (dev > maxDeviationMinor) maxDeviationMinor = dev;
  }

  // Normalized mean absolute deviation against worst-case (2 * total * (n - 1) / n)
  const maxPossibleMad = (2 * total * (n - 1)) / n;
  const madRatio = maxPossibleMad > 0 ? absDevSum / maxPossibleMad : 0;
  const score = Math.max(0, Math.min(100, Math.round((1 - madRatio) * 100)));

  const explanation =
    score >= 90
      ? "Everyone's actual share was nearly identical across the trip."
      : score >= 70
        ? "Most costs were shared evenly, with a few individual or day-specific splits."
        : "Shares varied noticeably because members joined/left at different times or split unevenly.";

  return {
    score,
    meanMinor,
    maxDeviationMinor,
    explanation,
  };
}
