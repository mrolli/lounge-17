#!/usr/bin/env bash
# Put our own drink photos (glass on white or dark paper) onto a bar background from
# src/assets/backgrounds/, so they match the dark, warm cocktaildreams look.
#
# Usage: scripts/composite-photo.sh [--preview] [recipe-id ...]
#   default    write src/assets/drinks/<recipe-id>.jpg (768x960)
#   --preview  write temp/composite-preview.png only: crop box (red) on the
#              photo, the cutout and the result, one row per drink
#
# Per drink:
#   1. crop the glass out of the photo ($RAW/<photo>, default temp)
#   2. cut it out with rembg (isnet-general-use), cached in $RAW/cutouts/<id>.png;
#      delete the cache file after changing the crop
#   3. make the body opaque (rembg leaves the glass semi-transparent), the
#      empty glass above the liquid and the clear base below it see-through,
#      keeping only edges (rim, highlights)
#   4. grade warm, place it on the background with a shadow and a faint
#      reflection
#
# Columns: crop = any box around the glass in photo pixels, with some margin
#          (not 4:5); top/bottom = where the liquid starts and ends, in % of
#          the cut-out glass height (top 0 = full to the rim or a garnish on
#          top; bottom 100 = no clear base); width = glass width in the 768x960
#          result (380 for the egg-shaped shot glass; keep one value per glass
#          type so sizes stay consistent); foot = y of the glass foot (900-915
#          puts it on the counter of every background); light = how the
#          photo was shot: day (daylight, white paper -> strong warm grade) or
#          warm (warm light, dark matte paper -> only a light grade).
# Needs nix (rembg runs via nixomatic + uvx, model ~180 MB on first run).
set -euo pipefail

# recipe-id          photo          crop                 bg  top bottom width foot light
table=$(
  cat <<'TABLE'
b52                  IMG_9831.jpeg  2800x3500+1290+700   1   17  91     380   915  day
beam-me-up-scotty    IMG_9833.jpeg  1883x2116+1548+1393  2   16  95     380   905  day
big-bang             IMG_9835.jpeg  1652x2115+2012+1342  3   3   94     380   905  day
grasshopper-shot     IMG_9837.jpeg  1256x1602+1456+910   4   17  95     380   905  day
superman             IMG_9838.jpeg  1565x1947+1420+528   5   30  92     380   900  day
orgasm               IMG_9840.jpeg  1832x2632+1703+774   6   0   95     380   910  day
blue-daddy           IMG_9848.jpeg  1858x3612+1290+1290  3   0   100     310   905  warm
TABLE
)

preview=false
if [ "${1:-}" = "--preview" ]; then
  preview=true
  shift
fi
only=" $* "

out="${OUT:-src/assets/drinks}"
raw="${RAW:-temp}"
bgdir="src/assets/backgrounds"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p "$raw/cutouts"
rows=()

rembg() {
  # PYTHONPATH from a nix python env breaks numpy inside uvx
  nix --extra-experimental-features 'nix-command flakes' \
    develop 'https://nixomatic.com/?p=uv' --accept-flake-config --command -- \
    env -u PYTHONPATH uvx --python 3.11 --with 'numpy<2' --from 'rembg[cpu,cli]' \
    rembg i -m isnet-general-use "$1" "$2" 2>&1 | grep -vE '%\|' || true
  [ -f "$2" ] || { echo "rembg failed for $1" >&2; exit 1; }
}

composite() { # cutout background result top bottom width foot light
  local cut=$1 bg=$2 res=$3 top=$4 bot=$5 width=$6 foot=$7 light=$8 cx=384 t="$work/c"
  rm -rf "$t" && mkdir "$t"

  # trim to the glass (alpha > 40 %) and scale
  local bb
  bb=$(magick "$cut" -alpha extract -threshold 40% -format %@ info:)
  magick "$cut" -crop "$bb" +repage -resize "${width}x" "$t/g0.png"

  # rembg keeps some dark paper along the outline (under a wider rim): near
  # the edge, dark unsaturated pixels become transparent
  magick "$t/g0.png" -alpha extract -threshold 30% \
    \( +clone -morphology Erode Disk:8 \) -compose minus_src -composite "$t/rim.png"
  magick "$t/g0.png" -alpha off -colorspace HSL -channel G,B -separate +channel \
    -fx "u[0] < 0.35 && u[1] < 0.16 ? 1 : 0" "$t/rim.png" -compose multiply -composite \
    -morphology Dilate Disk:1 -negate "$t/keep.png"
  magick "$t/g0.png" \( +clone -alpha extract "$t/keep.png" -compose multiply -composite \) \
    -alpha off -compose copy_opacity -composite "$t/g0.png"

  # opaque body: the eroded, hole-filled silhouette. Holes are filled by
  # flooding the outside (a Close would also fill the notches where the rim
  # is wider than the body and make the paper there opaque: black spots)
  magick "$t/g0.png" -alpha extract -threshold 30% -morphology Close Disk:2 \
    -bordercolor black -border 1 -fill red -draw 'color 0,0 floodfill' \
    -fill white +opaque red -fill black -opaque red -shave 1x1 \
    -morphology Erode Disk:5 -blur 0x2 "$t/solid.png"
  magick "$t/g0.png" \( +clone -alpha extract "$t/solid.png" -compose lighten -composite \) \
    -alpha off -compose copy_opacity -composite "$t/g.png"

  # see-through zones (empty glass on top, clear base below): only edges keep
  # their alpha (and are darkened a bit), so the paper seen through the glass
  # disappears
  local w h
  w=$(magick identify -format %w "$t/g.png")
  h=$(magick identify -format %h "$t/g.png")
  magick -size "${w}x${h}" xc:black -fill white \
    -draw "rectangle 0,0 $w,$((h * top / 100))" \
    -draw "rectangle 0,$((h * bot / 100)) $w,$h" -blur 0x4 "$t/zone.png"
  magick "$t/g.png" -alpha off -colorspace gray -morphology EdgeIn Diamond:1 \
    -level 0,12% -blur 0x0.6 "$t/edge.png"
  magick "$t/edge.png" "$t/zone.png" -fx "1 - v*(1 - u)" "$t/f.png"
  magick "$t/g.png" -alpha extract "$t/f.png" -compose multiply -composite "$t/a.png"
  magick "$t/g.png" -alpha off \( +clone -modulate 70 \) "$t/zone.png" -compose over -composite \
    "$t/a.png" -alpha off -compose copy_opacity -composite "$t/g1.png"

  # warm grade (daylight photo -> bar light; warm-light photos need little),
  # soft edge
  local grade
  case $light in
    day) grade=(-level 3%,100%,0.88 -modulate 92,135 -sigmoidal-contrast 3,45%
      -fill '#c8641e' -colorize 9%) ;;
    warm) grade=(-level 4%,100%,0.9 -modulate 86,92 -sigmoidal-contrast 2,45%
      -fill '#c8641e' -colorize 6%) ;;
    *) echo "unknown light: $light" >&2; exit 1 ;;
  esac
  magick "$t/g1.png" "${grade[@]}" \
    -channel A -morphology Erode Disk:1 -blur 0x0.7 +channel "$t/glass.png"

  local gw gh x y
  gw=$(magick identify -format %w "$t/glass.png")
  gh=$(magick identify -format %h "$t/glass.png")
  x=$((cx - gw / 2))
  y=$((foot - gh))

  # contact shadow (soft wide one plus a tight dark one where the foot
  # touches the counter) and a faint reflection on the counter
  magick -size 768x960 xc:none -fill 'rgba(0,0,0,0.6)' \
    -draw "ellipse $cx,$((foot - 4)) $((gw * 58 / 100)),$((gw / 10)) 0,360" \
    -blur 0x12 -fill 'rgba(0,0,0,0.75)' \
    -draw "ellipse $cx,$((foot - 2)) $((gw * 48 / 100)),$((gw / 22)) 0,360" \
    -blur 0x3 "$t/shadow.png"
  magick "$t/glass.png" -flip -channel A -evaluate multiply 0.14 +channel \
    \( -size "${gw}x${gh}" gradient:white-black \) -compose dst_in -composite "$t/refl.png"

  # light wrap: the blurred background shines into a thin band inside the
  # glass outline, so the glass sits in the bar light instead of on top of it
  magick "$bg" -resize 768x960! "$t/bg.png"
  magick "$t/bg.png" -blur 0x14 "$t/bgblur.png"
  magick -size 768x960 xc:black \( "$t/glass.png" -alpha extract \) \
    -geometry "+$x+$y" -compose over -composite "$t/inside.png"
  magick "$t/inside.png" \( +clone -negate -blur 0x6 \) -compose multiply -composite \
    -evaluate multiply 0.8 "$t/wrap.png"
  magick "$t/bgblur.png" "$t/wrap.png" -alpha off -compose copy_opacity -composite "$t/wrapc.png"

  magick "$t/bg.png" \
    "$t/shadow.png" -compose over -composite \
    "$t/refl.png" -geometry "+$x+$foot" -compose over -composite \
    "$t/glass.png" -geometry "+$x+$y" -compose over -composite \
    "$t/wrapc.png" -compose screen -composite \
    -strip -quality 88 "$res"
}

while read -r id photo crop bg top bot width foot light; do
  [ -z "$id" ] && continue
  [ "$only" != "  " ] && [[ "$only" != *" $id "* ]] && continue

  src="$raw/$photo"
  bgfile="$bgdir/bar-$bg.jpg"
  [ -f "$src" ] || { echo "missing photo for $id: $src" >&2; exit 1; }
  [ -f "$bgfile" ] || { echo "missing background for $id: $bgfile" >&2; exit 1; }

  cut="$raw/cutouts/$id.png"
  if [ ! -f "$cut" ]; then
    # -strip: big EXIF blobs make rembg's PNG reader fail
    magick "$src" -auto-orient -strip -crop "$crop" +repage -resize 1200x "$work/$id-src.png"
    rembg "$work/$id-src.png" "$cut"
  fi

  if $preview; then
    composite "$cut" "$bgfile" "$work/$id-result.png" "$top" "$bot" "$width" "$foot" "$light"
    read -r w h x y < <(sed -E 's/^([0-9]+)x([0-9]+)\+([0-9]+)\+([0-9]+)$/\1 \2 \3 \4/' <<<"$crop")
    magick "$src" -auto-orient -fill none -stroke red -strokewidth 20 \
      -draw "rectangle $x,$y $((x + w)),$((y + h))" -resize x400 "$work/$id-a.png"
    magick "$cut" -background '#2a6' -flatten -resize x400 "$work/$id-b.png"
    magick "$work/$id-result.png" -resize x400 "$work/$id-c.png"
    magick "$work/$id-a.png" "$work/$id-b.png" "$work/$id-c.png" -background white \
      -splice 10x0 +append -gravity north -splice 0x30 -pointsize 22 \
      -annotate +0+4 "$id ($photo, bar-$bg, top $top, bottom $bot, $light)" "$work/$id-row.png"
    rows+=("$work/$id-row.png")
  else
    composite "$cut" "$bgfile" "$out/$id.jpg" "$top" "$bot" "$width" "$foot" "$light"
    echo "$out/$id.jpg"
  fi
done <<<"$table"

if $preview; then
  mkdir -p temp
  magick montage "${rows[@]}" -tile 1x -geometry +8+8 -background white temp/composite-preview.png
  echo "temp/composite-preview.png"
fi
