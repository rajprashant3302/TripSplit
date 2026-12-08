"use client";

import * as React from "react";

import { createTripBalancesSelector, type TripDerivedBalances } from "./selectors";
import type { TripDetailData } from "./trips";

/**
 * Hook returning memoised balances, ledger drilldowns, KPIs, and suggested
 * settlement transfers derived from cached trip data via `/lib/engine`.
 */
export function useTripDerivedBalances(
  data: TripDetailData | undefined
): TripDerivedBalances | null {
  const selector = React.useMemo(() => createTripBalancesSelector(), []);
  return React.useMemo(() => selector(data), [selector, data]);
}
