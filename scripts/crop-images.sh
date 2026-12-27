#!/usr/bin/env bash
# Crop the drink photos (4:5) out of YouTube thumbnails or recipe-card
# screenshots, optionally removing overlay text by inpainting first.
#
# Usage: scripts/crop-images.sh [--preview] [recipe-id ...]
#   default    write src/assets/drinks/<recipe-id>.jpg (at most 800x1000)
#   --preview  write temp/crop-preview.png only: source with crop box (red)
#              and text masks (yellow), next to the result
#
# Sources, under RAW (default temp/booze, not committed):
#   thumb        $RAW/thumbs/<recipe-id>.jpg  (scripts/fetch-thumbnails.sh)
#   frame        $RAW/frames/<recipe-id>.jpg  (scripts/fetch-frame.sh, 1920x1012)
#   <file>       $RAW/<file>                  (screenshot; ../cocktaildreams/… for
#                cocktaildreams.de photos, 1024x1024 with a badge bottom right)
# Masks: see scripts/inpaint.py (WxH+X+Y = white text, rect:WxH+X+Y = all).
set -euo pipefail

# recipe-id                 source          crop (4:5)        text masks
table=$(
  cat <<'TABLE'
amaretto-limoncello-sour    IMG_8034.jpeg   800x1000+0+90
bloodsport                  ../cocktaildreams/bloodsport.jpg  768x960+128+0
bonsai-margarita            thumb           480x600+140+96    150x720+556+0
bora-bora                   ../cocktaildreams/bora-bora.jpg  768x960+128+0
boulevardier                frame           760x950+100+30
caribbean-dream             ../cocktaildreams/caribbean-dream.jpg  768x960+128+0
caribbean-splashdown        thumb           448x560+174+78    110x720+584+0
caribbean-sunset            IMG_7667.jpeg   800x1000+0+110
cinnamon-campfire           thumb           480x600+148+62    140x720+575+0
cosmopolitan                ../cocktaildreams/cosmopolitan.jpg  768x960+128+0
creamy-fruit                ../cocktaildreams/creamy-fruit.jpg  768x960+128+0
dark-and-stormy             thumb           512x640+766+30
double-diamond              IMG_7830.jpeg   800x1000+0+110
edding-2000                 ../cocktaildreams/edding-2000.jpg  768x960+128+0
el-ponche-maguey            ../cocktaildreams/el-ponche-maguey.jpg  768x960+128+0
frostbite                   thumb           456x570+52+126    120x720+485+0
george-collins              ../cocktaildreams/george-collins.jpg  768x960+128+0
greek-honey                 thumb           512x640+159+56    120x720+636+0
green-goblin                ../cocktaildreams/green-goblin.jpg  768x960+128+0
hakuna-matata               frame           760x950+18+43
havana-zombie               thumb           536x670+102+26    250x720+485+0
hawaii-five-o               frame           800x1000+96+6
jack-frost                  frame           800x1000+171+6
jamaican-ginger-beer        frame           800x1000+107+6
jamaican-me-crazy           thumb           464x580+130+116   rect:110x150+568+190
kentucky-buck               IMG_7382.jpeg   800x1000+0+125
killer-cocktail             frame           800x1000+36+6
ladykiller                  ../cocktaildreams/ladykiller.jpg  768x960+128+0
mai-tai                     thumb           560x700+712+16
melon-punch                 ../cocktaildreams/melon-punch.jpg  768x960+128+0
mermaid-water               thumb           512x640+132+56    170x720+555+0
midori-splice               thumb           512x640+159+56    140x720+612+0
mudslide                    frame           800x1000+124+6
neptunes-garden             thumb           464x580+143+110   135x720+556+0
paralyzer                   thumb           560x700+712+10    200x120+700+290
peach-princess              thumb           432x540+184+156   120x720+580+0
pirate-punch                thumb           384x480+443+216
planters-punch              thumb           512x640+0+22
psychedelic-frog            thumb           536x670+57+26     150x720+536+0
ranglum                     ../cocktaildreams/ranglum.jpg  768x960+128+0
red-orchid                  ../cocktaildreams/red-orchid.jpg  768x960+128+0
rum-runner                  thumb           568x710+708+5
san-francisco               ../cocktaildreams/san-francisco.jpg  768x960+128+0
sex-in-the-jungle           thumb           536x670+157+26    165x720+615+0
sex-on-the-beach            frame           736x920+20+10     60x150+605+250 rect:140x160+665+245
sex-on-the-brain            thumb           536x670+27+26     115x720+536+0
teufelchens-engelchen-killer  ../cocktaildreams/teufelchens-engelchen-killer.jpg  768x960+128+0
the-rock                    ../cocktaildreams/the-rock.jpg  768x960+128+0
thorny-cactus               ../cocktaildreams/thorny-cactus.jpg  768x960+128+0
toreador-classic            ../cocktaildreams/toreador-classic.jpg  768x960+128+0
touch-down                  ../cocktaildreams/touch-down.jpg  768x960+128+0
vanilla-surprise            ../cocktaildreams/vanilla-surprise.jpg  768x960+128+0
velvet-cream                ../cocktaildreams/velvet-cream.jpg  768x960+128+0
yellow-bird                 frame           800x1000+70+6
TABLE
)

preview=false
if [ "${1:-}" = "--preview" ]; then
  preview=true
  shift
fi
only=" $* "

out="${OUT:-src/assets/drinks}"
raw="${RAW:-temp/booze}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
here="$(dirname "$0")"
rows=()

while read -r id source geometry masks; do
  [ -z "$id" ] && continue
  [ "$only" != "  " ] && [[ "$only" != *" $id "* ]] && continue

  case "$source" in
    thumb) src="$raw/thumbs/$id.jpg" ;;
    frame) src="$raw/frames/$id.jpg" ;;
    *) src="$raw/$source" ;;
  esac
  [ -f "$src" ] || {
    echo "missing source for $id: $src" >&2
    exit 1
  }

  # crop must be 4:5 (±1 %)
  read -r w h x y < <(sed -E 's/^([0-9]+)x([0-9]+)\+([0-9]+)\+([0-9]+)$/\1 \2 \3 \4/' <<<"$geometry")
  if ((w * 5 * 100 < h * 4 * 99 || w * 5 * 100 > h * 4 * 101)); then
    echo "$id: crop $geometry is not 4:5" >&2
    exit 1
  fi

  input="$src"
  if [ -n "${masks:-}" ]; then
    # shellcheck disable=SC2086 # masks is a space-separated list
    python3 "$here/inpaint.py" "$src" "$work/$id-clean.png" --mask-out "$work/$id-mask.png" $masks
    input="$work/$id-clean.png"
  fi

  if $preview; then
    magick "$input" -crop "$geometry" +repage -resize x400 "$work/$id-result.png"
    if [ -n "${masks:-}" ]; then
      magick "$src" \( "$work/$id-mask.png" -colorspace sRGB -fill yellow -opaque white -transparent black \) -composite "$work/$id-src.png"
    else
      cp "$src" "$work/$id-src.png"
    fi
    magick "$work/$id-src.png" -fill none -stroke red -strokewidth 6 \
      -draw "rectangle $x,$y $((x + w - 1)),$((y + h - 1))" -resize x400 "$work/$id-src.png"
    magick "$work/$id-src.png" "$work/$id-result.png" -background white -splice 10x0 +append \
      -gravity north -splice 0x30 -pointsize 22 -annotate +0+4 "$id ($source)" "$work/$id-row.png"
    rows+=("$work/$id-row.png")
  else
    magick "$input" -crop "$geometry" +repage -resize '800x1000>' -strip -quality 82 "$out/$id.jpg"
    echo "$out/$id.jpg"
  fi
done <<<"$table"

if $preview; then
  magick montage "${rows[@]}" -tile 2x -geometry +8+8 -background white temp/crop-preview.png
  echo "temp/crop-preview.png"
fi
