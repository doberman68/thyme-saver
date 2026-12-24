import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { extractFromHtml, type Recipe } from "@/lib/extract";

/**
 * Real saved recipe pages. Each manifest entry names an HTML file and what the
 * extractor must produce from it. Add pages with `pnpm fixtures:save`.
 *
 * The HTML is other sites' content, so it is gitignored and kept out of this
 * public repo. Pages missing from your checkout are skipped, not failed.
 */
type ExpectRecipe = {
  method: "jsonld" | "microdata" | "heuristic";
  title: string;
  ingredients: number;
  steps: number;
  yield: Recipe["yield"];
  totalMin: number;
  imageUrl: string;
  ingredientSections?: string[];
  stepSections?: string[];
  /** Lines worth pinning: raw text → parsed fields. A null field must be absent. */
  lines?: Record<string, Partial<Record<keyof Recipe["ingredients"][number], string | number | null>>>;
  /** Step number (from 1) → timer seconds. */
  timers?: Record<string, number>;
};
type Entry = {
  name: string;
  /** HTML file, when it isn't `<name>.html`. */
  file?: string;
  url: string;
  /** Cut every JSON-LD block short, to simulate a site whose structured data is broken. */
  breakJsonLd?: boolean;
  expect: { error: "NO_RECIPE_FOUND" } | ExpectRecipe;
};

const dir = path.join(__dirname, "fixtures");
const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8")) as Entry[];

const fileOf = (e: Entry) => path.join(dir, `${e.file ?? e.name}.html`);

const sections = (items: { section?: string }[]) => [...new Set(items.flatMap((i) => i.section ?? []))];

describe("real recipe pages", () => {
  it.for(manifest)("$name", (entry, { skip }) => {
    skip(!existsSync(fileOf(entry)), "saved page not in this checkout");
    let html = readFileSync(fileOf(entry), "utf8");
    if (entry.breakJsonLd) {
      html = html.replace(/(<script[^>]*ld\+json[^>]*>)([\s\S]*?)(<\/script>)/g, (_m, open, body, close) => open + body.slice(0, body.length / 2) + close);
    }
    const ex = entry.expect;
    if ("error" in ex) {
      expect(() => extractFromHtml(html, entry.url)).toThrow(expect.objectContaining({ code: ex.error }));
      return;
    }

    const r = extractFromHtml(html, entry.url);
    expect({
      method: r.extraction.method,
      title: r.title,
      ingredients: r.ingredients.length,
      steps: r.steps.length,
      yield: r.yield,
      totalMin: r.times.totalMin,
      imageUrl: r.imageUrl,
      ingredientSections: sections(r.ingredients),
      stepSections: sections(r.steps),
    }).toEqual({
      method: ex.method,
      title: ex.title,
      ingredients: ex.ingredients,
      steps: ex.steps,
      yield: ex.yield,
      totalMin: ex.totalMin,
      imageUrl: ex.imageUrl,
      ingredientSections: ex.ingredientSections ?? [],
      stepSections: ex.stepSections ?? [],
    });

    for (const [raw, fields] of Object.entries(ex.lines ?? {})) {
      const line = r.ingredients.find((i) => i.raw === raw);
      expect(line, raw).toBeDefined();
      for (const [key, value] of Object.entries(fields)) {
        expect(line![key as keyof typeof line] ?? null, `${raw} → ${key}`).toBe(value);
      }
    }
    for (const [n, secs] of Object.entries(ex.timers ?? {})) expect(r.steps[Number(n) - 1]?.timerSeconds, `step ${n} timer`).toBe(secs);

    for (const i of r.ingredients) {
      expect(i.name, i.raw).toBeTruthy();
      if (i.quantityMax !== undefined) expect(i.quantityMax, i.raw).toBeGreaterThan(i.quantity!);
    }
    for (const text of [r.title, ...r.ingredients.map((i) => i.raw), ...r.steps.map((s) => s.text)]) {
      expect(text).not.toMatch(/<\/?[a-z][^>]*>|&(#\d+|[a-z]+);/i);
    }
  });
});
