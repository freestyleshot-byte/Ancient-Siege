# First collection · review candidate

Base 662070cbfdb05ba6e9b8545abff1982f312db7a2. Source snapshot is the Phase 1 PR head, recorded in its body. No changes to printed cards, rules, approved rates or main.

## Decisions for Minh

- Review the [three proposed lists](../../cards/basic.ts). Each contains 29 no-effect Commons, six Common spells, three Common traps, and five unique rare monsters. No keyword additions or new cards. Repeated vanilla units control variance. The shared core can make early turns similar. The old three decks and the archetypes are free practice.
- Bastion uses Malix for line attacks, Merlin and John for spell/defensive play, Crystal Golem and Stone Guardian as slow blockers. Legion uses Nyx to raise fallen units, Sabrina and Thornar to punish direct fights, Darkwraith and Undead Dragon for attrition. Wilds uses Gaping Dragon for melee pressure, Hunter and Rolan for sustain and anti-Undead play, Taurus and Asylum Demon as front-line bodies. These are teaching candidates, not a verified weakest-card ranking. Nyx and Malix in particular need user testing. High-complexity response windows and the old Goodstuff pile stay out.
- Suggest **Embers** for the crafting currency. The UI keeps the explicit label Crafting shards pending approval. Talent Shards stay inside the duel.
- Trial controls for review: three signups per IP per rolling-from-first 24-hour window, two paid finishes per pair per Vietnam day, three summon/cast/unit actions per side, no surrender, timeout or lost connection. All checks run on server. This reduces farming, cannot prove separate identities and can penalize households. Check false positives before public launch.

## Reproduction

Run `node --import tsx econ/progress.ts` with Node 24. 300 seeded accounts per scenario, 100 per list in rotation. Seed 7919 × index (1–300). All ten targets use [archetypes](../../sim/archetypes.ts) including traps. Median calendar day starting at day 1. First Elite/Hero/Boss means first **drop**, even a duplicate, excluding starting cards. Deck means first affordable complete target. Full means all legal playsets of 137 collectibles. Each milestone independently saves all crafting currency until its threshold. Spending earlier can delay completion.

|Packs/day|Elite|Hero|Boss|First archetype|Full playsets|
|---:|---:|---:|---:|---:|---:|
|1|1|11|24|76|394|
|3|1|4|8|26|132|
|10|1|2|3|8|40|

Live packs always contain four Commons and one Elite/Hero/Boss at 91/6/3 with approved weights. Trial only: upgrade slot four to Elite at Easy 0%, Normal 3%, Hard 6%, PvP 10%. Expected non-Common cards per pack rise from 1.00 to 1.03/1.06/1.10. Those are tier odds, including Elite spells. Median packs to deck/full were 76/394, 74/392, 73/390 and 72/387. Hero and Boss odds unchanged. The one-pack player waits over two months for a first archetype. Test a targeted crafting tutorial before increasing global rates. No experimental odds are enabled.

## Comparison runs

Old starters, same executable and lists as [baseline](baseline.md): `node --import tsx sim/startcheck.ts 32 positional`, k=0..63, 192 games. Holy Vanguard 57.0%, Grave Legion 45.3%, Dragonfire 47.7%, mean 45.7 turns, 44 deck-outs. Positional is not Hard.

Basic tuning uses sim/matrix.ts, seats reversed each pair, seeds 100000 + 7919i, zero-based i in loop order, every sixth round Hard, others Normal. To repeat on current candidates in a fresh results directory run `mkdir -p results && node --import tsx sim/matrix.ts 0 1 release`. Historical variants below are relative to cards/basic.ts. Percentages in order Bastion / Legion / Wilds.

- Initial build: replace the shared three Young Drakes and two Bloatheads plus one focus with two Young Drakes and four copies of Crystal Knight / Bloathead / Bog Shambler. Last spell pair Crystalized Weapon / Call of the Haunted / Swarm. 1,500 Normal games 41.1 / 72.0 / 36.9 and 300 Hard games 35.5 / 79.0 / 35.5. Rejected.
- Second build: focus Crystal Knight / Bloathead / Bog Shambler, spell Crystalized Weapon / Spear Drill / Crystalized Weapon. First 48 rounds, 240 Normal games 43.8 / 60.0 / 46.2, 48 Hard games 46.9 / 50.0 / 53.1. Moved a stronger Common to Bastion and then Wilds without changing any stats. Final matrix belongs in Phase 2.

## Browser checks

With Python Playwright, set CHROME to Chromium. Start DB_PATH=:memory: node --import tsx server/main.ts, run python scripts/smoke.py bot and python scripts/smoke.py pvp on fresh servers. During development a loss by Ancient destruction paid one pack and a two-context deck-out paid three and one. Both users opened a pack and saved a legal deck. The second context emulates 844×390 touch. No physical phone, real internet connection, public deployment or TLS endpoint was tested. This script intentionally plays basic summons and passes. It is not evidence of competitive play.
