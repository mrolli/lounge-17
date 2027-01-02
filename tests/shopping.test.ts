import { describe, expect, it } from "vitest";
import { loadDb } from "../src/lib/load.ts";
import { expandDrinks } from "../src/lib/resolve.ts";
import type { IngredientLine } from "../src/lib/schemas.ts";
import { restoreSelection, shoppingList } from "../src/lib/shopping.ts";

const drinks = expandDrinks(loadDb(process.cwd()));
const plan = (servings: Record<string, number>, bar: string[] = []) =>
  shoppingList(drinks, restoreSelection(servings, drinks), new Set(bar));

describe("shopping list", () => {
  it("A: combines matching volumes and keeps garnish separate", () => {
    const items = plan({ "dark-and-stormy": 2, "jamaican-ginger-beer": 1 });
    expect(items).toHaveLength(5);
    const volumes = Object.fromEntries(
      items.filter((i) => i.line.ml).map(({ line }) => [line.ingredient, line.ml]),
    );
    expect(volumes).toEqual({ "ginger-beer": 360, "lime-juice": 45, "dark-rum": 120, "jamaican-rum": 60 });
    expect(items.find((i) => i.garnish)?.line).toMatchObject({
      ingredient: "lime",
      amount: 3,
      unit: "wedge",
    });
  });

  it("B: counts alternatives once and keeps the full quantity to check", () => {
    const items = plan({ "amaretto-limoncello-sour": 2 }, ["bourbon"]);
    const stocked = items.filter((i) => i.stocked.length);
    expect(stocked).toMatchObject([
      { stocked: ["bourbon"], line: { ingredient: "dark-rum", alternatives: ["bourbon"], ml: 120 } },
    ]);
    expect(items.find((i) => i.line.ingredient === "lemon-juice")?.line.ml).toBe(45);
    expect(items.find((i) => i.line.ingredient === "angostura")?.line).toMatchObject({
      amount: 6,
      unit: "dash",
    });
  });

  it("C: preserves ratios and unmeasured additions per recipe", () => {
    const items = plan({ b52: 3, "vanilla-surprise": 2 });
    const shots = items.filter((i) => i.source?.id === "b52");
    expect(shots.map((i) => i.line.parts)).toEqual([1, 1, 1]);
    expect(shots.every((i) => i.source?.count === 3 && i.line.ml === undefined)).toBe(true);
    const cola = items.find((i) => i.line.ingredient === "cola");
    expect(cola).toMatchObject({ line: { role: "top" }, source: { id: "vanilla-surprise", count: 2 } });
    expect(cola?.line.ml).toBeUndefined();
  });

  it("separates units, optional ingredients, fixed quantities and substitutes", () => {
    const piece: IngredientLine = {
      ingredient: "lime",
      optional: false,
      alternatives: [],
      amount: 1,
      unit: "piece",
    };
    const ingredients = [
      piece,
      { ...piece, optional: true },
      { ...piece, unit: "wedge" as const },
      { ...piece, alternatives: ["lemon"] },
    ];
    const menu = [{ id: "test", ingredients, garnish: [piece] }];
    const items = shoppingList(menu, new Map([["test", 2]]), new Set());
    expect(items.map((i) => i.line.amount)).toEqual([2, 2, 2, 2, 2]);
    expect(piece.amount).toBe(1);
  });

  it("treats variants as separate drinks", () => {
    const items = plan({ "wild-horse": 1, "wild-passion": 2 });
    expect(items.find((i) => i.line.ingredient === "bourbon")?.line.ml).toBe(50);
    expect(items.find((i) => i.line.ingredient === "dark-rum")?.line.ml).toBe(100);
  });

  it("ignores stale or invalid selections", () => {
    for (const value of [null, [], "bad", { gone: 1 }, ...[0, -1, 1.5, 21, "2"].map((b52) => ({ b52 }))]) {
      expect(restoreSelection(value, drinks).size).toBe(0);
    }
    expect(restoreSelection({ b52: 20 }, drinks).get("b52")).toBe(20);
    expect(plan({})).toEqual([]);
  });
});
