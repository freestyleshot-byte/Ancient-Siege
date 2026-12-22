// PvP rooms. The server owns the only full GameState; each player gets viewFor(state, seat).
// Transport-free so it can be tested directly; server/main.ts wires it to WebSockets.
import { randomBytes, randomInt } from 'node:crypto';
import { apply, createGame } from '../engine/game';
import { defaultTrapCells } from '../engine/legal';
import { viewFor } from '../engine/view';
import { validateDeck } from '../engine/deck';
import type { Action, GameEvent, GameState, PlayerId } from '../engine/types';

export const TURN_MS = 75_000;           // brief: 60-90 s per turn
const IDLE_MS = 30 * 60_000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

export type Out =
  | { t: 'room'; code: string; seat: PlayerId; token: string }
  | { t: 'state'; view: unknown; events: GameEvent[]; deadline: number | null; seat: PlayerId }
  | { t: 'error'; msg: string }
  | { t: 'opponentLeft' };
export type In =
  | { t: 'create'; deck: string[] }
  | { t: 'join'; code: string; deck: string[] }
  | { t: 'rejoin'; code: string; token: string }
  | { t: 'act'; action: Action };

export interface Conn { send(m: Out): void }
interface Seat { token: string; deck: string[]; conn: Conn | null }
export interface Room { code: string; seats: Seat[]; state: GameState | null; deadline: number | null; timer: ReturnType<typeof setTimeout> | null; touched: number }

export class Lobby {
  rooms = new Map<string, Room>();
  private where = new Map<Conn, { room: Room; seat: PlayerId }>();
  constructor(private now = () => Date.now(), private turnMs = TURN_MS) {}

  handle(c: Conn, m: In) {
    try {
      if (m.t === 'create') return this.create(c, m.deck);
      if (m.t === 'join') return this.join(c, m.code, m.deck);
      if (m.t === 'rejoin') return this.rejoin(c, m.code, m.token);
      if (m.t === 'act') return this.act(c, m.action);
      c.send({ t: 'error', msg: 'unknown message' });
    } catch (e) { c.send({ t: 'error', msg: (e as Error).message }); }
  }

  leave(c: Conn) {
    const w = this.where.get(c); if (!w) return;
    this.where.delete(c);
    w.room.seats[w.seat].conn = null;
    w.room.seats[1 - w.seat]?.conn?.send({ t: 'opponentLeft' });
  }

  sweep() { for (const [k, r] of this.rooms) if (this.now() - r.touched > IDLE_MS) { if (r.timer) clearTimeout(r.timer); this.rooms.delete(k); } }

  private checkDeck(d: string[]) { const e = validateDeck(d); if (e.length) throw new Error('illegal deck: ' + e.join('; ')); }

  private create(c: Conn, deck: string[]) {
    this.checkDeck(deck);
    let code: string;
    do code = Array.from({ length: 5 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join(''); while (this.rooms.has(code));
    const room: Room = { code, seats: [{ token: randomBytes(12).toString('hex'), deck, conn: c }], state: null, deadline: null, timer: null, touched: this.now() };
    this.rooms.set(code, room); this.where.set(c, { room, seat: 0 });
    c.send({ t: 'room', code, seat: 0, token: room.seats[0].token });
  }

  private join(c: Conn, code: string, deck: string[]) {
    this.checkDeck(deck);
    const room = this.rooms.get(code.toUpperCase().trim());
    if (!room) throw new Error('no such room');
    if (room.seats.length >= 2) throw new Error('room is full');
    room.seats.push({ token: randomBytes(12).toString('hex'), deck, conn: c });
    this.where.set(c, { room, seat: 1 });
    c.send({ t: 'room', code: room.code, seat: 1, token: room.seats[1].token });
    room.state = createGame({ seed: randomInt(2 ** 31), decks: [room.seats[0].deck, room.seats[1].deck] }).state;
    this.broadcast(room, []);
  }

  private rejoin(c: Conn, code: string, token: string) {
    const room = this.rooms.get(code);
    const seat = room?.seats.findIndex((s) => s.token === token) ?? -1;
    if (!room || seat < 0) throw new Error('cannot rejoin');
    room.seats[seat].conn = c; this.where.set(c, { room, seat: seat as PlayerId });
    c.send({ t: 'room', code, seat: seat as PlayerId, token });
    if (room.state) this.sendState(room, seat as PlayerId, []);
  }

  private act(c: Conn, action: Action) {
    const w = this.where.get(c); if (!w?.room.state) throw new Error('not in a running duel');
    this.applyFor(w.room, { ...action, player: w.seat } as Action);
  }

  /** The only path that changes a room's state. Throws (state unchanged) on an illegal action. */
  private applyFor(room: Room, a: Action) {
    const r = apply(room.state!, a);
    room.state = r.state; room.touched = this.now();
    this.broadcast(room, r.events);
  }

  private broadcast(room: Room, events: GameEvent[]) {
    this.resetTimer(room);
    for (const p of [0, 1] as PlayerId[]) this.sendState(room, p, events);
  }

  private sendState(room: Room, p: PlayerId, events: GameEvent[]) {
    room.seats[p]?.conn?.send({ t: 'state', view: viewFor(room.state!, p), events, deadline: room.deadline, seat: p });
  }

  private resetTimer(room: Room) {
    if (room.timer) clearTimeout(room.timer);
    const s = room.state!;
    if (s.phase === 'over') { room.deadline = null; room.timer = null; return; }
    // the clock is per turn: it restarts only when the turn (or setup) changes
    const key = `${s.phase === 'setup' ? 'setup' : s.turn}`;
    if ((room as any).clockKey !== key) { (room as any).clockKey = key; room.deadline = this.now() + this.turnMs; }
    room.timer = setTimeout(() => this.timeout(room), Math.max(0, room.deadline! - this.now()));
  }

  /** Turn timer ran out: finish setup with random traps, or end the active player's turn. */
  timeout(room: Room) {
    const s = room.state; if (!s || s.phase === 'over') return;
    try {
      if (s.phase === 'setup') {
        for (const p of [0, 1] as PlayerId[]) if (!room.state!.players[p].traps[0].coord)
          this.applyFor(room, { type: 'bindTraps', player: p, cells: defaultTrapCells(p, (n) => randomInt(n), room.state!.players[p].traps.map((t) => t.card?.cardId)) });
      } else this.applyFor(room, { type: 'endTurn', player: s.active });
    } catch { this.applyFor(room, { type: 'concede', player: s.active }); }
  }
}
