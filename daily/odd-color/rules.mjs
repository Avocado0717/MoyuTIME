const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' });
const lightnessDifferences = [13, 7, 4];
export const challengeSeconds = 60;
export const timeLimit = challengeSeconds * 1000;
const scoreStride = timeLimit + 1;
export const minScore = scoreStride;

export function beijingDay(now = Date.now()) {
  return dayFormat.format(now);
}

export function colorRound(day, index) {
  const dayNumber = Date.parse(`${day}T00:00:00Z`) / 86_400_000;
  const side = Math.min(7, 3 + 2 * index);
  const difference = lightnessDifferences[Math.min(index, lightnessDifferences.length - 1)];
  const hue = ((dayNumber * 137 + index * 107) % 360 + 360) % 360;
  const direction = (dayNumber + index) % 2 === 0 ? 1 : -1;
  const seed = Math.imul(dayNumber, 0x9e3779b1) ^ Math.imul(index + 1, 0x85ebca6b);
  const sample = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return {
    side,
    target: Math.floor(sample / 2 ** 32 * side ** 2),
    common: `oklch(66% 0.10 ${hue})`,
    odd: `oklch(${66 + direction * difference}% 0.10 ${hue})`,
  };
}

export function encodeScore(cleared, elapsed) {
  return cleared * scoreStride + timeLimit - elapsed;
}

export function decodeScore(score) {
  const cleared = Math.floor(score / scoreStride);
  return { cleared, elapsed: timeLimit - score % scoreStride };
}
