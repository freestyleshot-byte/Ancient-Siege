// Writes the per-card drop-rate table and the starting-deck lists for the step 3 report.
import { writeFileSync, mkdirSync } from 'node:fs';
import { POOL, proposedWeights } from './economy';
import { STARTERS } from '../cards/starters';
import { card } from '../engine/cards';
const W = proposedWeights();
const slotShare: Record<string, number> = { common: 4, elite: 0.91, hero: 0.06, boss: 0.03 };
const tierSum: Record<string, number> = {};
for (const c of POOL) tierSum[c.cls] = (tierSum[c.cls] ?? 0) + W.get(c.id)!;
const out = process.argv[2] ?? 'econ/out';
mkdirSync(out, { recursive: true });
const rows = POOL.map((c) => {
  const perPack = slotShare[c.cls] * W.get(c.id)! / tierSum[c.cls];
  return { no: (c as { no?: number }).no, name: c.name, kind: c.kind, cls: c.cls, level: c.level ?? '', weight: W.get(c.id)!.toFixed(2), perPack, packsPerCopy: 1 / perPack };
}).sort((a, b) => (a.no ?? 0) - (b.no ?? 0));
writeFileSync(`${out}/drop-rates.csv`, 'No,Card,Kind,Class,Level,Weight in class,Chance per pack (%),Packs per copy (avg)\n' +
  rows.map((r) => [r.no, `"${r.name}"`, r.kind, r.cls, r.level, r.weight, (100 * r.perPack).toFixed(3), r.packsPerCopy.toFixed(1)].join(',')).join('\n') + '\n');
let md = '# Ancient Siege starting decks (40 cards each)\n';
for (const d of Object.values(STARTERS)) {
  const counts = new Map<string, number>(); for (const id of d.cards) counts.set(id, (counts.get(id) ?? 0) + 1);
  md += `\n## ${d.name}\n${d.theme}\n\n` + [...counts].map(([id, n]) => `- ${n}× ${card(id).name} (${card(id).cls} ${card(id).kind})`).join('\n') + '\n';
}
writeFileSync(`${out}/starting-decks.md`, md);
console.log(rows.filter((r) => r.cls !== 'common').slice(0, 3), rows.length);
