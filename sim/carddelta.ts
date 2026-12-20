// Per-card win delta, controlled for deck: within each deck, win rate when the card was drawn minus when it was not.
import { readFileSync } from 'node:fs';
import { card } from '../engine/cards';
import { ARCHETYPE_DECKS } from './archetypes';
const rows = process.argv.slice(2).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)));
const s = new Map<string, number[]>(); // key deck|card -> [drawnWins, drawnN, notWins, notN]
for (const r of rows) { if (r.winner === null || !r.drawn) continue;
  for (const p of [0, 1]) { const deck = p ? r.b : r.a; const won = r.winner === p ? 1 : 0; const dr = new Set<string>(r.drawn[p]);
    for (const id of new Set(ARCHETYPE_DECKS[deck])) { const k = `${deck}|${id}`; const x = s.get(k) ?? [0, 0, 0, 0];
      if (dr.has(id)) { x[0] += won; x[1]++; } else { x[2] += won; x[3]++; } s.set(k, x); } } }
const per = new Map<string, { d: number; w: number }>();
for (const [k, [a, b, c, d]] of s) { if (b < 50 || d < 50) continue; const id = k.split('|')[1]; const delta = a / b - c / d; const w = Math.min(b, d);
  const x = per.get(id) ?? { d: 0, w: 0 }; x.d += delta * w; x.w += w; per.set(id, x); }
const out = [...per].map(([id, x]) => ({ id, d: x.d / x.w })).sort((a, b) => b.d - a.d);
const fmt = (o: typeof out) => o.map((x) => `${card(x.id).name} ${x.d >= 0 ? '+' : ''}${(100 * x.d).toFixed(1)}`).join('; ');
console.log(`cards measured: ${out.length}`); console.log('TOP', fmt(out.slice(0, 12))); console.log('BOTTOM', fmt(out.slice(-12)));
