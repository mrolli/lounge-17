#!/usr/bin/env bash
# Imposition: A5 pages -> A4 landscape sheets, 4 consecutive pages per sheet.
# Sheet k (1-based): front (4k | 4k-3), back (4k-2 | 4k-1).
# Print duplex, flip on short edge (sheet turns over left/right). Cut each
# sheet at the marks: right half = pages 4k-3/4k-2, left half = 4k-1/4k.
# Adds cut marks (book/cutmarks.typ) at the centre line of each sheet.
# --rotate-backs: turn every back side by 180°, for printers that only offer
# "double-sided" and flip on the long edge (they print the back upside down).
# Usage: scripts/impose.sh [--rotate-backs] in-a5.pdf out-a4.pdf
set -euo pipefail
rotate_backs=0
if [ "${1:-}" = "--rotate-backs" ]; then
  rotate_backs=1
  shift
fi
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

sheets=$((n / 4))
order=()
for ((k = 1; k <= sheets; k++)); do
  order+=($((4 * k)) $((4 * k - 3)) $((4 * k - 2)) $((4 * k - 1)))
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
if ((rotate_backs)); then
  pdfcpu rotate -q -p even -- "$out" 180
fi
echo "$out: $n A5 pages on $sheets A4 sheets"
