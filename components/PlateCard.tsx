"use client";
import Link from "next/link";
import { annotate, type SavedRecipe } from "@/lib/saved";
import { formatMinutes } from "@/lib/scale";
import { Icon } from "./Icon";
import { Plate } from "./Plate";

export const recipeHref = (id: string, factor = 1) => `/r?saved=${encodeURIComponent(id)}${factor !== 1 ? `&x=${factor}` : ""}`;

/** A saved recipe as a plate on the table. */
export function PlateCard({ recipe, priority = false }: { recipe: SavedRecipe; priority?: boolean }) {
  const time = formatMinutes(recipe.times.totalMin);
  return (
    <li className="relative min-w-0">
      <Link href={recipeHref(recipe.id)} className="group block rounded-panel text-center">
        <Plate src={recipe.imageUrl} lazy={!priority} className="mx-auto w-[88%] max-w-56 transition-transform duration-200 group-hover:-rotate-3 group-active:scale-95" />
        <span className="display mt-4 line-clamp-2 px-1 text-lg font-semibold leading-snug group-hover:text-brand-700">{recipe.title}</span>
        <span className="num mt-0.5 block text-muted">{[time, recipe.rating ? `${recipe.rating} of 5 stars` : ""].filter(Boolean).join(", ") || recipe.sourceSite}</span>
      </Link>
      <button
        type="button"
        aria-pressed={!!recipe.favorite}
        aria-label={`Favorite ${recipe.title}`}
        onClick={() => annotate(recipe, { favorite: !recipe.favorite })}
        className={`absolute right-0 top-0 grid h-11 w-11 place-items-center rounded-full bg-white shadow-sm ${recipe.favorite ? "text-accent-600" : "text-muted hover:text-brand-700"}`}
      >
        <Icon name="heart" fill={!!recipe.favorite} />
      </button>
    </li>
  );
}
