import { largestScore } from '../../casual/bubble/rules.mjs';
import { createLeaderboard } from '../lib/leaderboard.mjs';

export default createLeaderboard({
  storeName: 'bubble-leaderboard',
  topKey: 'top-ten',
  limit: 10,
  minScore: 1,
  maxScore: largestScore,
});
