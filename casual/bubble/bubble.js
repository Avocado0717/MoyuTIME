import { saveScore } from './leaderboard.js';
import { formatDiameter, gumProfiles, maxDiameter, readBubble } from './rules.mjs';

const stage = document.querySelector('#bubble-stage');
const diameter = document.querySelector('#bubble-size');
const blow = document.querySelector('#bubble-blow');
const blowLabel = document.querySelector('#bubble-blow-label');
const feedback = document.querySelector('#bubble-feedback');
const gumCount = document.querySelector('#bubble-gum-count');
const add = document.querySelector('#bubble-add');
const remove = document.querySelector('#bubble-remove');
const { text } = siteLanguage;

let gum = 1;
let hold;
let frame;
let state = 'ready';
let result = 0;
let record = false;

function renderGum() {
  if (gumCount.textContent !== String(gum)) gumCount.textContent = String(gum);
  add.disabled = Boolean(hold) || gum >= gumProfiles.length;
  remove.disabled = Boolean(hold) || gum <= 1;
}

function setReading(score, scale) {
  const progress = score / maxDiameter;
  const value = formatDiameter(score);
  if (diameter.textContent !== value) diameter.textContent = value;
  stage.style.setProperty('--bubble-scale', scale);
  stage.style.setProperty('--bubble-depth', `${progress * 45}cqw`);
  stage.style.setProperty('--bubble-glint-top', `${12 + progress * 7}%`);
  stage.style.setProperty('--bubble-glint-left', `${13 + progress * 11}%`);
  stage.style.setProperty('--bubble-glint-right', `${9 + progress * 7}%`);
  stage.style.setProperty('--bubble-glint-bottom', `${13 + progress * 5}%`);
}

function renderState() {
  stage.dataset.state = state;
  blow.classList.toggle('is-held', Boolean(hold && !hold.finished));
  feedback.dataset.tone = ['blocked', 'popped'].includes(state) ? 'warning' : 'normal';
  blowLabel.textContent = state === 'blowing'
    ? text('松手记成绩', 'Release to score')
    : text('长按吹泡泡', 'Hold to blow');

  switch (state) {
    case 'popped':
      feedback.textContent = text('啪！泡泡爆了，这轮不计分。', 'Pop! The bubble burst. No score this round.');
      break;
    case 'blocked':
      feedback.textContent = text('吹不起来。先减一颗糖。', 'No bubble. Remove a piece of gum first.');
      break;
    case 'saved':
      feedback.textContent = record
        ? text(`新纪录！${formatDiameter(result)} cm`, `New record! ${formatDiameter(result)} cm`)
        : text(`这轮吹到了 ${formatDiameter(result)} cm。`, `You blew a ${formatDiameter(result)} cm bubble.`);
      break;
    case 'ready':
      if (gum === gumProfiles.length) {
        feedback.textContent = text('糖太多了，减一颗再试。', 'Too much gum. Remove a piece to blow a bubble.');
      } else if (gum === gumProfiles.length - 1) {
        feedback.textContent = text('有点撑，吹得慢，泡泡也小。', 'Your mouth is full. Bubbles grow slowly and stay small.');
      } else {
        feedback.textContent = '';
      }
      break;
    default:
      feedback.textContent = '';
  }
}

function changeState(next) {
  if (state === next) return;
  state = next;
  renderState();
}

function resetReading() {
  setReading(0, 0);
  state = 'ready';
  renderState();
}

function update(now) {
  const sample = readBubble(hold.profile, now - hold.started, hold.burstAt);
  setReading(sample.popped ? 0 : sample.score, sample.score / maxDiameter);
  if (sample.popped) {
    hold.finished = true;
    changeState('popped');
  } else {
    changeState('blowing');
  }
  return sample.score;
}

function advance(now) {
  frame = undefined;
  if (!hold || hold.finished) return;
  update(now);
  if (!hold.finished) frame = requestAnimationFrame(advance);
}

function start(input) {
  if (hold) return false;

  const profile = gumProfiles[gum - 1];
  hold = {
    input,
    profile,
    started: performance.now(),
    burstAt: .9 + Math.random() * .1,
    finished: !profile.maxScore,
  };
  renderGum();
  if (hold.finished) {
    setReading(0, 0);
    changeState('blocked');
  } else {
    update(hold.started);
    window.moyuGamePlays?.record('bubble');
    frame = requestAnimationFrame(advance);
  }
  return true;
}

function finish(input, cancelled = false) {
  if (!hold || hold.input !== input) return;

  if (frame !== undefined) cancelAnimationFrame(frame);
  frame = undefined;
  if (!hold.finished) {
    if (cancelled) {
      resetReading();
    } else {
      result = update(performance.now());
      if (!hold.finished) {
        if (result > 0) {
          record = saveScore(result);
          changeState('saved');
        } else {
          resetReading();
        }
      }
    }
  }
  hold = undefined;
  renderState();
  renderGum();
}

function changeGum(delta) {
  if (hold) return;
  const next = gum + delta;
  if (next < 1 || next > gumProfiles.length) return;
  gum = next;
  resetReading();
  renderGum();
}

blow.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.button !== 0) return;
  if (start(event.pointerId)) blow.setPointerCapture(event.pointerId);
});
blow.addEventListener('pointerup', event => finish(event.pointerId));
blow.addEventListener('pointercancel', event => finish(event.pointerId, true));
blow.addEventListener('lostpointercapture', event => finish(event.pointerId, true));
blow.addEventListener('contextmenu', event => event.preventDefault());

function isBlowKey(key) {
  return key === ' ' || key === 'Enter';
}

blow.addEventListener('keydown', event => {
  if (!isBlowKey(event.key)) return;
  event.preventDefault();
  if (!event.repeat) start(event.key);
});
blow.addEventListener('keyup', event => {
  if (!isBlowKey(event.key)) return;
  event.preventDefault();
  finish(event.key);
});

function cancelHold() {
  if (hold) finish(hold.input, true);
}

blow.addEventListener('blur', () => {
  if (hold && typeof hold.input === 'string') cancelHold();
});
window.addEventListener('blur', cancelHold);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelHold();
});

add.addEventListener('click', () => changeGum(1));
remove.addEventListener('click', () => changeGum(-1));
siteLanguage.onChange(() => {
  renderState();
  renderGum();
});
renderState();
renderGum();
