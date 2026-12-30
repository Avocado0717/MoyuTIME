/**
 * Pure state machine and gameplay rules for Woodpecker (啄木鸟啄树).
 * Tap-only pecking (no hold auto-repeat), 1 bug per round -> proud beak-hold -> settlement.
 */

export const MIN_PECKS_PER_BUG = 10;
export const MAX_PECKS_PER_BUG = 14;
export const PEEK_THRESHOLD = 0.5;
export const EXTRACT_DURATION_MS = 420;
export const HOLD_SHOWCASE_MS = 1250;

const DEFAULT_BUG_VARIANTS = ['grub', 'beetle', 'caterpillar'];

function pickPecksRequired(random) {
  const span = MAX_PECKS_PER_BUG - MIN_PECKS_PER_BUG + 1;
  return MIN_PECKS_PER_BUG + Math.floor(random() * span);
}

function pickBugVariant(random) {
  return DEFAULT_BUG_VARIANTS[Math.floor(random() * DEFAULT_BUG_VARIANTS.length)] ?? 'grub';
}

export function newRound({ random = Math.random, hasCustomPhoto = false } = {}) {
  return {
    random,
    state: 'pecking', // 'pecking' | 'extracting' | 'holding' | 'settled'
    pecksOnTree: 0,
    pecksRequired: pickPecksRequired(random),
    elapsedMs: 0,
    extractMs: 0,
    holdPoseMs: 0,
    hasCustomPhoto: Boolean(hasCustomPhoto),
    bug: {
      id: 1,
      variant: pickBugVariant(random),
      usedCustomPhoto: Boolean(hasCustomPhoto),
    },
  };
}

export function getHoleProgress(round) {
  if (round.state !== 'pecking') return 1;
  if (round.pecksRequired <= 0) return 1;
  return Math.min(1, round.pecksOnTree / round.pecksRequired);
}

export function isBugPeeking(round) {
  return round.state === 'pecking' && getHoleProgress(round) >= PEEK_THRESHOLD;
}

export function setCustomPhotoActive(round, active) {
  round.hasCustomPhoto = Boolean(active);
  if (round.bug) {
    round.bug.usedCustomPhoto = round.hasCustomPhoto;
  }
}

/**
 * Perform exactly one peck on tap/click. Never auto-repeats on hold.
 */
export function peckOnce(round) {
  if (round.state !== 'pecking') {
    return {
      pecked: false,
      extracted: false,
      peekingStarted: false,
      progress: getHoleProgress(round),
    };
  }

  const wasPeeking = isBugPeeking(round);
  round.pecksOnTree += 1;

  if (round.pecksOnTree >= round.pecksRequired) {
    round.state = 'extracting';
    round.extractMs = 0;
    round.holdPoseMs = 0;
    round.bug.usedCustomPhoto = round.hasCustomPhoto;
    return {
      pecked: true,
      extracted: true,
      peekingStarted: false,
      progress: 1,
      bug: round.bug,
      pecks: round.pecksOnTree,
    };
  }

  const nowPeeking = isBugPeeking(round);
  return {
    pecked: true,
    extracted: false,
    peekingStarted: !wasPeeking && nowPeeking,
    progress: getHoleProgress(round),
    pecks: round.pecksOnTree,
  };
}

/**
 * Advance round timers:
 * - 'pecking': purely tracks elapsed round time (never auto-pecks!)
 * - 'extracting': transitions to 'holding' after EXTRACT_DURATION_MS
 * - 'holding': showcases proud woodpecker holding the bug, then transitions to 'settled'
 */
export function advance(round, dtSeconds) {
  const dt = Math.max(0, Math.min(dtSeconds, 0.1));
  const dtMs = dt * 1000;
  const events = {
    enteredHolding: false,
    enteredSettled: false,
  };

  if (round.state === 'pecking') {
    if (round.pecksOnTree > 0) {
      round.elapsedMs += dtMs;
    }
    return events;
  }

  if (round.state === 'extracting') {
    round.extractMs += dtMs;
    if (round.extractMs >= EXTRACT_DURATION_MS) {
      round.state = 'holding';
      round.holdPoseMs = 0;
      events.enteredHolding = true;
    }
    return events;
  }

  if (round.state === 'holding') {
    round.holdPoseMs += dtMs;
    if (round.holdPoseMs >= HOLD_SHOWCASE_MS) {
      round.state = 'settled';
      events.enteredSettled = true;
    }
  }

  return events;
}
