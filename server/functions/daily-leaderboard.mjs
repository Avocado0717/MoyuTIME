import { createLeaderboard } from '../lib/leaderboard.mjs';

function beijingDay() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export default createLeaderboard({
  storeName: 'daily-eyeball-leaderboard',
  limit: 10,
  minScore: 0,
  maxScore: 3000,
  keyForRequest(request, id) {
    const day = beijingDay();
    return {
      topKey: `top/${day}`,
      playerKey: id ? `player/${day}/${id}` : null,
    };
  },
});
