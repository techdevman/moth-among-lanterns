// Every sound is made here from oscillators and noise; there are no sound files. Warden footsteps are
// panned and faded by where they are, so you can hear a patrol coming round a hedge.

export function createAudio() {
  let context = null;
  let master = null;
  let hush = null;
  let tension = null;
  let muted = false;

  function noiseBuffer() {
    const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let last = 0;
    for (let index = 0; index < samples.length; index += 1) {
      last = last * 0.6 + (Math.random() * 2 - 1) * 0.4;
      samples[index] = last;
    }
    return buffer;
  }

  /** Browsers only allow sound after a key or a click, so this is called from the first one. */
  function wake() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return;
    }
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    context = new Context();
    master = context.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(context.destination);
    hush = noiseBuffer();
    startNight();
  }

  /** The bed under everything: a low drone, night air, and a second voice that rises with suspicion. */
  function startNight() {
    const air = context.createBufferSource();
    air.buffer = hush;
    air.loop = true;
    const airTone = context.createBiquadFilter();
    airTone.type = 'lowpass';
    airTone.frequency.value = 420;
    const airLevel = context.createGain();
    airLevel.gain.value = 0.05;
    air.connect(airTone).connect(airLevel).connect(master);
    air.start();
    for (const [pitch, level] of [[55, 0.05], [82.4, 0.03]]) {
      const drone = context.createOscillator();
      drone.type = 'triangle';
      drone.frequency.value = pitch;
      const gain = context.createGain();
      gain.gain.value = level;
      drone.connect(gain).connect(master);
      drone.start();
    }
    const pulse = context.createOscillator();
    pulse.type = 'sawtooth';
    pulse.frequency.value = 110;
    const tone = context.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = 300;
    tension = context.createGain();
    tension.gain.value = 0;
    pulse.connect(tone).connect(tension).connect(master);
    pulse.start();
  }

  function outlet(pan, level) {
    const gain = context.createGain();
    gain.gain.value = level;
    const side = context.createStereoPanner();
    side.pan.value = Math.max(-1, Math.min(1, pan));
    gain.connect(side).connect(master);
    return gain;
  }

  function note(pitch, { length = 0.3, level = 0.2, type = 'sine', slide = 0, delay = 0, pan = 0 } = {}) {
    const at = context.currentTime + delay;
    const voice = context.createOscillator();
    voice.type = type;
    voice.frequency.setValueAtTime(pitch, at);
    if (slide) voice.frequency.exponentialRampToValueAtTime(Math.max(20, pitch + slide), at + length);
    const shape = context.createGain();
    shape.gain.setValueAtTime(0.0001, at);
    shape.gain.exponentialRampToValueAtTime(1, at + 0.012);
    shape.gain.exponentialRampToValueAtTime(0.0001, at + length);
    voice.connect(shape).connect(outlet(pan, level));
    voice.start(at);
    voice.stop(at + length + 0.05);
  }

  function thud(pitch, { length = 0.09, level = 0.2, pan = 0, width = 1 } = {}) {
    const at = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = hush;
    const tone = context.createBiquadFilter();
    tone.type = 'bandpass';
    tone.frequency.value = pitch;
    tone.Q.value = width;
    const shape = context.createGain();
    shape.gain.setValueAtTime(1, at);
    shape.gain.exponentialRampToValueAtTime(0.001, at + length);
    source.connect(tone).connect(shape).connect(outlet(pan, level));
    source.start(at, Math.random() * 0.5, length + 0.05);
  }

  const sounds = {
    'moth-step': (event) => event.gait !== 'creep' && thud(900, { level: event.gait === 'run' ? 0.5 : 0.22, length: 0.05 }),
    curious: (_, pan) => { note(392, { pan, level: 0.16, type: 'triangle' }); note(523, { pan, level: 0.16, type: 'triangle', delay: 0.12 }); },
    alarm: () => { for (const [pitch, delay] of [[1480, 0], [1975, 0.1], [1480, 0.2], [1975, 0.3]]) note(pitch, { type: 'square', level: 0.07, length: 0.13, delay }); note(98, { type: 'sawtooth', level: 0.22, length: 0.7, slide: -40 }); },
    hoot: (_, pan) => { note(415, { pan, level: 0.3, length: 0.28, slide: -60 }); note(415, { pan, level: 0.32, length: 0.5, slide: -90, delay: 0.32 }); },
    lost: () => note(330, { level: 0.12, length: 0.5, slide: -110, type: 'triangle' }),
    'close-call': () => { note(659, { level: 0.12 }); note(784, { level: 0.12, delay: 0.1 }); },
    orchid: () => [523, 659, 784, 1047].forEach((pitch, index) => note(pitch, { delay: index * 0.08, level: 0.17, length: 0.7 })),
    'gate-open': () => { thud(180, { level: 0.8, length: 0.4 }); note(196, { level: 0.2, length: 0.9, delay: 0.35 }); note(294, { level: 0.2, length: 0.9, delay: 0.45 }); },
    snuff: () => thud(2400, { level: 0.5, length: 0.25, width: 0.6 }),
    relight: (_, pan) => note(440, { pan, level: 0.1, slide: 200, length: 0.25 }),
    bells: (_, pan) => [1319, 1661, 2093].forEach((pitch, index) => note(pitch, { pan, delay: index * 0.05, level: 0.12, length: 0.9 })),
    throw: () => thud(1500, { level: 0.2, length: 0.12 }),
    clack: (_, pan) => { thud(1900, { pan, level: 0.9, length: 0.05, width: 4 }); note(1250, { pan, level: 0.1, length: 0.06 }); },
    splash: (_, pan) => { thud(700, { pan, level: 1, length: 0.35, width: 0.5 }); note(300, { pan, level: 0.14, slide: 260, length: 0.18 }); },
    caught: () => [294, 233, 175, 131].forEach((pitch, index) => note(pitch, { type: 'triangle', delay: index * 0.16, level: 0.26, length: 0.6 })),
    escaped: () => [392, 494, 587, 784, 988].forEach((pitch, index) => note(pitch, { delay: index * 0.11, level: 0.18, length: 1 })),
  };

  function play(event, moth) {
    if (!context || muted) return;
    const pan = (event.x - moth.x) / 420;
    if (event.type === 'warden-step') {
      const distance = Math.hypot(event.x - moth.x, event.y - moth.y);
      const level = Math.max(0, 1 - distance / 400);
      if (level > 0) thud(event.mode === 'chase' ? 190 : 140, { pan, level: 1.5 * level * level, length: 0.1, width: 1.4 });
      return;
    }
    sounds[event.type]?.(event, pan);
  }

  return {
    wake,
    play,
    /** Set how worried the music is, 0 to 1. */
    setTension(level) {
      if (tension) tension.gain.setTargetAtTime(level * 0.075, context.currentTime, 0.2);
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : 0.55, context.currentTime, 0.05);
      return muted;
    },
  };
}
