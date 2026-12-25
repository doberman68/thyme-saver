import { readFileSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extractFromHtml, extractFromText } from "@/lib/extract";
import { heuristicTags } from "@/lib/keywords";
import { noteFileName, obsidianNewUri, pickFrom, recipeToMarkdown, toTag, COURSES, DEFAULT_OBSIDIAN } from "@/lib/obsidian";

const when = new Date(2026, 11, 25, 9, 5);

describe("obsidian note", () => {
  it("makes safe tags and file names", () => {
    expect(toTag("Gluten-Free")).toBe("gluten-free");
    expect(toTag("Mac & Cheese")).toBe("mac-and-cheese");
    expect(toTag("Crème brûlée")).toBe("creme-brulee");
    expect(toTag("2024")).toBe("");
    expect(noteFileName('Mom\'s "Best" Pie: 9/10?')).toBe("Mom's Best Pie 9 10");
    expect(noteFileName("CON")).toBe("Recipe");
    expect(noteFileName("Pie...")).toBe("Pie");
  });

  it("maps course and cuisine onto the vault's lists or leaves them blank", () => {
    expect(pickFrom(["Main Course"], COURSES, [[/main/, "main-course"]])).toBe("main-course");
    expect(pickFrom(["dessert"], COURSES, [])).toBe("dessert");
    expect(pickFrom(["whatever"], COURSES, [])).toBe("");
  });

  it("follows the vault template from pasted text", () => {
    const recipe = extractFromText("Easy Pancakes\n\nIngredients\n1 cup flour\n2 eggs\n1 cup milk\n\nInstructions\nWhisk everything.\nCook on a hot pan for 2 minutes a side.");
    const md = recipeToMarkdown(recipe, { keywords: ["pancakes", "Quick"], course: "breakfast", cuisine: "american", ai: true }, when);
    expect(md.startsWith("---\ndomains: [personal]\naliases: []\ntype: recipe\ntags: [recipe, pancakes, quick]\n")).toBe(true);
    for (const f of ["course: breakfast", "cuisine: american", "status: to-try", "rating:", "would_make_again:", "last_made:", "source: \"Pasted recipe\"", "source_url: ", "created: '2026-12-25 09:05'"]) {
      expect(md).toContain(f);
    }
    expect(md).toContain("# Easy Pancakes\n\n> [!summary]");
    expect(md).toContain("## Ingredients\n### Main\n- 1 cup flour");
    expect(md).toContain("## Method\n1. Whisk everything.\n2. Cook");
    expect(md).toContain("## Notes\n- **Tried on:** ");
  });

  it("builds an obsidian://new link into the recipe folder", () => {
    const uri = obsidianNewUri(DEFAULT_OBSIDIAN, "Tomato Pie", "# Tomato Pie");
    expect(uri).toBe("obsidian://new?vault=Master%203.0&file=2-Personal%2F%403%20Resources%2FRecipes%2FTomato%20Pie&content=%23%20Tomato%20Pie");
  });

  const fixture = "tests/fixtures/kingarthur-birthday-cake.html";
  it.skipIf(!existsSync(fixture))("keeps ingredient sections and the source from a real page", () => {
    const recipe = extractFromHtml(readFileSync(fixture, "utf8"), "https://www.kingarthurbaking.com/recipes/birthday-cake-recipe");
    const tags = heuristicTags(recipe);
    expect(tags.ai).toBe(false);
    expect(tags.keywords.length).toBeGreaterThan(0);
    const md = recipeToMarkdown(recipe, tags, when);
    expect(md).toMatch(/source_url: "https:\/\/www\.kingarthurbaking\.com/);
    expect(md).toMatch(/\n### /);
  });
});
