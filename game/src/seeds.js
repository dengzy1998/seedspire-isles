import { BLOCK, RULES } from './config.js';
import { mulberry32 } from './random.js';

const THRESHOLDS = [RULES.growth.stem, RULES.growth.tall, RULES.growth.bloom];

/** Every planted seed and the voxel spire it is growing into. */
export class SpireGarden {
  constructor(world, seed = 1) {
    this.world = world;
    this.spires = [];
    this.rng = mulberry32(seed * 977 + 41);
    this.onGrow = null;
  }

  clear() {
    this.spires.length = 0;
  }

  plant(x, y, z) {
    if (this.world.get(x, y, z) !== BLOCK.air) return false;
    const soil = this.world.get(x, y - 1, z);
    if (soil !== BLOCK.mossbed) return false;
    this.world.set(x, y, z, BLOCK.seed);
    this.spires.push({
      x,
      y,
      z,
      age: 0,
      stage: 0,
      glisten: this.rng() < RULES.glistenChance,
      blocked: false,
      seedReleased: false,
    });
    return true;
  }

  /** Grow every spire that has reached its next threshold; a solid above stalls it. */
  update(dt) {
    for (const spire of this.spires) {
      spire.age += dt;
      this.advance(spire);
    }
  }

  advance(spire) {
    while (spire.stage < 3) {
      const nextStage = spire.stage + 1;
      if (spire.age < THRESHOLDS[spire.stage]) return;
      const cellY = spire.y + spire.stage;
      const typeAbove = this.world.get(spire.x, cellY + 1, spire.z);
      if (typeAbove !== BLOCK.air) {
        spire.blocked = true;
        return;
      }
      spire.blocked = false;
      if (nextStage === 1) {
        this.world.set(spire.x, spire.y, spire.z, BLOCK.stem);
      } else if (nextStage === 2) {
        this.world.set(spire.x, spire.y + 1, spire.z, BLOCK.stem);
      } else {
        const bloom = spire.glisten ? BLOCK.glisten : BLOCK.sunbloom;
        this.world.set(spire.x, spire.y + 2, spire.z, bloom);
      }
      spire.stage = nextStage;
      if (this.onGrow) this.onGrow(spire, nextStage);
    }
  }

  /** The spire whose bloom sits on this voxel, if any. */
  spireAtBloom(x, y, z) {
    for (const spire of this.spires) {
      if (spire.stage === 3 && spire.x === x && spire.z === z && spire.y + 2 === y) return spire;
    }
    return null;
  }

  harvest(spire) {
    const type = this.world.get(spire.x, spire.y + 2, spire.z);
    if (type !== BLOCK.sunbloom && type !== BLOCK.glisten) return null;
    const glisten = type === BLOCK.glisten;
    for (let yy = spire.y; yy <= spire.y + 2; yy++) {
      const typeHere = this.world.get(spire.x, yy, spire.z);
      if (typeHere === BLOCK.stem || typeHere === BLOCK.sunbloom || typeHere === BLOCK.glisten || typeHere === BLOCK.seed) {
        this.world.remove(spire.x, yy, spire.z);
      }
    }
    this.spires = this.spires.filter((s) => s !== spire);
    return {
      glisten,
      score: glisten ? RULES.glistenScore : RULES.sunScore,
      seeds: glisten ? RULES.glistenSeeds : 1,
    };
  }

  removeSpire(spire) {
    for (let yy = spire.y; yy <= spire.y + 2; yy++) {
      const type = this.world.get(spire.x, yy, spire.z);
      if (type === BLOCK.stem || type === BLOCK.sunbloom || type === BLOCK.glisten || type === BLOCK.seed) {
        this.world.remove(spire.x, yy, spire.z);
      }
    }
    this.spires = this.spires.filter((s) => s !== spire);
  }

  stageName(spire) {
    return ['seed', 'stem', 'tall stem', 'bloom'][spire.stage];
  }

  /** Screenshot helper: jump a spire to a stage and fill its cells immediately. */
  forceStage(spire, stage, age) {
    spire.stage = 0;
    spire.age = age ?? 0;
    for (let s = 1; s <= stage; s++) {
      if (s === 1) this.world.set(spire.x, spire.y, spire.z, BLOCK.stem);
      else if (s === 2) this.world.set(spire.x, spire.y + 1, spire.z, BLOCK.stem);
      else this.world.set(spire.x, spire.y + 2, spire.z, spire.glisten ? BLOCK.glisten : BLOCK.sunbloom);
      spire.stage = s;
    }
  }
}
