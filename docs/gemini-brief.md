# Gemini art brief (UI and art direction)

Rule: every visual design element comes from Gemini. Claude wires the results into
web/theme/theme.css (colours, fonts) and web/theme/assets.ts (image slots).

## Style block (repeat at the top of every Gemini batch)
Dark-fantasy card duel game "Ancient Siege" for phones. Card illustrations: hand-painted
trading-card art in the style of the ORIGINAL 1999-2002 Duel Monsters era (painterly,
airbrushed, dramatic lighting, slightly muted colours, full-bleed creature in a scene) and
NOT the modern glossy digital style. Original designs only: no existing card frames, logos,
characters or text. On-board units: small pixel-art sprites (32x32 look, scaled up crisp),
readable at a glance, recognisably the same creature as its card art.
Readability first: a distinct aura per class (Common, Elite, Hero, Boss) and clear icons
for Flying, Melee and Ranged.

## Request 1: UI style guide (text answer)
Asks Gemini for exact values for every token in web/theme/theme.css plus two Google Fonts.
Sent 2026-12-20. Gemini's answer (applied to theme.css):
- Mood: weathered grimoire / carved obsidian war-table by torchlight; chrome recedes into charcoal
  and slate with brass hairlines; contrast reserved for game state.
- Fonts: Cinzel 600/800 (titles, card names), Barlow Condensed 500/700 (body, stats).
- Tokens: see web/theme/theme.css (copied verbatim).
- Auras: Common none (1px pewter shadow); Elite steady emerald under-glow + slow sparks;
  Hero pulsing gold halo + ember motes + gold rim-light; Boss spinning amethyst vortex +
  violet flame pixels, flares at turn start.
- Icons (9-10px pixel badges, sprite top-right): Flying = ivory outspread wings; Melee = bold
  diagonal iron sword with bronze crossguard; Ranged = curved bow with nocked arrow.

## Request 2+: image slots
One request per slot in web/theme/assets.ts, giving its size and use, style block first.
