// What one player is allowed to see. The PvP server sends only this to each client.
import type { GameState, PlayerId } from './types';

export function viewFor(s: GameState, viewer: PlayerId) {
  const v = structuredClone(s) as any;
  delete v.seed;          // seed + rng would let a client rebuild both decks' order
  delete v.rng;
  v.players = s.players.map((p, i) => {
    const mine = i === viewer;
    return {
      ...structuredClone(p),
      deck: p.deck.length,
      hand: mine ? structuredClone(p.hand) : p.hand.length,
      traps: p.traps.map((t) =>
        mine ? structuredClone(t)
          : { coord: t.revealed ? t.coord : null, card: null, armed: !!t.card, revealed: t.revealed }),
    };
  });
  return v;
}
