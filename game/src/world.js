// The block grid: generation of the floating island from a seed (weathered rim, mossy top, loam
// crust, slate core, a scatter of glisten seams and one broken ring of standing stones), reading
// and writing cells, and the ray the player aims with.
import { AIR, BLOCKS, GLISTEN, LOAM, MOSS, SLATE, WORLD } from './config.js';
import { createNoise2D } from './random.js';

export function createWorld(random) {
  const { sizeX, sizeY, sizeZ } = WORLD;
  const cells = new Uint8Array(sizeX * sizeY * sizeZ);

  const index = (x, y, z) => (y * sizeZ + z) * sizeX + x;
  const inside = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < sizeX && y < sizeY && z < sizeZ;
  const get = (x, y, z) => (inside(x, y, z) ? cells[index(x, y, z)] : AIR);
  const set = (x, y, z, id) => {
    if (inside(x, y, z)) cells[index(x, y, z)] = id;
    return id;
  };
  const solid = (x, y, z) => BLOCKS[get(x, y, z)].solid;

  /** The highest solid block in a column, or -1 where the island has already fallen away. */
  function topAt(x, z) {
    for (let y = sizeY - 1; y >= 0; y -= 1) if (solid(x, y, z)) return y;
    return -1;
  }

  /** A broken ring of standing stones, the island's one landmark. */
  function raiseRuin(centerX, centerZ) {
    const base = topAt(centerX, centerZ);
    if (base < 0) return;
    for (let dx = -2; dx <= 2; dx += 1) {
      for (let dz = -2; dz <= 2; dz += 1) {
        const rim = Math.abs(dx) === 2 || Math.abs(dz) === 2;
        if (!rim) {
          set(centerX + dx, base, centerZ + dz, MOSS);
          continue;
        }
        if ((dx + dz + 8) % 3 === 1) continue;
        const height = Math.abs(dx) === 2 && Math.abs(dz) === 2 ? 3 : 2;
        for (let k = 1; k <= height; k += 1) set(centerX + dx, base + k, centerZ + dz, k === height ? MOSS : SLATE);
      }
    }
  }

  /** Rebuild the whole island from the generator's seed. */
  function generate() {
    cells.fill(AIR);
    const noise = createNoise2D(random);
    const centerX = sizeX / 2;
    const centerZ = sizeZ / 2;

    for (let x = 0; x < sizeX; x += 1) {
      for (let z = 0; z < sizeZ; z += 1) {
        const dx = x + 0.5 - centerX;
        const dz = z + 0.5 - centerZ;
        const distance = Math.hypot(dx, dz);
        const wobble = (noise(x * 0.09, z * 0.09) - 0.5) * 7 + (noise(x * 0.21, z * 0.21) - 0.5) * 2.6;
        const rim = WORLD.radius + wobble;
        if (distance > rim) continue;

        const fall = Math.max(0, 1 - distance / rim);
        const lift = Math.round(fall * 2 + (noise(x * 0.13 + 11, z * 0.13 + 7) - 0.5) * 4);
        const top = WORLD.top + lift;
        const depth = 2 + Math.round(Math.pow(fall, 1.5) * 13 + (noise(x * 0.3, z * 0.3) - 0.5) * 2);

        for (let y = top; y >= top - depth && y > 0; y -= 1) {
          const tier = top - y;
          set(x, y, z, tier === 0 ? MOSS : tier <= 2 ? LOAM : SLATE);
        }
      }
    }

    // Glisten seams: small pockets of bright ore buried in the slate, worth digging for.
    for (let seam = 0; seam < 16; seam += 1) {
      const angle = random() * Math.PI * 2;
      const distance = Math.sqrt(random()) * (WORLD.radius - 5);
      const seamX = Math.round(centerX + Math.cos(angle) * distance);
      const seamZ = Math.round(centerZ + Math.sin(angle) * distance);
      const surface = topAt(seamX, seamZ);
      if (surface < 0) continue;
      const seamY = surface - 4 - Math.floor(random() * 6);
      for (let shard = 0; shard < 4; shard += 1) {
        const x = seamX + Math.round((random() - 0.5) * 2);
        const y = seamY + Math.round((random() - 0.5) * 2);
        const z = seamZ + Math.round((random() - 0.5) * 2);
        if (get(x, y, z) === SLATE) set(x, y, z, GLISTEN);
      }
    }

    // A few surface boulders give the eye something to read across the moss.
    for (let boulder = 0; boulder < 7; boulder += 1) {
      const angle = random() * Math.PI * 2;
      const distance = 4 + random() * (WORLD.radius - 8);
      const rockX = Math.round(centerX + Math.cos(angle) * distance);
      const rockZ = Math.round(centerZ + Math.sin(angle) * distance);
      const surface = topAt(rockX, rockZ);
      if (surface < 0) continue;
      set(rockX, surface + 1, rockZ, SLATE);
      if (random() > 0.4) set(rockX + 1, surface + 1, rockZ, SLATE);
    }

    raiseRuin(Math.round(centerX + 8), Math.round(centerZ - 4));
  }

  /**
   * The first solid block a ray meets, with the normal of the face it entered through
   * (Amanatides and Woo's grid walk). Null when the ray finds nothing within reach.
   */
  function pick(origin, direction, maxDistance) {
    let x = Math.floor(origin.x);
    let y = Math.floor(origin.y);
    let z = Math.floor(origin.z);
    const stepX = direction.x > 0 ? 1 : -1;
    const stepY = direction.y > 0 ? 1 : -1;
    const stepZ = direction.z > 0 ? 1 : -1;
    const deltaX = direction.x === 0 ? Infinity : Math.abs(1 / direction.x);
    const deltaY = direction.y === 0 ? Infinity : Math.abs(1 / direction.y);
    const deltaZ = direction.z === 0 ? Infinity : Math.abs(1 / direction.z);
    let maxX = direction.x === 0 ? Infinity : (direction.x > 0 ? x + 1 - origin.x : origin.x - x) / Math.abs(direction.x);
    let maxY = direction.y === 0 ? Infinity : (direction.y > 0 ? y + 1 - origin.y : origin.y - y) / Math.abs(direction.y);
    let maxZ = direction.z === 0 ? Infinity : (direction.z > 0 ? z + 1 - origin.z : origin.z - z) / Math.abs(direction.z);
    let normalX = 0;
    let normalY = 0;
    let normalZ = 0;
    let distance = 0;

    for (let step = 0; step < 256; step += 1) {
      if (solid(x, y, z)) return { x, y, z, normalX, normalY, normalZ, distance };
      if (maxX < maxY && maxX < maxZ) {
        x += stepX;
        distance = maxX;
        maxX += deltaX;
        normalX = -stepX;
        normalY = 0;
        normalZ = 0;
      } else if (maxY < maxZ) {
        y += stepY;
        distance = maxY;
        maxY += deltaY;
        normalX = 0;
        normalY = -stepY;
        normalZ = 0;
      } else {
        z += stepZ;
        distance = maxZ;
        maxZ += deltaZ;
        normalX = 0;
        normalY = 0;
        normalZ = -stepZ;
      }
      if (distance > maxDistance) return null;
    }
    return null;
  }

  return { sizeX, sizeY, sizeZ, cells, generate, get, set, solid, topAt, pick };
}
