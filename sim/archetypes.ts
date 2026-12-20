// Hand-built archetype decks used to check the archetype-aware bot (and later, pass A of step 2).
const x = (id: string, n: number) => Array(n).fill(id) as string[];

export const ARCHETYPE_DECKS: Record<string, string[]> = {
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
