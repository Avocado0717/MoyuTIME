import { beijingDay, challengeSeconds, minScore, timeLimit } from '../../daily/odd-color/rules.mjs';
import { createLeaderboard } from '../lib/leaderboard.mjs';

export default function oddColorLeaderboard(request, context) {
  const now = Date.now();
  const today = beijingDay(now);
  const { searchParams } = new URL(request.url);
  const day = searchParams.get('day');
  if (searchParams.get('seconds') !== String(challengeSeconds)) {
    return Response.json({ error: 'Challenge duration has changed', seconds: challengeSeconds }, {
      status: 409,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
  // Give an attempt that started before midnight time to finish and submit.
  const canFinishPreviousDay = request.method === 'POST' && day === beijingDay(now - 2 * timeLimit);
  if (day !== today && !canFinishPreviousDay) {
    return Response.json({ error: 'Daily challenge has changed', day: today }, {
      status: 409,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  return createLeaderboard({
    storeName: `odd-color-leaderboard-${challengeSeconds}s`,
    limit: 3,
    minScore,
    keyForRequest(_request, id) {
      return {
        topKey: `top/${day}`,
        playerKey: id ? `player/${day}/${id}` : null,
      };
    },
  })(request, context);
}
