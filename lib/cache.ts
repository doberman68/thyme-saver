import { createHash, randomUUID } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import type { Recipe } from "./extract/types";

/**
 * Small file-backed cache on the server's data volume.
 * One JSON file per recipe, keyed by sha256 of the normalized URL.
 */
const TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function dataDir(): string {
  // Runtime path on the data volume; keep it out of the build trace.
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.DATA_DIR ?? "data");
}

function fileFor(key: string): string {
  const hash = createHash("sha256").update(key).digest("hex");
  return path.join(dataDir(), "cache", hash.slice(0, 2), `${hash}.json`);
}

export async function cacheGet(key: string): Promise<Recipe | undefined> {
  try {
    const raw = JSON.parse(await fs.readFile(fileFor(key), "utf8")) as { storedAt: number; recipe: Recipe };
    if (Date.now() - raw.storedAt > TTL_MS) return undefined;
    return raw.recipe;
  } catch {
    return undefined;
  }
}

export async function cacheSet(key: string, recipe: Recipe): Promise<void> {
  const file = fileFor(key);
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${randomUUID()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify({ storedAt: Date.now(), recipe }));
  await fs.rename(tmp, file);
}

export async function logFailure(entry: { url: string; domain: string; reason: string }): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  const dir = path.join(dataDir(), "failures");
  await fs.mkdir(dir, { recursive: true });
  await fs.appendFile(path.join(dir, `${day}.jsonl`), JSON.stringify({ ...entry, at: new Date().toISOString() }) + "\n");
}
