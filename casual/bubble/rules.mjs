export const gumProfiles = [
  { maxScore: 240, duration: 3400 },
  { maxScore: 340, duration: 4000 },
  { maxScore: 430, duration: 4550 },
  { maxScore: 500, duration: 5050 },
  { maxScore: 145, duration: 5600 },
  { maxScore: 0, duration: 0 },
];

export const maxDiameter = Math.max(...gumProfiles.map(profile => profile.maxScore));
export const largestScore = maxDiameter - 1;

export function readBubble(profile, elapsed, burstAt) {
  const progress = Math.min(1, Math.max(0, elapsed) / profile.duration);
  const tension = 1 - (1 - progress) ** 1.5;
  return {
    score: Math.floor(profile.maxScore * Math.min(tension, burstAt)),
    popped: tension >= burstAt,
  };
}

export function formatDiameter(score) {
  return (score / 10).toFixed(1);
}
