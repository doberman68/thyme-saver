"use client";
import { planStore, type Plan } from "./plan";
import { savedStore, type SavedRecipe } from "./saved";
import { shoppingStore, type ShoppingLine } from "./shopping";

type Backup = { app: "thyme-saver"; version: 1; recipes: SavedRecipe[]; plan: Plan; shopping: ShoppingLine[] };

export function makeBackup(): string {
  const b: Backup = { app: "thyme-saver", version: 1, recipes: savedStore.get(), plan: planStore.get(), shopping: shoppingStore.get() };
  return JSON.stringify(b, null, 1);
}

const isRecipe = (r: unknown): r is SavedRecipe => {
  const x = r as Partial<SavedRecipe> | null;
  return (
    !!x && typeof x.id === "string" && typeof x.title === "string" && typeof x.savedAt === "string" && typeof x.sourceUrl === "string" && typeof x.sourceSite === "string" &&
    Array.isArray(x.ingredients) && x.ingredients.every((i) => typeof i?.raw === "string" && typeof i?.name === "string") &&
    Array.isArray(x.steps) && x.steps.every((s) => typeof s?.text === "string") &&
    !!x.times && !!x.extraction && Array.isArray(x.tags?.categories) && Array.isArray(x.tags?.keywords) && Array.isArray(x.tags?.cuisines)
  );
};

/** Adds what's in the file to this device. Nothing here is removed; a recipe on both keeps this device's copy. */
export function restoreBackup(text: string): { added: number } | { error: string } {
  let b: Partial<Backup>;
  try {
    b = JSON.parse(text) as Partial<Backup>;
  } catch {
    return { error: "That file isn't a Thyme Saver backup." };
  }
  if (b?.app !== "thyme-saver" || !Array.isArray(b.recipes)) return { error: "That file isn't a Thyme Saver backup." };
  const here = new Set(savedStore.get().map((r) => r.id));
  const fresh = b.recipes.filter((r) => isRecipe(r) && !here.has(r.id));
  if (!savedStore.update((l) => [...l, ...fresh])) return { error: "There isn't enough room in this browser for that backup." };
  const plan = b.plan;
  if (plan && typeof plan === "object" && !Array.isArray(plan)) {
    planStore.update((mine) => {
      const have = new Set(Object.values(mine).flat().map((e) => e.id));
      const out: Plan = { ...mine };
      for (const [day, list] of Object.entries(plan)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Array.isArray(list)) continue;
        const add = list.filter((e) => typeof e?.id === "string" && typeof e.title === "string" && typeof e.factor === "number" && !have.has(e.id));
        if (add.length) out[day] = [...(out[day] ?? []), ...add];
      }
      return out;
    });
  }
  if (Array.isArray(b.shopping)) {
    const lines = b.shopping;
    shoppingStore.update((mine) => {
      const have = new Set(mine.map((l) => l.id));
      return [...mine, ...lines.filter((l) => typeof l?.id === "string" && typeof l.name === "string" && !have.has(l.id))];
    });
  }
  return { added: fresh.length };
}
