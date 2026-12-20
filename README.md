# Ancient Siege

Grid tactics and collectible cards. Browser game, phone first.

## Layout

| Folder | What |
| --- | --- |
| `engine/` | Rules engine. Pure functions: `apply(state, action) -> { state, events }`. No DOM, no timers, no `Math.random`. |
| `cards/` | Card data (`cards.json`, generated from the Card List spreadsheet by `scripts/import_cards.py`). |
| `sim/` | Headless duel runner and the simple harness bot. |
| `tests/` | Vitest suite, runs with no browser. |

## Commands

```
npm install
npm test            # rules tests + 30 full headless duels with replay checks
npm run typecheck
npm run duel -- 200 # play 200 headless duels and print a summary
```

## Status

Steps 1a (engine core) and 1b (all 137 cards as data, effect interpreter, spells, traps, abilities) done. 191 tests, including a full duel built around every card. See docs/rulings.md for every assumption and the few effects not built yet.
movement, flying, combat, retaliation, Ancient attacks, Last stand, Talent and shards,
hand limit, deck-out, seeded replay, hidden-info view. Card effects, spells and
trap effects come in step 1b.

## Assumptions made in 1a (to confirm)

- A1. "Turn number" in rule 6.1 counts each player's own turns, so the second player's first turn is 2 + 1 = 3 Energy.
- A2. Retaliation is a melee hit, so a melee defender only retaliates against an airborne attacker if it has Reach.
- A3. A monster that triggers a trap stops on the trap cell. Trap effects themselves come with the card data.
- A4. Both players can see whether each of the opponent's trap cells holds a set card, but not which card or which coordinate.
