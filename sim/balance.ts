// Step 2 pass A: every archetype deck vs every other, both seats, per bot. Resumable: results append to
// results/passA-<bot>.jsonl and finished jobs are skipped. Usage: tsx sim/balance.ts <bot> <duelsPerMatchup> [maxMinutes]
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { ARCHETYPE_DECKS } from './archetypes';
import { STARTERS } from '../cards/starters';
import { runParallel } from './parallel';
import { BALANCE_PATCH } from '../cards/balance';
import type { Job } from './worker';

const bot = process.argv[2] ?? 'greedy', per = Number(process.argv[3] ?? 500), maxMin = Number(process.argv[4] ?? 9);
const set = process.argv[5] ?? 'passA';
const DECKS: Record<string, string[]> = set === 'starters' ? Object.fromEntries(Object.entries(STARTERS).map(([k, d]) => [k, d.cards])) : ARCHETYPE_DECKS;
const file = `results/${set}-${bot}${BALANCE_PATCH === 'none' ? '' : '-' + BALANCE_PATCH}.jsonl`;
const done = new Set(existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).key) : []);
const keys = Object.keys(DECKS).sort();
const all: { key: string; a: string; b: string; seed: number }[] = [];
for (let k = 0; k < per / 2; k++) for (let i = 0; i < keys.length; i++) for (let j = i + 1; j < keys.length; j++)
  for (const [a, b] of [[keys[i], keys[j]], [keys[j], keys[i]]]) all.push({ key: `${a}|${b}|${k}`, a, b, seed: (k * 1_000_003 + i * 7919 + j * 104729 + (a < b ? 0 : 1)) >>> 0 });
const todo = all.filter((x) => !done.has(x.key));
console.log(`${file}: ${done.size} done, ${todo.length} to go`);
const t0 = Date.now(); let n = 0;
for (let off = 0; off < todo.length && Date.now() - t0 < maxMin * 60_000; off += 200) {
  const batch = todo.slice(off, off + 200);
  const jobs: Job[] = batch.map((x, id) => ({ id, seed: x.seed, decks: [DECKS[x.a], DECKS[x.b]], bots: [bot, bot] }));
  const res = await runParallel(jobs);
  appendFileSync(file, res.map((r) => JSON.stringify({ key: batch[r.id].key, a: batch[r.id].a, b: batch[r.id].b, winner: r.winner, reason: r.reason, turns: r.turns, first: r.first, drawn: r.drawn })).join('\n') + '\n');
  n += res.length;
}
console.log(`ran ${n} in ${Math.round((Date.now() - t0) / 1000)} s; ${todo.length - n} left`);
