// Headless CLI: npm run duel -- [count] [startSeed]
import { harnessMove } from './harnessBot';
import { randomDeck } from './decks';
import { playDuel } from './duel';

const n = Number(process.argv[2] ?? 20);
const start = Number(process.argv[3] ?? 1);
const t0 = Date.now();
const res = { win0: 0, win1: 0, firstWins: 0, deckOut: 0, turns: [] as number[] };
for (let i = 0; i < n; i++) {
  const seed = start + i;
  const r = playDuel(seed, [randomDeck(seed * 2, ['monster', 'spell', 'trap']), randomDeck(seed * 2 + 1, ['monster', 'spell', 'trap'])], [harnessMove, harnessMove]);
  if (r.winner === 0) res.win0++; else if (r.winner === 1) res.win1++;
  if (r.winner === r.final.first) res.firstWins++;
  if (r.reason === 'deck out') res.deckOut++;
  res.turns.push(r.turns);
}
res.turns.sort((a, b) => a - b);
console.log(JSON.stringify({
  duels: n, ms: Date.now() - t0, firstSeatWins: res.firstWins, deckOuts: res.deckOut,
  medianTurns: res.turns[Math.floor(n / 2)], minTurns: res.turns[0], maxTurns: res.turns[n - 1],
}));
