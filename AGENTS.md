# AGENTS.md

Cocktail Lounge 17: our cocktail collection as a bilingual (DE/EN) Astro site
with ingredient search, plus a Typst cocktail book (PDF). `README.md` has the
full details; this file holds what an agent needs to work here.

## Environment

- Everything comes from devenv (`devenv.nix`): Node, pnpm, Typst,
  ImageMagick, git hooks (run by `prek`). Add tools there, not to the
  system; no editor-specific config.
- Missing one-off tools: nixomatic (see the `nixomatic` skill).

| Command | Use |
| --- | --- |
| `pnpm check:data` | validate `data/` (schemas, references, images) |
| `pnpm test` | unit tests (vitest) |
| `pnpm check` | data check + `astro check` |
| `pnpm schemas` | regenerate `schemas/*.json` |
| `pnpm favorites:form` | regenerate `.github/ISSUE_TEMPLATE/favorites.yml` |
| `pnpm book` / `pnpm build` | PDFs / book + site |
| `devenv test` | all hooks + checks + tests (what CI runs) |

## Layout

- `data/` – YAML, the single source of truth: `recipes/`, `ingredients/`,
  `categories/` (tree), `tags/`, `glasses/`, `sources/`, `_templates/`.
- `src/lib/` – `schemas.ts` (zod, the data model), `load.ts` (loading +
  integrity checks), `resolve.ts` (recipes + variants → drinks),
  `git-dates.ts` (last-edit dates from git).
- `src/assets/drinks/` – drink images; `src/assets/backgrounds/` – bar
  backgrounds for own photos.
- `book/` – Typst sources; `scripts/` – data, image and book scripts.
- `temp/` – raw images and photos, git-ignored; keep raw sources here.

## Data rules

- File name = `id`, kebab-case. All text is `{ de: …, en: … }`, both required.
- Start new files from `data/_templates/` (`bar-new <kind> <id>`).
- German is **Swiss**: `ss` not `ß`, «Guillemets», "Rahm" (cream),
  "Tumbler" (rocks glass), "Longdrinkglas" (highball), "shaken".
- Amounts in `ml`; otherwise `amount` + `unit` (`dash`, `barspoon`, …).
  Enums (`type`, `technique`, `ice`, `unit`, `role`) are in
  `src/lib/schemas.ts`. Never invent amounts or garnish.
- Reuse ingredient ids (check `aliases`/`brands`); create a new ingredient
  only if none fits, and say so.
- `date_added` = the day the recipe is added. The last-edit date comes from
  git; commits that only touch `favorite`, `date_added` or `image:` lines
  don't count.
- Don't set `favorite` or `status: draft` unless asked.
- Every recipe needs a `source` (`data/sources/`); credit authors in `notes`.

## Images

- A drink's image is `src/assets/drinks/<id>.jpg` or `.png`, found by file
  name; recipes have no `image:` field. A variant without its own image uses
  the recipe's. `check:data` fails on other types, two images for one id, or
  an image without a matching recipe or variant.
- Always 4:5 portrait, glass centred, no text or badges.
- Read the result image before calling it done.

## Generated files

Never edit by hand; regenerate and commit them with the change. The git hooks
fail when they are stale:

- `schemas/*.json` ← `pnpm schemas` (after changing `src/lib/schemas.ts` or
  adding data ids)
- `.github/ISSUE_TEMPLATE/favorites.yml` ← `pnpm favorites:form` (after
  adding or renaming a drink)

## Skills

- `import-booze` – recipe + image from a Booze On The Rocks video.
- `import-cocktaildreams` – recipe + image from cocktaildreams.de.
- `composite-photo` – our own drink photos onto a bar background.

## Done means

1. `pnpm check:data` prints `data ok`.
2. `pnpm test` passes (`astro check` runs on pre-push).
3. README and skills updated if a rule or process changed.
4. A new site feature adds one line to README's *Site features* list, under
   its area. No separate spec files (`specs/`).

## Git

- Commit or push only when asked. Conventional commits:
  `feat`, `fix`, `chore`, `refactor`, `test`, `ci`, optional scope
  (`recipes`, `site`, `book`). Recipe imports: `chore: import the recipe for …`.
