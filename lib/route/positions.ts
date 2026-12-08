export const MIN_POSITION_GAP = 1e-6;

export interface PositionedItem {
  id: string;
  position: number;
}

/**
 * Computes the midpoint position between `prevPos` and `nextPos`, flagging whether
 * the gap fell below `MIN_POSITION_GAP` (1e-6) and requires full rebalancing.
 */
export function computeInsertedPosition(
  prevPos: number | null,
  nextPos: number | null
): { position: number; needsRebalance: boolean } {
  if (prevPos === null && nextPos === null) {
    return { position: 1, needsRebalance: false };
  }
  if (prevPos === null && nextPos !== null) {
    return { position: nextPos - 1, needsRebalance: false };
  }
  if (prevPos !== null && nextPos === null) {
    return { position: prevPos + 1, needsRebalance: false };
  }
  const low = prevPos!;
  const high = nextPos!;
  const gap = Math.abs(high - low);
  const mid = (low + high) / 2;
  const tooTight = gap < MIN_POSITION_GAP || mid === low || mid === high;
  return {
    position: mid,
    needsRebalance: tooTight,
  };
}

/**
 * Computes the new position for a stop moved from `fromIndex` to `toIndex`
 * within a sorted list of stops, updating only the moved stop unless gap < 1e-6.
 */
export function computeMovedPosition<T extends PositionedItem>(
  sortedStops: readonly T[],
  fromIndex: number,
  toIndex: number
): { position: number; needsRebalance: boolean; reorderedIds: string[] } {
  const reordered = [...sortedStops];
  const [moved] = reordered.splice(fromIndex, 1);
  if (!moved) {
    return {
      position: 1,
      needsRebalance: false,
      reorderedIds: sortedStops.map((s) => s.id),
    };
  }
  reordered.splice(toIndex, 0, moved);

  const prev = toIndex > 0 ? (reordered[toIndex - 1] ?? null) : null;
  const next = toIndex < reordered.length - 1 ? (reordered[toIndex + 1] ?? null) : null;

  const { position, needsRebalance } = computeInsertedPosition(
    prev ? prev.position : null,
    next ? next.position : null
  );

  return {
    position,
    needsRebalance,
    reorderedIds: reordered.map((s) => s.id),
  };
}

/**
 * Produces clean sequential 1..N integer positions for a given ordered stop list.
 */
export function buildRebalancedPositions<T extends PositionedItem>(
  orderedStops: readonly T[]
): Array<{ id: string; position: number }> {
  return orderedStops.map((stop, idx) => ({
    id: stop.id,
    position: idx + 1,
  }));
}
