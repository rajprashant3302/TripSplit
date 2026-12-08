/** Canonical application-wide defaults, limits, storage keys, and palette tokens. */

export const DEFAULT_TIMEZONE = "Asia/Kolkata";
export const DEFAULT_CURRENCY = "INR";
export const DEFAULT_AVATAR_COLOR = "#4F46E5";

export const DEFAULT_AVATAR_COLORS = [
  "#4F46E5",
  "#FF6B4A",
  "#10B981",
  "#F59E0B",
  "#0EA5E9",
  "#EC4899",
] as const;

export const JOIN_CODE_LENGTH = 6;
export const MIN_NAME_LENGTH = 2;
export const MAX_NAME_LENGTH = 40;
export const MAX_UPI_LENGTH = 80;
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_EXPENSE_TITLE_LENGTH = 120;

export const OFFLINE_TRIP_PREFIX = "tripsplit_offline_trip_";
export const OFFLINE_LAST_TRIP_KEY = "tripsplit_offline_last_trip_id";
export const PWA_DISMISS_STORAGE_KEY = "tripsplit_a2hs_dismissed";

export const NOMINATIM_SEARCH_DEBOUNCE_MS = 350;
export const CLIPBOARD_COPY_RESET_MS = 2000;
export const CONFLICT_TOAST_DURATION_MS = 8000;

export const REALTIME_DISCONNECT_FALLBACK_MS = 10_000;
export const REALTIME_POLL_INTERVAL_MS = 30_000;
export const API_RATE_LIMIT_WINDOW_MS = 60_000;
