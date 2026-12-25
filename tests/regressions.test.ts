import { expect, it } from "vitest";
import { apply } from "../engine/game";
import { hitUnit } from "../engine/interp";
import { viewFor, decodeAction, publicEvents } from "../engine/view";
import { place, started, C } from "./helpers";

it("requires distinct Abyss tributes even if a caller supplies one ID twice", () => {
  const s = started();
  const p = s.active;
  const ps = s.players[p];
  ps.field = { uid: "f", cardId: "the-abyss", owner: p };
  ps.hand = [{ uid: "boss", owner: p, cardId: "gravelord-nyx" }];
  const u = place(s, "undead-soldier", p, C(3, 6));
  expect(() =>
    apply(s, {
      type: "summon",
      player: p,
      card: "boss",
      tributes: [u.uid, u.uid],
      at: u.pos,
    }),
  ).toThrow(/distinct/);
});
it("rejects duplicate discards instead of discarding another card", () => {
  const s = started(),
    p = s.active,
    ps = s.players[p];
  ps.hand.push(...ps.deck.splice(0, 9 - ps.hand.length));
  expect(() =>
    apply(s, {
      type: "endTurn",
      player: p,
      discard: [ps.hand[0].uid, ps.hand[0].uid],
    }),
  ).toThrow(/distinct/);
});
it("rejects a fractional trap coordinate", () => {
  const s = started();
  s.phase = "setup";
  s.players[0].traps.forEach((t) => (t.coord = null));
  expect(() =>
    apply(s, {
      type: "bindTraps",
      player: 0,
      cells: [C(1.5, 5), C(2, 5), C(3, 5)],
    }),
  ).toThrow();
});
it("a Pinwheel illusion falls to one damage", () => {
  const s = started();
  const u = place(s, "pinwheel", 0, C(1, 5), {
    hp: 300,
    token: true,
    tokenOf: { name: "Pinwheel illusion", atk: 0, hp: 300, speed: 3 },
  });
  hitUnit(s, u, { amount: 1, tags: ["magic"], by: 1 }, []);
  expect(s.units).toHaveLength(0);
});
it("exposes identical figures to opponent while preserving legal target selection", () => {
  const s = started();
  const a = place(s, "pinwheel", 1, C(1, 11));
  const b = place(s, "pinwheel", 1, C(2, 11), {
    token: true,
    tokenOf: { name: "Pinwheel illusion", atk: 0, hp: 300, speed: 3 },
    hp: 300,
  });
  const v = viewFor(s, 0);
  expect(v.units[0].uid).not.toBe(a.uid);
  expect(v.units[1].uid).not.toBe(b.uid);
  expect(v.units.map((u: any) => ({ ...u, pos: null, uid: null }))[0]).toEqual({
    ...v.units[1],
    pos: null,
    uid: null,
  });
  expect(viewFor(s, 1).units[1].token).toBe(true);
  const events = publicEvents(s, 0, [{ t: "specialSummon", unit: b.uid }]);
  expect(JSON.stringify(events)).not.toContain('"' + b.uid + '"');
  const act = {
    type: "act" as const,
    player: 0 as const,
    unit: "fighter",
    attack: { unit: v.units[1].uid },
  };
  expect(decodeAction(s, 0, act)).toMatchObject({ attack: { unit: b.uid } });
  expect(() =>
    decodeAction(s, 0, { ...act, attack: { unit: a.uid } }),
  ).toThrow();
});
it("Vigil reveals both sides only in adjacent cells and keeps traps armed", () => {
  const s = started();
  const bearer = place(s, "candle-bearer", 0, C(3, 9));
  for (const p of [0, 1] as const) {
    const t = s.players[p].traps[0];
    t.coord = C(2, 9 + p);
    t.card = { owner: p, uid: "trap" + p, cardId: "poison-sting" };
    expect(viewFor(s, p === 1 ? 0 : 1).players[p].traps[0].card.cardId).toBe(
      "poison-sting",
    );
    expect(t.revealed).toBe(false);
  }
  bearer.pos = C(5, 7);
  expect(viewFor(s, 1).players[0].traps[0].coord).toBeNull();
});
it("Skull Lantern only exposes a nearby armed trap to its wearer", () => {
  const s = started();
  const u = place(s, "undead-soldier", 0, C(2, 11));
  const t = s.players[1].traps[0];
  t.coord = C(2, 11);
  t.card = { owner: 1, uid: "trap", cardId: "ambush" };
  s.players[0].spells.push({
    card: { cardId: "skull-lantern", uid: "lamp", owner: 0 },
    host: u.uid,
    castTurn: 1,
  });
  expect(viewFor(s, 0).players[1].traps[0].card.cardId).toBe("ambush");
  s.players[0].spells = [];
  expect(viewFor(s, 0).players[1].traps[0].card).toBeNull();
});
import { legalActions } from "../engine/legal";
it("offers the stationary second Rage attack, never a third", () => {
  const s = started();
  s.phase = "battle";
  const p = s.active;
  const u = place(s, "hollow", p, C(3, 7), { acted: true, attacksMade: 1 });
  place(s, "bloathead", p === 1 ? 0 : 1, C(3, 8));
  const act = legalActions(s).find(
    (a) => a.type === "act" && a.unit === u.uid && a.attack,
  )!;
  expect(act).toBeDefined();
  const after = apply(s, act).state;
  expect(
    legalActions(after).some((a) => a.type === "act" && a.unit === u.uid),
  ).toBe(false);
});
it("enumerates Jolly Cooperation with a real hand Hero and enemy", () => {
  const s = started();
  s.phase = "battle";
  const p = s.active;
  place(s, "solice-sunbringer", p, C(3, 7), { talent: true });
  place(s, "bloathead", p === 1 ? 0 : 1, C(3, 8));
  s.players[p].hand.push({ uid: "support", cardId: "john-the-rock", owner: p });
  const a = legalActions(s).find(
    (x) => x.type === "act" && x.ability === "Jolly Cooperation",
  )!;
  expect(
    apply(s, a).state.units.some((x) => x.uid === "support" && x.talent),
  ).toBe(true);
});
it("offers Corruption once per turn after the cast turn", () => {
  const s = started(),
    p = s.active;
  s.players[p].spells.push({
    card: { cardId: "corruption", uid: "curse", owner: p },
    castTurn: s.turn,
    host: "ancient",
  });
  expect(legalActions(s).some((a) => a.type === "useSpell")).toBe(false);
  s.players[p].spells[0].castTurn--;
  s.players[p].graveyard.push({
    uid: "dead",
    cardId: "undead-soldier",
    owner: p,
  });
  const a = legalActions(s).find((a) => a.type === "useSpell")!;
  expect(
    legalActions(apply(s, a).state).some((a) => a.type === "useSpell"),
  ).toBe(false);
});
import { destroyUnit, endPhaseUpkeep, startTurnUpkeep } from "../engine/interp";
import { ANCIENT_HP } from "../engine/game";
it("offers Sustain at 5% of current maximum or discards the equip", () => {
  const s = started(),
    p = s.active;
  s.players[p].spells.push({
    card: { cardId: "corruption", uid: "curse", owner: p },
    castTurn: 0,
    host: "ancient",
  });
  startTurnUpkeep(s, p, []);
  const [pay, decline] = legalActions(s);
  expect(apply(s, pay).state.players[p].ancientHp).toBe(ANCIENT_HP * 0.95);
  expect(apply(s, decline).state.players[p].spells).toHaveLength(0);
});
it("Bell draws once per player-turn and only when behind", () => {
  const s = started(),
    p = s.active,
    ps = s.players[p];
  ps.spells.push({
    card: { cardId: "bell-of-awakening", uid: "bell", owner: p },
    castTurn: 0,
  });
  const size = ps.hand.length;
  const kill = () =>
    destroyUnit(s, place(s, "undead-soldier", p, C(1, 6)), null, []);
  kill();
  expect(ps.hand.length).toBe(size);
  ps.ancientHp -= 100;
  kill();
  kill();
  expect(ps.hand.length).toBe(size + 1);
  s.turn++;
  kill();
  expect(ps.hand.length).toBe(size + 2);
});
it("Sanctified Ground heals its own Priests during enemy End Phase", () => {
  const s = started();
  s.players[1].field = { cardId: "sanctified-ground", uid: "holy", owner: 1 };
  const u = place(s, "cleric-of-dawn", 1, C(2, 11), { hp: 100 });
  endPhaseUpkeep(s, 0, []);
  expect(u.hp).toBe(400);
});
it("Dragon Egg cannot bypass the two Boss cap", () => {
  const s = started(),
    p = s.active;
  const egg = place(s, "fledgling-wyvern", p, C(3, 5), {
    token: true,
    tokenOf: { name: "Dragon Egg", atk: 0, hp: 100, speed: 0, cannotAct: true },
  });
  place(s, "gravelord-nyx", p, C(1, 6));
  place(s, "knight-mordred", p, C(1, 7));
  s.players[p].hand = [
    { owner: p, cardId: "crystal-dragon-malix", uid: "dragon" },
  ];
  expect(() =>
    apply(s, {
      type: "summon",
      player: p,
      card: "dragon",
      at: egg.pos,
      tribute: egg.uid,
    }),
  ).toThrow(/Boss/);
});
it("returns a judged Talent before attached cards are cleaned up", () => {
  const s = started(),
    u = place(s, "john-the-rock", 0, C(2, 4), { talent: true });
  s.players[0].spells.push({
    card: { uid: "j", owner: 0, cardId: "hells-judgement" },
    host: u.uid,
    castTurn: 1,
  });
  destroyUnit(s, u, 1, []);
  expect(s.players.map((p) => p.talent)).toEqual([2, 1]);
});
it("does not spend a ground-triggered Net of Thorns", () => {
  const s = started(),
    p = s.active;
  s.phase = "battle";
  const u = place(s, "undead-soldier", p, C(1, 6));
  const owner = p === 0 ? 1 : 0;
  s.players[owner].traps[0] = {
    coord: C(1, 7),
    card: { uid: "n", cardId: "net-of-thorns", owner },
    revealed: false,
  };
  const r = apply(s, { type: "act", unit: u.uid, player: p, path: [C(1, 7)] });
  expect(r.state.players[owner].traps[0].card?.uid).toBe("n");
});
it("Toll stops on entry anywhere on that bridge and cancels an adjacent strike", () => {
  const s = started(),
    p = s.active;
  s.phase = "battle";
  const u = place(s, "undead-soldier", p, C(1, 7));
  const owner = p === 0 ? 1 : 0;
  const foe = place(s, "bloathead", owner, C(1, 9));
  s.players[owner].traps[0] = {
    coord: C(1, 10),
    card: { uid: "t", cardId: "toll-of-the-bridge", owner },
    revealed: false,
  };
  const r = apply(s, {
    type: "act",
    player: p,
    unit: u.uid,
    path: [C(1, 8)],
    attack: { unit: foe.uid },
  });
  expect(r.events.some((e) => e.t === "trap")).toBe(true);
  expect(r.events.some((e) => e.t === "attack")).toBe(false);
});
it("offers correct free Dragon and Abyss tribute cells", () => {
  const s = started(),
    p = s.active;
  const egg = place(s, "fledgling-wyvern", p, C(3, 5), {
    token: true,
    tokenOf: { name: "Dragon Egg", atk: 0, hp: 100, speed: 0, cannotAct: true },
  });
  place(s, "crow", p, C(1, 4));
  s.players[p].field = { owner: p, cardId: "the-abyss", uid: "abyss" };
  s.players[p].hand = [
    { uid: "m", owner: p, cardId: "crystal-dragon-malix" },
    { uid: "nyx", owner: p, cardId: "gravelord-nyx" },
  ];
  const choices = legalActions(s);
  expect(
    choices.some(
      (a) => a.type === "summon" && a.tribute === egg.uid && a.at.r === 5,
    ),
  ).toBe(true);
  expect(
    choices.some((a) => a.type === "summon" && a.tributes?.length === 2),
  ).toBe(true);
});
