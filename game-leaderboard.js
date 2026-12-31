'use strict';

function createGameLeaderboard({ gameId, scoreUnit }) {
  const endpoint = `/.netlify/functions/${gameId}-leaderboard`;
  const tokenKey = `moyu-time.${gameId}.player`;
  const pendingKey = `moyu-time.${gameId}.pending-score`;
  const refreshInterval = 15_000;
  const entries = document.querySelector(`#${gameId}-leaderboard-entries`);
  const status = document.querySelector(`#${gameId}-leaderboard-status`);
  const { text } = siteLanguage;
  const medals = [
    ['🏅', '第一名', 'First place', '1位', '1위'],
    ['🥈', '第二名', 'Second place', '2位', '2위'],
    ['🥉', '第三名', 'Third place', '3位', '3위'],
  ];

  let token;
  let data;
  let pending = readPending();
  let submitted = null;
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
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // The current page can still submit a score if storage is unavailable.
    }
  }

  function readPending() {
    const saved = read(pendingKey);
    return saved !== null && /^\d+$/.test(saved) && Number.isSafeInteger(Number(saved)) ? Number(saved) : null;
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
    entries.replaceChildren(...medals.map(([symbol, zh, en, ja, ko], index) => {
      const player = data?.entries[index];
      const entry = document.createElement('li');
      const medal = document.createElement('span');
      const points = document.createElement('strong');
      const unit = document.createElement('span');
      const you = document.createElement('span');
      entry.className = 'leaderboard-entry';
      medal.className = 'leaderboard-rank';
      points.className = 'leaderboard-score';
      medal.setAttribute('role', 'img');
      medal.setAttribute('aria-label', text(zh, en, ja, ko));
      medal.textContent = symbol;
      you.className = 'leaderboard-you';
      you.textContent = text('你', 'You', '自分', '나');
      points.textContent = player?.score ?? '—';
      unit.className = 'visually-hidden';
      unit.textContent = player
        ? scoreUnit(player.score)
        : text(' 暂无成绩', ' No score yet', ' 記録なし', ' 기록 없음');
      points.append(unit);
      entry.toggleAttribute('data-you', Boolean(player?.isYou));
      if (player?.isYou) entry.append(medal, points, you);
      else entry.append(medal, points);
      return entry;
    }));
  }

  function renderStatus() {
    if (failed && pending !== null) {
      status.textContent = text('等待同步', 'Sync pending', '同期待ち', '동기화 대기');
    } else if (failed) {
      status.textContent = text('暂时无法更新', 'Update unavailable', '更新できません', '업데이트 불가');
    } else if (!data) {
      status.textContent = text('读取中…', 'Loading…', '読込中…', '불러오는 중…');
    } else {
      status.textContent = '';
    }
  }

  async function sync(refresh = false) {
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
        if (!response.ok) throw new Error('Leaderboard request failed');
        const board = await response.json();
        if (!Array.isArray(board?.entries) ||
            (posting && (!Number.isSafeInteger(board.bestScore) || board.bestScore < score))) {
          throw new Error('Invalid leaderboard response');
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
  siteLanguage.onChange(() => {
    renderBoard();
    renderStatus();
  });
  renderBoard();
  void sync(true);

  return {
    submit(score) {
      if (submitted !== null && score <= submitted && pending === null) return;
      pending = Math.max(score, pending ?? 0, readPending() ?? 0);
      write(pendingKey, pending);
      void sync();
    },
    getRank(score) {
      if (!Number.isFinite(score) || score <= 0 || !data?.entries) return null;
      const list = data.entries;
      for (let i = 0; i < 3; i++) {
        const entry = list[i];
        if (!entry || score >= entry.score) return i + 1;
      }
      return null;
    },
    hasData() {
      return Boolean(data);
    },
  };
}
