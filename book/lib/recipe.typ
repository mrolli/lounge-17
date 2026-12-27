// One recipe, either portrait (A5 page) or wide (half an A4 page).

#let accent = rgb("#9a6b17")
#let muted = rgb("#6d6252")
#let draft-color = rgb("#b0502f")

#let glass-icon(path, width) = image(
  bytes(read(path).replace("currentColor", accent.to-hex())),
  format: "svg",
  width: width,
)

// Drink picture: full width of its column, 4:5 like the image files
// (scripts/crop-images.sh), so "cover" never crops anything.
#let picture(d) = layout(size => box(
  width: size.width,
  height: size.width * 5 / 4,
  radius: 3pt,
  clip: true,
  fill: rgb("#f1ebe0"),
  if d.image != none {
    image(d.image, width: 100%, height: 100%, fit: "cover")
  } else {
    align(center + horizon, glass-icon(d.glassIcon, 40%))
  },
))

#let line-row(l, s) = {
  let role = l.at("role", default: none)
  let note = l.at("note", default: none)
  let qty = if l.quantity != "" { l.quantity } else if role != none {
    role
  } else { "" }
  let label = l.name
  for a in l.alternatives { label = label + " " + s.or + " " + a.name }
  let extra = ()
  if l.quantity != "" and role != none { extra.push(role) }
  if note != none { extra.push(note) }
  if l.optional { extra.push(s.optional) }
  let rest = if extra.len() > 0 {
    text(fill: muted, size: 0.9em, " · " + extra.join(" · "))
  } else { [] }
  (align(right, text(fill: accent, qty)), [#label#rest])
}

#let line-rows(lines, s) = lines.map(l => line-row(l, s)).flatten()

#let line-table(lines, s) = grid(
  columns: (auto, 1fr),
  column-gutter: 0.8em,
  row-gutter: 0.5em,
  ..line-rows(lines, s),
)

#let section(title) = block(above: 1.1em, below: 0.5em, text(
  size: 0.8em,
  fill: accent,
  tracking: 0.08em,
  weight: "bold",
  upper(title),
))

#let header(d, s) = {
  text(size: 0.8em, fill: muted, tracking: 0.06em)[
    #upper(d.type)
    #if d.variantOf != none [ · #s.variantOf #d.variantOf]
    #if d.draft { text(fill: draft-color)[ · #upper(s.draft)] }
  ]
  [#heading(level: 2, d.name)#label("drink-" + d.id)]
  text(size: 0.85em, fill: muted)[#d.technique · #d.glass · #d.ice]
}

#let body(d, s) = {
  section(s.ingredients)
  line-table(d.ingredients, s)
  if d.garnish.len() > 0 {
    section(s.garnish)
    line-table(d.garnish, s)
  }
}

#let preparation(d, s) = {
  section(s.preparation)
  enum(tight: false, spacing: 0.6em, ..d.steps)
  if d.notes != none {
    block(above: 0.8em, text(
      size: 0.9em,
      style: "italic",
      fill: muted,
      d.notes,
    ))
  }
}

#let credit(d, s) = if d.source != none {
  text(size: 7pt, fill: muted)[#s.source: #d.source]
}

#let recipe(d, s, wide: false) = {
  show heading.where(level: 2): it => block(above: 0.3em, below: 0.4em, text(
    size: 1.9em,
    weight: "regular",
    it.body,
  ))
  if wide {
    block(height: 100%, breakable: false, grid(
      columns: (55mm, 1fr),
      column-gutter: 8mm,
      align(top, picture(d)),
      {
        header(d, s)
        grid(
          columns: (1fr, 1fr),
          column-gutter: 6mm,
          body(d, s), preparation(d, s),
        )
        place(bottom + right, credit(d, s))
      },
    ))
  } else {
    block(height: 100%, breakable: false, {
      header(d, s)
      v(3mm)
      grid(
        columns: (1fr, 44%),
        column-gutter: 6mm,
        body(d, s), picture(d),
      )
      preparation(d, s)
      place(bottom + left, credit(d, s))
    })
  }
}
