// Generate JSON schemas (schemas/*.json) from the zod schemas for editor autocomplete.
// Reference fields get an enum of the currently existing ids.
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { COLLECTIONS, type CollectionName } from "../src/lib/schemas.ts";

const root = process.cwd();
const ids = (dir: CollectionName) =>
  readdirSync(join(root, "data", dir))
    .filter((f) => /\.ya?ml$/.test(f))
    .map((f) => f.replace(/\.ya?ml$/, ""))
    .sort();

const enums: Record<string, string[]> = {
  ingredient: ids("ingredients"),
  category: ids("categories"),
  parent: ids("categories"),
  glass: ids("glasses"),
  tags: ids("tags"),
  ref: ids("sources"),
  alternatives: ids("ingredients"),
  image: readdirSync(join(root, "src/assets/drinks")).sort(),
};

type Json = Record<string, unknown>;

/** Walk the schema and add `enum` to properties that hold references. */
function inject(node: unknown): void {
  if (Array.isArray(node)) {
    for (const item of node) inject(item);
    return;
  }
  if (!node || typeof node !== "object") return;
  const obj = node as Json;
  const props = obj.properties as Record<string, Json> | undefined;
  if (props) {
    for (const [name, prop] of Object.entries(props)) {
      const values = enums[name];
      if (values && prop.type === "string") prop.enum = values;
      if (values && prop.type === "array" && prop.items && (prop.items as Json).type === "string") {
        (prop.items as Json).enum = values;
      }
      // variant.replace: keys and values are ingredient ids
      if (name === "replace" && prop.type === "object") {
        prop.propertyNames = { enum: enums.ingredient };
        prop.additionalProperties = { type: "string", enum: enums.ingredient };
      }
    }
  }
  for (const value of Object.values(obj)) inject(value);
}

const names: Record<CollectionName, string> = {
  categories: "category",
  tags: "tag",
  glasses: "glass",
  sources: "source",
  ingredients: "ingredient",
  recipes: "recipe",
};

mkdirSync(join(root, "schemas"), { recursive: true });
for (const [collection, schema] of Object.entries(COLLECTIONS) as [CollectionName, z.ZodType][]) {
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as Json;
  inject(json);
  json.title = `Cocktail Lounge 17 ${names[collection]}`;
  writeFileSync(join(root, "schemas", `${names[collection]}.json`), `${JSON.stringify(json, null, 2)}\n`);
}
console.log(`schemas written: ${Object.values(names).join(", ")}`);
