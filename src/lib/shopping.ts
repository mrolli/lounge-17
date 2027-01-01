import { type Drink, scaleLine } from "./resolve.ts";
import type { IngredientLine } from "./schemas.ts";

export const maxServings = 20;
export type ShoppingDrink = Pick<Drink, "id" | "ingredients" | "garnish">;

export function restoreSelection(value: unknown, drinks: ShoppingDrink[]): Map<string, number> {
  const selection = new Map<string, number>();
  if (!value || typeof value !== "object" || Array.isArray(value)) return selection;
  const known = new Set(drinks.map((d) => d.id));
  for (const [id, count] of Object.entries(value)) {
    if (known.has(id) && Number.isInteger(count) && count >= 1 && count <= maxServings) {
      selection.set(id, count);
    }
  }
  return selection;
}

interface ShoppingItem {
  line: IngredientLine;
  garnish: boolean;
  stocked: string[];
  /** Parts and unspecified quantities only make sense in their original recipe. */
  source?: { id: string; count: number };
}

export function shoppingList(
  drinks: ShoppingDrink[],
  selection: Map<string, number>,
  bar: Set<string>,
): ShoppingItem[] {
  const items: ShoppingItem[] = [];
  const totals = new Map<string, IngredientLine>();
  for (const drink of drinks) {
    const count = selection.get(drink.id);
    if (!count) continue;
    for (const garnish of [false, true]) {
      const lines = garnish ? drink.garnish : drink.ingredients;
      for (const original of lines) {
        const line = scaleLine(original, count);
        const choices = [line.ingredient, ...line.alternatives];
        const stocked = choices.filter((id) => bar.has(id));
        if (line.ml === undefined && line.amount === undefined) {
          items.push({ line, garnish, stocked, source: { id: drink.id, count } });
          continue;
        }

        // A fixed quantity and a choice of substitutes are different purchases.
        const key = JSON.stringify([choices.sort(), line.unit, line.optional, garnish]);
        const previous = totals.get(key);
        if (!previous) {
          totals.set(key, line);
          items.push({ line, garnish, stocked });
        } else if (previous.ml !== undefined && line.ml !== undefined) previous.ml += line.ml;
        else if (previous.amount !== undefined && line.amount !== undefined) previous.amount += line.amount;
      }
    }
  }
  return items;
}
