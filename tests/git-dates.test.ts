import { describe, expect, it } from "vitest";
import { lastModified, parseGitLog } from "../src/lib/git-dates.ts";

/** One commit of `git log -p -U0 --format=@@@%cs` output; files map to changed lines. */
const commit = (date: string, files: Record<string, string[]>) =>
  [
    `@@@${date}`,
    "",
    ...Object.entries(files).flatMap(([id, lines]) => [
      `diff --git a/data/recipes/${id}.yaml b/data/recipes/${id}.yaml`,
      "index 1111111..2222222 100644",
      `--- a/data/recipes/${id}.yaml`,
      `+++ b/data/recipes/${id}.yaml`,
      "@@ -3,0 +4 @@ name: { de: X, en: X }",
      ...lines,
    ]),
  ].join("\n");

describe("parseGitLog", () => {
  it("takes the newest commit that edits a recipe", () => {
    const log = [
      commit("2026-12-28", { "big-bang": ["+favorite: true"] }),
      commit("2026-12-27", {
        "big-bang": ["-glass: rocks", "+glass: shot"],
        b52: ["+date_added: 2026-12-26"],
      }),
      commit("2026-12-26", { b52: ["+id: b52", "+name: { de: B52, en: B-52 }"] }),
    ].join("\n");
    expect(Object.fromEntries(parseGitLog(log))).toEqual({ "big-bang": "2026-12-27", b52: "2026-12-26" });
  });

  it("skips favorite and date_added changes, also of variants", () => {
    const log = [
      commit("2026-12-28", { "wild-horse": ["-    favorite: true", "+date_added: 2026-12-27"] }),
      commit("2026-12-27", { "wild-horse": ["+    favorite: true", "+    replace: { bourbon: dark-rum }"] }),
    ].join("\n");
    expect(parseGitLog(log).get("wild-horse")).toBe("2026-12-27");
  });

  it("skips image lines, also of variants", () => {
    const log = [
      commit("2026-12-29", { "mai-tai": ["-image: mai-tai.jpg", "-    image: mai-tai-2.jpg"] }),
      commit("2026-12-27", { "mai-tai": ["-glass: rocks", "+glass: highball"] }),
    ].join("\n");
    expect(parseGitLog(log).get("mai-tai")).toBe("2026-12-27");
  });

  it("knows nothing about recipes only ever favorited", () => {
    expect(parseGitLog(commit("2026-12-28", { b52: ["+favorite: true"] })).has("b52")).toBe(false);
  });
});

describe("lastModified", () => {
  it("returns a date for every recipe in this repository", () => {
    const dates = lastModified(process.cwd());
    expect(dates.size).toBeGreaterThan(0);
    for (const d of dates.values()) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("is empty without git", () => {
    expect(lastModified("/").size).toBe(0);
  });
});
