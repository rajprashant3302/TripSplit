import type { MemberBalance, NetBalanceInput, Transfer } from "./types";

interface HeapNode {
  id: string;
  amount: number;
}

/**
 * Max-heap ordered by largest `amount` first, with deterministic lexicographical
 * tie-breaking by smaller `id`.
 */
class MaxHeap {
  private readonly items: HeapNode[] = [];

  get size(): number {
    return this.items.length;
  }

  push(node: HeapNode): void {
    this.items.push(node);
    this.bubbleUp(this.items.length - 1);
  }

  pop(): HeapNode | undefined {
    const top = this.items[0];
    const last = this.items.pop();
    if (this.items.length > 0 && last !== undefined) {
      this.items[0] = last;
      this.sinkDown(0);
    }
    return top;
  }

  private higher(a: HeapNode, b: HeapNode): boolean {
    if (a.amount !== b.amount) {
      return a.amount > b.amount;
    }
    return a.id < b.id;
  }

  private bubbleUp(index: number): void {
    let idx = index;
    while (idx > 0) {
      const parentIdx = (idx - 1) >> 1;
      const current = this.items[idx];
      const parent = this.items[parentIdx];
      if (!current || !parent || !this.higher(current, parent)) {
        break;
      }
      this.items[idx] = parent;
      this.items[parentIdx] = current;
      idx = parentIdx;
    }
  }

  private sinkDown(index: number): void {
    let idx = index;
    const len = this.items.length;
    while (true) {
      const leftIdx = idx * 2 + 1;
      const rightIdx = idx * 2 + 2;
      let bestIdx = idx;

      const left = this.items[leftIdx];
      const best = this.items[bestIdx];
      if (leftIdx < len && left && best && this.higher(left, best)) {
        bestIdx = leftIdx;
      }

      const right = this.items[rightIdx];
      const bestAfterLeft = this.items[bestIdx];
      if (rightIdx < len && right && bestAfterLeft && this.higher(right, bestAfterLeft)) {
        bestIdx = rightIdx;
      }

      if (bestIdx === idx) {
        break;
      }

      const currNode = this.items[idx];
      const swapNode = this.items[bestIdx];
      if (!currNode || !swapNode) {
        break;
      }
      this.items[idx] = swapNode;
      this.items[bestIdx] = currNode;
      idx = bestIdx;
    }
  }
}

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
 * Greedy min-cash-flow debt simplification using a max-heap of creditors and debtors.
 * Guarantees at most `n - 1` transfers and deterministic tie-breaking by `memberId`.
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

const OPTIMAL_DP_MAX_NON_ZERO = 12;

/**
 * Optimal debt simplification via bitmask DP for up to 12 non-zero members.
 * Partitions members into the maximum number of disjoint zero-sum subgroups (maximizing `k`
 * to minimize `n - k` transfers), falling back to greedy `simplifyDebts` above 12 non-zero members.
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

  const totalMasks = 1 << m;
  const subsetSum = new Array<number>(totalMasks).fill(0);

  for (let mask = 1; mask < totalMasks; mask += 1) {
    const lsb = mask & -mask;
    const bitIndex = Math.clz32(lsb) ^ 31;
    const item = nonZero[bitIndex];
    subsetSum[mask] = (subsetSum[mask ^ lsb] ?? 0) + (item ? item.net : 0);
  }

  const dp = new Array<number>(totalMasks).fill(-1);
  const splitChoice = new Array<number>(totalMasks).fill(0);
  dp[0] = 0;

  for (let mask = 1; mask < totalMasks; mask += 1) {
    if (subsetSum[mask] !== 0) {
      continue;
    }

    let bestGroups = 1;
    let bestSub = mask;
    const lsb = mask & -mask;

    for (let sub = (mask - 1) & mask; sub > 0; sub = (sub - 1) & mask) {
      if ((sub & lsb) === 0 || subsetSum[sub] !== 0) {
        continue;
      }
      const subGroups = dp[sub] ?? -1;
      const restGroups = dp[mask ^ sub] ?? -1;
      if (subGroups > 0 && restGroups > 0) {
        const candidate = subGroups + restGroups;
        if (candidate > bestGroups) {
          bestGroups = candidate;
          bestSub = sub;
        }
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

  collectGroups(totalMasks - 1);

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
