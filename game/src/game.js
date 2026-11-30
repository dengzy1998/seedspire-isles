// The rules of a run: the dusk clock, the seed inventory, what mining and placing do, the growth
// of planted spires, the bloom goal, and the two ways a run ends (dusk runs out, or the player
// steps off the island).
import {
  AIR,
  BLOOM,
  GAME,
  GLISTEN,
  HOTBAR,
  LOAM,
  MOSS,
  PLAYER,
  SEED,
  SLATE,
  STEM,
  STEP,
} from './config.js';
import { createPlayer } from './player.js';
import { createSeeds } from './seeds.js';

export const MODE_TITLE = 'title';
export const MODE_PLAY = 'play';
export const MODE_PAUSED = 'paused';
export const MODE_LOST = 'lost';
export const MODE_WON = 'won';

export function createGame(world, random, hooks = {}) {
  const player = createPlayer(world);
  const seeds = createSeeds(world, random, {
    blockChanged: (x, y, z) => hooks.blockChanged?.(x, z),
    bloomed: () => hooks.sound?.('grow'),
  });

  const run = {
    mode: MODE_TITLE,
    elapsed: 0,
    dusk: GAME.duskSeconds,
    blooms: 0,
    score: 0,
    seeds: GAME.startSeeds,
    carried: { [LOAM]: GAME.startLoam, [SLATE]: GAME.startSlate },
    slot: 0,
    message: '',
    messageId: 0,
  };
  let yaw = 0;
  let pitch = 0;
  let aim = null;

  function say(text) {
    run.message = text;
    run.messageId += 1;
  }

  function reset() {
    world.generate();
    seeds.clear();
    const surface = world.topAt(Math.floor(world.sizeX / 2), Math.floor(world.sizeZ / 2));
    player.teleport(world.sizeX / 2 + 0.5, surface + 1.05, world.sizeZ / 2 + 0.5);
    run.mode = MODE_TITLE;
    run.elapsed = 0;
    run.dusk = GAME.duskSeconds;
    run.blooms = 0;
    run.score = 0;
    run.seeds = GAME.startSeeds;
    run.carried = { [LOAM]: GAME.startLoam, [SLATE]: GAME.startSlate };
    run.slot = 0;
    run.message = '';
    run.messageId = 0;
    yaw = -0.5;
    pitch = -0.08;
    aim = null;
    hooks.worldReset?.();
  }

  function start() {
    run.mode = MODE_PLAY;
    say('Plant seeds · harvest sunblooms · beat the dusk');
  }

  function pause() {
    if (run.mode === MODE_PLAY) run.mode = MODE_PAUSED;
  }

  function resume() {
    if (run.mode === MODE_PAUSED) run.mode = MODE_PLAY;
  }

  function restart() {
    reset();
    start();
  }

  function lose(reason) {
    run.mode = MODE_LOST;
    say(reason);
    hooks.sound?.('lose');
  }

  function win() {
    run.mode = MODE_WON;
    say('Every spire bloomed before the dusk.');
    hooks.sound?.('win');
  }

  function look(dx, dy) {
    yaw -= dx * 0.0022;
    pitch = Math.max(-1.45, Math.min(1.45, pitch - dy * 0.0022));
  }

  function setLook(nextYaw, nextPitch) {
    yaw = nextYaw;
    pitch = Math.max(-1.45, Math.min(1.45, nextPitch));
  }

  /** Point the view at a spot on the island, for staged screenshots. */
  function faceToward(targetX, targetZ) {
    yaw = Math.atan2(-(targetX - player.body.x), -(targetZ - player.body.z));
  }

  function refreshAim() {
    const cosPitch = Math.cos(pitch);
    const direction = {
      x: -Math.sin(yaw) * cosPitch,
      y: Math.sin(pitch),
      z: -Math.cos(yaw) * cosPitch,
    };
    const eye = { x: player.body.x, y: player.body.y + PLAYER.eye, z: player.body.z };
    aim = world.pick(eye, direction, GAME.reach);
  }

  function breakCell(x, y, z) {
    const id = world.get(x, y, z);
    if (id === AIR) return false;
    seeds.forget(x, y, z);
    if (id === BLOOM) {
      run.blooms += 1;
      run.score += GAME.bloomScore;
      run.seeds += 1;
      say(run.blooms >= GAME.goal ? 'The last sunbloom — the sky answers!' : `Sunbloom harvested · +${GAME.bloomScore}`);
      hooks.sound?.('harvest');
    } else if (id === GLISTEN) {
      run.score += GAME.glistenScore;
      run.seeds += 2;
      say(`Glisten shard · +${GAME.glistenScore}`);
      hooks.sound?.('glisten');
    } else if (id === SEED) {
      run.seeds += 1;
      say('Seed recovered');
      hooks.sound?.('mine');
    } else {
      if (id === MOSS || id === LOAM) run.carried[LOAM] += 1;
      else if (id === SLATE) run.carried[SLATE] += 1;
      hooks.sound?.('mine');
    }
    world.set(x, y, z, AIR);
    hooks.blockChanged?.(x, z);
    return true;
  }

  function placeCell(x, y, z, id) {
    // world.get() reports AIR outside the grid, which would let a placement at the rim's outer face
    // spend inventory on nothing. Refuse anything off the grid outright.
    if (x < 0 || y < 0 || z < 0 || x >= world.sizeX || y >= world.sizeY || z >= world.sizeZ) return false;
    if (world.get(x, y, z) !== AIR) return false;
    if (player.overlapsCell(x, y, z)) return false;
    if (id === SEED) {
      if (run.seeds <= 0) {
        say('No seeds left — harvest a bloom');
        return false;
      }
      if (!world.solid(x, y - 1, z)) {
        say('Seeds need soil beneath');
        return false;
      }
      world.set(x, y, z, SEED);
      seeds.plant(x, y, z);
      run.seeds -= 1;
      say('Seed planted — give it a moment');
      hooks.sound?.('plant');
    } else {
      if ((run.carried[id] ?? 0) <= 0) {
        say('None of that block left');
        return false;
      }
      world.set(x, y, z, id);
      run.carried[id] -= 1;
      hooks.sound?.('place');
    }
    hooks.blockChanged?.(x, z);
    return true;
  }

  function useAim(breaking) {
    if (!aim) return;
    if (breaking) {
      breakCell(aim.x, aim.y, aim.z);
      return;
    }
    if (aim.normalX === 0 && aim.normalY === 0 && aim.normalZ === 0) return;
    placeCell(aim.x + aim.normalX, aim.y + aim.normalY, aim.z + aim.normalZ, HOTBAR[run.slot]);
  }

  function step(dt, intent) {
    if (run.mode !== MODE_PLAY) {
      run.elapsed += dt;
      return;
    }
    run.elapsed += dt;
    run.dusk = Math.max(0, run.dusk - dt);
    seeds.update(dt);

    const sin = Math.sin(yaw);
    const cos = Math.cos(yaw);
    const wishX = -sin * intent.forward + cos * intent.strafe;
    const wishZ = -cos * intent.forward - sin * intent.strafe;
    player.update(dt, wishX, wishZ, intent.jump, intent.sprint);

    if (intent.slot >= 0) run.slot = intent.slot;
    refreshAim();
    if (intent.mine) useAim(true);
    if (intent.place) useAim(false);
    refreshAim();

    if (player.body.y < -16) {
      lose('You drifted off the island edge');
      return;
    }
    if (run.dusk <= 0) {
      lose('Dusk swallowed the island before the spire bloomed');
      return;
    }
    if (run.blooms >= GAME.goal) win();
  }

  function snapshot() {
    return {
      mode: run.mode,
      elapsed: run.elapsed,
      dusk: run.dusk,
      blooms: run.blooms,
      goal: GAME.goal,
      score: run.score,
      seeds: run.seeds,
      carried: { ...run.carried },
      slot: run.slot,
      message: run.message,
      messageId: run.messageId,
    };
  }

  // ---- staging hooks for the screenshot scenes: the same rules, aimed by hand ----

  function plantForShot(x, y, z) {
    if (world.get(x, y, z) !== AIR) return false;
    world.set(x, y, z, SEED);
    seeds.plant(x, y, z);
    hooks.blockChanged?.(x, z);
    return true;
  }

  function placeForShot(x, y, z, id) {
    if (world.get(x, y, z) !== AIR) return false;
    world.set(x, y, z, id);
    hooks.blockChanged?.(x, z);
    return true;
  }

  function digForShot(x, y, z) {
    return breakCell(x, y, z);
  }

  function growForShot(seconds) {
    for (let elapsed = 0; elapsed < seconds; elapsed += STEP) seeds.update(STEP);
  }

  reset();

  return {
    run,
    world,
    player,
    seeds,
    reset,
    start,
    pause,
    resume,
    restart,
    step,
    look,
    setLook,
    faceToward,
    snapshot,
    getYaw: () => yaw,
    getPitch: () => pitch,
    getAim: () => aim,
    plantForShot,
    placeForShot,
    digForShot,
    growForShot,
  };
}
