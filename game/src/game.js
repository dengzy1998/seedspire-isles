import { BLOCK, BLOCK_INFO, RULES, WORLD } from './config.js';

/** Amanatides-Woo voxel walk: the first non-air cell along a ray and the face it was entered by. */
export function raycastVoxels(world, origin, dir, maxDistance = RULES.reach) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  const stepX = Math.sign(dir.x) || 0;
  const stepY = Math.sign(dir.y) || 0;
  const stepZ = Math.sign(dir.z) || 0;
  const absX = Math.abs(dir.x);
  const absY = Math.abs(dir.y);
  const absZ = Math.abs(dir.z);
  const deltaX = absX > 0 ? 1 / absX : Infinity;
  const deltaY = absY > 0 ? 1 / absY : Infinity;
  const deltaZ = absZ > 0 ? 1 / absZ : Infinity;
  let maxX = absX > 0 ? (stepX > 0 ? (x + 1 - origin.x) / absX : (origin.x - x) / absX) : Infinity;
  let maxY = absY > 0 ? (stepY > 0 ? (y + 1 - origin.y) / absY : (origin.y - y) / absY) : Infinity;
  let maxZ = absZ > 0 ? (stepZ > 0 ? (z + 1 - origin.z) / absZ : (origin.z - z) / absZ) : Infinity;
  let normal = [0, 0, 0];
  let travelled = 0;

  for (let i = 0; i < 512; i++) {
    const type = world.get(x, y, z);
    if (type !== BLOCK.air) {
      return { x, y, z, type, normal, distance: travelled };
    }
    if (maxX <= maxY && maxX <= maxZ) {
      x += stepX;
      travelled = maxX;
      maxX += deltaX;
      normal = [-stepX, 0, 0];
    } else if (maxY <= maxZ) {
      y += stepY;
      travelled = maxY;
      maxY += deltaY;
      normal = [0, -stepY, 0];
    } else {
      z += stepZ;
      travelled = maxZ;
      maxZ += deltaZ;
      normal = [0, 0, -stepZ];
    }
    if (travelled > maxDistance) return null;
  }
  return null;
}

/** The run: title, play, pause, dusk or fall, restart, and everything the two mouse buttons do. */
export class Game {
  constructor({ world, player, garden, renderer, hud, sound }) {
    this.world = world;
    this.player = player;
    this.garden = garden;
    this.renderer = renderer;
    this.hud = hud;
    this.sound = sound;
    this.seed = world.seed;
    this.state = 'title';
    this.freeCam = null;
    this.best = 0;
    this.resetCounters();
    this.garden.onGrow = (spire, stage) => this.sound.grow(stage, spire.glisten);
  }

  resetCounters() {
    this.score = 0;
    this.blooms = 0;
    this.seeds = RULES.startSeeds;
    this.blocks = RULES.startBlocks;
    this.timeLeft = RULES.duskSeconds;
    this.endReason = '';
    this.lastHit = null;
  }

  start() {
    if (this.state === 'over' || this.state === 'title') {
      if (this.state === 'over') this.rebuildWorld();
      this.resetCounters();
      this.freeCam = null;
      this.state = 'playing';
      this.player.reset();
      this.renderer.setDusk(0);
      this.hud.showGame();
      this.sound.unlock();
      this.sound.ambience();
      this.controls?.lock();
      this.hud.refresh(this);
      this.hud.toast('The first seed is yours', 'good');
    }
  }

  rebuildWorld() {
    this.world.generate();
    this.garden.clear();
    this.player.reset();
    this.rebuildMesh();
  }

  rebuildMesh() {
    const built = this.mesher.build();
    this.renderer.setWorld(built.geometry, built.bloomSpots);
  }

  setMesher(mesher) {
    this.mesher = mesher;
    this.rebuildMesh();
  }

  attachControls(controls) {
    this.controls = controls;
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.hud.showPause();
    this.controls?.unlock();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.hud.hidePause();
    this.controls?.lock();
  }

  togglePause() {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  end(win, reason) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.endReason = reason;
    this.renderer.setSelection(null);
    this.best = Math.max(this.best, this.score);
    this.controls?.unlock();
    this.sound.finish(win);
    this.hud.showEnd(this, win);
  }

  update(dt, input) {
    this.sound.update(dt);
    this.updateCamera();

    if (this.state === 'playing') {
      this.timeLeft -= dt;
      this.renderer.setDusk(1 - Math.max(0, this.timeLeft) / RULES.duskSeconds);
      this.garden.update(dt);
      this.player.update(dt, input);
      this.updateCamera();
      this.updateTarget();
      if (this.player.fellOff()) {
        this.sound.fall();
        this.end(false, 'fall');
      } else if (this.timeLeft <= 0) {
        this.end(false, 'dusk');
      }
      this.hud.refresh(this);
    } else if (this.state === 'over') {
      this.renderer.update(dt);
    } else {
      this.renderer.update(dt);
    }
  }

  updateCamera() {
    if (this.freeCam) {
      this.renderer.setCameraPose(this.freeCam.pos, this.freeCam.yaw, this.freeCam.pitch);
      return;
    }
    const eye = this.player.eyePosition();
    this.renderer.setCameraPose(eye, this.player.yaw, this.player.pitch);
  }

  setFreeCam(pos, yaw, pitch) {
    this.freeCam = { pos, yaw, pitch };
  }

  updateTarget() {
    const origin = this.renderer.camera.position.clone();
    const dir = new THREE.Vector3();
    this.renderer.camera.getWorldDirection(dir);
    const hit = raycastVoxels(this.world, origin, dir);
    this.lastHit = hit;
    this.renderer.setSelection(hit ? { x: hit.x, y: hit.y, z: hit.z } : null);
  }

  canPlantAt(cell) {
    if (this.world.get(cell.x, cell.y, cell.z) !== BLOCK.air) return false;
    if (!this.world.inBounds(cell.x, cell.y, cell.z)) return false;
    return this.world.get(cell.x, cell.y - 1, cell.z) === BLOCK.mossbed;
  }

  occupiesPlayer(cell) {
    const p = this.player.pos;
    const insideX = p.x + 0.32 > cell.x && p.x - 0.32 < cell.x + 1;
    const insideZ = p.z + 0.32 > cell.z && p.z - 0.32 < cell.z + 1;
    const insideY = p.y + 1.8 > cell.y && p.y < cell.y + 1;
    return insideX && insideY && insideZ;
  }

  interact(button) {
    if (this.state !== 'playing' || !this.lastHit) return;
    const hit = this.lastHit;
    if (button === 'left') this.mine(hit);
    else this.use(hit);
  }

  mine(hit) {
    if (hit.type === BLOCK.sunbloom || hit.type === BLOCK.glisten) {
      const spire = this.garden.spireAtBloom(hit.x, hit.y, hit.z);
      if (!spire) return;
      const reward = this.garden.harvest(spire);
      if (!reward) return;
      this.score += reward.score;
      this.seeds += reward.seeds;
      this.blooms += 1;
      this.rebuildMesh();
      this.sound.harvest(reward.glisten);
      this.hud.toast(`${reward.glisten ? 'Glisten' : 'Sun'}bloom +${reward.score}  ·  +${reward.seeds} seed${reward.seeds > 1 ? 's' : ''}`, 'good');
      if (this.blooms >= RULES.bloomGoal || this.score >= RULES.scoreGoal) this.end(true, 'goal');
      return;
    }

    if (hit.type === BLOCK.seed) {
      const spire = this.garden.spires.find((s) => s.stage === 0 && s.x === hit.x && s.y === hit.y && s.z === hit.z);
      if (spire) {
        this.garden.removeSpire(spire);
        this.seeds += 1;
        this.blocks += 1;
        this.rebuildMesh();
        this.sound.place();
        this.hud.toast('Seed lifted back', 'good');
      }
      return;
    }

    if (hit.type === BLOCK.stem) {
      const spire = this.garden.spires.find((s) => s.x === hit.x && s.z === hit.z && hit.y >= s.y && hit.y <= s.y + 2);
      if (spire) this.garden.removeSpire(spire);
      this.world.remove(hit.x, hit.y, hit.z);
      this.rebuildMesh();
      this.sound.mine();
      return;
    }

    const info = BLOCK_INFO[hit.type];
    this.world.remove(hit.x, hit.y, hit.z);
    if (info?.yields) this.blocks += 1;
    this.rebuildMesh();
    this.sound.mine();
  }

  use(hit) {
    const target = { x: hit.x + hit.normal[0], y: hit.y + hit.normal[1], z: hit.z + hit.normal[2] };
    if (!this.world.inBounds(target.x, target.y, target.z)) {
      this.hud.toast('Beyond the isle edge', 'bad');
      return;
    }
    if (this.world.get(target.x, target.y, target.z) !== BLOCK.air) return;

    if (this.seeds > 0 && this.canPlantAt(target)) {
      if (!this.garden.plant(target.x, target.y, target.z)) return;
      this.seeds -= 1;
      this.rebuildMesh();
      this.sound.plant();
      this.hud.toast('Seed planted', 'good');
      return;
    }

    if (this.blocks <= 0) {
      this.hud.toast('No blocks left to place', 'bad');
      return;
    }
    if (this.occupiesPlayer(target)) {
      this.hud.toast('Too close to stand', 'bad');
      return;
    }
    this.blocks -= 1;
    this.world.set(target.x, target.y, target.z, BLOCK.hearthstone);
    this.rebuildMesh();
    this.sound.place();
  }

  hudState() {
    return {
      score: this.score,
      blooms: this.blooms,
      seeds: this.seeds,
      blocks: this.blocks,
      timeLeft: this.timeLeft,
      state: this.state,
    };
  }
}

export { WORLD };
