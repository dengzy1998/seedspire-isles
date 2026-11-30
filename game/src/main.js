import { Renderer } from './renderer.js';
import { World } from './world.js';
import { Mesher } from './mesher.js';
import { Player } from './player.js';
import { SpireGarden } from './seeds.js';
import { Sound } from './audio.js';
import { Hud } from './hud.js';
import { Controls } from './controls.js';
import { Game } from './game.js';
import { stageShot } from './shots.js';
import { RULES } from './config.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? Math.floor(seedParam) : RULES.startSeeds + 1;

const renderer = new Renderer(document.getElementById('stage'));
const world = new World(seed);
const mesher = new Mesher(world);
const player = new Player(world);
const garden = new SpireGarden(world, seed);
const sound = new Sound();

let game;
const hud = new Hud({
  onStart: () => game.start(),
  onResume: () => game.resume(),
  onRestart: () => game.start(),
});

game = new Game({ world, player, garden, renderer, hud, sound });
game.setMesher(mesher);
const controls = new Controls(renderer.canvas, game);
game.attachControls(controls);

hud.showTitle();
hud.refresh(game);

// The title screen drifts around the isle; a shot freezes the camera instead.
let orbit = 0.4;
function titleCamera(dt) {
  if (shot) return;
  orbit += dt * 0.05;
  const pos = new THREE.Vector3(Math.cos(orbit) * 31, 20, Math.sin(orbit) * 31);
  const dx = -pos.x;
  const dy = 4 - pos.y;
  const dz = -pos.z;
  const yaw = Math.atan2(-dx, -dz);
  const pitch = Math.atan2(dy, Math.hypot(dx, dz));
  game.setFreeCam(pos, yaw, pitch);
}

if (shot) document.body.classList.add(`shot-${shot}`);
stageShot({ shot, game, renderer, world, player, garden, hud });

const clock = { last: performance.now() };
let framesStaged = 0;

function frame(now) {
  const dt = Math.min(0.033, Math.max(0, (now - clock.last) / 1000));
  clock.last = now;

  if (!shot && game.state === 'title') titleCamera(dt);
  game.update(dt, controls.input());
  renderer.render();

  if (shot && !window.__shotReady) {
    framesStaged += 1;
    if (framesStaged >= 3) {
      window.setTimeout(() => {
        window.__shotReady = true;
      }, 80);
    }
  }
  requestAnimationFrame(frame);
}

window.addEventListener('resize', () => renderer.resize());
window.__seedspire = { game, world, player, garden, renderer };
requestAnimationFrame(frame);
