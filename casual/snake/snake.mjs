import { advance, DIRECTIONS, DODGE_POINTS, newRound, score } from './rules.mjs';
import { boardRenderer } from './board.mjs';
import { sfx } from '../../shared/3d/sfx.js';
import { createGameShell } from '../../shared/3d/game-shell.js';

const root = document.querySelector('.snake-game');
const board = document.querySelector('#snake-board');
const joyRing = document.querySelector('#snake-joy');
const joyKnob = document.querySelector('#snake-joy-knob');
const scoreLabel = document.querySelector('#snake-score');
const bestLabel = document.querySelector('#snake-best');
const finalScoreLabel = document.querySelector('#snake-final-score');
const finalBestLabel = document.querySelector('#snake-final-best');
const finalDodgesLabel = document.querySelector('#snake-final-dodges');
const recordBadge = document.querySelector('#snake-record-badge');
const retryButton = document.querySelector('#game-retry-btn');
const resumeButton = document.querySelector('#game-resume-btn');

const translate = siteLanguage.text;
const leaderboard = createGameLeaderboard({
  gameId: 'snake',
  scoreUnit: value => translate(' 分', value === 1 ? ' point' : ' points', ' 点', '점'),
});

const bestKey = 'moyu-snake-best';
const DRAG_DEADZONE_PX = 12;
const DRAG_LEASH_PX = 34;
const SWIPE_HOLD_MS = 105;
const CHOMP_REVEAL_MS = 400;
const MAX_QUEUED_TURNS = 2;

const keyDirections = {
  ArrowUp: DIRECTIONS.up, KeyW: DIRECTIONS.up,
  ArrowDown: DIRECTIONS.down, KeyS: DIRECTIONS.down,
  ArrowLeft: DIRECTIONS.left, KeyA: DIRECTIONS.left,
  ArrowRight: DIRECTIONS.right, KeyD: DIRECTIONS.right,
};

const held = new Map();
let gesture = null;
let round = newRound();
let mode = 'loading';
let frameId;
let lastFrame;
let resultTimer;
let best = 0;
let record = false;

try {
  const saved = Number(localStorage.getItem(bestKey));
  if (Number.isSafeInteger(saved) && saved > 0) best = saved;
} catch {
  // Keep in-memory best score when storage is unavailable.
}

const renderer = boardRenderer(board);

function getShareUrl() {
  const { protocol, hostname, origin, pathname } = window.location;
  if (protocol === 'http:' && (hostname === '127.0.0.1' || hostname === 'localhost')) {
    return `https://moyutime.work${pathname}`;
  }
  return `${origin}${pathname}`;
}

function buildShareText(pts, dodges, rank, isRecord) {
  const dodgeZh = dodges > 0 ? `（惊险闪避 ${dodges} 次）` : '';
  const dodgeEn = dodges > 0 ? ` (${dodges} close calls)` : '';
  const dodgeJa = dodges > 0 ? `（ギリ回避${dodges}回）` : '';
  const dodgeKo = dodges > 0 ? ` (아슬회피 ${dodges}회)` : '';

  if (rank === 1 && pts > 0) {
    return translate(
      `🍎 我在「摸鱼 TIME · 蛇吃贪」拿了 ${pts} 分${dodgeZh}，冲上在线总榜第 1 名！👑 来试试你能撑多久？`,
      `🍎 I scored ${pts}${dodgeEn} in Reverse Snake on Break Time — #1 on the global leaderboard! 👑 Can you beat it?`,
      `🍎「サボりTIME・逆スネーク」で ${pts} 点${dodgeJa}、世界1位キター！👑 越えられる？`,
      `🍎 [딴짓 TIME · 역스네이크] ${pts}점${dodgeKo}으로 글로벌 1위 찍음! 👑 이길 수 있냐?`,
    );
  }
  if ((rank === 2 || rank === 3) && pts > 0) {
    return translate(
      `🍎 我在「摸鱼 TIME · 蛇吃贪」拿了 ${pts} 分${dodgeZh}，冲进在线总榜第 ${rank} 名！🔥 来挑战一下？`,
      `🍎 I scored ${pts}${dodgeEn} in Reverse Snake on Break Time — #${rank} on the global leaderboard! 🔥 Think you can top it?`,
      `🍎「サボりTIME・逆スネーク」で ${pts} 点${dodgeJa}、世界${rank}位！🔥 挑戦求む！`,
      `🍎 [딴짓 TIME · 역스네이크] ${pts}점${dodgeKo}으로 글로벌 ${rank}위! 🔥 도전해봐!`,
    );
  }
  if (isRecord && pts > 0) {
    return translate(
      `🍎 我在「摸鱼 TIME · 蛇吃贪」刷出新纪录 ${pts} 分${dodgeZh}！🐍 这回苹果躲大眼蛇，你能撑多久？`,
      `🍎 New personal best: ${pts} points${dodgeEn} in Reverse Snake on Break Time! 🐍 See how long you can dodge the snake!`,
      `🍎「サボりTIME・逆スネーク」自己ベスト ${pts} 点${dodgeJa}！🐍 リンゴ側ムズすぎｗ`,
      `🍎 [딴짓 TIME · 역스네이크] 신기록 ${pts}점${dodgeKo}! 🐍 사과로 살아남기 빡세네`,
    );
  }
  return translate(
    `🍎 我在「摸鱼 TIME · 蛇吃贪」拿了 ${pts} 分${dodgeZh}！🐍 你能躲过这只大眼蛇多久？`,
    `🍎 I scored ${pts}${dodgeEn} in Reverse Snake on Break Time! 🐍 How long can you outrun the googly-eyed snake?`,
    `🍎「サボりTIME・逆スネーク」で ${pts} 点${dodgeJa}！🐍 このヘビから何秒逃げられる？`,
    `🍎 [딴짓 TIME · 역스네이크] ${pts}점${dodgeKo}! 🐍 왕눈이 뱀한테 얼마나 버틸 수 있음?`,
  );
}

const shell = createGameShell({
  root,
  sfx,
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
        '蛇吃贪 · 摸鱼 TIME',
        'Reverse Snake · Break Time',
        '逆スネーク · サボりTIME',
        '역스네이크 · 딴짓 TIME',
      ),
      text: buildShareText(pts, round.dodges, rank, record),
      url: getShareUrl(),
      mode: 'x',
    };
  },
});

function setText(element, value) {
  if (!element) return;
  const text = String(value);
  if (element.textContent !== text) element.textContent = text;
}

function updateHudAlert() {
  let alertState = '';
  if (mode === 'playing') {
    if (round.pounce) alertState = 'danger';
    else if (round.now - round.bonusAt < 1050) alertState = 'bonus';
  }
  if (root.dataset.alert !== alertState) root.dataset.alert = alertState;
}

function hideJoystick() {
  if (joyRing) joyRing.hidden = true;
}

function showJoystick(ax, ay, dx, dy) {
  if (!joyRing || !joyKnob) return;
  joyRing.hidden = false;
  joyRing.style.left = `${ax}px`;
  joyRing.style.top = `${ay}px`;
  const dist = Math.hypot(dx, dy);
  const clamp = Math.min(dist, 24);
  const kx = dist > 0.1 ? (dx / dist) * clamp : 0;
  const ky = dist > 0.1 ? (dy / dist) * clamp : 0;
  joyKnob.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;
}

function render() {
  const points = score(round);
  setText(scoreLabel, String(points).padStart(3, '0'));
  setText(bestLabel, String(Math.max(best, points)).padStart(3, '0'));
  updateHudAlert();
  renderer.draw(round);
}

function clearInputs() {
  held.clear();
  gesture = null;
  hideJoystick();
  round.queuedDirection = null;
  round.directionQueue = [];
}

function enqueueDirection(direction) {
  if (!round.directionQueue) round.directionQueue = [];
  const last = round.directionQueue.at(-1);
  if (last === direction) return;
  if (round.directionQueue.length >= MAX_QUEUED_TURNS) {
    round.directionQueue[round.directionQueue.length - 1] = direction;
  } else {
    round.directionQueue.push(direction);
  }
}

function syncResultCard() {
  const points = score(round);
  setText(finalScoreLabel, points);
  setText(finalBestLabel, Math.max(best, points));
  setText(finalDodgesLabel, round.dodges);
  if (recordBadge) recordBadge.hidden = !record;
}

function frame(time) {
  const elapsed = lastFrame === undefined ? 0 : Math.min(50, time - lastFrame);
  lastFrame = time;
  const swipeDirection = gesture && round.now >= gesture.repeatAt ? gesture.direction : null;

  const prevPlayerMovedAt = round.playerMovedAt;
  const prevPounce = round.pounce;
  const prevPounceSteps = prevPounce?.steps ?? -1;
  const prevFruitsEaten = round.fruitsEaten;
  const prevDodges = round.dodges;
  const prevAlive = round.alive;

  advance(round, elapsed, swipeDirection ?? Array.from(held.values()).at(-1) ?? null);

  if (round.playerMovedAt !== prevPlayerMovedAt && round.alive) {
    sfx.play('tap');
  }
  if (!prevPounce && round.pounce) {
    sfx.play('alert');
    renderer.fxWarn();
  } else if (prevPounceSteps === 0 && round.pounce && round.pounce.steps >= 1) {
    sfx.play('spin');
    renderer.fxStrike();
  }
  if (round.fruitsEaten > prevFruitsEaten) {
    sfx.play('pop');
    renderer.fxFruit(round.lastEatenFruit);
  }
  if (round.dodges > prevDodges) {
    sfx.play('win');
    renderer.fxDodge(round.player, `+${DODGE_POINTS}`);
  }

  if (!round.alive) {
    if (prevAlive) {
      sfx.play('fail');
      renderer.fxEaten(round.player, translate('咔嚓！', 'CHOMP!', 'ガブッ！', '와작!'));
    }
    const points = score(round);
    record = points > best;
    if (points > 0) leaderboard.submit(points);
    if (record) {
      best = points;
      try {
        localStorage.setItem(bestKey, String(best));
      } catch {
        // Session best is already updated.
      }
    }
    clearInputs();
    mode = 'dying';
    render();
    syncResultCard();

    clearTimeout(resultTimer);
    resultTimer = setTimeout(() => {
      if (mode !== 'dying') return;
      mode = 'over';
      shell.resetShareLabel();
      shell.setPhase('over');
      retryButton?.focus({ preventScroll: true });
    }, CHOMP_REVEAL_MS);
    return;
  }

  render();
  frameId = requestAnimationFrame(frame);
}

function play(forceFresh = false, { auto = false } = {}) {
  if (mode === 'playing') return;
  clearTimeout(resultTimer);
  if (!auto) {
    sfx.unlock();
    sfx.play('pop');
  }
  if (forceFresh || mode !== 'paused') {
    round = newRound();
    round.directionQueue = [];
    record = false;
  }
  clearInputs();
  lastFrame = undefined;
  mode = 'playing';
  shell.setPhase('playing');
  render();
  board.focus({ preventScroll: true });
  frameId = requestAnimationFrame(frame);
}

function pause(focus = false) {
  if (mode !== 'playing') return;
  cancelAnimationFrame(frameId);
  clearInputs();
  mode = 'paused';
  shell.setPhase('paused');
  render();
  if (focus) resumeButton?.focus({ preventScroll: true });
}

function pressKey(code, direction) {
  held.delete(code);
  held.set(code, direction);
  enqueueDirection(direction);
}

function releaseKey(code) {
  held.delete(code);
}

// Responsive keyboard controls with 2-step cornering turn buffer
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = keyDirections[event.code];
  if (mode === 'playing' && direction) {
    event.preventDefault();
    sfx.unlock();
    if (!event.repeat) pressKey(event.code, direction);
  } else if (event.code === 'Escape' && mode === 'playing') {
    event.preventDefault();
    pause(true);
  } else if (
    (event.code === 'Space' || event.code === 'Enter') &&
    !event.target.closest?.('button, a')
  ) {
    event.preventDefault();
    if (event.repeat) return;
    if (mode === 'playing') pause(true);
    else if (shell.getPhase() === 'ready') play(false);
    else if (mode === 'paused') play(false);
    else if (mode === 'over') play(true);
  }
});

window.addEventListener('keyup', event => releaseKey(event.code));

// Buttery sliding-leash floating joystick + instant swipe + tap-to-step fallback
board.tabIndex = -1;
board.addEventListener('pointerdown', event => {
  if (mode !== 'playing' || event.button !== 0 || !event.isPrimary) return;
  sfx.unlock();
  try {
    board.setPointerCapture(event.pointerId);
  } catch {
    // Ignore synthetic pointer events without an active pointer ID.
  }
  gesture = {
    id: event.pointerId,
    ax: event.clientX,
    ay: event.clientY,
    startX: event.clientX,
    startY: event.clientY,
    moved: false,
    direction: null,
    repeatAt: Infinity,
  };
});

board.addEventListener('pointermove', event => {
  if (gesture?.id !== event.pointerId || mode !== 'playing') return;
  const dx = event.clientX - gesture.ax;
  const dy = event.clientY - gesture.ay;
  const dist = Math.hypot(dx, dy);

  if (dist < DRAG_DEADZONE_PX) {
    if (gesture.moved) showJoystick(gesture.ax, gesture.ay, dx, dy);
    return;
  }

  // Sliding leash: anchor gently follows finger beyond 34px so reversing/turning takes just a tiny flick!
  if (dist > DRAG_LEASH_PX) {
    const scale = (dist - DRAG_LEASH_PX) / dist;
    gesture.ax += dx * scale;
    gesture.ay += dy * scale;
  }

  const ndx = event.clientX - gesture.ax;
  const ndy = event.clientY - gesture.ay;
  showJoystick(gesture.ax, gesture.ay, ndx, ndy);

  const direction = Math.abs(ndx) >= Math.abs(ndy)
    ? (ndx > 0 ? DIRECTIONS.right : DIRECTIONS.left)
    : (ndy > 0 ? DIRECTIONS.down : DIRECTIONS.up);

  gesture.moved = true;
  if (gesture.direction !== direction) {
    if (!gesture.direction) {
      gesture.repeatAt = round.now + SWIPE_HOLD_MS;
    } else {
      // Instant direction switch while dragging — no waiting!
      gesture.repeatAt = round.now;
    }
    gesture.direction = direction;
    enqueueDirection(direction);
  }
});

for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  board.addEventListener(type, event => {
    if (gesture?.id !== event.pointerId) return;
    const ended = gesture;
    gesture = null;
    hideJoystick();

    // Tap-to-step: a quick tap without dragging steps 1 tile toward the tap relative to the apple!
    if (type === 'pointerup' && !ended.moved && mode === 'playing') {
      const rect = board.getBoundingClientRect();
      const tapX = event.clientX - rect.left;
      const tapY = event.clientY - rect.top;
      const applePt = renderer.getPlayerScreenPos(round.player);
      const dx = tapX - applePt.x;
      const dy = tapY - applePt.y;
      if (Math.hypot(dx, dy) > 10) {
        const direction = Math.abs(dx) >= Math.abs(dy)
          ? (dx > 0 ? DIRECTIONS.right : DIRECTIONS.left)
          : (dy > 0 ? DIRECTIONS.down : DIRECTIONS.up);
        enqueueDirection(direction);
      }
    }
  });
}

// Required mobile/focus hygiene per GAME_RULES.md
document.addEventListener('contextmenu', event => {
  if (event.target.closest('.moyu-game')) {
    event.preventDefault();
    clearInputs();
  }
});
window.addEventListener('blur', () => pause(false));
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause(false);
});

new ResizeObserver(() => {
  renderer.resize();
  renderer.draw(round);
}).observe(board);

// Initial draw + auto-enter gameplay once splash loading finishes
round.directionQueue = [];
render();
shell.markReady();
