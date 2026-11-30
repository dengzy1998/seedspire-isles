import { BLOCK, BLOCK_INFO } from './config.js';
import { hash2 } from './random.js';

// Six cube faces: outward normal, four corners (counter-clockwise from outside), light shade.
const FACES = [
  { dir: [1, 0, 0], shade: 0.78, corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { dir: [-1, 0, 0], shade: 0.64, corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { dir: [0, 1, 0], shade: 1.14, corners: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
  { dir: [0, -1, 0], shade: 0.4, corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { dir: [0, 0, 1], shade: 0.92, corners: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
  { dir: [0, 0, -1], shade: 0.7, corners: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
];

// Palette colours are authored in sRGB; three.js lights and encodes in linear space.
const colorCache = new Map();
function rgb(hex) {
  let out = colorCache.get(hex);
  if (!out) {
    const c = new THREE.Color(hex).convertSRGBToLinear();
    out = [c.r, c.g, c.b];
    colorCache.set(hex, out);
  }
  return out;
}

/** Turns the sparse voxel world into one vertex-coloured BufferGeometry, hiding covered faces. */
export class Mesher {
  constructor(world) {
    this.world = world;
  }

  build() {
    const w = this.world;
    const positions = [];
    const normals = [];
    const colors = [];
    const bloomSpots = [];

    const push = (cx, cy, cz, type, size = 1, lift = 0, tint = 1) => {
      const info = BLOCK_INFO[type];
      if (!info) return;
      const base = rgb(info.color);
      const inset = (1 - size) / 2;
      const ox = cx + inset;
      const oy = cy + lift;
      const oz = cz + inset;
      for (let f = 0; f < FACES.length; f++) {
        const face = FACES[f];
        const nx = face.dir[0];
        const ny = face.dir[1];
        const nz = face.dir[2];
        const neighbour = w.get(cx + nx, cy + ny, cz + nz);
        if (neighbour !== BLOCK.air && BLOCK_INFO[neighbour]?.solid) continue;
        const jitter = 0.9 + hash2(cx * 13 + f, cz * 7 - cy, Math.round(base[0] * 255)) * 0.18;
        const lit = face.shade * jitter;
        const warm = type === BLOCK.sunbloom || type === BLOCK.glisten ? 1.18 : 1;
        const r = Math.min(1, base[0] * lit * warm * tint);
        const g = Math.min(1, base[1] * lit * warm * tint);
        const b = Math.min(1, base[2] * lit * warm * tint);
        // Two triangles per face from its four corners, wound to face outward.
        for (const index of [0, 1, 2, 0, 2, 3]) {
          const c = face.corners[index];
          positions.push(ox + c[0] * size, oy + c[1] * size, oz + c[2] * size);
          normals.push(nx, ny, nz);
          colors.push(r, g, b);
        }
      }
    };

    for (const [key, type] of w.blocks) {
      const [x, y, z] = key.split(',').map(Number);
      if (type === BLOCK.seed) {
        // A seed is a small nub resting on the mossbed, not a full cube.
        push(x, y, z, type, 0.5, 0.02);
      } else if (type === BLOCK.sunbloom || type === BLOCK.glisten) {
        // A bloom reads as a bulb: a wide base cube under a smaller, brighter crown.
        push(x, y, z, type, 0.94, 0.02);
        push(x, y, z, type, 0.62, 0.6, 1.3);
      } else {
        push(x, y, z, type);
      }
      if (type === BLOCK.sunbloom || type === BLOCK.glisten) {
        bloomSpots.push({ x: x + 0.5, y: y + 0.6, z: z + 0.5, glisten: type === BLOCK.glisten });
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geometry.computeBoundingSphere();
    return { geometry, bloomSpots, faces: positions.length / 12 };
  }
}
