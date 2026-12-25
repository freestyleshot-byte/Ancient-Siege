import {tactics} from './tactics'
import { CARDS, card } from '../engine/cards';
import { basic } from '../cards/basic';
import { validateDeck } from '../engine/deck';
import type { Accounts } from '../server/accounts';
type Profile = ReturnType<Accounts['profile']>;
let profile: Profile | undefined,
  name = '',
  message = '',
  draft: string[] = [],
  filter = '',
  recovery = '',
  busy = false;
let page = 'home';
const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => {
  const e = document.createElement(tag);
  e.textContent = text;
  return e;
};
function button(label: string, run: () => void, reason = '') {
  const b = el('button', label);
  b.onclick = run;
  b.disabled = !!reason;
  b.title = reason;
  return b;
}
function field(label: string, password = false) {
  const e = el('input');
  e.placeholder = label;
  e.setAttribute('aria-label', label);
  e.type = password ? 'password' : 'text';
  e.style.textTransform = 'none';
  e.style.width = '15em';
  return e;
}
export async function account(op: string, render: () => void, data: object = {}) {
  if (busy) return;
  busy = true;
  try {
    const res = await fetch('/api', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op, ...data }),
    });
    if (!res.headers.get('content-type')?.includes('json'))
      throw Error('Accounts need the game server. Practice is offline.');
    const r = await res.json();
    if (r.error) throw Error(r.error);
    name = r.name ?? '';
    profile = r.profile;
    recovery = r.recovery ?? '';
    if (op !== 'craft' && op !== 'open') draft = profile?.deck.slice() ?? [];
    message = r.cards
      ? 'Opened · ' + r.cards.map((id: string) => card(id).name).join(' · ')
      : op === 'save'
        ? 'Deck saved'
        : op === 'craft'
          ? 'Crafted'
          : '';
    if (!['craft', 'open'].includes(op)) page = 'home';
  } catch (err) {
    message = String(err);
  } finally {
    busy = false;
    render();
  }
}
export function accountBox(render: () => void, play: (deck: string[]) => void) {
  const box = el('div');
  box.className = 'row';
  const go = (op: string, d = {}) => account(op, render, d);
  const nav = (label: string, key: string) =>
    button(label, () => {
      page = key;
      message = '';
      render();
    });
  const p = profile;
  if (message) box.append(el('p', message));
  if (!p || page === 'settings') {
    const u = field('Username'),
      pw = field('Password · 12+ characters', true),
      secret = field(p ? 'Current password' : 'Recovery code', true);
    if (p) {
      box.append(
        secret,
        pw,
        button('Change password', () => go('change', { secret: secret.value, password: pw.value })),
        button('Delete account', () => {
          if (confirm('Permanently delete your collection and account?')) go('delete', { secret: secret.value });
        }),
        nav('Back', 'home'),
      );
    } else {
      const choice = el('select');
      for (const k in basic) choice.add(new Option(k, k));
      box.append(
        u,
        pw,
        button('Sign in', () => go('login', { name: u.value, password: pw.value })),
        el('span', 'New player · choose your only starting deck'),
        choice,
        button('Register', () => go('signup', { name: u.value, password: pw.value, choice: choice.value })),
        secret,
        button('Reset with code', () => go('reset', { name: u.value, password: pw.value, secret: secret.value })),
      );
    }
    return box;
  }
  if (recovery) {
    const code = el('code', recovery);
    code.style.userSelect = 'all';
    code.style.overflowWrap = 'anywhere';
    box.append(
      el('b', 'Save this one-time code now. It is the only way to reset your password.'),
      code,
      button('I saved it', () => {
        recovery = '';
        render();
      }),
    );
    return box;
  }
  box.append(
    el('b', name + ' · Packs today: ' + p.today + '/10 · Crafting shards: ' + p.dust),
    button('Open pack (' + p.packs + ')', () => go('open'), p.packs ? '' : 'Win or finish a duel first'),
  );
  if (page === 'home') {
    box.append(
      button('Earn packs vs selected bot', () => play(p.deck)),
      nav('Collection & deck', 'cards'),
      nav('Account', 'settings'),
      button('Sign out', () => go('logout')),
      el(
        'small',
        'Win 3 · Loss 1 · Midnight Vietnam reset. Play 3 actions per side. No rewards on timeout, disconnect or surrender. First two finishes per pair daily.',
      ),
    );
  } else {
    const errors = validateDeck(draft),
      qty = draft.reduce<Record<string, number>>((o, k) => {
        o[k] = (o[k] ?? 0) + 1;
        return o;
      }, {}),
      q = field('Find a card'),
      list = el('div');
    q.value = filter;
    const draw = () => {
      list.replaceChildren();
      for (const c of CARDS.filter(
        (c) => c.cls !== 'ancient' && c.name.toLowerCase().includes(filter.toLowerCase()),
      ).sort((a, b) => (qty[b.id] ?? 0) - (qty[a.id] ?? 0))) {
        const n = qty[c.id] ?? 0,
          have = p.stock[c.id] ?? 0,
          price = { common: 20, elite: 100, hero: 400, boss: 800, ancient: 0 }[c.cls];
        const line = el('div');
        line.className = 'row';
        const detail = el('details');
        detail.append(
          el('summary', c.name + ' · ' + c.cls + ' ' + c.kind + ' · ' + n + '/' + have),
          el('small', c.text),el('p',tactics(c.id).join(' ')),
        );
        line.append(
          button(
            '−',
            () => {
              draft.splice(draft.indexOf(c.id), 1);
              render();
            },
            n ? '' : 'None in deck',
          ),
          button(
            '+',
            () => {
              draft.push(c.id);
              render();
            },
            n < have ? '' : 'No spare copies',
          ),
          detail,
          button(
            'Craft ' + price,
            () => go('craft', { id: c.id }),
            p.dust < price ? 'Not enough crafting shards' : '',
          ),
        );
        list.append(line);
      }
    };
    list.style.cssText = 'max-height:36vh;overflow:auto;width:100%';
    q.oninput = () => {
      filter = q.value;
      draw();
    };
    draw();
    box.append(
      nav('Back', 'home'),
      q,
      el('small', 'In deck / owned · ' + (errors.join(' · ') || 'Legal deck')),
      button('Save deck', () => go('save', { deck: draft }), errors.join(' · ')),
      button('Clear draft', () => {
        draft = [];
        render();
      }),
      button('Restore saved', () => {
        draft = p.deck.slice();
        render();
      }),
      list,
    );
  }
  return box;
}
export const saved = () => profile?.deck;
