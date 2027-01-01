import { createLeaderboard } from '../lib/leaderboard.mjs';

export default createLeaderboard({
  storeName: 'fries-leaderboard',
  topKey: 'top-three',
  limit: 3,
  minScore: 1,
});
