"use client";
import Link from "next/link";
import { useHydrated } from "@/lib/store";
import { useSavedList } from "@/lib/saved";
import { planStore } from "@/lib/plan";
import { useToday, weekday, weekOf } from "@/lib/dates";
import { Icon, type IconName } from "./Icon";
import { Plate } from "./Plate";
import { PlateCard, recipeHref } from "./PlateCard";

/** The big plate beside the headline: tonight's dinner, or the last recipe saved. */
export function HeroPlate() {
  const saved = useSavedList();
  const plan = planStore.use();
  const today = useToday();
  const tonight = (plan[today] ?? []).map((e) => ({ e, r: saved.find((r) => r.id === e.recipeId) })).find((x) => x.r);
  const recipe = tonight?.r ?? saved[0];
  return (
    <div className={recipe ? "flex items-center gap-5 md:block md:text-center" : "hidden md:block"}>
      <Plate src={recipe?.imageUrl} rim={9} lazy={false} className="mx-auto w-32 max-md:mx-0 max-md:[--rim:5px]! md:w-[min(24rem,100%)]" />
      {recipe && (
        <div className="min-w-0 md:mt-6">
          <p className="text-muted">{tonight ? "On for today" : "Last saved"}</p>
          <Link href={recipeHref(recipe.id, tonight?.e.factor)} className="display text-xl font-bold leading-tight text-brand-900 hover:text-brand-700 md:text-2xl">
            {recipe.title}
          </Link>
        </div>
      )}
    </div>
  );
}

const USES: { icon: IconName; title: string; body: string }[] = [
  { icon: "plate", title: "Read", body: "Ingredients and steps on one clean page, scaled to the number of people eating." },
  { icon: "play", title: "Cook", body: "One step at a time in big type, with its amounts and timer. The screen stays on." },
  { icon: "basket", title: "Shop", body: "Several recipes become one list, added up and sorted by aisle." },
  { icon: "calendar", title: "Plan", body: "Put dinners on the week, then shop for all of them at once." },
];

export function HomeTable() {
  const ready = useHydrated();
  const saved = useSavedList();
  const plan = planStore.use();
  const today = useToday();
  if (!ready) return <div className="min-h-96" />;

  if (!saved.length) {
    return (
      <section aria-labelledby="uses" className="mt-16 rounded-panel bg-white px-6 py-10 sm:px-10">
        <h2 id="uses" className="text-3xl font-bold text-brand-900">
          What you can do with a recipe here
        </h2>
        <dl className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
          {USES.map((u) => (
            <div key={u.title}>
              <Icon name={u.icon} className="h-8 w-8 text-brand-600" />
              <dt className="display mt-3 text-xl font-bold">{u.title}</dt>
              <dd className="mt-1 text-muted">{u.body}</dd>
            </div>
          ))}
        </dl>
      </section>
    );
  }

  return (
    <>
      <section aria-labelledby="week" className="mt-14">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="week" className="text-3xl font-bold text-brand-900">
            This week
          </h2>
          <Link href="/plan" className="font-semibold text-brand-700 hover:underline">
            Open the plan
          </Link>
        </div>
        <ol className="mt-5 grid grid-cols-7 gap-1.5 rounded-panel bg-white px-3 py-5 sm:gap-4 sm:px-6">
          {weekOf(today).map((d) => {
            const list = plan[d] ?? [];
            const first = list[0];
            const r = saved.find((x) => x.id === first?.recipeId);
            return (
              <li key={d} className={`min-w-0 text-center ${d < today ? "opacity-50" : ""}`}>
                <span className={`text-sm font-semibold sm:text-base ${d === today ? "rounded-full bg-accent-500 px-2 py-0.5 text-ink sm:px-3" : "text-muted"}`}>{weekday(d, "short")}</span>
                <Link href={r ? recipeHref(r.id, first!.factor) : "/plan"} aria-label={first ? `${weekday(d)}: ${list.map((e) => e.title).join(", ")}` : `${weekday(d)}: nothing planned`} className="mt-2 block rounded-full">
                  {first ? (
                    <Plate src={r?.imageUrl} rim={3} className="mx-auto w-full max-w-24" />
                  ) : (
                    <span className="mx-auto grid aspect-square w-full max-w-24 place-items-center rounded-full border-2 border-dashed border-line text-muted hover:border-brand-600 hover:text-brand-700">
                      <Icon name="plus" className="h-4 w-4 sm:h-5 sm:w-5" />
                    </span>
                  )}
                </Link>
                {first && <span className="mt-2 line-clamp-2 text-sm leading-tight max-sm:hidden">{first.title}</span>}
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="recent" className="mt-14">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="recent" className="text-3xl font-bold text-brand-900">
            Your recipes
          </h2>
          <Link href="/saved" className="font-semibold text-brand-700 hover:underline">
            See all {saved.length}
          </Link>
        </div>
        <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-9 sm:grid-cols-3 lg:grid-cols-4">
          {saved.slice(0, 8).map((r) => (
            <PlateCard key={r.id} recipe={r} />
          ))}
        </ul>
      </section>
    </>
  );
}
