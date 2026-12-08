/**
 * Client-safe feature flag check for optional AI enhancements.
 * Defaults to false so the app works cleanly when disabled.
 */
export function isAiFeaturesEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_AI === "true";
}

/**
 * Server-side check for whether AI endpoints should respond with active suggestions.
 */
export function isServerAiEnabled(): boolean {
  return process.env.NEXT_PUBLIC_ENABLE_AI === "true" || process.env.ENABLE_AI === "true";
}
