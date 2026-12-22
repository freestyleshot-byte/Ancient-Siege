// Phone browser client for PvE. Pure view over the engine: every move is an engine Action from legalActions().
import { apply, createGame } from '../engine/game';
import { legalActions as rawLegal, defaultTrapCells } from '../engine/legal';
const legalActions = (s: GameState): Action[] => { try { return rawLegal(s); } catch { return []; } };
import { card, CARDS } from '../engine/cards';
import { ancientCell, isBridge, isLava, onOwnHalf, eq, key } from '../engine/board';
import { randInt } from '../engine/rng';
import type { Action, Aim, Cell, GameEvent, GameState, PlayerId, Target, Unit } from '../engine/types';
import { BOTS } from '../sim/bots';
import { SEARCH_BOTS } from '../sim/search';
import { ARCHETYPE_DECKS } from '../sim/archetypes';
import { STARTERS } from '../cards/starters';
import { randomDeck } from '../sim/decks';
import type { Bot } from '../sim/duel';
import { asset } from './theme/assets';

let ME: PlayerId = 1, AI: PlayerId = 0; // in PvP, ME is the seat the server gave us
const BOT_CHOICES: Record<string, { label: string; bot: Bot }> = {
  easy: { label: 'Easy (greedy)', bot: BOTS.greedy },
  normal: { label: 'Normal (positional)', bot: SEARCH_BOTS.positional },
  hard: { label: 'Hard (archetype)', bot: SEARCH_BOTS.archetype },
};
const DECKS: Record<string, () => string[]> = {
  ...Object.fromEntries(Object.entries(STARTERS).map(([k, d]) => [k, () => d.cards])),
  ...Object.fromEntries(Object.entries(ARCHETYPE_DECKS).map(([k, d]) => [k, () => d])),
  random: () => randomDeck(Date.now() >>> 0),
};

type Sel = { kind: 'hand' | 'unit' | 'trap'; id: string } | null;
const ui = {
  screen: 'menu' as 'menu' | 'duel',
  mode: 'pve' as 'pve' | 'pvp', ws: null as WebSocket | null, code: '', joinCode: '', deadline: null as number | null, status: '',
  deck: 'vanguard', aiDeck: 'legion', level: 'normal',
  s: null as GameState | null,
  sel: null as Sel, picks: [] as Cell[], info: '' as string,
  setup: [] as Cell[], log: [] as string[], busy: false, err: '',
  botRng: { rng: 1 },
};
const app = document.getElementById('app')!;
const h = (tag: string, attrs: Record<string, any> = {}, ...kids: (Node | string | null | false)[]) => {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'class') el.className = v; else if (k === 'style') el.setAttribute('style', v); else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of kids) if (c !== null && c !== false) el.append(c);
  return el;
};
const cardBg = (frame: string, art: string) => {
  const layers = [asset(frame), asset(art)].filter(Boolean).map((u) => `url(${u})`);
  return layers.length ? `background-image:${layers.join(',')}` : '';
};
const bgImg = (k: string) => (asset(k) ? `background-image:url(${asset(k)})` : '');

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
/** The cells a player taps, in order, to choose this action. */
function keyCells(s: GameState, a: Action): Cell[] {
  const out: (Cell | null)[] = [];
  switch (a.type) {
    case 'summon': out.push(a.at, aimCell(s, a.aim, a.at)); break;
    case 'cast': out.push(aimCell(s, a.aim)); break;
    case 'setTrap': out.push(s.players[a.player].traps[a.slot].coord); break;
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
const cardOf = (s: GameState, uid: string) => s.players[ME].hand.find((c) => c.uid === uid);
function label(s: GameState, a: Action): string {
  const at = (c?: Cell | null) => (c ? ` at ${c.c},${c.r}` : '');
  switch (a.type) {
    case 'summon': return `Summon ${nm(cardOf(s, a.card)?.cardId ?? '')}${at(a.at)}${a.tribute || a.tributes ? ' (tribute)' : ''}`;
    case 'cast': { const c = aimCell(s, a.aim); return `Cast ${nm(cardOf(s, a.card)?.cardId ?? '')}${c ? ` on ${c.c},${c.r}` : ''}`; }
    case 'setTrap': return `Set trap in slot ${a.slot + 1}`;
    case 'act': {
      const u = unitById(s, a.unit)!; const parts: string[] = [];
      if (a.path?.length) parts.push(`move to ${a.path[a.path.length - 1].c},${a.path[a.path.length - 1].r}`);
      if (a.land) parts.push('land');
      if (a.attack) parts.push('attack ' + ('unit' in a.attack ? nm(unitById(s, a.attack.unit)?.cardId ?? '') : 'Ancient'));
      if (a.ability) parts.push(a.ability);
      return `${nm(u.cardId)}: ${parts.join(', ') || 'stay'}`;
    }
    case 'use': return `${nm(unitById(s, a.unit)?.cardId ?? '')}: ${a.ability}`;
    case 'spendTalent': return `Unlock Talent: ${nm(unitById(s, a.unit)?.cardId ?? '')}`;
    case 'flipTrap': return `Flip trap ${a.slot + 1}`;
    default: return a.type;
  }
}
function describeEvent(e: GameEvent): string | null {
  const who = (p: unknown) => (p === ME ? 'You' : 'Enemy');
  switch (e.t) {
    case 'summon': return `${who(e.player)} summoned ${nm(String(e.cardId ?? ''))}`;
    case 'cast': return `${who(e.player)} cast ${nm(String(e.cardId ?? ''))}`;
    case 'damage': return `${e.amount ?? ''} damage`;
    case 'destroy': case 'destroyed': return `${nm(String(e.cardId ?? ''))} destroyed`;
    case 'trap': return `Trap! ${nm(String(e.cardId ?? ''))}`;
    case 'turn': case 'startTurn': return null;
    default: return null;
  }
}

// ---------- flow ----------
function startDuel() {
  const seed = (Date.now() ^ (Math.random() * 1e9)) >>> 0;
  const decks: [string[], string[]] = [DECKS[ui.aiDeck](), DECKS[ui.deck]()];
  ui.botRng = { rng: (seed ^ 0x9e3779b9) >>> 0 };
  ui.s = createGame({ seed, decks }).state;
  doAct({ type: 'bindTraps', player: AI, cells: defaultTrapCells(AI, (n) => randInt(ui.botRng, n)) }, false);
  ui.screen = 'duel'; ui.setup = []; ui.log = ['Pick 3 cells on your half for your traps.']; ui.sel = null; ui.picks = [];
  render();
}
function doAct(a: Action, rerender = true) {
  if (ui.mode === 'pvp') { ui.ws?.send(JSON.stringify({ t: 'act', action: a })); ui.sel = null; ui.picks = []; return render(); }
  try {
    const r = apply(ui.s!, a);
    ui.s = r.state; ui.err = '';
    for (const e of r.events) { const d = describeEvent(e); if (d) ui.log.unshift(d); }
    ui.log = ui.log.slice(0, 6);
  } catch (e) { ui.err = String((e as Error).message ?? e); }
  ui.sel = null; ui.picks = [];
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
  }, 350);
}

// ---------- selection ----------
function candidates(s: GameState): Action[] {
  if (!ui.sel || s.active !== ME) return [];
  const all = legalActions(s).filter((a) => a.player === ME);
  const id = ui.sel.id;
  if (ui.sel.kind === 'hand') return all.filter((a) => (a.type === 'summon' || a.type === 'cast' || a.type === 'setTrap') && a.card === id);
  if (ui.sel.kind === 'unit') return all.filter((a) => (a.type === 'act' || a.type === 'use' || a.type === 'spendTalent') && a.unit === id);
  return [];
}
function remaining(s: GameState) {
  return candidates(s).filter((a) => { const k = keyCells(s, a); return ui.picks.every((p, i) => k[i] && eq(k[i], p)); });
}
function highlights(s: GameState): Map<string, boolean> {
  const m = new Map<string, boolean>(); const i = ui.picks.length;
  for (const a of remaining(s)) {
    const k = keyCells(s, a);
    if (k.length > i) m.set(key(k[i]), i > 0 || a.type === 'cast' || a.type === 'use');
  }
  return m;
}
function tapCell(c: Cell) {
  const s = ui.s!;
  if (s.phase === 'setup') {
    if (!onOwnHalf(ME, c) || c.r < 4 || c.r > 15) return;
    const i = ui.setup.findIndex((x) => eq(x, c));
    if (i >= 0) ui.setup.splice(i, 1); else if (ui.setup.length < 3) ui.setup.push(c);
    return render();
  }
  const u = unitAt(s, c);
  if (u) ui.info = unitInfo(u);
  if (ui.sel && highlights(s).has(key(c))) {
    ui.picks.push(c);
    const rem = remaining(s);
    const done = rem.filter((a) => keyCells(s, a).length === ui.picks.length);
    if (rem.length === 1 && done.length === 1) return doAct(rem[0]);
    return render();
  }
  if (u && u.owner === ME && s.active === ME) { ui.sel = { kind: 'unit', id: u.uid }; ui.picks = []; }
  else { ui.sel = null; ui.picks = []; }
  render();
}
function unitInfo(u: Unit) {
  const d = card(u.cardId);
  const st = u.statuses.map((x) => x.k).join(', ');
  return `<b>${u.tokenOf?.name ?? d.name}</b> ${u.atk} ATK · ${u.hp}/${u.maxHp} HP · SPD ${u.speed}${u.airborne ? ' · airborne' : ''}${st ? ' · ' + st : ''}<br>${d.text ?? ''}`;
}

// ---------- render ----------
function render() {
  app.innerHTML = '';
  if (ui.screen === 'menu') return renderMenu();
  const s = ui.s!; const me = s.players[ME], ai = s.players[AI];
  const hl = highlights(s);
  app.append(h('div', { class: 'bar' },
    h('b', {}, ui.mode === 'pvp' ? 'Opponent' : 'Enemy'), ...[`Ancient ${ai.ancientHp}`, `⚡${ai.energy}`, `Hand ${count(ai.hand)}`, `Deck ${count(ai.deck)}`].map((t) => h('span', {}, t)),
    h('span', { class: 'grow' }), ui.busy ? 'thinking…' : ui.deadline ? `${Math.max(0, Math.ceil((ui.deadline - Date.now()) / 1000))}s` : ''));
  const board = h('div', { class: 'board', style: bgImg('bg/board') });
  const myTraps = new Set(me.traps.filter((t) => t.coord).map((t) => key(t.coord!)));
  for (let rr = 1; rr <= 18; rr++) for (let cc = 1; cc <= 5; cc++) {
    const r = ME === 1 ? rr : 19 - rr, c = ME === 1 ? cc : 6 - cc;
    const cell = { c, r }; const k = key(cell); const terr = s.terrain[k]?.make;
    let cls = 'cell';
    if (r <= 3 || r >= 16) cls += ' home'; else if (terr) cls += ' ' + terr; else if (isLava(cell)) cls += ' lava'; else if (isBridge(cell)) cls += ' bridge';
    if (myTraps.has(k)) cls += ' mytrap';
    if (s.phase === 'setup' && ui.setup.some((x) => eq(x, cell))) cls += ' hl tgt';
    if (hl.has(k)) cls += ' hl' + (hl.get(k) ? ' tgt' : '');
    const tile = cls.includes('swamp') ? 'tile/swamp' : cls.includes('lava') ? 'tile/lava' : cls.includes('bridge') ? 'tile/bridge' : cls.includes('home') ? 'tile/home' : 'tile/plain';
    const el = h('div', { class: cls, style: bgImg(tile), onclick: () => tapCell(cell) });
    const u = unitAt(s, cell);
    if (u) {
      const selected = ui.sel?.kind === 'unit' && ui.sel.id === u.uid;
      const d = card(u.cardId);
      el.append(h('div', { class: `unit ${d.cls} ${u.owner === ME ? 'mine' : 'enemy'}${selected ? ' sel' : ''}${u.acted && u.owner === ME ? ' done' : ''}`, style: bgImg('art/' + u.cardId) },
        h('span', { class: 'ic' }, ...[u.airborne && 'icon/flying', d.attack === 'ranged' ? 'icon/ranged' : d.attack === 'melee' ? 'icon/melee' : null].filter((k): k is string => !!k).map((k) => (asset(k) ? h('img', { src: asset(k), alt: k.slice(5) }) : k.slice(5, 8)))),
        h('span', { class: 'nm' }, u.tokenOf?.name ?? nm(u.cardId)), h('span', { class: 'st' }, `${u.atk}/${u.hp}`)));
    }
    for (const p of [0, 1] as PlayerId[]) if (eq(ancientCell(p), cell)) {
      const art = asset(s.players[p].ancient === 'holy-ancient' ? 'ancient/holy' : 'ancient/dark');
      el.classList.add('anc-cell');
      el.append(h('div', { class: `unit ancient ${p === ME ? 'mine' : 'enemy'}` }, art ? h('img', { class: 'anc', src: art, alt: '' }) : null,
        h('span', { class: 'nm' }, 'Ancient'), h('span', { class: 'st' }, String(s.players[p].ancientHp))));
    }
    board.append(el);
  }
  app.append(board);
  app.append(h('div', { class: 'log' }, ui.err ? '⚠ ' + ui.err : ui.log.slice(0, 2).join(' · ')));
  const info = h('div', { class: 'info' }); info.innerHTML = ui.info || 'Tap a card or one of your monsters.'; app.append(info);
  // action row
  const row = h('div', { class: 'actions' });
  if (s.phase === 'over') {
    row.append(h('b', {}, s.winner === ME ? 'You win!' : s.winner === AI ? 'You lose' : 'Draw'), ` (${s.winReason ?? ''})`, h('button', { class: 'primary', onclick: () => { ui.ws?.close(); ui.ws = null; ui.mode = 'pve'; ui.deadline = null; ui.status = ''; ME = 1; AI = 0; ui.screen = 'menu'; render(); } }, 'Menu'));
  } else if (s.phase === 'setup' && s.players[ME].traps[0].coord) {
    row.append('Waiting for the opponent to place traps…');
  } else if (s.phase === 'setup') {
    row.append(`Traps ${ui.setup.length}/3 `, h('button', { class: 'primary', disabled: ui.setup.length !== 3, onclick: () => { doAct({ type: 'bindTraps', player: ME, cells: ui.setup }); ui.log = [ui.mode === 'pvp' ? 'Waiting for opponent…' : 'Duel started.']; render(); maybeBot(); } }, 'Confirm traps'));
  } else if (s.active === ME) {
    row.append(h('b', {}, phaseName(s.phase)));
    const legal = legalActions(s);
    const next = legal.find((a) => a.type === 'nextPhase'); const end = legal.find((a) => a.type === 'endTurn');
    if (next) row.append(h('button', { onclick: () => doAct(next) }, 'Next phase'));
    if (end) row.append(h('button', { class: 'primary', onclick: () => doAct(end) }, 'End turn'));
    for (const a of legal.filter((x) => x.type === 'use' && !ui.sel)) row.append(h('button', { onclick: () => { ui.sel = { kind: 'unit', id: (a as any).unit }; render(); } }, label(s, a)));
  } else row.append(ui.mode === 'pvp' ? "Opponent's turn…" : 'Enemy turn…');
  app.append(row);
  app.append(h('div', { class: 'bar' }, h('b', {}, 'You'), ...[`Ancient ${me.ancientHp}`, `⚡${me.energy}/${me.energyCap}`, `Talent ${me.talent}`, `Deck ${count(me.deck)}`, `GY ${me.graveyard.length}`].map((t) => h('span', {}, t))));
  // hand
  const hand = h('div', { class: 'hand' });
  const playable = new Set(legalActions(s).filter((a) => a.player === ME && 'card' in a).map((a) => (a as any).card));
  for (const ci of me.hand) {
    const d = card(ci.cardId);
    const sel = ui.sel?.kind === 'hand' && ui.sel.id === ci.uid;
    const sameId = me.hand.find((x) => x.cardId === ci.cardId && playable.has(x.uid));
    hand.append(h('div', {
      class: `card ${d.cls}${sel ? ' sel' : ''}${sameId || s.active !== ME ? '' : ' dim'}`, style: cardBg(d.kind === 'monster' ? 'frame/' + d.cls : 'frame/' + d.kind, 'art/' + d.id),
      onclick: () => { ui.info = `<b>${d.name}</b> ${d.kind === 'monster' ? `L${d.level} · ${d.atk}/${d.hp} · SPD ${d.speed}` : d.spellType ?? d.kind}<br>${d.text}`; ui.sel = sameId ? { kind: 'hand', id: sameId.uid } : null; ui.picks = []; render(); },
    }, h('span', { class: 'cost' }, d.kind === 'monster' ? `L${d.level}` : d.kind === 'spell' ? 'Spell' : 'Trap'), h('span', {}, d.name), d.kind === 'monster' ? h('span', {}, `${d.atk}/${d.hp}`) : null));
  }
  app.append(hand);
  // choice sheet: actions fully chosen by the taps so far, or with no cell to tap
  const rem = remaining(s);
  const done = rem.filter((a) => keyCells(s, a).length === ui.picks.length);
  if (ui.sel && done.length && (done.length > 1 || hl.size === 0 || ui.picks.length > 0)) {
    const sheet = h('div', { class: 'sheet' });
    for (const a of done.slice(0, 30)) sheet.append(h('button', { onclick: () => doAct(a) }, label(s, a)));
    sheet.append(h('button', { onclick: () => { ui.sel = null; ui.picks = []; render(); } }, 'Cancel'));
    app.append(sheet);
  }
}
const count = (x: unknown) => (typeof x === 'number' ? x : (x as unknown[]).length);
const phaseName = (p: string) => ({ main1: 'Main 1', battle: 'Battle', main2: 'Main 2' } as Record<string, string>)[p] ?? p;
function renderMenu() {
  const pick = (title: string, opts: Record<string, string>, cur: string, set: (k: string) => void) =>
    h('div', {}, h('div', {}, title), h('div', { class: 'row' }, ...Object.entries(opts).map(([k, l]) => h('button', { class: k === cur ? 'on' : '', onclick: () => { set(k); render(); } }, l))));
  const deckNames = Object.fromEntries(Object.keys(DECKS).map((k) => [k, STARTERS[k]?.name ?? k[0].toUpperCase() + k.slice(1)]));
  app.append(h('div', { class: 'menu', style: bgImg('bg/menu') },
    h('h1', {}, 'Ancient Siege'),
    pick('Your deck', deckNames, ui.deck, (k) => (ui.deck = k)),
    pick('Enemy deck', deckNames, ui.aiDeck, (k) => (ui.aiDeck = k)),
    pick('Enemy bot', Object.fromEntries(Object.entries(BOT_CHOICES).map(([k, v]) => [k, v.label])), ui.level, (k) => (ui.level = k)),
    h('button', { class: 'primary', onclick: startDuel }, 'Start duel vs bot'),
    h('div', {}, 'Play online (uses Your deck)'),
    h('div', { class: 'row' },
      h('button', { onclick: () => online({ t: 'create', deck: DECKS[ui.deck]() }) }, 'Create room'),
      h('input', { placeholder: 'CODE', maxlength: '5', value: ui.joinCode, style: 'width:6em;font-size:16px;text-transform:uppercase', oninput: (e: Event) => (ui.joinCode = (e.target as HTMLInputElement).value) }),
      h('button', { onclick: () => online({ t: 'join', code: ui.joinCode, deck: DECKS[ui.deck]() }) }, 'Join')),
    ui.status ? h('div', {}, ui.status) : null,
    h('small', {}, `${CARDS.length} cards · ${CARDS.filter(c => asset('art/' + c.id)).length} illustrated so far`)));
}
// ---------- online (PvP) ----------
function serverUrl() {
  const q = new URLSearchParams(location.search).get('server');
  return q ?? `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`;
}
function online(first: object) {
  ui.status = 'Connecting…'; render();
  let ws: WebSocket;
  try { ws = new WebSocket(serverUrl()); } catch { ui.status = 'Could not reach the game server.'; return render(); }
  ui.ws = ws;
  ws.onopen = () => ws.send(JSON.stringify(first));
  ws.onerror = () => { ui.status = 'Could not reach the game server.'; render(); };
  ws.onclose = () => { if (ui.mode === 'pvp' && ui.s?.phase !== 'over') { ui.log.unshift('Disconnected.'); render(); } };
  ws.onmessage = (ev) => {
    const m = JSON.parse(String(ev.data));
    if (m.t === 'room') { ui.code = m.code; ME = m.seat; AI = (1 - m.seat) as PlayerId; ui.status = `Room ${m.code}: share this code. Waiting for opponent…`; }
    if (m.t === 'error') { ui.err = m.msg; if (ui.screen === 'menu') ui.status = m.msg; }
    if (m.t === 'opponentLeft') ui.log.unshift('Opponent disconnected.');
    if (m.t === 'state') {
      if (ui.screen !== 'duel') { ui.screen = 'duel'; ui.mode = 'pvp'; ui.setup = []; ui.sel = null; ui.picks = []; ui.log = [`Room ${ui.code}. Pick 3 cells on your half for your traps.`]; }
      ui.s = m.view; ui.deadline = m.deadline; ui.err = '';
      for (const e of m.events) { const d = describeEvent(e); if (d) ui.log.unshift(d); }
      ui.log = ui.log.slice(0, 6);
    }
    render();
  };
}
setInterval(() => { if (ui.mode === 'pvp' && ui.deadline && ui.screen === 'duel' && !ui.sel) render(); }, 1000);
render();
