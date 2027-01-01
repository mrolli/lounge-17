import { techniqueDescriptions, techniqueLabels, typeLabels } from "./i18n.ts";
import type { Db } from "./load.ts";
import { byName, childCategories, type Drink } from "./resolve.ts";
import { DRINK_TYPES, type Lang, TECHNIQUES } from "./schemas.ts";
import { buildSearchIndex } from "./search-index.ts";

export interface DrinkGroup {
  label: string;
  count: number;
  description?: string;
  /** Relative to the language root. */
  path: string;
  children?: DrinkGroup[];
}

/** Browse the same collection as the search, including alternatives and variants. */
export function drinkTaxonomy(db: Db, drinks: Drink[], lang: Lang) {
  const { terms } = buildSearchIndex(db, drinks);
  const counts = new Map(terms.map((t) => [t.key, t.count]));
  const used = (group: DrinkGroup) => group.count > 0;
  const query = (key: string) => `?q=${encodeURIComponent(key)}`;

  // A drink can match several children. Use the parent's own search count.
  const categories = (parent?: string): DrinkGroup[] =>
    childCategories(db, parent)
      .map((c) => ({
        label: c.name[lang],
        count: counts.get(`c:${c.id}`) ?? 0,
        path: query(`c:${c.id}`),
        children: categories(c.id),
      }))
      .filter(used);

  return {
    types: DRINK_TYPES.map((type) => ({
      label: typeLabels[type][lang].other,
      count: drinks.filter((d) => d.type === type).length,
      path: `types/${type}/`,
    })).filter(used),
    techniques: TECHNIQUES.map((technique) => ({
      label: techniqueLabels[technique][lang],
      description: techniqueDescriptions[technique][lang],
      count: drinks.filter((d) => d.technique === technique).length,
      path: `?technique=${technique}`,
    })).filter(used),
    categories: categories(),
    flavours: terms
      .filter((t) => t.kind === "tag")
      .sort(byName(lang))
      .map((t) => ({ label: t.name[lang], count: t.count, path: query(t.key) })),
  };
}
