export {
  err,
  ok,
  type EngineError,
  type EngineErrorCode,
  type Expense,
  type ExpenseCategory,
  type ExpenseKind,
  type ExpenseSplitType,
  type Member,
  type MemberBalance,
  type MemberRole,
  type NetBalanceInput,
  type Result,
  type Share,
  type Transfer,
} from "./types";

export { isEligible, toCalendarDay } from "./eligibility";

export { buildShares, hashSeed, splitEqual, validateExact } from "./split";

export {
  categoryTotals,
  computeBalances,
  dailyTotals,
  perPersonConsumption,
  type AnalyticsOptions,
  type BalanceOptions,
} from "./balances";

export { simplifyDebts, simplifyDebtsOptimal, type NetInput } from "./settle";

export {
  computeFairnessScore,
  countNaivePairwiseTransfers,
  explainSimplifyDebts,
  type ExplainedSettlement,
  type FairnessScoreResult,
  type SettlementStep,
} from "./settle-stats";
