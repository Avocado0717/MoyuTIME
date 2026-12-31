import { IMPACT_HOLD_MS, advance, flap as applyFlap, newRound } from './rules.mjs';
import { flightRenderer } from './stage.mjs';
import { sfx } from '../../shared/3d/sfx.js';
import { createGameShell } from '../../shared/3d/game-shell.js';

const root = document.querySelector('.flight-game');
const board = document.querySelector('#flight-board');
const pilotPickers = Array.from(document.querySelectorAll('[data-pilot-picker]'));
const scoreLabel = document.querySelector('#flight-score');
const bestLabel = document.querySelector('#flight-best');
const finalScoreLabel = document.querySelector('#flight-final-score');
const finalBestLabel = document.querySelector('#flight-final-best');
const finalCloseCallsLabel = document.querySelector('#flight-final-closecalls');
const recordBadge = document.querySelector('#flight-record-badge');
const retryButton = document.querySelector('#game-retry-btn');
const resumeButton = document.querySelector('#game-resume-btn');

const isCoverMode = new URLSearchParams(window.location.search).has('cover');
const translate = siteLanguage.text;
const leaderboard = createGameLeaderboard({
  gameId: 'flight',
  scoreUnit: value => translate(' 道云门', value === 1 ? ' gate cleared' : ' gates cleared', ' ゲート突破', '개 통과'),
});

const RECORD_KEY = 'moyu-time.flight.best';

function readBest() {
  try {
    const saved = Number(localStorage.getItem(RECORD_KEY));
    return Number.isSafeInteger(saved) && saved >= 0 ? saved : 0;
  } catch {
    return 0;
  }
}

let avatar = pilotPickers[0]?.querySelector(':checked')?.value || 'pig';
let round = newRound({ avatar });
let mode = 'loading';
let best = readBest();
let startingBest = best;
let isRecord = false;
let frameId = 0;
let lastFrame = undefined;
let impactTimer = 0;

const renderer = flightRenderer(board, { coverMode: isCoverMode });

if (isCoverMode) {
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

function buildShareText(pts, closeCalls, rank, record) {
  const icon = avatar === 'turtle' ? '🐢' : '🐷';
  const closeZh = closeCalls > 0 ? `（惊险擦边 ${closeCalls} 次）` : '';
  const closeEn = closeCalls > 0 ? ` (${closeCalls} close calls)` : '';
  const closeJa = closeCalls > 0 ? `（ギリ通過${closeCalls}回）` : '';
  const closeKo = closeCalls > 0 ? ` (아슬통과 ${closeCalls}회)` : '';
  const gateEn = pts === 1 ? 'gate' : 'gates';

  if (rank === 1 && pts > 0) {
    return translate(
      `${icon} 我在「摸鱼 TIME · 大飞猪」飞过 ${pts} 道云门${closeZh}，冲上在线总榜第 1 名！👑 来试试你能飞多远？`,
      `${icon} I cleared ${pts} cloud ${gateEn}${closeEn} in When Pigs Fly on Break Time — #1 on the global leaderboard! 👑 Can you beat it?`,
      `${icon}「サボりTIME・とべ！ブタ」で雲ゲート ${pts} 突破${closeJa}、世界1位！👑 どこまで飛べる？`,
      `${icon} [딴짓 TIME · 날아라 돼지] 구름 문 ${pts}개 돌파${closeKo}, 글로벌 1위! 👑 기록 깰 사람?`,
    );
  }
  if ((rank === 2 || rank === 3) && pts > 0) {
    return translate(
      `${icon} 我在「摸鱼 TIME · 大飞猪」飞过 ${pts} 道云门${closeZh}，冲进在线总榜第 ${rank} 名！🔥 来挑战一下？`,
      `${icon} I cleared ${pts} cloud ${gateEn}${closeEn} in When Pigs Fly on Break Time — #${rank} on the global leaderboard! 🔥 Think you can top it?`,
      `${icon}「サボりTIME・とべ！ブタ」で雲ゲート ${pts} 突破${closeJa}、世界${rank}位！🔥 抜いてみて！`,
      `${icon} [딴짓 TIME · 날아라 돼지] 구름 문 ${pts}개 돌파${closeKo}, 글로벌 ${rank}위! 🔥 도전!`,
    );
  }
  if (record && pts > 0) {
    return translate(
      `${icon} 我在「摸鱼 TIME · 大飞猪」刷出新纪录 ${pts} 道云门${closeZh}！☁️ 你能飞过几道？`,
      `${icon} New personal best: ${pts} cloud ${gateEn}${closeEn} in When Pigs Fly on Break Time! ☁️ How far can you fly?`,
      `${icon}「サボりTIME・とべ！ブタ」自己ベスト ${pts} 突破${closeJa}！☁️ 豚も飛べるんだわ`,
      `${icon} [딴짓 TIME · 날아라 돼지] 신기록 ${pts}개 돌파${closeKo}! ☁️ 돼지도 난다`,
    );
  }
  return translate(
    `${icon} 我在「摸鱼 TIME · 大飞猪」飞过 ${pts} 道云门${closeZh}！☁️ 来看看你能飞多远？`,
    `${icon} I cleared ${pts} cloud ${gateEn}${closeEn} in When Pigs Fly on Break Time! ☁️ How far can you fly?`,
    `${icon}「サボりTIME・とべ！ブタ」で雲ゲート ${pts} 突破${closeJa}！☁️ あなたは何個いける？`,
    `${icon} [딴짓 TIME · 날아라 돼지] 구름 문 ${pts}개 돌파${closeKo}! ☁️ 몇 개까지 갈 수 있음?`,
  );
}

const shell = createGameShell({
  root,
  sfx,
  onStart: () => startGame(true),
  onPause: () => pauseGame(true),
  onResume: () => resumeGame(),
  onRestart: () => startGame(true),
  getSharePayload: () => {
    const pts = round.score;
    const rank = leaderboard.getRank(pts);
    return {
      title: translate(
        '大飞猪 · 摸鱼 TIME',
        'When Pigs Fly · Break Time',
        'とべ！ブタ · サボりTIME',
        '날아라 돼지 · 딴짓 TIME',
      ),
      text: buildShareText(pts, round.closeCalls, rank, isRecord),
      url: getShareUrl(),
      mode: 'x',
    };
  },
});

function setText(el, value) {
  if (!el) return;
  const text = String(value);
  if (el.textContent !== text) el.textContent = text;
}

function updateHudAlert() {
  const showBonus = mode === 'playing' && (round.time - round.lastCloseCallAt) < 0.85;
  const next = showBonus ? 'bonus' : '';
  if (root.dataset.alert !== next) root.dataset.alert = next;
}

function syncHud() {
  setText(scoreLabel, round.score);
  setText(bestLabel, Math.max(best, round.score));
  updateHudAlert();
}

function syncResultCard() {
  setText(finalScoreLabel, round.score);
  setText(finalBestLabel, Math.max(best, round.score));
  setText(finalCloseCallsLabel, round.closeCalls);
  if (recordBadge) recordBadge.hidden = !isRecord;
}

function saveBest(value) {
  best = Math.max(best, readBest(), value);
  try {
    localStorage.setItem(RECORD_KEY, String(best));
  } catch {
    // Keep in-memory best score when browser storage is unavailable.
  }
}

function triggerFlap() {
  if (mode !== 'playing' || !round.alive) return;
  if (applyFlap(round)) {
    sfx.unlock();
    sfx.play('pop');
    renderer.fxFlap(round);
  }
}

function frame(timestamp) {
  if (mode !== 'playing') return;
  const elapsed = lastFrame === undefined ? 0 : Math.min((timestamp - lastFrame) / 1000, 0.05);
  lastFrame = timestamp;

  const events = advance(round, elapsed);

  for (const cleared of events.cleared) {
    if (cleared.score > best) {
      saveBest(cleared.score);
    }
    if (cleared.closeCall) {
      sfx.play('win');
      renderer.fxClear(round, true, translate('险！+1', 'CLOSE! +1', 'ギリ！+1', '아슬! +1'));
    } else {
      sfx.play('boing');
      renderer.fxClear(round, false, '+1');
    }
  }

  if (events.impact) {
    mode = 'impact';
    cancelAnimationFrame(frameId);
    sfx.play('fail');
    renderer.fxImpact(round, translate('砰！', 'BONK!', 'ゴンッ！', '퍽!'));

    isRecord = round.score > startingBest;
    if (round.score > 0) saveBest(round.score);
    leaderboard.submit(round.score);

    syncHud();
    syncResultCard();
    renderer.draw(round, 'impact');

    clearTimeout(impactTimer);
    impactTimer = setTimeout(() => {
      if (mode !== 'impact') return;
      mode = 'over';
      shell.resetShareLabel();
      shell.setPhase('over');
      renderer.draw(round, 'over');
      retryButton?.focus({ preventScroll: true });
    }, IMPACT_HOLD_MS);
    return;
  }

  syncHud();
  renderer.draw(round, 'playing');
  frameId = requestAnimationFrame(frame);
}

function startGame(fresh = true) {
  if (isCoverMode || mode === 'impact') return;
  clearTimeout(impactTimer);
  sfx.unlock();

  if (fresh || mode !== 'paused') {
    best = Math.max(best, readBest());
    startingBest = best;
    isRecord = false;
    round = newRound({ avatar });
    applyFlap(round);
    sfx.play('pop');
    renderer.fxFlap(round);
  }

  lastFrame = undefined;
  mode = 'playing';
  shell.setPhase('playing');
  syncHud();
  renderer.draw(round, 'playing');
  board.focus({ preventScroll: true });
  frameId = requestAnimationFrame(frame);
}

function resumeGame() {
  if (mode !== 'paused') return;
  sfx.unlock();
  sfx.play('tap');
  lastFrame = undefined;
  mode = 'playing';
  shell.setPhase('playing');
  syncHud();
  renderer.draw(round, 'playing');
  board.focus({ preventScroll: true });
  frameId = requestAnimationFrame(frame);
}

function pauseGame(focus = false) {
  if (mode !== 'playing') return;
  cancelAnimationFrame(frameId);
  mode = 'paused';
  shell.setPhase('paused');
  updateHudAlert();
  renderer.draw(round, 'paused');
  if (focus) resumeButton?.focus({ preventScroll: true });
}

function selectAvatar(nextAvatar, playFeedback = true) {
  avatar = nextAvatar === 'turtle' ? 'turtle' : 'pig';
  for (const picker of pilotPickers) {
    for (const input of picker.querySelectorAll('input[type="radio"]')) {
      input.checked = input.value === avatar;
    }
  }
  round.avatar = avatar;
  if (playFeedback) {
    sfx.unlock();
    sfx.play('tap');
  }
  renderer.setAvatar(avatar);
  renderer.draw(round, mode);
}

// Keep splash & result pilot switchers in sync and update the live 3D showcase immediately!
for (const picker of pilotPickers) {
  picker.addEventListener('change', (event) => {
    const value = event.target?.value;
    if (!value) return;
    selectAvatar(value, true);
  });
}

// Zero-latency pointerdown flap on stage (with full mobile gesture hygiene)
board.tabIndex = -1;
board.addEventListener('pointerdown', (event) => {
  if (mode !== 'playing' || !event.isPrimary) return;
  if (event.pointerType === 'mouse' && event.button !== 0) return;
  event.preventDefault();
  try {
    board.setPointerCapture(event.pointerId);
  } catch {
    // Ignore synthetic pointer events without an active pointer ID.
  }
  triggerFlap();
});

for (const type of ['pointercancel', 'lostpointercapture']) {
  board.addEventListener(type, () => {
    // No lingering hold state; safely absorb interrupted gestures.
  });
}

// Keyboard controls: Space / ArrowUp / W to flap or start, Escape to pause
window.addEventListener('keydown', (event) => {
  if (isCoverMode || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;

  if (event.code === 'Escape' && mode === 'playing') {
    event.preventDefault();
    if (!event.repeat) pauseGame(true);
    return;
  }

  const isFlapKey = event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'KeyW';
  if (!isFlapKey) return;

  const nativeControl = event.target?.closest?.('a, button, input, [contenteditable]');
  if (nativeControl && mode !== 'playing') return;

  event.preventDefault();
  if (event.repeat) return;

  if (mode === 'playing') {
    triggerFlap();
  } else if (shell.getPhase() === 'ready') {
    startGame(true);
  } else if (mode === 'paused') {
    resumeGame();
  } else if (mode === 'over') {
    startGame(true);
  }
});

// Required mobile/focus hygiene per GAME_RULES.md
document.addEventListener('contextmenu', (event) => {
  if (event.target?.closest?.('.moyu-game')) {
    event.preventDefault();
  }
});

window.addEventListener('blur', () => pauseGame(false));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pauseGame(false);
});

new ResizeObserver(() => {
  renderer.resize();
}).observe(board);

// Initial sync & Splash Loading -> Ready transition
syncHud();
selectAvatar(avatar, false);
if (!isCoverMode) {
  mode = 'ready';
  shell.markReady();
}
