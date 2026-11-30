// The first-person body: per-axis AABB collision against the voxel grid, a one-block step-up
// so walking up a single block never stops you, gravity, and the view ray used to mine and plant.

import { PLAYER } from './config.js';

const EPS = 1e-4;

export class Player {
  constructor(world) {
    this.world = world;
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.yaw = 0;
    this.pitch = 0;
    this.onGround = false;
    this.grounded = false;
    this.stepped = false;
    this.spawn = { x: 0, y: 0, z: 0 };
    this.reset(world);
  }

  reset(world, yaw = Math.PI * 0.82) {
    this.world = world;
    const spawn = world.spawnPoint();
    this.x = spawn.x;
    this.y = spawn.y + 0.02;
    this.z = spawn.z;
    this.spawn = spawn;
    this.vx = 0;
    this.vz = 0;
    this.vy = 0;
    this.yaw = yaw;
    this.pitch = -0.06;
    this.onGround = false;
    this.grounded = false;
  }

  get eye() {
    return { x: this.x, y: this.y + PLAYER.eye, z: this.z };
  }

  /** True when the player's box overlaps any solid voxel at this position. */
  collidesAt(x, y, z) {
    const world = this.world;
    const hw = PLAYER.width / 2;
    const x0 = Math.floor(x - hw + EPS);
    const x1 = Math.floor(x + hw - EPS);
    const y0 = Math.floor(y + EPS);
    const y1 = Math.floor(y + PLAYER.height - EPS);
    const z0 = Math.floor(z - hw + EPS);
    const z1 = Math.floor(z + hw - EPS);
    for (let by = y0; by <= y1; by++) {
      for (let bz = z0; bz <= z1; bz++) {
        for (let bx = x0; bx <= x1; bx++) {
          if (world.isSolid(bx, by, bz)) return true;
        }
      }
    }
    return false;
  }

  /** Try to move one axis; if a single block blocks the way, step up onto it. */
  moveAxis(axis, delta, grounded, world) {
    if (delta === 0) return;
    const nx = axis === 'x' ? this.x + delta : this.x;
    const nz = axis === 'z' ? this.z + delta : this.z;

    if (!this.collidesAt(nx, this.y, nz)) {
      this.x = nx;
      this.z = nz;
      return;
    }
    if (!grounded) return;

    // Step-up: retry the blocked move a block higher. Only a one-block step clears this test;
    // a taller wall still collides at the raised position, and so does a low ceiling.
    const raised = this.y + PLAYER.stepHeight;
    if (this.collidesAt(nx, raised, nz)) return;
    if (!this.collidesAt(nx, this.y, nz)) return;

    this.x = nx;
    this.z = nz;
    this.y = raised;
    this.stepped = true;
    this.onGround = false;
  }

  update(dt, wish, world) {
    this.world = world;
    // Capture whether we were standing before this frame's gravity resets it. The step-up
    // and the jump both depend on this earlier value, not on the reset one.
    const grounded = this.onGround;
    this.grounded = grounded;
    this.onGround = false;
    this.stepped = false;

    const speed = wish.sprint ? PLAYER.sprint : PLAYER.walk;
    // Forward is the camera's -Z axis turned by yaw; strafe is its +X axis.
    let wx = -wish.forward * Math.sin(this.yaw);
    let wz = -wish.forward * Math.cos(this.yaw);
    wx += wish.strafe * Math.cos(this.yaw);
    wz -= wish.strafe * Math.sin(this.yaw);
    const len = Math.hypot(wx, wz);
    if (len > 1) {
      wx /= len;
      wz /= len;
    }
    const accel = grounded ? 15 : 5;
    const blend = Math.min(1, dt * accel);
    this.vx += (wx * speed - this.vx) * blend;
    this.vz += (wz * speed - this.vz) * blend;

    const dx = this.vx * dt;
    const dz = this.vz * dt;
    this.moveAxis('x', dx, grounded, world);
    this.moveAxis('z', dz, grounded, world);

    if (wish.jump && grounded) {
      this.vy = PLAYER.jump;
      this.onGround = false;
    }

    this.vy = Math.max(-PLAYER.maxFall, this.vy - PLAYER.gravity * dt);
    const ny = this.y + this.vy * dt;
    if (!this.collidesAt(this.x, ny, this.z)) {
      this.y = ny;
    } else if (this.vy <= 0) {
      // Land on the top of whatever we fell into (the grid is whole blocks).
      let land = Math.floor(ny) + 1;
      let guard = 0;
      while (this.collidesAt(this.x, land, this.z) && guard++ < 4) land += 1;
      this.y = land;
      this.vy = 0;
      this.onGround = true;
    } else {
      // Head hit a ceiling: stand just under it.
      this.y = Math.floor(ny + PLAYER.height) - PLAYER.height - 0.001;
      this.vy = 0;
    }

    if (this.y < -60) this.y = -60;
  }
}

/**
 * Walk the view ray through the voxel grid and return the first solid block it enters,
 * with the face normal it entered through. Returns null if nothing is within reach.
 */
export function pickVoxel(world, origin, dir, maxDist = PLAYER.reach) {
  let x = Math.floor(origin.x);
  let y = Math.floor(origin.y);
  let z = Math.floor(origin.z);
  const stepX = dir.x > 0 ? 1 : -1;
  const stepY = dir.y > 0 ? 1 : -1;
  const stepZ = dir.z > 0 ? 1 : -1;
  const dx = dir.x === 0 ? Infinity : Math.abs(1 / dir.x);
  const dy = dir.y === 0 ? Infinity : Math.abs(1 / dir.y);
  const dz = dir.z === 0 ? Infinity : Math.abs(1 / dir.z);
  let tx = dir.x === 0 ? Infinity : (dir.x > 0 ? x + 1 - origin.x : origin.x - x) * dx;
  let ty = dir.y === 0 ? Infinity : (dir.y > 0 ? y + 1 - origin.y : origin.y - y) * dy;
  let tz = dir.z === 0 ? Infinity : (dir.z > 0 ? z + 1 - origin.z : origin.z - z) * dz;

  let nx = 0;
  let ny = 0;
  let nz = 0;
  let travelled = 0;

  for (let i = 0; i < 64; i++) {
    if (world.isSolid(x, y, z)) {
      return { x, y, z, nx, ny, nz };
    }
    if (tx < ty && tx < tz) {
      travelled = tx;
      x += stepX;
      tx += dx;
      nx = -stepX;
      ny = 0;
      nz = 0;
    } else if (ty < tz) {
      travelled = ty;
      y += stepY;
      ty += dy;
      nx = 0;
      ny = -stepY;
      nz = 0;
    } else {
      travelled = tz;
      z += stepZ;
      tz += dz;
      nx = 0;
      ny = 0;
      nz = -stepZ;
    }
    if (travelled > maxDist) return null;
  }
  return null;
}

/** The unit direction the player is looking along. */
export function viewDirection(yaw, pitch) {
  const cos = Math.cos(pitch);
  return { x: -Math.sin(yaw) * cos, y: Math.sin(pitch), z: -Math.cos(yaw) * cos };
}
