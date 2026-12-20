import { describe, expect, it } from 'vitest';
import { CARDS } from '../engine/cards';
import { EFFECTS } from '../cards/effects';

describe('card data', () => {
  it('every non-Ancient card has an effects entry, and no entry is orphaned', () => {
    const ids = CARDS.filter((c) => c.cls !== 'ancient').map((c) => c.id).sort();
    expect(Object.keys(EFFECTS).sort()).toEqual(ids);
  });
  it('every card whose text names an ability has at least one ability or a spell definition', () => {
    for (const c of CARDS) {
      if (c.cls === 'ancient') continue;
      const named = /\((Passive|Active)\)|Infection \d+|Effect:|^Equip|Trap:/.test(c.text) || c.kind !== 'monster';
      const e = EFFECTS[c.id];
      if (c.firewalker || c.reach) continue; // keyword carried in cards.json
      if (named) expect(e.abilities.length + (e.spell ? 1 : 0), c.name).toBeGreaterThan(0);
    }
  });
});
