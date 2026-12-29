import { existsSync, readdirSync, readFileSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { parse } from "yaml";
import type { z } from "zod";
import {
  type Category,
  COLLECTIONS,
  type CollectionName,
  type Glass,
  type Ingredient,
  type Recipe,
  type Source,
  type Tag,
} from "./schemas.ts";

export interface Db {
  root: string;
  categories: Map<string, Category>;
  tags: Map<string, Tag>;
  glasses: Map<string, Glass>;
  sources: Map<string, Source>;
  ingredients: Map<string, Ingredient>;
  recipes: Map<string, Recipe>;
  /** drink id (recipe or variant) → its image file in IMAGE_DIR, named `<id>.<ext>` */
  images: Map<string, string>;
}

export class DataError extends Error {
  constructor(public problems: string[]) {
    super(`Invalid data (${problems.length} problem(s)):\n${problems.map((p) => `  - ${p}`).join("\n")}`);
    this.name = "DataError";
  }
}

export const IMAGE_DIR = "src/assets/drinks";
export const IMAGE_EXTENSIONS = ["jpg", "png"];

/** Image files in IMAGE_DIR by their id (file name without extension). */
function readImages(root: string, problems: string[]): Map<string, string> {
  const dir = join(root, IMAGE_DIR);
  const images = new Map<string, string>();
  if (!existsSync(dir)) return images;
  for (const file of readdirSync(dir).sort()) {
    if (file.startsWith(".")) continue;
    const match = /^(.+)\.([^.]+)$/.exec(file);
    if (!match || !IMAGE_EXTENSIONS.includes(match[2])) {
      problems.push(`${IMAGE_DIR}/${file}: unsupported image type (use ${IMAGE_EXTENSIONS.join(", ")})`);
      continue;
    }
    const id = match[1];
    const other = images.get(id);
    if (other) {
      problems.push(`${IMAGE_DIR}/${file}: "${id}" already has the image ${other}`);
      continue;
    }
    images.set(id, file);
  }
  return images;
}

function readCollection<S extends z.ZodType>(
  root: string,
  name: CollectionName,
  schema: S,
  problems: string[],
): Map<string, z.infer<S>> {
  const dir = join(root, "data", name);
  const result = new Map<string, z.infer<S>>();
  if (!existsSync(dir)) return result;
  for (const file of readdirSync(dir).sort()) {
    if (!/\.ya?ml$/.test(file)) continue;
    const path = join(dir, file);
    const rel = relative(root, path);
    let raw: unknown;
    try {
      raw = parse(readFileSync(path, "utf8"));
    } catch (e) {
      problems.push(`${rel}: YAML syntax: ${(e as Error).message}`);
      continue;
    }
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const where = issue.path.length ? issue.path.join(".") : "(root)";
        problems.push(`${rel}: ${where}: ${issue.message}`);
      }
      continue;
    }
    const entry = parsed.data as z.infer<S> & { id: string };
    const expected = basename(file).replace(/\.ya?ml$/, "");
    if (entry.id !== expected) {
      problems.push(`${rel}: id "${entry.id}" must match the file name "${expected}"`);
    }
    result.set(entry.id, entry);
  }
  return result;
}

/** Load, validate and cross-check everything under `<root>/data`. Throws DataError. */
export function loadDb(root: string): Db {
  const problems: string[] = [];
  const db: Db = {
    root,
    categories: readCollection(root, "categories", COLLECTIONS.categories, problems),
    tags: readCollection(root, "tags", COLLECTIONS.tags, problems),
    glasses: readCollection(root, "glasses", COLLECTIONS.glasses, problems),
    sources: readCollection(root, "sources", COLLECTIONS.sources, problems),
    ingredients: readCollection(root, "ingredients", COLLECTIONS.ingredients, problems),
    recipes: readCollection(root, "recipes", COLLECTIONS.recipes, problems),
    images: readImages(root, problems),
  };
  checkIntegrity(db, problems);
  if (problems.length) throw new DataError(problems);
  return db;
}

function checkIntegrity(db: Db, problems: string[]) {
  const ref = (file: string, what: string, map: Map<string, unknown>, value: string) => {
    if (!map.has(value)) problems.push(`${file}: unknown ${what} "${value}"`);
  };

  // categories: parents exist, no cycles
  for (const c of db.categories.values()) {
    const file = `data/categories/${c.id}.yaml`;
    if (c.parent) ref(file, "parent category", db.categories, c.parent);
    const seen = new Set<string>([c.id]);
    let cur = c.parent ? db.categories.get(c.parent) : undefined;
    while (cur) {
      if (seen.has(cur.id)) {
        problems.push(`${file}: category cycle via "${cur.id}"`);
        break;
      }
      seen.add(cur.id);
      cur = cur.parent ? db.categories.get(cur.parent) : undefined;
    }
  }

  for (const i of db.ingredients.values()) {
    const file = `data/ingredients/${i.id}.yaml`;
    ref(file, "category", db.categories, i.category);
    for (const t of i.tags) ref(file, "tag", db.tags, t);
  }

  const drinkIds = new Set(db.recipes.keys());
  for (const r of db.recipes.values()) {
    const file = `data/recipes/${r.id}.yaml`;
    ref(file, "glass", db.glasses, r.glass);
    if (r.source) ref(file, "source", db.sources, r.source.ref);
    const used = new Set<string>();
    for (const line of [...r.ingredients, ...r.garnish]) {
      ref(file, "ingredient", db.ingredients, line.ingredient);
      for (const a of line.alternatives) ref(file, "ingredient (alternative)", db.ingredients, a);
      used.add(line.ingredient);
    }
    for (const v of r.variants) {
      if (drinkIds.has(v.id)) problems.push(`${file}: variant id "${v.id}" is already used`);
      drinkIds.add(v.id);
      for (const [from, to] of Object.entries(v.replace)) {
        if (!used.has(from)) {
          problems.push(`${file}: variant "${v.id}" replaces "${from}", which the recipe does not use`);
        }
        ref(file, `ingredient (variant "${v.id}")`, db.ingredients, to);
      }
    }
  }

  // every image belongs to a recipe or variant
  for (const [id, img] of db.images) {
    if (!drinkIds.has(id)) problems.push(`${IMAGE_DIR}/${img}: no recipe or variant with id "${id}"`);
  }
}
