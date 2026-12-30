import { createLeaderboard } from '../lib/leaderboard.mjs';

export default createLeaderboard({
  storeName: 'paper-timed-leaderboard',
  topKey: 'top-three',
  limit: 3,
  minScore: 1,
  maxScore: 10000,
});
