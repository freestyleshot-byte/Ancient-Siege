// Summarise results/traps-*.jsonl: win rate of each trap slot (3 copies) in each starter, vs the starter's own slot.
import { readFileSync } from 'node:fs';
const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const t: Record<string, Record<string, [number, number]>> = {};
for (const r of rows) { (t[r.trap] ??= {})[r.s] ??= [0, 0]; t[r.trap][r.s][0] += r.won ? 1 : 0; t[r.trap][r.s][1]++; }
const ss = [...new Set(rows.map((r) => r.s))].sort();
const pct = (x?: [number, number]) => (x ? (100 * x[0] / x[1]).toFixed(0).padStart(4) + '%' : '    -');
console.log('trap'.padEnd(20), ss.map((s) => s.padStart(6)).join(' '), '   avg   n');
const lines = Object.entries(t).map(([k, v]) => { const all = Object.values(v).reduce((a, b) => [a[0] + b[0], a[1] + b[1]], [0, 0]); return [k, v, all[0] / all[1], all[1]] as const; }).sort((a, b) => b[2] - a[2]);
for (const [k, v, avg, n] of lines) console.log(k.padEnd(20), ss.map((s) => pct(v[s])).join('  '), (100 * avg).toFixed(1).padStart(6) + '%', n);
