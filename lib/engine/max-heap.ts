export interface HeapNode {
  id: string;
  amount: number;
}

/**
 * Binary max-heap ordered by largest `amount` first, breaking ties deterministically by smaller
 * `id` so greedy debt settlement never varies across JS engines.
 */
export class MaxHeap {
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
