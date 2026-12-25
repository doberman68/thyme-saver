import { describe, expect, it } from "vitest";
import { formatClock, formatMinutes, formatQuantity, scaleIngredient } from "@/lib/scale";
import { findUrl } from "@/components/UrlForm";
import type { Ingredient } from "@/lib/extract/types";

describe("formatQuantity", () => {
  it.each([
    [1, "1"], [0.5, "½"], [1.5, "1½"], [0.333, "⅓"], [0.66, "⅔"], [2.75, "2¾"], [0.125, "⅛"],
    [0.97, "1"], [12.4, "12"], [0.01, "⅛"], [3.9, "4"],
  ])("%s → %s", (n, out) => expect(formatQuantity(n)).toBe(out));
  it("keeps metric whole", () => {
    expect(formatQuantity(360, "g")).toBe("360");
    expect(formatQuantity(2.25, "ml")).toBe("2.3");
  });
});

const ing = (raw: string, quantity?: number, unit?: string, quantityMax?: number): Ingredient => ({
  raw, name: "x", ...(quantity != null ? { quantity } : {}), ...(unit ? { unit } : {}), ...(quantityMax != null ? { quantityMax } : {}),
});

describe("scaleIngredient", () => {
  it("keeps the site's wording at 1×, with kitchen fractions", () => {
    expect(scaleIngredient(ing("2 cups (240g) flour", 2, "cups"), 1)).toEqual({ amount: "2", rest: " cups (240g) flour" });
    expect(scaleIngredient(ing("1 3/4 cups (7 ounces or 200 grams) cheese", 1.75, "cups"), 1).amount).toBe("1¾");
  });
  it("scales the leading amount and bracketed grams", () => {
    expect(scaleIngredient(ing("2 cups (240g) flour", 2, "cups"), 1.5)).toEqual({ amount: "3", rest: " cups (360g) flour" });
  });
  it("keeps the bracket's spacing", () => {
    expect(scaleIngredient(ing("1/3 cup (70 grams) mayonnaise", 1 / 3, "cup"), 3).rest).toBe(" cup (210 grams) mayonnaise");
  });
  it("handles mixed numbers and unicode fractions", () => {
    expect(scaleIngredient(ing("1 1/4 teaspoons salt", 1.25, "teaspoons"), 2).amount).toBe("2½");
    expect(scaleIngredient(ing("2¾ cups flour", 2.75, "cups"), 2)).toEqual({ amount: "5½", rest: " cups flour" });
  });
  it("reads every mixed-number form", () => {
    expect(scaleIngredient(ing("1 and 1/2 teaspoons ground cinnamon", 1.5, "teaspoons"), 1)).toEqual({ amount: "1½", rest: " teaspoons ground cinnamon" });
    expect(scaleIngredient(ing("1-1/4 pounds beef", 1.25, "pounds"), 2)).toEqual({ amount: "2½", rest: " pounds beef" });
    expect(scaleIngredient(ing("1 & 1/2 cups milk", 1.5, "cups"), 2).amount).toBe("3");
  });
  it("keeps package sizes", () => {
    expect(scaleIngredient(ing("2 (14 oz) cans tomatoes", 2, "cans"), 2)).toEqual({ amount: "4", rest: " (14 oz) cans tomatoes" });
  });
  it("scales ranges", () => {
    expect(scaleIngredient(ing("2-3 cloves garlic", 2, "cloves", 3), 2).amount).toBe("4–6");
  });
  it("leaves unquantified lines alone", () => {
    expect(scaleIngredient(ing("salt to taste"), 3)).toEqual({ rest: "salt to taste" });
  });
  it("drops Budget Bytes prices", () => {
    expect(scaleIngredient(ing("1 Tbsp butter ($0.20)", 1, "Tbsp"), 1).rest).toBe(" Tbsp butter");
    expect(scaleIngredient(ing("2¾ cups flour (plus more, (spoon and level) $0.37)", 2.75, "cups"), 1).rest).toBe(
      " cups flour (plus more, (spoon and level))",
    );
  });
});

describe("time formatting", () => {
  it.each([[45, "45 min"], [60, "1 h"], [75, "1 h 15 min"]])("%s min → %s", (m, out) => expect(formatMinutes(m)).toBe(out));
  it("clock", () => {
    expect(formatClock(90)).toBe("1:30");
    expect(formatClock(3725)).toBe("1:02:05");
  });
});

describe("findUrl", () => {
  it("pulls a link out of shared text", () => {
    expect(findUrl("Check this out! https://www.budgetbytes.com/chicken-pot-pie/ yum")).toBe("https://www.budgetbytes.com/chicken-pot-pie/");
    expect(findUrl("no link")).toBeUndefined();
  });
});
