import { it, expect } from "vitest";
import { started, place, C } from "./helpers";
import { apply } from "../engine/game";
import { hitUnit, destroyUnit, fire, runVerbs, atkOf } from "../engine/interp";
it("spends a Crystalized Weapon even when attacking an Ancient", () => {
  const s = started(),
    p = s.active;
  s.phase = "battle";
  const u = place(s, "undead-soldier", p, C(3, p ? 4 : 15));
  s.players[p].spells.push({
    card: { cardId: "crystalized-weapon", uid: "cw", owner: p },
    castTurn: s.turn,
    host: u.uid,
  });
  const r = apply(s, {
    type: "act",
    player: p,
    unit: u.uid,
    attack: { ancient: p ? 0 : 1 },
  }).state;
  expect(r.players[p].spells).toHaveLength(0);
  expect(
    r.units
      .find((x) => x.uid === u.uid)
      ?.statuses.some((x) => x.k === "noAttack"),
  ).toBe(true);
});
it.each(["darkwraith", "four-ministers"])(
  "%s only steals Talent on a battle kill",
  (id) => {
    for (const battle of [true, false]) {
      const s = started(),
        a = place(s, id, 0, C(1, 5)),
        d = place(s, "john-the-rock", 1, C(1, 6));
      hitUnit(
        s,
        d,
        {
          by: 0,
          src: a,
          tags: battle ? ["attack"] : ["effect"],
          amount: 99999,
          isAttack: battle,
        },
        [],
      );
      expect(s.players[0].talent).toBe(battle ? 2 : 1);
    }
  },
);
it("Mimic graveyard transfer needs a battle kill", () => {
  for (const battle of [true, false]) {
    const s = started(),
      a = place(s, "crow", 0, C(1, 5)),
      d = place(s, "mimic", 1, C(1, 6), {
        hp: 1,
        token: true,
        tokenOf: { name: "Mimic", atk: 2000, hp: 2800, speed: 4 },
      });
    s.players[1].graveyard = [{ uid: "loot", owner: 1, cardId: "crow" }];
    hitUnit(
      s,
      d,
      {
        by: 0,
        src: a,
        tags: battle ? ["attack"] : ["effect"],
        amount: 99999,
        isAttack: battle,
      },
      [],
    );
    expect(s.players[0].hand.some((c) => c.uid === "loot")).toBe(battle);
  }
});
it("Hatchling skips more recent non-battle deaths", () => {
  const s = started(),
    a = place(s, "young-drake", 0, C(1, 5));
  hitUnit(s, a, { by: 1, tags: ["attack"], amount: 99999, isAttack: true }, []);
  destroyUnit(s, place(s, "young-drake", 0, C(1, 6)), 1, []);
  destroyUnit(s, place(s, "wyrmling", 0, C(1, 7)), 1, []);
  expect(s.players[0].hand.some((c) => c.uid === a.uid)).toBe(true);
});
it("the Small Rat token inherits Infection 10", () => {
  const s = started(),
    a = place(s, "giant-rat", 0, C(1, 5)),
    d = place(s, "crow", 1, C(1, 6));
  destroyUnit(s, a, 1, []);
  const rat = s.units.find((x) => x.tokenOf?.name === "Small Rat")!;
  fire(s, "hitUnit", rat, { player: 0, self: rat, target: d }, []);
  expect(d.statuses.find((x) => x.k === "infection")?.n).toBe(10);
});
it("friendly damage does not wake a Stone Guardian", () => {
  const s = started(),
    u = place(s, "stone-guardian", 0, C(1, 5), {
      statuses: [{ k: "dormant", owner: 0, left: 99 }],
    });
  for (const by of [0, 1] as const) {
    hitUnit(s, u, { by, tags: ["effect"], amount: 1 }, []);
    expect(u.statuses.some((x) => x.k === "dormant")).toBe(by === 0);
  }
});
it.each(["ghost", "banshee"])("%s immunity blocks direct destruction", (id) => {
  const s = started(),
    u = place(s, id, 1, C(1, 5), {
      statuses: [{ k: "immune", owner: 1, left: 1 }],
    });
  runVerbs(
    s,
    [{ v: "destroy", to: "target" }],
    { player: 0, target: u },
    [],
    "test",
  );
  expect(s.units).toContain(u);
});
it("Castle excludes bridges and lava", () => {
  const s = started(),
    u = place(s, "undead-soldier", 0, C(1, 5));
  s.players[0].field = { uid: "castle", owner: 0, cardId: "castle" };
  expect(atkOf(s, u)).toBe(u.atk + 200);
  for (const c of [1, 2]) {
    u.pos = C(c, 9);
    expect(atkOf(s, u)).toBe(u.atk);
  }
});
