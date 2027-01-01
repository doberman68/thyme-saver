"use client";
import { useMemo } from "react";
import type { Recipe } from "./extract/types";
import { createStore } from "./store";

/** What the cook adds on top of the site's recipe. */
export type CookNotes = {
  favorite?: boolean;
  /** 1 to 5 */
  rating?: number;
  notes?: string;
  /** Local dates (YYYY-MM-DD) this was cooked, oldest first. */
  cooked?: string[];
  /** Set when the cook changed the recipe's own text. */
  edited?: boolean;
};

export type SavedRecipe = Recipe & CookNotes & { savedAt: string };

/** Saved recipes live in this browser's localStorage: works offline, no account needed. */
export const savedStore = createStore<SavedRecipe[]>("thyme-saver:saved:v1", [], Array.isArray);

export const getSaved = (id: string): SavedRecipe | undefined => savedStore.get().find((r) => r.id === id);

export const findSavedByUrl = (url: string): SavedRecipe | undefined =>
  savedStore.get().find((r) => r.sourceUrl === url || r.canonicalUrl === url);

/** Save a recipe, or update it in place keeping ratings, notes and the date it was saved. */
export function saveRecipe(recipe: Recipe & CookNotes): boolean {
  const old = getSaved(recipe.id);
  const next: SavedRecipe = {
    ...old,
    ...recipe,
    extraction: { ...recipe.extraction, fromCache: false },
    savedAt: old?.savedAt ?? new Date().toISOString(),
  };
  return savedStore.update((list) => [...list.filter((r) => r.id !== recipe.id), next]);
}

/** Change the cook's own fields, saving the recipe first if needed. */
export function annotate(recipe: Recipe, patch: CookNotes): boolean {
  return saveRecipe({ ...(getSaved(recipe.id) ?? recipe), ...patch });
}

export function removeSaved(id: string): void {
  savedStore.update((list) => list.filter((r) => r.id !== id));
}

/** Saved recipes, newest first. */
export function useSavedList(): SavedRecipe[] {
  const list = savedStore.use();
  return useMemo(() => [...list].sort((a, b) => b.savedAt.localeCompare(a.savedAt)), [list]);
}

export type LibraryFilter = { query?: string; favorites?: boolean; quick?: boolean; course?: string; sort?: "newest" | "name" | "quickest" | "rating" };

/** "chicken, rice" finds recipes that use both. */
export function filterSaved(list: SavedRecipe[], f: LibraryFilter): SavedRecipe[] {
  const needles = (f.query ?? "").toLowerCase().split(",").map((s) => s.trim()).filter(Boolean);
  const out = list.filter((r) => {
    if (f.favorites && !r.favorite) return false;
    if (f.quick && !(r.times.totalMin && r.times.totalMin <= 30)) return false;
    if (f.course && !r.tags.categories.some((c) => courseName(c) === f.course)) return false;
    if (!needles.length) return true;
    const hay = [r.title, r.sourceSite, r.notes ?? "", ...r.tags.keywords, ...r.tags.categories, ...r.ingredients.map((i) => i.name)].join("\n").toLowerCase();
    return needles.every((n) => hay.includes(n));
  });
  const by: Record<NonNullable<LibraryFilter["sort"]>, (a: SavedRecipe, b: SavedRecipe) => number> = {
    newest: (a, b) => b.savedAt.localeCompare(a.savedAt),
    name: (a, b) => a.title.localeCompare(b.title),
    quickest: (a, b) => (a.times.totalMin ?? 1e9) - (b.times.totalMin ?? 1e9),
    rating: (a, b) => (b.rating ?? 0) - (a.rating ?? 0),
  };
  return out.sort(by[f.sort ?? "newest"]);
}

/** Sites say "main-dish", "Main Course", "Main dish": one chip for all of them. */
export function courseName(category: string): string {
  const c = category.toLowerCase().replace(/[-_]+/g, " ").trim();
  if (/^(main|entree|entrée)/.test(c)) return "Main dish";
  if (/^side/.test(c)) return "Side dish";
  if (/dessert|^(pie|cake|cookie)s?$/.test(c)) return "Dessert";
  return c.charAt(0).toUpperCase() + c.slice(1);
}
