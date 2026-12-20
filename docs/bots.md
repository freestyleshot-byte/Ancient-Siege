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
