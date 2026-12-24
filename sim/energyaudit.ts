// Does a bot ever get more out of its Energy than the rules allow? Usage: tsx sim/energyaudit.ts [duels]
// Replays bot duels action by action, adds up what was paid for, and counts where the free monsters came from.
import { STARTERS } from '../cards/starters';
import { ARCHETYPE_DECKS } from './archetypes';
import { BOTS } from './bots';
import { playDuel } from './duel';
import { card } from '../engine/cards';
import { apply, createGame } from '../engine/game';
const n = Number(process.argv[2] ?? 60);
const pool = [...Object.values(STARTERS).map((d) => d.cards), ...Object.values(ARCHETYPE_DECKS)];
let turns = 0, over = 0, negative = 0, paid = 0, free = 0, freeTurns = 0;
const why: Record<string, number> = {};
for (let k = 0; k < n; k++) {
  const decks: [string[], string[]] = [pool[k % pool.length], pool[(k * 7 + 3) % pool.length]];
  const seed = 900 + k;
  const { actions } = playDuel(seed, decks, [BOTS.greedy, BOTS.greedy]);
  let s = createGame({ seed, decks }).state;
  let budget = 0, spent = 0, freeNow = 0;
  for (const a of actions) {
    const before = s, turn = s.turn;
    const r = apply(s, a); s = r.state;
    if (s.turn !== turn) { turns++; if (spent > budget) over++; if (freeNow) freeTurns++; budget = s.players[s.active].energy; spent = 0; freeNow = 0; continue; }
    const p = before.active, now = s.players[p].energy, was = before.players[p].energy;
    if (now < 0) negative++;
    for (const e of r.events) {
      if (e.t === 'summon') {
        const lv = card(String(e.cardId)).level ?? 0;
        if (was - now >= lv) { paid++; spent += lv; } else { free++; freeNow++; const w = `${e.cardId} (free tribute)`; why[w] = (why[w] ?? 0) + 1; }
      } else if (e.t === 'specialSummon' && e.owner === p) {
        free++; freeNow++;
        const c = r.events.find((x) => x.t === 'cast' || x.t === 'ability' || x.t === 'destroyed' || x.t === 'trap') as { t: string; cardId?: string; name?: string } | undefined;
        const w = c ? `${c.t}: ${c.cardId ?? c.name}` : `upkeep: ${e.cardId}`; why[w] = (why[w] ?? 0) + 1;
      }
    }
    if (now > was) budget += now - was;                       // Energy gained mid-turn (Svarog, Firesage)
  }
}
console.log({ duels: n, turns, turnsOverBudget: over, negativeEnergy: negative, paidSummons: paid, freeSummons: free, turnsWithAFreeSummon: freeTurns });
console.log(Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 15));
