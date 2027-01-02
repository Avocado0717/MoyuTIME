/**
 * casual/tetris/sfx.mjs
 * Plays pre-rendered sfxr.me 8-bit PCM clips (casual/tetris/clips.mjs) AND
 * an upbeat original 8-bit retro chiptune BGM loop via Web Audio API.
 * Compatible with shared/3d/game-shell.js mute controls.
 */
import { clips, rate } from './clips.mjs';

// Catchy original 8-bit arcade minor-key melody (MIDI note numbers, 0 = rest)
const MELODY = [
  76, 0, 71, 72, 74, 0, 72, 71,
  69, 0, 69, 72, 76, 0, 74, 72,
  71, 0, 72, 74, 76, 0, 72, 0,
  69, 0, 69, 0, 0, 0, 0, 0,
  74, 0, 77, 81, 79, 0, 77, 76,
  72, 0, 76, 74, 72, 0, 71, 71,
  72, 0, 74, 0, 76, 0, 72, 0,
  69, 0, 69, 0, 0, 0, 0, 0,
];

const BASS = [
  52, 64, 52, 64, 55, 67, 55, 67,
  57, 69, 57, 69, 57, 69, 55, 67,
  52, 64, 52, 64, 57, 69, 57, 69,
  57, 69, 55, 67, 52, 64, 47, 59,
  50, 62, 50, 62, 53, 65, 53, 65,
  48, 60, 48, 60, 52, 64, 52, 64,
  57, 69, 55, 67, 52, 64, 48, 60,
  57, 69, 57, 69, 57, 0, 52, 0,
];

function midiToHz(midi) {
  return 440 * (2 ** ((midi - 69) / 12));
}

export function createRetroSfx() {
  let ctx = null;
  let sfxGain = null;
  let bgmGain = null;
  let muted = false;
  let bgmWanted = false;
  let bgmTimer = 0;
  let bgmStep = 0;
  let bgmTempo = 138; // BPM (ramps up slightly in late phases)

  const buffers = new Map();
  const playing = new Set();

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
      sfxGain = ctx.createGain();
      sfxGain.gain.value = 2.2; // crisp & punchy on laptop/phone speakers
      sfxGain.connect(ctx.destination);

      bgmGain = ctx.createGain();
      bgmGain.gain.value = muted ? 0 : 0.62;
      bgmGain.connect(ctx.destination);
    }
    return ctx;
  }

  function unlock() {
    if (muted) return null;
    const c = ensureContext();
    if (!c) return null;
    if (c.state === 'suspended') {
      c.resume().then(() => {
        if (bgmWanted && !muted && !bgmTimer) startBgmLoop();
      }).catch(() => {});
    } else if (bgmWanted && !muted && !bgmTimer) {
      startBgmLoop();
    }
    return c;
  }

  function scheduleBgmNote(c, type, freq, dur, vol, startTime) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);
    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(vol, startTime + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + dur);
    osc.connect(gain);
    gain.connect(bgmGain);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.015);
  }

  function tickBgm() {
    if (!bgmWanted || muted || !ctx || ctx.state !== 'running') {
      bgmTimer = 0;
      return;
    }
    const stepDur = 60 / bgmTempo / 2; // eighth-note step
    const now = ctx.currentTime + 0.015;
    const idx = bgmStep % MELODY.length;

    const lead = MELODY[idx];
    if (lead > 0) {
      scheduleBgmNote(ctx, 'square', midiToHz(lead), stepDur * 0.82, 0.36, now);
    }
    const bass = BASS[idx];
    if (bass > 0) {
      scheduleBgmNote(ctx, 'triangle', midiToHz(bass), stepDur * 0.78, 0.44, now);
    }
    // Light chiptune hi-hat pulse on off-beats
    if (idx % 2 === 1) {
      scheduleBgmNote(ctx, 'square', 2200, 0.022, 0.07, now);
    }

    bgmStep = (bgmStep + 1) % MELODY.length;
    bgmTimer = setTimeout(tickBgm, Math.round(stepDur * 1000));
  }

  function startBgmLoop() {
    if (bgmTimer || muted || !bgmWanted) return;
    if (!ctx || ctx.state !== 'running') return;
    tickBgm();
  }

  function startBgm({ fromGesture = false } = {}) {
    bgmWanted = true;
    if (muted) return;
    // Avoid creating AudioContext before a real user gesture (fixes WebKit/WebView silent lock)
    if (!fromGesture && (!ctx || ctx.state !== 'running')) return;
    const c = unlock();
    if (c && c.state === 'running' && !bgmTimer) {
      startBgmLoop();
    }
  }

  function stopBgm() {
    bgmWanted = false;
    if (bgmTimer) {
      clearTimeout(bgmTimer);
      bgmTimer = 0;
    }
  }

  function setBgmTempo(bpm) {
    bgmTempo = Math.max(120, Math.min(182, bpm));
  }

  function stop() {
    for (const source of playing) {
      try {
        source.stop();
      } catch {
        // ignore already-stopped sources
      }
    }
    playing.clear();
  }

  function triggerClip(c, name, speed) {
    if (!buffers.has(name)) {
      const pcm = atob(clips[name]);
      const buffer = c.createBuffer(1, pcm.length, rate);
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < pcm.length; i += 1) {
        samples[i] = (pcm.charCodeAt(i) - 128) / 128;
      }
      buffers.set(name, buffer);
    }
    const source = c.createBufferSource();
    source.buffer = buffers.get(name);
    source.playbackRate.value = speed;
    source.connect(sfxGain || c.destination);
    playing.add(source);
    source.onended = () => playing.delete(source);
    source.start();
  }

  function play(name, speed = 1) {
    if (muted) return;
    if (!Object.hasOwn(clips, name)) return;
    if (!ctx) return; // wait until first real user gesture creates AudioContext
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => {
        if (!muted) triggerClip(ctx, name, speed);
        if (bgmWanted && !muted && !bgmTimer) startBgmLoop();
      }).catch(() => {});
      return;
    }
    triggerClip(ctx, name, speed);
  }

  function playGameOver() {
    if (muted || !ctx) return;
    const trigger = (c) => {
      const t0 = c.currentTime + 0.14;
      const leadNotes = [
        [76, 0.0, 0.19],
        [75, 0.2, 0.19],
        [74, 0.4, 0.19],
        [73, 0.6, 0.56],
      ];
      const bassNotes = [
        [57, 0.0, 0.19],
        [56, 0.2, 0.19],
        [55, 0.4, 0.19],
        [52, 0.6, 0.56],
      ];
      for (let i = 0; i < leadNotes.length; i += 1) {
        const [midi, off, dur] = leadNotes[i];
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'square';
        const f0 = midiToHz(midi);
        osc.frequency.setValueAtTime(f0, t0 + off);
        if (i === leadNotes.length - 1) {
          // Comical retro pitch-bend droop on the final "waaaah"
          osc.frequency.exponentialRampToValueAtTime(midiToHz(midi - 2.2), t0 + off + dur);
        }
        gain.gain.setValueAtTime(0.001, t0 + off);
        gain.gain.linearRampToValueAtTime(0.46, t0 + off + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + off + dur);
        osc.connect(gain);
        gain.connect(bgmGain || c.destination);
        osc.start(t0 + off);
        osc.stop(t0 + off + dur + 0.02);
      }
      for (let i = 0; i < bassNotes.length; i += 1) {
        const [midi, off, dur] = bassNotes[i];
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(midiToHz(midi), t0 + off);
        if (i === bassNotes.length - 1) {
          osc.frequency.exponentialRampToValueAtTime(midiToHz(midi - 2), t0 + off + dur);
        }
        gain.gain.setValueAtTime(0.001, t0 + off);
        gain.gain.linearRampToValueAtTime(0.52, t0 + off + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.001, t0 + off + dur);
        osc.connect(gain);
        gain.connect(bgmGain || c.destination);
        osc.start(t0 + off);
        osc.stop(t0 + off + dur + 0.02);
      }
    };
    if (ctx.state === 'suspended') {
      ctx.resume().then(() => { if (!muted) trigger(ctx); }).catch(() => {});
    } else {
      trigger(ctx);
    }
  }

  return {
    unlock,
    play,
    playGameOver,
    stop,
    startBgm,
    stopBgm,
    setBgmTempo,
    setMuted(value) {
      muted = Boolean(value);
      if (bgmGain && ctx) {
        bgmGain.gain.setTargetAtTime(muted ? 0 : 0.62, ctx.currentTime, 0.02);
      }
      if (muted) {
        stop();
        if (bgmTimer) {
          clearTimeout(bgmTimer);
          bgmTimer = 0;
        }
      } else if (bgmWanted) {
        unlock();
      }
    },
    isMuted() {
      return muted;
    },
  };
}

export const retroSfx = createRetroSfx();
