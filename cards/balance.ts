// Balance patch 1 (step 2 follow-up, approved fixes 1, 2, 3 from the step 2 report on 2026-12-20).
// Printed stats stay in cards.json; these multipliers are applied on load so every change is one line to undo.
// Results rounded to the nearest 100.
const HP = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.AS_ANCIENT_HP;
export const BALANCE_PATCH: string = 'patch-10b' + (HP ? `-hp${HP}` : '');
type M = { atk?: number; hp?: number };
const set = (ids: string[], m: M) => Object.fromEntries(ids.map((id) => [id, m]));

export const STAT_MULT: Record<string, M> = {
  // Fix 2, tax raw power: the cards that win >= 78% when drawn and carry Goodstuff
  ...set(['chaos-witch-lamia', 'knight-mordred', 'dragon-slayer-dietrich', 'executioner-johann', 'gravelord-nyx', 'svarog-god-of-fire',
    'four-ministers', 'black-dragon-of-calamity', 'crystal-dragon-malix', 'gaping-dragon', 'elaith-of-the-darkmoon'], { atk: 0.7, hp: 0.75 }), // eased after the 3-Boss cap
  ...set(['the-pursuer', 'darkwraith', 'black-knight', 'bell-gargoyle', 'titanium-demon'], { atk: 0.65, hp: 0.7 }),
  // over-statted commons for their Level, and the fliers that melee can't answer
  ...set(['crystal-knight', 'skeleton-beast'], { atk: 0.9, hp: 0.9 }),
  ...set(['crow-demon', 'skyrender'], { atk: 0.75, hp: 0.85 }),
  ...set(['fledgling-wyvern', 'young-drake'], { atk: 0.85, hp: 0.9 }), // patch 9: Dragon deck was 39%
  ...set(['undead-dragon'], { atk: 1.2, hp: 1.1 }), // patch 9 // patch 8: fliers hit the 12000-HP Ancient directly
  ...set(['john-the-rock', 'solice-sunbringer', 'grandmaster-merlin', 'paladin-rolan'], { atk: 0.75, hp: 0.75 }),
  // Fix 3, rescue the bottom three
  ...set(['lava-crawler', 'flame-dancer', 'smelter-golem', 'leviathan-spawn', 'imp-swarmling', 'wyrmling', 'pyromancer-of-the-swamp', 'pinwheel'], { atk: 1.55, hp: 1.55 }), // patch 8: was 1.5
  ...set(['cleric-of-dawn', 'barrier-specialist', 'serpent-priest', 'sister-agnes', 'solena-dawn-chaplain', 'candle-bearer'], { atk: 1.6, hp: 1.8 }),
  ...set(['undead-crystal-soldier', 'undead-crystal-mage', 'phalanx', 'crystal-golem', 'crystal-winged-beast'], { atk: 1.2, hp: 1.2 }),
  ...set(['undead-attack-dog', 'carrion-swarm'], { atk: 2.0, hp: 2.0 }),
  // patch 10 (playtest: "beasts spam the field"): they had 6 monsters out by turn 3, twice any other deck, with the best bodies per Level. Was 2.0
  ...set(['small-rat', 'giant-rat', 'plague-rat', 'brood-mother'], { atk: 1.85, hp: 1.85 }),
  ...set(['skeleton-dog'], { atk: 1.7, hp: 1.8 }),
  ...set(['crow', 'mosquito'], { atk: 1.5, hp: 2.0 }), // patch 8: flying beasts keep the HP buff, less ATK
  // patch 8: Warrior commons
  ...set(['templar-of-the-gods', 'knight-of-the-white-church', 'tower-knight', 'halberdier'], { atk: 1.1, hp: 1.1 }), // patch 9: was 1.25, Warrior hit 61%
  ...set(['hollow', 'undead-soldier', 'undead-bowman', 'skeleton-warrior', 'skeleton-archer', 'necromancer', 'bonewheels', 'ghost', 'bloathead', 'infested-ghoul', 'mass-of-souls', 'drowned-deckhand'], { atk: 1.3, hp: 1.3 }),
};
// Fix 2b: every Elite and Hero monster not adjusted above loses 15%, so decks stuffed with Elites pay for it
export const ELITE_HERO_DEFAULT: M = { atk: 0.85, hp: 0.85 };

// Fix 1, make themes pay: synergy numbers (read by cards/effects.ts)
export const PACK_INSTINCT_EACH = 350; // printed 200, then 500; patch 10 eased it

// Playtest round 2 (Minh, 2026-12-25): fliers were too safe. These Bosses and Heroes gain Reach (melee can hit airborne).
export const ANTI_AIR = ['dragon-slayer-dietrich', 'crystal-dragon-malix', 'gaping-dragon', 'svarog-god-of-fire', 'solice-sunbringer', 'paladin-rolan'];
/** New card wording, replacing the text in cards.json. */
export const TEXT_PATCH: Record<string, string> = {
  skyrender: '"It does not land to fight. It lands to finish." Dive Bomb (Active): Once every 3 turns, choose an enemy Monster within Range 3, land on an empty cell Adjacent to it and deal damage equal to this Monster\'s ATK to it. This Monster cannot be retaliated against by that attack.',
  'collapsed-span': 'Set to a Bridge cell. Only one per Bridge. When an enemy Monster on foot enters that cell, the whole Bridge collapses: every enemy Monster on foot on it is thrown off to its own side, and nothing can enter the Bridge until the end of your second turn from now. Flying Monsters are unaffected while airborne.',
};
