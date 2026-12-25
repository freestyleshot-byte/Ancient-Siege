// The effect vocabulary. Every card is expressed as data built from these pieces.
// A card that cannot be expressed is a signal to add one verb here, not a function per card.

import type { PlayerId } from './types';

/** Tags carried by a hit. Immunities and reductions key off these (ruling R6). */
export type Tag = 'melee' | 'ranged' | 'magic' | 'fire' | 'crystal' | 'arcane' | 'thunder'
  | 'spell' | 'trap' | 'effect' | 'infection' | 'attack';

export interface Filter {
  types?: string[];            // any of these monster types (Undead, Warrior, ...)
  attrs?: string[];            // any of these attributes (Dark, Light, ...)
  cls?: string[];              // common | elite | hero | boss  ("Normal Monster" = common+elite, R7)
  nameHas?: string;            // e.g. "Crystal"
  maxLevel?: number;
  minLevel?: number;
  flying?: boolean;
  talent?: boolean;            // Hero with Talent unlocked
  notTypes?: string[];         // none of these types (The Great Swamp)
  onHeldBridge?: boolean;      // standing on a bridge its controller holds (Hold the Bridge)
}

/** Who an effect lands on. */
export type Sel =
  | 'self' | 'target' | 'attacker' | 'victim' | 'killer' | 'host'      // host = monster an equip is on
  | { area: 'adjacent' | 'blast3' | 'blast5'; of: 'self' | 'target' | 'cell' | 'host'; who: Who; filter?: Filter; includeSelf?: boolean }
  | { line: number; who: Who; diagonal?: boolean; filter?: Filter }
  | { pathToTarget: true; who: Who }                                     // Gliding Stab
  | { field: Who; filter?: Filter };                                   // every monster on the field
export type Who = 'enemies' | 'allies' | 'all';

/** A number that may depend on the board. */
export type Amount =
  | number
  | { pct: number; of: 'self' | 'target' | 'host' | 'victim'; stat: 'atk' | 'hp' | 'maxHp' | 'baseAtk' | 'baseHp' }
  | { per: PerCount; each: number; base?: number | 'atk'; max?: number };
export type PerCount = 'graveMonstersBoth' | 'mySpellsOnField' | 'undeadOnField' | 'dragonsAnywhere'
  | 'myWarriors' | 'maxEnergy' | 'adjacentBeastInsectAllies' | 'enemiesAroundSelf' | 'highestPriestLevel';

export type Stat = 'atk' | 'maxHp' | 'speed';

/** Status kinds a monster can carry. Durations count the creator's turns (R5). */
export type StatusKind =
  | 'noMove' | 'noAttack' | 'noAct'            // restrict
  | 'immune'                                   // immune to all attacks and effects (Ghost, Banshee)
  | 'infection'                                // n = percent of max HP lost each End Phase
  | 'grounded'                                 // cannot take off
  | 'pinned'                                   // held by another unit (Grab, Bonewheels, Crow Demon, Slime)
  | 'mist' | 'crystallised'                    // delayed destroy marks
  | 'underground' | 'slumber' | 'cannotActNext' | 'dormant' | 'holding' | 'quarry' | 'bloodDrunk' | 'banishAtEnd';

/** The verbs. */
export type Verb =
  | { v: 'deal'; to: Sel; amount: Amount; tags?: Tag[]; noRetaliation?: boolean; onHit?: Verb[]; onKill?: Verb[] }
  | { v: 'flag'; set: string }
  | { v: 'destroyCards'; count: number; of: 'opponent' }
  | { v: 'heal'; to: Sel; amount: Amount }
  | { v: 'infect'; to: Sel; n: number }
  | { v: 'restrict'; to: Sel; status: StatusKind; turns: number; n?: number; chance?: number }
  | { v: 'modify'; to: Sel; stat: Stat; amount: Amount; turns?: number; setTo?: number }
  | { v: 'knockBack'; to: Sel; from: 'self' | 'attacker' | 'victim' }
  | { v: 'move'; who: Sel; to: 'chosenCell' | 'towardSelf' | 'swapChosenAlly' | 'leap'; range?: number }
  | { v: 'summon'; what: SummonWhat; where: 'adjacent' | 'sameCell' | 'summonRow' | 'chosen' | 'trapCell' | 'corpsesBlast5'; count: number; canActNow?: boolean }
  | { v: 'destroy'; to: Sel; banish?: boolean; marked?: StatusKind }
  | { v: 'draw'; count: number; from?: 'deck' | 'graveyard' | 'oppGraveyard'; filter?: CardFilter; untilFound?: boolean; who?: 'me' | 'opponent' }
  | { v: 'land'; to: Sel; grounded?: number; lavaKills?: boolean }
  | { v: 'tribute'; what: Filter; count: number }
  | { v: 'resource'; who: 'me' | 'opponent'; talent?: number; shards?: number; energy?: number; energyCap?: number; steal?: boolean }
  | { v: 'cell'; make: 'lava' | 'swamp' | 'blocked'; at: 'chosen' | 'trapCell' | 'line'; turns?: number; range?: number }
  | { v: 'collapse'; turns: number }                      // Collapsed Span: clears and closes a whole Bridge
  | { v: 'negate'; what: 'spells'; turns: number }
  | { v: 'reveal'; what: 'traps'; area: 'adjacent' | 'blast3'; toBoth?: boolean }
  | { v: 'later'; when: 'nextOwnTurnStart' | 'opponentEndPhase' | 'nextOwnEndPhase' | 'thisEndPhase'; do: Verb[] }
  | { v: 'chance'; pct: number; do: Verb[] }
  | { v: 'if'; cond: Cond; do: Verb[]; else?: Verb[] };

export type SummonWhat =
  | { token: { name: string; atk: number; hp: number | 'halfSelfHp'; speed: number; types?: string[]; cannotAct?: boolean } }
  | { card: string | CardFilter; from: ('deck' | 'hand' | 'graveyard')[] }
  | { copyOf: 'target' | 'self'; asToken: true };

export interface CardFilter { battleDeath?: boolean; id?: string; uid?: string; kind?: 'monster' | 'spell' | 'trap'; nameHas?: string; textHas?: string; filter?: Filter }

export type Cond =
  | { onLava: true }
  | { control: Filter }
  | { myAncientLower: true }
  | { targetIs: Filter }
  | { victimIs: Filter }
  | { targetAlive: true }
  | { coin: true };

/** Always-on modifiers while the monster is on the field (or the equip/field spell is). */
export interface Mods {
  attackTags?: Tag[];                                   // e.g. ['magic','crystal'] (R6)
  immune?: Tag[];                                       // Phalanx: ranged+magic; Svarog: spell+trap
  reduce?: { tag?: Tag; fromAttr?: string; pct: number }[];
  evade?: { pct: number; unless?: Tag[] };
  bonusVs?: { filter: Filter; amount: number }[];
  reach?: boolean;
  firewalker?: boolean;
  lowFlying?: boolean;                                  // Mosquito: melee may hit it while airborne
  attacksPerTurn?: number;
  retaliationMult?: number;
  atk?: Amount; maxHp?: Amount; speed?: number;
  lifesteal?: boolean;                                  // heals the damage it deals (Blood Drunk)
  cannotBeNormalSummoned?: boolean;
  extraSpellsPerTurn?: number;
  infectionTicksExtra?: number;                         // Gaping Dragon
  speedCap?: number;                                    // Walk of Peace
  noForcedMove?: boolean;                               // Hold the Bridge
}

export type Trigger =
  | 'summoned' | 'destroyed' | 'hitUnit' | 'killedUnit' | 'damaged' | 'attacked'
  | 'ownEndPhase' | 'anyEndPhase' | 'ownTurnStart' | 'allyDestroyed' | 'enemyEntersTrap';

export interface Aura { area: 'adjacent' | 'blast3'; who: Who; filter?: Filter; mods: Mods; includeSelf?: boolean }

export interface Ability {
  name: string;
  /** passive: mods/auras/trigger; active: used in place of attacking (5.2); anytime: during own turn, no action. */
  kind: 'passive' | 'active' | 'anytime';
  talent?: boolean;              // locked until a Talent is spent on this Hero (12.6)
  on?: Trigger;
  every?: number;                // fires every N own turns (Titanium Demon, Forced Landing)
  cooldown?: number;             // own turns between uses
  battleOnly?: boolean;
  perDuel?: number;
  perTurn?: number;
  charges?: number;
  cost?: { energy?: number; talent?: number };
  target?: 'enemyUnit' | 'allyUnit' | 'anyUnit' | 'cell' | 'direction' | 'none';
  range?: number;
  mods?: Mods;
  aura?: Aura;
  /** For field and continuous spells: modifiers on every matching monster while the card is face up. */
  fieldAura?: { who: Who; filter?: Filter; mods: Mods };
  handled?: boolean;             // the notes describe behaviour the engine implements directly
  do?: Verb[];
  notes?: string;                // anything the data cannot yet express; the card test lists these
}

export interface SpellDef {
  /** Where the card may be attached / when it may be played. */
  equipTo?: Filter & { own?: boolean; enemyToo?: boolean; ancient?: boolean };
  requires?: Filter;             // "Priest Effect: only while you control a Priest"
  cost?: { talent?: number; talentUnlessPriest?: boolean };
  duration?: number;             // own turns it stays
  charges?: number;
  setCondition?: 'bridgeCell' | 'nextToLava' | 'bridgeCellOwnSide';
}

export interface CardEffects {
  abilities: Ability[];
  spell?: SpellDef;
  forcedLanding?: { every: number; lavaKills: boolean };
  tribute?: { of: string; notSameTurn: boolean };     // Stray Demon / Demon Firesage summon conditions
}

export type Owner = PlayerId;
