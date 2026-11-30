// Turns the voxel grid into one merged, vertex-coloured mesh plus the handful of positions
// that glow. Baking the face shading into colour keeps dusk light cheap and even.

import { BLOCKS, BLOCK_DEFS } from './config.js';
import { hash2 } from './random.js';

const THREE = window.THREE;

// Each face: its normal, the brightness dusk puts on it, and four corners wound outward.
const FACES = [
  { n: [1, 0, 0], light: 0.8, corners: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
  { n: [-1, 0, 0], light: 0.66, corners: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
  { n: [0, 1, 0], light: 1.0, corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], light: 0.42, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], light: 0.72, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { n: [0, 0, -1], light: 0.58, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

/** The colour a block shows on one face, warmed a touch toward the low sun. */
function faceColour(id, axis) {
  const def = BLOCK_DEFS[id];
  if (!def) return 0xffffff;
  return axis === 2 ? def.bottom : axis === 1 ? def.top : def.side;
}

function channel(hex, shift) {
  return ((hex >> shift) & 0xff) / 255;
}

/**
 * Build the island mesh. Returns { geometry, glows } where glows are block centres that
 * should carry a soft additive light (blooms and emberstone).
 */
export function buildIslandMesh(world) {
  const positions = [];
  const colours = [];
  const glows = [];
  const { sizeX, sizeY, sizeZ } = world;

  for (let y = 0; y < sizeY; y++) {
    for (let z = 0; z < sizeZ; z++) {
      for (let x = 0; x < sizeX; x++) {
        const id = world.get(x, y, z);
        if (id === BLOCKS.AIR) continue;

        const def = BLOCK_DEFS[id];
        if (!def) continue;

        const grain = 0.93 + hash2(x * 3 + z, y * 5 + x, world.seed) * 0.14;
        if (def.glow) glows.push({ x: x + 0.5, y: y + 0.5, z: z + 0.5, colour: def.glow });

        for (let f = 0; f < FACES.length; f++) {
          const face = FACES[f];
          const nx = x + face.n[0];
          const ny = y + face.n[1];
          const nz = z + face.n[2];
          if (world.isSolid(nx, ny, nz)) continue;

          const axis = face.n[1] === 1 ? 1 : face.n[1] === -1 ? 2 : 0;
          const hex = faceColour(id, axis);
          const shade = face.light * grain;
          const r = channel(hex, 16) * shade;
          const g = channel(hex, 8) * shade;
          const b = channel(hex, 0) * shade;

          const c = face.corners;
          positions.push(
            x + c[0][0], y + c[0][1], z + c[0][2],
            x + c[1][0], y + c[1][1], z + c[1][2],
            x + c[2][0], y + c[2][1], z + c[2][2],
            x + c[0][0], y + c[0][1], z + c[0][2],
            x + c[2][0], y + c[2][1], z + c[2][2],
            x + c[3][0], y + c[3][1], z + c[3][2],
          );
          for (let v = 0; v < 6; v++) colours.push(r, g, b);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
  geometry.computeBoundingSphere();
  return { geometry, glows };
}
