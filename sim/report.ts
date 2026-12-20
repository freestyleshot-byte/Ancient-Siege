// Summarise a results/*.jsonl file: deck win rates, matrix extremes, seat, length, deck-outs.
import { readFileSync } from 'node:fs';
const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const w: Record<string, [number, number]> = {}; let first = 0, decided = 0, deck = 0; const turns: number[] = [];
const pair: Record<string, [number, number]> = {};
for (const r of rows) {
  for (const d of [r.a, r.b]) w[d] ??= [0, 0];
  w[r.a][1]++; w[r.b][1]++; turns.push(r.turns);
  if (r.reason && /deck/i.test(r.reason)) deck++;
  if (r.winner === null) continue;
  decided++; const win = r.winner === 0 ? r.a : r.b; w[win][0]++; if (r.winner === r.first) first++;
  const k = [r.a, r.b].sort().join(' v '); pair[k] ??= [0, 0]; pair[k][[r.a, r.b].sort()[0] === win ? 0 : 1]++;
}
turns.sort((a, b) => a - b);
console.log(`${rows.length} duels; first player won ${(100 * first / decided).toFixed(1)}%; median ${turns[turns.length >> 1]} player-turns; deck-outs ${(100 * deck / rows.length).toFixed(1)}%; no winner ${rows.length - decided}`);
for (const [d, [x, n]] of Object.entries(w).sort((a, b) => b[1][0] / b[1][1] - a[1][0] / a[1][1])) console.log(`${d.padEnd(10)} ${(100 * x / n).toFixed(1)}%`);
const lop = Object.entries(pair).map(([k, [x, y]]) => [k, x / (x + y)] as const).filter(([, p]) => p > 0.8 || p < 0.2);
console.log('lopsided (>80%):', lop.map(([k, p]) => `${k} ${(100 * p).toFixed(0)}%`).join(', '));
