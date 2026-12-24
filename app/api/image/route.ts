import { type NextRequest } from "next/server";
import { ExtractFailure, normalizeUrl } from "@/lib/extract";
import { fetchUrl } from "@/lib/extract/fetchPage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED = /^image\/(jpeg|png|webp|avif|gif)$/i;
const MAX_BYTES = 8 * 1024 * 1024;

/** Proxies a recipe photo on view only. Nothing is stored. */
export async function GET(req: NextRequest) {
  try {
    const url = normalizeUrl(req.nextUrl.searchParams.get("url") ?? "");
    const res = await fetchUrl(url, { timeoutMs: 8000, maxBytes: MAX_BYTES, accept: "image/avif,image/webp,image/*;q=0.8" });
    const type = res.contentType.split(";")[0]!.trim();
    if (!ALLOWED.test(type)) return new Response("Not an image", { status: 415 });
    return new Response(new Uint8Array(res.body), {
      headers: {
        "content-type": type,
        "cache-control": "public, max-age=86400, immutable",
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'none'",
      },
    });
  } catch (e) {
    const status = e instanceof ExtractFailure && (e.code === "INVALID_URL" || e.code === "BLOCKED_HOST") ? 400 : 502;
    return new Response("Image unavailable", { status });
  }
}
