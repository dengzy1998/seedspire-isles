// The player's body: a walking box that collides with blocks one axis at a time, can hop a single
// block step, and falls with gravity. It knows nothing about score, seeds or the camera.
import { PLAYER } from './config.js';

export function createPlayer(world) {
  const body = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, onGround: false };
  const radius = PLAYER.radius;
  const height = PLAYER.height;

  function teleport(x, y, z) {
    body.x = x;
    body.y = y;
    body.z = z;
    body.vx = 0;
    body.vy = 0;
    body.vz = 0;
    body.onGround = false;
  }

  /** Would a block at this cell intersect the body? Used to refuse placing one inside the player. */
  function overlapsCell(x, y, z) {
    return (
      x + 1 > body.x - radius &&
      x < body.x + radius &&
      y + 1 > body.y + 0.001 &&
      y < body.y + height - 0.001 &&
      z + 1 > body.z - radius &&
      z < body.z + radius
    );
  }

  function collides() {
    const minX = Math.floor(body.x - radius);
    const maxX = Math.floor(body.x + radius);
    const minY = Math.floor(body.y + 0.001);
    const maxY = Math.floor(body.y + height - 0.001);
    const minZ = Math.floor(body.z - radius);
    const maxZ = Math.floor(body.z + radius);
    for (let y = minY; y <= maxY; y += 1) {
      for (let z = minZ; z <= maxZ; z += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          if (world.solid(x, y, z)) return true;
        }
      }
    }
    return false;
  }

  /** Move along one axis, then push the body out of the first block it entered. */
  function moveAxis(axis, amount) {
    if (amount === 0) return false;
    body[axis] += amount;
    const minX = Math.floor(body.x - radius);
    const maxX = Math.floor(body.x + radius);
    const minY = Math.floor(body.y + 0.001);
    const maxY = Math.floor(body.y + height - 0.001);
    const minZ = Math.floor(body.z - radius);
    const maxZ = Math.floor(body.z + radius);

    for (let y = minY; y <= maxY; y += 1) {
      for (let z = minZ; z <= maxZ; z += 1) {
        for (let x = minX; x <= maxX; x += 1) {
          if (!world.solid(x, y, z)) continue;
          if (axis === 'x') {
            body.x = amount > 0 ? x - radius - 0.0001 : x + 1 + radius + 0.0001;
            body.vx = 0;
          } else if (axis === 'z') {
            body.z = amount > 0 ? z - radius - 0.0001 : z + 1 + radius + 0.0001;
            body.vz = 0;
          } else if (amount > 0) {
            body.y = y - height - 0.0001;
            body.vy = 0;
          } else {
            body.y = y + 1 + 0.0001;
            body.vy = 0;
            body.onGround = true;
          }
          return true;
        }
      }
    }
    return false;
  }

  /** Walk, hopping one block up when a low step blocks the way (only from solid ground). */
  function walk(stepX, stepZ, grounded) {
    const startX = body.x;
    const startZ = body.z;
    const blockedX = moveAxis('x', stepX);
    const blockedZ = moveAxis('z', stepZ);
    if (!(blockedX || blockedZ) || !grounded) return;

    const restingX = body.x;
    const restingZ = body.z;
    body.y += 1.04;
    if (collides()) {
      body.y -= 1.04;
      return;
    }
    body.x = startX;
    body.z = startZ;
    body.vx = 0;
    body.vz = 0;
    const stillX = moveAxis('x', stepX);
    const stillZ = moveAxis('z', stepZ);
    // If the step was taller than one block the retry is blocked again: put the body back down so it
    // rests against the wall instead of hovering and bouncing.
    if (stillX || stillZ || collides()) {
      body.x = restingX;
      body.z = restingZ;
      body.y -= 1.04;
    }
  }

  function update(dt, wishX, wishZ, jump, sprint) {
    const speed = sprint ? PLAYER.sprint : PLAYER.walk;
    const length = Math.hypot(wishX, wishZ);
    if (length > 1) {
      wishX /= length;
      wishZ /= length;
    }
    const blend = Math.min(1, dt * 16);
    body.vx += (wishX * speed - body.vx) * blend;
    body.vz += (wishZ * speed - body.vz) * blend;

    if (jump && body.onGround) {
      body.vy = PLAYER.jump;
      body.onGround = false;
    }
    body.vy = Math.max(-PLAYER.terminal, body.vy - PLAYER.gravity * dt);
    // Remember whether we were standing on something before clearing the flag: walk() needs it
    // to decide whether a blocked step is a hoppable one.
    const grounded = body.onGround;
    body.onGround = false;
    walk(body.vx * dt, body.vz * dt, grounded);
    moveAxis('y', body.vy * dt);
  }

  return { body, update, teleport, overlapsCell };
}
