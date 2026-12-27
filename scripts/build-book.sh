#!/usr/bin/env bash
# Build all book PDFs into public/book/.
set -euo pipefail
cd "$(dirname "$0")/.."

tsx scripts/export-book-data.ts
mkdir -p book/build public/book

compile() { # lang format output [selection]
  typst compile --root . --ignore-system-fonts --input "lang=$1" --input "format=$2" \
    --input "selection=${4:-}" book/book.typ "$3"
}

for lang in de en; do
  compile "$lang" a5 "public/book/cocktail-book-$lang-a5.pdf"
  compile "$lang" a4 "public/book/cocktail-book-$lang-a4.pdf"
  compile "$lang" a5-binder "book/build/binder-$lang-a5.pdf"
  bash scripts/impose.sh "book/build/binder-$lang-a5.pdf" "public/book/cocktail-book-$lang-a5-binder.pdf"
  bash scripts/impose.sh --rotate-backs "book/build/binder-$lang-a5.pdf" \
    "public/book/cocktail-book-$lang-a5-binder-rotated.pdf"
  # favorites binder: only when export-book-data.ts found favorites
  if [ -f "book/build/book-data-$lang-favorites.json" ]; then
    compile "$lang" a5-binder "book/build/binder-$lang-a5-favorites.pdf" -favorites
    bash scripts/impose.sh "book/build/binder-$lang-a5-favorites.pdf" \
      "public/book/cocktail-book-$lang-a5-binder-favorites.pdf"
    bash scripts/impose.sh --rotate-backs "book/build/binder-$lang-a5-favorites.pdf" \
      "public/book/cocktail-book-$lang-a5-binder-favorites-rotated.pdf"
  else
    rm -f "public/book/cocktail-book-$lang-a5-binder-favorites.pdf" \
      "public/book/cocktail-book-$lang-a5-binder-favorites-rotated.pdf"
  fi
done
ls -lh public/book
