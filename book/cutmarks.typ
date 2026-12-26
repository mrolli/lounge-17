// Cut marks on the A4 centre line, stamped onto every imposed binder sheet.
#set page(paper: "a4", flipped: true, margin: 0mm, fill: none)
#let mark = 10mm
#let stroke = 0.4pt + black
#place(top + center, line(start: (0mm, 0mm), end: (0mm, mark), stroke: stroke))
#place(bottom + center, line(
  start: (0mm, 0mm),
  end: (0mm, -mark),
  stroke: stroke,
))
