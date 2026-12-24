import type { CheerioAPI, Cheerio } from "cheerio";
import type { AnyNode } from "domhandler";
import type { RawRecipe } from "./types";
import { cleanText } from "./text";

type Group = { section?: string; items: string[] };

function imgSrc(el: Cheerio<AnyNode>): string | undefined {
  const img = el.is("img") ? el : el.find("img").first();
  if (!img.length) return undefined;
  const srcset = img.attr("data-srcset") ?? img.attr("srcset");
  const fromSet = srcset?.split(",").map((s) => s.trim().split(/\s+/)[0]).filter(Boolean).pop();
  return img.attr("data-lazy-src") ?? img.attr("data-src") ?? fromSet ?? img.attr("src");
}

/**
 * Walk a container in document order. Headings start a new section; list items become entries.
 */
function groupedList($: CheerioAPI, container: Cheerio<AnyNode>, headingSel: string, itemSel: string): Group[] {
  const groups: Group[] = [];
  let current: Group = { items: [] };
  container.find(`${headingSel}, ${itemSel}`).each((_, el) => {
    const $el = $(el);
    if ($el.is(headingSel)) {
      if (current.items.length || current.section) groups.push(current);
      const title = cleanText($el.text()).replace(/:$/, "");
      current = { section: title || undefined, items: [] };
    } else {
      // Skip nested items that will also match (li inside li).
      if ($el.parents(itemSel).length) return;
      const text = cleanText($el.html() ?? "");
      if (text) current.items.push(text);
    }
  });
  if (current.items.length) groups.push(current);
  return groups.filter((g) => g.items.length);
}

function stepsFromGroups(groups: Group[]): unknown {
  return groups.map((g) => ({
    "@type": "HowToSection",
    name: g.section,
    itemListElement: g.items.map((text) => ({ "@type": "HowToStep", text })),
  }));
}

function text($: CheerioAPI, root: Cheerio<AnyNode>, sel: string): string | undefined {
  const t = cleanText(root.find(sel).first().text());
  return t || undefined;
}

function wprm($: CheerioAPI): RawRecipe | undefined {
  const root = $(".wprm-recipe").first();
  if (!root.length) return undefined;
  const time = (kind: string) => {
    const c = root.find(`.wprm-recipe-${kind}_time-container, .wprm-recipe-${kind}-time-container`).first();
    if (!c.length) return undefined;
    const h = cleanText(c.find(`.wprm-recipe-${kind}_time-hours`).text());
    const m = cleanText(c.find(`.wprm-recipe-${kind}_time-minutes`).text());
    if (h || m) return (parseFloat(h) || 0) * 60 + (parseFloat(m) || 0);
    return cleanText(c.text());
  };
  const servings = text($, root, ".wprm-recipe-servings");
  const servingsUnit = text($, root, ".wprm-recipe-servings-unit");
  return {
    name: text($, root, ".wprm-recipe-name"),
    description: text($, root, ".wprm-recipe-summary"),
    author: text($, root, ".wprm-recipe-author"),
    image: imgSrc(root.find(".wprm-recipe-image").first()),
    recipeYield: servings ? `${servings} ${servingsUnit ?? "servings"}` : undefined,
    prepTime: time("prep"),
    cookTime: time("cook"),
    totalTime: time("total"),
    ingredientGroups: groupedList($, root.find(".wprm-recipe-ingredients-container").first(), ".wprm-recipe-group-name", "li.wprm-recipe-ingredient"),
    recipeInstructions: stepsFromGroups(
      groupedList($, root.find(".wprm-recipe-instructions-container").first(), ".wprm-recipe-group-name", "li.wprm-recipe-instruction"),
    ),
    recipeCategory: text($, root, ".wprm-recipe-course"),
    recipeCuisine: text($, root, ".wprm-recipe-cuisine"),
  };
}

function tasty($: CheerioAPI): RawRecipe | undefined {
  const root = $(".tasty-recipes").first();
  if (!root.length) return undefined;
  return {
    name: text($, root, ".tasty-recipes-title, .tasty-recipes-entry-header h2"),
    description: text($, root, ".tasty-recipes-description, .tasty-recipes-description-body"),
    author: text($, root, ".tasty-recipes-author-name"),
    image: imgSrc(root.find(".tasty-recipes-image").first()),
    recipeYield: text($, root, ".tasty-recipes-yield"),
    prepTime: text($, root, ".tasty-recipes-prep-time"),
    cookTime: text($, root, ".tasty-recipes-cook-time"),
    totalTime: text($, root, ".tasty-recipes-total-time"),
    ingredientGroups: groupedList($, root.find(".tasty-recipes-ingredients, .tasty-recipe-ingredients").first(), "h3, h4", "li"),
    recipeInstructions: stepsFromGroups(
      groupedList($, root.find(".tasty-recipes-instructions, .tasty-recipe-instructions").first(), "h3, h4", "li"),
    ),
    recipeCategory: text($, root, ".tasty-recipes-category"),
    recipeCuisine: text($, root, ".tasty-recipes-cuisine"),
  };
}

function mediavine($: CheerioAPI): RawRecipe | undefined {
  const root = $(".mv-create-card").first();
  if (!root.length) return undefined;
  const time = (kind: string) => text($, root, `.mv-create-time-${kind} .mv-create-time-format`);
  return {
    name: text($, root, ".mv-create-title"),
    description: text($, root, ".mv-create-description"),
    author: text($, root, ".mv-create-author, .mv-create-author-name"),
    image: imgSrc(root.find(".mv-create-image").first()),
    recipeYield: text($, root, ".mv-create-yield"),
    prepTime: time("prep"),
    cookTime: time("active") ?? time("cook"),
    totalTime: time("total"),
    ingredientGroups: groupedList($, root.find(".mv-create-ingredients").first(), "h3, h4", "li"),
    recipeInstructions: stepsFromGroups(groupedList($, root.find(".mv-create-instructions").first(), "h3, h4", "li")),
  };
}

/** Known WordPress recipe plugin markup, tried in order. */
export function extractHeuristic($: CheerioAPI): RawRecipe | undefined {
  for (const fn of [wprm, tasty, mediavine]) {
    const r = fn($);
    if (r) return r;
  }
  return undefined;
}
