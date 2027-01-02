# 04 · Explore drinks

## Outcome

A reader who knows a flavour or a technique can find the matching drinks
without guessing a search term. The number beside each link must equal the
number of drinks at its destination.

## Behaviour

1. **Entry.** _Entdecken_ / _Explore_ opens `/{lang}/types/`. Each existing
   type page links back to the overview and keeps its URL and drink cards.
   The language switch opens the corresponding page in the other language.
2. **Browse.** Show the total and four ways to browse the collection. Show
   only groups with matches. Omit empty sections. If the collection is
   empty, show the existing localised no-results message.
3. **Follow.** Each row is one ordinary link containing its translated
   label and count. Prefix links with the deployment base and current
   language. Start a fresh search with just the selected filter.
4. **Read.** Render the overview as static HTML with headings and lists.
   Keep nested categories recognisable, use text for counts, preserve
   keyboard focus indicators and allow long labels to wrap on narrow screens.
   Show the existing explanation below each technique, including on touch
   devices. On narrow screens, provide jump links to the visible sections.

| Browse by | Order | Destination relative to the language root |
| --- | --- | --- |
| Type | Recipe schema order | `types/{type}/` |
| Technique | Recipe schema order | `?technique={technique}` |
| Ingredient family | Category tree, siblings by order then ID | `?q=c%3A{id}` |
| Flavour | Alphabetical in the selected language | `?q=t%3A{id}` |

## Data and boundaries

Use the same expanded drinks and search index as the home page. Every
recipe and named variant counts once, including drafts. Apply variant
replacements before grouping. Each drink has one type and one technique,
so each of those sections independently adds up to the collection total.

Ingredient families and flavours can overlap. Include optional ingredients,
alternatives and every ancestor of a matching category. Exclude garnish.
Count a drink at most once per group, even when several ingredients match.
A parent counts distinct drinks across its subtree. Adding child counts
would count some drinks twice.

Flavours come from ingredient tags. No tasting notes, dominant spirits or
alcohol classifications are inferred. The overview requires no additional
recipe fields, client script, stored preferences or changes to the book.

## Acceptance examples

| Given | When | Then |
| --- | --- | --- |
| Wild Horse and Wild Passion | Open Rum | Wild Passion matches. The rum in the garnish of Wild Horse does not qualify it. |
| Those two drinks each use passion fruit syrup and juice | Count Passion fruit | Each drink contributes one match. Switching to German changes the label to Maracuja and retains the count. |
| Amaretto Limoncello Sour allows dark rum or bourbon | Browse Spirits | The drink counts once in Spirits and once each in Rum, Whiskey and Bourbon. |
| Blue Daddy | Follow the layered technique | Blue Daddy appears in the results, regardless of the shaking step in its instructions. |
| A deployment under `/lounge-17/` | Follow Rum in German | The destination is `/lounge-17/de/?q=c%3Arum`. Its result count matches the link. |

## Verification

Run `pnpm check` and `pnpm test`. In `tests/drink-taxonomy.test.ts` check
both language trees against the search index, including every destination,
the examples above and an empty collection. Build with
`BASE_PATH=/lounge-17 pnpm build:site`. At 320 px and desktop width, check
the overview, tab through its links, switch languages and follow one link
per section. Check the return link on a type page and both colour schemes.
