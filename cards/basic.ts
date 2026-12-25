// Candidate decks for review. 28 shared vanilla units keep the early curve comparable.
const copies = (id: string, n: number): string[] => Array(n).fill(id);
function deck(rare: string, focus: string, spell: string) {
  return [
    ...rare.split(' '),
    ...['undead-crystal-soldier', 'undead-soldier', 'undead-bowman', 'skeleton-beast', 'imp-swarmling'].flatMap(
      (id) => copies(id, 4),
    ),
    ...copies('crow', 3),
    ...copies('young-drake', 3),
    ...copies('bloathead', 2),
    ...copies(focus, 1),
    ...copies('johns-boots', 2),
    ...copies('power-within', 2),
    ...copies(spell, 2),
    'poison-sting',
    'net-of-thorns',
    'slime',
  ];
}
export const basic: Record<string, string[]> = {
  Bastion: deck(
    'crystal-dragon-malix grandmaster-merlin john-the-rock crystal-golem stone-guardian',
    'bloathead',
    'spear-drill',
  ),
  Legion: deck(
    'gravelord-nyx sabrina-moonshadow thornar-the-wicked darkwraith undead-dragon',
    'crystal-knight',
    'crystalized-weapon',
  ),
  Wilds: deck(
    'gaping-dragon marvelous-hunter paladin-rolan taurus-demon asylum-demon',
    'bloathead',
    'spear-drill',
  ),
};
