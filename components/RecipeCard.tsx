import Link from "next/link";
import type { SavedRecipe } from "@/lib/saved";
import { formatMinutes } from "@/lib/scale";
import { imageSrc } from "@/lib/image";

export function RecipeCard({ recipe, onRemove }: { recipe: SavedRecipe; onRemove?: () => void }) {
  const time = formatMinutes(recipe.times.totalMin);
  return (
    <li className="group relative flex overflow-hidden rounded-2xl border border-line bg-white shadow-sm">
      <Link href={`/r?saved=${encodeURIComponent(recipe.id)}`} className="flex min-w-0 flex-1 items-center gap-3 p-3">
        {recipe.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={imageSrc(recipe.imageUrl)} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.visibility = "hidden")} className="h-16 w-16 flex-none rounded-xl bg-surface object-cover" />
        ) : (
          <div className="h-16 w-16 flex-none rounded-xl bg-brand-50" />
        )}
        <div className="min-w-0">
          <p className="truncate font-semibold text-ink">{recipe.title}</p>
          <p className="truncate text-sm text-muted">
            {recipe.sourceSite}
            {time ? ` · ${time}` : ""}
          </p>
        </div>
      </Link>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${recipe.title}`}
          className="flex-none px-4 text-sm font-medium text-muted hover:bg-accent-50 hover:text-accent-800"
        >
          Remove
        </button>
      )}
    </li>
  );
}
