import { decodeHTMLStrict } from "entities";

export function decodeEntities(input: string): string {
  // Twice: some sites double-encode (&amp;#39;).
  return decodeHTMLStrict(decodeHTMLStrict(input));
}

/** Strip tags, decode entities, collapse whitespace. */
export function cleanText(input: unknown): string {
  if (input == null) return "";
  const s = typeof input === "string" ? input : typeof input === "number" ? String(input) : "";
  return decodeEntities(
    s
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|li|div)>/gi, " ")
      .replace(/<[^>]*>/g, ""),
  )
    .replace(/[\u200b-\u200d\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function asArray<T = unknown>(v: unknown): T[] {
  if (v == null) return [];
  return (Array.isArray(v) ? v : [v]) as T[];
}

export function firstString(v: unknown): string | undefined {
  for (const item of asArray(v)) {
    if (typeof item === "string" && item.trim()) return item;
    if (typeof item === "number") return String(item);
  }
  return undefined;
}
