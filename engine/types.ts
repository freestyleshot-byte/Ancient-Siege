// Core data types for the Ancient Siege rules engine.
// The engine is pure: no DOM, no timers, no Math.random. All randomness comes from state.rng.

export type PlayerId = 0 | 1; // 0 = top player (rows 1-3, summons on row 4), 1 = bottom (rows 16-18, row 15)
export type Cls = 'common' | 'elite' | 'hero' | 'boss' | 'ancient';
export type AttackKind = 'melee' | 'ranged' | 'none';

export interface CardDef {
  no: number;
  id: string;
  name: string;
  kind: 'monster' | 'spell' | 'trap';
  cls: Cls;
  text: string;
  // monsters
  attribute?: string;
  level?: number;
  types?: string[];
  atk?: number;
  hp?: number;
  speed?: number;
  attack?: AttackKind;
  range?: number;
  flying?: boolean;
  reach?: boolean;
  firewalker?: boolean;
  // spells/traps
  spellType?: string;
}

export interface Cell { c: number; r: number } // column 1-5, row 1-18

export interface CardInst { uid: string; cardId: string; owner: PlayerId }

export interface Unit {
  uid: string;          // same uid as the card instance it came from; tokens get "tok:<n>"
  cardId: string;
  owner: PlayerId;
  pos: Cell;
  hp: number;
  maxHp: number;
  atk: number;
  speed: number;
  airborne: boolean;
  acted: boolean;       // used its Battle Phase action this turn
  summonedInMain2: boolean;
  special: boolean;     // placed by an effect: does not count toward the field cap (7.5)
  token: boolean;
  talent: boolean;      // Hero Talent Effect unlocked (12.6)
}

export interface Corpse { cardId: string; owner: PlayerId; token: boolean }

export interface TrapSlot { coord: Cell | null; card: CardInst | null; revealed: boolean }

export interface PlayerState {
  ancient: 'holy-ancient' | 'dark-ancient';
  ancientHp: number;
  deck: CardInst[];
  hand: CardInst[];
  graveyard: CardInst[];
  banished: CardInst[];
  energy: number;
  energyCap: number;    // 8, or 9 after Last stand (6.3)
  lastStand: boolean;
  turnsTaken: number;   // this player's own turn count (drives 6.1)
  talent: number;
  shards: number;
  traps: TrapSlot[];    // exactly 3
  bridges: boolean[];   // control of bridges in columns 1, 3, 5 (11.2)
  spellsCastThisTurn: number;
}

export type Phase = 'setup' | 'main1' | 'battle' | 'main2' | 'over';

export interface GameEvent { t: string; [k: string]: unknown }

export interface GameState {
  seed: number;
  rng: number;          // PRNG state (mulberry32)
  turn: number;         // total player-turns started, from 1
  active: PlayerId;
  first: PlayerId;
  phase: Phase;
  players: [PlayerState, PlayerState];
  units: Unit[];
  corpses: Record<string, Corpse>; // key "c-r"
  nextTokenId: number;
  winner: PlayerId | null;
  winReason: string | null;
}

export type Target = { unit: string } | { ancient: PlayerId };

export type Action =
  | { type: 'bindTraps'; player: PlayerId; cells: Cell[] }
  | { type: 'summon'; player: PlayerId; card: string; at: Cell }
  | { type: 'setTrap'; player: PlayerId; card: string; slot: number }
  | { type: 'nextPhase'; player: PlayerId }
  | { type: 'act'; player: PlayerId; unit: string; path?: Cell[]; land?: boolean; attack?: Target }
  | { type: 'spendTalent'; player: PlayerId; unit: string }
  | { type: 'endTurn'; player: PlayerId; discard?: string[] }
  | { type: 'concede'; player: PlayerId };

export interface Result { state: GameState; events: GameEvent[] }

export class IllegalAction extends Error {}
