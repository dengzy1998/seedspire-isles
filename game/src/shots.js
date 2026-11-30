import { BLOCK } from './config.js';

function aim(pos, target) {
  const dx = target.x - pos.x;
  const dy = target.y - pos.y;
  const dz = target.z - pos.z;
  const flat = Math.hypot(dx, dz);
  return {
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, flat),
  };
}

function bloomTiles(world, garden, spots, stages) {
  const tiles = world.plantingTiles();
  spots.forEach(([x, z], i) => {
    const tile = tiles.find((t) => t.x === x && t.z === z) || null;
    const y = tile ? tile.y : (world.topAt(x, z) ?? 3) + 1;
    if (world.get(x, y, z) !== BLOCK.air) return;
    if (!garden.plant(x, y, z)) return;
    const spire = garden.spires[garden.spires.length - 1];
    garden.forceStage(spire, stages[i % stages.length], 6);
  });
}

/** Stage one of the four dossier scenes; the caller marks window.__shotReady afterwards. */
export function stageShot({ shot, game, renderer, world, player, garden, hud }) {
  hud.clearToasts();
  game.score = 0;
  game.blooms = 0;
  game.seeds = 6;
  game.blocks = 12;
  game.timeLeft = 180;

  if (shot === 'start') {
    renderer.setDusk(0.12);
    bloomTiles(
      world,
      garden,
      [[9, -5], [6, -7], [12, -2], [5, -9], [8, 2], [13, 3], [10, 6], [4, -4]],
      [3, 2, 3, 1, 3, 2, 0, 3],
    );
    game.setMesher(game.mesher);
    hud.showTitle();
    game.state = 'title';
    const pos = new THREE.Vector3(22, 9.5, 26);
    const { yaw, pitch } = aim(pos, new THREE.Vector3(-2, 5.5, 0));
    game.setFreeCam(pos, yaw, pitch);
    return;
  }

  if (shot === 'play') {
    renderer.setDusk(0.18);
    bloomTiles(
      world,
      garden,
      [[-3, -4], [-1, -5], [1, -4], [3, -5], [5, -4], [-5, -4], [0, -8], [-4, -8], [4, -8], [-2, -10], [2, -10], [6, -8]],
      [3, 2, 3, 3, 1, 2, 3, 0, 2, 3, 1, 0],
    );
    // A small stack of placed blocks shows building in the same frame.
    world.set(4, (world.topAt(4, -2) ?? 3) + 1, -2, BLOCK.hearthstone);
    world.set(4, (world.topAt(4, -2) ?? 3) + 2, -2, BLOCK.hearthstone);
    world.set(-4, (world.topAt(-4, -2) ?? 3) + 1, -2, BLOCK.slate);
    game.setMesher(game.mesher);

    const ground = world.topAt(0, 5) ?? 3;
    player.pos.set(0.5, ground + 1, 5.2);
    player.vel.set(0, 0, 0);
    player.yaw = 0;
    player.pitch = -0.07;
    player.onGround = true;
    game.freeCam = null;
    game.state = 'view';

    game.blooms = 9;
    game.score = 90;
    game.seeds = 3;
    game.blocks = 8;
    game.timeLeft = 132;
    hud.showGame();
    hud.refresh(game);
    return;
  }

  if (shot === 'build') {
    renderer.setDusk(0.42);
    // A hearthstone plaza with a five-high arch: placed blocks, not terrain.
    for (let x = -4; x <= 4; x++) {
      for (let z = -4; z <= 4; z++) {
        if ((x + z) % 2 === 0) world.set(x, 4, z, BLOCK.hearthstone);
        else world.set(x, 4, z, BLOCK.slate);
      }
    }
    for (let y = 5; y <= 9; y++) {
      world.set(-3, y, 0, BLOCK.hearthstone);
      world.set(3, y, 0, BLOCK.hearthstone);
    }
    for (let x = -3; x <= 3; x++) world.set(x, 10, 0, BLOCK.hearthstone);
    world.set(-3, 11, 0, BLOCK.sunbloom);
    world.set(3, 11, 0, BLOCK.glisten);
    world.set(0, 11, 0, BLOCK.sunbloom);
    world.set(0, 5, 4, BLOCK.slate);
    world.set(-2, 5, 4, BLOCK.mossbed);

    bloomTiles(
      world,
      garden,
      [[-6, -5], [-7, 2], [7, -2], [6, 4], [-4, -8], [5, -8], [-8, -5], [8, 0], [1, -9], [-1, -7]],
      [3, 3, 3, 2, 3, 3, 2, 3, 3, 3],
    );
    game.setMesher(game.mesher);

    game.freeCam = null;
    game.state = 'view';
    const pos = new THREE.Vector3(13, 12.5, 17);
    const { yaw, pitch } = aim(pos, new THREE.Vector3(0, 6.5, 0));
    game.setFreeCam(pos, yaw, pitch);

    game.blooms = 16;
    game.score = 170;
    game.seeds = 2;
    game.blocks = 6;
    game.timeLeft = 96;
    hud.showGame();
    hud.refresh(game);
    return;
  }

  // Dusk: the losing screen over a darkened isle.
  renderer.setDusk(1);
  bloomTiles(world, garden, [[-4, -5], [0, -7], [4, -5], [-6, -2], [6, -2], [2, -9]], [3, 3, 3, 3, 3, 3]);
  game.setMesher(game.mesher);
  game.score = 170;
  game.blooms = 16;
  game.best = 190;
  game.endReason = 'dusk';
  game.state = 'over';
  hud.showEnd(game, false);
  const pos = new THREE.Vector3(19, 9, 24);
  const { yaw, pitch } = aim(pos, new THREE.Vector3(-1, 3, 0));
  game.setFreeCam(pos, yaw, pitch);
}
