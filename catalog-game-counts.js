'use strict';

(() => {
  const grid = document.querySelector('[data-game-catalog]');
  if (!grid) return;

  function pageViewsLabel(count) {
    return siteLanguage.text(
      `${count.toLocaleString()} 次访问`,
      `${count.toLocaleString()} visits`,
      `${count.toLocaleString()} プレイ`,
      `${count.toLocaleString()}회 플레이`,
    );
  }

  function updateCards(counts) {
    const cards = [...grid.querySelectorAll('[data-game-id]')];
    cards.sort((first, second) => {
      const firstCount = counts[first.dataset.gameId] || 0;
      const secondCount = counts[second.dataset.gameId] || 0;
      return secondCount - firstCount;
    });

    for (const card of cards) {
      const count = counts[card.dataset.gameId] || 0;
      let badge = card.querySelector('.game-page-views');
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'game-page-views';
        card.querySelector('.card-body > div').append(badge);
      }
      badge.textContent = pageViewsLabel(count);
    }

    grid.append(...cards);
  }

  window.moyuGamePlays.getCounts()
    .then(updateCards)
    .catch(() => {});
  siteLanguage.onChange(() => {
    window.moyuGamePlays.getCounts()
      .then(updateCards)
      .catch(() => {});
  });
})();
