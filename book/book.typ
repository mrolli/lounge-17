// Cocktail Lounge 17 – cocktail book.
// typst compile --root . --input lang=de --input format=a5 book/book.typ out.pdf
// format: a5 (one recipe per page), a4 (two per page), a5-binder (mirrored 20 mm gutter, punch mark, imposed on A4)

#import "lib/recipe.typ": accent, muted, recipe

#let lang = sys.inputs.at("lang", default: "de")
#let format = sys.inputs.at("format", default: "a5")
#let data = json("build/book-data-" + lang + ".json")
#let s = data.strings
#let binder = format == "a5-binder"
#let two-up = format == "a4"

#set document(title: s.title + " – " + s.subtitle, author: "Cocktail Lounge 17")
#set text(
  font: "Libertinus Serif",
  size: if two-up { 10pt } else { 11pt },
  lang: lang,
  region: if lang == "de" { "ch" } else { "gb" },
)
#set par(justify: false, leading: 0.6em)

#let margin = if binder {
  (inside: 20mm, outside: 12mm, top: 14mm, bottom: 16mm)
} else if two-up {
  (x: 14mm, top: 12mm, bottom: 14mm)
} else {
  (x: 14mm, top: 14mm, bottom: 16mm)
}

// Punch mark: a short line at the inside edge, halfway down the page (the
// centre between the two ISO 838 holes, 80 mm apart), styled like the cut
// marks. Align the punch's centre guide with it. Only on odd (front) pages:
// punch from the front.
#let punch-mark = context {
  if calc.odd(counter(page).get().first()) {
    place(left + horizon, line(length: 5mm, stroke: 0.4pt + black))
  }
}

#set page(
  paper: if two-up { "a4" } else { "a5" },
  margin: margin,
  background: if binder { punch-mark },
  footer: context {
    let n = counter(page).get().first()
    if n > 1 {
      set text(size: 8pt, fill: muted)
      if binder {
        align(if calc.odd(n) { right } else { left }, str(n))
      } else {
        align(center, str(n))
      }
    }
  },
)

#show heading.where(level: 1): it => {
  set text(size: 22pt, fill: accent, weight: "regular")
  block(below: 1em, smallcaps(it.body))
}

// ------------------------------------------------------------------ cover
#page(margin: 0mm, footer: none, fill: white)[
  #set text(fill: black)
  #align(center + horizon)[
    #text(size: 40pt)[✦] \
    #v(4mm)
    #text(size: 34pt, tracking: 0.08em)[#(
      s.titleLines.map(upper).join(linebreak())
    )] \
    #v(2mm)
    #text(size: 16pt, style: "italic")[#s.subtitle] \
    #v(12mm)
    #text(size: 9pt)[#s.recipesCount · #data.generated]
  ]
]

// ------------------------------------------------------------------ contents
#if binder { pagebreak(to: "odd", weak: true) }
#{
  set outline.entry(fill: repeat(text(fill: muted)[.#h(2pt)]))
  show outline.entry.where(level: 1): it => {
    v(0.6em)
    strong(it)
  }
  outline(title: s.contents, depth: 2)
}

// ------------------------------------------------------------------ recipes
#for chapter in data.chapters {
  if binder { pagebreak(to: "odd") } else { pagebreak() }
  if two-up {
    heading(level: 1, chapter.title)
    v(2mm)
  } else {
    // divider page
    align(center + horizon, heading(level: 1, chapter.title))
    pagebreak()
  }
  if two-up {
    for (i, pair) in chapter.drinks.chunks(2).enumerate() {
      if i > 0 { pagebreak() }
      grid(
        rows: (1fr, 1fr),
        row-gutter: 6mm,
        recipe(pair.at(0), s, wide: true),
        if pair.len() > 1 {
          block(
            stroke: (top: 0.4pt + muted),
            inset: (top: 6mm),
            height: 100%,
            recipe(pair.at(1), s, wide: true),
          )
        },
      )
    }
  } else {
    for (i, d) in chapter.drinks.enumerate() {
      if i > 0 { pagebreak() }
      recipe(d, s)
    }
  }
}

// ------------------------------------------------------------------ glossary
#pagebreak()
#heading(level: 1, s.glossary)
#for g in data.glossary [
  #block(below: 0.9em)[*#g.name* \ #g.description]
]

// ------------------------------------------------------------------ index
#pagebreak()
#heading(level: 1, s.index)
#columns(2, gutter: 6mm)[
  #set text(size: 8.5pt)
  #for group in data.index [
    #block(above: 1em, below: 0.4em, text(
      fill: accent,
      weight: "bold",
      group.title,
    ))
    #for e in group.entries [
      #e.name #h(1fr) #context {
        e
          .drinks
          .map(id => counter(page).at(label("drink-" + id)).first())
          .dedup()
          .map(str)
          .join(", ")
      } \
    ]
  ]
]

// ------------------------------------------------------------------ colophon
#pagebreak()
#heading(level: 1, s.colophon)
#for src in data.sources [
  #block(below: 0.8em)[
    *#src.name* #if src.url != none [ \ #link(src.url)[#text(fill: muted, src.url)]]
    #if src.note != none [ \ #src.note]
  ]
]
#v(1fr)
#text(size: 8pt, fill: muted)[#s.title · #s.generated #data.generated]
