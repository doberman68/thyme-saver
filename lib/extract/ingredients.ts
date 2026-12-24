import { parseIngredient } from "parse-ingredient";
import type { Ingredient } from "./types";
import { cleanText } from "./text";

// Checkbox glyphs and bullets some plugins put in ingredient text.
const JUNK = /^[\s▢☐□■●•◦\-*–]+/;

// Units parse-ingredient doesn't know.
const uom = (short: string, plural: string) => ({ short, plural, alternates: [] });
const EXTRA_UNITS = {
  bottle: uom("bottle", "bottles"),
  bulb: uom("bulb", "bulbs"),
  handful: uom("handful", "handfuls"),
  sheet: uom("sheet", "sheets"),
};

const NUMBER = String.raw`[\d½¼¾⅓⅔⅛]`;

/** "1-1/4 pounds" and "1 and 1/2 teaspoons" are mixed numbers, not a range or a name. */
function fixMixedNumbers(line: string): string {
  return line.replace(/^(\d+)(?:-|\s+and\s+|\s*&\s*)(\d\/\d\b|[½¼¾⅓⅔⅛])/i, "$1 $2");
}

/** Index of the "(" matching a ")" at the end of the string, or -1. */
function openingOfLastParen(s: string): number {
  if (!s.endsWith(")")) return -1;
  let depth = 0;
  for (let i = s.length - 1; i >= 0; i--) {
    if (s[i] === ")") depth++;
    else if (s[i] === "(" && --depth === 0) return i;
  }
  return -1;
}

function topLevelComma(s: string): number {
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "(") depth++;
    else if (s[i] === ")") depth--;
    else if (s[i] === "," && depth === 0) return i;
  }
  return -1;
}

// "boneless, skinless chicken breast": the comma joins adjectives, the name comes after it.
const ADJECTIVES = /^(?:(?:boneless|skinless|bone-in|skin-on|fresh|frozen|ripe|firm|dry|dried|large|medium|small|thick|thin|low-sodium|unsalted|salted|raw|cooked|good-quality)\s*)+$/i;

// Budget Bytes prints a cost on every line ("butter ($0.20)"), and footnote stars trail names.
const tidyNote = (s: string) => s.replace(/\$\d+(?:\.\d+)?\**/g, "").replace(/^[\s,;]+|[\s,;*]+$/g, "");

function splitNameNote(desc: string, hasQuantity: boolean): { name: string; note?: string } {
  let d = desc.trim().replace(/\*+$/, "").trim();
  const notes: string[] = [];
  // Leading parenthetical, e.g. "(14 oz) can tomatoes".
  const lead = /^\(([^()]*)\)\s*/.exec(d);
  if (lead) {
    notes.push(lead[1]!);
    d = d.slice(lead[0].length);
  }
  // Trailing parenthetical, nested or not, e.g. "shallots (chopped (⅔ cup))".
  const open = openingOfLastParen(d);
  if (open > 0) {
    notes.push(d.slice(open + 1, -1));
    d = d.slice(0, open).trim();
  }
  // First comma separates name from prep note: "onion, finely chopped".
  // Without a quantity, "paprika, parsley, and/or chives" is a list of things, not a note.
  const comma = topLevelComma(d);
  const isList = !hasQuantity && /,.*\b(and|or)\b/i.test(d);
  if (comma > 0 && !isList && !ADJECTIVES.test(d.slice(0, comma))) {
    notes.push(d.slice(comma + 1));
    d = d.slice(0, comma);
  }
  const note = notes.map(tidyNote).filter(Boolean).join("; ");
  return { name: d.replace(/[\s,*]+$/, "").trim(), ...(note ? { note } : {}) };
}

function isHeader(line: string): boolean {
  return /:$/.test(line) && line.length < 60 && !/\d/.test(line.slice(0, 2));
}

const parse = (line: string) => parseIngredient(fixMixedNumbers(line), { additionalUOMs: EXTRA_UNITS })[0];

/**
 * Parse ingredient lines into structured entries. Lines that look like
 * section headers ("For the sauce:") set the section for following lines.
 */
export function parseIngredients(groups: { section?: string; items: string[] }[]): Ingredient[] {
  const out: Ingredient[] = [];
  for (const group of groups) {
    let section = group.section ? cleanText(group.section).replace(/:$/, "") || undefined : undefined;
    for (const line of group.items) {
      const raw = cleanText(line).replace(JUNK, "").trim();
      if (!raw) continue;
      let parsed = parse(raw);
      if ((parsed?.isGroupHeader && parsed.quantity == null) || isHeader(raw)) {
        section = raw.replace(/:$/, "").trim();
        continue;
      }
      // "3 tablespoons plus 1/4 cup parsley" has no single quantity. Leave it unset so the
      // serving scaler can't rescale half the amount; `raw` still shows it all.
      const plus = new RegExp(`^plus\\s+(?=${NUMBER})`, "i").exec(parsed?.description ?? "");
      if (plus && parsed) {
        const rest = parse(parsed.description.slice(plus[0].length));
        parsed = { ...parsed, quantity: null, quantity2: null, unitOfMeasure: null, description: rest?.description ?? parsed.description };
      }
      const { name, note } = splitNameNote(parsed?.description || raw, parsed?.quantity != null);
      const ing: Ingredient = { raw, name: name || raw };
      if (parsed?.quantity != null && parsed.quantity > 0) ing.quantity = parsed.quantity;
      if (parsed?.quantity2 != null && parsed.quantity2 > 0) ing.quantityMax = parsed.quantity2;
      if (parsed?.unitOfMeasure) ing.unit = parsed.unitOfMeasure;
      if (note) ing.note = note;
      if (section) ing.section = section;
      out.push(ing);
    }
  }
  return out;
}
