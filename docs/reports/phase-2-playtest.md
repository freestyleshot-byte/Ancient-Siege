# Phase 2 · playtest and card review

## Decision summary

All 48 unordered pairings completed on the Phase 1 build. Each has 250 Normal and 50 Hard games per seat, 28,800 unique group-and-seed pairs overall. Use these as a pre-fix baseline. Phase 2 changes effects and legal actions, so the estimates below cannot certify the new engine. Keep the current lists while testing the corrected build.

| Group | Measure | Normal | Hard |
|---|---|---|---|
| Archetypes | First player | 52.9% | 50.3% |
| Archetypes | crystal | 54.7% | 52.8% |
| Archetypes | dragon | 54.4% | 54.8% |
| Archetypes | beasts | 43.4% | 44.4% |
| Archetypes | fire | 43.4% | 43.7% |
| Archetypes | flying | 61.1% | 52.3% |
| Archetypes | warrior | 49.5% | 48.1% |
| Archetypes | goodstuff | 67.8% | 78.2% |
| Archetypes | demons | 39.5% | 37.6% |
| Archetypes | priests | 51.8% | 54.2% |
| Archetypes | undead | 34.5% | 33.9% |
| Basics | First player | 49.7% | 40.7% |
| Basics | Bastion | 48.1% | 42.5% |
| Basics | Legion | 47.6% | 60.5% |
| Basics | Wilds | 54.3% | 47.0% |

Goodstuff is the clearest outlier on both bots. Undead underperforms with both. Flying is less dominant with look-ahead. Prioritize matchup testing over blanket nerfs to flight. Normal favors the first player more than the 48–52% target in the archetype pool. Check Hard separately before changing initiative.

All three basic lists meet the 45–55% target with Normal. Hard puts Legion above it and Bastion below. The first player won 122/300 Hard basic games. This is a reason to review the opening and bot policy, not evidence for a universal first-turn bonus. These lists were selected after tuning. Use fresh seeds before final approval.

## Scope of the fixes

The [139-record audit](card-audit.md) compares the live wording, rulings and code. 126 match on static review, 12 have partial behavior, one lacks its central effect. This is not exhaustive interaction testing. The two fixed objectives are not part of deck construction.

- Rejected duplicate tributes and discards, fractional trap and direction coordinates, illegal free summons and blocked resurrections. Added explicit graveyard picks, payment and decline choices, and previously missing legal actions. Fixed delayed cell effects, battle-only deaths, charge and trigger limits, area growth, terrain and silence behavior. Rejecting invalid actions leaves the input unchanged.
- Opponent projections mask Pinwheel identities, unknown traps, hidden hands, decks, RNG and seed. The regression suite exercises reveal rules and event aliases. A PvP disconnect notice used to replace a completed result. The corrected two-client test preserved both outcomes, one pack for a defeat, three for victory and a successful deck save per player. A full browser bot loss also paid one pack. These were isolated Chromium sessions including an emulated phone. No public server or physical device test.
- No unresolved encounter in this matrix hit the 20,000-action cutoff. This does not exclude a rare lock. Bots do not exercise every Quick response, optional target or card combination. In particular, do not rely on a reach-play test to verify effect semantics.
- Before release, resolve the missing Silver Pendant response and the partial Teleport, Slime rescue, Ambush timing and per-cell field removal. See the audit for automatic choices, immunity exceptions, airborne triggers and text differences. Keep the approved Pack Instinct bonus of 350 pending a wording decision. Do not change the game based solely on these bots.

## Historical starters and test design

The old Holy Vanguard, Grave Legion and Dragonfire are distinct from the new basic decks. On the baseline code at 2eb8f0569a3ff815e0e519df441e1dca8512dca3 use `node --import tsx sim/startcheck.ts 40 greedy` and `node --import tsx sim/startcheck.ts 32 positional`. Lists are in cards/starters.ts. Seed 9000 + 7919k + 131i + j, i and j deck indices, k alternating seats.

| Bot | Holy Vanguard | Grave Legion | Dragonfire | Mean turns | Deck-out |
|---|---|---|---|---|---|
| Normal, 240 games | 72.5% | 23.1% | 54.4% | 35.0 | 3/240 |
| Positional, 192 games | 57.0% | 45.3% | 47.7% | 45.7 | 44/192 |

The Normal trial supports the direction of the original starter concern. The positional sample narrows it substantially and changes game length. Positional is not Hard. See [Phase 1](phase-1.md) for rejected basic lists.

## List-only trials, no live changes

Hypotheses were selected after seeing interim extremes. Use [the isolated trial script](../../scripts/deck-trials.mjs) copied to scripts/ in the Phase 1 snapshot. In a fresh results directory run `for d in goodstuff undead demons; do node --import tsx scripts/deck-trials.mjs "$d"; done`. Only the named candidate is changed. Same opponents, seats and seeds as the first 30 rounds of the main matrix excluding each sixth round, 25 games per seat per opponent. Controls reused. 2,250 extra Normal games including the two smaller swaps, no Hard retest. The last column is the mean paired change in percentage points with an approximate 95% interval half-width based on variation in the paired differences. Selection and bot bias are outside that interval.

- Goodstuff replaces two each of The Pursuer, Darkwraith and Taurus Demon with two each of Undead Soldier, Undead Bowman and Bog Shambler. Tests reducing concentrated premium threats.
- Undead replaces three Divine Blessings, two Corruptions and five Bonewheels with three Power Within, two Undead Dragons and five Undead Bowmen. Tests reducing reliance on revival and melee.
- Demons replaces two Stray Demons, one Demon Firesage and four Bloatheads with two Darkwraiths, one Knight Mordred and four Crystal Knights. Tests less reliance on chained tributes at the cost of theme.

| List | Original | Candidate | Change, pp |
|---|---|---|---|
| goodstuff | 313 /450 · 69.6% | 264 /450 · 58.7% | -10.9 ± 5.3 |
| undead | 149 /450 · 33.1% | 305 /450 · 67.8% | +34.7 ± 5.4 |
| demons | 178 /450 · 39.6% | 154 /450 · 34.2% | -5.3 ± 4.7 |
| undead · bowmen only | 149 /450 · 33.1% | 132 /450 · 29.3% | -3.8 ± 3.7 |
| demons · knights only | 178 /450 · 39.6% | 121 /450 · 26.9% | -12.7 ± 4.4 |

For the last two rows, use the same command with only undead and demons and append `single` after the name. Replace only Bonewheels with Undead Bowman, or only Bloathead with Crystal Knight. Same 450 control games per deck, no new controls. The two smaller changes also lost ground. Do not interpret the difference between two variants as the effect of one card.

Only the Goodstuff substitution finished inside 40–60%. Recommend a separate Hard and fresh-seed evaluation before adopting it. Reject both Undead trials, one overshoots and the smaller swap underperforms. Both Demons trials worsen the control and the larger one weakens the theme. No deck, wording, rule, economy or stat changes applied from these trials.

## Method and scope

Balance snapshot a1f20c0a9b52fd999e4c8197d468ef46ececee92, before Phase 2 fixes. Do not infer post-fix balance from these results. Node 24. To reproduce from that commit in an empty results directory, run `mkdir -p results`, then `node --import tsx sim/matrix.ts 0 1 arch` and `node --import tsx sim/matrix.ts 0 1 release`. Original shards used 6 and 2 workers respectively. Resume only with the same group, snapshot and shard count. Existing complete seed records were skipped. The export checks exact seed order per shard, names, seats, bot, winner, first player, turns, reason and observation arrays. Seeds are scoped to a group. Index i starts at zero in matrix loop order. Seed = 100000 + 7919i. Every sixth round uses Hard (archetype search), remaining rounds use Normal (greedy). Both seats run each round. First player is randomized separately. No tuning runs mixed in.

Maximum approximate 95% margin of error under independent binomial sampling is 98/√n percentage points. Pair estimates ±4.4 Normal and ±9.8 Hard, individual seats ±6.2 and ±13.9. Archetype aggregates ±1.5 and ±3.3. Basic aggregates ±3.1 and ±6.9. Fixed decks, bots and shared seeds limit generalization to humans. No multiple-comparison correction. Target bands apply to deck averages. First-player target 48–52%. Length is player-turns.

## Archetypes

### Normal 

22,500 duels. First player 11903/22500 (52.9%), worst-case ±0.7 pp. Mean 35.7, median 31, range 7–71. Deck-out 2489/22500 (11.1%). End reasons {'ancient destroyed': 20011, 'deck out': 2489}.

| Deck | Wins | Band |
|---|---|---|
| goodstuff | 3049/4500 (67.8%) | high |
| flying | 2750/4500 (61.1%) | high |
| crystal | 2462/4500 (54.7%) | inside |
| dragon | 2448/4500 (54.4%) | inside |
| priests | 2329/4500 (51.8%) | inside |
| warrior | 2228/4500 (49.5%) | inside |
| beasts | 1954/4500 (43.4%) | inside |
| fire | 1952/4500 (43.4%) | inside |
| demons | 1777/4500 (39.5%) | low |
| undead | 1551/4500 (34.5%) | low |


| A | B | A wins | A seat 0 | A seat 1 | First | Turns | Deck-out |
|---|---|---|---|---|---|---|---|
| beasts | crystal | 220/500 (44.0%) | 111/250 (44.4%) | 109/250 (43.6%) | 55.2% | 47.9 | 55.6% |
| beasts | demons | 189/500 (37.8%) | 90/250 (36.0%) | 99/250 (39.6%) | 55.2% | 47.4 | 58.6% |
| beasts | dragon | 167/500 (33.4%) | 81/250 (32.4%) | 86/250 (34.4%) | 47.6% | 44.1 | 37.0% |
| beasts | fire | 207/500 (41.4%) | 115/250 (46.0%) | 92/250 (36.8%) | 48.4% | 51.1 | 58.6% |
| beasts | flying | 109/500 (21.8%) | 63/250 (25.2%) | 46/250 (18.4%) | 55.6% | 34.2 | 7.2% |
| beasts | goodstuff | 206/500 (41.2%) | 98/250 (39.2%) | 108/250 (43.2%) | 56.8% | 39.8 | 37.0% |
| beasts | priests | 267/500 (53.4%) | 141/250 (56.4%) | 126/250 (50.4%) | 47.0% | 50.9 | 59.2% |
| beasts | undead | 408/500 (81.6%) | 220/250 (88.0%) | 188/250 (75.2%) | 52.8% | 32.9 | 6.2% |
| beasts | warrior | 181/500 (36.2%) | 81/250 (32.4%) | 100/250 (40.0%) | 57.8% | 48.2 | 60.2% |
| crystal | demons | 369/500 (73.8%) | 182/250 (72.8%) | 187/250 (74.8%) | 51.0% | 44.3 | 11.4% |
| crystal | dragon | 191/500 (38.2%) | 92/250 (36.8%) | 99/250 (39.6%) | 48.2% | 44.5 | 10.8% |
| crystal | fire | 309/500 (61.8%) | 158/250 (63.2%) | 151/250 (60.4%) | 41.4% | 50.2 | 22.0% |
| crystal | flying | 193/500 (38.6%) | 99/250 (39.6%) | 94/250 (37.6%) | 54.4% | 35.9 | 1.4% |
| crystal | goodstuff | 107/500 (21.4%) | 56/250 (22.4%) | 51/250 (20.4%) | 46.8% | 45.3 | 8.4% |
| crystal | priests | 352/500 (70.4%) | 177/250 (70.8%) | 175/250 (70.0%) | 57.0% | 43.4 | 10.0% |
| crystal | undead | 300/500 (60.0%) | 156/250 (62.4%) | 144/250 (57.6%) | 54.0% | 31.6 | 0.4% |
| crystal | warrior | 361/500 (72.2%) | 181/250 (72.4%) | 180/250 (72.0%) | 49.0% | 48.8 | 19.2% |
| demons | dragon | 208/500 (41.6%) | 104/250 (41.6%) | 104/250 (41.6%) | 57.0% | 30.7 | 0.2% |
| demons | fire | 222/500 (44.4%) | 116/250 (46.4%) | 106/250 (42.4%) | 53.4% | 35.0 | 3.0% |
| demons | flying | 151/500 (30.2%) | 74/250 (29.6%) | 77/250 (30.8%) | 55.6% | 26.6 | 0.0% |
| demons | goodstuff | 130/500 (26.0%) | 64/250 (25.6%) | 66/250 (26.4%) | 60.8% | 30.6 | 0.0% |
| demons | priests | 155/500 (31.0%) | 76/250 (30.4%) | 79/250 (31.6%) | 49.0% | 31.4 | 1.8% |
| demons | undead | 288/500 (57.6%) | 151/250 (60.4%) | 137/250 (54.8%) | 46.0% | 27.5 | 0.2% |
| demons | warrior | 181/500 (36.2%) | 95/250 (38.0%) | 86/250 (34.4%) | 54.8% | 36.5 | 5.2% |
| dragon | fire | 270/500 (54.0%) | 136/250 (54.4%) | 134/250 (53.6%) | 57.0% | 33.9 | 0.4% |
| dragon | flying | 286/500 (57.2%) | 147/250 (58.8%) | 139/250 (55.6%) | 51.8% | 29.1 | 0.0% |
| dragon | goodstuff | 140/500 (28.0%) | 77/250 (30.8%) | 63/250 (25.2%) | 49.0% | 33.8 | 0.0% |
| dragon | priests | 270/500 (54.0%) | 130/250 (52.0%) | 140/250 (56.0%) | 53.8% | 30.9 | 1.0% |
| dragon | undead | 289/500 (57.8%) | 141/250 (56.4%) | 148/250 (59.2%) | 52.4% | 25.9 | 0.0% |
| dragon | warrior | 259/500 (51.8%) | 128/250 (51.2%) | 131/250 (52.4%) | 54.4% | 34.5 | 1.8% |
| fire | flying | 194/500 (38.8%) | 98/250 (39.2%) | 96/250 (38.4%) | 51.6% | 29.1 | 0.0% |
| fire | goodstuff | 122/500 (24.4%) | 56/250 (22.4%) | 66/250 (26.4%) | 60.2% | 31.6 | 0.0% |
| fire | priests | 179/500 (35.8%) | 91/250 (36.4%) | 88/250 (35.2%) | 49.4% | 34.0 | 3.6% |
| fire | undead | 247/500 (49.4%) | 124/250 (49.6%) | 123/250 (49.2%) | 51.0% | 28.8 | 0.2% |
| fire | warrior | 218/500 (43.6%) | 113/250 (45.2%) | 105/250 (42.0%) | 53.8% | 39.9 | 7.4% |
| flying | goodstuff | 223/500 (44.6%) | 120/250 (48.0%) | 103/250 (41.2%) | 57.6% | 27.8 | 0.0% |
| flying | priests | 288/500 (57.6%) | 141/250 (56.4%) | 147/250 (58.8%) | 54.6% | 26.6 | 0.0% |
| flying | undead | 352/500 (70.4%) | 179/250 (71.6%) | 173/250 (69.2%) | 52.6% | 23.4 | 0.0% |
| flying | warrior | 320/500 (64.0%) | 167/250 (66.8%) | 153/250 (61.2%) | 52.0% | 28.9 | 0.0% |
| goodstuff | priests | 284/500 (56.8%) | 148/250 (59.2%) | 136/250 (54.4%) | 54.4% | 28.4 | 0.2% |
| goodstuff | undead | 321/500 (64.2%) | 171/250 (68.4%) | 150/250 (60.0%) | 58.8% | 26.6 | 0.0% |
| goodstuff | warrior | 372/500 (74.4%) | 185/250 (74.0%) | 187/250 (74.8%) | 54.0% | 36.8 | 2.0% |
| priests | undead | 364/500 (72.8%) | 183/250 (73.2%) | 181/250 (72.4%) | 50.6% | 30.6 | 0.8% |
| priests | warrior | 260/500 (52.0%) | 133/250 (53.2%) | 127/250 (50.8%) | 54.4% | 36.6 | 6.6% |
| undead | warrior | 120/500 (24.0%) | 61/250 (24.4%) | 59/250 (23.6%) | 52.4% | 30.6 | 0.2% |

### Hard 

4,500 duels. First player 2264/4500 (50.3%), worst-case ±1.5 pp. Mean 41.7, median 38, range 7–71. Deck-out 966/4500 (21.5%). End reasons {'ancient destroyed': 3534, 'deck out': 966}.

| Deck | Wins | Band |
|---|---|---|
| goodstuff | 704/900 (78.2%) | high |
| dragon | 493/900 (54.8%) | inside |
| priests | 488/900 (54.2%) | inside |
| crystal | 475/900 (52.8%) | inside |
| flying | 471/900 (52.3%) | inside |
| warrior | 433/900 (48.1%) | inside |
| beasts | 400/900 (44.4%) | inside |
| fire | 393/900 (43.7%) | inside |
| demons | 338/900 (37.6%) | low |
| undead | 305/900 (33.9%) | low |


| A | B | A wins | A seat 0 | A seat 1 | First | Turns | Deck-out |
|---|---|---|---|---|---|---|---|
| beasts | crystal | 31/100 (31.0%) | 15/50 (30.0%) | 16/50 (32.0%) | 46.0% | 57.6 | 73.0% |
| beasts | demons | 47/100 (47.0%) | 25/50 (50.0%) | 22/50 (44.0%) | 48.0% | 48.9 | 62.0% |
| beasts | dragon | 32/100 (32.0%) | 18/50 (36.0%) | 14/50 (28.0%) | 49.0% | 49.5 | 56.0% |
| beasts | fire | 32/100 (32.0%) | 15/50 (30.0%) | 17/50 (34.0%) | 42.0% | 56.7 | 70.0% |
| beasts | flying | 14/100 (14.0%) | 6/50 (12.0%) | 8/50 (16.0%) | 50.0% | 44.2 | 33.0% |
| beasts | goodstuff | 45/100 (45.0%) | 22/50 (44.0%) | 23/50 (46.0%) | 63.0% | 39.6 | 40.0% |
| beasts | priests | 79/100 (79.0%) | 43/50 (86.0%) | 36/50 (72.0%) | 41.0% | 53.1 | 71.0% |
| beasts | undead | 85/100 (85.0%) | 42/50 (84.0%) | 43/50 (86.0%) | 52.0% | 34.8 | 2.0% |
| beasts | warrior | 35/100 (35.0%) | 19/50 (38.0%) | 16/50 (32.0%) | 47.0% | 54.6 | 70.0% |
| crystal | demons | 72/100 (72.0%) | 35/50 (70.0%) | 37/50 (74.0%) | 43.0% | 54.6 | 51.0% |
| crystal | dragon | 39/100 (39.0%) | 17/50 (34.0%) | 22/50 (44.0%) | 35.0% | 56.5 | 40.0% |
| crystal | fire | 51/100 (51.0%) | 25/50 (50.0%) | 26/50 (52.0%) | 19.0% | 60.6 | 55.0% |
| crystal | flying | 40/100 (40.0%) | 21/50 (42.0%) | 19/50 (38.0%) | 44.0% | 47.5 | 15.0% |
| crystal | goodstuff | 11/100 (11.0%) | 7/50 (14.0%) | 4/50 (8.0%) | 38.0% | 49.6 | 23.0% |
| crystal | priests | 70/100 (70.0%) | 33/50 (66.0%) | 37/50 (74.0%) | 53.0% | 50.2 | 47.0% |
| crystal | undead | 60/100 (60.0%) | 28/50 (56.0%) | 32/50 (64.0%) | 50.0% | 34 | 2.0% |
| crystal | warrior | 63/100 (63.0%) | 36/50 (72.0%) | 27/50 (54.0%) | 52.0% | 59.9 | 58.0% |
| demons | dragon | 40/100 (40.0%) | 21/50 (42.0%) | 19/50 (38.0%) | 56.0% | 38.7 | 9.0% |
| demons | fire | 47/100 (47.0%) | 27/50 (54.0%) | 20/50 (40.0%) | 47.0% | 43.5 | 24.0% |
| demons | flying | 36/100 (36.0%) | 15/50 (30.0%) | 21/50 (42.0%) | 53.0% | 31.4 | 0.0% |
| demons | goodstuff | 18/100 (18.0%) | 8/50 (16.0%) | 10/50 (20.0%) | 56.0% | 37.0 | 3.0% |
| demons | priests | 25/100 (25.0%) | 17/50 (34.0%) | 8/50 (16.0%) | 53.0% | 34.4 | 6.0% |
| demons | undead | 57/100 (57.0%) | 28/50 (56.0%) | 29/50 (58.0%) | 49.0% | 31.6 | 0.0% |
| demons | warrior | 34/100 (34.0%) | 17/50 (34.0%) | 17/50 (34.0%) | 54.0% | 47.0 | 31.0% |
| dragon | fire | 50/100 (50.0%) | 24/50 (48.0%) | 26/50 (52.0%) | 48.0% | 43.1 | 8.0% |
| dragon | flying | 67/100 (67.0%) | 31/50 (62.0%) | 36/50 (72.0%) | 50.0% | 37.0 | 1.0% |
| dragon | goodstuff | 17/100 (17.0%) | 7/50 (14.0%) | 10/50 (20.0%) | 60.0% | 39.7 | 4.0% |
| dragon | priests | 53/100 (53.0%) | 35/50 (70.0%) | 18/50 (36.0%) | 54.0% | 39.4 | 12.0% |
| dragon | undead | 58/100 (58.0%) | 29/50 (58.0%) | 29/50 (58.0%) | 52.0% | 26.9 | 0.0% |
| dragon | warrior | 59/100 (59.0%) | 28/50 (56.0%) | 31/50 (62.0%) | 59.0% | 45.7 | 15.0% |
| fire | flying | 43/100 (43.0%) | 19/50 (38.0%) | 24/50 (48.0%) | 52.0% | 33.4 | 0.0% |
| fire | goodstuff | 7/100 (7.0%) | 3/50 (6.0%) | 4/50 (8.0%) | 54.0% | 34.5 | 0.0% |
| fire | priests | 25/100 (25.0%) | 14/50 (28.0%) | 11/50 (22.0%) | 53.0% | 39.8 | 10.0% |
| fire | undead | 51/100 (51.0%) | 23/50 (46.0%) | 28/50 (56.0%) | 55.0% | 30.5 | 1.0% |
| fire | warrior | 47/100 (47.0%) | 24/50 (48.0%) | 23/50 (46.0%) | 53.0% | 46.7 | 26.0% |
| flying | goodstuff | 23/100 (23.0%) | 8/50 (16.0%) | 15/50 (30.0%) | 49.0% | 32.2 | 0.0% |
| flying | priests | 34/100 (34.0%) | 17/50 (34.0%) | 17/50 (34.0%) | 49.0% | 32.9 | 0.0% |
| flying | undead | 63/100 (63.0%) | 31/50 (62.0%) | 32/50 (64.0%) | 56.0% | 27.2 | 0.0% |
| flying | warrior | 51/100 (51.0%) | 24/50 (48.0%) | 27/50 (54.0%) | 54.0% | 37.6 | 5.0% |
| goodstuff | priests | 59/100 (59.0%) | 26/50 (52.0%) | 33/50 (66.0%) | 58.0% | 34.0 | 6.0% |
| goodstuff | undead | 76/100 (76.0%) | 40/50 (80.0%) | 36/50 (72.0%) | 55.0% | 30.6 | 0.0% |
| goodstuff | warrior | 90/100 (90.0%) | 45/50 (90.0%) | 45/50 (90.0%) | 54.0% | 42.9 | 7.0% |
| priests | undead | 74/100 (74.0%) | 37/50 (74.0%) | 37/50 (74.0%) | 51.0% | 31.3 | 4.0% |
| priests | warrior | 59/100 (59.0%) | 28/50 (56.0%) | 31/50 (62.0%) | 52.0% | 39.1 | 24.0% |
| undead | warrior | 29/100 (29.0%) | 16/50 (32.0%) | 13/50 (26.0%) | 56.0% | 35.8 | 2.0% |

### Where the bots differ


| Deck | Hard minus Normal (pp) | Crosses 50% |
|---|---|---|
| goodstuff | 10.5 | — |
| flying | -8.8 | — |
| priests | 2.5 | — |
| demons | -1.9 | — |
| crystal | -1.9 | — |
| warrior | -1.4 | — |
| beasts | 1.0 | — |
| undead | -0.6 | — |
| dragon | 0.4 | — |
| fire | 0.3 | — |

- **crystal** crystal-dragon-malix ×1, crystal-golem ×2, crystal-winged-beast ×2, burrowing-rockworm ×1, stone-guardian ×2, grandmaster-merlin ×1, undead-crystal-soldier ×5, undead-crystal-mage ×5, crystal-knight ×5, smelter-golem ×4, phalanx ×3, crystalized-weapon ×3, crystal-soul-spear ×3, crystal-cave ×3, core-crystal ×3
- **dragon** gaping-dragon ×1, black-dragon-of-calamity ×1, crystal-dragon-malix ×1, undead-dragon ×2, skyrender ×2, wyrmling ×5, young-drake ×5, fledgling-wyvern ×5, lava-crawler ×4, dragon-transformation ×4, dragon-king-greataxe ×4, dragons-roost ×2, power-within ×4, undertow ×3
- **beasts** skyrender ×2, taurus-demon ×2, marvelous-hunter ×1, thornar-the-wicked ×1, small-rat ×5, giant-rat ×5, plague-rat ×5, undead-attack-dog ×4, crow ×3, skeleton-dog ×3, brood-mother ×3, pack-instinct ×3, swarm ×3, poison-sting ×3
- **fire** svarog-god-of-fire ×1, demon-firesage ×1, taurus-demon ×2, pyromancer-of-the-swamp ×2, pinwheel ×1, lava-crawler ×5, flame-dancer ×5, smelter-golem ×4, leviathan-spawn ×4, imp-swarmling ×5, wyrmling ×3, power-within ×3, the-abyss ×2, hells-judgement ×2, abyss-trap ×3
- **flying** black-dragon-of-calamity ×1, skyrender ×2, crystal-winged-beast ×2, crow ×5, crow-demon ×5, young-drake ×5, fledgling-wyvern ×5, mosquito ×5, bat-wing-demon ×5, eagle-shield ×5, undertow ×3
- **warrior** dragon-slayer-dietrich ×1, executioner-johann ×1, knight-mordred ×1, halberdier ×4, black-knight ×2, titanium-demon ×2, stone-guardian ×2, john-the-rock ×1, solice-sunbringer ×1, thornar-the-wicked ×1, paladin-rolan ×1, templar-of-the-gods ×5, knight-of-the-white-church ×5, tower-knight ×3, crystal-knight ×3, eagle-shield ×3, spear-drill ×2, power-within ×2, ambush ×3
- **goodstuff** svarog-god-of-fire ×1, knight-mordred ×1, chaos-witch-lamia ×1, taurus-demon ×2, the-pursuer ×2, darkwraith ×2, black-knight ×2, bell-gargoyle ×2, john-the-rock ×1, solice-sunbringer ×1, grandmaster-merlin ×1, crystal-knight ×5, skeleton-beast ×4, fledgling-wyvern ×4, crow-demon ×4, great-heal ×4, power-within ×3, ambush ×2, net-of-thorns ×1
- **demons** asylum-demon ×2, stray-demon ×2, demon-firesage ×1, taurus-demon ×2, titanium-demon ×2, bell-gargoyle ×2, bat-wing-demon ×5, crow-demon ×5, imp-swarmling ×5, hollow ×5, skeleton-beast ×5, bloathead ×4, ambush ×3
- **priests** cleric-of-dawn ×5, barrier-specialist ×5, serpent-priest ×5, sister-agnes ×2, solena-dawn-chaplain ×2, paladin-rolan ×1, lila-pureheart ×1, solice-sunbringer ×1, great-heal ×5, wrath-of-the-gods ×3, bountiful-sunlight ×2, walk-of-peace ×2, sanctified-ground ×1, templar-of-the-gods ×5, ambush ×3
- **undead** necromancer ×5, undead-soldier ×5, skeleton-warrior ×5, hollow ×5, skeleton-archer ×5, gravelord-nyx ×1, corruption ×2, divine-blessing ×3, ossuary ×1, bonewheels ×5, four-ministers ×1, black-knight ×2, ambush ×3

## Basic decks

### Normal 

1,500 duels. First player 745/1500 (49.7%), worst-case ±2.5 pp. Mean 34.2, median 31, range 13–71. Deck-out 23/1500 (1.5%). End reasons {'ancient destroyed': 1477, 'deck out': 23}.

| Deck | Wins | Band |
|---|---|---|
| Wilds | 543/1000 (54.3%) | inside |
| Bastion | 481/1000 (48.1%) | inside |
| Legion | 476/1000 (47.6%) | inside |


| A | B | A wins | A seat 0 | A seat 1 | First | Turns | Deck-out |
|---|---|---|---|---|---|---|---|
| Bastion | Legion | 250/500 (50.0%) | 128/250 (51.2%) | 122/250 (48.8%) | 51.6% | 33.9 | 1.4% |
| Bastion | Wilds | 231/500 (46.2%) | 111/250 (44.4%) | 120/250 (48.0%) | 47.2% | 36.3 | 2.4% |
| Legion | Wilds | 226/500 (45.2%) | 119/250 (47.6%) | 107/250 (42.8%) | 50.2% | 32.3 | 0.8% |

### Hard 

300 duels. First player 122/300 (40.7%), worst-case ±5.7 pp. Mean 42.9, median 38, range 17–71. Deck-out 42/300 (14.0%). End reasons {'ancient destroyed': 258, 'deck out': 42}.

| Deck | Wins | Band |
|---|---|---|
| Legion | 121/200 (60.5%) | high |
| Wilds | 94/200 (47.0%) | inside |
| Bastion | 85/200 (42.5%) | low |


| A | B | A wins | A seat 0 | A seat 1 | First | Turns | Deck-out |
|---|---|---|---|---|---|---|---|
| Bastion | Legion | 40/100 (40.0%) | 18/50 (36.0%) | 22/50 (44.0%) | 41.0% | 45.3 | 16.0% |
| Bastion | Wilds | 45/100 (45.0%) | 21/50 (42.0%) | 24/50 (48.0%) | 31.0% | 46.1 | 22.0% |
| Legion | Wilds | 61/100 (61.0%) | 31/50 (62.0%) | 30/50 (60.0%) | 50.0% | 37.1 | 4.0% |

### Where the bots differ


| Deck | Hard minus Normal (pp) | Crosses 50% |
|---|---|---|
| Legion | 12.9 | yes |
| Wilds | -7.3 | yes |
| Bastion | -5.6 | — |

- **Bastion** crystal-dragon-malix ×1, grandmaster-merlin ×1, john-the-rock ×1, crystal-golem ×1, stone-guardian ×1, undead-crystal-soldier ×4, undead-soldier ×4, undead-bowman ×4, skeleton-beast ×4, imp-swarmling ×4, crow ×3, young-drake ×3, bloathead ×3, johns-boots ×2, power-within ×2, spear-drill ×2, poison-sting ×1, net-of-thorns ×1, slime ×1
- **Legion** gravelord-nyx ×1, sabrina-moonshadow ×1, thornar-the-wicked ×1, darkwraith ×1, undead-dragon ×1, undead-crystal-soldier ×4, undead-soldier ×4, undead-bowman ×4, skeleton-beast ×4, imp-swarmling ×4, crow ×3, young-drake ×3, bloathead ×2, crystal-knight ×1, johns-boots ×2, power-within ×2, crystalized-weapon ×2, poison-sting ×1, net-of-thorns ×1, slime ×1
- **Wilds** gaping-dragon ×1, marvelous-hunter ×1, paladin-rolan ×1, taurus-demon ×1, asylum-demon ×1, undead-crystal-soldier ×4, undead-soldier ×4, undead-bowman ×4, skeleton-beast ×4, imp-swarmling ×4, crow ×3, young-drake ×3, bloathead ×3, johns-boots ×2, power-within ×2, spear-drill ×2, poison-sting ×1, net-of-thorns ×1, slime ×1

## Cards observed in hand

Wins per player-game with the card seen in hand before a bot action, including opening hands and searches. A card counts once per seat. Cards that immediately leave play between observations may be missed. Dashes indicate no exposure, including set traps and Ancients. Results confound deck strength, time alive and card choice. They do not measure causal lift.

| Card | Archetype Normal | Archetype Hard | Basic Normal | Basic Hard |
|---|---|---|---|---|
| dark-ancient | — | — | — | — |
| holy-ancient | — | — | — | — |
| crystal-golem | 2240/3796 (59.0%) | 455/814 (55.9%) | 309/541 (57.1%) | 66/132 (50.0%) |
| crystalized-weapon | 2416/4316 (56.0%) | 491/900 (54.6%) | 413/855 (48.3%) | 116/200 (58.0%) |
| crystal-winged-beast | 4312/7064 (61.0%) | 810/1494 (54.2%) | — | — |
| crystal-dragon-malix | 3556/5400 (65.9%) | 784/1232 (63.6%) | 331/567 (58.4%) | 69/137 (50.4%) |
| core-crystal | — | — | — | — |
| grandmaster-merlin | 3657/5485 (66.7%) | 842/1236 (68.1%) | 310/561 (55.3%) | 64/143 (44.8%) |
| crystal-soul-spear | 2436/4316 (56.4%) | 489/899 (54.4%) | — | — |
| undead-crystal-soldier | 2451/4440 (55.2%) | 473/891 (53.1%) | 1409/2833 (49.7%) | 285/571 (49.9%) |
| undead-crystal-mage | 2448/4429 (55.3%) | 474/893 (53.1%) | — | — |
| the-channeler | — | — | — | — |
| crystal-knight | 7510/12855 (58.4%) | 1578/2609 (60.5%) | 270/549 (49.2%) | 77/127 (60.6%) |
| mimic | — | — | — | — |
| hells-judgement | 1505/3626 (41.5%) | 334/766 (43.6%) | — | — |
| serpent-priest | 2296/4367 (52.6%) | 481/888 (54.2%) | — | — |
| lila-pureheart | 1246/2580 (48.3%) | 292/587 (49.7%) | — | — |
| great-heal | 5304/8771 (60.5%) | 1190/1782 (66.8%) | — | — |
| wrath-of-the-gods | 2179/4170 (52.3%) | 490/893 (54.9%) | — | — |
| bountiful-sunlight | 1800/3703 (48.6%) | 430/822 (52.3%) | — | — |
| strong-magic-shield | — | — | — | — |
| hollow | 3183/8624 (36.9%) | 627/1745 (35.9%) | — | — |
| undead-soldier | 1497/4321 (34.6%) | 297/866 (34.3%) | 1429/2857 (50.0%) | 291/586 (49.7%) |
| undead-bowman | — | — | 1410/2829 (49.8%) | 291/582 (50.0%) |
| divine-blessing | 1480/4055 (36.5%) | 319/867 (36.8%) | — | — |
| ambush | — | — | — | — |
| black-knight | 5547/10503 (52.8%) | 1236/2212 (55.9%) | — | — |
| john-the-rock | 3357/5192 (64.7%) | 772/1162 (66.4%) | 321/577 (55.6%) | 68/142 (47.9%) |
| johns-boots | — | — | 1138/2358 (48.3%) | 254/530 (47.9%) |
| taurus-demon | 7371/14156 (52.1%) | 1594/3011 (52.9%) | 345/549 (62.8%) | 72/132 (54.5%) |
| solice-sunbringer | 4805/7812 (61.5%) | 1101/1781 (61.8%) | — | — |
| great-lightning-spear | — | — | — | — |
| small-rat | 1787/4315 (41.4%) | 375/873 (43.0%) | — | — |
| swarm | 1830/4326 (42.3%) | 455/965 (47.2%) | — | — |
| undead-attack-dog | 1706/4232 (40.3%) | 365/865 (42.2%) | — | — |
| giant-rat | 1859/4356 (42.7%) | 374/870 (43.0%) | — | — |
| flash-sweat | — | — | — | — |
| slime | — | — | — | — |
| basilisk | — | — | — | — |
| the-evil-eye | — | — | — | — |
| thornar-the-wicked | 2394/5887 (40.7%) | 551/1323 (41.6%) | 269/540 (49.8%) | 73/118 (61.9%) |
| gaping-dragon | 1567/2399 (65.3%) | 368/565 (65.1%) | 342/549 (62.3%) | 70/127 (55.1%) |
| dragon-king-greataxe | 2323/4283 (54.2%) | 484/879 (55.1%) | — | — |
| the-great-swamp | — | — | — | — |
| infested-ghoul | — | — | — | — |
| poison-sting | — | — | — | — |
| eagle-shield | 4636/8405 (55.2%) | 931/1839 (50.6%) | — | — |
| power-within | 8753/16158 (54.2%) | 1893/3374 (56.1%) | 1121/2386 (47.0%) | 250/514 (48.6%) |
| mosquito | 2608/4299 (60.7%) | 458/878 (52.2%) | — | — |
| chaos-witch-lamia | 1790/2431 (73.6%) | 454/552 (82.2%) | — | — |
| chaos-storm | — | — | — | — |
| burrowing-rockworm | 1821/3023 (60.2%) | 390/684 (57.0%) | — | — |
| asylum-demon | 1441/3530 (40.8%) | 288/759 (37.9%) | 282/543 (51.9%) | 59/133 (44.4%) |
| stray-demon | 1579/3919 (40.3%) | 310/820 (37.8%) | — | — |
| demon-firesage | 2301/5399 (42.6%) | 521/1249 (41.7%) | — | — |
| titanium-demon | 3263/7242 (45.1%) | 660/1555 (42.4%) | — | — |
| castle | — | — | — | — |
| crystal-cave | 2345/4228 (55.5%) | 479/889 (53.9%) | — | — |
| dragon-transformation | 2345/4297 (54.6%) | 484/887 (54.6%) | — | — |
| great-miracle | — | — | — | — |
| ghost | — | — | — | — |
| banshee | — | — | — | — |
| darkwraith | 2501/3462 (72.2%) | 600/743 (80.8%) | 272/566 (48.1%) | 78/122 (63.9%) |
| mass-of-souls | — | — | — | — |
| sabrina-moonshadow | — | — | 253/533 (47.5%) | 75/124 (60.5%) |
| the-abyss | 1531/3613 (42.4%) | 341/779 (43.8%) | — | — |
| four-ministers | 781/2181 (35.8%) | 164/455 (36.0%) | — | — |
| abyss-trap | — | — | — | — |
| ring-of-favor-and-protection | — | — | — | — |
| bell-gargoyle | 3935/7094 (55.5%) | 880/1514 (58.1%) | — | — |
| bat-wing-demon | 4316/8634 (50.0%) | 781/1757 (44.5%) | — | — |
| city-of-the-gods | — | — | — | — |
| elaith-of-the-darkmoon | — | — | — | — |
| dragon-slayer-dietrich | 1550/2760 (56.2%) | 344/648 (53.1%) | — | — |
| executioner-johann | 1642/2703 (60.7%) | 342/625 (54.7%) | — | — |
| undead-dragon | 2119/3454 (61.3%) | 443/721 (61.4%) | 282/487 (57.9%) | 84/122 (68.9%) |
| skeleton-warrior | 1506/4307 (35.0%) | 297/863 (34.4%) | — | — |
| skeleton-archer | 1514/4255 (35.6%) | 301/858 (35.1%) | — | — |
| necromancer | 1489/4274 (34.8%) | 296/866 (34.2%) | — | — |
| bonewheels | 1503/4271 (35.2%) | 295/869 (33.9%) | — | — |
| walk-of-peace | 1827/3719 (49.1%) | 427/805 (53.0%) | — | — |
| gravelord-nyx | 998/2149 (46.4%) | 215/465 (46.2%) | 376/543 (69.2%) | 105/140 (75.0%) |
| paladin-rolan | 2972/5391 (55.1%) | 645/1226 (52.6%) | 324/542 (59.8%) | 55/112 (49.1%) |
| pinwheel | 1359/2656 (51.2%) | 293/569 (51.5%) | — | — |
| skeleton-beast | 4699/8611 (54.6%) | 1012/1733 (58.4%) | 1431/2839 (50.4%) | 293/579 (50.6%) |
| stone-guardian | 4088/7603 (53.8%) | 823/1609 (51.1%) | 284/575 (49.4%) | 59/137 (43.1%) |
| black-dragon-of-calamity | 2890/4724 (61.2%) | 656/1123 (58.4%) | — | — |
| marvelous-hunter | 985/3156 (31.2%) | 219/654 (33.5%) | 330/567 (58.2%) | 66/129 (51.2%) |
| knight-mordred | 3413/5280 (64.6%) | 789/1199 (65.8%) | — | — |
| bloathead | 1734/4238 (40.9%) | 332/863 (38.5%) | 1371/2562 (53.5%) | 278/531 (52.4%) |
| silver-pendant | — | — | — | — |
| crow-demon | 7371/12950 (56.9%) | 1475/2616 (56.4%) | — | — |
| phalanx | 2367/4146 (57.1%) | 463/858 (54.0%) | — | — |
| vow-of-silence | — | — | — | — |
| svarog-god-of-fire | 3087/5126 (60.2%) | 773/1158 (66.8%) | — | — |
| the-pursuer | 2476/3456 (71.6%) | 619/748 (82.8%) | — | — |
| skull-lantern | — | — | — | — |
| downdraft | — | — | — | — |
| net-of-thorns | — | — | — | — |
| collapsed-span | — | — | — | — |
| candle-bearer | — | — | — | — |
| lava-crawler | 4201/8637 (48.6%) | 866/1752 (49.4%) | — | — |
| drowned-deckhand | — | — | — | — |
| crow | 4208/8405 (50.1%) | 796/1710 (46.5%) | 1339/2695 (49.7%) | 279/564 (49.5%) |
| halberdier | 2122/4261 (49.8%) | 416/866 (48.0%) | — | — |
| wyrmling | 4203/8401 (50.0%) | 855/1712 (49.9%) | — | — |
| plague-rat | 1795/4333 (41.4%) | 380/879 (43.2%) | — | — |
| cleric-of-dawn | 2225/4357 (51.1%) | 475/883 (53.8%) | — | — |
| barrier-specialist | 2228/4344 (51.3%) | 476/886 (53.7%) | — | — |
| deep-siren | — | — | — | — |
| flame-dancer | 1922/4391 (43.8%) | 392/891 (44.0%) | — | — |
| skeleton-dog | 1679/4127 (40.7%) | 351/842 (41.7%) | — | — |
| bog-shambler | — | — | — | — |
| sister-agnes | 1766/3454 (51.1%) | 380/723 (52.6%) | — | — |
| templar-of-the-gods | 4430/8735 (50.7%) | 901/1765 (51.0%) | — | — |
| drowned-ferryman | — | — | — | — |
| pyromancer-of-the-swamp | 1653/3580 (46.2%) | 348/758 (45.9%) | — | — |
| tower-knight | 2033/4059 (50.1%) | 405/848 (47.8%) | — | — |
| young-drake | 5073/8682 (58.4%) | 946/1764 (53.6%) | 1386/2716 (51.0%) | 286/558 (51.3%) |
| brood-mother | 1549/4000 (38.7%) | 325/817 (39.8%) | — | — |
| solena-dawn-chaplain | 1816/3512 (51.7%) | 402/753 (53.4%) | — | — |
| knight-of-the-white-church | 2207/4391 (50.3%) | 428/886 (48.3%) | — | — |
| leviathan-spawn | 1887/4281 (44.1%) | 384/862 (44.5%) | — | — |
| smelter-golem | 4328/8622 (50.2%) | 859/1743 (49.3%) | — | — |
| skyrender | 5361/10541 (50.9%) | 1123/2255 (49.8%) | — | — |
| carrion-swarm | — | — | — | — |
| sanctified-ground | 1221/2618 (46.6%) | 278/598 (46.5%) | — | — |
| call-of-the-haunted | — | — | — | — |
| hold-the-bridge | — | — | — | — |
| spear-drill | 2025/3883 (52.2%) | 427/851 (50.2%) | 782/1589 (49.2%) | 151/343 (44.0%) |
| dragons-roost | 1942/3552 (54.7%) | 415/755 (55.0%) | — | — |
| undertow | — | — | — | — |
| toll-of-the-bridge | — | — | — | — |
| bell-of-awakening | — | — | — | — |
| corruption | 899/3586 (25.1%) | 203/778 (26.1%) | — | — |
| ossuary | 713/2212 (32.2%) | 168/470 (35.7%) | — | — |
| pack-instinct | 1160/3617 (32.1%) | 286/769 (37.2%) | — | — |
| imp-swarmling | 3606/8744 (41.2%) | 719/1767 (40.7%) | 1399/2845 (49.2%) | 291/580 (50.2%) |
| fledgling-wyvern | 8100/12961 (62.5%) | 1648/2629 (62.7%) | — | — |

## Exploit search

Run on the same snapshot with only sim/evolve.ts from 781ec790aa7f783d75b9ec90311bcd7294afd897 for 40+3 repair. In a fresh output directory run `node --import tsx sim/evolve.ts greedy 3 8 2`. Eight candidates × 13 opponents × four games × three generations = 1,248 games. Opponent order follows sim/archetypes.ts then cards/starters.ts from the snapshot. Initial deck seeds 1000–1007, breeder seed 12345, game seed 7919 × candidate + 131 × opponent + 17 × game + 100003 × generation, all zero-based. First two survive, then mutation or crossover. Reported middle is the fifth-ranked entry.

### Generation 0 · best 78.8%, fifth 17.3%

- 41/52 · banshee ×3, undead-dragon ×2, dragon-transformation ×2, castle ×2, bat-wing-demon ×2, skeleton-beast ×2, chaos-witch-lamia ×1, john-the-rock ×1, leviathan-spawn ×2, pyromancer-of-the-swamp ×1, great-miracle ×2, crystalized-weapon ×1, templar-of-the-gods ×1, taurus-demon ×1, crystal-dragon-malix ×1, titanium-demon ×1, crystal-soul-spear ×1, chaos-storm ×1, brood-mother ×1, paladin-rolan ×1, four-ministers ×1, the-evil-eye ×1, smelter-golem ×1, burrowing-rockworm ×1, asylum-demon ×1, sabrina-moonshadow ×1, young-drake ×1, dragon-king-greataxe ×1, lava-crawler ×1, undead-crystal-mage ×1, skeleton-archer ×1, mimic ×1, poison-sting ×1, net-of-thorns ×1
- 40/52 · knight-of-the-white-church ×2, giant-rat ×1, serpent-priest ×1, ghost ×1, undead-bowman ×1, crystal-soul-spear ×2, crystal-dragon-malix ×1, paladin-rolan ×1, crystalized-weapon ×1, deep-siren ×1, divine-blessing ×1, dragons-roost ×1, bog-shambler ×1, solena-dawn-chaplain ×2, carrion-swarm ×1, skeleton-warrior ×1, elaith-of-the-darkmoon ×1, sanctified-ground ×1, strong-magic-shield ×1, dragon-slayer-dietrich ×1, fledgling-wyvern ×2, phalanx ×1, leviathan-spawn ×1, crow ×1, the-channeler ×1, downdraft ×1, spear-drill ×1, undead-soldier ×1, the-pursuer ×1, mass-of-souls ×1, stray-demon ×1, lava-crawler ×1, great-heal ×1, skeleton-dog ×1, crystal-golem ×1, bat-wing-demon ×1, mimic ×3
- 13/52 · hollow ×1, basilisk ×1, great-heal ×1, power-within ×1, phalanx ×1, ossuary ×2, pinwheel ×1, young-drake ×2, svarog-god-of-fire ×1, chaos-witch-lamia ×1, undead-bowman ×1, serpent-priest ×1, knight-mordred ×1, bat-wing-demon ×2, the-pursuer ×2, bonewheels ×1, sabrina-moonshadow ×1, deep-siren ×1, thornar-the-wicked ×1, the-channeler ×2, skeleton-dog ×2, paladin-rolan ×1, city-of-the-gods ×2, templar-of-the-gods ×1, ghost ×1, wyrmling ×1, dragon-transformation ×1, flash-sweat ×1, infested-ghoul ×1, vow-of-silence ×1, crystalized-weapon ×1, imp-swarmling ×1, asylum-demon ×1, ambush ×3

### Generation 1 · best 78.8%, fifth 75.0%

- 41/52 · elaith-of-the-darkmoon ×1, dragon-slayer-dietrich ×1, knight-of-the-white-church ×2, fledgling-wyvern ×2, bat-wing-demon ×1, divine-blessing ×1, carrion-swarm ×1, crystal-soul-spear ×2, undead-bowman ×1, ghost ×1, crystal-golem ×1, deep-siren ×1, crow ×1, phalanx ×1, solena-dawn-chaplain ×2, sanctified-ground ×1, stray-demon ×1, skeleton-dog ×1, downdraft ×1, spear-drill ×1, great-heal ×1, strong-magic-shield ×1, giant-rat ×1, crystalized-weapon ×1, bog-shambler ×1, crystal-dragon-malix ×1, skeleton-warrior ×1, the-pursuer ×1, undead-soldier ×1, lava-crawler ×1, dragons-roost ×1, leviathan-spawn ×1, the-channeler ×1, paladin-rolan ×1, mass-of-souls ×1, serpent-priest ×1, mimic ×3
- 41/52 · dragon-transformation ×1, the-pursuer ×1, solena-dawn-chaplain ×1, taurus-demon ×1, undead-soldier ×1, chaos-storm ×1, crystal-soul-spear ×2, crystalized-weapon ×1, great-heal ×1, leviathan-spawn ×2, pyromancer-of-the-swamp ×1, john-the-rock ×1, the-channeler ×1, lava-crawler ×1, great-miracle ×1, downdraft ×1, crystal-golem ×1, brood-mother ×1, crystal-dragon-malix ×1, chaos-witch-lamia ×1, fledgling-wyvern ×2, banshee ×1, phalanx ×1, knight-of-the-white-church ×1, crow ×1, undead-dragon ×1, spear-drill ×1, stray-demon ×1, skeleton-dog ×1, titanium-demon ×1, bat-wing-demon ×2, skeleton-beast ×1, paladin-rolan ×1, mass-of-souls ×1, castle ×1, templar-of-the-gods ×1, mimic ×3
- 41/52 · skeleton-dog ×1, the-pursuer ×1, crystalized-weapon ×1, knight-of-the-white-church ×2, strong-magic-shield ×1, giant-rat ×1, skeleton-warrior ×1, solena-dawn-chaplain ×2, bat-wing-demon ×1, dragon-slayer-dietrich ×1, spear-drill ×1, bog-shambler ×1, sanctified-ground ×1, lava-crawler ×1, crow ×1, great-heal ×1, fledgling-wyvern ×2, mass-of-souls ×1, leviathan-spawn ×1, downdraft ×1, stray-demon ×1, crystal-soul-spear ×2, carrion-swarm ×1, undead-soldier ×1, paladin-rolan ×1, dragons-roost ×1, deep-siren ×1, elaith-of-the-darkmoon ×1, serpent-priest ×1, ghost ×1, crystal-dragon-malix ×1, undead-bowman ×1, phalanx ×1, divine-blessing ×1, crystal-golem ×1, the-channeler ×1, mimic ×3

### Generation 2 · best 86.5%, fifth 76.9%

- 45/52 · fledgling-wyvern ×2, bog-shambler ×1, crystal-soul-spear ×2, solena-dawn-chaplain ×2, elaith-of-the-darkmoon ×1, stray-demon ×1, strong-magic-shield ×1, undead-bowman ×1, crystalized-weapon ×1, ghost ×1, dragon-slayer-dietrich ×1, great-heal ×1, knight-of-the-white-church ×2, lava-crawler ×1, carrion-swarm ×1, bat-wing-demon ×1, giant-rat ×1, mass-of-souls ×1, skeleton-warrior ×1, crystal-dragon-malix ×1, undead-soldier ×1, dragons-roost ×1, skeleton-dog ×1, sanctified-ground ×1, spear-drill ×1, the-channeler ×1, crystal-golem ×1, the-pursuer ×1, downdraft ×1, serpent-priest ×1, leviathan-spawn ×1, crow ×1, divine-blessing ×1, phalanx ×1, paladin-rolan ×1, deep-siren ×1, mimic ×3
- 44/52 · elaith-of-the-darkmoon ×1, dragon-slayer-dietrich ×1, knight-of-the-white-church ×2, fledgling-wyvern ×2, bat-wing-demon ×1, divine-blessing ×1, carrion-swarm ×1, crystal-soul-spear ×2, undead-bowman ×1, ghost ×1, crystal-golem ×1, deep-siren ×1, crow ×1, phalanx ×1, solena-dawn-chaplain ×2, sanctified-ground ×1, stray-demon ×1, skeleton-dog ×1, downdraft ×1, spear-drill ×1, great-heal ×1, strong-magic-shield ×1, giant-rat ×1, crystalized-weapon ×1, bog-shambler ×1, crystal-dragon-malix ×1, skeleton-warrior ×1, the-pursuer ×1, undead-soldier ×1, lava-crawler ×1, dragons-roost ×1, leviathan-spawn ×1, the-channeler ×1, paladin-rolan ×1, mass-of-souls ×1, serpent-priest ×1, mimic ×3
- 43/52 · taurus-demon ×1, the-channeler ×1, fledgling-wyvern ×2, undead-soldier ×1, great-miracle ×1, solena-dawn-chaplain ×1, titanium-demon ×1, stray-demon ×1, phalanx ×1, spear-drill ×1, paladin-rolan ×1, banshee ×1, bat-wing-demon ×2, crystal-golem ×1, mass-of-souls ×1, great-heal ×1, brood-mother ×1, leviathan-spawn ×2, downdraft ×1, lava-crawler ×1, the-pursuer ×1, crow ×1, dragon-transformation ×1, knight-of-the-white-church ×1, castle ×1, crystalized-weapon ×1, templar-of-the-gods ×1, chaos-witch-lamia ×1, undead-dragon ×1, crystal-dragon-malix ×1, skeleton-beast ×1, crystal-soul-spear ×2, john-the-rock ×1, chaos-storm ×1, skeleton-dog ×1, pyromancer-of-the-swamp ×1, mimic ×3

Shared by all final top-three decks – bat-wing-demon, crow, crystal-dragon-malix, crystal-golem, crystal-soul-spear, crystalized-weapon, downdraft, fledgling-wyvern, great-heal, knight-of-the-white-church, lava-crawler, leviathan-spawn, mass-of-souls, mimic, paladin-rolan, phalanx, skeleton-dog, solena-dawn-chaplain, spear-drill, stray-demon, the-channeler, the-pursuer, undead-soldier. A small related population can overfit this fixed field. No proof of convergence, lock or guaranteed win. Validate with unseen seeds and independent Hard opponents before any nerf.
