// Deterministic randomness: the island, the glisten chance and the shots all draw from seeds,
// so a seed names the same island every time it is asked for.

/** A small fast PRNG (mulberry32) returned as a little toolkit. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min, max) => min + next() * (max - min),
    int: (max) => Math.floor(next() * max),
    chance: (p) => next() < p,
    pick: (list) => list[Math.floor(next() * list.length)],
    /** A whole number in [min, max], both ends included. */
    between: (min, max) => min + Math.floor(next() * (max - min + 1)),
  };
}

/** A stable hash of two lattice coordinates into [0, 1). */
export function hash2(x, z, seed = 0) {
  let h = Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(z | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** A stable hash of three lattice coordinates into [0, 1). */
export function hash3(x, y, z, seed = 0) {
  return hash2(x + Math.imul(y | 0, 0x1b873593), z - Math.imul(y | 0, 0x3c6ef372), seed);
}

const smooth = (t) => t * t * (3 - 2 * t);

/** Smooth value noise over the x/z plane, in [0, 1]. */
export function noise2(x, z, seed = 0) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const tx = smooth(x - xi);
  const tz = smooth(z - zi);
  const a = hash2(xi, zi, seed);
  const b = hash2(xi + 1, zi, seed);
  const c = hash2(xi, zi + 1, seed);
  const d = hash2(xi + 1, zi + 1, seed);
  return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
}

/** Two octaves of value noise, in [0, 1], for a less regular silhouette. */
export function fbm2(x, z, seed = 0) {
  return noise2(x, z, seed) * 0.66 + noise2(x * 2.07 + 5.2, z * 2.07 - 3.1, seed + 17) * 0.34;
}
