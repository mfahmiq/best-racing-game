// Rainline GP — sound: everything synthesised in WebAudio, no audio files.
//
// The engine is two detuned oscillators whose pitch follows speed. The
// skid is filtered noise. The rain is looped white noise through a lowpass
// filter. Countdown beeps and the finish fanfare are plain oscillator
// notes. Nothing is loaded over the network; the AudioContext is created
// on the first user gesture, so autoplay rules never block the game.

export function makeAudio() {
  let ctx = null;
  let master = null;
  let engineOsc1 = null;
  let engineOsc2 = null;
  let engineGain = null;
  let skidSrc = null;
  let skidGain = null;
  let skidFilter = null;
  let rainSrc = null;
  let rainGain = null;
  let muted = false;
  let started = false;

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  const audio = {
    get muted() {
      return muted;
    },

    // Create the graph. Call from a user gesture (key or click).
    unlock() {
      if (started) {
        if (ctx.state === 'suspended') void ctx.resume();
        return;
      }
      started = true;
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);

      // Engine: saw + square, a fifth apart, through a lowpass.
      engineOsc1 = ctx.createOscillator();
      engineOsc1.type = 'sawtooth';
      engineOsc2 = ctx.createOscillator();
      engineOsc2.type = 'square';
      const engineFilter = ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc1.connect(engineFilter);
      engineOsc2.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(master);
      engineOsc1.start();
      engineOsc2.start();

      // Skid: bandpassed noise, silent until a drift.
      skidSrc = ctx.createBufferSource();
      skidSrc.buffer = noiseBuffer(2);
      skidSrc.loop = true;
      skidFilter = ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1100;
      skidFilter.Q.value = 1.4;
      skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skidSrc.connect(skidFilter);
      skidFilter.connect(skidGain);
      skidGain.connect(master);
      skidSrc.start();

      // Rain: looped noise, low and soft.
      rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuffer(3);
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'lowpass';
      rainFilter.frequency.value = 1400;
      rainGain = ctx.createGain();
      rainGain.gain.value = 0.05;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      rainSrc.start();
    },

    // Called every frame while racing: speed in px/s, 0..1 drift amount,
    // 0..1 rain intensity.
    update(speed, drift, rain) {
      if (!started || !ctx) return;
      const t = ctx.currentTime;
      const rpm = 55 + (Math.abs(speed) / 640) * 165;
      engineOsc1.frequency.setTargetAtTime(rpm, t, 0.05);
      engineOsc2.frequency.setTargetAtTime(rpm * 1.5, t, 0.05);
      engineGain.gain.setTargetAtTime(0.045 + (Math.abs(speed) / 640) * 0.05, t, 0.08);
      skidGain.gain.setTargetAtTime(drift * 0.16, t, 0.05);
      rainGain.gain.setTargetAtTime(0.02 + rain * 0.05, t, 0.2);
    },

    // Silence the engine and skid when the race is not running.
    idle() {
      if (!started || !ctx) return;
      const t = ctx.currentTime;
      engineGain.gain.setTargetAtTime(0, t, 0.1);
      skidGain.gain.setTargetAtTime(0, t, 0.1);
    },

    beep(final) {
      if (!started || !ctx) return;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = final ? 880 : 440;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.22, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (final ? 0.5 : 0.18));
      osc.connect(g);
      g.connect(master);
      osc.start();
      osc.stop(ctx.currentTime + 0.55);
    },

    // A short three-note fanfare for the finish.
    fanfare() {
      if (!started || !ctx) return;
      [523, 659, 784, 1047].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        const g = ctx.createGain();
        const start = ctx.currentTime + i * 0.12;
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.4);
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + 0.45);
      });
    },

    toggleMute() {
      muted = !muted;
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.05);
      return muted;
    },
  };
  return audio;
}
