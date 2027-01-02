import { parse } from "yaml";
import { z } from "zod";
import type { Drink } from "./resolve.ts";
import { id, text } from "./schemas.ts";

const source = z.strictObject({
  title: z.string().trim().min(1),
  url: z.url({ protocol: /^https$/, hostname: z.regexes.domain }).startsWith("https://"),
});

const story = z.strictObject({
  text: text.refine(
    ({ de, en }) => de.trim() !== "" && en.trim() !== "",
    "both translations must contain text",
  ),
  sources: z.array(source).min(1),
});
export type Story = z.infer<typeof story>;

/** Resolve by the drink's own id, even when it shares a recipe with another drink. */
export function readStories(yaml: string, drinks: readonly Pick<Drink, "id">[]) {
  const entries = z.record(id, story).parse(parse(yaml));
  const stories = new Map(Object.entries(entries));
  const ids = new Set(drinks.map((d) => d.id));
  for (const key of stories.keys()) {
    if (!ids.has(key)) throw new Error(`data/stories.yaml: unknown drink "${key}"`);
  }
  return (drink: Pick<Drink, "id">) => stories.get(drink.id);
}
