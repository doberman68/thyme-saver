import type { CheerioAPI } from "cheerio";
import type { RawRecipe } from "./types";

type Node = Record<string, unknown>;

/** Parse JSON that real sites emit: comments, CDATA, raw newlines in strings, trailing commas. */
export function parseLooseJson(text: string): unknown {
  const attempts = [
    text,
    text.replace(/^\s*<!\[CDATA\[|\]\]>\s*$/g, "").replace(/^\s*\/\/.*$/gm, ""),
  ];
  const repaired = (attempts[1] as string)
    .replace(/[\u0000-\u0019]+/g, " ") // raw control chars inside strings
    .replace(/,\s*([}\]])/g, "$1") // trailing commas
    .replace(/;\s*$/, "");
  attempts.push(repaired);
  for (const a of attempts) {
    try {
      return JSON.parse(a);
    } catch {
      /* try next */
    }
  }
  // Last resort: some pages concatenate several objects in one script tag.
  try {
    return JSON.parse(`[${repaired.replace(/}\s*{/g, "},{")}]`);
  } catch {
    return undefined;
  }
}

function isType(node: Node, type: string): boolean {
  const t = node["@type"];
  const types = Array.isArray(t) ? t : [t];
  return types.some((x) => typeof x === "string" && x.replace(/^.*[/:]/, "").toLowerCase() === type.toLowerCase());
}

function walk(value: unknown, visit: (n: Node) => void, seen = new Set<unknown>()): void {
  if (!value || typeof value !== "object" || seen.has(value)) return;
  seen.add(value);
  if (Array.isArray(value)) {
    for (const v of value) walk(v, visit, seen);
    return;
  }
  const node = value as Node;
  visit(node);
  for (const key of ["@graph", "mainEntity", "mainEntityOfPage", "hasPart", "itemListElement", "about"]) {
    if (key in node) walk(node[key], visit, seen);
  }
}

/** Replace {"@id": "..."} references with the full node from the same document graph. */
function resolveRefs(value: unknown, byId: Map<string, Node>, depth = 0): unknown {
  if (depth > 4 || value == null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map((v) => resolveRefs(v, byId, depth + 1));
  const node = value as Node;
  const id = node["@id"];
  if (typeof id === "string" && Object.keys(node).length === 1 && byId.has(id)) {
    return byId.get(id);
  }
  return value;
}

export function extractJsonLd($: CheerioAPI): RawRecipe | undefined {
  const docs: unknown[] = [];
  $('script[type="application/ld+json"], script[type="application/ld+json; charset=utf-8"]').each((_, el) => {
    const parsed = parseLooseJson($(el).text());
    if (parsed !== undefined) docs.push(parsed);
  });

  const byId = new Map<string, Node>();
  const recipes: Node[] = [];
  for (const doc of docs) {
    walk(doc, (n) => {
      if (typeof n["@id"] === "string" && Object.keys(n).length > 1) byId.set(n["@id"] as string, n);
      if (isType(n, "Recipe")) recipes.push(n);
    });
  }
  if (!recipes.length) return undefined;

  // Prefer the recipe with the most content (some pages list related recipes too).
  const score = (r: Node) =>
    (Array.isArray(r.recipeIngredient) ? r.recipeIngredient.length : 0) + (r.recipeInstructions ? 5 : 0);
  const best = recipes.sort((a, b) => score(b) - score(a))[0]!;

  return {
    name: best.name ?? best.headline,
    description: best.description,
    author: resolveRefs(best.author, byId),
    image: resolveRefs(best.image ?? best.thumbnailUrl, byId),
    recipeYield: best.recipeYield ?? best.yield,
    prepTime: best.prepTime,
    cookTime: best.cookTime,
    totalTime: best.totalTime,
    recipeIngredient: best.recipeIngredient ?? best.ingredients,
    recipeInstructions: resolveRefs(best.recipeInstructions, byId),
    recipeCategory: best.recipeCategory,
    recipeCuisine: best.recipeCuisine,
    keywords: best.keywords,
    url: best.url,
  };
}
