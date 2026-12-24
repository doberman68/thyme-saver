import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import zlib from "node:zlib";
import type { LookupFunction } from "node:net";
import { ExtractFailure } from "./types";
import { assertPublicIp, normalizeUrl } from "./url";

export const BOT_TOKEN = "ThymeSaverBot";
export function userAgent(): string {
  const site = process.env.SITE_URL ?? "https://recipes.muratkilci.com";
  return `${BOT_TOKEN}/0.1 (+${site.replace(/\/$/, "")}/about)`;
}

export type FetchOptions = {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  accept?: string;
  /** Runs before each redirect is followed; throw to refuse it. */
  beforeRedirect?: (url: URL) => Promise<void>;
};

export type FetchResult = { finalUrl: string; status: number; contentType: string; body: Buffer };

/**
 * DNS lookup that refuses private addresses at connect time, so a hostname
 * cannot pass validation and then rebind to an internal IP.
 */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  dns.lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    const list = addresses as dns.LookupAddress[];
    try {
      for (const a of list) assertPublicIp(a.address);
    } catch (e) {
      return callback(e as NodeJS.ErrnoException, "", 4);
    }
    if (options.all) return (callback as unknown as (e: null, a: dns.LookupAddress[]) => void)(null, list);
    const first = list[0];
    if (!first) return callback(new Error("No address") as NodeJS.ErrnoException, "", 4);
    callback(null, first.address, first.family);
  });
};

function requestOnce(url: URL, opts: Required<FetchOptions>, deadline: number): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: Buffer }> {
  return new Promise((resolve, reject) => {
    const lib = url.protocol === "https:" ? https : http;
    const remaining = deadline - Date.now();
    if (remaining <= 0) return reject(new ExtractFailure("TIMEOUT", "The site took too long to respond."));
    const req = lib.request(
      url,
      {
        method: "GET",
        lookup: safeLookup,
        headers: {
          "user-agent": userAgent(),
          accept: opts.accept,
          "accept-language": "en-US,en;q=0.8",
          "accept-encoding": "gzip, deflate, br",
        },
        timeout: remaining,
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.resume();
          return resolve({ status, headers: res.headers, body: Buffer.alloc(0) });
        }
        const enc = String(res.headers["content-encoding"] ?? "").toLowerCase();
        const stream =
          enc === "gzip" ? res.pipe(zlib.createGunzip()) : enc === "br" ? res.pipe(zlib.createBrotliDecompress()) : enc === "deflate" ? res.pipe(zlib.createInflate()) : res;
        const chunks: Buffer[] = [];
        let size = 0;
        stream.on("data", (c: Buffer) => {
          size += c.length;
          if (size > opts.maxBytes) {
            req.destroy();
            reject(new ExtractFailure("FETCH_FAILED", "The page is too large."));
            return;
          }
          chunks.push(c);
        });
        stream.on("end", () => resolve({ status, headers: res.headers, body: Buffer.concat(chunks) }));
        stream.on("error", () => reject(new ExtractFailure("FETCH_FAILED", "The page couldn't be read.")));
      },
    );
    const timer = setTimeout(() => req.destroy(new ExtractFailure("TIMEOUT", "The site took too long to respond.")), remaining);
    req.on("timeout", () => req.destroy(new ExtractFailure("TIMEOUT", "The site took too long to respond.")));
    req.on("error", (e) => {
      clearTimeout(timer);
      if (e instanceof ExtractFailure) return reject(e);
      reject(new ExtractFailure("FETCH_FAILED", "The site couldn't be reached."));
    });
    req.on("close", () => clearTimeout(timer));
    req.end();
  });
}

/** GET with SSRF guard on every hop, overall timeout, size cap and manual redirects. */
export async function fetchUrl(input: URL, options: FetchOptions = {}): Promise<FetchResult> {
  const opts: Required<FetchOptions> = {
    timeoutMs: 8000,
    maxBytes: 5 * 1024 * 1024,
    maxRedirects: 5,
    accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.5",
    beforeRedirect: async () => {},
    ...options,
  };
  const deadline = Date.now() + opts.timeoutMs;
  let url = input;
  for (let hop = 0; hop <= opts.maxRedirects; hop++) {
    const res = await requestOnce(url, opts, deadline);
    if (res.status >= 300 && res.status < 400) {
      const loc = res.headers.location;
      if (!loc) throw new ExtractFailure("FETCH_FAILED", "The site sent a broken redirect.");
      url = normalizeUrl(new URL(loc, url).toString());
      await opts.beforeRedirect(url);
      continue;
    }
    if (res.status === 429) throw new ExtractFailure("FETCH_FAILED", "The site is rate limiting requests. Try again later.");
    if (res.status >= 400) throw new ExtractFailure("FETCH_FAILED", `The site answered with an error (${res.status}).`);
    return { finalUrl: url.toString(), status: res.status, contentType: String(res.headers["content-type"] ?? ""), body: res.body };
  }
  throw new ExtractFailure("FETCH_FAILED", "Too many redirects.");
}

export function decodeBody(body: Buffer, contentType: string): string {
  const fromHeader = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  const head = body.subarray(0, 2048).toString("latin1");
  const fromMeta = /<meta[^>]+charset=["']?([\w-]+)/i.exec(head)?.[1];
  const label = (fromHeader ?? fromMeta ?? "utf-8").toLowerCase();
  try {
    return new TextDecoder(label).decode(body);
  } catch {
    return new TextDecoder("utf-8").decode(body);
  }
}
