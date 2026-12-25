import {classroom} from './lesson'
import {forecast,loss,recap,visibleState} from './forecast'
import {installHelp} from './help'
import {atkOf,maxHpOf,speedOf} from '../engine/interp'
let drill:ReturnType<typeof classroom>|null=null
let step=0
let preview:Action|null=null
let feedback=''
import {seesTrap} from '../engine/view'
import {account,accountBox,saved} from './account'
// Browser client (landscape, desktop + phone). Pure view over the engine: every move is an engine Action
// from legalActions(). UI brief 2026-12-22: the logical 5x18 board is drawn sideways (18 wide, 5 tall),
// you are always on the left, and nothing on screen is a dead end.
import { SUSTAIN_COST,apply, createGame, trapSetBlock } from '../engine/game';
import { legalActions as rawLegal, defaultTrapCells } from '../engine/legal';
import {castBlock,summonBlock} from '../engine/game'
import {aims} from '../engine/legal'
// Reducer snapshots are immutable. Every tile can share one legal move enumeration.
const cache=new WeakMap<GameState,{seat:PlayerId,actions:Action[]}>()
function legalActions(s:GameState){
 const old=cache.get(s)
 if(old?.seat===ME)return old.actions
 const actions=enumerate(s)
 cache.set(s,{seat:ME,actions})
 return actions
}
const enumerate = (s: GameState): Action[] => {
 if(s.active===ME)return rawLegal(Array.isArray(s.players[ME].deck)?s:visibleState(s,ME))
 if(s.phase==='setup'||s.phase==='over')return []
 const out:Action[]=[]
 for(const ci of s.players[ME].hand)if(card(ci.cardId).spellType==='quick'&&ci.cardId!=='silver-pendant'){
   for(const aim of aims(s,ME))if(!castBlock(s,ME,ci,aim))out.push({type:'cast',player:ME,card:ci.uid,aim})
 }
 return out
};
import { card, CARDS } from '../engine/cards';
import { EFFECTS } from '../cards/effects';
import { ancientCell, isBridge, isLava, onOwnHalf, eq, key, BRIDGE_COLS } from '../engine/board';
import { randInt } from '../engine/rng';
import type { Action, Aim, Cell, GameEvent, GameState, PlayerId, Target, Unit } from '../engine/types';
type CardDef = ReturnType<typeof card>;
import { BOTS } from '../sim/bots';
import { easyBot } from '../sim/easy';
import { BOT_INFO, hintFor, howToUse, LESSONS } from './howto';
import { SEARCH_BOTS } from '../sim/search';
import { ARCHETYPE_DECKS } from '../sim/archetypes';
import { STARTERS } from '../cards/starters';
import { randomDeck } from '../sim/decks';
import type { Bot } from '../sim/duel';
import { asset } from './theme/assets';

let ME: PlayerId = 1, AI: PlayerId = 0; // in PvP, ME is the seat the server gave us
const BOT_CHOICES: Record<string, { label: string; bot: Bot }> = {
  easy: { label: 'Easy', bot: easyBot },
  normal: { label: 'Normal', bot: BOTS.greedy },
  hard: { label: 'Hard', bot: SEARCH_BOTS.archetype },
};
const DECKS: Record<string, () => string[]> = {
  ...Object.fromEntries(Object.entries(STARTERS).map(([k, d]) => [k, () => d.cards])),
  ...Object.fromEntries(Object.entries(ARCHETYPE_DECKS).map(([k, d]) => [k, () => d])),
  random: () => randomDeck(Date.now() >>> 0),
};

type Sel = { kind: 'hand' | 'unit'; id: string } | null;
const ui = {
  screen: 'menu' as 'menu' | 'duel',
  mode: 'pve' as 'pve' | 'pvp', ws: null as WebSocket | null, code: '', joinCode: '', deadline: null as number | null, status: '',
  deck: 'vanguard', aiDeck: 'legion', level: 'easy',
  s: null as GameState | null,
  sel: null as Sel, picks: [] as Cell[],
  inspect: null as { cardId: string; unit?: string; enemy?: boolean } | null,
  setup: [] as Cell[], flying: false, lesson: -1, tips: true,
  log: [] as string[], busy: false, err: '', banner: '', bannerAt: 0, lastTurnKey: '',
  confirmEnd: false, botRng: { rng: 1 },
  pendingAct: null as Action | null,
  anim: false, speed: Number(localStorage.getItem('as-speed')) || 1,
};
const app = document.getElementById('app')!;
const h = (tag: string, attrs: Record<string, any> = {}, ...kids: (Node | string | null | false | undefined)[]) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'class') el.className = v; else if (k === 'style') el.setAttribute('style', v); else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of kids) if (c !== null && c !== false && c !== undefined) el.append(c);
  return el;
};
const bgImg = (k: string) => (asset(k) ? `background-image:url(${asset(k)})` : '');

// ---------- board geometry: a view transform only (the engine never knows) ----------
/** Logical row 1-18 -> screen column 1-18. You are always on the left. */
const sx = (r: number) => (ME === 1 ? 19 - r : r);
/** Logical column 1-5 -> screen row 1-5. */
const sy = (c: number) => c;

// ---------- engine helpers ----------
const unitAt = (s: GameState, c: Cell) => s.units.find((u) => eq(u.pos, c));
const unitById = (s: GameState, id: string) => s.units.find((u) => u.uid === id);
const posOfTarget = (s: GameState, t: Target): Cell | null => ('unit' in t ? unitById(s, t.unit)?.pos ?? null : ancientCell(t.ancient));
const aimCell = (s: GameState, aim: Aim | undefined, from?: Cell): Cell | null => {
  if (!aim) return null;
  if (aim.cell) return aim.cell;
  if (aim.unit) return unitById(s, aim.unit)?.pos ?? null;
  if (aim.dir && from) return { c: from.c + aim.dir.c, r: from.r + aim.dir.r };
  if (aim.ancient) return ancientCell(AI);
  return null;
};
/** The cells a player clicks, in order, to choose this action. */
function keyCells(s: GameState, a: Action): Cell[] {
  const out: (Cell | null)[] = [];
  switch (a.type) {
    case 'summon': out.push(a.at, a.tributes?.[1]?unitById(s,a.tributes[1])?.pos??null:aimCell(s, a.aim, a.at)); break;
    case 'cast': out.push(aimCell(s, a.aim)); break;
    case 'act': {
      const u = unitById(s, a.unit)!;
      const dest = a.path?.length ? a.path[a.path.length - 1] : u.pos;
      out.push(dest, a.attack ? posOfTarget(s, a.attack) : aimCell(s, a.aim, dest)); break;
    }
    case 'use': out.push(aimCell(s, a.aim, unitById(s, a.unit)?.pos)); break;
  }
  return out.filter((c): c is Cell => !!c);
}
const nm = (id: string) => { try { return card(id).name; } catch { return id; } };
const unitName = (u: Unit) => u.tokenOf?.name ?? nm(u.cardId);
const cardOf = (s: GameState, uid: string) => s.players[ME].hand.find((c) => c.uid === uid);
function label(s: GameState, a: Action): string {
  switch (a.type) {
    case 'summon': return `Summon ${nm(cardOf(s, a.card)?.cardId ?? '')}${a.tribute || a.tributes ? ' (tribute)' : ''}`;
    case 'cast': return a.aim?.card ? 'Revive '+nm(s.players[ME].graveyard.find(c=>c.uid===a.aim?.card)?.cardId??'') : `Cast ${nm(cardOf(s, a.card)?.cardId ?? '')}`;
    case 'act': {
      const parts: string[] = [];
      if (a.land) parts.push('Land');
      if (a.attack) parts.push('Attack ' + ('unit' in a.attack ? nm(unitById(s, a.attack.unit)?.cardId ?? '') : 'the Ancient'));
      if (a.ability) parts.push(a.ability+(a.aim?.card?' · '+nm(cardOf(s,a.aim.card)?.cardId??''):''));
      return parts.join(' + ') || (a.path?.length ? 'Move here and end' : 'Done: end this unit\u2019s action');
    }
    case 'use': return a.ability==='Arcane Knowledge'&&a.aim?.card ? 'Recover '+nm(s.players[AI].graveyard.find(c=>c.uid===a.aim?.card)?.cardId??'') : a.ability;
    case 'spendTalent': return `Unlock Talent`;
    case 'flipTrap': return `Flip trap`;
    default: return a.type;
  }
}
const who = (p: unknown) => (p === ME ? 'You' : 'Enemy');
const whose = (p: unknown) => (p === ME ? 'Your' : 'Enemy');
function describeEvent(s: GameState, e: GameEvent, after?: GameState): string | null {
  const un = (id: unknown) => { const u = unitById(s, String(id)) ?? (after && unitById(after, String(id))); return u ? unitName(u) : ''; };
  switch (e.t) {
    case 'summon': return `${who(e.player)} summoned ${nm(String(e.cardId ?? ''))}`;
    case 'specialSummon': return `${un(e.unit) || nm(String(e.cardId ?? ''))} Special Summoned (no Energy)`;
    case 'ability': return `${un(e.unit)} uses ${e.name}`;
    case 'collapse': return 'The Bridge collapses';
    case 'fieldFull': return `${whose(e.player)} field is full (10 monsters)`;
    case 'cast': return `${who(e.player)} cast ${nm(String(e.cardId ?? ''))}`;
    case 'attack': return `${un(e.unit)} attacks`;
    case 'damage': return `${un(e.unit) || 'A unit'} takes ${e.amount}`;
    case 'retaliate': return `${un(e.unit)} strikes back for ${e.amount}`;
    case 'ancientDamage': return `${whose(e.player)} Ancient takes ${e.amount} (${e.hp} left)`;
    case 'heal': return `${un(e.unit)} heals ${e.amount}`;
    case 'destroyed': return `${nm(String(e.cardId ?? ''))} destroyed`;
    case 'trap': return `Trap! ${nm(String(e.cardId ?? ''))}`;
    case 'turnStart': return `\u2014 ${whose(e.player)} turn \u2014`;
    case 'talentForged': return `${who(e.player)} forged a Talent`;
    case 'gameOver': return 'The duel is over';
    default: return null;
  }
}

// ---------- flow ----------
function startLesson(){
 drill=classroom();step=0;ui.screen='duel';ui.s=drill.state;ui.mode='pve';ui.lesson=-1;ui.sel=null;ui.picks=[];ui.log=[];ui.err='';ui.banner='';ui.inspect=null;ui.tips=true;feedback='';render()
}
function lessonPreview(task:ReturnType<typeof classroom>['lessons'][number]){
 let s=ui.s!
 for(const a of task.actions){
  if(a.type==='act'&&a.attack)return forecast(s,a)
  s=apply(s,a).state
 }
 return ''
}
function lessonStep(){
 const task=drill!.lessons[step]
 if(!task){toMenu();return}
 for(const a of task.actions){
  const before=ui.s!
  const result=apply(before,a)
  ui.s=result.state
  for(const e of result.events){const line=describeEvent(before,e,result.state);if(line)ui.log.unshift(line)}
  if(result.events.some(e=>e.t==='attack'))feedback=recap(result.events)
 }
 step++;render()
}
function startDuel() {
  const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  const decks: [string[], string[]] = [DECKS[ui.aiDeck](), DECKS[ui.deck]()];
  ui.botRng = { rng: (seed ^ 0x9e3779b9) >>> 0 };
  ui.s = createGame({ seed, decks }).state;
  const ai = ui.s.players[AI];
  doAct({ type: 'bindTraps', player: AI, cells: defaultTrapCells(AI, (n) => randInt(ui.botRng, n), ai.traps.map((t) => t.card?.cardId)) }, false);
  ui.screen = 'duel'; ui.setup = []; ui.log = []; ui.sel = null; ui.picks = []; ui.inspect = null; ui.lastTurnKey = '';
  ui.lesson = -1; ui.tips=true; feedback=''; preview=null;
  render();
}
function doAct(a: Action, rerender = true, approved=false) {
  if(drill)return
  if(!approved&&!ui.anim&&a.type==='act'&&a.attack&&a.player===ME){preview=a;render();return}
  if (ui.anim) return;
  if (ui.mode === 'pvp') { if(ui.pendingAct)return; ui.confirmEnd=false; ui.pendingAct = a; ui.ws?.send(JSON.stringify({ t: 'act', action: a })); ui.sel = null; ui.picks = []; return render(); }
  const before = ui.s!;
  let events: GameEvent[] = [];
  try {
    const r = apply(before, a);
    ui.s = r.state; ui.err = ''; events = r.events; feedback=recap(events);
    for (const e of r.events) { const d = describeEvent(before, e, r.state); if (d) ui.log.unshift(d); }
    ui.log = ui.log.slice(0, 12);
  } catch (e) { ui.err = String((e as Error).message ?? e); }
  if (a.type === 'summon' && a.player === ME && !ui.err) { const u = unitById(ui.s!, a.card); if (u) ui.inspect = { cardId: u.cardId, unit: u.uid }; }
  ui.sel = null; ui.picks = []; ui.confirmEnd = false;
  if (!rerender) return;
  render();
  playTransition(before, ui.s!, events, a).then(() => { render(); maybeBot(); });
}
function maybeBot() {
  if (ui.mode === 'pvp'||!ui.s) return;
  const s = ui.s!;
  if (s.phase === 'over' || s.phase === 'setup' || s.active !== AI || ui.busy) return;
  ui.busy = true; render();
  setTimeout(() => {
    const a = BOT_CHOICES[ui.level].bot(ui.s!, ui.botRng);
    ui.busy = false; doAct(a);
  }, 380 / ui.speed);
}

// ---------- selection ----------
function candidates(s: GameState): Action[] {
  if (!ui.sel || (s.active !== ME&&ui.sel.kind!=='hand')) return [];
  const all = legalActions(s).filter((a) => a.player === ME);
  const id = ui.sel.id;
  if (ui.sel.kind === 'hand') return all.filter((a) => (a.type === 'summon' || a.type === 'cast') && a.card === id);
  return all.filter((a) => (a.type === 'act' || a.type === 'use' || a.type === 'spendTalent') && a.unit === id);
}
function remaining(s: GameState) {
  return candidates(s).filter((a) => { const k = keyCells(s, a); return ui.picks.every((p, i) => k[i] && eq(k[i], p)); });
}
/** key -> 'move' | 'target' for the next click. */
function highlights(s: GameState): Map<string, 'move' | 'target'> {
  const m = new Map<string, 'move' | 'target'>(); const i = ui.picks.length;
  for (const a of remaining(s)) {
    const k = keyCells(s, a);
    if (k.length > i) {
      const isTarget = i > 0 || a.type === 'cast' || a.type === 'use';
      if (!m.has(key(k[i])) || isTarget) m.set(key(k[i]), isTarget ? 'target' : 'move');
    }
  }
  for (const k of standingTargets(s)) m.set(k, 'target');
  return m;
}
/** Targets the selected unit can hit from where it stands: shown and clickable at once, no need to click its own cell first. */
function standingTargets(s: GameState): Set<string> {
  const out = new Set<string>();
  const u = ui.sel?.kind === 'unit' && !ui.picks.length ? unitById(s, ui.sel.id) : undefined;
  if (!u) return out;
  for (const a of remaining(s)) {
    if (a.type !== 'act') continue;
    const k = keyCells(s, a);
    if (k.length < 2 || !eq(k[0], u.pos) || eq(k[1], u.pos)) continue;
    const foe = unitAt(s, k[1]);
    if (foe ? foe.owner !== ME : eq(k[1], ancientCell(AI))) out.add(key(k[1]));
  }
  return out;
}
/** Legal trap cells for the trap being placed now. */
function trapCellsFor(s: GameState, idx: number): Set<string> {
  const id = s.players[ME].traps[idx]?.card?.cardId;
  const out = new Set<string>();
  for (let c = 1; c <= 5; c++) for (let r = 4; r <= 15; r++) {
    const cell = { c, r };
    if (!onOwnHalf(ME, cell) || ui.setup.some((x) => eq(x, cell))) continue;
    if (isLava(cell) || (id && trapSetBlock(id, cell, ME, ui.setup.map((x, j) => ({ cardId: s.players[ME].traps[j].card?.cardId, cell: x }))))) continue;
    out.add(key(cell));
  }
  return out;
}
function placeTrap(c: Cell, el: HTMLElement) {
  const s = ui.s!;
  if (ui.flying || !trapCellsFor(s, ui.setup.length).has(key(c))) return;
  const big = document.querySelector('.trap-stage .bigcard') as HTMLElement | null;
  ui.flying = true;
  const finish = () => {
    ui.flying = false; ui.setup.push(c);
    if (ui.setup.length === 3) {
      doAct({ type: 'bindTraps', player: ME, cells: ui.setup }, false);
      ui.setup = [];
      render(); maybeBot();
    } else render();
  };
  if (!big || matchMedia('(prefers-reduced-motion: reduce)').matches) return finish();
  const a = big.getBoundingClientRect(), b = el.getBoundingClientRect();
  const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
  big.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${dx}px,${dy}px) scale(${b.width / a.width})`, opacity: 0.6 }], { duration: 420, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = finish;
}
function tapCell(c: Cell, el: HTMLElement) {
  const s = ui.s!;
  if (s.phase === 'setup') return placeTrap(c, el);
  if (ui.anim) return;
  const u = unitAt(s, c);
  const hl = highlights(s);
  if (ui.sel && hl.has(key(c))) {
    if (standingTargets(s).has(key(c))) ui.picks.push(unitById(s, ui.sel.id)!.pos);
    ui.picks.push(c);
    const rem = remaining(s);
    const done = rem.filter((a) => keyCells(s, a).length === ui.picks.length);
    if (rem.length === 1 && done.length === 1) return doAct(rem[0]);
    return render();
  }
  if (u) ui.inspect = { cardId: u.cardId, unit: u.uid };
  if (u && u.owner === ME && s.active === ME && (!u.acted||legalActions(s).some(a=>a.type==='act'&&a.unit===u.uid))) { ui.sel = { kind: 'unit', id: u.uid }; ui.picks = []; }
  else { ui.sel = null; ui.picks = []; if (!u) ui.inspect = null; }
  render();
}
function cancel() {
  if (ui.picks.length) ui.picks.pop(); else if (ui.sel) ui.sel = null; else ui.inspect = null;
  render();
}
function unacted(s: GameState) { return s.units.filter((u) => u.owner === ME && legalActions(s).some((a) => a.type === 'act' && a.unit === u.uid)); }
function cycleUnit() {
  const s = ui.s!; if (!s || s.active !== ME || s.phase !== 'battle') return;
  const list = unacted(s); if (!list.length) return;
  const i = list.findIndex((u) => ui.sel?.id === u.uid);
  const u = list[(i + 1) % list.length];
  ui.sel = { kind: 'unit', id: u.uid }; ui.picks = []; ui.inspect = { cardId: u.cardId, unit: u.uid };
  render();
}
addEventListener('keydown', (e) => {
  if (ui.screen !== 'duel') return;
  if(drill||preview){if(e.key==='Escape'){if(drill)toMenu();else{preview=null;render()}}return}
  if (e.key === 'Escape') { if (ui.lesson >= 0) { closeLessons(); return; } cancel(); }
  if (e.key === 'Tab' || e.key === ' ') { e.preventDefault(); cycleUnit(); }
});
addEventListener('contextmenu', (e) => { if (ui.screen === 'duel' && (ui.sel || ui.inspect)) { e.preventDefault(); cancel(); } });
function closeLessons() { ui.lesson = -1; localStorage.setItem('as-tutorial-seen', '1'); render(); }

// ---------- card panel (Yu-Gi-Oh style layout, our own frame and art) ----------
const ATTR_GLYPH: Record<string, string> = { Light: '\u2600', Dark: '\u263E', Fire: '\u2668', Water: '\u2248', Earth: '\u25C6', Wind: '\u2741' };
const glossary:Record<string,string>={
 'Talent Effect':'Unlock on a Hero by spending a Talent.',
 'Passive':'Applies automatically when its condition is met.',
 'Active':'Use this ability as a Battle action.',
 'Infection':'Loses the listed percentage of maximum HP every end phase.',
 'Firewalker':'May enter and remain on lava.',
 'Adjacent':'All eight surrounding squares, including diagonals.',
 'Blast':'Square area centered on the indicated cell.',
 'Reach':'Melee can hit airborne targets.',
 'Retaliate':'A surviving adjacent melee defender can strike back.',
 'Special Summon':'Place a monster through an effect, normally without Energy.',
 'Token':'Created by an effect. Leaves no corpse or Talent Shards.',
 'Quick':'Can also be played between enemy actions. Does not use the normal spell limit.',
 'Tribute':'Give up a unit to summon another.',
 'Evasion':'A chance to avoid a qualifying attack.',
 'Priest Effect':'Check the printed condition for a Priest or a Priest bonus.',
 'Flying':'Cross over units and lava. Land to attack an Ancient.'
}
function explain(text:string){
 return text.split(new RegExp('('+Object.keys(glossary).join('|')+')','g')).map(word=>Object.hasOwn(glossary,word)?h('span',{title:glossary[word]},word):word)
}
function cardPanel(cardId: string, u?: Unit, big = false): HTMLElement {
  const d: CardDef = card(cardId);
  const kind = d.kind === 'monster' ? d.cls : d.kind;
  const typeLine = d.kind === 'monster'
    ? `[ ${[...(d.types ?? []), ...(u?.extraTypes ?? [])].join(' / ')}${d.flying ? ' / Flying' : ''} ]`
    : `[ ${d.kind === 'trap' ? 'Trap' : 'Spell'}${d.spellType && d.spellType !== 'trap' ? ' \u00b7 ' + d.spellType[0].toUpperCase() + d.spellType.slice(1) : ''} ]`;
  const stars = d.kind === 'monster' ? '\u2605'.repeat(d.level ?? 0) : '';
  const s = ui.s;
  const equips = u && s ? s.players[u.owner].spells.filter((x) => x.host === u.uid).map((x) => nm(x.card.cardId)) : [];
  const status = u ? u.statuses.map((x) => statusName(x.k) + (x.n ? ` ${x.n}${x.k==='infection'?'%':''}` : '') + (x.left < 99 ? ` (${x.left})` : '')) : [];
  return h('div', { class: `cardpanel ${kind}${big ? ' bigcard' : ''}` },
    h('div', { class: 'cp-name' }, h('span', {}, u?.tokenOf?.name ?? d.name), h('span', { class: 'cp-attr', title: d.attribute ?? '' }, d.attribute ? ATTR_GLYPH[d.attribute] ?? d.attribute[0] : d.kind === 'trap' ? 'T' : 'S')),
    stars ? h('div', { class: 'cp-stars',title:'Level and normal Energy cost' }, stars) : null,
    h('div', { class: 'cp-art', style: bgImg('art/' + cardId) }, asset('art/' + cardId) ? null : h('span', {}, 'art coming')),
    h('div', { class: 'cp-text' },
      h('div', { class: 'cp-type' }, typeLine),
      h('div', { class: 'cp-effect' }, ...explain(d.text ?? '')),
      d.kind === 'monster' ? h('div', { class: 'cp-stats',title:'ATK is attack damage, HP is remaining life and SPD limits movement.' },
        h('span', {}, `ATK ${u&&s ? atkOf(s,u) : d.atk}`),
        h('span', {}, `HP ${u&&s ? `${u.hp} / ${maxHpOf(s,u)}` : d.hp}`),
        h('span', {}, `SPD ${u&&s ? speedOf(s,u) : d.speed}`),
        h('span', {}, d.attack === 'ranged' ? `Ranged ${d.range ?? ''}` : d.attack === 'melee' ? 'Melee' : 'Cannot attack')) : null,
      equips.length ? h('div', { class: 'cp-extra' }, 'Equipped: ' + equips.join(', ')) : null,
      status.length ? h('div', { class: 'cp-extra',title:'Numbers in brackets show remaining turns of the effect owner.' }, 'Status: ' + status.join(', ')) : null,
      u && u.airborne ? h('div', { class: 'cp-extra' }, 'Airborne: only ranged, Reach and area attacks hit it') : null));
}
const statusName = (k: string) => ({ swampExposure:'Swamp exposure (three ends cause Infection)',noMove:'Cannot move',noAct:'Cannot act',noAttack:'Cannot attack',infection: 'Infection', immobile: 'Immobilised', pinned: 'Immobilised', grounded: 'Grounded', mod: 'Modified', immune: 'Immune' } as Record<string, string>)[k] ?? k[0].toUpperCase() + k.slice(1);

// ---------- tooltip (hover only adds; click pins the full panel) ----------
const tip = h('div', { class: 'tip' }); document.body.append(tip);
function showTip(e: MouseEvent, text: string) { if(tip.dataset.held)return;tip.textContent = text; tip.style.display = 'block'; tip.style.left = Math.max(4,Math.min(e.clientX+14,innerWidth-tip.offsetWidth-6))+'px'; tip.style.top = Math.max(4,Math.min(e.clientY+14,innerHeight-tip.offsetHeight-6))+'px'; }
const hideTip = () => { if(!tip.dataset.held)tip.style.display='none' };
installHelp(app,tip)

// ---------- render ----------
function render() {
  hideTip();
  // keep the scroll position of the board and hand (small screens) across redraws
  const keep = ['.board-wrap', '.hand'].map((q) => { const e = document.querySelector(q); return [q, e?.scrollLeft ?? 0, e?.scrollTop ?? 0] as const; });
  queueMicrotask(() => { for (const [q, x, y] of keep) { const e = document.querySelector(q); if (e) { e.scrollLeft = x; e.scrollTop = y; } } });
  app.innerHTML = '';
  app.className = '';
  if (ui.screen === 'menu') return renderMenu();
  const s = ui.s!; const me = s.players[ME], ai = s.players[AI];
  const setupMine = s.phase === 'setup' && !me.traps[0].coord;
  // turn banner
  const tk = `${s.turn}-${s.active}`;
  if (!drill && s.phase !== 'setup' && s.phase !== 'over' && tk !== ui.lastTurnKey) {
    ui.lastTurnKey = tk; ui.banner = s.active === ME ? `Turn ${s.turn}: your turn` : `Turn ${s.turn}: enemy turn`; ui.bannerAt = Date.now();
    setTimeout(() => { if (Date.now() - ui.bannerAt >= 1400) { ui.banner = ''; if (!ui.anim) render(); } }, 1450);
  }
  const hl = setupMine ? new Map<string, 'move' | 'target'>() : highlights(s);
  const trapOk = setupMine ? trapCellsFor(s, ui.setup.length) : new Set<string>();
  const selUnit = ui.sel?.kind === 'unit' ? unitById(s, ui.sel.id) : undefined;

  app.append(hud(s, AI, false));

  // board
  const wrap = h('div', { class: 'board-wrap' });
  const board = h('div', { class: 'board' + (setupMine ? ' setup' : '') + (selUnit ? ' selecting' : '') });
  const myTraps = new Map(me.traps.filter((t) => t.coord).map((t) => [key(t.coord!), t] as const));
  ui.setup.forEach((c) => myTraps.set(key(c), null as any));
  const visibleTrap=(t:typeof ai.traps[number])=>!!t.coord&&(t.revealed||seesTrap(s,ME,t.coord))
  const enemyRevealed = new Map(ai.traps.filter(visibleTrap).map(t=>[key(t.coord!),t]));
  for (let r = 1; r <= 18; r++) for (let c = 1; c <= 5; c++) {
    const cell = { c, r }; const k = key(cell); const terr = s.terrain[k]?.make;
    const home = r <= 3 || r >= 16;
    let cls = 'cell';
    if (home) cls += ' home'; else if (terr) cls += ' ' + terr; else if (isLava(cell)) cls += ' lava'; else if (isBridge(cell)) cls += ' bridge';
    if (isBridge(cell)) { if (r === 8) cls += ' bridge-a'; if (r === 11) cls += ' bridge-b'; }
    if (!home && (r === 4 || r === 15)) cls += ' summonrow';
    if (setupMine) cls += trapOk.has(k) ? ' legal' : ' excluded';
    const hk = hl.get(k);
    if (hk) cls += hk === 'target' ? (unitAt(s, cell)?.owner === ME ? ' hl tgt ally' : ' hl tgt') : ' hl';
    else if (selUnit && !home && ui.picks.length === 0 && (isLava(cell) || unitAt(s, cell))) cls += ' blocked-why';
    const tile = terr === 'swamp' ? 'tile/swamp' : cls.includes(' lava') ? 'tile/lava' : cls.includes(' bridge') ? 'tile/bridge' : home ? 'tile/home' : 'tile/plain';
    const el = h('div', { class: cls, 'data-k': k, style: `grid-column:${sx(r)};grid-row:${sy(c)};${bgImg(tile)}` });
    el.addEventListener('click', () => tapCell(cell, el));
    if (hk) { el.addEventListener('mouseenter', (e) => hoverCell(cell, e)); el.addEventListener('mouseleave', clearHover); }
    else if (ui.sel) { el.addEventListener('mouseenter', () => hoverIllegal(cell)); el.addEventListener('mouseleave', clearHover); }
    if (myTraps.has(k)) el.append(h('div', { class: 'trapmark', title: 'Your trap (face down)' }));
    if (enemyRevealed.has(k)) el.append(h('div', { class: 'trapmark used', title: enemyRevealed.get(k)?.card ? 'Armed: '+nm(enemyRevealed.get(k)!.card!.cardId) : 'Sprung enemy trap' }));
    if (s.corpses[k]) el.append(h('div', { class: 'corpse', title: 'Corpse (does not block movement)' }));
    const u = unitAt(s, cell);
    if (u) el.append(unitTile(s, u, selUnit?.uid === u.uid));
    for (const p of [0, 1] as PlayerId[]) if (eq(ancientCell(p), cell)) el.append(ancientTile(s, p, hl.has(k)));
    // spell cells (row 2 / 17) and trap cells (row 1 / 18): the Yu-Gi-Oh back rows
    for (const p of [0, 1] as PlayerId[]) {
      const ps = s.players[p];
      if (r === (p === 0 ? 2 : 17) && ps.spells[c - 1]) {
        const sp = ps.spells[c - 1];
        el.append(h('div', { class: `zone ${sp.faceDown && p !== ME ? 'facedown' : ''}`, style: sp.faceDown && p !== ME ? bgImg('card/back') : bgImg('art/' + sp.card.cardId), onmouseenter: (e: MouseEvent) => showTip(e, sp.faceDown && p !== ME ? 'Face-down spell' : nm(sp.card.cardId)), onmouseleave: hideTip, onclick: (e: Event) => { e.stopPropagation(); if (!(sp.faceDown && p !== ME)) { ui.inspect = { cardId: sp.card.cardId, enemy: p !== ME }; render(); } } }));
      }
      if (r === (p === 0 ? 1 : 18) && c >= 2 && c <= 4) {
        const t = ps.traps[c - 2];
        if (t) el.append(h('div', { class: `zone trapzone ${t.card || (p !== ME && (t as any).armed) ? 'armed' : 'spent'}`, style: bgImg('card/back'), onmouseenter: (e: MouseEvent) => showTip(e, (p===ME||visibleTrap(t)) && t.card ? `Trap: ${nm(t.card.cardId)}` : t.card || (t as any).armed ? 'Armed trap' : 'Trap used'), onmouseleave: hideTip, onclick: (e: Event) => { e.stopPropagation(); if ((p===ME||visibleTrap(t)) && t.card) { ui.inspect = { cardId: t.card.cardId }; render(); } } }));
      }
      if (r === (p === 0 ? 1 : 18) && c === 5 && ps.field) el.append(h('div', { class: 'zone', style: bgImg('art/' + ps.field.cardId), title: 'Field spell: ' + nm(ps.field.cardId) }));
    }
    board.append(el);
  }
  // bridge banners: who holds each bridge (11.2)
  BRIDGE_COLS.forEach((bc, i) => {
    const holder = me.bridges[i] ? 'mine' : ai.bridges[i] ? 'enemy' : 'none';
    for (const r of [8, 11]) board.append(h('div', { class: `banner ${holder}`, 'data-bridge': String(i), style: `grid-column:${sx(r)};grid-row:${sy(bc)}`, title: holder === 'none' ? 'Bridge: nobody holds it' : holder === 'mine' ? 'Bridge: yours' : 'Bridge: enemy holds it' }));
  });
  wrap.append(board);
  app.append(wrap);

  if (s.phase === 'setup' && !setupMine) app.append(h('div', { class: 'toast' }, 'Waiting for the opponent to place traps\u2026'));

  app.append(hud(s, ME, true));
  if(drill){
    wrap.inert=true;app.classList.add('in-training')
    app.querySelectorAll('button').forEach(b=>b.hidden=true)
    const next=drill.lessons[step]
    app.append(h('section',{class:'training','aria-live':'polite'},
      h('b',{},next?'Step '+(step+1)+' / 6':'Training complete'),
      h('span',{},next?next.why+(step===5?' '+lessonPreview(next):''):(feedback+'. You crossed the bridge and attacked. In a full duel, destroy the enemy Ancient.')),
      h('button',{class:'primary',onclick:lessonStep},next?.button??'Back to menu'),
      next?h('button',{class:'ghost',onclick:toMenu},'Exit lesson'):null))
    queueMicrotask(()=>{wrap.scrollLeft=Math.max(0,wrap.scrollWidth*(step<3?0.21:0.5)-wrap.clientWidth/2)})
    app.append(h('div',{class:'rotate'},'Turn your device sideways to play.'))
    return
  }
  if(feedback&&s.phase!=='over')app.append(h('div',{class:'combat-note','aria-live':'polite'},feedback))
  app.append(controls(s));
  app.append(handRow(s));
  // right column: reserved for the card you are looking at and the log, so nothing ever covers the board
  const side = h('div', { class: 'side' });
  const seen = ui.inspect?.unit ? unitById(s, ui.inspect.unit) : undefined;
  const enemyCard = seen ? seen.owner !== ME : !!ui.inspect?.enemy;
  const close = () => { ui.inspect = null; render(); };
  if (setupMine) {
    const idx = ui.setup.length; const t = me.traps[idx]?.card;
    side.append(h('div', { class: 'trap-stage' },
      h('div', { class: 'stage-step' }, `Trap ${idx + 1} of 3`),
      h('div', { class: 'stage-hint' }, 'Choose a glowing cell on your half (left) to set this trap.'),
      t ? cardPanel(t.cardId, undefined, true) : null, t ? howTo(t.cardId, undefined, true) : null));
  } else if (ui.inspect && !enemyCard) {
    side.append(h('div', { class: 'inspector' }, cardPanel(ui.inspect.cardId, seen), howTo(ui.inspect.cardId, seen, true), h('button', { class: 'x', onclick: close }, 'Close (Esc)')));
  } else side.append(h('div', { class: 'side-empty' }, 'Click a card or a monster to read it here.'));
  if (setupMine || (ui.inspect && !enemyCard)) app.classList.add('side-open');
  side.append(h('div', { class: 'log' }, ui.err ? h('div', { class: 'err' }, '\u26A0 ' + ui.err) : null, ...ui.log.slice(0, 10).map((l) => h('div', {}, l))));
  app.append(side);
  // enemy cards open on the left, so your own card and the enemy's can be read without losing the board
  if (ui.inspect && enemyCard && !setupMine) {
    app.append(h('div', { class: 'inspector left' }, cardPanel(ui.inspect.cardId, seen), howTo(ui.inspect.cardId, seen, false), h('button', { class: 'x', onclick: close }, 'Close (Esc)')));
  }
  // choice popup: actions fully chosen by the clicks so far, or with no cell left to click
  const rem = remaining(s);
  const done = rem.filter((a) => keyCells(s, a).length === ui.picks.length);
  if (ui.sel && done.length && (done.length > 1 || done.some(a=>a.type==='use'&&a.ability==='Arcane Knowledge') || hl.size === 0 || ui.picks.length > 0)) {
    const committed = ui.sel.kind === 'unit' && ui.picks.length > 0;
    app.append(h('div', { class: 'choices' },
      h('div', { class: 'ch-title' }, ui.sel.kind === 'unit' ? (hl.size ? 'Attack: click a red outline. Or choose:' : 'What does this unit do?') : 'Choose'),
      ...done.map((a) => h('button', { class: a.type === 'act' && a.attack ? 'atk' : '', onclick: () => doAct(a), onmouseenter: () => { clearHover(); if (effectOf(s, a)) paintFootprint(footprint(s, a), false); }, onmouseleave: clearHover }, actIcon(a) + ' ' + label(s, a))),
      committed ? h('small', {}, 'The move is part of the same action (5.2): it happens together with what you pick here.') : null,
      h('button', { class: 'ghost', onclick: cancel }, 'Back (Esc)')));
  }
  if(preview){
    const action=preview
    app.append(h('div',{class:'scrim'},h('div',{class:'modal',role:'dialog'},
     h('h2',{},'Attack preview'),h('p',{},forecast(s,action)),
     h('p',{},'Surviving ground melee defenders usually strike back at half attack when adjacent.'),
     h('button',{class:'primary',onclick:()=>{if(preview===action){preview=null;doAct(action,true,true)}}},'Confirm attack'),
     h('button',{onclick:()=>{preview=null;render()}},'Cancel'))))
  }
  if (ui.banner) app.append(h('div', { class: 'phase-banner' }, ui.banner));
  if (s.phase === 'over') app.append(h('div', { class: 'scrim' }, h('div', { class: 'modal' },
    h('h2', {}, s.winner === ME ? 'Victory' : s.winner === AI ? 'Defeat' : 'Draw'), h('p', {}, String(s.winReason ?? '')),
    s.winner===AI?h('p',{},loss(s,ME)):null,
    h('p',{},ui.mode==='pvp'?ui.status:'Practice · no rewards'),h('button', { class: 'primary', onclick: toMenu }, 'Back to menu'))));
  if (ui.lesson >= 0) app.append(lessonBox());
  app.append(h('div', { class: 'rotate' }, h('div', {}, '\u21BB'), 'Turn your device sideways to play.'));
}
function toMenu() { ui.pendingAct=null;drill=null;preview=null;feedback='';ui.lesson=-1; if(ui.mode==='pvp')void account('me',render);ui.s=null; ui.anim=false;ui.busy=false;ui.confirmEnd=false;ui.ws?.close(); ui.ws = null; ui.mode = 'pve'; ui.deadline = null; ui.status = ''; ME = 1; AI = 0; ui.screen = 'menu'; render(); }
/** The tutorial: one page at a time, a ring on the part of the screen it talks about, Skip at any point. */
function lessonBox() {
  const l = LESSONS[ui.lesson], last = ui.lesson === LESSONS.length - 1;
  const go = (n: number) => () => { if (n >= LESSONS.length) closeLessons(); else { ui.lesson = n; render(); } };
  const box = h('div', { class: 'scrim lesson' });
  const card_ = h('div', { class: 'modal' },
    h('small', {}, `How to play \u00b7 ${ui.lesson + 1} of ${LESSONS.length}`),
    h('h2', {}, l.title), ...l.body.map((t) => h('p', {}, t)),
    h('div', { class: 'row' },
      last ? null : h('button', { class: 'ghost', onclick: closeLessons }, 'Skip tutorial'),
      h('span', { class: 'grow' }),
      ui.lesson ? h('button', { onclick: go(ui.lesson - 1) }, 'Back') : null,
      h('button', { class: 'primary', onclick: go(ui.lesson + 1) }, last ? (ui.screen === 'menu' ? 'Done' : 'Start playing') : 'Next')));
  box.append(card_);
  if (ui.screen === 'duel') requestAnimationFrame(() => {
    if (!box.isConnected) return;
    for (const el of l.show ? document.querySelectorAll(l.show) : []) {
      const r = el.getBoundingClientRect(); if (!r.width) continue;
      box.append(h('div', { class: 'ring', style: `left:${r.left - 6}px;top:${r.top - 6}px;width:${r.width + 12}px;height:${r.height + 12}px` }));
    }
  });
  return box;
}
function howTo(cardId: string, u: Unit | undefined, mine: boolean) {
  return h('div', { class: 'howto' }, h('b', {}, 'How to use it'), h('ul', {}, ...howToUse(cardId, { unit: u, mine }).map((t) => h('li', {}, t))));
}
function hud(s: GameState, p: PlayerId, mine: boolean) {
  const ps = s.players[p];
  const pips = h('span', { class: 'pips', 'data-pips': mine ? 'me' : 'enemy', title: `Energy ${ps.energy} of ${ps.energyCap}` },
    ...Array.from({ length: ps.energyCap }, (_, i) => h('i', { class: i < ps.energy ? 'on' : '' })));
  const hand = typeof ps.hand === 'number' ? ps.hand : ps.hand.length;
  const deck = typeof ps.deck === 'number' ? ps.deck : ps.deck.length;
  return h('div', { class: `hud ${mine ? 'mine' : 'enemy'}` },
    h('b', {}, mine ? 'You' : ui.mode === 'pvp' ? 'Opponent' : 'Enemy'),
    h('span', { class: 'anc-hp', title: 'Ancient HP' }, `Ancient ${ps.ancientHp}`),
    pips,
    h('span', { title: 'Talent, and Shards toward the next Talent' }, `Talent ${ps.talent} \u00b7 Shards ${ps.shards}/16`),
    h('span', {title:'Cards currently in hand'}, `Hand ${hand}`), h('span', {title:'Cards left to draw. You lose if you cannot draw.'}, `Deck ${deck}`),
    mine ? hint(s) : h('span', { class: 'grow' }),
    mine ? null : h('span', {class:'turn-clock',title:'Seconds remaining for the active player'}, ui.busy ? 'Enemy is thinking\u2026' : ui.deadline ? `${Math.max(0, Math.ceil((ui.deadline - Date.now()) / 1000))}s` : ''),
    mine ? null : h('button', { class: 'ghost', onclick: () => { ui.lesson = 0; render(); } }, 'Help'));
}
/** The next useful step, in your own bar so it never pushes the board around. */
function hint(s: GameState) {
  if (drill || !ui.tips || s.active !== ME || s.phase === 'setup' || s.phase === 'over') return null;
  const actions=legalActions(s)
  const canPlay=actions.some(a=>a.type==='summon'||a.type==='cast')
  if(!ui.sel){
    const ready=actions.find(a=>a.type==='act'&&a.attack&&'ancient' in a.attack)
    if(ready?.type==='act')return h('span',{class:'hint'},unitName(unitById(s,ready.unit)!)+' can attack the Ancient. Check the preview first.')
    const sustain=actions.find(a=>a.type==='useSpell'&&['Sustain','Decline'].includes(a.ability))
    if(sustain)return h('span',{class:'hint'},'Keep Corruption for 600 HP or destroy it before playing.')
    const pick=actions.find(a=>a.type==='summon')
    if(pick?.type==='summon'&&s.phase==='main1')return h('span',{class:'hint'},'You can summon '+nm(cardOf(s,pick.card)!.cardId)+' now and act in Battle.')
  }
  return h('span', { class: 'hint' }, hintFor(s.phase, { canPlay, left: s.phase === 'battle' ? unacted(s).length : 0, sel: !!ui.sel, picks: ui.picks.length }));
}
function controls(s: GameState) {
  const row = h('div', { class: 'controls' });
  if(ui.mode==='pvp'&&s.phase!=='over')row.append(h('button',{onclick:()=>{if(confirm('Leave without rewards?'))toMenu()}},'Leave'))
  if (s.phase === 'over' || s.phase === 'setup') return row;
  row.append(h('button', { class: 'ghost speed', title: 'Battle speed: how fast units walk and fight', onclick: () => { ui.speed = ui.speed >= 4 ? 1 : ui.speed * 2; localStorage.setItem('as-speed', String(ui.speed)); render(); } }, `Speed ${ui.speed}\u00d7`));
  row.append(h('button', { class: 'ghost', title: 'Show or hide the next-step hints', onclick: () => { ui.tips = !ui.tips; render(); } }, `Tips ${ui.tips ? 'on' : 'off'}`));
  if (s.active !== ME) { row.append(h('b', {}, ui.mode === 'pvp' ? "Opponent's turn" : "Enemy's turn")); return row; }
  const legal = legalActions(s);
  row.append(h('b', { class: 'phase',title:s.phase==='battle'?'Move and attack in the same action.':s.phase==='main1'?'Summon now to fight this turn.':'Summons in this phase wait until your next turn.' }, phaseName(s.phase)));
  if (s.phase === 'battle') {
    const left = unacted(s).length;
    row.append(h('span', { class: 'left', title: 'Tab or Space: jump to the next one' }, `Units left to act: ${left}`));
    if (left) row.append(h('button', { class: 'ghost', onclick: cycleUnit }, 'Next unit (Tab)'));
  }
  // Core Crystal is the one trap its owner may flip (R4)
  s.players[ME].traps.forEach((t, slot) => {
    if (t.card?.cardId === 'core-crystal' && t.coord && !unitAt(s, t.coord)) row.append(h('button', { onclick: () => doAct({ type: 'flipTrap', player: ME, slot } as Action) }, 'Flip Core Crystal'));
  });
  const next = legal.find((a) => a.type === 'nextPhase'); const end = legal.find((a) => a.type === 'endTurn');
  for (const a of legal.filter((x, i, all) => x.type === 'use' && !ui.sel && all.findIndex((y) => y.type === 'use' && y.unit === x.unit && y.ability === x.ability) === i)) row.append(h('button', { onclick: () => { ui.sel = { kind: 'unit', id: (a as any).unit }; render(); } }, `${nm(unitById(s, (a as any).unit)?.cardId ?? '')}: ${(a as any).ability}`));
  for (const a of legal.filter((x) => x.type === 'spendTalent' && !ui.sel)) row.append(h('button', { class: 'talent', onclick: () => doAct(a) }, `Unlock Talent: ${nm(unitById(s, (a as any).unit)?.cardId ?? '')}`));
  for(const a of legal)if(a.type==='useSpell')row.append(h('button',{onclick:()=>doAct(a)},a.ability==='Sustain'?'Pay '+SUSTAIN_COST+' HP':a.ability==='Decline'?'Destroy Corruption':a.ability))
  const nextLabel = s.phase === 'main1' ? 'To Battle Phase' : s.phase === 'battle' ? 'To Main Phase 2' : 'Next phase';
  row.append(next ? h('button', { onclick: () => doAct(next) }, nextLabel) : h('button', { disabled: true, title: 'No later phase this turn' }, nextLabel));
  if (end) {
    const left = s.phase === 'battle' || s.phase === 'main1' ? s.units.filter((u) => u.owner === ME && !u.acted).length : 0;
    const warn = [left ? `${left} unit${left > 1 ? 's' : ''} not acted` : '', s.players[ME].energy ? `${s.players[ME].energy} Energy unspent` : ''].filter(Boolean).join(', ');
    if (ui.confirmEnd && warn) row.append(h('span', { class: 'warn' }, warn + '.'), h('button', { class: 'primary', onclick: () => doAct(end) }, 'End turn anyway'), h('button', { class: 'ghost', onclick: () => { ui.confirmEnd = false; render(); } }, 'Keep playing'));
    else row.append(h('button', { class: 'primary', onclick: () => { if (warn) { ui.confirmEnd = true; render(); } else doAct(end); } }, 'End turn'));
  }
  return row;
}
function handRow(s: GameState) {
  const me = s.players[ME];
  const hand = h('div', { class: 'hand' });
  const legal = legalActions(s).filter((a) => a.player === ME && 'card' in a);
  const playable = new Set(legal.map((a) => (a as any).card));
  for (const ci of me.hand) {
    const d = card(ci.cardId);
    const sel = ui.sel?.kind === 'hand' && ui.sel.id === ci.uid;
    const ok = me.hand.some((x) => x.cardId === ci.cardId && playable.has(x.uid));
    const why=ok?'':s.phase==='setup'?'Set three traps first':s.active!==ME?'Only legal Quick spells between enemy actions':
      d.kind==='monster'?summonBlock(s,ME,d.id)??'No eligible summon cell or tribute':
      d.id==='silver-pendant'?'Redirection is unavailable':castBlock(s,ME,ci,undefined)??'No eligible target'
    hand.append(h('div', {
      title:d.name+(why?' · '+why:''),class: `card ${d.kind === 'monster' ? d.cls : d.kind}${sel ? ' sel' : ''}${ok ? '' : ' dim'}`,
      style: bgImg(d.kind === 'monster' ? 'frame/' + d.cls : 'frame/' + d.kind),
      onmouseenter: (e: MouseEvent) => { showTip(e, `${d.name}${d.kind === 'monster' ? ` \u00b7 costs ${d.level} Energy` : ''}${why ? ' \u2014 ' + why : ''}`); if (d.kind === 'monster') previewCost(d.level ?? 0); }, onmouseleave: () => { hideTip(); previewCost(0); },
      onclick: () => { ui.inspect = { cardId: d.id }; const same = me.hand.find((x) => x.cardId === ci.cardId && playable.has(x.uid)); ui.sel = same ? { kind: 'hand', id: same.uid } : null; ui.picks = []; render(); },
    },
      h('div', { class: 'c-art', style: bgImg('art/' + d.id) }),
      h('span', { class: 'c-cost' }, d.kind === 'monster' ? '\u2605' + d.level : d.kind === 'spell' ? 'Spell' : 'Trap'),
      h('span', { class: 'c-name' }, d.name),
      d.kind === 'monster' ? h('span', { class: 'c-stat' }, `${d.atk} / ${d.hp}`) : null));
  }
  if (!me.hand.length) hand.append(h('span', { class: 'empty' }, 'Your hand is empty.'));
  return hand;
}
function unitTile(s: GameState, u: Unit, selected: boolean) {
  const d = card(u.cardId);
  const mine = u.owner === ME;
  const canAct = mine && s.active === ME && s.phase === 'battle' && legalActions(s).some((a) => a.type === 'act' && a.unit === u.uid);
  // acted state only means something for the side whose turn it is
  const acted = u.owner === s.active && s.phase === 'battle' && (u.acted || (mine && !canAct));
  const st = u.statuses.map((x) => x.k);
  const statusGlyphs = [
    st.includes('infection') && h('i', { class: 'g inf', title: 'Infected' }, '\u2623'),
    (st.includes('immobile') || st.includes('pinned')) && h('i', { class: 'g imm', title: 'Immobilised' }, '\u26D3'),
    st.some((k) => k === 'immune') && h('i', { class: 'g imu', title: 'Immune' }, '\u26E8'),
    u.equips.length > 0 && h('i', { class: 'g eq', title: 'Equipped' }, '+'),
  ].filter(Boolean) as HTMLElement[];
  const cannot = d.attack === 'none' || !d.attack || u.tokenOf?.cannotAct;
  const atkIcon = cannot ? h('span', { class: 'role tl cannot', title: 'Cannot attack' }, asset('icon/melee') ? h('img', { src: asset('icon/melee')!, alt: '' }) : '\u2694')
    : d.attack === 'ranged' ? h('span', { class: 'role tl', title: `Ranged, range ${d.range}` }, asset('icon/ranged') ? h('img', { src: asset('icon/ranged')!, alt: '' }) : '\u27B3', h('b', {}, String(d.range ?? '')))
    : h('span', { class: 'role tl', title: 'Melee' }, asset('icon/melee') ? h('img', { src: asset('icon/melee')!, alt: '' }) : '\u2694');
  const wing = d.flying ? h('span', { class: `role tr ${u.airborne ? 'up' : 'down'}`, title: u.airborne ? 'Airborne · most melee attacks need Reach' : 'Landed' }, asset('icon/flying') ? h('img', { src: asset('icon/flying')!, alt: '' }) : 'W') : null;
  const limit=maxHpOf(s,u); const pct=Math.max(0,Math.min(100,100*u.hp/limit));
  const talentBadge = mine && s.players[ME].talent > 0 && d.cls === 'hero' && !u.talent ? h('span', { class: 'badge', title: 'You can spend a Talent on this Hero' }, 'T') : null;
  const el = h('div', {
    title:[unitName(u),atkOf(s,u)+' ATK',u.hp+'/'+limit+' HP',speedOf(s,u)+' Speed',...st].join(' · '),class: `unit ${d.cls} ${mine ? 'mine' : 'enemy'}${selected ? ' sel' : ''}${acted ? ' acted' : ''}${canAct ? ' ready' : ''}`, 'data-uid': u.uid,
    onmouseenter: (e: MouseEvent) => (e.currentTarget as HTMLElement).parentElement?.classList.contains('tgt') ? undefined : showTip(e, `${unitName(u)} \u00b7 ${atkOf(s,u)} ATK \u00b7 ${u.hp}/${limit} HP${u.airborne ? ' \u00b7 airborne' : ''}`), onmouseleave: hideTip,
  },
    h('div', { class: 'base' }),
    h('div', { class: 'aura' }),
    h('div', { class: 'portrait', style: bgImg('art/' + u.cardId) }, asset('art/' + u.cardId) ? null : h('span', {}, unitName(u).slice(0, 2))),
    atkIcon, wing,
    statusGlyphs.length ? h('span', { class: 'role bl' }, ...statusGlyphs) : null,
    h('span', { class: 'hpbar', title: `${u.hp} / ${limit} HP` }, h('i', { style: `width:${pct}%` })),
    talentBadge);
  return el;
}
function ancientTile(s: GameState, p: PlayerId, targetable: boolean) {
  const ps = s.players[p];
  const art = asset(ps.ancient === 'holy-ancient' ? 'ancient/holy' : 'ancient/dark');
  return h('div', { class: `ancient ${p === ME ? 'mine' : 'enemy'}${targetable ? ' target' : ''}`, 'data-ancient': String(p), title: `${p === ME ? 'Your' : 'Enemy'} Ancient: ${ps.ancientHp} HP. Can only be attacked from within 2 cells (9.4).` },
    art ? h('img', { src: art, alt: '' }) : null, h('span', {}, String(ps.ancientHp)));
}
const phaseName = (p: string) => ({ main1: 'Main Phase 1', battle: 'Battle Phase', main2: 'Main Phase 2' } as Record<string, string>)[p] ?? p;
function renderMenu() {
  const pick = (title: string, opts: Record<string, string>, cur: string, set: (k: string) => void) =>
    h('div', { class: 'pick' }, h('div', { class: 'pick-t' }, title), h('div', { class: 'row' }, ...Object.entries(opts).map(([k, l]) => h('button', { class: k === cur ? 'on' : '', onclick: () => { set(k); render(); } }, l))));
  const deckNames = Object.fromEntries(Object.keys(DECKS).map((k) => [k, STARTERS[k]?.name ?? k[0].toUpperCase() + k.slice(1)]));
  app.append(h('div', { class: 'menu', style: bgImg('bg/menu') },
    h('div', { class: 'menu-in' },
      h('h1', {}, 'Ancient Siege'),
      h('button',{class:'primary big',onclick:startLesson},'Learn by playing · 6 steps'),
      accountBox(render,deck=>online({t:'bot',deck,level:ui.level})),
      h('b',{},'Practice · no rewards. Bot difficulty also applies to earned games.'),
      pick('Your deck', deckNames, ui.deck, (k) => (ui.deck = k)),
      pick('Enemy deck', deckNames, ui.aiDeck, (k) => (ui.aiDeck = k)),
      pick('Enemy bot', Object.fromEntries(Object.entries(BOT_CHOICES).map(([k, v]) => [k, v.label])), ui.level, (k) => (ui.level = k)),
      h('div', { class: 'botinfo' }, h('b', {}, BOT_INFO[ui.level].style + '. '), BOT_INFO[ui.level].text),
      h('div', { class: 'row' }, h('button', { class: 'primary big', onclick: startDuel }, 'Start duel vs bot'), h('button', { class: 'big', onclick: () => { ui.lesson = 0; render(); } }, 'How to play')),
      h('div', { class: 'pick-t' }, 'PvP · saved deck only · sign in to earn packs'),
      h('div', { class: 'row' },
        h('button', { onclick: () => online({ t: 'create', deck: saved() }) }, 'Create room'),
        h('input', { placeholder: 'CODE', maxlength: '5', value: ui.joinCode, oninput: (e: Event) => (ui.joinCode = (e.target as HTMLInputElement).value) }),
        h('button', { onclick: () => online({ t: 'join', code: ui.joinCode, deck: saved() }) }, 'Join')),
      ui.status ? h('div', {}, ui.status) : null,
      h('small', {}, `${CARDS.length} cards \u00b7 ${CARDS.filter((c) => asset('art/' + c.id)).length} illustrated so far`))),
    ui.lesson >= 0 ? lessonBox() : '',
    h('div', { class: 'rotate' }, h('div', {}, '\u21BB'), 'Turn your device sideways to play.'));
}
// ---------- online (PvP) ----------
function serverUrl() {
  return `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}
function online(first: object) {
  if(!saved()){ui.status='Sign in first';return render()}
  ui.ws?.close()
  ui.status = 'Connecting\u2026'; render();
  let ws: WebSocket;
  try { ws = new WebSocket(serverUrl()); } catch { ui.status = 'Could not reach the game server.'; return render(); }
  ui.ws = ws;
  ws.onopen = () => ws.send(JSON.stringify(first));
  ws.onerror = () => { ui.status = 'Could not reach the game server. Online play needs the hosted server (coming in step 5).'; render(); };
  ws.onclose = () => { if (ui.mode === 'pvp' && ui.s?.phase !== 'over') { if(ui.ws===ws){toMenu();ui.status='Disconnected. No packs awarded.';render()} } };
  ws.onmessage = (ev) => {
    if(ui.ws!==ws)return
    const m = JSON.parse(String(ev.data));
    if (m.t === 'room') { ui.code = m.code; ME = m.seat; AI = (1 - m.seat) as PlayerId; ui.status = `Room ${m.code}: share this code. Waiting for opponent\u2026`; }
    if (m.t === 'error') { ui.pendingAct=null; ui.err = m.msg; ui.status = m.msg; }
    if(m.t==='reward')ui.status=m.msg
    if (m.t === 'opponentLeft' && ui.s?.phase!=='over'){toMenu();ui.status='Opponent disconnected. No packs awarded.'}
    if (m.t === 'state') {
      if (ui.screen !== 'duel') { ui.pendingAct=null;ui.screen = 'duel'; ui.mode = 'pvp'; ui.status='';ui.inspect=null;ui.setup = []; ui.sel = null; ui.picks = []; ui.log = [`Room ${ui.code}.`]; ui.lesson = -1; ui.tips=true; feedback=''; preview=null; }
      const prev = ui.s; const mine = ui.pendingAct; ui.pendingAct = null;
      preview=null;feedback=recap(m.events);ui.s = m.view; ui.deadline = m.deadline; ui.err = '';
      for (const e of m.events) { const d = describeEvent(prev ?? ui.s!, e, ui.s!); if (d) ui.log.unshift(d); }
      ui.log = ui.log.slice(0, 12);
      render();
      if (prev && prev.phase !== 'setup') playTransition(prev, ui.s!, m.events, mine ?? undefined).then(render);
      return;
    }
    render();
  };
}
setInterval(() => { if (ui.mode === 'pvp' && ui.deadline && ui.screen === 'duel') {
 const clock=document.querySelector('.turn-clock')
 if(clock)clock.textContent=Math.max(0,Math.ceil((ui.deadline-Date.now())/1000))+'s'
} }, 1000);
render();
void account('me',()=>{if(ui.screen==='menu')render()});

// The enemy card on the left never blocks the board: clicks pass through it, and it fades while the pointer is over it
document.addEventListener('mousemove', (e) => {
  const el = document.querySelector('.inspector.left') as HTMLElement | null;
  if (!el) return;
  const r = el.querySelector('.cardpanel')?.getBoundingClientRect();
  el.classList.toggle('see-through', !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom);
});


// ---------- part 3: moving and acting ----------
const actIcon = (a: Action) => a.type === 'act' ? (a.attack ? '\u2694' : a.ability ? '\u2726' : a.land ? '\u2B07' : '\u2713') : a.type === 'use' ? '\u2726' : a.type === 'summon' ? '\u2605' : a.type === 'cast' ? '\u2726' : '';
const cellEl = (c: Cell) => document.querySelector(`.cell[data-k="${key(c)}"]`) as HTMLElement | null;
const centre = (el: Element) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Hover a highlighted cell: draw the walking path, or preview the damage of an attack. */
function hoverCell(c: Cell, e: MouseEvent) {
  const s = ui.s!; if (!ui.sel || ui.anim) return;
  clearHover();
  if (standingTargets(s).has(key(c))) { // preview it as if the unit's own cell had been clicked first
    ui.picks = [unitById(s, ui.sel.id)!.pos];
    try { hoverCell(c, e); } finally { ui.picks = []; }
    return;
  }
  const i = ui.picks.length;
  const acts = remaining(s).filter((a) => { const k = keyCells(s, a); return k[i] && eq(k[i], c); });
  // path: the shortest move that ends here
  const moves = acts.filter((a): a is Extract<Action, { type: 'act' }> => a.type === 'act' && i === 0 && !!a.path?.length).sort((a, b) => a.path!.length - b.path!.length);
  if (moves.length) moves[0].path!.forEach((p, n) => { const el = cellEl(p); if (el) { el.classList.add('path'); el.style.setProperty('--step', String(n)); if (n === moves[0].path!.length - 1) el.classList.add('path-end'); } });
  // effect footprint: the area the effect would cover if aimed here
  const eff = acts.find((a) => effectOf(s, a) && (i > 0 || a.type !== 'act') && keyCells(s, a).length === i + 1);
  if (eff) paintFootprint(footprint(s, eff), false);
  // attack preview: simulate it (the engine is pure, so this changes nothing)
  const atk = acts.find((a) => a.type === 'act' && a.attack && keyCells(s, a).length === i + 1);
  if(atk)showTip(e,forecast(s,atk))
}
function clearHover() {
  document.querySelectorAll('.cell.path').forEach((el) => el.classList.remove('path', 'path-end'));
  document.querySelectorAll('.cell.fp').forEach((el) => el.classList.remove('fp', 'bad', 'centre'));
  hideTip();
}

function floatText(at: Element, text: string, cls: string, delay: number) {
  const p = centre(at);
  const el = h('div', { class: `float ${cls}`, style: `left:${p.x}px;top:${p.y}px` }, text);
  setTimeout(() => {
    document.body.append(el);
    el.animate([{ transform: 'translate(-50%,-30%) scale(.7)', opacity: 0 }, { transform: 'translate(-50%,-90%) scale(1.15)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-190%) scale(1)', opacity: 0 }], { duration: 1000, easing: 'ease-out' }).onfinish = () => el.remove();
  }, delay);
}

/**
 * Animate the change from `before` to `after` on the freshly rendered board (already showing `after`):
 * walking along the action's path (80-120 ms a cell), lunges for attacks, floating damage numbers,
 * fades for units removed and flashes for units moved by effects. Input waits until it ends (never > ~1.5 s).
 */
async function playTransition(before: GameState, after: GameState, events: GameEvent[], a?: Action) {
  if (before.phase !== 'setup') announce(before, after, events);
  if (reduced() || before.phase === 'setup') return;
  ui.anim = true;
  const sp = ui.speed;
  let t = 0; // ms until the main movement ends
  const actor = a && a.type === 'act' ? a.unit : null;
  const anims: Promise<unknown>[] = [];
  const board = document.querySelector('.board') as HTMLElement | null;
  try {
    // 1. movement
    for (const u of after.units) {
      const old = before.units.find((x) => x.uid === u.uid);
      const el = document.querySelector(`.unit[data-uid="${u.uid}"]`) as HTMLElement | null;
      const dest = cellEl(u.pos); if (!el || !dest) continue;
      if (!old) { // new arrival: summoned or special-summoned
        anims.push(el.animate([{ transform: 'scale(.2) translateY(-40%)', opacity: 0 }, { transform: 'scale(1.12)', opacity: 1, offset: .7 }, { transform: 'none', opacity: 1 }], { duration: 380 / sp, easing: 'ease-out' }).finished);
        continue;
      }
      if (eq(old.pos, u.pos)) continue;
      const d = centre(dest);
      const path = actor === u.uid && a && a.type === 'act' && a.path?.length ? [old.pos, ...a.path] : null;
      if (path) {
        const per = Math.max(80, Math.min(120, 1000 / path.length)) / sp;
        const frames = path.map((p) => { const e2 = cellEl(p); const q = e2 ? centre(e2) : d; return { transform: `translate(${q.x - d.x}px,${q.y - d.y}px)` }; });
        el.style.zIndex = '6';
        const an = el.animate(frames, { duration: per * (path.length - 1), easing: 'linear' });
        anims.push(an.finished.then(() => { el.style.zIndex = ''; }));
        t = Math.max(t, per * (path.length - 1));
      } else { // moved by an effect: fade out at the old cell, flash in at the new one
        const o = cellEl(old.pos);
        if (o) { const g = unitTile(before, old, false); g.classList.add('ghost'); o.append(g); g.animate([{ opacity: 1 }, { opacity: 0, transform: 'scale(.6)' }], { duration: 320 / sp }).onfinish = () => g.remove(); }
        anims.push(el.animate([{ opacity: 0, filter: 'brightness(3)' }, { opacity: 1, filter: 'brightness(2)', offset: .5 }, { opacity: 1, filter: 'none' }], { duration: 420 / sp }).finished);
        t = Math.max(t, 200 / sp);
      }
    }
    // 2. units removed: fade where they stood
    for (const old of before.units) if (!after.units.some((x) => x.uid === old.uid)) {
      const o = cellEl(old.pos); if (!o) continue;
      const g = unitTile(before, old, false); g.classList.add('ghost'); o.append(g);
      g.animate([{ opacity: 1, filter: 'none' }, { opacity: 1, filter: 'grayscale(1) brightness(2)', offset: .3 }, { opacity: 0, transform: 'scale(.5) rotate(-12deg)', filter: 'grayscale(1)' }], { duration: 650 / sp, delay: t + 160 / sp, fill: 'backwards' }).onfinish = () => g.remove();
    }
    // 3. attack lunge (after the walk), then the hit
    const atk = events.find((e) => e.t === 'attack');
    let hitAt = t;
    if (atk) {
      const au = after.units.find((u) => u.uid === atk.unit) ?? before.units.find((u) => u.uid === atk.unit);
      const ael = document.querySelector(`.unit[data-uid="${String(atk.unit)}"]`) as HTMLElement | null ?? (au ? cellEl(au.pos) : null);
      const tg = atk.target as Target;
      const tEl = 'unit' in tg ? (() => { const tu = after.units.find((u) => u.uid === tg.unit) ?? before.units.find((u) => u.uid === tg.unit); return tu ? cellEl(tu.pos) : null; })() : document.querySelector(`.ancient[data-ancient="${tg.ancient}"]`);
      if (ael && tEl && au) {
        const from = cellEl(au.pos)!; const A = centre(from), B = centre(tEl);
        const dx = (B.x - A.x) * 0.35, dy = (B.y - A.y) * 0.35;
        const ranged = card(au.cardId).attack === 'ranged';
        if (ranged) { // a bolt flies to the target
          const bolt = h('div', { class: 'bolt', style: `left:${A.x}px;top:${A.y}px` }); document.body.append(bolt);
          bolt.animate([{ transform: 'translate(-50%,-50%)', opacity: 0 }, { opacity: 1, offset: .1 }, { transform: `translate(calc(-50% + ${B.x - A.x}px), calc(-50% + ${B.y - A.y}px))`, opacity: 1 }], { duration: 260 / sp, delay: t, easing: 'ease-in', fill: 'backwards' }).onfinish = () => bolt.remove();
        } else {
          anims.push(ael.animate([{ transform: 'none' }, { transform: `translate(${dx}px,${dy}px) scale(1.08)`, offset: .45 }, { transform: 'none' }], { duration: 300 / sp, delay: t, easing: 'ease-in-out' }).finished);
        }
        tEl.animate([{ filter: 'none' }, { filter: 'brightness(2.2) saturate(.3)', offset: .3 }, { filter: 'none' }], { duration: 260 / sp, delay: t + 140 / sp });
        hitAt = t + 140 / sp;
      }
    }
    // 4. bridges changing hands flash their banners
    BRIDGE_COLS.forEach((_, i) => {
      const was = before.players[ME].bridges[i] ? 1 : before.players[AI].bridges[i] ? 2 : 0;
      const now = after.players[ME].bridges[i] ? 1 : after.players[AI].bridges[i] ? 2 : 0;
      if (was !== now) document.querySelectorAll(`.banner[data-bridge="${i}"]`).forEach((b) => b.animate([{ filter: 'brightness(1)', transform: 'scale(1)' }, { filter: 'brightness(3)', transform: 'scale(1.5)' }, { filter: 'brightness(1)', transform: 'scale(1)' }], { duration: 300 / sp, iterations: 3, delay: t }));
    });
    // 5. effects: one animation per verb, tinted by the source's attribute
    const src = events.find((e) => e.t === 'ability' || e.t === 'cast' || e.t === 'trap');
    if (src && !atk) {
      const srcCard = src.t === 'ability' ? (after.units.find((u) => u.uid === src.unit) ?? before.units.find((u) => u.uid === src.unit))?.cardId : String(src.cardId ?? '');
      const tint = tintOf(srcCard);
      const spotU = (uid: unknown) => { const u = after.units.find((x) => x.uid === uid) ?? before.units.find((x) => x.uid === uid); return u ? cellEl(u.pos) : null; };
      if (src.t === 'ability') { const c = spotU(src.unit); if (c) fx(c, 'cast', tint, t); }
      for (const e of events) {
        const at = e.t === 'terrain' ? cellEl(e.at as Cell) : spotU(e.unit);
        if (!at) continue;
        const kind = e.t === 'damage' ? 'burst' : e.t === 'heal' ? 'heal' : e.t === 'status' || e.t === 'pinned' ? 'chain' : e.t === 'infected' ? 'poison' : e.t === 'modify' ? (Number(e.n) >= 0 ? 'buff' : 'debuff') : e.t === 'terrain' ? 'terrain' : null;
        if (kind) fx(at, kind, tint, t + 120 / sp);
      }
      hitAt = Math.max(hitAt, t + 200 / sp);
    }
    // 6. floating numbers
    let retal = false;
    const spot = (uid: unknown) => { const u = after.units.find((x) => x.uid === uid) ?? before.units.find((x) => x.uid === uid); return u ? cellEl(u.pos) : null; };
    let n = 0;
    for (const e of events) {
      if (e.t === 'retaliate') { retal = true; const r = spot(e.unit), tg = spot(e.target); if (r && tg) { const A = centre(r), B = centre(tg); r.animate([{ transform: 'none' }, { transform: `translate(${(B.x - A.x) * .25}px,${(B.y - A.y) * .25}px)`, offset: .5 }, { transform: 'none' }], { duration: 240 / sp, delay: hitAt + 200 / sp }); } continue; }
      const delay = hitAt + (retal ? 320 : 0) / sp + n * 60;
      if (e.t === 'damage') { const el = spot(e.unit); if (el) { floatText(el, `-${e.amount}`, retal && actor && e.unit === actor ? 'retal' : 'dmg', delay); n++; } }
      else if (e.t === 'heal') { const el = spot(e.unit); if (el) { floatText(el, `+${e.amount}`, 'heal', delay); n++; } }
      else if (e.t === 'ancientDamage') { const el = document.querySelector(`.ancient[data-ancient="${e.player}"]`); if (el) { floatText(el, `-${e.amount}`, 'dmg big', delay); n++; } }
    }
    // big moments stay on screen long enough to read, most of all on the enemy's turn
    const big = events.some((e) => ['summon', 'cast', 'trap', 'ability'].includes(e.t));
    const read = big ? (after.active === ME ? 350 : 900) / sp : 0;
    const end = Math.min(1500, Math.max(t, read, hitAt + (atk ? 320 / sp : 0)));
    await Promise.race([Promise.all(anims), wait(1600)]);
    await wait(Math.max(0, end - t));
  } finally {
    ui.anim = false;
    void board;
  }
}


// ---------- text on the field: who was summoned, which attack, effect or trap, and what it did to each cell ----------
let calloutBox: HTMLElement | null = null;
/** A line across the top of the board. `cls` picks the colour: the card's class, spell or trap. */
function callout(text: (Node | string)[], cls: string, delay: number) {
  if (!calloutBox) { calloutBox = h('div', { class: 'callouts' }); document.body.append(calloutBox); }
  const box = calloutBox;
  const board = document.querySelector('.board-wrap')?.getBoundingClientRect();
  if (board) box.style.right = `${innerWidth - board.right}px`;
  setTimeout(() => {
    if (ui.screen !== 'duel') return;
    if(drill||preview)return
    const el = h('div', { class: `callout ${cls}` }, ...text);
    box.append(el);
    while (box.children.length > 3) box.firstElementChild!.remove();
    setTimeout(() => el.remove(), 2300 / Math.sqrt(ui.speed));
  }, delay);
}
const STATUS_TEXT: Record<string, string> = { noMove: "Can't move", noAttack: "Can't attack", noAct: "Can't act", cannotActNext: 'Rests next turn', immune: 'Immune', grounded: 'Grounded', pinned: 'Held', mist: 'In the mist', crystallised: 'Crystallised', underground: 'Underground', slumber: 'Slumber', dormant: 'Asleep' };
const STAT_TEXT: Record<string, string> = { atk: 'ATK', maxHp: 'HP', speed: 'Speed' };
function announce(before: GameState, after: GameState, events: GameEvent[]) {
  const sp = ui.speed;
  const find = (id: unknown) => after.units.find((u) => u.uid === id) ?? before.units.find((u) => u.uid === id);
  const used = new Map<string, number>();
  /** A label on a cell; several on one cell follow each other. */
  const mark = (c: Cell | undefined, text: string, cls: string, delay = 0) => {
    const el = c && cellEl(c); if (!c || !el) return;
    const n = used.get(key(c)) ?? 0; used.set(key(c), n + 1);
    const at = delay + (n * 420) / sp;
    setTimeout(() => {
      const r = el.getBoundingClientRect();
      if (!r.width) return;
      const tag = h('div', { class: `celltag ${cls}`, style: `left:${r.left + r.width / 2}px;top:${r.top}px` }, text);
      const ring = h('div', { class: `impact ${cls}`, style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px` });
      document.body.append(ring, tag);
      setTimeout(() => { ring.remove(); tag.remove(); }, 1300 / Math.sqrt(sp));
    }, at);
  };
  const hit = 240 / sp;
  const owner = (p: unknown) => (p === ME ? 'You' : 'Enemy');
  for (const e of events) {
    const u = find(e.unit);
    switch (e.t) {
      case 'summon': case 'specialSummon': {
        const d = card(String(e.cardId ?? '')); const token = u?.tokenOf;
        const cls = d.kind === 'monster' && !token ? d.cls : 'token';
        const free = e.t === 'specialSummon' ? ' (Special Summon)' : e.tribute ? ' (Tribute Summon)' : '';
        callout([h('b', {}, token?.name ?? d.name), token || !d.level ? '' : h('span', { class: 'stars' }, ' ' + '\u2605'.repeat(d.level)), ' was summoned', h('small', {}, free)], cls, 0);
        mark(e.at as Cell, 'Summoned', 'cast');
        break;
      }
      case 'cast': callout([`${owner(e.player)} cast `, h('b', {}, nm(String(e.cardId)))], 'spell', 0); mark(aimCell(before, e.aim as Aim | undefined) ?? undefined, nm(String(e.cardId)), 'cast'); break;
      case 'ability': callout([u ? unitName(u) : '', ': ', h('b', {}, String(e.name))], 'effect', 0); mark(u?.pos, String(e.name), 'cast'); break;
      case 'trigger': mark(u?.pos, String(e.name), 'cast', hit); break;
      case 'trap': callout([e.owner === ME ? 'Your trap: ' : 'Enemy trap: ', h('b', {}, nm(String(e.cardId)))], 'trap', 0); mark(e.at as Cell, nm(String(e.cardId)), 'trap'); break;
      case 'collapse': for (const r of [8, 9, 10, 11]) mark({ c: Number(e.col), r }, r === 9 ? 'Bridge collapsed' : '', 'trap', hit); break;
      case 'attack': mark(u?.pos, 'Attack!', 'atk'); break;
      case 'retaliate': mark(u?.pos, 'Strikes back', 'atk', hit); break;
      case 'damage': mark(u?.pos, '', 'dmg', hit); break;
      case 'heal': mark(u?.pos, '', 'good', hit); break;
      case 'infected': mark(u?.pos, `Infected ${e.n}%`, 'bad', hit); break;
      case 'status': mark(u?.pos, STATUS_TEXT[String(e.k)] ?? statusName(String(e.k)), e.k === 'immune' ? 'good' : 'bad', hit); break;
      case 'modify': { const n = Number(e.n); mark(u?.pos, `${STAT_TEXT[String(e.stat)] ?? e.stat} ${n >= 0 ? '+' : '\u2212'}${Math.abs(n)}`, n >= 0 ? 'good' : 'bad', hit); break; }
      case 'pinned': mark(u?.pos, 'Held', 'bad', hit); break;
      case 'immune': mark(u?.pos, 'Immune', 'good', hit); break;
      case 'evaded': mark(u?.pos, 'Dodged', 'good', hit); break;
      case 'landed': case 'forcedLanding': mark(u?.pos, 'Landed', 'bad', hit); break;
      case 'knockBack': mark(e.to as Cell, 'Pushed', 'bad', hit); break;
      case 'talent': mark(u?.pos, 'Talent unlocked', 'good'); break;
      case 'destroyed': mark(e.at as Cell, 'Destroyed', 'atk', hit); break;
      case 'fieldFull': callout([`${whose(e.player)} field is full: 10 monsters`], 'token', 0); break;
      case 'lastStand': callout([`${whose(e.player)} Ancient makes its `, h('b', {}, 'Last Stand')], 'boss', 0); break;
    }
  }
}

// ---------- part 4: effect footprints, effect animations, cost preview ----------
type Shape = { area: 'adjacent' | 'blast3' | 'blast5'; of: string } | { line: number; diagonal?: boolean } | { single: true };
/** The ability or spell an action would use, if it uses one. */
function effectOf(s: GameState, a: Action): { cardId: string; ab?: string } | null {
  if (a.type === 'act' && a.ability) { const u = unitById(s, a.unit); return u ? { cardId: u.cardId, ab: a.ability } : null; }
  if (a.type === 'use') { const u = unitById(s, a.unit); return u ? { cardId: u.cardId, ab: a.ability } : null; }
  if (a.type === 'cast') { const c = cardOf(s, a.card); return c ? { cardId: c.cardId } : null; }
  return null;
}
function shapesOf(cardId: string, ab?: string): Shape[] {
  const e = EFFECTS[cardId]; if (!e) return [];
  const src: unknown = ab ? e.abilities.find((x) => x.name === ab) : e.spell ?? e.abilities;
  const out: Shape[] = [];
  const walk = (o: unknown) => {
    if (!o || typeof o !== 'object') return;
    if (Array.isArray(o)) { o.forEach(walk); return; }
    const r = o as Record<string, unknown>;
    if (typeof r.area === 'string' && typeof r.of === 'string' && typeof r.who === 'string') out.push({ area: r.area as 'blast3', of: r.of });
    else if (typeof r.line === 'number' && typeof r.who === 'string') out.push({ line: r.line, diagonal: !!r.diagonal });
    Object.values(r).forEach(walk);
  };
  walk(src);
  if (!out.length) out.push({ single: true });
  return out;
}
/** Cells an action's effect covers: Blast 3x3 / 5x5 around its centre, Line N from the user, or the one aimed cell. */
function footprint(s: GameState, a: Action, aimOverride?: Cell): { cells: Cell[]; centre: Cell | null } {
  const eff = effectOf(s, a); if (!eff) return { cells: [], centre: null };
  const aim = (a as any).aim as Aim | undefined;
  const actor = a.type === 'act' ? (a.path?.length ? a.path[a.path.length - 1] : unitById(s, a.unit)?.pos) : a.type === 'use' ? unitById(s, a.unit)?.pos : undefined;
  const aimed = aimOverride ?? aimCell(s, aim, actor);
  const cells: Cell[] = [];
  for (const sh of shapesOf(eff.cardId, eff.ab)) {
    if ('single' in sh) { if (aimed) cells.push(aimed); continue; }
    if ('line' in sh) {
      const d = aimOverride && actor ? { c: Math.sign(aimOverride.c - actor.c), r: Math.sign(aimOverride.r - actor.r) } : aim?.dir;
      if (actor && d) for (let i = 1; i <= sh.line; i++) cells.push({ c: actor.c + d.c * i, r: actor.r + d.r * i });
      continue;
    }
    const centre = sh.of === 'self' || sh.of === 'host' ? actor : aimed;
    if (!centre) continue;
    const rad = sh.area === 'blast5' ? 2 : 1;
    for (let dc = -rad; dc <= rad; dc++) for (let dr = -rad; dr <= rad; dr++) cells.push({ c: centre.c + dc, r: centre.r + dr });
  }
  return { cells: cells.filter((c) => c.c >= 1 && c.c <= 5 && c.r >= 1 && c.r <= 18), centre: aimed };
}
function paintFootprint(f: { cells: Cell[]; centre: Cell | null }, bad: boolean) {
  for (const c of f.cells) { const el = cellEl(c); if (el) el.classList.add('fp', ...(bad ? ['bad'] : [])); }
  if (f.centre) cellEl(f.centre)?.classList.add('centre');
}
/** Hovering a cell the effect cannot be aimed at: show the would-be area in red. */
function hoverIllegal(c: Cell) {
  const s = ui.s!; if (!ui.sel || ui.anim) return;
  clearHover();
  const i = ui.picks.length;
  const pending = remaining(s).find((a) => effectOf(s, a) && keyCells(s, a).length > i && (i > 0 || a.type !== 'act'));
  if (!pending) return;
  paintFootprint(footprint(s, pending, c), true);
}
const TINT: Record<string, string> = { Light: '#ffd76a', Dark: '#a46bff', Fire: '#ff7a2f', Water: '#4fb6ff', Earth: '#c99a5b', Wind: '#6fe0c8' };
const tintOf = (cardId?: string) => { try { const d = card(cardId ?? ''); return TINT[(d as any).attribute ?? ''] ?? (d.kind === 'trap' ? '#d05ad8' : '#b48cff'); } catch { return '#b48cff'; } };
function fx(at: Element, kind: string, tint: string, delay: number) {
  const r = at.getBoundingClientRect();
  const el = h('div', { class: `fx ${kind}`, style: `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;--tint:${tint}` });
  if (kind === 'buff' || kind === 'debuff') el.textContent = kind === 'buff' ? '\u25B2' : '\u25BC';
  if (kind === 'chain') el.textContent = '\u26D3';
  setTimeout(() => { document.body.append(el); setTimeout(() => el.remove(), 900); }, delay);
}
/** Hovering a monster card in hand lights up the Energy pips it would spend. */
function previewCost(n: number) {
  const pips = [...document.querySelectorAll('.pips[data-pips="me"] i')] as HTMLElement[];
  pips.forEach((p) => p.classList.remove('spend', 'short'));
  if (!n) return;
  const on = pips.filter((p) => p.classList.contains('on'));
  if (n > on.length) { pips.slice(0, n).forEach((p) => p.classList.add('short')); return; }
  on.slice(on.length - n).forEach((p) => p.classList.add('spend'));
}

// test hook: ?debug exposes the UI state for automated UI checks
if (new URLSearchParams(location.search).has('debug')) (window as any).__as = { ui, render, apply, legalActions, unitById, doAct };
