# Rulings in force

Approved by Minh on 2026-12-20 ("all defaults"). Source: the plan doc's rulings tables.

## Rulebook vs card list
- R1 Bosses keep their printed Level for cost and shards. Boss = max 5 in deck, max 2 on field.
- R2 "Emergency Landing" is Forced Landing. 8 fliers. Mosquito's Low Flying: melee can hit it while airborne.
- R3 Traps that name a cell (Collapsed Span, Toll of the Bridge: bridge cell; Undertow: next to lava) can only be set into a trap cell whose bound coordinate meets that condition.
- R4 Core Crystal may be flipped by its owner during their own turn; it summons at its coordinate. Mimic and Ambush fire on enemy entry.
- R5 "N turns" counts the turns of the player whose card created the effect.
- R6 Fire/Crystal/Arcane/Thunder Magic is a tag on an attack. A ranged Magic attack is both Ranged and Magic. Magic immunity blocks all four.
- R7 Normal Monster = Common or Elite class.
- R8 A charge is one use; the card goes to the Graveyard when its last charge is spent.
- R9 Swarm and Chaos Storm resolve as Normal spells. Cards 127-137 take the type written in their text.
- R10 Deck-out falls on a player's 36th turn (engine follows the draw rule).
- R11 Spell/trap classes run as printed (46 Common, 3 Elite).

## Card text
- C1 Svarog's stats follow Linking the Flame's temporary Energy cap, that turn only.
- C2 Giant Rat on death: one Small Rat card from deck, hand or Graveyard, plus itself as a Small Rat token.
- C3 Necromancer: a L3-or-lower Undead Warrior you control destroyed while it is out returns at the start of your next turn in your summon row, once per monster.
- C4 Skeleton Archer: on destruction becomes a 1 HP body that cannot act; if not hit before your next turn starts, returns to full HP. Once per card.
- C5 Gravelord Nyx raises any corpse in Blast 5x5, either side. Tokens leave no corpse.
- C6 Grabbers/pinners (Infested Ghoul, Crow Demon, Bonewheels, Slime) can be attacked normally; killing them frees the target.
- C7 Ghost/Banshee immunity lasts until the start of your next turn.
- C8 Mimic has Speed 4.
- C9 Necromancer searches once, on summon. Lila searches at each of your End Phases after her Talent is unlocked.
- C10 Stealing Talent from a player with 0 does nothing.
- C11 Talent costs cannot go below 0; the card cannot be played without enough Talent.
- C12 Area attacks hit only enemies unless the card says friend and foe (Taurus Demon).
- C13 Area effects never hit an Ancient unless the card says so.

## Engine assumptions (1a)
- A1 Rule 6.1 turn number = each player's own turn count.
- A2 A melee defender retaliates against an airborne attacker only if it has Reach.
- A3 A monster that triggers a trap stops on the trap cell.
- A4 Opponents see that a trap cell is armed, not the card or coordinate.
- A5 Reach is on 1 monster (Halberdier) plus Spear Drill, as printed.

## Engine assumptions (1b)
- A6 Tribute summons (Stray Demon, Demon Firesage) still pay Energy equal to Level (6.4) and appear in the tributed monster's cell. The tributed monster pays no shards.
- A7 Timed effects count down at the start of their creator's turns, so "for 1 turn" placed on an enemy covers the enemy's whole next turn (applies R5).
- A8 "Infection N (Passive)" on a monster means it infects monsters it damages, as Plague Rat's text spells out.
- A9 Spell and ability targets with "random" or "choose" are picked by the acting player; where the engine must choose (searches), it takes the first match in deck order, then shuffles the deck.

## Engine assumptions (1b part 3)
- A10 Quick play on the opponent's turn: the non-active player may cast a Quick play spell from hand between any two of the active player's actions. There is no chain or response stack.
- A11 The Abyss gives +500 ATK to every Dark monster on the field, both sides ("all Dark Monsters"). Its free Tribute Summon is once per turn, Level 5+ Dark only, and appears in the first tribute's cell.
- A12 Dragon's Roost's bridge summon adds nothing, because rule 11.3 already lets any monster be summoned to a held bridge. Only its +500 HP matters. Probably needs a new effect.
- A13 Mark of Calamity lasts for the rest of the duel (the card gives no duration).
- A14 Gliding Stab hits every enemy in the rectangle between Dietrich and the target at the start of your next turn.
- A15 The Pursuer's quarry is chosen with the summon; if none is chosen the engine picks the enemy with the highest ATK.
- A16 Jolly Cooperation: the summoned Hero is checked at your End Phase; it is destroyed if the targeted enemy was destroyed.

## Not built yet
- Elaith of the Darkmoon, Teleport (moves during the opponent's turn) and Silver Pendant (redirects an enemy effect): both need a response window in the opponent's turn.
- Black Dragon of Calamity, Dark Fire Breath removing field spells from cells: field spells are not per-cell in the rules.
- The Great Swamp and Lamia's swamp cells: the Infection after 2 turns in swamp. The -1 Speed works.
- A17 Equip-granted abilities (Great Heal, Wrath of the Gods) are used "anytime" in Battle Phase and do not spend the wearer's battle action.
- RULE CHANGE 3.3 (Minh, 2026-12-20): a deck may hold at most 3 Boss monsters (was 5). Archetype decks Warrior and Goodstuff trimmed to 3 Bosses.
- A18 An Infested Spider created by Chaos Witch Lamia cannot act on the turn it appears (fixes an endless spider loop found after the Boss cap).

## Rule change: Ancient HP (approved by Minh 2026-12-21)
- Ancients start at 12,000 HP (was 20,000). Last Stand triggers at 3,000 (a quarter of starting HP). Cuts the median game on the positional bot from 45 to 35 player-turns and deck-outs from 28% to 19%.
- Fix 4 (first player skips turn-1 draw) was tried and undone at Minh's request: the first player draws as in the original rules.

## Rule change: trap slot (Minh's UI brief, 2026-12-22) — update the rulebook
- **Replaces 4.4, changes 3.1.** A deck is 40 cards with no Trap cards, plus a separate slot of exactly 3 Trap cards (43 in all).
- The 40 is shuffled and drawn as before (35 left after the opening hand). The 3 traps are never drawn and never enter the hand.
- At setup each player places their 3 traps, one at a time, on cells of their own half. R3 still applies (bridge / next-to-lava traps). The old "set a trap from hand in a Main Phase" action is gone.
- Validation rejects a Trap inside the 40, a non-Trap in the slot, and a slot with other than 3 cards. Copy limits count the slot too (3 copies of one Common trap is legal).
- Existing decks were converted by `fromLegacy` (engine/deck.ts): up to 3 of their traps form the slot (padded with copies of their own traps, or Ambush when they had none), and the 40 is refilled with extra copies of their own Commons.
- Balance: every duel now starts with 3 armed traps at no deck cost. Treat traps as a changed class in the next balance pass.

## Playtest round 2 (Minh's list, 2026-12-25) — update the rulebook and card list
- **Skyrender, Dive Bomb** has Range 3 (it had none), counted from where Skyrender stands when it dives. It lands on the free cell next to the target nearest to it.
- **Collapsed Span** (new wording in cards/balance.ts TEXT_PATCH): the whole Bridge collapses. Every enemy on foot on it is thrown to the nearest free cell on its own side, and all 4 cells are closed until the end of the trap owner's second turn, so the enemy loses one full turn on that Bridge. Only one per Bridge. Airborne, trap-immune and Hold the Bridge monsters are not thrown.
- **Core Crystal** can be destroyed. Its own name contains "Crystal", so it used to protect itself. The client now has the button to flip it on your own turn (R4).
- **Reach** (melee can hit airborne) added to Dragon Slayer Dietrich, Crystal Dragon Malix, Gaping Dragon, Svarog, Solice Sunbringer and Paladin Rolan (ANTI_AIR in cards/balance.ts).
- Area and line damage hits airborne monsters. This was already true for every card; tests now hold it for all of them.
- **7.5 field cap**: 10 monsters a side, tokens and Special Summons now included. Dragon Egg and Core Crystal do not count. A Special Summon with no room does nothing.
- **Besieged** (new, 7.1): while an enemy stands on your summon row, you may also summon on your second row.
- Balance patch 10b: Small, Giant and Plague Rat and Brood Mother x1.85 (was x2.0), Skeleton Dog x1.7 / x1.8 (was x2.0), Pack Instinct 350 per neighbour (was 500).

## Tested, not adopted: a limit on Elites per deck (2026-12-25)

Minh asked for a test (`sim/elitecap.ts`, 30 duels per matchup). Decks over the limit swapped their extra Elites for the best Commons.
Goodstuff's win rate goes up, not down, because the best Commons beat the Elites they replace:

| Bot | No limit | 8 Elites | 6 | 4 |
|---|---|---|---|---|
| Greedy | 69% | 78% | 84% | 86% |
| Positional | 76% | 86% | 87% | 93% |

A joint limit on Elite + Hero + Boss (12 or 8) gave 83% and 84% on greedy.
`sim/ablate.ts` (greedy, base 66%): replacing Goodstuff's four main Commons with ordinary ones drops it to 31%; its Elites, to 50%.
No rule or card was changed.

## Tested, not adopted: a limit on monster types per deck (2026-12-25)

Rule tried: pick N types (or attributes); every monster must have at least one. `sim/typecap.ts` searches for the strongest pile that still fits.

| Limit | Best pile found (greedy, 144 duels) |
|---|---|
| none | 98% |
| 1 / 2 / 3 types | 93 / 99 / 97% |
| 1 / 2 / 3 attributes | 94 / 99 / 99% |

Positional, 90 duels each: no limit 100%, 2 types 98%. Fire and Flying lose 16 and 12 cards at 2 types.
**Finding:** the no-limit pile is 5 each of Carrion Swarm, Brood Mother, Giant Rat, Serpent Priest and Leviathan Spawn, which patches 1-10 buffed to 1.55-2.0x.
**Tried in a scratch copy, waiting for Minh:** cap each Common's ATK + HP by Level (L1 2000, L2 3200, L3 3800, L4 4300, L5 4700).
Best pile: 78% greedy, 83% positional (90 duels). Adding a type limit on top changes little (74-76% greedy, 81% positional).
Side effect (greedy, 126 duels per deck): Fire 33%, Undead 33%, Demons 30%, Priests 37%, Goodstuff 80%, so those themes need help afterwards.
