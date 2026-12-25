// The rules reducer: apply(state, action) -> { state, events }.
// Pure from the outside: the input state is never mutated (we work on a structured clone).
import {
  adjacent, ancientCell, BRIDGE_COLS, BRIDGE_ROWS, eq, isBridge, isLava, key, manhattan,
  onOwnHalf, onPlayfield, orthoNeighbours, ownBridgeRows, summonRow,
} from './board';
import { card } from './cards';
import { cloneState } from './clone';
import { toDeckList, validateDeck, type DeckList } from './deck';
import type { Ability } from './effects';
import {
  abilitiesOf, atkOf, def, destroyUnit, effectsOf, endPhaseUpkeep, equipAbilities, FIELD_CAP, fieldCount, fire, getUnit, hasMod, hasStatus,
  clearExposure, healCity, hitUnit, matches, maxHpOf, modsOn, newUnit, other, placeUnit, runVerbs, speedOf, startTurnUpkeep, unitAt, type Ctx,
} from './interp';
import { randInt, shuffle } from './rng';
import {
  IllegalAction, type Action, type Aim, type CardInst, type Cell, type GameEvent, type GameState,
  type PlayerId, type PlayerState, type Result, type Target, type Unit,
} from './types';

// Rule change 2026-12-21 (Minh): Ancients start at 12000 HP, was 20000. AS_ANCIENT_HP overrides it for simulations.
export const ANCIENT_HP = Number((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.AS_ANCIENT_HP ?? 12000);
export const HAND_LIMIT = 7;
export const BOSS_FIELD_CAP = 2;
export const SUSTAIN_COST=Math.floor(ANCIENT_HP*0.05)
export const LAST_STAND_HP = ANCIENT_HP / 4; // 3000 at 12000 HP
export const SPELL_CELLS = 5;

function fail(msg: string): never { throw new IllegalAction(msg); }
export { other, unitAt, getUnit };

// ---------------------------------------------------------------- setup

export interface NewGame { seed: number; decks: [DeckList | string[], DeckList | string[]] }

export function createGame({ seed, decks }: NewGame): Result {
  const lists = decks.map(toDeckList);
  lists.forEach((d, i) => {
    const errs = validateDeck(d);
    if (errs.length) throw new Error(`deck ${i} illegal: ${errs.join('; ')}`);
  });
  const h = { rng: seed >>> 0 };
  const holyTo: PlayerId = randInt(h, 2) as PlayerId;        // 1.3 / 4.1
  const mk = (p: PlayerId): PlayerState => {
    const deck: CardInst[] = lists[p].main.map((cardId, i) => ({ uid: `p${p}c${i}`, cardId, owner: p }));
    // 3.1 / 4.4 (changed 2026-12-22): the 3 Trap cards sit in their own slot, never in the deck or hand
    const trapCards: CardInst[] = lists[p].traps.map((cardId, i) => ({ uid: `p${p}t${i}`, cardId, owner: p }));
    shuffle(h, deck);                                          // 4.2
    return {
      ancient: p === holyTo ? 'holy-ancient' : 'dark-ancient',
      ancientHp: ANCIENT_HP, deck, hand: deck.splice(0, 5), graveyard: [], banished: [],
      energy: 0, energyCap: 8, lastStand: false, turnsTaken: 0, talent: 1, shards: 0,
      traps: trapCards.map((ci) => ({ coord: null, card: ci, revealed: false })),
      bridges: [false, false, false], spellsCastThisTurn: 0, spells: [], field: null, spellsNegated: 0, energyCapBonus: 0,
    };
  };
  const players: [PlayerState, PlayerState] = [mk(0), mk(1)];
  const first = randInt(h, 2) as PlayerId;                   // 4.5
  const state: GameState = {
    seed, rng: h.rng, turn: 0, active: first, first, phase: 'setup', players,
    units: [], corpses: {}, nextTokenId: 1, winner: null, winReason: null, later: [], terrain: {}, flags: {},
  };
  return { state, events: [{ t: 'setup', first, holy: holyTo }] };
}

// ---------------------------------------------------------------- terrain and movement

export const terrainAt = (s: GameState, p: Cell) => s.terrain[key(p)]?.make;
const isLavaNow = (s: GameState, p: Cell) => isLava(p) || terrainAt(s, p) === 'lava';
const canWalkLava = (s: GameState, u: Unit) => !!def(u).firewalker || hasMod(s, u, 'firewalker');
const isGroundLegal = (s: GameState, u: Unit, p: Cell) =>
  onPlayfield(p) && terrainAt(s, p) !== 'blocked' && (!isLavaNow(s, p) || canWalkLava(s, u));
export const canLandAt = (s: GameState, u: Unit, p: Cell) => isGroundLegal(s, u, p);
const canFly = (u: Unit) => !!def(u).flying && !hasStatus(u, 'grounded');

/** All cells a unit can reach this turn, with the path to each (excluding its start). */
export function reachable(s: GameState, u: Unit): Map<string, Cell[]> {
  const flying = canFly(u); // a landed flier takes off again when it moves (8.7)
  const out = new Map<string, Cell[]>();
  const seen = new Set([key(u.pos)]);
  let frontier: { p: Cell; path: Cell[] }[] = [{ p: u.pos, path: [] }];
  const speed = speedOf(s, u);
  for (let step = 0; step < speed; step++) {
    const nextF: typeof frontier = [];
    for (const { p, path } of frontier) {
      for (const n of orthoNeighbours(p)) {
        const k = key(n);
        if (seen.has(k)) continue;
        const occupied = !!unitAt(s, n);
        if (!flying && (occupied || !isGroundLegal(s, u, n))) continue;
        seen.add(k);
        const np = [...path, n];
        if (!occupied && terrainAt(s, n) !== 'blocked') out.set(k, np);
        nextF.push({ p: n, path: np });
      }
    }
    frontier = nextF;
  }
  return out;
}

function validatePath(s: GameState, u: Unit, path: Cell[], land: boolean) {
  const speed = speedOf(s, u);
  if (path.length > speed) fail(`path longer than Speed ${speed}`);
  let prev = u.pos;
  for (const p of path) {
    if (!onPlayfield(p)) fail('path leaves the playfield');
    if (manhattan(prev, p) !== 1) fail('movement is orthogonal, one cell per step (8.1)');
    if (!canFly(u)) {
      if (unitAt(s, p)) fail('monsters block movement (8.2)');
      if (!isGroundLegal(s, u, p)) fail('ground monsters cannot enter lava (8.3)');
    }
    prev = p;
  }
  const end = path[path.length - 1];
  if (end && unitAt(s, end)) fail('cannot end on an occupied cell (7.3)');
  if (end && terrainAt(s, end) === 'blocked') fail('that cell cannot be entered');
  if (land && !isGroundLegal(s, u, end ?? u.pos)) fail('cannot land on lava (8.7)');
}

// ---------------------------------------------------------------- attacks

const attackKind = (u: Unit) => def(u).attack;
export const isAirborne = (u: Unit) => u.airborne && !!def(u).flying;

/** True if unit `a` (standing at `from`) may attack target `t` right now. */
export function canAttack(s: GameState, a: Unit, from: Cell, t: Target): boolean {
  const kind = attackKind(a);
  if (kind === 'none' || !kind) return false;
  if (['noAttack', 'noAct', 'pinned', 'underground', 'slumber', 'cannotActNext', 'dormant', 'holding'].some((k) => hasStatus(a, k))) return false;
  if ('ancient' in t) {
    if (t.ancient === a.owner) return false;
    if (isAirborne(a)) return false;                                   // 8.6
    const ac = ancientCell(t.ancient);
    if (kind === 'melee') return adjacent(from, ac);
    return manhattan(from, ac) <= Math.min(2, def(a).range ?? 1);       // 9.4
  }
  const d = getUnit(s, t.unit);
  if (!d || d.owner === a.owner) return false;
  if (hasStatus(d, 'underground')) return false;
  if (kind === 'melee') {
    if (!adjacent(from, d.pos)) return false;                          // 9.1
    if (isAirborne(d) && !hasReach(s, a) && !hasMod(s, d, 'lowFlying')) return false; // 8.6
    return true;
  }
  return manhattan(from, d.pos) <= (def(a).range ?? 1);                 // 9.2
}

const hasReach = (s: GameState, u: Unit) => !!def(u).reach || hasMod(s, u, 'reach');

function attackTags(s: GameState, a: Unit) {
  const tags = new Set<import('./effects').Tag>(['attack', attackKind(a) === 'ranged' ? 'ranged' : 'melee']);
  for (const m of modsOn(s, a)) for (const t of m.attackTags ?? []) tags.add(t);
  return [...tags];
}

function damageAncient(s: GameState, p: PlayerId, amount: number, ev: GameEvent[]) {
  const ps = s.players[p];
  ps.ancientHp -= amount;
  ev.push({ t: 'ancientDamage', player: p, amount, hp: ps.ancientHp });
  checkLastStand(s, p, ev);
}

function checkLastStand(s: GameState, p: PlayerId, ev: GameEvent[]) {
  const ps = s.players[p];
  if (!ps.lastStand && ps.ancientHp <= LAST_STAND_HP && ps.ancientHp > 0) {  // 6.3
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

function consumeCrystalWeapon(s: GameState, a: Unit) {
  // Crystalized Weapon: destroyed after one attack, and the monster cannot attack again
  const cw = s.players[a.owner].spells.find((x) => x.host === a.uid && x.card.cardId === 'crystalized-weapon');
  if (cw && getUnit(s, a.uid)) {
    s.players[a.owner].spells = s.players[a.owner].spells.filter((x) => x !== cw);
    s.players[a.owner].graveyard.push(cw.card);
    a.statuses.push({ k: 'noAttack', left: 99, owner: a.owner });
  }
}

function resolveAttack(s: GameState, a: Unit, t: Target, ev: GameEvent[], opts: { noRetaliation?: boolean } = {}) {
  const atk = atkOf(s, a);
  a.attacksMade += 1;
  if ('ancient' in t) {
    const close = attackKind(a) === 'ranged' && adjacent(a.pos, ancientCell(t.ancient));
    ev.push({ t: 'attack', unit: a.uid, target: t });
    damageAncient(s, t.ancient, close ? Math.floor(atk * 0.25) : atk, ev);
    consumeCrystalWeapon(s, a);
    return;
  }
  const d = getUnit(s, t.unit)!;
  const close = attackKind(a) === 'ranged' && adjacent(a.pos, d.pos);  // 9.7
  ev.push({ t: 'attack', unit: a.uid, target: t });
  const dealt = hitUnit(s, d, { amount: close ? Math.floor(atk * 0.25) : atk, tags: attackTags(s, a), by: a.owner, src: a, isAttack: true }, ev);
  const alive = getUnit(s, d.uid);
  if (dealt > 0 && getUnit(s, a.uid)) {
    a.hits[d.uid] = (a.hits[d.uid] ?? 0) + 1;
    if (alive) {
      fire(s, 'hitUnit', a, { player: a.owner, self: a, target: d }, ev);
      onHitSpecials(s, a, d, ev);
    }
  }
  consumeCrystalWeapon(s, a);
  // Bat Wing Demon: must land for 1 turn after it attacks
  const fl = effectsOf(a.cardId).forcedLanding;
  if (fl && fl.every === 0 && getUnit(s, a.uid)) { a.airborne = false; a.statuses.push({ k: 'grounded', left: 1, owner: a.owner }); }
  const live = getUnit(s, d.uid);
  if (!live || opts.noRetaliation) return;                             // 9.6
  if (attackKind(live) !== 'melee' || isAirborne(live) || !adjacent(a.pos, live.pos)) return;
  if (hasStatus(live, 'noAct') || hasStatus(live, 'pinned') || hasStatus(live, 'slumber')) return;
  if (isAirborne(a) && !hasReach(s, live)) return; // A2
  const mult = modsOn(s, live).find((m) => m.retaliationMult)?.retaliationMult ?? 1;
  const back = Math.floor(atkOf(s, live) * 0.5 * mult);
  ev.push({ t: 'retaliate', unit: live.uid, target: a.uid, amount: back });
  hitUnit(s, a, { amount: back, tags: attackTags(s, live), by: live.owner, src: live, isAttack: true }, ev); // 9.8
}

/** On-hit effects whose numbers depend on hit counts (Stab, Bleed). */
function onHitSpecials(s: GameState, a: Unit, d: Unit, ev: GameEvent[]) {
  const id = def(a).id;
  if ((id === 'ghost' || id === 'marvelous-hunter') && a.hits[d.uid] === 2 && !a.tokenOf) {
    const pct = id === 'ghost' ? 30 : 25;
    hitUnit(s, d, { amount: Math.floor((maxHpOf(s, d) * pct) / 100), tags: ['effect'], by: a.owner, src: a }, ev);
  }
}

// ---------------------------------------------------------------- traps

function triggerTrap(s: GameState, u: Unit, at: Cell, ev: GameEvent[]): boolean {
  const owner = other(u.owner);
  const enemy = s.players[owner];
  const slot = enemy.traps.find(t=>t.card && t.coord &&
    !['undertow','net-of-thorns'].includes(t.card.cardId) &&
    (t.card.cardId==='toll-of-the-bridge'?isBridge(at)&&t.coord.c===at.c:eq(t.coord,at)))
  if (!slot) return false;
  const ci = slot.card!;
  ev.push({ t: 'trap', owner, cardId: ci.cardId, at, unit: u.uid });
  slot.card = null;
  slot.revealed = true;                                                // 10.6
  enemy.graveyard.push(ci);
  const immune = modsOn(s, u).some((m) => m.immune?.includes('trap'));
  if (!immune) runTrap(s, ci, owner, at, u, ev);
  return true;
}

function runTrap(s: GameState, ci: CardInst, owner: PlayerId, at: Cell, target: Unit | undefined, ev: GameEvent[]) {
  const ctx: Ctx = { player: owner, target, cell: at, attacker: target, srcCard: ci.cardId };
  for (const ab of effectsOf(ci.cardId).abilities) {
    if (!ab.do) continue;
    if (ci.cardId === 'slime' && target && !matches(target, { types: ['Undead', 'Human'] })) continue;
    // a trap's own summon lands next to the cell when the entering monster stands on it
    const verbs = ab.do.map((v) => (v.v === 'summon' && v.where === 'trapCell' && target && eq(target.pos, at) ? { ...v, where: 'adjacent' as const } : v));
    runVerbs(s, verbs, ctx, ev, ci.uid);
  }
}

function moveUnit(s: GameState, u: Unit, path: Cell[], land: boolean, ev: GameEvent[]): boolean {
  if (path.length && canFly(u)) u.airborne = true;                    // takes off when it moves (8.7)
  for (let i = 0; i < path.length; i++) {
    const p = path[i];
    u.pos = p;
    clearExposure(s,u);
    const last = i === path.length - 1;
    const touches = !isAirborne(u) || (land && last);                  // airborne passes over traps (8.5)
    if (touches) {
      if (land && last && def(u).flying) u.airborne = false;
      if (triggerTrap(s, u, p, ev)) {
        if (def(u).flying && land) u.airborne = false;
        ev.push({ t: 'moved', unit: u.uid, to: p, stoppedByTrap: true });
        return false;                                                  // A3
      }
    }
  }
  if (def(u).flying && land) u.airborne = false;
  if (path.length) ev.push({ t: 'moved', unit: u.uid, to: u.pos, airborne: u.airborne });
  let trapped = false;
  // Stone Guardian wakes when an enemy enters its Blast 3x3
  for (const g of s.units) if (g.owner !== u.owner && hasStatus(g, 'dormant') && Math.abs(g.pos.c - u.pos.c) <= 1 && Math.abs(g.pos.r - u.pos.r) <= 1) {
    g.statuses = g.statuses.filter((x) => x.k !== 'dormant');
  }
  // Undertow: an enemy ending its move next to the trap's coordinate is pushed toward the nearest lava
  if (getUnit(s, u.uid) && !isAirborne(u)) {
    const enemy = s.players[other(u.owner)];
    const ut = enemy.traps.find((t) => t.card?.cardId === 'undertow' && t.coord && adjacent(t.coord, u.pos));
    if (ut) {
      const ci = ut.card!;
      ut.card = null; ut.revealed = true; enemy.graveyard.push(ci);
      ev.push({ t: 'trap', owner: other(u.owner), cardId: ci.cardId, at: ut.coord, unit: u.uid });
      trapped = true;
      const lavas = [{ c: 2, r: 9 }, { c: 4, r: 9 }, { c: 2, r: 10 }, { c: 4, r: 10 }];
      const near = lavas.sort((x, y) => manhattan(x, u.pos) - manhattan(y, u.pos))[0];
      const step = Math.abs(near.c - u.pos.c) >= Math.abs(near.r - u.pos.r)
        ? { c: u.pos.c + Math.sign(near.c - u.pos.c), r: u.pos.r } : { c: u.pos.c, r: u.pos.r + Math.sign(near.r - u.pos.r) };
      if (onPlayfield(step) && !unitAt(s, step) && !hasMod(s, u, 'noForcedMove') && !modsOn(s, u).some((m) => m.immune?.includes('trap'))) {
        u.pos = step;
        ev.push({ t: 'knockBack', unit: u.uid, to: step });
        if (isLavaNow(s, step) && !canWalkLava(s, u)) destroyUnit(s, u, other(u.owner), ev);
      }
    }
  }
  // Net of Thorns: an airborne monster ending within Range 2 of the trap's coordinate
  if (getUnit(s, u.uid) && isAirborne(u)) {
    const enemy = s.players[other(u.owner)];
    const net = enemy.traps.find((t) => t.card?.cardId === 'net-of-thorns' && t.coord && manhattan(t.coord, u.pos) <= 2);
    if (net) {
      const ci = net.card!;
      net.card = null; net.revealed = true; enemy.graveyard.push(ci);
      ev.push({ t: 'trap', owner: other(u.owner), cardId: ci.cardId, at: net.coord, unit: u.uid });
      if(!modsOn(s,u).some(m=>m.immune?.includes('trap')))runTrap(s, ci, other(u.owner), net.coord!, u, ev);
      trapped = true;
    }
  }
  return !trapped; // A3: a monster caught by a trap loses the attack it planned
}

// ---------------------------------------------------------------- turns

function startTurn(s: GameState, p: PlayerId, ev: GameEvent[]) {
  s.turn += 1;
  s.active = p;
  s.phase = 'main1';
  const ps = s.players[p];
  ps.turnsTaken += 1;
  ps.spellsCastThisTurn = 0;
  for (const u of s.units) if (u.owner === p) { u.acted = false; u.summonedInMain2 = false; }
  ev.push({ t: 'turnStart', player: p, turn: s.turn });
  const drawn = ps.deck.shift();                                       // Draw (1.2, 4.5)
  if (!drawn) { endGame(s, other(p), 'deck out', ev); return; }
  ps.hand.push(drawn);
  ev.push({ t: 'draw', player: p });
  ps.energy = Math.min(1 + ps.turnsTaken, ps.energyCap);               // Standby (6.1)
  if (p !== s.first && ps.turnsTaken === 1) ps.energy += 1;            // 6.5
  startTurnUpkeep(s, p, ev);
  checkLastStand(s, p, ev);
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
  // Besieged (2026-12-25): an enemy standing on your summon row opens your second row, so a swarm cannot lock you out
  if (s.units.some((u) => u.owner !== p && u.pos.r === summonRow(p))) for (let c = 1; c <= 5; c++) cells.push({ c, r: summonRow(p) + (p === 0 ? 1 : -1) });
  BRIDGE_COLS.forEach((c, i) => {
    if (s.players[p].bridges[i]) for (const r of ownBridgeRows(p)) cells.push({ c, r });
  });
  return cells.filter((x) => !unitAt(s, x) && terrainAt(s, x) !== 'blocked');
}

/** Why player p cannot Normal Summon card `cardId` right now, or null if they can (6.4, 7.4, 7.5). */
export function summonBlock(s: GameState, p: PlayerId, cardId: string, tribute?: string): string | null {
  const d = card(cardId);
  if (d.kind !== 'monster') return 'not a monster';
  if ((d.level ?? 0) > s.players[p].energy) return `needs ${d.level} Energy, have ${s.players[p].energy}`;
  const mine = s.units.filter((u) => u.owner === p);
  const trib = effectsOf(cardId).tribute;
  if (trib) {
    const t = tribute ? getUnit(s, tribute) : mine.find((u) => u.cardId === trib.of && u.turnsOnField > 1);
    if (!t || t.owner !== p || t.cardId !== trib.of) return `needs a ${card(trib.of).name} to tribute`;
    if (trib.notSameTurn && t.turnsOnField <= 1) return 'cannot tribute a monster summoned this turn';
    return null; // replaces the tribute, so the cap is not exceeded
  }
  if (fieldCount(s, p) >= FIELD_CAP) return `your field is full: ${FIELD_CAP} monsters (7.5)`;
  if (d.cls === 'boss' && mine.filter((u) => def(u).cls === 'boss').length >= BOSS_FIELD_CAP) return 'max 2 Bosses (7.4)';
  return null;
}

/** R3: traps that name a kind of cell may only go into a trap cell bound to such a cell. */
export function trapSetBlock(cardId: string, c: Cell, p: PlayerId, placed: { cardId?: string; cell: Cell }[] = []): string | null {
  if (cardId === 'collapsed-span' && placed.some((t) => t.cardId === cardId && t.cell.c === c.c)) return 'only one Collapsed Span per Bridge';
  const cond = effectsOf(cardId).spell?.setCondition;
  if (cond === 'bridgeCell' && !isBridge(c)) return 'this trap must be bound to a Bridge cell';
  if (cond === 'bridgeCellOwnSide' && !(isBridge(c) && ownBridgeRows(p).includes(c.r))) return 'this trap must be bound to a Bridge cell on your side';
  if (cond === 'nextToLava' && ![-1, 0, 1].some((dc) => [-1, 0, 1].some((dr) => isLava({ c: c.c + dc, r: c.r + dr })))) return 'this trap must be bound next to Lava';
  return null;
}

// ---------------------------------------------------------------- spells

export type SpellBlock = string | null;

function controls(s: GameState, p: PlayerId, f: import('./effects').Filter) {
  return s.units.some((u) => u.owner === p && matches(u, f));
}

/** Why `ci` cannot be cast now with this aim, or null. Covers 10.1-10.5 and each card's own limits. */
export function castBlock(s: GameState, p: PlayerId, ci: CardInst, aim: Aim | undefined): SpellBlock {
  const d = card(ci.cardId);
  if (d.kind !== 'spell') return 'not a spell';
  if (s.phase !== 'main1' && s.phase !== 'main2' && d.spellType !== 'quick') return 'cast in a Main Phase';
  if (p !== s.active && d.spellType !== 'quick') return 'only Quick play spells on the opponent\'s turn';
  const ps = s.players[p];
  if (ps.spellsNegated > 0) return 'spells are negated (Vow of Silence)';
  const fx = effectsOf(ci.cardId);
  const sp = fx.spell ?? {};
  const quick = d.spellType === 'quick';
  const allowed = 1 + s.units.filter((u) => u.owner === p).reduce((t, u) => t + (modsOn(s, u).find((m) => m.extraSpellsPerTurn)?.extraSpellsPerTurn ?? 0), 0);
  if (!quick && ps.spellsCastThisTurn >= allowed) return 'one spell per turn (10.1)';
  if (d.spellType !== 'field' && ps.spells.length >= SPELL_CELLS) return 'all five spell cells are full (10.2)';
  if (sp.requires && !controls(s, p, sp.requires)) return 'requires a monster you do not control';
  if (d.text.includes('Priest Effect: Can only be used when you control a Priest') && !controls(s, p, { types: ['Priest'] })) return 'needs a Priest';
  const tal = sp.cost?.talent ?? 0;
  const needsTalent = sp.cost?.talentUnlessPriest ? (controls(s, p, { types: ['Priest'] }) ? 0 : tal) : tal;
  if (ps.talent < needsTalent) return `needs ${needsTalent} Talent (C11)`;
  if (sp.equipTo) {
    if (sp.equipTo.ancient) return null;
    const u = aim?.unit ? getUnit(s, aim.unit) : undefined;
    if (!u) return 'choose a monster to equip';
    if (u.owner !== p && !sp.equipTo.enemyToo) return 'equip to your own monster';
    const f = { ...sp.equipTo };
    if (ci.cardId === 'great-lightning-spear') { if (!matches(u, { types: ['Warrior'] }) || !matches(u, { types: ['Priest'] })) return 'needs a Warrior Priest'; }
    else if (!matches(u, f)) return 'that monster cannot hold this card';
    if (modsOn(s, u).some((m) => m.immune?.includes('spell')) && u.owner !== p) return 'immune to spells';
  }
  const tgt = aim?.unit ? getUnit(s, aim.unit) : undefined;
  if (tgt?.owner === p && ps.field?.cardId === 'crystal-cave' && !s.units.some(x => x.owner === p && def(x).name.includes('Crystal'))) return 'Crystal Cave needs a friendly Crystal monster';
  if (tgt && tgt.owner !== p && !s.players[tgt.owner].spellsNegated && s.players[tgt.owner].field?.cardId === 'crystal-cave' && def(tgt).name.includes('Crystal')
    && s.units.some((x) => x.owner === tgt.owner && def(x).name.includes('Crystal'))) return 'Crystal Cave protects that monster';
  if(ci.cardId==='bountiful-sunlight'&&!tgt&&!aim?.cell)return 'choose a healing center'
  if (ci.cardId === 'swarm') {
    const u = aim?.unit ? getUnit(s, aim.unit) : undefined;
    if (!u || u.owner !== p || (def(u).level ?? 0) > 2) return 'choose your Level 1 or 2 monster';
  }
  if (ci.cardId === 'downdraft') {
    const u = aim?.unit ? getUnit(s, aim.unit) : undefined;
    if (!u || !isAirborne(u)) return 'choose an airborne monster';
  }
  if (ci.cardId === 'hells-judgement') {
    const u = aim?.unit ? getUnit(s, aim.unit) : undefined;
    if (!u || u.owner !== p || !u.talent) return 'choose your Hero with its Talent unlocked';
  }
  if (ci.cardId === 'call-of-the-haunted' && !hauntCandidates(s, p).length) return 'no Level 1-2 Warrior in your Graveyard with a corpse on the field';
  if (ci.cardId === 'divine-blessing') {
    if (!ps.graveyard.some(c=>card(c.cardId).kind==='monster' && (!aim?.card||c.uid===aim.card))) return 'choose a fallen monster in your Graveyard';
    if (fieldCount(s,p)>=FIELD_CAP || ![1,2,3,4,5].some(c=>!unitAt(s,{c,r:summonRow(p)})))return 'no room to resurrect on your summon row';
  }
  return null;
}

function cast(s: GameState, p: PlayerId, ci: CardInst, aim: Aim | undefined, ev: GameEvent[]) {
  const d = card(ci.cardId);
  const ps = s.players[p];
  const fx = effectsOf(ci.cardId);
  const sp = fx.spell ?? {};
  if (d.spellType !== 'quick') ps.spellsCastThisTurn += 1;
  const tal = sp.cost?.talentUnlessPriest ? (controls(s, p, { types: ['Priest'] }) ? 0 : sp.cost.talent ?? 0) : sp.cost?.talent ?? 0;
  ps.talent -= tal;
  ev.push({ t: 'cast', player: p, cardId: ci.cardId, aim });
  if (d.spellType === 'field') {                                       // 10.4
    if (ps.field) ps.graveyard.push(ps.field);
    ps.field = ci;
    return;
  }
  const host = sp.equipTo ? (sp.equipTo.ancient ? 'ancient' : aim?.unit) : (ci.cardId === 'hells-judgement' ? aim?.unit : undefined);
  const charges = sp.charges !== undefined
    ? sp.charges + (s.units.some((u) => u.owner === p && def(u).id === 'sister-agnes') && d.text.includes('Priest Effect') ? 1 : 0)
    : undefined;
  ps.spells.push({ card: ci, host, left: sp.duration, charges, castTurn: s.turn });
  const target = aim?.unit ? getUnit(s, aim.unit) : undefined;
  const ctx: Ctx = { player: p, srcCard: ci.cardId, selection:ci.cardId==='divine-blessing'?aim?.card:undefined, target, cell: aim?.cell ?? target?.pos, host: host && host !== 'ancient' ? getUnit(s, host) : undefined };
  // Equip and continuous spells act through their mods and triggers; one-shot spells run now.
  if (!sp.equipTo) {
    for (const ab of fx.abilities) if (!ab.on && ab.do && ab.kind === 'passive') runVerbs(s, ab.do, ctx, ev, ci.uid);
  }
  if (ci.cardId === 'dragon-transformation' && ctx.host) ctx.host.extraTypes = [...(ctx.host.extraTypes ?? []), 'Dragon'];
  if (ci.cardId === 'bountiful-sunlight') ps.spells[ps.spells.length - 1].cell = aim?.cell ?? target?.pos;
  if (ci.cardId === 'call-of-the-haunted') {
    for (const { c, cell } of hauntCandidates(s, p).slice(0, Math.min(2, FIELD_CAP - fieldCount(s, p)))) {
      ps.graveyard = ps.graveyard.filter((x) => x.uid !== c.uid);
      delete s.corpses[key(cell)];
      const u = placeUnit(s, c, p, cell, ev);
      if (u) { u.statuses.push({ k: 'mod', stat: 'speed', set: 1, left: 1, owner: p }); u.statuses.push({ k: 'banishAtEnd', left: 99, owner: p }); }
    }
  }
}

/** Call of the Haunted: your Level 1-2 Warriors in the Graveyard whose corpse still lies on an empty cell. */
function hauntCandidates(s: GameState, p: PlayerId) {
  const out: { c: CardInst; cell: Cell }[] = [];
  for (const [k, corpse] of Object.entries(s.corpses)) {
    if (corpse.owner !== p) continue;
    const d = card(corpse.cardId);
    if ((d.level ?? 9) > 2 || !d.types?.includes('Warrior')) continue;
    const [c, r] = k.split('-').map(Number);
    const ci = s.players[p].graveyard.find((x) => x.cardId === corpse.cardId);
    if (ci && !unitAt(s, { c, r }) && !out.some((o) => o.c.uid === ci.uid)) out.push({ c: ci, cell: { c, r } });
  }
  return out;
}

// ---------------------------------------------------------------- abilities (Active / anytime)

export function findAbility(s: GameState, u: Unit, name: string): { ab: Ability; spellUid?: string } | null {
  const own = abilitiesOf(u).find((a) => a.name === name && (a.kind === 'active' || a.kind === 'anytime'));
  if (own) return { ab: own };
  const eq_ = equipAbilities(s, u).find((x) => x.ability.name === name && (x.ability.kind === 'active' || x.ability.kind === 'anytime'));
  return eq_ ? { ab: eq_.ability, spellUid: eq_.spellUid } : null;
}

export function abilityBlock(s: GameState, u: Unit, name: string, aim: Aim | undefined, kind: 'active' | 'anytime'): string | null {
  const f = findAbility(s, u, name);
  if (!f || f.ab.kind !== kind) return 'no such ability';
  const ab = f.ab;
  const ps = s.players[u.owner];
  if (hasStatus(u, 'noAct') || hasStatus(u, 'pinned') || hasStatus(u, 'slumber') || hasStatus(u, 'cannotActNext')) return 'this monster cannot act';
  if (ab.cooldown && u.lastUsed[name] !== undefined && ps.turnsTaken - u.lastUsed[name] < ab.cooldown) return 'on cooldown';
  if (ab.perTurn && u.lastUsed[name] === ps.turnsTaken) return 'once per turn';
  if (ab.perDuel && (u.uses[name] ?? 0) >= ab.perDuel) return 'once per duel';
  if (ab.charges && !f.spellUid && (u.uses[name] ?? 0) >= ab.charges) return 'no charges left';
  if (ab.cost?.energy && ps.energy < ab.cost.energy) return 'not enough Energy';
  if (ab.cost?.talent && ps.talent < ab.cost.talent) return 'not enough Talent';
  if (ab.notes && !ab.do && !ab.handled) return 'not yet playable (effect still in notes)';
  const t = aim?.unit ? getUnit(s, aim.unit) : undefined;
  if (ab.target === 'enemyUnit' && (!t || t.owner === u.owner)) return 'choose an enemy monster';
  if (ab.target === 'allyUnit' && (!t || t.owner !== u.owner || t.uid === u.uid)) return 'choose another monster you control';
  if (ab.target === 'anyUnit' && !t) return 'choose a monster';
  if (t && ab.range && manhattan(u.pos, t.pos) > ab.range) return 'out of range';
  if (ab.target === 'cell' && (!aim?.cell || (ab.range && manhattan(u.pos, aim.cell) > ab.range))) return 'choose a cell in range';
  if (ab.target === 'direction' && (!aim?.dir || !Number.isInteger(aim.dir.c) || !Number.isInteger(aim.dir.r) || Math.abs(aim.dir.c) > 1 || Math.abs(aim.dir.r) > 1 || (!aim.dir.c && !aim.dir.r))) return 'choose a direction';
  if (u.cardId === 'infested-ghoul' && t && !matches(t, { types: ['Undead', 'Human'] })) return 'Undead or Human only';
  if (u.cardId === 'crow-demon' && t && def(t).cls !== 'hero') return 'Hero monsters only';
  if(name==='Arcane Knowledge' && !s.players[other(u.owner)].graveyard.some(c=>card(c.cardId).kind==='spell' && (!aim?.card||aim.card===c.uid)))return 'choose an opposing Graveyard spell';
  if (name === 'Dive Bomb' && t && !freeNeighbour(s, t.pos)) return 'no empty cell next to the target';
  if (name === 'Jolly Cooperation') {
    const h = s.players[u.owner].hand.find((c) => c.uid === aim?.card);
    if (!h || card(h.cardId).cls !== 'hero') return 'choose a Hero in your hand';
    if (!freeNeighbour(s, u.pos) || fieldCount(s, u.owner) >= FIELD_CAP) return 'no room to summon';
  }
  if (name === 'Consumed by Darkness' && (!t || t.owner !== u.owner || !matches(t, { attrs: ['Dark'] }) || t.uid === u.uid)) return 'choose another Dark monster you control';
  if (name === 'Linking the Flame' && !s.units.some((x) => x.owner === u.owner && x.uid !== u.uid)) return 'no other monster to tribute';
  if (name === 'Massive Jump' && aim?.cell && (unitAt(s, aim.cell) || !onPlayfield(aim.cell))) return 'land on a free cell';
  return null;
}

/** A free cell next to `c`, the one closest to `from` when given (a diver lands on the side it came from). */
const freeNeighbour = (s: GameState, c: Cell, from?: Cell): Cell | null => {
  const free: Cell[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const p = { c: c.c + dc, r: c.r + dr };
    if ((dc || dr) && onPlayfield(p) && !unitAt(s, p) && !isLavaNow(s, p) && terrainAt(s, p) !== 'blocked') free.push(p);
  }
  if (from) free.sort((a, b) => manhattan(a, from) - manhattan(b, from));
  return free[0] ?? null;
};

function useAbility(s: GameState, u: Unit, name: string, aim: Aim | undefined, ev: GameEvent[]) {
  const { ab, spellUid } = findAbility(s, u, name)!;
  const ps = s.players[u.owner];
  if (ab.cost?.energy) ps.energy -= ab.cost.energy;
  if (ab.cost?.talent) ps.talent -= ab.cost.talent;
  u.uses[name] = (u.uses[name] ?? 0) + 1;
  u.lastUsed[name] = ps.turnsTaken;
  const target = aim?.unit ? getUnit(s, aim.unit) : undefined;
  ev.push({ t: 'ability', unit: u.uid, name, aim });
  if (name === 'Dive Bomb' && target) { u.pos = freeNeighbour(s, target.pos, u.pos)!; u.airborne = false; }
  const ctx: Ctx = { player: u.owner, self: u, target, selection:name==='Arcane Knowledge'?aim?.card:undefined, cell: aim?.cell, dir: aim?.dir, host: spellUid ? u : undefined };
  if (name === 'Dig' && hasStatus(u, 'underground')) {                // surfacing; must stay up 2 turns (cooldown)
    u.statuses = u.statuses.filter((x) => x.k !== 'underground');
    ev.push({ t: 'surfaced', unit: u.uid });
    return;
  }
  if (ab.do) runVerbs(s, ab.do, ctx, ev, spellUid ?? u.uid);
  specialAbility(s, u, name, aim, ev);
  if (spellUid) {
    const slot = ps.spells.find((x) => x.card.uid === spellUid);
    if (slot && slot.charges !== undefined) {
      slot.charges -= 1;
      if (card(slot.card.cardId).text.includes('Priest Effect')) {           // Solena, Benediction
        for (const so of s.units.filter((x) => x.owner === u.owner && def(x).id === 'solena-dawn-chaplain')) {
          for (const x of s.units) if (x.owner === u.owner && Math.abs(x.pos.c - so.pos.c) <= 1 && Math.abs(x.pos.r - so.pos.r) <= 1) x.hp = Math.min(maxHpOf(s, x), x.hp + 600);
        }
      }
      if (slot.charges <= 0) { ps.spells = ps.spells.filter((x) => x !== slot); ps.graveyard.push(slot.card); } // R8
    } else if (slot && ab.charges) { ps.spells = ps.spells.filter((x) => x !== slot); ps.graveyard.push(slot.card); }
  }
}

/** The few abilities whose mechanics are about the board itself rather than a verb list. */
function specialAbility(s: GameState, u: Unit, name: string, aim: Aim | undefined, ev: GameEvent[]) {
  const ps = s.players[u.owner];
  if (name === 'High-speed Rolling' && aim?.dir) {                   // Bonewheels
    let pos = u.pos;
    for (let i = 0; i < 5; i++) {
      const nx = { c: pos.c + aim.dir.c, r: pos.r + aim.dir.r };
      if (!onPlayfield(nx)) break;
      const hit = unitAt(s, nx);
      if (hit) {
        if (hit.owner !== u.owner && !hasStatus(hit, 'immune')) {
          hit.statuses.push({ k: 'pinned', left: 99, owner: u.owner, src: u.uid });
          u.statuses.push({ k: 'holding', left: 99, owner: u.owner, src: hit.uid });
          ev.push({ t: 'pinned', unit: hit.uid, by: u.uid });
        }
        break;
      }
      if (isLavaNow(s, nx)) break;
      pos = nx;
    }
    u.pos = pos;
  }
  if (name === 'Shadow Clone') {                                     // Pinwheel: shuffle the three figures
    const fig = s.units.filter((x) => x.uid === u.uid || (x.tokenOf?.name === 'Pinwheel illusion' && x.owner === u.owner && adjacent(x.pos, u.pos)));
    const cells = fig.map((x) => x.pos);
    shuffle(s, cells);
    fig.forEach((x, i) => (x.pos = cells[i]));
  }
  if (name === 'Linking the Flame') {                                // Svarog (C1)
    const others = s.units.filter((x) => x.owner === u.owner && x.uid !== u.uid);
    for (const o of others) destroyUnit(s, o, null, ev, undefined, { tribute: true });
    ps.energyCapBonus += others.length;
    ps.energy += others.length;
  }
  if (name === 'Jolly Cooperation' && aim?.card) {                   // Solice Sunbringer
    const i = ps.hand.findIndex((c) => c.uid === aim.card);
    const [ci] = ps.hand.splice(i, 1);
    const h = placeUnit(s, ci, u.owner, freeNeighbour(s, u.pos)!, ev);
    if (h) {
      h.talent = true;
      if (aim.unit) s.later.push({ when: 'thisEndPhase', owner: u.owner, src: h.uid, cardId: h.cardId, dueTurn: ps.turnsTaken, target: aim.unit,
        verbs: [{ v: 'if', cond: { targetAlive: true }, do: [], else: [{ v: 'destroy', to: 'self' }] }] });
    }
  }
  if (name === 'Blood Drunk') { u.extraTypes = ['Beast']; u.statuses.push({ k: 'bloodDrunk', left: 99, owner: u.owner }); }
}

// ---------------------------------------------------------------- reducer

export function apply(input: GameState, action: Action): Result {
  const s: GameState = cloneState(input);
  const ev: GameEvent[] = [];
  if (s.phase === 'over') fail('the duel is over');

  if (action.type === 'bindTraps') {
    if (s.phase !== 'setup') fail('traps are bound at setup (4.4)');
    const ps = s.players[action.player];
    if (ps.traps[0].coord) fail('traps already bound');
    if (action.cells.length !== 3) fail('place exactly 3 traps');
    if (new Set(action.cells.map(key)).size !== 3) fail('each trap needs its own cell');
    action.cells.forEach((c, i) => {
      if (!Number.isInteger(c.c) || !Number.isInteger(c.r) || !onOwnHalf(action.player, c) || !onPlayfield(c)) fail(`${key(c)} is not on your half`);
      const tb = ps.traps[i].card && trapSetBlock(ps.traps[i].card!.cardId, c, action.player,
        action.cells.slice(0, i).map((cell, j) => ({ cardId: ps.traps[j].card?.cardId, cell })));
      if (tb) fail(tb);
    });
    action.cells.forEach((c, i) => (ps.traps[i].coord = { ...c }));
    ev.push({ t: 'trapsBound', player: action.player });
    if (s.players.every((x) => x.traps[0].coord)) startTurn(s, s.first, ev);
    return { state: s, events: ev };
  }
  if (s.phase === 'setup') fail('both players must bind trap coordinates first');
  if (action.type === 'concede') { endGame(s, other(action.player), 'concede', ev); return { state: s, events: ev }; }
  if (action.player !== s.active && action.type !== 'cast') fail('not your turn');
  const p = action.player;
  const ps = s.players[p];
  const main = s.phase === 'main1' || s.phase === 'main2';

  const due=ps.spells.filter(sp=>s.flags['sustain:'+sp.card.uid]===s.turn)
  if(due.length&&p===s.active){
    if(action.type==='useSpell'&&action.card===due[0].card.uid&&action.ability==='Sustain'){
      if(ps.ancientHp<=SUSTAIN_COST)fail('not enough Ancient HP')
      ps.ancientHp-=SUSTAIN_COST
      delete s.flags['sustain:'+action.card]
      checkLastStand(s,p,ev)
      return {state:s,events:ev}
    }
    if(action.type!=='endTurn'&&!(action.type==='useSpell'&&action.card===due[0].card.uid&&action.ability==='Decline'))fail('resolve Sustain first')
    for(const sp of action.type==='endTurn'?due:[due[0]]){
      delete s.flags['sustain:'+sp.card.uid]
      ps.spells.splice(ps.spells.indexOf(sp),1)
      ps.graveyard.push(sp.card)
    }
    if(action.type==='useSpell')return {state:s,events:ev}
  }
  switch (action.type) {
    case 'summon': {
      if (!main) fail('summon in a Main Phase');
      const idx = ps.hand.findIndex((c) => c.uid === action.card);
      if (idx < 0) fail('card not in hand');
      const ci = ps.hand[idx];
      const d = card(ci.cardId);
      // The Abyss: once per turn, Tribute Summon a Dark monster at no Energy (L5-6: 1 tribute, L7-8: 2)
      if (action.tributes?.length) {
        if (!s.players.some(x=>!x.spellsNegated && x.field?.cardId==='the-abyss')) fail('needs The Abyss');
        if (d.attribute !== 'Dark' || (d.level ?? 0) < 5) fail('The Abyss tributes summon Level 5+ Dark monsters');
        if (s.flags[`abyss:${p}`] === ps.turnsTaken) fail('once per turn');
        const need = (d.level ?? 0) >= 7 ? 2 : 1;
        if (d.kind !== 'monster') fail('tribute summon needs a monster');
        if (new Set(action.tributes).size !== action.tributes.length) fail('choose distinct tributes');
        const ts = action.tributes.map((uid) => getUnit(s, uid));
        if (ts.length !== need || ts.some((t) => !t || t.owner !== p)) fail(`needs ${need} tribute(s) you control`);
        if (d.cls === 'boss' && s.units.filter((u) => u.owner === p && def(u).cls === 'boss').length >= BOSS_FIELD_CAP) fail('max 2 Bosses (7.4)');
        const at = ts[0]!.pos;
        for (const t of ts) destroyUnit(s, t!, null, ev, undefined, { tribute: true });
        s.flags[`abyss:${p}`] = ps.turnsTaken;
        ps.hand.splice(idx, 1);
        const u = newUnit({ uid: ci.uid, cardId: ci.cardId, owner: p, pos: { ...at }, hp: d.hp!, atk: d.atk!, speed: d.speed!,
          airborne: !!d.flying, summonedInMain2: s.phase === 'main2', turnsOnField: 1 });
        s.units.push(u);
        ev.push({ t: 'summon', player: p, unit: ci.uid, cardId: ci.cardId, at, tribute: true });
        fire(s, 'summoned', u, { player: p, self: u }, ev);
        break;
      }
      const egg = action.tribute ? getUnit(s, action.tribute) : undefined;
      const eggSummon = !!egg && egg.tokenOf?.name === 'Dragon Egg' && egg.owner === p && !!d.types?.includes('Dragon');
      const block = eggSummon ? null : summonBlock(s, p, ci.cardId, action.tribute);
      if (block) fail(block);
      const trib = effectsOf(ci.cardId).tribute;
      let at = action.at;
      if(eggSummon&&fieldCount(s,p)>=FIELD_CAP)fail('your field is full')
      if(eggSummon&&d.cls==='boss'&&s.units.filter(u=>u.owner===p&&def(u).cls==='boss').length>=BOSS_FIELD_CAP)fail('max 2 Bosses')
      if (eggSummon) {                                                 // Fledgling Wyvern, Last Clutch
        if (s.phase !== 'main1' && s.phase !== 'main2') fail('Main Phase only');
        at = egg!.pos;
        destroyUnit(s, egg!, null, ev, undefined, { tribute: true });
        ps.energy += d.level ?? 0;                                     // free: refunded below
      } else if (trib) {
        const t = getUnit(s, action.tribute ?? '') ?? s.units.find((u) => u.owner === p && u.cardId === trib.of && u.turnsOnField > 1)!;
        at = t.pos;                                                    // A6: appears where the tribute stood
        destroyUnit(s, t, null, ev, undefined, { tribute: true });
        delete s.corpses[key(at)];
      } else if (!summonCells(s, p).some((c) => eq(c, at))) fail('not a legal summon cell');
      ps.hand.splice(idx, 1);
      ps.energy -= d.level ?? 0;                                       // 6.4
      const u = newUnit({ uid: ci.uid, cardId: ci.cardId, owner: p, pos: { ...at }, hp: d.hp!, atk: d.atk!, speed: d.speed!,
        airborne: !!d.flying, summonedInMain2: s.phase === 'main2', turnsOnField: 1 });
      s.units.push(u);
      ev.push({ t: 'summon', player: p, unit: ci.uid, cardId: ci.cardId, at });
      if (d.id === 'the-pursuer') {                                    // Pursue: choose the quarry (strongest enemy if none chosen)
        const q = (action.aim?.unit && getUnit(s, action.aim.unit)?.owner === other(p)) ? getUnit(s, action.aim.unit)
          : s.units.filter((x) => x.owner !== p).sort((a, b) => atkOf(s, b) - atkOf(s, a))[0];
        if (q) u.statuses.push({ k: 'quarry', left: 99, owner: p, src: q.uid });
      }
      fire(s, 'summoned', u, { player: p, self: u }, ev);
      healCity(s,u,ev);
      break;
    }
    case 'flipTrap': {                                                 // R4: Core Crystal only
      const slot = ps.traps[action.slot];
      if (!slot?.card || slot.card.cardId !== 'core-crystal') fail('only Core Crystal can be flipped by its owner');
      if(slot.coord&&unitAt(s,slot.coord))fail('Core Crystal cell is occupied')
      const ci = slot.card;
      slot.card = null; slot.revealed = true; ps.graveyard.push(ci);
      runTrap(s, ci, p, slot.coord!, undefined, ev);
      break;
    }
    case 'cast': {
      const idx = ps.hand.findIndex((c) => c.uid === action.card);
      if (idx < 0) fail('card not in hand');
      const ci = ps.hand[idx];
      const block = castBlock(s, p, ci, action.aim);
      if (block) fail(block);
      ps.hand.splice(idx, 1);
      cast(s, p, ci, action.aim, ev);
      break;
    }
    case 'useSpell': {                                                 // abilities on non-monster cards (Corruption)
      if (ps.spellsNegated) fail('spells are negated');
      const slot = ps.spells.find((x) => x.card.uid === action.card);
      if (!slot) fail('that card is not on your field');
      const ab = effectsOf(slot.card.cardId).abilities.find((a) => a.name === action.ability && a.kind === 'anytime');
      if (!ab) fail('no such ability');
      const key_ = `${slot.card.uid}:${ab.name}`;
      if (ab.perTurn && s.flags[key_] === ps.turnsTaken) fail('once per turn');
      if (slot.castTurn === s.turn && slot.card.cardId === 'corruption') fail('not the turn it was equipped');
      s.flags[key_] = ps.turnsTaken;
      const before=s.units.length
      runVerbs(s, ab.do ?? [], { player: p, srcCard: slot.card.cardId }, ev, slot.card.uid);
      if(slot.card.cardId==='corruption'){
        const raised=s.units[before]
        if(!raised)fail('no eligible Undead or free summon cell')
        raised.acted=false
        raised.statuses.push({k:'noAttack',left:1,owner:p})
      }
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
      if (!u || u.owner !== p) fail('not your monster');
      const rage = (modsOn(s, u).find((m) => m.attacksPerTurn)?.attacksPerTurn ?? 1) > u.attacksMade && u.acted && u.attacksMade > 0 && !action.path?.length && !!action.attack;
      if ((u.acted && !rage) || u.summonedInMain2) fail('this monster has already acted');
      if (action.attack && action.ability) fail('attack or use an Active effect, not both (5.2)');
      const path = action.path ?? [];
      const land = !!action.land && !!def(u).flying;
      if (path.length && speedOf(s, u) === 0) fail('this monster cannot move');
      validatePath(s, u, path, land);
      if (action.ability) {
        // check against the post-move position
        const probe = cloneState(s);
        const pu = getUnit(probe, u.uid)!;
        if (path.length) pu.pos = path[path.length - 1];
        const b = abilityBlock(probe, pu, action.ability, action.aim, 'active');
        if (b) fail(b);
      }
      u.acted = true;
      const free = moveUnit(s, u, path, land, ev);
      if (!getUnit(s, u.uid)) break;
      if (action.attack && free) {
        if (!canAttack(s, u, u.pos, action.attack)) {
          if (free) fail('illegal attack target');
        } else {
          resolveAttack(s, u, action.attack, ev);
          // Knight Mordred, Slashing Combo: call a coin; on a win, a Blast 3x3 sweep
          const m = getUnit(s, u.uid);
          if (m && def(m).id === 'knight-mordred' && !m.uses['Consumed by Darkness'] && randInt(s, 2) === 0) {
            for (const e of s.units.filter((x) => x.owner !== p && Math.abs(x.pos.c - m.pos.c) <= 1 && Math.abs(x.pos.r - m.pos.r) <= 1)) {
              hitUnit(s, e, { amount: atkOf(s, m), tags: ['melee', 'attack'], by: p, src: m, isAttack: true }, ev);
            }
          }
          // Ring of Favor: 30% to attack twice
          const r = getUnit(s, u.uid);
          if (r && equipAbilities(s, r).some((x) => x.ability.name === 'Ring of Favor') && randInt(s, 10) < 3 && canAttack(s, r, r.pos, action.attack)) {
            resolveAttack(s, r, action.attack, ev);
          }
        }
      } else if (action.ability && free) {
        useAbility(s, u, action.ability, action.aim, ev);
      }
      break;
    }
    case 'use': {
      const u = getUnit(s, action.unit);
      if (!u || u.owner !== p) fail('not your monster');
      const b = abilityBlock(s, u, action.ability, action.aim, 'anytime');
      if (b) fail(b);
      useAbility(s, u, action.ability, action.aim, ev);
      break;
    }
    case 'spendTalent': {
      const u = getUnit(s, action.unit);
      if (!u || u.owner !== p || def(u).cls !== 'hero') fail('target a Hero you control');
      if (u.talent) fail('Talent already unlocked on this Hero (12.6)');
      if (ps.talent < 1) fail('no Talent to spend');
      ps.talent -= 1;
      u.talent = true;
      u.hp = maxHpOf(s, u);
      ev.push({ t: 'talent', unit: u.uid });
      break;
    }
    case 'endTurn': {
      checkBridges(s);                                                 // End Phase (13)
      endPhaseUpkeep(s, p, ev);
      for (const u of s.units.filter((x) => hasStatus(x, 'banishAtEnd') && x.owner === p)) destroyUnit(s, u, null, ev, undefined, { banish: true, tribute: true });
      const excess = ps.hand.length - HAND_LIMIT;                      // 5.1
      if (excess > 0) {
        const chosen = (action.discard ?? []).slice(0, excess);
        if (new Set(chosen).size !== chosen.length) fail('choose distinct discards');
        for (const uid of chosen) if (!ps.hand.some((c) => c.uid === uid)) fail('discard a card in hand');
        for (let i = ps.hand.length - 1; chosen.length < excess; i--) if (!chosen.includes(ps.hand[i].uid)) chosen.push(ps.hand[i].uid);
        for (const uid of chosen) ps.graveyard.push(...ps.hand.splice(ps.hand.findIndex((c) => c.uid === uid), 1));
        ev.push({ t: 'discard', player: p, n: excess });
      }
      ps.energy = 0;                                                   // 6.2
      ev.push({ t: 'turnEnd', player: p });
      if ((s.phase as string) !== 'over') startTurn(s, other(p), ev);
      break;
    }
    default:
      fail('unknown action');
  }
  for (const q of [0, 1] as PlayerId[]) if ((s.phase as string) !== 'over') checkLastStand(s, q, ev);
  for (const u of s.units) clearExposure(s,u);
  return { state: s, events: ev };
}

/** Replays a duel from its seed and action log (brief: every duel runs from a seed). */
export function replay(game: NewGame, actions: Action[]): GameState {
  let s = createGame(game).state;
  for (const a of actions) s = apply(s, a).state;
  return s;
}

export { placeUnit, hitUnit, atkOf, maxHpOf, speedOf, def };
