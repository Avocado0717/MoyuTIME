'use strict';

(() => {
  const endpoint = '/.netlify/functions/daily-leaderboard';
  const tokenKey = 'moyu-time.daily-eyeball.player';
  const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' }).format(new Date());
  let dayKey = today();
  let pendingKey = `moyu-time.daily-eyeball.pending-score:${dayKey}`;
  const refreshInterval = 15_000;
  const entries = document.querySelector('#daily-leaderboard-entries');
  const status = document.querySelector('#daily-leaderboard-status');
  const { text } = siteLanguage;

  let token;
  let data;
  let pending = readPending();
  let submitted = null;
  let wantsRefresh = false;
  let syncing = false;
  let failed = false;

  function refreshDay() {
    const nextDay = today();
    if (nextDay === dayKey) return;
    dayKey = nextDay;
    pendingKey = `moyu-time.daily-eyeball.pending-score:${dayKey}`;
    data = undefined;
    submitted = null;
    pending = readPending();
    renderBoard();
  }

  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }

  function write(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // Keep the score in memory when browser storage is unavailable.
    }
  }

  function readPending() {
    const saved = read(pendingKey);
    return saved !== null && /^\d+$/.test(saved) && Number.isSafeInteger(Number(saved))
      ? Number(saved) : null;
  }

  function playerToken() {
    if (token) return token;
    const saved = read(tokenKey);
    if (saved && /^[a-f0-9]{64}$/.test(saved)) token = saved;
    else {
      const random = crypto.getRandomValues(new Uint8Array(32));
      token = Array.from(random, byte => byte.toString(16).padStart(2, '0')).join('');
      write(tokenKey, token);
    }
    return token;
  }

  function renderBoard() {
    entries.replaceChildren(...Array.from({ length: 5 }, (_, index) => {
      const player = data?.entries[index];
      const item = document.createElement('li');
      const rank = document.createElement('span');
      const points = document.createElement('strong');
      const you = document.createElement('span');
      item.className = 'leaderboard-entry';
      rank.className = 'leaderboard-rank';
      points.className = 'leaderboard-score';
      rank.textContent = ['🥇', '🥈', '🥉', '4', '5'][index];
      you.className = 'leaderboard-you';
      you.textContent = text('你', 'You');
      points.textContent = player ? `${(player.score / 10).toFixed(1)} / 300` : '—';
      item.toggleAttribute('data-you', Boolean(player?.isYou));
      if (player?.isYou) item.append(rank, points, you);
      else item.append(rank, points);
      return item;
    }));
  }

  function renderStatus() {
    if (failed && pending !== null) status.textContent = text('等待同步', 'Sync pending');
    else if (failed) status.textContent = text('暂时无法更新', 'Update unavailable');
    else if (!data) status.textContent = text('读取中…', 'Loading…');
    else status.textContent = '';
  }

  async function sync(refresh = false) {
    refreshDay();
    wantsRefresh ||= refresh;
    if (syncing || (pending === null && !wantsRefresh)) return;

    syncing = true;
    failed = false;
    renderStatus();
    try {
      while (pending !== null || wantsRefresh) {
        const posting = pending !== null;
        const score = pending;
        wantsRefresh = false;
        const headers = new Headers();
        headers.set('Authorization', `Bearer ${playerToken()}`);
        if (posting) {
          headers.set('Content-Type', 'application/json');
        }
        const response = await fetch(endpoint, {
          method: posting ? 'POST' : 'GET',
          headers,
          body: posting ? JSON.stringify({ score }) : undefined,
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error('Daily leaderboard request failed');
        const board = await response.json();
        if (!Array.isArray(board?.entries) ||
            (posting && (!Number.isSafeInteger(board.bestScore) || board.bestScore < score))) {
          throw new Error('Invalid daily leaderboard response');
        }
        data = board;
        if (posting) {
          submitted = data.bestScore;
          if (pending <= submitted) pending = null;
          const saved = readPending();
          if (saved !== null && saved <= submitted) write(pendingKey, null);
        }
        renderBoard();
      }
    } catch {
      failed = true;
      wantsRefresh = false;
    } finally {
      syncing = false;
      renderStatus();
    }
  }

  function refreshWhenVisible() {
    if (!document.hidden) void sync(true);
  }

  document.addEventListener('visibilitychange', refreshWhenVisible);
  window.addEventListener('online', refreshWhenVisible);
  window.addEventListener('pageshow', event => { if (event.persisted) refreshWhenVisible(); });
  window.setInterval(refreshWhenVisible, refreshInterval);
  siteLanguage.onChange(() => { renderBoard(); renderStatus(); });
  renderBoard();
  void sync(true);

  window.moyuDailyLeaderboard = {
    submit(score) {
      if (!Number.isSafeInteger(score) || score < 0 || score > 3000) return;
      if (submitted !== null && score <= submitted && pending === null) return;
      pending = Math.max(score, pending ?? 0, readPending() ?? 0);
      write(pendingKey, pending);
      void sync();
    },
  };
})();
