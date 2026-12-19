import { beijingDay, challengeSeconds, colorRound, encodeScore, timeLimit } from './rules.mjs';
import { saveScore, showLeaderboard } from './leaderboard.mjs';

const date = document.querySelector('#color-date');
const heading = document.querySelector('#color-round');
const timer = document.querySelector('#color-timer');
const grid = document.querySelector('#color-grid');
const ready = document.querySelector('#color-ready');
const start = document.querySelector('#color-start');
const retry = document.querySelector('#color-retry');
const feedback = document.querySelector('#color-feedback');
const result = document.querySelector('#color-result');
const resultHeading = document.querySelector('#color-result-heading');
const t = (zh, en) => siteLanguage.text(zh, en);

let day;
let attemptDay;
let round;
let phase = 'ready';
let cleared = 0;
let lastCorrect = 0;
let startedAt;
let countdown;
let midnight;
let missed;
let message = '';
let audioContext;

async function playAnswerSound(correct) {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext || document.hidden) return;
    if (!audioContext) audioContext = new AudioContext();
    if (audioContext.state !== 'running') await audioContext.resume();
    if (audioContext.state !== 'running' || document.hidden) return;

    const start = audioContext.currentTime;
    const duration = correct ? .12 : .1;
    const tone = audioContext.createOscillator();
    const gain = audioContext.createGain();
    tone.frequency.setValueAtTime(correct ? 660 : 294, start);
    tone.frequency.exponentialRampToValueAtTime(correct ? 990 : 196, start + duration * .7);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.linearRampToValueAtTime(.05, start + .008);
    gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
    tone.connect(gain);
    gain.connect(audioContext.destination);
    tone.addEventListener('ended', () => {
      tone.disconnect();
      gain.disconnect();
    }, { once: true });
    tone.start(start);
    tone.stop(start + duration);
  } catch {
    // Audio support is optional for gameplay.
  }
}

function showTime(remaining) {
  const seconds = Math.ceil(remaining / 100) / 10;
  const value = seconds.toFixed(1) + ' s';
  if (timer.textContent !== value) timer.textContent = value;
  timer.toggleAttribute('data-urgent', phase === 'playing' && remaining <= 5000);
}

function renderCopy() {
  const puzzleDay = phase === 'ready' ? day : attemptDay;
  date.dateTime = puzzleDay;
  date.textContent = new Intl.DateTimeFormat(t('zh-CN', 'en'), {
    dateStyle: 'medium', timeZone: 'Asia/Shanghai',
  }).format(new Date(puzzleDay + 'T00:00:00+08:00'));

  let title = t(`${challengeSeconds} 秒挑战`, `${challengeSeconds}-second challenge`);
  if (phase === 'playing') title = t(`第 ${cleared + 1} 关`, `Round ${cleared + 1}`);
  if (heading.textContent !== title) heading.textContent = title;

  if (phase === 'playing') {
    const { side } = round;
    [...grid.children].forEach((tile, index) => {
      const row = Math.floor(index / side) + 1;
      const column = index % side + 1;
      tile.setAttribute('aria-label', t(`第 ${row} 行，第 ${column} 列`, `Row ${row}, column ${column}`));
    });
  } else if (phase === 'finished') {
    resultHeading.textContent = t(`闯过 ${cleared} 关`, `${cleared} ${cleared === 1 ? 'round' : 'rounds'} cleared`);
  }

  const hint = message === 'miss' ? t('这一块颜色相同，再找找。', 'That tile matches. Try another one.')
    : message === 'correct' ? t('找对了！', 'You found it!') : '';
  if (feedback.textContent !== hint) feedback.textContent = hint;
}

function renderState() {
  ready.hidden = phase !== 'ready';
  grid.hidden = phase !== 'playing';
  result.hidden = phase !== 'finished';
  timer.hidden = phase === 'finished';
  missed = undefined;
  if (phase === 'playing') {
    round = colorRound(attemptDay, cleared);
    const { side, target, common, odd } = round;
    grid.style.setProperty('--side', side);
    grid.replaceChildren(...Array.from({ length: side ** 2 }, (_, index) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = 'color-tile';
      tile.tabIndex = index === 0 ? 0 : -1;
      tile.style.setProperty('--tile-color', index === target ? odd : common);
      return tile;
    }));
  } else {
    grid.replaceChildren();
  }
  renderCopy();
}

function syncDay() {
  const today = beijingDay();
  if (today === day) return;

  day = today;
  if (phase !== 'playing') {
    phase = 'ready';
    cleared = 0;
    message = '';
    showTime(timeLimit);
    renderState();
  }
  showLeaderboard(day);

  clearTimeout(midnight);
  const nextDay = Date.parse(day + 'T00:00:00+08:00') + 86_400_000;
  midnight = setTimeout(syncDay, Math.max(1, nextDay - Date.now()));
}

function finish() {
  syncDay();
  const focusResult = grid.contains(document.activeElement);
  clearInterval(countdown);
  phase = 'finished';
  message = '';
  showTime(0);
  renderState();
  if (cleared) saveScore(attemptDay, encodeScore(cleared, lastCorrect));
  if (focusResult) resultHeading.focus({ preventScroll: true });
}

function updateTimer() {
  if (phase !== 'playing') return;
  const elapsed = Math.floor(performance.now() - startedAt);
  if (elapsed >= timeLimit) finish();
  else showTime(timeLimit - elapsed);
}

function play(event) {
  syncDay();
  if (phase === 'playing') return;
  attemptDay = day;
  cleared = 0;
  lastCorrect = 0;
  message = '';
  phase = 'playing';
  startedAt = performance.now();
  showTime(timeLimit);
  renderState();
  countdown = setInterval(updateTimer, 50);
  if (event.detail === 0) grid.firstElementChild.focus({ preventScroll: true });
}

grid.addEventListener('click', event => {
  const tile = event.target.closest('.color-tile');
  if (!tile) return;
  if (phase !== 'playing' || !grid.contains(tile)) return;

  const elapsed = Math.floor(performance.now() - startedAt);
  if (elapsed >= timeLimit) {
    finish();
    return;
  }

  const correct = tile === grid.children[round.target];
  void playAnswerSound(correct);
  missed?.removeAttribute('data-miss');
  if (!correct) {
    tile.setAttribute('data-miss', '');
    missed = tile;
    message = 'miss';
    renderCopy();
    return;
  }

  lastCorrect = elapsed;
  cleared += 1;
  message = 'correct';
  renderState();
  if (event.detail === 0) grid.firstElementChild.focus({ preventScroll: true });
});

grid.addEventListener('focusin', event => {
  const previous = grid.querySelector('[tabindex="0"]');
  if (previous) previous.tabIndex = -1;
  event.target.tabIndex = 0;
});

grid.addEventListener('keydown', event => {
  if (event.repeat && (event.key === 'Enter' || event.key === ' ')) {
    event.preventDefault();
    return;
  }
  const { side } = round;
  const index = Array.prototype.indexOf.call(grid.children, event.target);
  const row = Math.floor(index / side);
  const column = index % side;
  let destination;
  switch (event.key) {
    case 'ArrowUp': destination = Math.max(0, row - 1) * side + column; break;
    case 'ArrowDown': destination = Math.min(side - 1, row + 1) * side + column; break;
    case 'ArrowLeft': destination = row * side + Math.max(0, column - 1); break;
    case 'ArrowRight': destination = row * side + Math.min(side - 1, column + 1); break;
    default: return;
  }
  event.preventDefault();
  grid.children[destination].focus();
});

start.addEventListener('click', play);
retry.addEventListener('click', play);
document.body.addEventListener('contextmenu', event => {
  if (event.target.closest('button, a')) event.preventDefault();
});

function refreshClock() {
  syncDay();
  updateTimer();
}

siteLanguage.onChange(renderCopy);
window.addEventListener('pageshow', refreshClock);
window.addEventListener('focus', refreshClock);
document.addEventListener('visibilitychange', refreshClock);

syncDay();
start.hidden = false;
