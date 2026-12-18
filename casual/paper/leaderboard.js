const maxTime = 604800000;
const tokenKey = 'moyu-time.paper.player';
const ranks = document.getElementById('paper-ranks');
const bestNode = document.getElementById('paper-best');
const status = document.getElementById('paper-sync');
const { text } = siteLanguage;
const boards = {
  race: createBoard('/.netlify/functions/paper-leaderboard', 'moyu-time.paper.race.best', maxTime),
  timed: createBoard('/.netlify/functions/paper-timed-leaderboard', 'moyu-time.paper.timed.best', 10000),
};
let activeMode = 'practice';
let token;

function read(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function write(key, value) {
  try { localStorage.setItem(key, value); } catch { /* Keep the current session playable. */ }
}

function createBoard(endpoint, bestKey, maximum) {
  const saved = Number(read(bestKey));
  return {
    endpoint, bestKey, maximum,
    localBest: Number.isSafeInteger(saved) && saved > 0 && saved <= maximum ? saved : 0,
    serverBest: 0,
    entries: [], syncing: false, refreshRequested: false, failed: false, loaded: false,
  };
}

function playerToken() {
  if (token) return token;
  const saved = read(tokenKey);
  token = saved && /^[a-f0-9]{64}$/.test(saved)
    ? saved
    : Array.from(crypto.getRandomValues(new Uint8Array(32)), byte => byte.toString(16).padStart(2, '0')).join('');
  write(tokenKey, token);
  return token;
}

function formatScore(mode, score) {
  if (mode === 'timed') return text(`${score} 个`, `${score} ${score === 1 ? 'ball' : 'balls'}`);
  const milliseconds = maxTime - score + 1;
  const seconds = Math.floor(milliseconds / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}.${Math.floor(milliseconds % 1000 / 100)}`;
}

function render() {
  const board = boards[activeMode];
  if (!board) return;
  const best = Math.max(board.localBest, board.serverBest);
  bestNode.textContent = best ? formatScore(activeMode, best) : '—';
  ranks.replaceChildren(...Array.from({ length: 3 }, (_, index) => {
    const entry = board.entries[index];
    const row = document.createElement('li');
    const rank = document.createElement('span');
    const score = document.createElement('strong');
    row.className = 'leaderboard-entry';
    row.toggleAttribute('data-you', Boolean(entry?.isYou));
    rank.className = 'leaderboard-rank';
    rank.setAttribute('aria-hidden', 'true');
    rank.textContent = ['🏅', '🥈', '🥉'][index];
    score.className = 'leaderboard-score';
    score.textContent = entry ? formatScore(activeMode, entry.score) : '—';
    row.append(rank, score);
    if (entry?.isYou) {
      const you = document.createElement('span');
      you.className = 'leaderboard-you';
      you.textContent = text('你', 'You');
      row.append(you);
    }
    return row;
  }));
  status.textContent = board.failed
    ? board.localBest > board.serverBest ? text('等待同步', 'Sync pending') : text('暂时无法更新', 'Update unavailable')
    : board.loaded ? '' : text('读取榜单…', 'Loading leaderboard…');
}

async function sync(mode, refresh = false) {
  const board = boards[mode];
  if (!board) return;
  board.refreshRequested ||= refresh;
  const saved = Number(read(board.bestKey));
  if (Number.isSafeInteger(saved) && saved > 0 && saved <= board.maximum) board.localBest = Math.max(board.localBest, saved);
  if (board.syncing) return;
  board.syncing = true;
  try {
    while (board.refreshRequested || board.localBest > board.serverBest) {
      const score = board.localBest > board.serverBest ? board.localBest : null;
      board.refreshRequested = false;
      const headers = { Authorization: `Bearer ${playerToken()}` };
      if (score !== null) headers['Content-Type'] = 'application/json';
      const response = await fetch(board.endpoint, {
        method: score === null ? 'GET' : 'POST', headers,
        body: score === null ? undefined : JSON.stringify({ score }),
        signal: AbortSignal.timeout(8000),
      });
      if (!response.ok) throw new Error('Leaderboard unavailable');
      const data = await response.json();
      const valid = value => Number.isSafeInteger(value) && value > 0 && value <= board.maximum;
      if (!Array.isArray(data.entries) || data.entries.some(entry => !valid(entry.score)) || (data.bestScore !== null && !valid(data.bestScore)) || (score !== null && data.bestScore < score)) throw new Error('Invalid leaderboard response');
      board.entries = data.entries;
      board.serverBest = data.bestScore ?? 0;
      if (board.serverBest > board.localBest) {
        board.localBest = board.serverBest;
        write(board.bestKey, board.localBest);
      }
      board.loaded = true;
    }
    board.failed = false;
  } catch {
    board.failed = true;
  } finally {
    board.syncing = false;
    if (activeMode === mode) render();
  }
}

export function selectLeaderboard(mode) {
  activeMode = mode;
  render();
  if (boards[mode]) void sync(mode, true);
}

export function saveScore(mode, value) {
  const board = boards[mode];
  if (!board || !Number.isSafeInteger(value) || value < 1 || value > board.maximum) return;
  const score = mode === 'race' ? maxTime - value + 1 : value;
  if (score > board.localBest) {
    board.localBest = score;
    write(board.bestKey, score);
    render();
  }
  void sync(mode);
}

function refreshWhenVisible() {
  if (!document.hidden && boards[activeMode]) void sync(activeMode, true);
}
siteLanguage.onChange(render);
window.addEventListener('online', refreshWhenVisible);
window.addEventListener('pageshow', event => { if (event.persisted) refreshWhenVisible(); });
window.addEventListener('storage', event => { if (boards[activeMode]?.bestKey === event.key) refreshWhenVisible(); });
document.addEventListener('visibilitychange', refreshWhenVisible);
window.setInterval(refreshWhenVisible, 15000);
