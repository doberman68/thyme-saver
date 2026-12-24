export type Ingredient = {
  raw: string;
  quantity?: number;
  quantityMax?: number;
  unit?: string;
  name: string;
  note?: string;
  section?: string;
};

export type Step = { text: string; section?: string; timerSeconds?: number };

export type ExtractionMethod = "jsonld" | "microdata" | "heuristic" | "llm" | "text";

export type Recipe = {
  id: string;
  sourceUrl: string;
  canonicalUrl?: string;
  sourceSite: string;
  title: string;
  description?: string;
  author?: string;
  imageUrl?: string;
  yield?: { amount: number; unit: string };
  times: { prepMin?: number; cookMin?: number; totalMin?: number };
  ingredients: Ingredient[];
  steps: Step[];
  tags: { categories: string[]; cuisines: string[]; keywords: string[] };
  extraction: { method: ExtractionMethod; fetchedAt: string; fromCache: boolean };
};

export type ExtractErrorCode =
  | "INVALID_URL"
  | "BLOCKED_HOST"
  | "FETCH_FAILED"
  | "TIMEOUT"
  | "NO_RECIPE_FOUND"
  | "RATE_LIMITED"
  | "SITE_OPTED_OUT";

export type ExtractError = { error: ExtractErrorCode; message: string };

export class ExtractFailure extends Error {
  constructor(
    public readonly code: ExtractErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ExtractFailure";
  }
  toJSON(): ExtractError {
    return { error: this.code, message: this.message };
  }
}

/**
 * Intermediate shape every parser (JSON-LD, microdata, heuristics, text)
 * produces before normalization. Loosely typed on purpose: it mirrors
 * schema.org Recipe, whose values arrive in many shapes.
 */
export type RawRecipe = {
  name?: unknown;
  description?: unknown;
  author?: unknown;
  image?: unknown;
  recipeYield?: unknown;
  prepTime?: unknown;
  cookTime?: unknown;
  totalTime?: unknown;
  recipeIngredient?: unknown;
  recipeInstructions?: unknown;
  recipeCategory?: unknown;
  recipeCuisine?: unknown;
  keywords?: unknown;
  url?: unknown;
  /** Ingredient groups from plugin markup: [{ section, items[] }] */
  ingredientGroups?: { section?: string; items: string[] }[];
};

export const HTTP_STATUS: Record<ExtractErrorCode, number> = {
  INVALID_URL: 400,
  BLOCKED_HOST: 400,
  SITE_OPTED_OUT: 403,
  NO_RECIPE_FOUND: 422,
  RATE_LIMITED: 429,
  FETCH_FAILED: 502,
  TIMEOUT: 504,
};
