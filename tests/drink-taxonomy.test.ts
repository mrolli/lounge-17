import { describe, expect, it } from "vitest";
import { type DrinkGroup, drinkTaxonomy } from "../src/lib/drink-taxonomy.ts";
import { loadDb } from "../src/lib/load.ts";
import { expandDrinks } from "../src/lib/resolve.ts";
import { LANGS } from "../src/lib/schemas.ts";
import { buildSearchIndex } from "../src/lib/search-index.ts";

const db = loadDb(process.cwd());
const drinks = expandDrinks(db);
const index = buildSearchIndex(db, drinks);
const select = (...ids: string[]) => drinks.filter((d) => ids.includes(d.id));
const flatten = (groups: DrinkGroup[]): DrinkGroup[] =>
  groups.flatMap((g) => [g, ...flatten(g.children ?? [])]);

describe("drink taxonomy", () => {
  for (const lang of LANGS) {
    it(`links every group to its exact set of matches in ${lang}`, () => {
      const { types, techniques, categories, flavours } = drinkTaxonomy(db, drinks, lang);
      const groups = [...types, ...techniques, ...flatten(categories), ...flavours];
      const expected = new Map<string, number>();
      for (const drink of index.drinks) {
        const paths = [`types/${drink.type}/`, `?technique=${drink.technique}`];
        for (const key of drink.keys) {
          if (!key.startsWith("i:")) paths.push(`?q=${encodeURIComponent(key)}`);
        }
        for (const path of paths) expected.set(path, (expected.get(path) ?? 0) + 1);
      }
      expect(groups).toHaveLength(expected.size);
      expect(new Map(groups.map((g) => [g.path, g.count]))).toEqual(expected);
      const names = flavours.map((g) => g.label);
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b, lang)));
    });
  }

  it("applies replacements, ignores garnish and counts a shared flavour once per drink", () => {
    const pair = select("wild-horse", "wild-passion");
    const en = drinkTaxonomy(db, pair, "en");
    expect(flatten(en.categories).find((g) => g.label === "Rum")?.count).toBe(1);
    expect(en.flavours).toContainEqual({ label: "Passion fruit", count: 2, path: "?q=t%3Amaracuja" });
    expect(drinkTaxonomy(db, pair, "de").flavours).toContainEqual({
      label: "Maracuja",
      count: 2,
      path: "?q=t%3Amaracuja",
    });
  });

  it("counts alternatives in both branches but only once at their common ancestor", () => {
    const { categories } = drinkTaxonomy(db, select("amaretto-limoncello-sour"), "en");
    const spirits = categories.find((g) => g.label === "Spirits");
    expect(spirits?.count).toBe(1);
    expect(flatten(spirits?.children ?? []).map((g) => g.label)).toEqual([
      "Rum",
      "Dark rum",
      "Whiskey",
      "Bourbon",
    ]);
  });

  it("uses the declared technique even when a step mentions another one", () => {
    const { techniques } = drinkTaxonomy(db, select("blue-daddy"), "de");
    expect(techniques).toMatchObject([{ label: "geschichtet", count: 1, path: "?technique=layered" }]);
  });

  it("includes drafts and optional ingredients in the same groups as search", () => {
    const [source] = select("blue-daddy");
    const draft = {
      ...source,
      recipe: { ...source.recipe, status: "draft" as const },
      ingredients: [{ ingredient: "vodka", optional: true, alternatives: [], ml: 50 }],
    };
    const { types, categories } = drinkTaxonomy(db, [draft], "en");
    expect(types).toMatchObject([{ label: "Cocktails", count: 1 }]);
    expect(flatten(categories).map((g) => g.label)).toEqual(["Spirits", "Vodka"]);
  });

  it("omits empty groups", () => {
    expect(drinkTaxonomy(db, [], "de")).toEqual({ types: [], techniques: [], categories: [], flavours: [] });
  });
});
