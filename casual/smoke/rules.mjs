export const BURN_DURATION_MS = 60_000;
export const EXTRA_INHALE_BURN_RATE = 0.65;
export const INHALE_CHARGE_MS = 1400;
export const RING_CHARGE_THRESHOLD = 0.62;
export const MAX_CIGARETTES = 24;

export const INITIAL_ASH_RATIO = 0.024;
export const ASH_RESIDUAL_RATIO = 0.024;
export const ASH_GROWTH_SCALE = 0.92;
export const ASH_DROP_MIN = 0.135;
export const ASH_DROP_MAX = 0.168;
export const EXHALE_ASH_JOLT_THRESHOLD = 0.102;
export const IDLE_HEAT = 0.14;
export const BURNOUT_REVEAL_MS = 480;

function pickThreshold(random) {
  return ASH_DROP_MIN + random() * (ASH_DROP_MAX - ASH_DROP_MIN);
}

function createCigarette(id, random) {
  return {
    id,
    remainingMs: BURN_DURATION_MS,
    ashRatio: INITIAL_ASH_RATIO,
    ashDropThreshold: pickThreshold(random),
    wobblePhase: random() * Math.PI * 2,
    litAtMs: 0,
  };
}

export function newRound({ random = Math.random } = {}) {
  const first = createCigarette(1, random);
  return {
    random,
    nextId: 2,
    cigarettes: [first],
    holding: false,
    holdMs: 0,
    holdCharge: 0,
    holdInhaledSeconds: 0,
    heat: IDLE_HEAT,
    cooldownHeat: 0,
    puffs: 0,
    rings: 0,
    totalLit: 1,
    maxLit: 1,
    ashDrops: 0,
    smokedMs: 0,
    burntOut: false,
  };
}

export function hasLitCigarettes(round) {
  return round.cigarettes.length > 0;
}

export function nextBurnoutMs(round) {
  if (!round.cigarettes.length) return 0;
  let min = BURN_DURATION_MS;
  for (const cig of round.cigarettes) {
    if (cig.remainingMs < min) min = cig.remainingMs;
  }
  return Math.max(0, min);
}

export function beginInhale(round) {
  if (round.holding || !hasLitCigarettes(round)) return false;
  round.holding = true;
  round.holdMs = 0;
  round.holdCharge = 0;
  round.holdInhaledSeconds = 0;
  return true;
}

export function endInhale(round, { exhale = true } = {}) {
  if (!round.holding) return null;

  const charge = round.holdCharge;
  const inhaledSeconds = Math.max(0.06, round.holdInhaledSeconds);
  const litCount = round.cigarettes.length;

  round.holding = false;
  round.holdMs = 0;
  round.holdCharge = 0;
  round.holdInhaledSeconds = 0;

  if (!exhale) {
    return {
      exhaled: false,
      charge,
      volume: 0,
      ring: false,
      litCount,
      ashDrops: [],
    };
  }

  const volume = Math.log1p(inhaledSeconds * 2.5);
  const ring = charge >= RING_CHARGE_THRESHOLD;
  round.puffs += 1;
  if (ring) round.rings += 1;
  round.cooldownHeat = Math.max(0.24, charge);

  // A strong puff can naturally jolt loose any long hanging ash.
  const ashDrops = [];
  if (charge >= 0.45) {
    for (const cig of round.cigarettes) {
      if (cig.ashRatio >= EXHALE_ASH_JOLT_THRESHOLD) {
        const dropLength = Math.max(0.04, cig.ashRatio - ASH_RESIDUAL_RATIO);
        cig.ashRatio = ASH_RESIDUAL_RATIO;
        cig.ashDropThreshold = pickThreshold(round.random);
        round.ashDrops += 1;
        ashDrops.push({
          cigaretteId: cig.id,
          dropLength,
          remainingRatio: cig.remainingMs / BURN_DURATION_MS,
        });
      }
    }
  }

  return {
    exhaled: true,
    charge,
    volume,
    ring,
    litCount,
    ashDrops,
  };
}

export function addCigarette(round) {
  if (round.cigarettes.length >= MAX_CIGARETTES) {
    return { added: false, cigarette: null, count: round.cigarettes.length };
  }
  const cig = createCigarette(round.nextId++, round.random);
  cig.litAtMs = round.smokedMs;
  round.cigarettes.push(cig);
  round.burntOut = false;
  round.totalLit += 1;
  if (round.cigarettes.length > round.maxLit) {
    round.maxLit = round.cigarettes.length;
  }
  return { added: true, cigarette: cig, count: round.cigarettes.length };
}

export function replaceCigarette(round) {
  if (round.cigarettes.length > 0) {
    round.cigarettes.shift();
  }
  const cig = createCigarette(round.nextId++, round.random);
  cig.litAtMs = round.smokedMs;
  round.cigarettes.push(cig);
  round.burntOut = false;
  round.totalLit += 1;
  if (round.cigarettes.length > round.maxLit) {
    round.maxLit = round.cigarettes.length;
  }
  return { replaced: true, cigarette: cig, count: round.cigarettes.length };
}

export function advance(round, dtSeconds) {
  const dt = Math.max(0, Math.min(dtSeconds, 0.1));
  const dtMs = dt * 1000;
  const events = {
    ashDrops: [],
    burntCigarettes: [],
    autoExhale: null,
    burntOut: false,
  };

  if (round.cigarettes.length === 0) {
    round.cooldownHeat = Math.max(0, round.cooldownHeat - dt * 1.4);
    round.heat = Math.max(0, round.heat - dt * 1.8);
    return events;
  }

  round.smokedMs += dtMs;

  const burnRate = round.holding ? 1 + EXTRA_INHALE_BURN_RATE : 1;
  if (round.holding) {
    round.holdMs += dtMs;
    round.holdCharge = Math.min(1, round.holdMs / INHALE_CHARGE_MS);
  }

  const surviving = [];
  for (const cig of round.cigarettes) {
    const prevRemaining = cig.remainingMs;
    const burnDelta = dtMs * burnRate;
    const actualBurn = Math.min(prevRemaining, burnDelta);
    cig.remainingMs = Math.max(0, prevRemaining - burnDelta);

    if (round.holding && actualBurn > 0) {
      round.holdInhaledSeconds += (actualBurn / burnRate) / 1000;
    }

    const paperFractionBurned = actualBurn / BURN_DURATION_MS;
    cig.ashRatio += paperFractionBurned * ASH_GROWTH_SCALE;

    if (cig.remainingMs <= 0) {
      // Drop any substantial final ash cap as the cigarette extinguishes.
      if (cig.ashRatio > 0.045) {
        round.ashDrops += 1;
        events.ashDrops.push({
          cigaretteId: cig.id,
          dropLength: Math.min(cig.ashRatio, 0.16),
          remainingRatio: 0,
        });
      }
      events.burntCigarettes.push(cig.id);
      continue;
    }

    if (cig.ashRatio >= cig.ashDropThreshold) {
      const dropLength = Math.max(0.05, cig.ashRatio - ASH_RESIDUAL_RATIO);
      cig.ashRatio = ASH_RESIDUAL_RATIO;
      cig.ashDropThreshold = pickThreshold(round.random);
      round.ashDrops += 1;
      events.ashDrops.push({
        cigaretteId: cig.id,
        dropLength,
        remainingRatio: cig.remainingMs / BURN_DURATION_MS,
      });
    }

    surviving.push(cig);
  }

  round.cigarettes = surviving;

  if (round.cigarettes.length === 0) {
    if (round.holding) {
      events.autoExhale = endInhale(round, { exhale: true });
    }
    round.burntOut = true;
    events.burntOut = true;
  }

  // Smooth heat response for glowing ember & point light
  round.cooldownHeat = Math.max(0, round.cooldownHeat - dt * 1.45);
  const targetHeat = round.cigarettes.length === 0
    ? 0
    : round.holding
      ? 0.28 + 0.72 * round.holdCharge
      : Math.max(IDLE_HEAT, round.cooldownHeat * 0.72);
  const blend = 1 - Math.exp(-dt * (round.holding ? 9 : 5.5));
  round.heat += (targetHeat - round.heat) * blend;

  return events;
}

/**
 * Compute 3D fan/bundle placements for 1..MAX_CIGARETTES cigarettes.
 * Cigarettes extend along local -X, so columns fan perpendicular in Y (with Z-rotation fan angle)
 * and additional rows step cleanly in Z (depth) with slight Y-rotation so cylinders never clip.
 */
export function arrangeBundle(cigarettes) {
  const count = cigarettes.length;
  if (count === 0) return [];

  if (count === 1) {
    const cig = cigarettes[0];
    return [{
      id: cig.id,
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      yaw: 0,
      pitch: 0,
      remainingRatio: cig.remainingMs / BURN_DURATION_MS,
      ashRatio: cig.ashRatio,
      ashDropThreshold: cig.ashDropThreshold,
      wobblePhase: cig.wobblePhase,
    }];
  }

  const slots = [];
  const rowCount = Math.ceil(count / 5);
  const baseCols = Math.floor(count / rowCount);
  const extraRows = count % rowCount;
  // Minimum center-to-center spacing > 2 * CIG_RADIUS (0.43) so shafts stay crisp and distinct
  const colStep = count <= 4 ? 0.54 : 0.48;
  const rowStep = 0.52;

  let index = 0;
  for (let row = 0; row < rowCount; row += 1) {
    const cols = baseCols + Number(row < extraRows);
    const rowCentered = row - (rowCount - 1) / 2;
    const staggerY = rowCount === 1 ? 0 : (row % 2 === 0 ? -0.14 : 0.14);

    for (let col = 0; col < cols; col += 1) {
      const cig = cigarettes[index++];
      const colCentered = col - (cols - 1) / 2;
      const fanY = colCentered * colStep + staggerY;
      const depthZ = rowCentered * rowStep;

      slots.push({
        id: cig.id,
        offsetX: -Math.abs(colCentered) * 0.06 - Math.abs(rowCentered) * 0.08,
        offsetY: fanY,
        offsetZ: depthZ,
        yaw: -rowCentered * 0.11,
        pitch: -colCentered * 0.115,
        remainingRatio: cig.remainingMs / BURN_DURATION_MS,
        ashRatio: cig.ashRatio,
        ashDropThreshold: cig.ashDropThreshold,
        wobblePhase: cig.wobblePhase,
      });
    }
  }

  return slots;
}
