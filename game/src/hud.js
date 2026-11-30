// The HUD and the overlays: bloom progress, score, the dusk clock, the hotbar with live counts, a
// toast for each event, and the title, pause and end cards. It only reads the game's snapshot.
import { GAME, LOAM, SLATE } from './config.js';
import { MODE_LOST, MODE_PAUSED, MODE_PLAY, MODE_TITLE, MODE_WON } from './game.js';

export function createHud() {
  const byId = (id) => document.getElementById(id);
  const refs = {
    hud: byId('hud'),
    title: byId('title'),
    paused: byId('paused'),
    endcard: byId('endcard'),
    bloomCount: byId('bloom-count'),
    bloomGoal: byId('bloom-goal'),
    bloomMeter: byId('bloom-meter'),
    score: byId('score-value'),
    duskPanel: byId('dusk-panel'),
    dusk: byId('dusk-value'),
    toast: byId('toast'),
    hotbar: byId('hotbar'),
    countSeed: byId('count-seed'),
    countLoam: byId('count-loam'),
    countSlate: byId('count-slate'),
    endKicker: byId('end-kicker'),
    endTitle: byId('end-title'),
    endReason: byId('end-reason'),
    endBlooms: byId('end-blooms'),
    endScore: byId('end-score'),
    startButton: byId('start-button'),
    resumeButton: byId('resume-button'),
    restartButton: byId('restart-button'),
  };
  refs.bloomGoal.textContent = String(GAME.goal);
  const slots = [...refs.hotbar.querySelectorAll('.slot')];
  const handlers = { start: () => {}, resume: () => {}, restart: () => {} };
  refs.startButton.addEventListener('click', () => handlers.start());
  refs.resumeButton.addEventListener('click', () => handlers.resume());
  refs.restartButton.addEventListener('click', () => handlers.restart());
  let lastToast = -1;

  function clock(seconds) {
    const whole = Math.max(0, Math.ceil(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  }

  function update(snapshot) {
    const playing = snapshot.mode === MODE_PLAY;
    const ended = snapshot.mode === MODE_LOST || snapshot.mode === MODE_WON;
    refs.hud.classList.toggle('hidden', !playing);
    refs.title.classList.toggle('hidden', snapshot.mode !== MODE_TITLE);
    refs.paused.classList.toggle('hidden', snapshot.mode !== MODE_PAUSED);
    refs.endcard.classList.toggle('hidden', !ended);

    refs.bloomCount.textContent = String(snapshot.blooms);
    refs.bloomMeter.style.width = `${Math.min(100, (snapshot.blooms / snapshot.goal) * 100)}%`;
    refs.score.textContent = String(snapshot.score);
    refs.dusk.textContent = clock(snapshot.dusk);
    refs.duskPanel.classList.toggle('urgent', snapshot.dusk <= 30);
    refs.countSeed.textContent = String(snapshot.seeds);
    refs.countLoam.textContent = String(snapshot.carried[LOAM] ?? 0);
    refs.countSlate.textContent = String(snapshot.carried[SLATE] ?? 0);
    slots.forEach((slot, index) => slot.classList.toggle('active', index === snapshot.slot));

    if (ended) {
      const won = snapshot.mode === MODE_WON;
      refs.endKicker.textContent = won ? 'THE SKY BLOOMED' : 'DUSK FELL';
      refs.endTitle.textContent = won ? 'The island is in flower' : 'The island went dark';
      refs.endReason.textContent = snapshot.message;
      refs.endBlooms.textContent = String(snapshot.blooms);
      refs.endScore.textContent = String(snapshot.score);
    }

    if (playing && snapshot.message && snapshot.messageId !== lastToast) {
      lastToast = snapshot.messageId;
      refs.toast.textContent = snapshot.message;
      refs.toast.classList.remove('show');
      void refs.toast.offsetWidth;
      refs.toast.classList.add('show');
    }
  }

  return {
    update,
    onStart(fn) {
      handlers.start = fn;
    },
    onResume(fn) {
      handlers.resume = fn;
    },
    onRestart(fn) {
      handlers.restart = fn;
    },
  };
}
