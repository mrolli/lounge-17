// Resolve data/ into book/build/book-data-<lang>.json for the Typst template,
// and book-data-<lang>-favorites.json for the favorites book (skipped, and a
// stale file removed, when no drink is marked favorite).
// Drafts are left out unless BOOK_INCLUDE_DRAFTS=1.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { iceLabels, t, techniqueDescriptions, techniqueLabels, typeLabels, ui } from "../src/lib/i18n.ts";
import { IMAGE_DIR, loadDb } from "../src/lib/load.ts";
import {
  attribution,
  byName,
  categoryDescendants,
  childCategories,
  type Drink,
  expandDrinks,
  formatLine,
} from "../src/lib/resolve.ts";
import { DRINK_TYPES, LANGS, type Lang, TECHNIQUES } from "../src/lib/schemas.ts";

const root = process.cwd();
const includeDrafts = process.env.BOOK_INCLUDE_DRAFTS === "1";
const db = loadDb(root);
const allDrinks = expandDrinks(db);
const published = allDrinks.filter((d) => includeDrafts || d.recipe.status !== "draft");
const outDir = join(root, "book", "build");
mkdirSync(outDir, { recursive: true });

const bookStrings = {
  de: {
    title: "Cocktail Lounge 17",
    titleLines: ["Cocktail", "Lounge 17"],
    subtitle: "Das Cocktailbuch",
    contents: "Inhalt",
    glossary: "Zubereitungsarten",
    index: "Zutatenverzeichnis",
    colophon: "Impressum & Quellen",
    generated: "Erstellt am",
    recipesCount: (n: number) => `${n} Rezepte`,
  },
  en: {
    title: "Cocktail Lounge 17",
    titleLines: ["Cocktail", "Lounge 17"],
    subtitle: "The Cocktail Book",
    contents: "Contents",
    glossary: "Techniques",
    index: "Ingredient index",
    colophon: "Colophon & sources",
    generated: "Generated on",
    recipesCount: (n: number) => `${n} recipes`,
  },
};

/** Write book-data-<lang><suffix>.json for these drinks. */
function exportBook(drinks: Drink[], suffix: string, subtitle?: Record<Lang, string>) {
  for (const lang of LANGS) {
    const s = ui[lang];
    const b = { ...bookStrings[lang], ...(subtitle && { subtitle: subtitle[lang] }) };
    const sorted = [...drinks].sort(byName(lang));

    const formatDrink = (d: (typeof drinks)[number]) => {
      const glass = db.glasses.get(d.recipe.glass);
      const credit = attribution(db, d);
      return {
        id: d.id,
        name: t(d.name, lang),
        type: typeLabels[d.type][lang].one,
        variantOf: d.variantOf ? t(db.recipes.get(d.variantOf)?.name ?? d.name, lang) : null,
        technique: techniqueLabels[d.technique][lang],
        glass: glass ? t(glass.name, lang) : "",
        glassIcon: `/src/assets/glasses/${glass?.icon ?? "cocktail"}.svg`,
        ice: iceLabels[d.recipe.ice][lang],
        image: d.image ? `/${IMAGE_DIR}/${d.image}` : null,
        ingredients: d.ingredients.map((l) => formatLine(db, l, lang)),
        garnish: d.garnish.map((l) => formatLine(db, l, lang)),
        steps: d.recipe.steps.map((step) => t(step, lang)),
        notes: d.notes ? t(d.notes, lang) : null,
        draft: d.recipe.status === "draft",
        source: credit ? credit.source.name : null,
        sourceUrl: credit?.url ?? null,
      };
    };

    const chapters = DRINK_TYPES.map((type) => ({
      title: typeLabels[type][lang].other,
      drinks: sorted.filter((d) => d.type === type).map(formatDrink),
    })).filter((c) => c.drinks.length > 0);

    // ingredient index: top-level category → ingredients (alphabetical) → drink ids
    const index = childCategories(db, undefined)
      .map((cat) => {
        const sub = categoryDescendants(db, cat.id);
        const entries = [...db.ingredients.values()]
          .filter((i) => sub.has(i.category))
          .sort(byName(lang))
          .map((i) => ({
            name: t(i.name, lang),
            drinks: sorted
              .filter((d) =>
                [...d.ingredients, ...d.garnish].some(
                  (l) => l.ingredient === i.id || l.alternatives.includes(i.id),
                ),
              )
              .map((d) => d.id),
          }))
          .filter((e) => e.drinks.length > 0);
        return { title: t(cat.name, lang), entries };
      })
      .filter((g) => g.entries.length > 0);

    const usedTechniques = TECHNIQUES.filter((te) => drinks.some((d) => d.technique === te));
    const sources = [...db.sources.values()]
      .filter((src) => drinks.some((d) => d.recipe.source?.ref === src.id))
      .map((src) => ({ name: src.name, url: src.url ?? null, note: src.note ? t(src.note, lang) : null }));

    const data = {
      lang,
      strings: {
        ...b,
        recipesCount: b.recipesCount(drinks.length),
        ingredients: s.ingredients,
        garnish: s.garnish,
        preparation: s.preparation,
        glass: s.glass,
        ice: s.ice,
        source: s.source,
        variantOf: s.variantOf,
        or: s.or,
        optional: s.optional,
        draft: s.draft,
      },
      generated: new Intl.DateTimeFormat(lang === "de" ? "de-CH" : "en-GB", { dateStyle: "long" }).format(
        new Date(),
      ),
      chapters,
      glossary: usedTechniques.map((te) => ({
        name: techniqueLabels[te][lang],
        description: techniqueDescriptions[te][lang],
      })),
      index,
      sources,
    };
    const file = join(outDir, `book-data-${lang}${suffix}.json`);
    writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`);
    console.log(`${file}: ${drinks.length} drinks${includeDrafts ? " (incl. drafts)" : ""}`);
  }
}

exportBook(published, "");

const favorites = published.filter((d) => d.favorite);
if (favorites.length > 0) {
  exportBook(favorites, "-favorites", { de: "Die Favoriten", en: "The Favourites" });
} else {
  for (const lang of LANGS) rmSync(join(outDir, `book-data-${lang}-favorites.json`), { force: true });
  console.log("no favorites: favorites book skipped");
}
