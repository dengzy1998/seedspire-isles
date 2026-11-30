import { RULES } from './config.js';

const byId = (id) => document.getElementById(id);

/** Titles, the bloom HUD, toasts and the end card. Plain DOM over the canvas. */
export class Hud {
  constructor(actions = {}) {
    this.hud = byId('hud');
    this.titleScreen = byId('titleScreen');
    this.pauseScreen = byId('pauseScreen');
    this.endScreen = byId('endScreen');
    this.bloomCount = byId('bloomCount');
    this.bloomBar = byId('bloomBar');
    this.clock = byId('clock');
    this.timeCard = byId('timeCard');
    this.score = byId('score');
    this.seedCount = byId('seedCount');
    this.blockCount = byId('blockCount');
    this.toasts = byId('toasts');
    this.endKicker = byId('endKicker');
    this.endTitle = byId('endTitle');
    this.endText = byId('endText');
    this.endScore = byId('endScore');
    this.endBlooms = byId('endBlooms');
    this.endBest = byId('endBest');
    this.lastClock = '';
    byId('startButton').addEventListener('click', () => actions.onStart?.());
    byId('resumeButton').addEventListener('click', () => actions.onResume?.());
    byId('restartButton').addEventListener('click', () => actions.onRestart?.());
  }

  showTitle() {
    this.titleScreen.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.pauseScreen.classList.add('hidden');
    this.endScreen.classList.add('hidden');
  }

  showGame() {
    this.titleScreen.classList.add('hidden');
    this.pauseScreen.classList.add('hidden');
    this.endScreen.classList.add('hidden');
    this.hud.classList.remove('hidden');
  }

  showPause() {
    this.pauseScreen.classList.remove('hidden');
  }

  hidePause() {
    this.pauseScreen.classList.add('hidden');
  }

  showEnd(game, win) {
    this.hud.classList.add('hidden');
    this.titleScreen.classList.add('hidden');
    this.pauseScreen.classList.add('hidden');
    let kicker = 'The light is gone';
    let title = 'Dusk fell';
    let text = 'The spires went dark before the garden bloomed.';
    if (win) {
      kicker = 'The garden answers';
      title = 'Seedspire blooms';
      text = 'Twenty-four blooms blaze against the last light. The isle keeps its glow.';
    } else if (game.endReason === 'fall') {
      kicker = 'The isle let go';
      title = 'A long way down';
      text = 'You stepped past the mossbed and the dusk swallowed the fall.';
    }
    this.endKicker.textContent = kicker;
    this.endTitle.textContent = title;
    this.endTitle.className = `end-title ${win ? 'win' : 'lose'}`;
    this.endText.textContent = text;
    this.endScore.textContent = String(game.score);
    this.endBlooms.textContent = String(game.blooms);
    this.endBest.textContent = String(game.best);
    this.endScreen.classList.remove('hidden');
  }

  refresh(game) {
    const bloomCount = Math.min(RULES.bloomGoal, game.blooms);
    this.bloomCount.textContent = String(bloomCount);
    this.bloomBar.style.width = `${(bloomCount / RULES.bloomGoal) * 100}%`;
    this.score.textContent = String(game.score);
    this.seedCount.textContent = String(game.seeds);
    this.blockCount.textContent = String(game.blocks);

    const seconds = Math.max(0, Math.ceil(game.timeLeft));
    const label = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (label !== this.lastClock) {
      this.clock.textContent = label;
      this.lastClock = label;
    }
    this.timeCard.classList.toggle('low', seconds <= 30);
  }

  clearToasts() {
    this.toasts.textContent = '';
  }

  toast(text, tone = '') {
    const node = document.createElement('div');
    node.className = `toast ${tone}`.trim();
    node.textContent = text;
    this.toasts.appendChild(node);
    window.setTimeout(() => node.remove(), 1500);
    while (this.toasts.children.length > 4) this.toasts.firstElementChild.remove();
  }
}
