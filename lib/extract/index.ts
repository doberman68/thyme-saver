import * as cheerio from "cheerio";
import type { ExtractionMethod, RawRecipe, Recipe } from "./types";
import { ExtractFailure } from "./types";
import { extractJsonLd } from "./jsonld";
import { extractMicrodata } from "./microdata";
import { extractHeuristic, ingredientSections } from "./heuristics";
import { isValidRecipe, normalizeRecipe } from "./normalize";
import { asArray, cleanText } from "./text";
import { parsePlainText } from "./plainText";
import { normalizeUrl } from "./url";
import { isBlocklisted } from "./blocklist";
import { BOT_TOKEN, decodeBody, fetchUrl } from "./fetchPage";
import { isAllowed } from "./robots";

export type { Recipe, ExtractError, ExtractErrorCode } from "./types";
export { ExtractFailure, HTTP_STATUS } from "./types";
export { normalizeUrl } from "./url";

/** Pure HTML → Recipe. Tries JSON-LD, microdata, then plugin markup. Throws NO_RECIPE_FOUND. */
export function extractFromHtml(html: string, sourceUrl: string, fetchedAt?: string): Recipe {
  const $ = cheerio.load(html);
  const canonicalRaw = $('link[rel="canonical"]').attr("href") ?? $('meta[property="og:url"]').attr("content");
  let canonicalUrl: string | undefined;
  try {
    canonicalUrl = canonicalRaw ? new URL(canonicalRaw, sourceUrl).toString() : undefined;
  } catch {
    canonicalUrl = undefined;
  }
  const ogImage = $('meta[property="og:image"]').attr("content");

  const parsers: [ExtractionMethod, ($: cheerio.CheerioAPI) => RawRecipe | undefined][] = [
    ["jsonld", extractJsonLd],
    ["microdata", extractMicrodata],
    ["heuristic", extractHeuristic],
  ];
  for (const [method, parse] of parsers) {
    let raw: RawRecipe | undefined;
    try {
      raw = parse($);
    } catch {
      raw = undefined;
    }
    if (!raw) continue;
    if (ogImage) raw.image = [...asArray(raw.image), ogImage]; // backup when the card only has a thumbnail
    if (!raw.ingredientGroups) {
      const items = asArray(raw.recipeIngredient).filter((x): x is string => typeof x === "string" && !!cleanText(x));
      raw.ingredientGroups = ingredientSections($, items);
    }
    const recipe = normalizeRecipe(raw, { sourceUrl, canonicalUrl, method, fetchedAt });
    if (isValidRecipe(recipe)) return recipe;
  }
  throw new ExtractFailure("NO_RECIPE_FOUND", "We couldn't find a recipe on that page.");
}

/** Pasted text → Recipe, using the same normalizer. */
export function extractFromText(text: string): Recipe {
  const recipe = normalizeRecipe(parsePlainText(text), { sourceUrl: "https://pasted.invalid/", method: "text" });
  recipe.sourceSite = "Pasted text";
  // Every paste shares the placeholder URL, so give each one its own id for saving.
  recipe.id = `text-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  if (!isValidRecipe(recipe)) throw new ExtractFailure("NO_RECIPE_FOUND", "We couldn't find ingredients and steps in that text.");
  return recipe;
}

export type ExtractDeps = {
  cacheGet?: (key: string) => Promise<Recipe | undefined>;
  cacheSet?: (key: string, recipe: Recipe) => Promise<void>;
  logFailure?: (entry: { url: string; domain: string; reason: string }) => Promise<void>;
  fetch?: typeof fetchUrl;
  robotsGet?: (origin: string) => Promise<string | undefined>;
  blocklist?: readonly string[];
};

const robotsMemo = new Map<string, { at: number; text: string | undefined }>();
const ROBOTS_TTL = 24 * 60 * 60 * 1000;

async function defaultRobots(origin: string, fetcher: typeof fetchUrl): Promise<string | undefined> {
  const hit = robotsMemo.get(origin);
  if (hit && Date.now() - hit.at < ROBOTS_TTL) return hit.text;
  let text: string | undefined;
  try {
    const res = await fetcher(new URL("/robots.txt", origin), { timeoutMs: 4000, maxBytes: 512 * 1024, accept: "text/plain,*/*" });
    text = res.body.toString("utf8");
  } catch {
    text = undefined; // unreachable or missing robots.txt means no restrictions
  }
  robotsMemo.set(origin, { at: Date.now(), text });
  return text;
}

/** Throws SITE_OPTED_OUT if the site is blocklisted or its robots.txt disallows this page. */
async function assertSiteAllows(url: URL, deps: ExtractDeps, fetcher: typeof fetchUrl): Promise<void> {
  assertNotBlocklisted(url, deps);
  const robots = deps.robotsGet ? await deps.robotsGet(url.origin) : await defaultRobots(url.origin, fetcher);
  if (robots && !isAllowed(robots, BOT_TOKEN, url.pathname + url.search)) {
    throw new ExtractFailure("SITE_OPTED_OUT", "This site doesn't allow recipe tools to read this page.");
  }
}

function assertNotBlocklisted(url: URL, deps: ExtractDeps): void {
  if (isBlocklisted(url.hostname, deps.blocklist)) {
    throw new ExtractFailure("SITE_OPTED_OUT", "This site has asked not to be used with Thyme Saver.");
  }
}

/** Full pipeline: validate URL → cache → robots → fetch → parse → cache. */
export async function extractRecipe(input: string, deps: ExtractDeps = {}): Promise<Recipe> {
  const fetcher = deps.fetch ?? fetchUrl;
  let url: URL | undefined;
  try {
    url = normalizeUrl(input);
    assertNotBlocklisted(url, deps);
    const key = url.toString();
    const cached = await deps.cacheGet?.(key);
    if (cached) return { ...cached, extraction: { ...cached.extraction, fromCache: true } };

    await assertSiteAllows(url, deps, fetcher);
    const res = await fetcher(url, { beforeRedirect: (next) => assertSiteAllows(next, deps, fetcher) });
    if (!/html|xml/i.test(res.contentType) && res.contentType) {
      throw new ExtractFailure("NO_RECIPE_FOUND", "That link isn't a web page.");
    }
    const recipe = extractFromHtml(decodeBody(res.body, res.contentType), res.finalUrl);
    recipe.sourceUrl = key;
    // A full disk or failed write shouldn't cost the user their recipe.
    await deps.cacheSet?.(key, recipe).catch((e) => console.error("cache write failed", e));
    return recipe;
  } catch (e) {
    const failure = e instanceof ExtractFailure ? e : new ExtractFailure("FETCH_FAILED", "Something went wrong reading that page.");
    if (url && failure.code !== "INVALID_URL") {
      await deps.logFailure?.({ url: url.toString(), domain: url.hostname, reason: failure.code }).catch(() => {});
    }
    throw failure;
  }
}
