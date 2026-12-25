import { it, expect } from "vitest";
import { started, place, C } from "./helpers";
import {
  placeUnit,
  effectsOf,
  atkOf,
  runAbility,
  endPhaseUpkeep,
  speedOf,
} from "../engine/interp";
it("Holy Slam grows after hitting, once per damaged enemy and never for immune targets", () => {
  const s = started(),
    a = place(s, "executioner-johann", 0, C(2, 5));
  const units = [1, 2, 3].map((c) =>
    place(s, "crow", 1, C(c, 6), { hp: 10000, maxHp: 10000 }),
  );
  units[0].statuses.push({ k: "immune", owner: 1, left: 1 });
  const n = atkOf(s, a);
  runAbility(
    s,
    effectsOf(a.cardId).abilities[0],
    { player: 0, self: a },
    [],
    a.uid,
  );
  expect(units.map((x) => x.hp)).toEqual([10000, 10000 - n, 10000 - n]);
  expect(atkOf(s, a)).toBe(n + 400);
});
it("City of the Gods heals once for a Light special summon", () => {
  const s = started(),
    u = place(s, "crow", 0, C(2, 5), { hp: 1, maxHp: 2000 });
  s.players[0].field = { cardId: "city-of-the-gods", owner: 0, uid: "city" };
  placeUnit(s, { cardId: "paladin-rolan", owner: 0, uid: "p" }, 0, C(2, 6), []);
  expect(u.hp).toBe(601);
});
it("fires summon hooks once for special arrivals", () => {
  const s = started();
  s.players[0].deck = [1, 2].map((i) => ({
    uid: "l" + i,
    cardId: "skull-lantern",
    owner: 0 as const,
  }));
  placeUnit(s, { cardId: "necromancer", owner: 0, uid: "n" }, 0, C(2, 6), []);
  expect(s.players[0].deck).toHaveLength(1);
  const g = placeUnit(
    s,
    { cardId: "stone-guardian", owner: 0, uid: "g" },
    0,
    C(3, 6),
    [],
  );
  expect(g?.statuses.map((x) => x.k)).toEqual(["dormant"]);
});
it("Vow suspends installed equipment and passive field healing then restores them", () => {
  const s = started(),
    p = s.players[0],
    a = place(s, "paladin-rolan", 0, C(2, 5), { hp: 1 });
  p.field = { uid: "f", owner: 0, cardId: "sanctified-ground" };
  p.spells = [
    {
      card: { uid: "b", owner: 0, cardId: "johns-boots" },
      host: a.uid,
      castTurn: 1,
    },
  ];
  runAbility(
    s,
    effectsOf("vow-of-silence").abilities[0],
    { player: 1 },
    [],
    "vow",
  );
  expect(speedOf(s, a)).toBe(a.speed);
  endPhaseUpkeep(s, 0, []);
  endPhaseUpkeep(s, 0, []);
  expect(a.hp).toBe(1);
  expect(speedOf(s, a)).toBe(a.speed + 1);
  endPhaseUpkeep(s, 0, []);
  expect(a.hp).toBe(301);
});
import { hitUnit, clearExposure, runVerbs } from "../engine/interp";
it.each(["patch", "field"])(
  "%s swamp slows once, resets on exit, infects on third creator end",
  (kind) => {
    const s = started(),
      u = place(s, "undead-soldier", 1, C(1, 6), { maxHp: 10000, hp: 10000 });
    if (kind === "field")
      s.players[0].field = { cardId: "the-great-swamp", owner: 0, uid: "w" };
    else s.terrain["1-6"] = { owner: 0, left: 99, make: "swamp" };
    const bird = place(s, "crystal-winged-beast", 1, C(1, 7));
    expect(speedOf(s, bird)).toBe(bird.speed);
    expect(speedOf(s, u)).toBe(u.speed - 1);
    endPhaseUpkeep(s, 0, []);
    endPhaseUpkeep(s, 0, []);
    u.pos = C(1, 8);
    clearExposure(s, u);
    expect(speedOf(s, u)).toBe(u.speed);
    u.pos = C(1, 6);
    endPhaseUpkeep(s, 0, []);
    endPhaseUpkeep(s, 1, []);
    endPhaseUpkeep(s, 0, []);
    expect(u.hp).toBe(10000);
    endPhaseUpkeep(s, 0, []);
    endPhaseUpkeep(s, 0, []);
    expect(u.hp).toBe(8000);
    expect(u.statuses.filter((x) => x.k === "infection")).toHaveLength(1);
  },
);
it("Crystal Cave blocks incoming spell damage including area hits", () => {
  const s = started(),
    u = place(s, "crystal-knight", 0, C(1, 6));
  s.players[0].field = { cardId: "crystal-cave", uid: "f", owner: 0 };
  expect(
    hitUnit(s, u, { by: 1, tags: ["spell", "fire"], amount: 500 }, []),
  ).toBe(0);
  expect(hitUnit(s, u, { by: 1, tags: ["attack"], amount: 500 }, [])).toBe(500);
});
it("Strong Magic Shield blocks a hostile pin and delayed destruction", () => {
  const s = started(),
    u = place(s, "undead-soldier", 0, C(1, 6));
  s.players[0].spells.push({
    card: { cardId: "strong-magic-shield", owner: 0, uid: "shield" },
    host: u.uid,
    castTurn: 1,
  });
  runVerbs(
    s,
    [
      { v: "restrict", status: "pinned", turns: 1, to: "target" },
      { v: "destroy", to: "target" },
    ],
    { player: 1, target: u },
    [],
    "enemy",
  );
  expect(u.statuses).toHaveLength(0);
  expect(s.units).toContain(u);
});
it("Smelter Golem also reforges on temporary lava", () => {
  const s = started(),
    u = place(s, "smelter-golem", 1, C(1, 6), { hp: 1 });
  s.terrain["1-6"] = { owner: 0, left: 2, make: "lava" };
  endPhaseUpkeep(s, 0, []);
  expect(u.hp).toBe(501);
});
