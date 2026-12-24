#!/usr/bin/env node
// Save a real recipe page as a test fixture.
// Usage: pnpm fixtures:save <name> <url> [--expect-none]
// Writes tests/fixtures/<name>.html and adds an entry to tests/fixtures/manifest.json.
// Review the expected values it records before committing.
import { writeFile, readFile } from "node:fs/promises";
import path from "node:path";

const [name, url, flag] = process.argv.slice(2);
if (!name || !url) {
  console.error("Usage: pnpm fixtures:save <name> <url> [--expect-none]");
  process.exit(1);
}
const dir = path.resolve("tests/fixtures");
const res = await fetch(url, {
  headers: { "user-agent": "ThymeSaverBot/0.1 (+https://recipes.muratkilci.com/about)", accept: "text/html" },
  redirect: "follow",
});
if (!res.ok) {
  console.error(`HTTP ${res.status} for ${url}`);
  process.exit(1);
}
const html = await res.text();
await writeFile(path.join(dir, `${name}.html`), html);

const manifestPath = path.join(dir, "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8").catch(() => "[]"));
const entry = { name, url, savedAt: new Date().toISOString().slice(0, 10) };
if (flag === "--expect-none") entry.expect = { error: "NO_RECIPE_FOUND" };
else entry.expect = { method: "TODO", title: "TODO", minIngredients: 1, minSteps: 1 };
const idx = manifest.findIndex((e) => e.name === name);
if (idx >= 0) manifest[idx] = { ...manifest[idx], url, savedAt: entry.savedAt };
else manifest.push(entry);
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Saved ${name}.html (${(html.length / 1024).toFixed(0)} KB). Fill in expectations in manifest.json.`);
