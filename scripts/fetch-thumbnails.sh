#!/usr/bin/env bash
# Download the YouTube thumbnail of every recipe whose source.url is a YouTube
# video, as raw input for scripts/crop-images.sh.
# Usage: scripts/fetch-thumbnails.sh [recipe-id ...]   (default: all)
# Output: $RAW/thumbs/<recipe-id>.jpg, RAW defaults to temp/booze (not committed)
set -euo pipefail

out="${RAW:-temp/booze}/thumbs"
mkdir -p "$out"

video_id() {
  # watch?v=<id>, youtu.be/<id>, shorts/<id>
  sed -nE 's#.*(watch\?v=|youtu\.be/|shorts/)([A-Za-z0-9_-]{11}).*#\2#p' <<<"$1"
}

if (($# > 0)); then
  files=()
  for id in "$@"; do files+=("data/recipes/$id.yaml"); done
else
  files=(data/recipes/*.yaml)
fi

for f in "${files[@]}"; do
  id="$(basename "$f" .yaml)"
  url="$(sed -nE 's/^  url: *"?([^"]+)"?$/\1/p' "$f" | head -1)"
  vid="$(video_id "$url")"
  [ -z "$vid" ] && continue
  ok=""
  for size in maxresdefault sddefault hqdefault; do
    if curl -fsSL -o "$out/$id.jpg" "https://i.ytimg.com/vi/$vid/$size.jpg"; then
      ok="$size"
      break
    fi
  done
  if [ -n "$ok" ]; then
    echo "$out/$id.jpg ($ok)"
  else
    echo "no thumbnail for $id ($vid)" >&2
  fi
done
