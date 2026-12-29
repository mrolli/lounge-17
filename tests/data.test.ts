import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DataError, loadDb } from "../src/lib/load.ts";
import {
  canMix,
  categoryDescendants,
  drinkKeys,
  expandDrinks,
  formatMl,
  formatQuantity,
  matchesAll,
  requiredGroups,
  scaleLine,
} from "../src/lib/resolve.ts";
import { buildSearchIndex } from "../src/lib/search-index.ts";

const root = process.cwd();
const db = loadDb(root);
const drinks = expandDrinks(db);
const search = (...query: string[]) =>
  drinks
    .filter((d) => matchesAll(drinkKeys(db, d), query))
    .map((d) => d.id)
    .sort();

describe("images", () => {
  const image = (id: string) => drinks.find((d) => d.id === id)?.image;

  it("finds a drink's image by its id", () => {
    expect(image("mai-tai")).toBe("mai-tai.jpg");
    expect(image("wild-horse")).toBeUndefined();
  });

  describe("of variants", () => {
    let tmp: string | undefined;
    afterEach(() => {
      if (tmp) rmSync(tmp, { recursive: true, force: true });
    });

    /** Images of wild-horse and its variant wild-passion after adding the given files. */
    const withImages = (...files: string[]) => {
      tmp = mkdtempSync(join(tmpdir(), "cocktail-lounge-17-"));
      cpSync(join(root, "data"), join(tmp, "data"), { recursive: true });
      cpSync(join(root, "src/assets/drinks"), join(tmp, "src/assets/drinks"), { recursive: true });
      for (const file of files) {
        cpSync(join(root, "src/assets/drinks/mai-tai.jpg"), join(tmp, "src/assets/drinks", file));
      }
      const all = expandDrinks(loadDb(tmp));
      return ["wild-horse", "wild-passion"].map((id) => all.find((d) => d.id === id)?.image);
    };

    it("falls back to the recipe's image", () => {
      expect(withImages("wild-horse.jpg")).toEqual(["wild-horse.jpg", "wild-horse.jpg"]);
    });

    it("prefers the variant's own image", () => {
      expect(withImages("wild-horse.jpg", "wild-passion.png")).toEqual([
        "wild-horse.jpg",
        "wild-passion.png",
      ]);
    });
  });
});

describe("category tree", () => {
  it("expands a category to its subtree", () => {
    const rum = categoryDescendants(db, "rum");
    expect(rum).toContain("dark-rum");
    expect(rum).toContain("white-rum");
    expect(rum).not.toContain("vodka");
    expect(categoryDescendants(db, "spirit")).toContain("bourbon");
  });
});

describe("ingredient search", () => {
  it("rum + maracuja finds the Wild Passion variant but no vodka drink", () => {
    const hits = search("c:rum", "t:maracuja");
    expect(hits).toContain("wild-passion");
    expect(hits).not.toContain("blue-daddy");
    expect(hits).not.toContain("wild-horse");
  });

  it("bourbon + maracuja finds Wild Horse", () => {
    expect(search("c:bourbon", "t:maracuja")).toEqual(["wild-horse"]);
  });

  it("alternatives count: bourbon finds the Amaretto Limoncello Sour", () => {
    expect(search("c:bourbon")).toContain("amaretto-limoncello-sour");
    expect(search("c:rum")).toContain("amaretto-limoncello-sour");
  });

  it("whiskey includes bourbon and flavoured whiskey", () => {
    const hits = search("c:whiskey");
    expect(hits).toContain("kentucky-buck");
    expect(hits).toContain("cinnamon-campfire");
  });

  it("garnish does not count as an ingredient", () => {
    // Wild Horse is garnished with overproof rum but contains no rum itself
    expect(search("c:overproof-rum")).not.toContain("wild-horse");
  });
});

describe("what can I mix?", () => {
  it("needs every required ingredient, any alternative suffices", () => {
    const sour = drinks.find((d) => d.id === "amaretto-limoncello-sour");
    if (!sour) throw new Error("missing recipe");
    const groups = requiredGroups(sour);
    const base = ["amaretto", "limoncello", "lemon-juice", "egg-white", "angostura"];
    expect(canMix(groups, new Set([...base, "bourbon"]))).toBe(true);
    expect(canMix(groups, new Set([...base, "dark-rum"]))).toBe(true);
    expect(canMix(groups, new Set(base))).toBe(false);
  });
});

describe("formatting", () => {
  it("shows ml or cl, with oz in English", () => {
    expect(formatMl(45, "de")).toBe("45 ml");
    expect(formatMl(45, "de", "cl")).toBe("4.5 cl");
    expect(formatMl(45, "en")).toBe("45 ml · 1½ oz");
    expect(formatMl(22.5, "en", "cl")).toBe("2.25 cl · ¾ oz");
  });

  it("formats parts and units with plurals", () => {
    const line = { ingredient: "x", alternatives: [], optional: false };
    expect(formatQuantity({ ...line, parts: 1 }, "de")).toBe("1 Teil");
    expect(formatQuantity({ ...line, amount: 2, unit: "dash" }, "en")).toBe("2 dashes");
    expect(formatQuantity({ ...line, amount: 0.5, unit: "piece" }, "de")).toBe("½");
  });

  it("scales ml and amounts for several drinks, but not parts", () => {
    const line = { ingredient: "x", alternatives: [], optional: false };
    expect(scaleLine({ ...line, ml: 22.5 }, 3).ml).toBe(67.5);
    expect(scaleLine({ ...line, amount: 1, unit: "slice" }, 3).amount).toBe(3);
    expect(scaleLine({ ...line, parts: 2 }, 3).parts).toBe(2);
  });
});

describe("search index", () => {
  it("contains every drink and offers rum as a category term", () => {
    const index = buildSearchIndex(db, drinks);
    expect(index.drinks).toHaveLength(drinks.length);
    expect(index.drinks.find((d) => d.id === "wild-passion")?.added).toBe(
      db.recipes.get("wild-horse")?.date_added,
    );
    const rum = index.terms.find((t) => t.key === "c:rum");
    expect(rum?.count).toBeGreaterThan(5);
    expect(index.terms.find((t) => t.key === "t:maracuja")?.aliases).toContain("Passionsfrucht");
  });
});

describe("favorites", () => {
  let tmp: string | undefined;
  afterEach(() => {
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  });

  /**
   * Favorite drinks of a data copy with every favorite mark removed, then
   * wild-horse.yaml changed from `from` to `to`.
   */
  const favorites = (from: string, to: string): string[] => {
    tmp = mkdtempSync(join(tmpdir(), "cocktail-lounge-17-"));
    cpSync(join(root, "data"), join(tmp, "data"), { recursive: true });
    cpSync(join(root, "src/assets/drinks"), join(tmp, "src/assets/drinks"), { recursive: true });
    const recipes = join(tmp, "data/recipes");
    for (const file of readdirSync(recipes)) {
      const path = join(recipes, file);
      writeFileSync(path, readFileSync(path, "utf8").replace(/^ *favorite: true\n/gm, ""));
    }
    const path = join(recipes, "wild-horse.yaml");
    writeFileSync(path, readFileSync(path, "utf8").replace(from, to));
    return expandDrinks(loadDb(tmp))
      .filter((d) => d.favorite)
      .map((d) => d.id);
  };

  it("marks a recipe without its variants", () => {
    expect(favorites("id: wild-horse\n", "id: wild-horse\nfavorite: true\n")).toEqual(["wild-horse"]);
  });

  it("marks a variant on its own", () => {
    expect(favorites("  - id: wild-passion\n", "  - id: wild-passion\n    favorite: true\n")).toEqual([
      "wild-passion",
    ]);
  });
});

describe("integrity checks", () => {
  let tmp: string | undefined;
  afterEach(() => {
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  });

  const broken = (mutate: (dir: string) => void): string[] => {
    tmp = mkdtempSync(join(tmpdir(), "cocktail-lounge-17-"));
    cpSync(join(root, "data"), join(tmp, "data"), { recursive: true });
    cpSync(join(root, "src/assets/drinks"), join(tmp, "src/assets/drinks"), { recursive: true });
    mutate(tmp);
    try {
      loadDb(tmp);
    } catch (e) {
      if (e instanceof DataError) return e.problems;
      throw e;
    }
    return [];
  };
  const edit = (dir: string, file: string, from: string | RegExp, to: string) => {
    const path = join(dir, "data", file);
    writeFileSync(path, readFileSync(path, "utf8").replace(from, to));
  };

  it("reports an unknown ingredient", () => {
    const problems = broken((d) => edit(d, "recipes/b52.yaml", "grand-marnier", "grand-marmalade"));
    expect(problems.join("\n")).toMatch(/b52\.yaml: unknown ingredient "grand-marmalade"/);
  });

  it("reports a missing translation", () => {
    const problems = broken((d) => edit(d, "recipes/b52.yaml", "en: B-52 }", "}"));
    expect(problems.join("\n")).toMatch(/b52\.yaml: name\.en/);
  });

  it("requires a valid date_added", () => {
    const missing = broken((d) => edit(d, "recipes/b52.yaml", /^date_added: .*\n/m, ""));
    expect(missing.join("\n")).toMatch(/b52\.yaml: date_added/);
    const invalid = broken((d) =>
      edit(d, "recipes/b52.yaml", "date_added: 2026-12-26", "date_added: 2026-13-40"),
    );
    expect(invalid.join("\n")).toMatch(/b52\.yaml: date_added: not a valid date/);
  });

  const image = (dir: string, file: string) =>
    cpSync(join(dir, "src/assets/drinks/mai-tai.jpg"), join(dir, "src/assets/drinks", file));

  it("reports an image without a recipe", () => {
    const problems = broken((d) => image(d, "mai-thai.jpg"));
    expect(problems.join("\n")).toMatch(/mai-thai\.jpg: no recipe or variant with id "mai-thai"/);
  });

  it("reports two images for one drink", () => {
    const problems = broken((d) => image(d, "mai-tai.png"));
    expect(problems.join("\n")).toMatch(/mai-tai\.png: "mai-tai" already has the image mai-tai\.jpg/);
  });

  it("reports an unsupported image type", () => {
    const problems = broken((d) => image(d, "mai-tai.webp"));
    expect(problems.join("\n")).toMatch(/mai-tai\.webp: unsupported image type/);
  });

  it("reports a category cycle", () => {
    const problems = broken((d) =>
      edit(d, "categories/spirit.yaml", "id: spirit", "id: spirit\nparent: dark-rum"),
    );
    expect(problems.join("\n")).toMatch(/category cycle/);
  });

  it("reports a variant replacing an unused ingredient", () => {
    const problems = broken((d) =>
      edit(d, "recipes/wild-horse.yaml", "{ bourbon: dark-rum }", "{ gin: dark-rum }"),
    );
    expect(problems.join("\n")).toMatch(/replaces "gin"/);
  });
});
