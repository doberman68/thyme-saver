"use client";
import { useState } from "react";
import type { Recipe } from "@/lib/extract/types";
import { isoDay, monthDay } from "@/lib/dates";
import { annotate, type SavedRecipe } from "@/lib/saved";
import { toast } from "@/lib/toast";
import { Icon } from "./Icon";

export function Stars({ value = 0, onChange }: { value?: number; onChange: (n: number | undefined) => void }) {
  return (
    <div role="group" aria-label="Your rating" className="-ml-2 flex">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" aria-pressed={value >= n} aria-label={`${n} of 5 stars`} onClick={() => onChange(value === n ? undefined : n)} className="grid h-12 w-12 place-items-center rounded-full hover:bg-accent-50">
          <svg aria-hidden viewBox="0 0 24 24" className="h-8 w-8" fill={value >= n ? "var(--color-accent-500)" : "none"} stroke={value >= n ? "var(--color-accent-500)" : "#8b99b3"} strokeWidth="1.8" strokeLinejoin="round">
            <path d="M12 3l2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8z" />
          </svg>
        </button>
      ))}
    </div>
  );
}

/** Notes save when you leave the box, so there's no button to forget. */
export function NotesField({ recipe, saved }: { recipe: Recipe; saved?: SavedRecipe }) {
  const [text, setText] = useState(saved?.notes ?? "");
  return (
    <label className="block">
      <span className="font-semibold">Notes for next time</span>
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => text.trim() !== (saved?.notes ?? "") && annotate(recipe, { notes: text.trim() || undefined }) && toast("Note saved")}
        rows={3}
        placeholder="Less salt, 5 more minutes in our oven…"
        className="field mt-1.5"
      />
    </label>
  );
}

export function markCooked(recipe: Recipe, saved?: SavedRecipe): void {
  const today = isoDay(new Date());
  const before = saved?.cooked ?? [];
  if (before.includes(today)) return toast("Already marked as cooked today");
  if (annotate(recipe, { cooked: [...before, today].sort() })) toast("Marked as cooked today", { label: "Undo", run: () => annotate(recipe, { cooked: before }) });
}

export function CookNotesPanel({ recipe, saved }: { recipe: Recipe; saved?: SavedRecipe }) {
  const cooked = saved?.cooked ?? [];
  const last = cooked[cooked.length - 1];
  return (
    <section aria-labelledby="mine" className="no-print rounded-panel bg-white p-6 sm:p-8">
      <h2 id="mine" className="text-2xl font-bold text-brand-900">
        How did it turn out?
      </h2>
      <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Stars value={saved?.rating} onChange={(rating) => annotate(recipe, { rating })} />
        <button type="button" onClick={() => markCooked(recipe, saved)} className="btn btn-tint">
          <Icon name="check" /> I cooked this
        </button>
        {last && (
          <span className="text-muted">
            Cooked {cooked.length === 1 ? "once" : `${cooked.length} times`}, last on {monthDay(last)}
          </span>
        )}
      </div>
      <div className="mt-4">
        <NotesField key={saved?.notes ?? ""} recipe={recipe} saved={saved} />
      </div>
    </section>
  );
}
