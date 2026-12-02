const SCRIPT_OR_STYLE_BLOCK_RE =
  /<\s*(script|style)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi;
const HTML_TAG_RE = /<[^>]*>/g;
const CONTROL_AND_BIDI_RE =
  /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

export function sanitizePlainText(input: string, maxLength?: number): string {
  const cleaned = input
    .replace(SCRIPT_OR_STYLE_BLOCK_RE, " ")
    .replace(HTML_TAG_RE, " ")
    .replace(CONTROL_AND_BIDI_RE, "")
    .replace(/\s+/g, " ")
    .trim();

  if (typeof maxLength === "number" && maxLength > 0) {
    return cleaned.slice(0, maxLength).trim();
  }
  return cleaned;
}
