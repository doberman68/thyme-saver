#!/usr/bin/env node
// Save a real recipe page as a test fixture.
// Usage: pnpm fixtures:save <name> <url> [--expect-none] [--file saved.html]
// Styles, SVGs and scripts other than JSON-LD are dropped; the parsers never read them.
// Reader comments and reviews are dropped too: other people's names don't belong in this repo.
// Writes tests/fixtures/<name>.html and adds an entry to tests/fixtures/manifest.json.
// Review the expected values it records before committing.
import { writeFile, readFile } from "node:fs/promises";
import path from "node:path";
import * as cheerio from "cheerio";

const [name, url, ...flags] = process.argv.slice(2);
const file = flags.includes("--file") ? flags[flags.indexOf("--file") + 1] : undefined;
if (!name || !url) {
  console.error("Usage: pnpm fixtures:save <name> <url> [--expect-none] [--file saved.html]");
  process.exit(1);
}
const dir = path.resolve("tests/fixtures");
async function download() {
  const res = await fetch(url, {
    headers: { "user-agent": "ThymeSaverBot/0.1 (+https://recipes.muratkilci.com/about)", accept: "text/html" },
    redirect: "follow",
  });
  if (!res.ok) {
    console.error(`HTTP ${res.status} for ${url}`);
    process.exit(1);
  }
  return res.text();
}
// Everything here cuts text out of the source instead of re-serializing a DOM,
// so the page's own broken markup survives.
const slim = (page) =>
  page
    .replace(/<script\b(?![^>]*ld\+json)[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, "")
    .replace(/[ \t]+$/gm, "")
    .replace(/\n{3,}/g, "\n\n");

const READER_CONTENT = [
  "#comments", '[id^="comment-"]', "li.comment",
  '[class*="user-review" i]', '[class*="o-Review" i]', '[class*="review-list" i]', '[class*="reviews-list" i]', '[class*="tweak" i]',
].join(", ");

function withoutReaders(page) {
  const $ = cheerio.load(page, { sourceCodeLocationInfo: true });
  const cuts = $(READER_CONTENT)
    .toArray()
    .map((el) => el.sourceCodeLocation)
    .filter(Boolean)
    .map((l) => [l.startOffset, l.endOffset])
    .sort((x, y) => x[0] - y[0]);
  let out = "";
  let at = 0;
  for (const [start, end] of cuts) {
    if (start > at) out += page.slice(at, start);
    at = Math.max(at, end);
  }
  out += page.slice(at);
  const dropReviews = (key, value) => (key === "review" || key === "reviews" ? undefined : value);
  return out
    .replace(/(<script[^>]*ld\+json[^>]*>)([\s\S]*?)(<\/script>)/gi, (whole, open, body, close) => {
      if (!/"reviews?"/.test(body)) return whole;
      try {
        return open + JSON.stringify(JSON.parse(body, dropReviews)).replace(/<\//g, "<\\/") + close;
      } catch {
        return whole; // broken JSON-LD is worth keeping exactly as served
      }
    })
    .replace(/[\w.+-]+@[\w-]+(\.[a-z]{2,})+/gi, "someone@example.com");
}
const html = withoutReaders(slim(file ? await readFile(file, "utf8") : await download()));
await writeFile(path.join(dir, `${name}.html`), html);

const manifestPath = path.join(dir, "manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8").catch(() => "[]"));
const entry = { name, url, savedAt: new Date().toISOString().slice(0, 10) };
if (flags.includes("--expect-none")) entry.expect = { error: "NO_RECIPE_FOUND" };
else entry.expect = { method: "TODO", title: "TODO", ingredients: 0, steps: 0 };
const idx = manifest.findIndex((e) => e.name === name);
if (idx >= 0) manifest[idx] = { ...manifest[idx], url, savedAt: entry.savedAt };
else manifest.push(entry);
await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Saved ${name}.html (${(html.length / 1024).toFixed(0)} KB). Fill in expectations in manifest.json.`);
