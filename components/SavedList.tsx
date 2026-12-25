"use client";
import Link from "next/link";
import { useState } from "react";
import { removeSaved, useSavedList } from "@/lib/saved";
import { RecipeCard } from "./RecipeCard";

export function SavedList() {
  const saved = useSavedList();
  const [q, setQ] = useState("");
  const needle = q.trim().toLowerCase();
  const shown = needle
    ? saved.filter((r) =>
        [r.title, r.sourceSite, ...r.tags.keywords, ...r.ingredients.map((i) => i.name)].some((s) => s.toLowerCase().includes(needle)),
      )
    : saved;

  if (!saved.length) {
    return (
      <div className="mt-8 rounded-2xl border border-dashed border-line bg-white p-8 text-center">
        <p className="font-semibold">Nothing saved yet</p>
        <p className="mt-1 text-sm text-muted">Open a recipe and tap Save to keep it here.</p>
        <Link href="/" className="mt-4 inline-block rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white">
          Find a recipe
        </Link>
      </div>
    );
  }
  return (
    <>
      <label htmlFor="search" className="sr-only">
        Search saved recipes
      </label>
      <input
        id="search"
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={`Search ${saved.length} recipes by name or ingredient`}
        className="mt-6 h-12 w-full rounded-xl border border-line bg-white px-4 text-base shadow-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
      />
      {shown.length ? (
        <ul className="mt-4 grid gap-3">
          {shown.map((r) => (
            <RecipeCard
              key={r.id}
              recipe={r}
              onRemove={() => {
                if (confirm(`Remove “${r.title}” from saved?`)) removeSaved(r.id);
              }}
            />
          ))}
        </ul>
      ) : (
        <p className="mt-6 text-center text-muted">No saved recipe matches “{q}”.</p>
      )}
    </>
  );
}
