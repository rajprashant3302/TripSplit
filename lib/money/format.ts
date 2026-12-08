const inrIntegerFormatter = new Intl.NumberFormat("en-IN", {
  maximumFractionDigits: 0,
});

export interface FormatInrOptions {
  /** Prefix '+' for positive amounts when true. */
  showSign?: boolean;
  /** Show '.00' decimals always, never, or only when paise % 100 !== 0. */
  decimals?: "auto" | "always" | "never";
}

/**
 * Formats integer minor units (paise) into en-IN Rupee grouping (`₹1,23,456.78`).
 * Used everywhere money renders so UI tables, reports, and drawers stay paise-exact.
 */
export function formatPaiseToINR(paise: number, options: FormatInrOptions = {}): string {
  const { showSign = false, decimals = "auto" } = options;
  const safePaise = Number.isInteger(paise) ? paise : Math.trunc(paise);
  const isNegative = safePaise < 0;
  const isPositive = safePaise > 0;
  const absPaise = Math.abs(safePaise);

  const rupees = Math.floor(absPaise / 100);
  const remPaise = absPaise % 100;

  const formattedRupees = inrIntegerFormatter.format(rupees);
  const shouldShowDecimals = decimals === "always" || (decimals === "auto" && remPaise !== 0);

  const decimalPart = shouldShowDecimals ? `.${String(remPaise).padStart(2, "0")}` : "";
  const sign = isNegative ? "-" : showSign && isPositive ? "+" : "";

  return `${sign}₹${formattedRupees}${decimalPart}`;
}

/**
 * Formats minor units into compact display strings for constrained movie cards (`₹1.2L`, `₹4.9K`).
 */
export function formatShortRupees(amountMinor: number): string {
  const rupees = Math.round(Math.abs(amountMinor) / 100);
  const sign = amountMinor < 0 ? "-" : "";
  if (rupees >= 100_000) {
    return `${sign}₹${(rupees / 100_000).toFixed(1).replace(/\.0$/, "")}L`;
  }
  if (rupees >= 10_000) {
    return `${sign}₹${(rupees / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  }
  return `${sign}₹${rupees.toLocaleString("en-IN")}`;
}
