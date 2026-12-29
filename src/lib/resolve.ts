import { partLabels, roleLabels, t, unitLabels } from "./i18n.ts";
import type { Db } from "./load.ts";
import type {
  Category,
  DrinkType,
  IngredientLine,
  Lang,
  Recipe,
  Source,
  Technique,
  Text,
} from "./schemas.ts";

/** A recipe or one of its variants, with variant replacements applied. */
export interface Drink {
  id: string;
  name: Text;
  recipe: Recipe;
  /** set when this drink is a variant of `recipe` */
  variantOf?: string;
  /** the base recipe's or the variant's own favorite flag */
  favorite: boolean;
  /** when the recipe joined the collection (YYYY-MM-DD); variants share it */
  dateAdded: string;
  type: DrinkType;
  technique: Technique;
  ingredients: IngredientLine[];
  garnish: IngredientLine[];
  notes?: Text;
  image?: string;
  /** ids + names of the other drinks of the same family (base + variants) */
  family: { id: string; name: Text }[];
}

const replaceLine = (line: IngredientLine, replace: Record<string, string>): IngredientLine => ({
  ...line,
  ingredient: replace[line.ingredient] ?? line.ingredient,
  alternatives: line.alternatives.map((a) => replace[a] ?? a),
});

/** All drinks: every recipe followed by its variants. */
export function expandDrinks(db: Db): Drink[] {
  const drinks: Drink[] = [];
  for (const r of db.recipes.values()) {
    const family = [{ id: r.id, name: r.name }, ...r.variants.map((v) => ({ id: v.id, name: v.name }))];
    drinks.push({
      id: r.id,
      name: r.name,
      recipe: r,
      favorite: r.favorite,
      dateAdded: r.date_added,
      type: r.type,
      technique: r.technique,
      ingredients: r.ingredients,
      garnish: r.garnish,
      notes: r.notes,
      image: db.images.get(r.id),
      family,
    });
    for (const v of r.variants) {
      drinks.push({
        id: v.id,
        name: v.name,
        recipe: r,
        variantOf: r.id,
        favorite: v.favorite,
        dateAdded: r.date_added,
        type: r.type,
        technique: r.technique,
        ingredients: r.ingredients.map((l) => replaceLine(l, v.replace)),
        garnish: r.garnish.map((l) => replaceLine(l, v.replace)),
        notes: v.notes ?? r.notes,
        image: db.images.get(v.id) ?? db.images.get(r.id),
        family,
      });
    }
  }
  return drinks;
}

export const byName =
  (lang: Lang) =>
  <T extends { name: Text }>(a: T, b: T): number =>
    a.name[lang].localeCompare(b.name[lang], lang);

/** Category chain from the root down to `id` (inclusive). */
export function categoryPath(db: Db, id: string): Category[] {
  const path: Category[] = [];
  let cur = db.categories.get(id);
  while (cur) {
    path.unshift(cur);
    cur = cur.parent ? db.categories.get(cur.parent) : undefined;
  }
  return path;
}

/** `id` and all categories below it. */
export function categoryDescendants(db: Db, id: string): Set<string> {
  const result = new Set<string>([id]);
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of db.categories.values()) {
      if (c.parent && result.has(c.parent) && !result.has(c.id)) {
        result.add(c.id);
        grew = true;
      }
    }
  }
  return result;
}

export function childCategories(db: Db, parent: string | undefined): Category[] {
  return [...db.categories.values()]
    .filter((c) => c.parent === parent)
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100) || a.id.localeCompare(b.id));
}

/**
 * Search keys an ingredient satisfies: itself (`i:`), every category on its
 * path (`c:`) and its flavour tags (`t:`).
 */
export function ingredientKeys(db: Db, ingredientId: string): string[] {
  const ing = db.ingredients.get(ingredientId);
  if (!ing) return [];
  return [
    `i:${ing.id}`,
    ...categoryPath(db, ing.category).map((c) => `c:${c.id}`),
    ...ing.tags.map((tag) => `t:${tag}`),
  ];
}

/** Keys of a drink: union over its ingredients and their alternatives (garnish excluded). */
export function drinkKeys(db: Db, drink: Drink): Set<string> {
  const keys = new Set<string>();
  for (const line of drink.ingredients) {
    for (const id of [line.ingredient, ...line.alternatives]) {
      for (const k of ingredientKeys(db, id)) keys.add(k);
    }
  }
  return keys;
}

/** A drink matches when every query key is among its keys (AND). */
export const matchesAll = (keys: Set<string>, query: string[]): boolean => query.every((q) => keys.has(q));

/** Required ingredient groups (any one of each group suffices) for "what can I mix?". */
export function requiredGroups(drink: Drink): string[][] {
  return drink.ingredients.filter((l) => !l.optional).map((l) => [l.ingredient, ...l.alternatives]);
}

export const canMix = (groups: string[][], have: Set<string>): boolean =>
  groups.every((g) => g.some((id) => have.has(id)));

/** ingredient id → drink ids using it (ingredients, alternatives or garnish). */
export function ingredientUsage(drinks: Drink[]): Map<string, string[]> {
  const usage = new Map<string, string[]>();
  for (const d of drinks) {
    const ids = new Set<string>();
    for (const l of [...d.ingredients, ...d.garnish]) {
      ids.add(l.ingredient);
      for (const a of l.alternatives) ids.add(a);
    }
    for (const id of ids) usage.set(id, [...(usage.get(id) ?? []), d.id]);
  }
  return usage;
}

// ---------------------------------------------------------------- formatting

const number = (n: number, lang: Lang, maxFraction = 2): string =>
  new Intl.NumberFormat(lang === "de" ? "de-CH" : "en-GB", { maximumFractionDigits: maxFraction }).format(n);

const FRACTIONS: Record<string, string> = { "0.25": "¼", "0.5": "½", "0.75": "¾" };

/** 1.5 → "1½", 0.25 → "¼" */
function fraction(n: number): string {
  const whole = Math.floor(n);
  const rest = Math.round((n - whole) * 100) / 100;
  const sym = FRACTIONS[String(rest)];
  if (rest === 0) return String(whole);
  if (sym) return whole === 0 ? sym : `${whole}${sym}`;
  return String(n);
}

const plural = (p: { one: string; other: string }, n: number) => (n === 1 ? p.one : p.other);

export type VolumeUnit = "ml" | "cl";

/** ml as shown to the reader: DE "45 ml" / "4.5 cl", EN adds " · 1½ oz". */
export function formatMl(ml: number, lang: Lang, unit: VolumeUnit = "ml"): string {
  const volume = unit === "cl" ? `${number(ml / 10, lang)} cl` : `${number(ml, lang)} ml`;
  if (lang === "de") return volume;
  const oz = Math.round((ml / 30) * 4) / 4;
  return oz > 0 ? `${volume} · ${fraction(oz)} oz` : volume;
}

/** Line for `factor` drinks: ml and amounts scale, parts (ratios) don't. */
export function scaleLine(line: IngredientLine, factor: number): IngredientLine {
  return {
    ...line,
    ...(line.ml !== undefined && { ml: line.ml * factor }),
    ...(line.amount !== undefined && { amount: line.amount * factor }),
  };
}

/** Quantity part of an ingredient line, empty when none. */
export function formatQuantity(line: IngredientLine, lang: Lang, unit: VolumeUnit = "ml"): string {
  if (line.ml !== undefined) return formatMl(line.ml, lang, unit);
  if (line.parts !== undefined) return `${fraction(line.parts)} ${plural(partLabels[lang], line.parts)}`;
  if (line.amount !== undefined && line.unit) {
    const unit = plural(unitLabels[line.unit][lang], line.amount);
    return unit ? `${fraction(line.amount)} ${unit}` : fraction(line.amount);
  }
  return "";
}

export interface FormattedLine {
  /** volumes in ml */
  quantity: string;
  /** the same volume in cl, only for ml lines */
  quantityCl?: string;
  name: string;
  ingredientId: string;
  alternatives: { id: string; name: string }[];
  role?: string;
  note?: string;
  optional: boolean;
}

export function formatLine(db: Db, line: IngredientLine, lang: Lang): FormattedLine {
  const name = (id: string) => {
    const ing = db.ingredients.get(id);
    return ing ? t(ing.name, lang) : id;
  };
  return {
    quantity: formatQuantity(line, lang),
    quantityCl: line.ml !== undefined ? formatMl(line.ml, lang, "cl") : undefined,
    name: name(line.ingredient),
    ingredientId: line.ingredient,
    alternatives: line.alternatives.map((id) => ({ id, name: name(id) })),
    role: line.role ? roleLabels[line.role][lang] : undefined,
    note: line.note ? t(line.note, lang) : undefined,
    optional: line.optional,
  };
}

/** Attribution text + link for a drink. */
export function attribution(db: Db, drink: Drink): { source: Source; url?: string } | undefined {
  const s = drink.recipe.source;
  if (!s) return undefined;
  const source = db.sources.get(s.ref);
  if (!source) return undefined;
  return { source, url: s.url ?? source.url };
}
