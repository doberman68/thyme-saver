import { NextResponse, type NextRequest } from "next/server";
import { extractFromText, ExtractFailure, HTTP_STATUS } from "@/lib/extract";
import { clientIp, extractLimiter } from "@/lib/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CHARS = 50_000;

/** POST { text } → Recipe, for "paste the recipe text instead". */
export async function POST(req: NextRequest) {
  if (!extractLimiter.check(clientIp(req.headers))) {
    const e = new ExtractFailure("RATE_LIMITED", "Too many recipes at once. Try again in a few minutes.");
    return NextResponse.json(e.toJSON(), { status: HTTP_STATUS.RATE_LIMITED });
  }
  let text = "";
  try {
    const body = (await req.json()) as { text?: unknown };
    text = typeof body.text === "string" ? body.text.slice(0, MAX_CHARS) : "";
  } catch {
    text = "";
  }
  try {
    return NextResponse.json(extractFromText(text));
  } catch (e) {
    const failure = e instanceof ExtractFailure ? e : new ExtractFailure("NO_RECIPE_FOUND", "We couldn't read that text.");
    return NextResponse.json(failure.toJSON(), { status: HTTP_STATUS[failure.code] });
  }
}
