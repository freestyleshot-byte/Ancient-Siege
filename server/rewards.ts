import { randomUUID } from 'node:crypto';
import { createGame, apply } from '../engine/game';
import type { Action, GameState } from '../engine/types';
import type { Accounts } from './accounts';

export function eligible(s: GameState, actions: Action[], connected: boolean) {
  return (
    connected &&
    s.phase === 'over' &&
    s.winner !== null &&
    ['ancient destroyed', 'deck out'].includes(s.winReason ?? '') &&
    [0, 1].every(
      (p) => actions.filter((a) => a.player === p && ['act', 'summon', 'cast'].includes(a.type)).length >= 3,
    )
  );
}
export function settle(
  db: Accounts,
  names: string[],
  decks: [string[], string[]],
  log: Action[],
  s: GameState,
  connected: boolean,
  id = randomUUID(),
) {
  if (!eligible(s, log, connected)) return [];
  let replay = createGame({ seed: s.seed, decks }).state;
  for (const a of log) replay = apply(replay, a).state;
  if (replay.winner !== s.winner || replay.winReason !== s.winReason || replay.turn !== s.turn)
    throw Error('Replay mismatch');
  return db.reward(id, names, replay.winner!);
}
