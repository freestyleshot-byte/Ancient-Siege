// Trap slot check (UI brief rule change, 2026-12-22): each starter deck's 40 main cards with a slot of
// 3 copies of one trap, against the other two starters as built. 'own' = the starter's own trap slot.
// Resumable: results/traps-<bot>-<patch>.jsonl. Usage: tsx sim/trapcheck.ts <bot> <duelsPerPair> [maxMinutes]
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { STARTERS } from '../cards/starters';
import { CARDS } from '../engine/cards';
import { card } from '../engine/cards';
import { runParallel } from './parallel';
import { BALANCE_PATCH } from '../cards/balance';
import type { Job } from './worker';

const bot = process.argv[2] ?? 'positional', per = Number(process.argv[3] ?? 50), maxMin = Number(process.argv[4] ?? 9);
const file = `results/traps-${bot}-${BALANCE_PATCH}.jsonl`;
const TRAPS = CARDS.filter((c) => c.kind === 'trap').map((c) => c.id);
const starters = Object.keys(STARTERS).sort();
const main = (k: string) => STARTERS[k].cards.filter((id) => card(id).kind !== 'trap');
const done = new Set(existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).key) : []);
const all: { key: string; s: string; trap: string; opp: string; seat: 0 | 1; seed: number; deck: string[] }[] = [];
for (let k = 0; k < per / 2; k++) for (const s of starters) for (const trap of ['own', ...TRAPS]) for (const opp of starters) {
  if (opp === s) continue;
  const deck = trap === 'own' ? STARTERS[s].cards : [...main(s), trap, trap, trap];
  for (const seat of [0, 1] as const) all.push({ key: `${s}|${trap}|${opp}|${seat}|${k}`, s, trap, opp, seat, deck, seed: (k * 1_000_003 + seat * 7919 + s.length * 104729 + opp.length * 31 + trap.length * 977) >>> 0 });
}
const todo = all.filter((x) => !done.has(x.key));
console.log(`${file}: ${done.size} done, ${todo.length} to go`);
const t0 = Date.now(); let n = 0;
for (let off = 0; off < todo.length && Date.now() - t0 < maxMin * 60_000; off += 200) {
  const batch = todo.slice(off, off + 200);
  const jobs: Job[] = batch.map((x, id) => ({ id, seed: x.seed, decks: x.seat === 0 ? [x.deck, STARTERS[x.opp].cards] : [STARTERS[x.opp].cards, x.deck], bots: [bot, bot] }));
  const res = await runParallel(jobs);
  appendFileSync(file, res.map((r) => { const x = batch[r.id]; return JSON.stringify({ key: x.key, s: x.s, trap: x.trap, opp: x.opp, seat: x.seat, won: r.winner === x.seat, draw: r.winner === null, turns: r.turns }); }).join('\n') + '\n');
  n += res.length;
}
console.log(`ran ${n} in ${Math.round((Date.now() - t0) / 1000)} s; ${todo.length - n} left`);
