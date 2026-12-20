import raw from '../cards/cards.json';
import type { CardDef } from './types';

export const CARDS: CardDef[] = raw as CardDef[];
const byId = new Map(CARDS.map((c) => [c.id, c]));

export function card(id: string): CardDef {
  const c = byId.get(id);
  if (!c) throw new Error(`unknown card ${id}`);
  return c;
}

export const hasCard = (id: string) => byId.has(id);
