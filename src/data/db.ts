// Loaded once per build; every page shares the same validated data.
import type { ImageMetadata } from "astro";
import { lastModified } from "../lib/git-dates.ts";
import { loadDb } from "../lib/load.ts";
import { byName, type Drink, expandDrinks } from "../lib/resolve.ts";
import { LANGS, type Lang } from "../lib/schemas.ts";

export const db = loadDb(process.cwd());
export const drinks = expandDrinks(db);
export const drinkById = new Map(drinks.map((d) => [d.id, d]));
const modified = lastModified(process.cwd());
/** last edit of the drink's recipe from git; date added when not in git (yet) */
export const dateModified = (d: Drink): string => modified.get(d.recipe.id) ?? d.dateAdded;
export const sortedDrinks = (lang: Lang) => [...drinks].sort(byName(lang));

const images = import.meta.glob<{ default: ImageMetadata }>("/src/assets/drinks/*.{jpg,jpeg,png,webp}", {
  eager: true,
});
export const drinkImage = (file: string | undefined): ImageMetadata | undefined =>
  file ? images[`/src/assets/drinks/${file}`]?.default : undefined;

const glassSvgs = import.meta.glob<string>("/src/assets/glasses/*.svg", {
  eager: true,
  query: "?raw",
  import: "default",
});
export const glassSvg = (icon: string): string => glassSvgs[`/src/assets/glasses/${icon}.svg`] ?? "";

export const langPaths = () => LANGS.map((lang) => ({ params: { lang } }));

/** Prefix a site-relative path with the configured base. */
export const url = (path: string): string => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const clean = path.replace(/^\//, "");
  return `${base}/${clean}`;
};
