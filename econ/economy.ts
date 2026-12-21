// Step 3 economy model. Drop weights per card and a Monte Carlo of time-to-collection.
// Run: npx tsx econ/economy.ts   (prints the tables used in the step 3 report)
import { CARDS } from '../engine/cards';
import { EFFECTS } from '../cards/effects';
import { STARTERS } from '../cards/starters';
import { rand } from '../engine/rng';
const makeRng = (seed: number) => { const h = { rng: seed >>> 0 }; return () => rand(h); };

type Tier = 'common' | 'elite' | 'hero' | 'boss';
export const COPY_LIMIT: Record<Tier, number> = { common: 5, elite: 2, hero: 1, boss: 1 };
export const POOL = CARDS.filter((c) => c.cls !== 'ancient');

// Power score inside a tier: patched ATK+HP per Level for monsters, plus a bonus per ability.
// Spells and traps: number of effect verbs. Only the ranking inside a tier is used.
function power(c: typeof CARDS[number]): number {
  const abil = (EFFECTS as Record<string, { abilities?: unknown[] }>)[c.id]?.abilities?.length ?? 0;
  if (c.kind === 'monster') return ((c.atk ?? 0) + (c.hp ?? 0)) / Math.max(1, c.level ?? 1) + 600 * abil;
  return 1 + abil;
}

// Proposed rarity curve: weight of a card within its tier runs from 1.4 (weakest) to 0.6 (strongest).
export function proposedWeights(): Map<string, number> {
  const w = new Map<string, number>();
  for (const tier of ['common', 'elite', 'hero', 'boss'] as Tier[]) {
    for (const kind of ['monster', 'spell', 'trap']) {
      const group = POOL.filter((c) => c.cls === tier && c.kind === kind).sort((a, b) => power(a) - power(b));
      group.forEach((c, i) => w.set(c.id, group.length === 1 ? 1 : 1.4 - (0.8 * i) / (group.length - 1)));
    }
  }
  return w;
}

export interface PackRule {
  name: string;
  size: number;
  slots: (rng: () => number) => Tier[];   // tier of each card in a pack
  weights: Map<string, number> | null;    // null = uniform inside tier
  dupeShards: boolean;                    // extra copies past the playset turn into shards
  craftCost?: Record<Tier, number>;       // shards to craft one copy
  shardValue?: Record<Tier, number>;      // shards from one surplus copy
}

const tierOf = (id: string) => POOL.find((c) => c.id === id)!.cls as Tier;

function pick(rng: () => number, tier: Tier, weights: Map<string, number> | null): string {
  const g = POOL.filter((c) => c.cls === tier);
  const ws = g.map((c) => weights?.get(c.id) ?? 1);
  let r = rng() * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < g.length; i++) { r -= ws[i]; if (r <= 0) return g[i].id; }
  return g[g.length - 1].id;
}

// Simulate one player opening packs per day; returns days to (a) see every card once, (b) own full playsets.
export function simulate(rule: PackRule, packsPerDay: number, seed: number, maxDays = 2000) {
  const rng = makeRng(seed);
  const own = new Map<string, number>();
  for (const id of STARTERS.vanguard.cards) own.set(id, (own.get(id) ?? 0) + 1);
  let shards = 0, daySeen = -1, dayFull = -1, day80 = -1, day20 = -1;
  const total = POOL.length;
  const need = (id: string) => COPY_LIMIT[tierOf(id)];
  for (let day = 1; day <= maxDays; day++) {
    for (let p = 0; p < packsPerDay; p++) {
      for (const tier of rule.slots(rng)) {
        const id = pick(rng, tier, rule.weights);
        const n = own.get(id) ?? 0;
        if (n >= need(id) && rule.dupeShards) shards += rule.shardValue![tier];
        else own.set(id, Math.min(n + 1, need(id)));
      }
    }
    if (rule.dupeShards) {                 // spend shards on the cheapest missing copy, Boss/Hero last
      let progress = true;
      while (progress) {
        progress = false;
        const missing = POOL.filter((c) => (own.get(c.id) ?? 0) < need(c.id))
          .sort((a, b) => rule.craftCost![a.cls as Tier] - rule.craftCost![b.cls as Tier]);
        const c = missing[0];
        if (c && shards >= rule.craftCost![c.cls as Tier]) { shards -= rule.craftCost![c.cls as Tier]; own.set(c.id, (own.get(c.id) ?? 0) + 1); progress = true; }
      }
    }
    const seen = POOL.filter((c) => own.has(c.id)).length;
    const copies = POOL.reduce((a, c) => a + (own.get(c.id) ?? 0), 0);
    const fullCopies = POOL.reduce((a, c) => a + need(c.id), 0);
    if (daySeen < 0 && seen === total) daySeen = day;
    if (day80 < 0 && copies >= 0.8 * fullCopies) day80 = day;
    const missingCards = POOL.filter((c) => (own.get(c.id) ?? 0) < need(c.id)).length;
    if (day20 < 0 && missingCards <= 20) day20 = day;
    if (dayFull < 0 && copies === fullCopies) { dayFull = day; break; }
  }
  return { daySeen, day80, day20, dayFull };
}

const median = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };

export const RULES: PackRule[] = [
  { name: 'As written: 5 cards, any card equally likely, no dupe protection', size: 5,
    slots: (r) => Array.from({ length: 5 }, () => tierOf(POOL[Math.floor(r() * POOL.length)].id)), weights: null, dupeShards: false },
  { name: 'Proposed: 4 Common + 1 rare slot (Elite 91%, Hero 6%, Boss 3%), power-weighted, surplus copies to shards', size: 5,
    slots: (r) => ['common', 'common', 'common', 'common', ((x) => x < 0.03 ? 'boss' : x < 0.09 ? 'hero' : 'elite')(r())],
    weights: proposedWeights(), dupeShards: true,
    craftCost: { common: 20, elite: 100, hero: 400, boss: 800 }, shardValue: { common: 1, elite: 5, hero: 20, boss: 40 } },
];

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const rule of RULES) {
    for (const ppd of [10, 6, 3]) {
      const runs = Array.from({ length: 200 }, (_, i) => simulate(rule, ppd, 1000 + i, 3000));
      console.log(`${rule.name} | ${ppd} packs/day | every card seen ${median(runs.map((r) => r.daySeen))} d | 80% of copies ${median(runs.map((r) => r.day80))} d | 20 cards left ${median(runs.map((r) => r.day20))} d | full playsets ${median(runs.map((r) => r.dayFull))} d`);
    }
  }
}

