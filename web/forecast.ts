import { apply } from "../engine/game";
import { seesTrap } from "../engine/view";
import type { Action, GameEvent, GameState, PlayerId } from "../engine/types";

// The server sends counts for hidden piles. Never fabricate their identities.
export function visibleState(s: GameState, me: PlayerId) {
  const copy = structuredClone(s);
  for (const p of [0, 1] as PlayerId[]) {
    copy.players[p].deck = [];
    if (p !== me) {
      copy.players[p].hand = [];
      for (const t of copy.players[p].traps)
        if (!t.coord || !seesTrap(s, me, t.coord)) {
          t.card = null;
          t.coord = null;
        }
    }
  }
  copy.rng = 1;
  copy.seed = 1;
  return copy;
}
export function forecast(s: GameState, a: Action) {
  if (a.type !== "act" || !a.attack) return "";
  const target = a.attack;
  const view = visibleState(s, a.player);
  const hits: number[] = [],
    returns: number[] = [];
  try {
    for (let i = 1; i <= 12; i++) {
      view.rng = Math.imul(i, 2654435761) >>> 0;
      const { events } = apply(view, a);
      let out = 0,
        back = 0;
      for (const e of events) {
        if (e.t === "damage" && "unit" in target && e.unit === target.unit)
          out += Number(e.amount);
        if (
          e.t === "ancientDamage" &&
          "ancient" in target &&
          e.player === target.ancient
        )
          out += Number(e.amount);
        if (e.t === "damage" && e.unit === a.unit) back += Number(e.amount);
      }
      hits.push(out);
      returns.push(back);
    }
  } catch {
    return "No reliable estimate for this move. A trap or an effect can interrupt it.";
  }
  const avg = (v: number[]) =>
    Math.round(v.reduce((x, y) => x + y, 0) / v.length);
  const range = (v: number[]) =>
    Math.min(...v) === Math.max(...v)
      ? String(v[0])
      : "~" + avg(v) + " (" + Math.min(...v) + "–" + Math.max(...v) + ")";
  return (
    "Expected damage " +
    range(hits) +
    " · Return damage " +
    range(returns) +
    ". Hidden traps and chance can change the outcome."
  );
}
export function recap(events: GameEvent[]) {
  const i = events.findIndex((e) => e.t === "attack");
  if (i < 0) return events.some(e=>e.t==='trap')?'Trap triggered. Check your position and status before continuing.':'';
  const attacker=events[i].unit;
  const line: string[] = [];
  for (const e of events.slice(i + 1)) {
    if (e.t === "damage" || e.t === "ancientDamage")
      line.push(
        (e.t === "ancientDamage" ? "Ancient loses " : e.unit===attacker?"Attacker loses ":"Defender loses ") + e.amount + " HP",
      );
    if (e.t === "retaliate") line.push("Melee strike-back");
    if (e.t === "immune") line.push("Immune");
    if (e.t === "evaded") line.push("Evaded");
    if (e.t === "destroyed") line.push("Unit destroyed");
  }
  return line.join(" · ");
}
export function loss(s: GameState, p: PlayerId) {
  const reason = String(s.winReason).toLowerCase();
  if (reason.includes("deck"))
    return "You had no card left to draw. Watch the deck counter and push a held bridge before your final draw.";
  if (reason.includes("conced") || reason.includes("surrender"))
    return "You conceded. In practice, try one more defensive turn before leaving.";
  const enemy = s.units.filter((u) => u.owner !== p);
  const close = enemy.filter(
    (u) => Math.abs(u.pos.r - (p ? 16 : 3)) <= 3,
  ).length;
  return (
    "Your Ancient fell. " +
    (close
      ? close +
        " enemies were within three rows. Block that lane with a cheap defender before attacking."
      : "Check enemy range before moving your last defender away from the Ancient.")
  );
}
