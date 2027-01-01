import type { Ingredient, Step } from "./extract/types";

const STOP = new Set(["and", "or", "the", "for", "with", "into", "more", "mix", "recipe", "optional", "ingredients", "toppings", "chunks", "pieces", "inch", "both", "from", "about", "your", "desired"]);

const words = (s: string) => s.toLowerCase().replace(/\(.*?\)/g, " ").replace(/[^a-zà-ÿ\s-]/g, " ").split(/[\s-]+/).filter((w) => w.length > 2);
const stem = (w: string) => w.replace(/(oes|ies)$/, (e) => (e === "ies" ? "y" : "o")).replace(/([^s])s$/, "$1");

/**
 * The ingredients a step talks about, so cook mode can show their amounts
 * beside it. Matches on the noun that ends the name ("all-purpose flour" →
 * flour); when several ingredients share it, the one with more matching words
 * ("brown sugar" over "sugar") or in the step's own section ("Make the glaze: …") wins.
 */
export function ingredientsForStep(step: Step, ingredients: Ingredient[]): number[] {
  const text = new Set(words(step.text).map(stem));
  const sectionWords = new Set(words(`${step.section ?? ""} ${/^([^:.]{3,40}):/.exec(step.text)?.[1] ?? ""}`).map(stem));
  const hits: { index: number; head: string; score: number; section: number }[] = [];
  ingredients.forEach((ing, index) => {
    const name = ing.name.split(/\b(?:for|plus|to taste|such as|cut into)\b/i)[0]!;
    const ws = words(name).map(stem).filter((w) => !STOP.has(w));
    if (!ws.length || ws.length > 7) return;
    const head = ws[ws.length - 1]!;
    if (!text.has(head)) return;
    hits.push({
      index,
      head,
      score: ws.filter((w) => text.has(w)).length,
      section: ing.section ? words(ing.section).filter((w) => sectionWords.has(stem(w))).length : 0,
    });
  });
  const keep = hits.filter((h) => {
    const rivals = hits.filter((r) => r.head === h.head);
    if (rivals.length === 1) return true;
    const closest = Math.max(...rivals.map((r) => r.section));
    const pool = rivals.filter((r) => r.section === closest);
    return pool.includes(h) && h.score === Math.max(...pool.map((r) => r.score));
  });
  return keep.map((h) => h.index);
}
