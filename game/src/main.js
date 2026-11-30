// Boot and the one loop: look and intent are read every frame, the world advances in fixed 1/60 s
// steps, and the renderer and HUD paint what is there. Title, play, pause and end screens.
//
// ?seed=N fixes the island. ?shot=start|play|build|end (with &seed=N) stages that scene, paints it
// a few times and sets window.__shotReady for a screenshot instead of running the loop.
import { STEP } from './config.js';
import { createAudio } from './audio.js';
import { createControls } from './controls.js';
import { createGame, MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';
import { createHud } from './hud.js';
import { createRandom } from './random.js';
import { createRenderer } from './renderer.js';
import { createWorld } from './world.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const audio = createAudio();
const hud = createHud();
const renderer = createRenderer(canvas);
const controls = createControls(canvas);
const world = createWorld(createRandom(seed));
const game = createGame(world, createRandom(seed ^ 0x5eed), {
  blockChanged: (x, z) => renderer.blockChanged(x, z),
  worldReset: () => renderer.attach(world),
  sound: (name) => audio.play(name),
});

function beginRun() {
  audio.unlock();
  game.start();
  controls.lock();
}

function resumeRun() {
  game.resume();
  controls.lock();
}

function restartRun() {
  game.restart();
  audio.unlock();
  controls.lock();
}

function runGame() {
  hud.onStart(beginRun);
  hud.onResume(resumeRun);
  hud.onRestart(restartRun);

  canvas.addEventListener('click', () => {
    if (game.run.mode === MODE_PLAY && !controls.isLocked()) {
      audio.unlock();
      controls.lock();
    }
  });

  document.addEventListener('pointerlockchange', () => {
    if (!controls.isLocked() && game.run.mode === MODE_PLAY) game.pause();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.run.mode === MODE_PLAY) {
      game.pause();
      controls.unlock();
    }
  });

  // Starting, resuming and restarting run inside the key event so the pointer lock request keeps
  // the user gesture the browser asks for.
  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const mode = game.run.mode;
    if (event.code === 'KeyR' && (mode === MODE_LOST || mode === MODE_WON)) {
      restartRun();
    } else if ((event.code === 'Enter' || event.code === 'Space') && mode !== MODE_PLAY) {
      if (mode === MODE_TITLE) beginRun();
      else if (mode === MODE_PAUSED) resumeRun();
      else if (mode === MODE_LOST || mode === MODE_WON) restartRun();
    }
  });

  let last = performance.now();
  let accumulator = 0;
  let previousMode = game.run.mode;

  function frame(now) {
    requestAnimationFrame(frame);
    const delta = Math.min((now - last) / 1000, 0.1);
    last = now;

    const look = controls.takeLook();
    if (look.dx !== 0 || look.dy !== 0) game.look(look.dx, look.dy);

    let intent = controls.sample();
    if (game.run.mode === MODE_PLAY && intent.pause) {
      game.pause();
      controls.unlock();
    }

    if (game.run.mode === MODE_PLAY) {
      accumulator += delta;
      let steps = 0;
      while (accumulator >= STEP && steps < 4) {
        game.step(STEP, intent);
        intent = { ...intent, mine: false, place: false, slot: -1 };
        accumulator -= STEP;
        steps += 1;
      }
    } else {
      accumulator = 0;
      game.step(delta, intent);
    }

    if (previousMode === MODE_PLAY && game.run.mode !== MODE_PLAY) controls.unlock();
    previousMode = game.run.mode;

    const snapshot = game.snapshot();
    hud.update(snapshot);
    if (snapshot.mode === MODE_TITLE) renderer.orbit(now / 1000);
    else renderer.draw(game.player.body, game.getYaw(), game.getPitch());
    renderer.setHighlight(snapshot.mode === MODE_PLAY ? game.getAim() : null);
  }

  requestAnimationFrame(frame);
}

function runShot(name) {
  stageShot(name, game);
  renderer.resize();
  hud.update(game.snapshot());
  let painted = 0;
  function paint(now) {
    if (name === 'start') renderer.orbit(1.9);
    else renderer.draw(game.player.body, game.getYaw(), game.getPitch());
    renderer.setHighlight(null);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

// A handle for the browser console and the smoke tests; the game itself never reads it.
window.seedspire = game;

renderer.resize();
window.addEventListener('resize', () => renderer.resize());

if (shot) runShot(shot);
else {
  hud.update(game.snapshot());
  runGame();
}
