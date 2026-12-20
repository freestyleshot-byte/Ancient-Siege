import { describe, expect, it } from 'vitest';
import { apply, createGame, replay } from '../engine/game';
import { validateDeck } from '../engine/deck';
import { IllegalAction } from '../engine/types';
import { viewFor } from '../engine/view';
import { battleFor, C, hp, place, run, started, VANILLA } from './helpers';

describe('setup (1.3, 4.1-4.5)', () => {
  it('deals 5, leaves 35, gives one Holy and one Dark Ancient, starts the first player at 2 Energy', () => {
    const s = started(7);
    const first = s.first;
    expect(s.players[first].hand.length).toBe(6);  // 5 + first-turn draw (4.5)
    expect(s.players[1 - first].hand.length).toBe(5);
    expect(s.players[1 - first].deck.length).toBe(35);
    expect(new Set(s.players.map((p) => p.ancient)).size).toBe(2);
    expect(s.players[first].energy).toBe(2);
    expect(s.players.map((p) => p.ancientHp)).toEqual([20000, 20000]);
  });
  it('trap coordinates must be on your own half and distinct (4.4)', () => {
    const s = createGame({ seed: 1, decks: [VANILLA, VANILLA] }).state;
    expect(() => apply(s, { type: 'bindTraps', player: 0, cells: [C(1, 4), C(1, 5), C(1, 12)] })).toThrow(IllegalAction);
    expect(() => apply(s, { type: 'bindTraps', player: 1, cells: [C(1, 12), C(1, 12), C(2, 12)] })).toThrow(IllegalAction);
  });
  it('rejects illegal decks (3.1-3.3)', () => {
    expect(validateDeck(VANILLA)).toEqual([]);
    expect(validateDeck(VANILLA.slice(1)).length).toBe(1);
    expect(validateDeck([...VANILLA.slice(2), 'gravelord-nyx', 'gravelord-nyx'])[0]).toMatch(/limit is 1/);
  });
});

describe('energy (6.1-6.5)', () => {
  it('second player gets +1 on their first turn only; caps at 8', () => {
    let s = started(3);
    const second = 1 - s.first;
    s = run(s, { type: 'endTurn', player: s.first });
    expect(s.players[second].energy).toBe(3);
    for (let i = 0; i < 14; i++) s = run(s, { type: 'endTurn', player: s.active });
    expect(s.players[s.active].energy).toBe(8);
  });
  it('Last stand raises the cap to 9 once (6.3)', () => {
    let s = battleFor(started(), 0);
    s.players[1].ancientHp = 5500;
    const k = place(s, 'crystal-knight', 0, C(3, 15));
    s = run(s, { type: 'act', player: 0, unit: k.uid, attack: { ancient: 1 } });
    expect(s.players[1].ancientHp).toBe(2900);
    expect(s.players[1].energyCap).toBe(9);
    expect(s.players[1].lastStand).toBe(true);
  });
});

describe('summoning (7.1-7.5, 11.3)', () => {
  it('summons only to your summon row, paying Level', () => {
    let s = started(1);
    const p = s.first;
    s.players[p].energy = 8;
    const ci = s.players[p].hand.find((c) => c.cardId === 'crystal-knight') ?? (s.players[p].hand[0] = { uid: 'x', cardId: 'crystal-knight', owner: p });
    const row = p === 0 ? 4 : 15;
    expect(() => apply(s, { type: 'summon', player: p, card: ci.uid, at: C(3, p === 0 ? 5 : 14) })).toThrow(/summon cell/);
    s = run(s, { type: 'summon', player: p, card: ci.uid, at: C(3, row) });
    expect(s.players[p].energy).toBe(4);
    expect(s.units.length).toBe(1);
  });
  it('bridge control opens your two bridge cells (11.3) and one enemy breaks it (11.4)', () => {
    let s = started(1);
    const p = s.first;
    s.units = [];
    const k = { uid: 'k', cardId: 'crystal-knight', owner: p, pos: C(1, p === 0 ? 8 : 11), hp: 2200, maxHp: 2200, atk: 2600, speed: 2, airborne: false, acted: false, summonedInMain2: false, special: false, token: false, talent: false };
    s.units.push(k as any);
    s = run(s, { type: 'endTurn', player: p });
    expect(s.players[p].bridges).toEqual([true, false, false]);
    s.units.push({ ...(k as any), uid: 'e', owner: 1 - p, pos: C(1, p === 0 ? 10 : 9) });
    s = run(s, { type: 'endTurn', player: s.active });
    expect(s.players[p].bridges[0]).toBe(false);
  });
  it('max 2 Bosses on the field and field cap 10', () => {
    let s = battleFor(started(1), 0);
    s.phase = 'main1';
    s.players[0].energy = 8;
    s.players[0].hand = [{ uid: 'b', cardId: 'gravelord-nyx', owner: 0 }, { uid: 'r', cardId: 'small-rat', owner: 0 }];
    place(s, 'knight-mordred', 0, C(1, 6));
    place(s, 'black-dragon-of-calamity', 0, C(2, 6));
    expect(() => apply(s, { type: 'summon', player: 0, card: 'b', at: C(3, 4) })).toThrow(/2 Bosses/);
    for (let i = 0; i < 8; i++) place(s, 'small-rat', 0, C((i % 5) + 1, 7 + Math.floor(i / 5)));
    expect(() => apply(s, { type: 'summon', player: 0, card: 'r', at: C(3, 4) })).toThrow(/field cap/);
  });
});

describe('movement (8.1-8.7)', () => {
  it('orthogonal only, up to Speed, blocked by monsters', () => {
    const s = battleFor(started(), 0);
    const k = place(s, 'crystal-knight', 0, C(3, 5)); // speed 2
    expect(() => apply(s, { type: 'act', player: 0, unit: k.uid, path: [C(4, 6)] })).toThrow(/orthogonal/);
    expect(() => apply(s, { type: 'act', player: 0, unit: k.uid, path: [C(3, 6), C(3, 7), C(3, 8)] })).toThrow(/Speed/);
    place(s, 'small-rat', 1, C(3, 6));
    expect(() => apply(s, { type: 'act', player: 0, unit: k.uid, path: [C(3, 6), C(3, 7)] })).toThrow(/block/);
  });
  it('ground cannot enter lava; Firewalker can; fliers pass over lava and monsters but cannot land on lava', () => {
    const s = battleFor(started(), 0);
    const k = place(s, 'bloathead', 0, C(2, 8));
    expect(() => apply(s, { type: 'act', player: 0, unit: k.uid, path: [C(2, 9)] })).toThrow(/lava/);
    const lc = place(s, 'lava-crawler', 0, C(4, 8));
    expect(() => apply(s, { type: 'act', player: 0, unit: lc.uid, path: [C(4, 9), C(4, 10)] })).not.toThrow();
    const crow = place(s, 'crow', 0, C(2, 7));
    place(s, 'small-rat', 1, C(2, 8));
    const over = [C(2, 8), C(2, 9)];
    expect(() => apply(s, { type: 'act', player: 0, unit: crow.uid, path: over })).not.toThrow();
    expect(() => apply(s, { type: 'act', player: 0, unit: crow.uid, path: over, land: true })).toThrow(/land on lava/);
  });
});

describe('combat (9.1-9.8)', () => {
  it('melee hits diagonals; defender survives and retaliates 50% (9.6)', () => {
    let s = battleFor(started(), 0);
    const a = place(s, 'crystal-knight', 0, C(3, 7));  // 2600 / 2200
    const d = place(s, 'bloathead', 1, C(4, 8));       // 1600 / 3300
    s = run(s, { type: 'act', player: 0, unit: a.uid, attack: { unit: d.uid } });
    expect(hp(s, d.uid)).toBe(700);
    expect(hp(s, a.uid)).toBe(1400);
  });
  it('no retaliation when the defender dies, is ranged, or the attacker is a ranged non-adjacent', () => {
    let s = battleFor(started(), 0);
    const a = place(s, 'crystal-knight', 0, C(3, 7));
    const d = place(s, 'small-rat', 1, C(3, 8));
    s = run(s, { type: 'act', player: 0, unit: a.uid, attack: { unit: d.uid } });
    expect(hp(s, a.uid)).toBe(2200);
    expect(s.corpses['3-8']).toBeTruthy();                 // 8.4
    let t = battleFor(started(), 0);
    const a2 = place(t, 'crystal-knight', 0, C(3, 7));
    const b = place(t, 'undead-bowman', 1, C(3, 8));      // ranged defender
    t = run(t, { type: 'act', player: 0, unit: a2.uid, attack: { unit: b.uid } });
    expect(hp(t, a2.uid)).toBe(2200);
  });
  it('ranged: orthogonal range, 25% when adjacent (9.2, 9.7)', () => {
    const s = battleFor(started(), 0);
    const b = place(s, 'undead-bowman', 0, C(3, 7));      // 600, range 3
    const far = place(s, 'bloathead', 1, C(4, 9));        // distance 3
    const diag = place(s, 'bloathead', 1, C(2, 8));       // adjacent diagonal
    const tooFar = place(s, 'bloathead', 1, C(5, 9));     // distance 4
    expect(hp(run(s, { type: 'act', player: 0, unit: b.uid, attack: { unit: far.uid } }), far.uid)).toBe(2700);
    const t = run(s, { type: 'act', player: 0, unit: b.uid, attack: { unit: diag.uid } });
    expect(hp(t, diag.uid)).toBe(3300 - 150);
    expect(hp(t, b.uid)).toBe(1700 - 800);                // melee defender retaliates on an adjacent attacker
    expect(() => apply(s, { type: 'act', player: 0, unit: b.uid, attack: { unit: tooFar.uid } })).toThrow();
  });
  it('airborne: immune to melee without Reach, never retaliates, cannot hit the Ancient (8.6)', () => {
    let s = battleFor(started(), 0);
    const k = place(s, 'crystal-knight', 0, C(3, 7));
    const h = place(s, 'halberdier', 0, C(2, 7));
    const crow = place(s, 'crow', 1, C(3, 8));
    expect(() => apply(s, { type: 'act', player: 0, unit: k.uid, attack: { unit: crow.uid } })).toThrow();
    s = run(s, { type: 'act', player: 0, unit: h.uid, attack: { unit: crow.uid } });
    expect(hp(s, crow.uid)).toBe(500);
    expect(hp(s, h.uid)).toBe(900);
    const t = battleFor(started(), 1);
    const c2 = place(t, 'crow', 1, C(3, 4));
    expect(() => apply(t, { type: 'act', player: 1, unit: c2.uid, attack: { ancient: 0 } })).toThrow();
    expect(() => apply(t, { type: 'act', player: 1, unit: c2.uid, path: [C(2, 4)], land: true, attack: { ancient: 0 } })).not.toThrow();
  });
  it('Ancient only from within 2 cells (9.4)', () => {
    const s = battleFor(started(), 0);
    const b = place(s, 'undead-bowman', 0, C(3, 13));     // 3 from 3-16
    expect(() => apply(s, { type: 'act', player: 0, unit: b.uid, attack: { ancient: 1 } })).toThrow();
    const t = run(s, { type: 'act', player: 0, unit: b.uid, path: [C(3, 14)], attack: { ancient: 1 } });
    expect(t.players[1].ancientHp).toBe(19400);
  });
  it('a monster acts once per Battle Phase (5.2)', () => {
    let s = battleFor(started(), 0);
    const k = place(s, 'crystal-knight', 0, C(3, 7));
    s = run(s, { type: 'act', player: 0, unit: k.uid, path: [C(3, 8)] });
    expect(() => apply(s, { type: 'act', player: 0, unit: k.uid, path: [C(3, 9)] })).toThrow(/already acted/);
  });
});

describe('Talent (12.1-12.7)', () => {
  it('kills pay shards equal to Level; 16 forge a Talent; Heroes pay none', () => {
    let s = battleFor(started(), 0);
    s.players[0].shards = 14;
    const k = place(s, 'crystal-knight', 0, C(3, 7));
    const d = place(s, 'small-rat', 1, C(3, 8));          // level 1
    s = run(s, { type: 'act', player: 0, unit: k.uid, attack: { unit: d.uid } });
    expect([s.players[0].talent, s.players[0].shards]).toEqual([1, 15]);
    let t = battleFor(started(), 0);
    const k2 = place(t, 'crystal-knight', 0, C(3, 7));
    const hero = place(t, 'sabrina-moonshadow', 1, C(3, 8), { hp: 100 });
    t = run(t, { type: 'act', player: 0, unit: k2.uid, attack: { unit: hero.uid } });
    expect(t.players[0].shards).toBe(0);
  });
  it('spending a Talent heals the Hero fully; losing that Hero hands the Talent over', () => {
    let s = battleFor(started(), 1);
    const hero = place(s, 'sabrina-moonshadow', 1, C(3, 8), { hp: 100 });
    s = run(s, { type: 'spendTalent', player: 1, unit: hero.uid });
    expect([hp(s, hero.uid), s.players[1].talent]).toEqual([2400, 0]);
    expect(() => apply(s, { type: 'spendTalent', player: 1, unit: hero.uid })).toThrow();
    s.active = 0;
    s.units.find((u) => u.uid === hero.uid)!.hp = 100;
    const k = place(s, 'crystal-knight', 0, C(3, 7));
    s = run(s, { type: 'act', player: 0, unit: k.uid, attack: { unit: hero.uid } });
    expect(s.players[0].talent).toBe(2);
  });
});

describe('turn end, deck-out, traps', () => {
  it('discards down to 7 (5.1)', () => {
    let s = started(2);
    const p = s.first;
    s.players[p].hand.push(...s.players[p].deck.splice(0, 4));
    s = run(s, { type: 'endTurn', player: p });
    expect(s.players[p].hand.length).toBe(7);
  });
  it('a player who cannot draw loses (1.2): on their 36th turn', () => {
    let s = started(4);
    while (s.phase !== 'over') s = run(s, { type: 'endTurn', player: s.active });
    expect(s.winReason).toBe('deck out');
    expect(s.players[s.winner === 0 ? 1 : 0].turnsTaken).toBe(36);
  });
  it('an armed trap triggers on ground entry, is revealed and stops the move (10.6)', () => {
    let s = started(1);
    s = battleFor(s, 0);
    s.players[1].traps[1].card = { uid: 'tr', cardId: 'abyss-trap', owner: 1 };   // bound at 5-14
    const k = place(s, 'bloathead', 0, C(5, 12));                                // speed 3
    const crow = place(s, 'crow', 0, C(4, 13));
    const flown = run(s, { type: 'act', player: 0, unit: crow.uid, path: [C(5, 13), C(5, 14), C(4, 14)] });
    expect(flown.players[1].traps[1].card).not.toBeNull(); // passed over while airborne: nothing (8.5)
    s = run(s, { type: 'act', player: 0, unit: k.uid, path: [C(5, 13), C(5, 14), C(4, 14)] });
    expect(s.units.find((u) => u.uid === k.uid)!.pos).toEqual(C(5, 14)); // 5-13 is bound but unarmed
    expect(s.players[1].traps[1]).toMatchObject({ card: null, revealed: true });
    expect(s.players[1].graveyard.at(-1)?.uid).toBe('tr');
  });
});

describe('engine contract', () => {
  it('does not mutate its input', () => {
    const s = started(5);
    const before = JSON.stringify(s);
    apply(s, { type: 'endTurn', player: s.active });
    expect(JSON.stringify(s)).toBe(before);
  });
  it('hides hand, deck order, seed and trap coordinates from the opponent', () => {
    const s = started(5);
    const v = viewFor(s, 0);
    expect(v.seed).toBeUndefined();
    expect(v.rng).toBeUndefined();
    expect(typeof v.players[1].hand).toBe('number');
    expect(typeof v.players[0].deck).toBe('number');
    expect(v.players[1].traps[0].coord).toBeNull();
    expect(v.players[0].traps[0].coord).toEqual(C(1, 4));
  });
  it('replays exactly from seed + action log', () => {
    const s = started(9);
    const log = [
      { type: 'bindTraps', player: 0, cells: [C(1, 4), C(1, 5), C(1, 6)] },
      { type: 'bindTraps', player: 1, cells: [C(5, 15), C(5, 14), C(5, 13)] },
      { type: 'endTurn', player: s.first }, { type: 'endTurn', player: 1 - s.first },
    ] as any;
    const a = replay({ seed: 9, decks: [VANILLA, VANILLA] }, log);
    const b = replay({ seed: 9, decks: [VANILLA, VANILLA] }, log);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(a.turn).toBe(3);
  });
});
