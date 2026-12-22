import { describe, expect, it } from 'vitest';
import { validateDeck } from '../engine/deck';
import { apply, createGame } from '../engine/game';
import { C, VANILLA } from './helpers';

describe('trap slot (rule 3.1 / 4.4, changed 2026-12-22)', () => {
  const main = VANILLA.slice(0, 40);
  it('accepts 40 non-Trap cards plus exactly 3 Traps, three copies of one Common trap included', () => {
    expect(validateDeck({ main, traps: ['ambush', 'ambush', 'ambush'] })).toEqual([]);
  });
  it('rejects a Trap inside the 40 and a non-Trap inside the slot', () => {
    expect(validateDeck({ main: [...main.slice(0, 39), 'slime'], traps: ['ambush', 'ambush', 'ambush'] }).join()).toMatch(/goes in the trap slot/);
    expect(validateDeck({ main, traps: ['ambush', 'ambush', 'crow'] }).join()).toMatch(/not a Trap/);
    expect(validateDeck({ main, traps: ['ambush', 'ambush'] }).join()).toMatch(/needs exactly 3 Trap/);
  });
  it('traps are never drawn: the deck holds 35 after the opening hand, the 3 traps sit armed in the slot', () => {
    const s = createGame({ seed: 3, decks: [VANILLA, VANILLA] }).state;
    for (const p of s.players) {
      expect(p.deck.length).toBe(35);
      expect([...p.deck, ...p.hand].some((c) => c.cardId === 'ambush')).toBe(false);
      expect(p.traps.map((t) => t.card?.cardId)).toEqual(['ambush', 'ambush', 'ambush']);
    }
    const t = apply(s, { type: 'bindTraps', player: 0, cells: [C(1, 4), C(2, 5), C(3, 6)] }).state;
    expect(t.players[0].traps.map((x) => x.coord)).toEqual([C(1, 4), C(2, 5), C(3, 6)]);
  });
});
