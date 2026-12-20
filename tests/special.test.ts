import { describe, expect, it } from 'vitest';
import { apply } from '../engine/game';
import type { GameState, PlayerId } from '../engine/types';
import { battleFor, C, hp, place, run, started } from './helpers';

function mainFor(p: PlayerId, hand: string[]): GameState {
  const s = battleFor(started(), p);
  s.phase = 'main1';
  s.players[p].energy = 8;
  s.players[p].hand = hand.map((cardId, i) => ({ uid: `h${i}`, cardId, owner: p }));
  return s;
}

describe('cards with board-level mechanics', () => {
  it('Quick play spells can be cast on the opponent\'s turn; other spells cannot (A10)', () => {
    const s = mainFor(0, []);
    s.players[1].hand = [{ uid: 'q', cardId: 'walk-of-peace', owner: 1 }, { uid: 'n', cardId: 'johns-boots', owner: 1 }];
    place(s, 'cleric-of-dawn', 1, C(3, 12));
    expect(() => apply(s, { type: 'cast', player: 1, card: 'q' })).not.toThrow();
    expect(() => apply(s, { type: 'cast', player: 1, card: 'n', aim: { unit: s.units[0].uid } })).toThrow();
  });
  it('Walk of Peace caps enemy Speed at 2', () => {
    let s = mainFor(0, ['walk-of-peace']);
    place(s, 'cleric-of-dawn', 0, C(1, 5));
    const crow = place(s, 'crow', 1, C(3, 12));
    s = run(s, { type: 'cast', player: 0, card: 'h0' });
    s.active = 1; s.phase = 'battle';
    expect(() => apply(s, { type: 'act', player: 1, unit: crow.uid, path: [C(3, 11), C(3, 10), C(3, 9)] })).toThrow(/Speed 2/);
  });
  it('Lamia turns a monster killed next to her into her Infested Spider', () => {
    let s = battleFor(started(), 0);
    const k = place(s, 'crystal-knight', 0, C(3, 7));
    place(s, 'chaos-witch-lamia', 0, C(2, 8));
    const v = place(s, 'small-rat', 1, C(3, 8));
    s = run(s, { type: 'act', player: 0, unit: k.uid, attack: { unit: v.uid } });
    expect(s.units.find((u) => u.tokenOf?.name === 'Infested Spider')?.owner).toBe(0);
  });
  it('Necromancer brings a Level 3- Undead Warrior back next turn, once (C3)', () => {
    let s = battleFor(started(), 1);
    place(s, 'necromancer', 0, C(1, 5));
    const sol = place(s, 'undead-soldier', 0, C(3, 7));
    const k = place(s, 'crystal-knight', 1, C(3, 8));
    s = run(s, { type: 'act', player: 1, unit: k.uid, attack: { unit: sol.uid } }, { type: 'endTurn', player: 1 });
    expect(s.units.some((u) => u.uid === sol.uid && u.pos.r === 4)).toBe(true);
  });
  it('Bonewheels rolls into the first monster in line and pins it; the pinned monster takes its ATK each turn', () => {
    let s = battleFor(started(), 0);
    const b = place(s, 'bonewheels', 0, C(3, 5));
    const v = place(s, 'bloathead', 1, C(3, 9));
    s = run(s, { type: 'act', player: 0, unit: b.uid, ability: 'High-speed Rolling', aim: { dir: { c: 0, r: 1 } } });
    expect(s.units.find((u) => u.uid === b.uid)!.pos).toEqual(C(3, 8));
    s = run(s, { type: 'endTurn', player: 0 });
    expect(hp(s, v.uid)).toBe(3300 - 1100);
  });
  it('Mark of Calamity doubles all damage to monsters for the rest of the duel', () => {
    let s = battleFor(started(), 0);
    const d = place(s, 'black-dragon-of-calamity', 0, C(3, 5));
    const k = place(s, 'crystal-knight', 0, C(3, 7));
    const v = place(s, 'bloathead', 1, C(3, 8));
    s = run(s, { type: 'act', player: 0, unit: d.uid, ability: 'Mark of Calamity' }, { type: 'act', player: 0, unit: k.uid, attack: { unit: v.uid } });
    expect(hp(s, v.uid)).toBeUndefined(); // 2 x 2600 > 3300
  });
  it('Stone Guardian sleeps until an enemy comes within Blast 3x3', () => {
    let s = mainFor(1, ['stone-guardian']);
    s = run(s, { type: 'summon', player: 1, card: 'h0', at: C(3, 15) });
    const g = s.units[0];
    expect(g.statuses.some((x) => x.k === 'dormant')).toBe(true);
    s.active = 0; s.phase = 'battle';
    const r = place(s, 'crow', 0, C(3, 12));
    s = run(s, { type: 'act', player: 0, unit: r.uid, path: [C(3, 13), C(3, 14)], land: true });
    expect(s.units.find((u) => u.uid === g.uid)!.statuses.some((x) => x.k === 'dormant')).toBe(false);
  });
  it('Svarog: Linking the Flame tributes the rest of your side for Energy and grows him that turn (C1)', () => {
    let s = mainFor(0, []);
    const sv = place(s, 'svarog-god-of-fire', 0, C(3, 5));
    place(s, 'small-rat', 0, C(1, 5));
    place(s, 'small-rat', 0, C(5, 5));
    s = run(s, { type: 'use', player: 0, unit: sv.uid, ability: 'Linking the Flame' });
    expect(s.units.length).toBe(1);
    expect(s.players[0].energy).toBe(10);
    expect(s.players[0].talent).toBe(1); // tributes pay no shards
  });
  it('The Abyss lets you Tribute Summon a Level 5+ Dark monster for no Energy, once per turn', () => {
    let s = mainFor(0, ['darkwraith']);
    s.players[0].field = { uid: 'ab', cardId: 'the-abyss', owner: 0 };
    s.players[0].energy = 0;
    const r = place(s, 'small-rat', 0, C(2, 5));
    s = run(s, { type: 'summon', player: 0, card: 'h0', at: C(2, 5), tributes: [r.uid] });
    expect(s.units.map((u) => u.cardId)).toEqual(['darkwraith']);
    expect(s.players[0].energy).toBe(0);
  });
  it('Call of the Haunted raises Level 1-2 Warriors where they fell, banished at end of turn', () => {
    let s = mainFor(0, ['call-of-the-haunted']);
    s.players[0].graveyard.push({ uid: 'g1', cardId: 'undead-soldier', owner: 0 });
    s.corpses['2-7'] = { cardId: 'undead-soldier', owner: 0, token: false };
    s = run(s, { type: 'cast', player: 0, card: 'h0' });
    expect(s.units.find((u) => u.uid === 'g1')?.pos).toEqual(C(2, 7));
    s = run(s, { type: 'endTurn', player: 0 });
    expect(s.players[0].banished.map((c) => c.uid)).toContain('g1');
  });
});
