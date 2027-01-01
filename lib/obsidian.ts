import type { Ingredient, Recipe } from "./extract/types";
import type { CookNotes } from "./saved";
import { formatMinutes } from "./scale";

export type NoteTags = { keywords: string[]; course?: string; cuisine?: string; ai: boolean };
export type ObsidianSettings = { vault: string; folder: string };
export const DEFAULT_OBSIDIAN: ObsidianSettings = { vault: "Master 3.0", folder: "2-Personal/@3 Resources/Recipes" };

/** A value as a YAML double-quoted scalar (JSON strings are valid YAML). */
const q = (s: string) => JSON.stringify(s);

/** Obsidian tags: lowercase, no spaces, letters/digits/-/_ only, not all digits. */
export function toTag(word: string): string {
  const tag = word
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return /^\d*$/.test(tag) ? "" : tag;
}

/** File names Obsidian (and iOS) will accept. */
export function noteFileName(title: string): string {
  const name = title.replace(/[\\/:*?"<>|#^[\]]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120).replace(/[.\s]+$/, "");
  if (!name || /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(name)) return "Recipe";
  return name;
}

function ingredientLine(ing: Ingredient): string {
  return ing.raw.replace(/\s*\$\d+(?:\.\d+)?/g, "").replace(/\(\s*\)/g, "").replace(/\s+/g, " ").trim();
}

function uniq(list: (string | undefined)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const v of list) {
    const t = v?.trim();
    if (t && !seen.has(t.toLowerCase())) {
      seen.add(t.toLowerCase());
      out.push(t);
    }
  }
  return out;
}

export const COURSES = ["breakfast", "appetizer", "soup", "salad", "main-course", "side-dish", "dessert", "drink", "sauce", "snack", "baking", "other"] as const;
export const CUISINES = ["american", "german", "austrian", "italian", "french", "mexican", "mediterranean", "asian", "middle-eastern", "other"] as const;

const COURSE_WORDS: [RegExp, (typeof COURSES)[number]][] = [
  [/breakfast|brunch/, "breakfast"],
  [/appetizer|starter|dip/, "appetizer"],
  [/soup|stew|chili/, "soup"],
  [/salad/, "salad"],
  [/side/, "side-dish"],
  [/dessert|cookie|cake|pie|sweet/, "dessert"],
  [/drink|cocktail|beverage|smoothie/, "drink"],
  [/sauce|dressing|condiment/, "sauce"],
  [/snack/, "snack"],
  [/bread|baking|muffin|scone/, "baking"],
  [/main|dinner|entree|lunch/, "main-course"],
];
const CUISINE_WORDS: [RegExp, (typeof CUISINES)[number]][] = [
  [/middle.?east|lebanese|turkish|persian|israeli/, "middle-eastern"],
  [/mediterranean|greek/, "mediterranean"],
  [/italian/, "italian"],
  [/french/, "french"],
  [/mexican|tex.?mex/, "mexican"],
  [/german/, "german"],
  [/austrian/, "austrian"],
  [/asian|chinese|japanese|thai|korean|vietnamese|indian/, "asian"],
  [/american|north america|southern|cajun|usa/, "american"],
];

/** One value from the vault's fixed list, or "" so the field stays blank. */
export function pickFrom<T extends string>(values: (string | undefined)[], allowed: readonly T[], words: [RegExp, T][]): T | "" {
  for (const v of values) {
    const t = v?.toLowerCase().trim();
    if (!t) continue;
    if ((allowed as readonly string[]).includes(t)) return t as T;
    for (const [re, out] of words) if (re.test(t)) return out;
  }
  return "";
}

/** The recipe as a note in the shape of the vault's _templates/recipe.md. */
export function recipeToMarkdown(recipe: Recipe & CookNotes, tags: NoteTags, now = new Date()): string {
  const source = recipe.canonicalUrl ?? recipe.sourceUrl;
  const pasted = recipe.extraction.method === "text" || !source;
  const { prepMin, cookMin, totalMin } = recipe.times;
  const course = pickFrom([tags.course, ...recipe.tags.categories], COURSES, COURSE_WORDS);
  const cuisine = pickFrom([tags.cuisine, ...recipe.tags.cuisines], CUISINES, CUISINE_WORDS);
  const tagList = uniq(["recipe", ...tags.keywords.map(toTag)].filter(Boolean));
  const pad = (n: number) => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  const title = noteFileName(recipe.title);
  const time = (m?: number) => (m ? q(formatMinutes(m) ?? "") : "");
  const summary = recipe.description?.replace(/\s+/g, " ").trim();

  const lastMade = recipe.cooked?.[recipe.cooked.length - 1];

  const fm = [
    "---",
    "domains: [personal]",
    "aliases: []",
    "type: recipe",
    `tags: [${tagList.join(", ")}]`,
    `title: ${q(title)}`,
    `course: ${course}`,
    `cuisine: ${cuisine}`,
    `status: ${recipe.favorite ? "favorite" : lastMade || recipe.rating ? "tried" : "to-try"}`,
    `rating:${recipe.rating ? ` [${q("⭐".repeat(recipe.rating))}]` : ""}`,
    "would_make_again:",
    `last_made:${lastMade ? ` ${lastMade}` : ""}`,
    `prep_time: ${time(prepMin)}`,
    `cook_time: ${time(cookMin)}`,
    `total_time: ${time(totalMin)}`,
    `servings: ${recipe.yield ? q(`${recipe.yield.amount} ${recipe.yield.unit}`) : ""}`,
    `source: ${pasted ? q("Pasted recipe") : q(recipe.author ? `${recipe.sourceSite} (${recipe.author})` : recipe.sourceSite)}`,
    `source_url: ${pasted ? "" : q(source)}`,
    `image: ${recipe.imageUrl ? q(recipe.imageUrl) : ""}`,
    `quick_note: ${summary ? q(summary.length > 160 ? `${summary.slice(0, 157).trimEnd()}...` : summary) : ""}`,
    `created: '${stamp}'`,
    `updated: '${stamp}'`,
    "---",
  ];

  const body: string[] = [`# ${title}`, "", "> [!summary]", `> ${summary || recipe.title}`, "", "## Ingredients"];
  const ingSections = groups(recipe.ingredients);
  for (const g of ingSections) {
    body.push(`### ${g.section ?? "Main"}`);
    for (const ing of g.items) body.push(`- ${ingredientLine(ing)}`);
    body.push("");
  }
  body.push("## Method");
  const stepSections = groups(recipe.steps);
  for (const g of stepSections) {
    if (stepSections.length > 1 || g.section) body.push(`### ${g.section ?? "Steps"}`);
    g.items.forEach((s, i) => body.push(`${i + 1}. ${s.text.replace(/\s+/g, " ").trim()}`));
    body.push("");
  }
  body.push("## Notes", `- **Tried on:** ${recipe.cooked?.join(", ") ?? ""}`, `- **Tweaks / what I'd change:** ${recipe.notes?.replace(/\s+/g, " ") ?? ""}`, "- **Goes well with:** ", "", "## Source");
  body.push(pasted ? "- Pasted recipe" : `- [${recipe.sourceSite}](${source})${recipe.author ? ` by ${recipe.author}` : ""}`);
  body.push("- Saved with Thyme Saver", "");
  return [...fm, ...body].join("\n");
}

function groups<T extends { section?: string }>(items: T[]): { section?: string; items: T[] }[] {
  const out: { section?: string; items: T[] }[] = [];
  for (const item of items) {
    const last = out[out.length - 1];
    if (last && last.section === item.section) last.items.push(item);
    else out.push({ section: item.section, items: [item] });
  }
  return out;
}

export function obsidianNewUri(settings: ObsidianSettings, title: string, markdown: string): string {
  const folder = settings.folder.replace(/^\/+|\/+$/g, "").trim();
  const file = folder ? `${folder}/${noteFileName(title)}` : noteFileName(title);
  return `obsidian://new?vault=${encodeURIComponent(settings.vault)}&file=${encodeURIComponent(file)}&content=${encodeURIComponent(markdown)}`;
}
