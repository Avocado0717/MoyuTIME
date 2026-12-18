'use strict';

(() => {
  const endpoint = '/.netlify/functions/game-plays';
  const gameId = document.body.dataset.gameId;

  async function getCounts() {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error('Play counts unavailable');
    const data = await response.json();
    if (!data?.counts || typeof data.counts !== 'object') throw new Error('Invalid play counts');
    return data.counts;
  }

  function recordPageView() {
    if (typeof gameId !== 'string' || !gameId) return;
    void fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gameId }),
      keepalive: true,
    }).catch(() => {});
  }

  window.addEventListener('pageshow', recordPageView);
  window.moyuGamePlays = { getCounts };
})();
