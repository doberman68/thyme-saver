"use client";
import { useState } from "react";
import type { Recipe } from "@/lib/extract/types";
import { addDays, monthDay, useToday, weekday } from "@/lib/dates";
import { addToPlan, planStore, removeFromPlan } from "@/lib/plan";
import { filterSaved, saveRecipe, useSavedList } from "@/lib/saved";
import { toast } from "@/lib/toast";
import { Icon } from "./Icon";
import { Plate } from "./Plate";
import { Sheet } from "./Sheet";

const dayName = (d: string, today: string) => (d === today ? "Today" : d === addDays(today, 1) ? "Tomorrow" : weekday(d));

/** From a recipe: which day? */
export function PickDay({ recipe, factor, onClose }: { recipe: Recipe; factor: number; onClose: () => void }) {
  const today = useToday();
  const plan = planStore.use();
  return (
    <Sheet title="Plan it for" onClose={onClose}>
      <ul>
        {Array.from({ length: 14 }, (_, i) => addDays(today, i)).map((d) => (
          <li key={d} className="border-t border-line first:border-0">
            <button
              type="button"
              onClick={() => {
                if (!saveRecipe(recipe)) return;
                const id = addToPlan(d, { recipeId: recipe.id, title: recipe.title, factor });
                toast(`Planned for ${dayName(d, today).replace(/^T/, "t")}`, { label: "Undo", run: () => removeFromPlan(id) });
                onClose();
              }}
              className="flex min-h-14 w-full items-center gap-4 rounded-xl px-2 text-left hover:bg-brand-50"
            >
              <span className="w-28 flex-none font-semibold">{dayName(d, today)}</span>
              <span className="w-16 flex-none text-muted">{monthDay(d)}</span>
              <span className="min-w-0 truncate text-muted">{(plan[d] ?? []).map((e) => e.title).join(", ")}</span>
            </button>
          </li>
        ))}
      </ul>
    </Sheet>
  );
}

/** From a day: which recipe? */
export function PickRecipe({ day, onClose }: { day: string; onClose: () => void }) {
  const saved = useSavedList();
  const [q, setQ] = useState("");
  const shown = filterSaved(saved, { query: q });
  const add = (title: string, recipeId?: string) => {
    addToPlan(day, { title, recipeId, factor: 1 });
    onClose();
  };
  return (
    <Sheet title={`${weekday(day)}, ${monthDay(day)}`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (q.trim()) add(q.trim());
        }}
      >
        <label>
          <span className="sr-only">Find a recipe, or write anything</span>
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a recipe, or write anything" className="field" />
        </label>
        {q.trim() && (
          <button className="mt-2 flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left font-semibold text-brand-700 hover:bg-brand-50">
            <Icon name="plus" /> Add “{q.trim()}” as a note
          </button>
        )}
      </form>
      <ul className="mt-2">
        {shown.map((r) => (
          <li key={r.id}>
            <button type="button" onClick={() => add(r.title, r.id)} className="flex min-h-16 w-full items-center gap-4 rounded-xl px-2 py-1.5 text-left hover:bg-brand-50">
              <Plate src={r.imageUrl} rim={2} className="w-14" />
              <span className="font-semibold leading-snug">{r.title}</span>
            </button>
          </li>
        ))}
      </ul>
      {!saved.length && <p className="mt-3 text-muted">Recipes you save show up here. Until then, write a note like “Leftovers” or “Pizza night”.</p>}
    </Sheet>
  );
}
