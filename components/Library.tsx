"use client";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { makeBackup, restoreBackup } from "@/lib/backup";
import { isoDay } from "@/lib/dates";
import { courseName, filterSaved, useSavedList, type LibraryFilter } from "@/lib/saved";
import { useHydrated } from "@/lib/store";
import { toast } from "@/lib/toast";
import { PlateCard } from "./PlateCard";
import { Plate } from "./Plate";

const SORTS: { value: NonNullable<LibraryFilter["sort"]>; label: string }[] = [
  { value: "newest", label: "Newest first" },
  { value: "name", label: "A to Z" },
  { value: "quickest", label: "Quickest first" },
  { value: "rating", label: "Best rated first" },
];

export function Library() {
  const ready = useHydrated();
  const saved = useSavedList();
  const [f, setF] = useState<LibraryFilter>({ sort: "newest" });
  const shown = useMemo(() => filterSaved(saved, f), [saved, f]);
  const courses = useMemo(() => {
    const n = new Map<string, number>();
    for (const r of saved) for (const c of new Set(r.tags.categories.map(courseName))) n.set(c, (n.get(c) ?? 0) + 1);
    return [...n].filter(([c]) => c.length < 22).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([c]) => c);
  }, [saved]);

  if (!ready) return <div className="min-h-96" />;
  if (!saved.length) {
    return (
      <div className="mt-10 grid justify-items-center text-center">
        <Plate rim={6} className="w-48" />
        <p className="display mt-6 text-2xl font-bold">No recipes yet</p>
        <p className="mt-1 max-w-sm text-muted">Open a recipe and tap Save. It stays on this device and opens without a connection.</p>
        <Link href="/" className="btn btn-go mt-5">
          Get a recipe
        </Link>
        <Backup empty />
      </div>
    );
  }
  return (
    <>
      <div className="mt-5 flex gap-2 sm:gap-3">
        <label className="min-w-0 flex-1">
          <span className="sr-only">Search recipes</span>
          <input type="search" value={f.query ?? ""} onChange={(e) => setF({ ...f, query: e.target.value })} placeholder="Name or ingredients, like chicken, garlic" className="field" />
        </label>
        <label>
          <span className="sr-only">Sort</span>
          <select value={f.sort} onChange={(e) => setF({ ...f, sort: e.target.value as LibraryFilter["sort"] })} className="field max-sm:w-32">
            {SORTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="no-scrollbar -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filters">
        <button type="button" className="chip" aria-pressed={!!f.favorites} onClick={() => setF({ ...f, favorites: !f.favorites })}>
          Favorites
        </button>
        <button type="button" className="chip" aria-pressed={!!f.quick} onClick={() => setF({ ...f, quick: !f.quick })}>
          30 minutes or less
        </button>
        {courses.map((c) => (
          <button key={c} type="button" className="chip" aria-pressed={f.course === c} onClick={() => setF({ ...f, course: f.course === c ? undefined : c })}>
            {c}
          </button>
        ))}
      </div>
      {shown.length ? (
        <ul className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((r, i) => (
            <PlateCard key={r.id} recipe={r} priority={i < 4} />
          ))}
        </ul>
      ) : (
        <div className="py-16 text-center">
          <p className="display text-xl font-bold">No recipe matches</p>
          <button type="button" onClick={() => setF({ sort: f.sort })} className="btn btn-plain mt-3">
            Clear search and filters
          </button>
        </div>
      )}
      <Backup />
    </>
  );
}

function Backup({ empty = false }: { empty?: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  function download() {
    const url = URL.createObjectURL(new Blob([makeBackup()], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `thyme-saver-${isoDay(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  async function restore(f: File | undefined) {
    if (!f) return;
    const r = restoreBackup(await f.text());
    toast("error" in r ? r.error : r.added ? `Added ${r.added} ${r.added === 1 ? "recipe" : "recipes"}` : "Everything in that file is already here");
  }
  return (
    <section aria-labelledby="backup" className="mt-16 border-t border-line pt-6 text-left">
      <h2 id="backup" className="text-xl font-bold">
        Move recipes to another device
      </h2>
      <p className="mt-1 max-w-prose text-muted">
        Recipes, the plan and the shopping list live in this browser only. Download a file here, then open it in Thyme Saver on the other device.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {!empty && (
          <button type="button" onClick={download} className="btn btn-plain">
            Download a backup
          </button>
        )}
        <button type="button" onClick={() => file.current?.click()} className="btn btn-plain">
          Open a backup
        </button>
        <input
          ref={file}
          type="file"
          accept="application/json,.json"
          aria-label="Backup file"
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            void restore(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
    </section>
  );
}
