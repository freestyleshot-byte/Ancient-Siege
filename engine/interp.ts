// Runs card effects: effective stats, the damage pipeline, triggers and verbs.
import { EFFECTS } from '../cards/effects';
import type { Ability, Amount, CardEffects, Filter, Mods, Sel, Tag, Trigger, Verb } from './effects';
import { adjacent, ancientCell, BRIDGE_ROWS, COLS, eq, isBridge, isLava, key, manhattan, onPlayfield, summonRow } from './board';
import { card } from './cards';
import { rand, shuffle } from './rng';
import type { CardDef, CardInst, Cell, GameEvent, GameState, PlayerId, Status, Unit } from './types';

export const other = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0);
export const unitAt = (s: GameState, p: Cell) => s.units.find((u) => eq(u.pos, p));
/** 7.5 (changed 2026-12-25): at most 10 monsters a side, tokens and Special Summons included. Inert tokens (Dragon Egg, Core Crystal) are free. */
export const FIELD_CAP = 10;
export const fieldCount = (s: GameState, p: PlayerId) => s.units.filter((u) => u.owner === p && !u.tokenOf?.cannotAct).length;
export const getUnit = (s: GameState, uid: string) => s.units.find((u) => u.uid === uid);
export const effectsOf = (cardId: string): CardEffects => EFFECTS[cardId] ?? { abilities: [] };

/** Card definition for a unit, with a token's own stat line laid over its source card. */
export function def(u: Unit): CardDef {
  const base = card(u.cardId);
  const c = u.extraTypes ? { ...base, types: [...(base.types ?? []), ...u.extraTypes] } : base;
  if (!u.tokenOf) return c;
  const t = u.tokenOf;
  return { ...c, name: t.name, cls: 'common', level: 0, atk: t.atk, hp: t.hp, speed: t.speed,
    types: t.types ?? c.types, flying: false, reach: false, firewalker: false, attack: t.atk > 0 ? 'melee' : 'none', range: 1 };
}

export function newUnit(p: Partial<Unit> & Pick<Unit, 'uid' | 'cardId' | 'owner' | 'pos' | 'hp' | 'atk' | 'speed'>): Unit {
  return {
    maxHp: p.hp, airborne: false, acted: false, summonedInMain2: false, special: false, token: false, talent: false,
    statuses: [], equips: [], bonus: { atk: 0, maxHp: 0, speed: 0 }, uses: {}, lastUsed: {}, hits: {},
    attacksMade: 0, turnsOnField: 0, ...p,
  };
}

// ---------------------------------------------------------------- abilities in force

/** A unit's own abilities that are switched on (Talent abilities need the Talent, 12.6). */
const abCache = new Map<string, Ability[]>();
export function abilitiesOf(u: Unit): Ability[] {
  if (u.tokenOf) return u.tokenOf.name === 'Small Rat' ? effectsOf('small-rat').abilities : [];
  const k = u.cardId + (u.talent ? '+' : '');
  let a = abCache.get(k);
  if (!a) { a = effectsOf(u.cardId).abilities.filter((x) => !x.talent || u.talent); abCache.set(k, a); }
  return a;
}
const AURA_CARDS = new Set(Object.entries(EFFECTS).filter(([, e]) => e.abilities.some((a) => a.aura)).map(([id]) => id));
const FIELD_AURA_CARDS = new Set(Object.entries(EFFECTS).filter(([, e]) => e.abilities.some((a) => a.fieldAura)).map(([id]) => id));

export interface Source { ability: Ability; holder: Unit; host?: Unit; spellUid?: string }

/** Abilities carried by a unit's equip spells, with the host attached. */
export function equipAbilities(s: GameState, u: Unit): Source[] {
  const out: Source[] = [];
  if (!s.players[0].spells.length && !s.players[1].spells.length) return out;
  for (const sp of s.players[u.owner].spells.concat(s.players[other(u.owner)].spells)) {
    if (s.players[sp.card.owner].spellsNegated || sp.host !== u.uid || sp.faceDown) continue;
    for (const ability of effectsOf(sp.card.cardId).abilities) out.push({ ability, holder: u, host: u, spellUid: sp.card.uid });
  }
  return out;
}

export function hasStatus(u: Unit, k: string) { return u.statuses.some((x) => x.k === k); }

export function matches(u: Unit, f: Filter | undefined): boolean {
  if (!f) return true;
  const d = def(u);
  if (f.types && !f.types.some((t) => d.types?.includes(t))) return false;
  if (f.attrs && !f.attrs.includes(d.attribute ?? '')) return false;
  if (f.cls && !f.cls.includes(d.cls)) return false;
  if (f.nameHas && !d.name.includes(f.nameHas)) return false;
  if (f.maxLevel !== undefined && (d.level ?? 0) > f.maxLevel) return false;
  if (f.minLevel !== undefined && (d.level ?? 0) < f.minLevel) return false;
  if (f.flying !== undefined && !!d.flying !== f.flying) return false;
  if (f.talent !== undefined && u.talent !== f.talent) return false;
  if (f.notTypes && f.notTypes.some((t) => d.types?.includes(t) || (t === 'Flying' && d.flying))) return false;
  if (f.onHeldBridge) {
    const i = [1, 3, 5].indexOf(u.pos.c);
    if (i < 0 || u.pos.r < 8 || u.pos.r > 11 || !heldBridges.get(u.owner)?.[i]) return false;
  }
  return true;
}
let heldBridges = new Map<PlayerId, boolean[]>();

/** All modifiers acting on a unit: its own passives, its equips, and auras around it. */
let modsCache: Map<string, Mods[]> | null = null;
/** Runs `fn` with modifier lookups cached. Only for read-only work on a finished state (bot scoring). */
export function withModsCache<T>(fn: () => T): T {
  modsCache = new Map();
  try { return fn(); } finally { modsCache = null; }
}

export function modsOn(s: GameState, u: Unit): Mods[] {
  if (modsCache) {
    const hit = modsCache.get(u.uid);
    if (hit) return hit;
    const m = modsOnRaw(s, u);
    modsCache.set(u.uid, m);
    return m;
  }
  return modsOnRaw(s, u);
}

function modsOnRaw(s: GameState, u: Unit): Mods[] {
  const out: Mods[] = [];
  for (const a of abilitiesOf(u)) if (a.mods && a.kind === 'passive' && !a.on) out.push(a.mods);
  for (const { ability } of equipAbilities(s, u)) if (ability.mods) out.push(ability.mods);
  heldBridges = new Map([[0, s.players[0].bridges], [1, s.players[1].bridges]]);
  for (const q of [0, 1] as PlayerId[]) {
    const ps = s.players[q];
    if (ps.spellsNegated) continue;
    const cards = ps.spells.filter((x) => !x.host && !x.faceDown && FIELD_AURA_CARDS.has(x.card.cardId)).map((x) => x.card)
      .concat(ps.field && FIELD_AURA_CARDS.has(ps.field.cardId) ? [ps.field] : []);
    for (const c of cards) for (const a of effectsOf(c.cardId).abilities) {
      const fa = a.fieldAura;
      if (!fa || c.cardId === 'the-great-swamp') continue;
      if (c.cardId === 'castle' && (isBridge(u.pos) || isLava(u.pos))) continue;
      const side = fa.who === 'all' || (fa.who === 'allies') === (u.owner === q);
      if (side && matches(u, fa.filter)) out.push(fa.mods);
    }
  }
  for (const o of s.units) {
    if (!AURA_CARDS.has(o.cardId) || o.tokenOf) continue;
    for (const a of abilitiesOf(o)) {
      if (!a.aura) continue;
      const au = a.aura;
      if (o.uid === u.uid && !au.includeSelf) continue;
      const near = o.uid === u.uid || (au.area === 'adjacent' ? adjacent(o.pos, u.pos)
        : Math.abs(o.pos.c - u.pos.c) <= 1 && Math.abs(o.pos.r - u.pos.r) <= 1);
      const side = au.who === 'all' || (au.who === 'allies') === (o.owner === u.owner);
      if (near && side && matches(u, au.filter)) {
        // Spearwall needs another Warrior ally adjacent to the Tower Knight
        if (o.uid === u.uid && au.includeSelf && !s.units.some((x) => x.uid !== o.uid && x.owner === o.owner && adjacent(x.pos, o.pos) && matches(x, au.filter))) continue;
        out.push(au.mods);
      }
    }
  }
  return out;
}

export function amount(s: GameState, a: Amount, ctx: Ctx): number {
  if (typeof a === 'number') return a;
  if ('pct' in a) {
    const u = a.of === 'self' ? ctx.self : a.of === 'host' ? (ctx.host ?? ctx.self) : a.of === 'victim' ? ctx.victim : ctx.target;
    if (!u) return 0;
    const v = a.stat === 'atk' ? atkOf(s, u) : a.stat === 'hp' ? u.hp : a.stat === 'baseAtk' ? u.atk : a.stat === 'baseHp' ? u.maxHp : maxHpOf(s, u);
    return Math.floor((v * a.pct) / 100);
  }
  const p = ctx.player;
  let n = 0;
  switch (a.per) {
    case 'graveMonstersBoth': n = s.players.reduce((t, ps) => t + ps.graveyard.filter((c) => card(c.cardId).kind === 'monster').length, 0); break;
    case 'mySpellsOnField': n = s.players[p].spells.filter((x) => !x.faceDown).length + (s.players[p].field ? 1 : 0); break;
    case 'undeadOnField': n = s.units.filter((x) => def(x).types?.includes('Undead')).length; break;
    case 'dragonsAnywhere': n = s.units.filter((x) => def(x).types?.includes('Dragon')).length
      + s.players.reduce((t, ps) => t + ps.graveyard.filter((c) => card(c.cardId).types?.includes('Dragon')).length, 0); break;
    case 'myWarriors': n = s.units.filter((x) => x.owner === p && def(x).types?.includes('Warrior')).length; break;
    case 'maxEnergy': n = s.players[p].energyCap + s.players[p].energyCapBonus - 8; break;
    case 'enemiesAroundSelf': n = ctx.self ? s.units.filter((x) => x.owner !== ctx.self!.owner && Math.abs(x.pos.c - ctx.self!.pos.c) <= 1 && Math.abs(x.pos.r - ctx.self!.pos.r) <= 1).length : 0; break;
    case 'highestPriestLevel': n = Math.max(1, ...s.units.filter((x) => x.owner === p && def(x).types?.includes('Priest')).map((x) => def(x).level ?? 1)); break; // printed stats assume a cap of 8 (Svarog)
    case 'adjacentBeastInsectAllies': n = ctx.self ? s.units.filter((x) => x.owner === ctx.self!.owner && x.uid !== ctx.self!.uid
      && adjacent(x.pos, ctx.self!.pos) && (def(x).types ?? []).some((t) => t === 'Beast' || t === 'Insect')).length : 0; break;
  }
  const base = a.base === 'atk' && ctx.self ? atkOf(s, ctx.self) : typeof a.base === 'number' ? a.base : 0;
  const v = base + n * a.each;
  return a.max !== undefined ? Math.min(v, a.max) : v;
}

function statMods(s: GameState, u: Unit, stat: 'atk' | 'maxHp' | 'speed'): { add: number; set?: number } {
  let add = 0;
  let set: number | undefined;
  const ctx: Ctx = { player: u.owner, self: u };
  for (const m of modsOn(s, u)) {
    const v = m[stat];
    if (v !== undefined) add += typeof v === 'number' ? v : amount(s, v as Amount, ctx);
  }
  for (const st of u.statuses) if (st.k === 'mod' && st.stat === stat) {
    if (st.set !== undefined) set = st.set; else add += st.n ?? 0;
  }
  return { add, set };
}

export function atkOf(s: GameState, u: Unit): number {
  const { add, set } = statMods(s, u, 'atk');
  let v = set ?? Math.max(0, u.atk + u.bonus.atk + add);
  if (def(u).id === 'flame-dancer' && isLava(u.pos)) v += 400;
  if (equipAbilities(s, u).some((x) => x.ability.name === 'Eagle Shield')) v = Math.floor(v / 2);
  return v;
}
export function maxHpOf(s: GameState, u: Unit): number {
  const { add, set } = statMods(s, u, 'maxHp');
  return set ?? Math.max(1, u.maxHp + u.bonus.maxHp + add);
}
// Exposure follows the creator's turns. Exempt types and non-swamp squares reset it.
export function swampOwner(s: GameState, u: Unit): PlayerId | undefined {
  const patch = s.terrain[key(u.pos)];
  if (isBridge(u.pos) || isLava(u.pos) || patch?.make === 'lava') return;
  if (!matches(u, { notTypes: ['Reptile','Insect','Rock','Flying'] })) return;
  if (patch?.make === 'swamp') return patch.owner;
  for(const p of [0,1] as PlayerId[]) if(!s.players[p].spellsNegated && s.players[p].field?.cardId==='the-great-swamp')return p;
}
export function clearExposure(s: GameState,u:Unit) {
  const st=u.statuses.find(x=>x.k==='swampExposure');
  if(st && swampOwner(s,u)!==st.owner)u.statuses=u.statuses.filter(x=>x!==st);
}

export function speedOf(s: GameState, u: Unit): number {
  if (['noMove', 'noAct', 'pinned', 'cannotActNext', 'dormant', 'holding', 'slumber', 'underground'].some((k) => hasStatus(u, k))) return 0;
  const { add, set } = statMods(s, u, 'speed');
  let v = Math.max(0, set ?? u.speed + u.bonus.speed + add - Number(swampOwner(s,u)!==undefined));
  for (const m of modsOn(s, u)) if (m.speedCap !== undefined) v = Math.min(v, m.speedCap);
  return v;
}
export function hasMod<K extends keyof Mods>(s: GameState, u: Unit, k: K): boolean {
  return modsOn(s, u).some((m) => !!m[k]);
}

// ---------------------------------------------------------------- damage, destruction

export interface Ctx {
  player: PlayerId; self?: Unit; target?: Unit; host?: Unit; attacker?: Unit; victim?: Unit; killer?: Unit;
  selection?: string; battle?: boolean; cell?: Cell; dir?: Cell; srcCard?: string;
}

export interface Hit { amount: number; tags: Tag[]; by: PlayerId; src?: Unit; isAttack?: boolean }

/** Applies a hit to a unit, through immunity, evasion, bonuses and reductions. Returns damage dealt. */
export function hitUnit(s: GameState, u: Unit, h: Hit, ev: GameEvent[]): number {
  if (!getUnit(s, u.uid)) return 0;
  if(h.by!==u.owner && h.tags.includes('spell') && !s.players[u.owner].spellsNegated &&
     s.players[u.owner].field?.cardId==='crystal-cave' && def(u).name.includes('Crystal')){
    ev.push({t:'immune',unit:u.uid});return 0;
  }
  if (hasStatus(u, 'immune') || hasStatus(u, 'underground')) { ev.push({ t: 'immune', unit: u.uid }); return 0; }
  const mods = modsOn(s, u);
  if (mods.some((m) => m.immune?.some((t) => h.tags.includes(t)))) { ev.push({ t: 'immune', unit: u.uid }); return 0; }
  const evade = mods.find((m) => m.evade)?.evade;
  if (evade && h.isAttack && !evade.unless?.some((t) => h.tags.includes(t)) && rand(s) * 100 < evade.pct) {
    ev.push({ t: 'evaded', unit: u.uid }); return 0;
  }
  let dmg = h.amount;
  if (h.src && h.isAttack) {
    const bonus = modsOn(s, h.src).flatMap((m) => m.bonusVs ?? []).filter((b) => matches(u, b.filter));
    if (bonus.length) dmg += Math.max(...bonus.map((b) => b.amount)); // one bonus applies, not several
  }
  for (const m of mods) for (const r of m.reduce ?? []) {
    if (r.tag && !h.tags.includes(r.tag)) continue;
    if (r.fromAttr && (!h.src || def(h.src).attribute !== r.fromAttr)) continue;
    dmg = Math.floor((dmg * (100 - r.pct)) / 100);
  }
  if (s.flags.calamity) dmg *= 2;                                    // Mark of Calamity
  u.hp -= dmg;
  if (dmg > 0 && u.tokenOf?.name === 'Pinwheel illusion') u.hp = 0;
  if (dmg > 0 && h.by !== u.owner) u.statuses = u.statuses.filter((x) => x.k !== 'dormant'); // Stone Guardian wakes
  if (dmg > 0 && h.src && getUnit(s, h.src.uid) && (hasStatus(h.src, 'bloodDrunk') || modsOn(s, h.src).some((m) => m.lifesteal))) {
    h.src.hp = Math.min(maxHpOf(s, h.src), h.src.hp + dmg);
  }
  ev.push({ t: 'damage', unit: u.uid, amount: dmg, hp: u.hp });
  if (dmg > 0) fire(s, 'damaged', u, { player: u.owner, self: u, attacker: h.src }, ev);
  // Core Crystal: Crystal monsters cannot drop below 1 HP while it stands (approximation of "below 0")
  if (u.hp <= 0 && u.tokenOf?.name !== 'Core Crystal' && def(u).name.includes('Crystal') && s.units.some((x) => x.owner === u.owner && x.tokenOf?.name === 'Core Crystal')) u.hp = 1;
  if (u.hp <= 0) destroyUnit(s, u, h.by, ev, h.src, { battle: h.isAttack, melee: !!h.isAttack && h.tags.includes('melee') });
  return dmg;
}

export function gainShards(s: GameState, p: PlayerId, n: number, ev: GameEvent[]) {
  const ps = s.players[p];
  ps.shards += n;
  while (ps.shards >= 16) { ps.shards -= 16; ps.talent += 1; ev.push({ t: 'talentForged', player: p }); } // 12.3
}

export function destroyUnit(s: GameState, u: Unit, by: PlayerId | null, ev: GameEvent[], killer?: Unit, opts: { banish?: boolean; tribute?: boolean; battle?: boolean; melee?: boolean } = {}) {
  if (!getUnit(s, u.uid)) return;
  const d = def(u);
  // Skeleton Archer respawn (C4): survives at 1 HP in slumber, once per card
  if (!opts.tribute && d.id === 'skeleton-archer' && !u.tokenOf && !u.uses['Respawn'] && !hasStatus(u, 'slumber')) {
    u.uses['Respawn'] = 1; u.hp = 1;
    u.statuses.push({ k: 'slumber', left: 99, owner: u.owner });
    ev.push({ t: 'slumber', unit: u.uid });
    return;
  }
  s.units = s.units.filter((x) => x.uid !== u.uid);
  ev.push({ t: 'destroyed', unit: u.uid, cardId: u.cardId, at: u.pos, by });
  const judged = !s.players[u.owner].spellsNegated && s.players[u.owner].spells.some(x=>x.card.cardId==='hells-judgement'&&x.host===u.uid)
  // equips on it go to their owners' graveyards (pins it held are released)
  for (const ps of s.players) {
    for (const sp of ps.spells.filter((x) => x.host === u.uid)) ps.graveyard.push(sp.card);
    ps.spells = ps.spells.filter((x) => x.host !== u.uid);
  }
  for (const o of s.units) o.statuses = o.statuses.filter((st) => st.src !== u.uid || st.k !== 'pinned');
  const banish = opts.banish || (killer && def(killer).id === 'paladin-rolan');
  if (!u.token) {
    s.corpses[key(u.pos)] = { cardId: u.cardId, owner: u.owner, token: false };   // 8.4
    const ci: CardInst = { ...(opts.battle ? {battleDeath:true} : {}), uid: u.uid, cardId: u.cardId, owner: u.owner };
    (banish ? s.players[u.owner].banished : s.players[u.owner].graveyard).push(ci);
  }
  if (by !== null && by !== u.owner && !u.token && d.cls !== 'hero' && !opts.tribute) gainShards(s, by, d.level ?? 0, ev); // 12.3-12.5
  if (d.cls === 'hero' && u.talent) {                                                    // 12.7
    if(judged)s.players[u.owner].talent++
    if (!judged) { s.players[other(u.owner)].talent += 1; ev.push({ t: 'talentLost', from: u.owner }); }
  }
  // released holders (Bonewheels) once what they pinned is gone
  for (const o of s.units) o.statuses = o.statuses.filter((st) => !(st.k === 'holding' && st.src === u.uid));
  // Chaos Witch Lamia, Spider Queen: a monster killed next to her becomes her Infested Spider
  const lamia = s.units.find((x) => def(x).id === 'chaos-witch-lamia' && !x.tokenOf && adjacent(x.pos, u.pos));
  if (lamia && !opts.tribute && fieldCount(s,lamia.owner)<FIELD_CAP) {
    delete s.corpses[key(u.pos)];
    const spider = placeUnit(s, null, lamia.owner, u.pos, ev, { name: 'Infested Spider', atk: 500, hp: 500, speed: 4, types: ['Insect'] }, 'chaos-witch-lamia');
    if (spider) spider.acted = true; // a spider born mid-battle waits a turn (otherwise spider deaths chain forever)
  }
  // Necromancer, Call of the Haunted (C3)
  if (!u.token && !opts.banish && (d.level ?? 0) <= 3 && d.types?.includes('Undead') && d.types?.includes('Warrior') && !s.flags[`haunt:${u.uid}`]
    && s.units.some((x) => x.owner === u.owner && def(x).id === 'necromancer' && !x.tokenOf)) {
    s.flags[`haunt:${u.uid}`] = 1;
    s.later.push({ when: 'nextOwnTurnStart', owner: u.owner, src: u.uid, cardId: u.cardId, dueTurn: s.players[u.owner].turnsTaken + 1,
      verbs: [{ v: 'summon', what: { card: { uid: u.uid }, from: ['graveyard'] }, where: 'summonRow', count: 1 }] });
  }
  // The Pursuer returns 2 turns later while its quarry lives
  if (d.id === 'the-pursuer' && !u.tokenOf && u.statuses.some((x) => x.k === 'quarry')) {
    const q = u.statuses.find((x) => x.k === 'quarry')!;
    s.later.push({ when: 'nextOwnTurnStart', owner: u.owner, src: u.uid, cardId: u.cardId, dueTurn: s.players[u.owner].turnsTaken + 2, target: q.src,
      verbs: [{ v: 'if', cond: { targetAlive: true }, do: [{ v: 'summon', what: { card: { uid: u.uid }, from: ['graveyard'] }, where: 'summonRow', count: 1 }] }] });
  }
  // Mimic killed in battle: the opponent takes a random card from your Graveyard
  if (u.tokenOf?.name === 'Mimic' && opts.battle && killer && s.players[u.owner].graveyard.length) {
    const gy = s.players[u.owner].graveyard;
    const [c] = gy.splice(Math.floor(rand(s) * gy.length), 1);
    s.players[killer.owner].hand.push({ ...c, owner: killer.owner });
  }
  // Core Crystal destroyed: every Crystal monster of its owner is stunned for 2 turns
  if (u.tokenOf?.name === 'Core Crystal') {
    for (const x of s.units) if (x.owner === u.owner && def(x).name.includes('Crystal')) x.statuses.push({ k: 'noAct', left: 2, owner: u.owner });
  }
  const ctx: Ctx = { player: u.owner, self: u, killer, cell: u.pos };
  if (u.cardId !== 'drowned-deckhand' || opts.melee) fire(s, 'destroyed', u, ctx, ev);
  for (const a of s.units.filter((x) => x.owner === u.owner)) fire(s, 'allyDestroyed', a, { player: a.owner, self: a, victim: u }, ev);
  for (const ps of s.players) if (!ps.spellsNegated) for (const sp of ps.spells.concat(ps.field ? [{ card: ps.field, castTurn: 0 }] : [])) {
    for (const ab of effectsOf(sp.card.cardId).abilities) {
      if (ab.on === 'allyDestroyed' && sp.card.owner === u.owner) {
        const key='trigger:'+sp.card.uid+':'+ab.name
        if(ab.perTurn&&s.flags[key]===s.turn)continue
        const before=ev.length
        runAbility(s, ab, { player: sp.card.owner, victim: u, srcCard: sp.card.uid }, ev, sp.card.uid)
        if(ab.perTurn&&ev.length>before)s.flags[key]=s.turn
      }
    }
  }
  if (killer && getUnit(s, killer.uid)) {
    fire(s, 'killedUnit', killer, { player: killer.owner, self: killer, target: u, victim: u, battle: opts.battle }, ev);
    // Demon Firesage, Soul Harvest
    if (def(killer).types?.includes('Fiend') && s.units.some((x) => x.owner === killer.owner && def(x).id === 'demon-firesage')) {
      s.players[killer.owner].energy += 1; gainShards(s, killer.owner, 1, ev);
    }
  }
}

// ---------------------------------------------------------------- triggers and verbs

/** Fires every ability on `u` (its own and its equips') listening for `on`. */
export function fire(s: GameState, on: Trigger, u: Unit, ctx: Ctx, ev: GameEvent[]) {
  const list: Source[] = abilitiesOf(u).map((ability) => ({ ability, holder: u }));
  list.push(...equipAbilities(s, u));
  for (const src of list) {
    const a = src.ability;
    if (a.on !== on || !a.do || (a.battleOnly && !ctx.battle)) continue;
    if (a.every && u.turnsOnField % a.every !== 0) continue;
    if (a.perDuel && (u.uses[a.name] ?? 0) >= a.perDuel) continue;
    if (a.perTurn && u.lastUsed[a.name] === s.players[u.owner].turnsTaken) continue;
    u.uses[a.name] = (u.uses[a.name] ?? 0) + 1;
    u.lastUsed[a.name] = s.players[u.owner].turnsTaken;
    const from = ev.length;
    runVerbs(s, a.do, { ...ctx, self: src.host ? (ctx.self ?? u) : (ctx.self ?? u), host: src.host }, ev, src.spellUid ?? u.uid);
    if (ev.length > from) ev.splice(from, 0, { t: 'trigger', unit: u.uid, name: a.name }); // the view names the effect that fired
  }
}

export function runAbility(s: GameState, a: Ability, ctx: Ctx, ev: GameEvent[], srcId: string) {
  if (a.do) runVerbs(s, a.do, ctx, ev, srcId);
}

function unitsIn(s: GameState, center: Cell, size: 1 | 2): Unit[] {
  return s.units.filter((x) => Math.abs(x.pos.c - center.c) <= size && Math.abs(x.pos.r - center.r) <= size);
}

export function select(s: GameState, sel: Sel, ctx: Ctx): Unit[] {
  const one = (u?: Unit) => (u && getUnit(s, u.uid) ? [getUnit(s, u.uid)!] : []);
  if (sel === 'self') return one(ctx.self);
  if (sel === 'target') return one(ctx.target);
  if (sel === 'attacker') return one(ctx.attacker);
  if (sel === 'victim') return one(ctx.victim);
  if (sel === 'killer') return one(ctx.killer);
  if (sel === 'host') return one(ctx.host);
  const side = (who: string, u: Unit) => who === 'all' || (who === 'allies') === (u.owner === ctx.player);
  if ('field' in sel) return s.units.filter((u) => side(sel.field, u) && matches(u, sel.filter));
  if ('pathToTarget' in sel) {
    const a = ctx.self?.pos, t = ctx.target;
    if (!a || !t || !getUnit(s, t.uid)) return [];
    const out = s.units.filter((u) => u.uid !== ctx.self!.uid && side(sel.who, u)
      && u.pos.c >= Math.min(a.c, t.pos.c) && u.pos.c <= Math.max(a.c, t.pos.c)
      && u.pos.r >= Math.min(a.r, t.pos.r) && u.pos.r <= Math.max(a.r, t.pos.r));
    return out;
  }
  if ('line' in sel) {
    const from = ctx.srcCard === 'crystal-dragon-malix' ? ctx.cell : ctx.self?.pos;
    const d = ctx.dir;
    if (!from || !d) return [];
    const out: Unit[] = [];
    for (let i = 1; i <= sel.line; i++) {
      const u = unitAt(s, { c: from.c + d.c * i, r: from.r + d.r * i });
      if (u && side(sel.who, u) && matches(u, sel.filter)) out.push(u);
    }
    return out;
  }
  const centre = sel.of === 'cell' ? ctx.cell : sel.of === 'target' ? ctx.target?.pos : sel.of === 'host' ? (ctx.host ?? ctx.self)?.pos : ctx.self?.pos;
  if (!centre) return [];
  const pool = sel.area === 'blast5' ? unitsIn(s, centre, 2) : unitsIn(s, centre, 1);
  const me = sel.of === 'host' ? (ctx.host ?? ctx.self) : ctx.self;
  return pool.filter((u) => (sel.area !== 'adjacent' || sel.of !== 'cell' || adjacent(centre, u.pos)) && (sel.includeSelf || u.uid !== me?.uid) && side(sel.who, u) && matches(u, sel.filter));
}

function freeAdjacent(s: GameState, c: Cell): Cell[] {
  const out: Cell[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    const p = { c: c.c + dc, r: c.r + dr };
    if ((dc || dr) && onPlayfield(p) && !unitAt(s, p) && !isLava(p) && !s.terrain[key(p)]?.make.match(/lava|blocked/)) out.push(p);
  }
  return out;
}

function takeCard(s: GameState, p: PlayerId, from: ('deck' | 'hand' | 'graveyard')[], pred: (c: CardInst) => boolean): CardInst | null {
  const ps = s.players[p];
  for (const f of from) {
    const pile = f === 'deck' ? ps.deck : f === 'hand' ? ps.hand : ps.graveyard;
    const i = f === 'graveyard' ? pile.map(pred).lastIndexOf(true) : pile.findIndex(pred);
    if (i >= 0) { const [c] = pile.splice(i, 1); if (f === 'deck') shuffle(s, ps.deck); return c; }
  }
  return null;
}

function cardPred(f: import('./effects').CardFilter | string | undefined) {
  return (c: CardInst) => {
    if (!f) return true;
    if (typeof f === 'string') return c.cardId === f;
    const d = card(c.cardId);
    if (f.id && c.cardId !== f.id) return false;
    if (f.battleDeath && !c.battleDeath) return false;
    if (f.uid && c.uid !== f.uid) return false;
    if (f.kind && d.kind !== f.kind && !(f.kind === 'spell' && d.kind === 'trap' && false)) return false;
    if (f.nameHas && !d.name.includes(f.nameHas)) return false;
    if (f.textHas && !d.text.includes(f.textHas)) return false;
    if (f.filter && d.kind === 'monster') {
      const fake = newUnit({ uid: '', cardId: c.cardId, owner: c.owner, pos: { c: 0, r: 0 }, hp: 1, atk: 0, speed: 0 });
      if (!matches(fake, f.filter)) return false;
    }
    return true;
  };
}

export function healCity(s:GameState,u:Unit,ev:GameEvent[]) {
  const ps=s.players[u.owner];
  if(ps.spellsNegated || ps.field?.cardId!=='city-of-the-gods'||def(u).attribute!=='Light')return;
  for(const ally of s.units)if(ally.owner===u.owner){
    const before=ally.hp;
    ally.hp=Math.min(maxHpOf(s,ally),ally.hp+600);
    if(ally.hp>before)ev.push({t:'heal',unit:ally.uid,amount:ally.hp-before,hp:ally.hp});
  }
}

export function placeUnit(s: GameState, ci: CardInst | null, owner: PlayerId, at: Cell, ev: GameEvent[], token?: import('./types').TokenStats, srcCard = 'core-crystal'): Unit | null {
  if (unitAt(s, at) || !onPlayfield(at)) return null;
  if (!token?.cannotAct && fieldCount(s,owner)>=FIELD_CAP){ev.push({t:'fieldFull',player:owner});return null}
  let u: Unit;
  if (token) {
    u = newUnit({ uid: `tok${s.nextTokenId++}`, cardId: srcCard, owner, pos: { ...at }, hp: token.hp, atk: token.atk, speed: token.speed,
      token: true, special: true, tokenOf: token });
    if (token.cannotAct) u.statuses.push({ k: 'noAct', left: 99, owner });
  } else {
    const d = card(ci!.cardId);
    u = newUnit({ uid: ci!.uid, cardId: ci!.cardId, owner, pos: { ...at }, hp: d.hp!, atk: d.atk!, speed: d.speed!, special: true, airborne: !!d.flying });
  }
  s.units.push(u);
  ev.push({ t: 'specialSummon', unit: u.uid, cardId: u.cardId, at, owner });
  if (ci && !token) {
    fire(s,'summoned',u,{player:owner,self:u},ev);
    healCity(s,u,ev);
  }
  return u;
}

export function runVerbs(s: GameState, verbs: Verb[], ctx: Ctx, ev: GameEvent[], srcId: string) {
  for (const v of verbs) runVerb(s, v, ctx, ev, srcId);
}

function runVerb(s: GameState, v: Verb, ctx: Ctx, ev: GameEvent[], srcId: string) {
  const p = ctx.player;
  switch (v.v) {
    case 'deal': {
      const n = amount(s, v.amount, ctx);
      const tags: Tag[] = v.tags ?? ['effect'];
      for (const u of select(s, v.to, ctx)) {
        const spear = ctx.host && s.players[p].spells.some(sp => sp.card.uid === srcId && sp.card.cardId === 'great-lightning-spear');
        const dealt = hitUnit(s, u, { amount: n, tags, by: p, src: ctx.self, isAttack: !!spear }, ev);
        if (dealt>0 && v.onHit) runVerbs(s,v.onHit,{...ctx,victim:u},ev,srcId);
        if (v.onKill && !getUnit(s, u.uid)) runVerbs(s, v.onKill, { ...ctx, victim: u }, ev, srcId);
      }
      break;
    }
    case 'heal':
      for (const u of select(s, v.to, ctx)) {
        const n = amount(s, v.amount, { ...ctx, target: ctx.target ?? u });
        u.hp = Math.min(maxHpOf(s, u), u.hp + n);
        ev.push({ t: 'heal', unit: u.uid, amount: n, hp: u.hp });
      }
      break;
    case 'infect':
      for (const u of select(s, v.to, ctx)) {
        if (modsOn(s, u).some((m) => m.immune?.includes('infection')) || hasStatus(u, 'immune')) continue;
        const cur = u.statuses.find((x) => x.k === 'infection');
        if (cur) cur.n = Math.max(cur.n ?? 0, v.n);                     // no stacking, highest N (13)
        else u.statuses.push({ k: 'infection', n: v.n, left: 99, owner: p });
        ev.push({ t: 'infected', unit: u.uid, n: v.n });
      }
      break;
    case 'restrict':
      for (const u of select(s, v.to, ctx)) {
        if (v.chance !== undefined && rand(s) * 100 >= v.chance) continue;
        if (v.status !== 'immune' && u.uid !== ctx.self?.uid && (hasStatus(u,'immune') ||
          (u.owner!==p && modsOn(s,u).some(m=>m.immune?.includes('effect'))))) continue;
        u.statuses.push({ k: v.status, left: v.turns, owner: p, src: ctx.self?.uid, n: v.n });
        ev.push({ t: 'status', unit: u.uid, k: v.status, turns: v.turns });
      }
      break;
    case 'modify':
      for (const u of select(s, v.to, ctx)) {
        const n = v.setTo ?? amount(s, v.amount, ctx);
        if (v.turns || v.setTo !== undefined) u.statuses.push({ k: 'mod', stat: v.stat, n, set: v.setTo, left: v.turns ?? 99, owner: p });
        else u.bonus[v.stat] += n;
        if (v.stat === 'maxHp' && n > 0 && !v.turns) u.hp += n;
        ev.push({ t: 'modify', unit: u.uid, stat: v.stat, n });
      }
      break;
    case 'knockBack':
      for (const u of select(s, v.to, ctx)) {
        const src = v.from === 'self' ? (ctx.host ?? ctx.self)?.pos ?? ctx.cell : v.from === 'attacker' ? ctx.attacker?.pos : ctx.victim?.pos;
        if (!src) continue;
        const to = { c: u.pos.c + Math.sign(u.pos.c - src.c), r: u.pos.r + Math.sign(u.pos.r - src.r) };
        if (u.owner !== p && hasMod(s, u, 'noForcedMove')) continue;
        if (onPlayfield(to) && !unitAt(s, to) && (!isLava(to) || u.airborne || def(u).firewalker)) {
          u.pos = to; ev.push({ t: 'knockBack', unit: u.uid, to });
        }
      }
      break;
    case 'move': {
      const me = ctx.self;
      if (v.to === 'towardSelf' && me) for (const u of select(s, v.who, ctx)) {
        const dc = Math.sign(me.pos.c - u.pos.c), dr = Math.sign(me.pos.r - u.pos.r);
        const to = Math.abs(me.pos.c - u.pos.c) >= Math.abs(me.pos.r - u.pos.r) ? { c: u.pos.c + dc, r: u.pos.r } : { c: u.pos.c, r: u.pos.r + dr };
        if (onPlayfield(to) && !unitAt(s, to) && !isLava(to)) { u.pos = to; ev.push({ t: 'moved', unit: u.uid, to }); }
      }
      if (v.to === 'swapChosenAlly' && me && ctx.target) { const t = ctx.target.pos; ctx.target.pos = me.pos; me.pos = t; ev.push({ t: 'swap', a: me.uid, b: ctx.target.uid }); }
      if (v.to === 'leap' && me && ctx.cell && !unitAt(s, ctx.cell)) { me.pos = ctx.cell; ev.push({ t: 'moved', unit: me.uid, to: ctx.cell }); }
      break;
    }
    case 'summon': {
      const at = ctx.cell ?? ctx.self?.pos;
      for (let i = 0; i < v.count; i++) {
        let cell: Cell | undefined;
        if (v.where === 'sameCell' || v.where === 'trapCell') cell = at && !unitAt(s, at) ? at : undefined;
        else if (v.where === 'adjacent' && at) cell = freeAdjacent(s, at)[0];
        else if (v.where === 'summonRow') for (let c = 1; c <= 5 && !cell; c++) { const x = { c, r: summonRow(p) }; if (!unitAt(s, x)) cell = x; }
        else if (v.where === 'chosen') cell = ctx.cell;
        else if (v.where === 'corpsesBlast5' && ctx.self) {
          const me = ctx.self.pos;
          const k = Object.keys(s.corpses).find((kk) => { const [c, r] = kk.split('-').map(Number); return Math.abs(c - me.c) <= 2 && Math.abs(r - me.r) <= 2 && !unitAt(s, { c, r }); });
          if (k) { const [c, r] = k.split('-').map(Number); cell = { c, r }; delete s.corpses[k]; }
        }
        if (!cell) break;
        const w = v.what;
        if (!('token' in w && w.token.cannotAct) && fieldCount(s, p) >= FIELD_CAP) { ev.push({ t: 'fieldFull', player: p }); break; }
        if ('token' in w) {
          const t = { ...w.token, ...(w.token.name === 'Bell Gargoyle Token' && ctx.self ? { atk: atkOf(s, ctx.self), speed: speedOf(s, ctx.self) } : {}), hp: w.token.hp === 'halfSelfHp' ? Math.ceil((ctx.self?.hp ?? 2) / 2) : w.token.hp };
          placeUnit(s, null, p, cell, ev, t, ctx.self?.cardId ?? ctx.srcCard ?? 'core-crystal');
        } else if ('copyOf' in w) {
          const src = ctx.target;
          if (!src) break;
          const d = def(src);
          placeUnit(s, null, p, cell, ev, { name: d.name, atk: d.atk!, hp: d.hp!, speed: d.speed!, types: d.types }, src.cardId);
        } else {
          const eligible=cardPred(w.card);
          const ci = takeCard(s,p,w.from,c=>eligible(c)&&(!ctx.selection||c.uid===ctx.selection));
          if (!ci) break;
          const u = placeUnit(s, ci, p, cell, ev);
          if (u && !v.canActNow) u.acted = true;
        }
      }
      break;
    }
    case 'destroy':
      for (const u of select(s, v.to, ctx)) {
        if (hasStatus(u, 'immune') || (u.owner!==p && modsOn(s,u).some(m=>m.immune?.includes('effect'))) || (v.marked && !hasStatus(u, v.marked))) continue;
        destroyUnit(s, u, p, ev, undefined, { banish: v.banish });
      }
      break;
    case 'draw': {
      const who = v.who === 'opponent' ? other(p) : p;
      for (let i = 0; i < v.count; i++) {
        let c: CardInst | null = null;
        if (!v.untilFound && (!v.from || (v.from === 'deck' && !v.filter))) c = s.players[who].deck.shift() ?? null;
        else if (v.from === 'oppGraveyard') c = takeCard(s, other(p), ['graveyard'], cardPred({...v.filter,uid:ctx.selection}));
        else c = takeCard(s, who, [v.from === 'graveyard' ? 'graveyard' : 'deck'],
          v.untilFound ? (x) => card(x.cardId).kind !== 'monster' : cardPred(v.filter));
        if (!c) { if (v.untilFound) shuffle(s, s.players[who].deck); break; }
        s.players[who].hand.push({ ...c, owner: who });
        ev.push({ t: 'search', player: who, from: v.from ?? 'deck' });
      }
      break;
    }
    case 'land':
      for (const u of select(s, v.to, ctx)) {
        if (!def(u).flying) continue;
        u.airborne = false;
        if (v.grounded) u.statuses.push({ k: 'grounded', left: v.grounded, owner: u.owner });
        ev.push({ t: 'landed', unit: u.uid });
        if (v.lavaKills && isLava(u.pos)) destroyUnit(s, u, p, ev);
      }
      break;
    case 'resource': {
      const who = v.who === 'me' ? p : other(p);
      const ps = s.players[who];
      if (v.steal) {
        const from = s.players[other(who)];
        const n = Math.min(v.talent ?? 0, from.talent);                  // C10
        from.talent -= n; ps.talent += n;
      } else if (v.talent) ps.talent += v.talent;
      if (v.shards) gainShards(s, who, v.shards, ev);
      if (v.energy) ps.energy += v.energy;
      if (v.energyCap) ps.energyCap += v.energyCap;
      ev.push({ t: 'resource', player: who });
      break;
    }
    case 'cell': {
      const at = ctx.cell;
      if (!at || isBridge(at)) break;                                    // 2.5 bridges cannot be transformed
      s.terrain[key(at)] = { make: v.make, left: v.turns ?? 99, owner: p };
      ev.push({ t: 'terrain', at, make: v.make });
      break;
    }
    case 'collapse': {                                                  // Collapsed Span: the whole Bridge goes down
      const at = ctx.cell;
      if (!at || !isBridge(at)) break;
      const span = BRIDGE_ROWS.map((r) => ({ c: at.c, r }));
      for (const c of span) s.terrain[key(c)] = { make: 'blocked', left: v.turns, owner: p };
      ev.push({ t: 'collapse', col: at.c, at });
      const foe = other(p);
      // every enemy on foot is thrown off to the nearest free cell on its own side of the river
      const rows = foe === 0 ? [7, 6, 5, 4] : [12, 13, 14, 15];
      for (const u of s.units.filter((x) => x.owner === foe && !(x.airborne && def(x).flying) && span.some((c) => eq(c, x.pos)))) {
        if (modsOn(s, u).some((m) => m.noForcedMove || m.immune?.includes('trap'))) continue;
        const free: Cell[] = [];
        for (const r of rows) for (let c = 1; c <= COLS; c++) if (!unitAt(s, { c, r }) && !s.terrain[key({ c, r })]?.make.match(/lava|blocked/)) free.push({ c, r });
        const to = free.sort((a, b) => manhattan(a, u.pos) - manhattan(b, u.pos))[0];
        if (to) { u.pos = to; ev.push({ t: 'knockBack', unit: u.uid, to }); }
      }
      break;
    }
    case 'negate':
      s.players[other(p)].spellsNegated = v.turns;
      s.players[p].spellsNegated = v.turns;
      break;
    case 'reveal':
      break; // trap reveals are computed by the view (Candle Bearer, Skull Lantern)
    case 'tribute': {
      const t = ctx.target;
      if (t && t.owner === p && t.uid !== ctx.self?.uid && matches(t, v.what)) destroyUnit(s, t, null, ev, undefined, { tribute: true });
      break;
    }
    case 'flag':
      s.flags[v.set] = 1;
      break;
    case 'destroyCards': {
      const opp = s.players[other(p)];
      for (let i = 0; i < v.count; i++) {
        const sp = opp.spells.filter((x) => !x.faceDown).pop() ?? opp.spells.pop();
        if (sp) {
          opp.spells = opp.spells.filter((x) => x !== sp);
          opp.graveyard.push(sp.card);
          ev.push({ t: 'cardDestroyed', cardId: sp.card.cardId });
          if (sp.card.cardId === 'ring-of-favor-and-protection' && sp.host) { const h = getUnit(s, sp.host); if (h) destroyUnit(s, h, p, ev); }
          continue;
        }
        const tr = opp.traps.find((x) => x.card);
        if (tr) { opp.graveyard.push(tr.card!); ev.push({ t: 'cardDestroyed', cardId: tr.card!.cardId }); tr.card = null; }
      }
      break;
    }
    case 'later': {
      const ps = s.players[p];
      s.later.push({ when: v.when, owner: p, src: srcId, cardId: ctx.self?.cardId ?? '', verbs: v.do, target: ctx.target?.uid,
        cell: ctx.self && ['basilisk','crystal-dragon-malix'].includes(ctx.self.cardId) ? ctx.self.pos : ctx.cell,
        dir: ctx.dir,
        dueTurn: v.when === 'nextOwnEndPhase' || v.when === 'nextOwnTurnStart' ? ps.turnsTaken + (ctx.self?.cardId === 'bell-gargoyle' ? 2 : 1) : v.when === 'thisEndPhase' ? ps.turnsTaken : s.turn + 1 });
      break;
    }
    case 'chance':
      if (rand(s) * 100 < v.pct) runVerbs(s, v.do, ctx, ev, srcId);
      break;
    case 'if': {
      const c = v.cond;
      let ok = false;
      if ('onLava' in c) ok = !!ctx.self && (isLava(ctx.self.pos)||s.terrain[key(ctx.self.pos)]?.make==='lava');
      else if ('control' in c) ok = s.units.some((u) => u.owner === p && matches(u, c.control));
      else if ('myAncientLower' in c) ok = s.players[p].ancientHp < s.players[other(p)].ancientHp;
      else if ('targetIs' in c) ok = !!ctx.target && matchesDead(ctx.target, c.targetIs);
      else if ('targetAlive' in c) ok = !!ctx.target && !!getUnit(s, ctx.target.uid);
      else if ('victimIs' in c) ok = !!ctx.victim && matchesDead(ctx.victim, c.victimIs);
      else if ('coin' in c) ok = rand(s) < 0.5;
      runVerbs(s, ok ? v.do : v.else ?? [], ctx, ev, srcId);
      break;
    }
  }
}

function matchesDead(u: Unit, f: Filter) { return matches(u, f); }

/** End Phase upkeep for the player whose turn is ending (13: End Phase effects resolve). */
export function endPhaseUpkeep(s: GameState, p: PlayerId, ev: GameEvent[]) {
  // triggers
  for (const u of [...s.units]) {
    if (!getUnit(s, u.uid)) continue;
    if (u.owner === p) fire(s, 'ownEndPhase', u, { player: u.owner, self: u }, ev);
    fire(s, 'anyEndPhase', u, { player: u.owner, self: u }, ev);
  }
  for(const owner of [0,1] as PlayerId[]) if(!s.players[owner].spellsNegated) for (const sp of s.players[owner].spells.concat(s.players[owner].field ? [{ card: s.players[owner].field!, castTurn: 0 }] : [])) {
    for (const ab of effectsOf(sp.card.cardId).abilities) if (ab.on === 'anyEndPhase' || (owner===p&&ab.on === 'ownEndPhase')) runAbility(s, ab, { player: owner }, ev, sp.card.uid);
  }
  // pinned units take their holder's ATK (Grab, Bonewheels, Crow Demon); Slime takes 30% max HP
  for (const u of [...s.units]) {
    for (const st of u.statuses.filter((x) => x.k === 'pinned' && x.owner === p)) {
      const holder = st.src ? getUnit(s, st.src) : undefined;
      if (holder) {
        hitUnit(s, u, { amount: atkOf(s, holder), tags: ['effect'], by: p, src: holder }, ev);
        if (holder.cardId === 'crow-demon' && !getUnit(s, u.uid)) {
          holder.statuses.push({ k: 'noMove', owner: p, left: 3 });
          ev.push({ t: 'status', unit: holder.uid, k: 'noMove', turns: 2 });
        }
      }
      else if (!st.src) hitUnit(s, u, { amount: Math.floor(maxHpOf(s, u) * 0.3), tags: ['trap'], by: p }, ev);
    }
  }
  for(const u of s.units) {
    clearExposure(s,u);
    if(swampOwner(s,u)!==p)continue;
    let st=u.statuses.find(x=>x.k==='swampExposure');
    if(!st){
      st={k:'swampExposure',n:0,left:99,owner:p};
      u.statuses.push(st);
    }
    st.n=Math.min(3,(st.n??0)+1);
    if(st.n===3&&!hasStatus(u,'infection'))runVerbs(s,[{v:'infect',to:'target',n:10}],{player:p,target:u},ev,'swamp');
  }
  // infection (13): every End Phase, plus extra ticks while a Gaping Dragon is out
  const extra = s.units.reduce((t, u) => t + (modsOn(s, u).find((m) => m.infectionTicksExtra)?.infectionTicksExtra ?? 0), 0);
  for (const u of [...s.units]) {
    const inf = u.statuses.find((x) => x.k === 'infection');
    if (!inf) continue;
    for (let i = 0; i <= extra && getUnit(s, u.uid); i++) {
      hitUnit(s, u, { amount: Math.floor((maxHpOf(s, u) * (inf.n ?? 0)) / 100), tags: ['infection'], by: inf.owner }, ev);
    }
  }
  // delayed effects due now
  const due = s.later.filter((l) => (l.when === 'opponentEndPhase' && l.owner !== p && s.turn >= l.dueTurn)
    || ((l.when === 'nextOwnEndPhase' || l.when === 'thisEndPhase') && l.owner === p && s.players[p].turnsTaken >= l.dueTurn));
  s.later = s.later.filter((l) => !due.includes(l));
  for (const l of due) {
    const self = getUnit(s, l.src);
    if (l.cardId === 'bell-gargoyle' && !self) continue;
    runVerbs(s, l.verbs as Verb[], { player: l.owner, self, target: l.target ? (getUnit(s, l.target) ?? ({ uid: l.target } as Unit)) : undefined, cell: l.cell, dir: l.dir, srcCard: l.cardId }, ev, l.src);
  }
  for (const u of s.units) { const m = maxHpOf(s, u); if (u.hp > m) u.hp = m; }
  for (const [k, t] of Object.entries(s.terrain)) if (t.owner === p && t.left < 99 && --t.left <= 0) delete s.terrain[k];
  const ps = s.players[p];
  for (const sp of ps.spells) if (sp.left !== undefined && !(sp.card.cardId === 'bountiful-sunlight' && sp.castTurn === s.turn)) sp.left -= 1;
  const expired = ps.spells.filter((sp) => (sp.left !== undefined && sp.left <= 0) || (sp.left === undefined && !sp.host && !sp.faceDown && isOneShot(sp.card.cardId)));
  for (const sp of expired) ps.graveyard.push(sp.card);
  ps.spells = ps.spells.filter((sp) => !expired.includes(sp));
  if (ps.spellsNegated > 0) ps.spellsNegated -= 1;
  ps.energyCapBonus = 0;
}

/** Normal and quick spells leave their cell at the end of the turn they were cast (10.2). */
export function isOneShot(cardId: string) {
  const t = card(cardId).spellType;
  return t === 'normal' || t === 'quick' || cardId === 'swarm' || cardId === 'chaos-storm'; // R9
}

/** Start-of-turn upkeep for player p. */
export function startTurnUpkeep(s: GameState, p: PlayerId, ev: GameEvent[]) {
  // Durations count the creator's turns (R5): a status made on your turn N runs out as your turn N+k
  // starts, so "for 1 turn" on an enemy covers the opponent's whole next turn.
  for (const u of s.units) {
    for (const st of u.statuses) if (st.owner === p && st.left < 99) st.left -= 1;
    u.statuses = u.statuses.filter((st) => st.left > 0);
  }
  for (const u of [...s.units]) {
    if (u.owner !== p || !getUnit(s, u.uid)) continue;
    u.turnsOnField += 1;
    u.attacksMade = 0;
    // Skeleton Archer slumber (C4): back to full HP if not hit since
    if (hasStatus(u, 'slumber')) { u.statuses = u.statuses.filter((x) => x.k !== 'slumber'); u.hp = maxHpOf(s, u); ev.push({ t: 'respawn', unit: u.uid }); }
    // Ghost/Banshee immunity ends at the start of your next turn (C7)
    u.statuses = u.statuses.filter((x) => !(x.k === 'immune' && x.owner === p));
    // Forced Landing (8.8, R2)
    const fl = effectsOf(u.cardId).forcedLanding;
    if (fl && fl.every > 0 && u.turnsOnField > 1 && (u.turnsOnField - 1) % fl.every === 0) {
      u.airborne = false;
      u.statuses.push({ k: 'noAct', left: 1, owner: p }, { k: 'grounded', left: 1, owner: p });
      ev.push({ t: 'forcedLanding', unit: u.uid });
      if (fl.lavaKills && isLava(u.pos)) destroyUnit(s, u, null, ev);
      continue;
    }
    fire(s, 'ownTurnStart', u, { player: p, self: u }, ev);
  }
  const ps = s.players[p];
  for (const u of [...s.units]) if (u.owner === p && u.tokenOf?.name === 'Core Crystal' && u.turnsOnField > 5) destroyUnit(s, u, null, ev);
  if (!ps.spellsNegated) for (const sp of ps.spells) for (const ab of effectsOf(sp.card.cardId).abilities) {
    if (ab.on === 'ownTurnStart' && !sp.host) runAbility(s, ab, { player: p, cell: sp.cell }, ev, sp.card.uid);
  }
  // Corruption, Sustain: pay 5% Ancient HP (a cost, not damage) or lose the card
  if(!ps.spellsNegated)for(const sp of ps.spells)if(sp.card.cardId==='corruption'&&sp.castTurn<s.turn)s.flags['sustain:'+sp.card.uid]=s.turn
  const due = s.later.filter((l) => l.when === 'nextOwnTurnStart' && l.owner === p && ps.turnsTaken >= l.dueTurn);
  s.later = s.later.filter((l) => !due.includes(l));
  for (const l of due) runVerbs(s, l.verbs as Verb[], { player: p, self: getUnit(s, l.src), target: l.target ? (getUnit(s, l.target) ?? ({ uid: l.target } as Unit)) : undefined }, ev, l.src);
}

export { ancientCell, manhattan };
