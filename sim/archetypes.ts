import { flatDeck, fromLegacy } from '../engine/deck';
// Hand-built archetype decks used to check the archetype-aware bot (and later, pass A of step 2).
const x = (id: string, n: number) => Array(n).fill(id) as string[];

const LEGACY_DECKS: Record<string, string[]> = {
  crystal: [...x('crystal-dragon-malix', 1), ...x('crystal-golem', 2), ...x('crystal-winged-beast', 2), ...x('burrowing-rockworm', 1), ...x('stone-guardian', 2),
    ...x('grandmaster-merlin', 1), ...x('undead-crystal-soldier', 5), ...x('undead-crystal-mage', 5), ...x('crystal-knight', 5), ...x('smelter-golem', 3),
    ...x('phalanx', 3), ...x('crystalized-weapon', 3), ...x('crystal-soul-spear', 3), ...x('crystal-cave', 1), ...x('core-crystal', 3)],
  dragon: [...x('gaping-dragon', 1), ...x('black-dragon-of-calamity', 1), ...x('crystal-dragon-malix', 1), ...x('undead-dragon', 2), ...x('skyrender', 2),
    ...x('wyrmling', 5), ...x('young-drake', 5), ...x('fledgling-wyvern', 5), ...x('lava-crawler', 3), ...x('dragon-transformation', 3),
    ...x('dragon-king-greataxe', 3), ...x('dragons-roost', 2), ...x('power-within', 2), ...x('undertow', 3), ...x('collapsed-span', 2)],
  beasts: [...x('skyrender', 2), ...x('taurus-demon', 2), ...x('marvelous-hunter', 1), ...x('thornar-the-wicked', 1), ...x('small-rat', 5), ...x('giant-rat', 5),
    ...x('plague-rat', 5), ...x('undead-attack-dog', 3), ...x('crow', 3), ...x('skeleton-dog', 3), ...x('brood-mother', 3), ...x('pack-instinct', 3),
    ...x('swarm', 2), ...x('poison-sting', 2)],
  fire: [...x('svarog-god-of-fire', 1), ...x('demon-firesage', 1), ...x('taurus-demon', 2), ...x('pyromancer-of-the-swamp', 2), ...x('pinwheel', 1),
    ...x('lava-crawler', 5), ...x('flame-dancer', 5), ...x('smelter-golem', 4), ...x('leviathan-spawn', 4), ...x('imp-swarmling', 5), ...x('wyrmling', 3),
    ...x('power-within', 2), ...x('the-abyss', 1), ...x('hells-judgement', 2), ...x('abyss-trap', 2)],
  flying: [...x('black-dragon-of-calamity', 1), ...x('skyrender', 2), ...x('crystal-winged-beast', 2), ...x('crow', 5), ...x('crow-demon', 5), ...x('young-drake', 5),
    ...x('fledgling-wyvern', 5), ...x('mosquito', 5), ...x('bat-wing-demon', 4), ...x('eagle-shield', 3), ...x('undertow', 3)],
  warrior: [...x('dragon-slayer-dietrich', 1), ...x('executioner-johann', 1), ...x('knight-mordred', 1), ...x('halberdier', 1), ...x('black-knight', 2),
    ...x('titanium-demon', 2), ...x('stone-guardian', 2), ...x('john-the-rock', 1), ...x('solice-sunbringer', 1), ...x('thornar-the-wicked', 1), ...x('paladin-rolan', 1),
    ...x('templar-of-the-gods', 5), ...x('knight-of-the-white-church', 5), ...x('tower-knight', 3), ...x('halberdier', 3), ...x('crystal-knight', 3),
    ...x('eagle-shield', 2), ...x('spear-drill', 2), ...x('power-within', 2), ...x('ambush', 1)],
  goodstuff: [...x('svarog-god-of-fire', 1), ...x('knight-mordred', 1), ...x('chaos-witch-lamia', 1), ...x('taurus-demon', 2),
    ...x('the-pursuer', 2), ...x('darkwraith', 2), ...x('black-knight', 2), ...x('bell-gargoyle', 2), ...x('john-the-rock', 1), ...x('solice-sunbringer', 1),
    ...x('grandmaster-merlin', 1), ...x('crystal-knight', 5), ...x('skeleton-beast', 3), ...x('fledgling-wyvern', 3), ...x('crow-demon', 3), ...x('great-heal', 2),
    ...x('power-within', 2), ...x('ambush', 2), ...x('net-of-thorns', 2), ...x('toll-of-the-bridge', 2)],

  demons: [...x('asylum-demon', 2), ...x('stray-demon', 2), ...x('demon-firesage', 1), ...x('taurus-demon', 2), ...x('titanium-demon', 2),
    ...x('bell-gargoyle', 2), ...x('bat-wing-demon', 5), ...x('crow-demon', 5), ...x('imp-swarmling', 5), ...x('hollow', 5),
    ...x('skeleton-beast', 5), ...x('bloathead', 4)],
  priests: [...x('cleric-of-dawn', 5), ...x('barrier-specialist', 5), ...x('serpent-priest', 5), ...x('sister-agnes', 2),
    ...x('solena-dawn-chaplain', 2), ...x('paladin-rolan', 1), ...x('lila-pureheart', 1), ...x('solice-sunbringer', 1), ...x('great-heal', 5),
    ...x('wrath-of-the-gods', 3), ...x('bountiful-sunlight', 2), ...x('walk-of-peace', 2), ...x('sanctified-ground', 1), ...x('templar-of-the-gods', 5)],
  undead: [...x('necromancer', 5), ...x('undead-soldier', 5), ...x('skeleton-warrior', 5), ...x('hollow', 5), ...x('skeleton-archer', 5),
    ...x('gravelord-nyx', 1), ...x('corruption', 2), ...x('divine-blessing', 3), ...x('ossuary', 1), ...x('bonewheels', 5),
    ...x('four-ministers', 1), ...x('black-knight', 2)],
};

/** 2026-12-22 trap-slot rule: 40 non-Trap cards + 3 Traps (flat list of 43; createGame splits by kind). */
export const ARCHETYPE_DECKS: Record<string, string[]> = Object.fromEntries(
  Object.entries(LEGACY_DECKS).map(([k, d]) => [k, flatDeck(fromLegacy(d))]));
