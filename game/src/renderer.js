// The dusk setting: a gradient sky dome with a low sun, cloud banks below the island, distant rock
// spires, one mesh per chunk of blocks, and the wireframe highlight on the block being aimed at.
import { CAMERA, PLAYER, WORLD } from './config.js';
import { CHUNK_SIZE, buildChunkGeometry } from './mesher.js';
import { createRandom } from './random.js';

const SKY_VERTEX = `
  varying vec3 vSky;
  void main() {
    vSky = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = `
  uniform vec3 topColor;
  uniform vec3 horizonColor;
  uniform vec3 sunColor;
  uniform vec3 sunDirection;
  varying vec3 vSky;
  void main() {
    vec3 direction = normalize(vSky);
    float height = clamp(direction.y * 0.9 + 0.18, 0.0, 1.0);
    vec3 color = mix(horizonColor, topColor, pow(height, 0.6));
    float glow = max(dot(direction, sunDirection), 0.0);
    color += sunColor * pow(glow, 9.0) * 0.32;
    color += sunColor * pow(glow, 210.0) * 1.7;
    gl_FragColor = vec4(color, 1.0);
  }
`;

function createSky() {
  const material = new THREE.ShaderMaterial({
    uniforms: {
      topColor: { value: new THREE.Color('#241d44') },
      horizonColor: { value: new THREE.Color('#ff9a63') },
      sunColor: { value: new THREE.Color('#ffd7a1') },
      sunDirection: { value: new THREE.Vector3(0.45, 0.22, -0.87).normalize() },
    },
    vertexShader: SKY_VERTEX,
    fragmentShader: SKY_FRAGMENT,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), material);
  sky.frustumCulled = false;
  return sky;
}

/** Rock spires and cloud banks that never load and never move: the island's horizon. */
function createBackdrop() {
  const group = new THREE.Group();
  const random = createRandom(4242);
  const rockGeometry = new THREE.IcosahedronGeometry(1, 0);
  const rockColors = [0x5b5372, 0x6b5f80, 0x4f4a66];

  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2 + random() * 0.5;
    const distance = 46 + random() * 46;
    const rock = new THREE.Mesh(
      rockGeometry,
      new THREE.MeshLambertMaterial({ color: rockColors[i % rockColors.length] }),
    );
    const size = 1.6 + random() * 3.6;
    rock.position.set(Math.cos(angle) * distance, 6 + random() * 32, Math.sin(angle) * distance);
    rock.scale.set(size, size * (0.6 + random() * 0.9), size * (0.7 + random() * 0.6));
    rock.rotation.set(random() * 3, random() * 3, random() * 3);
    group.add(rock);
  }

  const cloudMaterial = new THREE.MeshBasicMaterial({
    color: 0xffcdb6,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const cloudGeometry = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 20; i += 1) {
    const cloud = new THREE.Mesh(cloudGeometry, cloudMaterial);
    cloud.scale.set(16 + random() * 34, 0.8 + random() * 0.6, 10 + random() * 22);
    cloud.position.set((random() - 0.5) * 240, 1 + random() * 9, (random() - 0.5) * 240);
    group.add(cloud);
  }
  return group;
}

export function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x4a3b63, 70, 270);
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 1, CAMERA.near, CAMERA.far);
  camera.rotation.order = 'YXZ';

  scene.add(createSky());
  scene.add(new THREE.HemisphereLight(0xffd9b8, 0x2a2347, 1.15));
  const sun = new THREE.DirectionalLight(0xffe0b0, 1.35);
  sun.position.set(40, 55, -30);
  scene.add(sun);
  scene.add(createBackdrop());

  const blockGroup = new THREE.Group();
  scene.add(blockGroup);
  const blockMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const chunks = new Map();
  let world = null;

  const highlight = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(1.01, 1.01, 1.01)),
    new THREE.LineBasicMaterial({ color: 0xfff2c9, transparent: true, opacity: 0.85 }),
  );
  highlight.visible = false;
  scene.add(highlight);

  function rebuildChunk(chunkX, chunkZ) {
    const key = `${chunkX},${chunkZ}`;
    const previous = chunks.get(key);
    if (previous) {
      blockGroup.remove(previous);
      previous.geometry.dispose();
      chunks.delete(key);
    }
    const geometry = buildChunkGeometry(world, chunkX, chunkZ);
    if (!geometry) return;
    const mesh = new THREE.Mesh(geometry, blockMaterial);
    blockGroup.add(mesh);
    chunks.set(key, mesh);
  }

  /** Point the renderer at a generated world and build every chunk once. */
  function attach(nextWorld) {
    world = nextWorld;
    for (const mesh of chunks.values()) {
      blockGroup.remove(mesh);
      mesh.geometry.dispose();
    }
    chunks.clear();
    for (let chunkX = 0; chunkX < Math.ceil(world.sizeX / CHUNK_SIZE); chunkX += 1) {
      for (let chunkZ = 0; chunkZ < Math.ceil(world.sizeZ / CHUNK_SIZE); chunkZ += 1) {
        rebuildChunk(chunkX, chunkZ);
      }
    }
  }

  /** A block changed: rebuild its chunk, plus the neighbours that show faces into it. */
  function blockChanged(x, z) {
    if (!world) return;
    const chunkX = Math.floor(x / CHUNK_SIZE);
    const chunkZ = Math.floor(z / CHUNK_SIZE);
    rebuildChunk(chunkX, chunkZ);
    const localX = x - chunkX * CHUNK_SIZE;
    const localZ = z - chunkZ * CHUNK_SIZE;
    if (localX === 0) rebuildChunk(chunkX - 1, chunkZ);
    if (localX === CHUNK_SIZE - 1) rebuildChunk(chunkX + 1, chunkZ);
    if (localZ === 0) rebuildChunk(chunkX, chunkZ - 1);
    if (localZ === CHUNK_SIZE - 1) rebuildChunk(chunkX, chunkZ + 1);
  }

  function setHighlight(cell) {
    if (!cell) {
      highlight.visible = false;
      return;
    }
    highlight.position.set(cell.x + 0.5, cell.y + 0.5, cell.z + 0.5);
    highlight.visible = true;
  }

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  function firstPerson(body, yaw, pitch) {
    camera.position.set(body.x, body.y + PLAYER.eye, body.z);
    camera.rotation.set(pitch, yaw, 0);
    renderer.render(scene, camera);
  }

  /** The title screen's slow orbit around the whole island. */
  function orbit(elapsed) {
    const centerX = (world ? world.sizeX : WORLD.sizeX) / 2;
    const centerZ = (world ? world.sizeZ : WORLD.sizeZ) / 2;
    const angle = 0.7 + elapsed * 0.05;
    camera.position.set(centerX + Math.cos(angle) * 34, 32, centerZ + Math.sin(angle) * 34);
    camera.lookAt(centerX, 22, centerZ);
    renderer.render(scene, camera);
  }

  return { attach, blockChanged, setHighlight, resize, draw: firstPerson, orbit };
}
