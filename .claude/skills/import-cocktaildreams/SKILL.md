---
name: import-cocktaildreams
description: Import a cocktail recipe and its image from cocktaildreams.de (Cocktails & Dreams) into data/recipes. Use when the user gives a cocktaildreams.de URL or drink name, or asks to "import from cocktaildreams".
argument-hint: <drink name | cocktaildreams.de URL>
---

# Import recipe from cocktaildreams.de

Input: a drink name or a recipe URL
(`https://www.cocktaildreams.de/cooldrinks/cocktailrezept.<slug>.<id>.html`).
Scratch dir: the session scratchpad, e.g. `$SCRATCH/cd/`.
Raw images: `temp/cocktaildreams/` (git-ignored, kept for re-cropping).

## 1. Find the recipe page

Given only a name, search the A–Z list (~5,700 entries):

```bash
curl -sfL -A "Mozilla/5.0" https://www.cocktaildreams.de/cocktails/alle-cocktails/ \
  -o "$SCRATCH/cd/list.html"
grep -oiE 'href="/cooldrinks/[^"]*"[^<]*' "$SCRATCH/cd/list.html" | grep -i '<name>'
```

Several hits (e.g. "Sunset in Bora Bora II", "Cosmopolitan (old)") →
show them and ask which one.

## 2. Fetch the recipe

The page carries a schema.org `Recipe` (JSON-LD). Use it, not the HTML:

```bash
curl -sfL -A "Mozilla/5.0" "<URL>" -o "$SCRATCH/cd/<slug>.html"
python3 -I .claude/skills/import-cocktaildreams/extract.py "$SCRATCH/cd/<slug>.html"
```

Prints name, category, description, ingredients, instructions, author
and image URL. Never invent amounts or garnish; the image may show a
garnish the recipe does not list: leave it out.

## 3. Map to the data model

Amounts:

| Site | Recipe |
|---|---|
| `4 cl`, `1,5 cl` | `ml: 40`, `ml: 15` (cl × 10, decimal comma) |
| `1-2 cl` | the lower value, range in a `note` if it matters |
| `Bl` (Barlöffel) | `amount: 1, unit: barspoon` |
| `TL` / `EL` | `teaspoon` / `tablespoon` |
| `dash`, `Spritzer`, `Schuss`, `splash` | `unit: dash` |
| `Stück` | `unit: piece` |
| `Prise` | `unit: pinch` |
| no amount (`Cola`, `Tonic Water`) | `role: top` (filler) |

Ingredients:

- Ids: `ls data/ingredients`; check `aliases`/`brands` too. Usual
  mappings: Rum weiss → `white-rum`, Rum braun → `dark-rum`,
  Rum Overproof → `overproof-rum`, Cointreau/Triple Sec →
  `orange-liqueur`, Maracujanektar → `maracuja-juice`.
- A brand in the original that maps to a generic id → say so in
  `notes` ("Orangenlikör im Original: Cointreau.").
- "Statt X kann auch Y …" → `alternatives: [y]` on that line.
- Missing ingredient → create it from `data/_templates/ingredient.yaml`
  and tell the user.
- Glass: `Longdrinkglas` → `highball`, `Cocktailschale` → `cocktail`,
  `Tumbler` → `rocks`; `ls data/glasses`.
- `ice`: the ice in the glass (`crushed` if filled up with Crushed Ice).
- `type`: `longdrink` for a highball with a filler, else `cocktail`
  (or `shot`/`hot`/`punch` as fitting). Enums: `schemas/recipe.json`.
- Check it doesn't exist already: `ls data/recipes | grep -i <name>`.

## 4. Write `data/recipes/<id>.yaml`

Start from `data/_templates/recipe.yaml`; reference:
`data/recipes/tiefseetaucher.yaml`.

- `id`: kebab-case of the name, file name = id. Drop site numbering
  ("Deep Blue Sea 1" → `deep-blue-sea`) unless it clashes.
- `name`: `{ de, en }`, usually the same (German names stay German).
- `date_added`: today.
- `steps`: split the instructions into short steps, `de` + `en`.
  The site text is German (Germany): rewrite to Swiss conventions,
  `ss` not `ß` (weiss), «Guillemets», "shaken" for durchschütteln,
  "Crushed Ice", "Rahm" for Sahne. Translate to English.
  Tips ("Statt Limetten- …") go to `alternatives`/`notes`, not steps.
- `notes`: author and the gist of the description:
  `Von «<author>» aus der Cocktaildreams-Community: …` /
  `By “<author>” from the Cocktaildreams community: …`
  ("Eigenkreation" / "An original" only if the page says so). Fix the
  site's typos.
- `source: { ref: cocktaildreams, url: <URL> }`.
- No `favorite`, no `status: draft` unless asked.

## 5. Image

The images are AI-generated, 1024×1024, with a "KI" badge bottom right.

```bash
curl -sfL -A "Mozilla/5.0" "<image URL>" -o temp/cocktaildreams/<id>.jpg
magick temp/cocktaildreams/<id>.jpg -crop 768x960+128+0 +repage \
  -quality 90 src/assets/drinks/<id>.jpg
```

1. Read the raw image: is the glass roughly centred?
2. The crop drops the badge (x > ~900). If the glass is off-centre,
   shift the x offset (0–256) and keep the badge out.
3. Read the result: whole glass visible, no badge.
4. Nothing to add to the recipe: the image is found by its file name.

## 6. Validate

```bash
pnpm -s check:data
pnpm -s favorites:form   # the favorites issue form lists every drink
```

`check:data` must print `data ok`. If the user keeps a to-do list (`2import.txt`),
offer to remove the name. Don't commit unless asked.

## Notes

- Image use is not cleared with cocktaildreams.de (the source note
  credits them, see `data/sources/cocktaildreams.yaml`).
- Be gentle with the site: one request at a time, reuse saved pages.
