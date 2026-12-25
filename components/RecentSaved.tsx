"use client";
import Link from "next/link";
import { useSavedList } from "@/lib/saved";
import { RecipeCard } from "./RecipeCard";

export function RecentSaved() {
  const saved = useSavedList();
  if (!saved.length) return null;
  return (
    <section aria-labelledby="recent">
      <div className="flex items-baseline justify-between">
        <h2 id="recent" className="text-sm font-semibold uppercase tracking-widest text-muted">
          Your saved recipes
        </h2>
        <Link href="/saved" className="text-sm font-semibold text-brand-700 hover:underline">
          See all {saved.length}
        </Link>
      </div>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {saved.slice(0, 4).map((r) => (
          <RecipeCard key={r.id} recipe={r} />
        ))}
      </ul>
    </section>
  );
}
