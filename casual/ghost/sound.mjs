import { sfx } from '../../shared/3d/sfx.js';

/**
 * Custom Web Audio synthesizer for Ghost Draw:
 * - Tactile playing-card foley (slide, snap, riffle shuffle, whisper hover)
 * - Authentic sfxr.me-inspired retro 8-bit synthesis (square/saw/stepped-noise,
 *   pitch slides, sustain punch, vibrato, coin jump, explosion crunch, arcade fanfare)
 * Respects shared `sfx.isMuted()` so the shell mute button controls everything.
 */
let ctx = null;
let noiseBuf = null;
let retroNoiseBuf = null;

function ensureContext() {
  if (sfx.isMuted()) return null;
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

function getNoiseBuffer(c, stepped = false) {
  if (stepped && retroNoiseBuf && retroNoiseBuf.sampleRate === c.sampleRate) return retroNoiseBuf;
  if (!stepped && noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const len = Math.floor(c.sampleRate * 0.6);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  if (stepped) {
    // Low-sample-rate LFSR-like stepped noise for authentic sfxr explosion/hit crunch
    let hold = 0;
    const step = Math.max(1, Math.floor(c.sampleRate / 6800));
    for (let i = 0; i < len; i++) {
      if (i % step === 0) hold = Math.random() * 2 - 1;
      data[i] = hold;
    }
    retroNoiseBuf = buf;
  } else {
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    noiseBuf = buf;
  }
  return buf;
}

/**
 * sfxr-style oscillator voice with pitch slide, sustain punch, and optional vibrato.
 */
function sfxrTone(c, {
  type = 'square',
  f1 = 440,
  f2 = f1,
  dur = 0.14,
  vol = 0.16,
  delay = 0,
  attack = 0.004,
  punch = 0.35,
  vibratoHz = 0,
  vibratoDepth = 0,
  lpFreq = 0,
}) {
  const now = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(24, f1), now);
  if (f2 !== f1) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, f2), now + dur);
  }

  if (vibratoHz > 0 && vibratoDepth > 0) {
    const lfo = c.createOscillator();
    const lfoGain = c.createGain();
    lfo.frequency.setValueAtTime(vibratoHz, now);
    lfoGain.gain.setValueAtTime(vibratoDepth, now);
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfo.start(now);
    lfo.stop(now + dur + 0.03);
  }

  // sfxr-style attack -> sustain punch -> decay envelope
  const peak = vol * (1 + punch);
  gain.gain.setValueAtTime(0.0008, now);
  gain.gain.linearRampToValueAtTime(peak, now + attack);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.001, vol * 0.72), now + Math.min(dur * 0.35, attack + 0.04));
  gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

  if (lpFreq > 0) {
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lpFreq, now);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }
  gain.connect(c.destination);
  osc.start(now);
  osc.stop(now + dur + 0.025);
}

/**
 * Filtered noise burst for crisp playing-card foley or sfxr retro explosion/crunch.
 */
function noiseBurst(c, {
  dur = 0.09,
  vol = 0.2,
  delay = 0,
  filterType = 'bandpass',
  f1 = 1800,
  f2 = f1,
  q = 1.6,
  attack = 0.008,
  stepped = false,
}) {
  const now = c.currentTime + delay;
  const src = c.createBufferSource();
  src.buffer = getNoiseBuffer(c, stepped);
  const filter = c.createBiquadFilter();
  filter.type = filterType;
  filter.Q.setValueAtTime(q, now);
  filter.frequency.setValueAtTime(Math.max(40, f1), now);
  if (f2 !== f1) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, f2), now + dur);
  }

  const gain = c.createGain();
  gain.gain.setValueAtTime(0.0008, now);
  gain.gain.linearRampToValueAtTime(vol, now + attack);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(c.destination);
  src.start(now, Math.random() * 0.12);
  src.stop(now + dur + 0.02);
}

export const ghostAudio = {
  unlock() {
    sfx.unlock();
    ensureContext();
  },

  /** Crisp playing-card draw: linen-stock friction slide + sharp card snap */
  draw() {
    const c = ensureContext();
    if (!c) return;
    // Soft paper slide out of the opponent's grip
    noiseBurst(c, { dur: 0.125, vol: 0.22, f1: 1150, f2: 3300, q: 1.35, attack: 0.014 });
    // Crisp card-edge snap as it clears the fan
    noiseBurst(c, { dur: 0.036, vol: 0.24, delay: 0.048, filterType: 'highpass', f1: 2400, f2: 1400, q: 0.9, attack: 0.002 });
    // Subtle crisp paper flick body
    sfxrTone(c, { type: 'triangle', f1: 310, f2: 145, dur: 0.038, vol: 0.075, delay: 0.046, punch: 0.2 });
  },

  /** Quick playing-card riffle / fan shuffle (3 staggered paper flicks) */
  shuffle() {
    const c = ensureContext();
    if (!c) return;
    const flicks = [
      { delay: 0, f1: 1500, f2: 2600, vol: 0.16 },
      { delay: 0.058, f1: 1950, f2: 3100, vol: 0.18 },
      { delay: 0.112, f1: 1650, f2: 2450, vol: 0.15 },
    ];
    for (const f of flicks) {
      noiseBurst(c, { dur: 0.052, vol: f.vol, delay: f.delay, f1: f.f1, f2: f.f2, q: 1.8, attack: 0.004 });
      sfxrTone(c, { type: 'triangle', f1: 260, f2: 120, dur: 0.025, vol: 0.045, delay: f.delay, punch: 0.15 });
    }
  },

  /** Whisper-soft card-edge brush when hovering over an opponent's card */
  hover() {
    const c = ensureContext();
    if (!c) return;
    noiseBurst(c, { dur: 0.038, vol: 0.045, f1: 2400, f2: 3200, q: 2.2, attack: 0.005 });
  },

  /** Cheeky sfxr-style mischievous sting when revealing the Evil Avocado Joker */
  joker() {
    const c = ensureContext();
    if (!c) return;
    // Playful retro "uh-oh!" jump-dip with wobbly vibrato
    sfxrTone(c, { type: 'square', f1: 420, f2: 560, dur: 0.075, vol: 0.10, delay: 0.06, punch: 0.3, lpFreq: 2600 });
    sfxrTone(c, { type: 'square', f1: 370, f2: 235, dur: 0.18, vol: 0.11, delay: 0.135, punch: 0.25, vibratoHz: 18, vibratoDepth: 14, lpFreq: 2200 });
  },

  /** sfxr.me-inspired Victory: retro Coin sparkle + upbeat 8-bit Powerup Fanfare */
  win() {
    const c = ensureContext();
    if (!c) return;
    // 1. Classic sfxr Coin two-tone jump (B5 -> E6)
    sfxrTone(c, { type: 'square', f1: 987.77, f2: 987.77, dur: 0.065, vol: 0.11, delay: 0, punch: 0.4, lpFreq: 4200 });
    sfxrTone(c, { type: 'square', f1: 1318.51, f2: 1318.51, dur: 0.16, vol: 0.12, delay: 0.062, punch: 0.35, lpFreq: 4600 });

    // 2. Retro arcade victory arpeggio (C5 -> E5 -> G5 -> C6 -> E6)
    const fanfare = [
      { f: 523.25, delay: 0.17, dur: 0.095 },
      { f: 659.25, delay: 0.245, dur: 0.095 },
      { f: 783.99, delay: 0.32, dur: 0.095 },
      { f: 1046.50, delay: 0.395, dur: 0.12 },
      { f: 1318.51, delay: 0.485, dur: 0.34 },
    ];
    for (const n of fanfare) {
      sfxrTone(c, {
        type: 'square',
        f1: n.f,
        f2: n.f * 1.006,
        dur: n.dur,
        vol: 0.105,
        delay: n.delay,
        punch: 0.35,
        vibratoHz: n.dur > 0.2 ? 9 : 0,
        vibratoDepth: n.dur > 0.2 ? 7 : 0,
        lpFreq: 3800,
      });
    }
    // Warm bass root note under final chord
    sfxrTone(c, { type: 'triangle', f1: 261.63, f2: 261.63, dur: 0.36, vol: 0.15, delay: 0.485, punch: 0.2 });
  },

  /** sfxr.me-inspired Defeat: retro Explosion/Hit crunch + comical descending Game Over slide */
  fail() {
    const c = ensureContext();
    if (!c) return;
    // 1. Classic sfxr stepped-noise hit / mini-explosion crunch
    noiseBurst(c, { dur: 0.19, vol: 0.22, delay: 0, filterType: 'lowpass', f1: 1100, f2: 160, q: 1.4, attack: 0.003, stepped: true });
    sfxrTone(c, { type: 'sawtooth', f1: 170, f2: 52, dur: 0.16, vol: 0.14, delay: 0, punch: 0.4, lpFreq: 900 });

    // 2. Comical retro descending "wah-wah-waaaah" game-over notes with wobbly vibrato
    const notes = [
      { f1: 392.00, f2: 382.00, delay: 0.14, dur: 0.15 },
      { f1: 369.99, f2: 360.00, delay: 0.30, dur: 0.15 },
      { f1: 349.23, f2: 338.00, delay: 0.46, dur: 0.16 },
      { f1: 329.63, f2: 220.00, delay: 0.63, dur: 0.46, vib: true },
    ];
    for (const n of notes) {
      sfxrTone(c, {
        type: 'sawtooth',
        f1: n.f1,
        f2: n.f2,
        dur: n.dur,
        vol: 0.105,
        delay: n.delay,
        punch: 0.25,
        vibratoHz: n.vib ? 7.5 : 0,
        vibratoDepth: n.vib ? 9 : 0,
        lpFreq: 1850,
      });
    }
  },

  /** Crisp retro sfxr UI blip for upload / crop / reset buttons */
  ui() {
    const c = ensureContext();
    if (!c) return;
    sfxrTone(c, { type: 'square', f1: 620, f2: 880, dur: 0.055, vol: 0.085, punch: 0.3, lpFreq: 3200 });
  },
};
