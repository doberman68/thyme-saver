import { NextResponse, type NextRequest } from "next/server";
import type { Recipe } from "@/lib/extract/types";
import { aiTags, heuristicTags } from "@/lib/keywords";
import type { NoteTags } from "@/lib/obsidian";
import { clientIp, createRateLimiter } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const limiter = createRateLimiter(20, 10 * 60 * 1000);
const cache = new Map<string, NoteTags>();

function asRecipe(body: unknown): Recipe | null {
  const r = body as Partial<Recipe> | null;
  if (!r || typeof r.title !== "string" || !Array.isArray(r.ingredients) || !Array.isArray(r.steps)) return null;
  const str = (v: unknown) => (typeof v === "string" ? v.slice(0, 2000) : "");
  return {
    ...(r as Recipe),
    title: str(r.title),
    description: r.description ? str(r.description) : undefined,
    ingredients: r.ingredients.slice(0, 120).map((i) => ({ ...i, raw: str(i?.raw), name: str(i?.name) })),
    steps: r.steps.slice(0, 80).map((s) => ({ ...s, text: str(s?.text) })),
    tags: {
      categories: (r.tags?.categories ?? []).filter((t) => typeof t === "string").slice(0, 20),
      cuisines: (r.tags?.cuisines ?? []).filter((t) => typeof t === "string").slice(0, 20),
      keywords: (r.tags?.keywords ?? []).filter((t) => typeof t === "string").slice(0, 40),
    },
    times: r.times ?? {},
  };
}

/** POST a Recipe → { keywords, course, cuisine, ai } for the Obsidian note. */
export async function POST(req: NextRequest) {
  let recipe: Recipe | null = null;
  try {
    recipe = asRecipe(await req.json());
  } catch {
    recipe = null;
  }
  if (!recipe) return NextResponse.json({ error: "BAD_RECIPE" }, { status: 400 });

  const key = `${recipe.canonicalUrl ?? recipe.sourceUrl ?? ""}|${recipe.title}`;
  const hit = cache.get(key);
  if (hit) return NextResponse.json(hit);

  const fallback = heuristicTags(recipe);
  if (!limiter.check(clientIp(req.headers))) return NextResponse.json(fallback);

  const tags = (await aiTags(recipe)) ?? fallback;
  if (tags.ai) {
    if (cache.size > 2000) cache.clear();
    cache.set(key, tags);
  }
  return NextResponse.json(tags);
}
