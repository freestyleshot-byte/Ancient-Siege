// How fast does each archetype fill the field, and how often does it stand on the enemy summon row?
// Usage: tsx sim/swarmcheck.ts [duelsPerDeck]
import { ARCHETYPE_DECKS } from './archetypes';
import { BOTS } from './bots';
import { playDuel } from './duel';
import { apply, createGame, summonCells } from '../engine/game';
import type { PlayerId } from '../engine/types';
const n = Number(process.argv[2] ?? 18);
const keys = Object.keys(ARCHETYPE_DECKS);
for (const k of keys) {
  const at: Record<number, number[]> = { 3: [], 5: [], 8: [] }; let maxU = 0, starts = 0, locked = 0, tight = 0;
  for (let i = 0; i < n; i++) {
    const foe = keys[i % keys.length], seat = (i % 2) as PlayerId;
    const decks = (seat === 0 ? [ARCHETYPE_DECKS[k], ARCHETYPE_DECKS[foe]] : [ARCHETYPE_DECKS[foe], ARCHETYPE_DECKS[k]]) as [string[], string[]];
    const { actions } = playDuel(300 + i, decks, [BOTS.greedy, BOTS.greedy]);
    let s = createGame({ seed: 300 + i, decks }).state;
    for (const a of actions) {
      const t = s.turn; const mine = s.units.filter((u) => u.owner === seat).length; const own = s.players[seat].turnsTaken; const act = s.active;
      s = apply(s, a).state; maxU = Math.max(maxU, mine);
      if (s.turn !== t && act === seat && at[own]) at[own].push(mine);
      if (s.turn !== t && s.active !== seat && s.phase !== 'over') { starts++; const c = summonCells(s, s.active).length; if (c === 0) locked++; if (c <= 2) tight++; }
    }
  }
  const m = (x: number[]) => (x.reduce((p, q) => p + q, 0) / Math.max(1, x.length)).toFixed(1);
  console.log(k.padEnd(10), 'monsters after own turn 3/5/8:', m(at[3]), m(at[5]), m(at[8]), ' most', maxU, ' enemy turn starts with <=2 summon cells', tight, '/', starts, ' none', locked);
}
