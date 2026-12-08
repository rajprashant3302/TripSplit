const ONES = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
] as const;

const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
] as const;

function twoDigitsToWords(n: number): string {
  if (n === 0) return "";
  if (n < 20) return ONES[n] ?? "";
  const tens = TENS[Math.floor(n / 10)] ?? "";
  const ones = ONES[n % 10] ?? "";
  return ones ? `${tens} ${ones}` : tens;
}

function threeDigitsToWords(n: number): string {
  if (n === 0) return "";
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundreds > 0) parts.push(`${ONES[hundreds] ?? ""} hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));
  return parts.join(" ");
}

/**
 * Converts a non-negative integer into Indian numbering system words
 * (crore, lakh, thousand, hundred).
 */
export function integerToIndianWords(num: number): string {
  const safe = Math.floor(Math.abs(num));
  if (safe === 0) return "zero";

  const parts: string[] = [];
  let rem = safe;

  const crores = Math.floor(rem / 10_000_000);
  if (crores > 0) {
    parts.push(`${integerToIndianWords(crores)} crore`);
    rem %= 10_000_000;
  }

  const lakhs = Math.floor(rem / 100_000);
  if (lakhs > 0) {
    parts.push(`${twoDigitsToWords(lakhs)} lakh`);
    rem %= 100_000;
  }

  const thousands = Math.floor(rem / 1_000);
  if (thousands > 0) {
    parts.push(`${twoDigitsToWords(thousands)} thousand`);
    rem %= 1_000;
  }

  if (rem > 0) {
    parts.push(threeDigitsToWords(rem));
  }

  return parts.join(" ");
}

/**
 * Formats integer paise for screen readers in natural Indian English words
 * e.g. 900000 -> "rupees nine thousand", -170000 -> "minus rupees one thousand seven hundred".
 */
export function paiseToSpokenWords(paise: number): string {
  const safe = Number.isInteger(paise) ? paise : Math.trunc(paise);
  if (safe === 0) return "zero rupees";

  const prefix = safe < 0 ? "minus " : "";
  const abs = Math.abs(safe);
  const rupees = Math.floor(abs / 100);
  const remPaise = abs % 100;

  const segments: string[] = [];
  if (rupees > 0) {
    segments.push(`${rupees === 1 ? "rupee" : "rupees"} ${integerToIndianWords(rupees)}`);
  }
  if (remPaise > 0) {
    const pWord = `${twoDigitsToWords(remPaise)} ${remPaise === 1 ? "paisa" : "paise"}`;
    segments.push(rupees > 0 ? `and ${pWord}` : pWord);
  }

  return `${prefix}${segments.join(" ")}`;
}
