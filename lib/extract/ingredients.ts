import { parseIngredient } from "parse-ingredient";
import type { Ingredient } from "./types";
import { cleanText } from "./text";

// Checkbox glyphs and bullets some plugins put in ingredient text.
const JUNK = /^[\s▢☐□■●•◦\-*–]+/;

function splitNameNote(desc: string): { name: string; note?: string } {
  let d = desc.trim();
  const notes: string[] = [];
  // Leading parenthetical, e.g. "(14 oz) can tomatoes".
  const lead = /^\(([^)]*)\)\s*/.exec(d);
  if (lead) {
    notes.push(lead[1]!.trim());
    d = d.slice(lead[0].length);
  }
  // Trailing parenthetical(s), e.g. "butter (softened)".
  const trail = /\s*\(([^()]*)\)\s*$/.exec(d);
  if (trail && trail.index > 0) {
    notes.push(trail[1]!.trim());
    d = d.slice(0, trail.index);
  }
  // First comma separates name from prep note: "onion, finely chopped".
  const comma = d.indexOf(",");
  if (comma > 0) {
    notes.push(d.slice(comma + 1).trim());
    d = d.slice(0, comma);
  }
  const note = notes.filter(Boolean).join("; ");
  return { name: d.trim(), ...(note ? { note } : {}) };
}

function isHeader(line: string): boolean {
  return /:$/.test(line) && line.length < 60 && !/\d/.test(line.slice(0, 2));
}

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
      const parsed = parseIngredient(raw)[0];
      if ((parsed?.isGroupHeader && parsed.quantity == null) || isHeader(raw)) {
        section = raw.replace(/:$/, "").trim();
        continue;
      }
      const { name, note } = splitNameNote(parsed?.description || raw);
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
