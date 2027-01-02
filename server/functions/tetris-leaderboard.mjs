import { createLeaderboard } from '../lib/leaderboard.mjs';

export default createLeaderboard({
  storeName: 'tetris-leaderboard',
  topKey: 'top-three',
  limit: 3,
  minScore: 1,
});
