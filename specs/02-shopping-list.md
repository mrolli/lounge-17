# 02 · Shopping list for a selection of drinks

## Outcome

A host can plan a round of different drinks, check the total quantities against
*My bar* and print one list to take shopping.

## Behaviour

- Open **Einkaufsliste** or **Shopping list** beside the collection title.
  Add recipes and variants independently. Adjust each to 1–20 servings,
  remove a drink or clear the selection. Recalculate on every change.
- Group ingredients under **To buy** and **My bar**. Show the full quantity
  in both sections. A tick in *My bar* only confirms presence, so remind
  the host to check the amount. Label optional ingredients and garnish.
- Keep the selection across reloads and language changes when browser storage
  is available. Print drink names, servings and the list without controls.

## Data and boundaries

Use the expanded recipes. Multiply volumes and counts before formatting.
Combine only identical ingredient choices, units and purposes (required,
optional or garnish). Keep alternatives together as one “or” row. Identify
any stocked choice. Keep parts and unmeasured additions tied to their drink
and serving count. Never infer a serving volume, fruit yield or package size.

Read `cocktail-lounge-17:my-bar` without changing it. Store only drink IDs and
counts under `cocktail-lounge-17:shopping`. Ignore unknown IDs and invalid
counts. If storage is unavailable, allow planning in memory. Recipe files,
book generation and search behaviour stay unchanged.

## Acceptance examples

| Case | Given | When | Then |
| --- | --- | --- | --- |
| A | Two Dark & Stormy | Add one Jamaican Ginger Beer | 360 ml ginger beer, 45 ml lime juice, 120 ml dark rum, 60 ml Jamaican rum and three lime wedges for garnish |
| B | Bourbon ticked in My bar | Add two Amaretto Limoncello Sours | One 120 ml choice of dark rum or bourbon in My bar, bourbon identified, plus 45 ml lemon juice and six dashes of bitters |
| C | Three B-52s | Add two Vanilla Surprises | B-52 keeps its 1:1:1 ratio. Cola is a top-up for two drinks. Neither line acquires a volume |
| D | A saved selection | Change language and switch to cl, then print | The same servings and totals appear in the new language and units. The printed list omits controls |

## Verification

Run `pnpm check` and `pnpm test`. In `tests/shopping.test.ts`, cases A–C
exercise the real recipes. Separate tests cover mixed units, optional lines,
variants and invalid selections. For D, check both language routes on narrow
and wide screens, including print preview. Remove the last drink and verify
that the empty state returns and My bar remains unchanged.
