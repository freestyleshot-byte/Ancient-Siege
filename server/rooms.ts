// PvP rooms. The server owns the only full GameState; each player gets viewFor(state, seat).
// Transport-free so it can be tested directly; server/main.ts wires it to WebSockets.
import { settle } from './rewards';
import { owned, type Accounts } from './accounts';
import { basic } from '../cards/basic';
import { easyBot } from '../sim/easy';
import { BOTS, archetypeScore } from '../sim/bots';
import { makeSearchBot } from '../sim/search';
import { randInt } from '../engine/rng';
import { randomBytes, randomInt } from 'node:crypto';
import { apply, createGame } from '../engine/game';
import { defaultTrapCells } from '../engine/legal';
import { viewFor,publicEvents,decodeAction } from '../engine/view';
import { validateDeck } from '../engine/deck';
import type { Action, GameEvent, GameState, PlayerId } from '../engine/types';

export const TURN_MS = 75_000; // brief: 60-90 s per turn
const IDLE_MS = 30 * 60_000;
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

export type Out =
  | { t: 'room'; code: string; seat: PlayerId; token: string }
  | { t: 'state'; view: unknown; events: GameEvent[]; deadline: number | null; seat: PlayerId }
  | { t: 'error'; msg: string }
  | { t: 'reward'; msg: string }
  | { t: 'opponentLeft' };
export type In =
  | { t: 'bot'; level: string; deck: string[] }
  | { t: 'create'; deck: string[] }
  | { t: 'join'; code: string; deck: string[] }
  | { t: 'rejoin'; code: string; token: string }
  | { t: 'act'; action: Action };

export interface Conn {
  user?: () => string | undefined;
  name?: string;
  send(m: Out): void;
}
interface Seat {
  token: string;
  deck: string[];
  conn: Conn | null;
}
export interface Room {
  log?: Action[];
  disqualified?: boolean;
  bot?: boolean;
  code: string;
  seats: Seat[];
  state: GameState | null;
  deadline: number | null;
  timer: ReturnType<typeof setTimeout> | null;
  touched: number;
}

export class Lobby {
  rooms = new Map<string, Room>();
  private where = new Map<Conn, { room: Room; seat: PlayerId }>();
  constructor(
    private now = () => Date.now(),
    private turnMs = TURN_MS,
    private db?: Accounts,
  ) {}

  handle(c: Conn, m: In) {
    try {
      if (this.db) {
        const user = c.user?.();
        if (!user || (c.name && c.name !== user)) throw Error('Sign in first');
        c.name = user;
        if (m.t === 'create' || m.t === 'join' || m.t === 'bot') {
          if (this.where.has(c)) throw Error('Already in a room');
          owned(this.db.profile(user), m.deck);
          this.db.limit('room' + user, 15, 60000);
          if (m.t === 'join' && this.rooms.get(m.code.toUpperCase().trim())?.seats[0].conn?.name === user)
            throw Error('Choose another player');
        }
        if (m.t === 'rejoin') throw Error('Start a new room');
      }
      if (m.t === 'bot' && this.db) {
        this.create(c, m.deck);
        const room = this.where.get(c)!.room;
        room.bot = true;
        const bot =
          m.level === 'hard' ? makeSearchBot(archetypeScore) : m.level === 'easy' ? easyBot : BOTS.greedy;
        const rng = { rng: randomInt(2 ** 31) };
        const ai: Conn = {
          send: (message) => {
            if (message.t !== 'state') return;
            const s = room.state!;
            if (s.phase === 'over' || (s.phase === 'setup' ? s.players[1].traps[0].coord : s.active !== 1)) return;
            setTimeout(() => {
              if (room.state !== s || !room.seats[0].conn) return;
              try {
                const a: Action =
                  s.phase === 'setup'
                    ? {
                        type: 'bindTraps',
                        player: 1,
                        cells: defaultTrapCells(
                          1,
                          (n) => randInt(rng, n),
                          s.players[1].traps.map((t) => t.card?.cardId),
                        ),
                      }
                    : bot(s, rng);
                this.applyFor(room, a);
              } catch {
                room.disqualified = true;
                c.send({ t: 'error', msg: 'Bot stopped. Return to menu.' });
              }
            }, 250);
          },
        };
        const decks = Object.values(basic);
        return this.join(ai, room.code, decks[randomInt(decks.length)]);
      }
      if (m.t === 'create') return this.create(c, m.deck);
      if (m.t === 'join') return this.join(c, m.code, m.deck);
      if (m.t === 'rejoin') return this.rejoin(c, m.code, m.token);
      if (m.t === 'act') return this.act(c, m.action);
      c.send({ t: 'error', msg: 'unknown message' });
    } catch (e) {
      c.send({ t: 'error', msg: (e as Error).message });
    }
  }

  leave(c: Conn) {
    const w = this.where.get(c);
    if (!w) return;
    this.where.delete(c);
    // A settled match stays settled when either player closes the results.
    if (w.room.state?.phase === 'over') {
      if (w.room.timer) clearTimeout(w.room.timer);
      if (this.rooms.get(w.room.code) === w.room) this.rooms.delete(w.room.code);
      w.room.seats[w.seat].conn = null;
      return;
    }
    w.room.disqualified = true;
    if (this.db && w.room.state) {
      if (w.room.timer) clearTimeout(w.room.timer);
      this.rooms.delete(w.room.code);
      const remaining = w.room.seats[1 - w.seat]?.conn;
      if (remaining) {
        this.where.delete(remaining);
        remaining.send({ t: 'opponentLeft' });
      }
      return;
    }
    if (this.db && (w.room.bot || !w.room.state)) {
      if (w.room.timer) clearTimeout(w.room.timer);
      this.rooms.delete(w.room.code);
    }
    w.room.seats[w.seat].conn = null;
    w.room.seats[1 - w.seat]?.conn?.send({ t: 'opponentLeft' });
  }

  sweep() {
    for (const [k, r] of this.rooms)
      if (this.now() - r.touched > IDLE_MS) {
        if (r.timer) clearTimeout(r.timer);
        this.rooms.delete(k);
      }
  }

  private checkDeck(d: string[]) {
    const e = validateDeck(d);
    if (e.length) throw new Error('illegal deck: ' + e.join('; '));
  }

  private create(c: Conn, deck: string[]) {
    this.checkDeck(deck);
    let code: string;
    do code = Array.from({ length: 5 }, () => CODE_CHARS[randomInt(CODE_CHARS.length)]).join('');
    while (this.rooms.has(code));
    const room: Room = {
      code,
      seats: [{ token: randomBytes(12).toString('hex'), deck, conn: c }],
      state: null,
      deadline: null,
      timer: null,
      touched: this.now(),
    };
    this.rooms.set(code, room);
    this.where.set(c, { room, seat: 0 });
    c.send({ t: 'room', code, seat: 0, token: room.seats[0].token });
  }

  private join(c: Conn, code: string, deck: string[]) {
    this.checkDeck(deck);
    const room = this.rooms.get(code.toUpperCase().trim());
    if (!room) throw new Error('no such room');
    if (this.db && !room.seats[0].conn?.user?.()) throw Error('Host left');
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
    room.seats[seat].conn = c;
    this.where.set(c, { room, seat: seat as PlayerId });
    c.send({ t: 'room', code, seat: seat as PlayerId, token });
    if (room.state) this.sendState(room, seat as PlayerId, []);
  }

  private act(c: Conn, action: Action) {
    const w = this.where.get(c);
    if (!w?.room.state) throw new Error('not in a running duel');
    if (this.db) {
      if (
        ![
          'act',
          'cast',
          'summon',
          'endTurn',
          'nextPhase',
          'concede',
          'use',
          'useSpell',
          'bindTraps',
          'spendTalent',
          'flipTrap',
        ].includes(action.type)
      )
        throw Error('Unknown action');
      if (action.type === 'act' && action.path && (!Array.isArray(action.path) || action.path.length > 90))
        throw Error('Invalid path');
    }
    this.applyFor(w.room, decodeAction(w.room.state,w.seat,{ ...action, player: w.seat } as Action));
  }

  /** The only path that changes a room's state. Throws (state unchanged) on an illegal action. */
  private applyFor(room: Room, a: Action) {
    const r = apply(room.state!, a);
    if (this.db) {
      const log = (room.log ??= []);
      log.push(a);
      if (r.state.phase === 'over') {
        const people = room.seats.slice(0, room.bot ? 1 : 2);
        try {
          const paid = settle(
            this.db,
            people.map((x) => x.conn?.name ?? ''),
            [room.seats[0].deck, room.seats[1].deck],
            log,
            r.state,
            !room.disqualified && people.every((x) => x.conn?.name && x.conn.user?.() === x.conn.name),
          );
          people.forEach((x, i) =>
            x.conn?.send({
              t: 'reward',
              msg: paid.length
                ? 'Packs earned: ' + paid[i]
                : 'No packs. Finish connected with at least three plays per side, without conceding or timing out.',
            }),
          );
        } catch {
          people.forEach((x) =>
            x.conn?.send({ t: 'reward', msg: 'No packs. Pair limit or verification failed.' }),
          );
        }
      }
    }
    room.state = r.state;
    room.touched = this.now();
    this.broadcast(room, r.events);
  }

  private broadcast(room: Room, events: GameEvent[]) {
    this.resetTimer(room);
    for (const p of [0, 1] as PlayerId[]) this.sendState(room, p, events);
  }

  private sendState(room: Room, p: PlayerId, events: GameEvent[]) {
    room.seats[p]?.conn?.send({
      t: 'state',
      view: viewFor(room.state!, p),
      events:publicEvents(room.state!,p,events),
      deadline: room.deadline,
      seat: p,
    });
  }

  private resetTimer(room: Room) {
    if (room.timer) clearTimeout(room.timer);
    const s = room.state!;
    if (s.phase === 'over') {
      room.deadline = null;
      room.timer = null;
      return;
    }
    // the clock is per turn: it restarts only when the turn (or setup) changes
    const key = `${s.phase === 'setup' ? 'setup' : s.turn}`;
    if ((room as any).clockKey !== key) {
      (room as any).clockKey = key;
      room.deadline = this.now() + this.turnMs;
    }
    room.timer = setTimeout(() => this.timeout(room), Math.max(0, room.deadline! - this.now()));
  }

  /** Turn timer ran out: finish setup with random traps, or end the active player's turn. */
  timeout(room: Room) {
    room.disqualified = true;
    const s = room.state;
    if (!s || s.phase === 'over') return;
    try {
      if (s.phase === 'setup') {
        for (const p of [0, 1] as PlayerId[])
          if (!room.state!.players[p].traps[0].coord)
            this.applyFor(room, {
              type: 'bindTraps',
              player: p,
              cells: defaultTrapCells(
                p,
                (n) => randomInt(n),
                room.state!.players[p].traps.map((t) => t.card?.cardId),
              ),
            });
      } else this.applyFor(room, { type: 'endTurn', player: s.active });
    } catch {
      this.applyFor(room, { type: 'concede', player: s.active });
    }
  }
}
