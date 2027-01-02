/** Given the uncovered groups of each matching drink, find all best single purchases. */
export function bestBuys(missing: Map<string, string[][]>) {
  const gains = new Map<string, string[]>();
  let best = 0;
  for (const [drink, groups] of missing) {
    // One ingredient has to cover every gap, even if it occurs on several lines.
    for (const id of new Set(groups[0])) {
      if (!groups.every((group) => group.includes(id))) continue;
      const drinks = gains.get(id) ?? [];
      drinks.push(drink);
      gains.set(id, drinks);
      best = Math.max(best, drinks.length);
    }
  }
  return [...gains].filter(([, drinks]) => drinks.length === best);
}
