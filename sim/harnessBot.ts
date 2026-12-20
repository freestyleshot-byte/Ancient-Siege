// A deliberately simple bot for the headless harness: it exists to drive full duels
// through every rule path, not to play well. The real bots arrive in step 1c.
import { ancientCell, manhattan } from '../engine/board';
import { card } from '../engine/cards';
import { getUnit } from '../engine/game';
import { legalActions, unitActions } from '../engine/legal';
import { randInt } from '../engine/rng';
import type { Action, GameState, PlayerId } from '../engine/types';

export function harnessMove(s: GameState, h: { rng: number }): Action {
  const p = s.active;
  const opp: PlayerId = p === 0 ? 1 : 0;
  const acts = legalActions(s);
  if (s.phase === 'main1' || s.phase === 'main2') {
    const summons = acts.filter((a) => a.type === 'summon');
    const traps = acts.filter((a) => a.type === 'setTrap');
    const talent = acts.filter((a) => a.type === 'spendTalent');
    const casts = acts.filter((a) => a.type === 'cast' || a.type === 'use');
    if (casts.length && randInt(h, 3) === 0) return casts[randInt(h, casts.length)];
    if (talent.length) return talent[0];
    if (summons.length && randInt(h, 5) > 0) return summons[randInt(h, summons.length)];
    if (traps.length) return traps[randInt(h, traps.length)];
    return s.phase === 'main1' ? { type: 'nextPhase', player: p } : { type: 'endTurn', player: p };
  }
  // Battle: each unit takes its best-looking action; ancient hits first, then kills, then advance.
  const ready = s.units.filter((u) => u.owner === p && !u.acted && !u.summonedInMain2);
  if (!ready.length) return { type: 'nextPhase', player: p };
  const u = ready[0];
  const opts = unitActions(s, u.uid);
  const goal = ancientCell(opp);
  const score = (a: Action) => {
    if (a.type !== 'act') return -1e9;
    const end = a.path?.length ? a.path[a.path.length - 1] : u.pos;
    let v = -manhattan(end, goal) * 10 + rand01(h);
    if (a.ability) v += 500 + rand01(h) * 1000;
    if (a.attack) {
      if ('ancient' in a.attack) v += 100000;
      else {
        const t = getUnit(s, a.attack.unit)!;
        v += 1000 + (t.hp <= u.atk ? 5000 + (card(t.cardId).level ?? 0) * 100 : 0);
      }
    }
    return v;
  };
  let best = opts[0];
  for (const a of opts) if (score(a) > score(best)) best = a;
  return best;
}

function rand01(h: { rng: number }) { return randInt(h, 1000) / 1000; }
