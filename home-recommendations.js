'use strict';

(() => {
  const grid = document.querySelector('#home-game-grid');
  if (!grid) return;

  const tabs = [...document.querySelectorAll('.category-tab[data-category]')];
  const casualGroup = document.querySelector('.sort-pills[data-group="casual"]');
  const challengeGroup = document.querySelector('.sort-pills[data-group="challenge"]');
  const sortButtons = [...document.querySelectorAll('.sort-pill[data-sort]')];
  const subButtons = [...document.querySelectorAll('.sort-pill[data-subcategory]')];
  const noteEl = document.querySelector('#category-note');
  const countEl = document.querySelector('#category-count');
  const emptyEl = document.querySelector('#home-empty');

  const VALID_CATEGORIES = new Set(tabs.map(tab => tab.dataset.category));
  const VALID_SUBCATEGORIES = new Set(subButtons.map(btn => btn.dataset.subcategory));
  const NOTES = {
    casual: { zh: '随时开一局，想重来就重来', en: 'Jump in anytime, replay freely' },
    daily: { zh: '每天 00:00 更新（北京时间）', en: 'Refreshes daily at 00:00 UTC+8' },
    duel: { zh: '代表你的国家或地区出战', en: 'Play for your country or region' },
  };

  let activeCategory = 'casual';
  let activeSort = 'popular';
  let activeSubcategory = 'duel';
  let countsByGame = {};
  let countsLoaded = false;

  const cardMap = new Map(
    [...grid.querySelectorAll('.home-card[data-game-id]')].map(card => [card.dataset.gameId, card]),
  );

  function readHashState() {
    const raw = window.location.hash.replace(/^#/, '');
    if (raw === 'daily' || raw === 'challenge/daily') {
      return { category: 'challenge', subcategory: 'daily' };
    }
    if (raw === 'challenge' || raw === 'world' || raw === 'duel' || raw === 'challenge/duel') {
      return { category: 'challenge', subcategory: 'duel' };
    }
    return { category: 'casual', subcategory: activeSubcategory };
  }

  function writeHashState() {
    const targetHash = activeCategory === 'challenge'
      ? `#challenge/${activeSubcategory}`
      : '';
    if (window.location.hash !== targetHash) {
      history.replaceState(null, '', targetHash || window.location.pathname + window.location.search);
    }
  }

  function formatCompactCount(count) {
    if (!Number.isSafeInteger(count) || count < 0) return '0';
    if (count >= 1_000_000) {
      const value = count / 1_000_000;
      return `${value >= 10 ? Math.round(value) : value.toFixed(1).replace(/\.0$/, '')}M`;
    }
    if (count >= 10_000) return `${Math.round(count / 1000)}K`;
    if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}K`;
    return String(count);
  }

  function countFor(card) {
    const value = countsByGame[card.dataset.gameId];
    return Number.isSafeInteger(value) && value > 0 ? value : 0;
  }

  function orderFor(card) {
    const value = Number(card.dataset.order);
    return Number.isFinite(value) ? value : 9999;
  }

  function updateCardPlays(card) {
    const plays = card.querySelector('.home-card-plays');
    const valueEl = card.querySelector('.plays-value');
    if (!plays || !valueEl) return;

    const count = countFor(card);
    valueEl.textContent = countsLoaded ? formatCompactCount(count) : '—';
    const label = siteLanguage.text(
      `${count.toLocaleString()} 次访问`,
      `${count.toLocaleString()} visits`,
    );
    plays.setAttribute('aria-label', label);
  }

  function compareByPopularity(first, second) {
    const diff = countFor(second) - countFor(first);
    return diff !== 0 ? diff : orderFor(first) - orderFor(second);
  }

  function compareByNewest(first, second) {
    return orderFor(first) - orderFor(second);
  }

  function compareByOldest(first, second) {
    return orderFor(second) - orderFor(first);
  }

  function render() {
    const allCards = [...cardMap.values()];

    for (const tab of tabs) {
      const selected = tab.dataset.category === activeCategory;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      if (selected) grid.setAttribute('aria-labelledby', tab.id);
    }

    const isCasual = activeCategory === 'casual';
    if (casualGroup) casualGroup.hidden = !isCasual;
    if (challengeGroup) challengeGroup.hidden = isCasual;

    for (const button of sortButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.sort === activeSort));
    }
    for (const button of subButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.subcategory === activeSubcategory));
    }

    let visible;
    if (isCasual) {
      visible = allCards.filter(card => card.dataset.category === 'casual');
      const comparator = activeSort === 'newest'
        ? compareByNewest
        : activeSort === 'oldest'
          ? compareByOldest
          : compareByPopularity;
      visible.sort(comparator);
    } else {
      visible = allCards.filter(
        card => card.dataset.category === 'challenge' && card.dataset.subcategory === activeSubcategory,
      );
      visible.sort(compareByPopularity);
    }

    const visibleSet = new Set(visible);
    const hidden = allCards.filter(card => !visibleSet.has(card));
    for (const card of visible) {
      card.hidden = false;
      updateCardPlays(card);
    }
    for (const card of hidden) {
      card.hidden = true;
    }
    grid.append(...visible, ...hidden);

    if (emptyEl) {
      emptyEl.hidden = visible.length > 0;
    }

    if (noteEl) {
      const note = isCasual ? NOTES.casual : (NOTES[activeSubcategory] || NOTES.duel);
      noteEl.textContent = siteLanguage.text(note.zh, note.en);
    }
    if (countEl) {
      const shown = visible.length;
      countEl.textContent = siteLanguage.text(`${shown} 款`, `${shown} ${shown === 1 ? 'game' : 'games'}`);
    }
  }

  function selectCategory(next, updateHash = true) {
    if (!VALID_CATEGORIES.has(next)) return;
    activeCategory = next;
    render();
    if (updateHash) writeHashState();
  }

  function selectSubcategory(next, updateHash = true) {
    if (!VALID_SUBCATEGORIES.has(next)) return;
    activeSubcategory = next;
    render();
    if (updateHash) writeHashState();
  }

  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => selectCategory(tab.dataset.category));
    tab.addEventListener('keydown', event => {
      let targetIndex = null;
      if (event.key === 'ArrowRight') targetIndex = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') targetIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') targetIndex = 0;
      else if (event.key === 'End') targetIndex = tabs.length - 1;
      if (targetIndex === null) return;
      event.preventDefault();
      const target = tabs[targetIndex];
      target.focus();
      selectCategory(target.dataset.category);
    });
  }

  for (const button of sortButtons) {
    button.addEventListener('click', () => {
      const next = button.dataset.sort;
      if (!next || next === activeSort) return;
      activeSort = next;
      render();
    });
  }

  for (const button of subButtons) {
    button.addEventListener('click', () => {
      const next = button.dataset.subcategory;
      if (!next || next === activeSubcategory) return;
      selectSubcategory(next);
    });
  }

  window.addEventListener('hashchange', () => {
    const state = readHashState();
    activeCategory = state.category;
    activeSubcategory = state.subcategory;
    render();
  });

  siteLanguage.onChange(render);

  async function refreshCounts() {
    try {
      countsByGame = await window.moyuGamePlays.getCounts();
      countsLoaded = true;
    } catch {
      countsLoaded = false;
    }
    render();
  }

  const initial = readHashState();
  activeCategory = initial.category;
  activeSubcategory = initial.subcategory;
  render();
  void refreshCounts();
  window.addEventListener('pageshow', event => {
    if (event.persisted) void refreshCounts();
  });
})();
