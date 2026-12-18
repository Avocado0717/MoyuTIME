import { beijingDay, roundCount, suspects, takeTurn, validMove, viewGame } from './rules.mjs';
import { practicePuzzle } from './practice.mjs';

const endpoint = '/.netlify/functions/undercover';
const storageKey = 'moyu-undercover-player';
const practiceKey = 'moyu-undercover-practice';
const $ = id => document.getElementById(id);
const t = (zh, en) => siteLanguage.text(zh, en);
const say = pair => t(...pair);
const medals = [
  ['🏅', '第一名', 'First place'],
  ['🥈', '第二名', 'Second place'],
  ['🥉', '第三名', 'Third place'],
];

function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function saveStorage(key, value) {
  try { localStorage.setItem(key, value); } catch { /* The current tab remains playable. */ }
}

function playerToken() {
  const saved = readStorage(storageKey);
  if (/^[a-f0-9]{64}$/.test(saved ?? '')) return saved;
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  saveStorage(storageKey, token);
  return token;
}

const authorization = `Bearer ${playerToken()}`;
const speechAvailable = 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
let utterance;
let day = beijingDay();
let mode = 'loading';
let game = { phase: 'ready', version: 0 };
let board = null;
let practiceState;
let displayRound = 1;
let elapsedBaseline = 0;
let serverOffset = 0;
let busy = false;
let error = false;
let checkingBoard = false;
let boardUnavailable = false;

function element(tag, className) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  return node;
}

const cards = suspects.map(({ id }, index) => {
  const card = element('article', 'suspect-card');
  const button = element('button', 'suspect-select');
  const portrait = element('span', `portrait portrait-${id}`);
  const figure = element('span', 'portrait-figure');
  portrait.setAttribute('aria-hidden', 'true');
  for (const part of ['hair', 'body', 'neck', 'face', 'fringe']) {
    figure.append(element('span', `portrait-${part}`));
  }
  portrait.append(figure);
  const title = element('span', 'suspect-name');
  const name = element('span');
  const mark = element('span', 'suspect-mark');
  title.append(name, mark);
  const line = element('blockquote');
  button.type = 'button';
  button.append(portrait, title);
  button.addEventListener('click', () => submit({ action: 'vote', pick: index }));
  card.append(button, line);
  $('suspects').append(card);
  return { card, button, name, mark, line };
});

const roundButtons = Array.from({ length: roundCount }, (_, index) => {
  const button = element('button', 'case-button secondary');
  button.type = 'button';
  button.addEventListener('click', () => {
    stopSpeaking();
    displayRound = index + 1;
    renderRounds();
  });
  $('rounds').append(button);
  return button;
});

function formatTime(ms, precision) {
  const time = Math.max(0, Math.floor(ms / (precision === 3 ? 1 : 100)));
  const scale = 10 ** precision;
  const minutes = Math.floor(time / scale / 60);
  const seconds = Math.floor(time / scale) % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${String(time % scale).padStart(precision, '0')}`;
}

function renderTimer() {
  const active = game.phase !== 'ready' && game.phase !== 'solved';
  const elapsed = (game.elapsed ?? 0) + (active ? performance.now() - elapsedBaseline : 0);
  const value = formatTime(elapsed, game.phase === 'solved' ? 3 : 1);
  if ($('case-timer').value !== value) $('case-timer').value = value;
}

function renderBoard() {
  $('board-entries').replaceChildren(...medals.map(([symbol, zh, en], index) => {
    const player = board?.entries[index];
    const entry = element('li', 'leaderboard-entry');
    const rank = element('span', 'leaderboard-rank');
    rank.setAttribute('role', 'img');
    rank.setAttribute('aria-label', t(zh, en));
    rank.textContent = symbol;
    const score = element('strong', 'leaderboard-score');
    score.textContent = player ? formatTime(player.time, 3) : '—';
    entry.append(rank, score);
    if (!player) {
      const empty = element('span', 'visually-hidden');
      empty.textContent = t(' 暂无成绩', ' No time yet');
      score.append(empty);
    }
    if (player?.isYou) {
      entry.dataset.you = '';
      const you = element('span', 'leaderboard-you');
      you.textContent = t('你', 'You');
      entry.append(you);
    }
    return entry;
  }));
  let status = '';
  if (mode === 'loading') status = t('读取中…', 'Loading…');
  else if (mode === 'practice') status = t('试玩不计入榜单', 'Practice is unranked');
  else if (!board || boardUnavailable) status = t('暂时无法更新', 'Update unavailable');
  if ($('board-status').textContent !== status) $('board-status').textContent = status;
}

function renderRounds() {
  const ready = game.phase === 'ready';
  $('round-controls').hidden = ready;
  $('listen').hidden = !speechAvailable;
  $('listen').disabled = busy;
  $('listen').lastElementChild.textContent = utterance ? t('停止播放', 'Stop') : t('朗读本轮', 'Read aloud');
  roundButtons.forEach((button, index) => {
    button.textContent = t(`第 ${index + 1} 轮`, `Round ${index + 1}`);
    button.disabled = index >= game.round || busy;
    button.setAttribute('aria-pressed', String(index + 1 === displayRound));
  });

  cards.forEach(({ card, button, name, mark, line }, index) => {
    const eliminated = game.eliminated?.includes(index) ?? false;
    const found = game.found === index;
    const canVote = game.phase === 'vote' && !eliminated;
    card.toggleAttribute('data-eliminated', eliminated);
    card.toggleAttribute('data-found', found);
    button.disabled = !canVote || busy;
    name.textContent = say(suspects[index].name);
    mark.textContent = found ? t('卧底', 'Undercover') : eliminated ? t('已排除', 'Cleared') : canVote ? '↗' : '';
    button.setAttribute('aria-label', canVote
      ? t(`指认${name.textContent}为卧底`, `Vote for ${name.textContent}`)
      : [name.textContent, mark.textContent].filter(Boolean).join(' · '));
    line.hidden = ready;
    line.textContent = ready ? '' : say(game.rounds[displayRound - 1][index]);
  });
}

function feedbackText() {
  if (error) return t('刚才的操作未能确认，请重试。', 'The last action could not be confirmed. Try again.');
  switch (game.feedback) {
    case 'wrongVote':
      return game.exhausted
        ? t('这位是好人。你可以继续指认，或使用旁边的提示。', 'That person is a civilian. Vote again or use the hint.')
        : t(`这位是好人。第 ${game.round} 轮发言已展开。`, `That person is a civilian. Round ${game.round} is open.`);
    case 'wrongWord':
      return game.exhausted
        ? t('还没猜对。你可以继续猜词，或使用旁边的提示。', 'Keep guessing or use the hint.')
        : t(`还没猜对。第 ${game.round} 轮发言已展开。`, `That word is incorrect. Round ${game.round} is open.`);
    case 'found': return t('找对卧底了！再猜出好人的词就能破案。', 'You found the undercover player. Now guess the civilians’ word.');
    case 'hint': return t('提示已使用，本次用时不计入榜单。', 'Hint used. This time will stay off the leaderboard.');
    default: return '';
  }
}

function renderResult() {
  if (game.phase !== 'solved') return;
  function answer(label, value) {
    const group = element('div');
    const term = element('dt');
    term.textContent = label;
    const item = element('dd');
    item.textContent = value;
    group.append(term, item);
    return group;
  }
  $('case-answers').replaceChildren(
    answer(t('卧底', 'Undercover'), say(suspects[game.found].name)),
    answer(t('好人词', 'Civilian word'), say(game.answer.good)),
    answer(t('卧底词', 'Undercover word'), say(game.answer.other)),
  );
  $('result-note').textContent = game.usedHint || mode === 'practice'
    ? t('本次用时不参与排名。', 'This time is unranked.')
    : board
      ? board.entries.some(entry => entry.isYou)
        ? t('你的用时已登上今日榜单。', 'Your time is on today’s leaderboard.')
        : t('你的用时已记录。榜单显示最快的 3 位。', 'Your time is recorded. The board shows the three fastest solves.')
      : t('已记录用时，正在等待榜单同步。', 'Your time is saved and will sync when the leaderboard is available.');
}

function render() {
  const ready = game.phase === 'ready';
  const solved = game.phase === 'solved';
  const date = new Intl.DateTimeFormat(t('zh-CN', 'en'), {
    month: 'long', day: 'numeric', weekday: 'short', timeZone: 'UTC',
  }).format(new Date(day));
  $('case-date').dateTime = day;
  $('case-date').textContent = mode === 'practice' ? `${date} · ${t('试玩', 'Practice')}` : date;
  $('ready').hidden = !ready;
  $('ready-status').textContent = mode === 'loading'
    ? t('正在打开今日案件…', 'Opening today’s case…')
    : mode === 'practice'
      ? t('每日挑战暂不可用，可以先试玩。', 'The daily case is unavailable. You can play a practice case.')
      : t('开始后计时，读完每轮就可以作答。', 'The clock starts when you open the first round.');
  $('start').hidden = mode === 'loading';
  $('start').disabled = busy;
  $('start').firstElementChild.textContent = mode === 'practice' ? t('开始试玩', 'Start practice') : t('开始挑战', 'Start the challenge');
  $('case-feedback').textContent = feedbackText();
  $('case-feedback').hidden = !$('case-feedback').textContent;
  $('vote-instructions').hidden = game.phase !== 'vote';
  $('guess-form').hidden = game.phase !== 'word';
  $('guess-form').querySelector('button').disabled = busy;
  $('guess').readOnly = busy;
  $('guess').placeholder = t('输入你猜到的词', 'Enter your guess');
  $('case-result').hidden = !solved;
  $('hint').disabled = busy || !game.exhausted || game.usedHint || solved;
  $('hint').hidden = Boolean(game.usedHint);
  $('hint-text').hidden = !game.hint;
  $('hint-text').textContent = game.hint
    ? t(`卧底是${say(suspects[game.found].name)}。`, `The undercover player is ${say(suspects[game.found].name)}. `) + say(game.hint)
    : '';
  renderRounds();
  renderTimer();
  renderBoard();
  renderResult();
}

function stopSpeaking() {
  if (!utterance) return;
  utterance = null;
  speechSynthesis.cancel();
  renderRounds();
}

$('listen').addEventListener('click', () => {
  if (utterance) {
    stopSpeaking();
    return;
  }
  const lines = game.rounds[displayRound - 1];
  const next = new SpeechSynthesisUtterance(suspects.map(({ name }, index) => `${say(name)}. ${say(lines[index])}`).join(' '));
  next.lang = t('zh-CN', 'en-US');
  next.rate = 0.94;
  next.onend = next.onerror = () => {
    if (utterance !== next) return;
    utterance = null;
    renderRounds();
  };
  utterance = next;
  speechSynthesis.speak(next);
  renderRounds();
});

function receive(data) {
  const changedDay = data.day !== day;
  if (changedDay || data.game.version !== game.version || mode !== 'online') {
    stopSpeaking();
    displayRound = data.game.round ?? 1;
  }
  if (changedDay) $('guess').value = '';
  day = data.day;
  game = data.game;
  board = data.board;
  boardUnavailable = !board;
  mode = 'online';
  serverOffset = data.serverTime - Date.now();
  elapsedBaseline = performance.now();
}

async function request(move) {
  const headers = { Authorization: authorization };
  const options = { headers, cache: 'no-store', signal: AbortSignal.timeout(4000) };
  if (move) {
    options.method = 'POST';
    options.body = JSON.stringify({ ...move, day });
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(endpoint, options);
  if (response.status === 409 && move) return request();
  if (!response.ok) throw new Error('Daily case unavailable');
  const data = await response.json();
  if (!data?.day || !data.game || !Number.isFinite(data.serverTime)) throw new Error('No daily case');
  return data;
}

function openPractice() {
  mode = 'practice';
  day = beijingDay();
  board = null;
  try {
    const previous = JSON.parse(readStorage(practiceKey));
    practiceState = previous?.day === day ? previous?.state : null;
  } catch {
    practiceState = null;
  }
  game = viewGame(practiceState, practicePuzzle, Date.now());
  elapsedBaseline = performance.now();
  displayRound = game.round ?? 1;
}

async function refresh() {
  if (busy) return;
  busy = true;
  error = false;
  render();
  try {
    receive(await request());
  } catch {
    if (mode === 'loading' || (mode === 'practice' && beijingDay() !== day)) openPractice();
    else if (mode === 'online') boardUnavailable = true;
  } finally {
    busy = false;
    render();
  }
}

async function refreshBoard() {
  if (document.hidden || busy || checkingBoard || mode === 'loading') return;
  if (mode === 'practice' && game.phase !== 'ready') return;
  const previousGame = game;
  checkingBoard = true;
  try {
    const data = await request();
    if (busy || game !== previousGame) return;
    if (mode !== 'online' || data.day !== day || data.game.version !== game.version) {
      receive(data);
      render();
    } else {
      boardUnavailable = !data.board;
      board = data.board ?? board;
      renderBoard();
      renderResult();
    }
  } catch {
    if (!busy && game === previousGame && mode === 'online') {
      boardUnavailable = true;
      renderBoard();
    }
  } finally {
    checkingBoard = false;
  }
}

async function submit(fields) {
  const move = { ...fields, version: game.version };
  if (busy || !validMove(move)) return;
  const oldGame = game;
  busy = true;
  error = false;
  stopSpeaking();
  render();
  try {
    if (mode === 'practice') {
      const now = Date.now();
      if (beijingDay(now) !== day) {
        openPractice();
      } else {
        practiceState = takeTurn(practiceState, move, practicePuzzle, now);
        saveStorage(practiceKey, JSON.stringify({ day, state: practiceState }));
        game = viewGame(practiceState, practicePuzzle, now);
        displayRound = game.round ?? 1;
        elapsedBaseline = performance.now();
      }
    } else {
      receive(await request(move));
    }
  } catch {
    error = true;
  } finally {
    busy = false;
    if (move.action === 'word' && game.version !== oldGame.version) $('guess').value = '';
    render();
    if (!error && game.version !== oldGame.version) {
      if (game.phase === 'ready') $('start').focus();
      else if (game.phase === 'solved') $('result-title').focus();
      else if (game.round !== oldGame.round) roundButtons[game.round - 1].focus();
      else if (game.phase === 'word') $('guess-form').querySelector('label').focus();
      else $('vote-label').focus();
    } else if (error) {
      if (move.action === 'start') $('start').focus();
      if (move.action === 'vote') cards[move.pick].button.focus();
      if (move.action === 'word') $('guess').focus();
      if (move.action === 'hint') $('hint').focus();
    }
  }
}

$('guess-form').querySelector('label').tabIndex = -1;
$('start').addEventListener('click', () => submit({ action: 'start' }));
$('hint').addEventListener('click', () => submit({ action: 'hint' }));
$('guess-form').addEventListener('submit', event => {
  event.preventDefault();
  submit({ action: 'word', word: $('guess').value.trim() });
});
document.body.addEventListener('contextmenu', event => {
  if (event.target.closest('button, a')) event.preventDefault();
});
siteLanguage.onChange(() => { stopSpeaking(); render(); });
window.addEventListener('pagehide', stopSpeaking);

function checkDate() {
  const now = Date.now() + (mode === 'online' ? serverOffset : 0);
  if (beijingDay(now) !== day) refresh();
}
window.addEventListener('focus', checkDate);
window.addEventListener('online', refreshBoard);
document.addEventListener('visibilitychange', refreshBoard);
setInterval(refreshBoard, 15_000);
setInterval(checkDate, 30_000);
setInterval(renderTimer, 100);
refresh();
