import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { extractFromHtml, ExtractFailure } from "@/lib/extract";

/**
 * Real saved recipe pages. Each manifest entry names an HTML file and what the
 * extractor must produce from it. Add pages with `pnpm fixtures:save`.
 */
type Expect =
  | { error: "NO_RECIPE_FOUND" }
  | {
      method: "jsonld" | "microdata" | "heuristic";
      title: string;
      minIngredients: number;
      minSteps: number;
      sections?: boolean; // expects grouped ingredients or steps
      yield?: number;
      totalMin?: number;
      hasImage?: boolean;
      firstIngredient?: string;
      timers?: boolean;
    };
type Entry = { name: string; url: string; expect: Expect };

const dir = path.join(__dirname, "fixtures");
const manifest = JSON.parse(readFileSync(path.join(dir, "manifest.json"), "utf8")) as Entry[];

describe.skipIf(manifest.length === 0)("real recipe pages", () => {
  for (const entry of manifest) {
    it(entry.name, () => {
      const html = readFileSync(path.join(dir, `${entry.name}.html`), "utf8");
      const ex = entry.expect;
      if ("error" in ex) {
        expect(() => extractFromHtml(html, entry.url)).toThrow(ExtractFailure);
        return;
      }
      const r = extractFromHtml(html, entry.url);
      expect(r.extraction.method).toBe(ex.method);
      expect(r.title).toBe(ex.title);
      expect(r.ingredients.length).toBeGreaterThanOrEqual(ex.minIngredients);
      expect(r.steps.length).toBeGreaterThanOrEqual(ex.minSteps);
      for (const i of r.ingredients) expect(i.raw).toBeTruthy();
      for (const s of r.steps) expect(s.text).not.toMatch(/<[a-z]/i);
      if (ex.sections) expect([...r.ingredients, ...r.steps].some((x) => x.section)).toBe(true);
      if (ex.yield !== undefined) expect(r.yield?.amount).toBe(ex.yield);
      if (ex.totalMin !== undefined) expect(r.times.totalMin).toBe(ex.totalMin);
      if (ex.hasImage) expect(r.imageUrl).toMatch(/^https?:\/\//);
      if (ex.firstIngredient) expect(r.ingredients[0]!.raw).toBe(ex.firstIngredient);
      if (ex.timers) expect(r.steps.some((s) => s.timerSeconds)).toBe(true);
    });
  }
});
