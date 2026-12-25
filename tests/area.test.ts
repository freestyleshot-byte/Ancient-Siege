import { it, expect } from "vitest";
import { started, place, C } from "./helpers";
import { abilityBlock, castBlock } from "../engine/game";
import {
  endPhaseUpkeep,
  runAbility,
  effectsOf,
  runVerbs,
  atkOf,
  hitUnit,
  speedOf,
  startTurnUpkeep,
} from "../engine/interp";
it("Crystal Breath leaves a line behind even after the dragon moves", () => {
  const s = started(),
    u = place(s, "crystal-dragon-malix", 0, C(1, 5)),
    escaped = place(s, "crow", 1, C(2, 5), { hp: 99999 });
  runAbility(
    s,
    effectsOf(u.cardId).abilities[0],
    { player: 0, self: u, dir: C(1, 0) },
    [],
    u.uid,
  );
  u.pos = C(1, 6);
  escaped.pos = C(2, 6);
  const entered = place(s, "crow", 1, C(4, 5)),
    safe = place(s, "crow", 1, C(5, 5));
  s.turn++;
  endPhaseUpkeep(s, 1, []);
  expect(s.units).toEqual(expect.arrayContaining([escaped, safe]));
  expect(s.units).not.toContain(entered);
});
it("rejects fractional attack directions", () => {
  const s = started(),
    u = place(s, "crystal-dragon-malix", s.active, C(1, 5));
  s.phase = "battle";
  expect(
    abilityBlock(s, u, "Crystal Breath", { dir: C(0.5, 0) }, "active"),
  ).toMatch(/direction/);
});
it("Crystal Cave blocks targeting your own units without a Crystal", () => {
  const s = started(),
    p = s.active,
    u = place(s, "crow", p, C(1, 5));
  s.players[p].field = { owner: p, uid: "c", cardId: "crystal-cave" };
  const spell = { owner: p, uid: "a", cardId: "johns-boots" };
  s.players[p].hand.push(spell);
  expect(castBlock(s, p, spell, { unit: u.uid })).toMatch(/Crystal Cave/);
  place(s, "crystal-knight", p, C(2, 5));
  expect(castBlock(s, p, spell, { unit: u.uid })).toBeNull();
});
it("Gliding Stab includes the interior of the rectangle per A14", () => {
  const s = started(),
    u = place(s, "dragon-slayer-dietrich", 0, C(1, 5)),
    target = place(s, "crow", 1, C(3, 7)),
    inside = place(s, "crow", 1, C(2, 6));
  runAbility(
    s,
    effectsOf(u.cardId).abilities[0],
    { player: 0, self: u, target },
    [],
    u.uid,
  );
  s.players[0].turnsTaken++;
  startTurnUpkeep(s, 0, []);
  expect(s.units).not.toContain(inside);
});
it("applies the Lightning Spear bonus once on the replacement attack", () => {
  const s = started(),
    u = place(s, "paladin-rolan", 0, C(1, 5)),
    target = place(s, "young-drake", 1, C(2, 6), { hp: 9000 });
  s.players[0].spells.push({
    card: { cardId: "great-lightning-spear", owner: 0, uid: "s" },
    host: u.uid,
    castTurn: s.turn,
  });
  const damage = atkOf(s, u) + 1500;
  runVerbs(
    s,
    effectsOf("great-lightning-spear").abilities[0].do!,
    { player: 0, self: u, host: u, target },
    [],
    "s",
  );
  expect(target.hp).toBe(9000 - damage);
});
it("Crow Demon loses movement for two subsequent turns after a pin kill", () => {
  const s = started(),
    u = place(s, "crow-demon", 0, C(1, 5)),
    target = place(s, "john-the-rock", 1, C(2, 6), { hp: 1 });
  runAbility(
    s,
    effectsOf(u.cardId).abilities[0],
    { player: 0, self: u, target },
    [],
    u.uid,
  );
  endPhaseUpkeep(s, 0, []);
  for (const speed of [0, 0, u.speed]) {
    startTurnUpkeep(s, 0, []);
    expect(speedOf(s, u)).toBe(speed);
  }
});
it("copies the live Gargoyle attack and speed rather than printed constants", () => {
  const s = started(),
    u = place(s, "bell-gargoyle", 0, C(1, 5), { atk: 1100, speed: 2 });
  hitUnit(s, u, { amount: 1, by: 1, tags: ["effect"] }, []);
  s.players[0].turnsTaken += 2;
  endPhaseUpkeep(s, 0, []);
  expect(s.units.find((x) => x.token)).toMatchObject({ atk: 1100, speed: 2 });
});
