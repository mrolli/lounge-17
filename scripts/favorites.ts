// Favorites from the GitHub issue form.
//   pnpm favorites:form                 regenerate .github/ISSUE_TEMPLATE/favorites.yml
//   pnpm favorites:set <true|false> <id...>
//   pnpm favorites:issue                apply the issue body in $ISSUE_BODY; writes
//                                       commit message and PR body to the files in
//                                       $COMMIT_MSG_FILE and $PR_BODY_FILE
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { applyFavorites, ISSUE_FORM_PATH, issueForm, parseIssue } from "../src/lib/favorites.ts";
import { loadDb } from "../src/lib/load.ts";
import type { Drink } from "../src/lib/resolve.ts";

const root = process.cwd();
const [command, ...args] = process.argv.slice(2);

const report = (changed: Drink[], favorite: boolean) =>
  changed.length
    ? `${favorite ? "Favorit" : "Kein Favorit mehr"}: ${changed.map((d) => d.name.de).join(", ")}`
    : "Nichts zu ändern";

try {
  if (command === "form") {
    writeFileSync(join(root, ISSUE_FORM_PATH), issueForm(loadDb(root)));
    console.log(`wrote ${ISSUE_FORM_PATH}`);
  } else if (command === "set" && (args[0] === "true" || args[0] === "false") && args.length > 1) {
    const favorite = args[0] === "true";
    console.log(report(applyFavorites(root, args.slice(1), favorite), favorite));
  } else if (command === "issue") {
    const { ids, favorite } = parseIssue(process.env.ISSUE_BODY ?? "");
    const changed = applyFavorites(root, ids, favorite);
    const issue = process.env.ISSUE_NUMBER;
    // e.g. "chore: mark big bang, wild passion as favorites"
    const names = changed.map((d) => d.name.de.toLowerCase()).join(", ");
    const what = changed.length > 1 ? "favorites" : "favorite";
    console.log(report(changed, favorite));
    if (process.env.COMMIT_MSG_FILE) {
      writeFileSync(
        process.env.COMMIT_MSG_FILE,
        `chore: ${favorite ? "mark" : "unmark"} ${names} as ${what}\n`,
      );
    }
    if (process.env.PR_BODY_FILE) {
      const list = changed.map((d) => `- ${d.name.de}`).join("\n");
      writeFileSync(
        process.env.PR_BODY_FILE,
        `${favorite ? "Als Favorit markiert" : "Favorit entfernt"}:\n\n${list}\n\nCloses #${issue}\n`,
      );
    }
  } else {
    console.error("usage: favorites.ts form | set <true|false> <id...> | issue");
    process.exit(2);
  }
} catch (e) {
  console.error((e as Error).message);
  process.exit(1);
}
