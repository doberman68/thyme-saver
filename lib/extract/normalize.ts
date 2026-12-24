import { createHash } from "node:crypto";
import type { ExtractionMethod, RawRecipe, Recipe, Step } from "./types";
import { asArray, cleanText, firstString } from "./text";
import { durationToMinutes } from "./durations";
import { parseIngredients } from "./ingredients";
import { detectTimerSeconds } from "./timers";

type Node = Record<string, unknown>;
const isNode = (v: unknown): v is Node => !!v && typeof v === "object" && !Array.isArray(v);

function typeOf(n: Node): string {
  const t = asArray(n["@type"]).find((x) => typeof x === "string") as string | undefined;
  return (t ?? "").replace(/^.*[/:]/, "");
}

/** Split a block of instruction text into steps: on line breaks, paragraphs, or "1." numbering. */
function splitText(input: string): string[] {
  const withBreaks = input
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|li|div|h\d)>/gi, "\n")
    .replace(/\\n/g, "\n");
  let parts = withBreaks.split(/\n+/).map(cleanText).filter(Boolean);
  if (parts.length === 1) {
    const numbered = parts[0]!.split(/\s+(?=(?:step\s*)?\d{1,2}[.)]\s+[A-Z])/i);
    if (numbered.length > 2) parts = numbered.map(cleanText);
  }
  return parts;
}

function stripNumbering(s: string): string {
  return s.replace(/^(?:step\s*)?\d{1,2}\s*[.):]\s*/i, "").replace(/^step\s*\d{1,2}\s*[-–:]?\s*/i, "").trim();
}

export function flattenInstructions(value: unknown, section?: string): Step[] {
  const out: Step[] = [];
  const push = (text: string, sec?: string) => {
    const t = stripNumbering(cleanText(text));
    if (!t) return;
    out.push(sec ? { text: t, section: sec } : { text: t });
  };

  for (const item of asArray(value)) {
    if (typeof item === "string") {
      for (const part of splitText(item)) push(part, section);
    } else if (isNode(item)) {
      const type = typeOf(item);
      if (type === "HowToSection" || (!item.text && Array.isArray(item.itemListElement))) {
        const name = cleanText(item.name) || section;
        out.push(...flattenInstructions(item.itemListElement ?? item.steps, name));
      } else if (type === "ItemList") {
        out.push(...flattenInstructions(item.itemListElement, section));
      } else {
        const text = firstString(item.text) ?? firstString(item.description) ?? firstString(item.name);
        if (text) for (const part of splitText(text)) push(part, section);
        else if (item.itemListElement) out.push(...flattenInstructions(item.itemListElement, section));
      }
    }
  }
  // Drop consecutive duplicates (some sites repeat name and text as separate steps).
  return out.filter((s, i) => i === 0 || s.text !== out[i - 1]!.text);
}

export function parseYield(value: unknown): { amount: number; unit: string } | undefined {
  const candidates = asArray(value)
    .map((v) => (typeof v === "number" ? String(v) : typeof v === "string" ? cleanText(v) : ""))
    .filter(Boolean);
  // Prefer an entry that carries a unit word ("4 servings") over a bare number.
  const sorted = [...candidates].sort((a, b) => Number(/[a-z]/i.test(b)) - Number(/[a-z]/i.test(a)));
  for (const c of sorted) {
    const m = /(\d+(?:\.\d+)?)(?:\s*(?:-|–|to)\s*\d+(?:\.\d+)?)?\s*(.*)$/i.exec(c);
    if (!m) continue;
    const amount = parseFloat(m[1]!);
    if (!(amount > 0)) continue;
    let unit = cleanText(m[2]).replace(/^\(|\)$/g, "").replace(/^(servings?|serves|people)\b.*$/i, "servings");
    if (!unit) unit = "servings";
    return { amount, unit };
  }
  return undefined;
}

function absolute(url: string, base: string): string | undefined {
  try {
    const u = new URL(url.trim(), base);
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

export function pickImage(value: unknown, base: string): string | undefined {
  for (const item of asArray(value)) {
    const candidate =
      typeof item === "string" ? item : isNode(item) ? firstString(item.url) ?? firstString(item.contentUrl) : undefined;
    if (candidate) {
      const abs = absolute(candidate, base);
      if (abs) return abs;
    }
  }
  return undefined;
}

function names(value: unknown): string | undefined {
  const list = asArray(value)
    .map((v) => (typeof v === "string" ? v : isNode(v) ? firstString(v.name) : undefined))
    .map((s) => cleanText(s))
    .filter(Boolean);
  return list.length ? [...new Set(list)].join(", ") : undefined;
}

function tagList(value: unknown): string[] {
  const list = asArray(value).flatMap((v) => (typeof v === "string" ? v.split(",") : []));
  return [...new Set(list.map((s) => cleanText(s)).filter(Boolean))];
}

export function recipeId(url: string): string {
  return createHash("sha256").update(url).digest("hex").slice(0, 24);
}

export function normalizeRecipe(
  raw: RawRecipe,
  ctx: { sourceUrl: string; canonicalUrl?: string; method: ExtractionMethod; fetchedAt?: string },
): Recipe {
  const base = ctx.canonicalUrl ?? ctx.sourceUrl;
  const groups = raw.ingredientGroups?.length
    ? raw.ingredientGroups
    : [{ items: asArray(raw.recipeIngredient).filter((x): x is string => typeof x === "string") }];

  const prepMin = durationToMinutes(raw.prepTime);
  const cookMin = durationToMinutes(raw.cookTime);
  let totalMin = durationToMinutes(raw.totalTime);
  if (!totalMin && (prepMin || cookMin)) totalMin = (prepMin ?? 0) + (cookMin ?? 0);

  const steps = flattenInstructions(raw.recipeInstructions).map((s) => {
    const timerSeconds = detectTimerSeconds(s.text);
    return timerSeconds ? { ...s, timerSeconds } : s;
  });

  const recipe: Recipe = {
    id: recipeId(ctx.canonicalUrl ?? ctx.sourceUrl),
    sourceUrl: ctx.sourceUrl,
    sourceSite: new URL(ctx.sourceUrl).hostname.replace(/^www\./, ""),
    title: cleanText(firstString(raw.name)),
    times: {
      ...(prepMin ? { prepMin } : {}),
      ...(cookMin ? { cookMin } : {}),
      ...(totalMin ? { totalMin } : {}),
    },
    ingredients: parseIngredients(groups),
    steps,
    tags: { categories: tagList(raw.recipeCategory), cuisines: tagList(raw.recipeCuisine), keywords: tagList(raw.keywords) },
    extraction: { method: ctx.method, fetchedAt: ctx.fetchedAt ?? new Date().toISOString(), fromCache: false },
  };
  if (ctx.canonicalUrl && ctx.canonicalUrl !== ctx.sourceUrl) recipe.canonicalUrl = ctx.canonicalUrl;
  const description = cleanText(firstString(raw.description));
  if (description) recipe.description = description;
  const author = names(raw.author);
  if (author) recipe.author = author;
  const imageUrl = pickImage(raw.image, base);
  if (imageUrl) recipe.imageUrl = imageUrl;
  const y = parseYield(raw.recipeYield);
  if (y) recipe.yield = y;
  return recipe;
}

export function isValidRecipe(r: Recipe): boolean {
  return !!r.title && r.ingredients.length > 0 && r.steps.length > 0;
}
