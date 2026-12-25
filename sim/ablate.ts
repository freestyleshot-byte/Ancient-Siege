// What makes one archetype deck strong? Takes a group of its cards out, puts plain Commons in, and replays its matchups.
// Usage: tsx sim/ablate.ts <bot> <duelsPerMatchup> [variant,...]
import { validateDeck } from '../engine/deck';
import { card } from '../engine/cards';
import { ARCHETYPE_DECKS as A } from './archetypes';
import { runParallel } from './parallel';
import type { Job } from './worker';

const [bot, per, only] = [process.argv[2] ?? 'greedy', Number(process.argv[3] ?? 30), process.argv[4]?.split(',')];
const FILL = ['tower-knight', 'halberdier', 'bat-wing-demon', 'imp-swarmling'];      // ordinary Commons, up to 5 copies each
const out: Record<string, (id: string) => boolean> = {
  base: () => false,
  elites: (id) => card(id).cls === 'elite', heroes: (id) => card(id).cls === 'hero', bosses: (id) => card(id).cls === 'boss',
  crystalknight: (id) => id === 'crystal-knight', skeletonbeast: (id) => id === 'skeleton-beast',
  wyvern: (id) => id === 'fledgling-wyvern', crow: (id) => id === 'crow-demon',
  fliers: (id) => id === 'fledgling-wyvern' || id === 'crow-demon', ground: (id) => id === 'crystal-knight' || id === 'skeleton-beast',
  commons4: (id) => ['crystal-knight', 'skeleton-beast', 'fledgling-wyvern', 'crow-demon'].includes(id),
  spells: (id) => card(id).kind === 'spell',
};
const foes = Object.keys(A).filter((k) => k !== 'goodstuff');
const vs = only ?? Object.keys(out);
const jobs: Job[] = []; const meta: { v: string; seat: number }[] = [];
for (const v of vs) {
  const deck = A.goodstuff.filter((id) => !out[v](id)); const n = A.goodstuff.length - deck.length;
  for (let i = 0, k = 0; i < n; k++) { const id = FILL[k % FILL.length]; if (deck.filter((x) => x === id).length < 5) { deck.push(id); i++; } else if (k > 60) throw new Error('filler ran out'); }
  const e = validateDeck(deck); if (e.length) throw new Error(`${v}: ${e.join('; ')}`);
  foes.forEach((f, i) => { for (let k = 0; k < per; k++) { const seat = k % 2;
    jobs.push({ id: jobs.length, seed: (9100 + (k >> 1) * 1_000_003 + i * 7919) >>> 0, decks: seat ? [A[f], deck] : [deck, A[f]], bots: [bot, bot] }); meta.push({ v, seat }); } });
}
const res = await runParallel(jobs);
for (const v of vs) { const r = res.filter((x) => meta[x.id].v === v); console.log(v.padEnd(14), `${Math.round((100 * r.filter((x) => x.winner === meta[x.id].seat).length) / r.length)}%`, `(${r.length})`); }
