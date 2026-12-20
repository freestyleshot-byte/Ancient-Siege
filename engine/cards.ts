import raw from '../cards/cards.json';
import type { CardDef } from './types';
import { STAT_MULT } from '../cards/balance';

const r100 = (n: number) => Math.round(n / 100) * 100;
export const CARDS: CardDef[] = (raw as CardDef[]).map((c) => {
  const m = STAT_MULT[c.id];
  return m ? { ...c, atk: c.atk === undefined ? c.atk : r100(c.atk * (m.atk ?? 1)), hp: c.hp === undefined ? c.hp : r100(c.hp * (m.hp ?? 1)) } : c;
});
const byId = new Map(CARDS.map((c) => [c.id, c]));

export function card(id: string): CardDef {
  const c = byId.get(id);
  if (!c) throw new Error(`unknown card ${id}`);
  return c;
}

export const hasCard = (id: string) => byId.has(id);
