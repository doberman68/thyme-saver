import type { Ingredient } from "./extract/types";
import { formatQuantity, scaleIngredient, type ScaledLine } from "./scale";

export type UnitSystem = "original" | "metric";

type Measure = { kind: "volume" | "weight"; per: number };
const TABLE: [RegExp, Measure][] = [
  [/^(cups?|c)$/, { kind: "volume", per: 236.6 }],
  [/^(tablespoons?|tbsps?|tbs)$/, { kind: "volume", per: 14.79 }],
  [/^(teaspoons?|tsps?)$/, { kind: "volume", per: 4.93 }],
  [/^(fluid ounces?|fl ?oz)$/, { kind: "volume", per: 29.57 }],
  [/^(pints?|pt)$/, { kind: "volume", per: 473.2 }],
  [/^(quarts?|qts?)$/, { kind: "volume", per: 946.4 }],
  [/^(gallons?|gal)$/, { kind: "volume", per: 3785 }],
  [/^(milliliters?|millilitres?|ml)$/, { kind: "volume", per: 1 }],
  [/^(liters?|litres?|l)$/, { kind: "volume", per: 1000 }],
  [/^(grams?|g)$/, { kind: "weight", per: 1 }],
  [/^(kilograms?|kgs?)$/, { kind: "weight", per: 1000 }],
  [/^(ounces?|oz)$/, { kind: "weight", per: 28.35 }],
  [/^(pounds?|lbs?)$/, { kind: "weight", per: 453.6 }],
];

const unitKey = (u: string) => u.toLowerCase().replace(/\./g, "").trim();
/** What a unit measures: ml for volumes, grams for weights. Undefined for cloves, cans and so on. */
export function measure(unit?: string): Measure | undefined {
  if (!unit) return undefined;
  const k = unitKey(unit);
  return TABLE.find(([re]) => re.test(k))?.[1];
}

/** Grams in one US cup, for things people weigh. First match wins, so specific names come first. */
const GRAMS_PER_CUP: [RegExp, number][] = [
  [/almond flour|ground almond|almond meal/, 96],
  [/whole wheat flour|rye flour/, 113],
  [/bread flour|flour/, 120],
  [/powdered sugar|confectioners|icing sugar/, 114],
  [/brown sugar/, 213],
  [/sugar/, 198],
  [/cocoa/, 85],
  [/corn ?starch/, 112],
  [/peanut butter|almond butter/, 270],
  [/butter(?!milk|nut)/, 227],
  [/honey|maple syrup|molasses|corn syrup/, 325],
  [/chocolate chips|chocolate chunks/, 170],
  [/rolled oats|oats/, 89],
  [/cooked .*rice/, 190],
  [/rice/, 190],
  [/panko/, 50],
  [/bread ?crumbs/, 112],
  [/parmesan/, 100],
  [/shredded|grated .*cheese|cheddar|mozzarella/, 113],
  [/cream cheese|sour cream|yogurt|mayonnaise|ricotta/, 227],
  [/walnuts|pecans|almonds|nuts/, 113],
];

/** Pourable things, where a volume in ml makes sense. A cup of spinach stays a cup of spinach. */
const LIQUID = /\b(water|broth|stock|milk|buttermilk|cream|oil|wine|beer|juice|vinegar|sauce|whiske?y|rum|bourbon|brandy|coffee|tea|pesto|puree|purée|syrup|soda|salsa|dressing)\b/;

const round = (n: number, step: number) => Math.round(n / step) * step;
function nice(n: number, base: "g" | "ml"): { amount: string; unit: string } {
  if (n >= 1000) return { amount: String(Math.round(n / 10) / 100), unit: base === "g" ? "kg" : "l" };
  return { amount: String(n < 20 ? Math.round(n) || 1 : round(n, 5)), unit: base };
}

/** A line's amount, unit and the rest, ready to set in columns. */
export type IngredientLine = { amount?: string; unit?: string; rest: string };

const METRIC_BRACKET = /\(\s*(\d+(?:\.\d+)?)\s*(g|grams|ml)\b[^)]*\)|\([^)]*\bor\s+(\d+(?:\.\d+)?)\s*(g|grams|ml)\b[^)]*\)/i;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function splitUnit(line: ScaledLine, unit?: string): IngredientLine {
  const rest = line.rest.trim().replace(/\*+(?=$|\s)/g, "");
  if (!line.amount || !unit) return { amount: line.amount, rest };
  const m = new RegExp(`^${esc(unit)}(?=[\\s.,(]|$)\\.?\\s*`, "i").exec(rest);
  return m ? { amount: line.amount, unit: m[0].trim(), rest: rest.slice(m[0].length) } : { amount: line.amount, rest };
}

/**
 * One ingredient line, scaled, in the site's units or in metric.
 * Metric uses the weight the site printed when there is one, then typical
 * weights per cup, then millilitres. Spoons stay spoons: that's how they're measured.
 */
export function ingredientLine(ing: Ingredient, factor: number, system: UnitSystem = "original"): IngredientLine {
  const asWritten = splitUnit(scaleIngredient(ing, factor), ing.unit);
  if (system === "original" || ing.quantity == null || !asWritten.unit) return asWritten;
  const m = measure(ing.unit);
  const k = unitKey(ing.unit!);
  if (!m || /^(g|grams?|kg|kilograms?|ml|l|lit)/.test(k) || /^(t|tsps?|teaspoons?|tbsps?|tbs|tablespoons?)$/.test(k)) return asWritten;

  const printed = METRIC_BRACKET.exec(asWritten.rest);
  if (printed) {
    const n = Number(printed[1] ?? printed[3]);
    const u = (printed[2] ?? printed[4])!.toLowerCase().startsWith("m") ? "ml" : "g";
    // The bracket was already scaled along with the line, unless it's a combined "(7 ounces or 200 grams)".
    const scaled = printed[1] ? n : n * factor;
    const rest = asWritten.rest.replace(printed[0], "").replace(/\s{2,}/g, " ").trim();
    return { amount: String(Math.round(scaled)), unit: u, rest };
  }
  const name = ing.name.toLowerCase();
  const grams = m.kind === "weight" ? m.per : undefined;
  const perCup = m.kind === "volume" ? GRAMS_PER_CUP.find(([re]) => re.test(name))?.[1] : undefined;
  if (!grams && !perCup && !LIQUID.test(name)) return asWritten;
  const per = grams ?? (perCup ? (perCup * m.per) / 236.6 : m.per);
  const base = grams || perCup ? "g" : "ml";
  const lo = nice(ing.quantity * factor * per, base);
  if (ing.quantityMax == null) return { ...lo, rest: asWritten.rest };
  const hi = nice(ing.quantityMax * factor * per, base);
  return lo.unit === hi.unit ? { amount: `${lo.amount}–${hi.amount}`, unit: lo.unit, rest: asWritten.rest } : { ...hi, rest: asWritten.rest };
}

/** "350°F" → "175°C". When the step already gives both, keep the Celsius one. */
export function stepText(text: string, system: UnitSystem): string {
  if (system === "original") return text;
  const deg = String.raw`\s*(?:°|º|degrees?)\s*`;
  return text
    .replace(new RegExp(String.raw`\d{2,3}${deg}(?:F|Fahrenheit)\b\.?\s*(?:\(|\/|or)\s*(\d{2,3})${deg}(?:C|Celsius)\b\)?`, "gi"), "$1°C")
    .replace(new RegExp(String.raw`(\d{2,3})(?:${deg}F?)?\s*(?:-|–|to)\s*(\d{2,3})${deg}(?:F|Fahrenheit)\b`, "gi"), (_, a: string, b: string) => `${toC(a)} to ${toC(b)}°C`)
    .replace(new RegExp(String.raw`(\d{2,3})${deg}(?:F|Fahrenheit)\b`, "gi"), (_, a: string) => `${toC(a)}°C`);
}
const toC = (f: string) => {
  const c = ((Number(f) - 32) * 5) / 9;
  return Number(f) >= 250 ? round(c, 5) : Math.round(c); // ovens in fives, meat thermometers exact
};

/** True when converting would change something, so the switch isn't shown for nothing. */
export function hasUsUnits(ings: Ingredient[]): boolean {
  return ings.some((i) => {
    const a = ingredientLine(i, 1);
    const b = ingredientLine(i, 1, "metric");
    return a.unit !== b.unit;
  });
}

/** Add up amounts that measure the same thing: 1 cup + 4 tablespoons → "1¼ cups". */
export function sumAmounts(parts: { quantity?: number; unit?: string }[]): string {
  let ml = 0;
  let g = 0;
  const volUnits = new Set<string>();
  let metricWeight = false;
  const counts = new Map<string, number>();
  for (const p of parts) {
    if (p.quantity == null) continue;
    const m = measure(p.unit);
    if (m?.kind === "volume") {
      ml += p.quantity * m.per;
      volUnits.add(/^(ml|milli|l$|lit)/.test(unitKey(p.unit!)) ? "metric" : "us");
    } else if (m) {
      g += p.quantity * m.per;
      metricWeight ||= /^(g|k)/.test(unitKey(p.unit!));
    } else {
      const u = singularUnit(p.unit);
      counts.set(u, (counts.get(u) ?? 0) + p.quantity);
    }
  }
  const out: string[] = [];
  if (ml) out.push(volUnits.has("us") ? usVolume(ml) : join(nice(ml, "ml")));
  if (g) out.push(metricWeight ? join(nice(g, "g")) : usWeight(g));
  for (const [u, n] of counts) {
    const q = formatQuantity(n);
    out.push(u ? `${q} ${n > 1 ? pluralUnit(u) : u}` : q);
  }
  return out.join(" + ");
}

const join = (x: { amount: string; unit: string }) => `${x.amount} ${x.unit}`;
function usVolume(ml: number): string {
  const cups = ml / 236.6;
  if (cups >= 0.24) return `${formatQuantity(cups)} ${cups > 1.06 ? "cups" : "cup"}`;
  const tbsp = ml / 14.79;
  return tbsp >= 0.95 ? `${formatQuantity(tbsp)} tbsp` : `${formatQuantity(ml / 4.93)} tsp`;
}
function usWeight(g: number): string {
  const lb = g / 453.6;
  return lb >= 0.99 ? `${formatQuantity(lb)} lb` : `${formatQuantity(g / 28.35)} oz`;
}
const IRREGULAR: Record<string, string> = { loaves: "loaf", leaves: "leaf", bunches: "bunch", pinches: "pinch", dashes: "dash", boxes: "box" };
/** Sizes ("2 large eggs") aren't something you can add up separately at the store. */
function singularUnit(u?: string): string {
  const k = u ? unitKey(u) : "";
  if (/^(large|medium|small)$/.test(k)) return "";
  return IRREGULAR[k] ?? (/[^s]s$/.test(k) ? k.slice(0, -1) : k);
}
const pluralUnit = (u: string) => Object.entries(IRREGULAR).find(([, s]) => s === u)?.[0] ?? `${u}s`;
