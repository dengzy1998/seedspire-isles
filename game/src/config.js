// Seedspire's numbers and block palette. Everything the game measures lives here.

export const WORLD = {
  radius: 18,
  minColumnY: -10,
  buildHeadroom: 14,
  fallLimit: -16,
  seed: 7,
};

export const RULES = {
  startSeeds: 6,
  startBlocks: 12,
  bloomGoal: 24,
  scoreGoal: 240,
  duskSeconds: 180,
  sunScore: 10,
  glistenScore: 25,
  glistenSeeds: 2,
  glistenChance: 0.14,
  growth: { stem: 1.7, tall: 3.4, bloom: 5.2 },
  reach: 6.5,
};

export const BLOCK = {
  air: 0,
  mossbed: 1,
  loam: 2,
  slate: 3,
  stem: 4,
  sunbloom: 5,
  glisten: 6,
  hearthstone: 7,
  seed: 8,
};

// name / base colour / solidity / whether a mined block yields build stock
export const BLOCK_INFO = {
  [BLOCK.mossbed]: { name: 'Mossbed', color: 0x3f8f6b, solid: true, yields: true },
  [BLOCK.loam]: { name: 'Loam', color: 0x6b4b3a, solid: true, yields: true },
  [BLOCK.slate]: { name: 'Slate', color: 0x5a6076, solid: true, yields: true },
  [BLOCK.stem]: { name: 'Spire stem', color: 0x4fb08f, solid: true, yields: false },
  [BLOCK.sunbloom]: { name: 'Sunbloom', color: 0xffc857, solid: true, yield: false },
  [BLOCK.glisten]: { name: 'Glisten bloom', color: 0x9ff4ff, solid: true, yield: false },
  [BLOCK.hearthstone]: { name: 'Hearthstone', color: 0x9a7bd8, solid: true, yields: false },
  [BLOCK.seed]: { name: 'Seed', color: 0x8ce6a8, solid: false, yields: false },
};

export const COLORS = {
  skyTop: 0x1a1638,
  skyMid: 0x5b3f7a,
  skyLow: 0xe08a6a,
  horizon: 0xffbe86,
  sun: 0xffd9a0,
  fog: 0x4a3560,
  ambient: 0x8d7ab8,
  moon: 0xa8c4ff,
};

export const GROWTH_STAGES = ['seed', 'stem', 'tall stem', 'bloom'];
