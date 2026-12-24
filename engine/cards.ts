import raw from '../cards/cards.json';
import type { CardDef } from './types';
import { ANTI_AIR, STAT_MULT, ELITE_HERO_DEFAULT, TEXT_PATCH } from '../cards/balance';

const r100 = (n: number) => Math.round(n / 100) * 100;
// Rules tests check mechanics against printed stats: they set AS_PRINTED_STATS=1 to skip the balance patch.
const PRINTED = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.AS_PRINTED_STATS === '1';
/** Rule-text changes approved after the card list was printed: new wording, and Reach for the anti-air monsters. */
const patchText = (c: CardDef): CardDef => {
  const text = TEXT_PATCH[c.id] ?? c.text;
  return ANTI_AIR.includes(c.id) ? { ...c, reach: true, text: `${text.trimEnd()}\nReach (Passive): This Monster can make melee attacks against airborne Monsters.` } : text === c.text ? c : { ...c, text };
};
export const CARDS: CardDef[] = (raw as CardDef[]).map(patchText).map((c) => {
  if (PRINTED) return c;
  const m = STAT_MULT[c.id] ?? (c.kind === 'monster' && (c.cls === 'elite' || c.cls === 'hero') ? ELITE_HERO_DEFAULT : undefined);
  return m ? { ...c, atk: c.atk === undefined ? c.atk : r100(c.atk * (m.atk ?? 1)), hp: c.hp === undefined ? c.hp : r100(c.hp * (m.hp ?? 1)) } : c;
});
const byId = new Map(CARDS.map((c) => [c.id, c]));

export function card(id: string): CardDef {
  const c = byId.get(id);
  if (!c) throw new Error(`unknown card ${id}`);
  return c;
}

export const hasCard = (id: string) => byId.has(id);
