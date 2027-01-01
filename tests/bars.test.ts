import { describe, expect, it } from "vitest";
import { barDrinks, houseBars, readBars, readStock } from "../src/lib/bars.ts";
import { loadDb } from "../src/lib/load.ts";
import { expandDrinks } from "../src/lib/resolve.ts";
import { buildSearchIndex } from "../src/lib/search-index.ts";

const db = loadDb(process.cwd());
const { drinks } = buildSearchIndex(db, expandDrinks(db));
const known = new Set(drinks.flatMap((d) => d.need.flat()));
const ready = (stock: Set<string>) => barDrinks(drinks, stock).map((d) => d.id);

describe("house bars", () => {
  it("only suggests stock that can be ticked in My bar", () => {
    for (const bar of houseBars) {
      const stock = readStock(bar.stock, known);
      expect(stock.size).toBe(bar.stock.length);
      expect(ready(stock).length).toBeGreaterThan(0);
    }
  });

  it("accepts orange liqueur instead of curaçao and needs no garnish", () => {
    expect(ready(new Set(houseBars[0].stock))).toEqual(
      expect.arrayContaining(["dark-and-stormy", "jamaican-ginger-beer", "mai-tai", "planters-punch"]),
    );
  });

  it("distinguishes a fresh passion fruit from its juice", () => {
    const fruit = new Set(houseBars[1].stock);
    expect(ready(fruit)).toContain("targa-911");
    fruit.delete("maracuja");
    expect(ready(fruit)).not.toContain("targa-911");
    expect(ready(fruit)).toEqual(expect.arrayContaining(["bora-bora", "san-francisco"]));
  });
});

describe("personal bars", () => {
  it("keeps independent snapshots and drops retired ingredients", () => {
    const stock = ["dark-rum", "dark-rum", "retired", 42];
    const bars = readBars(
      [
        { name: " Aare ", stock },
        { name: "B", stock },
      ],
      known,
    );
    bars.get("B")?.clear();
    expect(bars.get("Aare")).toEqual(new Set(["dark-rum"]));
    expect(ready(new Set())).toEqual([]);
  });

  it("tolerates damaged records and duplicate names", () => {
    expect(readStock(null, known)).toEqual(new Set());
    expect(readBars({}, known).size).toBe(0);
    const data = [
      null,
      { name: " ", stock: [] },
      { name: "A", stock: "x" },
      { name: "A", stock: ["lime"] },
      { name: "A", stock: [] },
    ];
    expect(readBars(data, known)).toEqual(new Map([["A", new Set(["lime"])]]));
  });
});
