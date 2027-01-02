# Cocktail Lounge 17

Our cocktail collection as a bilingual (DE/EN) static website with ingredient
search, plus a printable cocktail book (PDF) in three formats.

- **Data**: YAML files in `data/`, the single source of truth.
- **Site**: [Astro](https://astro.build), deployed to GitHub Pages.
- **Book**: [Typst](https://typst.app), built from the same data.

## Site features

- **Search** – chips for ingredients, categories and tags (AND); filter by
  type, technique and favourites; sort by name or newest.
- **My bar** – tick what you have at home (stored in the browser):
  - _What can I mix?_ – complete drinks first; any alternative counts.
  - _What to buy next_ – the one ingredient that completes the most drinks.

## Development Environment

Everything (Node, pnpm, Typst, pdfcpu, ImageMagick, language servers, git hooks)
comes from [devenv](https://devenv.sh):

```sh
devenv shell        # enter the environment (installs node_modules, git hooks)
devenv up           # run the dev server at http://localhost:4321
devenv test         # all git hooks + data check + type check + unit tests
```

| Command                  | What it does                                      |
| ------------------------ | ------------------------------------------------- |
| `pnpm dev` / `bar-dev`   | Astro dev server                                  |
| `pnpm check:data`        | validate `data/` (schemas, references, images)    |
| `pnpm check`             | data check + `astro check`                        |
| `pnpm test`              | unit tests (vitest)                               |
| `pnpm schemas`           | regenerate `schemas/*.json` (editor autocomplete) |
| `pnpm book` / `bar-book` | build the 6 PDFs into `public/book/`              |
| `pnpm build`             | book + site into `dist/`                          |
| `bar-new <kind> <id>`    | create a data file from `data/_templates/`        |

Set `BOOK_INCLUDE_DRAFTS=1` to include recipes with `status: draft` in the book.

## Data model

```
data/
├─ categories/   what an ingredient IS – a tree (Spirits › Rum › Dark rum)
├─ tags/         what it TASTES of – flat (maracuja, lime, coconut …)
├─ ingredients/  each with one category, tags, aliases, brands
├─ glasses/      name + icon
├─ sources/      attribution (channels, books, people)
└─ recipes/      ingredients by id, amounts in ml, steps in DE + EN
```

- File name = `id` (kebab-case). All text is `{ de: …, en: … }`.
- Amounts: `ml`, `parts` (shooters), or `amount` + `unit` (dash, barspoon, wedge …).
- `alternatives: [bourbon]` – "dark rum **or** bourbon"; search matches either.
- `role: top | float | rinse | rim` – e.g. "top up with soda".
- `variants:` – a named copy with ingredient replacements (Wild Horse → Wild Passion).
- `status: draft` – shown with a badge on the site, left out of the book.
- `favorite: true` – on a recipe or a variant entry (each has its own flag):
  a red heart on the site, the filter _Favourites only_, and the favorites
  binder.
- `date_added: 2026-12-28` – required, when the recipe joined the collection
  (`bar-new` fills in today; variants share it). Shown on the drink page and
  used by the search sort _Newest first_. The last-edit date is not stored: the
  build takes it from git, ignoring commits that only change `favorite`,
  `date_added` or `image:` lines (deploy checks out the full history for this).
- Images: `src/assets/drinks/<id>.jpg` or `.png`, found by file name (no
  field in the recipe; a variant without its own image uses the recipe's),
  credited to the recipe's `source`.

### Drink images

All drink images are **4:5** (at most 800×1000), and the site and book show
them in 4:5 boxes, so nothing is cropped twice. Raw sources stay in `temp/booze/`
(not committed).

1. `scripts/fetch-thumbnails.sh [id …]` – downloads the YouTube thumbnail of
   every recipe whose `source.url` is a video into `temp/booze/thumbs/<id>.jpg`.
   If the title text covers the glass, use a video frame instead:
   `scripts/fetch-frame.sh --sheet <id>` writes a contact sheet of the last
   60 s (labels = seconds before the end); `scripts/fetch-frame.sh <id> <s>`
   saves that frame to `temp/booze/frames/<id>.jpg`. Booze On The Rocks
   videos end with a recipe card that shows the glass free of text.
2. Add a line to the table in `scripts/crop-images.sh`: source (`thumb`,
   `frame` or a screenshot in `temp/booze/`), a 4:5 crop box centred on the glass, and optional
   text masks. Masks are removed by interpolation (`scripts/inpaint.py`,
   OpenCV); keep them right of the glass.
3. `scripts/crop-images.sh --preview [id …]` – writes
   `temp/crop-preview.png`: source with crop box (red) and masks (yellow) next
   to the result. Adjust until it looks right.
4. `scripts/crop-images.sh [id …]` – writes `src/assets/drinks/<id>.jpg`; the
   recipe finds it by its file name.

#### Own photos on a bar background

Our own photos (glass on white or dark paper) are put onto one of the empty bar
backgrounds in `src/assets/backgrounds/bar-<n>.jpg` (cocktaildreams images with
the drink removed by LaMa inpainting), so they match the cocktaildreams look.
Photos go to `temp/` (not committed). Add a line to the table in
`scripts/composite-photo.sh` (crop box around the glass, background, where
the liquid starts and ends, glass width, light: `day` or `warm`), check it with
`scripts/composite-photo.sh --preview [id …]` (`temp/composite-preview.png`),
then run it without `--preview`. Needs nix: the cutout runs `rembg` via
nixomatic. The skill `composite-photo` has the details, including how to
make a new background.

Every data file starts with a `yaml-language-server` modeline pointing to the
generated JSON schema, so any editor with yaml-language-server offers
autocomplete (including all existing ingredient ids) and validation.

### Search

A search chip is an ingredient, a category or a tag. A drink matches when it
contains every chip (AND); categories include their whole subtree, so _Rum_
matches white, dark, spiced … rum. Garnish does not count.

"What can I mix?" shows every drink that uses at least one ingredient ticked
in _My bar_ (stored in the browser): complete drinks first, then by number of
missing ingredients, each with a note on what is missing. For a required
ingredient, any alternative suffices.

## Book formats

| File                                                   | Format                         |
| ------------------------------------------------------ | ------------------------------ |
| `cocktail-book-<lang>-a5.pdf`                          | A5, one recipe per page        |
| `cocktail-book-<lang>-a4.pdf`                          | A4, two recipes per page       |
| `cocktail-book-<lang>-a5-binder.pdf`                   | A5 binder pages, imposed on A4 |
| `cocktail-book-<lang>-a5-binder-rotated.pdf`           | same, back sides turned 180°   |
| `cocktail-book-<lang>-a5-binder-favorites.pdf`         | A5 binder, favorites only      |
| `cocktail-book-<lang>-a5-binder-favorites-rotated.pdf` | same, back sides turned 180°   |

The favorites binder holds the drinks marked `favorite: true`; without any,
it is not built.

**Binder**: print duplex, _flip on short edge_ (the sheet turns over
left/right), at 100 % (no scaling). Printers that only offer "double-sided"
usually flip on the long edge and print the back upside down: use the
`-rotated` PDF for them. Print one sheet (pages 1–2) first to check. Each A4 sheet holds four consecutive pages
(front 4 | 1, back 2 | 3). Cut each sheet in half and put the right
half on top of the left half; keep the sheets in order. Clip or punch on the
wide (inner) margin (30 mm).

## Deployment

Pushing to `main` runs `.github/workflows/deploy.yml`: `devenv test`, then
`pnpm build`, then deploys `dist/` to GitHub Pages (enable _Settings → Pages →
Source: GitHub Actions_ once). Tagging `v*` also attaches the PDFs to a release.

### Favorites without coding

_New issue → Favoriten ändern_ lists every drink (♥ = favorite now). Pick
drinks and Ja/Nein; `.github/workflows/favorites.yml` sets the flags, runs the
data check and tests, opens a pull request (`Closes #<issue>`) and comments the
link on the issue. Merging it deploys as usual. Only the owner and
collaborators can trigger it (the repo is public).

The form is generated from the data: after adding or renaming a drink run
`pnpm favorites:form` (a test and the pre-commit hook fail otherwise). From the command line:
`pnpm favorites:set <true|false> <id...>`.

One-time setup: add the person as collaborator, create the label `favorites`
and allow _Settings → Actions → General → Allow GitHub Actions to create and
approve pull requests_.

## Credits

Recipes and images marked with _Booze On The Rocks_ are used with the kind
permission of [Booze On The Rocks](https://www.youtube.com/@BoozeOnTheRocks).
