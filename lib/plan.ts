"use client";
import { createStore } from "./store";

export type PlanEntry = {
  id: string;
  /** Saved recipe; missing for free text like "Leftovers". */
  recipeId?: string;
  title: string;
  /** Multiplier on the recipe as written. */
  factor: number;
};
export type Plan = Record<string, PlanEntry[]>;

export const planStore = createStore<Plan>("thyme-saver:plan:v1", {}, (v) => !!v && typeof v === "object" && !Array.isArray(v));

export function addToPlan(day: string, entry: Omit<PlanEntry, "id">): string {
  const id = crypto.randomUUID();
  planStore.update((p) => ({ ...p, [day]: [...(p[day] ?? []), { ...entry, id }] }));
  return id;
}

export function removeFromPlan(id: string): void {
  planStore.update((p) => Object.fromEntries(Object.entries(p).map(([d, list]) => [d, list.filter((e) => e.id !== id)]).filter(([, l]) => l!.length)));
}

/** How much of each recipe the given days need, e.g. the same chili on two nights → 2×. */
export function plannedFactors(plan: Plan, days: string[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const d of days) for (const e of plan[d] ?? []) if (e.recipeId) out.set(e.recipeId, (out.get(e.recipeId) ?? 0) + e.factor);
  return out;
}
