export const dynamic = "force-dynamic";

/** Docker health check. */
export function GET() {
  return Response.json({ ok: true });
}
