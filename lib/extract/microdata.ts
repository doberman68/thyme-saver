import type { CheerioAPI, Cheerio } from "cheerio";
import type { AnyNode } from "domhandler";
import type { RawRecipe } from "./types";

/** schema.org Recipe in microdata (itemscope/itemprop). */
export function extractMicrodata($: CheerioAPI): RawRecipe | undefined {
  const root = $('[itemtype*="schema.org/Recipe" i]').first();
  if (!root.length) return undefined;

  // Only props that belong to this item, not to nested itemscopes (e.g. author Person, NutritionInformation).
  const own = (prop: string): Cheerio<AnyNode> =>
    root.find(`[itemprop~="${prop}"]`).filter((_, el) => {
      const scope = $(el).parent().closest("[itemscope]");
      return scope.length > 0 && scope.get(0) === root.get(0);
    });

  const value = (el: Cheerio<AnyNode>): string | undefined => {
    if (!el.length) return undefined;
    const attr = el.attr("content") ?? el.attr("datetime") ?? el.attr("src") ?? el.attr("href");
    return attr ?? el.text();
  };
  const values = (prop: string) => own(prop).toArray().map((el) => value($(el)) ?? "");

  const authorEl = own("author").first();
  const author = authorEl.is("[itemscope]") ? value(authorEl.find('[itemprop="name"]').first()) : value(authorEl);

  let instructionEls = own("recipeInstructions");
  // Jetpack recipe cards tag everything except the steps; they carry the h-recipe class instead.
  if (!instructionEls.length) instructionEls = root.find(".e-instructions, .jetpack-recipe-directions").first();
  let instructions: unknown;
  if (instructionEls.length === 1 && instructionEls.find("li").length) {
    instructions = instructionEls.find("li").toArray().map((li) => $(li).text());
  } else {
    instructions = instructionEls.toArray().map((el) => $(el).attr("content") ?? $(el).html() ?? "");
  }

  const ingredients = values("recipeIngredient");
  return {
    name: value(own("name").first()),
    description: value(own("description").first()),
    author,
    image: value(own("image").first()),
    recipeYield: value(own("recipeYield").first()),
    prepTime: value(own("prepTime").first()),
    cookTime: value(own("cookTime").first()),
    totalTime: value(own("totalTime").first()),
    recipeIngredient: ingredients.length ? ingredients : values("ingredients"),
    recipeInstructions: instructions,
    recipeCategory: values("recipeCategory"),
    recipeCuisine: values("recipeCuisine"),
    keywords: value(own("keywords").first()),
  };
}
