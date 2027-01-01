"use client";
import { useState } from "react";
import { createStore } from "./store";

/** Where you are in a recipe: amounts, ticks and the current step. Kept for a day, so leaving the page loses nothing. */
export type Progress = { factor: number; checked: number[]; step: number | null; at: number };

const DAY = 24 * 60 * 60 * 1000;
export const progressStore = createStore<Record<string, Progress>>("thyme-saver:progress:v1", {}, (v) => !!v && typeof v === "object" && !Array.isArray(v));

const START: Progress = { factor: 1, checked: [], step: null, at: 0 };
/** Yesterday's half-finished cooking starts over. */
export const liveProgress = (p: Progress | undefined, now: number): Progress => (p && now - p.at < DAY ? p : START);

export function useProgress(id: string): [Progress, (patch: Partial<Progress>) => void] {
  const all = progressStore.use();
  // Judged from when the page opened, so what's on screen and what an update builds on never differ.
  const [opened] = useState(() => Date.now());
  const set = (patch: Partial<Progress>) =>
    progressStore.update((m) => {
      const now = Date.now();
      const fresh = Object.fromEntries(Object.entries(m).filter(([, p]) => now - p.at < DAY));
      return { ...fresh, [id]: { ...liveProgress(m[id], opened), ...patch, at: now } };
    });
  return [liveProgress(all[id], opened), set];
}

/** Units are a habit, not a per-recipe choice. */
export const unitStore = createStore<"original" | "metric">("thyme-saver:units:v1", "original", (v) => v === "original" || v === "metric");
