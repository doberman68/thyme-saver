import { EventEmitter } from "node:events";
import { promises as fs } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { PassThrough } from "node:stream";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cacheGet, cacheSet } from "@/lib/cache";
import { extractRecipe, ExtractFailure, normalizeUrl } from "@/lib/extract";
import type { fetchUrl } from "@/lib/extract/fetchPage";

async function code(p: Promise<unknown>): Promise<string> {
  try {
    await p;
    return "OK";
  } catch (e) {
    return e instanceof ExtractFailure ? e.code : `THREW ${String(e)}`;
  }
}

const neverFetch = (async () => {
  throw new Error("fetch should not be called");
}) as unknown as typeof fetchUrl;

describe("junk and unsafe URLs fail safely", () => {
  it.each(["", "   ", "hello world", "javascript:alert(1)", "ftp://example.com/x", "file:///etc/passwd", "data:text/html,hi", "https://user:pw@example.com/"])(
    "INVALID_URL: %j",
    async (u) => expect(await code(extractRecipe(u, { fetch: neverFetch }))).toBe("INVALID_URL"),
  );

  it.each([
    "http://127.0.0.1/", "http://10.0.0.5/", "http://192.168.1.1/admin", "http://172.16.0.1/", "http://169.254.169.254/latest/meta-data/",
    "http://[::1]/", "http://[::ffff:127.0.0.1]/", "http://0.0.0.0/", "http://100.64.0.1/", "http://localhost/", "http://printer.local/",
    "https://example.com:8443/", "http://[fd00::1]/",
  ])("BLOCKED_HOST: %s", async (u) => expect(await code(extractRecipe(u, { fetch: neverFetch }))).toBe("BLOCKED_HOST"));

  it("connect-time guard rejects private resolved addresses", async () => {
    const { assertPublicIp } = await import("@/lib/extract/url");
    expect(() => assertPublicIp("10.1.2.3")).toThrow(ExtractFailure);
    expect(() => assertPublicIp("93.184.215.14")).not.toThrow();
  });

  it("strips tracking params and hash", () => {
    expect(normalizeUrl("Example.com/r/cake?utm_source=x&b=2&fbclid=y&a=1#jump").toString()).toBe("https://example.com/r/cake?a=1&b=2");
  });
});

describe("pipeline", () => {
  const page = (html: string) =>
    (async (u: URL) => ({ finalUrl: u.toString(), status: 200, contentType: "text/html; charset=utf-8", body: Buffer.from(html) })) as unknown as typeof fetchUrl;
  const recipeHtml = `<script type="application/ld+json">{"@type":"Recipe","name":"Toast","recipeIngredient":["1 slice bread"],"recipeInstructions":"Toast the bread."}</script>`;

  it("returns NO_RECIPE_FOUND for a non-recipe page", async () => {
    expect(await code(extractRecipe("https://example.com/about", { fetch: page("<h1>About us</h1>"), robotsGet: async () => undefined }))).toBe("NO_RECIPE_FOUND");
  });

  it("honors robots.txt disallow with SITE_OPTED_OUT", async () => {
    const robotsGet = async () => "User-agent: *\nDisallow: /";
    expect(await code(extractRecipe("https://example.com/r", { fetch: page(recipeHtml), robotsGet }))).toBe("SITE_OPTED_OUT");
  });

  it("honors the blocklist", async () => {
    expect(await code(extractRecipe("https://www.optout.example/r", { fetch: neverFetch, blocklist: ["optout.example"] }))).toBe("SITE_OPTED_OUT");
  });

  describe("redirects", () => {
    afterEach(() => vi.restoreAllMocks());

    /** Real fetchUrl over a fake network: path or URL → redirect target. Returns the URLs requested. */
    function network(redirects: Record<string, string>): string[] {
      const seen: string[] = [];
      vi.spyOn(http, "request").mockImplementation(((url: URL, _opts: unknown, onResponse: (res: unknown) => void) => {
        seen.push(url.toString());
        const to = redirects[url.toString()];
        const res = Object.assign(new PassThrough(), { statusCode: to ? 302 : 200, headers: to ? { location: to } : { "content-type": "text/html" } });
        const req = Object.assign(new EventEmitter(), { destroy: () => {}, end: () => { onResponse(res); res.end(to ? "" : recipeHtml); } });
        return req;
      }) as never);
      return seen;
    }

    it("checks robots.txt before following a redirect", async () => {
      const seen = network({ "http://example.com/r": "/private/r" });
      const robotsGet = async () => "User-agent: *\nDisallow: /private/";
      expect(await code(extractRecipe("http://example.com/r", { robotsGet }))).toBe("SITE_OPTED_OUT");
      expect(seen).toEqual(["http://example.com/r"]);
    });

    it("checks the blocklist before following a redirect", async () => {
      const seen = network({ "http://example.com/r": "http://optout.example/r" });
      expect(await code(extractRecipe("http://example.com/r", { robotsGet: async () => undefined, blocklist: ["optout.example"] }))).toBe("SITE_OPTED_OUT");
      expect(seen).toEqual(["http://example.com/r"]);
    });

    it("follows a redirect the site allows", async () => {
      network({ "http://example.com/r": "/recipes/r" });
      expect(await code(extractRecipe("http://example.com/r", { robotsGet: async () => undefined }))).toBe("OK");
    });
  });

  it("still returns the recipe when the cache can't be written", async () => {
    const cacheSet = async () => { throw new Error("disk full"); };
    expect(await code(extractRecipe("https://example.com/r", { fetch: page(recipeHtml), robotsGet: async () => undefined, cacheSet }))).toBe("OK");
  });

  it("survives simultaneous cache writes for one recipe", async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), "thyme-"));
    vi.stubEnv("DATA_DIR", dir);
    try {
      const recipe = await extractRecipe("https://example.com/r", { fetch: page(recipeHtml), robotsGet: async () => undefined });
      await Promise.all(Array.from({ length: 10 }, () => cacheSet("k", recipe)));
      expect((await cacheGet("k"))?.title).toBe("Toast");
    } finally {
      vi.unstubAllEnvs();
      await fs.rm(dir, { recursive: true, force: true });
    }
  });

  it("caches successes and reports fromCache", async () => {
    const store = new Map<string, unknown>();
    const deps = {
      fetch: page(recipeHtml),
      robotsGet: async () => undefined,
      cacheGet: async (k: string) => store.get(k) as never,
      cacheSet: async (k: string, r: unknown) => void store.set(k, r),
    };
    const first = await extractRecipe("https://example.com/toast?utm_source=a", deps);
    expect(first.extraction.fromCache).toBe(false);
    const second = await extractRecipe("https://example.com/toast", deps);
    expect(second.extraction.fromCache).toBe(true);
    expect(second.title).toBe("Toast");
  });

  it("logs failures with domain and reason", async () => {
    const log: unknown[] = [];
    await code(extractRecipe("https://example.com/x", { fetch: page("<p>nope</p>"), robotsGet: async () => undefined, logFailure: async (e) => void log.push(e) }));
    expect(log).toEqual([{ url: "https://example.com/x", domain: "example.com", reason: "NO_RECIPE_FOUND" }]);
  });
});
