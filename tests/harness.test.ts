import { describe, expect, it } from 'vitest';
import { replay } from '../engine/game';
import { randomDeck } from '../sim/decks';
import { playDuel } from '../sim/duel';
import { harnessMove } from '../sim/harnessBot';

describe('headless harness', () => {
  it('plays 30 full duels to a result with no browser, and each replays exactly from seed + log', () => {
    for (let seed = 100; seed < 130; seed++) {
      const decks: [string[], string[]] = [randomDeck(seed * 2, ['monster', 'spell', 'trap']), randomDeck(seed * 2 + 1, ['monster', 'spell', 'trap'])];
      const r = playDuel(seed, decks, [harnessMove, harnessMove]);
      expect(r.winner).not.toBeNull();
      const again = replay({ seed, decks }, r.actions);
      expect(JSON.stringify(again)).toBe(JSON.stringify(r.final));
    }
  });
});
