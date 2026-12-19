import { challengeSeconds, decodeScore, minScore } from './rules.mjs';

const endpoint = '/.netlify/functions/odd-color-leaderboard';
const tokenKey = 'moyu-time.odd-color.player';
const preview = location.protocol === 'file:';
const ranks = document.querySelector('#color-ranks');
const best = document.querySelector('#color-best');
const status = document.querySelector('#color-sync');
const { text } = siteLanguage;
const medals = [
  ['🏅', '第一名', 'First place'],
  ['🥈', '第二名', 'Second place'],
  ['🥉', '第三名', 'Third place'],
];
let today;
let token;

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function write(key, value) {
  try { localStorage.setItem(key, value); } catch { /* The best score remains in memory. */ }
}

function validScore(score) {
  return Number.isSafeInteger(score) && score >= minScore;
}

function savedBest(day) {
  const score = Number(read(day.storageKey));
  return validScore(score) ? score : 0;
}

function playerToken() {
  if (token) return token;
  const saved = read(tokenKey);
  if (/^[a-f0-9]{64}$/.test(saved ?? '')) return token = saved;
  token = Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  write(tokenKey, token);
  return token;
}

function renderBoard() {
  if (!today) return;
  const { localBest, serverBest, entries, failed } = today;
  const record = Math.max(localBest, serverBest);
  best.textContent = record ? decodeScore(record).cleared : '—';
  ranks.replaceChildren(...medals.map(([symbol, zh, en], index) => {
    const player = entries?.[index];
    const item = document.createElement('li');
    const rank = document.createElement('span');
    const points = document.createElement('strong');
    const unit = document.createElement('span');
    item.className = 'leaderboard-entry';
    rank.className = 'leaderboard-rank';
    rank.textContent = symbol;
    rank.setAttribute('role', 'img');
    rank.setAttribute('aria-label', text(zh, en));
    points.className = 'leaderboard-score';
    const cleared = player ? decodeScore(player.score).cleared : null;
    points.textContent = cleared ?? '—';
    unit.className = 'visually-hidden';
    unit.textContent = player
      ? text(' 关', cleared === 1 ? ' round cleared' : ' rounds cleared')
      : text(' 暂无成绩', ' No score yet');
    points.append(unit);
    item.append(rank, points);
    if (player?.isYou) {
      const you = document.createElement('span');
      you.className = 'leaderboard-you';
      you.textContent = text('你', 'You');
      item.setAttribute('data-you', '');
      item.append(you);
    }
    return item;
  }));

  let message = '';
  if (preview) message = text('本地试玩', 'Local preview');
  else if (failed) message = localBest > serverBest ? text('等待同步', 'Sync pending') : text('暂时无法更新', 'Update unavailable');
  else if (!entries) message = text('读取榜单…', 'Loading leaderboard…');
  else if (!entries.length) message = text('今天还没有成绩。', 'No scores yet today.');
  if (status.textContent !== message) status.textContent = message;
}

async function sync(day, refresh = false) {
  day.localBest = Math.max(day.localBest, savedBest(day));
  if (preview) {
    renderBoard();
    return;
  }

  day.wantsRefresh ||= refresh;
  if (day.syncing) return;
  day.syncing = true;
  try {
    while (day.localBest > day.serverBest || (day === today && day.wantsRefresh)) {
      const score = day.localBest > day.serverBest ? day.localBest : 0;
      day.wantsRefresh = false;
      const headers = { Authorization: `Bearer ${playerToken()}` };
      if (score) headers['Content-Type'] = 'application/json';
      const response = await fetch(`${endpoint}?seconds=${challengeSeconds}&day=${day.date}`, {
        method: score ? 'POST' : 'GET',
        headers,
        body: score ? JSON.stringify({ score }) : undefined,
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Leaderboard request failed');
      const data = await response.json();
      const serverBest = data?.bestScore ?? 0;
      if (!Array.isArray(data?.entries) || !data.entries.every(entry => validScore(entry?.score) && typeof entry.isYou === 'boolean') ||
          (serverBest !== 0 && !validScore(serverBest)) || serverBest < score) {
        throw new Error('Invalid leaderboard response');
      }
      day.entries = data.entries;
      day.serverBest = Math.max(day.serverBest, serverBest);
      if (day.serverBest > savedBest(day)) write(day.storageKey, day.serverBest);
    }
    day.failed = false;
  } catch {
    day.failed = true;
  } finally {
    day.syncing = false;
    if (day === today) renderBoard();
  }
}

function leaderboardFor(date) {
  const day = { date, storageKey: `moyu-time.odd-color.best.${challengeSeconds}s.${date}`, localBest: 0, serverBest: 0 };
  day.localBest = savedBest(day);
  return day;
}

export function showLeaderboard(date) {
  today = leaderboardFor(date);
  renderBoard();
  void sync(today, true);
}

export function saveScore(date, score) {
  if (!validScore(score)) return;
  const day = date === today?.date ? today : leaderboardFor(date);
  const record = Math.max(day.localBest, savedBest(day));
  if (score > Math.max(record, day.serverBest)) write(day.storageKey, score);
  day.localBest = Math.max(record, score);
  if (day === today) renderBoard();
  void sync(day);
}

function refreshWhenVisible() {
  if (today && !document.hidden) void sync(today, true);
}

document.addEventListener('visibilitychange', refreshWhenVisible);
window.addEventListener('online', refreshWhenVisible);
window.addEventListener('pageshow', event => { if (event.persisted) refreshWhenVisible(); });
window.addEventListener('storage', event => { if (event.key === today?.storageKey) refreshWhenVisible(); });
if (!preview) window.setInterval(refreshWhenVisible, 15_000);
siteLanguage.onChange(renderBoard);
