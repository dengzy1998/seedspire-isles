// The scenes behind ?shot=start|play|build|end. Each one resets the island from the seed and then
// uses the real rules — planting, growing, mining, placing — so a screenshot always shows the game
// exactly as it plays.
import { GLISTEN, LOAM, MOSS, SLATE, STEP } from './config.js';
import { MODE_TITLE } from './game.js';

const IDLE = { forward: 0, strafe: 0, jump: false, sprint: false, mine: false, place: false, slot: -1 };

/** Plant a seed on the ground at this column; the base y of the spire, or -1. */
function plantSpire(game, x, z) {
  const base = game.world.topAt(x, z) + 1;
  if (base <= 0) return -1;
  if (!game.plantForShot(x, base, z)) return -1;
  return base;
}

function stand(game, x, z) {
  const ground = game.world.topAt(x, z);
  if (ground < 0) return;
  game.player.teleport(x + 0.5, ground + 1.05, z + 0.5);
}

function settle(game, frames = 24) {
  for (let i = 0; i < frames; i += 1) game.step(STEP, IDLE);
}

/** The title's island: blooming spires near the cover's near side, plus a small watchtower. */
function stageTitle(game) {
  for (const [x, z] of [[37, 36], [40, 34], [35, 38], [42, 37], [38, 40]]) plantSpire(game, x, z);
  game.growForShot(6.2);
  const towerBase = game.world.topAt(44, 34);
  for (let k = 1; k <= 4; k += 1) game.placeForShot(44, towerBase + k, 34, k % 2 === 1 ? SLATE : LOAM);
  game.run.mode = MODE_TITLE;
}

/** Play: looking down the island's back at a field of spires, two blooms already picked. */
function stagePlay(game) {
  const world = game.world;
  stand(game, 32, 36);
  game.faceToward(32, 24);
  game.setLook(game.getYaw(), -0.08);

  const spires = [];
  for (const [x, z] of [[29, 30], [35, 31], [31, 28], [37, 33], [34, 27], [28, 28]]) {
    const base = plantSpire(game, x, z);
    if (base > 0) spires.push({ x, base, z });
  }
  game.growForShot(6.2);

  // Two sunblooms are already harvested; the rest stand in the field.
  for (const spire of spires.slice(0, 2)) game.digForShot(spire.x, spire.base + 2, spire.z);

  // Two young spires still climbing, so the growth the twist promises is legible at a glance.
  plantSpire(game, 28, 34);
  plantSpire(game, 36, 28);
  game.growForShot(1.9);

  // A loam-and-slate wall the player raised, and a dug pit that opens onto a glisten seam.
  const wallBase = world.topAt(25, 33) + 1;
  for (let k = 0; k < 3; k += 1) game.placeForShot(25, wallBase + k, 33, LOAM);
  game.placeForShot(26, wallBase, 33, SLATE);

  const pitTop = world.topAt(39, 32);
  game.digForShot(39, pitTop, 32);
  game.digForShot(39, pitTop - 1, 32);
  game.placeForShot(39, pitTop - 1, 32, GLISTEN);

  settle(game);
  return spires;
}

/** Build: a flowering gate and a loam jetty reaching out over the rim's void. */
function stageBuild(game) {
  const world = game.world;
  const gateX = 32;
  const gateZ = 12;
  const base = world.topAt(gateX, gateZ);

  for (const side of [-2, 2]) {
    for (let k = 1; k <= 2; k += 1) game.placeForShot(gateX + side, base + k, gateZ, SLATE);
    game.placeForShot(gateX + side, base + 3, gateZ, LOAM);
    game.placeForShot(gateX + side, base + 4, gateZ, MOSS);
    game.plantForShot(gateX + side, base + 5, gateZ);
  }
  for (let dx = -1; dx <= 1; dx += 1) game.placeForShot(gateX + dx, base + 3, gateZ, LOAM);

  // The jetty walks out past the ground and hangs over the sky, a bloom at its tip.
  for (const [dx, z] of [[0, 11], [0, 10], [0, 9], [1, 9]]) {
    const y = world.topAt(gateX + dx, z) + 1;
    game.placeForShot(gateX + dx, y, z, LOAM);
    game.plantForShot(gateX + dx, y + 1, z);
  }

  plantSpire(game, gateX - 5, gateZ + 6);
  plantSpire(game, gateX + 5, gateZ + 5);

  // A cairn with one block knocked out, so the shot shows both placing and breaking.
  const cairnX = gateX + 6;
  const cairnZ = gateZ + 9;
  const cairnBase = world.topAt(cairnX, cairnZ) + 1;
  game.placeForShot(cairnX, cairnBase, cairnZ, SLATE);
  game.placeForShot(cairnX, cairnBase + 1, cairnZ, SLATE);
  game.placeForShot(cairnX + 1, cairnBase, cairnZ, SLATE);
  game.digForShot(cairnX + 1, cairnBase, cairnZ);
  game.growForShot(6.2);

  stand(game, gateX, gateZ + 13);
  game.faceToward(gateX, gateZ);
  game.setLook(game.getYaw(), -0.03);
  settle(game);
}

/** End: harvest the field, set the sun down and let dusk take the run. */
function stageDusk(game, spires) {
  stand(game, 32, 36);
  game.faceToward(32, 22);
  game.setLook(game.getYaw(), 0);
  for (const spire of spires) game.digForShot(spire.x, spire.base + 2, spire.z);
  game.run.dusk = 1.2;
  for (let i = 0; i < 90; i += 1) game.step(STEP, IDLE);
}

export function stageShot(name, game) {
  game.reset();
  if (name === 'start') {
    stageTitle(game);
    return;
  }
  game.start();
  if (name === 'build') {
    stageBuild(game);
  } else if (name === 'end') {
    const spires = stagePlay(game);
    stageDusk(game, spires);
  } else {
    stagePlay(game);
  }
  if (name !== 'end') game.run.message = '';
}
