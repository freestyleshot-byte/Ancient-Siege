import type { Cell, PlayerId } from './types';

export const COLS = 5;
export const ROWS = 18;
export const PLAY_MIN = 4;
export const PLAY_MAX = 15;
export const BRIDGE_COLS = [1, 3, 5];
export const BRIDGE_ROWS = [8, 9, 10, 11];
const LAVA = new Set(['2-9', '4-9', '2-10', '4-10']);

export const key = (p: Cell) => `${p.c}-${p.r}`;
export const eq = (a: Cell, b: Cell) => a.c === b.c && a.r === b.r;
export const isLava = (p: Cell) => LAVA.has(key(p));
export const isBridge = (p: Cell) => BRIDGE_COLS.includes(p.c) && BRIDGE_ROWS.includes(p.r);
/** Monsters only ever stand on the playfield, rows 4-15 (2.1). */
export const onPlayfield = (p: Cell) => p.c >= 1 && p.c <= COLS && p.r >= PLAY_MIN && p.r <= PLAY_MAX;

export const ancientCell = (p: PlayerId): Cell => (p === 0 ? { c: 3, r: 3 } : { c: 3, r: 16 });
export const summonRow = (p: PlayerId) => (p === 0 ? 4 : 15);
/** Own half of the playfield: rows 4-9 for top, 10-15 for bottom. Used for trap coordinates (4.4). */
export const onOwnHalf = (p: PlayerId, cell: Cell) =>
  onPlayfield(cell) && (p === 0 ? cell.r <= 9 : cell.r >= 10);
/** The two bridge rows on a player's own side (11.3). */
export const ownBridgeRows = (p: PlayerId) => (p === 0 ? [8, 9] : [10, 11]);

/** Orthogonal distance, used for Range and the 2-cell Ancient rule (9.2, 9.4). */
export const manhattan = (a: Cell, b: Cell) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
/** Adjacent = the 8 surrounding cells, diagonals included (13). */
export const adjacent = (a: Cell, b: Cell) =>
  !eq(a, b) && Math.abs(a.c - b.c) <= 1 && Math.abs(a.r - b.r) <= 1;

export const orthoNeighbours = (p: Cell): Cell[] =>
  [
    { c: p.c + 1, r: p.r },
    { c: p.c - 1, r: p.r },
    { c: p.c, r: p.r + 1 },
    { c: p.c, r: p.r - 1 },
  ].filter(onPlayfield);
