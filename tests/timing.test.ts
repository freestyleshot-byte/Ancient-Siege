import { it, expect } from "vitest";
import { started, place, C } from "./helpers";
import {
  hitUnit,
  destroyUnit,
  endPhaseUpkeep,
  startTurnUpkeep,
  runAbility,
  effectsOf,
} from "../engine/interp";
it("resolves Fog Spew only on the original eight cells, even after moving", () => {
  const s = started(),
    u = place(s, "basilisk", 0, C(3, 4));
  runAbility(
    s,
    effectsOf("basilisk").abilities[0],
    { player: 0, self: u },
    [],
    u.uid,
  );
  u.pos = C(5, 6);
  const center = place(s, "crow", 1, C(3, 4)),
    near = place(s, "crow", 1, C(2, 3)),
    far = place(s, "crow", 1, C(5, 5));
  endPhaseUpkeep(s, 0, []);
  expect(s.units).toContain(near);
  s.players[0].turnsTaken++;
  endPhaseUpkeep(s, 0, []);
  expect(s.units).not.toContain(near);
  expect(s.units).toEqual(expect.arrayContaining([center, far]));
});
it("Undertow responds only to a lethal melee attack", () => {
  for (const tag of ["melee", "ranged", "effect"] as const) {
    const s = started(),
      u = place(s, "drowned-deckhand", 0, C(3, 4)),
      a = place(s, "crow", 1, C(3, 5));
    hitUnit(
      s,
      u,
      { by: 1, src: a, amount: 50000, tags: [tag], isAttack: tag !== "effect" },
      [],
    );
    expect(a.pos.r).toBe(tag === "melee" ? 6 : 5);
  }
});
it("Guarded Treasure skips monsters and returns them to the deck", () => {
  const s = started(),
    p = s.players[1];
  p.hand = [];
  p.deck = ["crow", "johns-boots", "bloathead"].map((cardId) => ({
    owner: 1 as const,
    uid: cardId,
    cardId,
  }));
  destroyUnit(s, place(s, "titanium-demon", 0, C(3, 4)), 1, []);
  expect(p.hand.map((c) => c.cardId)).toEqual(["johns-boots"]);
  expect(p.deck.map((c) => c.cardId).sort()).toEqual(["bloathead", "crow"]);
});
it("keeps Sunlight through three healing starts despite its quick type", () => {
  const s = started(),
    u = place(s, "undead-soldier", 0, C(3, 4));
  u.hp = 1;
  s.players[0].spells = [
    {
      castTurn: s.turn,
      cell: u.pos,
      left: 3,
      card: { owner: 0, uid: "sun", cardId: "bountiful-sunlight" },
    },
  ];
  for (const hp of [101, 201, 301, 301]) {
    endPhaseUpkeep(s, 0, []);
    s.turn += 2;
    s.players[0].turnsTaken++;
    startTurnUpkeep(s, 0, []);
    expect(u.hp).toBe(hp);
  }
});
it("Another One needs two owner turns and a surviving source", () => {
  for (const alive of [true, false]) {
    const s = started(),
      u = place(s, "bell-gargoyle", 0, C(3, 4));
    for (let i = 0; i < 2; i++)
      hitUnit(s, u, { by: 1, amount: 1, tags: ["effect"] }, []);
    expect(s.later).toHaveLength(1);
    s.players[0].turnsTaken++;
    endPhaseUpkeep(s, 0, []);
    expect(s.units).toHaveLength(1);
    if (!alive) destroyUnit(s, u, 1, []);
    s.players[0].turnsTaken++;
    endPhaseUpkeep(s, 0, []);
    expect(s.units.filter((x) => x.token)).toHaveLength(alive ? 1 : 0);
  }
});
