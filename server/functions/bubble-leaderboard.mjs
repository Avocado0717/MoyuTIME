import { getBubbleChallenge } from '../../daily/bubble/rules.mjs';
import { createLeaderboard } from '../lib/leaderboard.mjs';

export default function bubbleLeaderboard(request, context) {
  const { day, largestScore } = getBubbleChallenge();
  if (new URL(request.url).searchParams.get('day') !== day) {
    return Response.json({ error: 'Daily challenge has changed', day }, {
      status: 409,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  return createLeaderboard({
    storeName: 'bubble-leaderboard',
    limit: 10,
    minScore: 1,
    maxScore: largestScore,
    keyForRequest(_request, id) {
      return {
        topKey: `top/${day}`,
        playerKey: id ? `player/${day}/${id}` : null,
      };
    },
  })(request, context);
}
