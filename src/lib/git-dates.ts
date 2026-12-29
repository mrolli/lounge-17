// Last edit of each recipe, from git history.
import { execFileSync } from "node:child_process";

const DATE_MARK = "@@@";
/** changes that do not count as editing the recipe */
const IGNORED = /^[+-]\s*(favorite|date_added|image):/;

/**
 * Recipe id → date (YYYY-MM-DD) of the newest commit that changed the recipe,
 * from `git log -p -U0 --no-renames --format=@@@%cs -- data/recipes` output.
 * Commits that only touch `favorite`, `date_added` or `image` lines are skipped
 * (images are found by file name, `image:` lines are legacy).
 */
export function parseGitLog(log: string): Map<string, string> {
  const result = new Map<string, string>();
  let date = "";
  let file: string | undefined;
  let relevant = false;
  const flush = () => {
    if (file && relevant && !result.has(file)) result.set(file, date);
    file = undefined;
    relevant = false;
  };
  for (const line of log.split("\n")) {
    if (line.startsWith(DATE_MARK)) {
      flush();
      date = line.slice(DATE_MARK.length).trim();
    } else if (line.startsWith("diff --git ")) {
      flush();
      file = /\/data\/recipes\/([^/]+)\.ya?ml$/.exec(line)?.[1];
    } else if (line.startsWith("+++ ") || line.startsWith("--- ")) {
      // file header, not content
    } else if (file && /^[+-]/.test(line) && !IGNORED.test(line)) {
      relevant = true;
    } else if (file && line.startsWith("deleted file mode")) {
      // a deleted recipe is gone, its history does not matter
      file = undefined;
    }
  }
  flush();
  return result;
}

/** Last-edit dates of all recipes under `root`; empty when git is unavailable. */
export function lastModified(root: string): Map<string, string> {
  try {
    const log = execFileSync(
      "git",
      ["log", "-p", "-U0", "--no-renames", "--no-color", `--format=${DATE_MARK}%cs`, "--", "data/recipes"],
      { cwd: root, encoding: "utf8", maxBuffer: 256 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] },
    );
    return parseGitLog(log);
  } catch {
    return new Map();
  }
}
