import { card } from '../engine/cards';
import { apply, createGame } from '../engine/game';
import type { Action, Cell, GameState, PlayerId, Unit } from '../engine/types';

// A plain legal deck: 5 copies each of 8 Common monsters.
export const VANILLA = ['crystal-knight', 'undead-bowman', 'small-rat', 'skeleton-beast', 'bloathead', 'crow', 'halberdier', 'lava-crawler']
  .flatMap((id) => Array(5).fill(id));

export const C = (c: number, r: number): Cell => ({ c, r });

/** A game past setup: traps bound far from the action (column 1, rows 4-6 / 13-15 corners). */
export function started(seed = 1, decks: [string[], string[]] = [VANILLA, VANILLA]): GameState {
  let s = createGame({ seed, decks }).state;
  s = apply(s, { type: 'bindTraps', player: 0, cells: [C(1, 4), C(1, 5), C(1, 6)] }).state;
  s = apply(s, { type: 'bindTraps', player: 1, cells: [C(5, 15), C(5, 14), C(5, 13)] }).state;
  return s;
}

/** Clears the board and puts the given player into their Battle Phase. */
export function battleFor(s: GameState, p: PlayerId): GameState {
  const t = structuredClone(s);
  t.active = p; t.phase = 'battle'; t.units = [];
  return t;
}

let n = 0;
export function place(s: GameState, cardId: string, owner: PlayerId, pos: Cell, extra: Partial<Unit> = {}): Unit {
  const d = card(cardId);
  const u: Unit = {
    uid: `t${n++}`, cardId, owner, pos, hp: d.hp!, maxHp: d.hp!, atk: d.atk!, speed: d.speed!,
    airborne: !!d.flying, acted: false, summonedInMain2: false, special: false, token: false, talent: false, ...extra,
  };
  s.units.push(u);
  return u;
}

export const run = (s: GameState, ...as: Action[]) => as.reduce((x, a) => apply(x, a).state, s);
export const hp = (s: GameState, uid: string) => s.units.find((u) => u.uid === uid)?.hp;
