"use client";
import { useState } from "react";
import type { Recipe } from "@/lib/extract/types";
import { applyDraft, toDraft } from "@/lib/edit";
import { saveRecipe } from "@/lib/saved";
import { toast } from "@/lib/toast";
import { Sheet } from "./Sheet";

export function EditSheet({ recipe, onClose }: { recipe: Recipe; onClose: () => void }) {
  const [d, setD] = useState(() => toDraft(recipe));
  const [error, setError] = useState("");
  function save(e: React.FormEvent) {
    e.preventDefault();
    const r = applyDraft(recipe, d);
    if ("error" in r) return setError(r.error);
    if (saveRecipe({ ...r.recipe, edited: true })) {
      toast("Your version is saved");
      onClose();
    }
  }
  return (
    <Sheet title="Edit recipe" onClose={onClose} wide>
      <form onSubmit={save} className="space-y-4">
        <div className="grid grid-cols-[minmax(0,1fr)_6rem] gap-4">
          <label className="block">
            <span className="font-semibold">Name</span>
            <input value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} className="field mt-1.5" />
          </label>
          <label className="block">
            <span className="font-semibold capitalize">{recipe.yield?.unit ?? "Servings"}</span>
            <input value={d.servings} inputMode="decimal" onChange={(e) => setD({ ...d, servings: e.target.value })} className="field mt-1.5" />
          </label>
        </div>
        <p className="text-muted">One ingredient or step per line. End a line with a colon to make it a heading.</p>
        <label className="block">
          <span className="font-semibold">Ingredients</span>
          <textarea value={d.ingredients} onChange={(e) => setD({ ...d, ingredients: e.target.value })} rows={9} className="field mt-1.5" />
        </label>
        <label className="block">
          <span className="font-semibold">Steps</span>
          <textarea value={d.steps} onChange={(e) => setD({ ...d, steps: e.target.value })} rows={9} className="field mt-1.5" />
        </label>
        <div className="sticky -bottom-5 -mx-5 flex items-center gap-4 border-t border-line bg-white px-5 pb-6 pt-3">
          <button className="btn btn-blue">Save my version</button>
          {error && (
            <p role="alert" className="font-medium text-accent-800">
              {error}
            </p>
          )}
        </div>
      </form>
    </Sheet>
  );
}
