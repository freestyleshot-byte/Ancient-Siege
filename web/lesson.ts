// A real reducer-backed practice puzzle. Never submit these actions for rewards.
import { apply, createGame } from "../engine/game";
import { basic } from "../cards/basic";
import type { Action, PlayerId } from "../engine/types";
const middle = (r: number) => ({ c: 3, r });
export function classroom() {
  const decks: [string[], string[]] = [basic.Bastion, basic.Bastion];
  let state = createGame({ seed: 1, decks }).state;
  for (let seed = 2; state.first !== 1; seed++)
    state = createGame({ seed, decks }).state;
  for (const p of [0, 1] as PlayerId[]) {
    const ps = state.players[p];
    for (const id of ["undead-soldier", "johns-boots"]) {
      const j = ps.deck.findIndex((c) => c.cardId === id);
      if (!ps.hand.some((c) => c.cardId === id) && j >= 0) {
        const k = ps.hand.findIndex(
          (c) => !["undead-soldier", "johns-boots"].includes(c.cardId),
        );
        [ps.hand[k], ps.deck[j]] = [ps.deck[j], ps.hand[k]];
      }
    }
    state = apply(state, {
      type: "bindTraps",
      player: p,
      cells: [
        middle(p ? 14 : 9),
        { c: 1, r: p ? 12 : 6 },
        { c: 5, r: p ? 13 : 6 },
      ],
    }).state;
  }
  const hand = (p: PlayerId, id = "undead-soldier") =>
    state.players[p].hand.find((c) => c.cardId === id)!.uid;
  const me = hand(1),
    foe = hand(0);
  const pass = (player: PlayerId): Action => ({ type: "endTurn", player });
  const fight = (player: PlayerId): Action => ({ type: "nextPhase", player });
  const lessons: { why: string; button: string; actions: Action[] }[] = [
    {
      why: "Destroy the enemy Ancient on the right. Traps are already set. Spend 2 Energy on the middle lane.",
      button: "Summon Undead Soldier",
      actions: [{ type: "summon", player: 1, card: me, at: middle(15) }],
    },
    {
      why: "Your soldier normally moves three squares. An equipment spell adds one more step.",
      button: "Equip John’s Boots",
      actions: [
        {
          type: "cast",
          player: 1,
          card: hand(1, "johns-boots"),
          aim: { unit: me },
        },
      ],
    },
    {
      why: "Enter Battle. Ground units need a bridge to cross the lava. Reach the near end of the middle bridge.",
      button: "Move four squares",
      actions: [
        fight(1),
        {
          type: "act",
          player: 1,
          unit: me,
          path: [14, 13, 12, 11].map(middle),
        },
      ],
    },
    {
      why: "Each unit acts once. Pass to see the opponent advance a soldier toward your bridge.",
      button: "End turn",
      actions: [
        pass(1),
        { type: "summon", player: 0, card: foe, at: middle(4) },
        fight(0),
        { type: "act", player: 0, unit: foe, path: [5, 6, 7].map(middle) },
        pass(0),
      ],
    },
    {
      why: "Walk onto the enemy half. Hidden traps may interrupt a planned attack.",
      button: "Cross the center line",
      actions: [
        fight(1),
        { type: "act", player: 1, unit: me, path: [10, 9, 8].map(middle) },
      ],
    },
    {
      why: "Poison Sting stopped you. Infection drains HP. Cross next turn and attack. A surviving melee defender can strike back.",
      button: "Finish crossing and attack",
      actions: [
        pass(1),
        pass(0),
        fight(1),
        {
          type: "act",
          player: 1,
          unit: me,
          path: [middle(8)],
          attack: { unit: foe },
        },
      ],
    },
  ];
  return { state, lessons };
}
