// Every sound is synthesised with WebAudio; the game ships no audio files. A quiet master gain and
// short envelopes keep mining, planting and blooming distinct without ever drowning the dusk.
export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (!context) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return null;
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = 0.42;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') context.resume();
    return context;
  }

  function tone(start, { from, to = from, duration, type = 'sine', level = 0.2 }) {
    const when = context.currentTime + start;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, when);
    if (to !== from) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), when + duration);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(level, when + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start(when);
    oscillator.stop(when + duration + 0.05);
  }

  function noiseBurst(start, { duration, level, frequency, q = 1 }) {
    const when = context.currentTime + start;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = context.createGain();
    gain.gain.value = level;
    source.connect(filter).connect(gain).connect(master);
    source.start(when);
  }

  const voices = {
    mine() {
      noiseBurst(0, { duration: 0.14, level: 0.35, frequency: 420, q: 0.7 });
      tone(0, { from: 150, to: 70, duration: 0.1, type: 'square', level: 0.05 });
    },
    place() {
      tone(0, { from: 300, to: 180, duration: 0.09, type: 'triangle', level: 0.12 });
      noiseBurst(0, { duration: 0.05, level: 0.12, frequency: 900, q: 1.4 });
    },
    plant() {
      tone(0, { from: 480, to: 720, duration: 0.16, level: 0.14 });
    },
    grow() {
      tone(0, { from: 340, to: 520, duration: 0.22, level: 0.05 });
    },
    harvest() {
      tone(0, { from: 620, duration: 0.12, type: 'triangle', level: 0.12 });
      tone(0.07, { from: 780, duration: 0.12, type: 'triangle', level: 0.11 });
      tone(0.14, { from: 1040, duration: 0.2, level: 0.1 });
    },
    glisten() {
      tone(0, { from: 1200, to: 1800, duration: 0.18, level: 0.08 });
      tone(0.1, { from: 1600, to: 2200, duration: 0.22, level: 0.06 });
    },
    warn() {
      tone(0, { from: 220, to: 140, duration: 0.3, type: 'sawtooth', level: 0.05 });
    },
    lose() {
      tone(0, { from: 320, to: 90, duration: 1.1, type: 'triangle', level: 0.16 });
      tone(0.2, { from: 240, to: 60, duration: 1.2, level: 0.12 });
    },
    win() {
      [523, 659, 784, 1046].forEach((frequency, index) => {
        tone(index * 0.12, { from: frequency, duration: 0.5, level: 0.11 });
      });
    },
  };

  return {
    unlock() {
      ensure();
    },
    play(name) {
      if (!context || context.state === 'suspended' || !voices[name]) return;
      voices[name]();
    },
  };
}
