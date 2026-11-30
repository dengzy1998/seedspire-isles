// Every sound Seedspire makes is synthesised here with WebAudio: no audio files ship,
// and the audio context only opens on the first real click, as browsers require.

export class Audio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambient = null;
    this.noiseBuffer = null;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  ready() {
    return Boolean(this.ctx && this.master && !this.muted);
  }

  tone(freq, dur, opts = {}) {
    if (!this.ready()) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (opts.delay || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (opts.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.slide), t0 + dur);
    const peak = Math.max(0.0002, opts.gain === undefined ? 0.12 : opts.gain);
    const attack = opts.attack === undefined ? 0.008 : opts.attack;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  noise(dur, opts = {}) {
    if (!this.ready()) return;
    if (!this.noiseBuffer) {
      const ctx = this.ctx;
      const length = Math.floor(ctx.sampleRate * 0.5);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (opts.delay || 0);
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts.freq || 1200, t0);
    if (opts.sweep) filter.frequency.exponentialRampToValueAtTime(Math.max(60, opts.sweep), t0 + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, opts.gain || 0.1), t0 + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.03);
  }

  plant() {
    this.tone(280, 0.14, { type: 'triangle', slide: 170, gain: 0.16 });
    this.noise(0.1, { freq: 600, gain: 0.07 });
  }

  grow(stage) {
    const notes = [523, 659, 784];
    const freq = notes[Math.min(stage - 1, notes.length - 1)] || 523;
    this.tone(freq, 0.18, { type: 'sine', gain: 0.05, delay: 0.01 });
    this.tone(freq * 1.5, 0.12, { type: 'sine', gain: 0.025, delay: 0.04 });
  }

  harvest(glisten) {
    const notes = glisten ? [784, 1046, 1318, 1568] : [659, 880, 1046];
    notes.forEach((freq, i) => {
      this.tone(freq, 0.22, { type: 'triangle', gain: glisten ? 0.11 : 0.09, delay: i * 0.055 });
    });
    this.noise(0.18, { freq: 3200, gain: 0.04 });
  }

  place() {
    this.tone(170, 0.09, { type: 'square', gain: 0.07, slide: 120 });
    this.noise(0.08, { freq: 800, gain: 0.09 });
  }

  breakBlock() {
    this.noise(0.16, { freq: 1500, sweep: 300, gain: 0.13 });
    this.tone(120, 0.1, { type: 'triangle', gain: 0.05 });
  }

  jump() {
    this.tone(300, 0.11, { type: 'sine', slide: 520, gain: 0.05 });
  }

  land() {
    this.noise(0.07, { freq: 420, gain: 0.07 });
  }

  deny() {
    this.tone(150, 0.12, { type: 'square', gain: 0.05 });
    this.tone(120, 0.12, { type: 'square', gain: 0.04, delay: 0.07 });
  }

  tick() {
    this.tone(880, 0.05, { type: 'square', gain: 0.04 });
  }

  click() {
    this.tone(720, 0.06, { type: 'sine', gain: 0.05 });
  }

  win() {
    [523, 659, 784, 1046].forEach((freq, i) => {
      this.tone(freq, 0.5, { type: 'triangle', gain: 0.11, delay: i * 0.14 });
    });
  }

  lose() {
    [392, 330, 262].forEach((freq, i) => {
      this.tone(freq, 0.7, { type: 'sine', gain: 0.09, delay: i * 0.22 });
    });
    this.noise(1.2, { freq: 500, sweep: 90, gain: 0.05 });
  }

  startAmbient() {
    if (!this.ready() || this.ambient) return;
    const ctx = this.ctx;
    const gain = ctx.createGain();
    gain.gain.value = 0.012;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const a = ctx.createOscillator();
    a.type = 'sine';
    a.frequency.value = 55;
    const b = ctx.createOscillator();
    b.type = 'triangle';
    b.frequency.value = 82.4;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.006;
    lfo.connect(lfoGain);
    lfoGain.connect(gain.gain);
    a.connect(filter);
    b.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    a.start();
    b.start();
    lfo.start();
    this.ambient = { gain, oscillators: [a, b, lfo] };
  }

  stopAmbient() {
    if (!this.ambient) return;
    const { gain, oscillators } = this.ambient;
    const now = this.ctx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
    for (const osc of oscillators) {
      try {
        osc.stop(now + 0.85);
      } catch {
        // already stopped
      }
    }
    this.ambient = null;
  }
}
