import { it, expect } from "vitest";
import { classroom } from "../web/lesson";
import { apply } from "../engine/game";
it("teaches a real crossing with a trap and attack", () => {
  let { state, lessons } = classroom();
  const log: string[] = [];
  for (const step of lessons)
    for (const a of step.actions) {
      const r = apply(state, a);
      state = r.state;
      log.push(...r.events.map((e) => e.t));
    }
  expect(log).toEqual(
    expect.arrayContaining(["trap", "attack", "cast", "summon"]),
  );
  expect(state.units.find((u) => u.owner === 1)?.pos.r).toBe(8);
});
