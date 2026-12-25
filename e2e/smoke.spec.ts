import { expect, test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { extractFromHtml } from "../lib/extract";

const FIXTURE = "tests/fixtures/kingarthur-birthday-cake.html";
const URL = "https://www.kingarthurbaking.com/recipes/classic-birthday-cake-recipe";

test("paste a link → ingredients and steps, scaler, save", async ({ page }) => {
  test.skip(!existsSync(FIXTURE), "saved recipe pages are not in the repo; copy them into tests/fixtures/");
  // Serve the extractor's answer from the saved page, so the test needs no network.
  const recipe = extractFromHtml(readFileSync(FIXTURE, "utf8"), URL);
  await page.route("**/api/extract?*", (route) => route.fulfill({ json: recipe }));
  await page.route("**/api/image?*", (route) => route.fulfill({ status: 404 }));

  await page.goto("/");
  await page.getByLabel("Recipe link").fill(URL);
  await page.getByRole("button", { name: "Get the recipe" }).click();

  await expect(page.getByRole("heading", { level: 1, name: "Classic Birthday Cake" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ingredients" })).toBeVisible();
  await expect(page.getByText("King Arthur Unbleached All-Purpose Flour").first()).toBeVisible();
  await expect(page.getByRole("heading", { name: "Steps" })).toBeVisible();
  await expect(page.getByText("Preheat the oven to 325°F")).toBeVisible();
  await expect(page.getByRole("link", { name: /kingarthurbaking\.com/ }).first()).toHaveAttribute("href", URL);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

  // 16 servings → 32 doubles the flour.
  for (let i = 0; i < 16; i++) await page.getByRole("button", { name: "More servings" }).click();
  await expect(page.getByText("32 servings").first()).toBeVisible();
  await expect(page.locator("li", { hasText: "Unbleached All-Purpose Flour" }).first()).toContainText("4 cups (480g)");

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.goto("/saved");
  await expect(page.getByText("Classic Birthday Cake")).toBeVisible();
});

test("paste recipe text", async ({ page }) => {
  await page.goto("/r?paste=1");
  await page
    .getByLabel("Recipe text")
    .fill("Pancakes\n\nIngredients\n2 cups flour\n2 eggs\n\nInstructions\nMix everything.\nCook for 3 minutes per side.");
  await page.getByRole("button", { name: "Make it a recipe" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Pancakes" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Start a 3:00 timer/ })).toBeVisible();
});

test("bad link shows a friendly error", async ({ page }) => {
  await page.goto("/r?url=http%3A%2F%2F127.0.0.1%2Fadmin");
  await expect(page.getByRole("alert").filter({ hasText: /\w/ })).toContainText("We can't open that address");
});

test("Send to Thyme Saver button reads the open page", async ({ page, context, baseURL }) => {
  const fixture = "tests/fixtures/sallysbaking-apple-pie.html";
  test.skip(!existsSync(fixture), "saved recipe pages are not in the repo; copy them into tests/fixtures/");
  // Pretend to be on a site that blocks our reader: the page is only seen by the browser.
  await context.route("https://blocked.example/**", (route) =>
    route.fulfill({ contentType: "text/html", body: readFileSync(fixture, "utf8") }),
  );
  await page.goto("https://blocked.example/apple-pie/");
  const code = decodeURIComponent((await import("../lib/bookmarklet")).bookmarkletCode(baseURL!).slice("javascript:".length));
  const [tab] = await Promise.all([context.waitForEvent("page"), page.evaluate(code)]);
  await expect(tab.getByRole("heading", { level: 1, name: "My Best Apple Pie Recipe" })).toBeVisible();
  await expect(tab.getByRole("heading", { name: "Steps" })).toBeVisible();
  await expect(tab.getByRole("link", { name: /blocked\.example/ }).first()).toHaveAttribute("href", /sallysbakingaddiction\.com/); // the page's canonical link
});

test("Save to Obsidian builds a note from the vault template", async ({ page }) => {
  await page.goto("/r?paste=1");
  await page.getByRole("textbox").fill("Pancakes\n\nIngredients\n1 cup flour\n2 eggs\n\nInstructions\nWhisk.\nCook for 3 minutes.");
  await page.getByRole("button", { name: "Make it a recipe" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Pancakes" })).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download .md" }).click()]);
  expect(download.suggestedFilename()).toBe("Pancakes.md");
  const md = readFileSync((await download.path())!, "utf8");
  expect(md).toContain("type: recipe");
  expect(md).toMatch(/tags: \[recipe/);
  expect(md).toContain("## Method\n1. Whisk.");
  await expect(page.getByRole("link", { name: "Open it again" })).toHaveAttribute("href", /^obsidian:\/\/new\?vault=Master%203\.0&file=2-Personal%2F%403%20Resources%2FRecipes%2FPancakes&content=/);
});
