/**
 * Escapes HTML special characters before interpolating user strings into HTML
 * contexts such as Leaflet divIcons or map tooltips.
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/`/g, "&#96;");
}

/**
 * Strips ASCII control characters while preserving printable Unicode text
 * and standard whitespace so persisted labels stay clean and terminal-safe.
 */
export function sanitizeText(text: string): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    const isAllowedControl = code === 9 || code === 10 || code === 13;
    const isUnsafeControl = (code < 32 && !isAllowedControl) || code === 127;
    if (!isUnsafeControl) {
      out += text[i];
    }
  }
  return out.trim();
}

/**
 * Serializes JSON-LD cleanly while escaping characters (`<`, `>`, `&`, U+2028/U+2029)
 * that could break out of an inline `<script type="application/ld+json">` tag.
 */
export function serializeSafeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

/**
 * Validates external link targets against an explicit protocol allowlist (for example
 * `upi:` or `https:`), returning `#` if the protocol is missing or disallowed.
 */
export function safeExternalHref(
  url: string | null | undefined,
  allowedProtocols: readonly string[]
): string {
  if (!url) return "#";
  const trimmed = url.trim();
  if (!trimmed) return "#";

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    return allowedProtocols.includes(protocol) ? trimmed : "#";
  } catch {
    return "#";
  }
}
