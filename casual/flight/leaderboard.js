'use strict';

const flightLeaderboard = createGameLeaderboard({
  gameId: 'flight',
  scoreUnit: score => siteLanguage.text(' 道云门', score === 1 ? ' gate cleared' : ' gates cleared'),
});
