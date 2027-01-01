"use client";
import { useMemo, useState } from "react";
import type { Ingredient, Recipe, Step } from "@/lib/extract/types";
import { useProgress, unitStore } from "@/lib/progress";
import { annotate, removeSaved, savedStore, saveRecipe } from "@/lib/saved";
import { formatMinutes, formatQuantity } from "@/lib/scale";
import { addRecipes } from "@/lib/shopping";
import { toast } from "@/lib/toast";
import { hasUsUnits, ingredientLine, stepText } from "@/lib/units";
import { Amount } from "./Amount";
import { CookMode } from "./CookMode";
import { CookNotesPanel } from "./CookNotesPanel";
import { EditSheet } from "./EditSheet";
import { Icon, type IconName } from "./Icon";
import { IngredientText } from "./IngredientText";
import { ObsidianSave } from "./ObsidianSave";
import { PickDay } from "./PlanSheets";
import { Plate } from "./Plate";
import { recipeHref } from "./PlateCard";
import { CheckMark } from "./ShoppingList";
import { TimerChip } from "./TimerChip";

function groupBy<T extends { section?: string }>(items: T[]): { section?: string; items: { item: T; index: number }[] }[] {
  const groups: { section?: string; items: { item: T; index: number }[] }[] = [];
  items.forEach((item, index) => {
    const last = groups[groups.length - 1];
    if (last && last.section === item.section) last.items.push({ item, index });
    else groups.push({ section: item.section, items: [{ item, index }] });
  });
  return groups;
}

const MULTIPLIERS = [0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8];

export function RecipeView({ recipe: fetched }: { recipe: Recipe }) {
  const saved = savedStore.use().find((r) => r.id === fetched.id);
  // Your saved version, with your edits, wins over what the site says today.
  const recipe: Recipe = saved ?? fetched;
  const [progress, setProgress] = useProgress(recipe.id);
  const units = unitStore.use();
  const [open, setOpen] = useState<"cook" | "plan" | "edit" | null>(null);

  const base = recipe.yield?.amount && recipe.yield.amount > 0 ? recipe.yield.amount : undefined;
  const factor = progress.factor;
  const servings = base ? Math.round(base * factor * 100) / 100 : undefined;
  const checked = useMemo(() => new Set(progress.checked), [progress.checked]);
  const ingredientGroups = useMemo(() => groupBy<Ingredient>(recipe.ingredients), [recipe.ingredients]);
  const stepGroups = useMemo(() => groupBy<Step>(recipe.steps), [recipe.steps]);
  const canConvert = useMemo(() => hasUsUnits(recipe.ingredients), [recipe.ingredients]);
  const pasted = recipe.extraction.method === "text";
  const source = recipe.canonicalUrl ?? recipe.sourceUrl;
  const href = saved || pasted ? recipeHref(recipe.id) : `/r?url=${encodeURIComponent(recipe.sourceUrl)}`;
  const left = recipe.ingredients.length - checked.size;

  function nudge(dir: 1 | -1) {
    if (base && servings) return setProgress({ factor: Math.max(1, servings + dir) / base });
    const i = MULTIPLIERS.indexOf(factor);
    setProgress({ factor: MULTIPLIERS[Math.max(0, Math.min(MULTIPLIERS.length - 1, (i < 0 ? 3 : i) + dir))]! });
  }
  function toggleChecked(i: number) {
    setProgress({ checked: checked.has(i) ? progress.checked.filter((x) => x !== i) : [...progress.checked, i] });
  }
  function toggleSave() {
    if (!saved) {
      if (saveRecipe(recipe)) toast("Saved on this device");
      return;
    }
    const before = savedStore.get();
    removeSaved(recipe.id);
    toast("Removed from your recipes", { label: "Undo", run: () => savedStore.set(before) });
  }
  function addToList() {
    if (!saveRecipe(recipe)) return;
    const { count, undo } = addRecipes([{ recipe, factor, have: checked }]);
    if (count) toast(`${count} ${count === 1 ? "thing" : "things"} on the shopping list`, { label: "Undo", run: undo });
  }
  async function share() {
    const link = pasted ? undefined : `${location.origin}/r?url=${encodeURIComponent(recipe.sourceUrl)}`;
    try {
      if (navigator.share) return await navigator.share({ title: recipe.title, text: `${recipe.title} (from ${recipe.sourceSite})`, url: link });
      await navigator.clipboard.writeText(link ?? recipe.title);
      toast("Link copied");
    } catch {
      /* share sheet closed */
    }
  }

  const unit = recipe.yield?.unit;
  const servingsLabel = servings
    ? `${formatQuantity(servings)} ${unit && unit !== "servings" ? unit : servings === 1 ? "serving" : "servings"}`
    : `${formatQuantity(factor)}× recipe`;
  const times = [
    { label: "Prep", value: formatMinutes(recipe.times.prepMin) },
    { label: "Cook", value: formatMinutes(recipe.times.cookMin) },
    { label: "Total", value: formatMinutes(recipe.times.totalMin) },
  ].filter((t) => t.value);

  return (
    <article className="mx-auto max-w-6xl px-4 pt-3 sm:px-6 sm:pt-6">
      <header className="grid items-center gap-x-14 gap-y-6 md:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="max-md:order-2">
          {!pasted && (
            <a href={source} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1.5 font-semibold text-brand-700 hover:underline">
              {recipe.sourceSite}
              <Icon name="external" className="h-4 w-4" />
              <span className="sr-only">(view original recipe)</span>
            </a>
          )}
          <h1 className="text-[clamp(2.4rem,6vw,4.25rem)] font-extrabold leading-[.98] tracking-[-.03em] text-brand-900">{recipe.title}</h1>
          {(recipe.author || saved?.edited) && (
            <p className="mt-2 text-muted">{[recipe.author && `By ${recipe.author}`, saved?.edited && "edited by you"].filter(Boolean).join(", ")}</p>
          )}
          {recipe.description && <p className="no-print mt-3 line-clamp-3 max-w-prose text-lg leading-relaxed text-muted">{recipe.description}</p>}
          {times.length > 0 && (
            <dl className="mt-4 flex flex-wrap gap-x-7 gap-y-1">
              {times.map((t) => (
                <div key={t.label} className="flex items-baseline gap-1.5">
                  <dt className="text-muted">{t.label}</dt>
                  <dd className="num text-lg font-bold">{t.value}</dd>
                </div>
              ))}
            </dl>
          )}
          <div className="no-print mt-6 flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setOpen("cook")} className="btn btn-go h-14 text-lg max-sm:w-full sm:px-7">
              <Icon name="play" fill />
              {progress.step ? `Keep cooking, step ${Math.min(progress.step + 1, recipe.steps.length)}` : "Start cooking"}
            </button>
            <button type="button" aria-pressed={!!saved} onClick={toggleSave} aria-label={saved ? "Saved. Remove from your recipes" : "Save"} className={`btn max-sm:flex-1 ${saved ? "btn-blue" : "btn-plain"}`}>
              <Icon name="bookmark" fill={!!saved} /> {saved ? "Saved" : "Save"}
            </button>
            <button type="button" onClick={() => setOpen("plan")} className="btn btn-plain max-sm:flex-1">
              <Icon name="calendar" /> Plan
            </button>
            <div className="flex max-sm:w-full max-sm:justify-between">
              <IconButton icon="heart" label="Favorite" pressed={!!saved?.favorite} onClick={() => annotate(recipe, { favorite: !saved?.favorite })} />
              <IconButton icon="edit" label="Edit" onClick={() => setOpen("edit")} />
              <IconButton icon="share" label="Share" onClick={share} />
              <IconButton icon="print" label="Print" onClick={() => window.print()} />
            </div>
          </div>
        </div>
        <Plate src={recipe.imageUrl} alt={recipe.title} rim={9} lazy={false} className={`mx-auto w-52 max-md:order-1 md:w-full ${recipe.imageUrl ? "" : "print:hidden"}`} />
      </header>

      <div className="mt-10 grid gap-8 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:items-start lg:gap-14">
        <section aria-labelledby="ingredients" className="print-plain rounded-panel bg-white p-5 sm:p-7 md:sticky md:top-4 md:max-h-[calc(100dvh-2rem)] md:overflow-y-auto print:max-h-none">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="ingredients" className="text-3xl font-bold text-brand-900">
              Ingredients
            </h2>
            {checked.size > 0 && (
              <button type="button" onClick={() => setProgress({ checked: [] })} className="no-print min-h-8 font-semibold text-brand-700 hover:underline">
                Untick {checked.size}
              </button>
            )}
          </div>

          <div className="no-print mt-3 flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-full bg-surface p-1" role="group" aria-label="Servings">
              <button type="button" aria-label="Fewer servings" disabled={servings ? servings <= 1 : factor <= MULTIPLIERS[0]!} onClick={() => nudge(-1)} className="grid h-10 w-10 place-items-center rounded-full bg-white text-brand-700 hover:bg-brand-100 disabled:opacity-40">
                <Icon name="minus" />
              </button>
              <span className="num min-w-22 px-2 text-center font-semibold" aria-live="polite">
                <Amount text={servingsLabel} />
              </span>
              <button type="button" aria-label="More servings" onClick={() => nudge(1)} className="grid h-10 w-10 place-items-center rounded-full bg-white text-brand-700 hover:bg-brand-100">
                <Icon name="plus" />
              </button>
            </div>
            {factor !== 1 && (
              <button type="button" onClick={() => setProgress({ factor: 1 })} aria-label="Reset servings" className="grid h-11 w-11 place-items-center rounded-full text-muted hover:bg-surface">
                <Icon name="reset" />
              </button>
            )}
            {canConvert && (
              <div className="flex rounded-full bg-surface p-1" role="group" aria-label="Units">
                {(["original", "metric"] as const).map((u) => (
                  <button key={u} type="button" aria-pressed={units === u} onClick={() => unitStore.set(u)} className="h-10 rounded-full px-3 font-semibold text-muted aria-pressed:bg-white aria-pressed:text-brand-700">
                    {u === "original" ? "US" : "Metric"}
                  </button>
                ))}
              </div>
            )}
          </div>
          <p className="print-only">For {servingsLabel}</p>

          {ingredientGroups.map((g, gi) => (
            <div key={gi} className="mt-5">
              {g.section && <h3 className="text-lg font-bold">{g.section}</h3>}
              <ul>
                {g.items.map(({ item, index }) => {
                  const on = checked.has(index);
                  return (
                    <li key={index} className="border-b border-line last:border-0">
                      <label className="flex items-start gap-3.5 py-2.5">
                        <input type="checkbox" checked={on} onChange={() => toggleChecked(index)} className="peer sr-only" />
                        <CheckMark on={on} />
                        <span className="min-w-0 flex-1 pt-px text-[1.06rem]">
                          <IngredientText line={ingredientLine(item, factor, units)} struck={on} />
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
          <button type="button" disabled={left <= 0} onClick={addToList} className="no-print btn btn-tint mt-5 h-13 w-full">
            <Icon name="basket" />
            {checked.size === 0 ? "Add to shopping list" : left <= 0 ? "You have everything" : `Add the other ${left} to shopping list`}
          </button>
          {canConvert && units === "metric" && <p className="no-print mt-3 text-sm text-muted">Weights use the site’s own numbers when it gives them, and typical weights per cup when it doesn’t.</p>}
        </section>

        <section aria-labelledby="steps" className="print-plain md:pt-7">
          <h2 id="steps" className="text-3xl font-bold text-brand-900">
            Steps
          </h2>
          {stepGroups.map((g, gi) => (
            <div key={gi} className="mt-5">
              {g.section && <h3 className="mb-3 text-xl font-bold text-brand-700">{g.section}</h3>}
              <ol className="space-y-7">
                {g.items.map(({ item, index }) => (
                  <li key={index} className="avoid-break grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-3 sm:grid-cols-[3.25rem_minmax(0,1fr)]">
                    <span aria-hidden className="display pt-px text-right text-3xl font-extrabold leading-none tabular-nums text-brand-600 sm:text-4xl">
                      {index + 1}
                    </span>
                    <div className="min-w-0 sm:pl-2">
                      <p className="max-w-[62ch] text-lg leading-relaxed">{stepText(item.text, units)}</p>
                      {item.timerSeconds && (
                        <div className="mt-2.5">
                          <TimerChip seconds={item.timerSeconds} source={`${recipe.id}:${index}`} label={`Step ${index + 1}, ${recipe.title}`} href={href} />
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </section>
      </div>

      <div className="mt-14 grid gap-5 lg:grid-cols-2 lg:items-start">
        <CookNotesPanel key={saved ? "saved" : "new"} recipe={recipe} saved={saved} />
        <ObsidianSave recipe={recipe} />
      </div>

      {!pasted && (
        <p className="mt-8 text-muted print:hidden">
          Recipe from{" "}
          <a href={source} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline">
            {recipe.sourceSite}
          </a>
          . All credit to the original author.
        </p>
      )}
      <p className="print-only mt-2 break-all text-xs">{pasted ? "Pasted recipe" : `Source: ${source}`}. Printed with Thyme Saver.</p>

      {open === "cook" && (
        <CookMode
          recipe={recipe}
          factor={factor}
          units={units}
          step={progress.step ?? 0}
          onStep={(step) => setProgress({ step })}
          onClose={() => setOpen(null)}
          servingsLabel={servingsLabel}
          href={href}
        />
      )}
      {open === "plan" && <PickDay recipe={recipe} factor={factor} onClose={() => setOpen(null)} />}
      {open === "edit" && <EditSheet recipe={recipe} onClose={() => setOpen(null)} />}
    </article>
  );
}

function IconButton({ icon, label, pressed, onClick }: { icon: IconName; label: string; pressed?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} title={label} aria-pressed={pressed} className={`grid h-11 w-11 place-items-center rounded-full hover:bg-white ${pressed ? "text-accent-600" : "text-brand-700"}`}>
      <Icon name={icon} fill={pressed} />
    </button>
  );
}
