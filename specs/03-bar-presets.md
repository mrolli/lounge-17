# 03 · Which drinks can this bar serve?

## Outcome

A host can compare suggested bars, save a personal selection under a name and
see the drinks each bar can make. Looking at a bar must never restock it.

## Behaviour

1. Open *What can I mix?*. Offer the current selection, three house bars and
   any personal bars. Give each a count of complete drinks. Use the current
   language for house names, counts, ingredients, controls and recipe links.
2. Previewing a bar shows its ingredients and every complete drink in the
   collection, including variants. This answers a different question from
   the filtered cards below. Say explicitly that the preview covers the
   whole collection. Leave search filters and stock untouched.
3. Applying a preview **replaces** the current ticks, refreshes mix results
   and keeps the filters. Selecting individual ingredients always edits the
   current selection. Presets are independent snapshots.
4. Save a non-empty current selection under a trimmed name of 1–60 characters.
   Confirm before replacing a personal bar of the same name or deleting one.
   Cancelling must leave both the selection and the library intact. House
   bars are read-only. Deleting a snapshot leaves the current ticks intact.
5. Where storage is unavailable, allow changes in memory and flag that they
   will be lost on reload. An empty bar shows zero drinks. Never invent stock.

## Data and boundaries

Use the existing required ingredient groups. A drink is complete if the bar
contains at least one option in every group. Exclude optional lines and
garnish. Quantities, brands, search chips and price play no part in this
test. Resolve variants before testing availability. Derive counts and links
from the same list of matching IDs.

Keep current stock in `cocktail-lounge-17:my-bar` as an array of ingredient
IDs. Store only personal names and ingredient IDs in `cocktail-lounge-17:bars`.
Share these keys across DE and EN on this origin. Ignore malformed records,
duplicates and unknown ingredients on read. Render names as text. Do not put
names or inventories in links, requests, analytics or repository data.

## Acceptance examples

| Given | When | Then |
| --- | --- | --- |
| Only lime juice ticked | Preview the rum bar | The selection stays unchanged. Dark & Stormy, Jamaican Ginger Beer, Mai Tai and Planter's Punch are available. |
| A long drink filter | Apply that bar | The preview still lists all four. Only Dark & Stormy is complete in the filtered results. |
| The fruit bar | Apply, save as Bern and untick the passion fruit | The current bar loses Targa 911. The Bern snapshot still has all three mocktails. |
| The saved Bern bar | Switch languages and load Bern | The name and stock persist. Drink and ingredient labels follow the page language. |
| Bern already exists | Cancel an overwrite, then cancel deletion | Neither action changes the saved bar. |
| Browser storage blocked | Apply, edit and save | Results work for the current page. A visible warning explains the limitation. |

## Verification

Run `pnpm test tests/bars.test.ts`, `pnpm check` and `pnpm build:site`.
Check the table on both language routes. Navigate the controls by keyboard,
follow a recipe link under the deployment base, and reload with a saved bar
containing a retired ingredient. Check that a preview never changes the ticks.
