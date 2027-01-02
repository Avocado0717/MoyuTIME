/**
 * casual/tetris/tetris.mjs
 * Main runtime controller for Block & Run! (块跑).
 */
import { advance, newRound, score } from './rules.mjs';
import { boardRenderer } from './board.mjs';
import { retroSfx } from './sfx.mjs';
import { createGameShell } from '../../shared/3d/game-shell.js';

const root = document.querySelector('.tetris-game');
const stage = document.querySelector('#tetris-board');
const scoreLabel = document.querySelector('#tetris-score');
const bestLabel = document.querySelector('#tetris-best');
const finalScoreLabel = document.querySelector('#tetris-final-score');
const finalBestLabel = document.querySelector('#tetris-final-best');
const finalDodgesLabel = document.querySelector('#tetris-final-dodges');
const finalStarsLabel = document.querySelector('#tetris-final-stars');
const recordBadge = document.querySelector('#tetris-record-badge');
const retryButton = document.querySelector('#game-retry-btn');
const resumeButton = document.querySelector('#game-resume-btn');

// Retro handheld mobile buttons (Left | Jump | Right)
const btnLeft = document.querySelector('#tetris-btn-left');
const btnRight = document.querySelector('#tetris-btn-right');
const btnJump = document.querySelector('#tetris-btn-jump');

const translate = siteLanguage.text;
const leaderboard = createGameLeaderboard({
  gameId: 'tetris',
  scoreUnit: value => translate(' 分', value === 1 ? ' pt' : ' pts', ' 点', '점'),
});

const bestKey = 'moyu-tetris-best';
const SQUISH_REVEAL_MS = 1450;

let round = newRound();
let mode = 'loading';
let frameId = 0;
let lastFrame = 0;
let resultTimer = 0;
let best = 0;
let record = false;

// Input state (keyboard + multi-touch safe)
const keys = new Set();
let leftPointerId = null;
let rightPointerId = null;
let leftHeldTouch = false;
let rightHeldTouch = false;
let jumpPointerId = null;
let jumpHeldTouch = false;
let jumpQueued = false;

try {
  const saved = Number(localStorage.getItem(bestKey));
  if (Number.isSafeInteger(saved) && saved > 0) best = saved;
} catch {
  // Ignore storage errors in private browsing
}

const renderer = boardRenderer(stage);

function getShareUrl() {
  const { protocol, hostname, origin, pathname } = window.location;
  if (protocol === 'http:' && (hostname === '127.0.0.1' || hostname === 'localhost')) {
    return `https://moyutime.work${pathname}`;
  }
  return `${origin}${pathname}`;
}

function buildShareText(pts, dodges, stars, rank, isRecord) {
  const extraZh = dodges > 0 ? `（贴脸闪避 ${dodges} 次 · ★${stars}）` : (stars > 0 ? `（收集 ★${stars}）` : '');
  const extraEn = dodges > 0 ? ` (${dodges} close calls, ★${stars})` : (stars > 0 ? ` (★${stars})` : '');
  const extraJa = dodges > 0 ? `（ギリ回避${dodges}回・★${stars}）` : (stars > 0 ? `（★${stars}）` : '');
  const extraKo = dodges > 0 ? ` (아슬회피 ${dodges}회 · ★${stars})` : (stars > 0 ? ` (★${stars})` : '');

  if (rank === 1 && pts > 0) {
    return translate(
      `🥑 我在「摸鱼 TIME · 块跑」拿了 ${pts} 分${extraZh}，冲上在线总榜第 1 名！👑 你能在俄罗斯方块底下活多久？`,
      `🥑 I scored ${pts}${extraEn} in Block & Run! on Break Time — #1 on the leaderboard! 👑 How long can you survive inside Tetris?`,
      `🥑「サボりTIME・ブロック逃げ！」で ${pts} 点${extraJa}、世界1位！👑 テトリスの中で何秒生き残れる？`,
      `🥑 [딴짓 TIME · 블록 런!] ${pts}점${extraKo}으로 1위 달성! 👑 테트리스 안에서 얼마나 버틸 수 있어?`,
    );
  }
  if ((rank === 2 || rank === 3) && pts > 0) {
    return translate(
      `🥑 我在「摸鱼 TIME · 块跑」拿了 ${pts} 分${extraZh}，冲进在线总榜第 ${rank} 名！🔥 敢来挑战吗？`,
      `🥑 I scored ${pts}${extraEn} in Block & Run! on Break Time — #${rank} on the leaderboard! 🔥 Think you can beat it?`,
      `🥑「サボりTIME・ブロック逃げ！」で ${pts} 点${extraJa}、世界${rank}位！🔥 挑戦求む！`,
      `🥑 [딴짓 TIME · 블록 런!] ${pts}점${extraKo}으로 글로벌 ${rank}위! 🔥 도전해봐!`,
    );
  }
  if (isRecord && pts > 0) {
    return translate(
      `🥑 我在「摸鱼 TIME · 块跑」刷出新纪录 ${pts} 分${extraZh}！被压成牛油果酱前能躲多少个方块？`,
      `🥑 New personal best: ${pts}${extraEn} in Block & Run! on Break Time! Try not to get squished into guacamole inside Tetris!`,
      `🥑「サボりTIME・ブロック逃げ！」自己ベスト ${pts} 点${extraJa}！潰される前に逃げ切れ！`,
      `🥑 [딴짓 TIME · 블록 런!] 신기록 ${pts}점${extraKo}! 납작해지기 전에 살아남아라!`,
    );
  }
  return translate(
    `🥑 我在「摸鱼 TIME · 块跑」拿了 ${pts} 分${extraZh}！这回你是俄罗斯方块底下的小牛油果，来试试能撑多久？`,
    `🥑 I scored ${pts}${extraEn} in Block & Run! on Break Time! You’re a pixel avocado trapped inside Tetris — how long can you last?`,
    `🥑「サボりTIME・ブロック逃げ！」で ${pts} 点${extraJa}！アボカドになって落ちてくるブロックから逃げ切れ！`,
    `🥑 [딴짓 TIME · 블록 런!] ${pts}점${extraKo}! 아보카도가 되어 떨어지는 블록 사이에서 얼마나 버틸 수 있을까?`,
  );
}

const shell = createGameShell({
  root,
  sfx: retroSfx,
  autoStart: true,
  onStart: ({ auto = false } = {}) => play(false, { auto }),
  onPause: () => pause(true),
  onResume: () => play(false),
  onRestart: () => play(true),
  getSharePayload: () => {
    const pts = score(round);
    const rank = leaderboard.getRank(pts);
    return {
      title: translate(
        '块跑 · 摸鱼 TIME',
        'Block & Run! · Break Time',
        'ブロック逃げ！ · サボりTIME',
        '블록 런! · 딴짓 TIME',
      ),
      text: buildShareText(pts, round.dodges, round.stars, rank, record),
      url: getShareUrl(),
      mode: 'x',
    };
  },
});

function setText(el, val) {
  if (!el) return;
  const s = String(val);
  if (el.textContent !== s) el.textContent = s;
}

function clearControls() {
  keys.clear();
  leftPointerId = null;
  rightPointerId = null;
  leftHeldTouch = false;
  rightHeldTouch = false;
  jumpPointerId = null;
  jumpHeldTouch = false;
  jumpQueued = false;
  btnLeft?.classList.remove('is-pressed');
  btnRight?.classList.remove('is-pressed');
  btnJump?.classList.remove('is-pressed');
}

function syncPadVisuals() {
  const leftActive = leftHeldTouch || keys.has('ArrowLeft') || keys.has('KeyA');
  const rightActive = rightHeldTouch || keys.has('ArrowRight') || keys.has('KeyD');
  const jumpActive = jumpHeldTouch || keys.has('ArrowUp') || keys.has('KeyW') || keys.has('Space');
  btnLeft?.classList.toggle('is-pressed', leftActive);
  btnRight?.classList.toggle('is-pressed', rightActive);
  btnJump?.classList.toggle('is-pressed', jumpActive);
}

function updateHud() {
  const pts = score(round);
  if (pts > best) {
    best = pts;
    record = true;
    try {
      localStorage.setItem(bestKey, String(best));
    } catch {
      // ignore
    }
  }
  setText(scoreLabel, String(pts).padStart(3, '0'));
  setText(bestLabel, String(best).padStart(3, '0'));

  let alertState = '';
  if (mode === 'playing') {
    if (round.activePiece && (round.activePiece.telegraphTimer > 0 || round.activePiece.hardDropping)) {
      alertState = 'danger';
    } else if (round.elapsed - round.bonusAt < 0.9) {
      alertState = 'bonus';
    }
  }
  if (mode === 'playing') {
    retroSfx.setBgmTempo(138 + Math.min(34, Math.floor(round.elapsed * 0.55)));
  }
  if (root.dataset.alert !== alertState) root.dataset.alert = alertState;
}

function playEventSfx(events) {
  for (const ev of events) {
    switch (ev.type) {
      case 'jump':
        retroSfx.play('jump');
        break;
      case 'wallJump':
        retroSfx.play('wallJump');
        break;
      case 'rotate':
        retroSfx.play('rotate');
        break;
      case 'hardDropWarn':
        retroSfx.play('hardDropWarn');
        break;
      case 'land':
        retroSfx.play(ev.hard ? 'slam' : 'land');
        break;
      case 'closeCall':
        retroSfx.play('closeCall');
        break;
      case 'star':
        retroSfx.play('star');
        break;
      case 'lineClearStart':
        retroSfx.play('lineClear');
        break;
      case 'brickBreak':
        retroSfx.play('land', 1.45);
        break;
      case 'floorSinkWarn':
        retroSfx.play('hardDropWarn', 0.58);
        break;
      case 'floorSink':
        retroSfx.play('floorSink');
        break;
      case 'die':
        retroSfx.play('squish');
        retroSfx.playGameOver();
        break;
      default:
        break;
    }
  }
}

function showResult() {
  mode = 'over';
  shell.setPhase('over');
  const pts = score(round);
  setText(finalScoreLabel, pts);
  setText(finalBestLabel, best);
  setText(finalDodgesLabel, round.dodges);
  setText(finalStarsLabel, round.stars);
  if (recordBadge) recordBadge.hidden = !(record && pts > 0);
  leaderboard.submit(pts);
  retryButton?.focus({ preventScroll: true });
}

function tick(now) {
  frameId = requestAnimationFrame(tick);
  const dt = lastFrame ? Math.min(0.05, (now - lastFrame) / 1000) : 0.016;
  lastFrame = now;

  if (mode === 'playing') {
    const left = leftHeldTouch || keys.has('ArrowLeft') || keys.has('KeyA');
    const right = rightHeldTouch || keys.has('ArrowRight') || keys.has('KeyD');
    const jumpHeld = jumpHeldTouch || keys.has('ArrowUp') || keys.has('KeyW') || keys.has('Space');
    const jumpPressed = jumpQueued;
    jumpQueued = false;

    advance(round, dt, { left, right, jumpPressed, jumpHeld });
    if (round.events.length > 0) {
      renderer.handleEvents(round.events);
      playEventSfx(round.events);
    }

    updateHud();

    if (!round.alive) {
      mode = 'dying';
      retroSfx.stopBgm();
      clearControls();
      clearTimeout(resultTimer);
      resultTimer = setTimeout(showResult, SQUISH_REVEAL_MS);
    }
  }

  renderer.draw(round, dt);
}

function play(reset = false, { auto = false } = {}) {
  clearTimeout(resultTimer);
  if (!auto) retroSfx.unlock();
  if (reset || !round.alive) {
    round = newRound();
    record = false;
    renderer.resetEffects();
    clearControls();
  }
  mode = 'playing';
  shell.setPhase('playing');
  lastFrame = performance.now();
  retroSfx.startBgm({ fromGesture: !auto });
  updateHud();
  if (!auto) retroSfx.play('tap');
}

function pause(showOverlay = true) {
  if (mode !== 'playing') return;
  mode = 'paused';
  retroSfx.stopBgm();
  clearControls();
  if (showOverlay) {
    shell.setPhase('paused');
    resumeButton?.focus({ preventScroll: true });
  }
}

// Keyboard controls
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (mode === 'playing') pause(true);
    else if (mode === 'paused') play(false);
    return;
  }
  if (mode === 'over' && (e.code === 'Enter' || e.code === 'Space')) {
    e.preventDefault();
    play(true);
    return;
  }
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'KeyA', 'KeyD', 'KeyW'].includes(e.code)) {
    e.preventDefault();
    retroSfx.unlock();
    const isJump = e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space';
    if (isJump && !keys.has(e.code)) {
      jumpQueued = true;
    }
    keys.add(e.code);
    syncPadVisuals();
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  syncPadVisuals();
});

// Independent Left / Right touch buttons (multi-touch safe with centered Jump)
btnLeft?.addEventListener('pointerdown', (e) => {
  if (mode !== 'playing') return;
  e.preventDefault();
  retroSfx.unlock();
  leftPointerId = e.pointerId;
  btnLeft.setPointerCapture?.(e.pointerId);
  leftHeldTouch = true;
  syncPadVisuals();
});

function releaseLeft(e) {
  if (leftPointerId === null) return;
  if (e && e.pointerId !== undefined && e.pointerId !== leftPointerId) return;
  leftPointerId = null;
  leftHeldTouch = false;
  syncPadVisuals();
}

btnLeft?.addEventListener('pointerup', releaseLeft);
btnLeft?.addEventListener('pointercancel', releaseLeft);
btnLeft?.addEventListener('lostpointercapture', releaseLeft);

btnRight?.addEventListener('pointerdown', (e) => {
  if (mode !== 'playing') return;
  e.preventDefault();
  retroSfx.unlock();
  rightPointerId = e.pointerId;
  btnRight.setPointerCapture?.(e.pointerId);
  rightHeldTouch = true;
  syncPadVisuals();
});

function releaseRight(e) {
  if (rightPointerId === null) return;
  if (e && e.pointerId !== undefined && e.pointerId !== rightPointerId) return;
  rightPointerId = null;
  rightHeldTouch = false;
  syncPadVisuals();
}

btnRight?.addEventListener('pointerup', releaseRight);
btnRight?.addEventListener('pointercancel', releaseRight);
btnRight?.addEventListener('lostpointercapture', releaseRight);

// Jump button touch controls
btnJump?.addEventListener('pointerdown', (e) => {
  if (mode !== 'playing') return;
  e.preventDefault();
  retroSfx.unlock();
  jumpPointerId = e.pointerId;
  btnJump.setPointerCapture?.(e.pointerId);
  jumpHeldTouch = true;
  jumpQueued = true;
  syncPadVisuals();
});

function releaseJump(e) {
  if (jumpPointerId === null) return;
  if (e && e.pointerId !== undefined && e.pointerId !== jumpPointerId) return;
  jumpPointerId = null;
  jumpHeldTouch = false;
  syncPadVisuals();
}

btnJump?.addEventListener('pointerup', releaseJump);
btnJump?.addEventListener('pointercancel', releaseJump);
btnJump?.addEventListener('lostpointercapture', releaseJump);

// Unlock Web Audio & start BGM on the very first user gesture anywhere on the page
function unlockAudioOnGesture() {
  retroSfx.unlock();
  if (mode === 'playing') retroSfx.startBgm({ fromGesture: true });
}
window.addEventListener('pointerdown', unlockAudioOnGesture, { passive: true });
window.addEventListener('touchstart', unlockAudioOnGesture, { passive: true });
window.addEventListener('keydown', unlockAudioOnGesture, { passive: true });

// Prevent context menu & clear held inputs on blur/visibility change (GAME_RULES.md)
root?.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('blur', () => {
  clearControls();
  if (mode === 'playing') pause(true);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    clearControls();
    if (mode === 'playing') pause(true);
  }
});

// Boot loop & auto-start
updateHud();
frameId = requestAnimationFrame(tick);
shell.markReady();
