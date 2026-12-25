import {tactics} from './tactics'
// Words for the player: how to use a card, the tutorial pages and what each bot is like. No game logic here.
import { card } from '../engine/cards';
import { effectsOf } from '../engine/interp';
import type { Filter } from '../engine/effects';
import type { Unit } from '../engine/types';

const list = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} or ${x[x.length - 1]}`);
function whom(f: Filter & { ancient?: boolean; enemyToo?: boolean; talent?: boolean }): string {
  if (f.ancient) return 'your Ancient (no target to pick)';
  const cls = f.cls?.length ? `${list(f.cls.map((c) => c[0].toUpperCase() + c.slice(1)))} ` : '';
  const kind = [...(f.attrs ?? []), ...(f.types ?? [])];
  const lv = f.maxLevel ? ` of Level ${f.maxLevel} or lower` : f.minLevel ? ` of Level ${f.minLevel} or higher` : '';
  return `${f.enemyToo ? 'any' : 'your'} ${cls}${kind.length ? list(kind) + ' ' : ''}monster${lv}`;
}

/** Short "how do I use this" lines shown under the full card. `where` is where the player is looking at it. */
export function howToUse(cardId: string, where: { unit?: Unit; mine: boolean }): string[] {
  if(where.unit?.tokenOf)return [where.unit.tokenOf.cannotAct?'This token cannot act. Protect it or attack it.':'Token. It leaves no corpse or Talent Shards.']
  if(cardId==='silver-pendant'||card(cardId).cls==='ancient')return tactics(cardId)
  return [...tactics(cardId), ...instructions(cardId,where)]
}
function instructions(cardId: string, where: { unit?: Unit; mine: boolean }): string[] {
  const d = card(cardId), fx = effectsOf(cardId), u = where.unit;
  const out: string[] = [];
  if (d.kind === 'trap') {
    if (cardId === 'core-crystal' && !u) return ['Set before turn 1. On your own turn you can flip it with the button in the bar, or it springs when an enemy steps on it.'];
    if (!u) {
      out.push('Set before turn 1. It works by itself: you never play it from your hand.');
      out.push(cardId==='toll-of-the-bridge'?'Triggers on entry anywhere on its bridge.':cardId === 'net-of-thorns' ? 'Springs when an airborne enemy stops within 2 cells of it.' : cardId === 'undertow' ? 'Springs when an enemy on foot stops next to it.' : 'Springs when an enemy on foot enters its cell. Airborne monsters fly over it.');
      return out;
    }
  }
  if (d.kind === 'spell' && !u) {
    const eq = fx.spell?.equipTo;
    out.push(d.spellType === 'field' ? 'In a Main Phase, click it, then confirm. It changes the whole field until another Field Spell replaces it.'
      : eq ? `Click it, then click ${whom(eq)}.` : 'Click it, then click a glowing target, or confirm if it needs none.');
    out.push(d.spellType === 'quick' ? 'Quick: does not use up your one spell per turn.' : 'Normally one non-Quick spell per turn. Spells cost no Energy.');
    if (fx.spell?.cost?.talent) out.push(`Costs ${fx.spell.cost.talent} Talent${fx.spell.cost.talentUnlessPriest ? ', free while you control a Priest' : ''}.`);
    if (fx.spell?.requires) out.push(`You need ${whom(fx.spell.requires).replace('your ', 'a ')} on the field.`);
    if (hitsArea(cardId)) out.push('Its area damage also hits airborne monsters.');
    return out;
  }
  const inert = u?.tokenOf?.cannotAct;
  if (u && !where.mine) out.push(inert ? 'It cannot act. Attack it to destroy it.' : 'Enemy monster. To attack it: Battle Phase, click your monster, then its red outline.');
  else if (u) out.push(inert ? 'It cannot move or attack.' : 'Battle Phase: click it, then a blue cell to move, then a red outline to attack. One action a turn.');
  else if (fx.tribute) out.push(`Costs ${d.level} Energy and a ${card(fx.tribute.of).name} that has been on your field for a turn: click this card, then that monster's cell.`);
  else out.push(`Main Phase: click it, then a glowing cell. It costs ${d.level} Energy and can fight the same turn if you summon it before the Battle Phase.`);
  const melee = (u?.tokenOf ? !inert : d.attack === 'melee');
  if (melee && !inert) out.push(d.reach && !u?.tokenOf ? 'Melee with Reach: hits the 8 cells around it, airborne monsters too.' : 'Melee: hits the 8 cells around it, but not airborne monsters.');
  else if (d.attack === 'ranged' && !u?.tokenOf) out.push(`Ranged: hits up to ${d.range} cells away, airborne monsters too. Keep your distance: right next to its target it deals only a quarter.`);
  if(d.id==='mosquito')out.push('Low flight lets adjacent melee attackers hit you.');else if (d.flying && !u?.tokenOf) out.push('Flies over monsters, lava and traps. Only ranged, Reach and area attacks hit it in the air. It must land to hit the Ancient.');
  if (!u?.tokenOf) for (const a of fx.abilities) {
    const r = a.range ? ` (range ${a.range})` : '';
    if (a.kind === 'active') out.push(`${a.name}${r}: use it instead of attacking.${a.cooldown ? ` Ready again after ${a.cooldown} turns.` : ''}`);
    else if (a.kind === 'anytime') out.push(`${a.name}${r}: use it any time in your turn. It does not use up its action.`);
  }
  if (d.cls === 'hero' && !u?.talent) out.push('Hero: spend 1 Talent on it to unlock its Talent effect and heal it fully.');
  if (hitsArea(cardId) && !u?.tokenOf) out.push('Its area damage also hits airborne monsters.');
  return out;
}

/** Does this card deal damage over an area or a line? */
function hitsArea(cardId: string): boolean {
  const seen = (o: unknown): boolean => {
    if (!o || typeof o !== 'object') return false;
    const v = o as { v?: string; to?: unknown };
    if (v.v === 'deal' && typeof v.to === 'object') return true;
    return Object.values(o).some(seen);
  };
  return seen(effectsOf(cardId).abilities);
}

export interface Lesson { title: string; body: string[]; show?: string }
/** `show` is a CSS selector: the part of the screen the page talks about gets a bright ring. */
export const LESSONS: Lesson[] = [
  { title: 'Your goal', show: '.ancient', body: ['Your Ancient stands on the left, the enemy Ancient on the right. Each has 12,000 HP.', 'Walk your monsters across and bring the enemy Ancient to 0. You also win if the enemy has no card left to draw.'] },
  { title: 'Energy and summoning', show: '.pips[data-pips="me"]', body: ['The gold pips are your Energy. You get 2 on your first turn and 1 more each turn, up to 8. Unspent Energy is lost.', 'A monster costs its Level (its stars) in Energy. Click a card in your hand, then a glowing cell on the left edge of the field.'] },
  { title: 'The turn', show: '.controls', body: ['Main Phase 1: summon and cast spells. Battle Phase: move and fight. Main Phase 2: summon again, but those monsters wait until next turn.', 'So summon first, then press To Battle Phase.'] },
  { title: 'Moving and attacking', show: '.board', body: ['In the Battle Phase, click your monster, then a blue cell to move. Red outlines are targets you can hit from there.', 'Each monster gets one action a turn: move, then attack or use an effect.', 'A monster that survives a melee hit strikes back.'] },
  { title: 'Lava and bridges', show: '.cell.bridge', body: ['A river of lava splits the field. Monsters on foot must cross on one of the 3 bridges.', 'Hold a bridge alone, with no enemy on it, and you can summon straight onto your half of it.', 'If an enemy stands on your summon row, your second row opens for summoning too.'] },
  { title: 'Flying monsters', show: '.board', body: ['A wing icon means it flies. In the air it passes over lava, monsters and traps, and normal melee cannot hit it.', 'Answers: ranged monsters, monsters with Reach, area effects, Downdraft and Net of Thorns. A flier must land to attack the Ancient.'] },
  { title: 'Spells, traps and Talent', show: '.hand', body: ['Spells cost no Energy, but you cast only one a turn (Quick Spells are extra).', 'Your 3 traps are set before turn 1 and spring by themselves.', 'Destroying monsters earns Shards. 16 Shards make 1 Talent, which unlocks a Hero\u2019s special effect.'] },
  { title: 'When you are unsure', show: '.side', body: ['Click any card or monster. The panel on the right shows the full card, with how to use it below.', 'The Help button opens these pages again.'] },
];

/** The next useful thing to do, shown while tips are on. */
export function hintFor(phase: string, o: { canPlay: boolean; left: number; sel: boolean; picks: number }): string {
  if (o.sel) return o.picks ? 'Now pick a target, or choose an action in the box.' : phase === 'battle' ? 'Blue: move there. Red: attack. Click elsewhere to cancel.' : 'Click a glowing cell or target. Click elsewhere to cancel.';
  if (phase === 'main1') return o.canPlay ? 'Click a bright card in your hand to play it.' : 'Nothing left to play. Go to the Battle Phase.';
  if (phase === 'battle') return o.left ? 'Click one of your pulsing monsters to move and attack.' : 'All your monsters have acted. Go to Main Phase 2 or end your turn.';
  return o.canPlay ? 'Last chance to play cards this turn. Monsters summoned now act next turn.' : 'Nothing left to play. End your turn.';
}

export const BOT_INFO: Record<string, { label: string; style: string; text: string }> = {
  easy: { label: 'Easy', style: 'The Novice', text: 'Misjudges trades, forgets to move some monsters and often leaves Energy unspent. Good for learning.' },
  normal: { label: 'Normal', style: 'The Brawler', text: 'Always takes the best hit it sees right now and pushes forward. It never plans ahead, so you can bait it.' },
  hard: { label: 'Hard', style: 'The Strategist', text: 'Drafts several plans each turn, imagines your best reply and picks the safest. It knows its deck\u2019s combos and guards its Ancient.' },
};
