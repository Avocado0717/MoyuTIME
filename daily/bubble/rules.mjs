const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' });
const scheduleStartsOn = '2026-12-18';
const holdDurations = [3400, 4000, 4550, 5050, 5600];
const challengeSchedule = [
  { burstDiameter: 388, optimalGum: 3 },
  { burstDiameter: 430, optimalGum: 3 },
  { burstDiameter: 462, optimalGum: 3 },
  { burstDiameter: 481, optimalGum: 4 },
  { burstDiameter: 442, optimalGum: 2 },
  { burstDiameter: 437, optimalGum: 3 },
  { burstDiameter: 479, optimalGum: 3 },
  { burstDiameter: 436, optimalGum: 4 },
  { burstDiameter: 427, optimalGum: 3 },
  { burstDiameter: 451, optimalGum: 3 },
  { burstDiameter: 407, optimalGum: 2 },
  { burstDiameter: 427, optimalGum: 2 },
  { burstDiameter: 398, optimalGum: 3 },
  { burstDiameter: 499, optimalGum: 3 },
  { burstDiameter: 477, optimalGum: 3 },
  { burstDiameter: 490, optimalGum: 2 },
  { burstDiameter: 443, optimalGum: 2 },
  { burstDiameter: 480, optimalGum: 4 },
  { burstDiameter: 427, optimalGum: 2 },
  { burstDiameter: 440, optimalGum: 4 },
  { burstDiameter: 392, optimalGum: 2 },
  { burstDiameter: 485, optimalGum: 2 },
  { burstDiameter: 422, optimalGum: 4 },
  { burstDiameter: 391, optimalGum: 2 },
  { burstDiameter: 424, optimalGum: 4 },
  { burstDiameter: 484, optimalGum: 2 },
  { burstDiameter: 401, optimalGum: 4 },
  { burstDiameter: 470, optimalGum: 3 },
  { burstDiameter: 433, optimalGum: 3 },
  { burstDiameter: 415, optimalGum: 2 },
];

export const scheduleLength = challengeSchedule.length;
export const maxDiameter = 500;

export function getBubbleChallenge(now = new Date()) {
  const day = dayFormat.format(now);
  const dayNumber = Math.floor(Date.parse(day + 'T00:00:00Z') / 86_400_000);
  const startNumber = Math.floor(Date.parse(scheduleStartsOn + 'T00:00:00Z') / 86_400_000);
  const cycleDay = ((dayNumber - startNumber) % scheduleLength + scheduleLength) % scheduleLength;
  const { burstDiameter, optimalGum } = challengeSchedule[cycleDay];

  const profiles = holdDurations.map((duration, index) => {
    const difference = index + 1 - optimalGum;
    const capacity = difference > 0 ? .45 * .76 ** (difference - 1) : .78 ** -difference;
    return { maxScore: Math.round(burstDiameter * capacity), duration };
  });
  profiles.push({ maxScore: 0, duration: 0 });

  return { day, optimalGum, profiles, largestScore: burstDiameter - 1 };
}

export function readBubble(profile, elapsed) {
  if (!profile.maxScore) return { score: 0, popped: false };

  const progress = Math.min(1, Math.max(0, elapsed) / profile.duration);
  const tension = 1 - (1 - progress) ** 1.5;
  const popped = elapsed >= profile.duration;
  const score = popped ? profile.maxScore : Math.min(profile.maxScore - 1, Math.floor(profile.maxScore * tension));
  return { score, popped };
}

export function formatDiameter(score) {
  return (score / 10).toFixed(1);
}
