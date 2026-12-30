import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ASH_DROP_MAX,
  ASH_DROP_MIN,
  ASH_RESIDUAL_RATIO,
  BURN_DURATION_MS,
  EXTRA_INHALE_BURN_RATE,
  INHALE_CHARGE_MS,
  MAX_CIGARETTES,
  RING_CHARGE_THRESHOLD,
  addCigarette,
  advance,
  arrangeBundle,
  beginInhale,
  endInhale,
  newRound,
  nextBurnoutMs,
  replaceCigarette,
} from '../casual/smoke/rules.mjs';

test('newRound starts with a single lit cigarette and clean stats', () => {
  const round = newRound({ random: () => 0.5 });
  assert.equal(round.cigarettes.length, 1);
  assert.equal(round.cigarettes[0].remainingMs, BURN_DURATION_MS);
  assert.equal(round.totalLit, 1);
  assert.equal(round.maxLit, 1);
  assert.equal(round.puffs, 0);
  assert.equal(round.rings, 0);
  assert.equal(round.burntOut, false);
  assert.equal(nextBurnoutMs(round), BURN_DURATION_MS);
});

test('inhaling burns faster and deep exhales award smoke rings', () => {
  const round = newRound({ random: () => 0.5 });
  assert.equal(beginInhale(round), true);

  // Advance enough to exceed RING_CHARGE_THRESHOLD (0.62 * 1400ms = 868ms)
  const steps = Math.ceil((INHALE_CHARGE_MS * (RING_CHARGE_THRESHOLD + 0.15)) / 50);
  for (let i = 0; i < steps; i++) {
    advance(round, 0.05);
  }
  const elapsedMs = steps * 50;
  const expectedRemaining = BURN_DURATION_MS - elapsedMs * (1 + EXTRA_INHALE_BURN_RATE);
  assert.ok(Math.abs(round.cigarettes[0].remainingMs - expectedRemaining) < 1);

  const result = endInhale(round, { exhale: true });
  assert.equal(result.exhaled, true);
  assert.equal(result.ring, true);
  assert.equal(round.puffs, 1);
  assert.equal(round.rings, 1);
});

test('ash grows as the cigarette burns and automatically drops when reaching threshold', () => {
  const round = newRound({ random: () => 0.5 });
  const initialThreshold = round.cigarettes[0].ashDropThreshold;
  assert.ok(initialThreshold >= ASH_DROP_MIN && initialThreshold <= ASH_DROP_MAX);

  let drops = 0;
  for (let i = 0; i < 240; i++) {
    const ev = advance(round, 0.05); // 12 seconds total
    drops += ev.ashDrops.length;
  }

  assert.ok(drops >= 1, 'should automatically drop ash during burn');
  assert.equal(round.ashDrops, drops);
  assert.ok(round.cigarettes[0].ashRatio >= ASH_RESIDUAL_RATIO);
  assert.ok(round.cigarettes[0].ashRatio < initialThreshold);
});

test('addCigarette stacks up to MAX_CIGARETTES and replaceCigarette swaps the oldest', () => {
  const round = newRound({ random: () => 0.5 });
  advance(round, 0.1);
  const firstId = round.cigarettes[0].id;

  const added = addCigarette(round);
  assert.equal(added.added, true);
  assert.equal(round.cigarettes.length, 2);
  assert.equal(round.maxLit, 2);
  assert.equal(round.totalLit, 2);

  replaceCigarette(round);
  assert.equal(round.cigarettes.length, 2);
  assert.equal(round.cigarettes.some(c => c.id === firstId), false);
  assert.equal(round.totalLit, 3);

  for (let i = 0; i < MAX_CIGARETTES + 5; i++) {
    addCigarette(round);
  }
  assert.equal(round.cigarettes.length, MAX_CIGARETTES);
  assert.equal(round.maxLit, MAX_CIGARETTES);
});

test('burning out all cigarettes auto-finishes active inhale and marks round burntOut', () => {
  const round = newRound({ random: () => 0.5 });
  round.cigarettes[0].remainingMs = 120;
  beginInhale(round);

  const ev = advance(round, 0.1); // 100ms * 1.65 = 165ms > 120ms
  assert.equal(round.cigarettes.length, 0);
  assert.equal(round.holding, false);
  assert.equal(round.burntOut, true);
  assert.equal(ev.burntOut, true);
  assert.ok(ev.autoExhale?.exhaled, 'should auto-exhale when burning out mid-inhale');
  assert.equal(round.puffs, 1);
});

test('arrangeBundle centers single cigarette and fans out multiple cigarettes cleanly', () => {
  const single = newRound({ random: () => 0.5 });
  const layout1 = arrangeBundle(single.cigarettes);
  assert.equal(layout1.length, 1);
  assert.equal(layout1[0].offsetX, 0);
  assert.equal(layout1[0].yaw, 0);

  for (let i = 0; i < 6; i++) addCigarette(single);
  const layout7 = arrangeBundle(single.cigarettes);
  assert.equal(layout7.length, 7);
  const uniquePositions = new Set(layout7.map(s => `${s.offsetY.toFixed(3)},${s.offsetZ.toFixed(3)}`));
  assert.equal(uniquePositions.size, 7);
  const ySpread = Math.max(...layout7.map(s => s.offsetY)) - Math.min(...layout7.map(s => s.offsetY));
  assert.ok(ySpread >= 1.2, 'multiple cigarettes should visibly fan out along Y');
});
