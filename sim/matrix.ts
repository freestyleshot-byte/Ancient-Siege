import { ARCHETYPE_DECKS } from './archetypes';
import { BOTS } from './bots';
import { SEARCH_BOTS } from './search';
import { playDuel, type Bot } from './duel';
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
const [offset, workers, group = 'arch', through = '300'] = process.argv.slice(2);
const pool: Record<string, string[]> = group === 'arch' ? ARCHETYPE_DECKS : (await import('../cards/basic')).basic;
const out = 'results/' + group + offset + '.jsonl';
const done = new Set(
  existsSync(out)
    ? readFileSync(out, 'utf8')
        .trim()
        .split('\n')
        .filter(Boolean)
        .map((x) => JSON.parse(x).seed)
    : [],
);
let i = 0;
for (let round = 0; round < Number(through); round++)
  for (const a in pool)
    for (const b in pool)
      if (a < b)
        for (const seat of [0, 1]) {
          const seed = 100000 + 7919 * i++;
          if ((i - 1) % Number(workers) !== Number(offset) || done.has(seed)) continue;
          const hard = round % 6 === 5;
          const names = seat ? [b, a] : [a, b];
          const seen = [new Set<string>(), new Set<string>()];
          const bot: Bot = (s, h) => {
            for (const p of [0, 1]) for (const c of s.players[p].hand) seen[p].add(c.cardId);
            return (hard ? SEARCH_BOTS.archetype : BOTS.greedy)(s, h);
          };
          const r = playDuel(seed, [pool[names[0]], pool[names[1]]], [bot, bot]);
          if (r.winner === null) throw Error('Unfinished ' + seed);
          appendFileSync(
            out,
            JSON.stringify({
              seed,
              hard,
              names,
              win: r.winner,
              first: r.final.first,
              turns: r.turns,
              reason: r.reason,
              drawn: seen.map((s) => [...s]),
            }) + '\n',
          );
        }
