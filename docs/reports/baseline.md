# Baseline · 2eb8f0569a3ff815e0e519df441e1dca8512dca3

Run `node --import tsx sim/startcheck.ts 40 greedy`. Normal, 40 each seat, 80 per pair. Decks are the complete main and trap arrays in [starters](../../cards/starters.ts) at the commit above, order Vanguard, Legion, Dragonfire. Seed 9000 + 7919k + 131i + j for zero-based deck indices i < j and k = 0..79, reversed seats for odd k.

Holy Vanguard 116/160 (72.5%), Grave Legion 37/160 (23.1%), Dragonfire 87/160 (54.4%). Vanguard beat Legion 67–13 and Dragonfire 49–31. Dragonfire beat Legion 56–24. Mean 35.0 player turns, 3/240 deck-outs. Approximate worst-case 95% half-width per deck 7.8 percentage points assuming independent games. Direction agrees with the supplied figures. These decks remain practice options. No balance change inferred.
