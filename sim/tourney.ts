// Head-to-head check of the bots on all cores: npm run tourney -- [seeds] [pairs like a:b,c:d]
import { randomDeck } from './decks';
import { runParallel } from './parallel';
import type { Job } from './worker';

const n = Number(process.argv[2] ?? 50);
const pairs = (process.argv[3] ?? 'greedy:harness,positional:greedy,archetype:greedy,archetype:positional').split(',').map((x) => x.split(':') as [string, string]);
const t0 = Date.now();
const jobs: Job[] = [];
let id = 0;
for (const [a, b] of pairs) for (let i = 0; i < n; i++) {
  const seed = 5000 + i;
  const decks: [string[], string[]] = [randomDeck(seed * 2, ['monster', 'spell', 'trap']), randomDeck(seed * 2 + 1, ['monster', 'spell', 'trap'])];
  jobs.push({ id: id++, seed, decks, bots: [a, b] });                       // a in seat 0 with deck 0
  jobs.push({ id: id++, seed, decks: [decks[1], decks[0]], bots: [b, a] }); // a in seat 1 with deck 0
}
const res = await runParallel(jobs);
pairs.forEach(([a, b], k) => {
  const mine = res.slice(k * 2 * n, (k + 1) * 2 * n);
  const wins = mine.filter((r, i) => r.winner === (i % 2 === 0 ? 0 : 1)).length;
  const ms = mine.reduce((t, r) => t + r.ms, 0) / mine.length;
  console.log(`${a} vs ${b}: ${wins}/${mine.length} (${((100 * wins) / mine.length).toFixed(1)}%), ${Math.round(ms)} ms/duel`);
});
console.log(`wall clock ${Math.round((Date.now() - t0) / 1000)} s`);
