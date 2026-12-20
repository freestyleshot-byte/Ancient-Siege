// Head-to-head check of the bots: npm run tourney -- [duelsPerPairing]
import { harnessMove } from './harnessBot';
import { BOTS } from './bots';
import { randomDeck } from './decks';
import { playDuel, type Bot } from './duel';

const n = Number(process.argv[2] ?? 20);
const all: Record<string, Bot> = { harness: harnessMove, ...BOTS };
const pairs: [string, string][] = [['greedy', 'harness'], ['positional', 'greedy'], ['archetype', 'greedy'], ['archetype', 'positional']];
for (const [a, b] of pairs) {
  let wins = 0, games = 0, turns = 0;
  const t0 = Date.now();
  for (let i = 0; i < n; i++) {
    const seed = 5000 + i;
    const decks: [string[], string[]] = [randomDeck(seed * 2, ['monster', 'spell', 'trap']), randomDeck(seed * 2 + 1, ['monster', 'spell', 'trap'])];
    // both seats, same decks swapped, so deck and seat luck cancel
    for (const flip of [false, true]) {
      const bots: [Bot, Bot] = flip ? [all[b], all[a]] : [all[a], all[b]];
      const r = playDuel(seed, flip ? [decks[1], decks[0]] : decks, bots);
      const aSeat = flip ? 1 : 0;
      if (r.winner === aSeat) wins++;
      games++; turns += r.turns;
    }
  }
  console.log(`${a} vs ${b}: ${wins}/${games} (${Math.round((100 * wins) / games)}%), avg ${Math.round(turns / games)} turns, ${Math.round((Date.now() - t0) / games)} ms/duel`);
}
