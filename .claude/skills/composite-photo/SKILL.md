---
name: composite-photo
description: Turn our own drink photos (glass on white or dark paper) into 4:5 drink images on a dark bar background, and make new empty bar backgrounds from cocktaildreams images. Use when the user has new drink photos, asks to "put the drink on a bar background", to composite, or to create more background templates.
argument-hint: [recipe-id ...]
---

# Own drink photos on a bar background

Script: `scripts/composite-photo.sh` (table-driven like `scripts/crop-images.sh`).
Backgrounds: `src/assets/backgrounds/bar-<n>.jpg`, 768×960, not loaded by the site.
Photos: directly in `temp/` (`temp/<IMG>.jpeg`), cutouts cached in `temp/cutouts/<id>.png`
(all git-ignored). Scratch work: the session scratchpad.

## 1. Map photos to recipes

- Read every photo; match by glass, layers, colours and garnish against the
  recipes without an image (no `src/assets/drinks/<id>.jpg`).
- Ask the user when two recipes fit (e.g. orange and foamy: big-bang or melon-ball?).
- Photos live directly in `temp/`; `ls temp/` first, the user moves them
  around. Don't copy them into subfolders.

## 2. Add table rows

`recipe-id  photo  crop  bg  top  bottom  width  foot  light`

- **crop**: box around the glass in *photo* pixels, with ~10 % margin, not 4:5.
  The Read tool shows a downscaled image: multiply by the factor it reports.
  First guesses tend to be too tight: check with `--preview`.
- **bg**: rotate over `bar-1..n` so neighbouring drinks differ.
- **top / bottom**: where the liquid starts/ends in % of the *cut-out* glass
  height (look at the green-backed cutout in the preview). Above `top` and
  below `bottom` only edges stay, so the white paper seen through empty glass
  disappears. Full to the rim or garnish on top (whipped cream) → `top 0`.
- **width**: glass width in the 768×960 result. One value per glass type
  (egg-shaped shot glass: 380); tall glasses need less, so the glass and any
  garnish fit below the top edge.
- **foot**: 900–915 puts the foot on the counter of all current backgrounds.
- **light**: `day` (daylight, white paper: strong warm grade) or `warm` (warm
  light, dark matte paper: light grade only, the colours are already right).
  Highball on `warm`: width 310.

## 3. Preview, tune, write

```bash
scripts/composite-photo.sh --preview <id> ...   # temp/composite-preview.png
scripts/composite-photo.sh <id> ...             # src/assets/drinks/<id>.jpg
pnpm -s check:data
```

Read the preview and every result: no white blotches in the empty glass,
the whole glass visible, the foot on the counter, no hands. After changing a
crop, delete `temp/cutouts/<id>.png` (otherwise the old cutout is reused).

## Making a new background

1. Choose a cocktaildreams image (`src/assets/drinks/<id>.jpg`, 768×960)
   with a visible counter and few props. Leafy garnish or huge glasses fill
   badly.
2. Draw a 100 px grid on it, read it, and write a polygon around glass,
   stem, foot and garnish. Dilate it (`-morphology Dilate Disk:14`), overlay
   it in red, and check it.
3. Inpaint with LaMa (CPU, ~8 s per image, model ~200 MB on first run).
   Image and mask need the same base name:

   ```bash
   nix --extra-experimental-features 'nix-command flakes' develop \
     'https://nixomatic.com/?p=uv' --accept-flake-config --command -- \
     env -u PYTHONPATH uvx --python 3.11 --with 'numpy<2' --with 'torch==2.4.1' \
     iopaint run --model=lama --device=cpu --image=img --mask=mask --output=out
   ```

4. Read the result: no ghost of the glass, no smears. Save it as
   `src/assets/backgrounds/bar-<next>.jpg` (`-quality 92`).

## Pitfalls (learned the hard way)

- `env -u PYTHONPATH` is required: the user's nix python leaks into uvx →
  `numpy._core._multiarray_umath` errors. `numpy<2` too.
- iopaint with a current torch fails with `torch.jit has no attribute load` →
  pin `torch==2.4.1`.
- rembg fails on iPhone JPEGs with big EXIF ("Decompressed data too large") →
  `-strip` before the cutout (the script does).
- rembg leaves the glass body semi-transparent → the script makes the eroded
  silhouette opaque.
- Colour-based "paper" masks (bright + unsaturated) leave blotches → the
  geometric top/bottom zones work.
- Dark liqueurs photographed in daylight are neutral grey (RGB ≈ 48,46,47),
  not brown. The warm grade helps only partly; better light while shooting
  fixes it (see the memory note on photo shoots).
