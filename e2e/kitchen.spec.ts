import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";

async function pancakes(page: Page) {
  await page.goto("/r?paste=1");
  await page.getByLabel("Recipe text").fill("Pancakes\n\nIngredients\n2 cups flour\n2 eggs\n1 cup milk\n\nInstructions\nWhisk the flour, eggs and milk.\nCook for 3 minutes per side.");
  await page.getByRole("button", { name: "Make it a recipe" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Pancakes" })).toBeVisible();
}

test("recipe → shopping list, without what you have", async ({ page }) => {
  await pancakes(page);
  await page.getByText("eggs", { exact: true }).click();
  await page.getByRole("button", { name: "Add the other 2 to shopping list" }).click();
  await page.goto("/list");
  await expect(page.getByRole("region", { name: "Dairy and eggs" })).toContainText("milk");
  await expect(page.getByRole("checkbox", { name: /egg/i })).toHaveCount(0);
  await page.getByLabel("Add something").fill("paper towels");
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await expect(page.getByRole("region", { name: "Other" })).toContainText("paper towels");
  await page.getByText("milk").click();
  await expect(page.getByRole("region", { name: "In the basket" })).toContainText("milk");
  await page.getByRole("button", { name: "Clear the whole list" }).click();
  await expect(page.getByText("Nothing to buy")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("paper towels")).toBeVisible();
});

test("plan a recipe, then shop for the week", async ({ page }) => {
  await pancakes(page);
  await page.getByRole("button", { name: "Plan", exact: true }).click();
  await page.getByRole("button", { name: /^Today/ }).click();
  await page.goto("/plan");
  await expect(page.getByRole("link", { name: "Pancakes" })).toBeVisible();
  const day = new Date().toLocaleDateString("en-US", { weekday: "long" });
  await page.getByRole("button", { name: `Add to ${day}` }).click();
  await page.getByLabel("Find a recipe, or write anything").fill("Leftovers");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Leftovers")).toBeVisible();
  await page.getByRole("button", { name: "Shop for 1 recipe" }).click();
  await expect(page).toHaveURL(/\/list$/);
  await expect(page.getByText("flour")).toBeVisible();
});

test("cook mode: steps, amounts, a timer that follows you, rating", async ({ page }) => {
  await pancakes(page);
  await page.getByRole("button", { name: "Start cooking" }).click();
  const cook = page.getByRole("dialog");
  await expect(cook.getByRole("list", { name: "For this step" })).toContainText("2 cups flour");
  await page.keyboard.press("ArrowRight");
  await cook.getByRole("button", { name: "Start a 3:00 timer" }).click();
  await expect(cook.getByRole("button", { name: /Timer running/ })).toBeVisible();
  await cook.getByRole("button", { name: "All done" }).click();
  await cook.getByRole("button", { name: "4 of 5 stars" }).click();
  await cook.getByLabel("Notes for next time").fill("Add vanilla");
  await cook.getByRole("button", { name: "Finish" }).click();
  await expect(page.getByLabel("Notes for next time")).toHaveValue("Add vanilla");
  await expect(page.getByText(/Cooked once/)).toBeVisible();
  await page.goto("/saved");
  await expect(page.getByText("4 of 5 stars")).toBeVisible();
  await expect(page.getByRole("list", { name: "Timers" })).toContainText("Step 2, Pancakes");
});

test("edit, metric, and a backup that opens on another device", async ({ page, browser, baseURL }) => {
  await pancakes(page);
  await page.getByRole("button", { name: "Edit" }).click();
  const sheet = page.getByRole("dialog");
  await sheet.getByLabel("Name").fill("Sunday Pancakes");
  await sheet.getByLabel("Ingredients").fill("3 cups flour\n2 eggs");
  await sheet.getByRole("button", { name: "Save my version" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Sunday Pancakes" })).toBeVisible();
  await page.getByRole("button", { name: "Metric" }).click();
  await expect(page.getByRole("region", { name: "Ingredients" })).toContainText("360 g flour");

  await page.goto("/saved");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download a backup" }).click()]);
  const file = (await download.path())!;
  expect(JSON.parse(readFileSync(file, "utf8")).recipes).toHaveLength(1);
  const other = await (await browser.newContext({ baseURL })).newPage();
  await other.goto("/saved");
  await other.getByLabel("Backup file").setInputFiles(file);
  await expect(other.getByRole("link", { name: /Sunday Pancakes/ })).toBeVisible();
});
