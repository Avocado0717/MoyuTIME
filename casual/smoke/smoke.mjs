import {
  BURNOUT_REVEAL_MS,
  MAX_CIGARETTES,
  RING_CHARGE_THRESHOLD,
  addCigarette,
  advance,
  beginInhale,
  endInhale,
  newRound,
  nextBurnoutMs,
  replaceCigarette,
} from './rules.mjs';
import { smokeRenderer } from './stage.mjs';
import { sfx } from '../../shared/3d/sfx.js';
import { createGameShell } from '../../shared/3d/game-shell.js';

const root = document.querySelector('.smoke-game');
const board = document.querySelector('#smoke-board');
const timeLabel = document.querySelector('#smoke-time');
const countPill = document.querySelector('#smoke-count-pill');
const countLabel = document.querySelector('#smoke-count');
const firstCue = document.querySelector('#smoke-first-cue');
const addButton = document.querySelector('#smoke-add-btn');
const replaceButton = document.querySelector('#smoke-replace-btn');
const chargeRing = document.querySelector('#smoke-charge');
const chargeArc = document.querySelector('#smoke-charge-arc');
const finalPuffsLabel = document.querySelector('#smoke-final-puffs');
const finalUnitLabel = document.querySelector('#smoke-final-unit');
const finalLitLabel = document.querySelector('#smoke-final-lit');
const finalMaxLabel = document.querySelector('#smoke-final-max');
const finalRingsWrap = document.querySelector('#smoke-final-rings-wrap');
const finalRingsLabel = document.querySelector('#smoke-final-rings');
const retryButton = document.querySelector('#game-retry-btn');
const resumeButton = document.querySelector('#game-resume-btn');

const isCoverMode = new URLSearchParams(window.location.search).has('cover');
const translate = siteLanguage.text;
const RING_CIRCUMFERENCE = 2 * Math.PI * 26;

/**
 * Zero-asset Web Audio procedural cigarette soundscape (respects shared sfx mute state).
 */
function createSmokeAudio() {
  let ctx = null;
  let noiseBuffer = null;
  let inhaleLoop = null;

  function ensureCtx() {
    if (sfx.isMuted()) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    if (!noiseBuffer) {
      const len = ctx.sampleRate * 2;
      noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
    }
    return ctx;
  }

  function stopInhale() {
    if (!inhaleLoop) return;
    const { gain, src, c } = inhaleLoop;
    inhaleLoop = null;
    try {
      const now = c.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setTargetAtTime(0.0001, now, 0.035);
      src.stop(now + 0.14);
    } catch {
      // Ignore already-stopped audio nodes.
    }
  }

  function startInhale() {
    stopInhale();
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    src.loop = true;

    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1150, now);
    filter.Q.setValueAtTime(1.4, now);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.12);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(now);

    inhaleLoop = { src, filter, gain, c };
  }

  function updateInhale(charge) {
    if (sfx.isMuted()) {
      stopInhale();
      return;
    }
    if (!inhaleLoop) return;
    const { filter, gain, c } = inhaleLoop;
    const now = c.currentTime;
    filter.frequency.setTargetAtTime(1150 + charge * 1550, now, 0.06);
    gain.gain.setTargetAtTime(0.042 + charge * 0.065, now, 0.06);
  }

  function playExhale(volume = 0.6, ring = false) {
    stopInhale();
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const dur = Math.min(1.05, 0.36 + volume * 0.28);

    const src = c.createBufferSource();
    src.buffer = noiseBuffer;

    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920 + volume * 280, now);
    filter.frequency.exponentialRampToValueAtTime(240, now + dur);

    const gain = c.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(Math.min(0.14, 0.06 + volume * 0.04), now + 0.07);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(c.destination);
    src.start(now);
    src.stop(now + dur + 0.04);

    if (ring) {
      const osc = c.createOscillator();
      const oGain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(390, now + 0.03);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.28);
      oGain.gain.setValueAtTime(0.001, now + 0.03);
      oGain.gain.linearRampToValueAtTime(0.048, now + 0.09);
      oGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
      osc.connect(oGain);
      oGain.connect(c.destination);
      osc.start(now + 0.03);
      osc.stop(now + 0.36);
    }
  }

  function playLighter() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    // Metallic flint click
    const click = c.createOscillator();
    const clickGain = c.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1650, now);
    click.frequency.exponentialRampToValueAtTime(420, now + 0.045);
    clickGain.gain.setValueAtTime(0.12, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    click.connect(clickGain);
    clickGain.connect(c.destination);
    click.start(now);
    click.stop(now + 0.06);

    // Quick soft flame whoosh
    const src = c.createBufferSource();
    src.buffer = noiseBuffer;
    const filt = c.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(700, now + 0.03);
    filt.frequency.exponentialRampToValueAtTime(320, now + 0.22);
    const fGain = c.createGain();
    fGain.gain.setValueAtTime(0.001, now + 0.03);
    fGain.gain.linearRampToValueAtTime(0.09, now + 0.065);
    fGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    src.connect(filt);
    filt.connect(fGain);
    fGain.connect(c.destination);
    src.start(now + 0.03);
    src.stop(now + 0.26);
  }

  function playAshDrop() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.045);
    gain.gain.setValueAtTime(0.032, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.05);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  function playBurnout() {
    stopInhale();
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const notes = [330, 261.63];
    notes.forEach((freq, idx) => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.14);
      gain.gain.setValueAtTime(0.001, now + idx * 0.14);
      gain.gain.linearRampToValueAtTime(0.06, now + idx * 0.14 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + idx * 0.14 + 0.34);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now + idx * 0.14);
      osc.stop(now + idx * 0.14 + 0.38);
    });
  }

  return {
    unlock: ensureCtx,
    startInhale,
    updateInhale,
    stopInhale,
    playExhale,
    playLighter,
    playAshDrop,
    playBurnout,
  };
}

const audio = createSmokeAudio();

let round = newRound();
let mode = 'loading';
let holdSource = null;
let pointerPos = null;
let hasPuffedOnce = false;
let frameId = 0;
let lastFrame = undefined;
let revealTimer = 0;
let shownSeconds = -1;
let shownCount = -1;

const renderer = smokeRenderer(board, { coverMode: isCoverMode });

if (isCoverMode) {
  round.cigarettes[0].remainingMs = 46_800;
  round.cigarettes[0].ashRatio = 0.095;
  round.heat = 0.72;
  root.dataset.cover = 'true';
  renderer.draw(round, 'ready');
}

function getShareUrl() {
  const { protocol, hostname, origin, pathname } = window.location;
  if (protocol === 'http:' && (hostname === '127.0.0.1' || hostname === 'localhost')) {
    return `https://moyutime.work${pathname}`;
  }
  return `${origin}${pathname}`;
}

function buildShareText(state) {
  const { puffs, totalLit, maxLit, rings } = state;
  const puffEn = puffs === 1 ? 'puff' : 'puffs';
  const ringZh = rings > 0 ? `、吐出 ${rings} 个烟圈` : '';
  const ringEn = rings > 0 ? ` and ${rings} smoke ${rings === 1 ? 'ring' : 'rings'}` : '';
  const ringJa = rings > 0 ? `（煙の輪${rings}個）` : '';
  const ringKo = rings > 0 ? ` (도넛 ${rings}개)` : '';

  if (puffs === 0) {
    return translate(
      `🚬 我在「摸鱼 TIME · 来一口」一口没吸，静静看它自己燃完 💨 顶级发呆摸鱼！`,
      `🚬 Didn't take a single puff — just watched it burn all the way down in Smoke Break on Break Time 💨`,
      `🚬「サボりTIME・一服しよ」で一口も吸わず燃え尽きるのを眺めた💨 虚無サボり極めた`,
      `🚬 [딴짓 TIME · 담탐] 한 모금도 안 빨고 다 타는 거 구경함💨 멍때리기 만렙`,
    );
  }
  if (maxLit >= 5) {
    return translate(
      `🚬 我在「摸鱼 TIME · 来一口」一口气同时点了 ${maxLit} 根，猛吸 ${puffs} 口${ringZh} 💨 来歇一小会儿？`,
      `🚬 Lit ${maxLit} cigarettes at once for ${puffs} ${puffEn}${ringEn} in Smoke Break on Break Time 💨 Need a breather?`,
      `🚬「サボりTIME・一服しよ」で一気に ${maxLit} 本同時点火、${puffs} 吸い${ringJa}💨 ヤバい休憩`,
      `🚬 [딴짓 TIME · 담탐] 한 번에 ${maxLit}개비 동시 점화, ${puffs}모금${ringKo}💨 폭주 담탐`,
    );
  }
  if (totalLit >= 2) {
    return translate(
      `🚬 我在「摸鱼 TIME · 来一口」连抽 ${totalLit} 根、吸了 ${puffs} 口${ringZh}，摸鱼充电完成 💨 你也来歇一小会儿？`,
      `🚬 Went through ${totalLit} cigarettes and ${puffs} ${puffEn}${ringEn} in Smoke Break on Break Time 💨 Take five?`,
      `🚬「サボりTIME・一服しよ」で ${totalLit} 本・${puffs} 吸い${ringJa}、充電完了💨 一服する？`,
      `🚬 [딴짓 TIME · 담탐] ${totalLit}개비 연타 ${puffs}모금${ringKo}, 충전 완료💨 잠깐 쉴래?`,
    );
  }
  return translate(
    `🚬 我在「摸鱼 TIME · 来一口」慢慢吸完 ${puffs} 口${ringZh}，歇了一小会儿 💨 忙里偷闲来一口？`,
    `🚬 Took ${puffs} slow ${puffEn}${ringEn} in Smoke Break on Break Time 💨 Need a minute?`,
    `🚬「サボりTIME・一服しよ」でまったり ${puffs} 吸い${ringJa}💨 ちょっと休憩しよ？`,
    `🚬 [딴짓 TIME · 담탐] 여유롭게 ${puffs}모금${ringKo}💨 잠깐 숨 돌릴래?`,
  );
}

const shell = createGameShell({
  root,
  sfx,
  autoStart: true,
  onStart: ({ auto = false } = {}) => startSession({ auto }),
  onPause: () => pauseSession(),
  onResume: () => resumeSession(),
  onRestart: () => startSession({ auto: false }),
  getSharePayload: () => ({
    title: translate(
      '来一口 · 摸鱼 TIME',
      'Smoke Break · Break Time',
      '一服しよ · サボりTIME',
      '담탐 · 딴짓 TIME',
    ),
    text: buildShareText(round),
    url: getShareUrl(),
    mode: 'x',
  }),
});

function setText(el, value) {
  if (!el) return;
  const text = String(value);
  if (el.textContent !== text) el.textContent = text;
}

function formatClock(ms) {
  const seconds = Math.ceil(Math.max(0, ms) / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

function syncHud() {
  const remain = nextBurnoutMs(round);
  const seconds = Math.ceil(remain / 1000);
  if (seconds !== shownSeconds) {
    shownSeconds = seconds;
    setText(timeLabel, formatClock(remain));
  }

  const count = round.cigarettes.length;
  if (count !== shownCount) {
    shownCount = count;
    if (countPill) countPill.hidden = count < 2;
    setText(countLabel, count);
    if (addButton) addButton.disabled = count >= MAX_CIGARETTES;
  }

  const isHolding = round.holding && mode === 'playing';
  root.dataset.holding = isHolding ? 'true' : 'false';
  root.dataset.low = mode === 'playing' && count > 0 && seconds <= 10 ? 'true' : 'false';

  if (firstCue) firstCue.hidden = hasPuffedOnce || isHolding;

  if (chargeRing && chargeArc) {
    if (isHolding) {
      chargeRing.hidden = false;
      const x = pointerPos ? pointerPos.x : window.innerWidth * 0.5;
      const y = pointerPos ? pointerPos.y : window.innerHeight * 0.62;
      chargeRing.style.left = `${x}px`;
      chargeRing.style.top = `${y}px`;
      const offset = RING_CIRCUMFERENCE * (1 - round.holdCharge);
      chargeArc.style.strokeDashoffset = offset.toFixed(1);
      chargeRing.dataset.ringReady = round.holdCharge >= RING_CHARGE_THRESHOLD ? 'true' : 'false';
    } else {
      chargeRing.hidden = true;
      chargeArc.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
      chargeRing.dataset.ringReady = 'false';
    }
  }
}

function syncResultCard() {
  setText(finalPuffsLabel, round.puffs);
  setText(finalUnitLabel, translate('口', round.puffs === 1 ? 'PUFF' : 'PUFFS', '吸い', '모금'));
  setText(finalLitLabel, round.totalLit);
  setText(finalMaxLabel, round.maxLit);
  if (finalRingsWrap && finalRingsLabel) {
    finalRingsWrap.hidden = round.rings <= 0;
    setText(finalRingsLabel, round.rings);
  }
}

function handleStartInhale(source, pos = null) {
  if (mode !== 'playing' || holdSource !== null) return false;
  if (!beginInhale(round)) return false;
  holdSource = source;
  pointerPos = pos;
  sfx.unlock();
  audio.unlock();
  audio.startInhale();
  syncHud();
  return true;
}

function handleEndInhale(source, exhale = true) {
  if (holdSource === null || (source !== null && holdSource !== source)) return;
  holdSource = null;
  pointerPos = null;
  const result = endInhale(round, { exhale });
  if (result?.exhaled) {
    hasPuffedOnce = true;
    audio.playExhale(result.volume, result.ring);
    renderer.fxExhale(result);
    for (const drop of result.ashDrops) {
      renderer.fxAshDrop(drop);
      audio.playAshDrop();
    }
  } else {
    audio.stopInhale();
  }
  syncHud();
}

function triggerBurnout() {
  mode = 'burnout';
  holdSource = null;
  pointerPos = null;
  cancelAnimationFrame(frameId);
  audio.playBurnout();
  syncHud();
  syncResultCard();
  renderer.draw(round, 'over');

  clearTimeout(revealTimer);
  revealTimer = setTimeout(() => {
    if (mode !== 'burnout') return;
    mode = 'over';
    shell.resetShareLabel();
    shell.setPhase('over');
    retryButton?.focus({ preventScroll: true });
  }, BURNOUT_REVEAL_MS);
}

function frame(timestamp) {
  if (mode !== 'playing') return;
  const dt = lastFrame === undefined ? 0 : Math.min((timestamp - lastFrame) / 1000, 0.05);
  lastFrame = timestamp;

  const events = advance(round, dt);

  if (round.holding) {
    audio.updateInhale(round.holdCharge);
  }

  for (const drop of events.ashDrops) {
    renderer.fxAshDrop(drop);
    audio.playAshDrop();
  }

  if (events.autoExhale?.exhaled) {
    hasPuffedOnce = true;
    holdSource = null;
    pointerPos = null;
    audio.playExhale(events.autoExhale.volume, events.autoExhale.ring);
    renderer.fxExhale(events.autoExhale);
  }

  if (events.burntOut) {
    triggerBurnout();
    return;
  }

  syncHud();
  renderer.draw(round, 'playing');
  frameId = requestAnimationFrame(frame);
}

function startSession({ auto = false } = {}) {
  clearTimeout(revealTimer);
  cancelAnimationFrame(frameId);
  audio.stopInhale();
  holdSource = null;
  pointerPos = null;
  shownSeconds = -1;
  shownCount = -1;

  round = newRound();
  mode = 'playing';
  lastFrame = undefined;

  renderer.resetHaze();
  renderer.draw(round, 'playing');
  shell.setPhase('playing');
  syncHud();

  if (!auto) {
    sfx.unlock();
    audio.unlock();
    audio.playLighter();
  }
  setTimeout(() => {
    if (round.cigarettes[0]) renderer.fxLighter(round.cigarettes[0].id);
  }, 30);

  frameId = requestAnimationFrame(frame);
}

function pauseSession() {
  if (mode !== 'playing') return;
  handleEndInhale(holdSource, false);
  mode = 'paused';
  cancelAnimationFrame(frameId);
  lastFrame = undefined;
  shell.setPhase('paused');
  renderer.draw(round, 'paused');
  resumeButton?.focus({ preventScroll: true });
}

function resumeSession() {
  if (mode !== 'paused') return;
  mode = 'playing';
  lastFrame = undefined;
  shell.setPhase('playing');
  syncHud();
  renderer.draw(round, 'playing');
  frameId = requestAnimationFrame(frame);
}

// Stage pointer hold-to-inhale (mobile & desktop)
board.addEventListener('pointerdown', (event) => {
  if (mode !== 'playing') return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  event.preventDefault();
  const started = handleStartInhale(event.pointerId, { x: event.clientX, y: event.clientY });
  if (started && board.setPointerCapture) {
    try {
      board.setPointerCapture(event.pointerId);
    } catch {
      // Ignore synthetic events without active pointer id.
    }
  }
});

board.addEventListener('pointermove', (event) => {
  if (holdSource === event.pointerId) {
    pointerPos = { x: event.clientX, y: event.clientY };
  }
});

board.addEventListener('pointerup', (event) => {
  handleEndInhale(event.pointerId, true);
});

board.addEventListener('pointercancel', (event) => {
  handleEndInhale(event.pointerId, false);
});

board.addEventListener('lostpointercapture', (event) => {
  handleEndInhale(event.pointerId, false);
});

for (const el of [board, addButton, replaceButton]) {
  el?.addEventListener('contextmenu', (event) => event.preventDefault());
}

// Bottom dock actions (+1 Light another / Fresh cigarette)
addButton?.addEventListener('click', (event) => {
  event.stopPropagation();
  if (mode !== 'playing') return;
  handleEndInhale(holdSource, false);
  const res = addCigarette(round);
  if (res.added && res.cigarette) {
    sfx.unlock();
    audio.unlock();
    audio.playLighter();
    syncHud();
    renderer.draw(round, 'playing');
    requestAnimationFrame(() => renderer.fxLighter(res.cigarette.id));
  }
});

replaceButton?.addEventListener('click', (event) => {
  event.stopPropagation();
  if (mode !== 'playing') return;
  handleEndInhale(holdSource, false);
  const res = replaceCigarette(round);
  if (res.replaced && res.cigarette) {
    sfx.unlock();
    audio.unlock();
    audio.playLighter();
    syncHud();
    renderer.draw(round, 'playing');
    requestAnimationFrame(() => renderer.fxLighter(res.cigarette.id));
  }
});

// Keyboard support (Space / Enter hold to inhale, Escape / P pause)
const INHALE_KEYS = new Set([' ', 'Enter']);

window.addEventListener('keydown', (event) => {
  if (event.code === 'Escape' || event.code === 'KeyP') {
    if (mode === 'playing') {
      event.preventDefault();
      pauseSession();
    } else if (mode === 'paused') {
      event.preventDefault();
      resumeSession();
    }
    return;
  }

  if (mode === 'playing' && INHALE_KEYS.has(event.key)) {
    const active = document.activeElement;
    if (active && (active.tagName === 'BUTTON' || active.tagName === 'A')) return;
    event.preventDefault();
    if (!event.repeat) {
      handleStartInhale(event.key, null);
    }
  }
});

window.addEventListener('keyup', (event) => {
  if (INHALE_KEYS.has(event.key)) {
    handleEndInhale(event.key, true);
  }
});

// Release active hold cleanly on blur or tab switch (GAME_RULES.md requirement)
window.addEventListener('blur', () => {
  handleEndInhale(holdSource, false);
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    handleEndInhale(holdSource, false);
    if (mode === 'playing') pauseSession();
  }
});

siteLanguage.onChange(() => {
  if (mode === 'over' || mode === 'burnout') syncResultCard();
});

// Boot stage into splash ready state
if (!isCoverMode) {
  renderer.draw(round, 'ready');
  syncHud();
  shell.markReady();
}
