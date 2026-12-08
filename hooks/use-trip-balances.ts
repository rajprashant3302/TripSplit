"use client";

import * as React from "react";

import { createTripBalancesSelector, type TripDerivedBalances } from "@/lib/queries/selectors";
import type { TripDetailData } from "@/types";

/**
 * Memoizes derived balances, member ledger drilldowns, KPIs, and optimal transfers
 * so multiple views reading cached trip data avoid recomputing `/lib/engine` per render.
 */
export function useTripDerivedBalances(
  data: TripDetailData | undefined
): TripDerivedBalances | null {
  const selector = React.useMemo(() => createTripBalancesSelector(), []);
  return React.useMemo(() => selector(data), [selector, data]);
}
