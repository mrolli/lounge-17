import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { stringify } from "yaml";
import { loadDb } from "../src/lib/load.ts";
import { expandDrinks } from "../src/lib/resolve.ts";
import { readStories } from "../src/lib/stories.ts";

const drinks = expandDrinks(loadDb(process.cwd()));
const sample = {
  text: { de: "Eine Geschichte.", en: "A story." },
  sources: [{ title: "Bar book", url: "https://example.org/book/12" }],
};

describe("drink stories", () => {
  it("checks the collection and keeps the same evidence for both languages", () => {
    const storyFor = readStories(readFileSync("data/stories.yaml", "utf8"), drinks);
    const story = storyFor({ id: "boulevardier" });
    expect(story?.text.de).toContain("Seite 80");
    expect(story?.text.en).toContain("page 80");
    expect(story?.sources[0].url).toMatch(/1927-Barflies-and-Cocktails\/80\/$/);
  });

  it("never passes a recipe's story on to its variants", () => {
    const storyFor = readStories(stringify({ "wild-horse": sample }), drinks);
    expect(storyFor({ id: "wild-horse" })).toEqual(sample);
    expect(storyFor({ id: "wild-passion" })).toBeUndefined();
  });

  it("accepts a story specific to a variant", () => {
    const storyFor = readStories(stringify({ "wild-passion": sample }), drinks);
    expect(storyFor({ id: "wild-passion" })).toEqual(sample);
    expect(storyFor({ id: "wild-horse" })).toBeUndefined();
  });

  it("reports an unknown drink id", () => {
    expect(() => readStories(stringify({ unknown: sample }), drinks)).toThrow(/unknown drink "unknown"/);
  });

  it("rejects duplicate entries instead of overwriting a story", () => {
    const row = stringify({ "mai-tai": sample });
    expect(() => readStories(row + row, drinks)).toThrow(/unique/);
  });

  it.each([
    ["missing English", { text: { de: "Text" } }],
    ["blank German", { text: { de: "  ", en: "Text" } }],
    ["no citations", { sources: [] }],
    ["no title", { sources: [{ url: "https://example.org/book" }] }],
    ["blank title", { sources: [{ title: " ", url: "https://example.org/book" }] }],
    ["no URL", { sources: [{ title: "Book" }] }],
    ["relative URL", { sources: [{ title: "Book", url: "/book" }] }],
    ["plain HTTP", { sources: [{ title: "Book", url: "http://example.org" }] }],
    ["script URL", { sources: [{ title: "Book", url: "javascript:void(0)" }] }],
  ])("rejects a story with %s", (_, change) => {
    const yaml = stringify({ "mai-tai": { ...sample, ...change } });
    expect(() => readStories(yaml, drinks)).toThrow();
  });
});
