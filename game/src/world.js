// The floating island: a dense voxel grid, its generation from a seed, and the bounds the
// player may build inside. Everything the game modifies goes through this module.

import { BLOCKS, WORLD, ISLAND } from './config.js';
import { makeRng, fbm2, noise2, hash3 } from './random.js';

export class World {
  constructor(seed = 7) {
    this.seed = seed | 0;
    this.sizeX = WORLD.sizeX;
    this.sizeY = WORLD.sizeY;
    this.sizeZ = WORLD.sizeZ;
    this.groundY = WORLD.groundY;
    this.cells = new Uint8Array(this.sizeX * this.sizeY * this.sizeZ);
    this.version = 0;
    this.generate();
  }

  index(x, y, z) {
    return x + this.sizeX * (z + this.sizeZ * y);
  }

  inBounds(x, y, z) {
    return (
      x >= 0 && x < this.sizeX &&
      y >= 0 && y < this.sizeY &&
      z >= 0 && z < this.sizeZ
    );
  }

  get(x, y, z) {
    if (!this.inBounds(x, y, z)) return BLOCKS.AIR;
    return this.cells[this.index(x, y, z)];
  }

  isSolid(x, y, z) {
    return this.get(x, y, z) !== BLOCKS.AIR;
  }

  set(x, y, z, id) {
    if (!this.inBounds(x, y, z)) return false;
    const at = this.index(x, y, z);
    if (this.cells[at] === id) return true;
    this.cells[at] = id;
    this.version++;
    return true;
  }

  /** Highest solid cell in a column, or -1 for empty sky. */
  columnTop(x, z) {
    for (let y = this.sizeY - 1; y >= 0; y--) {
      if (this.isSolid(x, y, z)) return y;
    }
    return -1;
  }

  /** The island's footprint and airspace: where a placed block or seed may land. */
  canBuildAt(x, y, z) {
    if (!this.inBounds(x, y, z)) return false;
    if (y < ISLAND.buildFloor || y > this.groundY + ISLAND.buildCeiling) return false;
    const dx = x - ISLAND.centerX;
    const dz = z - ISLAND.centerZ;
    return Math.hypot(dx, dz) <= ISLAND.buildRadius;
  }

  /** A safe standing spot near the island's middle, looking toward the tallest mound. */
  spawnPoint() {
    const cx = ISLAND.centerX;
    const cz = ISLAND.centerZ;
    const spots = [
      [cx - 3, cz + 7],
      [cx + 4, cz + 6],
      [cx, cz + 8],
      [cx - 6, cz + 4],
    ];
    for (const [x, z] of spots) {
      const top = this.columnTop(x, z);
      if (top >= 0) return { x: x + 0.5, y: top + 1, z: z + 0.5 };
    }
    return { x: cx + 0.5, y: this.groundY + 2, z: cz + 0.5 };
  }

  generate() {
    const rng = makeRng((this.seed * 2654435761) ^ 0x5f356495);
    const { sizeX, sizeZ } = this;
    const cx = ISLAND.centerX;
    const cz = ISLAND.centerZ;
    const R = ISLAND.radius;

    // A few raised mounds give the island a skyline worth climbing.
    const mounds = [];
    for (let i = 0; i < 3; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const dist = rng.range(1.5, R * 0.5);
      mounds.push({
        x: cx + Math.cos(angle) * dist,
        z: cz + Math.sin(angle) * dist,
        r: rng.range(4.2, 7.5),
        h: rng.range(2.4, 4.6),
      });
    }

    const tops = new Int16Array(sizeX * sizeZ).fill(-1);
    for (let z = 0; z < sizeZ; z++) {
      for (let x = 0; x < sizeX; x++) {
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        const dist = Math.hypot(dx, dz);
        const wobble = 1 + (fbm2(x * 0.11, z * 0.11, this.seed) - 0.5) * 0.42;
        const d = dist / (R * wobble);
        if (d > 1) continue;

        let top = this.groundY + Math.round((fbm2(x * 0.075, z * 0.075, this.seed + 3) - 0.5) * 5);
        top -= Math.round(Math.max(0, d - 0.78) * 7);
        for (const m of mounds) {
          const md = Math.hypot(x + 0.5 - m.x, z + 0.5 - m.z) / m.r;
          if (md < 1) top += Math.round(m.h * Math.pow(1 - md, 1.6));
        }
        if (top < 4 || top > this.sizeY - 6) continue;
        tops[z * sizeX + x] = top;
      }
    }

    // Fill each column, tapering its underside so the island looks torn from the ground.
    for (let z = 0; z < sizeZ; z++) {
      for (let x = 0; x < sizeX; x++) {
        const top = tops[z * sizeX + x];
        if (top < 0) continue;
        const dx = x + 0.5 - cx;
        const dz = z + 0.5 - cz;
        const d = Math.min(1, Math.hypot(dx, dz) / R);
        const ragged = noise2(x * 0.21, z * 0.21, this.seed + 41);
        const thickness = 4 + Math.round((1 - d) * 6 + ragged * 3);
        for (let y = top; y >= top - thickness; y--) {
          if (y < 1) break;
          let id;
          if (y === top) id = BLOCKS.LOAM;
          else if (y >= top - 2) id = BLOCKS.STONE;
          else id = BLOCKS.DEEP;
          // Emberstone veins catch the dusk light in the rock.
          if (id !== BLOCKS.LOAM && hash3(x, y, z, this.seed) < 0.022) id = BLOCKS.EMBER;
          this.cells[this.index(x, y, z)] = id;
        }
      }
    }

    // Hanging strands under the rim, like roots torn loose.
    for (let i = 0; i < 26; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const dist = rng.range(R * 0.55, R * 0.95);
      const x = Math.round(cx + Math.cos(angle) * dist);
      const z = Math.round(cz + Math.sin(angle) * dist);
      const base = this.columnTop(x, z);
      if (base < 0) continue;
      const length = rng.between(1, 3);
      for (let k = 1; k <= length; k++) {
        if (base - k > 0) this.cells[this.index(x, base - k, z)] = BLOCKS.DEEP;
      }
    }

    this.dropBoulders(rng);
    this.version++;
  }

  /** A handful of small boulders on the surface, each a reason to walk over and look. */
  dropBoulders(rng) {
    for (let i = 0; i < 7; i++) {
      const angle = rng.range(0, Math.PI * 2);
      const dist = rng.range(3, ISLAND.radius * 0.85);
      const x = Math.round(ISLAND.centerX + Math.cos(angle) * dist);
      const z = Math.round(ISLAND.centerZ + Math.sin(angle) * dist);
      const top = this.columnTop(x, z);
      if (top < 0) continue;
      const h = rng.between(1, 2);
      for (let k = 0; k < h; k++) {
        const id = k === h - 1 && rng.chance(0.35) ? BLOCKS.EMBER : BLOCKS.STONE;
        this.set(x, top + 1 + k, z, id);
      }
    }
  }
}
