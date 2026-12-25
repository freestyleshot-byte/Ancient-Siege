// Test of a deck rule "pick N monster types (or attributes); every monster must have at least one of them".
// For each limit it looks for the strongest pile of good cards that still fits, because players would do the same,
// and it trims the theme decks to fit too. No rule is changed.
// Usage: tsx sim/typecap.ts search <bot> <variant,...>            variants: free, t1, t2, t3, a1, a2, a3
//        tsx sim/typecap.ts themes                                 what each theme deck would lose
//        tsx sim/typecap.ts confirm <bot> <duelsPerMatchup> <variant,...>   best piles from results/typecap-best.json
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import cards from '../cards/cards.json';
import { card } from '../engine/cards';
import { validateDeck } from '../engine/deck';
import { ARCHETYPE_DECKS as A } from './archetypes';
import { runParallel } from './parallel';
import type { Job } from './worker';

type C = { id: string; cls: string; kind: string; level: number; atk: number; hp: number; types: string[]; attribute: string };
const all = (cards as unknown as C[]).filter((c) => c.kind === 'monster').map((c) => card(c.id) as unknown as C);
const LIMIT: Record<string, number> = { common: 5, elite: 2, hero: 1, boss: 1 };
const FOES = Object.keys(A).filter((k) => k !== 'goodstuff');
const BEST = 'results/typecap-best.json';
const isMon = (id: string) => card(id).kind === 'monster';
const tags = (id: string, v: string): string[] => { const c = card(id) as unknown as C; return v[0] === 'a' ? [c.attribute] : c.types; };
const fits = (id: string, v: string, set: string[]) => v === 'free' || tags(id, v).some((t) => set.includes(t));
const worth = (c: C) => (1.2 * c.atk + c.hp) / (c.level + 2);

function fill(deck: string[], pool: C[], target: number) {
  for (const c of pool) while (deck.filter(isMon).length < target && deck.filter((x) => x === c.id).length < LIMIT[c.cls]) deck.push(c.id);
}
/** Two ways to build the pile: keep what fits of Goodstuff and top up; or bosses + heroes + the best-value Commons. */
function piles(v: string, set: string[]): string[][] {
  const ok = all.filter((c) => fits(c.id, v, set)); const by = (cls: string) => ok.filter((c) => c.cls === cls).sort((a, b) => worth(b) - worth(a));
  const size = A.goodstuff.filter(isMon).length;
  const keep = A.goodstuff.filter((id) => !isMon(id) || fits(id, v, set));
  const commons = by('common').filter((c) => c.atk >= 500);
  fill(keep, [...commons, ...by('elite')], size);
  const spare = A.goodstuff.filter((id) => !isMon(id));
  const fresh = [...by('boss').slice(0, 3), ...by('hero').slice(0, 3)].map((c) => c.id);
  fill(fresh, [...commons.slice(0, 5), ...by('elite').slice(0, 2), ...commons.slice(5), ...by('elite').slice(2)], size);
  return [keep, [...fresh, ...spare]].filter((d) => validateDeck(d).length === 0);
}
const combos = (xs: string[], n: number): string[][] => n === 0 ? [[]] : xs.flatMap((x, i) => combos(xs.slice(i + 1), n - 1).map((r) => [x, ...r]));

/** The theme deck under the limit: keep the N tags that save most of it, top up with its own Commons, then the best that fit. */
export function trimmed(name: string, v: string): { deck: string[]; lost: number; set: string[] } {
  const base = A[name]; if (v === 'free') return { deck: base, lost: 0, set: [] };
  const mons = base.filter(isMon); const pool = [...new Set(mons.flatMap((id) => tags(id, v)))];
  const n = Math.min(Number(v.slice(1)), pool.length);
  const sets = combos(pool, n).map((s) => ({ s, k: mons.filter((id) => fits(id, v, s)).length })).sort((a, b) => b.k - a.k);
  for (const { s: set } of sets) {
  const deck = base.filter((id) => !isMon(id) || fits(id, v, set)); const lost = base.length - deck.length;
  const own = [...new Set(deck.filter(isMon))].map((id) => card(id) as unknown as C).filter((c) => c.cls === 'common');
  const rest = all.filter((c) => c.cls === 'common' && fits(c.id, v, set)).sort((a, b) => worth(b) - worth(a));
  fill(deck, [...own, ...rest, ...all.filter((c) => c.cls === 'elite' && fits(c.id, v, set))], mons.length);
  if (!validateDeck(deck).length) return { deck, lost, set };
  }
  throw new Error(`${name} ${v}: no legal deck`);
}
async function rate(decks: string[][], v: string, bot: string, per: number, salt: number): Promise<{ avg: number; foes: number[] }[]> {
  const jobs: Job[] = []; const meta: { d: number; f: number; seat: number }[] = [];
  const foe = FOES.map((f) => trimmed(f, v).deck);
  decks.forEach((deck, d) => foe.forEach((fd, f) => { for (let k = 0; k < per; k++) { const seat = k % 2;
    jobs.push({ id: jobs.length, seed: (salt + (k >> 1) * 1_000_003 + f * 7919) >>> 0, decks: seat ? [fd, deck] : [deck, fd], bots: [bot, bot] }); meta.push({ d, f, seat }); } }));
  const w = decks.map(() => FOES.map(() => 0));
  for (const r of await runParallel(jobs)) { const m = meta[r.id]; if (r.winner === m.seat) w[m.d][m.f]++; }
  return w.map((x) => ({ avg: (100 * x.reduce((a, b) => a + b, 0)) / (per * FOES.length), foes: x.map((y) => (100 * y) / per) }));
}

const [mode, ...rest] = process.argv.slice(2);
const load = (): Record<string, { set: string[]; deck: string[] }> => (existsSync(BEST) ? JSON.parse(readFileSync(BEST, 'utf8')) : {});
if (mode === 'themes') {
  for (const v of ['t1', 't2', 't3', 'a1', 'a2', 'a3']) console.log(v, FOES.map((f) => { const t = trimmed(f, v); return `${f} -${t.lost}`; }).join('  '), ` goodstuff -${trimmed('goodstuff', v).lost}`);
} else if (mode === 'search') {
  const [bot, vs] = [rest[0], rest[1].split(',')];
  for (const v of vs) {
    const t0 = Date.now(); const pool = [...new Set(all.flatMap((c) => tags(c.id, v)))];
    let sets = v === 'free' ? [[]] : combos(pool, Number(v.slice(1)));
    // only the sets with the most raw value are worth playing
    const value = (s: string[]) => all.filter((c) => fits(c.id, v, s)).map(worth).sort((a, b) => b - a).slice(0, 14).reduce((a, b) => a + b, 0);
    sets = sets.sort((a, b) => value(b) - value(a)).slice(0, 16);
    const cand = sets.flatMap((s) => piles(v, s).map((deck) => ({ set: s, deck })));
    if (v === 'free') cand.push({ set: [], deck: A.goodstuff });
    const first = await rate(cand.map((c) => c.deck), v, bot, 4, 5000);
    const top = cand.map((c, i) => ({ ...c, r: first[i].avg })).sort((a, b) => b.r - a.r).slice(0, 5);
    const second = await rate(top.map((c) => c.deck), v, bot, 16, 900_000);           // fresh seeds, so luck in round one doesn't count
    const fin = top.map((c, i) => ({ ...c, r: second[i].avg })).sort((a, b) => b.r - a.r);
    const cur = load(); cur[v] = { set: fin[0].set, deck: fin[0].deck }; writeFileSync(BEST, JSON.stringify(cur));
    console.log(v.padEnd(5), `${cand.length} piles, best:`, fin.slice(0, 3).map((f) => `${f.r.toFixed(0)}% [${f.set.join('+')}]`).join('  '), `(${Math.round((Date.now() - t0) / 1000)} s)`);
  }
} else if (mode === 'confirm') {
  const [bot, per, vs] = [rest[0], Number(rest[1]), rest[2].split(',')]; const best = load();
  for (const v of vs) { const [r] = await rate([best[v].deck], v, bot, per, 77_000_000);
    console.log(v.padEnd(5), `pile [${best[v].set.join('+')}] ${r.avg.toFixed(0)}%`, FOES.map((f, i) => `${f} ${r.foes[i].toFixed(0)}`).join(' ')); }
}
