import { describe, expect, it } from "vitest";
import { durationToMinutes } from "@/lib/extract/durations";
import { detectTimerSeconds } from "@/lib/extract/timers";
import { flattenInstructions, parseYield, pickImage } from "@/lib/extract/normalize";
import { parseIngredients } from "@/lib/extract/ingredients";
import { cleanText } from "@/lib/extract/text";
import { parseLooseJson } from "@/lib/extract/jsonld";
import { isAllowed } from "@/lib/extract/robots";
import { createRateLimiter } from "@/lib/rateLimit";

describe("durations", () => {
  it.each([
    ["PT1H30M", 90], ["PT45M", 45], ["P0DT0H20M", 20], ["PT1.5H", 90], ["PT90S", 2], ["P1D", 1440],
    ["1 hour 15 minutes", 75], ["25 mins", 25], ["30", 30], [20, 20],
  ])("%s → %s", (input, minutes) => expect(durationToMinutes(input)).toBe(minutes));
  it.each(["PT0M", "", "P0D", null, "soon"])("ignores %s", (v) => expect(durationToMinutes(v)).toBeUndefined());
});

describe("step timers", () => {
  it.each([
    ["Bake for 25 minutes until golden.", 1500],
    ["Simmer 8 to 10 minutes.", 600],
    ["Cook 3-4 minutes per side", 240],
    ["Roast for 1 hour and 15 minutes.", 4500],
    ["Let rest 1 ½ hours", 5400],
    ["Chill for an hour", 3600],
    ["Microwave 30 seconds", 30],
  ])("%s", (text, secs) => expect(detectTimerSeconds(text)).toBe(secs));
  it("returns undefined when no duration", () => expect(detectTimerSeconds("Stir in the flour.")).toBeUndefined());
});

describe("yield", () => {
  it.each([
    ["4 servings", { amount: 4, unit: "servings" }],
    [["4", "4 servings"], { amount: 4, unit: "servings" }],
    [6, { amount: 6, unit: "servings" }],
    ["24 cookies", { amount: 24, unit: "cookies" }],
    ["Makes 12 muffins", { amount: 12, unit: "muffins" }],
    ["4-6 servings", { amount: 4, unit: "servings" }],
    ["Serves 8", { amount: 8, unit: "servings" }],
  ])("%j", (input, expected) => expect(parseYield(input)).toEqual(expected));
});

describe("instructions", () => {
  it("flattens HowToSection into sectioned steps", () => {
    const steps = flattenInstructions([
      { "@type": "HowToSection", name: "Dough", itemListElement: [{ "@type": "HowToStep", text: "Mix." }, { "@type": "HowToStep", text: "Knead." }] },
      { "@type": "HowToSection", name: "Bake", itemListElement: [{ "@type": "HowToStep", text: "Bake." }] },
    ]);
    expect(steps).toEqual([
      { text: "Mix.", section: "Dough" }, { text: "Knead.", section: "Dough" }, { text: "Bake.", section: "Bake" },
    ]);
  });
  it("splits a single string on newlines and numbering", () => {
    expect(flattenInstructions("1. Mix it.\n2. Bake it.").map((s) => s.text)).toEqual(["Mix it.", "Bake it."]);
    expect(flattenInstructions("1. Mix the flour. 2. Add the eggs. 3. Bake.").map((s) => s.text)).toEqual([
      "Mix the flour.", "Add the eggs.", "Bake.",
    ]);
  });
  it("handles string arrays and HTML in steps", () => {
    expect(flattenInstructions(["<p>Heat &amp; stir.</p>", "  ", "Serve."]).map((s) => s.text)).toEqual(["Heat & stir.", "Serve."]);
  });
});

describe("ingredients", () => {
  it("parses quantities, ranges, fractions and notes; keeps raw", () => {
    const out = parseIngredients([{ items: ["2-3 cups all-purpose flour, sifted", "½ tsp salt", "Salt and pepper to taste", "For the sauce:", "1/4 cup butter (softened)"] }]);
    expect(out[0]).toMatchObject({ raw: "2-3 cups all-purpose flour, sifted", quantity: 2, quantityMax: 3, unit: "cups", name: "all-purpose flour", note: "sifted" });
    expect(out[1]).toMatchObject({ quantity: 0.5, unit: "tsp", name: "salt" });
    expect(out[2]).toMatchObject({ name: "Salt and pepper to taste" });
    expect(out[2]!.quantity).toBeUndefined();
    expect(out[3]).toMatchObject({ quantity: 0.25, name: "butter", note: "softened", section: "For the sauce" });
    expect(out).toHaveLength(4);
  });
  it("strips checkbox glyphs", () => {
    expect(parseIngredients([{ items: ["▢ 1 cup milk"] }])[0]).toMatchObject({ raw: "1 cup milk", quantity: 1 });
  });
});

describe("text and images", () => {
  it("decodes entities and strips tags", () => expect(cleanText("<b>Mac &amp;amp; Cheese</b>&#8217;s  best")).toBe("Mac & Cheese’s best"));
  it("picks image from ImageObject arrays", () => {
    expect(pickImage([{ "@type": "ImageObject", url: "/a.jpg" }], "https://x.com/r")).toBe("https://x.com/a.jpg");
    expect(pickImage("data:image/png;base64,xx", "https://x.com")).toBeUndefined();
  });
  it("parses sloppy JSON-LD", () => {
    expect(parseLooseJson('{"a": [1,2,],}')).toEqual({ a: [1, 2] });
    expect(parseLooseJson('{"a": "line\nbreak"}')).toEqual({ a: "line break" });
    expect(parseLooseJson("not json")).toBeUndefined();
  });
});

describe("robots.txt", () => {
  const txt = "User-agent: *\nDisallow: /private/\nAllow: /private/ok\n\nUser-agent: BadBot\nDisallow: /";
  it("applies * rules with longest match", () => {
    expect(isAllowed(txt, "ThymeSaverBot", "/recipes/cake")).toBe(true);
    expect(isAllowed(txt, "ThymeSaverBot", "/private/x")).toBe(false);
    expect(isAllowed(txt, "ThymeSaverBot", "/private/ok")).toBe(true);
  });
  it("prefers a group naming our bot", () => {
    expect(isAllowed("User-agent: ThymeSaverBot\nDisallow: /\n\nUser-agent: *\nAllow: /", "ThymeSaverBot", "/a")).toBe(false);
  });
  it("supports wildcards and $", () => {
    expect(isAllowed("User-agent: *\nDisallow: /*.pdf$", "ThymeSaverBot", "/x.pdf")).toBe(false);
    expect(isAllowed("User-agent: *\nDisallow: /*.pdf$", "ThymeSaverBot", "/x.pdf.html")).toBe(true);
  });
});

describe("rate limiter", () => {
  it("allows N per window", () => {
    const rl = createRateLimiter(2, 1000);
    expect([rl.check("a", 0), rl.check("a", 1), rl.check("a", 2), rl.check("a", 1001)]).toEqual([true, true, false, true]);
  });
});
