// One test per card: a full headless duel built around the card, which must reach play and finish cleanly.
import { describe, expect, it } from 'vitest';
import { CARDS } from '../engine/cards';
import { apply, createGame } from '../engine/game';
import { flatDeck, fromLegacy, validateDeck } from '../engine/deck';
import { randomDeck } from '../sim/decks';
import { playDuel } from '../sim/duel';
import { harnessMove } from '../sim/harnessBot';

const LIMIT = { common: 5, elite: 2, hero: 1, boss: 1, ancient: 0 } as const;

function deckAround(id: string, seed: number): string[] {
  const c = CARDS.find((x) => x.id === id)!;
  const core = Array(LIMIT[c.cls]).fill(id);
  // partner cards some cards need to do anything
  const partners: Record<string, string[]> = {
    'stray-demon': ['asylum-demon', 'asylum-demon'], 'demon-firesage': ['asylum-demon', 'asylum-demon', 'stray-demon', 'stray-demon'],
    'great-heal': ['cleric-of-dawn', 'cleric-of-dawn'], 'wrath-of-the-gods': ['cleric-of-dawn', 'cleric-of-dawn'],
    'great-lightning-spear': ['paladin-rolan'], 'crystal-soul-spear': ['grandmaster-merlin'], 'great-miracle': ['cleric-of-dawn'],
    'walk-of-peace': ['cleric-of-dawn'], 'vow-of-silence': ['cleric-of-dawn'], 'power-within': ['paladin-rolan'],
    'ring-of-favor-and-protection': ['paladin-rolan'], 'dragon-transformation': ['paladin-rolan'], 'chaos-storm': ['basilisk'],
    'swarm': ['small-rat'], 'hells-judgement': ['paladin-rolan'], 'call-of-the-haunted': ['hollow', 'undead-soldier'],
  };
  const fill = randomDeck(seed, ['monster']).filter((x) => x !== id);
  const deck = [...core, ...(partners[id] ?? [])];
  for (const f of fill) {
    if (deck.length >= 40) break;
    const n = deck.filter((x) => x === f).length;
    const cf = CARDS.find((x) => x.id === f)!;
    if (n < LIMIT[cf.cls] && (cf.cls !== 'boss' || deck.filter((x) => CARDS.find((y) => y.id === x)!.cls === 'boss').length < 3)) deck.push(f);
  }
  return flatDeck(fromLegacy(deck));
}

describe('every card reaches play in a full duel', () => {
  for (const c of CARDS.filter((x) => x.cls !== 'ancient')) {
    it(c.name, () => {
      let played = false;
      for (let seed = 1; seed <= 6 && !played; seed++) {
        const decks: [string[], string[]] = [deckAround(c.id, seed), deckAround(c.id, seed + 50)];
        expect(validateDeck(decks[0])).toEqual([]);
        const r = playDuel(seed, decks, [harnessMove, harnessMove]);
        expect(r.winner).not.toBeNull();
        let s = createGame({ seed, decks }).state;
        for (const a of r.actions) {
          const res = apply(s, a);
          s = res.state;
          if (res.events.some((e) => (e.t === 'summon' || e.t === 'cast' || e.t === 'trap' || e.t === 'specialSummon') && e.cardId === c.id)) played = true;
        }
      }
      expect(played, `${c.name} never reached play`).toBe(true);
    });
  }
});
