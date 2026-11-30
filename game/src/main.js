// Boot Seedspire: build the renderer, HUD, audio, game and controls, wire the title and end
// buttons, then run one requestAnimationFrame loop. Also stages ?shot= scenes for screenshots.

import { Renderer } from './renderer.js';
import { Hud } from './hud.js';
import { Audio } from './audio.js';
import { Game } from './game.js';
import { Controls } from './controls.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('view');
const renderer = new Renderer(canvas);
const hud = new Hud();
const audio = new Audio();

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') || '7', 10);
const seed = Number.isFinite(seedParam) ? seedParam : 7;
const shot = params.get('shot');

const game = new Game({ renderer, hud, audio, seed });
const controls = new Controls(canvas, game);
game.attachControls(controls);

const playButton = document.getElementById('btn-play');
if (playButton) playButton.addEventListener('click', () => game.start());
const resumeButton = document.getElementById('btn-resume');
if (resumeButton) resumeButton.addEventListener('click', () => game.resume());
const restartButton = document.getElementById('btn-restart');
if (restartButton) restartButton.addEventListener('click', () => game.restart());
const pauseRestart = document.getElementById('btn-pause-restart');
if (pauseRestart) pauseRestart.addEventListener('click', () => game.restart());

window.addEventListener('resize', () => renderer.resize());

// Autoplay policies require a gesture: the first click on the page opens the audio context.
window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

if (shot) stageShot(game, shot);

let framesBeforeReady = shot ? 3 : 0;
let last = performance.now();

function loop(now) {
  const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
  last = now;
  game.update(dt);
  if (framesBeforeReady > 0) {
    framesBeforeReady -= 1;
    if (framesBeforeReady === 0) window.__shotReady = true;
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);

// A small handle for debugging and for the screenshot runner.
window.__seedspire = { game, renderer, hud, audio, controls };
