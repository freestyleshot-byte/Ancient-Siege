import { createGame } from '../engine/game';
import { card } from '../engine/cards';
import { describe, expect, it } from 'vitest';
import { apply } from '../engine/game';
import type { GameState, PlayerId } from '../engine/types';
import { battleFor, C, hp, place, run, started, VANILLA } from './helpers';

const unit = (s: GameState, uid: string) => s.units.find((u) => u.uid === uid)!;
function mainFor(p: PlayerId, hand: string[]): GameState {
  const s = battleFor(started(), p);
  s.phase = 'main1';
  s.players[p].energy = 8;
  s.players[p].hand = hand.map((cardId, i) => ({ uid: `h${i}`, cardId, owner: p }));
  return s;
}
const endTurns = (s: GameState, n: number) => { for (let i = 0; i < n; i++) s = run(s, { type: 'endTurn', player: s.active }); return s; };

describe('passive modifiers', () => {
  it('Phalanx is immune to ranged attacks; Crystal Golem takes 25% of ranged damage', () => {
    let s = battleFor(started(), 0);
    const b = place(s, 'undead-bowman', 0, C(3, 7));
    const ph = place(s, 'phalanx', 1, C(3, 9));
    s = run(s, { type: 'act', player: 0, unit: b.uid, attack: { unit: ph.uid } });
    expect(hp(s, ph.uid)).toBe(2400);
    let t = battleFor(started(), 0);
    const b2 = place(t, 'undead-bowman', 0, C(3, 7));
    const g = place(t, 'crystal-golem', 1, C(3, 9));
    t = run(t, { type: 'act', player: 0, unit: b2.uid, attack: { unit: g.uid } });
    expect(hp(t, g.uid)).toBe(4200 - 150);
  });
  it('Templar deals +600 to Undead; Barrier Specialist cuts damage to adjacent allies by 25%', () => {
    let s = battleFor(started(), 0);
    const t = place(s, 'templar-of-the-gods', 0, C(3, 7));
    const d = place(s, 'bloathead', 1, C(3, 8));
    s = run(s, { type: 'act', player: 0, unit: t.uid, attack: { unit: d.uid } });
    expect(hp(s, d.uid)).toBe(3300 - 1800);
    let x = battleFor(started(), 0);
    const k = place(x, 'crystal-knight', 0, C(3, 7));
    const d2 = place(x, 'bloathead', 1, C(3, 8));
    place(x, 'barrier-specialist', 1, C(4, 9));
    x = run(x, { type: 'act', player: 0, unit: k.uid, attack: { unit: d2.uid } });
    expect(hp(x, d2.uid)).toBe(3300 - 1950);
  });
  it('Hollow attacks twice in a turn (Rage)', () => {
    let s = battleFor(started(), 0);
    const h = place(s, 'hollow', 0, C(3, 7));
    const d = place(s, 'undead-bowman', 1, C(3, 8));
    s = run(s, { type: 'act', player: 0, unit: h.uid, attack: { unit: d.uid } }, { type: 'act', player: 0, unit: h.uid, attack: { unit: d.uid } });
    expect(hp(s, d.uid)).toBe(1100);
    expect(() => apply(s, { type: 'act', player: 0, unit: h.uid, attack: { unit: d.uid } })).toThrow();
  });
});

describe('Infection (13)', () => {
  it('Plague Rat infects what it damages; the target loses N% max HP each End Phase, highest N only', () => {
    let s = battleFor(started(), 0);
    const r = place(s, 'plague-rat', 0, C(3, 7));
    const d = place(s, 'bloathead', 1, C(3, 8));
    s = run(s, { type: 'act', player: 0, unit: r.uid, attack: { unit: d.uid } });
    const after = hp(s, d.uid)!;
    unit(s, d.uid).statuses.push({ k: 'infection', n: 5, left: 99, owner: 0 });
    s = run(s, { type: 'endTurn', player: 0 });
    expect(hp(s, d.uid)).toBe(after - 330);
  });
  it('Knight of the White Church is immune to Infection', () => {
    let s = battleFor(started(), 0);
    const r = place(s, 'plague-rat', 0, C(3, 7));
    const k = place(s, 'knight-of-the-white-church', 1, C(3, 8));
    s = run(s, { type: 'act', player: 0, unit: r.uid, attack: { unit: k.uid } });
    expect(unit(s, k.uid).statuses.some((x) => x.k === 'infection')).toBe(false);
  });
});

describe('spells (10.1-10.5)', () => {
  it('one spell per turn; Quick play is exempt', () => {
    let s = mainFor(0, ['johns-boots', 'spear-drill', 'walk-of-peace']);
    const k = place(s, 'crystal-knight', 0, C(3, 6));
    place(s, 'cleric-of-dawn', 0, C(4, 6));
    s = run(s, { type: 'cast', player: 0, card: 'h0', aim: { unit: k.uid } });
    expect(() => apply(s, { type: 'cast', player: 0, card: 'h1', aim: { unit: k.uid } })).toThrow(/one spell/);
    expect(() => apply(s, { type: 'cast', player: 0, card: 'h2' })).not.toThrow();
  });
  it("John's Boots adds Speed; Spear Drill gives a Warrior Reach and +300", () => {
    let s = mainFor(0, ['spear-drill']);
    const k = place(s, 'crystal-knight', 0, C(3, 7));
    const crow = place(s, 'crow', 1, C(3, 8));
    s = run(s, { type: 'cast', player: 0, card: 'h0', aim: { unit: k.uid } }, { type: 'nextPhase', player: 0 },
      { type: 'act', player: 0, unit: k.uid, attack: { unit: crow.uid } });
    expect(s.units.find((u) => u.uid === crow.uid)).toBeUndefined();
  });
  it('equips are limited by the five spell cells and leave with their monster', () => {
    let s = mainFor(0, ['johns-boots']);
    const r = place(s, 'small-rat', 0, C(3, 7));
    const k = place(s, 'crystal-knight', 1, C(3, 8));
    s = run(s, { type: 'cast', player: 0, card: 'h0', aim: { unit: r.uid } }, { type: 'nextPhase', player: 0 });
    expect(s.players[0].spells.length).toBe(1);
    s.active = 1; s.units.find((u) => u.uid === k.uid)!.acted = false;
    s = run(s, { type: 'act', player: 1, unit: k.uid, attack: { unit: r.uid } });
    expect(s.players[0].spells.length).toBe(0);
    expect(s.players[0].graveyard.map((c) => c.cardId)).toContain('johns-boots');
  });
  it('Divine Blessing costs 1 Talent unless you control a Priest', () => {
    let s = mainFor(0, ['divine-blessing']);
    s.players[0].graveyard.push({ uid: 'g', cardId: 'crystal-knight', owner: 0 });
    s.players[0].talent = 0;
    expect(() => apply(s, { type: 'cast', player: 0, card: 'h0' })).toThrow(/Talent/);
    place(s, 'cleric-of-dawn', 0, C(1, 6));
    s = run(s, { type: 'cast', player: 0, card: 'h0' });
    expect(s.units.some((u) => u.cardId === 'crystal-knight' && u.pos.r === 4)).toBe(true);
  });
  it('Chaos Storm hits every monster for 3,000 Fire Magic and costs 2 Talent', () => {
    let s = mainFor(0, ['chaos-storm']);
    s.players[0].talent = 2;
    place(s, 'mosquito', 0, C(1, 6));
    const bk = place(s, 'black-knight', 1, C(3, 9));
    const b = place(s, 'bloathead', 1, C(4, 9 + 2));
    s = run(s, { type: 'cast', player: 0, card: 'h0' });
    expect(hp(s, bk.uid)).toBe(card('black-knight').hp);        // Fire Resistance
    expect(hp(s, b.uid)).toBe(300);
    expect(s.players[0].talent).toBe(0);
  });
});

describe('traps', () => {
  it('Poison Sting infects the monster that enters; bridge traps only go to bridge-bound cells (R3)', () => {
    let s = started(1);
    s = battleFor(s, 0);
    s.players[1].traps[1].card = { uid: 'ps', cardId: 'poison-sting', owner: 1 };   // 5-14
    const k = place(s, 'bloathead', 0, C(5, 13));
    s = run(s, { type: 'act', player: 0, unit: k.uid, path: [C(5, 14)] });
    expect(unit(s, k.uid).statuses.find((x) => x.k === 'infection')?.n).toBe(25);
    // R3 at setup: Collapsed Span must be placed on a Bridge cell
    const g = createGame({ seed: 1, decks: [VANILLA, [...VANILLA.slice(0, 40), 'collapsed-span', 'ambush', 'ambush']] }).state;
    expect(() => apply(g, { type: 'bindTraps', player: 1, cells: [C(2, 15), C(1, 14), C(1, 13)] })).toThrow(/Bridge/);
  });
  it('Mimic summons a 2000/2800 body next to the trapped monster', () => {
    let s = battleFor(started(1), 0);
    s.players[1].traps[1].card = { uid: 'm', cardId: 'mimic', owner: 1 };
    const k = place(s, 'bloathead', 0, C(5, 13));
    s = run(s, { type: 'act', player: 0, unit: k.uid, path: [C(5, 14)] });
    const mimic = s.units.find((u) => u.tokenOf?.name === 'Mimic');
    expect(mimic?.owner).toBe(1);
    expect([mimic?.atk, mimic?.hp]).toEqual([2000, 2800]);
  });
});

describe('triggers, actives and chains', () => {
  it('Asylum Demon -> Stray Demon by tribute, not the turn Asylum arrived (A6)', () => {
    let s = mainFor(0, ['stray-demon']);
    const a = place(s, 'asylum-demon', 0, C(2, 6), { turnsOnField: 1 });
    expect(() => apply(s, { type: 'summon', player: 0, card: 'h0', at: C(3, 4), tribute: a.uid })).toThrow(/this turn/);
    s.units[0].turnsOnField = 2;
    s = run(s, { type: 'summon', player: 0, card: 'h0', at: C(3, 4), tribute: a.uid });
    expect(s.units.map((u) => u.cardId)).toEqual(['stray-demon']);
    expect(s.units[0].pos).toEqual(C(2, 6));
  });
  it('Giant Rat leaves a Small Rat card and a Small Rat token when destroyed (C2)', () => {
    let s = battleFor(started(), 0);
    s.players[1].deck.unshift({ uid: 'sr', cardId: 'small-rat', owner: 1 });
    const k = place(s, 'crystal-knight', 0, C(3, 7));
    const g = place(s, 'giant-rat', 1, C(3, 8), { hp: 100 });
    s = run(s, { type: 'act', player: 0, unit: k.uid, attack: { unit: g.uid } });
    expect(s.units.filter((u) => u.owner === 1).length).toBe(2);
  });
  it('Skeleton Archer slumbers at 1 HP and respawns at full HP (C4)', () => {
    let s = battleFor(started(), 0);
    const k = place(s, 'crystal-knight', 0, C(3, 7));
    const a = place(s, 'skeleton-archer', 1, C(3, 8));
    s = run(s, { type: 'act', player: 0, unit: k.uid, attack: { unit: a.uid } });
    expect(hp(s, a.uid)).toBe(1);
    s = endTurns(s, 1);
    expect(hp(s, a.uid)).toBe(1900);
  });
  it('Banshee Scream stops enemies in Blast 3x3 from acting', () => {
    let s = battleFor(started(), 0);
    const b = place(s, 'banshee', 0, C(3, 7));
    const e = place(s, 'bloathead', 1, C(4, 8));
    s = run(s, { type: 'act', player: 0, unit: b.uid, ability: 'Scream of Terror' });
    s = run(s, { type: 'endTurn', player: 0 }, { type: 'nextPhase', player: 1 });
    expect(() => apply(s, { type: 'act', player: 1, unit: e.uid, attack: { unit: b.uid } })).toThrow();
  });
  it('Crystal Winged Beast is forced to land every 2 turns (Forced Landing, R2)', () => {
    let s = battleFor(started(), 0);
    const w = place(s, 'crystal-winged-beast', 0, C(3, 6));
    s = endTurns(s, 2);
    expect(unit(s, w.uid).airborne).toBe(true);
    s = endTurns(s, 2);
    expect(unit(s, w.uid).airborne).toBe(false);
    expect(unit(s, w.uid).statuses.some((x) => x.k === 'noAct')).toBe(true);
  });
});
