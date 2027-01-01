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
      <div className="rounded-[1.9rem] bg-white p-1.5 shadow-[inset_0_0_0_3px_var(--color-brand-700)] focus-within:ring-4 focus-within:ring-brand-100 sm:flex sm:rounded-full">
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
            className="h-14 w-full rounded-full bg-transparent pl-5 pr-24 text-lg outline-none placeholder:text-[#66728c]"
          />
          {!value && (
            <button type="button" onClick={pasteAndGo} className="btn btn-tint absolute right-1.5 top-1.5">
              Paste
            </button>
          )}
        </div>
        <button className="btn btn-go h-14 w-full text-lg sm:w-auto sm:px-7">Get the recipe</button>
      </div>
      {error && (
        <p id="url-error" role="alert" className="mt-3 font-medium text-accent-800">
          {error}
        </p>
      )}
    </form>
  );
}
