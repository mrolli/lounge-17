// Validate data/ (schemas + references). Exit code 1 on problems.
import { DataError, loadDb } from "../src/lib/load.ts";
import { expandDrinks } from "../src/lib/resolve.ts";

try {
  const db = loadDb(process.cwd());
  const drinks = expandDrinks(db);
  const drafts = [...db.recipes.values()].filter((r) => r.status === "draft").length;
  console.log(
    `data ok: ${db.recipes.size} recipes (${drinks.length} drinks incl. variants, ${drafts} draft), ` +
      `${db.ingredients.size} ingredients, ${db.categories.size} categories, ${db.tags.size} tags, ` +
      `${db.glasses.size} glasses, ${db.sources.size} sources`,
  );
} catch (e) {
  if (e instanceof DataError) {
    console.error(e.message);
    process.exit(1);
  }
  throw e;
}
