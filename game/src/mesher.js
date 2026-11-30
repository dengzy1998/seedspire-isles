// Turns blocks into meshes: every exposed face becomes two triangles, tinted by the block's colour,
// the face's baked shade and a per-block jitter, so the island reads as chunky lit voxels without
// any texture files.
import { AIR, BLOCKS } from './config.js';
import { hash3 } from './random.js';

export const CHUNK_SIZE = 16;

const FACES = [
  { normal: [0, 1, 0], shade: 1.0, corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { normal: [0, -1, 0], shade: 0.45, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { normal: [0, 0, 1], shade: 0.82, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { normal: [0, 0, -1], shade: 0.66, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
  { normal: [1, 0, 0], shade: 0.9, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { normal: [-1, 0, 0], shade: 0.58, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
];

const PALETTE = BLOCKS.map((block) => (block.color ? new THREE.Color(block.color) : null));

/**
 * The geometry of one 16 by 16 column chunk, or null when that chunk holds no blocks at all.
 * Faces are dropped when the neighbouring cell is solid, so only the island's skin is drawn.
 */
export function buildChunkGeometry(world, chunkX, chunkZ) {
  const positions = [];
  const colors = [];
  const indices = [];
  const startX = chunkX * CHUNK_SIZE;
  const startZ = chunkZ * CHUNK_SIZE;
  const endX = Math.min(startX + CHUNK_SIZE, world.sizeX);
  const endZ = Math.min(startZ + CHUNK_SIZE, world.sizeZ);

  for (let y = 0; y < world.sizeY; y += 1) {
    for (let z = startZ; z < endZ; z += 1) {
      for (let x = startX; x < endX; x += 1) {
        const id = world.get(x, y, z);
        if (id === AIR) continue;
        const base = PALETTE[id];
        const tint = 0.9 + hash3(x, y, z) * 0.18;
        for (const face of FACES) {
          const [nx, ny, nz] = face.normal;
          if (world.solid(x + nx, y + ny, z + nz)) continue;
          const shade = face.shade * tint;
          const first = positions.length / 3;
          for (const corner of face.corners) {
            const wx = x + corner[0];
            const wy = y + corner[1];
            const wz = z + corner[2];
            const grain = 0.94 + hash3(wx, wy, wz) * 0.12;
            positions.push(wx, wy, wz);
            colors.push(base.r * shade * grain, base.g * shade * grain, base.b * shade * grain);
          }
          indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
        }
      }
    }
  }

  if (positions.length === 0) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
