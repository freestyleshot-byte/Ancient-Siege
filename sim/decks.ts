import { CARDS } from '../engine/cards';
import { randInt } from '../engine/rng';
import { flatDeck, fromLegacy } from '../engine/deck';

const LIMIT = { common: 5, elite: 2, hero: 1, boss: 1, ancient: 0 } as const;

/** A random legal deck: 40 non-Trap cards + 3 Traps (flat 43). `kinds` restricts the pool (1a has no spell effects yet). */
export function randomDeck(seed: number, kinds: string[] = ['monster', 'trap']): string[] {
  const h = { rng: seed >>> 0 };
  const pool = CARDS.filter((c) => c.cls !== 'ancient' && kinds.includes(c.kind));
  const counts = new Map<string, number>();
  const deck: string[] = [];
  let bosses = 0;
  while (deck.length < 40) {
    const c = pool[randInt(h, pool.length)];
    const n = counts.get(c.id) ?? 0;
    if (n >= LIMIT[c.cls]) continue;
    if (c.cls === 'boss' && bosses >= 3) continue; // rule 3.3 (3 since 2026-12-20)
    if (c.kind === 'trap' && deck.filter((id) => id.length && pool.find((x) => x.id === id)?.kind === 'trap').length >= 6) continue;
    counts.set(c.id, n + 1);
    if (c.cls === 'boss') bosses++;
    deck.push(c.id);
  }
  return flatDeck(fromLegacy(deck));
}
