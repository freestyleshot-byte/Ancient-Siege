// Does the archetype-aware bot pilot archetype decks better than the positional bot? npm run archcheck -- [seeds]
import { validateDeck } from '../engine/deck';
import { ARCHETYPE_DECKS } from './archetypes';
import { randomDeck } from './decks';
import { runParallel } from './parallel';
import type { Job } from './worker';

const n = Number(process.argv[2] ?? 50);
const pilots = ['archetype', 'positional'];
const jobs: Job[] = [];
const keys: string[] = [];
let id = 0;
for (const [name, deck] of Object.entries(ARCHETYPE_DECKS)) {
  const errs = validateDeck(deck);
  if (errs.length) throw new Error(`${name}: ${errs.join('; ')}`);
  for (const pilot of pilots) for (let i = 0; i < n; i++) {
    const seed = 8000 + i;
    const opp = randomDeck(seed * 3, ['monster', 'spell', 'trap']);
    jobs.push({ id: id++, seed, decks: [deck, opp], bots: [pilot, 'greedy'] }); keys.push(`${name}|${pilot}|0`);
    jobs.push({ id: id++, seed, decks: [opp, deck], bots: ['greedy', pilot] }); keys.push(`${name}|${pilot}|1`);
  }
}
const res = await runParallel(jobs);
const tally = new Map<string, [number, number]>();
res.forEach((r, i) => {
  const [name, pilot, seat] = keys[i].split('|');
  const k = `${name} piloted by ${pilot}`;
  const t = tally.get(k) ?? [0, 0];
  if (r.winner === Number(seat)) t[0]++;
  t[1]++;
  tally.set(k, t);
});
for (const [k, [w, g]] of tally) console.log(`${k}: ${w}/${g} (${((100 * w) / g).toFixed(1)}%) vs random decks on greedy`);
