// The twist: planted seeds become living spires. A spire grows through its stages in real time,
// cell by cell, and stops whenever a solid block stands in the way above it.

import { BLOCKS, SEEDSPIRE } from './config.js';

const cellKey = (x, y, z) => `${x},${y},${z}`;

export class Spires {
  constructor(world, random = Math.random) {
    this.world = world;
    this.random = random;
    this.list = [];
    this.cells = new Map();
  }

  reset(world, random = this.random) {
    this.world = world;
    this.random = random;
    this.list = [];
    this.cells.clear();
  }

  /** Plant a seed in an empty cell whose floor is solid. Returns the spire, or null. */
  plant(x, y, z) {
    if (this.world.isSolid(x, y, z)) return null;
    if (!this.world.isSolid(x, y - 1, z)) return null;
    const glisten = this.random() < SEEDSPIRE.glistenChance;
    const spire = { x, y, z, age: 0, stage: 0, glisten, ready: false };
    this.list.push(spire);
    this.world.set(x, y, z, BLOCKS.SEED);
    this.cells.set(cellKey(x, y, z), spire);
    return spire;
  }

  /** The cells a spire would occupy at a stage, top cell last. */
  shape(spire, stage) {
    const out = [{ x: spire.x, y: spire.y, z: spire.z, id: stage === 0 ? BLOCKS.SEED : BLOCKS.STEM }];
    if (stage >= 2) out.push({ x: spire.x, y: spire.y + 1, z: spire.z, id: BLOCKS.TALL });
    if (stage >= 3) {
      out.push({ x: spire.x, y: spire.y + 2, z: spire.z, id: spire.glisten ? BLOCKS.GLISTEN : BLOCKS.BLOOM });
    }
    return out;
  }

  /** Can the spire take its next stage? Solid blocks above it say no. */
  canAdvance(spire, stage) {
    for (const cell of this.shape(spire, stage).slice(1)) {
      if (this.world.isSolid(cell.x, cell.y, cell.z)) return false;
      if (!this.world.inBounds(cell.x, cell.y, cell.z)) return false;
    }
    return true;
  }

  advance(spire, stage) {
    for (const cell of this.shape(spire, stage)) {
      this.world.set(cell.x, cell.y, cell.z, cell.id);
      this.cells.set(cellKey(cell.x, cell.y, cell.z), spire);
    }
    spire.stage = stage;
    spire.ready = stage === 3;
  }

  /** Age every spire, growing the ones with room. Returns the spires that grew. */
  update(dt) {
    const grown = [];
    for (const spire of this.list) {
      spire.age += dt;
      let target = 0;
      while (target < 3 && spire.age >= SEEDSPIRE.stageSeconds[target]) target += 1;
      while (spire.stage < target) {
        const next = spire.stage + 1;
        if (!this.canAdvance(spire, next)) break;
        this.advance(spire, next);
        grown.push(spire);
      }
    }
    return grown;
  }

  spireAt(x, y, z) {
    return this.cells.get(cellKey(x, y, z)) || null;
  }

  /** Remove a spire's blocks and forget it. */
  remove(spire) {
    for (const cell of this.shape(spire, spire.stage)) {
      if (this.world.get(cell.x, cell.y, cell.z) === cell.id) {
        this.world.set(cell.x, cell.y, cell.z, BLOCKS.AIR);
      }
      this.cells.delete(cellKey(cell.x, cell.y, cell.z));
    }
    const at = this.list.indexOf(spire);
    if (at >= 0) this.list.splice(at, 1);
  }

  /**
   * A bloom was clicked. Harvest the whole spire: score and seeds by kind.
   * Returns null when the cell is not a ripe bloom.
   */
  harvestAt(x, y, z) {
    const spire = this.spireAt(x, y, z);
    if (!spire || spire.stage !== 3) return null;
    if (y !== spire.y + 2) return null;
    const glisten = spire.glisten;
    this.remove(spire);
    return {
      glisten,
      score: glisten ? SEEDSPIRE.glistenScore : SEEDSPIRE.bloomScore,
      seeds: glisten ? SEEDSPIRE.glistenSeeds : SEEDSPIRE.bloomSeeds,
      x: spire.x,
      y: spire.y,
      z: spire.z,
    };
  }

  /** A stem or seed was dug out: the spire is uprooted, with no reward. */
  handleMined(x, y, z) {
    const spire = this.spireAt(x, y, z);
    if (!spire) return false;
    this.remove(spire);
    return true;
  }

  count() {
    return this.list.length;
  }

  readyCount() {
    let n = 0;
    for (const spire of this.list) if (spire.stage === 3) n += 1;
    return n;
  }
}
