// The three starting decks (brief: equal strength, different decks, 40 named cards, legal under rule 3.2).
// PROVISIONAL for step 1: final lists ship in step 3, after Minh confirms the card list and step 2 balances them.
const x = (id: string, n = 1) => Array(n).fill(id) as string[];

export const STARTERS: Record<string, { name: string; theme: string; cards: string[] }> = {
  vanguard: {
    name: 'Holy Vanguard', theme: 'Humans, Priests and Warriors that heal and hold the bridges',
    cards: [
      ...x('executioner-johann'), ...x('knight-mordred'),                                   // 2 Boss
      ...x('stone-guardian'), ...x('titanium-demon'), ...x('solena-dawn-chaplain'),           // 3 Elite
      ...x('paladin-rolan'), ...x('john-the-rock'), ...x('lila-pureheart'),                 // 3 Hero
      ...x('ambush'), ...x('net-of-thorns'), ...x('toll-of-the-bridge'),                    // 3 Trap
      ...x('cleric-of-dawn', 2), ...x('barrier-specialist', 2), ...x('templar-of-the-gods', 5), ...x('knight-of-the-white-church', 5),
      ...x('tower-knight', 2), ...x('halberdier', 2), ...x('flame-dancer', 3),
      ...x('great-heal', 3), ...x('divine-blessing', 2), ...x('eagle-shield', 2), ...x('walk-of-peace', 1),
    ],
  },
  legion: {
    name: 'Grave Legion', theme: 'Undead swarm that comes back from the graveyard',
    cards: [
      ...x('four-ministers'), ...x('gravelord-nyx'),
      ...x('pinwheel'), ...x('undead-dragon'), ...x('the-channeler'),
      ...x('grandmaster-merlin'), ...x('sabrina-moonshadow'), ...x('marvelous-hunter'),
      ...x('mimic'), ...x('poison-sting'), ...x('collapsed-span'),
      ...x('hollow', 3), ...x('undead-soldier', 4), ...x('skeleton-warrior', 4), ...x('skeleton-archer', 3), ...x('necromancer', 1), ...x('drowned-deckhand', 2),
      ...x('bonewheels', 1), ...x('skeleton-beast', 1), ...x('mass-of-souls', 2), ...x('ghost', 2), ...x('infested-ghoul', 2),
      ...x('call-of-the-haunted', 2), ...x('ossuary', 1), ...x('skull-lantern', 1),
    ],
  },
  dragonfire: {
    name: 'Dragonfire', theme: 'Dragons, beasts and fliers that strike over the lava',
    cards: [
      ...x('black-dragon-of-calamity'), ...x('svarog-god-of-fire'),
      ...x('skyrender'), ...x('taurus-demon'), ...x('crystal-winged-beast'),
      ...x('thornar-the-wicked'), ...x('solice-sunbringer'), ...x('marvelous-hunter'),
      ...x('undertow'), ...x('abyss-trap'), ...x('slime'),
      ...x('wyrmling', 4), ...x('young-drake', 3), ...x('fledgling-wyvern', 3), ...x('lava-crawler', 3), ...x('flame-dancer', 3),
      ...x('crow', 3), ...x('giant-rat', 3),
      ...x('pack-instinct', 2), ...x('dragon-transformation', 2), ...x('power-within', 2), ...x('downdraft', 1),
    ],
  },
};
