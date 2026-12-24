import type { RawRecipe } from "./types";

const ING_HEAD = /^(ingredients?|you(?:'|’)ll need|what you need)\s*:?\s*$/i;
const STEP_HEAD = /^(instructions?|directions?|method|steps|preparation|how to make it)\s*:?\s*$/i;
const QTY_START = /^[\s•\-*▢]*(\d|[½¼¾⅓⅔⅛]|a\s|an\s|one\s|pinch|dash|salt)/i;

/** Pasted recipe text → RawRecipe. Uses headings when present, else a quantity heuristic. */
export function parsePlainText(text: string): RawRecipe {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const title = lines[0] && !ING_HEAD.test(lines[0]) ? lines[0] : "Pasted recipe";
  const ingIdx = lines.findIndex((l) => ING_HEAD.test(l));
  const stepIdx = lines.findIndex((l) => STEP_HEAD.test(l));

  let ingredients: string[] = [];
  let steps: string[] = [];
  if (ingIdx >= 0 && stepIdx > ingIdx) {
    ingredients = lines.slice(ingIdx + 1, stepIdx);
    steps = lines.slice(stepIdx + 1);
  } else if (stepIdx >= 0 && ingIdx > stepIdx) {
    steps = lines.slice(stepIdx + 1, ingIdx);
    ingredients = lines.slice(ingIdx + 1);
  } else {
    const body = lines.slice(1);
    ingredients = body.filter((l) => QTY_START.test(l) && l.length < 120);
    steps = body.filter((l) => !ingredients.includes(l));
  }
  return { name: title, recipeIngredient: ingredients, recipeInstructions: steps.join("\n") };
}
