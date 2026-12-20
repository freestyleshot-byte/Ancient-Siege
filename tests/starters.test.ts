import { it, expect } from 'vitest';
import { STARTERS } from '../cards/starters';
import { validateDeck } from '../engine/deck';
import { card } from '../engine/cards';
it('starting decks are legal, different, and follow the 2 Boss / 3 Elite / 3 Hero / 3 Trap shape', () => {
  const lists = Object.values(STARTERS).map((d) => d.cards);
  for (const d of lists) {
    expect(validateDeck(d)).toEqual([]);
    const n = (f: (id: string) => boolean) => d.filter(f).length;
    expect([n((id) => card(id).cls === 'boss'), n((id) => card(id).cls === 'elite' && card(id).kind === 'monster'), n((id) => card(id).cls === 'hero'), n((id) => card(id).kind === 'trap')]).toEqual([2, 3, 3, 3]);
  }
  expect(new Set(lists.map((d) => [...d].sort().join())).size).toBe(3);
});
