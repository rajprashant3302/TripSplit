/** Canonical React Query cache keys shared across trip queries, mutations, and realtime invalidation. */
export const tripKeys = {
  all: ["trips"] as const,
  mine: (userId: string | null) => ["trips", "mine", userId] as const,
  detail: (tripId: string) => ["trips", "detail", tripId] as const,
  activity: (tripId: string) => ["trips", "activity", tripId] as const,
  preview: (code: string) => ["trips", "preview", code.toUpperCase()] as const,
};
