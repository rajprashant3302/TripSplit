import { describe, expect, it } from "vitest";

import { computeMovedPosition } from "@/lib/route/positions";
import { ConflictError } from "./versioned-update";

interface VersionedStop {
  id: string;
  name: string;
  position: number;
  version: number;
}

interface VersionedExpense {
  id: string;
  title: string;
  amount_minor: number;
  version: number;
}

/**
 * In-memory optimistic-lock simulator mirroring `updateWithVersion` and
 * `update_expense_with_shares` (`WHERE id = $1 AND version = $2`).
 */
class VersionedStore {
  private stops = new Map<string, VersionedStop>();
  private expenses = new Map<string, VersionedExpense>();

  seedStop(stop: VersionedStop) {
    this.stops.set(stop.id, { ...stop });
  }

  seedExpense(exp: VersionedExpense) {
    this.expenses.set(exp.id, { ...exp });
  }

  getStop(id: string): VersionedStop {
    return { ...this.stops.get(id)! };
  }

  getExpense(id: string): VersionedExpense {
    return { ...this.expenses.get(id)! };
  }

  getSortedStops(): VersionedStop[] {
    return Array.from(this.stops.values()).sort((a, b) => a.position - b.position);
  }

  updateStop(
    id: string,
    expectedVersion: number,
    patch: Partial<Omit<VersionedStop, "id" | "version">>
  ): VersionedStop {
    const current = this.stops.get(id) ?? null;
    if (!current || current.version !== expectedVersion) {
      throw new ConflictError({
        table: "stops",
        id,
        expectedVersion,
        mine: patch as Record<string, unknown>,
        theirs: current ? ({ ...current } as Record<string, unknown>) : null,
      });
    }
    const updated: VersionedStop = {
      ...current,
      ...patch,
      version: current.version + 1,
    };
    this.stops.set(id, updated);
    return { ...updated };
  }

  updateExpense(
    id: string,
    expectedVersion: number,
    patch: Partial<Omit<VersionedExpense, "id" | "version">>
  ): VersionedExpense {
    const current = this.expenses.get(id) ?? null;
    if (!current || current.version !== expectedVersion) {
      throw new ConflictError({
        table: "expenses",
        id,
        expectedVersion,
        mine: patch as Record<string, unknown>,
        theirs: current ? ({ ...current } as Record<string, unknown>) : null,
      });
    }
    const updated: VersionedExpense = {
      ...current,
      ...patch,
      version: current.version + 1,
    };
    this.expenses.set(id, updated);
    return { ...updated };
  }
}

describe("Concurrent client edits & stop reordering simulation", () => {
  it("resolves two clients concurrently editing the same expense with ConflictError diff", () => {
    const store = new VersionedStore();
    store.seedExpense({
      id: "exp-dinner",
      title: "Dinner",
      amount_minor: 2400_00,
      version: 1,
    });

    // Both Client A (Riya) and Client B (Aman) read version 1
    const clientASnapshot = store.getExpense("exp-dinner");
    const clientBSnapshot = store.getExpense("exp-dinner");

    // Client A saves first -> succeeds and bumps version to 2
    const afterA = store.updateExpense(clientASnapshot.id, clientASnapshot.version, {
      title: "Fort Kochi Dinner",
      amount_minor: 2600_00,
    });
    expect(afterA.version).toBe(2);

    // Client B saves stale version 1 -> rejected with ConflictError carrying mine vs theirs
    let caught: unknown;
    try {
      store.updateExpense(clientBSnapshot.id, clientBSnapshot.version, {
        title: "Dinner + Dessert",
        amount_minor: 2950_00,
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(ConflictError);
    const conflict = caught as ConflictError<VersionedExpense>;
    expect(conflict.details.table).toBe("expenses");
    expect(conflict.details.expectedVersion).toBe(1);
    expect(conflict.details.mine).toEqual({
      title: "Dinner + Dessert",
      amount_minor: 2950_00,
    });
    expect(conflict.details.theirs?.title).toBe("Fort Kochi Dinner");
    expect(conflict.details.theirs?.amount_minor).toBe(2600_00);
    expect(conflict.details.theirs?.version).toBe(2);

    // After Client B reloads latest version (v2), B can save cleanly to v3
    const latest = store.getExpense("exp-dinner");
    const afterBRetry = store.updateExpense(latest.id, latest.version, {
      title: "Fort Kochi Dinner + Dessert",
      amount_minor: 2950_00,
    });
    expect(afterBRetry.version).toBe(3);
  });

  it("handles two clients concurrently reordering stops: different stops succeed, same stop conflicts", () => {
    const store = new VersionedStore();
    store.seedStop({ id: "s1", name: "Jaipur", position: 1, version: 1 });
    store.seedStop({ id: "s2", name: "Ajmer", position: 2, version: 1 });
    store.seedStop({ id: "s3", name: "Pushkar", position: 3, version: 1 });
    store.seedStop({ id: "s4", name: "Udaipur", position: 4, version: 1 });

    // Both clients snapshot initial sorted stops
    const snapshotA = store.getSortedStops();
    const snapshotB = store.getSortedStops();

    // Client A moves Pushkar (index 2) before Ajmer (index 1) -> position = (1 + 2)/2 = 1.5
    const moveA = computeMovedPosition(snapshotA, 2, 1);
    const updatedS3 = store.updateStop("s3", snapshotA[2]!.version, {
      position: moveA.position,
    });
    expect(updatedS3.position).toBe(1.5);
    expect(updatedS3.version).toBe(2);

    // Client B simultaneously tries to move Pushkar (same stop, stale v1) to the end -> ConflictError
    const moveB = computeMovedPosition(snapshotB, 2, 3);
    expect(() =>
      store.updateStop("s3", snapshotB[2]!.version, { position: moveB.position })
    ).toThrow(ConflictError);

    // Client B moving a DIFFERENT stop (s4) succeeds without touching s3
    const updatedS4 = store.updateStop("s4", snapshotB[3]!.version, { position: 0.5 });
    expect(updatedS4.version).toBe(2);
    expect(store.getSortedStops().map((s) => s.id)).toEqual(["s4", "s1", "s3", "s2"]);
  });
});
