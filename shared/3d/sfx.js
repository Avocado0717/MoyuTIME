/**
 * Zero-asset Web Audio API synthesizer for instant-loading casual toy SFX.
 */
export function createSfx() {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone({ type = 'sine', f1 = 440, f2 = 440, dur = 0.12, vol = 0.18, delay = 0 }) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    if (f2 !== f1) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(f2, 20), now + dur);
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  const presets = {
    tap() {
      tone({ type: 'triangle', f1: 520, f2: 260, dur: 0.065, vol: 0.18 });
    },
    pop() {
      tone({ type: 'sine', f1: 280, f2: 740, dur: 0.09, vol: 0.2 });
    },
    boing() {
      tone({ type: 'sine', f1: 180, f2: 520, dur: 0.16, vol: 0.22 });
      tone({ type: 'triangle', f1: 420, f2: 240, dur: 0.18, vol: 0.14, delay: 0.08 });
    },
    spin() {
      tone({ type: 'sine', f1: 320, f2: 880, dur: 0.14, vol: 0.14 });
    },
    alert() {
      tone({ type: 'sawtooth', f1: 580, f2: 520, dur: 0.11, vol: 0.15 });
      tone({ type: 'sawtooth', f1: 780, f2: 700, dur: 0.18, vol: 0.15, delay: 0.12 });
    },
    win() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((f, i) => {
        tone({ type: 'triangle', f1: f, f2: f * 1.01, dur: 0.16, vol: 0.17, delay: i * 0.075 });
      });
    },
    fail() {
      tone({ type: 'sawtooth', f1: 330, f2: 260, dur: 0.16, vol: 0.14 });
      tone({ type: 'sawtooth', f1: 250, f2: 140, dur: 0.28, vol: 0.15, delay: 0.16 });
    },
  };

  return {
    unlock: ensureContext,
    play(name) {
      const fn = presets[name];
      if (fn) fn();
    },
    setMuted(value) {
      muted = Boolean(value);
    },
    isMuted() {
      return muted;
    },
  };
}

export const sfx = createSfx();
