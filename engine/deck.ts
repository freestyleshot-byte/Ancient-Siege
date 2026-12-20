import { card, hasCard } from './cards';

/** Validates a 40-card deck against rules 3.1-3.3. Returns a list of problems; empty means legal. */
export function validateDeck(ids: string[]): string[] {
  const errs: string[] = [];
  if (ids.length !== 40) errs.push(`deck has ${ids.length} cards, needs exactly 40 (3.1)`);
  const counts = new Map<string, number>();
  for (const id of ids) {
    if (!hasCard(id)) { errs.push(`unknown card ${id}`); continue; }
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  let bosses = 0;
  for (const [id, n] of counts) {
    const c = card(id);
    const limit = { common: 5, elite: 2, hero: 1, boss: 1, ancient: 0 }[c.cls];
    if (n > limit) errs.push(`${c.name}: ${n} copies, ${c.cls} limit is ${limit} (3.2)`);
    if (c.cls === 'boss') bosses++;
  }
  if (bosses > 3) errs.push(`${bosses} Boss monsters, maximum is 3 (3.3, changed from 5 on 2026-12-20)`);
  return errs;
}
