// Seedspire's rules and run: one island, one dusk, 24 sunblooms. This module ties the world,
// the player, the spires, the HUD and the sound together and decides when a run ends.

import { World } from './world.js';
import { Player, pickVoxel, viewDirection } from './player.js';
import { Spires } from './seeds.js';
import { RULES, SEEDSPIRE, BLOCKS, BLOCK_DEFS, PLAYER, ISLAND } from './config.js';
import { makeRng } from './random.js';

export class Game {
  constructor({ renderer, hud, audio, seed = 7 }) {
    this.renderer = renderer;
    this.hud = hud;
    this.audio = audio;
    this.controls = null;
    this.baseSeed = seed;
    this.runIndex = 0;
    this.frames = 0;
    this.titleAngle = 0.6;
    this.state = 'title';
    this.endReason = null;
    this.newRun(seed);
    this.hud.showTitle(this.seed);
  }

  attachControls(controls) {
    this.controls = controls;
  }

  newRun(seed) {
    this.seed = seed | 0;
    this.rng = makeRng((this.seed ^ 0x51ed270b) >>> 0);
    this.world = new World(this.seed);
    this.player = new Player(this.world);
    this.spires = new Spires(this.world, () => this.rng.next());
    this.renderer.setWorld(this.world);
    this.renderer.setDusk(0);
    this.renderer.setTarget(null);
    this.score = 0;
    this.blooms = 0;
    this.seeds = RULES.startSeeds;
    this.blocks = RULES.startBlocks;
    this.timeLeft = RULES.duration;
    this.mode = 'plant';
    this.target = null;
    this.lastTickSecond = Math.ceil(this.timeLeft);
    this.state = 'title';
    this.endReason = null;
    this.frameTitleCamera();
  }

  /** Start a run from the title screen. Called by the play button or Enter. */
  start() {
    this.audio.unlock();
    this.audio.startAmbient();
    this.hud.clearToasts();
    this.hud.beginPlay();
    this.hud.hidePause();
    this.hud.hideEnd();
    this.player.reset(this.world);
    this.timeLeft = RULES.duration;
    this.lastTickSecond = Math.ceil(this.timeLeft);
    this.score = 0;
    this.blooms = 0;
    this.seeds = RULES.startSeeds;
    this.blocks = RULES.startBlocks;
    this.mode = 'plant';
    this.target = null;
    this.state = 'playing';
    if (this.controls) this.controls.lock();
    this.updateHud();
  }

  /** Start playing with no pointer lock and no sound, for the screenshot scenes. */
  beginSilent() {
    this.hud.clearToasts();
    this.hud.beginPlay();
    this.hud.hidePause();
    this.hud.hideEnd();
    this.state = 'playing';
    this.updateHud();
  }

  restart() {
    this.runIndex += 1;
    const seed = (this.baseSeed + this.runIndex * 7919) | 0;
    this.newRun(seed);
    this.start();
  }

  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.stopAmbient();
    this.renderer.setTarget(null);
    if (this.controls) this.controls.unlock();
    this.hud.showPause();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.hud.hidePause();
    this.audio.unlock();
    this.audio.startAmbient();
    if (this.controls) this.controls.lock();
  }

  togglePause() {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  end(won, reason) {
    if (this.state !== 'playing') return;
    this.state = won ? 'won' : 'lost';
    this.endReason = reason;
    this.renderer.setTarget(null);
    this.renderer.setDusk(won ? 0.4 : 1);
    this.audio.stopAmbient();
    if (won) this.audio.win();
    else this.audio.lose();
    if (this.controls) this.controls.unlock();
    const stats = `${this.blooms} / ${RULES.bloomGoal} sunblooms · score ${this.score} · ${
      won ? 'before dusk' : this.timeLeft <= 0 ? 'dusk fell' : 'the island edge'
    }`;
    this.hud.showEnd({ won, reason, stats });
  }

  update(dt) {
    this.frames += 1;
    const step = Math.min(dt, 0.05);
    if (this.state === 'playing') this.updatePlaying(step);
    else if (this.state === 'title') this.updateTitle(step);
    this.renderer.updateParticles(step);
    this.renderer.refreshWorld();
    this.renderer.render();
  }

  updateTitle(dt) {
    this.titleAngle += dt * 0.05;
    this.frameTitleCamera();
  }

  frameTitleCamera() {
    const radius = 25;
    const x = ISLAND.centerX + Math.cos(this.titleAngle) * radius;
    const z = ISLAND.centerZ + Math.sin(this.titleAngle) * radius;
    const y = this.world.groundY + 12;
    this.renderer.lookFrom(
      { x, y, z },
      { x: ISLAND.centerX, y: this.world.groundY + 1.5, z: ISLAND.centerZ },
    );
  }

  updatePlaying(dt) {
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.player.update(dt, this.controls ? this.controls.wish() : { forward: 0, strafe: 0, jump: false, sprint: false }, this.world);

    const grown = this.spires.update(dt);
    if (grown.length > 0 && this.audio.ready()) this.audio.grow(grown[grown.length - 1].stage);

    const eye = this.player.eye;
    const dir = viewDirection(this.player.yaw, this.player.pitch);
    this.target = pickVoxel(this.world, eye, dir);
    this.renderer.setTarget(this.target, this.targetColour());
    this.renderer.setCamera(eye, this.player.yaw, this.player.pitch);

    if (this.player.y < RULES.fallY) return this.end(false, 'fall');
    if (this.blooms >= RULES.bloomGoal) return this.end(true, 'bloom');
    if (this.timeLeft <= 0) return this.end(false, 'dusk');

    const second = Math.ceil(this.timeLeft);
    if (second !== this.lastTickSecond) {
      this.lastTickSecond = second;
      if (second <= 10 && second > 0 && this.audio.ready()) this.audio.tick();
    }
    this.updateHud();
  }

  targetColour() {
    if (!this.target) return 0xffe6a8;
    const id = this.world.get(this.target.x, this.target.y, this.target.z);
    if (id === BLOCKS.BLOOM) return 0xffd75e;
    if (id === BLOCKS.GLISTEN) return 0x9af2ff;
    return this.mode === 'plant' ? 0xb8e07a : 0x9fd0ff;
  }

  updateHud() {
    this.hud.update({
      blooms: this.blooms,
      goal: RULES.bloomGoal,
      score: this.score,
      timeLeft: this.timeLeft,
      seeds: this.seeds,
      blocks: this.blocks,
      mode: this.mode,
      hint: this.hintText(),
      urgent: this.timeLeft <= 30,
      ready: this.spires.readyCount(),
    });
  }

  hintText() {
    if (!this.target) return '';
    const { x, y, z } = this.target;
    const id = this.world.get(x, y, z);
    if (id === BLOCKS.BLOOM) return 'Left-click to harvest the sunbloom';
    if (id === BLOCKS.GLISTEN) return 'Left-click to harvest the glistenbloom';
    if (id === BLOCKS.SEED || id === BLOCKS.STEM || id === BLOCKS.TALL) return 'Left-click to uproot this spire';
    if (this.mode === 'plant' && this.target.ny === 1) {
      return this.seeds > 0 ? 'Right-click to plant a seed here' : 'No seeds left — harvest a bloom to win one back';
    }
    if (this.mode === 'build') {
      return this.blocks > 0 ? 'Right-click to place a block on this face' : 'No blocks left — mine rock or loam';
    }
    return 'Left-click to mine · 1 / 2 to switch mode';
  }

  setMode(mode) {
    if (this.state !== 'playing' || mode === this.mode) return;
    this.mode = mode;
    this.audio.click();
    this.updateHud();
  }

  toggleMode() {
    this.setMode(this.mode === 'plant' ? 'build' : 'plant');
  }

  /** Is the player's body in the way of filling this voxel? */
  cellHitsPlayer(x, y, z) {
    const hw = PLAYER.width / 2;
    const p = this.player;
    return (
      p.x + hw > x && p.x - hw < x + 1 &&
      p.y + PLAYER.height > y && p.y < y + 1 &&
      p.z + hw > z && p.z - hw < z + 1
    );
  }

  mine() {
    if (this.state !== 'playing' || !this.target) return;
    const { x, y, z } = this.target;
    const id = this.world.get(x, y, z);
    if (id === BLOCKS.AIR) return;

    if (id === BLOCKS.BLOOM || id === BLOCKS.GLISTEN) {
      const harvest = this.spires.harvestAt(x, y, z);
      if (!harvest) return;
      this.score += harvest.score;
      this.seeds += harvest.seeds;
      this.blooms += 1;
      this.audio.harvest(harvest.glisten);
      this.renderer.burst(x + 0.5, y + 0.5, z + 0.5, harvest.glisten ? 0x9af2ff : 0xffcf66, 18, 3.2);
      this.hud.toast(
        harvest.glisten
          ? `Glistenbloom +${harvest.score} · +${harvest.seeds} seeds`
          : `Sunbloom +${harvest.score} · +${harvest.seeds} seed`,
        harvest.glisten ? 'glisten' : 'good',
      );
      this.updateHud();
      if (this.blooms >= RULES.bloomGoal) this.end(true, 'bloom');
      return;
    }

    if (id === BLOCKS.SEED || id === BLOCKS.STEM || id === BLOCKS.TALL) {
      const def = BLOCK_DEFS[id];
      this.spires.handleMined(x, y, z);
      this.audio.breakBlock();
      this.renderer.burst(x + 0.5, y + 0.5, z + 0.5, def ? def.side : 0x86b05a, 9, 2);
      this.hud.toast('Spire uprooted — seeds are safe, blooms are not', 'warn');
      this.updateHud();
      return;
    }

    const def = BLOCK_DEFS[id];
    this.world.set(x, y, z, BLOCKS.AIR);
    this.blocks += id === BLOCKS.EMBER ? 2 : 1;
    this.audio.breakBlock();
    this.renderer.burst(x + 0.5, y + 0.5, z + 0.5, def ? def.side : 0x9a9382, 9, 2);
    this.updateHud();
  }

  use() {
    if (this.state !== 'playing' || !this.target) return;
    if (this.mode === 'plant') this.plantSeed();
    else this.placeBlock();
  }

  plantSeed() {
    const hit = this.target;
    if (!hit) return;
    if (hit.ny !== 1) {
      this.hud.toast('Seeds need open ground: aim at the top of a block', 'warn');
      this.audio.deny();
      return;
    }
    const x = hit.x;
    const y = hit.y + 1;
    const z = hit.z;

    // Bounds and room are checked before a seed is spent.
    if (!this.world.canBuildAt(x, y, z)) {
      this.hud.toast('Outside the island airspace — no seed spent', 'warn');
      this.audio.deny();
      return;
    }
    if (this.world.isSolid(x, y, z) || !this.world.isSolid(x, y - 1, z)) return;
    if (this.cellHitsPlayer(x, y, z)) {
      this.hud.toast('Step back: you are standing there', 'warn');
      this.audio.deny();
      return;
    }
    if (this.seeds <= 0) {
      this.hud.toast('No seeds left — harvest a bloom to win one back', 'warn');
      this.audio.deny();
      return;
    }

    this.seeds -= 1;
    this.spires.plant(x, y, z);
    this.audio.plant();
    this.renderer.burst(x + 0.5, y + 0.25, z + 0.5, 0xb5d06a, 8, 1.6);
    this.updateHud();
  }

  placeBlock() {
    const hit = this.target;
    if (!hit) return;
    const x = hit.x + hit.nx;
    const y = hit.y + hit.ny;
    const z = hit.z + hit.nz;

    // Bounds first: placing outside the island costs nothing.
    if (!this.world.canBuildAt(x, y, z)) {
      this.hud.toast('Outside the island bounds — no block spent', 'warn');
      this.audio.deny();
      return;
    }
    if (this.world.isSolid(x, y, z)) return;
    if (this.cellHitsPlayer(x, y, z)) {
      this.hud.toast('No room to build there', 'warn');
      this.audio.deny();
      return;
    }
    if (this.blocks <= 0) {
      this.hud.toast('No blocks left — mine rock or loam', 'warn');
      this.audio.deny();
      return;
    }

    this.blocks -= 1;
    this.world.set(x, y, z, BLOCKS.STONE);
    this.audio.place();
    this.renderer.burst(x + 0.5, y + 0.5, z + 0.5, 0x9a9382, 6, 1.6);
    this.updateHud();
  }

  /** Stage a spire at a chosen age, for the screenshot scenes only. */
  debugPlant(x, y, z, age = 0, glisten) {
    const spire = this.spires.plant(x, y, z);
    if (!spire) return null;
    if (glisten !== undefined) spire.glisten = glisten;
    spire.age = age;
    this.spires.update(0);
    return spire;
  }

  /** Point the player at a spot and let the next update frame rebuild the camera. */
  placePlayerAt(x, y, z, yaw, pitch = -0.05) {
    this.player.x = x;
    this.player.y = y;
    this.player.z = z;
    this.player.vx = 0;
    this.player.vz = 0;
    this.player.vy = 0;
    this.player.yaw = yaw;
    this.player.pitch = pitch;
    this.player.onGround = true;
  }
}

export { formatClock } from './hud.js';
