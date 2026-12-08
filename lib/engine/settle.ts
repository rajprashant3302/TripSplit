/**
 * @module lib/engine/settle
 *
 * Architecture: Deterministic integer-minor-unit debt simplification.
 * Minimum-cash-flow is strongly NP-hard, so we expose two complementary strategies over zero-sum
 * integer paise nets:
 * 1. `simplifyDebts` (greedy O(m log m)): repeatedly pairs the largest remaining creditor and
 *    debtor using a deterministic `MaxHeap`, guaranteeing at most `n - 1` transfers.
 * 2. `simplifyDebtsOptimal` (exact bitmask DP for m <= 12): partitions members into the maximum
 *    number `k` of zero-sum subgroups (reducing transfers from `n - 1` to `n - k`), seamlessly
 *    falling back to greedy `simplifyDebts` when non-zero participants exceed 12.
 */
import { MaxHeap } from "./max-heap";
import type { MemberBalance, NetBalanceInput, Transfer } from "./types";

const OPTIMAL_DP_MAX_NON_ZERO = 12;

export type NetInput = NetBalanceInput | Record<string, Pick<MemberBalance, "net">>;

function normalizeNets(input: NetInput): Array<{ id: string; net: number }> {
  const entries: Array<{ id: string; net: number }> = [];

  if (Array.isArray(input)) {
    for (const item of input) {
      entries.push({ id: item.memberId, net: item.net });
    }
  } else {
    for (const [id, value] of Object.entries(input)) {
      const net = typeof value === "number" ? value : value.net;
      entries.push({ id, net });
    }
  }

  let sum = 0;
  for (const entry of entries) {
    if (!Number.isInteger(entry.net)) {
      throw new Error(`Net balance for "${entry.id}" must be an integer, got ${entry.net}`);
    }
    sum += entry.net;
  }

  if (sum !== 0) {
    throw new Error(`Net balances must sum to 0 minor units, got ${sum}`);
  }

  return entries
    .filter((entry) => entry.net !== 0)
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * Matches largest creditors against largest debtors in O(m log m) because almost all trips
 * settle cleanly in <= n - 1 transfers with predictable lexicographical tie-breaking.
 */
export function simplifyDebts(net: NetInput): Transfer[] {
  const nonZero = normalizeNets(net);
  if (nonZero.length === 0) {
    return [];
  }

  const creditors = new MaxHeap();
  const debtors = new MaxHeap();

  for (const entry of nonZero) {
    if (entry.net > 0) {
      creditors.push({ id: entry.id, amount: entry.net });
    } else if (entry.net < 0) {
      debtors.push({ id: entry.id, amount: -entry.net });
    }
  }

  const transfers: Transfer[] = [];

  while (creditors.size > 0 && debtors.size > 0) {
    const creditor = creditors.pop();
    const debtor = debtors.pop();
    if (!creditor || !debtor) {
      break;
    }

    const amountMinor = Math.min(creditor.amount, debtor.amount);
    transfers.push({
      from: debtor.id,
      to: creditor.id,
      amountMinor,
    });

    if (creditor.amount > amountMinor) {
      creditors.push({ id: creditor.id, amount: creditor.amount - amountMinor });
    }
    if (debtor.amount > amountMinor) {
      debtors.push({ id: debtor.id, amount: debtor.amount - amountMinor });
    }
  }

  return transfers;
}

function buildSubsetSumMasks(nonZero: ReadonlyArray<{ id: string; net: number }>): number[] {
  const totalMasks = 1 << nonZero.length;
  const subsetSum = new Array<number>(totalMasks).fill(0);

  for (let mask = 1; mask < totalMasks; mask += 1) {
    const lsb = mask & -mask;
    const bitIndex = Math.clz32(lsb) ^ 31;
    const item = nonZero[bitIndex];
    subsetSum[mask] = (subsetSum[mask ^ lsb] ?? 0) + (item ? item.net : 0);
  }

  return subsetSum;
}

function findOptimalSubgroupMasks(subsetSum: readonly number[], fullMask: number): number[] {
  const totalMasks = subsetSum.length;
  const dp = new Array<number>(totalMasks).fill(-1);
  const splitChoice = new Array<number>(totalMasks).fill(0);
  dp[0] = 0;

  for (let mask = 1; mask < totalMasks; mask += 1) {
    if (subsetSum[mask] !== 0) continue;

    let bestGroups = 1;
    let bestSub = mask;
    const lsb = mask & -mask;

    for (let sub = (mask - 1) & mask; sub > 0; sub = (sub - 1) & mask) {
      if ((sub & lsb) === 0 || subsetSum[sub] !== 0) continue;
      const subGroups = dp[sub] ?? -1;
      const restGroups = dp[mask ^ sub] ?? -1;
      if (subGroups > 0 && restGroups > 0 && subGroups + restGroups > bestGroups) {
        bestGroups = subGroups + restGroups;
        bestSub = sub;
      }
    }

    dp[mask] = bestGroups;
    splitChoice[mask] = bestSub;
  }

  const groupMasks: number[] = [];
  const collectGroups = (mask: number): void => {
    if (mask === 0) return;
    const chosen = splitChoice[mask] ?? mask;
    if (chosen === mask || chosen === 0) {
      groupMasks.push(mask);
      return;
    }
    collectGroups(chosen);
    collectGroups(mask ^ chosen);
  };

  collectGroups(fullMask);
  return groupMasks;
}

/**
 * Finds the exact minimum number of transfers (via zero-sum subgroup DP for m <= 12) so circular
 * debts or balanced subgroups never split into unnecessary extra payments; falls back to greedy above 12.
 */
export function simplifyDebtsOptimal(net: NetInput): Transfer[] {
  const nonZero = normalizeNets(net);
  const m = nonZero.length;

  if (m === 0) {
    return [];
  }

  if (m > OPTIMAL_DP_MAX_NON_ZERO) {
    return simplifyDebts(net);
  }

  const subsetSum = buildSubsetSumMasks(nonZero);
  const groupMasks = findOptimalSubgroupMasks(subsetSum, (1 << m) - 1);

  const transfers: Transfer[] = [];
  for (const groupMask of groupMasks) {
    const groupNet: Record<string, number> = {};
    for (let i = 0; i < m; i += 1) {
      if ((groupMask & (1 << i)) !== 0) {
        const item = nonZero[i];
        if (item) {
          groupNet[item.id] = item.net;
        }
      }
    }
    transfers.push(...simplifyDebts(groupNet));
  }

  return transfers;
}
