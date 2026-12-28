import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  applyFavorites,
  ISSUE_FORM_PATH,
  issueForm,
  parseIssue,
  setFavoriteText,
} from "../src/lib/favorites.ts";
import { loadDb } from "../src/lib/load.ts";
import { expandDrinks } from "../src/lib/resolve.ts";

const root = process.cwd();

const recipe = `# comment
id: wild-horse
name: { de: Wild Horse, en: Wild Horse }
type: shortdrink
variants:
  - id: wild-passion
    name: { de: Wild Passion, en: Wild Passion }
    replace: { bourbon: dark-rum }
  - id: wild-thing
    name: { de: Wild Thing, en: Wild Thing }
    favorite: true
source:
  ref: youtube
`;

describe("setFavoriteText", () => {
  it("marks and unmarks a recipe right after its name", () => {
    const marked = setFavoriteText(recipe, true);
    expect(marked).toBe(recipe.replace("Horse }\n", "Horse }\nfavorite: true\n"));
    expect(setFavoriteText(marked, false)).toBe(recipe);
    expect(setFavoriteText(marked, true)).toBe(marked);
  });

  it("marks and unmarks only the given variant", () => {
    const marked = setFavoriteText(recipe, true, "wild-passion");
    expect(marked).toBe(recipe.replace("Passion }\n", "Passion }\n    favorite: true\n"));
    expect(setFavoriteText(marked, false, "wild-passion")).toBe(recipe);
    expect(setFavoriteText(recipe, false, "wild-thing")).toBe(recipe.replace("    favorite: true\n", ""));
  });

  it("leaves variants alone when marking the recipe", () => {
    expect(setFavoriteText(recipe, false)).toBe(recipe);
  });
});

describe("parseIssue", () => {
  const body = (drinks: string, choice: string) => `### Drinks\n\n${drinks}\n\n### Favorit\n\n${choice}\n`;

  it("reads ids and the choice", () => {
    expect(
      parseIssue(
        body(
          "♥ Big Bang (big-bang), Wild Passion – Variante von Wild Horse (wild-passion)",
          "Nein, Favorit entfernen",
        ),
      ),
    ).toEqual({ ids: ["big-bang", "wild-passion"], favorite: false });
    expect(parseIssue(body("Boulevardier (boulevardier)", "Ja, als Favorit markieren"))).toEqual({
      ids: ["boulevardier"],
      favorite: true,
    });
  });

  it("rejects empty or unknown input", () => {
    expect(() => parseIssue(body("_No response_", "Ja, als Favorit markieren"))).toThrow("Keine Drinks");
    expect(() => parseIssue(body("B52 (b52)", "Vielleicht"))).toThrow("Unbekannte Auswahl");
    expect(() => parseIssue("hello")).toThrow("fehlt");
  });
});

describe("issue form", () => {
  it("is in sync with the data (run `pnpm favorites:form`)", () => {
    expect(
      readFileSync(join(root, ISSUE_FORM_PATH), "utf8"),
      `${ISSUE_FORM_PATH} is out of date: run \`pnpm favorites:form\``,
    ).toBe(issueForm(loadDb(root)));
  });

  it("lists every drink, ids parse back", () => {
    const drinks = expandDrinks(loadDb(root));
    const options = issueForm(loadDb(root))
      .split("\n")
      .filter((l) => l.startsWith('        - "') && l.endsWith(')"'))
      .map((l) => JSON.parse(l.slice(10)) as string);
    expect(options).toHaveLength(drinks.length);
    for (const o of options) expect(o).not.toContain(",");
    const parsed = parseIssue(
      `### Drinks\n\n${options.join(", ")}\n\n### Favorit\n\nJa, als Favorit markieren`,
    );
    expect(parsed.ids.sort()).toEqual(drinks.map((d) => d.id).sort());
  });
});

describe("applyFavorites", () => {
  let tmp: string | undefined;
  afterEach(() => {
    if (tmp) rmSync(tmp, { recursive: true, force: true });
  });

  const copy = () => {
    tmp = mkdtempSync(join(tmpdir(), "cocktail-lounge-17-"));
    cpSync(join(root, "data"), join(tmp, "data"), { recursive: true });
    cpSync(join(root, "src/assets/drinks"), join(tmp, "src/assets/drinks"), { recursive: true });
    mkdirSync(join(tmp, ".github/ISSUE_TEMPLATE"), { recursive: true });
    return tmp;
  };
  const flags = (dir: string) => new Map(expandDrinks(loadDb(dir)).map((d) => [d.id, d.favorite]));

  it("toggles recipes and variants, returns only changed drinks", () => {
    const dir = copy();
    const before = flags(dir);
    const ids = ["wild-horse", "wild-passion", "boulevardier"];
    const changed = applyFavorites(dir, ids, false).map((d) => d.id);
    expect(changed.sort()).toEqual(ids.filter((id) => before.get(id)).sort());
    const after = flags(dir);
    for (const id of ids) expect(after.get(id)).toBe(false);
    for (const [id, f] of before) if (!ids.includes(id)) expect(after.get(id)).toBe(f);
    applyFavorites(dir, ids, true);
    for (const id of ids) expect(flags(dir).get(id)).toBe(true);
    expect(readFileSync(join(dir, ISSUE_FORM_PATH), "utf8")).toContain("♥ Boulevardier (boulevardier)");
  });

  it("rejects unknown ids without touching anything", () => {
    const dir = copy();
    expect(() => applyFavorites(dir, ["big-bang", "nope"], false)).toThrow("nope");
    expect(readFileSync(join(dir, "data/recipes/big-bang.yaml"), "utf8")).toBe(
      readFileSync(join(root, "data/recipes/big-bang.yaml"), "utf8"),
    );
  });
});
