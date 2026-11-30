// Screenshot scenes: ?shot=start|play|build|end&seed=7 stages the game for a real render.
// Each scene runs the game's own systems, then main.js sets window.__shotReady after a few frames.

import { ISLAND, WORLD, BLOCKS } from './config.js';

function topOf(game, x, z) {
  return game.world.columnTop(Math.round(x), Math.round(z));
}

function plantAt(game, x, z, age, glisten) {
  const bx = Math.round(x);
  const bz = Math.round(z);
  const top = game.world.columnTop(bx, bz);
  if (top < 0) return null;
  if (game.world.isSolid(bx, top + 1, bz)) return null;
  const spire = game.debugPlant(bx, top + 1, bz, age, glisten);
  if (spire) game.spires.update(0);
  return spire;
}

/** A garden of spires at every stage, so the twist reads at a glance. */
function plantGarden(game) {
  const cx = ISLAND.centerX;
  const cz = ISLAND.centerZ;
  const rows = [
    { z: cz + 5, ages: [7.4, 7.0, 6.6, 7.6], glisten: [false, true, false, false] },
    { z: cz + 2, ages: [4.6, 4.2, 3.8], glisten: [false, false, false] },
    { z: cz - 1, ages: [2.2, 1.6], glisten: [false, false] },
  ];
  for (const row of rows) {
    row.ages.forEach((age, i) => {
      const x = cx - 5 + i * 3 - Math.floor(row.ages.length / 2);
      plantAt(game, x, row.z, age, row.glisten[i]);
    });
  }
}

function setHud(game, values) {
  game.timeLeft = values.timeLeft;
  game.score = values.score;
  game.blooms = values.blooms;
  game.seeds = values.seeds;
  game.blocks = values.blocks;
  if (values.mode) game.mode = values.mode;
  game.lastTickSecond = Math.ceil(game.timeLeft);
  game.updateHud();
}

function stageStart(game) {
  game.state = 'title';
  game.hud.showTitle(game.seed);
  game.renderer.setDusk(0);
  game.titleAngle = 1.02;
  const cx = ISLAND.centerX;
  const cz = ISLAND.centerZ;
  // A ring of mature spires makes the title's backdrop the game's own twist.
  const ring = [
    [-7, 6], [-3, 9], [1, 8], [5, 6], [8, 2],
    [7, -2], [3, -4], [-1, -3], [-6, 0], [-9, 3],
  ];
  ring.forEach(([dx, dz], i) => {
    plantAt(game, cx + dx, cz + dz, 6.4 + (i % 4) * 0.5, i === 3);
  });
  game.frameTitleCamera();
}

function stagePlay(game) {
  game.beginSilent();
  plantGarden(game);
  const cx = ISLAND.centerX;
  const cz = ISLAND.centerZ;
  const top = topOf(game, cx + 2, cz + 10);
  game.placePlayerAt(cx + 2.5, top + 1.02, cz + 10.5, 0, -0.14);
  // A dug-out block and a couple placed, so mining and building both show.
  const digTop = topOf(game, cx - 6, cz + 8);
  if (digTop > 0) game.world.set(cx - 6, digTop, cz + 8, BLOCKS.AIR);
  setHud(game, { timeLeft: 131, score: 40, blooms: 4, seeds: 3, blocks: 9, mode: 'plant' });
}

function stageBuild(game) {
  game.beginSilent();
  const cx = ISLAND.centerX;
  const cz = ISLAND.centerZ;
  const x0 = cx - 3;
  const x1 = cx + 4;
  const z0 = cz - 7;
  const z1 = cz - 1;
  let plazaTop = 0;
  for (let x = x0; x <= x1; x++) {
    for (let z = z0; z <= z1; z++) plazaTop = Math.max(plazaTop, topOf(game, x, z));
  }
  plazaTop += 1;
  for (let x = x0; x <= x1; x++) {
    for (let z = z0; z <= z1; z++) {
      const base = topOf(game, x, z);
      for (let y = base + 1; y <= plazaTop; y++) game.world.set(x, y, z, BLOCKS.STONE);
      game.world.set(x, plazaTop, z, BLOCKS.LOAM);
    }
  }
  // Two pillars and a lintel make a silhouette worth building.
  for (let y = plazaTop + 1; y <= plazaTop + 3; y++) {
    game.world.set(x0 + 1, y, z0 + 1, BLOCKS.STONE);
    game.world.set(x1 - 1, y, z0 + 1, BLOCKS.STONE);
  }
  for (let x = x0 + 1; x <= x1 - 1; x++) game.world.set(x, plazaTop + 4, z0 + 1, BLOCKS.STONE);
  game.world.set(x0 + 1, plazaTop + 4, z0 + 1, BLOCKS.EMBER);
  game.world.set(x1 - 1, plazaTop + 4, z0 + 1, BLOCKS.EMBER);

  game.debugPlant(cx - 1, plazaTop + 1, cz - 3, 7.2);
  game.debugPlant(cx + 2, plazaTop + 1, cz - 2, 6.8, true);
  game.debugPlant(cx - 1, plazaTop + 1, cz - 5, 4.4);
  game.spires.update(0);

  const standZ = cz + 11;
  const standTop = topOf(game, cx + 1, standZ);
  game.placePlayerAt(cx + 1.5, standTop + 1.02, standZ + 0.5, 0, 0.02);
  setHud(game, { timeLeft: 102, score: 90, blooms: 9, seeds: 2, blocks: 7, mode: 'build' });
}

function stageEnd(game) {
  game.beginSilent();
  const cx = ISLAND.centerX;
  const cz = ISLAND.centerZ;
  plantAt(game, cx + 12, cz + 11, 7.6);
  plantAt(game, cx + 14, cz + 15, 7.2, true);
  plantAt(game, cx + 10, cz + 7, 5.4);
  setHud(game, { timeLeft: 0, score: 120, blooms: 12, seeds: 0, blocks: 3 });
  const rimTop = topOf(game, cx + 8, cz + 12);
  const eye = { x: cx + 6.5, y: rimTop + 3.2, z: cz + 12.5 };
  const target = { x: cx + 30, y: WORLD.groundY - 4, z: cz + 3 };
  const yawPitch = game.renderer.lookFrom(eye, target);
  game.end(false, 'dusk');
  game.renderer.setDusk(1);
  game.renderer.setTarget(null);
  game.renderer.setCamera(eye, yawPitch.yaw, yawPitch.pitch);
}

/** Stage one scene by name. Unknown names leave the title screen in place. */
export function stageShot(game, shot) {
  if (shot === 'start') stageStart(game);
  else if (shot === 'play') stagePlay(game);
  else if (shot === 'build') stageBuild(game);
  else if (shot === 'end') stageEnd(game);
  return shot;
}

export const SHOT_NAMES = ['start', 'play', 'build', 'end'];
