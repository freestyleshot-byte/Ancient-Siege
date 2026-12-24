# Economy (approved by Minh 2026-12-21)

- P1 pack layout: 5 cards = 4 Common slots + 1 rare slot (Elite 91%, Hero 6%, Boss 3%).
- P2 drop weights: inside each class (and kind), weight runs 1.4 for the weakest card to 0.6 for the strongest (econ/economy.ts `proposedWeights`). Rank-based, so new cards in an update slot in without retuning.
- P3 duplicate protection: copies past the deck limit become Shards (Common 1, Elite 5, Hero 20, Boss 40); crafting costs Common 20, Elite 100, Hero 400, Boss 800.
- P4 rewards: win 3 packs, loss 1 pack, daily cap stays at 10 (P4's cut to 6 was declined).

Time to collection at the 10-pack cap (median of 100-200 simulated players, starting with one starter deck):
- 137 cards: every card seen 50 days, 20 cards left at day 16, full playsets 50 days.
- After a 40-card update (177 cards, same class mix): 70 days.

Per-card table: /mnt/project-files/ancient-siege-step3/drop-rates.csv (regenerate with `npx tsx econ/export.ts <dir>`).

## To build with rewards (Minh, 2026-12-25)
The bot you beat should change the drops: a stronger playstyle gives a better chance at better monsters. Levels are in docs/bots.md. Numbers to be proposed when the reward screen is built.
