// The three bots from the brief. All share one loop: for each decision, try every legal action
// on a "fogged" copy of the state (opponent's set traps removed, RNG reseeded, so a bot can never
// see hidden cards or future coin flips) and keep the action whose result scores best.
// They differ only in how they score a board.
import { ancientCell, manhattan } from '../engine/board';
import { card } from '../engine/cards';
import { apply } from '../engine/game';
import { cloneState } from '../engine/clone';
import { atkOf, def, getUnit, hasStatus, maxHpOf, other, speedOf, withModsCache } from '../engine/interp';
import { legalActions } from '../engine/legal';
import type { Action, GameState, PlayerId, Unit } from '../engine/types';
import type { Bot } from './duel';

export type Scorer = (s: GameState, me: PlayerId) => number;

// ---------------------------------------------------------------- scoring

const WIN = 1e9;
/** How far a unit is toward the enemy Ancient, 0 at home and 1 on the enemy summon row. */
const progress = (u: Unit) => (u.owner === 0 ? (u.pos.r - 4) / 11 : (15 - u.pos.r) / 11);

function unitValue(s: GameState, u: Unit): number {
  const d = def(u);
  let v = atkOf(s, u) * 1.0 + Math.max(0, u.hp) * 0.6 + (d.level ?? 0) * 150;
  if (u.token) v *= 0.6;
  if (u.talent) v += 1500;
  if (hasStatus(u, 'pinned') || hasStatus(u, 'noAct')) v *= 0.7;
  const inf = u.statuses.find((x) => x.k === 'infection');
  if (inf) v -= (maxHpOf(s, u) * (inf.n ?? 0)) / 100;
  return v;
}

/** Greedy: material and Ancient HP only, the "best immediate trade" baseline. */
export const greedyScore: Scorer = (s, me) => {
  if (s.winner !== null) return s.winner === me ? WIN : -WIN;
  const op = other(me);
  let v = (s.players[me].ancientHp - s.players[op].ancientHp) * 1.2;
  for (const u of s.units) v += (u.owner === me ? 1 : -1) * (unitValue(s, u) + progress(u) * 120); // a nudge forward, so trades happen
  for (const q of [me, op]) {
    const ps = s.players[q];
    const sign = q === me ? 1 : -1;
    v += sign * (ps.talent * 1500 + ps.shards * 90 + ps.hand.length * 250 + ps.spells.length * 300);
  }
  return v;
};


// Tuned 2026-12-20 with look-ahead search: of the positional terms only the threat on each Ancient helped.
export const W = { bridge: 0, progress: 0, threat: 0, bridgeCell: 0, exposure: 0, ancientThreat: 0.5 };

/** Positional: greedy plus advancement, bridges, threat on Ancients and exposure. */
export const positionalScore: Scorer = (s, me) => positionalWith(W)(s, me);

export const positionalWith = (W: Record<string, number>): Scorer => (s, me) => {
  let v = greedyScore(s, me);
  if (Math.abs(v) >= WIN) return v;
  const op = other(me);
  v += W.bridge * (s.players[me].bridges.filter(Boolean).length - s.players[op].bridges.filter(Boolean).length);
  for (const u of s.units) {
    const mine = u.owner === me;
    const sign = mine ? 1 : -1;
    const atk = atkOf(s, u);
    v += sign * progress(u) * atk * W.progress;
    // threat on the enemy Ancient next turn: within Speed + reach of attack distance 2
    const enemyAnc = ancientCell(other(u.owner));
    const reach = speedOf(s, u) + (def(u).attack === 'ranged' ? Math.min(2, def(u).range ?? 1) : 1);
    if (def(u).attack !== 'none' && manhattan(u.pos, enemyAnc) <= reach + 1) v += sign * atk * W.threat;
    // holding a bridge cell
    if ([1, 3, 5].includes(u.pos.c) && u.pos.r >= 8 && u.pos.r <= 11) v += sign * W.bridgeCell;
  }
  // threat map, both ways: expected losses next turn from units that can reach each other
  v += threatBalance(s, me, W);
  return v;
};

/** Damage each side can bring onto each enemy unit (and Ancient) on its next turn, as expected losses. */
function threatBalance(s: GameState, me: PlayerId, W: Record<string, number>): number {
  let v = 0;
  for (const side of [me, other(me)] as PlayerId[]) {
    const sign = side === me ? -1 : 1;          // my units under threat cost me; enemy units under threat help me
    const attackers = s.units.filter((e) => e.owner !== side && def(e).attack !== 'none');
    for (const u of s.units.filter((x) => x.owner === side)) {
      let incoming = 0;
      for (const e of attackers) {
        const r = speedOf(s, e) + (def(e).attack === 'ranged' ? def(e).range ?? 1 : 1);
        if (manhattan(e.pos, u.pos) <= r) incoming += atkOf(s, e);
      }
      if (incoming) v += sign * unitValue(s, u) * Math.min(1, incoming / Math.max(1, u.hp)) * W.exposure;
    }
    // the side's own Ancient
    const anc = ancientCell(side);
    let onAncient = 0;
    for (const e of attackers) {
      const r = speedOf(s, e) + (def(e).attack === 'ranged' ? Math.min(2, def(e).range ?? 1) : 1);
      if (manhattan(e.pos, anc) <= r + 1) onAncient += atkOf(s, e);
    }
    v += sign * onAncient * W.ancientThreat;
  }
  return v;
}

/** Archetype-aware: positional plus plans that pay off over several turns. */
export const archetypeScore: Scorer = (s, me) => archetypeWith(1)(s, me);

export const archetypeWith = (k: number): Scorer => (s, me) => {
  const pos = positionalScore(s, me);
  if (Math.abs(pos) >= WIN) return pos;
  let v = 0;
  const ps = s.players[me];
  const mine = s.units.filter((u) => u.owner === me);
  const inHand = (id: string) => ps.hand.some((c) => c.cardId === id);
  const inDeck = (id: string) => ps.deck.some((c) => c.cardId === id);
  const onField = (id: string) => mine.find((u) => u.cardId === id && !u.tokenOf);
  // tribute chain: Asylum -> Stray -> Firesage
  if (onField('asylum-demon') && (inHand('stray-demon') || inDeck('stray-demon'))) v += 2200;
  if (onField('stray-demon') && (inHand('demon-firesage') || inDeck('demon-firesage'))) v += 2800;
  // Dragon Egg waiting for a Dragon in hand
  if (mine.some((u) => u.tokenOf?.name === 'Dragon Egg') && ps.hand.some((c) => card(c.cardId).types?.includes('Dragon'))) v += 2500;
  // recursion engines make the Graveyard worth something
  const engines = mine.filter((u) => ['necromancer', 'gravelord-nyx'].includes(u.cardId)).length
    + ps.spells.filter((x) => x.card.cardId === 'corruption').length + (inHand('divine-blessing') ? 1 : 0);
  if (engines) {
    const gyMonsters = ps.graveyard.filter((c) => card(c.cardId).kind === 'monster');
    v += engines * Math.min(6, gyMonsters.length) * 350;
    if (onField('gravelord-nyx')) v += Object.keys(s.corpses).length * 200;
  }
  // equips on the right hosts, Priest charges still to spend
  for (const sp of ps.spells) {
    if (sp.charges) v += sp.charges * 500;
    const host = sp.host ? getUnit(s, sp.host) : undefined;
    if (host && host.owner === me) v += 400;
  }
  // Talent: an unlocked Hero is a standing threat; keep one in reserve for cards that cost Talent
  for (const u of mine) if (def(u).cls === 'hero' && u.talent) v += 1800;
  const talentCards = ps.hand.filter((c) => ['divine-blessing', 'chaos-storm', 'hells-judgement'].includes(c.cardId)).length
    + (onField('four-ministers') ? 1 : 0);
  if (talentCards && ps.talent === 0) v -= 1200;
  // Priest decks want a Priest on the field to switch their spells on
  const priestSpells = ps.hand.filter((c) => card(c.cardId).text.includes('Priest Effect')).length;
  if (priestSpells && mine.some((u) => def(u).types?.includes('Priest'))) v += priestSpells * 400;
  // swarm and pack decks want bodies next to each other
  if (ps.spells.some((x) => x.card.cardId === 'pack-instinct') || ps.field?.cardId === 'castle') v += mine.length * 200;
  return pos + k * v;
};

// ---------------------------------------------------------------- the shared decision loop

/** A copy of the state with everything this player could not know removed. */
export function fog(s: GameState, me: PlayerId): GameState {
  const f = cloneState(s);
  for (const t of f.players[other(me)].traps) t.card = null;
  f.rng = (f.turn * 2654435761) >>> 0; // future coin flips are unknown to the bot
  return f;
}

function tryAction(f: GameState, a: Action): GameState | null {
  try { return apply(f, a).state; } catch { return null; }
}

export function makeBot(rawScore: Scorer, opts: { maxBattleOptions?: number } = {}): Bot {
  const choose = makeChooser(rawScore, opts);
  return (s: GameState, h: { rng: number }): Action => choose(s, fog(s, s.active), h);
}

/** One decision: best-scoring legal action on the fogged state `f` (s is only used for its legal actions). */
export function makeChooser(rawScore: Scorer, opts: { maxBattleOptions?: number; noise?: () => number } = {}) {
  const score: Scorer = (st, me) => withModsCache(() => rawScore(st, me)) + (opts.noise ? opts.noise() : 0);
  return (s: GameState, f: GameState, h: { rng: number }): Action => {
    const me = s.active;
    const acts = legalActions(s);
    if (acts[0]?.type === 'useSpell' && ['Sustain', 'Decline'].includes(acts[0].ability)) return acts[0];
    const base = score(f, me);
    if (s.phase === 'battle') {
      // act with one unit at a time, the one closest to the enemy first
      const ready = s.units.filter((u) => u.owner === me && (!u.acted || acts.some(a=>a.type==='act'&&a.unit===u.uid)) && !u.summonedInMain2)
        .sort((a, b) => manhattan(a.pos, ancientCell(other(me))) - manhattan(b.pos, ancientCell(other(me))));
      for (const u of ready) {
        let options = acts.filter((a) => a.type === 'act' && a.unit === u.uid);
        if (!options.length) continue;
        if (opts.maxBattleOptions && options.length > opts.maxBattleOptions) {
          // keep every attack and ability; sample plain moves
          const strong = options.filter((a) => a.type === 'act' && (a.attack || a.ability));
          const moves = options.filter((a) => !(a.type === 'act' && (a.attack || a.ability)));
          options = strong.concat(moves.filter((_, i) => i % Math.ceil(moves.length / opts.maxBattleOptions!) === 0));
        }
        let best: Action | null = null;
        let bestV = -Infinity;
        for (const a of options) {
          const r = tryAction(f, a);
          if (!r) continue;
          const v = score(r, me) + (h.rng % 7) * 1e-6;
          if (v > bestV) { bestV = v; best = a; }
        }
        if (best) return best;
      }
      return { type: 'nextPhase', player: me };
    }
    // Main phases: take the best action if it beats passing
    let best: Action | null = null;
    let bestV = base + 1;
    for (const a of acts) {
      if (a.type === 'nextPhase' || a.type === 'endTurn' || a.type === 'act') continue;
      const r = tryAction(f, a);
      if (!r) continue;
      const v = score(r, me);
      if (v > bestV) { bestV = v; best = a; }
    }
    if (best) return best;
    return s.phase === 'main1' ? { type: 'nextPhase', player: me } : { type: 'endTurn', player: me, discard: discardChoice(s, me) };
  };
}

/** Discard the cheapest cards first when over the hand limit. */
function discardChoice(s: GameState, me: PlayerId): string[] {
  const hand = [...s.players[me].hand];
  const extra = hand.length - 7;
  if (extra <= 0) return [];
  return hand.sort((a, b) => (card(a.cardId).level ?? 2) - (card(b.cardId).level ?? 2)).slice(0, extra).map((c) => c.uid);
}

export const greedyBot = makeBot(greedyScore, { maxBattleOptions: 60 });
export const positionalBot = makeBot(positionalScore, { maxBattleOptions: 60 });
export const archetypeBot = makeBot(archetypeScore, { maxBattleOptions: 60 });
export const BOTS = { greedy: greedyBot, positional1: positionalBot, archetype1: archetypeBot };
