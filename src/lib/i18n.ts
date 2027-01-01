import type { DrinkType, Ice, Lang, Role, Technique, Text, Unit } from "./schemas.ts";

export const t = (value: Text, lang: Lang): string => value[lang];

/** YYYY-MM-DD as 28.12.2026 (de-CH) or 28 Dec 2026 (en) */
export const formatDate = (iso: string, lang: Lang): string =>
  new Intl.DateTimeFormat(lang === "de" ? "de-CH" : "en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(`${iso}T00:00:00Z`),
  );

type Plural = { one: string; other: string };
type Labels<K extends string, V = string> = Record<K, Record<Lang, V>>;

export const typeLabels: Labels<DrinkType, Plural> = {
  cocktail: { de: { one: "Cocktail", other: "Cocktails" }, en: { one: "Cocktail", other: "Cocktails" } },
  longdrink: {
    de: { one: "Longdrink", other: "Longdrinks" },
    en: { one: "Long drink", other: "Long drinks" },
  },
  mocktail: { de: { one: "Mocktail", other: "Mocktails" }, en: { one: "Mocktail", other: "Mocktails" } },
  shooter: { de: { one: "Shooter", other: "Shooters" }, en: { one: "Shooter", other: "Shooters" } },
  shot: { de: { one: "Shot", other: "Shots" }, en: { one: "Shot", other: "Shots" } },
  punch: { de: { one: "Bowle", other: "Bowlen" }, en: { one: "Punch", other: "Punches" } },
  hot: { de: { one: "Heissgetränk", other: "Heissgetränke" }, en: { one: "Hot drink", other: "Hot drinks" } },
};

export const techniqueLabels: Labels<Technique> = {
  shaken: { de: "geschüttelt", en: "shaken" },
  stirred: { de: "gerührt", en: "stirred" },
  built: { de: "im Glas gebaut", en: "built" },
  layered: { de: "geschichtet", en: "layered" },
  blended: { de: "gemixt (Blender)", en: "blended" },
  muddled: { de: "gestampft", en: "muddled" },
  thrown: { de: "geworfen", en: "thrown" },
};

export const techniqueDescriptions: Labels<Technique> = {
  shaken: {
    de: "Zutaten mit reichlich Eis 10–15 Sekunden kräftig im Shaker schütteln, dann abseihen.",
    en: "Shake the ingredients hard with plenty of ice for 10–15 seconds, then strain.",
  },
  stirred: {
    de: "Zutaten im Rührglas mit Eis ruhig rühren, bis sie gekühlt und leicht verdünnt sind.",
    en: "Stir the ingredients gently with ice in a mixing glass until chilled and slightly diluted.",
  },
  built: {
    de: "Zutaten direkt im Servierglas über Eis eingiessen.",
    en: "Pour the ingredients directly into the serving glass over ice.",
  },
  layered: {
    de: "Zutaten nach Dichte (schwerste zuerst) langsam über einen Barlöffel ins Glas giessen.",
    en: "Pour the ingredients slowly over the back of a bar spoon, densest first.",
  },
  blended: {
    de: "Zutaten mit Eis im Blender pürieren.",
    en: "Blend the ingredients with ice.",
  },
  muddled: {
    de: "Früchte oder Kräuter im Glas oder Shaker mit dem Stössel andrücken.",
    en: "Press fruit or herbs with a muddler in the glass or shaker.",
  },
  thrown: {
    de: "Den Drink mehrmals in hohem Bogen zwischen zwei Gefässen hin- und hergiessen.",
    en: "Pour the drink back and forth between two vessels from a height.",
  },
};

export const iceLabels: Labels<Ice> = {
  none: { de: "ohne Eis", en: "no ice" },
  cubes: { de: "Eiswürfel", en: "ice cubes" },
  crushed: { de: "Crushed Ice", en: "crushed ice" },
  block: { de: "grosser Eiswürfel", en: "large ice cube" },
};

export const unitLabels: Labels<Unit, Plural> = {
  dash: { de: { one: "Dash", other: "Dashes" }, en: { one: "dash", other: "dashes" } },
  barspoon: { de: { one: "Barlöffel", other: "Barlöffel" }, en: { one: "bar spoon", other: "bar spoons" } },
  teaspoon: { de: { one: "TL", other: "TL" }, en: { one: "tsp", other: "tsp" } },
  tablespoon: { de: { one: "EL", other: "EL" }, en: { one: "tbsp", other: "tbsp" } },
  piece: { de: { one: "", other: "" }, en: { one: "", other: "" } },
  wedge: { de: { one: "Schnitz", other: "Schnitze" }, en: { one: "wedge", other: "wedges" } },
  slice: { de: { one: "Scheibe", other: "Scheiben" }, en: { one: "slice", other: "slices" } },
  wheel: { de: { one: "Rad", other: "Räder" }, en: { one: "wheel", other: "wheels" } },
  twist: { de: { one: "Zeste", other: "Zesten" }, en: { one: "twist", other: "twists" } },
  leaf: { de: { one: "Blatt", other: "Blätter" }, en: { one: "leaf", other: "leaves" } },
  sprig: { de: { one: "Zweig", other: "Zweige" }, en: { one: "sprig", other: "sprigs" } },
  pinch: { de: { one: "Prise", other: "Prisen" }, en: { one: "pinch", other: "pinches" } },
  scoop: { de: { one: "Kugel", other: "Kugeln" }, en: { one: "scoop", other: "scoops" } },
};

export const roleLabels: Labels<Role> = {
  top: { de: "auffüllen", en: "top up" },
  float: { de: "floaten", en: "float" },
  rinse: { de: "Glas ausspülen", en: "rinse" },
  rim: { de: "Rand", en: "rim" },
};

export const partLabels: Record<Lang, Plural> = {
  de: { one: "Teil", other: "Teile" },
  en: { one: "part", other: "parts" },
};

export const ui = {
  de: {
    siteTitle: "Cocktail Lounge 17",
    tagline: "Unsere Cocktail-Sammlung",
    search: "Suche",
    searchPlaceholder: "Zutat, Spirituose, Geschmack … (z. B. Rum, Maracuja)",
    filterType: "Art",
    filterTechnique: "Zubereitung",
    all: "Alle",
    results: (n: number) => (n === 1 ? "1 Drink" : `${n} Drinks`),
    noResults: "Keine Drinks gefunden.",
    mixMode: "Was kann ich mixen?",
    mixModeHint:
      "Wähle die Zutaten, die du zu Hause hast. Angezeigt werden alle Drinks mit mindestens einer davon: zuerst die, die du komplett mixen kannst, dann nach Anzahl fehlender Zutaten.",
    mixCount: (ready: number, almost: number) => `${ready} komplett mixbar · ${almost} mit fehlenden Zutaten`,
    missing: "Es fehlt",
    ready: "Alles da",
    extraDrinks: (n: number) => (n === 1 ? "1 Drink mehr" : `${n} Drinks mehr`),
    buyTip: "Einkaufstipp",
    noGain: "Eine weitere Zutat allein reicht für keinen zusätzlichen Drink.",
    myBar: "Meine Bar",
    clear: "Zurücksetzen",
    ingredients: "Zutaten",
    garnish: "Deko",
    preparation: "Zubereitung",
    glass: "Glas",
    ice: "Eis",
    notes: "Notizen",
    source: "Quelle",
    image: "Bild",
    variants: "Varianten",
    variantOf: "Variante von",
    or: "oder",
    optional: "optional",
    draft: "Entwurf",
    draftHint: "Dieses Rezept ist noch nicht überprüft.",
    types: "Arten",
    allIngredients: "Alle Zutaten",
    usedIn: "Verwendet in",
    sources: "Quellen",
    book: "Buch (PDF)",
    bookIntro: "Die ganze Sammlung als druckbares Cocktailbuch.",
    bookFormats: {
      a5: "A5, ein Rezept pro Seite",
      a4: "A4, zwei Rezepte pro Seite",
      "a5-binder":
        "A5-Ordner: auf A4 doppelseitig drucken (Wenden an der kurzen Kante), halbieren, stapeln, lochen",
      "a5-binder-rotated":
        "A5-Ordner, Rückseiten gedreht: für Drucker, die nur «doppelseitig» kennen und die Rückseite auf den Kopf stellen",
      "a5-binder-favorites": "A5-Ordner, nur Favoriten (Wenden an der kurzen Kante)",
      "a5-binder-favorites-rotated": "A5-Ordner, nur Favoriten, Rückseiten gedreht",
    },
    home: "Start",
    language: "Sprache",
    sourceCode: "Quellcode auf GitHub",
    dateAdded: "Hinzugefügt",
    dateModified: "Geändert",
    sortBy: "Sortierung",
    sortName: "Alphabetisch",
    sortNew: "Neueste zuerst",
    darkMode: "Dunkles Design",
    volumeCl: "Mengen in cl",
    favorite: "Favorit",
    favoritesOnly: "Nur Favoriten",
    drinkCount: "Anzahl Drinks",
    fewer: "Ein Drink weniger",
    more: "Ein Drink mehr",
    brands: "z. B.",
    recipes: (n: number) => (n === 1 ? "1 Rezept" : `${n} Rezepte`),
  },
  en: {
    siteTitle: "Cocktail Lounge 17",
    tagline: "Our cocktail collection",
    search: "Search",
    searchPlaceholder: "Ingredient, spirit, flavour … (e.g. rum, passion fruit)",
    filterType: "Type",
    filterTechnique: "Technique",
    all: "All",
    results: (n: number) => (n === 1 ? "1 drink" : `${n} drinks`),
    noResults: "No drinks found.",
    mixMode: "What can I mix?",
    mixModeHint:
      "Pick the ingredients you have at home. All drinks using at least one of them are shown: those you can make completely first, then by number of missing ingredients.",
    mixCount: (ready: number, almost: number) => `${ready} ready to mix · ${almost} with missing ingredients`,
    missing: "Missing",
    ready: "All there",
    extraDrinks: (n: number) => (n === 1 ? "1 more drink" : `${n} more drinks`),
    buyTip: "What to buy next",
    noGain: "No single ingredient adds another drink.",
    myBar: "My bar",
    clear: "Reset",
    ingredients: "Ingredients",
    garnish: "Garnish",
    preparation: "Preparation",
    glass: "Glass",
    ice: "Ice",
    notes: "Notes",
    source: "Source",
    image: "Image",
    variants: "Variants",
    variantOf: "Variant of",
    or: "or",
    optional: "optional",
    draft: "Draft",
    draftHint: "This recipe has not been reviewed yet.",
    types: "Types",
    allIngredients: "All ingredients",
    usedIn: "Used in",
    sources: "Sources",
    book: "Book (PDF)",
    bookIntro: "The whole collection as a printable cocktail book.",
    bookFormats: {
      a5: "A5, one recipe per page",
      a4: "A4, two recipes per page",
      "a5-binder": "A5 binder: print on A4 duplex (flip on short edge), cut in half, stack, punch",
      "a5-binder-rotated":
        "A5 binder, backs rotated: for printers that only offer “double-sided” and print the back upside down",
      "a5-binder-favorites": "A5 binder, favourites only (flip on short edge)",
      "a5-binder-favorites-rotated": "A5 binder, favourites only, backs rotated",
    },
    home: "Home",
    language: "Language",
    sourceCode: "Source code on GitHub",
    dateAdded: "Added",
    dateModified: "Last edited",
    sortBy: "Sort",
    sortName: "Alphabetical",
    sortNew: "Newest first",
    darkMode: "Dark mode",
    volumeCl: "Amounts in cl",
    favorite: "Favourite",
    favoritesOnly: "Favourites only",
    drinkCount: "Number of drinks",
    fewer: "One drink fewer",
    more: "One drink more",
    brands: "e.g.",
    recipes: (n: number) => (n === 1 ? "1 recipe" : `${n} recipes`),
  },
} as const;

export type Ui = (typeof ui)[Lang];
