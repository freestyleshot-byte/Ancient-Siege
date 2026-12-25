import {legalActions} from '../engine/legal';
// The Easy bot: a beginner. It knows the greedy bot's idea of a good trade but judges badly, forgets things and
// often leaves Energy unspent. Its randomness comes from the duel's bot RNG, so duels stay replayable.
import { rand } from '../engine/rng';
import type { Action, GameState } from '../engine/types';
import { fog, greedyScore, makeChooser } from './bots';
import type { Bot } from './duel';

/** How often it stops playing cards early, leaves a monster idle, and how far off its judgement can be. */
export const EASY = { stopEarly: 0.3, idle: 0.25, misjudge: 2600 };

export const easyBot: Bot = (s: GameState, h: { rng: number }): Action => {
  const me = s.active;
  if (s.players[me].spells.some(sp=>s.flags['sustain:'+sp.card.uid]===s.turn))return legalActions(s)[0];
  if (s.phase === 'main1' && rand(h) < EASY.stopEarly) return { type: 'nextPhase', player: me };
  if (s.phase === 'battle') {
    const ready = s.units.filter((u) => u.owner === me && !u.acted && !u.summonedInMain2);
    if (ready.length && rand(h) < EASY.idle) return { type: 'act', player: me, unit: ready[0].uid } as Action;
  }
  const choose = makeChooser(greedyScore, { maxBattleOptions: 30, noise: () => (rand(h) - 0.5) * EASY.misjudge });
  return choose(s, fog(s, me), h);
};
