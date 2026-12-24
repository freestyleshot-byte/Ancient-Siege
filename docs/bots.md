# Bots (step 1c) - status

All three bots share one loop (`sim/bots.ts`): for every decision they try each legal action on a
fogged copy of the state (opponent's set traps removed, RNG reseeded) and keep the best-scoring result.
They differ only in the board score:

- **Greedy**: material, Ancient HP, Talent, cards in hand, plus a small nudge forward.
- **Positional**: greedy plus bridge control, advancement, and a two-way threat map
  (expected losses next turn for both sides, including on each Ancient).
- **Archetype-aware**: positional plus multi-turn plans: tribute chains, Dragon Egg, recursion engines,
  Priest equip charges, Talent reserve, swarm adjacency.

Tested: every bot plays full duels with legal actions only; bots pick the same move whether or not the
opponent has a trap set (no peeking).

## Head-to-head, random decks, both seats (2026-12-20, 50 duels per pairing)

| Pairing | Win rate of first named | ms per duel |
| --- | --- | --- |
| greedy vs harness bot | 86% | 650 |
| positional vs greedy | 30% | 2,140 |
| archetype vs greedy | 36% | 2,170 |
| archetype vs positional | 40% | 3,690 |

**Not good enough yet.** Positional and archetype-aware should beat greedy and do not. One-ply scoring
lets their extra terms override real trades. Planned fix: a short opponent-reply search (2-ply on
attacks), then retune with larger samples. Duels also need to run about 10x faster for step 2.

## Update (2026-12-20, second round)

- Duels now run about 5x faster (1,530 ms to 320 ms per bot-vs-bot duel): a hand-written state copy
  replaced `structuredClone`, and modifier lookups are cached while a bot scores a board.
- Tuning experiment, positional vs greedy, 200 duels per setting (100 seeds, both seats, decks swapped):

| Positional terms switched on | Positional win rate |
| --- | --- |
| none (same as greedy) | 48% |
| Ancient threat | 50.5% |
| Ancient threat + exposure | 49% |
| Ancient threat + bridges + advancement | 48.5% |

  No setting of the extra scoring terms moves the result outside noise (about +/-3.5% at 200 duels).
  Conclusion: one-move-ahead scoring has hit its ceiling. The positional and archetype bots need real
  search (look at the opponent's reply), not more scoring terms. That is the next piece of work.

## Update (round 3): look-ahead search

`sim/search.ts`: each turn the bot drafts 3 full turn plans (one clean, two with scoring noise), plays the
opponent's Battle Phase reply to each with the greedy policy, and commits to the plan that leaves the best
board. It follows that plan and redrafts if the real game diverges. Duels run on all 4 cores (`sim/parallel.ts`).

| Pairing (200 duels, 100 random-deck seeds, both seats) | Win rate |
| --- | --- |
| search + greedy score vs greedy | 61.0% |
| search + 1 plan only vs greedy (control) | 46.5% |
| **positional** (search + Ancient-threat term) vs greedy | **63.0%** |
| archetype-aware (search + plan terms) vs greedy | 58-61% |

Search is what makes the difference; of the scoring terms only the threat on each Ancient helped.

Archetype decks (`sim/archetypes.ts`) against random decks on the greedy bot, 100 duels each:

| Deck | Piloted by archetype bot | Piloted by positional bot |
| --- | --- | --- |
| Demons (tribute chain) | 78% | 77% |
| Priests (equip) | 26% | 29% |
| Undead (recursion) | 71% | 76% |

**Open:** the archetype-aware bot is not yet better than positional at piloting these decks, and the Priest
deck loses badly under both. Next: check whether the bots actually use Great Heal / Wrath charges and
Talent well, and whether the Priest deck itself is weak.

## Round 4 (Priest diagnosis)
- Bug fixed: Great Heal and Wrath of the Gods used up the Priest's battle action. They are now free equip uses (A17).
- archcheck, 100 duels each vs random decks on greedy: demons 75% (archetype) / 73% (positional); priests 32% / 30% (was 26% / 29%); undead 72% / 74%.
- Both bots lose with the Priest deck at the same rate, so the weakness looks like the deck or the cards, not the pilot. Carried to step 2 pass A.
- The archetype bot is no better than positional on its own decks. Its extra plan terms are kept, but further tuning moves to step 2, where 500-duel samples can show small gains.

## Starting decks (1f, provisional)
cards/starters.ts: Holy Vanguard, Grave Legion, Dragonfire. Legal, 2 Boss / 3 Elite / 3 Hero / 3 Trap each.
sim/startcheck.ts, positional bot, 100 duels per pairing (50 per seat), 3 tuning rounds:
- Round 1: Vanguard 22.0%, Legion 80.5%, Dragonfire 47.5%
- Round 3 (current): Vanguard 42.5%, Legion 62.0%, Dragonfire 45.5%. Avg 42 turns, deck-outs 26/300.
Target 45-55% not met yet: Undead keeps winning across every test so far. Carried to step 2.

## Levels in the client (2026-12-25)
- **Easy, "The Novice"** (sim/easy.ts): greedy's idea of a trade with large errors of judgement; 30% of the time it stops playing cards early and 25% it leaves a monster idle. Wins 22% against Normal (120 duels, random decks).
- **Normal, "The Brawler"**: the greedy bot, which was Easy until now.
- **Hard, "The Strategist"**: archetype-aware look-ahead search, unchanged.
Energy audit (sim/energyaudit.ts): 60 greedy duels, 2,149 turns, 2,578 paid summons, no turn over budget. 150 monsters came free from card effects.
