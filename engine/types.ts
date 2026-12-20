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
  statuses: Status[];
  equips: string[];     // uids of equip spells attached (they live in the owner's spell cells)
  bonus: { atk: number; maxHp: number; speed: number }; // permanent changes from effects
  uses: Record<string, number>;   // ability name -> times used (per duel / charges)
  lastUsed: Record<string, number>; // ability name -> owner's turnsTaken when last used (cooldowns, per turn)
  hits: Record<string, number>;   // target uid -> hits landed (Stab, Bleed)
  attacksMade: number;  // this turn
  turnsOnField: number; // owner's turns started with this unit on the field (Forced Landing)
  tokenOf?: TokenStats; // set for tokens: their own stat line
  extraTypes?: string[]; // types gained from effects (Dragon Transformation, Blood Drunk)
}

export interface TokenStats { name: string; atk: number; hp: number; speed: number; types?: string[]; cannotAct?: boolean }

export interface Status {
  k: string;            // StatusKind, or 'mod' for a timed stat change
  n?: number;           // infection %, or mod amount
  stat?: 'atk' | 'maxHp' | 'speed';
  set?: number;         // mod that sets the stat instead of adding
  left: number;         // turns remaining, counted on `owner`'s End Phases (R5); 99 = until removed
  owner: PlayerId;
  src?: string;         // uid of the unit that applied it (pins end when it dies)
}

export interface SpellSlot {
  card: CardInst;
  host?: string;        // unit uid for equips, 'ancient' for Corruption
  left?: number;        // own turns remaining
  charges?: number;
  faceDown?: boolean;
  castTurn: number;     // s.turn when it entered the cell
  cell?: Cell;          // where an area spell was aimed (Bountiful Sunlight)
}

export interface Later { when: 'nextOwnTurnStart' | 'opponentEndPhase' | 'nextOwnEndPhase' | 'thisEndPhase'; owner: PlayerId; src: string; cardId: string; verbs: unknown[]; target?: string; cell?: Cell; dueTurn: number }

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
  spells: SpellSlot[];  // max 5 (10.2)
  field: CardInst | null; // field spell cell (2.6, 10.4)
  spellsNegated: number; // own turns left of Vow of Silence on this player
  energyCapBonus: number; // this turn only (Linking the Flame)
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
  later: Later[];
  flags: Record<string, number>; // duel-wide switches: 'calamity', 'haunt:<uid>', ...
  terrain: Record<string, { make: 'lava' | 'swamp' | 'blocked'; left: number; owner: PlayerId }>;
  winner: PlayerId | null;
  winReason: string | null;
}

export type Target = { unit: string } | { ancient: PlayerId };
/** Where an ability or spell is aimed. */
export interface Aim { unit?: string; cell?: Cell; dir?: Cell; ancient?: boolean; card?: string }

export type Action =
  | { type: 'bindTraps'; player: PlayerId; cells: Cell[] }
  | { type: 'summon'; player: PlayerId; card: string; at: Cell; tribute?: string; tributes?: string[]; aim?: Aim }
  | { type: 'useSpell'; player: PlayerId; card: string; ability: string; aim?: Aim }
  | { type: 'setTrap'; player: PlayerId; card: string; slot: number }
  | { type: 'nextPhase'; player: PlayerId }
  | { type: 'act'; player: PlayerId; unit: string; path?: Cell[]; land?: boolean; attack?: Target; ability?: string; aim?: Aim }
  | { type: 'use'; player: PlayerId; unit: string; ability: string; aim?: Aim }
  | { type: 'cast'; player: PlayerId; card: string; aim?: Aim }
  | { type: 'flipTrap'; player: PlayerId; slot: number }
  | { type: 'spendTalent'; player: PlayerId; unit: string }
  | { type: 'endTurn'; player: PlayerId; discard?: string[] }
  | { type: 'concede'; player: PlayerId };

export interface Result { state: GameState; events: GameEvent[] }

export class IllegalAction extends Error {}
