"use client";
import { useState, useSyncExternalStore } from "react";
import type { Recipe } from "@/lib/extract/types";
import { DEFAULT_OBSIDIAN, noteFileName, obsidianNewUri, recipeToMarkdown, toTag, type NoteTags, type ObsidianSettings } from "@/lib/obsidian";

const KEY = "thyme-saver:obsidian:v1";
const EVENT = "thyme-saver:obsidian";

function readRaw(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}
function subscribe(cb: () => void) {
  window.addEventListener(EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
function parse(raw: string): ObsidianSettings {
  try {
    const v = JSON.parse(raw) as Partial<ObsidianSettings>;
    return { vault: v.vault ?? DEFAULT_OBSIDIAN.vault, folder: v.folder ?? DEFAULT_OBSIDIAN.folder };
  } catch {
    return DEFAULT_OBSIDIAN;
  }
}
function store(s: ObsidianSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {}
  window.dispatchEvent(new Event(EVENT));
}

type State = { status: "idle" } | { status: "tagging" } | { status: "ready"; tags: NoteTags; markdown: string; uri: string };

export function ObsidianSave({ recipe }: { recipe: Recipe }) {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  const settings = parse(raw);
  const [state, setState] = useState<State>({ status: "idle" });
  const [msg, setMsg] = useState("");

  async function prepare(open: boolean) {
    setMsg("");
    let tags: NoteTags | null = state.status === "ready" ? state.tags : null;
    if (!tags) {
      setState({ status: "tagging" });
      try {
        const res = await fetch("/api/keywords", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(recipe),
        });
        if (res.ok) tags = (await res.json()) as NoteTags;
      } catch {}
      tags ??= { keywords: recipe.tags.keywords.slice(0, 8), ai: false };
    }
    const markdown = recipeToMarkdown(recipe, tags);
    const uri = obsidianNewUri({ ...settings, vault: settings.vault.trim() || DEFAULT_OBSIDIAN.vault }, recipe.title, markdown);
    setState({ status: "ready", tags, markdown, uri });
    if (open) window.location.assign(uri);
    return markdown;
  }

  async function copy() {
    try {
      if (state.status === "ready") await navigator.clipboard.writeText(state.markdown);
      else if (typeof ClipboardItem !== "undefined") {
        // Safari only lets a page copy during the tap, so hand it the note as a promise.
        const blob = prepare(false).then((md) => new Blob([md], { type: "text/plain" }));
        await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob })]);
      } else await navigator.clipboard.writeText(await prepare(false));
      setMsg("Note copied. Paste it into a new note in Obsidian.");
    } catch {
      setMsg("Couldn't copy here. Try Download instead.");
    }
  }

  async function download() {
    const md = state.status === "ready" ? state.markdown : await prepare(false);
    const url = URL.createObjectURL(new Blob([md], { type: "text/markdown" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${noteFileName(recipe.title)}.md`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  const busy = state.status === "tagging";
  const field = "mt-1 w-full rounded-lg border border-line bg-white px-3 py-2 text-sm focus:border-brand-500 focus:outline-none";

  return (
    <section aria-labelledby="obsidian-h" className="no-print mt-8 rounded-2xl border border-line bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="obsidian-h" className="text-lg font-bold text-ink">
            Save to Obsidian
          </h2>
          <p className="mt-1 text-sm text-muted">
            Makes a note from your recipe template in <span className="font-semibold text-ink">{settings.vault.trim() || DEFAULT_OBSIDIAN.vault}</span>, with keywords picked by AI.
          </p>
        </div>
        <button
          type="button"
          onClick={() => prepare(true)}
          disabled={busy}
          className="h-11 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
        >
          {busy ? "Picking keywords…" : "Save to Obsidian"}
        </button>
      </div>

      {state.status === "ready" && (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{state.tags.ai ? "Keywords by AI" : "Keywords"}</p>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {["recipe", ...state.tags.keywords.map(toTag)].filter(Boolean).map((t) => (
              <li key={t} className="rounded-full bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-800">
                {t}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-muted">
            Obsidian didn&apos;t open?{" "}
            <a href={state.uri} className="font-semibold text-brand-700 underline">
              Open it again
            </a>
            .
          </p>
        </div>
      )}

      <div className="mt-4 flex flex-wrap gap-2 text-sm">
        <button type="button" onClick={copy} disabled={busy} className="rounded-lg border border-line px-3 py-2 font-semibold text-brand-700 hover:bg-brand-50">
          Copy note
        </button>
        <button type="button" onClick={download} disabled={busy} className="rounded-lg border border-line px-3 py-2 font-semibold text-brand-700 hover:bg-brand-50">
          Download .md
        </button>
      </div>
      {msg && (
        <p role="status" className="mt-2 text-sm text-muted">
          {msg}
        </p>
      )}

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold text-muted">Vault and folder</summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="text-muted">Vault name</span>
            <input className={field} value={settings.vault} onChange={(e) => store({ ...settings, vault: e.target.value })} />
          </label>
          <label className="block">
            <span className="text-muted">Folder</span>
            <input className={field} value={settings.folder} onChange={(e) => store({ ...settings, folder: e.target.value })} />
          </label>
        </div>
        <p className="mt-2 text-xs text-muted">Saved on this device. Needs the Obsidian app on this Mac or iPhone.</p>
      </details>
    </section>
  );
}
