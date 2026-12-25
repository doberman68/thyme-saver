"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { ExtractError, ExtractErrorCode, Recipe } from "@/lib/extract/types";
import { findSavedByUrl, getSaved } from "@/lib/saved";
import { RecipeView } from "./RecipeView";
import { findUrl, UrlForm } from "./UrlForm";

type State =
  | { kind: "loading" }
  | { kind: "recipe"; recipe: Recipe }
  | { kind: "error"; code: ExtractErrorCode | "OFFLINE" | "NOT_SAVED"; message: string; url?: string }
  | { kind: "paste" };

const FRIENDLY: Record<ExtractErrorCode | "OFFLINE" | "NOT_SAVED", { title: string; body: string }> = {
  INVALID_URL: { title: "That link doesn't work", body: "Check that you copied the whole web address, starting with https://." },
  BLOCKED_HOST: { title: "We can't open that address", body: "Thyme Saver only reads public web pages." },
  FETCH_FAILED: { title: "The recipe site didn't answer", body: "It may be down or blocking us. Try again in a minute, or paste the recipe text." },
  TIMEOUT: { title: "The recipe site took too long", body: "Try again, or paste the recipe text below." },
  NO_RECIPE_FOUND: { title: "No recipe found on that page", body: "Some pages hide their recipe or don't have one. Paste the recipe text and we'll tidy it up." },
  RATE_LIMITED: { title: "Slow down a little", body: "That's a lot of recipes at once. Try again in a few minutes." },
  SITE_OPTED_OUT: { title: "This site asked not to be used", body: "We respect that. Open the original, or paste the recipe text yourself." },
  OFFLINE: { title: "You're offline", body: "Saved recipes still work. New links need a connection." },
  NOT_SAVED: { title: "That saved recipe isn't on this device", body: "Saves are kept per device and browser." },
};

const lookupUrl = (params: URLSearchParams) =>
  params.get("url") || findUrl(`${params.get("text") ?? ""} ${params.get("title") ?? ""}`) || "";

export function RecipeLoader() {
  const params = useSearchParams();
  const url = lookupUrl(params);
  const savedId = params.get("saved");
  const importId = params.get("import");
  const importReason = params.get("reason");
  const wantsPaste = params.get("paste") === "1";
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    const set = (s: State) => !cancelled && setState(s);
    async function load() {
      if (importId === "failed") {
        const code = (importReason && importReason in FRIENDLY ? importReason : "NO_RECIPE_FOUND") as ExtractErrorCode;
        return set({ kind: "error", code, message: "" });
      }
      if (importId) {
        try {
          const body = (await (await fetch(`/api/import?id=${encodeURIComponent(importId)}`)).json()) as Recipe | ExtractError;
          return set("error" in body ? { kind: "error", code: body.error, message: body.message } : { kind: "recipe", recipe: body });
        } catch {
          return set({ kind: "error", code: navigator.onLine ? "FETCH_FAILED" : "OFFLINE", message: "" });
        }
      }
      if (savedId) {
        const r = getSaved(savedId);
        return set(r ? { kind: "recipe", recipe: r } : { kind: "error", code: "NOT_SAVED", message: "" });
      }
      if (!url) return set(wantsPaste ? { kind: "paste" } : { kind: "error", code: "INVALID_URL", message: "" });
      const local = findSavedByUrl(url);
      if (local) return set({ kind: "recipe", recipe: local });
      set({ kind: "loading" });
      try {
        const res = await fetch(`/api/extract?url=${encodeURIComponent(url)}`);
        const body = (await res.json()) as Recipe | ExtractError;
        if ("error" in body) return set({ kind: "error", code: body.error, message: body.message, url });
        set({ kind: "recipe", recipe: body });
      } catch {
        set({ kind: "error", code: navigator.onLine ? "FETCH_FAILED" : "OFFLINE", message: "", url });
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [url, savedId, importId, importReason, wantsPaste]);

  useEffect(() => {
    document.title = state.kind === "recipe" ? `${state.recipe.title} · Thyme Saver` : "Thyme Saver";
  }, [state]);

  if (state.kind === "loading") return <RecipeSkeleton />;
  if (state.kind === "recipe") return <RecipeView recipe={state.recipe} />;
  if (state.kind === "paste") return <PasteBox onRecipe={(recipe) => setState({ kind: "recipe", recipe })} />;

  // Sites that turn our reader away (Allrecipes, Serious Eats…) answer 401/403.
  const blocked = state.code === "FETCH_FAILED" && /\b(401|403)\b/.test(state.message);
  const f = blocked
    ? {
        title: "This site blocks link readers",
        body: "Open the recipe, then tap the Send to Thyme Saver button in your bookmarks. It reads the page you have open, so it works here.",
      }
    : FRIENDLY[state.code];
  return (
    <main className="mx-auto max-w-2xl px-4 py-10">
      <div role="alert" className="rounded-2xl border border-accent-100 bg-accent-50 p-5">
        <h1 className="text-xl font-bold text-accent-800">{f.title}</h1>
        <p className="mt-1 text-ink">{f.body}</p>
        {state.message && state.message !== f.body && !blocked && <p className="mt-1 text-sm text-muted">{state.message}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {state.url && state.code !== "BLOCKED_HOST" && state.code !== "INVALID_URL" && (
            <a
              href={state.url}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white hover:bg-brand-700"
            >
              Open original
            </a>
          )}
          {!blocked && (state.code === "FETCH_FAILED" || state.code === "TIMEOUT" || state.code === "OFFLINE") && (
            <button type="button" onClick={() => location.reload()} className="rounded-xl border border-line bg-white px-4 py-2.5 font-semibold text-brand-700">
              Try again
            </button>
          )}
          {blocked && (
            <Link href="/about#send" className="rounded-xl border border-line bg-white px-4 py-2.5 font-semibold text-brand-700">
              Get the button
            </Link>
          )}
          {state.code === "NOT_SAVED" && (
            <Link href="/saved" className="rounded-xl bg-brand-600 px-4 py-2.5 font-semibold text-white">
              See saved recipes
            </Link>
          )}
        </div>
      </div>
      {state.code !== "NOT_SAVED" && (
        <>
          <div className="mt-8">
            <h2 className="mb-2 font-semibold">Try another link</h2>
            <UrlForm />
          </div>
          <PasteBox compact onRecipe={(recipe) => setState({ kind: "recipe", recipe })} />
        </>
      )}
    </main>
  );
}

function PasteBox({ onRecipe, compact = false }: { onRecipe: (r: Recipe) => void; compact?: boolean }) {
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/text", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text }) });
      const body = (await res.json()) as Recipe | ExtractError;
      if ("error" in body) setError(body.message);
      else onRecipe(body);
    } catch {
      setError("Couldn't reach Thyme Saver. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className={compact ? "mt-8" : "mx-auto max-w-2xl px-4 py-10"}>
      {compact ? (
        <h2 className="mb-1 font-semibold">Or paste the recipe text</h2>
      ) : (
        <>
          <h1 className="text-2xl font-extrabold text-brand-900">Paste a recipe</h1>
          <p className="mb-1 mt-1 text-muted">Copy the title, ingredients and steps from anywhere. Headings like “Ingredients” and “Instructions” help.</p>
        </>
      )}
      <label htmlFor="recipe-text" className="sr-only">
        Recipe text
      </label>
      <textarea
        id="recipe-text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={compact ? 6 : 12}
        placeholder={"Grandma's Pancakes\n\nIngredients\n2 cups flour\n2 eggs\n\nInstructions\nMix everything.\nCook for 3 minutes per side."}
        className="mt-2 w-full rounded-xl border border-line bg-white p-4 text-base shadow-sm outline-none focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
      />
      {error && (
        <p role="alert" className="mt-1 text-sm text-accent-800">
          {error}
        </p>
      )}
      <button
        disabled={busy || !text.trim()}
        className="mt-2 h-12 rounded-xl bg-brand-600 px-5 font-semibold text-white hover:bg-brand-700 disabled:opacity-40"
      >
        {busy ? "Tidying…" : "Make it a recipe"}
      </button>
    </form>
  );
}

export function RecipeSkeleton() {
  const bar = "animate-pulse rounded-lg bg-slate-200";
  return (
    <div className="mx-auto max-w-5xl px-4 pt-6" aria-busy="true" aria-label="Loading recipe">
      <p className="sr-only" role="status">
        Getting the recipe…
      </p>
      <div className="grid gap-5 md:grid-cols-[1fr_320px]">
        <div>
          <div className={`${bar} h-6 w-32`} />
          <div className={`${bar} mt-4 h-9 w-4/5`} />
          <div className={`${bar} mt-2 h-9 w-3/5`} />
          <div className="mt-5 flex gap-2">
            <div className={`${bar} h-12 w-20`} />
            <div className={`${bar} h-12 w-20`} />
            <div className={`${bar} h-12 w-20`} />
          </div>
        </div>
        <div className={`${bar} aspect-[4/3] w-full rounded-2xl`} />
      </div>
      <div className="mt-8 grid gap-6 md:grid-cols-[2fr_3fr]">
        <div className="space-y-3 rounded-2xl border border-line bg-white p-5">
          {Array.from({ length: 7 }, (_, i) => (
            <div key={i} className={`${bar} h-5`} style={{ width: `${60 + ((i * 17) % 35)}%` }} />
          ))}
        </div>
        <div className="space-y-4 rounded-2xl border border-line bg-white p-5">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className={`${bar} h-14`} />
          ))}
        </div>
      </div>
    </div>
  );
}
