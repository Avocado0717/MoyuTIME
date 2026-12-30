import { createLeaderboard } from '../lib/leaderboard.mjs';

export default createLeaderboard({
  storeName: 'flight-leaderboard',
  topKey: 'top-three',
  limit: 3,
});
