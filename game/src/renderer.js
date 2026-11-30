import { COLORS } from './config.js';

const lerp = (a, b, t) => a + (b - a) * t;
const mixHex = (a, b, t) =>
  (Math.round(lerp((a >> 16) & 255, (b >> 16) & 255, t)) << 16) |
  (Math.round(lerp((a >> 8) & 255, (b >> 8) & 255, t)) << 8) |
  Math.round(lerp(a & 255, b & 255, t));

function radialTexture(inner, outer) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.35, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

/** Everything visual: the dusk sky, the island mesh, bloom glows and the pick outline. */
export class Renderer {
  constructor(container) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 0.92;
    container.appendChild(this.renderer.domElement);
    this.canvas = this.renderer.domElement;

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(COLORS.fog, 34, 105);
    this.camera = new THREE.PerspectiveCamera(74, window.innerWidth / window.innerHeight, 0.05, 600);
    this.camera.rotation.order = 'YXZ';

    this.dusk = 0;
    this.time = 0;
    this.glowGroup = new THREE.Group();
    this.scene.add(this.glowGroup);

    this.buildSky();
    this.buildLights();
    this.buildSun();
    this.buildClouds();
    this.buildFireflies();
    this.buildSelection();
    this.resize();
  }

  buildSky() {
    this.skyUniforms = {
      top: { value: new THREE.Color(COLORS.skyTop) },
      mid: { value: new THREE.Color(COLORS.skyMid) },
      low: { value: new THREE.Color(COLORS.skyLow) },
      horizon: { value: new THREE.Color(COLORS.horizon) },
    };
    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(360, 32, 20),
      new THREE.ShaderMaterial({
        uniforms: this.skyUniforms,
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
        vertexShader: `
          varying vec3 vPos;
          void main() {
            vPos = position;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 horizon;
          varying vec3 vPos;
          void main() {
            float h = clamp(normalize(vPos).y * 0.5 + 0.5, 0.0, 1.0);
            vec3 col = mix(horizon, low, smoothstep(0.44, 0.54, h));
            col = mix(col, mid, smoothstep(0.54, 0.68, h));
            col = mix(col, top, smoothstep(0.68, 0.95, h));
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    );
    sky.frustumCulled = false;
    this.scene.add(sky);
    this.sky = sky;
  }

  buildLights() {
    this.hemi = new THREE.HemisphereLight(0xbda8e8, 0x4a3555, 0.5);
    this.scene.add(this.hemi);
    this.sunLight = new THREE.DirectionalLight(0xffc089, 0.85);
    this.sunLight.position.set(-28, 20, -34);
    this.scene.add(this.sunLight);
    this.fill = new THREE.DirectionalLight(0x7f9dff, 0.16);
    this.fill.position.set(18, 10, 26);
    this.scene.add(this.fill);
  }

  buildSun() {
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: radialTexture('rgba(255,244,214,1)', 'rgba(255,186,112,0.62)'),
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        transparent: true,
        fog: false,
      }),
    );
    glow.scale.set(66, 66, 1);
    glow.position.set(-150, 26, -250);
    this.scene.add(glow);
    this.sunSprite = glow;
    this.sunDisc = glow;
  }

  buildClouds() {
    this.clouds = new THREE.Group();
    const material = new THREE.MeshLambertMaterial({ color: 0x8a6fa8, transparent: true, opacity: 0.82, flatShading: true });
    for (let i = 0; i < 11; i++) {
      const cloud = new THREE.Group();
      const a = (i / 11) * Math.PI * 2 + i * 0.37;
      const r = 45 + (i % 4) * 13;
      cloud.position.set(Math.cos(a) * r, 24 + (i % 3) * 7, Math.sin(a) * r);
      for (let j = 0; j < 4; j++) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(7 + j * 2.4, 1.6 + (j % 2) * 0.8, 5 + (j % 3) * 2), material);
        slab.position.set((j - 1.5) * 4.4, (j % 2) * 1.2, (j % 3 - 1) * 1.8);
        cloud.add(slab);
      }
      this.clouds.add(cloud);
    }
    this.scene.add(this.clouds);
  }

  buildFireflies() {
    const count = 160;
    const pos = new Float32Array(count * 3);
    this.fireflyBase = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = 3 + Math.random() * 20;
      const x = Math.cos(a) * r;
      const z = Math.sin(a) * r;
      const y = 3 + Math.random() * 9;
      pos[i * 3] = this.fireflyBase[i * 3] = x;
      pos[i * 3 + 1] = this.fireflyBase[i * 3 + 1] = y;
      pos[i * 3 + 2] = this.fireflyBase[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.fireflies = new THREE.Points(
      geo,
      new THREE.PointsMaterial({
        color: 0xffe3a1,
        size: 0.18,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        map: radialTexture('rgba(255,255,255,1)', 'rgba(255,214,120,0.65)'),
      }),
    );
    this.scene.add(this.fireflies);
  }

  buildSelection() {
    const box = new THREE.BoxGeometry(1.006, 1.006, 1.006);
    this.selection = new THREE.LineSegments(
      new THREE.EdgesGeometry(box),
      new THREE.LineBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.9 }),
    );
    this.selection.visible = false;
    this.scene.add(this.selection);
  }

  setWorld(geometry, bloomSpots) {
    if (this.worldMesh) {
      this.scene.remove(this.worldMesh);
      this.worldMesh.geometry.dispose();
    }
    this.worldMaterial = this.worldMaterial || new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.worldMesh = new THREE.Mesh(geometry, this.worldMaterial);
    this.scene.add(this.worldMesh);
    this.setBloomGlows(bloomSpots);
  }

  setBloomGlows(spots) {
    while (this.glowGroup.children.length) {
      const child = this.glowGroup.children.pop();
      child.material.dispose();
    }
    if (!this.glowMap) {
      this.glowMap = radialTexture('rgba(255,255,255,1)', 'rgba(255,210,120,0.6)');
      this.glistenMap = radialTexture('rgba(230,255,255,1)', 'rgba(120,235,255,0.55)');
    }
    for (const spot of spots) {
      const sprite = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: spot.glisten ? this.glistenMap : this.glowMap,
          color: spot.glisten ? 0xaef8ff : 0xffc970,
          blending: THREE.AdditiveBlending,
          transparent: true,
          depthWrite: false,
        }),
      );
      sprite.material.opacity = 0.72;
      sprite.position.set(spot.x, spot.y, spot.z);
      const s = spot.glisten ? 1.9 : 1.35;
      sprite.scale.set(s, s, 1);
      this.glowGroup.add(sprite);
    }
  }

  setSelection(cell) {
    if (!cell) {
      this.selection.visible = false;
      return;
    }
    this.selection.visible = true;
    this.selection.position.set(cell.x + 0.5, cell.y + 0.5, cell.z + 0.5);
  }

  setDusk(t) {
    this.dusk = Math.max(0, Math.min(1, t));
    const d = this.dusk;
    this.skyUniforms.mid.value.setHex(mixHex(0x5b3f7a, 0x231c45, d));
    this.skyUniforms.low.value.setHex(mixHex(0xe08a6a, 0x3c2b5c, d));
    this.skyUniforms.horizon.value.setHex(mixHex(0xffbe86, 0x6a4470, d));
    this.sunSprite.position.y = lerp(26, -26, d);
    this.sunSprite.material.opacity = lerp(1, 0.3, d);
    this.sunSprite.material.color.setHex(mixHex(0xffffff, 0xff8a63, d));
    this.sunLight.intensity = lerp(0.85, 0.28, d);
    this.sunLight.color.setHex(mixHex(0xffc089, 0x9a6ad8, d));
    this.hemi.intensity = lerp(0.5, 0.3, d);
    this.scene.fog.color.setHex(mixHex(0x4a3560, 0x1c1533, d));
    this.scene.fog.near = lerp(34, 24, d);
    this.scene.fog.far = lerp(105, 80, d);
    this.renderer.toneMappingExposure = lerp(0.92, 0.82, d);
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    this.clouds.rotation.y = t * 0.006;
    this.sunSprite.material.rotation = Math.sin(t * 0.02) * 0.02;

    const attr = this.fireflies.geometry.getAttribute('position');
    for (let i = 0; i < attr.count; i++) {
      attr.array[i * 3 + 1] = this.fireflyBase[i * 3 + 1] + Math.sin(t * 0.7 + i * 1.7) * 0.6;
      attr.array[i * 3] = this.fireflyBase[i * 3] + Math.sin(t * 0.23 + i) * 0.4;
    }
    attr.needsUpdate = true;

    if (this.selection.visible) {
      this.selection.material.opacity = 0.55 + Math.sin(t * 6) * 0.3;
    }
  }

  setCameraPose(pos, yaw, pitch) {
    this.camera.position.copy(pos);
    this.camera.rotation.set(pitch, yaw, 0, 'YXZ');
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  render() {
    this.renderer.render(this.scene, this.camera);
  }
}
