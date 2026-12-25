// Step 2 pass B: exploit search. Breed random legal decks by their win rate against a fixed gauntlet
// (the 10 archetype decks + 3 starters), keeping every deck legal at every step. Usage: tsx sim/evolve.ts <bot> <gens> <pop>
import { appendFileSync, writeFileSync } from 'node:fs';
import { CARDS, card } from '../engine/cards';
import { validateDeck } from '../engine/deck';
import { ARCHETYPE_DECKS } from './archetypes';
import { STARTERS } from '../cards/starters';
import { randomDeck } from './decks';
import { runParallel } from './parallel';
import type { Job } from './worker';

const bot = process.argv[2] ?? 'greedy',
  gens = Number(process.argv[3] ?? 12),
  pop = Number(process.argv[4] ?? 24);
const LIMIT: Record<string, number> = { common: 5, elite: 2, hero: 1, boss: 1, ancient: 0 };
const POOL = CARDS.filter((c) => c.cls !== 'ancient').map((c) => c.id);
const gauntlet = [...Object.values(ARCHETYPE_DECKS), ...Object.values(STARTERS).map((s) => s.cards)];
let seed = 12345;
const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32;
const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)];

function repair(d: string[]): string[] {
  const out: string[] = [];
  const n = new Map<string, number>();
  let bosses = 0;
  const ok = (id: string) =>
    (n.get(id) ?? 0) < LIMIT[card(id).cls] && (card(id).cls !== 'boss' || bosses < 3 || n.has(id));
  const add = (id: string) => {
    out.push(id);
    n.set(id, (n.get(id) ?? 0) + 1);
    if (card(id).cls === 'boss' && n.get(id) === 1) bosses++;
  };
  for (const kind of ['main', 'trap']) {
    const size = kind === 'main' ? 40 : 43;
    const belongs = (id: string) => (card(id).kind === 'trap') === (kind === 'trap');
    for (const id of d) if (out.length < size && belongs(id) && ok(id)) add(id);
    const pool = POOL.filter(belongs);
    while (out.length < size) {
      const id = pick(pool);
      if (ok(id)) add(id);
    }
  }

  if (validateDeck(out).length) throw new Error('repair failed: ' + validateDeck(out));
  return out;
}
const mutate = (d: string[]) => {
  const c = [...d];
  const k = 1 + Math.floor(rnd() * 4);
  for (let i = 0; i < k; i++) c[Math.floor(rnd() * 43)] = pick(POOL);
  return repair(c);
};
const cross = (a: string[], b: string[]) => repair([...a.slice(0, 20), ...b.slice(20)].sort(() => rnd() - 0.5));

async function fitness(decks: string[][]): Promise<number[]> {
  const jobs: Job[] = [];
  let id = 0;
  const owner: number[] = [];
  decks.forEach((d, i) =>
    gauntlet.forEach((g, gi) => {
      for (let r = 0; r < 4; r++) {
        jobs.push({
          id: id++,
          seed: (i * 7919 + gi * 131 + r * 17 + gen * 100003) >>> 0,
          decks: r % 2 ? [g, d] : [d, g],
          bots: [bot, bot],
        });
        owner.push(i);
      }
    }),
  );
  const res = await runParallel(jobs, Number(process.argv[5] ?? 4));
  const w = decks.map(() => 0),
    n = decks.map(() => 0);
  for (const r of res) {
    const i = owner[r.id],
      mySeat = jobs[r.id].decks[0] === decks[i] ? 0 : 1;
    n[i]++;
    if (r.winner === mySeat) w[i]++;
  }
  return w.map((x, i) => x / n[i]);
}

let gen = 0;
let popn = Array.from({ length: pop }, (_, i) => repair(randomDeck(1000 + i, ['monster', 'spell', 'trap'])));
writeFileSync(`results/passB-${bot}.jsonl`, '');
for (gen = 0; gen < gens; gen++) {
  const f = await fitness(popn);
  const ranked = popn.map((d, i) => ({ d, f: f[i] })).sort((a, b) => b.f - a.f);
  console.log(
    `gen ${gen}: best ${(100 * ranked[0].f).toFixed(1)}% median ${(100 * ranked[pop >> 1].f).toFixed(1)}%`,
  );
  appendFileSync(
    `results/passB-${bot}.jsonl`,
    JSON.stringify({
      gen,
      best: ranked[0].f,
      median: ranked[pop >> 1].f,
      top: ranked.slice(0, 3).map((x) => ({ f: x.f, deck: x.d })),
    }) + '\n',
  );
  const elite = ranked.slice(0, pop / 4).map((x) => x.d);
  popn = [...elite];
  while (popn.length < pop) popn.push(rnd() < 0.5 ? mutate(pick(elite)) : cross(pick(elite), pick(elite)));
}
