// Enumerates legal actions for the active player. Used by bots and the headless harness.
import { isLava, onOwnHalf } from './board';
import { card } from './cards';
import { effectsOf,modsOn,abilitiesOf, def, equipAbilities } from './interp';
import type { Aim } from './types';
import { SUSTAIN_COST,apply,abilityBlock, canAttack, canLandAt, castBlock, getUnit, reachable, summonBlock, summonCells, trapSetBlock } from './game';
import type { Action, Cell, GameState, PlayerId, Target } from './types';

export function attackTargets(s: GameState, uid: string, from: Cell): Target[] {
  const u = getUnit(s, uid)!;
  const out: Target[] = [];
  const opp: PlayerId = u.owner === 0 ? 1 : 0;
  if (canAttack(s, u, from, { ancient: opp })) out.push({ ancient: opp });
  for (const e of s.units) if (e.owner !== u.owner && canAttack(s, u, from, { unit: e.uid })) out.push({ unit: e.uid });
  return out;
}

/** Every legal 'act' for one unit: each reachable cell (or staying), land or not, each target or none. */
export function unitActions(s: GameState, uid: string): Action[] {
  const u = getUnit(s, uid)!;
  const flying = !!card(u.cardId).flying;
  const out: Action[] = [];
  const options: { path: Cell[]; end: Cell }[] = [{ path: [], end: u.pos }];
  for (const path of reachable(s, u).values()) options.push({ path, end: path[path.length - 1] });
  for (const { path, end } of options) {
    const lands = flying ? [false, true] : [false];
    for (const land of lands) {
      if (land && !path.length && !u.airborne) continue; // already landed and not moving: same as land:false
      // Attack legality depends on airborne state after the move.
      const probe = { ...u, pos: end, airborne: flying ? (path.length ? !land : u.airborne && !land) : false };
      const tmp = { ...s, units: s.units.map((x) => (x.uid === uid ? probe : x)) };
      if (land && !canLandAt(s, u, end)) continue; // cannot land on lava (8.7)
      out.push({ type: 'act', player: u.owner, unit: uid, path, land });
      for (const t of attackTargets(tmp, uid, end)) out.push({ type: 'act', player: u.owner, unit: uid, path, land, attack: t });
      const pu = tmp.units.find((x) => x.uid === uid)!;
      const actives = [...abilitiesOf(pu), ...equipAbilities(tmp, pu).map((x) => x.ability)].filter((a) => a.kind === 'active');
      for (const { name, target } of actives) for (const aim of aims(tmp, pu.owner, end).filter((x) => aimFits(target, x))) {
        const options = name==='Jolly Cooperation' ? tmp.players[pu.owner].hand.filter(c=>card(c.cardId).cls==='hero').map(c=>({...aim,card:c.uid})) : [aim]
        for(const chosen of options)if (!abilityBlock(tmp, pu, name, chosen, 'active')) out.push({ type: 'act', player: u.owner, unit: uid, path, land, ability: name, aim:chosen });
      }
    }
  }
  return out;
}

/** Drop aims an ability cannot use: a 'none' ability takes no aim, a unit ability only unit aims, and so on. */
function aimFits(target: string | undefined, aim: Aim | undefined): boolean {
  switch (target) {
    case 'none': return !aim;
    case 'enemyUnit': case 'allyUnit': case 'anyUnit': return !!aim?.unit;
    case 'cell': return !!aim?.cell;
    case 'direction': return !!aim?.dir;
    default: return true;
  }
}

/** Candidate aims for an ability or spell: no aim, every unit, cells and directions near `from`. */
export function aims(s: GameState, p: PlayerId, from?: Cell): (Aim | undefined)[] {
  const out: (Aim | undefined)[] = [undefined];
  for (const u of s.units) out.push({ unit: u.uid });
  if (from) {
    for (let dc = -1; dc <= 1; dc++) for (let dr = -1; dr <= 1; dr++) if (dc || dr) out.push({ dir: { c: dc, r: dr } });
    for (let dc = -3; dc <= 3; dc++) for (let dr = -3; dr <= 3; dr++) {
      const c = { c: from.c + dc, r: from.r + dr };
      if (c.c >= 1 && c.c <= 5 && c.r >= 4 && c.r <= 15 && Math.abs(dc) + Math.abs(dr) <= 3) out.push({ cell: c });
    }
  }
  return out;
}

export function legalActions(s: GameState): Action[] {
  if (s.phase === 'over') return [];
  const p = s.active;
  if (s.phase === 'setup') return [];
  const ps = s.players[p];
  const out: Action[] = [];
  const due=ps.spells.find(sp=>s.flags['sustain:'+sp.card.uid]===s.turn)
  if(due){
    if(ps.ancientHp>SUSTAIN_COST)out.push({type:'useSpell',player:p,card:due.card.uid,ability:'Sustain'})
    out.push({type:'useSpell',player:p,card:due.card.uid,ability:'Decline'})
    return out
  }
  if (s.phase === 'main1' || s.phase === 'main2') {
    const cells = summonCells(s, p);
    const seen = new Set<string>();
    for (const ci of ps.hand) {
      const def = card(ci.cardId);
      if (seen.has(ci.cardId)) continue; // identical copies give identical actions
      seen.add(ci.cardId);
      if(def.kind==='monster'){
        const allies=s.units.filter(u=>u.owner===p)
        if(def.types?.includes('Dragon'))for(const egg of allies.filter(u=>u.tokenOf?.name==='Dragon Egg')){
          const a:Action={type:'summon',player:p,card:ci.uid,tribute:egg.uid,at:egg.pos}
          try{apply(s,a);out.push(a)}catch{/* cap */}
        }
        if(def.attribute==='Dark'&&(def.level??0)>=5&&s.players.some(x=>x.field?.cardId==='the-abyss')&&s.flags['abyss:'+p]!==ps.turnsTaken){
          for(const first of allies)for(const second of (def.level??0)>=7?allies.filter(u=>u!==first):[undefined]){
            const a:Action={type:'summon',player:p,card:ci.uid,at:first.pos,tributes:second?[first.uid,second.uid]:[first.uid]}
            try{apply(s,a);out.push(a)}catch{/* cap */}
          }
        }
      }
      if (def.kind === 'monster' && !summonBlock(s, p, ci.cardId)) {
        const tribute=effectsOf(ci.cardId).tribute
        if(tribute){
          for(const u of s.units)if(u.owner===p&&u.cardId===tribute.of&&!summonBlock(s,p,ci.cardId,u.uid))
            out.push({type:'summon',player:p,card:ci.uid,at:u.pos,tribute:u.uid})
        }else for (const at of cells) out.push({ type: 'summon', player: p, card: ci.uid, at });
      }
      if (def.kind === 'spell') {
        const choices=ci.cardId==='divine-blessing'?ps.graveyard.filter(c=>card(c.cardId).kind==='monster').map(c=>({card:c.uid})):aims(s,p);
        for (const aim of choices) if (!castBlock(s, p, ci, aim)) out.push({ type: 'cast', player: p, card: ci.uid, aim });
      }
    }
  }
  for(const slot of ps.spells){
    if(slot.card.cardId==='corruption' && slot.castTurn!==s.turn && s.flags[slot.card.uid+':Raise the Dead']!==ps.turnsTaken)
      {
        const choice:Action={type:'useSpell',player:p,card:slot.card.uid,ability:'Raise the Dead'}
        try{apply(s,choice);out.push(choice)}catch{/* no summon available */}
      }
  }
  if (s.phase === 'battle') {
    for(const u of s.units)if(u.owner===p&&u.acted&&!u.summonedInMain2&&u.attacksMade>0&&modsOn(s,u).some(m=>(m.attacksPerTurn??1)>u.attacksMade))
      for(const attack of attackTargets(s,u.uid,u.pos))out.push({type:'act',player:p,unit:u.uid,attack})
    for (const u of s.units) if (u.owner === p && !u.acted && !u.summonedInMain2) out.push(...unitActions(s, u.uid));
  }
  for (const u of s.units) {
    if (u.owner !== p) continue;
    const anytime = [...abilitiesOf(u), ...equipAbilities(s, u).map((x) => x.ability)].filter((a) => a.kind === 'anytime');
    for (const a of anytime) {
      const candidates = a.name==='Arcane Knowledge'?s.players[p===0?1:0].graveyard.filter(c=>card(c.cardId).kind==='spell').map(c=>({card:c.uid})):a.target === 'anyUnit' || a.target === 'allyUnit' || a.target === 'enemyUnit' ? aims(s, p).filter((x) => x?.unit) : [undefined];
      for (const aim of candidates) if (!abilityBlock(s, u, a.name, aim, 'anytime')) out.push({ type: 'use', player: p, unit: u.uid, ability: a.name, aim });
    }
  }
  if (ps.talent > 0) {
    for (const u of s.units) {
      if (u.owner === p && !u.talent && def(u).cls === 'hero') out.push({ type: 'spendTalent', player: p, unit: u.uid });
    }
  }
  if (s.phase !== 'main2') out.push({ type: 'nextPhase', player: p });
  out.push({ type: 'endTurn', player: p });
  return out;
}

/** A default trap binding: three cells spread across your own half. */
export function defaultTrapCells(p: PlayerId, pick: (n: number) => number, trapIds: (string | undefined)[] = []): Cell[] {
  const pool: Cell[] = [];
  for (let c = 1; c <= 5; c++) for (let r = 4; r <= 15; r++) if (onOwnHalf(p, { c, r })) pool.push({ c, r });
  const out: Cell[] = [];
  for (let i = 0; i < 3; i++) {
    const ok = pool.filter((x) => !out.some((o) => o.c === x.c && o.r === x.r) && !(trapIds[i] && trapSetBlock(trapIds[i]!, x, p, out.map((cell, j) => ({ cardId: trapIds[j], cell })))));
    out.push(ok[pick(ok.length)]);
  }
  return out;
}
