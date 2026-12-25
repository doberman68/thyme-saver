"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Finds the first web link in pasted text, e.g. "Try this! https://… " from a share sheet. */
export function findUrl(text: string): string | undefined {
  return /https?:\/\/[^\s<>"']+/i.exec(text)?.[0];
}

export function UrlForm({ autoFocus = false }: { autoFocus?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");

  function go(raw: string) {
    const url = findUrl(raw) ?? (/^[\w-]+(\.[\w-]+)+\//.test(raw.trim()) ? `https://${raw.trim()}` : undefined);
    if (!url) {
      setError("That doesn't look like a link. Copy the address of a recipe page and paste it here.");
      return;
    }
    setError("");
    router.push(`/r?url=${encodeURIComponent(url)}`);
  }

  async function pasteAndGo() {
    try {
      const text = (await navigator.clipboard?.readText()) ?? "";
      setValue(text);
      go(text);
    } catch {
      setError("Your browser didn't allow pasting. Long-press the box and choose Paste.");
    }
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        go(value);
      }}
      className="w-full"
    >
      <label htmlFor="recipe-url" className="sr-only">
        Recipe link
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative min-w-0 flex-1">
          <input
            id="recipe-url"
            name="url"
            type="text"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            autoFocus={autoFocus}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Paste a recipe link"
            aria-describedby={error ? "url-error" : undefined}
            className="h-14 w-full rounded-xl border border-line bg-white px-4 pr-20 text-base shadow-sm outline-none placeholder:text-slate-400 focus:border-brand-600 focus:ring-4 focus:ring-brand-100"
          />
          {!value && (
            <button
              type="button"
              onClick={pasteAndGo}
              className="absolute right-2 top-2 h-10 rounded-lg bg-surface px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50"
            >
              Paste
            </button>
          )}
        </div>
        <button className="h-14 rounded-xl bg-brand-600 px-6 text-base font-semibold text-white shadow-sm hover:bg-brand-700 active:translate-y-px">
          Get the recipe
        </button>
      </div>
      {error && (
        <p id="url-error" role="alert" className="mt-2 text-sm text-accent-800">
          {error}
        </p>
      )}
    </form>
  );
}
