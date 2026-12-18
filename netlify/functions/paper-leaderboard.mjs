import { createLeaderboard } from '../lib/leaderboard.mjs';

// The shared leaderboard ranks larger scores first, so scores encode remaining milliseconds.
export default createLeaderboard({
  storeName: 'paper-race-leaderboard',
  topKey: 'top-three',
  limit: 3,
  minScore: 1,
  maxScore: 604800000,
});
