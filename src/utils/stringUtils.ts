/**
 * Shared string and format utility functions.
 * Consolidated to eliminate exact duplicate logic across screens and providers.
 */

export function decodeHtmlEntities(str: string | undefined | null): string {
  if (!str) return "";
  return str
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&#x0*27;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&nbsp;/gi, " ");
}

export function unescapeHtml(str: string | undefined | null): string {
  if (!str) return "";
  return decodeHtmlEntities(str).replace(/\s+/g, " ").trim();
}

/** Lowercases, folds Unicode accents, decodes entities, and strips punctuation. */
export function normalizePlainText(value: string | undefined | null): string {
  if (!value) return "";
  return decodeHtmlEntities(value)
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function formatFollowers(n: number | null | undefined): string {
  if (!n) return "";
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M followers`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K followers`;
  return `${n} followers`;
}

export function pickFirst(v: string | string[] | undefined): string {
  if (Array.isArray(v)) return v[0] ?? "";
  return v ?? "";
}

export function toTrimmedString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return "";
}

