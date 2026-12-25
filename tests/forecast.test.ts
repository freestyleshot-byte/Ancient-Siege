import { it, expect } from "vitest";
import { started, place, C } from "./helpers";
import { forecast, loss } from "../web/forecast";
import { viewFor } from "../engine/view";
it("estimates damage without leaking a trap, deck or RNG and works on a PvP view", () => {
  const s = started(),
    p = s.active,
    q = p ? 0 : 1;
  s.phase = "battle";
  const u = place(s, "undead-soldier", p, C(1, 6)),
    v = place(s, "undead-soldier", q, C(1, 8), { hp: 9000 });
  const a = {
    type: "act" as const,
    player: p,
    unit: u.uid,
    path: [C(1, 7)],
    attack: { unit: v.uid },
  };
  const before = forecast(s, a);
  expect(before).toContain("Expected damage " + u.atk);
  expect(before).toContain("Return damage " + Math.floor(v.atk / 2));
  s.players[q].traps[0] = {
    card: { owner: q, cardId: "poison-sting", uid: "hidden" },
    coord: C(1, 7),
    revealed: false,
  };
  s.rng = 888;
  expect(forecast(s, a)).toBe(before);
  expect(forecast(viewFor(s, p), a)).toBe(before);
  expect(s.players[q].traps[0].card?.uid).toBe("hidden");
  expect(s.rng).toBe(888);
  s.winReason = "deck out";
  expect(loss(s, p)).toContain("deck counter");
});
import { CARDS } from "../engine/cards";
import { howToUse } from "../web/howto";
it("provides timing, synergy and counterplay for every record", () => {
  expect(CARDS).toHaveLength(139);
  for (const c of CARDS) {
    const tips = howToUse(c.id, { mine: true });
    expect(tips[0].length).toBeGreaterThan(10);
    expect(tips[1]).toContain("Try this");
    expect(tips[2]).toContain("Counterplay");
  }
});
