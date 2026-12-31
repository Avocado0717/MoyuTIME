/**
 * Pure deterministic gameplay rules for When Pigs Fly (大飞猪).
 * Decoupled from DOM/Three.js so physics, gate pacing, collision, and close-calls are unit-testable.
 */

export const HEIGHT = 400;
export const CLOUD_FLOOR = 370;
export const CEILING_LIMIT = 2;
export const FLOOR_LIMIT = HEIGHT - 10;
export const PLAYER_START_Y = 181;

export const SCROLL_SPEED = 150;
export const MAX_SPEED_BONUS = 76;
export const SPEED_PER_POINT = 2.1;

export const GRAVITY = 970;
export const MAX_FALL_SPEED = 500;
export const LIFT = -310;
export const LIFT_DURATION = 0.095;

export const WING_DOWN_TIME = 0.095;
export const WING_RETURN_TIME = 0.18;
export const WING_DOWN_ANGLE = -0.3;

export const GAP_START = 180;
export const GAP_MIN = 118;
export const GAP_TIGHTENS_UNTIL = 30;
export const GATE_BASE_HALF_WIDTH = 26;

export const HIT_WIDTH = 15;
export const HIT_HEIGHT = 12;
export const CLOSE_CALL_MARGIN = 18;
export const CLEAR_POINTS = 1;
export const CLOSE_CALL_POINTS = 2;
export const IMPACT_HOLD_MS = 440;
export const DEFAULT_LOOKAHEAD = 1050;

const SUBSTEP = 1 / 120;

export function clamp(value, min, max) {
  return Math.max(min, Math.min(value, max));
}

function randRange(random, min, max) {
  return min + random() * (max - min);
}

export function gateKind(index, random = Math.random) {
  if (index < 5) return 'still';
  if (index < 9) return 'slide';
  if (index === 9) return 'stretch';
  if (index < 13) return random() < 0.55 ? 'stretch' : 'slide';
  if (index === 13 || random() < 0.48) return 'mixed';
  return random() < 0.5 ? 'stretch' : 'slide';
}

export function gateBounds(gate, time, distance) {
  const wave = time * gate.rate + gate.phase;
  const middle = gate.center + Math.sin(wave) * gate.shift;
  const halfWidth = GATE_BASE_HALF_WIDTH + (1 + Math.cos(wave * 0.83)) * gate.stretch / 2;
  const x = gate.distance - distance;
  return {
    x,
    left: x - halfWidth,
    right: x + halfWidth,
    top: middle - gate.gap / 2,
    bottom: middle + gate.gap / 2,
    middle,
    halfWidth,
  };
}

export function wingAngle(round) {
  const age = round.time - round.lastFlap;
  if (age < 0) return 0;
  const down = Math.min(age / WING_DOWN_TIME, 1);
  if (down < 1) {
    return round.wingAtFlap + (WING_DOWN_ANGLE - round.wingAtFlap) * (down ** 2) * (3 - 2 * down);
  }
  const recovery = Math.min((age - WING_DOWN_TIME) / WING_RETURN_TIME, 1);
  return WING_DOWN_ANGLE * (1 - (recovery ** 2) * (3 - 2 * recovery));
}

export function fillGates(round, lookahead = DEFAULT_LOOKAHEAD) {
  while (round.nextGateDistance - round.distance < lookahead) {
    const index = ++round.gateIndex;
    const difficulty = Math.min((index - 1) / 38, 1);
    const kind = gateKind(index, round.random);
    const shift = kind === 'slide' || kind === 'mixed'
      ? randRange(round.random, 22, 31 + 16 * difficulty)
      : 0;
    const stretch = kind === 'stretch' || kind === 'mixed'
      ? randRange(round.random, 11, 17 + 8 * difficulty)
      : 0;
    const gapProgress = Math.min((index - 1) / GAP_TIGHTENS_UNTIL, 1);
    const gap = GAP_START + (GAP_MIN - GAP_START) * gapProgress;
    const margin = gap / 2 + shift + 27;
    const center = clamp(
      round.previousCenter + randRange(round.random, -57, 57),
      margin,
      CLOUD_FLOOR - margin
    );

    round.gates.push({
      id: index,
      distance: round.nextGateDistance,
      kind,
      center,
      gap,
      shift,
      stretch,
      passed: false,
      passedAt: -Infinity,
      closeCall: false,
      minClearance: Infinity,
      phase: randRange(round.random, 0, Math.PI * 2),
      rate: randRange(round.random, 1.55, 2.05) + 0.45 * difficulty,
    });
    round.nextGateDistance += randRange(round.random, 231, 268) - 19 * difficulty;
    round.previousCenter = center;
  }
}

export function newRound({ random = Math.random, avatar = 'pig' } = {}) {
  const round = {
    random,
    avatar,
    alive: true,
    score: 0,
    closeCalls: 0,
    time: 0,
    distance: 0,
    player: {
      y: PLAYER_START_Y,
      velocity: 0,
      tilt: 0,
    },
    lastFlap: -1,
    velocityAtFlap: 0,
    wingAtFlap: 0,
    gates: [],
    gateIndex: 0,
    nextGateDistance: randRange(random, 238, 258),
    previousCenter: PLAYER_START_Y,
    impact: null,
    lastClearAt: -Infinity,
    lastCloseCallAt: -Infinity,
  };
  fillGates(round);
  return round;
}

export function flap(round) {
  if (!round.alive) return false;
  round.velocityAtFlap = round.player.velocity;
  round.wingAtFlap = wingAngle(round);
  round.lastFlap = round.time;
  return true;
}

function stepOnce(round, dt, events) {
  if (!round.alive) return;

  const liftRemaining = Math.max(0, 1 - (round.time - round.lastFlap) / LIFT_DURATION) ** 3;
  round.time += dt;
  round.distance += (SCROLL_SPEED + Math.min(round.score * SPEED_PER_POINT, MAX_SPEED_BONUS)) * dt;

  const nextLiftRemaining = Math.max(0, 1 - (round.time - round.lastFlap) / LIFT_DURATION) ** 3;
  const liftStep = (LIFT - round.velocityAtFlap) * (liftRemaining - nextLiftRemaining);
  const previousVelocity = round.player.velocity;
  round.player.velocity = Math.min(previousVelocity + GRAVITY * dt + liftStep, MAX_FALL_SPEED);
  round.player.y += (previousVelocity + round.player.velocity) * 0.5 * dt;

  const targetTilt = clamp(round.player.velocity / 620, -0.27, 0.62);
  round.player.tilt += (targetTilt - round.player.tilt) * (1 - Math.exp(-15 * dt));

  const hitCeiling = round.player.y <= CEILING_LIMIT;
  if (hitCeiling || round.player.y >= FLOOR_LIMIT) {
    round.player.y = clamp(round.player.y, CEILING_LIMIT, FLOOR_LIMIT);
    round.alive = false;
    round.impact = {
      side: hitCeiling ? 'upper' : 'lower',
      gate: null,
      avatar: round.avatar,
      x: 0,
      y: hitCeiling ? CEILING_LIMIT : FLOOR_LIMIT,
    };
    events.impact = round.impact;
    return;
  }

  for (const gate of round.gates) {
    const bounds = gateBounds(gate, round.time, round.distance);
    const overlapsX = bounds.left < HIT_WIDTH && bounds.right > -HIT_WIDTH;
    if (overlapsX) {
      const topGap = (round.player.y - HIT_HEIGHT) - bounds.top;
      const bottomGap = bounds.bottom - (round.player.y + HIT_HEIGHT);
      if (topGap < 0 || bottomGap < 0) {
        const side = topGap < 0 ? 'upper' : 'lower';
        round.alive = false;
        round.impact = {
          side,
          gate,
          avatar: round.avatar,
          x: clamp(0, bounds.left, bounds.right),
          y: side === 'upper' ? Math.min(round.player.y, bounds.top) : Math.max(round.player.y, bounds.bottom),
        };
        events.impact = round.impact;
        return;
      }
      gate.minClearance = Math.min(gate.minClearance, topGap, bottomGap);
    }

    if (!gate.passed && bounds.right <= -HIT_WIDTH) {
      gate.passed = true;
      gate.passedAt = round.time;
      const isCloseCall = gate.minClearance <= CLOSE_CALL_MARGIN;
      const points = isCloseCall ? CLOSE_CALL_POINTS : CLEAR_POINTS;
      round.score += points;
      round.lastClearAt = round.time;
      if (isCloseCall) {
        gate.closeCall = true;
        round.closeCalls += 1;
        round.lastCloseCallAt = round.time;
      }
      events.cleared.push({ gate, closeCall: isCloseCall, points, score: round.score });
    }
  }

  while (round.gates.length && gateBounds(round.gates[0], round.time, round.distance).right < -360) {
    round.gates.shift();
  }
  fillGates(round);
}

export function advance(round, elapsedSeconds) {
  const clamped = Math.min(Math.max(elapsedSeconds, 0), 0.05);
  const events = { cleared: [], impact: null };
  for (let remaining = clamped; remaining > 0 && round.alive; remaining -= SUBSTEP) {
    stepOnce(round, Math.min(remaining, SUBSTEP), events);
  }
  return events;
}
