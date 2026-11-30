// Seeds are planted as blocks and grow in real time: each seed climbs two stem blocks, then opens
// a sunbloom. A spire stops climbing when something solid sits where its next block would go, so a
// build can shape the flowers it grows.
import { AIR, BLOOM, GROWTH, SEED, STEM } from './config.js';

export function createSeeds(world, random, hooks = {}) {
  const plants = [];

  function plant(x, y, z) {
    plants.push({ x, y, z, age: 0, stage: 0 });
  }

  /** Stop tracking the spire whose cell (base, stem or bloom) was just removed. */
  function forget(x, y, z) {
    for (let i = plants.length - 1; i >= 0; i -= 1) {
      const spire = plants[i];
      const grown = Math.max(1, spire.stage);
      for (let step = 0; step < grown; step += 1) {
        if (spire.x === x && spire.y + step === y && spire.z === z) {
          plants.splice(i, 1);
          return true;
        }
      }
    }
    return false;
  }

  function stageFor(age) {
    if (age >= GROWTH.bloom) return 3;
    if (age >= GROWTH.tall) return 2;
    if (age >= GROWTH.stem) return 1;
    return 0;
  }

  /** Age every spire and raise the blocks each stage unlocks. */
  function update(dt) {
    for (const spire of plants) {
      if (spire.stage >= 3) continue;
      spire.age += dt;
      const target = stageFor(spire.age);
      while (spire.stage < target) {
        const y = spire.y + spire.stage;
        const cell = world.get(spire.x, y, spire.z);
        const replaceable = spire.stage === 0 ? cell === SEED || cell === AIR : cell === AIR;
        if (!replaceable) break;
        const kind = spire.stage === 2 ? BLOOM : STEM;
        world.set(spire.x, y, spire.z, kind);
        spire.stage += 1;
        hooks.blockChanged?.(spire.x, y, spire.z);
        if (spire.stage === 3) hooks.bloomed?.(spire);
      }
    }
  }

  function clear() {
    plants.length = 0;
  }

  return { plant, forget, update, clear, count: () => plants.length };
}
