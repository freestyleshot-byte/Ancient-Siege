// mulberry32: tiny, fast, seedable. State is a single uint32 kept inside GameState.
export function next(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) >>> 0;
  let x = t;
  x = Math.imul(x ^ (x >>> 15), x | 1);
  x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
  const out = ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  return [out, t];
}

/** Draws a float in [0,1) from the state's rng and advances it. Mutates the passed holder. */
export function rand(h: { rng: number }): number {
  const [v, s] = next(h.rng);
  h.rng = s;
  return v;
}

export function randInt(h: { rng: number }, n: number): number {
  return Math.floor(rand(h) * n);
}

export function shuffle<T>(h: { rng: number }, arr: T[]): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(h, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}
