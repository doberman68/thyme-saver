import type { Ingredient } from "./extract/types";

/** Kitchen-friendly fractions, nearest first match wins. */
const FRACTIONS: [number, string][] = [
  [0, ""],
  [1 / 8, "⅛"],
  [1 / 4, "¼"],
  [1 / 3, "⅓"],
  [1 / 2, "½"],
  [2 / 3, "⅔"],
  [3 / 4, "¾"],
  [1, ""],
];

const METRIC = /^(g|grams?|kg|kilograms?|ml|milliliters?|millilitres?|l|liters?|litres?)$/i;

/** 1.5 → "1½", 0.333 → "⅓", 12.4 → "12", 250 g stays whole. */
export function formatQuantity(n: number, unit?: string): string {
  if (!Number.isFinite(n) || n <= 0) return "";
  if (unit && METRIC.test(unit)) return String(n >= 10 ? Math.round(n) : Math.round(n * 10) / 10);
  if (n >= 10) return String(Math.round(n));
  let whole = Math.floor(n);
  const frac = n - whole;
  let best = FRACTIONS[0]!;
  for (const f of FRACTIONS) if (Math.abs(frac - f[0]) < Math.abs(frac - best[0])) best = f;
  if (best[0] === 1) whole += 1;
  const glyph = best[0] === 1 ? "" : best[1];
  if (whole === 0 && !glyph) return "⅛"; // tiny amounts never round to nothing
  return `${whole || ""}${glyph}`;
}

// A leading amount as recipes write it: "1 1/2", "1½", "1/4", "2.5", "½", with an optional range.
const NUM = String.raw`(?:\d+(?:\s+and\s+|\s*&\s*|-|\s+)\d+\/\d+|\d+\s+and\s+[½¼¾⅓⅔⅛]|\d+\s*[½¼¾⅓⅔⅛]|\d+\/\d+|\d+(?:\.\d+)?|[½¼¾⅓⅔⅛])`;
const LEADING = new RegExp(String.raw`^(\s*)${NUM}(?:\s*(?:-|–|to)\s*${NUM})?`, "i");
// Metric weights in brackets, e.g. "(240g)" or "(227 grams, sifted)", scale too.
const BRACKET_WEIGHT = /\((\d+(?:\.\d+)?)(\s*)(g|grams|ml|oz)(?=\s*(?:[,;][^)\d]*)?\))/gi;

/** Budget Bytes prints a cost on every line: "butter ($0.20)". Not useful in the kitchen. */
export const tidy = (s: string) =>
  s
    .replace(/\s*\$\d+(?:\.\d+)?\**/g, "")
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([,)])/g, "$1")
    .replace(/,\)/g, ")")
    .replace(/\s{2,}/g, " ")
    .trimEnd();

export type ScaledLine = { amount?: string; rest: string };

/**
 * The ingredient line at a new scale, keeping the site's own wording after the amount.
 * The amount is always shown as a kitchen fraction ("3/4" → "¾").
 * Lines without a parsed quantity ("salt to taste", mixed amounts) are not changed.
 */
export function scaleIngredient(ing: Ingredient, factor: number): ScaledLine {
  const raw = ing.raw;
  const m = LEADING.exec(raw);
  if (ing.quantity == null || !m) return { rest: tidy(raw) };
  const lo = formatQuantity(ing.quantity * factor, ing.unit);
  const hi = ing.quantityMax != null ? formatQuantity(ing.quantityMax * factor, ing.unit) : "";
  const after = tidy(raw.slice(m[0].length));
  // "2 (14 oz) cans": a bracket right after the amount is a package size, which stays the same.
  const packageSize = /^\s*\(/.test(after);
  const rest = after.replace(BRACKET_WEIGHT, (all, n: string, sp: string, u: string) =>
      factor === 1 || packageSize ? all : `(${formatQuantity(Number(n) * factor, u === "oz" ? undefined : u)}${sp}${u}`,
    );
  return { amount: hi && hi !== lo ? `${lo}–${hi}` : lo, rest };
}

/** "1 h 15 min" style. */
export function formatMinutes(min?: number): string | undefined {
  if (!min || min <= 0) return undefined;
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  if (!h) return `${m} min`;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = h ? String(m).padStart(2, "0") : String(m);
  return `${h ? `${h}:` : ""}${mm}:${String(r).padStart(2, "0")}`;
}
