// Browser client (landscape, desktop + phone). Pure view over the engine: every move is an engine Action
// from legalActions(). UI brief 2026-12-22: the logical 5x18 board is drawn sideways (18 wide, 5 tall),
// you are always on the left, and nothing on screen is a dead end.
import { apply, createGame, trapSetBlock } from '../engine/game';
import { legalActions as rawLegal, defaultTrapCells } from '../engine/legal';
const legalActions = (s: GameState): Action[] => { try { return rawLegal(s); } catch { return []; } };
import { card, CARDS } from '../engine/cards';
import { ancientCell, isBridge, isLava, onOwnHalf, eq, key, BRIDGE_COLS } from '../engine/board';
import { randInt } from '../engine/rng';
import type { Action, Aim, Cell, GameEvent, GameState, PlayerId, Target, Unit } from '../engine/types';
type CardDef = ReturnType<typeof card>;
import { BOTS } from '../sim/bots';
import { SEARCH_BOTS } from '../sim/search';
import { ARCHETYPE_DECKS } from '../sim/archetypes';
import { STARTERS } from '../cards/starters';
import { randomDeck } from '../sim/decks';
import type { Bot } from '../sim/duel';
import { asset } from './theme/assets';

let ME: PlayerId = 1, AI: PlayerId = 0; // in PvP, ME is the seat the server gave us
const BOT_CHOICES: Record<string, { label: string; bot: Bot }> = {
  easy: { label: 'Easy', bot: BOTS.greedy },
  normal: { label: 'Normal', bot: SEARCH_BOTS.positional },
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
  deck: 'vanguard', aiDeck: 'legion', level: 'normal',
  s: null as GameState | null,
  sel: null as Sel, picks: [] as Cell[],
  inspect: null as { cardId: string; unit?: string; enemy?: boolean } | null,
  setup: [] as Cell[], flying: false, primer: false,
  log: [] as string[], busy: false, err: '', banner: '', bannerAt: 0, lastTurnKey: '',
  confirmEnd: false, botRng: { rng: 1 },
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
    case 'summon': out.push(a.at, aimCell(s, a.aim, a.at)); break;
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
    case 'cast': return `Cast ${nm(cardOf(s, a.card)?.cardId ?? '')}`;
    case 'act': {
      const parts: string[] = [];
      if (a.land) parts.push('Land');
      if (a.attack) parts.push('Attack ' + ('unit' in a.attack ? nm(unitById(s, a.attack.unit)?.cardId ?? '') : 'the Ancient'));
      if (a.ability) parts.push(a.ability);
      return parts.join(' + ') || (a.path?.length ? 'Move here and end' : 'Done: end this unit\u2019s action');
    }
    case 'use': return a.ability;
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
    case 'specialSummon': return `${nm(String(e.cardId ?? ''))} appears`;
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
function startDuel() {
  const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  const decks: [string[], string[]] = [DECKS[ui.aiDeck](), DECKS[ui.deck]()];
  ui.botRng = { rng: (seed ^ 0x9e3779b9) >>> 0 };
  ui.s = createGame({ seed, decks }).state;
  const ai = ui.s.players[AI];
  doAct({ type: 'bindTraps', player: AI, cells: defaultTrapCells(AI, (n) => randInt(ui.botRng, n), ai.traps.map((t) => t.card?.cardId)) }, false);
  ui.screen = 'duel'; ui.setup = []; ui.log = []; ui.sel = null; ui.picks = []; ui.inspect = null; ui.lastTurnKey = '';
  ui.primer = !localStorage.getItem('as-primer-seen');
  render();
}
function doAct(a: Action, rerender = true) {
  if (ui.mode === 'pvp') { ui.ws?.send(JSON.stringify({ t: 'act', action: a })); ui.sel = null; ui.picks = []; return render(); }
  try {
    const before = ui.s!;
    const r = apply(before, a);
    ui.s = r.state; ui.err = '';
    for (const e of r.events) { const d = describeEvent(before, e, r.state); if (d) ui.log.unshift(d); }
    ui.log = ui.log.slice(0, 12);
  } catch (e) { ui.err = String((e as Error).message ?? e); }
  ui.sel = null; ui.picks = []; ui.confirmEnd = false;
  if (rerender) { render(); maybeBot(); }
}
function maybeBot() {
  if (ui.mode === 'pvp') return;
  const s = ui.s!;
  if (s.phase === 'over' || s.phase === 'setup' || s.active !== AI || ui.busy) return;
  ui.busy = true; render();
  setTimeout(() => {
    const a = BOT_CHOICES[ui.level].bot(ui.s!, ui.botRng);
    ui.busy = false; doAct(a);
  }, 450);
}

// ---------- selection ----------
function candidates(s: GameState): Action[] {
  if (!ui.sel || s.active !== ME) return [];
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
  return m;
}
/** Legal trap cells for the trap being placed now. */
function trapCellsFor(s: GameState, idx: number): Set<string> {
  const id = s.players[ME].traps[idx]?.card?.cardId;
  const out = new Set<string>();
  for (let c = 1; c <= 5; c++) for (let r = 4; r <= 15; r++) {
    const cell = { c, r };
    if (!onOwnHalf(ME, cell) || ui.setup.some((x) => eq(x, cell))) continue;
    if (isLava(cell) || (id && trapSetBlock(id, cell, ME))) continue;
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
  const u = unitAt(s, c);
  const hl = highlights(s);
  if (ui.sel && hl.has(key(c))) {
    ui.picks.push(c);
    const rem = remaining(s);
    const done = rem.filter((a) => keyCells(s, a).length === ui.picks.length);
    if (rem.length === 1 && done.length === 1) return doAct(rem[0]);
    return render();
  }
  if (u) ui.inspect = { cardId: u.cardId, unit: u.uid };
  if (u && u.owner === ME && s.active === ME && !u.acted) { ui.sel = { kind: 'unit', id: u.uid }; ui.picks = []; }
  else { ui.sel = null; ui.picks = []; if (!u) ui.inspect = null; }
  render();
}
function cancel() {
  if (ui.picks.length) ui.picks.pop(); else if (ui.sel) ui.sel = null; else ui.inspect = null;
  render();
}
function unacted(s: GameState) { return s.units.filter((u) => u.owner === ME && !u.acted && legalActions(s).some((a) => a.type === 'act' && a.unit === u.uid)); }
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
  if (e.key === 'Escape') { if (ui.primer) { closePrimer(); return; } cancel(); }
  if (e.key === 'Tab' || e.key === ' ') { e.preventDefault(); cycleUnit(); }
});
addEventListener('contextmenu', (e) => { if (ui.screen === 'duel' && (ui.sel || ui.inspect)) { e.preventDefault(); cancel(); } });
function closePrimer() { ui.primer = false; localStorage.setItem('as-primer-seen', '1'); render(); }

// ---------- card panel (Yu-Gi-Oh style layout, our own frame and art) ----------
const ATTR_GLYPH: Record<string, string> = { Light: '\u2600', Dark: '\u263E', Fire: '\u2668', Water: '\u2248', Earth: '\u25C6', Wind: '\u2741' };
function cardPanel(cardId: string, u?: Unit, big = false): HTMLElement {
  const d: CardDef = card(cardId);
  const kind = d.kind === 'monster' ? d.cls : d.kind;
  const typeLine = d.kind === 'monster'
    ? `[ ${[...(d.types ?? []), ...(u?.extraTypes ?? [])].join(' / ')}${d.flying ? ' / Flying' : ''} ]`
    : `[ ${d.kind === 'trap' ? 'Trap' : 'Spell'}${d.spellType && d.spellType !== 'trap' ? ' \u00b7 ' + d.spellType[0].toUpperCase() + d.spellType.slice(1) : ''} ]`;
  const stars = d.kind === 'monster' ? '\u2605'.repeat(d.level ?? 0) : '';
  const s = ui.s;
  const equips = u && s ? s.players[u.owner].spells.filter((x) => x.host === u.uid).map((x) => nm(x.card.cardId)) : [];
  const status = u ? u.statuses.map((x) => statusName(x.k) + (x.n ? ` ${x.n}%` : '') + (x.left < 99 ? ` (${x.left})` : '')) : [];
  return h('div', { class: `cardpanel ${kind}${big ? ' bigcard' : ''}` },
    h('div', { class: 'cp-name' }, h('span', {}, u?.tokenOf?.name ?? d.name), h('span', { class: 'cp-attr', title: d.attribute ?? '' }, d.attribute ? ATTR_GLYPH[d.attribute] ?? d.attribute[0] : d.kind === 'trap' ? 'T' : 'S')),
    stars ? h('div', { class: 'cp-stars' }, stars) : h('div', { class: 'cp-stars' }, ''),
    h('div', { class: 'cp-art', style: bgImg('art/' + cardId) }, asset('art/' + cardId) ? null : h('span', {}, 'art coming')),
    h('div', { class: 'cp-text' },
      h('div', { class: 'cp-type' }, typeLine),
      h('div', { class: 'cp-effect' }, d.text ?? ''),
      d.kind === 'monster' ? h('div', { class: 'cp-stats' },
        h('span', {}, `ATK ${u ? u.atk : d.atk}`),
        h('span', {}, `HP ${u ? `${u.hp} / ${u.maxHp}` : d.hp}`),
        h('span', {}, `SPD ${u ? u.speed : d.speed}`),
        h('span', {}, d.attack === 'ranged' ? `Ranged ${d.range ?? ''}` : d.attack === 'melee' ? 'Melee' : 'Cannot attack')) : null,
      equips.length ? h('div', { class: 'cp-extra' }, 'Equipped: ' + equips.join(', ')) : null,
      status.length ? h('div', { class: 'cp-extra' }, 'Status: ' + status.join(', ')) : null,
      u && u.airborne ? h('div', { class: 'cp-extra' }, 'Airborne: melee attacks cannot reach it') : null));
}
const statusName = (k: string) => ({ infection: 'Infection', immobile: 'Immobilised', pinned: 'Immobilised', grounded: 'Grounded', mod: 'Modified', immune: 'Immune' } as Record<string, string>)[k] ?? k[0].toUpperCase() + k.slice(1);

// ---------- tooltip (hover only adds; click pins the full panel) ----------
const tip = h('div', { class: 'tip' }); document.body.append(tip);
function showTip(e: MouseEvent, text: string) { tip.textContent = text; tip.style.display = 'block'; tip.style.left = `${e.clientX + 14}px`; tip.style.top = `${e.clientY + 14}px`; }
const hideTip = () => (tip.style.display = 'none');

// ---------- render ----------
function render() {
  hideTip();
  app.innerHTML = '';
  if (ui.screen === 'menu') return renderMenu();
  const s = ui.s!; const me = s.players[ME], ai = s.players[AI];
  const setupMine = s.phase === 'setup' && !me.traps[0].coord;
  // turn banner
  const tk = `${s.turn}-${s.active}`;
  if (s.phase !== 'setup' && s.phase !== 'over' && tk !== ui.lastTurnKey) {
    ui.lastTurnKey = tk; ui.banner = s.active === ME ? `Turn ${s.turn}: your turn` : `Turn ${s.turn}: enemy turn`; ui.bannerAt = Date.now();
    setTimeout(() => { if (Date.now() - ui.bannerAt >= 1400) { ui.banner = ''; render(); } }, 1450);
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
  const enemyRevealed = new Set(ai.traps.filter((t) => t.revealed && t.coord).map((t) => key(t.coord!)));
  for (let r = 1; r <= 18; r++) for (let c = 1; c <= 5; c++) {
    const cell = { c, r }; const k = key(cell); const terr = s.terrain[k]?.make;
    const home = r <= 3 || r >= 16;
    let cls = 'cell';
    if (home) cls += ' home'; else if (terr) cls += ' ' + terr; else if (isLava(cell)) cls += ' lava'; else if (isBridge(cell)) cls += ' bridge';
    if (isBridge(cell)) { if (r === 8) cls += ' bridge-a'; if (r === 11) cls += ' bridge-b'; }
    if (!home && (r === 4 || r === 15)) cls += ' summonrow';
    if (setupMine) cls += trapOk.has(k) ? ' legal' : ' excluded';
    const hk = hl.get(k);
    if (hk) cls += hk === 'target' ? ' hl tgt' : ' hl';
    else if (selUnit && !home && ui.picks.length === 0 && (isLava(cell) || unitAt(s, cell))) cls += ' blocked-why';
    const tile = terr === 'swamp' ? 'tile/swamp' : cls.includes(' lava') ? 'tile/lava' : cls.includes(' bridge') ? 'tile/bridge' : home ? 'tile/home' : 'tile/plain';
    const el = h('div', { class: cls, style: `grid-column:${sx(r)};grid-row:${sy(c)};${bgImg(tile)}` });
    el.addEventListener('click', () => tapCell(cell, el));
    if (myTraps.has(k)) el.append(h('div', { class: 'trapmark', title: 'Your trap (face down)' }));
    if (enemyRevealed.has(k)) el.append(h('div', { class: 'trapmark used', title: 'Sprung enemy trap' }));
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
        if (t) el.append(h('div', { class: `zone trapzone ${t.card || (p !== ME && (t as any).armed) ? 'armed' : 'spent'}`, style: bgImg('card/back'), onmouseenter: (e: MouseEvent) => showTip(e, p === ME && t.card ? `Your trap: ${nm(t.card.cardId)}` : t.card || (t as any).armed ? 'Armed trap' : 'Trap used'), onmouseleave: hideTip, onclick: (e: Event) => { e.stopPropagation(); if (p === ME && t.card) { ui.inspect = { cardId: t.card.cardId }; render(); } } }));
      }
      if (r === (p === 0 ? 1 : 18) && c === 5 && ps.field) el.append(h('div', { class: 'zone', style: bgImg('art/' + ps.field.cardId), title: 'Field spell: ' + nm(ps.field.cardId) }));
    }
    board.append(el);
  }
  // bridge banners: who holds each bridge (11.2)
  BRIDGE_COLS.forEach((bc, i) => {
    const holder = me.bridges[i] ? 'mine' : ai.bridges[i] ? 'enemy' : 'none';
    for (const r of [8, 11]) board.append(h('div', { class: `banner ${holder}`, style: `grid-column:${sx(r)};grid-row:${sy(bc)}`, title: holder === 'none' ? 'Bridge: nobody holds it' : holder === 'mine' ? 'Bridge: yours' : 'Bridge: enemy holds it' }));
  });
  wrap.append(board);
  app.append(wrap);

  // trap placement stage
  if (setupMine) {
    const idx = ui.setup.length; const t = me.traps[idx]?.card;
    app.append(h('div', { class: 'trap-stage' },
      h('div', { class: 'stage-step' }, `Trap ${idx + 1} of 3`),
      t ? cardPanel(t.cardId, undefined, true) : null,
      h('div', { class: 'stage-hint' }, 'Choose a glowing cell on your half (left) to set this trap.')));
  } else if (s.phase === 'setup') app.append(h('div', { class: 'toast' }, 'Waiting for the opponent to place traps\u2026'));

  app.append(hud(s, ME, true));
  app.append(controls(s));
  app.append(handRow(s));
  if (ui.log.length || ui.err) app.append(h('div', { class: 'log' }, ui.err ? h('div', { class: 'err' }, '\u26A0 ' + ui.err) : null, ...ui.log.slice(0, 10).map((l) => h('div', {}, l))));

  // inspector: your cards open on the right (your side of the board stays free), enemy cards on the left
  if (ui.inspect && !setupMine) {
    const u = ui.inspect.unit ? unitById(s, ui.inspect.unit) : undefined;
    const enemy = u ? u.owner !== ME : !!ui.inspect.enemy;
    app.append(h('div', { class: `inspector ${enemy ? 'left' : 'right'}`, onclick: (e: Event) => e.stopPropagation() }, cardPanel(ui.inspect.cardId, u), h('button', { class: 'x', onclick: () => { ui.inspect = null; render(); } }, 'Close (Esc)')));
  }
  // choice popup: actions fully chosen by the clicks so far, or with no cell left to click
  const rem = remaining(s);
  const done = rem.filter((a) => keyCells(s, a).length === ui.picks.length);
  if (ui.sel && done.length && (done.length > 1 || hl.size === 0 || ui.picks.length > 0)) {
    const committed = ui.sel.kind === 'unit' && ui.picks.length > 0;
    app.append(h('div', { class: 'choices' },
      h('div', { class: 'ch-title' }, ui.sel.kind === 'unit' ? 'What does this unit do?' : 'Choose'),
      ...done.slice(0, 24).map((a) => h('button', { class: a.type === 'act' && a.attack ? 'atk' : '', onclick: () => doAct(a) }, label(s, a))),
      committed ? h('small', {}, 'The move is part of the same action (5.2): it happens together with what you pick here.') : null,
      h('button', { class: 'ghost', onclick: cancel }, 'Back (Esc)')));
  }
  if (ui.banner) app.append(h('div', { class: 'phase-banner' }, ui.banner));
  if (s.phase === 'over') app.append(h('div', { class: 'scrim' }, h('div', { class: 'modal' },
    h('h2', {}, s.winner === ME ? 'Victory' : s.winner === AI ? 'Defeat' : 'Draw'), h('p', {}, String(s.winReason ?? '')),
    h('button', { class: 'primary', onclick: toMenu }, 'Back to menu'))));
  if (ui.primer) app.append(primer());
  app.append(h('div', { class: 'rotate' }, h('div', {}, '\u21BB'), 'Turn your device sideways to play.'));
}
function toMenu() { ui.ws?.close(); ui.ws = null; ui.mode = 'pve'; ui.deadline = null; ui.status = ''; ME = 1; AI = 0; ui.screen = 'menu'; render(); }
function primer() {
  return h('div', { class: 'scrim' }, h('div', { class: 'modal primer' },
    h('h2', {}, 'How to win'),
    h('p', {}, 'Your Ancient stands on the left. Destroy the enemy Ancient on the right.'),
    h('p', {}, 'Each turn you get Energy (the gold pips). Summoning a monster costs its Level in Energy.'),
    h('p', {}, 'First you set your 3 traps, face down, on your half of the field. Then turn 1 begins.'),
    h('p', {}, 'Click a card or a monster to read it. Tab jumps to your next unit that has not acted.'),
    h('button', { class: 'primary', onclick: closePrimer }, 'Got it')));
}
function hud(s: GameState, p: PlayerId, mine: boolean) {
  const ps = s.players[p];
  const pips = h('span', { class: 'pips', title: `Energy ${ps.energy} of ${ps.energyCap}` },
    ...Array.from({ length: ps.energyCap }, (_, i) => h('i', { class: i < ps.energy ? 'on' : '' })));
  const hand = typeof ps.hand === 'number' ? ps.hand : ps.hand.length;
  const deck = typeof ps.deck === 'number' ? ps.deck : ps.deck.length;
  return h('div', { class: `hud ${mine ? 'mine' : 'enemy'}` },
    h('b', {}, mine ? 'You' : ui.mode === 'pvp' ? 'Opponent' : 'Enemy'),
    h('span', { class: 'anc-hp', title: 'Ancient HP' }, `Ancient ${ps.ancientHp}`),
    pips,
    h('span', { title: 'Talent, and Shards toward the next Talent' }, `Talent ${ps.talent} \u00b7 Shards ${ps.shards}/16`),
    h('span', {}, `Hand ${hand}`), h('span', {}, `Deck ${deck}`),
    mine ? null : h('span', { class: 'grow' }),
    mine ? null : h('span', {}, ui.busy ? 'Enemy is thinking\u2026' : ui.deadline ? `${Math.max(0, Math.ceil((ui.deadline - Date.now()) / 1000))}s` : ''),
    mine ? null : h('button', { class: 'ghost', onclick: () => { ui.primer = true; render(); } }, 'Help'));
}
function controls(s: GameState) {
  const row = h('div', { class: 'controls' });
  if (s.phase === 'over' || s.phase === 'setup') return row;
  if (s.active !== ME) { row.append(h('b', {}, ui.mode === 'pvp' ? "Opponent's turn" : "Enemy's turn")); return row; }
  const legal = legalActions(s);
  row.append(h('b', { class: 'phase' }, phaseName(s.phase)));
  if (s.phase === 'battle') {
    const left = unacted(s).length;
    row.append(h('span', { class: 'left', title: 'Tab or Space: jump to the next one' }, `Units left to act: ${left}`));
    if (left) row.append(h('button', { class: 'ghost', onclick: cycleUnit }, 'Next unit (Tab)'));
  }
  const next = legal.find((a) => a.type === 'nextPhase'); const end = legal.find((a) => a.type === 'endTurn');
  for (const a of legal.filter((x) => x.type === 'use' && !ui.sel)) row.append(h('button', { onclick: () => { ui.sel = { kind: 'unit', id: (a as any).unit }; render(); } }, `${nm(unitById(s, (a as any).unit)?.cardId ?? '')}: ${(a as any).ability}`));
  for (const a of legal.filter((x) => x.type === 'spendTalent' && !ui.sel)) row.append(h('button', { class: 'talent', onclick: () => doAct(a) }, `Unlock Talent: ${nm(unitById(s, (a as any).unit)?.cardId ?? '')}`));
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
    const ok = s.active === ME && me.hand.some((x) => x.cardId === ci.cardId && playable.has(x.uid));
    const why = s.active !== ME ? '' : ok ? '' : d.kind === 'monster' && (d.level ?? 0) > me.energy ? `Needs ${d.level} Energy` : s.phase === 'battle' ? 'Not in the Battle Phase' : 'Cannot be played now';
    hand.append(h('div', {
      class: `card ${d.kind === 'monster' ? d.cls : d.kind}${sel ? ' sel' : ''}${ok || s.active !== ME ? '' : ' dim'}`,
      style: bgImg(d.kind === 'monster' ? 'frame/' + d.cls : 'frame/' + d.kind),
      onmouseenter: (e: MouseEvent) => showTip(e, `${d.name}${why ? ' \u2014 ' + why : ''}`), onmouseleave: hideTip,
      onclick: () => { ui.inspect = { cardId: d.id }; const same = me.hand.find((x) => x.cardId === ci.cardId && playable.has(x.uid)); ui.sel = same && s.active === ME ? { kind: 'hand', id: same.uid } : null; ui.picks = []; render(); },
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
  const canAct = mine && s.active === ME && s.phase === 'battle' && !u.acted && legalActions(s).some((a) => a.type === 'act' && a.unit === u.uid);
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
  const wing = d.flying ? h('span', { class: `role tr ${u.airborne ? 'up' : 'down'}`, title: u.airborne ? 'Airborne: melee-proof' : 'Landed' }, asset('icon/flying') ? h('img', { src: asset('icon/flying')!, alt: '' }) : 'W') : null;
  const pct = Math.max(0, Math.min(100, (100 * u.hp) / Math.max(1, u.maxHp)));
  const talentBadge = mine && s.players[ME].talent > 0 && d.cls === 'hero' && !u.talent ? h('span', { class: 'badge', title: 'You can spend a Talent on this Hero' }, 'T') : null;
  const el = h('div', {
    class: `unit ${d.cls} ${mine ? 'mine' : 'enemy'}${selected ? ' sel' : ''}${acted ? ' acted' : ''}${canAct ? ' ready' : ''}`,
    onmouseenter: (e: MouseEvent) => showTip(e, `${unitName(u)} \u00b7 ${u.atk} ATK \u00b7 ${u.hp}/${u.maxHp} HP${u.airborne ? ' \u00b7 airborne' : ''}`), onmouseleave: hideTip,
  },
    h('div', { class: 'base' }),
    h('div', { class: 'aura' }),
    h('div', { class: 'portrait', style: bgImg('art/' + u.cardId) }, asset('art/' + u.cardId) ? null : h('span', {}, unitName(u).slice(0, 2))),
    atkIcon, wing,
    statusGlyphs.length ? h('span', { class: 'role bl' }, ...statusGlyphs) : null,
    h('span', { class: 'hpbar', title: `${u.hp} / ${u.maxHp} HP` }, h('i', { style: `width:${pct}%` })),
    talentBadge);
  return el;
}
function ancientTile(s: GameState, p: PlayerId, targetable: boolean) {
  const ps = s.players[p];
  const art = asset(ps.ancient === 'holy-ancient' ? 'ancient/holy' : 'ancient/dark');
  return h('div', { class: `ancient ${p === ME ? 'mine' : 'enemy'}${targetable ? ' target' : ''}`, title: `${p === ME ? 'Your' : 'Enemy'} Ancient: ${ps.ancientHp} HP. Can only be attacked from within 2 cells (9.4).` },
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
      pick('Your deck', deckNames, ui.deck, (k) => (ui.deck = k)),
      pick('Enemy deck', deckNames, ui.aiDeck, (k) => (ui.aiDeck = k)),
      pick('Enemy bot', Object.fromEntries(Object.entries(BOT_CHOICES).map(([k, v]) => [k, v.label])), ui.level, (k) => (ui.level = k)),
      h('button', { class: 'primary big', onclick: startDuel }, 'Start duel vs bot'),
      h('div', { class: 'pick-t' }, 'Play online (uses Your deck)'),
      h('div', { class: 'row' },
        h('button', { onclick: () => online({ t: 'create', deck: DECKS[ui.deck]() }) }, 'Create room'),
        h('input', { placeholder: 'CODE', maxlength: '5', value: ui.joinCode, oninput: (e: Event) => (ui.joinCode = (e.target as HTMLInputElement).value) }),
        h('button', { onclick: () => online({ t: 'join', code: ui.joinCode, deck: DECKS[ui.deck]() }) }, 'Join')),
      ui.status ? h('div', {}, ui.status) : null,
      h('small', {}, `${CARDS.length} cards \u00b7 ${CARDS.filter((c) => asset('art/' + c.id)).length} illustrated so far`))),
    h('div', { class: 'rotate' }, h('div', {}, '\u21BB'), 'Turn your device sideways to play.'));
}
// ---------- online (PvP) ----------
function serverUrl() {
  const q = new URLSearchParams(location.search).get('server');
  return q ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}
function online(first: object) {
  ui.status = 'Connecting\u2026'; render();
  let ws: WebSocket;
  try { ws = new WebSocket(serverUrl()); } catch { ui.status = 'Could not reach the game server.'; return render(); }
  ui.ws = ws;
  ws.onopen = () => ws.send(JSON.stringify(first));
  ws.onerror = () => { ui.status = 'Could not reach the game server. Online play needs the hosted server (coming in step 5).'; render(); };
  ws.onclose = () => { if (ui.mode === 'pvp' && ui.s?.phase !== 'over') { ui.log.unshift('Disconnected.'); render(); } };
  ws.onmessage = (ev) => {
    const m = JSON.parse(String(ev.data));
    if (m.t === 'room') { ui.code = m.code; ME = m.seat; AI = (1 - m.seat) as PlayerId; ui.status = `Room ${m.code}: share this code. Waiting for opponent\u2026`; }
    if (m.t === 'error') { ui.err = m.msg; if (ui.screen === 'menu') ui.status = m.msg; }
    if (m.t === 'opponentLeft') ui.log.unshift('Opponent disconnected.');
    if (m.t === 'state') {
      if (ui.screen !== 'duel') { ui.screen = 'duel'; ui.mode = 'pvp'; ui.setup = []; ui.sel = null; ui.picks = []; ui.log = [`Room ${ui.code}.`]; ui.primer = !localStorage.getItem('as-primer-seen'); }
      ui.s = m.view; ui.deadline = m.deadline; ui.err = '';
      for (const e of m.events) { const d = describeEvent(ui.s!, e); if (d) ui.log.unshift(d); }
      ui.log = ui.log.slice(0, 12);
    }
    render();
  };
}
setInterval(() => { if (ui.mode === 'pvp' && ui.deadline && ui.screen === 'duel' && !ui.sel && !ui.flying) render(); }, 1000);
render();

// The inspector never blocks the board: clicks pass through it, and it fades while the pointer is over it
document.addEventListener('mousemove', (e) => {
  const el = document.querySelector('.inspector') as HTMLElement | null;
  if (!el) return;
  const r = el.querySelector('.cardpanel')?.getBoundingClientRect();
  el.classList.toggle('see-through', !!r && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom);
});
