import { describe, it, expect } from 'vitest';
import { Lobby, type Out, type Conn } from '../server/rooms';
import { BOTS } from '../sim/bots';
import { ARCHETYPE_DECKS } from '../sim/archetypes';
import type { PlayerId } from '../engine/types';

const client = () => { const got: Out[] = []; const c: Conn & { got: Out[]; last: (t: string) => any } = { got, send: (m) => got.push(m), last: (t) => [...got].reverse().find((m) => m.t === t) }; return c; };
function room(lobby: Lobby) {
  const a = client(), b = client();
  lobby.handle(a, { t: 'create', deck: ARCHETYPE_DECKS.demons });
  const code = a.last('room').code;
  lobby.handle(b, { t: 'join', code: code.toLowerCase(), deck: ARCHETYPE_DECKS.undead });
  return { a, b, code, r: lobby.rooms.get(code)! };
}

describe('PvP lobby', () => {
  it('creates a 5-letter room code and starts when the second player joins', () => {
    const { a, b, code } = room(new Lobby());
    expect(code).toMatch(/^[A-Z2-9]{5}$/);
    expect(a.last('state').seat).toBe(0); expect(b.last('state').seat).toBe(1);
  });

  it('never sends a player the opponent hand, deck order, trap cells or the seed', () => {
    const lobby = new Lobby(); const { a, b, r } = room(lobby);
    lobby.handle(a, { t: 'act', action: { type: 'bindTraps', player: 0, cells: [{ c: 1, r: 5 }, { c: 2, r: 5 }, { c: 3, r: 5 }] } });
    const v = b.last('state').view;
    expect(typeof v.players[0].hand).toBe('number');
    expect(typeof v.players[0].deck).toBe('number');
    expect(v.players[0].traps.every((t: any) => t.coord === null)).toBe(true);
    expect(v.seed).toBeUndefined(); expect(v.rng).toBeUndefined();
    const secret = r.state!.players[0].hand.map((c) => c.uid);
    expect(secret.some((u) => JSON.stringify(b.got).includes(`"${u}"`))).toBe(false);
  });

  it('acts only for the sender seat and rejects illegal moves without changing state', () => {
    const lobby = new Lobby(); const { a, b, r } = room(lobby);
    for (const [c, p] of [[a, 0], [b, 1]] as const) lobby.handle(c, { t: 'act', action: { type: 'bindTraps', player: p, cells: [{ c: 1, r: p ? 14 : 5 }, { c: 2, r: p ? 14 : 5 }, { c: 3, r: p ? 14 : 5 }] } });
    const before = JSON.stringify(r.state);
    const idle = r.state!.active === 0 ? b : a;
    lobby.handle(idle, { t: 'act', action: { type: 'endTurn', player: r.state!.active } }); // pretends to be the other seat
    expect(idle.last('error')).toBeTruthy();
    expect(JSON.stringify(r.state)).toBe(before);
  });

  it('turn timer ends the active turn', () => {
    let t = 0; const lobby = new Lobby(() => t, 60_000); const { a, r } = room(lobby);
    lobby.timeout(r);                       // setup timeout binds traps for both
    expect(r.state!.phase).not.toBe('setup');
    const turn = r.state!.turn; t += 60_000; lobby.timeout(r);
    expect(r.state!.turn).toBe(turn + 1);
    expect(a.last('state').deadline).toBe(t + 60_000);
    if (r.timer) clearTimeout(r.timer);
  });

  it('plays a full duel through the lobby', () => {
    const lobby = new Lobby(); const { a, b, r } = room(lobby);
    const rng = { rng: 7 }; const conns = [a, b];
    for (let i = 0; i < 4000 && r.state!.phase !== 'over'; i++) {
      const s = r.state!;
      const p: PlayerId = s.phase === 'setup' ? (s.players[0].traps[0].coord ? 1 : 0) : s.active;
      const action = s.phase === 'setup' ? { type: 'bindTraps' as const, player: p, cells: [{ c: 1, r: p ? 14 : 5 }, { c: 3, r: p ? 14 : 5 }, { c: 5, r: p ? 14 : 5 }] } : BOTS.greedy(s, rng);
      lobby.handle(conns[p], { t: 'act', action });
    }
    expect(r.state!.phase).toBe('over');
    expect(a.last('state').view.winner).toBe(r.state!.winner);
    const before = b.got.length;
    lobby.leave(a);
    expect(b.got).toHaveLength(before);
    expect(b.last('state').view.winner).toBe(r.state!.winner);
    if (r.timer) clearTimeout(r.timer);
  }, 60_000);
});
