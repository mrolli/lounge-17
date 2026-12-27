#!/usr/bin/env bash
# Grab one frame near the end of a recipe's YouTube video, for drinks whose
# thumbnail text covers the glass. Booze On The Rocks videos end with a
# recipe card: the glass on the left, the text on the right.
# Usage: scripts/fetch-frame.sh <recipe-id> [seconds-before-end]   (default 9.5)
#        scripts/fetch-frame.sh --sheet <recipe-id>   contact sheet of the last 60 s
# Output: $RAW/frames/<recipe-id>.jpg (or -sheet.jpg), RAW defaults to temp/booze
set -euo pipefail

sheet=0
if [ "${1:-}" = "--sheet" ]; then
  sheet=1
  shift
fi
id="${1:?recipe id}"
offset="${2:-9.5}"
out="${RAW:-temp/booze}/frames"
mkdir -p "$out"

url="$(sed -n 's/^  url: //p' "data/recipes/$id.yaml")"
[ -n "$url" ] || {
  echo "$id: no source.url" >&2
  exit 1
}

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
# --ignore-config: a user config may redirect output or embed thumbnails
yt-dlp --ignore-config -q -f "bv*[height<=1080][ext=mp4]" \
  --download-sections "*-60-inf" -P "$work" -o tail.mp4 "$url"

if ((sheet)); then
  ffmpeg -v error -i "$work/tail.mp4" -vf "fps=1,scale=320:-1" "$work/%02d.jpg"
  # label = seconds before end, ready to pass as the offset
  args=()
  for f in "$work"/[0-9]*.jpg; do
    n="$(basename "$f" .jpg)"
    args+=(-label "$((60 - 10#$n)).5" "$f")
  done
  magick montage "${args[@]}" -tile 10x -geometry +1+1 -pointsize 12 "$out/$id-sheet.jpg"
  echo "$out/$id-sheet.jpg"
else
  ffmpeg -v error -sseof "-$offset" -i "$work/tail.mp4" -frames:v 1 -q:v 2 -y "$out/$id.jpg"
  echo "$out/$id.jpg"
fi
