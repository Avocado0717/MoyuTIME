import { formatDiameter, largestScore } from './rules.mjs';

const endpoint = '/.netlify/functions/bubble-leaderboard';
const tokenKey = 'moyu-time.bubble.player';
const bestKey = 'moyu-time.bubble.best';
const ranks = document.querySelector('#bubble-ranks');
const status = document.querySelector('#bubble-sync');
const record = document.querySelector('#bubble-best');
const { text } = siteLanguage;
const medals = ['🏅', '🥈', '🥉'];

let token;
let board;
let localBest = savedBest();
let serverBest = 0;
let wantsRefresh = false;
let syncing = false;
let failed = false;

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

function validScore(score) {
  return Number.isInteger(score) && score > 0 && score <= largestScore;
}

function savedBest() {
  const score = Number(read(bestKey));
  return validScore(score) ? score : 0;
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
  const best = Math.max(localBest, serverBest);
  record.textContent = best ? `${formatDiameter(best)} cm` : '—';
  const entries = board?.entries ?? [];
  ranks.replaceChildren(...Array.from({ length: Math.max(medals.length, entries.length) }, (_, index) => {
    const player = entries[index];
    const row = document.createElement('li');
    const rank = document.createElement('span');
    const diameter = document.createElement('strong');
    const label = document.createElement('span');
    rank.className = medals[index] ? 'bubble-medal' : 'bubble-rank';
    rank.setAttribute('aria-hidden', 'true');
    rank.textContent = medals[index] ?? String(index + 1);
    const playerName = player?.isYou ? text('你', 'You') : player ? text(`玩家 ${player.code}`, `Player ${player.code}`) : '';
    label.className = 'visually-hidden';
    label.textContent = text(`第 ${index + 1} 名 ${playerName} `, `Rank ${index + 1} ${playerName} `);
    if (playerName) row.title = playerName;
    if (player?.isYou) row.dataset.you = '';
    diameter.textContent = player ? `${formatDiameter(player.score)} cm` : '—';
    row.append(rank, label, diameter);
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

async function sync(refresh = false) {
  wantsRefresh ||= refresh;
  localBest = Math.max(localBest, savedBest());
  if (syncing) return;
  syncing = true;
  try {
    while (localBest > serverBest || wantsRefresh) {
      const score = localBest > serverBest ? localBest : null;
      wantsRefresh = false;
      const headers = { Authorization: `Bearer ${playerToken()}` };
      if (score !== null) headers['Content-Type'] = 'application/json';
      const response = await fetch(endpoint, {
        method: score === null ? 'GET' : 'POST',
        headers,
        body: score === null ? undefined : JSON.stringify({ score }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Leaderboard request failed');
      const data = await response.json();
      const best = data?.bestScore ?? 0;
      if (!Array.isArray(data?.entries) || (best !== 0 && !validScore(best)) || (score !== null && best < score)) {
        throw new Error('Invalid leaderboard response');
      }
      board = data;
      serverBest = Math.max(serverBest, best);
      if (serverBest > savedBest()) write(bestKey, serverBest);
    }
    failed = false;
  } catch {
    failed = true;
  } finally {
    syncing = false;
    render();
  }
}

export function saveScore(score) {
  if (!validScore(score)) return false;
  const previousBest = Math.max(localBest, savedBest(), serverBest);
  if (score <= previousBest) return false;

  localBest = score;
  write(bestKey, score);
  render();
  void sync();
  return true;
}

function refreshWhenVisible() {
  if (!document.hidden) void sync(true);
}

document.addEventListener('visibilitychange', refreshWhenVisible);
window.addEventListener('online', refreshWhenVisible);
window.addEventListener('pageshow', event => { if (event.persisted) refreshWhenVisible(); });
window.addEventListener('storage', event => { if (event.key === bestKey) refreshWhenVisible(); });
window.setInterval(refreshWhenVisible, 15_000);
siteLanguage.onChange(render);
render();
void sync(true);
