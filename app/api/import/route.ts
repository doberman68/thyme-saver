import { randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { NextResponse, type NextRequest } from "next/server";
import { extractFromHtml, ExtractFailure, HTTP_STATUS } from "@/lib/extract";
import type { Recipe } from "@/lib/extract/types";
import { dataDir } from "@/lib/cache";
import { clientIp, extractLimiter } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_HTML = 8 * 1024 * 1024;
const KEEP_MS = 24 * 60 * 60 * 1000;
const ID = /^[0-9a-f-]{36}$/;

const importDir = () => path.join(dataDir(), "imports");

/** Old imports are only kept so a refresh still works. */
async function sweep() {
  const dir = importDir();
  const now = Date.now();
  for (const name of await fs.readdir(dir).catch(() => [] as string[])) {
    const file = path.join(dir, name);
    const st = await fs.stat(file).catch(() => undefined);
    if (st && now - st.mtimeMs > KEEP_MS) await fs.unlink(file).catch(() => {});
  }
}

function pageUrl(raw: unknown): string | undefined {
  try {
    const u = new URL(String(raw));
    return u.protocol === "http:" || u.protocol === "https:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
}

/**
 * POST from the "Send to Thyme Saver" bookmarklet: { url, html } as a form.
 * Reads the recipe from the page the user already had open (no fetch from here),
 * keeps it for a day, and sends the browser to the recipe view.
 */
export async function POST(req: NextRequest) {
  // Relative redirects: behind the proxy, req.nextUrl.origin is the container's own address.
  const go = (to: string) => new Response(null, { status: 303, headers: { location: to } });
  const fail = (code: string) => go(`/r?import=failed&reason=${code}`);
  if (!extractLimiter.check(clientIp(req.headers))) return fail("RATE_LIMITED");
  let url: string | undefined;
  let html = "";
  try {
    const form = await req.formData();
    url = pageUrl(form.get("url"));
    html = String(form.get("html") ?? "");
  } catch {
    return fail("INVALID_URL");
  }
  if (!url || !html || html.length > MAX_HTML) return fail("INVALID_URL");
  let recipe: Recipe;
  try {
    recipe = extractFromHtml(html, url);
  } catch (e) {
    return fail(e instanceof ExtractFailure ? e.code : "NO_RECIPE_FOUND");
  }
  const id = randomUUID();
  await fs.mkdir(importDir(), { recursive: true });
  await fs.writeFile(path.join(importDir(), `${id}.json`), JSON.stringify(recipe));
  void sweep();
  return go(`/r?import=${id}`);
}

/** GET ?id= → the imported Recipe. */
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id") ?? "";
  if (!ID.test(id)) return NextResponse.json({ error: "INVALID_URL", message: "Unknown import." }, { status: 400 });
  try {
    const recipe = JSON.parse(await fs.readFile(path.join(importDir(), `${id}.json`), "utf8")) as Recipe;
    return NextResponse.json(recipe, { headers: { "cache-control": "private, no-store" } });
  } catch {
    const e = new ExtractFailure("NO_RECIPE_FOUND", "That sent recipe has expired. Send it again from the recipe page.");
    return NextResponse.json(e.toJSON(), { status: HTTP_STATUS.NO_RECIPE_FOUND });
  }
}
