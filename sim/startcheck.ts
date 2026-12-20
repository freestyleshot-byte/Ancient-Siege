// Head-to-head of the three starting decks, both seats, on the parallel runner. Usage: tsx sim/startcheck.ts [duelsPerSeat] [bot]
import { STARTERS } from '../cards/starters';
import { runParallel } from './parallel';
import type { Job } from './worker';
const n = Number(process.argv[2] ?? 50), bot = process.argv[3] ?? 'positional';
const keys = Object.keys(STARTERS); const jobs: Job[] = []; let id = 0;
for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++) for (let k = 0; k < n * 2; k++) {
  const [a, b] = k % 2 ? [keys[j], keys[i]] : [keys[i], keys[j]];
  jobs.push({ id: id++, seed: 9000 + k * 7919 + i * 131 + j, decks: [STARTERS[a].cards, STARTERS[b].cards], bots: [bot, bot], ...({ names: [a, b] } as object) } as Job);
}
const names = jobs.map((jb: any) => jb.names as [string, string]);
const res = await runParallel(jobs);
const win: Record<string, number> = {}, play: Record<string, number> = {}; const pair: Record<string, [number, number]> = {};
let turns = 0, deckout = 0;
for (const r of res) {
  const [a, b] = names[r.id]; play[a] = (play[a] ?? 0) + 1; play[b] = (play[b] ?? 0) + 1; turns += r.turns;
  if (r.reason && /deck/.test(r.reason)) deckout++;
  const k = [a, b].sort().join(' vs '); pair[k] ??= [0, 0];
  if (r.winner !== null) { const w = r.winner === 0 ? a : b; win[w] = (win[w] ?? 0) + 1; pair[k][[a, b].sort()[0] === w ? 0 : 1]++; }
}
for (const k of keys) console.log(`${STARTERS[k].name}: ${((100 * (win[k] ?? 0)) / play[k]).toFixed(1)}% of ${play[k]}`);
for (const [k, [x, y]] of Object.entries(pair)) console.log(`${k}: ${x}-${y}`);
console.log(`avg turns ${(turns / res.length).toFixed(1)}, deck-outs ${deckout}/${res.length}, bot ${bot}`);
