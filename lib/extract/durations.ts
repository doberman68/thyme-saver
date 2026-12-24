/**
 * ISO-8601 duration (PT1H30M, P0DT0H45M, PT90M, PT1.5H) to whole minutes.
 * Also accepts loose text like "1 hour 30 minutes" or a bare number of minutes.
 * Returns undefined for zero, negative or unparseable values.
 */
export function durationToMinutes(input: unknown): number | undefined {
  if (input == null) return undefined;
  if (typeof input === "number") return input > 0 ? Math.round(input) : undefined;
  if (typeof input !== "string") return undefined;
  const s = input.trim();
  if (!s) return undefined;

  const iso = /^P(?:(\d+(?:\.\d+)?)Y)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)W)?(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(s);
  if (iso) {
    const [, , , w, d, h, m, sec] = iso.map((x) => (x ? parseFloat(x) : 0)) as number[];
    const total = (w ?? 0) * 10080 + (d ?? 0) * 1440 + (h ?? 0) * 60 + (m ?? 0) + (sec ?? 0) / 60;
    return total > 0 ? Math.round(total) : undefined;
  }

  let total = 0;
  let matched = false;
  const re = /(\d+(?:\.\d+)?)\s*(d(?:ays?)?|h(?:ours?|rs?)?|m(?:in(?:ute)?s?)?)\b/gi;
  for (const m of s.matchAll(re)) {
    matched = true;
    const n = parseFloat(m[1]!);
    const u = m[2]!.toLowerCase();
    total += u.startsWith("d") ? n * 1440 : u.startsWith("h") ? n * 60 : n;
  }
  if (!matched && /^\d+$/.test(s)) total = parseInt(s, 10);
  return total > 0 ? Math.round(total) : undefined;
}
