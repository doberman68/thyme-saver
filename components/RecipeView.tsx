"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Ingredient, Recipe, Step } from "@/lib/extract/types";
import { formatMinutes, formatQuantity, scaleIngredient } from "@/lib/scale";
import { removeSaved, saveRecipe, useSavedList } from "@/lib/saved";
import { imageSrc } from "@/lib/image";
import { TimerChip } from "./TimerChip";
import { ObsidianSave } from "./ObsidianSave";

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

function useWakeLock(on: boolean): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    let cancelled = false;
    const request = async () => {
      try {
        lock = await navigator.wakeLock.request("screen");
        if (cancelled) return void lock.release();
        setHeld(true);
        lock.addEventListener("release", () => setHeld(false));
      } catch {
        setHeld(false);
      }
    };
    void request();
    // The lock drops when the tab is hidden; take it again on return.
    const onVisible = () => document.visibilityState === "visible" && void request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
      void lock?.release();
      setHeld(false);
    };
  }, [on]);
  return held;
}

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

const ICONS = {
  bookmark: "M6 3h12v18l-6-4-6 4z",
  print: "M6 9V3h12v6M6 18H4v-7h16v7h-2M8 14h8v7H8z",
  share: "M12 3v12M7 8l5-5 5 5M5 13v7h14v-7",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  flame: "M12 22c4 0 7-3 7-7 0-5-5-7-5-12-3 2-4 5-4 7-1-1-2-2-2-4-2 2-3 5-3 8 0 5 3 8 7 8z",
  check: "M5 12l5 5 9-10",
};

function Meta({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
      <dd className="font-semibold text-ink">{value}</dd>
    </div>
  );
}

export function RecipeView({ recipe }: { recipe: Recipe }) {
  const baseServings = recipe.yield?.amount && recipe.yield.amount > 0 ? recipe.yield.amount : undefined;
  const [servings, setServings] = useState(baseServings ?? 1);
  const [multIdx, setMultIdx] = useState(MULTIPLIERS.indexOf(1));
  const factor = baseServings ? servings / baseServings : MULTIPLIERS[multIdx]!;
  const [checked, setChecked] = useState<Set<number>>(() => new Set());
  const [current, setCurrent] = useState<number | null>(null);
  const [cookMode, setCookMode] = useState(false);
  const [toast, setToast] = useState("");
  const wakeHeld = useWakeLock(cookMode);
  const saved = useSavedList().some((r) => r.id === recipe.id);
  const stepRefs = useRef<(HTMLLIElement | null)[]>([]);

  const ingredientGroups = useMemo(() => groupBy<Ingredient>(recipe.ingredients), [recipe.ingredients]);
  const stepGroups = useMemo(() => groupBy<Step>(recipe.steps), [recipe.steps]);
  const pasted = recipe.extraction.method === "text";

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 2500);
    return () => clearTimeout(id);
  }, [toast]);

  function toggleChecked(i: number) {
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  function goToStep(i: number) {
    setCurrent(i);
    stepRefs.current[i]?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function toggleSave() {
    if (saved) {
      removeSaved(recipe.id);
      setToast("Removed from saved");
    } else {
      saveRecipe({ ...recipe, extraction: { ...recipe.extraction, fromCache: false } });
      setToast("Saved on this device");
    }
  }

  async function share() {
    const link = pasted ? undefined : `${location.origin}/r?url=${encodeURIComponent(recipe.sourceUrl)}`;
    const data = { title: recipe.title, text: `${recipe.title} (from ${recipe.sourceSite})`, url: link };
    try {
      if (navigator.share) return await navigator.share(data);
      await navigator.clipboard.writeText(link ?? recipe.title);
      setToast("Link copied");
    } catch {
      /* share sheet closed */
    }
  }

  const servingsLabel = baseServings
    ? `${formatQuantity(servings)} ${recipe.yield?.unit && recipe.yield.unit !== "servings" ? recipe.yield.unit : servings === 1 ? "serving" : "servings"}`
    : `${formatQuantity(factor)}× recipe`;

  return (
    <article className={`mx-auto max-w-5xl px-4 pb-28 pt-6 ${cookMode ? "cook-mode" : ""}`}>
      {/* Header */}
      <header className="grid gap-5 md:grid-cols-[1fr_320px] md:items-start">
        <div>
          {!pasted && (
            <a
              href={recipe.canonicalUrl ?? recipe.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-sm font-semibold text-brand-700 hover:bg-brand-100"
            >
              {recipe.sourceSite}
              <Icon d={ICONS.external} className="h-4 w-4" />
              <span className="sr-only">(view original recipe)</span>
            </a>
          )}
          <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-brand-900 sm:text-4xl">{recipe.title}</h1>
          {recipe.author && <p className="mt-1 text-muted">by {recipe.author}</p>}
          {recipe.description && !cookMode && (
            <p className="no-print mt-3 line-clamp-3 max-w-prose text-muted">{recipe.description}</p>
          )}
          <dl className="mt-4 flex flex-wrap gap-2 text-sm">
            <Meta label="Prep" value={formatMinutes(recipe.times.prepMin)} />
            <Meta label="Cook" value={formatMinutes(recipe.times.cookMin)} />
            <Meta label="Total" value={formatMinutes(recipe.times.totalMin)} />
            {recipe.yield && <Meta label="Makes" value={`${formatQuantity(recipe.yield.amount)} ${recipe.yield.unit}`} />}
          </dl>
        </div>
        {recipe.imageUrl && !cookMode && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={imageSrc(recipe.imageUrl)}
            alt={recipe.title}
            onError={(e) => (e.currentTarget.style.display = "none")}
            className="recipe-photo aspect-[4/3] w-full rounded-2xl bg-surface object-cover shadow-sm"
          />
        )}
      </header>

      {/* Toolbar */}
      <div className="no-print sticky top-14 z-10 -mx-4 mt-5 border-y border-line bg-white/95 px-4 py-2 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-line bg-white" role="group" aria-label="Servings">
            <button
              type="button"
              aria-label="Fewer servings"
              disabled={baseServings ? servings <= 1 : multIdx === 0}
              onClick={() => (baseServings ? setServings((s) => Math.max(1, s - 1)) : setMultIdx((i) => Math.max(0, i - 1)))}
              className="h-10 w-10 rounded-l-xl text-xl font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-30"
            >
              −
            </button>
            <span className="min-w-20 px-1 text-center text-sm font-semibold tabular-nums sm:min-w-28" aria-live="polite">
              {servingsLabel}
            </span>
            <button
              type="button"
              aria-label="More servings"
              disabled={!baseServings && multIdx === MULTIPLIERS.length - 1}
              onClick={() =>
                baseServings ? setServings((s) => s + 1) : setMultIdx((i) => Math.min(MULTIPLIERS.length - 1, i + 1))
              }
              className="h-10 w-10 rounded-r-xl text-xl font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-30"
            >
              +
            </button>
          </div>
          {factor !== 1 && (
            <button
              type="button"
              onClick={() => (baseServings ? setServings(baseServings) : setMultIdx(MULTIPLIERS.indexOf(1)))}
              aria-label="Reset servings"
              className="h-10 rounded-xl px-2 text-sm font-medium text-muted hover:bg-surface"
            >
              ↺
            </button>
          )}
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              aria-pressed={cookMode}
              aria-label="Cook mode"
              onClick={() => setCookMode((c) => !c)}
              className={`flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ${
                cookMode ? "bg-accent-600 text-white" : "bg-accent-50 text-accent-800 hover:bg-accent-100"
              }`}
            >
              <Icon d={ICONS.flame} className="h-4 w-4" />
              Cook<span className="hidden sm:inline"> mode</span>
            </button>
            <button
              type="button"
              aria-pressed={saved}
              onClick={toggleSave}
              aria-label={saved ? "Saved. Remove from saved" : "Save"}
              className={`flex h-10 items-center gap-1.5 rounded-xl px-3 text-sm font-semibold ${saved ? "bg-brand-600 text-white" : "text-brand-700 hover:bg-brand-50"}`}
            >
              <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill={saved ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
                <path d={ICONS.bookmark} />
              </svg>
              <span className="hidden sm:inline">{saved ? "Saved" : "Save"}</span>
            </button>
            <button type="button" onClick={() => window.print()} aria-label="Print" className="hidden h-10 w-10 items-center sm:flex justify-center rounded-xl text-brand-700 hover:bg-brand-50">
              <Icon d={ICONS.print} />
            </button>
            <button type="button" onClick={share} aria-label="Share" className="flex h-10 w-10 items-center justify-center rounded-xl text-brand-700 hover:bg-brand-50">
              <Icon d={ICONS.share} />
            </button>
          </div>
        </div>
        {cookMode && (
          <p className="mt-1 text-xs text-muted">
            {wakeHeld ? "Screen will stay on while this page is open." : "Bigger text on. Your browser didn't let us keep the screen on."}
          </p>
        )}
      </div>

      {/* Body */}
      <div className="mt-6 grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:items-start">
        <section aria-labelledby="ingredients" className="print-plain rounded-2xl border border-line bg-white p-5 shadow-sm md:sticky md:top-32">
          <div className="flex items-baseline justify-between">
            <h2 id="ingredients" className="text-xl font-bold text-ink">
              Ingredients
            </h2>
            {checked.size > 0 && (
              <button type="button" onClick={() => setChecked(new Set())} className="no-print text-sm font-medium text-muted hover:text-ink">
                Clear {checked.size}
              </button>
            )}
          </div>
          {factor !== 1 && <p className="mt-1 text-sm text-accent-800">Scaled to {servingsLabel}.</p>}
          {ingredientGroups.map((g, gi) => (
            <div key={gi} className="mt-4 first:mt-3">
              {g.section && <h3 className="mb-1 text-sm font-bold uppercase tracking-wide text-brand-700">{g.section}</h3>}
              <ul className="divide-y divide-line">
                {g.items.map(({ item, index }) => {
                  const line = scaleIngredient(item, factor);
                  const on = checked.has(index);
                  return (
                    <li key={index}>
                      <label className="flex cursor-pointer items-start gap-3 py-2.5">
                        <input type="checkbox" checked={on} onChange={() => toggleChecked(index)} className="peer sr-only" />
                        <span
                          aria-hidden
                          className={`no-print mt-0.5 flex h-5 w-5 flex-none items-center justify-center rounded-md border-2 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-100 ${
                            on ? "border-accent-600 bg-accent-600 text-white" : "border-slate-300 bg-white"
                          }`}
                        >
                          {on && <Icon d={ICONS.check} className="h-3.5 w-3.5" />}
                        </span>
                        <span className={on ? "text-slate-400 line-through" : ""}>
                          {line.amount && <b className="font-semibold">{line.amount}</b>}
                          {line.rest}
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>

        <section aria-labelledby="steps" className="print-plain rounded-2xl border border-line bg-white p-5 shadow-sm">
          <h2 id="steps" className="text-xl font-bold text-ink">
            Steps
          </h2>
          {stepGroups.map((g, gi) => (
            <div key={gi} className="mt-4 first:mt-3">
              {g.section && <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-brand-700">{g.section}</h3>}
              <ol className="space-y-2">
                {g.items.map(({ item, index }) => {
                  const on = current === index;
                  return (
                    <li
                      key={index}
                      ref={(el) => {
                        stepRefs.current[index] = el;
                      }}
                      className={`avoid-break flex scroll-mt-36 gap-3 rounded-xl p-3 transition-colors ${on ? "bg-accent-50 ring-2 ring-accent-600" : "hover:bg-surface"}`}
                    >
                      <button
                        type="button"
                        onClick={() => setCurrent(on ? null : index)}
                        aria-label={`Step ${index + 1}${on ? ", current step" : ", mark as current"}`}
                        aria-pressed={on}
                        className={`flex h-8 w-8 flex-none items-center justify-center rounded-full text-sm font-bold ${
                          on ? "bg-accent-600 text-white" : "bg-brand-50 text-brand-700"
                        }`}
                      >
                        {index + 1}
                      </button>
                      <div className="min-w-0 pt-1">
                        <p className="step-text leading-relaxed" onClick={() => setCurrent(index)}>
                          {item.text}
                        </p>
                        {item.timerSeconds && <TimerChip seconds={item.timerSeconds} />}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </section>
      </div>

      <ObsidianSave recipe={recipe} />

      <footer className="mt-8 text-center text-sm text-muted">
        {!pasted && (
          <p>
            Recipe from{" "}
            <a href={recipe.canonicalUrl ?? recipe.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand-700 underline">
              {recipe.sourceSite}
            </a>
            . All credit to the original author.
          </p>
        )}
        <p className="print-only mt-2 break-all text-xs">{pasted ? "Pasted recipe" : `Source: ${recipe.canonicalUrl ?? recipe.sourceUrl}`} · Printed with Thyme Saver</p>
      </footer>

      {/* Cook mode step stepper */}
      {cookMode && recipe.steps.length > 1 && (
        <div className="no-print fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 p-3 backdrop-blur" style={{ paddingBottom: "max(0.75rem, env(safe-area-inset-bottom))" }}>
          <div className="mx-auto flex max-w-5xl items-center gap-2">
            <button
              type="button"
              disabled={current == null || current === 0}
              onClick={() => goToStep(Math.max(0, (current ?? 0) - 1))}
              className="h-12 flex-1 rounded-xl border border-line text-base font-semibold text-brand-700 disabled:opacity-30"
            >
              Back
            </button>
            <span className="min-w-24 text-center text-sm font-semibold tabular-nums text-muted">
              {current == null ? "Ready?" : `Step ${current + 1} of ${recipe.steps.length}`}
            </span>
            <button
              type="button"
              disabled={current === recipe.steps.length - 1}
              onClick={() => goToStep(current == null ? 0 : current + 1)}
              className="h-12 flex-1 rounded-xl bg-brand-600 text-base font-semibold text-white disabled:opacity-30"
            >
              {current == null ? "Start" : "Next step"}
            </button>
          </div>
        </div>
      )}

      {toast && (
        <div role="status" className="no-print fixed inset-x-0 bottom-24 z-30 mx-auto w-fit rounded-full bg-ink px-4 py-2 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </article>
  );
}
