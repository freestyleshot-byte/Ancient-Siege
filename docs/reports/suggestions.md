# First duel and retention review

## Current experience

The old first-run overlay covered the board with eight pages before the player made a move. Tips could stay disabled across sessions and the narrow layout hid them. Hover previews depended on the actual hidden state in practice and failed on numeric deck counts in online views. A generic defeat message gave no tactical next step. Card rules were detailed but rarely explained when to hold a card.

The candidate starts with an optional six-step scripted position using real engine actions. The full rules remain in Help. Open the card panel or the collection for use, pairings and counters. Hold a labeled control or badge for about half a second on touch. Normal attacks ask for confirmation with an estimate. A twelve-sample preview excludes hidden piles and traps and uses independent random states. Estimates can miss rare outcomes, death triggers and hidden defenses. The post-attack note shows actual events. Loss tips use final board proximity and reason, not a full causal replay.

## Usability checks for Minh

Give a new player the game without a verbal explanation. Record first wrong tap, time and where help was needed. Do not coach until after the task.

1. Start training, identify your Ancient, finish the crossing and describe what the trap interrupted. Check if the prepared board teaches enough about setting three traps in an ordinary duel.
2. In a fresh practice game, set all three traps, play a monster, find the Battle Phase and attack. Ask which damage number is yours and how to cancel. Check whether an extra confirmation disrupts experienced players.
3. Long-press a dim card and a status. Check portrait rotation, sideways scrolling and small targets on a real phone. Tap the tip toggle and confirm the next duel restores it.
4. Explain a defeat and change one play in a rematch. Check whether the player distinguishes lethal pressure from a deck-out.
5. Create an account, record the recovery code privately and select a basic deck. Ask the player to distinguish practice from paid-out duels and Talent Shards from crafting currency. Open a pack, save a legal edit and find it from another device.

Automated checks cannot establish human comprehension or physical phone ergonomics. The guided position preselects the correct moves, excludes deck building and does not award packs. Unsupported interactions and wording gaps in [the card audit](card-audit.md) remain relevant.

## Ranked ideas awaiting approval

None of these experiments is implemented. Use opt-in playtests and aggregate counts, with no identity or password data.

| Priority and idea | Problem and rationale | Example | Balance and economy | Effort and risk | Success measure |
|---|---|---|---|---|---|
| 1. Replay one mistake | A defeat feels arbitrary. Compare a single decision while hiding information not visible then. | Retry the move that left the center lane open. | Local unranked snapshot only, no rewards or effect on the completed match. | Medium. Replay could leak traps if unsanitized. | Share of losing beginners playing another duel within ten minutes and fewer repeated lane mistakes. |
| 2. Saved deck goals | Unlocks lack direction. A visible target connects packs to deck building. | Track missing cards for the Priests list and legal substitutions. | Same rates and costs. May concentrate adoption on a popular archetype. | Small. Avoid presenting a target as optimal. | First legal custom deck within a week and diversity of chosen goals. |
| 3. Bridge puzzles | Timing and positioning are hard to learn in a full match. A short constraint teaches a single interaction. | Cross against a visible Net without losing a flier. | Fixed practice positions, no packs or ladder effect. | Medium. Scripted puzzles can encourage memorization. | Unassisted completion on a second unfamiliar board. |
| 4. Friendly rematch with sides reversed | A single close game gives little evidence about a matchup. Paired games let friends adapt. | Invite the same opponent to switch seats after a deck-out. | Existing pair cap and server checks apply. Show when rewards are exhausted. | Medium. Repeated pair farming and first-player confusion. | Rematch completion, distinct opponents per week and pair-limit incidents. |
| 5. Community challenge deck | Veterans run out of goals. A rotating deterministic bot challenge gives them a common test. | Beat a published defensive lineup in the fewest turns. | Practice only with an equal loan deck, no paid entry or card rewards. | Large. Predictable seeds reward rote play and require moderation. | Repeat participation across weeks and number of distinct successful lines. |
