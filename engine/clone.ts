// Fast deep copy of a GameState. Card instances, corpses and delayed-effect records are never
// mutated in place, so they are shared; everything the reducer mutates is copied.
import type { GameState, PlayerState, Unit } from './types';

const cloneUnit = (u: Unit): Unit => ({
  ...u, pos: { ...u.pos }, statuses: u.statuses.map((x) => ({ ...x })), equips: [...u.equips], bonus: { ...u.bonus },
  uses: { ...u.uses }, lastUsed: { ...u.lastUsed }, hits: { ...u.hits },
  extraTypes: u.extraTypes ? [...u.extraTypes] : undefined,
});

const clonePlayer = (p: PlayerState): PlayerState => ({
  ...p, deck: [...p.deck], hand: [...p.hand], graveyard: [...p.graveyard], banished: [...p.banished],
  traps: p.traps.map((t) => ({ ...t })), bridges: [...p.bridges], spells: p.spells.map((x) => ({ ...x })),
});

export function cloneState(s: GameState): GameState {
  const terrain: GameState['terrain'] = {};
  for (const k in s.terrain) terrain[k] = { ...s.terrain[k] };
  return {
    ...s, players: [clonePlayer(s.players[0]), clonePlayer(s.players[1])], units: s.units.map(cloneUnit),
    corpses: { ...s.corpses }, later: [...s.later], terrain, flags: { ...s.flags },
  };
}
