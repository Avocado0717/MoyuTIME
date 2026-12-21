'use strict';

(() => {
  const grid = document.querySelector('#recommendations');
  const registryUrl = 'game-registry.json';

  async function loadRegistry() {
    const response = await fetch(registryUrl, {
      cache: 'no-cache',
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error('Game list unavailable');
    const games = await response.json();
    if (!Array.isArray(games)) throw new Error('Invalid game list');
    return games;
  }

  function artElement(game) {
    const art = document.createElement('div');
    art.className = `card-art art-${game.art || 'plain'}`;
    art.setAttribute('aria-hidden', 'true');

    if (game.art === 'flight') {
      const pig = document.createElement('img');
      pig.src = 'casual/flight/pig.webp';
      pig.alt = '';
      pig.width = 164;
      pig.height = 164;
      art.append(pig);
    } else if (game.art === 'daily') {
      const target = document.createElement('div');
      target.className = 'art-target';
      for (const className of ['target-ring', 'target-point', 'target-guess']) {
        const mark = document.createElement('span');
        mark.className = className;
        target.append(mark);
      }
      art.append(target);
    } else if (game.art === 'paper') {
      for (const className of ['paper-cover-bin', 'paper-cover-ball']) {
        const item = document.createElement('span');
        item.className = className;
        art.append(item);
      }
    } else if (game.art === 'circle') {
      const doodle = document.createElement('div');
      doodle.className = 'art-doodle';
      art.append(doodle);
    } else if (game.art === 'smoke') {
      const cigarette = document.createElement('div');
      cigarette.className = 'art-cigarette';
      art.append(cigarette);
    } else if (game.art === 'fish') {
      const fish = document.createElement('span');
      fish.className = 'fish-preview';
      fish.append(document.createElement('span'));
      art.append(fish);
    } else if (game.art === 'bubble') {
      const bubble = document.createElement('span');
      bubble.className = 'bubble-preview';
      art.append(bubble);
    } else if (game.art === 'progress') {
      const track = document.createElement('span');
      track.className = 'progress-preview-track';
      track.append(document.createElement('span'));
      const eye = document.createElement('span');
      eye.className = 'progress-preview-eye';
      eye.textContent = '◉';
      art.append(track, eye);
    } else if (game.art === 'beach') {
      const shell = document.createElement('span');
      shell.className = 'beach-shell';
      const crab = document.createElement('span');
      crab.className = 'beach-crab';
      art.append(shell, crab);
    } else if (!['betel', 'undercover', 'elevator', 'order', 'odd-color', 'snake'].includes(game.art)) {
      const icon = document.createElement('span');
      icon.className = 'recommend-icon';
      icon.textContent = Array.from(game.title?.zh ?? '?')[0];
      art.append(icon);
    }

    return art;
  }

  function createCard(game, language, count) {
    const card = document.createElement('a');
    card.className = 'catalog-card recommend-card';
    card.href = game.href;
    card.append(artElement(game));

    const body = document.createElement('div');
    body.className = 'card-body';
    const copy = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = game.title[language];
    const description = document.createElement('p');
    description.textContent = game.description[language];
    const views = document.createElement('span');
    views.className = 'game-page-views';
    views.textContent = language === 'en'
      ? `${count.toLocaleString()} visits`
      : `${count.toLocaleString()} 次访问`;
    copy.append(title, description, views);

    const arrow = document.createElement('span');
    arrow.className = 'card-arrow';
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '→';
    body.append(copy, arrow);
    card.append(body);
    return card;
  }

  function render(rankedGames) {
    const language = document.documentElement.lang === 'en' ? 'en' : 'zh';
    grid.replaceChildren(...rankedGames.slice(0, 2).map(game => {
      const count = Number.isSafeInteger(countsByGame[game.id]) && countsByGame[game.id] > 0
        ? countsByGame[game.id]
        : 0;
      return createCard(game, language, count);
    }));
  }

  let games;
  let playCounts;
  let countsByGame = {};
  siteLanguage.onChange(() => {
    if (games && playCounts) render(playCounts);
  });

  async function refreshRecommendations() {
    const [registry, counts] = await Promise.all([
      loadRegistry(),
      window.moyuGamePlays.getCounts(),
    ]);
    games = registry;
    countsByGame = counts;
    playCounts = [...games].sort((first, second) => {
      const firstCount = Number.isSafeInteger(counts[first.id]) && counts[first.id] > 0 ? counts[first.id] : 0;
      const secondCount = Number.isSafeInteger(counts[second.id]) && counts[second.id] > 0 ? counts[second.id] : 0;
      return secondCount - firstCount;
    });
    render(playCounts);
  }

  refreshRecommendations().catch(() => {});
  window.addEventListener('pageshow', event => {
    if (event.persisted) refreshRecommendations().catch(() => {});
  });
})();
