#!/usr/bin/env bash
# One-off: crop the drink photo (left side) out of the recipe-card screenshots.
# Usage: scripts/crop-images.sh [source-dir]   (default: temp/)
# Output: src/assets/drinks/<recipe-id>.jpg, portrait, about 2:3 (shown with object-fit: cover).
set -euo pipefail

src="${1:-temp}"
out="src/assets/drinks"
mkdir -p "$out"

# file            recipe-id                 crop geometry (WxH+X+Y)
table=$(cat <<'TABLE'
IMG_7377.jpeg   havana-zombie             720x1080+0+0
IMG_7378.jpeg   greek-honey               720x1080+0+0
IMG_7379.jpeg   caribbean-splashdown      720x1080+0+0
IMG_7380.jpeg   midori-splice             720x1080+0+0
IMG_7381.jpeg   cinnamon-campfire         720x1080+0+0
IMG_7382.jpeg   kentucky-buck             720x1080+0+0
IMG_7486.jpeg   sex-in-the-jungle         720x1080+0+0
IMG_7492.jpeg   peach-princess            720x1080+0+0
IMG_7516.jpeg   neptunes-garden           720x1080+0+0
IMG_7521.jpeg   jamaican-me-crazy         800x1080+0+0
IMG_7578.jpeg   sex-on-the-brain          720x1080+0+0
IMG_7642.jpeg   bonsai-margarita          720x1080+0+0
IMG_7643.jpeg   psychedelic-frog          720x1080+0+0
IMG_7666.jpeg   mermaid-water             720x1080+0+0
IMG_7667.jpeg   caribbean-sunset          720x1080+0+0
IMG_7830.jpeg   double-diamond            720x1080+0+0
IMG_8034.jpeg   amaretto-limoncello-sour  780x1080+0+0
TABLE
)

while read -r file id geometry; do
  [ -z "$file" ] && continue
  magick "$src/$file" -crop "$geometry" +repage -resize 800x1200\> -strip -quality 82 "$out/$id.jpg"
  echo "$out/$id.jpg"
done <<<"$table"
