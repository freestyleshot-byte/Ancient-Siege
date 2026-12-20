import { describe, expect, it } from 'vitest';
import { archetypeBot, greedyBot, positionalBot } from '../sim/bots';
import { SEARCH_BOTS } from '../sim/search';
import { randomDeck } from '../sim/decks';
import { playDuel } from '../sim/duel';
import { battleFor, C, place, started } from './helpers';

describe('bots', () => {
  it('each bot plays a full duel to a result using only legal actions', () => {
    const decks: [string[], string[]] = [randomDeck(11, ['monster', 'spell', 'trap']), randomDeck(12, ['monster', 'spell', 'trap'])];
    for (const bot of [greedyBot, positionalBot, archetypeBot, SEARCH_BOTS.positional, SEARCH_BOTS.archetype]) {
      const r = playDuel(3, decks, [bot, greedyBot]);
      expect(r.winner).not.toBeNull();
    }
  }, 120000);
  it('takes a free kill', () => {
    const s = battleFor(started(), 0);
    const k = place(s, 'crystal-knight', 0, C(3, 7));
    const v = place(s, 'small-rat', 1, C(3, 8));
    const a = greedyBot(s, { rng: 1 });
    expect(a).toMatchObject({ type: 'act', unit: k.uid, attack: { unit: v.uid } });
  });
  it('cannot see the opponent\'s set traps: the same board with and without a trap gives the same move', () => {
    const s = battleFor(started(), 0);
    place(s, 'bloathead', 0, C(5, 12));
    const withTrap = structuredClone(s);
    withTrap.players[1].traps[1].card = { uid: 'x', cardId: 'abyss-trap', owner: 1 }; // bound at 5-14
    for (const bot of [greedyBot, positionalBot, archetypeBot]) {
      expect(JSON.stringify(bot(withTrap, { rng: 1 }))).toBe(JSON.stringify(bot(s, { rng: 1 })));
    }
  });
});
