import { PACK_INSTINCT_EACH } from './balance';
// Every card's effects, expressed in the vocabulary of engine/effects.ts.
// Stats, types and keywords come from cards.json; this file holds only behaviour.
// Ruling references (R#, C#) are in docs/rulings.md.
import type { CardEffects, Filter } from '../engine/effects';

const undead: Filter = { types: ['Undead'] };
const priest: Filter = { types: ['Priest'] };
const warrior: Filter = { types: ['Warrior'] };
const crystalName: Filter = { nameHas: 'Crystal' };
const infects = (n: number): CardEffects['abilities'][number] =>
  ({ name: `Infection ${n}`, kind: 'passive', on: 'hitUnit', do: [{ v: 'infect', to: 'target', n }] });
const magic = (k: 'crystal' | 'arcane' | 'fire' | 'thunder') =>
  ({ name: `${k} magic`, kind: 'passive' as const, mods: { attackTags: ['magic' as const, k] } });

export const EFFECTS: Record<string, CardEffects> = {
  // ------------------------------------------------------------------ Crystal
  'crystal-golem': { abilities: [
    { name: 'Crystal Armor', kind: 'passive', mods: { reduce: [{ tag: 'ranged', pct: 75 }] } },
    { name: 'Crystallization', kind: 'passive', on: 'ownEndPhase', do: [{ v: 'heal', to: 'self', amount: 500 }] },
  ] },
  'crystal-winged-beast': { abilities: [magic('crystal')], forcedLanding: { every: 2, lavaKills: true } },
  'crystal-dragon-malix': { abilities: [
    { name: 'Crystal Breath', kind: 'active', target: 'direction', do: [
      { v: 'deal', to: { line: 3, who: 'enemies', diagonal: true }, amount: { pct: 100, of: 'self', stat: 'atk' }, tags: ['magic', 'crystal'] },
      { v: 'restrict', to: { line: 3, who: 'enemies', diagonal: true }, status: 'crystallised', turns: 1 },
      { v: 'later', when: 'opponentEndPhase', do: [{ v: 'destroy', to: { field: 'enemies' }, marked: 'crystallised' }] },
    ] },
    { name: 'Master Sorcery', kind: 'passive', mods: { extraSpellsPerTurn: 1 } },
  ] },
  'undead-crystal-soldier': { abilities: [] },
  'undead-crystal-mage': { abilities: [magic('crystal')] },
  'crystal-knight': { abilities: [] },

  // ------------------------------------------------------------------ Undead
  'the-channeler': { abilities: [magic('arcane'),
    { name: "Channeler's War Dance", kind: 'active', target: 'none', do: [{ v: 'modify', to: { field: 'allies', filter: undead }, stat: 'atk', amount: 500, turns: 3 }] }] },
  'hollow': { abilities: [{ name: 'Rage', kind: 'passive', mods: { attacksPerTurn: 2 } }] },
  'undead-soldier': { abilities: [] },
  'undead-bowman': { abilities: [] },
  'black-knight': { abilities: [{ name: 'Fire Resistance', kind: 'passive', mods: { immune: ['fire'] } }] },
  'infested-ghoul': { abilities: [{ handled: true, name: 'Grab', kind: 'active', target: 'enemyUnit', range: 1, do: [
    { v: 'restrict', to: 'target', status: 'pinned', turns: 99 }], notes: 'target must be Undead or Human; pinned target takes Ghoul ATK each turn; ends when Ghoul dies (C6)' }] },
  'ghost': { abilities: [
    { name: 'Cursed Being', kind: 'anytime', cooldown: 3, do: [{ v: 'restrict', to: 'self', status: 'immune', turns: 1 }] },
    { handled: true, name: 'Stab', kind: 'passive', on: 'hitUnit', notes: 'on the 2nd hit on the same target, +30% of its max HP' },
  ] },
  'banshee': { abilities: [
    { name: 'Cursed Being', kind: 'anytime', cooldown: 3, do: [{ v: 'restrict', to: 'self', status: 'immune', turns: 1 }] },
    { name: 'Scream of Terror', kind: 'active', target: 'none', do: [
      { v: 'restrict', to: { area: 'blast3', of: 'self', who: 'enemies' }, status: 'noAct', turns: 1 }] },
  ] },
  'darkwraith': { abilities: [{ name: 'Dark Hand', kind: 'passive', on: 'killedUnit', do: [
    { v: 'if', cond: { targetIs: { cls: ['hero'] } }, do: [{ v: 'resource', who: 'me', talent: 1, steal: true }] }] }] },
  'mass-of-souls': { abilities: [{ name: 'Ooze Attack', kind: 'passive', on: 'hitUnit', do: [{ v: 'modify', to: 'target', stat: 'speed', amount: -1 }] }] },
  'undead-dragon': { abilities: [infects(15)] },
  'skeleton-warrior': { abilities: [{ name: 'Retaliation', kind: 'passive', mods: { retaliationMult: 2 } }] },
  'skeleton-archer': { abilities: [{ handled: true, name: 'Respawn', kind: 'passive', on: 'destroyed', perDuel: 1, do: [
    { v: 'restrict', to: 'self', status: 'slumber', turns: 1 }], notes: 'C4: survives at 1 HP unable to act; back to full HP at your next turn start if not hit' }] },
  'necromancer': { abilities: [
    { name: 'True Sight', kind: 'passive', on: 'summoned', do: [{ v: 'draw', count: 1, from: 'deck', filter: { id: 'skull-lantern' } }] },
    { handled: true, name: 'Call of the Haunted', kind: 'passive', on: 'allyDestroyed', notes: 'C3: L3- Undead Warrior returns to your summon row at your next turn start, once per monster' },
  ] },
  'bonewheels': { abilities: [{ handled: true, name: 'High-speed Rolling', kind: 'active', target: 'direction', range: 5, do: [
    { v: 'restrict', to: 'target', status: 'pinned', turns: 99 }], notes: 'rolls up to 5 in a line; first monster reached is pinned and takes ATK each turn; Bonewheels locked until it dies (C6)' }] },
  'gravelord-nyx': { abilities: [
    { handled: true, name: 'Allegiance to the Gravelord', kind: 'active', perTurn: 1, target: 'none', do: [
      { v: 'summon', what: { token: { name: 'Skeleton Token', atk: 1300, hp: 700, speed: 3, types: ['Undead', 'Warrior'] } }, where: 'corpsesBlast5', count: 99 }],
      notes: 'every corpse in Blast 5x5 (either side, C5) becomes a token under your control' },
    { name: 'Gravelord Dance', kind: 'active', target: 'none', do: [
      { v: 'deal', to: { area: 'blast3', of: 'self', who: 'enemies' }, amount: { per: 'undeadOnField', each: 200, base: 'atk' } }] },
    infects(20),
  ] },
  'the-pursuer': { abilities: [{ handled: true, name: 'Pursue', kind: 'passive', on: 'summoned', notes: 'choose an enemy (not Ancient); if destroyed, returns 2 turns later while that enemy lives' }] },
  'pinwheel': { abilities: [magic('fire'), { handled: true, name: 'Shadow Clone', kind: 'active', cooldown: 2, target: 'none', do: [
    { v: 'summon', what: { token: { name: 'Pinwheel illusion', atk: 0, hp: 300, speed: 3 } }, where: 'adjacent', count: 2 }],
    notes: 'then secretly shuffle the three; hidden from the opponent' }] },
  'skeleton-beast': { abilities: [] },
  'bloathead': { abilities: [] },
  'four-ministers': { abilities: [
    { name: 'Life Drain', kind: 'passive', on: 'killedUnit', do: [
      { v: 'if', cond: { targetIs: { cls: ['hero'] } }, do: [{ v: 'resource', who: 'me', talent: 1, steal: true }] }] },
    { name: 'Self-sacrifice', kind: 'anytime', charges: 3, cost: { talent: 1 }, do: [{ v: 'heal', to: 'self', amount: { pct: 100, of: 'self', stat: 'maxHp' } }] },
  ] },
  'drowned-deckhand': { abilities: [{ handled: true, name: 'Undertow', kind: 'passive', on: 'destroyed', do: [{ v: 'knockBack', to: 'killer', from: 'self' }], notes: 'melee kills only' }] },
  'drowned-ferryman': { abilities: [{ name: 'Passage', kind: 'active', perTurn: 1, target: 'allyUnit', range: 3, do: [{ v: 'move', who: 'self', to: 'swapChosenAlly', range: 3 }] }] },
  'skeleton-dog': { abilities: [infects(10)] },
  'carrion-swarm': { abilities: [
    { name: 'Carrion Feast', kind: 'passive', mods: { atk: { per: 'graveMonstersBoth', each: 150, max: 1500 } } }, infects(10)] },

  // ------------------------------------------------------------------ Way of White / Priest
  'grandmaster-merlin': { abilities: [magic('arcane'),
    { name: 'Arcane Knowledge', kind: 'anytime', talent: true, perDuel: 1, do: [{ v: 'draw', count: 1, from: 'oppGraveyard', filter: { kind: 'spell' } }] }] },
  'serpent-priest': { abilities: [{ name: 'Immobilization', kind: 'passive', on: 'hitUnit', do: [{ v: 'restrict', to: 'target', status: 'noMove', turns: 2 }] }] },
  'lila-pureheart': { abilities: [{ name: 'Faithful', kind: 'passive', talent: true, on: 'ownEndPhase', do: [
    { v: 'draw', count: 1, from: 'deck', filter: { kind: 'spell', textHas: 'Priest Effect' } }] }] },
  'john-the-rock': { abilities: [{ name: 'Stagger', kind: 'passive', talent: true, on: 'hitUnit', do: [{ v: 'restrict', to: 'target', status: 'noAct', turns: 1 }] }] },
  'solice-sunbringer': { abilities: [{ handled: true, name: 'Jolly Cooperation', kind: 'active', talent: true, perTurn: 1, target: 'enemyUnit',
    notes: 'Special Summon a Hero from hand with its Talent; if the targeted enemy dies this turn, that Hero is destroyed' }] },
  'paladin-rolan': { abilities: [
    { handled: true, name: 'Bone Smasher', kind: 'passive', mods: { bonusVs: [{ filter: undead, amount: 1000 }] }, notes: 'monsters it kills are banished' },
    { name: 'Hammer Time', kind: 'active', talent: true, target: 'none', do: [
      { v: 'deal', to: { area: 'blast3', of: 'self', who: 'enemies' }, amount: { pct: 100, of: 'self', stat: 'atk' },
        onKill: [{ v: 'if', cond: { victimIs: undead }, do: [{ v: 'modify', to: 'self', stat: 'atk', amount: 500 }] }] }] },
  ] },
  'cleric-of-dawn': { abilities: [{ name: 'Mend', kind: 'active', perTurn: 1, target: 'allyUnit', range: 2, do: [{ v: 'heal', to: 'target', amount: 500 }] }] },
  'barrier-specialist': { abilities: [{ name: 'Sanctuary', kind: 'passive', aura: { area: 'adjacent', who: 'allies', mods: { reduce: [{ pct: 25 }] } } }] },
  'sister-agnes': { abilities: [{ handled: true, name: 'Keeper of Relics', kind: 'passive', notes: 'each Priest Equip you control has +1 charge' }] },
  'templar-of-the-gods': { abilities: [{ name: 'Consecrated Blade', kind: 'passive', mods: { bonusVs: [{ filter: { types: ['Undead', 'Fiend'] }, amount: 600 }] } }] },
  'solena-dawn-chaplain': { abilities: [{ handled: true, name: 'Benediction', kind: 'passive', notes: 'when a Priest Equip charge is spent: heal 600 to your monsters in Blast 3x3 around her' }] },
  'knight-of-the-white-church': { abilities: [{ name: 'Faith Unshaken', kind: 'passive', mods: { reduce: [{ fromAttr: 'Dark', pct: 25 }], immune: ['infection'] } }] },
  'candle-bearer': { abilities: [{ name: 'Vigil', kind: 'passive', do: [{ v: 'reveal', what: 'traps', area: 'adjacent', toBoth: true }] }] },
  'tower-knight': { abilities: [{ handled: true, name: 'Spearwall', kind: 'passive', aura: { area: 'adjacent', who: 'allies', filter: warrior, mods: { maxHp: 500 }, includeSelf: true },
    notes: 'only while adjacent to another of your Warriors' }] },
  'sabrina-moonshadow': { abilities: [{ handled: true, name: 'Defence Against Dark Arts', kind: 'passive', talent: true,
    mods: { bonusVs: [{ filter: { types: ['Fiend'] }, amount: 1000 }, { filter: { attrs: ['Dark'] }, amount: 1000 }] }, notes: 'once even if both match' }] },

  // ------------------------------------------------------------------ Demon and Fiend
  'taurus-demon': { abilities: [{ name: 'Massive Jump', kind: 'active', target: 'cell', range: 2, do: [
    { v: 'move', who: 'self', to: 'leap', range: 2 },
    { v: 'deal', to: { area: 'blast3', of: 'self', who: 'all' }, amount: { pct: 100, of: 'self', stat: 'atk' } },
    { v: 'restrict', to: 'self', status: 'cannotActNext', turns: 1 }] }] },
  'asylum-demon': { abilities: [{ name: 'Call of Darkness', kind: 'active', cost: { energy: 1 }, target: 'none', do: [{ v: 'draw', count: 1, from: 'deck', filter: { id: 'stray-demon' } }] }] },
  'stray-demon': { tribute: { of: 'asylum-demon', notSameTurn: true }, abilities: [
    { name: 'Body Slam', kind: 'active', target: 'none', do: [{ v: 'deal', to: { area: 'adjacent', of: 'self', who: 'enemies' }, amount: { pct: 100, of: 'self', stat: 'atk' } }] },
    { name: 'Call of Darkness', kind: 'active', cost: { energy: 3 }, target: 'none', do: [{ v: 'draw', count: 1, from: 'deck', filter: { id: 'demon-firesage' } }] },
  ] },
  'demon-firesage': { tribute: { of: 'stray-demon', notSameTurn: true }, abilities: [magic('fire'),
    { handled: true, name: 'Soul Harvest', kind: 'passive', notes: 'when a Fiend you control kills: +1 Energy and +1 Talent Shard' }] },
  'titanium-demon': { abilities: [
    { name: 'Magic Imbued', kind: 'passive', every: 2, on: 'ownTurnStart', do: [{ v: 'deal', to: { area: 'blast5', of: 'self', who: 'enemies' }, amount: 500, tags: ['magic', 'thunder'] }] },
    { handled: true, name: 'Guarded Treasure', kind: 'passive', on: 'destroyed', do: [{ v: 'draw', count: 1, who: 'opponent', untilFound: true, filter: { kind: 'spell' } }], notes: 'spell or trap' },
  ] },
  'bell-gargoyle': { abilities: [{ handled: true, name: 'Another One', kind: 'passive', on: 'damaged', perDuel: 1, do: [
    { v: 'later', when: 'nextOwnEndPhase', do: [{ v: 'summon', what: { token: { name: 'Bell Gargoyle Token', atk: 2200, hp: 'halfSelfHp', speed: 3 } }, where: 'adjacent', count: 1 }] }],
    notes: 'only if it survives 2 turns after first damage' }] },
  'bat-wing-demon': { forcedLanding: { every: 0, lavaKills: false }, abilities: [
    { name: 'Lightning Spear', kind: 'passive', mods: { bonusVs: [{ filter: { types: ['Dragon'] }, amount: 1000 }] } },
    { name: 'Paralysis', kind: 'passive', on: 'hitUnit', do: [{ v: 'chance', pct: 50, do: [{ v: 'modify', to: 'target', stat: 'speed', amount: 0, setTo: 0, turns: 2 }] }] },
  ], },
  'crow-demon': { abilities: [{ handled: true, name: 'Jumping Grab', kind: 'active', target: 'enemyUnit', range: 1, do: [{ v: 'restrict', to: 'target', status: 'pinned', turns: 99 }],
    notes: 'Hero targets only; target takes ATK each turn; after a kill this way cannot move 2 turns (C6)' }] },
  'chaos-witch-lamia': { abilities: [
    { handled: true, name: 'Spider Queen', kind: 'passive', notes: 'monsters killed adjacent to her become Infested Spider tokens (500/500/4) for you' },
    { name: 'Corrosive Breath', kind: 'active', target: 'cell', range: 1, do: [{ v: 'cell', make: 'swamp', at: 'chosen' }] },
  ] },
  'imp-swarmling': { abilities: [] },
  'svarog-god-of-fire': { abilities: [
    { name: 'The Lord Soul', kind: 'passive', mods: { atk: { per: 'maxEnergy', each: 300 }, maxHp: { per: 'maxEnergy', each: 600 } } },
    { handled: true, name: 'Linking the Flame', kind: 'anytime', notes: 'tribute all your other monsters: +1 max Energy each, this turn' },
    { name: 'Immortality', kind: 'passive', mods: { immune: ['spell', 'trap'] } },
  ] },

  // ------------------------------------------------------------------ Beast, swarm, insects
  'small-rat': { abilities: [infects(10)] },
  'undead-attack-dog': { abilities: [{ name: 'Evasion', kind: 'passive', mods: { evade: { pct: 30, unless: ['magic', 'effect'] } } }] },
  'giant-rat': { abilities: [infects(15), { name: 'Swarm', kind: 'passive', on: 'destroyed', do: [
    { v: 'summon', what: { card: 'small-rat', from: ['deck', 'hand', 'graveyard'] }, where: 'adjacent', count: 1 },
    { v: 'summon', what: { token: { name: 'Small Rat', atk: 400, hp: 700, speed: 4 } }, where: 'sameCell', count: 1 }] }] },
  'mosquito': { abilities: [
    { name: 'Evasion', kind: 'passive', mods: { evade: { pct: 70, unless: ['effect'] }, lowFlying: true } }, infects(5)] },
  'burrowing-rockworm': { abilities: [{ handled: true, name: 'Dig', kind: 'active', target: 'none', do: [{ v: 'restrict', to: 'self', status: 'underground', turns: 99 }],
    notes: 'surfacing is free; must stay up 2 turns before digging again' }] },
  'plague-rat': { abilities: [infects(10)] },
  'brood-mother': { abilities: [{ name: 'Hatch', kind: 'passive', on: 'destroyed', do: [
    { v: 'summon', what: { card: 'mosquito', from: ['deck'] }, where: 'adjacent', count: 2 }] }] },
  'skyrender': { abilities: [{ handled: true, name: 'Dive Bomb', kind: 'active', cooldown: 3, target: 'enemyUnit', do: [
    { v: 'land', to: 'self' }, { v: 'deal', to: 'target', amount: { pct: 100, of: 'self', stat: 'atk' }, noRetaliation: true }],
    notes: 'lands on an empty cell adjacent to the target' }] },
  'crow': { abilities: [] },
  'basilisk': { abilities: [{ handled: true, name: 'Fog Spew', kind: 'active', perTurn: 1, target: 'none', do: [
    { v: 'restrict', to: { area: 'adjacent', of: 'self', who: 'enemies' }, status: 'mist', turns: 1 },
    { v: 'later', when: 'nextOwnEndPhase', do: [{ v: 'destroy', to: { field: 'enemies' } }] }],
    notes: 'mist is on cells; enemies inside at that End Phase are destroyed' }] },

  // ------------------------------------------------------------------ Dragon
  'gaping-dragon': { abilities: [
    { name: 'Acid Throw-Up', kind: 'active', target: 'none', do: [
      { v: 'deal', to: { area: 'blast3', of: 'self', who: 'enemies' }, amount: { pct: 100, of: 'self', stat: 'atk' }, tags: ['infection'] },
      { v: 'infect', to: { area: 'blast3', of: 'self', who: 'enemies' }, n: 10 }] },
    { name: 'Poison Mastery', kind: 'passive', mods: { infectionTicksExtra: 1 } },
  ] },
  'black-dragon-of-calamity': { forcedLanding: { every: 2, lavaKills: false }, abilities: [
    { name: 'Dark Fire Breath', kind: 'active', target: 'direction', do: [{ v: 'deal', to: { line: 4, who: 'enemies' }, amount: { pct: 100, of: 'self', stat: 'atk' }, tags: ['fire'] }],
      notes: 'removes field spell effect from those cells' },
    { name: 'Mark of Calamity', kind: 'active', perDuel: 1, target: 'none', do: [{ v: 'flag', set: 'calamity' }],
      notes: 'permanent for the rest of the duel' },
  ] },
  'wyrmling': { abilities: [{ name: 'Hatchling', kind: 'passive', on: 'destroyed', do: [
    { v: 'draw', count: 1, from: 'graveyard', filter: { kind: 'monster', filter: { types: ['Dragon'] } } }] }] },
  'young-drake': { abilities: [] },
  'fledgling-wyvern': { abilities: [{ handled: true, name: 'Last Clutch', kind: 'passive', on: 'destroyed', do: [
    { v: 'summon', what: { token: { name: 'Dragon Egg', atk: 0, hp: 1000, speed: 0, cannotAct: true } }, where: 'sameCell', count: 1 }],
    notes: 'tribute the Egg in Main Phase to summon a Dragon from hand for free' }] },

  // ------------------------------------------------------------------ Fire and lava
  'lava-crawler': { abilities: [] },
  'flame-dancer': { abilities: [{ handled: true, name: 'Heat Haze', kind: 'passive', notes: '+400 ATK while on lava' }] },
  'pyromancer-of-the-swamp': { abilities: [magic('fire'), { name: 'Open the Vent', kind: 'active', cooldown: 2, target: 'cell', range: 3, do: [
    { v: 'cell', make: 'lava', at: 'chosen', turns: 1, range: 3 }] }] },
  'leviathan-spawn': { abilities: [{ name: 'Dragging Wake', kind: 'passive', aura: { area: 'adjacent', who: 'enemies', mods: { speed: -1 } } }] },
  'smelter-golem': { abilities: [{ name: 'Reforge', kind: 'passive', on: 'anyEndPhase', do: [
    { v: 'if', cond: { onLava: true }, do: [{ v: 'heal', to: 'self', amount: 500 }] }] }] },

  // ------------------------------------------------------------------ Warriors, misc monsters
  'thornar-the-wicked': { abilities: [
    { name: 'Thorn Armor', kind: 'passive', on: 'ownEndPhase', do: [{ v: 'deal', to: { area: 'adjacent', of: 'self', who: 'enemies' }, amount: 700, tags: ['effect'] }] },
    { name: 'Invader', kind: 'passive', talent: true, on: 'killedUnit', do: [{ v: 'if', cond: { targetIs: { cls: ['hero'] } }, do: [{ v: 'resource', who: 'me', talent: 1 }] }] },
  ] },
  'elaith-of-the-darkmoon': { abilities: [
    { name: 'Giant Blue Orb', kind: 'active', target: 'enemyUnit', range: 4, do: [
      { v: 'deal', to: 'target', amount: { per: 'mySpellsOnField', each: 300, base: 'atk' }, tags: ['ranged', 'magic', 'crystal'] }] },
    { name: 'Teleport', kind: 'passive', on: 'damaged', notes: 'may move up to Speed during the opponent turn' },
  ] },
  'dragon-slayer-dietrich': { abilities: [
    { name: 'Gliding Stab', kind: 'active', target: 'enemyUnit', range: 3, do: [{ v: 'later', when: 'nextOwnTurnStart', do: [
      { v: 'deal', to: { pathToTarget: true, who: 'enemies' }, amount: { pct: 100, of: 'self', stat: 'atk' } }] }],
      notes: 'hits every enemy in the box between Dietrich and the target, next turn' },
    { name: 'Dragon Slayer', kind: 'passive', mods: { bonusVs: [{ filter: { types: ['Dragon'] }, amount: 1000 }], atk: { per: 'dragonsAnywhere', each: 500 } } },
    { name: 'Duo', kind: 'passive', on: 'allyDestroyed', do: [{ v: 'if', cond: { victimIs: { nameHas: 'Executioner Johann' } }, do: [
      { v: 'modify', to: 'self', stat: 'maxHp', amount: { pct: 100, of: 'victim', stat: 'baseHp' } }, { v: 'modify', to: 'self', stat: 'speed', amount: -1 }] }] },
  ] },
  'executioner-johann': { abilities: [
    { name: 'Holy Slam', kind: 'active', target: 'none', do: [
      { v: 'modify', to: 'self', stat: 'atk', amount: { per: 'enemiesAroundSelf', each: 200 } },
      { v: 'deal', to: { area: 'blast3', of: 'self', who: 'enemies' }, amount: { pct: 100, of: 'self', stat: 'atk' } }] },
    { name: 'Cannibalism', kind: 'passive', on: 'killedUnit', do: [{ v: 'if', cond: { targetIs: { types: ['Undead', 'Human'] } }, do: [
      { v: 'heal', to: 'self', amount: { pct: 100, of: 'victim', stat: 'baseHp' } }, { v: 'modify', to: 'self', stat: 'atk', amount: 800 }] }] },
    { name: 'Duo', kind: 'passive', on: 'allyDestroyed', do: [{ v: 'if', cond: { victimIs: { nameHas: 'Dragon Slayer Dietrich' } }, do: [
      { v: 'modify', to: 'self', stat: 'maxHp', amount: { pct: 100, of: 'victim', stat: 'baseHp' } }, { v: 'modify', to: 'self', stat: 'speed', amount: -1 }] }] },
  ] },
  'stone-guardian': { abilities: [
    { name: 'Slumber', kind: 'passive', on: 'summoned', do: [{ v: 'restrict', to: 'self', status: 'dormant', turns: 99 }],
      notes: 'wakes when damaged or when an enemy enters its Blast 3x3' },
    { name: 'Tranquil', kind: 'active', target: 'none', do: [{ v: 'modify', to: { area: 'blast3', of: 'self', who: 'all' }, stat: 'speed', amount: -1, turns: 5 }] },
  ] },
  'marvelous-hunter': { abilities: [
    { handled: true, name: 'Bleed', kind: 'passive', on: 'hitUnit', notes: 'after 2 hits on the same target, +25% of its max HP' },
    { name: 'Blood Drunk', kind: 'anytime', talent: true, perDuel: 1, do: [
      { v: 'modify', to: 'self', stat: 'atk', amount: 800 }, { v: 'modify', to: 'self', stat: 'maxHp', amount: 1200 }],
      handled: true, notes: 'becomes Beast/Warrior; heals the damage it deals as it deals it' },
  ] },
  'knight-mordred': { abilities: [
    { handled: true, name: 'Slashing Combo', kind: 'passive', on: 'hitUnit', notes: 'coin: on a win, attack again as a Blast 3x3 sweep' },
    { name: 'Consumed by Darkness', kind: 'anytime', perDuel: 1, target: 'allyUnit', do: [{ v: 'tribute', what: { attrs: ['Dark'] }, count: 1 },
      { v: 'modify', to: 'self', stat: 'atk', amount: { pct: 50, of: 'self', stat: 'baseAtk' } },
      { v: 'modify', to: 'self', stat: 'maxHp', amount: { pct: 50, of: 'self', stat: 'baseHp' } }] },
  ] },
  'phalanx': { abilities: [{ name: 'Shield up', kind: 'passive', mods: { immune: ['ranged', 'magic'] } }] },
  'halberdier': { abilities: [] },
  'bog-shambler': { abilities: [] },
  'deep-siren': { abilities: [{ name: 'Lure', kind: 'active', cooldown: 2, target: 'enemyUnit', range: 3, do: [{ v: 'move', who: 'target', to: 'towardSelf' }] }] },

  // ------------------------------------------------------------------ Spells
  'crystalized-weapon': { spell: { equipTo: { types: ['Warrior'], ...{ maxLevel: 4 } } }, abilities: [
    { handled: true, name: 'Crystalized Weapon', kind: 'passive', mods: { atk: 2000 }, notes: 'destroyed after one attack; the monster cannot attack again' }] },
  'crystal-soul-spear': { spell: { equipTo: { types: ['Spellcaster'], minLevel: 6 } }, abilities: [
    { name: 'Crystal Soul Spear', kind: 'active', charges: 1, target: 'enemyUnit', range: 5, do: [
      { v: 'deal', to: 'target', amount: { pct: 100, of: 'host', stat: 'atk' }, tags: ['ranged', 'magic', 'crystal'] }], mods: { atk: 1000 } }] },
  'hells-judgement': { spell: {}, abilities: [{ handled: true, name: "Hell's Judgement", kind: 'passive', notes: 'on a Hero with Talent: if destroyed this duel, its Talent returns to you' }] },
  'great-heal': { spell: { equipTo: priest, charges: 5 }, abilities: [{ handled: true, name: 'Great Heal', kind: 'anytime', perTurn: 1, target: 'anyUnit', do: [
    { v: 'heal', to: 'target', amount: { pct: 50, of: 'host', stat: 'maxHp' } }], notes: 'an equip effect, not an Active: does not use the Priest\'s Battle Phase action' }] },
  'wrath-of-the-gods': { spell: { equipTo: priest, charges: 1 }, abilities: [{ name: 'Wrath of the Gods', kind: 'anytime', target: 'none', do: [
    { v: 'deal', to: { area: 'blast3', of: 'host', who: 'enemies' }, amount: { pct: 100, of: 'host', stat: 'hp' } },
    { v: 'knockBack', to: { area: 'blast3', of: 'host', who: 'enemies', filter: { cls: ['common', 'elite', 'hero'] } }, from: 'self' }] }] },
  'bountiful-sunlight': { spell: { duration: 3 }, abilities: [{ name: 'Bountiful Sunlight', kind: 'passive', on: 'ownTurnStart', do: [
    { v: 'heal', to: { area: 'blast3', of: 'cell', who: 'allies' }, amount: { per: 'highestPriestLevel', each: 100 } }],
    notes: 'heals on your next 3 turn starts, not the turn it is cast' }] },
  'strong-magic-shield': { spell: { equipTo: { types: ['Warrior'], cls: ['common', 'elite'] }, duration: 5 }, abilities: [
    { name: 'Strong Magic Shield', kind: 'passive', mods: { immune: ['magic', 'spell', 'trap', 'effect'] } }] },
  'divine-blessing': { spell: { cost: { talent: 1, talentUnlessPriest: true } }, abilities: [{ name: 'Divine Blessing', kind: 'passive', do: [
    { v: 'summon', what: { card: { kind: 'monster' }, from: ['graveyard'] }, where: 'summonRow', count: 1 }] }] },
  'johns-boots': { spell: { equipTo: {} }, abilities: [{ name: "John's Boots", kind: 'passive', mods: { speed: 1 } }] },
  'great-lightning-spear': { spell: { equipTo: { types: ['Warrior', 'Priest'] } }, abilities: [{ handled: true, name: 'Great Lightning Spear', kind: 'active', charges: 1, target: 'enemyUnit', range: 4,
    mods: { atk: 1000, bonusVs: [{ filter: { types: ['Dragon'] }, amount: 1500 }] }, do: [
    { v: 'deal', to: 'target', amount: { pct: 100, of: 'host', stat: 'atk' }, tags: ['ranged', 'magic', 'thunder'] }], notes: 'host must be both Warrior and Priest' }] },
  'swarm': { spell: {}, abilities: [{ handled: true, name: 'Swarm', kind: 'passive', do: [
    { v: 'summon', what: { copyOf: 'target', asToken: true }, where: 'adjacent', count: 2 }], notes: 'target: your Level 1-2 monster (R9: Normal spell)' }] },
  'flash-sweat': { spell: { equipTo: {}, duration: 5 }, abilities: [{ name: 'Flash Sweat', kind: 'passive', mods: { immune: ['fire'], firewalker: true } }] },
  'the-evil-eye': { spell: { equipTo: { attrs: ['Dark'] } }, abilities: [
    { name: 'The Evil Eye', kind: 'passive', on: 'killedUnit', do: [{ v: 'heal', to: 'self', amount: { pct: 20, of: 'target', stat: 'maxHp' } }] },
    { name: 'Drain', kind: 'passive', on: 'ownEndPhase', do: [{ v: 'deal', to: 'host', amount: { pct: 10, of: 'host', stat: 'hp' }, tags: ['effect'] }] }] },
  'dragon-king-greataxe': { spell: { equipTo: warrior }, abilities: [{ name: 'Dragon King Greataxe', kind: 'passive', mods: { atk: 500 }, on: 'hitUnit', do: [
    { v: 'knockBack', to: 'target', from: 'self' }] }] },
  'the-great-swamp': { spell: {}, abilities: [{ name: 'The Great Swamp', kind: 'passive', fieldAura: { who: 'all', filter: { notTypes: ['Reptile', 'Insect', 'Rock', 'Flying'] }, mods: { speed: -1 } },
    notes: 'Infection 10 after 2 turns in the swamp: not built yet' }] },
  'eagle-shield': { spell: { equipTo: warrior }, abilities: [{ handled: true, name: 'Eagle Shield', kind: 'passive', mods: { immune: ['ranged'], speed: -1 }, notes: 'halves ATK' }] },
  'power-within': { spell: { equipTo: { cls: ['hero'], enemyToo: true }, duration: 4 }, abilities: [{ name: 'Power Within', kind: 'passive', mods: { atk: { pct: 40, of: 'host', stat: 'baseAtk' } } },
    { name: 'Power Within drain', kind: 'passive', on: 'ownEndPhase', do: [{ v: 'deal', to: 'host', amount: { pct: 30, of: 'host', stat: 'maxHp' }, tags: ['effect'] }] }] },
  'chaos-storm': { spell: { cost: { talent: 2 }, requires: { types: ['Insect', 'Fiend', 'Spellcaster'] } }, abilities: [{ name: 'Chaos Storm', kind: 'passive', do: [
    { v: 'deal', to: { field: 'all' }, amount: 3000, tags: ['magic', 'fire', 'spell'] }] }] },
  'castle': { spell: {}, abilities: [{ name: 'Castle', kind: 'passive', fieldAura: { who: 'allies', filter: warrior, mods: { atk: { per: 'myWarriors', each: 200 } } } }] },
  'crystal-cave': { spell: {}, abilities: [{ handled: true, name: 'Crystal Cave', kind: 'passive', notes: 'field: protects your Crystal monsters from enemy spells' }] },
  'dragon-transformation': { spell: { equipTo: { cls: ['hero'], talent: true } }, abilities: [{ handled: true, name: 'Dragon Roar', kind: 'active', charges: 1, target: 'enemyUnit', range: 2, do: [
    { v: 'restrict', to: 'target', status: 'noAct', turns: 2 }], notes: 'host becomes a Dragon; host cannot attack that turn' }] },
  'great-miracle': { spell: { requires: priest }, abilities: [{ name: 'Great Miracle', kind: 'passive', do: [{ v: 'destroyCards', count: 2, of: 'opponent' }], notes: 'picks the opponent\'s newest spells first, then set traps' }] },
  'the-abyss': { spell: {}, abilities: [{ name: 'The Abyss', kind: 'passive', fieldAura: { who: 'all', filter: { attrs: ['Dark'] }, mods: { atk: 500 } },
    handled: true, notes: 'once per turn: Tribute Summon a Level 5+ Dark monster at no Energy (summon action with tributes)' }] },
  'ring-of-favor-and-protection': { spell: { equipTo: { cls: ['hero'] } }, abilities: [{ handled: true, name: 'Ring of Favor', kind: 'passive', mods: { atk: 1000, maxHp: 1500, speed: 1 },
    notes: '30% chance to attack twice; host destroyed when this leaves' }] },
  'city-of-the-gods': { spell: {}, abilities: [{ handled: true, name: 'City of the Gods', kind: 'passive', notes: 'field: each Light summon heals your monsters 600' }] },
  'walk-of-peace': { spell: { requires: priest, duration: 5 }, abilities: [{ name: 'Walk of Peace', kind: 'passive', fieldAura: { who: 'enemies', mods: { speedCap: 2 } } }] },
  'vow-of-silence': { spell: { requires: priest }, abilities: [{ name: 'Vow of Silence', kind: 'passive', do: [{ v: 'negate', what: 'spells', turns: 2 }] }] },
  'silver-pendant': { spell: {}, abilities: [{ name: 'Silver Pendant', kind: 'passive', notes: 'redirect an enemy spell or monster effect targeting your monster' }] },
  'skull-lantern': { spell: { equipTo: {} }, abilities: [{ name: 'Skull Lantern', kind: 'passive', do: [{ v: 'reveal', what: 'traps', area: 'blast3' }] }] },
  'downdraft': { spell: {}, abilities: [{ name: 'Downdraft', kind: 'passive', do: [{ v: 'land', to: 'target', grounded: 1, lavaKills: true }] }] },
  'sanctified-ground': { spell: {}, abilities: [{ name: 'Sanctified Ground', kind: 'passive', on: 'anyEndPhase', do: [{ v: 'heal', to: { field: 'allies', filter: priest }, amount: 300 }] }] },
  'call-of-the-haunted': { spell: {}, abilities: [{ handled: true, name: 'Call of the Haunted', kind: 'passive', notes: 'up to 2 L1-2 Warriors from GY at their death cells, Speed 1, banished at end of turn' }] },
  'hold-the-bridge': { spell: {}, abilities: [{ name: 'Hold the Bridge', kind: 'passive', fieldAura: { who: 'allies', filter: { onHeldBridge: true }, mods: { atk: 500, noForcedMove: true } } }] },
  'spear-drill': { spell: { equipTo: warrior }, abilities: [{ name: 'Spear Drill', kind: 'passive', mods: { atk: 300, reach: true } }] },
  'dragons-roost': { spell: {}, abilities: [{ name: "Dragon's Roost", kind: 'passive', fieldAura: { who: 'allies', filter: { types: ['Dragon'] }, mods: { maxHp: 500 } },
    handled: true, notes: 'bridge summon already allowed for every monster by rule 11.3, so only the +500 HP does anything' }] },
  'bell-of-awakening': { spell: {}, abilities: [{ name: 'Bell of Awakening', kind: 'passive', on: 'allyDestroyed', perTurn: 1, do: [
    { v: 'if', cond: { myAncientLower: true }, do: [{ v: 'draw', count: 1 }] }] }] },
  'corruption': { spell: { equipTo: { ancient: true } }, abilities: [
    { handled: true, name: 'Sustain', kind: 'passive', on: 'ownTurnStart', notes: 'pay 5% of Ancient max HP or destroy this' },
    { name: 'Raise the Dead', kind: 'anytime', perTurn: 1, do: [{ v: 'summon', what: { card: { kind: 'monster', filter: { types: ['Undead'], maxLevel: 2 } }, from: ['graveyard'] }, where: 'summonRow', count: 1 }] }] },
  'ossuary': { spell: {}, abilities: [{ name: 'Ossuary', kind: 'passive', fieldAura: { who: 'allies', filter: undead, mods: { maxHp: 300 } } },
    { name: 'Ossuary rites', kind: 'passive', on: 'allyDestroyed', do: [{ v: 'if', cond: { victimIs: undead }, do: [{ v: 'heal', to: { field: 'allies', filter: undead }, amount: 300 }] }] }] },
  'pack-instinct': { spell: {}, abilities: [{ name: 'Pack Instinct', kind: 'passive', fieldAura: { who: 'allies', filter: { types: ['Beast', 'Insect'] }, mods: { atk: { per: 'adjacentBeastInsectAllies', each: PACK_INSTINCT_EACH } } } }] },

  // ------------------------------------------------------------------ Traps
  'core-crystal': { spell: {}, abilities: [{ handled: true, name: 'Core Crystal', kind: 'passive', do: [
    { v: 'summon', what: { token: { name: 'Core Crystal', atk: 0, hp: 100, speed: 0, cannotAct: true } }, where: 'trapCell', count: 1 }],
    notes: 'R4: owner may flip on own turn; immune to spells/traps; lives 5 turns; Crystal monsters cannot drop below 1 HP while it stands; stun on its death' }] },
  'mimic': { spell: {}, abilities: [{ handled: true, name: 'Mimic', kind: 'passive', do: [
    { v: 'summon', what: { token: { name: 'Mimic', atk: 2000, hp: 2800, speed: 4 } }, where: 'trapCell', count: 1 }], notes: 'C8; on battle death the opponent takes a random card from your GY' }] },
  'ambush': { spell: {}, abilities: [{ name: 'Ambush', kind: 'passive', do: [
    { v: 'summon', what: { card: { kind: 'monster', filter: { maxLevel: 3, cls: ['common', 'elite', 'boss'] } }, from: ['deck'] }, where: 'adjacent', count: 1, canActNow: true }] }] },
  'slime': { spell: {}, abilities: [{ handled: true, name: 'Slime', kind: 'passive', do: [
    { v: 'restrict', to: 'target', status: 'pinned', turns: 3 }], notes: 'Undead or Human only; -30% max HP each turn; Slime body 500 HP (C6)' }] },
  'poison-sting': { spell: {}, abilities: [{ name: 'Poison Sting', kind: 'passive', do: [{ v: 'infect', to: 'target', n: 25 }] }] },
  'abyss-trap': { spell: {}, abilities: [{ name: 'Abyss Trap', kind: 'passive', do: [{ v: 'modify', to: 'target', stat: 'speed', amount: 0, setTo: 0 }] }] },
  'net-of-thorns': { spell: {}, abilities: [{ handled: true, name: 'Net of Thorns', kind: 'passive', do: [{ v: 'land', to: 'target', grounded: 1, lavaKills: true }],
    notes: 'triggers on an airborne monster ending its move within Range 2' }] },
  'collapsed-span': { spell: { setCondition: 'bridgeCell' }, abilities: [{ name: 'Collapsed Span', kind: 'passive', do: [
    { v: 'knockBack', to: 'target', from: 'self' }, { v: 'cell', make: 'blocked', at: 'trapCell', turns: 1 }] }] },
  'undertow': { spell: { setCondition: 'nextToLava' }, abilities: [{ handled: true, name: 'Undertow', kind: 'passive', notes: 'enemy ending adjacent is pushed toward nearest lava; ground monsters pushed in are destroyed' }] },
  'toll-of-the-bridge': { spell: { setCondition: 'bridgeCellOwnSide' }, abilities: [{ name: 'Toll of the Bridge', kind: 'passive', do: [
    { v: 'restrict', to: 'target', status: 'noMove', turns: 0 }, { v: 'draw', count: 1 }] }] },
};
