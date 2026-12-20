// Look-ahead bots. Each turn they draft several complete turn plans on a fogged copy of the state,
// play the opponent's Battle Phase reply against each with the greedy policy, and commit to the plan
// whose position is best after that reply. Plans are followed action by action and redrafted if the
// real game diverges (a hidden trap fires, a coin flip goes the other way).
import { apply } from '../engine/game';
import { rand } from '../engine/rng';
import type { Action, GameState, PlayerId } from '../engine/types';
import { archetypeScore, fog, greedyScore, makeChooser, positionalScore, type Scorer } from './bots';
import type { Bot } from './duel';

const greedyChoose = makeChooser(greedyScore, { maxBattleOptions: 40 });

function rollTurn(f: GameState, choose: ReturnType<typeof makeChooser>, h: { rng: number }, me: PlayerId): { plan: Action[]; end: GameState } {
  const plan: Action[] = [];
  let st = f;
  for (let i = 0; i < 120 && st.phase !== 'over' && st.active === me; i++) {
    const a = choose(st, st, h);
    plan.push(a);
    try { st = apply(st, a).state; } catch { break; }
  }
  return { plan, end: st };
}

/** The opponent's Battle Phase on the board we left them, played greedily. */
function opponentReply(st: GameState, h: { rng: number }): GameState {
  if (st.phase === 'over') return st;
  const opp = st.active;
  let r = st;
  try { r = apply(r, { type: 'nextPhase', player: opp }).state; } catch { return st; }
  for (let i = 0; i < 40 && r.phase === 'battle'; i++) {
    const a = greedyChoose(r, r, h);
    if (a.type === 'nextPhase') break;
    try { r = apply(r, a).state; } catch { break; }
  }
  return r;
}

export function makeSearchBot(score: Scorer, plans = 3): Bot {
  let cache: { seed: number; turn: number; plan: Action[]; i: number } | null = null;
  return (s: GameState, h: { rng: number }): Action => {
    const me = s.active;
    if (cache && cache.seed === s.seed && cache.turn === s.turn && cache.i < cache.plan.length) {
      const a = cache.plan[cache.i++];
      try { apply(s, a); return a; } catch { /* diverged: redraft below */ }
    }
    const f = fog(s, me);
    const local = { rng: (s.turn * 40503 + 7) >>> 0 };
    let best: { plan: Action[]; v: number } | null = null;
    for (let k = 0; k < plans; k++) {
      const sigma = k === 0 ? 0 : 600;
      const choose = makeChooser(score, { maxBattleOptions: 40, noise: sigma ? () => (rand(local) - 0.5) * sigma : undefined });
      const { plan, end } = rollTurn(f, choose, local, me);
      if (!plan.length) continue;
      const v = end.phase === 'over' ? score(end, me) : score(opponentReply(end, local), me);
      if (!best || v > best.v) best = { plan, v };
    }
    if (!best) return { type: 'endTurn', player: me };
    cache = { seed: s.seed, turn: s.turn, plan: best.plan, i: 1 };
    const a = best.plan[0];
    try { apply(s, a); return a; } catch { cache = null; return makeChooser(score)(s, f, h); }
  };
}

export const SEARCH_BOTS = {
  positional: makeSearchBot(positionalScore),
  archetype: makeSearchBot(archetypeScore),
};
