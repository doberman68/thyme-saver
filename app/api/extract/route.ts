import { NextResponse, type NextRequest } from "next/server";
import { extractRecipe, ExtractFailure, HTTP_STATUS } from "@/lib/extract";
import { cacheGet, cacheSet, logFailure } from "@/lib/cache";
import { clientIp, extractLimiter } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const url = req.nextUrl.searchParams.get("url") ?? "";
  if (!extractLimiter.check(clientIp(req.headers))) {
    const e = new ExtractFailure("RATE_LIMITED", "Too many recipes at once. Try again in a few minutes.");
    return NextResponse.json(e.toJSON(), { status: HTTP_STATUS.RATE_LIMITED });
  }
  try {
    const recipe = await extractRecipe(url, { cacheGet, cacheSet, logFailure });
    return NextResponse.json(recipe, { headers: { "cache-control": "private, max-age=300" } });
  } catch (e) {
    const failure = e instanceof ExtractFailure ? e : new ExtractFailure("FETCH_FAILED", "Something went wrong.");
    return NextResponse.json(failure.toJSON(), { status: HTTP_STATUS[failure.code] });
  }
}
