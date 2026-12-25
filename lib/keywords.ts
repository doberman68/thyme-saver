import Anthropic from "@anthropic-ai/sdk";
import type { Recipe } from "./extract/types";
import { COURSES, CUISINES, type NoteTags } from "./obsidian";

/** Ingredients too common to say anything about a dish. */
const STAPLES = new Set(
  "salt pepper water oil olive butter sugar flour egg eggs garlic onion milk vanilla baking soda powder yeast black kosher sea unsalted salted granulated brown all-purpose purpose extra virgin vegetable canola cooking spray unbleached pure extract boneless skinless clove cloves boiling hot cold warm room temperature freshly cracked crushed grated shredded packed melted softened fresh ground large small medium cup cups tablespoon teaspoon optional taste divided chopped minced sliced diced to and or of for the a".split(
    " ",
  ),
);

const clean = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();

/** Keywords without AI: the site's own tags, the main ingredients and how quick it is. */
export function heuristicTags(recipe: Recipe): NoteTags {
  const words: string[] = [];
  for (const k of [...recipe.tags.keywords, ...recipe.tags.categories]) {
    for (const part of k.split(/[,;]/)) if (part.trim().length > 1 && part.length < 40) words.push(clean(part));
  }
  const counts = new Map<string, number>();
  for (const ing of recipe.ingredients) {
    const name = clean(ing.name.replace(/\(.*?\)/g, "").split(",")[0] ?? "");
    const kept = name.split(" ").filter((w) => w.length > 2 && !STAPLES.has(w));
    const key = kept.slice(-2).join(" ");
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const mains = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const total = recipe.times.totalMin ?? (recipe.times.prepMin ?? 0) + (recipe.times.cookMin ?? 0);
  if (total && total <= 30) words.push("quick");
  const skip = new Set(["dinner", "lunch", "breakfast", "dessert", "main course", "main dish", "side dish", "table", ...recipe.tags.cuisines.map(clean)]);
  const keywords = [...new Set([...words, ...mains])].filter((k) => !skip.has(k)).slice(0, 8);
  return { keywords, course: recipe.tags.categories[0], cuisine: recipe.tags.cuisines[0], ai: false };
}

const SCHEMA = {
  type: "object",
  properties: {
    keywords: { type: "array", items: { type: "string" } },
    course: { type: "string", enum: [...COURSES, ""] },
    cuisine: { type: "string", enum: [...CUISINES, ""] },
  },
  required: ["keywords", "course", "cuisine"],
  additionalProperties: false,
};

const SYSTEM = `You tag recipes for a personal Obsidian recipe vault, so the cook can find them again later.
Return 6 to 10 short lowercase keywords (one or two words each) a home cook would search by: main ingredients, dish type, cooking method, diet (only when the recipe clearly fits, such as vegetarian or gluten-free), season or occasion, and effort (such as quick or make-ahead).
Keywords become Obsidian tags, so use words a cook would filter by and put diet labels (vegetarian, gluten-free) only when the recipe clearly fits. Skip staples like salt, oil and flour, and don't repeat the course or cuisine as keywords.
Pick course and cuisine from their allowed values only. Use "other" when none fits well, and "" when you can't tell.`;

function describe(recipe: Recipe): string {
  const lines = [
    `Title: ${recipe.title}`,
    recipe.description && `Description: ${recipe.description}`,
    recipe.tags.categories.length ? `Site categories: ${recipe.tags.categories.join(", ")}` : undefined,
    recipe.tags.cuisines.length ? `Site cuisines: ${recipe.tags.cuisines.join(", ")}` : undefined,
    recipe.tags.keywords.length ? `Site keywords: ${recipe.tags.keywords.join(", ")}` : undefined,
    recipe.times.totalMin ? `Total time: ${recipe.times.totalMin} minutes` : undefined,
    "Ingredients:",
    ...recipe.ingredients.map((i) => `- ${i.raw}`),
    "Steps:",
    ...recipe.steps.map((s, n) => `${n + 1}. ${s.text}`),
  ].filter(Boolean);
  return lines.join("\n").slice(0, 12_000);
}

let client: Anthropic | null = null;

/** AI keywords via Claude when ANTHROPIC_API_KEY is set; null when it isn't or the call fails. */
export async function aiTags(recipe: Recipe): Promise<NoteTags | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  client ??= new Anthropic({ timeout: 30_000, maxRetries: 1 });
  try {
    const response = await client.beta.messages.create({
      model: process.env.THYME_AI_MODEL || "claude-opus-5-6",
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
      system: SYSTEM,
      messages: [{ role: "user", content: `<recipe>\n${describe(recipe)}\n</recipe>` }],
    });
    if (response.stop_reason !== "end_turn") return null;
    const text = response.content.find((b) => b.type === "text");
    if (!text || text.type !== "text") return null;
    const parsed = JSON.parse(text.text) as { keywords?: unknown; course?: unknown; cuisine?: unknown };
    const keywords = Array.isArray(parsed.keywords)
      ? [...new Set(parsed.keywords.filter((k): k is string => typeof k === "string").map(clean).filter((k) => k && k.length < 40))].slice(0, 10)
      : [];
    if (!keywords.length) return null;
    const str = (v: unknown) => (typeof v === "string" && v.trim() ? clean(v).slice(0, 40) : undefined);
    return { keywords, course: str(parsed.course), cuisine: str(parsed.cuisine), ai: true };
  } catch (e) {
    console.warn("AI keywords failed:", e instanceof Error ? e.message : e);
    return null;
  }
}
