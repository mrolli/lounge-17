# 01 · Which ingredient should I buy next?

## Outcome

In *What can I mix?*, a guest with a partly stocked bar can see which single
purchase adds the most drinks and open the recipes that justify the answer.

## Behaviour

1. Use the same drinks as the current mix results. Apply every search chip,
   type, technique and favourites filter before counting. A drink must use at
   least one ingredient already in the bar. Changing the sort cannot change a
   score. Count each variant under its own ID.
2. For each drink, take the required groups from the search index. A group
   is covered if **any** of its alternatives is in the bar. Ignore garnish
   and optional lines. Discard drinks already covered in full.
3. A candidate must occur in **every** uncovered group of a drink. Credit it
   once for that drink, even if it occurs twice. Its score is the number of
   distinct drinks that become complete by adding that ingredient alone.
4. Show the highest positive score and all tied ingredients, ordered by
   localised name. Each is a separate choice. Show the matching recipe links
   per choice. Never add tied scores together.
5. Recalculate on every bar or filter change. With no selection, no matching
   drinks, or mix mode off, hide the prompt. If every result is ready, no
   purchase is needed. If some are incomplete but one purchase cannot help,
   say so.

## Data and boundaries

Use the existing search index and the current browser selection. A tick means
availability, with no quantity implied. Do not change the bar, URL, sort order,
cards or saved data when the guest inspects a suggestion. Price, pack size
and combinations of purchases are out of scope. Use the existing theme and
a keyboard-operable disclosure in both languages.

## Acceptance examples

Given the Ginger Beer chip and the two rum drinks below, when the bar changes,
then the following suggestions apply. Counts refer to additional drinks.

| Bar | Other filter | Expected choice | Additional recipes |
| --- | --- | --- | --- |
| Dark rum, Jamaican rum, lime juice | All | Ginger beer (+2) | Dark & Stormy, Jamaican Ginger Beer |
| Same | Long drinks | Ginger beer (+1) | Dark & Stormy |
| Ginger beer, lime juice | All | Dark rum or Jamaican rum (+1 each) | One corresponding recipe per rum |
| Dark rum, Jamaican rum, lime juice, ginger beer | All | No suggestion for either completed recipe | Neither drink counted again |
| Lime juice | All | One purchase is insufficient | None |

Given only Amaretto Limoncello Sour and everything except its spirit choice,
when the bar has neither bourbon nor dark rum, then both score one. Adding
either removes the other recommendation. For missing groups [A, B] and [B, C],
only B scores, exactly once.

## Verification

- Run `pnpm test tests/next-ingredient.test.ts` for scoring, alternatives,
  overlaps, ties and a comparison with adding each ingredient to a real bar.
- Run `pnpm check` and `pnpm build:site`. In DE and EN, replay the table, open
  the disclosure with the keyboard, follow a recipe, change sort and toggle
  favourites. Check that reset hides the prompt and preserves the bar.
