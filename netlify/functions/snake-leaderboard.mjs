import { createLeaderboard } from '../lib/leaderboard.mjs';

export default createLeaderboard({
  storeName: 'snake-leaderboard',
  topKey: 'top-three',
  limit: 3,
  minScore: 1,
});
