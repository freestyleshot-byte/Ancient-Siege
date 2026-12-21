// IMAGE SLOTS. Each slot is one picture the UI can show. `src` is null until the Gemini art is in;
// the UI then falls back to plain shapes and text. Sizes are the pixel size to deliver (2x for phones).
import iconFlying from './img/icon-flying.png';
import iconMelee from './img/icon-melee.png';
import iconRanged from './img/icon-ranged.png';
import tPlain from './img/tile-plain.jpg';
import tHome from './img/tile-home.jpg';
import tBridge from './img/tile-bridge.jpg';
import tLava from './img/tile-lava.jpg';
import tSwamp from './img/tile-swamp.jpg';
import aHoly from './img/ancient-holy.png';
import aDark from './img/ancient-dark.png';
import fCommon from './img/frame-common.webp';
import fElite from './img/frame-elite.webp';
import fHero from './img/frame-hero.webp';
import fBoss from './img/frame-boss.webp';
import fSpell from './img/frame-spell.webp';
import fTrap from './img/frame-trap.webp';
import cBack from './img/card-back.webp';
import bgMenu from './img/bg-menu.jpg';

export interface Slot { src: string | null; size: string; use: string }

export const ASSETS: Record<string, Slot> = {
  'bg/menu':        { src: bgMenu, size: '1170x2532', use: 'Title / deck select screen background' },
  'bg/board':       { src: null, size: '1170x2532', use: 'Behind the 5x18 board during a duel' },
  'tile/plain':     { src: tPlain, size: '256x128', use: 'Normal playfield cell' },
  'tile/home':      { src: tHome, size: '256x128', use: 'Home rows (behind each Ancient)' },
  'tile/bridge':    { src: tBridge, size: '256x128', use: 'Bridge cell, columns 1/3/5 in the middle' },
  'tile/lava':      { src: tLava, size: '256x128', use: 'Lava cell' },
  'tile/swamp':     { src: tSwamp, size: '256x128', use: 'Swamp cell (made by effects)' },
  'ancient/holy':   { src: aHoly, size: '512x512', use: 'Holy Ancient on the board' },
  'ancient/dark':   { src: aDark, size: '512x512', use: 'Dark Ancient on the board' },
  'frame/common':   { src: fCommon, size: '600x840', use: 'Card frame, Common' },
  'frame/elite':    { src: fElite, size: '600x840', use: 'Card frame, Elite' },
  'frame/hero':     { src: fHero, size: '600x840', use: 'Card frame, Hero' },
  'frame/boss':     { src: fBoss, size: '600x840', use: 'Card frame, Boss' },
  'frame/spell':    { src: fSpell, size: '600x840', use: 'Card frame, Spell' },
  'frame/trap':     { src: fTrap, size: '600x840', use: 'Card frame, Trap' },
  'card/back':      { src: cBack, size: '600x840', use: 'Card back (opponent hand, deck)' },
  'icon/atk':       { src: null, size: '96x96', use: 'Attack stat icon' },
  'icon/hp':        { src: null, size: '96x96', use: 'HP stat icon' },
  'icon/speed':     { src: null, size: '96x96', use: 'Speed stat icon' },
  'icon/energy':    { src: null, size: '96x96', use: 'Energy icon' },
  'icon/trap':      { src: null, size: '96x96', use: 'Armed trap marker' },
  'icon/flying':    { src: iconFlying, size: '96x96', use: 'Airborne marker (Gemini, 2026-12-20)' },
  'icon/melee':     { src: iconMelee, size: '96x96', use: 'Melee attacker marker (Gemini, 2026-12-20)' },
  'icon/ranged':    { src: iconRanged, size: '96x96', use: 'Ranged attacker marker (Gemini, 2026-12-20)' },
  // Per-card art: 'art/<card-id>' 512x512, one per card in cards/cards.json. Added as Gemini delivers them.
};
// Every file in img/art/ named <card-id>.webp becomes slot art/<card-id> (step 4, Gemini card art).
const ART = import.meta.glob('./img/art/*.webp', { eager: true, import: 'default' }) as Record<string, string>;
for (const [path, src] of Object.entries(ART)) {
  const id = path.split('/').pop()!.replace('.webp', '');
  ASSETS['art/' + id] = { src, size: '512x512', use: 'Card art (Gemini)' };
}

export const asset = (k: string) => ASSETS[k]?.src ?? null;
