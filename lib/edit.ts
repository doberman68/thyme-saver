import type { Recipe, Step } from "./extract/types";
import { parseIngredients } from "./extract/ingredients";
import { detectTimerSeconds } from "./extract/timers";
import { tidy } from "./scale";

export type RecipeDraft = { title: string; servings: string; ingredients: string; steps: string };

function toLines<T extends { section?: string }>(items: T[], text: (t: T) => string): string {
  const out: string[] = [];
  let section: string | undefined;
  for (const it of items) {
    if (it.section && it.section !== section) out.push(...(out.length ? [""] : []), `${it.section}:`);
    section = it.section;
    out.push(text(it));
  }
  return out.join("\n");
}

/** A recipe as plain text boxes: one line each, headings end with a colon. */
export function toDraft(r: Recipe): RecipeDraft {
  return {
    title: r.title,
    servings: r.yield ? String(r.yield.amount) : "",
    ingredients: toLines(r.ingredients, (i) => tidy(i.raw)),
    steps: toLines(r.steps, (s) => s.text),
  };
}

const lines = (s: string) => s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

/** The draft back as a recipe, or what's missing. Steps that didn't change keep their timers. */
export function applyDraft(r: Recipe, d: RecipeDraft): { recipe: Recipe } | { error: string } {
  const title = d.title.trim();
  if (!title) return { error: "Give the recipe a name." };
  const ingredients = parseIngredients([{ items: lines(d.ingredients) }]);
  if (!ingredients.length) return { error: "Add at least one ingredient." };
  const old = new Map(r.steps.map((s) => [s.text, s]));
  const steps: Step[] = [];
  let section: string | undefined;
  for (const line of lines(d.steps)) {
    if (/:$/.test(line) && line.length < 60 && !old.has(line)) {
      section = line.slice(0, -1).trim();
      continue;
    }
    const timerSeconds = old.get(line)?.timerSeconds ?? detectTimerSeconds(line);
    steps.push({ text: line, ...(section ? { section } : {}), ...(timerSeconds ? { timerSeconds } : {}) });
  }
  if (!steps.length) return { error: "Add at least one step." };
  const n = Number(d.servings.replace(",", "."));
  const amount = Number.isFinite(n) && n > 0 ? n : undefined;
  return { recipe: { ...r, title, ingredients, steps, yield: amount ? { amount, unit: r.yield?.unit ?? "servings" } : undefined } };
}
