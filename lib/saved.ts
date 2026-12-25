"use client";
import type { Recipe } from "./extract/types";
import { useMemo, useSyncExternalStore } from "react";

/** Saved recipes live in this browser's localStorage: works offline, no account needed. */
const KEY = "thyme-saver:saved:v1";

export type SavedRecipe = Recipe & { savedAt: string };

function read(): SavedRecipe[] {
  if (typeof localStorage === "undefined") return [];
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(list) ? (list as SavedRecipe[]) : [];
  } catch {
    return [];
  }
}

function write(list: SavedRecipe[]): void {
  localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new Event("thyme-saver:saved"));
}

export const listSaved = (): SavedRecipe[] => read().sort((a, b) => b.savedAt.localeCompare(a.savedAt));

export const getSaved = (id: string): SavedRecipe | undefined => read().find((r) => r.id === id);

export const findSavedByUrl = (url: string): SavedRecipe | undefined =>
  read().find((r) => r.sourceUrl === url || r.canonicalUrl === url);

export function saveRecipe(recipe: Recipe): void {
  const list = read().filter((r) => r.id !== recipe.id);
  list.push({ ...recipe, savedAt: new Date().toISOString() });
  write(list);
}

export function removeSaved(id: string): void {
  write(read().filter((r) => r.id !== id));
}

/** Re-render when saves change in this tab or another one. */
export function onSavedChange(cb: () => void): () => void {
  const storage = (e: StorageEvent) => e.key === KEY && cb();
  window.addEventListener("thyme-saver:saved", cb);
  window.addEventListener("storage", storage);
  return () => {
    window.removeEventListener("thyme-saver:saved", cb);
    window.removeEventListener("storage", storage);
  };
}

const rawSnapshot = () => localStorage.getItem(KEY) ?? "[]";

/** Saved recipes as React state, kept in sync across tabs. Empty during server render. */
export function useSavedList(): SavedRecipe[] {
  const raw = useSyncExternalStore(onSavedChange, rawSnapshot, () => "[]");
  return useMemo(() => {
    try {
      const list = JSON.parse(raw) as SavedRecipe[];
      return Array.isArray(list) ? [...list].sort((a, b) => b.savedAt.localeCompare(a.savedAt)) : [];
    } catch {
      return [];
    }
  }, [raw]);
}
