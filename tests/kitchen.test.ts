import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractFromHtml, extractFromText } from "@/lib/extract";
import type { Ingredient } from "@/lib/extract/types";
import { addDays, weekOf } from "@/lib/dates";
import { applyDraft, toDraft } from "@/lib/edit";
import { recipeToMarkdown } from "@/lib/obsidian";
import { plannedFactors } from "@/lib/plan";
import { liveProgress } from "@/lib/progress";
import { courseName, filterSaved, type SavedRecipe } from "@/lib/saved";
import { aisleFor, groupByAisle, linesFor, listAsText, shopName, type ShoppingLine } from "@/lib/shopping";
import { ingredientsForStep } from "@/lib/stepIngredients";
import { ingredientLine, stepText, sumAmounts } from "@/lib/units";

const ing = (raw: string, quantity: number | undefined, unit: string | undefined, name: string): Ingredient => ({ raw, name, ...(quantity != null ? { quantity } : {}), ...(unit ? { unit } : {}) });
const line = (name: string, quantity?: number, unit?: string, recipeTitle = "A"): ShoppingLine => ({ id: `${name}${quantity}${recipeTitle}`, name, quantity, unit, recipeId: recipeTitle, recipeTitle });

describe("metric", () => {
  it.each([
    [ing("2 cups (240g) all-purpose flour", 2, "cups", "all-purpose flour"), 1, "240 g all-purpose flour"],
    [ing("2 cups (240g) all-purpose flour", 2, "cups", "all-purpose flour"), 2, "480 g all-purpose flour"],
    [ing("1 3/4 cups (7 ounces or 200 grams) cheddar", 1.75, "cups", "cheddar"), 2, "400 g cheddar"],
    [ing("1 cup granulated sugar", 1, "cup", "granulated sugar"), 1, "200 g granulated sugar"],
    [ing("3 cups milk", 3, "cups", "milk"), 1, "710 ml milk"],
    [ing("2 pounds ground beef", 2, "pounds", "ground beef"), 2, "1.81 kg ground beef"],
    [ing("3 cups fresh spinach", 3, "cups", "fresh spinach"), 1, "3 cups fresh spinach"],
    [ing("1 teaspoon salt", 1, "teaspoon", "salt"), 1, "1 teaspoon salt"],
    [ing("2 eggs", 2, undefined, "eggs"), 1, "2  eggs"],
  ])("%o × %s", (i, factor, out) => {
    const l = ingredientLine(i, factor, "metric");
    expect(`${l.amount} ${l.unit ?? ""} ${l.rest}`).toBe(out);
  });
  it("converts oven temperatures, and keeps Celsius the site already gives", () => {
    expect(stepText("Bake at 350°F for 20 minutes.", "metric")).toBe("Bake at 175°C for 20 minutes.");
    expect(stepText("Heat oven to 400°F (200°C).", "metric")).toBe("Heat oven to 200°C.");
    expect(stepText("Cook to 165 degrees F.", "metric")).toBe("Cook to 74°C.");
    expect(stepText("Bake at 350°F.", "original")).toBe("Bake at 350°F.");
  });
});

describe("shopping list", () => {
  it("adds up what measures the same thing", () => {
    expect(sumAmounts([{ quantity: 1, unit: "cup" }, { quantity: 4, unit: "Tbsp" }])).toBe("1¼ cups");
    expect(sumAmounts([{ quantity: 12, unit: "ounces" }, { quantity: 1, unit: "lb." }])).toBe("1¾ lb");
    expect(sumAmounts([{ quantity: 200, unit: "g" }, { quantity: 900, unit: "grams" }])).toBe("1.1 kg");
    expect(sumAmounts([{ quantity: 2, unit: "large" }, { quantity: 1 }])).toBe("3");
    expect(sumAmounts([{ quantity: 1, unit: "can" }, { quantity: 1, unit: "cans" }])).toBe("2 cans");
    expect(sumAmounts([{ quantity: 2, unit: "tbsp" }, { quantity: 2, unit: "cans" }])).toBe("2 tbsp + 2 cans");
    expect(sumAmounts([{}])).toBe("");
  });
  it("knows two names for one thing", () => {
    for (const [a, b] of [["garlic cloves", "garlic"], ["Kosher salt", "table salt"], ["large eggs", "egg"], ["yellow onions", "yellow onion"], ["all purpose flour", "all-purpose flour"], ["tomatoes", "tomato"], ["grated Parmesan cheese", "Parmesan"]] as const)
      expect(shopName(a).key, a).toBe(shopName(b).key);
    expect(shopName("brown sugar").key).not.toBe(shopName("granulated sugar").key);
    expect(shopName("Brussels sprouts").name).toBe("brussels sprouts");
  });
  it.each([
    ["yellow onion", "Produce"], ["black pepper", "Spices and baking"], ["poblano pepper", "Produce"], ["chicken breast", "Meat and fish"], ["chicken broth", "Pantry"],
    ["butter", "Dairy and eggs"], ["peanut butter", "Pantry"], ["garlic powder", "Spices and baking"], ["lemon juice", "Produce"], ["frozen peas", "Frozen"],
    ["tomato paste", "Pantry"], ["eggplant", "Produce"], ["hamburger buns", "Bakery"], ["paper towels", "Other"],
  ])("%s → %s", (name, aisle) => expect(aisleFor(name)).toBe(aisle));
  it("merges recipes, skips water and what you have", () => {
    const r = extractFromText("Soup\n\nIngredients\n2 cups boiling water\n1 onion\n2 cups chicken broth\n\nInstructions\nBoil.");
    expect(linesFor(r, 2, new Set([1])).map((l) => [l.name, l.quantity])).toEqual([["chicken broth", 4]]);
    const groups = groupByAisle([line("egg", 1, "large"), line("eggs", 2, undefined, "B"), { ...line("milk", 1, "cup"), done: true }]);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.items[0]).toMatchObject({ name: "egg", amount: "3", from: ["A", "B"] });
    expect(listAsText(groups)).toBe("Dairy and eggs\n- egg, 3");
  });
});

describe("review fixes", () => {
  const flour = extractFromText("Bread\n\nIngredients\n2 cups (240 g, sifted) flour\n1 cup (120 g) rye flour\n\nInstructions\nMix it well.").ingredients;
  it("scales printed weights, with or without a note", () => {
    expect(ingredientLine(flour[0]!, 2, "metric")).toMatchObject({ amount: "480", unit: "g" });
    expect(ingredientLine(flour[1]!, 2, "metric")).toMatchObject({ amount: "240", unit: "g" });
    expect(ingredientLine(flour[0]!, 2).rest).toContain("(480 g, sifted)");
    expect(ingredientLine(flour[1]!, 2).rest).toContain("(240 g)");
  });
  it("only counts what's still to buy", () => {
    const milk = (id: string, done?: boolean): ShoppingLine => ({ id, name: "milk", quantity: 1, unit: "cup", done });
    const groups = groupByAisle([milk("a", true), milk("b")]);
    expect(listAsText(groups)).toBe("Dairy and eggs\n- milk, 1 cup");
    expect(groups[0]!.items.map((i) => i.done).sort()).toEqual([false, true]);
  });
  it("starts over after a day", () => {
    const p = { factor: 2, checked: [1], step: 3, at: 1000 };
    expect(liveProgress(p, 2000)).toBe(p);
    expect(liveProgress(p, 1000 + 86400000)).toMatchObject({ factor: 1, checked: [], step: null });
  });
});

describe("step ingredients", () => {
  const list = [ing("", 1, "cup", "brown sugar"), ing("", 1, "cup", "granulated sugar"), ing("", 2, "cups", "all-purpose flour"), { ...ing("", 2, "tbsp", "butter"), section: "Glaze" }, { ...ing("", 1, "cup", "butter"), section: "Dough" }];
  it("picks the one the step means", () => {
    expect(ingredientsForStep({ text: "Whisk the brown sugar into the flour." }, list)).toEqual([0, 2]);
    expect(ingredientsForStep({ text: "Melt the butter.", section: "For the glaze" }, list)).toEqual([3]);
    expect(ingredientsForStep({ text: "Make the dough: melt the butter." }, list)).toEqual([4]);
    expect(ingredientsForStep({ text: "Preheat the oven." }, list)).toEqual([]);
  });
});

describe("plan", () => {
  it("weeks run Monday to Sunday, across months and clock changes", () => {
    expect(weekOf("2027-01-01")).toEqual(["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
    expect(weekOf("2027-01-03")[0]).toBe("2026-12-28");
    expect(addDays("2027-03-13", 2)).toBe("2027-03-15");
  });
  it("adds up the same recipe on two days", () => {
    const e = (recipeId: string | undefined, factor: number) => ({ id: "x", title: "t", recipeId, factor });
    expect([...plannedFactors({ a: [e("chili", 1), e(undefined, 1)], b: [e("chili", 0.5)], c: [e("pie", 1)] }, ["a", "b"])]).toEqual([["chili", 1.5]]);
  });
});

const recipe = extractFromText("Pancakes\n\nIngredients\n2 cups flour\n2 eggs\n\nInstructions\nMix everything.\nCook for 3 minutes per side.");
describe("editing", () => {
  it("comes back unchanged when nothing was edited", () => {
    const r = applyDraft(recipe, toDraft(recipe));
    expect("recipe" in r && { i: r.recipe.ingredients, s: r.recipe.steps }).toEqual({ i: recipe.ingredients, s: recipe.steps });
  });
  it("reads amounts, headings and timers in new lines", () => {
    const d = toDraft(recipe);
    const r = applyDraft(recipe, { ...d, servings: "4", ingredients: `${d.ingredients}\nTopping:\n1/2 cup maple syrup`, steps: "Rest for 10 minutes." });
    if (!("recipe" in r)) throw new Error(r.error);
    expect(r.recipe.ingredients[2]).toMatchObject({ quantity: 0.5, unit: "cup", section: "Topping" });
    expect(r.recipe.steps).toEqual([{ text: "Rest for 10 minutes.", timerSeconds: 600 }]);
    expect(r.recipe.yield).toEqual({ amount: 4, unit: "servings" });
  });
  it("says what's missing", () => {
    expect(applyDraft(recipe, { ...toDraft(recipe), steps: " \n" })).toEqual({ error: "Add at least one step." });
  });
  const fixture = "tests/fixtures/budgetbytes-chicken-pot-pie.html";
  it.skipIf(!existsSync(fixture))("keeps every section and amount of a real recipe", () => {
    const real = extractFromHtml(readFileSync(fixture, "utf8"), "https://www.budgetbytes.com/chicken-pot-pie/");
    const r = applyDraft(real, toDraft(real));
    if (!("recipe" in r)) throw new Error(r.error);
    expect(r.recipe.ingredients.map((i) => [i.section, i.quantity, i.unit, i.name])).toEqual(real.ingredients.map((i) => [i.section, i.quantity, i.unit, i.name]));
    expect(r.recipe.steps).toEqual(real.steps);
  });
});

describe("library", () => {
  const save = (title: string, o: Partial<SavedRecipe> = {}): SavedRecipe => ({ ...recipe, id: title, title, savedAt: title, ...o });
  const list = [save("Chili", { rating: 3, times: { totalMin: 100 } }), save("Pancakes", { favorite: true, rating: 5, times: { totalMin: 20 } })];
  it("filters and sorts", () => {
    expect(filterSaved(list, { favorites: true }).map((r) => r.title)).toEqual(["Pancakes"]);
    expect(filterSaved(list, { quick: true }).map((r) => r.title)).toEqual(["Pancakes"]);
    expect(filterSaved(list, { query: "flour, egg" })).toHaveLength(2);
    expect(filterSaved(list, { query: "chili, egg" })).toHaveLength(1);
    expect(filterSaved(list, { sort: "rating" })[0]!.title).toBe("Pancakes");
    expect(courseName("main-dish")).toBe(courseName("Main Course"));
  });
  it("puts your rating and notes in the Obsidian note", () => {
    const md = recipeToMarkdown(save("Chili", { rating: 4, notes: "Less salt", cooked: ["2026-12-30", "2027-01-01"] }), { keywords: [], ai: false });
    for (const s of ["status: tried", 'rating: ["⭐⭐⭐⭐"]', "last_made: 2027-01-01", "- **Tried on:** 2026-12-30, 2027-01-01", "what I'd change:** Less salt"]) expect(md).toContain(s);
  });
});
