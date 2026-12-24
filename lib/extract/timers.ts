const NUM = String.raw`(\d+(?:\.\d+)?|\d+\s+\d\/\d|\d\/\d|[½¼¾⅓⅔]|\d+\s*[½¼¾⅓⅔]|an?|one|two|three|four|five|six|ten|fifteen|twenty|thirty|forty|forty-five|sixty)`;
const RANGE = String.raw`${NUM}(?:\s*(?:-|–|—|to|or)\s*${NUM})?`;
const UNIT = String.raw`(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b`;
const DURATION = new RegExp(String.raw`(?<!\w)(?!(?:an?|one)\s+second\b)${RANGE}\s*${UNIT}(?:\s*(?:and\s*)?${RANGE}\s*${UNIT})?`, "i");

const WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, ten: 10, fifteen: 15,
  twenty: 20, thirty: 30, forty: 40, "forty-five": 45, sixty: 60,
};
const FRACTIONS: Record<string, number> = { "½": 0.5, "¼": 0.25, "¾": 0.75, "⅓": 1 / 3, "⅔": 2 / 3 };

function toNumber(s: string | undefined): number | undefined {
  if (!s) return undefined;
  const t = s.trim().toLowerCase();
  if (t in WORDS) return WORDS[t];
  const mixed = /^(\d+)\s*([½¼¾⅓⅔])$/.exec(t);
  if (mixed) return parseInt(mixed[1]!, 10) + FRACTIONS[mixed[2]!]!;
  if (t in FRACTIONS) return FRACTIONS[t];
  const mixedSlash = /^(\d+)\s+(\d)\/(\d)$/.exec(t);
  if (mixedSlash) return parseInt(mixedSlash[1]!, 10) + parseInt(mixedSlash[2]!, 10) / parseInt(mixedSlash[3]!, 10);
  const slash = /^(\d)\/(\d)$/.exec(t);
  if (slash) return parseInt(slash[1]!, 10) / parseInt(slash[2]!, 10);
  const n = parseFloat(t);
  return Number.isFinite(n) ? n : undefined;
}

function unitSeconds(u: string): number {
  const x = u.toLowerCase();
  if (x.startsWith("h")) return 3600;
  if (x.startsWith("m")) return 60;
  return 1;
}

/**
 * First cooking duration mentioned in a step, in seconds. Ranges use the
 * upper bound ("8 to 10 minutes" → 600). "1 hour and 15 minutes" → 4500.
 * "a second" is skipped: in recipes it is an ordinal ("in a second batch").
 */
export function detectTimerSeconds(text: string): number | undefined {
  const m = DURATION.exec(text.replace(/\bhalf(?:\s+an|-an|-)?\s*hour\b/gi, "30 minutes"));
  if (!m) return undefined;
  const [, a1, a2, u1, b1, b2, u2] = m;
  let total = (toNumber(a2) ?? toNumber(a1) ?? 0) * unitSeconds(u1!);
  if (u2) total += (toNumber(b2) ?? toNumber(b1) ?? 0) * unitSeconds(u2);
  // Ignore implausible values (e.g. "a few seconds" never matches; "100 hours" is not a timer).
  if (total <= 0 || total > 48 * 3600) return undefined;
  return Math.round(total);
}
