// What one player is allowed to see. The PvP server sends only this to each client.
import type { GameState, PlayerId } from './types';

import { adjacent, eq } from './board';
import type { Cell } from './types';
export function seesTrap(s: GameState, viewer: PlayerId, pos: Cell) {
  return s.units.some(
    (u) =>
      (u.cardId === 'candle-bearer' && adjacent(u.pos, pos)) ||
      (u.owner === viewer && !s.players[viewer].spellsNegated &&
        (eq(u.pos, pos) || adjacent(u.pos, pos)) &&
        s.players[viewer].spells.some((sp) => sp.host === u.uid && sp.card.cardId === 'skull-lantern')),
  );
}

export function viewFor(s: GameState, viewer: PlayerId) {
  const v = structuredClone(s) as any;
  delete v.seed; // seed + rng would let a client rebuild both decks' order
  delete v.rng;
  v.players = s.players.map((p, i) => {
    const mine = i === viewer;
    return {
      ...structuredClone(p),
      deck: p.deck.length,
      hand: mine ? structuredClone(p.hand) : p.hand.length,
      traps: p.traps.map((t) =>
        mine
          ? structuredClone(t)
          : t.coord && t.card && seesTrap(s, viewer, t.coord)
            ? { ...structuredClone(t), armed: true, revealed: true }
            : { coord: t.revealed ? t.coord : null, card: null, armed: !!t.card, revealed: t.revealed },
      ),
    };
  });
  const ids = mask(s, viewer);
  if (!ids.size) return v;
  const d = card('pinwheel');
  v.units = v.units
    .map((u: GameState['units'][number]) =>
      ids.has(u.uid)
        ? newUnit({
            uid: u.uid,
            owner: u.owner,
            cardId: d.id,
            pos: u.pos,
            hp: d.hp!,
            atk: d.atk!,
            speed: d.speed!,
          })
        : u,
    )
    .sort((a: any, b: any) => a.pos.r - b.pos.r || a.pos.c - b.pos.c);
  return rewrite(v, ids);
}

// A viewer can target a square but cannot correlate a hidden figure with a previous hand ID.
// Use the same representation for events, references from equips, and target IDs.
import type { Action, GameEvent } from './types';
import { newUnit } from './interp';
import { card } from './cards';
function figures(s: GameState, viewer: PlayerId) {
  const f = s.units.filter((u) => u.owner !== viewer && u.cardId === 'pinwheel');
  return f.some((u) => u.tokenOf?.name === 'Pinwheel illusion') ? f : [];
}
function rewrite(value: any, ids: Map<string, string>): any {
  if (typeof value === 'string') return ids.get(value) ?? value;
  if (Array.isArray(value)) return value.map((v) => rewrite(v, ids));
  if (value && typeof value === 'object')
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [ids.get(k) ?? k, rewrite(v, ids)]));
  return value;
}
const mask = (s: GameState, p: PlayerId) =>
  new Map(figures(s, p).map((u) => [u.uid, 'figure-' + u.pos.c + '-' + u.pos.r]));
export function publicEvents(s: GameState, p: PlayerId, events: GameEvent[]): GameEvent[] {
  const ids = mask(s, p);
  if (!ids.size) return events;
  return rewrite(
    events.filter((e) => !(e.t === 'specialSummon' && ids.has(String(e.unit)))),
    ids,
  );
}
export function decodeAction(s: GameState, p: PlayerId, a: Action): Action {
  const ids = mask(s, p);
  if (!ids.size) return a;
  const reverse = new Map([...ids].map(([k, v]) => [v, k]));
  const target = (id: string) => {
    if (ids.has(id)) throw Error('Select a visible figure');
    return reverse.get(id) ?? id;
  };
  const out = structuredClone(a);
  if (out.type === 'act' && out.attack && 'unit' in out.attack) out.attack.unit = target(out.attack.unit);
  if ('aim' in out && out.aim?.unit) out.aim.unit = target(out.aim.unit);
  return out;
}
