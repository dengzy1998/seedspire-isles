// Seedspire's tuning table: block palette, island shape, player feel and the seedspire rules.
// Every value the rest of the game reads comes from here, so the game stays one coherent design.

// Voxel ids. AIR is empty; everything else is solid and can support a seed.
export const BLOCKS = Object.freeze({
  AIR: 0,
  LOAM: 1,
  STONE: 2,
  DEEP: 3,
  EMBER: 4,
  SEED: 5,
  STEM: 6,
  TALL: 7,
  BLOOM: 8,
  GLISTEN: 9,
});

// Per-face colours keep the dusk palette warm on top and cool in shadow.
// top/side/bottom are 0xRRGGBB; glow marks blocks that breathe a little light.
export const BLOCK_DEFS = Object.freeze({
  [BLOCKS.LOAM]: { name: 'loam', top: 0x8fb35a, side: 0x74593f, bottom: 0x584634, solid: true, drop: true },
  [BLOCKS.STONE]: { name: 'pale stone', top: 0x9a9382, side: 0x89826f, bottom: 0x6f695b, solid: true, drop: true },
  [BLOCKS.DEEP]: { name: 'umber rock', top: 0x6b6358, side: 0x5b554c, bottom: 0x49453f, solid: true, drop: true },
  [BLOCKS.EMBER]: { name: 'emberstone', top: 0xf0a556, side: 0xd88b3c, bottom: 0x9c5f28, solid: true, drop: true, glow: 0xffa14a },
  [BLOCKS.SEED]: { name: 'seed', top: 0xd8be7a, side: 0xbfa667, bottom: 0x8e7a48, solid: true },
  [BLOCKS.STEM]: { name: 'stem', top: 0x86b05a, side: 0x6d9550, bottom: 0x53723c, solid: true },
  [BLOCKS.TALL]: { name: 'leaf stem', top: 0x9cc766, side: 0x80a955, bottom: 0x5e7f41, solid: true },
  [BLOCKS.BLOOM]: { name: 'sunbloom', top: 0xffe07a, side: 0xffbe4a, bottom: 0xdc8630, solid: true, glow: 0xffcf66 },
  [BLOCKS.GLISTEN]: { name: 'glistenbloom', top: 0xbdf7ff, side: 0x84e4f2, bottom: 0x53b7cc, solid: true, glow: 0x9af2ff },
});

// The floating island: a ragged disc of loam, stone and umber rock.
export const WORLD = Object.freeze({ sizeX: 64, sizeY: 48, sizeZ: 64, groundY: 20 });
export const ISLAND = Object.freeze({
  centerX: 32,
  centerZ: 32,
  radius: 19,
  buildRadius: 21,
  buildCeiling: 17, // blocks above the island's core height
  buildFloor: 2,
});

// First-person movement. Step-up is a whole block: the island is built of them.
export const PLAYER = Object.freeze({
  width: 0.62,
  height: 1.72,
  eye: 1.58,
  walk: 4.7,
  sprint: 6.8,
  jump: 7.4,
  gravity: 22,
  maxFall: 32,
  stepHeight: 1.02,
  reach: 6.5,
});

// A planted seed becomes a spire in real time. A spire cannot grow through a solid block.
export const SEEDSPIRE = Object.freeze({
  stageSeconds: [1.7, 3.4, 5.2], // seed -> stem -> tall stem -> bloom
  bloomScore: 10,
  bloomSeeds: 1,
  glistenScore: 25,
  glistenSeeds: 2,
  glistenChance: 0.14,
});

// The challenge: 24 blooms before dusk falls, or fall off the island and it ends.
export const RULES = Object.freeze({
  startSeeds: 6,
  startBlocks: 12,
  bloomGoal: 24,
  duration: 180,
  fallY: -16,
});

// Colours shared by the sky, the HUD and the fog so the whole screen agrees on the hour.
export const SKY = Object.freeze({
  top: 0x2a2a5e,
  mid: 0x8c4a74,
  low: 0xe98a5c,
  sun: 0xffd08a,
  fog: 0xa26a7c,
  sunDir: [-0.52, 0.11, -0.85],
});

export const BLOCK_COUNT = 10;
