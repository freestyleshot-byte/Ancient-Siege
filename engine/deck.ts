import { card, hasCard } from './cards';

/**
 * A deck is 40 non-Trap cards plus a separate slot of exactly 3 Trap cards (rule 3.1 / 4.4 as changed
 * by Minh's UI brief, 2026-12-22). Traps are never drawn: they are placed on the board at setup.
 */
export interface DeckList { main: string[]; traps: string[] }
export const MAIN_SIZE = 40;
export const TRAP_SLOT = 3;

/** Accepts a DeckList, or a flat list of 43 ids that is split by card kind. */
export function toDeckList(d: DeckList | string[]): DeckList {
  if (!Array.isArray(d)) return d;
  return { main: d.filter((id) => !hasCard(id) || card(id).kind !== 'trap'), traps: d.filter((id) => hasCard(id) && card(id).kind === 'trap') };
}
export const flatDeck = (d: DeckList): string[] => [...d.main, ...d.traps];

/** Validates a deck against rules 3.1-3.3. Returns a list of problems; empty means legal. */
export function validateDeck(input: DeckList | string[]): string[] {
  const { main, traps } = toDeckList(input);
  const errs: string[] = [];
  if (main.length !== MAIN_SIZE) errs.push(`deck has ${main.length} cards, needs exactly ${MAIN_SIZE} non-Trap cards (3.1)`);
  if (traps.length !== TRAP_SLOT) errs.push(`trap slot has ${traps.length} cards, needs exactly ${TRAP_SLOT} Trap cards (3.1)`);
  for (const id of main) if (hasCard(id) && card(id).kind === 'trap') errs.push(`${card(id).name} is a Trap: it goes in the trap slot, not the deck (3.1)`);
  for (const id of traps) if (hasCard(id) && card(id).kind !== 'trap') errs.push(`${card(id).name} is not a Trap and cannot go in the trap slot (3.1)`);
  const counts = new Map<string, number>();
  for (const id of [...main, ...traps]) {
    if (!hasCard(id)) { errs.push(`unknown card ${id}`); continue; }
    counts.set(id, (counts.get(id) ?? 0) + 1);
  }
  let bosses = 0;
  for (const [id, n] of counts) {
    const c = card(id);
    const limit = { common: 5, elite: 2, hero: 1, boss: 1, ancient: 0 }[c.cls];
    if (n > limit) errs.push(`${c.name}: ${n} copies, ${c.cls} limit is ${limit} (3.2)`);
    if (c.cls === 'boss') bosses++;
  }
  if (bosses > 3) errs.push(`${bosses} Boss monsters, maximum is 3 (3.3, changed from 5 on 2026-12-20)`);
  return errs;
}

/**
 * Converts an older 40-card list (traps mixed in, any number) into the new shape: up to 3 of its traps
 * form the slot (padded with copies of its traps, or Ambush when it had none), and the 40 is refilled
 * with extra copies of its own Commons (Elites/Heroes only if no Common copy is free), least-copied first, within copy limits.
 */
export function fromLegacy(ids: string[], padTrap = 'ambush'): DeckList {
  const trapsIn = ids.filter((id) => card(id).kind === 'trap');
  const main = ids.filter((id) => card(id).kind !== 'trap');
  const traps = trapsIn.slice(0, TRAP_SLOT);
  const pool = trapsIn.length ? [...new Set(trapsIn)] : [padTrap];
  const lim = (id: string) => ({ common: 5, elite: 2, hero: 1, boss: 1, ancient: 0 }[card(id).cls]);
  const cnt = (arr: string[], id: string) => arr.filter((x) => x === id).length;
  for (let i = 0; traps.length < TRAP_SLOT && i < 20; i++) { const id = pool[i % pool.length]; if (cnt(traps, id) < lim(id)) traps.push(id); }
  while (traps.length < TRAP_SLOT) traps.push(['ambush', 'slime', 'poison-sting'].find((t) => cnt(traps, t) < lim(t))!);
  const uniq = [...new Set(main)];
  const commons = uniq.filter((id) => card(id).cls === 'common');
  const others = uniq.filter((id) => card(id).cls === 'elite' || card(id).cls === 'hero');
  while (main.length < MAIN_SIZE) {
    const free = (ids: string[]) => ids.filter((id) => cnt(main, id) < lim(id)).sort((a, b) => cnt(main, a) - cnt(main, b));
    const open = free(commons).length ? free(commons) : free(others);
    if (!open.length) break;
    main.push(open[0]);
  }
  return { main, traps };
}
