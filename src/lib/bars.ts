import { canMix } from "./resolve.ts";
import type { SearchDrink } from "./search-index.ts";

export const houseBars = [
  {
    name: { de: "Rumbar", en: "Rum bar" },
    stock: [
      "dark-rum",
      "jamaican-rum",
      "lime-juice",
      "ginger-beer",
      "simple-syrup",
      "grenadine",
      "orange-liqueur",
      "orgeat-syrup",
    ],
  },
  {
    name: { de: "Fruchtbar", en: "Fruit bar" },
    stock: ["maracuja-juice", "orange-juice", "pineapple-juice", "lemon-juice", "grenadine", "maracuja"],
  },
  {
    name: { de: "Nach dem Essen", en: "After dinner" },
    stock: ["vodka", "coffee-liqueur", "irish-cream", "cream", "cola", "amaretto", "grand-marnier"],
  },
];

export const barDrinks = (drinks: SearchDrink[], stock: Set<string>) =>
  drinks.filter((d) => d.need.length > 0 && canMix(d.need, stock));

export function readStock(value: unknown, known: Set<string>): Set<string> {
  return new Set(Array.isArray(value) ? value.filter((id) => known.has(id)) : []);
}

export function readBars(value: unknown, known: Set<string>) {
  const bars = new Map<string, Set<string>>();
  if (!Array.isArray(value)) return bars;
  for (const entry of value) {
    if (typeof entry?.name !== "string" || !Array.isArray(entry.stock)) continue;
    const name = entry.name.trim();
    if (name && name.length <= 60 && !bars.has(name)) bars.set(name, readStock(entry.stock, known));
  }
  return bars;
}
