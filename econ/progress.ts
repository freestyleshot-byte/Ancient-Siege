import { basic } from '../cards/basic';
import { ARCHETYPE_DECKS } from '../sim/archetypes';
import { rand } from '../engine/rng';
import { COPY_LIMIT, POOL } from './economy';
import { pack, grant, tier, count, rule } from './packs';
const targets = Object.values(ARCHETYPE_DECKS).map((d) => Object.entries(count(d)));
const full = POOL.map((c) => [c.id, COPY_LIMIT[tier(c.id)]] as [string, number]);
for (const upgrade of [0, 0.03, 0.06, 0.1]) {
  const rows: number[][] = [];
  for (let seed = 1; seed <= 300; seed++) {
    const own = count(Object.values(basic)[(seed - 1) % 3]),
      h = { rng: seed * 7919 };
    const first: Record<string, number> = {};
    let funds = 0,
      missing = full.reduce((n, [id, m]) => n + (m - (own[id] ?? 0)) * rule.craftCost![tier(id)], 0);
    for (let i = 1; i <= 5000; i++) {
      for (const id of pack(() => rand(h), upgrade)) {
        const t = tier(id);
        first[t] ??= i;
        const extra = grant(own, id);
        if (extra) funds += extra;
        else missing -= rule.craftCost![t];
      }
      if (
        !first.deck &&
        targets.some((target) => {
          let price = 0;
          for (const [id, n] of target) {
            price += Math.max(0, n - (own[id] ?? 0)) * rule.craftCost![tier(id)];
            if (price > funds) return false;
          }
          return true;
        })
      )
        first.deck = i;
      if (missing <= funds) {
        rows.push([first.elite, first.hero, first.boss, first.deck, i]);
        break;
      }
    }
  }
  if (rows.length !== 300) throw Error('censored');
  for (const daily of [1, 3, 10])
    console.log(
      upgrade,
      daily,
      ...rows[0].map((_, i) => Math.ceil(rows.map((r) => r[i]).sort((a, b) => a - b)[149] / daily)),
    );
}
