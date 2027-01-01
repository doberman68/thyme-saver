"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useSavedList } from "@/lib/saved";
import { addManual, groupByAisle, listAsText, setDone, shoppingStore, type ShoppingItem } from "@/lib/shopping";
import { useHydrated } from "@/lib/store";
import { toast } from "@/lib/toast";
import { Amount } from "./Amount";
import { Icon } from "./Icon";
import { Plate } from "./Plate";
import { recipeHref } from "./PlateCard";

export function ShoppingList() {
  const ready = useHydrated();
  const lines = shoppingStore.use();
  const saved = useSavedList();
  const [text, setText] = useState("");
  const groups = useMemo(() => groupByAisle(lines), [lines]);
  const open = groups.map((g) => ({ ...g, items: g.items.filter((i) => !i.done) })).filter((g) => g.items.length);
  const bought = groups.flatMap((g) => g.items.filter((i) => i.done));
  const left = open.reduce((n, g) => n + g.items.length, 0);
  const recipes = [...new Map(lines.filter((l) => l.recipeId).map((l) => [l.recipeId!, l.recipeTitle ?? "Recipe"]))];

  function replace(next: typeof lines, message: string) {
    const before = lines;
    shoppingStore.set(next);
    toast(message, { label: "Undo", run: () => shoppingStore.set(before) });
  }
  async function share() {
    const t = listAsText(groups);
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) return await navigator.share({ title: "Shopping list", text: t });
      await navigator.clipboard.writeText(t);
      toast("List copied");
    } catch {
      /* share sheet closed */
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h1 className="text-5xl font-extrabold tracking-[-.03em] text-brand-900">Shopping list</h1>
        {left > 0 && (
          <button type="button" onClick={share} className="btn btn-plain">
            <Icon name="share" /> Send
          </button>
        )}
      </div>

      <form
        className="mt-5 flex max-w-xl gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!text.trim()) return;
          addManual(text);
          setText("");
        }}
      >
        <label className="flex-1">
          <span className="sr-only">Add something</span>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add something, like paper towels" enterKeyHint="done" className="field" />
        </label>
        <button className="btn btn-blue">Add</button>
      </form>

      {!ready ? (
        <div className="min-h-96" />
      ) : !lines.length ? (
        <div className="grid justify-items-center py-14 text-center">
          <Plate rim={6} className="w-44">
            <span className="grid h-full place-items-center text-brand-600">
              <Icon name="basket" className="h-16 w-16" />
            </span>
          </Plate>
          <p className="display mt-6 text-2xl font-bold">Nothing to buy</p>
          <p className="mt-1 max-w-sm text-muted">Tap “Add to shopping list” on a recipe, or shop for the whole week from the plan.</p>
          <Link href="/plan" className="btn btn-go mt-5">
            Plan the week
          </Link>
        </div>
      ) : (
        <>
          {recipes.length > 0 && (
            <ul aria-label="Recipes on this list" className="no-scrollbar -mx-4 mt-5 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              {recipes.map(([id, title]) => (
                <li key={id} className="flex flex-none items-center rounded-full bg-white p-1">
                  <Link href={recipeHref(id)} className="flex items-center gap-2.5 rounded-full pr-1 hover:text-brand-700">
                    <Plate src={saved.find((r) => r.id === id)?.imageUrl} rim={2} className="w-10" />
                    <span className="max-w-52 truncate font-semibold">{title}</span>
                  </Link>
                  <button type="button" aria-label={`Take ${title} off the list`} onClick={() => replace(lines.filter((l) => l.recipeId !== id), `Took ${title} off the list`)} className="grid h-10 w-10 place-items-center rounded-full text-muted hover:bg-surface">
                    <Icon name="close" className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {open.length > 0 ? (
            <div className="mt-5 rounded-panel bg-white px-5 py-6 sm:px-8 md:columns-2 md:gap-14">
              {open.map((g) => (
                <section key={g.aisle} aria-label={g.aisle} className="mb-7 break-inside-avoid-column last:mb-0">
                  <h2 className="border-b-3 border-brand-700 pb-1.5 text-xl font-bold text-brand-900">{g.aisle}</h2>
                  <ul>
                    {g.items.map((i) => (
                      <Row key={i.key} item={i} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          ) : (
            <p className="display mt-8 text-2xl font-bold">That’s everything.</p>
          )}

          {bought.length > 0 && (
            <section aria-labelledby="bought" className="mt-8">
              <div className="flex items-center justify-between">
                <h2 id="bought" className="text-xl font-bold">
                  In the basket
                </h2>
                <button type="button" onClick={() => replace(lines.filter((l) => !l.done), "Cleared what you bought")} className="btn text-brand-700">
                  Clear these
                </button>
              </div>
              <ul className="sm:columns-2 sm:gap-14">
                {bought.map((i) => (
                  <Row key={i.key} item={i} />
                ))}
              </ul>
            </section>
          )}
          <button type="button" onClick={() => replace([], "List cleared")} className="btn mt-6 text-muted hover:text-ink px-0">
            Clear the whole list
          </button>
        </>
      )}
    </>
  );
}

function Row({ item }: { item: ShoppingItem }) {
  return (
    <li className="break-inside-avoid border-b border-line last:border-0">
      <label className="flex min-h-13 items-center gap-3.5 py-2">
        <input type="checkbox" checked={item.done} onChange={() => setDone(item.ids, !item.done)} className="peer sr-only" />
        <CheckMark on={item.done} />
        <span className={`min-w-0 flex-1 leading-snug ${item.done ? "text-muted line-through" : ""}`}>
          <span className="font-semibold first-letter:uppercase inline-block">{item.name}</span>
          {item.from.length > 1 && !item.done && <span className="block text-sm text-muted">For {item.from.join(" and ")}</span>}
        </span>
        {item.amount && (
          <span className={`num flex-none text-right ${item.done ? "text-muted" : "font-semibold text-brand-700"}`}>
            <Amount text={item.amount} />
          </span>
        )}
      </label>
    </li>
  );
}

export function CheckMark({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden
      className={`no-print grid h-6 w-6 flex-none place-items-center rounded-full border-2 peer-focus-visible:ring-4 peer-focus-visible:ring-brand-100 ${on ? "border-brand-600 bg-brand-600 text-white" : "border-[#8b99b3] bg-white"}`}
    >
      {on && <Icon name="check" className="h-4 w-4" />}
    </span>
  );
}
