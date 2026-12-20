// The rules reducer: apply(state, action) -> { state, events }.
// Pure from the outside: the input state is never mutated (we work on a structured clone).
import {
  adjacent, ancientCell, BRIDGE_COLS, BRIDGE_ROWS, eq, isBridge, isLava, key, manhattan,
  onOwnHalf, onPlayfield, orthoNeighbours, ownBridgeRows, summonRow,
} from './board';
import { card } from './cards';
import { validateDeck } from './deck';
import { randInt, shuffle } from './rng';
import {
  IllegalAction, type Action, type CardInst, type Cell, type GameEvent, type GameState,
  type PlayerId, type PlayerState, type Result, type Target, type Unit,
} from './types';

export const ANCIENT_HP = 20000;
export const HAND_LIMIT = 7;
export const FIELD_CAP = 10;
export const BOSS_FIELD_CAP = 2;
export const SHARDS_PER_TALENT = 16;
export const LAST_STAND_HP = 5000;

const other = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);
function fail(msg: string): never { throw new IllegalAction(msg); }

// ---------------------------------------------------------------- setup

export interface NewGame { seed: number; decks: [string[], string[]] }

export function createGame({ seed, decks }: NewGame): Result {
  decks.forEach((d, i) => {
    const errs = validateDeck(d);
    if (errs.length) throw new Error(`deck ${i} illegal: ${errs.join('; ')}`);
  });
  const h = { rng: seed >>> 0 };
  const holyTo: PlayerId = randInt(h, 2) as PlayerId; // 1.3 / 4.1
  const mk = (p: PlayerId): PlayerState => {
    const deck: CardInst[] = decks[p].map((cardId, i) => ({ uid: `p${p}c${i}`, cardId, owner: p }));
    shuffle(h, deck);                                      // 4.2
    return {
      ancient: p === holyTo ? 'holy-ancient' : 'dark-ancient',
      ancientHp: ANCIENT_HP, deck, hand: deck.splice(0, 5), graveyard: [], banished: [],
      energy: 0, energyCap: 8, lastStand: false, turnsTaken: 0, talent: 1, shards: 0,
      traps: [0, 1, 2].map(() => ({ coord: null, card: null, revealed: false })),
      bridges: [false, false, false], spellsCastThisTurn: 0,
    };
  };
  const players: [PlayerState, PlayerState] = [mk(0), mk(1)];
  const first = randInt(h, 2) as PlayerId;                   // 4.5
  const state: GameState = {
    seed, rng: h.rng, turn: 0, active: first, first, phase: 'setup', players,
    units: [], corpses: {}, nextTokenId: 1, winner: null, winReason: null,
  };
  return { state, events: [{ t: 'setup', first, holy: holyTo }] };
}

// ---------------------------------------------------------------- helpers

export const unitAt = (s: GameState, p: Cell) => s.units.find((u) => eq(u.pos, p));
export const getUnit = (s: GameState, uid: string) => s.units.find((u) => u.uid === uid);
const cardOf = (u: Unit) => card(u.cardId);
const isGroundLegal = (u: Unit, p: Cell) => onPlayfield(p) && (!isLava(p) || !!cardOf(u).firewalker);

/** All cells a unit can reach this turn, with the path to each (excluding its start). */
export function reachable(s: GameState, u: Unit): Map<string, Cell[]> {
  const def = cardOf(u);
  const flying = !!def.flying; // a landed flier takes off again when it moves (8.7)
  const out = new Map<string, Cell[]>();
  const seen = new Set([key(u.pos)]);
  let frontier: { p: Cell; path: Cell[] }[] = [{ p: u.pos, path: [] }];
  for (let step = 0; step < u.speed; step++) {
    const nextF: typeof frontier = [];
    for (const { p, path } of frontier) {
      for (const n of orthoNeighbours(p)) {
        const k = key(n);
        if (seen.has(k)) continue;
        const occupied = !!unitAt(s, n);
        if (!flying && (occupied || !isGroundLegal(u, n))) continue;
        seen.add(k);
        const np = [...path, n];
        if (!occupied) out.set(k, np);
        nextF.push({ p: n, path: np });
      }
    }
    frontier = nextF;
  }
  return out;
}

function validatePath(s: GameState, u: Unit, path: Cell[], land: boolean) {
  const def = cardOf(u);
  if (path.length > u.speed) fail(`path longer than Speed ${u.speed}`);
  let prev = u.pos;
  for (const p of path) {
    if (!onPlayfield(p)) fail('path leaves the playfield');
    if (manhattan(prev, p) !== 1) fail('movement is orthogonal, one cell per step (8.1)');
    if (!def.flying) {
      if (unitAt(s, p)) fail('monsters block movement (8.2)');
      if (!isGroundLegal(u, p)) fail('ground monsters cannot enter lava (8.3)');
    }
    prev = p;
  }
  const end = path[path.length - 1];
  if (end && unitAt(s, end)) fail('cannot end on an occupied cell (7.3)');
  if (land && !isGroundLegal(u, end ?? u.pos)) fail('cannot land on lava (8.7)');
}

/** True if `atk` (at cell `from`) may attack target `t` right now. */
export function canAttack(s: GameState, a: Unit, from: Cell, t: Target): boolean {
  const def = cardOf(a);
  if (def.attack === 'none' || !def.attack) return false;
  if ('ancient' in t) {
    if (t.ancient === a.owner) return false;
    if (a.airborne) return false;                                     // 8.6
    const ac = ancientCell(t.ancient);
    if (def.attack === 'melee') return adjacent(from, ac);
    return manhattan(from, ac) <= Math.min(2, def.range ?? 1);         // 9.4
  }
  const d = getUnit(s, t.unit);
  if (!d || d.owner === a.owner) return false;
  if (def.attack === 'melee') {
    if (!adjacent(from, d.pos)) return false;                         // 9.1
    if (d.airborne && !def.reach) return false;                       // 8.6
    return true;
  }
  return manhattan(from, d.pos) <= (def.range ?? 1);                  // 9.2
}

function gainShards(s: GameState, p: PlayerId, n: number, ev: GameEvent[]) {
  const ps = s.players[p];
  ps.shards += n;
  while (ps.shards >= SHARDS_PER_TALENT) {                            // 12.3
    ps.shards -= SHARDS_PER_TALENT;
    ps.talent += 1;
    ev.push({ t: 'talentForged', player: p });
  }
}

function destroy(s: GameState, u: Unit, by: PlayerId | null, ev: GameEvent[]) {
  s.units = s.units.filter((x) => x.uid !== u.uid);
  const def = cardOf(u);
  ev.push({ t: 'destroyed', unit: u.uid, cardId: u.cardId, at: u.pos, by });
  if (!u.token) {
    s.corpses[key(u.pos)] = { cardId: u.cardId, owner: u.owner, token: false }; // 8.4
    s.players[u.owner].graveyard.push({ uid: u.uid, cardId: u.cardId, owner: u.owner });
  }
  if (by !== null && by !== u.owner && !u.token && def.cls !== 'hero') {
    gainShards(s, by, def.level ?? 0, ev);                            // 12.3-12.5
  }
  if (def.cls === 'hero' && u.talent) {                               // 12.7
    s.players[other(u.owner)].talent += 1;
    ev.push({ t: 'talentLost', from: u.owner, to: other(u.owner) });
  }
}

function damageUnit(s: GameState, u: Unit, amount: number, by: PlayerId, ev: GameEvent[]) {
  u.hp -= amount;
  ev.push({ t: 'damage', unit: u.uid, amount, hp: u.hp });
  if (u.hp <= 0) destroy(s, u, by, ev);                               // 1.4
}

function damageAncient(s: GameState, p: PlayerId, amount: number, ev: GameEvent[]) {
  const ps = s.players[p];
  ps.ancientHp -= amount;
  ev.push({ t: 'ancientDamage', player: p, amount, hp: ps.ancientHp });
  if (!ps.lastStand && ps.ancientHp <= LAST_STAND_HP && ps.ancientHp > 0) { // 6.3
    ps.lastStand = true;
    ps.energyCap = 9;
    ev.push({ t: 'lastStand', player: p });
  }
  if (ps.ancientHp <= 0) endGame(s, other(p), 'ancient destroyed', ev);
}

function endGame(s: GameState, winner: PlayerId, reason: string, ev: GameEvent[]) {
  if (s.phase === 'over') return;
  s.phase = 'over';
  s.winner = winner;
  s.winReason = reason;
  ev.push({ t: 'gameOver', winner, reason });
}

function resolveAttack(s: GameState, a: Unit, t: Target, ev: GameEvent[]) {
  const def = cardOf(a);
  if ('ancient' in t) {
    const close = def.attack === 'ranged' && adjacent(a.pos, ancientCell(t.ancient));
    const dmg = close ? Math.floor(a.atk * 0.25) : a.atk;
    ev.push({ t: 'attack', unit: a.uid, target: t });
    damageAncient(s, t.ancient, dmg, ev);
    return;
  }
  const d = getUnit(s, t.unit)!;
  const close = def.attack === 'ranged' && adjacent(a.pos, d.pos);    // 9.7
  const dmg = close ? Math.floor(a.atk * 0.25) : a.atk;
  ev.push({ t: 'attack', unit: a.uid, target: t });
  damageUnit(s, d, dmg, a.owner, ev);                                 // 9.5
  const alive = getUnit(s, d.uid);
  if (!alive) return;                                                 // 9.6: destroyed defender deals nothing
  const dd = cardOf(d);
  if (dd.attack !== 'melee' || d.airborne || !adjacent(a.pos, d.pos)) return;
  if (a.airborne && !dd.reach) return; // assumption A2: retaliation is a melee hit, needs Reach vs a flier
  const back = Math.floor(d.atk * 0.5);
  ev.push({ t: 'retaliate', unit: d.uid, target: a.uid, amount: back });
  damageUnit(s, a, back, d.owner, ev);                                // 9.8
}

function moveUnit(s: GameState, u: Unit, path: Cell[], land: boolean, ev: GameEvent[]): boolean {
  const def = cardOf(u);
  if (path.length && def.flying) u.airborne = true;                    // takes off when it moves (8.7)
  const enemy = s.players[other(u.owner)];
  for (const p of path) {
    u.pos = p;
    const triggers = !u.airborne || (land && p === path[path.length - 1]);
    if (!triggers) continue;
    // A landed flier only touches the ground on its final cell (8.5).
    const slot = enemy.traps.find((t) => t.card && t.coord && eq(t.coord, p));
    if (slot) {
      ev.push({ t: 'trap', owner: other(u.owner), cardId: slot.card!.cardId, at: p, unit: u.uid });
      enemy.graveyard.push(slot.card!);
      slot.card = null;
      slot.revealed = true;                                            // 10.6
      // Trap effects are card data (step 1b). Assumption A3: movement stops on the trap cell.
      if (def.flying && land) u.airborne = false;
      ev.push({ t: 'moved', unit: u.uid, to: p, stoppedByTrap: true });
      return false;
    }
  }
  if (def.flying && land) u.airborne = false;
  if (path.length) ev.push({ t: 'moved', unit: u.uid, to: u.pos, airborne: u.airborne });
  return true;
}

function startTurn(s: GameState, p: PlayerId, ev: GameEvent[]) {
  s.turn += 1;
  s.active = p;
  s.phase = 'main1';
  const ps = s.players[p];
  ps.turnsTaken += 1;
  ps.spellsCastThisTurn = 0;
  for (const u of s.units) if (u.owner === p) { u.acted = false; u.summonedInMain2 = false; }
  ev.push({ t: 'turnStart', player: p, turn: s.turn });
  // Draw phase (1.2, 4.5: the first player draws too)
  const drawn = ps.deck.shift();
  if (!drawn) { endGame(s, other(p), 'deck out', ev); return; }
  ps.hand.push(drawn);
  ev.push({ t: 'draw', player: p });
  // Standby: energy (6.1, 6.5)
  ps.energy = Math.min(1 + ps.turnsTaken, ps.energyCap);
  if (p !== s.first && ps.turnsTaken === 1) ps.energy += 1;
}

function checkBridges(s: GameState) {
  BRIDGE_COLS.forEach((c, i) => {                                      // 11.2, 11.4
    const on = (p: PlayerId) => s.units.some((u) => u.owner === p && u.pos.c === c && BRIDGE_ROWS.includes(u.pos.r));
    for (const p of [0, 1] as PlayerId[]) s.players[p].bridges[i] = on(p) && !on(other(p));
  });
}

/** Cells where player p may Normal Summon right now (7.1, 11.3). */
export function summonCells(s: GameState, p: PlayerId): Cell[] {
  const cells: Cell[] = [];
  for (let c = 1; c <= 5; c++) cells.push({ c, r: summonRow(p) });
  BRIDGE_COLS.forEach((c, i) => {
    if (s.players[p].bridges[i]) for (const r of ownBridgeRows(p)) cells.push({ c, r });
  });
  return cells.filter((x) => !unitAt(s, x));
}

/** Why player p cannot Normal Summon card `cardId` right now, or null if they can (6.4, 7.4, 7.5). */
export function summonBlock(s: GameState, p: PlayerId, cardId: string): string | null {
  const def = card(cardId);
  if (def.kind !== 'monster') return 'not a monster';
  if ((def.level ?? 0) > s.players[p].energy) return `needs ${def.level} Energy, have ${s.players[p].energy}`;
  const mine = s.units.filter((u) => u.owner === p);
  if (mine.filter((u) => !u.special).length >= FIELD_CAP) return 'field cap 10 (7.5)';
  if (def.cls === 'boss' && mine.filter((u) => cardOf(u).cls === 'boss').length >= BOSS_FIELD_CAP) return 'max 2 Bosses (7.4)';
  return null;
}

// ---------------------------------------------------------------- reducer

export function apply(input: GameState, action: Action): Result {
  const s: GameState = structuredClone(input);
  const ev: GameEvent[] = [];
  if (s.phase === 'over') fail('the duel is over');

  if (action.type === 'bindTraps') {
    if (s.phase !== 'setup') fail('traps are bound at setup (4.4)');
    const ps = s.players[action.player];
    if (ps.traps[0].coord) fail('traps already bound');
    if (action.cells.length !== 3) fail('bind exactly 3 coordinates');
    const keys = new Set(action.cells.map(key));
    if (keys.size !== 3) fail('trap coordinates must be distinct');
    for (const c of action.cells) if (!onOwnHalf(action.player, c)) fail(`${key(c)} is not on your half`);
    action.cells.forEach((c, i) => (ps.traps[i].coord = { ...c }));
    ev.push({ t: 'trapsBound', player: action.player });
    if (s.players.every((x) => x.traps[0].coord)) startTurn(s, s.first, ev);
    return { state: s, events: ev };
  }
  if (s.phase === 'setup') fail('both players must bind trap coordinates first');
  if (action.type === 'concede') { endGame(s, other(action.player), 'concede', ev); return { state: s, events: ev }; }
  if (action.player !== s.active) fail('not your turn');
  const ps = s.players[action.player];

  switch (action.type) {
    case 'summon': {
      if (s.phase !== 'main1' && s.phase !== 'main2') fail('summon in a Main Phase');
      const idx = ps.hand.findIndex((c) => c.uid === action.card);
      if (idx < 0) fail('card not in hand');
      const ci = ps.hand[idx];
      const def = card(ci.cardId);
      const block = summonBlock(s, action.player, ci.cardId);
      if (block) fail(block);
      const cost = def.level ?? 0;                                     // 6.4
      if (!summonCells(s, action.player).some((c) => eq(c, action.at))) fail('not a legal summon cell');
      ps.hand.splice(idx, 1);
      ps.energy -= cost;
      s.units.push({
        uid: ci.uid, cardId: ci.cardId, owner: action.player, pos: { ...action.at },
        hp: def.hp!, maxHp: def.hp!, atk: def.atk!, speed: def.speed!, airborne: !!def.flying,
        acted: false, summonedInMain2: s.phase === 'main2', special: false, token: false, talent: false,
      });
      ev.push({ t: 'summon', player: action.player, unit: ci.uid, cardId: ci.cardId, at: action.at });
      break;
    }
    case 'setTrap': {
      if (s.phase !== 'main1' && s.phase !== 'main2') fail('set traps in a Main Phase');
      const idx = ps.hand.findIndex((c) => c.uid === action.card);
      if (idx < 0) fail('card not in hand');
      if (card(ps.hand[idx].cardId).kind !== 'trap') fail('not a trap');
      const slot = ps.traps[action.slot];
      if (!slot || slot.card) fail('trap cell is occupied');
      slot.card = ps.hand.splice(idx, 1)[0];
      slot.revealed = false;
      ev.push({ t: 'trapSet', player: action.player, slot: action.slot });
      break;
    }
    case 'nextPhase': {
      if (s.phase === 'main1') s.phase = 'battle';
      else if (s.phase === 'battle') s.phase = 'main2';
      else fail('use endTurn from Main 2');
      ev.push({ t: 'phase', phase: s.phase });
      break;
    }
    case 'act': {
      if (s.phase !== 'battle') fail('monsters act in the Battle Phase (5.2)');
      const u = getUnit(s, action.unit);
      if (!u || u.owner !== action.player) fail('not your monster');
      if (u.acted || u.summonedInMain2) fail('this monster has already acted');
      const path = action.path ?? [];
      const def = cardOf(u);
      const land = !!action.land && !!def.flying;
      validatePath(s, u, path, land);
      u.acted = true;
      const free = moveUnit(s, u, path, land, ev);
      if (action.attack && getUnit(s, u.uid)) {
        if (!canAttack(s, u, u.pos, action.attack)) {
          if (free) fail('illegal attack target');
          // stopped by a trap short of where it planned to attack from: the attack is lost
        } else resolveAttack(s, u, action.attack, ev);
      }
      break;
    }
    case 'spendTalent': {
      const u = getUnit(s, action.unit);
      if (!u || u.owner !== action.player || cardOf(u).cls !== 'hero') fail('target a Hero you control');
      if (u.talent) fail('Talent already unlocked on this Hero (12.6)');
      if (ps.talent < 1) fail('no Talent to spend');
      ps.talent -= 1;
      u.talent = true;
      u.hp = u.maxHp;
      ev.push({ t: 'talent', unit: u.uid });
      break;
    }
    case 'endTurn': {
      checkBridges(s);                                                 // End Phase (13)
      // End Phase card effects (Infection etc.) arrive with the card data in step 1b.
      const excess = ps.hand.length - HAND_LIMIT;                      // 5.1
      if (excess > 0) {
        const chosen = (action.discard ?? []).slice(0, excess);
        for (const uid of chosen) if (!ps.hand.some((c) => c.uid === uid)) fail('discard a card in hand');
        // Not enough chosen: discard the most recently drawn cards not already chosen.
        for (let i = ps.hand.length - 1; chosen.length < excess; i--) {
          if (!chosen.includes(ps.hand[i].uid)) chosen.push(ps.hand[i].uid);
        }
        for (const uid of chosen) {
          const i = ps.hand.findIndex((c) => c.uid === uid);
          ps.graveyard.push(...ps.hand.splice(i, 1));
        }
        ev.push({ t: 'discard', player: action.player, n: excess });
      }
      ps.energy = 0;                                                   // 6.2
      ev.push({ t: 'turnEnd', player: action.player });
      startTurn(s, other(action.player), ev);
      break;
    }
    default:
      fail('unknown action');
  }
  return { state: s, events: ev };
}

/** Replays a duel from its seed and action log (brief: every duel runs from a seed). */
export function replay(game: NewGame, actions: Action[]): GameState {
  let s = createGame(game).state;
  for (const a of actions) s = apply(s, a).state;
  return s;
}

export { other };
