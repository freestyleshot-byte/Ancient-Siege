// Test of a deck-building limit on Elites (or on Elite + Hero + Boss together), without touching the rules.
// Decks over the limit drop Elites one copy at a time and refill as a player would. Goodstuff refills twice:
// with the best Commons, and with spare Heroes (the obvious way round an Elite-only limit); both are played.
// Usage: tsx sim/elitecap.ts <bot> <duelsPerMatchup> <variant,...>   variants: base, e8, e6, e4, t12, t10, t8. Optional 4th argument: a deck name, to play only its pairs
// Appends to results/elitecap-<bot>.jsonl and prints each deck's average against the other nine.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { card } from '../engine/cards';
import { toDeckList, validateDeck } from '../engine/deck';
import { ARCHETYPE_DECKS } from './archetypes';
import { runParallel } from './parallel';
import type { Job } from './worker';

const bot = process.argv[2] ?? 'greedy', per = Number(process.argv[3] ?? 40), variants = (process.argv[4] ?? 'base,e6').split(',');
const only = process.argv[5];                                   // e.g. goodstuff: play only pairs with that deck
const cls = (id: string) => card(id).cls;
const LIMIT = { common: 5, elite: 2, hero: 1, boss: 1, ancient: 0 };
/** Replacements, best first. */
const REFILL: Record<string, string[]> = {
  goodstuff: ['serpent-priest', 'templar-of-the-gods', 'skeleton-beast', 'fledgling-wyvern', 'crow-demon', 'undead-crystal-soldier'],
  goodstuffH: ['paladin-rolan', 'marvelous-hunter', 'sabrina-moonshadow', 'thornar-the-wicked', 'serpent-priest', 'templar-of-the-gods'],
  demons: ['bloathead', 'lava-crawler', 'flame-dancer', 'smelter-golem'],
  crystal: ['crystalized-weapon', 'crystal-soul-spear', 'smelter-golem', 'phalanx'],
  warrior: ['tower-knight', 'crystal-knight', 'halberdier'],
  dragon: ['lava-crawler', 'dragon-king-greataxe'], fire: ['smelter-golem', 'leviathan-spawn', 'wyrmling'],
  beasts: ['undead-attack-dog', 'crow', 'skeleton-dog'], flying: ['bat-wing-demon'], undead: ['infested-ghoul', 'undead-bowman'], priests: ['candle-bearer'],
};
function limited(name: string, v: string): string[] {
  const base = name === 'goodstuffH' ? 'goodstuff' : name;
  const deck = [...ARCHETYPE_DECKS[base]];
  if (v === 'base') return deck;
  const cap = Number(v.slice(1)), total = v[0] === 't';
  const counts = (id: string) => (total ? ['elite', 'hero', 'boss'].includes(cls(id)) : cls(id) === 'elite');
  let removed = 0;
  while (deck.filter(counts).length > cap) {
    // second copies go first, cheapest Elite first; single copies only when no pair is left
    const el = deck.filter((id) => cls(id) === 'elite');
    const pool = el.length ? el : deck.filter((id) => cls(id) === 'hero');
    const n = (id: string) => deck.filter((x) => x === id).length;
    const out = pool.sort((a, b) => n(b) - n(a) || (card(a).level ?? 0) - (card(b).level ?? 0))[0];
    deck.splice(deck.indexOf(out), 1); removed++;
  }
  for (const id of [...REFILL[name], ...REFILL[name]]) {
    while (removed && deck.filter((x) => x === id).length < LIMIT[cls(id)] && !(counts(id) && deck.filter(counts).length >= cap)) { deck.push(id); removed--; }
  }
  const { main, traps } = toDeckList(deck);
  const errs = validateDeck({ main, traps });
  if (errs.length) throw new Error(`${name} ${v}: ${errs.join('; ')}`);
  return deck;
}
const names = Object.keys(ARCHETYPE_DECKS);
const file = `results/elitecap-${bot}.jsonl`;
for (const v of variants) {
  const D = Object.fromEntries([...names, 'goodstuffH'].map((k) => [k, limited(k, v)]));
  const changed = (k: string) => v === 'base' || D[k].join() !== ARCHETYPE_DECKS[k === 'goodstuffH' ? 'goodstuff' : k].join();
  const all = [...names, ...(D.goodstuffH.join() !== D.goodstuff.join() ? ['goodstuffH'] : [])];
  const jobs: Job[] = []; const meta: [string, string][] = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
    const [a, b] = [all[i], all[j]];
    if (a.startsWith('goodstuff') && b.startsWith('goodstuff')) continue;
    if (only && !a.startsWith(only) && !b.startsWith(only)) continue;
    if (v !== 'base' && !changed(a) && !changed(b)) continue;      // unchanged pairs: same as base
    for (let k = 0; k < per; k++) {
      const flip = k % 2 === 1; const [x, y] = flip ? [b, a] : [a, b];
      jobs.push({ id: jobs.length, seed: (7000 + (k >> 1) * 1_000_003 + i * 7919 + j * 104_729) >>> 0, decks: [D[x], D[y]], bots: [bot, bot] }); meta.push([x, y]);
    }
  }
  const t0 = Date.now();
  const res = await runParallel(jobs);
  appendFileSync(file, res.map((r) => JSON.stringify({ v, a: meta[r.id][0], b: meta[r.id][1], winner: r.winner })).join('\n') + '\n');
  const rows = readFileSync(existsSync(file) ? file : '/dev/null', 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { v: string; a: string; b: string; winner: 0 | 1 | null });
  const rate = (k: string) => {
    const mine = rows.filter((r) => (r.a === k || r.b === k) && (r.v === v || (r.v === 'base' && !changed(r.a) && !changed(r.b))) && !(k !== 'goodstuffH' && (r.a === 'goodstuffH' || r.b === 'goodstuffH')));
    return `${((100 * mine.filter((r) => r.winner === (r.a === k ? 0 : 1)).length) / Math.max(1, mine.length)).toFixed(0)}%`;
  };
  console.log(v.padEnd(5), all.map((k) => `${k}${changed(k) && v !== 'base' ? '*' : ''} ${rate(k)}`).join('  '), `(${jobs.length} duels, ${Math.round((Date.now() - t0) / 1000)} s)`);
}
