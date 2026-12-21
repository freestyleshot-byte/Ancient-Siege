// Step 4: one art prompt per card, in batches of 10 with the style block repeated on top of each batch.
import { writeFileSync } from 'node:fs';
import raw from '../cards/cards.json' with { type: 'json' };
type C = { no: number; name: string; kind: string; cls: string; text: string; attribute?: string; types?: string[]; flying?: boolean; attack?: string; spellType?: string };
const cards = raw as C[];

const CARD_STYLE = `STYLE (card art): looks like an early-2000s printed trading-card monster illustration (1999-2002 era): intimidating and powerful, but not horror; fine for a young teen to see. Airbrushed gradients, thick dark outlines, slightly flat early-2000s print colours, light film grain. One subject cropped tight and filling the frame, in a fierce, threatening pose (mid-attack, mid-roar or looming), lit from below or behind with a rim light, over a swirling energy, smoke or dark void background. Menacing design: sharp armour, horns, claws, glowing eyes, strong stance. No skulls or exposed bone close-ups, no gore, no creepy or disturbing anatomy. 3-4 muted colours plus one glowing accent. No modern digital gloss, no anime cel shading, no cute posing, no text, no card frame, no border, no logos. Square 1:1. Make every card visually distinct from the others in the set: its own dominant colour scheme, its own setting (cave, battlefield, swamp, temple, sky, lava field, ruin...), its own camera angle and pose; avoid generic armoured figures with lightning. Original design only: do not copy or recreate any existing card art or character.`;
const SPRITE_STYLE = `STYLE (board sprite): 64x64 pixel-art sprite, limited 16-colour palette, 1-pixel dark outline, three-quarter top-down view, transparent background, readable at 48 px, same creature, colours and silhouette as its card art. No text, no aura, no ground shadow beyond 2 px.`;

const quote = (t: string) => (t.match(/["“']([^"”']{8,})["”']/)?.[1] ?? t.split('.')[0]).trim();
const subject = (c: C) => {
  if (c.kind === 'monster' || c.kind === 'ancient') {
    const bits = [c.types?.join(' / '), c.attribute && `${c.attribute} element`, c.flying && 'shown airborne', c.attack === 'ranged' && 'holding or casting its ranged attack'].filter(Boolean).join(', ');
    return `${c.name}: ${quote(c.text).replace(/\.+$/, '')}. ${bits}.`;
  }
  const effect = c.text.replace(/\s+/g, ' ').slice(0, 160);
  return `${c.name} (${c.spellType && c.spellType !== c.kind ? c.spellType + ' ' : ''}${c.kind}): a single striking scene or object that shows this effect: "${effect}". No people's faces in close-up.`;
};

let md = `# Ancient Siege: art prompt sheet (draft for Minh's review)\n\nOne card-art prompt and one board-sprite prompt per card (${cards.length} cards), in batches of 10. Paste a whole batch into Gemini: the style block at its top keeps the set consistent. Class auras and the Flying / Melee / Ranged icons are drawn by the game as overlays (already made by Gemini in step 1d), so they are NOT in these prompts.\n\nEdit anything here and send it back; nothing is generated until you approve.\n`;
for (let i = 0; i < cards.length; i += 10) {
  const batch = cards.slice(i, i + 10);
  md += `\n---\n\n## Batch ${i / 10 + 1}: cards ${batch[0].no}-${batch[batch.length - 1].no}\n\n${CARD_STYLE}\n\n${SPRITE_STYLE}\n\n`;
  for (const c of batch) {
    md += `### ${c.no}. ${c.name} (${c.cls} ${c.kind})\n- Card art: ${subject(c)}\n`;
    if (c.kind === 'monster' || c.kind === 'ancient') md += `- Sprite: ${c.name}, ${c.types?.join(' ') ?? ''}, ${c.flying ? 'wings spread, hovering' : 'standing ready'}, idle pose.\n`;
    md += '\n';
  }
}
writeFileSync(process.argv[2], md);
console.log(md.length, 'chars');
