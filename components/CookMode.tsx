"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Recipe } from "@/lib/extract/types";
import { annotate, getSaved, savedStore } from "@/lib/saved";
import { ingredientsForStep } from "@/lib/stepIngredients";
import { ingredientLine, stepText, type UnitSystem } from "@/lib/units";
import { Icon } from "./Icon";
import { IngredientText } from "./IngredientText";
import { markCooked, NotesField, Stars } from "./CookNotesPanel";
import { Plate } from "./Plate";
import { TimerChip } from "./TimerChip";
import { TimerDock } from "./TimerDock";

function useWakeLock(): boolean {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!("wakeLock" in navigator)) return;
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
    };
  }, []);
  return held;
}

/** Long steps get smaller type so they still fit on one screen. */
const stepSize = (n: number) => (n < 110 ? "text-[clamp(1.75rem,4.2vw,3.1rem)] leading-[1.22]" : n < 260 ? "text-[clamp(1.5rem,3vw,2.3rem)] leading-[1.3]" : "text-[clamp(1.25rem,2.1vw,1.65rem)] leading-[1.42]");

export function CookMode({
  recipe,
  factor,
  units,
  step,
  onStep,
  onClose,
  servingsLabel,
  href,
}: {
  recipe: Recipe;
  factor: number;
  units: UnitSystem;
  step: number;
  onStep: (i: number) => void;
  onClose: () => void;
  servingsLabel: string;
  href: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [showAll, setShowAll] = useState(false);
  const held = useWakeLock();
  const saved = savedStore.use().find((r) => r.id === recipe.id);
  const total = recipe.steps.length;
  const done = step >= total;
  const current = recipe.steps[step];
  const used = useMemo(() => (current ? ingredientsForStep(current, recipe.ingredients) : []), [current, recipe.ingredients]);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);
  useEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [step]);

  const go = (i: number) => {
    setShowAll(false);
    onStep(Math.max(0, Math.min(total, i)));
  };

  return (
    <dialog
      ref={ref}
      aria-label={`Cooking ${recipe.title}`}
      onClose={onClose}
      onKeyDown={(e) => {
        if ((e.target as HTMLElement).closest("textarea, input")) return;
        if (e.key === "ArrowRight") go(step + 1);
        if (e.key === "ArrowLeft") go(step - 1);
      }}
      onTouchStart={(e) => (touch.current = { x: e.touches[0]!.clientX, y: e.touches[0]!.clientY })}
      onTouchEnd={(e) => {
        const s = touch.current;
        const t = e.changedTouches[0];
        touch.current = null;
        if (!s || !t || (e.target as HTMLElement).closest("textarea, [data-noswipe]")) return;
        const dx = t.clientX - s.x;
        if (Math.abs(dx) > 70 && Math.abs(dx) > 2 * Math.abs(t.clientY - s.y)) go(step + (dx < 0 ? 1 : -1));
      }}
      className="no-print m-0 h-dvh max-h-none w-full max-w-none flex-col bg-white p-0 open:flex"
    >
      <div className="flex flex-none items-center gap-3 px-4 pb-2 pt-[max(.75rem,env(safe-area-inset-top))] sm:px-8">
        <button type="button" onClick={() => ref.current?.close()} className="btn btn-tint">
          <Icon name="close" className="h-4 w-4" /> <span>Stop<span className="max-sm:hidden"> cooking</span></span>
        </button>
        <p className="min-w-0 flex-1 truncate text-center font-semibold max-sm:text-sm">{recipe.title}</p>
        <button type="button" aria-pressed={showAll} onClick={() => setShowAll(!showAll)} className="btn btn-tint aria-pressed:bg-brand-600 aria-pressed:text-white">
          <Icon name="list" /> <span className="max-sm:sr-only">All ingredients</span>
        </button>
      </div>

      <div ref={body} className="min-h-0 flex-1 overflow-y-auto">
        {showAll ? (
          <div className="mx-auto max-w-2xl px-5 py-6">
            <h2 className="text-3xl font-bold text-brand-900">Ingredients for {servingsLabel}</h2>
            <ul className="mt-4 text-xl">
              {recipe.ingredients.map((ing, i) => (
                <li key={i}>
                  {ing.section && ing.section !== recipe.ingredients[i - 1]?.section && <h3 className="mt-5 text-xl font-bold text-brand-700">{ing.section}</h3>}
                  <div className="border-b border-line py-2.5">
                    <IngredientText line={ingredientLine(ing, factor, units)} />
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ) : done ? (
          <div className="mx-auto grid min-h-full max-w-4xl items-center gap-8 px-5 py-8 md:grid-cols-[20rem_1fr] md:gap-14">
            <Plate src={recipe.imageUrl} rim={12} progress={1} lazy={false} className="mx-auto w-52 md:w-full" />
            <div>
              <h2 className="text-5xl font-extrabold tracking-[-.03em] text-brand-900">It’s ready.</h2>
              <p className="mt-2 text-lg text-muted">Rate it while you remember. It’s kept with the recipe.</p>
              <div className="mt-3">
                <Stars value={saved?.rating} onChange={(rating) => annotate(recipe, { rating })} />
              </div>
              <div className="mt-3">
                <NotesField recipe={recipe} saved={saved} />
              </div>
            </div>
          </div>
        ) : (
          current && (
            <div className="mx-auto grid min-h-full max-w-6xl content-center gap-6 px-5 py-6 sm:px-8 md:grid-cols-[15rem_1fr] md:items-center md:gap-14">
              <Plate rim={12} progress={(step + 1) / total} className="w-28 max-md:[--rim:8px] md:w-60">
                <span className="grid h-full content-center justify-items-center text-center" aria-live="polite">
                  <span className="sr-only">Step </span>
                  <span className="display text-4xl font-extrabold leading-none text-brand-900 md:text-8xl">{step + 1}</span>
                  <span className="text-sm text-muted md:mt-1 md:text-xl">of {total}</span>
                </span>
              </Plate>
              <div>
                {current.section && <p className="mb-2 text-lg font-semibold text-brand-700">{current.section}</p>}
                <p className={`max-w-[46ch] font-medium ${stepSize(current.text.length)}`}>{stepText(current.text, units)}</p>
                {used.length > 0 && (
                  <ul aria-label="For this step" className="mt-6 flex flex-wrap gap-2">
                    {used.map((i) => (
                      <li key={i} className="rounded-2xl bg-brand-50 px-4 py-2.5 text-lg leading-snug">
                        <IngredientText line={ingredientLine(recipe.ingredients[i]!, factor, units)} name={recipe.ingredients[i]!.name} inline />
                      </li>
                    ))}
                  </ul>
                )}
                {current.timerSeconds && (
                  <div className="mt-6">
                    <TimerChip big seconds={current.timerSeconds} source={`${recipe.id}:${step}`} label={`Step ${step + 1}, ${recipe.title}`} href={href} />
                  </div>
                )}
              </div>
            </div>
          )
        )}
      </div>

      <div className="flex-none px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2 sm:px-8">
        <div data-noswipe className="mb-2 flex justify-center">
          <TimerDock except={done || showAll ? undefined : `${recipe.id}:${step}`} />
        </div>
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <button type="button" disabled={step === 0} onClick={() => go(step - 1)} className="btn btn-tint h-16 flex-1 text-lg">
            Back
          </button>
          {done ? (
            <button
              type="button"
              onClick={() => {
                markCooked(recipe, getSaved(recipe.id));
                onStep(0);
                ref.current?.close();
              }}
              className="btn btn-go h-16 flex-[2] text-xl"
            >
              Finish
            </button>
          ) : (
            <button type="button" autoFocus onClick={() => go(step + 1)} className="btn btn-go h-16 flex-[2] text-xl">
              {step === total - 1 ? "All done" : "Next step"}
            </button>
          )}
        </div>
        <p className="mt-2 text-center text-sm text-muted">{held ? "Your screen stays on while you cook." : "This browser may let your screen turn off."}</p>
      </div>
    </dialog>
  );
}
