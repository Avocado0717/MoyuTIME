import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EXTRACT_DURATION_MS,
  HOLD_SHOWCASE_MS,
  MAX_PECKS_PER_BUG,
  MIN_PECKS_PER_BUG,
  PEEK_THRESHOLD,
  advance,
  getHoleProgress,
  isBugPeeking,
  newRound,
  peckOnce,
  setCustomPhotoActive,
} from '../casual/woodpecker/rules.mjs';

test('newRound starts in pecking state with valid tap requirement', () => {
  const round = newRound({ random: () => 0.4 });
  assert.equal(round.state, 'pecking');
  assert.equal(round.pecksOnTree, 0);
  assert.equal(getHoleProgress(round), 0);
  assert.equal(isBugPeeking(round), false);
  assert.ok(round.pecksRequired >= MIN_PECKS_PER_BUG);
  assert.ok(round.pecksRequired <= MAX_PECKS_PER_BUG);
  assert.ok(PEEK_THRESHOLD > 0 && PEEK_THRESHOLD < 1);
});

test('advancing time alone never auto-pecks (tap-only gameplay)', () => {
  const round = newRound({ random: () => 0.5 });
  peckOnce(round);
  const countAfterOneTap = round.pecksOnTree;
  for (let i = 0; i < 40; i += 1) {
    advance(round, 0.05);
  }
  assert.equal(round.pecksOnTree, countAfterOneTap);
  assert.equal(round.state, 'pecking');
});

test('single-bug round progresses cleanly: pecking -> extracting -> holding -> settled', () => {
  const round = newRound({ random: () => 0.5 });
  setCustomPhotoActive(round, true);

  let sawPeek = false;
  let extracted = false;
  for (let i = 0; i < round.pecksRequired; i += 1) {
    const ev = peckOnce(round);
    assert.equal(ev.pecked, true);
    if (ev.peekingStarted) sawPeek = true;
    if (ev.extracted) extracted = true;
  }

  assert.equal(sawPeek, true, 'bug should peek out mid-way');
  assert.equal(extracted, true, 'final tap should extract the bug');
  assert.equal(round.state, 'extracting');
  assert.equal(round.bug.usedCustomPhoto, true);

  // Extra taps after extraction do nothing
  assert.equal(peckOnce(round).pecked, false);

  let enteredHolding = false;
  for (let i = 0; i < Math.ceil(EXTRACT_DURATION_MS / 50) + 1; i += 1) {
    const ev = advance(round, 0.05);
    if (ev.enteredHolding) enteredHolding = true;
  }
  assert.equal(enteredHolding, true);
  assert.equal(round.state, 'holding');

  let enteredSettled = false;
  for (let i = 0; i < Math.ceil(HOLD_SHOWCASE_MS / 50) + 2; i += 1) {
    const ev = advance(round, 0.05);
    if (ev.enteredSettled) enteredSettled = true;
  }
  assert.equal(enteredSettled, true);
  assert.equal(round.state, 'settled');
});

test('newRound preserves custom photo choice when restarting for next bug', () => {
  const round = newRound({ random: () => 0.2, hasCustomPhoto: true });
  assert.equal(round.hasCustomPhoto, true);
  assert.equal(round.bug.usedCustomPhoto, true);
});
