# 05 · Drink stories

## Outcome

A reader can finish mixing a drink, read a short story about it and follow
the evidence. A drink without a documented story keeps its current page.

## Behaviour

- On the recipe page, follow the recipe credits and dates with one heading,
  one paragraph in the selected language and the linked sources. Use the
  original titles as link text. Keep the links beside the story.
- Match the exact drink id. Each variant needs its own entry. If there is
  no match, omit the entire section.
- Render plain text and ordinary links at build time. Reading the story
  requires no JavaScript or requests to the cited sites.

## Data and boundaries

`data/stories.yaml` maps a recipe or variant id to `text` (de, en) and a
non-empty list of `sources` (title, HTTPS URL). Reject duplicate or unknown
ids, blank or missing translations and incomplete citations at site build
time. Keep the recipe, its source and image credit, edit date, search index
and printed book independent of the story.

### Editorial review

1. Pick one detail that can be checked. Prefer a contemporary menu, book
   or newspaper. Link directly to the page or entry. For later accounts,
   name the speaker or cite a reference work that identifies its evidence.
2. Check every claim against the cited passage. A printed recipe establishes
   what appeared in print. Attribute memories and house lore, and preserve
   competing accounts where they differ. Drop unsupported claims.
3. Read both versions side by side. Check names, dates, measures and the
   degree of certainty. Distinguish the historical drink from this recipe.
   Before merging, open each link again. If the evidence no longer holds,
   replace the citation or remove the story.

## Acceptance examples

- **Given** the Boulevardier entry, **when** a reader switches from German
  to English, **then** the heading and paragraph change language and both
  pages link to page 80 of the same book.
- **Given** a story only for Wild Horse, **when** a reader opens Wild
  Passion, **then** the variant shows neither the story nor its heading.
- **Given** a story with a missing English text, an unknown id or no
  source, **when** the site builds, **then** validation fails before any
  recipe pages are written.

## Verification

- Run `pnpm check` and `pnpm test`. `tests/stories.test.ts` checks the live
  collection, variant isolation and malformed entries without network access.
- Run `pnpm build:site`. Inspect both languages for Boulevardier and a drink
  without a story. Check the links, heading order and recipe credits on
  narrow and wide screens. Apply the editorial review to each new story.
