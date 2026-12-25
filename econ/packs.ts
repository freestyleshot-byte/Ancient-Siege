import { card } from '../engine/cards';
import { COPY_LIMIT, POOL, RULES } from './economy';
export type Stock = Record<string, number>;
type Tier = keyof typeof COPY_LIMIT;
export const rule = RULES[1];
export const tier = (id: string) => card(id).cls as Tier;
export function count(ids: string[]) {
  const counts: Stock = {};
  for (const id of ids) counts[id] = (counts[id] ?? 0) + 1;
  return counts;
}
const pools = Object.fromEntries(
  Object.keys(COPY_LIMIT).map((t) => {
    let sum = 0;
    const entries = POOL.filter((c) => c.cls === t).map((c) => ({
      id: c.id,
      end: (sum += rule.weights!.get(c.id)!),
    }));
    return [t, { sum, entries }];
  }),
);
export function pack(random: () => number, upgrade = 0) {
  const slots = rule.slots(random);
  return slots.map((t, i) => {
    const { entries, sum } = pools[i === 3 && upgrade > 0 && random() < upgrade ? 'elite' : t];
    const x = random() * sum;
    return entries.find((e) => e.end > x)!.id;
  });
}
export function grant(stock: Stock, id: string) {
  const t = tier(id);
  if ((stock[id] ?? 0) >= COPY_LIMIT[t]) return rule.shardValue![t];
  stock[id] = (stock[id] ?? 0) + 1;
  return 0;
}
