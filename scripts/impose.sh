#!/usr/bin/env bash
# Cut-and-stack imposition: A5 pages → A4 landscape sheets, 2 pages per side.
# Print duplex (flip on long edge), cut the stack in half, put the right pile
# under the left pile: pages are then in order 1…N.
# Adds cut marks (book/cutmarks.typ) at the centre line of each sheet.
# Usage: scripts/impose.sh in-a5.pdf out-a4.pdf
set -euo pipefail
in="$1"
out="$2"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

cp "$in" "$work/padded.pdf"
count() { pdfcpu info "$1" | awk -F: '/Page count/ { gsub(/ /, "", $2); print $2 }'; }
n=$(count "$work/padded.pdf")
# pad with blank pages to a multiple of 4
while ((n % 4 != 0)); do
  pdfcpu pages insert -q -p l -m after "$work/padded.pdf"
  n=$((n + 1))
done

# Sheet s (0-based), S = N/4 sheets. Left half of the stack holds pages 1…2S,
# right half 2S+1…4S. Front: (2s+1 | 2S+2s+1); back: (2S+2s+2 | 2s+2).
sheets=$((n / 4))
order=()
for ((s = 0; s < sheets; s++)); do
  order+=($((2 * s + 1)) $((2 * sheets + 2 * s + 1)))
  order+=($((2 * sheets + 2 * s + 2)) $((2 * s + 2)))
done
seq=$(IFS=,; echo "${order[*]}")

pdfcpu collect -q -p "$seq" "$work/padded.pdf" "$work/ordered.pdf"
rm -f "$out"
pdfcpu nup -q -- "form:A4L, border:off, margin:0, enforce:off" "$work/nup.pdf" 2 "$work/ordered.pdf"

# cut marks on the centre line of every sheet side
typst compile --root "$(dirname "$0")/.." --ignore-system-fonts \
  "$(dirname "$0")/../book/cutmarks.typ" "$work/cutmarks.pdf"
pdfcpu stamp add -q --mode pdf -- "$work/cutmarks.pdf:1" "scale:1 abs, pos:c, rot:0" \
  "$work/nup.pdf" "$out"
echo "$out: $n A5 pages on $sheets A4 sheets"
