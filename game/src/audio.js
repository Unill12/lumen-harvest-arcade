// A tiny WebAudio synth for Lumen Harvest: short oscillator blips, no audio files.
// Everything is guarded, so a browser without audio just plays silent.

export function createAudio() {
  let context = null;

  function ensure() {
    try {
      if (context === null) {
        const Ctor = window.AudioContext ?? window.webkitAudioContext;
        if (!Ctor) return null;
        context = new Ctor();
      }
      if (context.state === 'suspended') void context.resume();
      return context;
    } catch {
      return null;
    }
  }

  function tone(freq, seconds, type, volume, slideTo) {
    const ctx = ensure();
    if (ctx === null) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // Sound is garnish: never let it break the game.
    }
  }

  return {
    /** A catch rings higher the hotter the combo is. */
    caught(combo) {
      tone(520 + combo * 70, 0.09, 'sine', 0.12);
    },
    gold() {
      tone(880, 0.1, 'sine', 0.14);
      tone(1318, 0.16, 'sine', 0.1);
    },
    graze() {
      tone(300, 0.06, 'triangle', 0.08);
    },
    hit() {
      tone(150, 0.25, 'sawtooth', 0.15, 55);
    },
    over() {
      tone(392, 0.18, 'triangle', 0.12);
      tone(311, 0.18, 'triangle', 0.12);
      tone(233, 0.3, 'triangle', 0.12);
    },
  };
}
