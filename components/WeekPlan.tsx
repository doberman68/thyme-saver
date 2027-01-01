"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { addDays, monthDay, useToday, weekday, weekOf } from "@/lib/dates";
import { planStore, plannedFactors, removeFromPlan } from "@/lib/plan";
import { useSavedList } from "@/lib/saved";
import { formatQuantity } from "@/lib/scale";
import { addRecipes } from "@/lib/shopping";
import { toast } from "@/lib/toast";
import { Icon } from "./Icon";
import { Plate } from "./Plate";
import { PickRecipe } from "./PlanSheets";
import { recipeHref } from "./PlateCard";

export function WeekPlan() {
  const today = useToday();
  const plan = planStore.use();
  const saved = useSavedList();
  const router = useRouter();
  const [offset, setOffset] = useState(0);
  const [picking, setPicking] = useState<string | null>(null);
  if (!today) return <div className="min-h-96" />;

  const days = weekOf(addDays(today, offset * 7));
  // What's already been eaten doesn't need shopping for.
  const ahead = days.filter((d) => d >= today);
  const needs = [...plannedFactors(plan, ahead)].flatMap(([id, factor]) => {
    const recipe = saved.find((r) => r.id === id);
    return recipe ? [{ recipe, factor }] : [];
  });
  const title = offset === 0 ? "This week" : offset === 1 ? "Next week" : offset === -1 ? "Last week" : `Week of ${monthDay(days[0]!)}`;

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <h1 className="text-5xl font-extrabold tracking-[-.03em] text-brand-900">{title}</h1>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="Previous week" onClick={() => setOffset(offset - 1)} className="btn btn-plain w-11 px-0">
            <Icon name="left" />
          </button>
          <button type="button" aria-label="Next week" onClick={() => setOffset(offset + 1)} className="btn btn-plain w-11 px-0">
            <Icon name="right" />
          </button>
          {offset !== 0 && (
            <button type="button" onClick={() => setOffset(0)} className="btn text-brand-700">
              Today
            </button>
          )}
        </div>
        {needs.length > 0 && (
          <button
            type="button"
            onClick={() => {
              const { count, undo } = addRecipes(needs);
              if (!count) return;
              router.push("/list");
              toast(`Added ${needs.length} ${needs.length === 1 ? "recipe" : "recipes"} to the list`, { label: "Undo", run: undo });
            }}
            className="btn btn-go sm:ml-auto"
          >
            <Icon name="basket" /> Shop for {needs.length} {needs.length === 1 ? "recipe" : "recipes"}
          </button>
        )}
      </div>

      <ol className="mt-7 grid gap-2 lg:grid-cols-7">
        {days.map((d) => {
          const list = plan[d] ?? [];
          const isToday = d === today;
          return (
            <li key={d} className={`min-w-0 gap-3 rounded-panel ${d < today && !list.length ? "hidden lg:flex" : "flex"} bg-white p-4 lg:min-h-96 lg:flex-col lg:px-3 ${d < today ? "opacity-60" : ""} ${isToday ? "shadow-[inset_0_0_0_3px_var(--color-accent-500)]" : ""}`}>
              <div className="flex w-16 flex-none flex-col gap-1 lg:contents">
              <h2 className="leading-tight lg:text-center">
                <span className="block text-lg font-bold">
                  <span className="lg:hidden">{weekday(d, "short")}</span>
                  <span className="max-lg:hidden">{weekday(d)}</span>
                </span>
                <span className="block font-sans text-sm font-normal text-muted">{isToday ? "Today" : monthDay(d)}</span>
              </h2>
              {d >= today && (
                <button
                  type="button"
                  aria-label={`Add to ${weekday(d)}`}
                  onClick={() => setPicking(d)}
                  className="grid h-11 w-11 place-items-center rounded-full bg-brand-50 text-brand-700 hover:bg-brand-100 lg:order-1 lg:mt-auto lg:w-full"
                >
                  <Icon name="plus" />
                </button>
              )}
              </div>
              <ul className="min-w-0 flex-1 space-y-3 self-center lg:self-auto lg:flex-none lg:space-y-5">
                {list.map((e) => {
                  const r = saved.find((x) => x.id === e.recipeId);
                  const name = (
                    <span className="min-w-0">
                      <span className="block font-semibold leading-snug">{e.title}</span>
                      {e.factor !== 1 && r && (
                        <span className="text-sm text-muted">{r.yield ? `${formatQuantity(r.yield.amount * e.factor)} ${r.yield.unit}` : `${formatQuantity(e.factor)}× the recipe`}</span>
                      )}
                    </span>
                  );
                  return (
                    <li key={e.id} className="group relative flex items-center gap-3 lg:block lg:text-center">
                      {r ? (
                        <Link href={recipeHref(r.id, e.factor)} className="flex min-w-0 flex-1 items-center gap-3 rounded-2xl hover:text-brand-700 lg:block">
                          <Plate src={r.imageUrl} rim={3} className="w-16 lg:mx-auto lg:mb-2.5 lg:w-[86%]" />
                          {name}
                        </Link>
                      ) : (
                        <span className="flex min-h-11 flex-1 items-center rounded-2xl bg-surface px-4 py-2 lg:justify-center">{name}</span>
                      )}
                      <button
                        type="button"
                        aria-label={`Remove ${e.title} from ${weekday(d)}`}
                        onClick={() => {
                          const before = planStore.get();
                          removeFromPlan(e.id);
                          toast(`Removed ${e.title}`, { label: "Undo", run: () => planStore.set(before) });
                        }}
                        className="grid h-11 w-11 flex-none place-items-center rounded-full text-muted hover:bg-surface hover:text-ink lg:absolute lg:-right-2 lg:-top-3 lg:h-9 lg:w-9 lg:bg-white lg:shadow-md"
                      >
                        <Icon name="close" className="h-4 w-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            </li>
          );
        })}
      </ol>
      {picking && <PickRecipe day={picking} onClose={() => setPicking(null)} />}
    </>
  );
}
