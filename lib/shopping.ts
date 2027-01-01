"use client";
import type { Ingredient, Recipe } from "./extract/types";
import { createStore } from "./store";
import { sumAmounts } from "./units";

/** One thing one recipe (or the cook) asked for. Lines for the same thing are merged when shown. */
export type ShoppingLine = {
  id: string;
  name: string;
  quantity?: number;
  unit?: string;
  recipeId?: string;
  recipeTitle?: string;
  done?: boolean;
};

export const shoppingStore = createStore<ShoppingLine[]>("thyme-saver:shopping:v1", [], Array.isArray);

export const AISLES = ["Produce", "Meat and fish", "Dairy and eggs", "Bakery", "Pantry", "Spices and baking", "Frozen", "Drinks", "Other"] as const;
export type Aisle = (typeof AISLES)[number];

// First match wins, so "chicken broth" is pantry before "chicken" is meat, and "black pepper" is a spice.
const AISLE_WORDS: [RegExp, Aisle][] = [
  [/\bfrozen\b|ice cream|puff pastry/, "Frozen"],
  [/\b(broth|stock|bouillon|canned|cans?|paste|crushed tomatoes|diced tomatoes|sun.?dried|sauce|salsa|ketchup|mustard(?! greens)|mayonnaise|mayo|vinegar|soy|tamari|mirin|sriracha|worcestershire|pesto|peanut butter|almond butter|coconut milk|condensed milk|evaporated milk|jam|honey|maple syrup|molasses|corn syrup|oil|cooking spray|olives|capers|pickles?|tahini)\b/, "Pantry"],
  [/\b(powder|powdered|ground (cinnamon|allspice|nutmeg|cumin|ginger|cloves|coriander|mustard|black|white)|black pepper|white pepper|ground pepper|red pepper flakes|crushed red pepper|dried (?!ancho|guajillo|chil|fruit|cran|apric|bean|pasta|sun)|salt|seasoning|paprika|cumin|cinnamon|nutmeg|allspice|oregano|turmeric|cayenne|vanilla|almond extract|extract|baking soda|yeast|cocoa|chocolate|sugar|flour|corn ?starch|sprinkles|masa|cardamom|bay lea(f|ves)|sage|cream of tartar|flaxseed|seeds?)\b/, "Spices and baking"],
  [/(^|black |white |cracked |ground )pepper$/, "Spices and baking"],
  [/\b(butternut|eggplants?|cauliflower|sunflower)\b/, "Produce"],
  [/\b(pasta|penne|spaghetti|macaroni|noodles?|rice|quinoa|couscous|oats|lentils|beans|chickpeas|bread ?crumbs|panko|croutons|crackers|chips|nuts|walnuts|pecans|almonds|cashews|peanuts|raisins|cranberries|cereal|dried|chia)\b/, "Pantry"],
  [/\b(eggs?|milk|butter|buttermilk|cheese|cheddar|mozzarella|parmesan|ricotta|feta|cream|half.and.half|yogurt|ghee|creme fraiche)\b/, "Dairy and eggs"],
  [/\b(chicken|beef|pork|turkey|lamb|veal|bacon|ham|sausage|prosciutto|steak|roast|ribs|chorizo|fish|salmon|tuna|cod|shrimp|prawns?|crab|mussels|clams|tofu|anchov(y|ies))\b/, "Meat and fish"],
  [/\b(bread|buns?|rolls?|bagels?|tortillas?|pita|naan|baguette|brioche|pie crusts?)\b/, "Bakery"],
  [/\b(wine|beer|whiskey|whisky|rum|vodka|bourbon|brandy|juice box|soda water|sparkling|coffee|tea)\b/, "Drinks"],
  [/\b(onions?|shallots?|garlic|scallions?|leeks?|chives?|ginger|carrots?|celery|potato(es)?|tomato(es)?|peppers?|chil(e|i|es|is|ies)|jalape.os?|poblano|cucumbers?|zucchini|squash|spinach|kale|lettuce|arugula|cabbage|broccoli|fennel|beets?|radish(es)?|mushrooms?|peas|corn|avocados?|lemons?|limes?|oranges?|apples?|bananas?|berries|strawberries|blueberries|raspberries|pears?|peach(es)?|mango(es)?|grapes?|pineapple|herbs?|basil|parsley|cilantro|thyme|rosemary|dill|mint|greens|sprouts?|asparagus|juice|zest|pumpkin)\b/, "Produce"],
];

export function aisleFor(name: string): Aisle {
  const n = name.toLowerCase();
  // "lemon juice" means a lemon, not a carton.
  if (/^(fresh )?(lemon|lime|orange) (juice|zest)/.test(n)) return "Produce";
  for (const [re, aisle] of AISLE_WORDS) if (re.test(n)) return aisle;
  return "Other";
}

const PREP =
  /\b(king arthur|freshly|fresh|finely|coarsely|roughly|thinly|thickly|lightly|chopped|minced|diced|sliced|grated|shredded|cracked|packed|peeled|pitted|softened|melted|chilled|cold|warm|hot|lukewarm|boiling|room temperature|large|medium|small|ripe|boneless|skinless|bone-in|skin-on|part-skim|raw|pure|optional|of)\b,?/g;

/** The name as you'd write it on a list, and the key that says two lines are the same thing. */
export function shopName(raw: string): { name: string; key: string } {
  let n = raw
    .toLowerCase()
    .replace(/\(.*?\)/g, " ")
    .replace(/’/g, "'")
    .replace(/^optional:\s*/, "")
    .replace(/^(.{4,}?),? (?:for|cut into|to taste|such as)\b.*$/, "$1")
    .replace(/^(bunch|recipe) /, "")
    .replace(/\ball purpose\b/g, "all-purpose")
    .replace(PREP, " ")
    .replace(/[,\s&]+$/g, "")
    .replace(/^[\s,&-]+/, "")
    .replace(/\s*,\s*/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
  if (/^(kosher|sea|table|fine sea|flaky)? ?salt$/.test(n)) n = "salt";
  if (/^(ground )?(black )?pepper$/.test(n)) n = "black pepper";
  if (/^unbleached /.test(n)) n = n.slice(11);
  if (/^garlic cloves?$|^cloves? garlic$/.test(n)) n = "garlic";
  if (/^vanilla$/.test(n)) n = "vanilla extract";
  if (/^(crushed )?red pepper( flakes)?$/.test(n) && /crushed|flake/.test(n)) n = "crushed red pepper flakes";
  n = n.replace(/\b(parmesan|cheddar|mozzarella|ricotta|feta|gruyere) cheese$/, "$1");
  if (!n) n = raw.trim().toLowerCase();
  const key = n.replace(/\b(\w{3,}?)(oes|ies|s)\b/g, (all, stem: string, end: string) =>
    /(ss|us)$/.test(all) ? all : end === "ies" ? `${stem}y` : end === "oes" ? `${stem}o` : stem,
  );
  return { name: n, key };
}

const isWater = (name: string) => /^((boiling|warm|cold|hot|chilled|lukewarm|ice|tap) )*water$/i.test(name.trim());

/** A recipe's ingredients as list lines. Water is skipped, and anything in `have`. */
export function linesFor(recipe: Recipe, factor: number, have: ReadonlySet<number> = new Set()): ShoppingLine[] {
  return recipe.ingredients.flatMap((ing: Ingredient, i) => {
    if (have.has(i) || isWater(ing.name)) return [];
    const { name } = shopName(ing.name);
    const garlicCloves = /garlic cloves?/i.test(ing.name) && (!ing.unit || /^(large|medium|small)$/i.test(ing.unit));
    const q = ing.quantityMax ?? ing.quantity;
    return [
      {
        id: crypto.randomUUID(),
        name,
        ...(q != null ? { quantity: q * factor } : {}),
        ...(garlicCloves ? { unit: "clove" } : /^bunch /i.test(ing.name) ? { unit: "bunch" } : ing.unit ? { unit: ing.unit } : {}),
        recipeId: recipe.id,
        recipeTitle: recipe.title,
      },
    ];
  });
}

/** Put recipes on the list. A recipe already there is replaced, so tapping twice never doubles it. */
export function addRecipes(adds: { recipe: Recipe; factor: number; have?: ReadonlySet<number> }[]): { count: number; undo: () => void } {
  const before = shoppingStore.get();
  const ids = new Set(adds.map((a) => a.recipe.id));
  const fresh = adds.flatMap((a) => linesFor(a.recipe, a.factor, a.have));
  const ok = shoppingStore.set([...before.filter((l) => !l.recipeId || !ids.has(l.recipeId)), ...fresh]);
  return { count: ok ? fresh.length : 0, undo: () => shoppingStore.set(before) };
}

export function addManual(text: string): void {
  const names = text.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);
  shoppingStore.update((l) => [...l, ...names.map((name) => ({ id: crypto.randomUUID(), name }))]);
}

export type ShoppingItem = { key: string; name: string; amount: string; aisle: Aisle; done: boolean; ids: string[]; from: string[] };

/**
 * Merge lines for the same thing, keeping what you bought apart from what
 * you still need, and sort them the way a store is laid out.
 */
export function groupByAisle(lines: ShoppingLine[]): { aisle: Aisle; items: ShoppingItem[] }[] {
  const byKey = new Map<string, ShoppingLine[]>();
  for (const l of lines) {
    const key = `${shopName(l.name).key}${l.done ? ":done" : ""}`;
    byKey.set(key, [...(byKey.get(key) ?? []), l]);
  }
  const items: ShoppingItem[] = [...byKey].map(([key, ls]) => ({
    key,
    name: ls[0]!.recipeId ? shopName(ls[0]!.name).name : ls[0]!.name,
    amount: sumAmounts(ls),
    aisle: aisleFor(ls[0]!.name),
    done: !!ls[0]!.done,
    ids: ls.map((l) => l.id),
    from: [...new Set(ls.map((l) => l.recipeTitle).filter((t): t is string => !!t))],
  }));
  return AISLES.map((aisle) => ({ aisle, items: items.filter((i) => i.aisle === aisle).sort((a, b) => a.name.localeCompare(b.name)) })).filter((g) => g.items.length);
}

export function setDone(ids: string[], done: boolean): void {
  const set = new Set(ids);
  shoppingStore.update((l) => l.map((x) => (set.has(x.id) ? { ...x, done } : x)));
}

/** The list as text for Messages, Notes or Reminders. */
export function listAsText(groups: ReturnType<typeof groupByAisle>): string {
  return groups
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.done) }))
    .filter((g) => g.items.length)
    .map((g) => `${g.aisle}\n${g.items.map((i) => `- ${i.name}${i.amount ? `, ${i.amount}` : ""}`).join("\n")}`)
    .join("\n\n");
}
