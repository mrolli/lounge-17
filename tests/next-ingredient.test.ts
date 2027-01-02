import { describe, expect, it } from "vitest";
import { loadDb } from "../src/lib/load.ts";
import { bestBuys } from "../src/lib/next-ingredient.ts";
import { canMix, expandDrinks } from "../src/lib/resolve.ts";
import { buildSearchIndex } from "../src/lib/search-index.ts";

const db = loadDb(process.cwd());
const { drinks } = buildSearchIndex(db, expandDrinks(db));

describe("best single purchase", () => {
  it("ignores complete drinks and drinks that need two separate purchases", () => {
    expect(bestBuys(new Map())).toEqual([]);
    expect(
      bestBuys(
        new Map([
          ["ready", []],
          ["two", [["a"], ["b"]]],
        ]),
      ),
    ).toEqual([]);
  });

  it("counts each choice once, even for repeated or overlapping groups", () => {
    const gaps = new Map([
      [
        "first",
        [
          ["a", "b", "b"],
          ["b", "c"],
        ],
      ],
      ["second", [["a", "b"]]],
    ]);
    expect(bestBuys(gaps)).toEqual([["b", ["first", "second"]]]);
  });

  it("keeps ties and the drinks each choice adds separate", () => {
    const gaps = new Map([["sour", [["bourbon", "dark-rum"]]]]);
    expect(bestBuys(gaps)).toEqual([
      ["bourbon", ["sour"]],
      ["dark-rum", ["sour"]],
    ]);
  });

  it("matches trying every single ingredient against the catalogue", () => {
    const ids = new Set(drinks.flatMap((d) => d.need.flat()));
    for (const stock of [
      ["dark-rum", "jamaican-rum", "lime-juice"],
      ["lime-juice", "ginger-beer"],
      ["lime", "maracuja-syrup", "lemon-juice", "maracuja-juice", "melon-liqueur"],
      ["amaretto", "limoncello", "lemon-juice", "egg-white", "angostura"],
    ]) {
      const have = new Set(stock);
      const partial = drinks.filter((d) => d.need.flat().some((id) => have.has(id)) && !canMix(d.need, have));
      const gains = [...ids].map((id) => {
        const after = new Set([...have, id]);
        return [id, partial.filter((d) => canMix(d.need, after)).map((d) => d.id)] as const;
      });
      const max = Math.max(...gains.map(([, added]) => added.length));
      const gaps = new Map(partial.map((d) => [d.id, d.need.filter((g) => !g.some((id) => have.has(id)))]));
      expect(new Map(bestBuys(gaps))).toEqual(
        new Map(gains.filter(([, added]) => added.length === max && max > 0)),
      );
    }
  });
});
