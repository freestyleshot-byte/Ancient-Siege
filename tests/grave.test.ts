import { it, expect } from "vitest";
import { place, started, C } from "./helpers";
import { apply } from "../engine/game";
import { legalActions } from "../engine/legal";
it("Arcane Knowledge only takes the chosen opposing graveyard spell once", () => {
  const s = started(),
    p = s.active,
    q = p ? 0 : 1;
  const hero = place(s, "grandmaster-merlin", p, C(2, 6), { talent: true });
  const opp = s.players[q];
  opp.graveyard = ["johns-boots", "spear-drill", "crow"].map((cardId) => ({
    owner: q,
    uid: cardId,
    cardId,
  }));
  const action = {
    type: "use" as const,
    unit: hero.uid,
    player: p,
    ability: "Arcane Knowledge",
  };
  expect(
    legalActions(s).filter(
      (a) => a.type === "use" && a.ability === "Arcane Knowledge",
    ),
  ).toHaveLength(2);
  expect(() => apply(s, { ...action, aim: { card: "crow" } })).toThrow(
    /Graveyard/,
  );
  const r = apply(s, { ...action, aim: { card: "johns-boots" } }).state;
  expect(r.players[p].hand.at(-1)).toMatchObject({
    owner: p,
    cardId: "johns-boots",
  });
  expect(() => apply(r, { ...action, aim: { card: "spear-drill" } })).toThrow(
    /once/,
  );
});
it("Divine Blessing offers only fallen monsters with room to return", () => {
  const s = started(),
    p = s.active,
    ps = s.players[p];
  ps.hand = [{ uid: "bless", owner: p, cardId: "divine-blessing" }];
  ps.graveyard = ["crow", "spear-drill", "undead-soldier"].map((cardId) => ({
    cardId,
    owner: p,
    uid: cardId,
  }));
  const action = { type: "cast" as const, player: p, card: "bless" };
  expect(legalActions(s).filter((a) => a.type === "cast")).toHaveLength(2);
  expect(() => apply(s, { ...action, aim: { card: "spear-drill" } })).toThrow(
    /fallen/,
  );
  expect(
    apply(s, { ...action, aim: { card: "crow" } }).state.units[0].cardId,
  ).toBe("crow");
  for (let c = 1; c <= 5; c++) place(s, "crow", p, C(c, p ? 15 : 4));
  expect(() => apply(s, action)).toThrow(/room/);
});
