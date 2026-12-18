import { formatDiameter } from './rules.mjs';

const endpoint = '/.netlify/functions/bubble-leaderboard';
const tokenKey = 'moyu-time.bubble.player';
const bestKey = 'moyu-time.bubble.best';
const ranks = document.querySelector('#bubble-ranks');
const status = document.querySelector('#bubble-sync');
const record = document.querySelector('#bubble-best');
const { text } = siteLanguage;
const medals = ['🏅', '🥈', '🥉'];

let token;
let today;

function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // The current page can still remember and submit a score.
  }
}

function validScore(score, { largestScore }) {
  return Number.isInteger(score) && score > 0 && score <= largestScore;
}

function savedBest(day) {
  const score = Number(read(day.storageKey));
  return validScore(score, day) ? score : 0;
}

function playerToken() {
  if (token) return token;
  const saved = read(tokenKey);
  if (saved && /^[a-f0-9]{64}$/.test(saved)) {
    token = saved;
  } else {
    token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
    write(tokenKey, token);
  }
  return token;
}

function render() {
  if (!today) return;
  const { localBest, serverBest, board, failed } = today;
  const best = Math.max(localBest, serverBest);
  record.textContent = best ? `${formatDiameter(best)} cm` : '—';
  const entries = board?.entries ?? [];
  ranks.replaceChildren(...Array.from({ length: Math.max(medals.length, entries.length) }, (_, index) => {
    const player = entries[index];
    const row = document.createElement('li');
    const rank = document.createElement('span');
    const diameter = document.createElement('strong');
    const you = document.createElement('span');
    row.className = 'leaderboard-entry';
    rank.className = 'leaderboard-rank';
    rank.setAttribute('aria-hidden', 'true');
    rank.textContent = medals[index] ?? String(index + 1);
    diameter.className = 'leaderboard-score';
    you.className = 'leaderboard-you';
    you.textContent = text('你', 'You');
    diameter.textContent = player ? `${formatDiameter(player.score)} cm` : '—';
    row.toggleAttribute('data-you', Boolean(player?.isYou));
    if (player?.isYou) row.append(rank, diameter, you);
    else row.append(rank, diameter);
    return row;
  }));

  if (failed) {
    status.textContent = localBest > serverBest
      ? text('等待同步', 'Sync pending')
      : text('暂时无法更新', 'Update unavailable');
  } else if (board) {
    status.textContent = '';
  } else {
    status.textContent = text('读取榜单…', 'Loading leaderboard…');
  }
}

async function sync(day, refresh = false) {
  day.wantsRefresh ||= refresh;
  day.localBest = Math.max(day.localBest, savedBest(day));
  if (day.syncing) return;
  day.syncing = true;
  try {
    while (day === today && (day.localBest > day.serverBest || day.wantsRefresh)) {
      const score = day.localBest > day.serverBest ? day.localBest : null;
      day.wantsRefresh = false;
      const headers = { Authorization: `Bearer ${playerToken()}` };
      if (score !== null) headers['Content-Type'] = 'application/json';
      const response = await fetch(`${endpoint}?day=${day.date}`, {
        method: score === null ? 'GET' : 'POST',
        headers,
        body: score === null ? undefined : JSON.stringify({ score }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Leaderboard request failed');
      const data = await response.json();
      const best = data?.bestScore ?? 0;
      if (!Array.isArray(data?.entries) || (best !== 0 && !validScore(best, day)) || (score !== null && best < score)) {
        throw new Error('Invalid leaderboard response');
      }
      day.board = data;
      day.serverBest = Math.max(day.serverBest, best);
      if (day.serverBest > savedBest(day)) write(day.storageKey, day.serverBest);
    }
    day.failed = false;
  } catch {
    day.failed = true;
  } finally {
    day.syncing = false;
    if (day === today) render();
  }
}

export function showLeaderboard({ day, largestScore }) {
  today = {
    date: day,
    storageKey: `${bestKey}.${day}`,
    largestScore,
    localBest: 0,
    serverBest: 0,
    wantsRefresh: false,
    syncing: false,
    failed: false,
  };
  today.localBest = savedBest(today);
  render();
  void sync(today, true);
}

export function saveScore(score) {
  if (!validScore(score, today)) return false;
  const previousBest = Math.max(today.localBest, savedBest(today), today.serverBest);
  if (score <= previousBest) return false;

  today.localBest = score;
  write(today.storageKey, score);
  render();
  void sync(today);
  return true;
}

function refreshWhenVisible() {
  if (today && !document.hidden) void sync(today, true);
}

document.addEventListener('visibilitychange', refreshWhenVisible);
window.addEventListener('online', refreshWhenVisible);
window.addEventListener('pageshow', event => { if (event.persisted) refreshWhenVisible(); });
window.addEventListener('storage', event => { if (event.key === today?.storageKey) refreshWhenVisible(); });
window.setInterval(refreshWhenVisible, 15_000);
siteLanguage.onChange(render);
