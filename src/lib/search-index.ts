import type { Db } from "./load.ts";
import { categoryDescendants, type Drink, drinkKeys, requiredGroups } from "./resolve.ts";
import type { DrinkType, Technique, Text } from "./schemas.ts";

/** Something the user can pick as a search chip. */
export interface SearchTerm {
  key: string; // i:<ingredient> | c:<category> | t:<tag>
  kind: "ingredient" | "category" | "tag";
  name: Text;
  /** extra strings matched by autocomplete (aliases, brands) */
  aliases: string[];
  /** number of drinks containing this term */
  count: number;
}

export interface SearchDrink {
  id: string;
  name: Text;
  type: DrinkType;
  technique: Technique;
  keys: string[];
  /** required ingredient groups for "what can I mix?" */
  need: string[][];
  image?: string;
  variantOf?: string;
  draft: boolean;
  favorite: boolean;
  /** date added, YYYY-MM-DD */
  added: string;
}

export interface SearchIndex {
  terms: SearchTerm[];
  drinks: SearchDrink[];
}

/**
 * Build the client-side search index. `imageUrl` maps an image file name to
 * its final URL (resolved by the caller, e.g. Astro's image pipeline).
 */
export function buildSearchIndex(
  db: Db,
  drinks: Drink[],
  imageUrl: (file: string) => string | undefined = () => undefined,
): SearchIndex {
  const searchDrinks: SearchDrink[] = drinks.map((d) => ({
    id: d.id,
    name: d.name,
    type: d.type,
    technique: d.technique,
    keys: [...drinkKeys(db, d)].sort(),
    need: requiredGroups(d),
    image: d.image ? imageUrl(d.image) : undefined,
    variantOf: d.variantOf,
    draft: d.recipe.status === "draft",
    favorite: d.favorite,
    added: d.dateAdded,
  }));

  const count = (key: string) => searchDrinks.filter((d) => d.keys.includes(key)).length;
  const terms: SearchTerm[] = [];

  for (const c of db.categories.values()) {
    // a category is only worth offering if some ingredient sits in its subtree
    const sub = categoryDescendants(db, c.id);
    if (![...db.ingredients.values()].some((i) => sub.has(i.category))) continue;
    terms.push({ key: `c:${c.id}`, kind: "category", name: c.name, aliases: [], count: count(`c:${c.id}`) });
  }
  for (const tag of db.tags.values()) {
    terms.push({
      key: `t:${tag.id}`,
      kind: "tag",
      name: tag.name,
      aliases: tag.aliases,
      count: count(`t:${tag.id}`),
    });
  }
  for (const i of db.ingredients.values()) {
    terms.push({
      key: `i:${i.id}`,
      kind: "ingredient",
      name: i.name,
      aliases: [...i.aliases, ...i.brands],
      count: count(`i:${i.id}`),
    });
  }

  return { terms: terms.filter((t) => t.count > 0 || t.kind === "ingredient"), drinks: searchDrinks };
}
