---
name: import-booze
description: Import a cocktail recipe and its image from a Booze On The Rocks YouTube video into data/recipes. Use when the user gives a Booze On The Rocks video URL or asks to "import from Booze".
argument-hint: <youtube-url>
---

# Import recipe from Booze On The Rocks

Input: a YouTube URL (`https://www.youtube.com/watch?v=<VIDEO_ID>`).
Scratch dir: the session scratchpad, e.g. `$SCRATCH/booze/`.

## 1. Fetch the recipe

Web fetch only returns YouTube's page shell. Use `yt-dlp`:

```bash
yt-dlp --skip-download \
  --print "%(title)s|%(channel)s|%(upload_date)s" \
  --print description "<URL>"
```

- Check channel is `Booze On The Rocks`.
- The recipe block sits near the end of the description: name in caps,
  `1 oz | 30 ml …` lines, then a numbered `Method`.
- Use the **ml** values. Never invent amounts or garnish.

## 2. Map to the data model

- Ingredient ids: `ls data/ingredients`. Reuse existing ids (e.g. `cream`
  for heavy cream, `coffee-liqueur`). If one is missing, create it from
  `data/_templates/ingredient.yaml` and say so.
- Glass ids: `ls data/glasses` (rocks, highball, cocktail, …).
- Enums (`type`, `technique`, `ice`, `unit`, `role`) live in
  `schemas/recipe.json`. "Top with …" → `role: top`.
- Check it doesn't exist already: `ls data/recipes | grep -i <name>`.

## 3. Write `data/recipes/<id>.yaml`

Start from `data/_templates/recipe.yaml`, using
`data/recipes/colorado-bulldog.yaml` as the reference:

- `id`: kebab-case of the name; file name = id.
- `name`: `{ de, en }` (usually the same).
- `date_added`: today (YYYY-MM-DD).
- `steps`: one entry per method step, `de` + `en`.
  German follows Swiss conventions: `ss` not `ß`, «Guillemets», "Rahm" for
  cream, "Tumbler" for rocks glass, "Longdrinkglas" for highball.
- `notes` (optional): a one-line description, only if the video gives one.
- `source: { ref: booze-on-the-rocks, url: <URL> }`.
- No `favorite`, no `status: draft` unless asked.

## 4. Image from the thumbnail

The max-res thumbnail is a clean hero shot of the drink:

```bash
curl -sfo "$SCRATCH/booze/thumb.jpg" \
  https://i.ytimg.com/vi/<VIDEO_ID>/maxresdefault.jpg
```

1. Read the thumbnail and find the glass bounding box and the title text.
2. Crop a **4:5 portrait** around the glass, **excluding the title text**,
   and resize it to 480×600:

   ```bash
   magick thumb.jpg -crop <W>x<H>+<X>+<Y> +repage -resize 480x600 \
     -quality 90 src/assets/drinks/<id>.jpg
   ```

   (H = W × 1.25. For a 1280×720 thumbnail, H ≤ ~530 once the text is
   cut off.)
3. Read the result and check: whole glass visible, no text, centred.
   Re-crop if not.
4. Nothing to add to the recipe: the image is found by its file name
   `<id>.jpg`.

If no maxres thumbnail exists (404), ask the user for a timecode of the
recipe card; don't download the video unasked.

## 5. Validate

```bash
pnpm -s check:data
pnpm -s favorites:form   # the favorites issue form lists every drink
```

`check:data` must print `data ok`. Don't commit unless asked.

## Notes

- Image use is pending permission from the creator (see the memory note
  `virtual-bar-image-permission`).
