import { saveScore, showLeaderboard } from './leaderboard.js';
import { formatDiameter, getBubbleChallenge, maxDiameter, readBubble } from './rules.mjs';

const stage = document.querySelector('#bubble-stage');
const date = document.querySelector('#bubble-day');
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
let challenge;
let audioContext;
let popNoise;

function prepareAudio() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;

  try {
    if (!audioContext) audioContext = new AudioContext();
    if (audioContext.state === 'suspended') void audioContext.resume().catch(() => {});
  } catch {
    audioContext = undefined;
  }
}

function playPop() {
  if (!audioContext || document.hidden) return;

  try {
    const start = audioContext.currentTime;
    if (!popNoise) {
      const buffer = audioContext.createBuffer(1, Math.ceil(audioContext.sampleRate * .09), audioContext.sampleRate);
      const samples = buffer.getChannelData(0);
      for (let index = 0; index < samples.length; index += 1) {
        samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length);
      }
      popNoise = buffer;
    }

    const noise = audioContext.createBufferSource();
    const filter = audioContext.createBiquadFilter();
    const noiseGain = audioContext.createGain();
    noise.buffer = popNoise;
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, start);
    filter.Q.setValueAtTime(.75, start);
    noiseGain.gain.setValueAtTime(.0001, start);
    noiseGain.gain.exponentialRampToValueAtTime(.12, start + .006);
    noiseGain.gain.exponentialRampToValueAtTime(.0001, start + .09);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(audioContext.destination);
    noise.start(start);
    noise.stop(start + .095);

    const tone = audioContext.createOscillator();
    const toneGain = audioContext.createGain();
    tone.type = 'sine';
    tone.frequency.setValueAtTime(410, start);
    tone.frequency.exponentialRampToValueAtTime(115, start + .085);
    toneGain.gain.setValueAtTime(.0001, start);
    toneGain.gain.exponentialRampToValueAtTime(.18, start + .004);
    toneGain.gain.exponentialRampToValueAtTime(.0001, start + .095);
    tone.connect(toneGain);
    toneGain.connect(audioContext.destination);
    tone.start(start);
    tone.stop(start + .1);
  } catch {
    // Sound is optional. The game keeps running if Web Audio is unavailable.
  }
}

function syncDay() {
  const next = getBubbleChallenge();
  if (next.day === challenge?.day) return false;

  if (frame !== undefined) cancelAnimationFrame(frame);
  frame = undefined;
  hold = undefined;
  gum = 1;
  challenge = next;
  date.dateTime = next.day;
  date.textContent = next.day;
  resetReading();
  renderGum();
  showLeaderboard(next);
  return true;
}

function renderGum() {
  if (gumCount.textContent !== String(gum)) gumCount.textContent = String(gum);
  add.disabled = Boolean(hold) || gum >= challenge.profiles.length;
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
      if (gum === challenge.profiles.length) {
        feedback.textContent = text('糖太多了，减一颗再试。', 'Too much gum. Remove a piece to blow a bubble.');
      } else if (gum > challenge.optimalGum) {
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
  const sample = readBubble(hold.profile, now - hold.started);
  setReading(sample.popped ? 0 : sample.score, sample.score / maxDiameter);
  if (sample.popped) {
    hold.finished = true;
    playPop();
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
  syncDay();
  if (hold) return false;

  prepareAudio();
  const profile = challenge.profiles[gum - 1];
  hold = {
    input,
    profile,
    started: performance.now(),
    finished: !profile.maxScore,
  };
  renderGum();
  if (hold.finished) {
    setReading(0, 0);
    changeState('blocked');
  } else {
    update(hold.started);
    frame = requestAnimationFrame(advance);
  }
  return true;
}

function finish(input, cancelled = false) {
  if (syncDay()) return;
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
  syncDay();
  if (hold) return;
  const next = gum + delta;
  if (next < 1 || next > challenge.profiles.length) return;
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
  else syncDay();
});
window.addEventListener('pageshow', syncDay);
window.setInterval(syncDay, 1000);

add.addEventListener('click', () => changeGum(1));
remove.addEventListener('click', () => changeGum(-1));
siteLanguage.onChange(() => {
  renderState();
  renderGum();
});
syncDay();
