// Synthesized WebAudio sound: engine, skid, chimes, countdown beeps, finish jingle.

export function createAudioEngine() {
  let ctx = null, master = null, engineOsc = null, engineGain = null;
  let skidGain = null, muted = false, started = false;

  function ensureStarted() {
    if (started) return;
    started = true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 700;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter).connect(engineGain).connect(master);
      engineOsc.start();
      const noise = ctx.createBufferSource();
      const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      noise.buffer = buffer;
      noise.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      noise.connect(band).connect(skidGain).connect(master);
      noise.start();
    } catch (err) {
      ctx = null;
    }
  }

  function tone(freq, dur, type, vol, when = 0) {
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  return {
    ensureStarted,
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    get muted() { return muted; },
    updateEngine(speedKmh, drifting, racing) {
      if (!ctx || !engineOsc) return;
      const target = racing ? 55 + speedKmh * 1.15 : 50;
      engineOsc.frequency.setTargetAtTime(target, ctx.currentTime, 0.06);
      engineGain.gain.setTargetAtTime(racing ? 0.05 + Math.min(speedKmh / 240, 1) * 0.05 : 0, ctx.currentTime, 0.08);
      skidGain.gain.setTargetAtTime(drifting ? 0.12 : 0, ctx.currentTime, 0.05);
    },
    countdownBeep(final) { tone(final ? 880 : 440, final ? 0.4 : 0.16, 'square', 0.14); },
    checkpoint() { tone(1046, 0.12, 'sine', 0.16); tone(1568, 0.18, 'sine', 0.14, 0.07); },
    lap() { tone(784, 0.12, 'triangle', 0.16); tone(1175, 0.2, 'triangle', 0.14, 0.08); },
    thud() { tone(72, 0.14, 'sine', 0.3); },
    boost() { tone(520, 0.25, 'sawtooth', 0.08); },
    finishJingle() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.16, i * 0.11));
    },
  };
}
