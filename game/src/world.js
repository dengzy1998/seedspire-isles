import { WORLD, BLOCK, BLOCK_INFO } from './config.js';
import { mulberry32, ridge } from './random.js';

const SOLID = new Set(
  Object.keys(BLOCK_INFO)
    .map(Number)
    .filter((type) => BLOCK_INFO[type].solid),
);

/** A floating dusk isle held as a sparse voxel map plus one column record per x,z. */
export class World {
  constructor(seed = WORLD.seed) {
    this.seed = seed;
    this.blocks = new Map();
    this.columns = new Map();
    this.generate();
  }

  static key(x, y, z) {
    return `${x},${y},${z}`;
  }

  clear() {
    this.blocks.clear();
    this.columns.clear();
  }

  get(x, y, z) {
    return this.blocks.get(World.key(x, y, z)) ?? BLOCK.air;
  }

  set(x, y, z, type) {
    const k = World.key(x, y, z);
    if (type === BLOCK.air) this.blocks.delete(k);
    else this.blocks.set(k, type);
  }

  remove(x, y, z) {
    this.blocks.delete(World.key(x, y, z));
  }

  isSolid(x, y, z) {
    return SOLID.has(this.get(x, y, z));
  }

  topAt(x, z) {
    const col = this.columns.get(`${x},${z}`);
    return col ? col.top : null;
  }

  groundBelow(x, y, z) {
    return this.get(x, y - 1, z);
  }

  /** Inside the isle's footprint and between its underside and the build ceiling. */
  inBounds(x, y, z) {
    const col = this.columns.get(`${x},${z}`);
    if (!col) return false;
    return y >= col.bottom && y <= col.top + WORLD.buildHeadroom;
  }

  spawnPoint() {
    const top = this.topAt(0, 0) ?? 3;
    return { x: 0.5, y: top + 1, z: 0.5 };
  }

  /** Mossbed cells whose top is open, used for seeding the screenshot gardens. */
  plantingTiles() {
    const tiles = [];
    for (const [key, col] of this.columns) {
      const [x, z] = key.split(',').map(Number);
      if (this.get(x, col.top, z) === BLOCK.mossbed && this.get(x, col.top + 1, z) === BLOCK.air) {
        tiles.push({ x, y: col.top + 1, z });
      }
    }
    tiles.sort((a, b) => (a.z - b.z) || (a.x - b.x));
    return tiles;
  }

  generate() {
    this.clear();
    const rng = mulberry32(this.seed * 7919 + 13);
    const R = WORLD.radius;

    // 1. Column silhouettes: an uneven rim, a soft centre plateau, a tapered underside.
    for (let x = -R - 5; x <= R + 5; x++) {
      for (let z = -R - 5; z <= R + 5; z++) {
        const d = Math.hypot(x, z);
        const rim = R + (ridge(x + this.seed * 3.1, z - this.seed * 1.7, this.seed) * 9 - 4.5);
        if (d > rim) continue;
        const n = ridge(x * 1.3 + 40, z * 1.3 - 17, this.seed + 5);
        let top = Math.round(2.4 + (n - 0.5) * 5 + Math.sin(x * 0.19) * 0.9 + Math.cos(z * 0.23) * 0.8);
        if (d < 4.2) top = 3;
        else if (d < 7) top = Math.min(top, 4);
        const bottom = Math.round(WORLD.minColumnY + 5 - (rim - d) * 0.62 - n * 2);
        this.columns.set(`${x},${z}`, { top, bottom });
      }
    }

    // 2. Fill each column: mossbed crust, loam below it, slate to the keel.
    for (const [key, col] of this.columns) {
      const [x, z] = key.split(',').map(Number);
      for (let y = col.bottom; y <= col.top; y++) {
        const depth = col.top - y;
        const type = depth === 0 ? BLOCK.mossbed : depth <= 2 ? BLOCK.loam : BLOCK.slate;
        this.set(x, y, z, type);
      }
    }

    // 3. Waystones and boulders: a few landmarks away from the planting plateau.
    const landmarks = [];
    for (let i = 0; i < 9; i++) {
      const angle = rng() * Math.PI * 2;
      const dist = 7.5 + rng() * (R - 9);
      const x = Math.round(Math.cos(angle) * dist);
      const z = Math.round(Math.sin(angle) * dist);
      const top = this.topAt(x, z);
      if (top === null) continue;
      if (landmarks.some((p) => Math.hypot(p.x - x, p.z - z) < 4.5)) continue;
      landmarks.push({ x, z });
      if (i % 2 === 0) {
        // A weathered waystone, two or three blocks tall.
        const h = 2 + (rng() < 0.5 ? 1 : 0);
        for (let y = 1; y <= h; y++) this.set(x, top + y, z, BLOCK.slate);
      } else {
        // A low mossy boulder.
        this.set(x, top + 1, z, BLOCK.slate);
        if (rng() < 0.6) this.set(x + 1, top + 1, z, BLOCK.mossbed);
      }
    }

    // 4. A ring of small hearthstone markers frames the centre without boxing it in.
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const x = Math.round(Math.cos(a) * 6.6);
      const z = Math.round(Math.sin(a) * 6.6);
      const top = this.topAt(x, z);
      if (top !== null) this.set(x, top + 1, z, BLOCK.hearthstone);
    }
  }
}
