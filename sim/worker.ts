// Worker thread: plays a batch of duels and posts results back.
import { parentPort, workerData } from 'node:worker_threads';
import { BOTS } from './bots';
import { SEARCH_BOTS } from './search';
import { easyBot } from './easy';
import { harnessMove } from './harnessBot';
import { playDuel, type Bot } from './duel';

export interface Job { id: number; seed: number; decks: [string[], string[]]; bots: [string, string] }
export interface JobResult { id: number; winner: 0 | 1 | null; reason: string | null; turns: number; first: 0 | 1; drawn: [string[], string[]]; ms: number }

const ALL: Record<string, Bot> = { harness: harnessMove, easy: easyBot, ...BOTS, ...SEARCH_BOTS };
const jobs: Job[] = workerData.jobs;
for (const j of jobs) {
  const t0 = Date.now();
  const r = playDuel(j.seed, j.decks, [ALL[j.bots[0]], ALL[j.bots[1]]]);
  // cards each player saw (hand + played), for per-card win-rate deltas in step 2
  const drawn = [0, 1].map((p) => {
    const ps = r.final.players[p];
    const seen = new Set<string>();
    for (const c of [...ps.hand, ...ps.graveyard, ...ps.banished]) seen.add(c.cardId);
    for (const u of r.final.units) if (u.owner === p && !u.token) seen.add(u.cardId);
    for (const sp of ps.spells) seen.add(sp.card.cardId);
    return [...seen];
  }) as [string[], string[]];
  const res: JobResult = { id: j.id, winner: r.winner, reason: r.reason, turns: r.turns, first: r.final.first, drawn, ms: Date.now() - t0 };
  parentPort!.postMessage(res);
}
