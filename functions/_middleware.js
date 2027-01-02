import { d1Store } from '../cloudflare/d1-store.mjs';
import bubbleLeaderboard from '../server/functions/bubble-leaderboard.mjs';
import dailyLeaderboard from '../server/functions/daily-leaderboard.mjs';
import flightLeaderboard from '../server/functions/flight-leaderboard.mjs';
import friesLeaderboard from '../server/functions/fries-leaderboard.mjs';
import gamePlays from '../server/functions/game-plays.mjs';
import locale from '../server/functions/locale.mjs';
import oddColorLeaderboard from '../server/functions/odd-color-leaderboard.mjs';
import onepieceMatch from '../server/functions/onepiece-match.mjs';
import paperLeaderboard from '../server/functions/paper-leaderboard.mjs';
import paperTimedLeaderboard from '../server/functions/paper-timed-leaderboard.mjs';
import snakeLeaderboard from '../server/functions/snake-leaderboard.mjs';
import tetrisLeaderboard from '../server/functions/tetris-leaderboard.mjs';
import undercover from '../server/functions/undercover.mjs';

const endpoints = new Map([
  ['bubble-leaderboard', bubbleLeaderboard],
  ['daily-leaderboard', dailyLeaderboard],
  ['flight-leaderboard', flightLeaderboard],
  ['fries-leaderboard', friesLeaderboard],
  ['game-plays', gamePlays],
  ['locale', locale],
  ['odd-color-leaderboard', oddColorLeaderboard],
  ['onepiece-match', onepieceMatch],
  ['paper-leaderboard', paperLeaderboard],
  ['paper-timed-leaderboard', paperTimedLeaderboard],
  ['snake-leaderboard', snakeLeaderboard],
  ['tetris-leaderboard', tetrisLeaderboard],
  ['undercover', undercover],
]);

export function onRequest({ request, env, next }) {
  const url = new URL(request.url);
  const match = url.pathname.match(/^\/(?:api|\.netlify\/functions)\/([^/]+)\/?$/);
  if (!match) return next();

  const handler = endpoints.get(match[1]);
  if (!handler) return new Response('Not found', { status: 404 });

  const writesPaused = env.MOYUTIME_PAUSE_WRITES === '1';
  if (writesPaused && request.method === 'POST') {
    return Response.json({ error: 'Data migration in progress' }, {
      status: 503,
      headers: { 'Cache-Control': 'no-store', 'Retry-After': '60' },
    });
  }

  return handler(request, {
    getStore: name => d1Store(env.GAME_DATA, name),
    writesPaused,
    // Forwarded requests carry the proxy's location rather than the player's.
    clientCountry: url.searchParams.has('netlify-forwarded') ? null : request.cf?.country,
  });
}
