// Randomness the world can trust: one seeded generator for generation, a stable hash for colour
// jitter, and smooth value noise for the island's outline and surface.

/** A mulberry32 generator: the same seed always rebuilds the same island. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable 0 to 1 value for a block position, so its tint never flickers between rebuilds. */
export function hash3(x, y, z) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 2D value noise in 0 to 1, built on a wrapped lattice of seeded values. */
export function createNoise2D(random, period = 64) {
  const lattice = new Float32Array(period * period);
  for (let i = 0; i < lattice.length; i += 1) lattice[i] = random();
  const wrap = (value) => ((value % period) + period) % period;
  const at = (x, y) => lattice[wrap(y) * period + wrap(x)];
  return function noise(x, y) {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const a = at(x0, y0);
    const b = at(x0 + 1, y0);
    const c = at(x0, y0 + 1);
    const d = at(x0 + 1, y0 + 1);
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };
}
