// Fixes from Minh's second playtest list (2026-12-25).
import { describe, expect, it } from 'vitest';
import { EFFECTS } from '../cards/effects';
import { card } from '../engine/cards';
import { apply, createGame, summonCells, trapSetBlock } from '../engine/game';
import { FIELD_CAP, fieldCount, placeUnit, runVerbs } from '../engine/interp';
import { defaultTrapCells, legalActions } from '../engine/legal';
import type { Verb } from '../engine/effects';
import { battleFor, C, hp, place, run, started, VANILLA } from './helpers';

const uidOf = (s: { units: { uid: string }[] }, id: string) => s.units.find((u) => u.uid === id);

describe('Dive Bomb range', () => {
  it('reaches an enemy within 3, not beyond, and lands on the near side', () => {
    const s = battleFor(started(), 1);
    const sky = place(s, 'skyrender', 1, C(3, 13));
    const near = place(s, 'bloathead', 0, C(3, 10));
    const far = place(s, 'bloathead', 0, C(3, 5));
    const dive = (unit: string) => ({ type: 'act', player: 1, unit: sky.uid, ability: 'Dive Bomb', aim: { unit } }) as const;
    expect(() => apply(s, dive(far.uid))).toThrow(/range/);
    const r = run(s, dive(near.uid));
    expect(r.units.find((u) => u.uid === sky.uid)!.pos).toEqual(C(3, 11));
  });
});

describe('Core Crystal', () => {
  it('dies to an attack, while it keeps other Crystal monsters at 1 HP', () => {
    const s = battleFor(started(), 0);
    const core = placeUnit(s, null, 1, C(3, 7), [], { name: 'Core Crystal', atk: 0, hp: 100, speed: 0, cannotAct: true })!;
    const golem = place(s, 'crystal-golem', 1, C(5, 7), { hp: 10 });
    const a = place(s, 'skeleton-beast', 0, C(3, 6)), b = place(s, 'skeleton-beast', 0, C(5, 6));
    const mid = run(s, { type: 'act', player: 0, unit: b.uid, attack: { unit: golem.uid } });
    expect(hp(mid, golem.uid)).toBe(1);
    const end = run(mid, { type: 'act', player: 0, unit: a.uid, attack: { unit: core.uid } });
    expect(uidOf(end, core.uid)).toBeUndefined();
  });
});

describe('Collapsed Span', () => {
  const setup = () => {
    const s = battleFor(started(), 1);
    s.players[0].traps[0] = { ...s.players[0].traps[0], card: { uid: 'cs', cardId: 'collapsed-span', owner: 0 }, coord: C(3, 9) };
    return s;
  };
  it('throws every enemy on foot off the Bridge and closes all four cells through the next enemy turn', () => {
    let s = setup();
    const walker = place(s, 'crystal-knight', 1, C(3, 10)), behind = place(s, 'bloathead', 1, C(3, 11));
    const flier = place(s, 'crow', 1, C(3, 8)), own = place(s, 'bloathead', 0, C(1, 9));
    s = run(s, { type: 'act', player: 1, unit: walker.uid, path: [C(3, 9)] });
    for (const u of [walker, behind]) expect(s.units.find((x) => x.uid === u.uid)!.pos.r).toBeGreaterThanOrEqual(12);
    expect(s.units.find((x) => x.uid === flier.uid)!.pos).toEqual(C(3, 8));
    expect(s.units.find((x) => x.uid === own.uid)!.pos).toEqual(C(1, 9));
    for (const r of [8, 9, 10, 11]) expect(s.terrain[`3-${r}`]?.make).toBe('blocked');
    s = run(s, { type: 'endTurn', player: 1 }, { type: 'endTurn', player: 0 });   // the enemy's next turn: still down
    expect(s.terrain['3-9']?.make).toBe('blocked');
    s = run(s, { type: 'endTurn', player: 1 }, { type: 'endTurn', player: 0 });   // then it opens
    expect(s.terrain['3-9']).toBeUndefined();
  });
  it('allows one per Bridge', () => {
    expect(trapSetBlock('collapsed-span', C(3, 9), 0, [{ cardId: 'collapsed-span', cell: C(3, 8) }])).toMatch(/one Collapsed Span/);
    expect(trapSetBlock('collapsed-span', C(5, 9), 0, [{ cardId: 'collapsed-span', cell: C(3, 8) }])).toBeNull();
    const ids = Array(3).fill('collapsed-span');
    for (let k = 0; k < 20; k++) { let n = k; const cells = defaultTrapCells(1, (m) => (n = (n * 7 + 3) % 97) % m, ids); expect(new Set(cells.map((c) => c.c)).size).toBe(3); }
    const s = createGame({ seed: 1, decks: [[...VANILLA.slice(0, 40), ...ids], VANILLA] }).state;
    expect(() => apply(s, { type: 'bindTraps', player: 0, cells: [C(3, 8), C(3, 9), C(1, 8)] })).toThrow(/one Collapsed Span/);
  });
});

describe('anti-air', () => {
  it.each(['dragon-slayer-dietrich', 'crystal-dragon-malix', 'gaping-dragon', 'svarog-god-of-fire', 'solice-sunbringer', 'paladin-rolan'])('%s hits an airborne monster in melee and says so on the card', (id) => {
    const s = battleFor(started(), 0);
    const a = place(s, id, 0, C(3, 6)), crow = place(s, 'crow', 1, C(3, 7));
    expect(crow.airborne).toBe(true);
    const r = apply(s, { type: 'act', player: 0, unit: a.uid, attack: { unit: crow.uid } });
    expect(r.events.some((e) => e.t === 'damage' && e.unit === crow.uid)).toBe(true);
    expect(card(id).text).toContain('Reach (Passive)');
  });

  // every area or line damage effect in the card list also hits a monster in the air
  const aoe: [string, Verb][] = [];
  const walk = (id: string, o: unknown) => {
    if (!o || typeof o !== 'object') return;
    const v = o as Verb;
    if (v.v === 'deal' && typeof v.to === 'object') aoe.push([id, v]);
    Object.values(o).forEach((x) => walk(id, x));
  };
  for (const [id, e] of Object.entries(EFFECTS)) walk(id, e.abilities);
  it('covers the whole card list', () => expect(aoe.length).toBeGreaterThanOrEqual(12));
  it.each(aoe)('area damage of %s hits airborne monsters', (id, v) => {
    const s = battleFor(started(), 0);
    const self = place(s, card(id).kind === 'monster' ? id : 'paladin-rolan', 0, C(3, 6));
    const drake = place(s, 'young-drake', 1, C(3, 7), { hp: 99999 });
    const ev: Parameters<typeof runVerbs>[3] = [];
    runVerbs(s, [v], { player: 0, self, host: self, target: drake, cell: self.pos, dir: { c: 0, r: 1 }, srcCard: id }, ev, 'x');
    expect(ev.some((e) => e.t === 'damage' && e.unit === drake.uid && Number(e.amount) > 0)).toBe(true);
  });
});

describe('swarming', () => {
  it('counts tokens toward the cap of 10', () => {
    const s = battleFor(started(), 0);
    for (let i = 0; i < 9; i++) place(s, 'small-rat', 0, C(1 + (i % 5), 5 + Math.floor(i / 5)), { special: true });
    s.phase = 'main1'; s.players[0].energy = 8; s.players[0].hand = [{ uid: 'sw', cardId: 'swarm', owner: 0 }];
    const r = run(s, { type: 'cast', player: 0, card: 'sw', aim: { unit: s.units[0].uid } });
    expect(fieldCount(r, 0)).toBe(FIELD_CAP);
    r.players[0].hand = [{ uid: 'r', cardId: 'small-rat', owner: 0 }];
    expect(legalActions(r).some((a) => a.type === 'summon')).toBe(false);
  });
  it('opens the second row when an enemy stands on your summon row', () => {
    const s = battleFor(started(), 1);
    expect(summonCells(s, 1).some((c) => c.r === 14)).toBe(false);
    for (let c = 1; c <= 5; c++) place(s, 'small-rat', 0, C(c, 15));
    expect(summonCells(s, 1).filter((c) => c.r === 14)).toHaveLength(5);
  });
});
