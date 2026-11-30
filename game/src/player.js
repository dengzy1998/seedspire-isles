import { WORLD } from './config.js';

const HALF_WIDTH = 0.32;
const HEIGHT = 1.8;
const EYE_HEIGHT = 1.62;
const GRAVITY = 23;
const WALK = 4.9;
const SPRINT = 7.0;
const JUMP = 6.5;
const EPS = 1e-4;

/** First-person walker: per-axis AABB collision, one-block step-up, gravity and mouse look. */
export class Player {
  constructor(world) {
    this.world = world;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.stepDistance = 0;
    this.reset();
  }

  reset() {
    const spawn = this.world.spawnPoint();
    this.pos.set(spawn.x, spawn.y, spawn.z);
    this.vel.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = -0.04;
    this.onGround = true;
    this.stepDistance = 0;
  }

  eyePosition(target = new THREE.Vector3()) {
    return target.set(this.pos.x, this.pos.y + EYE_HEIGHT, this.pos.z);
  }

  look(dx, dy) {
    this.yaw -= dx;
    this.pitch -= dy;
    const limit = Math.PI / 2 - 0.02;
    this.pitch = Math.max(-limit, Math.min(limit, this.pitch));
  }

  /** Solid voxels overlapping the player's box at a position. */
  overlapsAt(x, y, z) {
    const w = this.world;
    const hits = [];
    const x0 = Math.floor(x - HALF_WIDTH);
    const x1 = Math.floor(x + HALF_WIDTH - EPS);
    const y0 = Math.floor(y);
    const y1 = Math.floor(y + HEIGHT - EPS);
    const z0 = Math.floor(z - HALF_WIDTH);
    const z1 = Math.floor(z + HALF_WIDTH - EPS);
    for (let bx = x0; bx <= x1; bx++) {
      for (let by = y0; by <= y1; by++) {
        for (let bz = z0; bz <= z1; bz++) {
          if (w.isSolid(bx, by, bz)) hits.push({ x: bx, y: by, z: bz });
        }
      }
    }
    return hits;
  }

  blocksAt(x, y, z) {
    return this.overlapsAt(x, y, z).length > 0;
  }

  /** The plant/place rule: box would overlap an existing solid voxel or the player. */
  canOccupy(x, y, z) {
    return !this.blocksAt(x, y, z);
  }

  moveVertical(dt) {
    if (this.vel.y === 0) {
      // Keep contact with the floor while standing still.
      if (!this.blocksAt(this.pos.x, this.pos.y - 0.02, this.pos.z)) this.onGround = false;
      return;
    }
    const dy = this.vel.y * dt;
    const steps = Math.max(1, Math.ceil(Math.abs(dy) / 0.35));
    for (let i = 0; i < steps; i++) {
      const before = this.pos.y;
      this.pos.y += dy / steps;
      const hits = this.overlapsAt(this.pos.x, this.pos.y, this.pos.z);
      if (hits.length === 0) continue;
      if (this.vel.y < 0) {
        let floor = -Infinity;
        for (const h of hits) if (h.y + 1 <= before + 0.06) floor = Math.max(floor, h.y + 1);
        if (floor > -Infinity) {
          this.pos.y = floor;
          this.onGround = true;
        }
      } else {
        let ceiling = Infinity;
        for (const h of hits) ceiling = Math.min(ceiling, h.y);
        if (ceiling < Infinity) this.pos.y = ceiling - HEIGHT - 0.002;
      }
      this.vel.y = 0;
      break;
    }
  }

  /**
   * Move one horizontal axis. When grounded and the move is blocked, retry it one block higher:
   * that is the step-up, and it is why the grounded flag is captured before onGround is cleared.
   */
  moveHorizontal(axis, amount, wasGrounded) {
    if (amount === 0) return;
    const start = this.pos[axis];
    this.pos[axis] += amount;
    if (!this.blocksAt(this.pos.x, this.pos.y, this.pos.z)) return;

    if (wasGrounded) {
      const startY = this.pos.y;
      this.pos.y = startY + 1.001;
      if (!this.blocksAt(this.pos.x, this.pos.y, this.pos.z)) {
        // Stepped cleanly onto a one-block rise; gravity settles the last millimetre.
        return;
      }
      this.pos.y = startY;
    }
    this.pos[axis] = start;
  }

  update(dt, input) {
    // Grounded is read before it is reset, so step-up can use the previous frame's footing.
    const wasGrounded = this.onGround;
    this.onGround = false;

    const forward = (input.forward ? 1 : 0) - (input.back ? 1 : 0);
    const strafe = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let wishX = -sin * forward + cos * strafe;
    let wishZ = -cos * forward - sin * strafe;
    const len = Math.hypot(wishX, wishZ);
    if (len > 0) {
      wishX /= len;
      wishZ /= len;
    }
    const speed = input.sprint ? SPRINT : WALK;
    const targetX = wishX * speed;
    const targetZ = wishZ * speed;
    const accel = wasGrounded ? 14 : 5;
    const k = Math.min(1, accel * dt);
    this.vel.x += (targetX - this.vel.x) * k;
    this.vel.z += (targetZ - this.vel.z) * k;

    this.vel.y -= GRAVITY * dt;
    if (this.vel.y < -42) this.vel.y = -42;
    if (input.jump && wasGrounded) {
      this.vel.y = JUMP;
      this.onGround = false;
    }

    this.moveVertical(dt);
    this.moveHorizontal('x', this.vel.x * dt, wasGrounded);
    this.moveHorizontal('z', this.vel.z * dt, wasGrounded);

    if (Math.abs(this.vel.x) + Math.abs(this.vel.z) > 0.2) {
      this.stepDistance += Math.hypot(this.vel.x, this.vel.z) * dt;
    }
  }

  get fallY() {
    return this.pos.y;
  }

  fellOff() {
    return this.pos.y < WORLD.fallLimit;
  }
}
