// Every sound is synthesised here with oscillators and shaped noise: no audio files ship with Seedspire.

const PENTATONIC = [329.6, 392.0, 440.0, 523.3, 587.3, 659.3, 784.0];

export class Sound {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.ambientGain = null;
    this.ambientTimer = 0;
    this.started = false;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    this.ctx = new Ctx();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.55;
    this.master.connect(this.ctx.destination);
    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.0;
    this.ambientGain.connect(this.master);
  }

  get now() {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  /** A single shaped tone, with an optional glide and delay. */
  tone(freq, duration, { type = 'sine', gain = 0.12, to = null, delay = 0, attack = 0.01, filter = 0 } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.now + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (to !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + duration);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    if (filter > 0) {
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = filter;
      osc.connect(lp).connect(env);
    } else {
      osc.connect(env);
    }
    env.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  /** Filtered noise for thumps, wind and the fall. */
  noise(duration, { gain = 0.12, freq = 800, q = 1, delay = 0, type = 'bandpass', sweepTo = null } = {}) {
    if (!this.ctx || this.muted) return;
    const t0 = this.now + delay;
    const frames = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(freq, t0);
    filter.Q.value = q;
    if (sweepTo !== null) filter.frequency.exponentialRampToValueAtTime(Math.max(40, sweepTo), t0 + duration);
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(gain, t0 + 0.01);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter).connect(env);
    env.connect(this.master);
    src.start(t0);
    src.stop(t0 + duration + 0.02);
  }

  /** Slow dusk pad plus a wind bed; a soft pentatonic note drifts in every few seconds. */
  ambience() {
    if (!this.ctx || this.started) return;
    this.started = true;
    const t = this.now;
    this.ambientGain.gain.setValueAtTime(0.0001, t);
    this.ambientGain.gain.exponentialRampToValueAtTime(0.5, t + 4);

    const padFilter = this.ctx.createBiquadFilter();
    padFilter.type = 'lowpass';
    padFilter.frequency.value = 720;
    padFilter.connect(this.ambientGain);
    for (const [freq, detune] of [[110, -4], [164.81, 3], [220, -7]]) {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = detune;
      g.gain.value = 0.035;
      const lfo = this.ctx.createOscillator();
      const lfoGain = this.ctx.createGain();
      lfo.frequency.value = 0.06 + Math.random() * 0.05;
      lfoGain.gain.value = 0.012;
      lfo.connect(lfoGain).connect(g.gain);
      osc.connect(g).connect(padFilter);
      osc.start(t);
      lfo.start(t);
    }

    const frames = Math.floor(this.ctx.sampleRate * 4);
    const windBuffer = this.ctx.createBuffer(1, frames, this.ctx.sampleRate);
    const wind = windBuffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < frames; i++) {
      last = last * 0.96 + (Math.random() * 2 - 1) * 0.04;
      wind[i] = last;
    }
    this.windSource = this.ctx.createBufferSource();
    this.windSource.buffer = windBuffer;
    this.windSource.loop = true;
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 420;
    windFilter.Q.value = 0.6;
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.06;
    this.windSource.connect(windFilter).connect(windGain).connect(this.ambientGain);
    this.windSource.start(t);
  }

  /** Drifting ambience: called every frame, plays a quiet note every few seconds. */
  update(dt) {
    if (!this.ctx || this.muted) return;
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      this.ambientTimer = 3.5 + Math.random() * 4.5;
      const freq = PENTATONIC[Math.floor(Math.random() * PENTATONIC.length)];
      this.tone(freq, 1.8, { type: 'sine', gain: 0.018, attack: 0.35 });
      if (Math.random() < 0.4) this.tone(freq * 1.5, 2.2, { type: 'sine', gain: 0.012, delay: 0.25, attack: 0.4 });
    }
  }

  mine() {
    this.noise(0.16, { gain: 0.16, freq: 1400, q: 1.4, sweepTo: 260 });
    this.tone(150, 0.12, { type: 'triangle', gain: 0.1, to: 70 });
  }

  place() {
    this.noise(0.09, { gain: 0.09, freq: 900, q: 2, sweepTo: 400 });
    this.tone(196, 0.1, { type: 'square', gain: 0.05, to: 147 });
  }

  plant() {
    this.tone(392, 0.16, { type: 'sine', gain: 0.1, to: 523.3 });
    this.tone(659.3, 0.24, { type: 'sine', gain: 0.06, delay: 0.08 });
  }

  grow(stage, glisten) {
    if (stage === 1) this.tone(261.6, 0.2, { type: 'sine', gain: 0.035 });
    else if (stage === 2) this.tone(329.6, 0.22, { type: 'sine', gain: 0.04 });
    else {
      const base = glisten ? 880 : 659.3;
      this.tone(base, 0.3, { type: 'sine', gain: 0.06 });
      this.tone(base * 1.25, 0.34, { type: 'sine', gain: 0.04, delay: 0.06 });
      if (glisten) this.tone(base * 1.5, 0.4, { type: 'sine', gain: 0.035, delay: 0.12 });
    }
  }

  harvest(glisten) {
    const notes = glisten ? [523.3, 659.3, 784, 1046.5, 1318.5] : [523.3, 659.3, 784];
    notes.forEach((freq, i) => {
      this.tone(freq, 0.35, { type: 'triangle', gain: 0.09, delay: i * 0.055 });
    });
    this.noise(0.3, { gain: 0.05, freq: glisten ? 4200 : 2800, q: 2, sweepTo: 900 });
  }

  fall() {
    this.tone(440, 1.1, { type: 'sine', gain: 0.1, to: 55 });
    this.noise(0.8, { gain: 0.1, freq: 1200, type: 'lowpass', sweepTo: 160 });
  }

  finish(win) {
    if (win) {
      [261.6, 329.6, 392, 523.3, 659.3].forEach((freq, i) => {
        this.tone(freq, 1.1, { type: 'triangle', gain: 0.09, delay: i * 0.11 });
        this.tone(freq * 2, 0.8, { type: 'sine', gain: 0.03, delay: i * 0.11 + 0.03 });
      });
    } else {
      [392, 349.2, 293.7, 220].forEach((freq, i) => {
        this.tone(freq, 0.9, { type: 'triangle', gain: 0.08, delay: i * 0.16 });
      });
      this.noise(1.4, { gain: 0.05, freq: 700, type: 'lowpass', sweepTo: 120 });
    }
  }
}
