const ENTITY_MAP: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—",
  hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", deg: "°", frac12: "½",
  frac14: "¼", frac34: "¾", frac13: "⅓", frac23: "⅔", eacute: "é", egrave: "è", times: "×",
  reg: "®", copy: "©", trade: "™", prime: "′", Prime: "″",
};

export function decodeEntities(input: string): string {
  // Loop twice: some sites double-encode (&amp;#39;).
  let s = input;
  for (let i = 0; i < 2; i++) {
    s = s.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (m, code: string) => {
      if (code[0] === "#") {
        const n = code[1] === "x" || code[1] === "X" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
        return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : m;
      }
      return ENTITY_MAP[code] ?? ENTITY_MAP[code.toLowerCase()] ?? m;
    });
  }
  return s;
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
