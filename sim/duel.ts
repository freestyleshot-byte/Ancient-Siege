import { apply, createGame } from '../engine/game';
import { defaultTrapCells } from '../engine/legal';
import { randInt } from '../engine/rng';
import type { Action, GameState, PlayerId } from '../engine/types';

export type Bot = (s: GameState, h: { rng: number }) => Action;

export interface DuelResult {
  winner: PlayerId | null; reason: string | null; turns: number; actions: Action[]; final: GameState;
}

/** Plays one full duel headless. The bots' own randomness is seeded separately from the game. */
export function playDuel(seed: number, decks: [string[], string[]], bots: [Bot, Bot], maxActions = 20000): DuelResult {
  let s = createGame({ seed, decks }).state;
  const botRng = { rng: (seed ^ 0x9e3779b9) >>> 0 };
  const actions: Action[] = [];
  const push = (a: Action) => { actions.push(a); s = apply(s, a).state; };
  for (const p of [0, 1] as PlayerId[]) push({ type: 'bindTraps', player: p, cells: defaultTrapCells(p, (n) => randInt(botRng, n), s.players[p].traps.map((t) => t.card?.cardId)) });
  while (s.phase !== 'over' && actions.length < maxActions) push(bots[s.active](s, botRng));
  return { winner: s.winner, reason: s.winReason, turns: s.turn, actions, final: s };
}
