// Seedspire's tuning in one place: the island's shape, every block kind, the dusk clock, the
// growth timings and the player's body. The rest of the game reads its numbers from here.

/** The fixed simulation step, in seconds. */
export const STEP = 1 / 60;

/** The island grid: a disc of blocks floating in the dusk sky. */
export const WORLD = {
  sizeX: 64,
  sizeY: 48,
  sizeZ: 64,
  top: 26,
  radius: 23,
};

export const AIR = 0;
export const MOSS = 1;
export const LOAM = 2;
export const SLATE = 3;
export const SEED = 4;
export const STEM = 5;
export const BLOOM = 6;
export const GLISTEN = 7;

/** Every block kind: its name, flat colour and whether it stops the player. */
export const BLOCKS = [
  { name: 'Air', color: null, solid: false },
  { name: 'Mosscap', color: '#74c46b', solid: true },
  { name: 'Loam', color: '#8a6a4a', solid: true },
  { name: 'Slate', color: '#7d8699', solid: true },
  { name: 'Spire seed', color: '#e8d487', solid: true },
  { name: 'Spire stem', color: '#8fd97b', solid: true },
  { name: 'Sunbloom', color: '#ffc95e', solid: true },
  { name: 'Glisten', color: '#93e6ff', solid: true },
];

/** The hotbar: seeds first, then the two materials the island is made of. */
export const HOTBAR = [SEED, LOAM, SLATE];

export const GAME = {
  goal: 24,
  duskSeconds: 180,
  startSeeds: 6,
  startLoam: 8,
  startSlate: 4,
  reach: 6,
  bloomScore: 10,
  glistenScore: 25,
};

/** Seconds from planting to each stage: seed, stem, taller stem, sunbloom. */
export const GROWTH = { stem: 1.7, tall: 3.4, bloom: 5.2 };

export const PLAYER = {
  radius: 0.3,
  height: 1.8,
  eye: 1.62,
  walk: 5.2,
  sprint: 7.8,
  jump: 9,
  gravity: 26,
  terminal: 48,
};

export const CAMERA = { fov: 72, near: 0.08, far: 1400 };
