// The three starting decks (brief: equal strength, different decks, 40 named cards, legal under rule 3.2).
// Fix 5 (2026-12-21): rebuilt for patch 9 + 12000-HP Ancients. Positional 53/49/48%, archetype 53/50/48% (legion/vanguard/dragonfire). Final lists still ship in step 3.
const x = (id: string, n = 1) => Array(n).fill(id) as string[];

// 2026-12-22 trap-slot rule (Minh's UI brief): 40 main cards + a slot of 3 Traps. Rebuilt toward 50%:
// positional 52/50/48 (900 duels), archetype 58/46/47 (600), greedy 64/26/60 (greedy misplays Legion recursion) — vanguard/legion/dragonfire.
const TUNED: Record<string, { name: string; theme: string; main: string[]; traps: string[] }> = {
  vanguard: {
    name: 'Holy Vanguard', theme: 'Humans, Priests and Warriors that heal and hold the bridges',
    main: [
      ...x('executioner-johann'), ...x('knight-mordred'),
      ...x('stone-guardian'), ...x('sister-agnes'), ...x('solena-dawn-chaplain'),
      ...x('paladin-rolan'), ...x('john-the-rock'), ...x('lila-pureheart'),
      ...x('cleric-of-dawn', 3), ...x('barrier-specialist', 4), ...x('templar-of-the-gods', 5), ...x('knight-of-the-white-church', 5),
      ...x('tower-knight', 3), ...x('serpent-priest', 4),
      ...x('great-heal', 3), ...x('divine-blessing', 2), ...x('eagle-shield', 2), ...x('walk-of-peace', 1),
    ],
    traps: ['ambush', 'net-of-thorns', 'toll-of-the-bridge'],
  },
  legion: {
    name: 'Grave Legion', theme: 'Undead swarm that comes back from the graveyard',
    main: [
      ...x('four-ministers'), ...x('gravelord-nyx'),
      ...x('pinwheel'), ...x('undead-dragon'), ...x('the-channeler'),
      ...x('grandmaster-merlin'), ...x('sabrina-moonshadow'), ...x('marvelous-hunter'),
      ...x('hollow', 4), ...x('undead-soldier', 4), ...x('skeleton-warrior', 3), ...x('skeleton-archer', 3), ...x('necromancer', 1), ...x('drowned-deckhand', 4),
      ...x('bonewheels', 1), ...x('skeleton-beast', 1), ...x('mass-of-souls', 2), ...x('ghost', 2), ...x('infested-ghoul', 3),
      ...x('call-of-the-haunted', 2), ...x('ossuary', 1), ...x('skull-lantern', 1),
    ],
    traps: ['mimic', 'poison-sting', 'collapsed-span'],
  },
  dragonfire: {
    name: 'Dragonfire', theme: 'Dragons, beasts and fliers that strike over the lava',
    main: [
      ...x('black-dragon-of-calamity'), ...x('svarog-god-of-fire'),
      ...x('skyrender'), ...x('taurus-demon'), ...x('crystal-winged-beast'),
      ...x('thornar-the-wicked'), ...x('solice-sunbringer'), ...x('marvelous-hunter'),
      ...x('wyrmling', 5), ...x('young-drake', 4), ...x('fledgling-wyvern', 3), ...x('lava-crawler', 4), ...x('flame-dancer', 4),
      ...x('crow', 3), ...x('giant-rat', 3),
      ...x('pack-instinct', 2), ...x('dragon-transformation', 2), ...x('power-within', 2),
    ],
    traps: ['undertow', 'abyss-trap', 'slime'],
  },
};
export const STARTERS: Record<string, { name: string; theme: string; cards: string[] }> = Object.fromEntries(
  Object.entries(TUNED).map(([k, d]) => [k, { name: d.name, theme: d.theme, cards: [...d.main, ...d.traps] }]));
