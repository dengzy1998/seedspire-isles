// The HUD and the screens around the game: title, play, pause and the two ways a run ends.
// This module only reads and writes the DOM; the game decides what the numbers are.

const byId = (id) => document.getElementById(id);

export function formatClock(seconds) {
  const whole = Math.max(0, Math.ceil(seconds));
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export class Hud {
  constructor() {
    this.title = byId('title');
    this.hud = byId('hud');
    this.pause = byId('pause');
    this.end = byId('end');
    this.el = {
      blooms: byId('blooms'),
      goal: byId('goal'),
      score: byId('score'),
      timer: byId('timer'),
      duskState: byId('duskState'),
      seeds: byId('seeds'),
      blocks: byId('blocks'),
      mode: byId('mode'),
      bloomFill: byId('bloomFill'),
      hint: byId('hint'),
      toasts: byId('toasts'),
      endTitle: byId('endTitle'),
      endEyebrow: byId('endEyebrow'),
      endText: byId('endText'),
      endStats: byId('endStats'),
      seedNote: byId('seedNote'),
    };
    this.toastTimers = new Set();
  }

  showTitle(seed) {
    this.title.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.pause.classList.add('hidden');
    this.end.classList.add('hidden');
    if (this.el.seedNote) this.el.seedNote.textContent = `island seed ${seed}`;
  }

  beginPlay() {
    this.title.classList.add('hidden');
    this.pause.classList.add('hidden');
    this.end.classList.add('hidden');
    this.hud.classList.remove('hidden');
  }

  showPause() {
    this.pause.classList.remove('hidden');
  }

  hidePause() {
    this.pause.classList.add('hidden');
  }

  showEnd({ won, reason, stats }) {
    this.end.classList.remove('hidden');
    this.hud.classList.add('hidden');
    const eyebrow = won ? 'The island held its light' : reason === 'fall' ? 'The sky kept its own' : 'The last light went';
    this.el.endEyebrow.textContent = eyebrow;
    this.el.endTitle.textContent = won ? 'DUSK HELD' : reason === 'fall' ? 'LOST TO THE SKY' : 'DUSK FELL';
    this.el.endTitle.className = won ? 'win' : 'lose';
    this.el.endText.textContent = won
      ? 'Every planted spire came into bloom before the sun slipped away. The island glows.'
      : reason === 'fall'
        ? 'One step beyond the island edge and the dusk took the rest. The spires keep growing without you.'
        : 'The light ran out before the last sunbloom opened. The island goes quiet.';
    this.el.endStats.innerHTML = stats;
  }

  hideEnd() {
    this.end.classList.add('hidden');
  }

  update(state) {
    this.el.blooms.textContent = String(state.blooms);
    this.el.goal.textContent = String(state.goal);
    this.el.score.textContent = String(state.score);
    this.el.seeds.textContent = String(state.seeds);
    this.el.blocks.textContent = String(state.blocks);
    this.el.timer.textContent = formatClock(state.timeLeft);
    this.el.timer.classList.toggle('urgent', Boolean(state.urgent));
    const dusk = state.timeLeft > 120 ? 'golden hour' : state.timeLeft > 60 ? 'the light is thinning' : state.timeLeft > 24 ? 'the sun is low' : 'the last light';
    this.el.duskState.textContent = state.ready > 0 ? `${state.ready} bloom${state.ready === 1 ? '' : 's'} ready` : dusk;
    this.el.mode.textContent = state.mode === 'plant' ? 'PLANT MODE' : 'BUILD MODE';
    this.el.mode.className = `mode ${state.mode}`;
    const pct = Math.min(100, (state.blooms / state.goal) * 100);
    this.el.bloomFill.style.width = `${pct}%`;
    this.el.hint.textContent = state.hint || '';
    this.el.hint.classList.toggle('on', Boolean(state.hint));
  }

  toast(text, kind = 'info') {
    const node = document.createElement('div');
    node.className = `toast ${kind}`;
    node.textContent = text;
    this.el.toasts.appendChild(node);
    const timer = window.setTimeout(() => {
      node.classList.add('gone');
      window.setTimeout(() => node.remove(), 320);
      this.toastTimers.delete(timer);
    }, 2200);
    this.toastTimers.add(timer);
  }

  clearToasts() {
    for (const timer of this.toastTimers) window.clearTimeout(timer);
    this.toastTimers.clear();
    this.el.toasts.textContent = '';
  }
}
