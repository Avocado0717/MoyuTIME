import { advance, DIRECTIONS, DODGE_POINTS, newRound, score } from './rules.mjs';
import { boardRenderer } from './board.mjs';

const cabinet = document.querySelector('.snake-cabinet');
const board = document.querySelector('#snake-board');
const overlay = document.querySelector('#snake-overlay');
const title = document.querySelector('#snake-overlay-title');
const details = document.querySelector('#snake-overlay-details');
const playButton = document.querySelector('#snake-play');
const playLabel = document.querySelector('#snake-play-label');
const pauseButton = document.querySelector('#snake-pause');
const scoreLabel = document.querySelector('#snake-score');
const bestLabel = document.querySelector('#snake-best');
const dodgesLabel = document.querySelector('#snake-dodges');
const status = document.querySelector('#snake-status');
const controls = Array.from(document.querySelectorAll('.snake-pad button'));
const renderer = boardRenderer(board);
const translate = siteLanguage.text;
const leaderboard = createGameLeaderboard({
  gameId: 'snake',
  scoreUnit: score => translate(' 分', score === 1 ? ' point' : ' points'),
});
const bestKey = 'moyu-snake-best';
const SWIPE_HOLD_MS = 220;

const keyDirections = {
  ArrowUp: DIRECTIONS.up, KeyW: DIRECTIONS.up,
  ArrowDown: DIRECTIONS.down, KeyS: DIRECTIONS.down,
  ArrowLeft: DIRECTIONS.left, KeyA: DIRECTIONS.left,
  ArrowRight: DIRECTIONS.right, KeyD: DIRECTIONS.right,
};

const held = new Map();
let queuedSource;
let gesture;
let round = newRound();
let mode = 'ready';
let frameId;
let lastFrame;
let best = 0;
let record = false;

try {
  const saved = Number(localStorage.getItem(bestKey));
  if (Number.isSafeInteger(saved) && saved > 0) best = saved;
} catch {
  // The session still keeps a best score when storage is unavailable.
}

function setText(element, value) {
  const text = String(value);
  if (element.textContent !== text) element.textContent = text;
}

function updateStatus() {
  let state = mode;
  let message;
  if (mode === 'ready') {
    message = translate('等待开始', 'Ready');
  } else if (mode === 'paused') {
    message = translate('游戏已暂停', 'Game paused');
  } else if (mode === 'over') {
    message = translate('本局结束', 'Round over');
  } else if (round.pounce) {
    state = round.pounce.steps === 0 ? 'warning' : 'strike';
    message = state === 'warning'
      ? translate('小心红格！', 'Watch the red tiles!')
      : translate('蛇扑过来了！', 'Here it comes!');
  } else if (round.now - round.bonusAt < 1050) {
    state = 'bonus';
    message = translate(`惊险闪避 +${DODGE_POINTS}`, `Close call +${DODGE_POINTS}`);
  } else {
    message = translate('蛇在转悠', 'The snake is on the move');
  }
  if (status.dataset.state !== state) status.dataset.state = state;
  setText(status, message);
}

function refreshOverlay() {
  overlay.hidden = mode === 'running';
  title.hidden = mode === 'ready';
  details.hidden = mode !== 'over';
  if (mode === 'over') {
    setText(title, translate('被吃掉了！', 'You got eaten!'));
    const result = score(round);
    const points = `${result} ${result === 1 ? 'point' : 'points'}`;
    setText(details, record
      ? translate(`新纪录 · ${result} 分`, `New best · ${points}`)
      : translate(`本局 ${result} 分`, points));
    setText(playLabel, translate('再来一局', 'Play again'));
  } else if (mode === 'paused') {
    setText(title, translate('游戏暂停', 'Paused'));
    setText(playLabel, translate('继续游戏', 'Resume'));
  } else {
    setText(playLabel, translate('开始游戏', 'Start game'));
  }
}

function render() {
  const points = score(round);
  setText(scoreLabel, String(points).padStart(3, '0'));
  setText(bestLabel, String(Math.max(best, points)).padStart(3, '0'));
  setText(dodgesLabel, round.dodges);
  updateStatus();
  renderer.draw(round);
}

function clearInputs() {
  held.clear();
  queuedSource = null;
  gesture = null;
  round.queuedDirection = null;
  for (const button of controls) button.removeAttribute('data-held');
}

function changeMode(next) {
  mode = next;
  cabinet.dataset.mode = next;
  pauseButton.disabled = next !== 'running';
  refreshOverlay();
  render();
}

function frame(time) {
  const elapsed = lastFrame === undefined ? 0 : Math.min(50, time - lastFrame);
  lastFrame = time;
  const swipeDirection = gesture && round.now >= gesture.repeatAt ? gesture.direction : null;
  advance(round, elapsed, swipeDirection ?? Array.from(held.values()).at(-1) ?? null);
  if (!round.alive) {
    const points = score(round);
    record = points > best;
    if (points > 0) leaderboard.submit(points);
    if (record) {
      best = points;
      try {
        localStorage.setItem(bestKey, String(best));
      } catch {
        // The session record is already updated.
      }
    }
    clearInputs();
    changeMode('over');
    playButton.focus({ preventScroll: true });
    return;
  }
  render();
  frameId = requestAnimationFrame(frame);
}

function play() {
  if (mode === 'running') return;
  if (mode !== 'paused') round = newRound();
  clearInputs();
  lastFrame = undefined;
  changeMode('running');
  board.focus({ preventScroll: true });
  frameId = requestAnimationFrame(frame);
}

function pause(focus = false) {
  if (mode !== 'running') return;
  cancelAnimationFrame(frameId);
  clearInputs();
  changeMode('paused');
  if (focus) playButton.focus({ preventScroll: true });
}

function press(source, direction) {
  held.delete(source);
  held.set(source, direction);
  queueMove(source, direction);
}

function queueMove(source, direction) {
  queuedSource = source;
  round.queuedDirection = direction;
}

function release(source, cancelled = false) {
  held.delete(source);
  if (cancelled && queuedSource === source) round.queuedDirection = null;
}

window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  const direction = keyDirections[event.code];
  if (mode === 'running' && direction) {
    event.preventDefault();
    if (!event.repeat) press(event.code, direction);
  } else if (event.code === 'Escape' && mode === 'running') {
    event.preventDefault();
    pause(true);
  } else if (event.code === 'Space' && !event.target.closest?.('button, a')) {
    event.preventDefault();
    if (event.repeat) return;
    if (mode === 'running') pause(true);
    else play();
  }
});

window.addEventListener('keyup', event => release(event.code));

for (const button of controls) {
  const direction = DIRECTIONS[button.dataset.direction];
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return;
    if (mode === 'ready') play();
    if (mode !== 'running') return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    button.dataset.held = String(event.pointerId);
    press(event.pointerId, direction);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => {
      if (button.dataset.held !== String(event.pointerId)) return;
      button.removeAttribute('data-held');
      release(event.pointerId, type !== 'pointerup');
    });
  }
  button.addEventListener('click', event => {
    if (event.detail !== 0) return;
    if (mode === 'ready') play();
    if (mode === 'running') queueMove(null, direction);
  });
}

board.tabIndex = -1;
board.addEventListener('pointerdown', event => {
  if (mode !== 'running' || event.button !== 0 || !event.isPrimary) return;
  board.setPointerCapture(event.pointerId);
  gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, direction: null, repeatAt: Infinity };
});

board.addEventListener('pointermove', event => {
  if (gesture?.id !== event.pointerId) return;
  const x = event.clientX - gesture.x;
  const y = event.clientY - gesture.y;
  if (Math.max(Math.abs(x), Math.abs(y)) < 16) return;
  const direction = Math.abs(x) >= Math.abs(y)
    ? (x > 0 ? DIRECTIONS.right : DIRECTIONS.left)
    : (y > 0 ? DIRECTIONS.down : DIRECTIONS.up);
  gesture.x = event.clientX;
  gesture.y = event.clientY;
  if (gesture.direction === direction) return;
  if (!gesture.direction) gesture.repeatAt = round.now + SWIPE_HOLD_MS;
  gesture.direction = direction;
  queueMove(event.pointerId, direction);
});

for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  board.addEventListener(type, event => {
    if (gesture?.id !== event.pointerId) return;
    gesture = null;
    release(event.pointerId, type !== 'pointerup');
  });
}

document.addEventListener('contextmenu', event => {
  if (event.target.closest('.snake-screen, button, a')) {
    event.preventDefault();
    clearInputs();
  }
});
window.addEventListener('blur', () => pause());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
});

playButton.addEventListener('click', play);
pauseButton.addEventListener('click', () => pause(true));
siteLanguage.onChange(() => {
  refreshOverlay();
  updateStatus();
});
new ResizeObserver(() => {
  renderer.resize();
  renderer.draw(round);
}).observe(board);
render();
