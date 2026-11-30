// Owns the three.js scene: the dusk sky, the island mesh, bloom glows, block highlight,
// harvest particles and a distant silhouette or two. Nothing here touches game rules.

import { SKY, PLAYER } from './config.js';
import { buildIslandMesh } from './mesher.js';
import { makeRng } from './random.js';

const THREE = window.THREE;

const SKY_VERTEX = `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = `
  uniform vec3 topColor;
  uniform vec3 midColor;
  uniform vec3 lowColor;
  uniform vec3 sunColor;
  uniform vec3 sunDir;
  uniform float dusk;
  varying vec3 vDir;
  void main() {
    vec3 dir = normalize(vDir);
    float h = clamp(dir.y * 0.5 + 0.5, 0.0, 1.0);
    vec3 col = mix(lowColor, midColor, smoothstep(0.34, 0.56, h));
    col = mix(col, topColor, smoothstep(0.56, 0.98, h));
    float sd = max(dot(dir, normalize(sunDir)), 0.0);
    col += sunColor * pow(sd, 260.0) * (1.0 - dusk) * 1.6;
    col += sunColor * pow(sd, 9.0) * (1.0 - dusk) * 0.34;
    col *= mix(1.0, 0.55, dusk);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function softDotTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.08, 520);
    this.camera.rotation.order = 'YXZ';

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setClearColor(0x241f3a, 1);
    this.renderer.autoClear = true;

    this.dusk = 0;
    this.worldVersion = -1;
    this.island = null;
    this.glowPoints = null;
    this.world = null;

    this.scene.fog = new THREE.FogExp2(SKY.fog, 0.0065);
    this.dotTexture = softDotTexture();
    this.islandMaterial = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.buildSky();
    this.buildStars();
    this.buildHighlight();
    this.buildParticles();

    this.resize();
  }

  buildSky() {
    const uniforms = {
      topColor: { value: new THREE.Color(SKY.top) },
      midColor: { value: new THREE.Color(SKY.mid) },
      lowColor: { value: new THREE.Color(SKY.low) },
      sunColor: { value: new THREE.Color(SKY.sun) },
      sunDir: { value: new THREE.Vector3(...SKY.sunDir).normalize() },
      dusk: { value: 0 },
    };
    this.skyUniforms = uniforms;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(340, 32, 20),
      new THREE.ShaderMaterial({
        uniforms,
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    );
    mesh.renderOrder = -10;
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    this.sky = mesh;
  }

  buildStars() {
    const rng = makeRng(90210);
    const pos = [];
    for (let i = 0; i < 420; i++) {
      const u = rng.next();
      const v = rng.range(0.12, 1);
      const theta = u * Math.PI * 2;
      const phi = Math.acos(v);
      const r = 320;
      pos.push(
        Math.sin(phi) * Math.cos(theta) * r,
        Math.cos(phi) * r,
        Math.sin(phi) * Math.sin(theta) * r,
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xffe9d0,
      size: 1.7,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.35,
      fog: false,
      depthWrite: false,
    });
    this.stars = new THREE.Points(geo, mat);
    this.stars.frustumCulled = false;
    this.scene.add(this.stars);
  }

  /** Three far-off isles, only silhouettes, so the horizon says "floating" too. */
  buildBackdrop() {
    const group = new THREE.Group();
    const rng = makeRng(4711);
    const places = [
      { x: -120, y: 26, z: -110, s: 8 },
      { x: 130, y: 10, z: -150, s: 11 },
      { x: 90, y: 40, z: 170, s: 6 },
    ];
    const mat = new THREE.MeshBasicMaterial({ color: 0x574066, fog: false });
    const matLit = new THREE.MeshBasicMaterial({ color: 0x6d4b5f, fog: false });
    for (const place of places) {
      const stack = rng.between(4, 7);
      for (let i = 0; i < stack; i++) {
        const width = place.s * (1 - i / (stack + 2));
        const box = new THREE.Mesh(new THREE.BoxGeometry(width, 2.4, width * 0.8), i === 0 ? matLit : mat);
        box.position.set(place.x + rng.range(-1, 1), place.y - i * 2.3, place.z + rng.range(-1, 1));
        group.add(box);
      }
    }
    this.scene.add(group);
  }

  buildHighlight() {
    const geo = new THREE.BoxGeometry(1.005, 1.005, 1.005);
    const edges = new THREE.EdgesGeometry(geo);
    this.highlight = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0xffe6a8, transparent: true, opacity: 0.9 }),
    );
    this.highlight.visible = false;
    this.scene.add(this.highlight);
  }

  buildParticles() {
    this.particleCount = 180;
    this.particlePos = new Float32Array(this.particleCount * 3);
    this.particleCol = new Float32Array(this.particleCount * 3);
    this.particleVel = new Float32Array(this.particleCount * 3);
    this.particleLife = new Float32Array(this.particleCount);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.particlePos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.particleCol, 3));
    this.particleGeo = geo;
    const mat = new THREE.PointsMaterial({
      size: 0.16,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      map: this.dotTexture,
    });
    this.particles = new THREE.Points(geo, mat);
    this.particles.frustumCulled = false;
    this.scene.add(this.particles);
    this.particleCursor = 0;
    for (let i = 0; i < this.particleCount; i++) this.particlePos[i * 3 + 1] = -999;
  }

  setWorld(world) {
    this.world = world;
    this.refreshWorld(true);
  }

  refreshWorld(force = false) {
    if (!this.world) return;
    if (!force && this.worldVersion === this.world.version) return;
    this.worldVersion = this.world.version;
    const { geometry, glows } = buildIslandMesh(this.world);
    if (this.island) {
      this.scene.remove(this.island);
      this.island.geometry.dispose();
    }
    this.island = new THREE.Mesh(geometry, this.islandMaterial);
    this.scene.add(this.island);

    if (this.glowPoints) {
      this.scene.remove(this.glowPoints);
      this.glowPoints.geometry.dispose();
      this.glowPoints.material.dispose();
      this.glowPoints = null;
    }
    if (glows.length > 0) {
      const pos = [];
      const col = [];
      for (const g of glows) {
        pos.push(g.x, g.y, g.z);
        const c = new THREE.Color(g.colour);
        col.push(c.r, c.g, c.b);
      }
      const ggeo = new THREE.BufferGeometry();
      ggeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      ggeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      const gmat = new THREE.PointsMaterial({
        size: 1.6,
        map: this.dotTexture,
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      });
      this.glowPoints = new THREE.Points(ggeo, gmat);
      this.glowPoints.frustumCulled = false;
      this.scene.add(this.glowPoints);
    }
  }

  setCamera(pos, yaw, pitch) {
    this.camera.position.set(pos.x, pos.y, pos.z);
    this.camera.rotation.set(pitch, yaw, 0);
  }

  lookFrom(pos, target) {
    this.camera.position.set(pos.x, pos.y, pos.z);
    this.camera.lookAt(target.x, target.y, target.z);
    const euler = new THREE.Euler().setFromQuaternion(this.camera.quaternion, 'YXZ');
    return { yaw: euler.y, pitch: euler.x };
  }

  setTarget(hit, colour = 0xffe6a8) {
    if (!hit) {
      this.highlight.visible = false;
      return;
    }
    this.highlight.visible = true;
    this.highlight.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5);
    this.highlight.material.color.setHex(colour);
  }

  burst(x, y, z, colour, count = 10, spread = 2.4) {
    const c = new THREE.Color(colour);
    for (let i = 0; i < count; i++) {
      const at = this.particleCursor;
      this.particleCursor = (this.particleCursor + 1) % this.particleCount;
      const o = at * 3;
      this.particlePos[o] = x + (Math.random() - 0.5) * 0.6;
      this.particlePos[o + 1] = y + (Math.random() - 0.5) * 0.6;
      this.particlePos[o + 2] = z + (Math.random() - 0.5) * 0.6;
      this.particleVel[o] = (Math.random() - 0.5) * spread;
      this.particleVel[o + 1] = Math.random() * spread * 0.8 + 0.6;
      this.particleVel[o + 2] = (Math.random() - 0.5) * spread;
      this.particleCol[o] = c.r;
      this.particleCol[o + 1] = c.g;
      this.particleCol[o + 2] = c.b;
      this.particleLife[at] = 0.55 + Math.random() * 0.35;
    }
    this.particleGeo.attributes.position.needsUpdate = true;
    this.particleGeo.attributes.color.needsUpdate = true;
  }

  updateParticles(dt) {
    let dirty = false;
    for (let i = 0; i < this.particleCount; i++) {
      if (this.particleLife[i] <= 0) continue;
      this.particleLife[i] -= dt;
      const o = i * 3;
      this.particleVel[o + 1] -= 9 * dt;
      this.particlePos[o] += this.particleVel[o] * dt;
      this.particlePos[o + 1] += this.particleVel[o + 1] * dt;
      this.particlePos[o + 2] += this.particleVel[o + 2] * dt;
      if (this.particleLife[i] <= 0) this.particlePos[o + 1] = -999;
      dirty = true;
    }
    if (dirty) this.particleGeo.attributes.position.needsUpdate = true;
  }

  /** Dusk 0 is the orange hour; 1 is the last light, for the loss screen. */
  setDusk(value) {
    this.dusk = value;
    this.skyUniforms.dusk.value = value;
    this.stars.material.opacity = 0.3 + value * 0.5;
    this.scene.fog.color.setHex(value > 0.5 ? 0x4b3a5c : SKY.fog);
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}

export { PLAYER };
