// Balance patch 1 (step 2 follow-up, approved fixes 1, 2, 3 from the step 2 report on 2026-12-20).
// Printed stats stay in cards.json; these multipliers are applied on load so every change is one line to undo.
// Results rounded to the nearest 100.
export const BALANCE_PATCH: string = 'patch-4';
type M = { atk?: number; hp?: number };
const set = (ids: string[], m: M) => Object.fromEntries(ids.map((id) => [id, m]));

export const STAT_MULT: Record<string, M> = {
  // Fix 2, tax raw power: the cards that win >= 78% when drawn and carry Goodstuff
  ...set(['chaos-witch-lamia', 'knight-mordred', 'dragon-slayer-dietrich', 'executioner-johann', 'gravelord-nyx', 'svarog-god-of-fire',
    'four-ministers', 'black-dragon-of-calamity', 'crystal-dragon-malix', 'gaping-dragon', 'elaith-of-the-darkmoon'], { atk: 0.6, hp: 0.65 }),
  ...set(['the-pursuer', 'darkwraith', 'black-knight', 'bell-gargoyle', 'titanium-demon'], { atk: 0.65, hp: 0.7 }),
  // over-statted commons for their Level, and the fliers that melee can't answer
  ...set(['crystal-knight', 'skeleton-beast'], { atk: 0.9, hp: 0.9 }),
  ...set(['crow-demon', 'fledgling-wyvern', 'skyrender', 'young-drake'], { atk: 0.8, hp: 0.85 }),
  ...set(['john-the-rock', 'solice-sunbringer', 'grandmaster-merlin', 'paladin-rolan'], { atk: 0.75, hp: 0.75 }),
  // Fix 3, rescue the bottom three
  ...set(['lava-crawler', 'flame-dancer', 'smelter-golem', 'leviathan-spawn', 'imp-swarmling', 'wyrmling', 'pyromancer-of-the-swamp', 'pinwheel'], { atk: 1.5, hp: 1.5 }),
  ...set(['cleric-of-dawn', 'barrier-specialist', 'serpent-priest', 'sister-agnes', 'solena-dawn-chaplain', 'candle-bearer'], { atk: 1.6, hp: 1.8 }),
  ...set(['undead-crystal-soldier', 'undead-crystal-mage', 'phalanx', 'crystal-golem', 'crystal-winged-beast'], { atk: 1.2, hp: 1.2 }),
  ...set(['small-rat', 'giant-rat', 'plague-rat', 'undead-attack-dog', 'crow', 'skeleton-dog', 'brood-mother', 'mosquito', 'carrion-swarm'], { atk: 1.8, hp: 1.8 }),
};
// Fix 1, make themes pay: synergy numbers (read by cards/effects.ts)
export const PACK_INSTINCT_EACH = 500; // was 200
