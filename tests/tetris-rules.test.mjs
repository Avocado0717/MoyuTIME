import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advance,
  COLS,
  DODGE_POINTS,
  FLOOR_SINK_WARN,
  LINE_CLEAR_FLASH,
  LINE_POINTS,
  MIN_SAFE_ROW,
  newRound,
  ROWS,
  RUNNER_H,
  score,
  STAR_POINTS,
} from '../casual/tetris/rules.mjs';

function seededRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('newRound starts alive with pre-populated bottom blocks and safe runner spawn', () => {
  const state = newRound({ rng: seededRng(1) });
  assert.equal(state.alive, true);
  assert.equal(state.runner.onGround, true);
  assert.equal(score(state), 0);
  const bottomCount = state.grid[ROWS - 1].filter(Boolean).length;
  assert.ok(bottomCount >= 6, `Expected starter blocks on bottom row, got ${bottomCount}`);
});

test('runner runs left/right, jumps, and stays inside arena bounds', () => {
  const state = newRound({ rng: seededRng(2), starterBlocks: false });
  const startX = state.runner.x;

  for (let i = 0; i < 20; i += 1) {
    advance(state, 0.02, { right: true }, { rng: seededRng(2) });
  }
  assert.ok(state.runner.x > startX, 'Runner should move right');

  // Jump from ground
  advance(state, 0.02, { jumpPressed: true, jumpHeld: true }, { rng: seededRng(2) });
  assert.equal(state.runner.onGround, false);
  assert.ok(state.runner.vy < 0, 'Runner should have upward jump velocity');
  assert.ok(state.events.some(e => e.type === 'jump'));

  // Run far left and clamp at wall
  for (let i = 0; i < 120; i += 1) {
    advance(state, 0.02, { left: true }, { rng: seededRng(2) });
  }
  assert.ok(state.runner.x > 0 && state.runner.x < 1, 'Runner should clamp cleanly to left wall');
});

test('runner can wall-jump off a vertical wall while airborne', () => {
  const state = newRound({ rng: seededRng(3), starterBlocks: false });
  state.runner.x = 0.33;
  state.runner.y = ROWS - 2;
  state.runner.onGround = false;
  state.runner.coyoteTimer = 0;
  state.runner.vy = 1.5;

  advance(state, 0.02, { left: true, jumpPressed: true, jumpHeld: true }, { rng: seededRng(3) });
  assert.ok(state.events.some(e => e.type === 'wallJump'), 'Should trigger wallJump event');
  assert.ok(state.runner.vx > 0, 'Wall jump off left wall should kick right');
  assert.ok(state.runner.vy < 0, 'Wall jump should propel upward');
});

test('falling piece directly onto runner squishes them', () => {
  const state = newRound({ rng: seededRng(4), starterBlocks: false });
  state.runner.x = 5;
  state.runner.y = ROWS - RUNNER_H / 2;
  state.activePiece = {
    id: 1,
    type: 'O',
    x: 3, // O piece occupies cols 4 and 5
    y: ROWS - 3.0,
    rot: 0,
    ghostY: ROWS - 2,
    speed: 10,
    twisted: true,
    willTwist: false,
    twistRow: 99,
    willHardDrop: false,
    hardDropRow: 99,
    telegraphTimer: 0,
    hardDropping: true,
    runnerUnderAt: 0,
  };

  for (let i = 0; i < 15 && state.alive; i += 1) {
    advance(state, 0.02, {}, { rng: seededRng(4) });
  }
  assert.equal(state.alive, false);
  assert.equal(state.cause, 'squished');
  assert.ok(state.events.some(e => e.type === 'die' && e.cause === 'squished'));
});

test('dodging out from under a landing piece awards close-call bonus', () => {
  const state = newRound({ rng: seededRng(5), starterBlocks: false });
  state.elapsed = 5;
  state.runner.x = 6.6;
  state.runner.y = ROWS - RUNNER_H / 2;
  state.activePiece = {
    id: 1,
    type: 'O',
    x: 3, // occupies cols 4 and 5
    y: ROWS - 2.05,
    rot: 0,
    ghostY: ROWS - 2,
    speed: 8,
    twisted: true,
    willTwist: false,
    twistRow: 99,
    willHardDrop: false,
    hardDropRow: 99,
    telegraphTimer: 0,
    hardDropping: false,
    runnerUnderAt: 4.9, // just dodged 0.1s ago
  };

  advance(state, 0.02, { right: true }, { rng: seededRng(5) });
  assert.equal(state.alive, true);
  assert.equal(state.dodges, 1);
  assert.ok(state.events.some(e => e.type === 'closeCall' && e.points === DODGE_POINTS));
});

test('collecting a star awards STAR_POINTS and clears star', () => {
  const state = newRound({ rng: seededRng(6) });
  state.star = { x: state.runner.x + 0.1, y: state.runner.y, bornAt: 0 };
  const before = score(state);

  advance(state, 0.02, {}, { rng: seededRng(6) });
  assert.equal(state.stars, 1);
  assert.equal(state.star, null);
  assert.ok(state.events.some(e => e.type === 'star' && e.points === STAR_POINTS));
  assert.ok(score(state) >= before + STAR_POINTS);
});

test('full row flashes and clears after LINE_CLEAR_FLASH seconds', () => {
  const state = newRound({ rng: seededRng(7), starterBlocks: false });
  // Fill bottom row except cols 4,5
  for (let c = 0; c < COLS; c += 1) {
    if (c !== 4 && c !== 5) state.grid[ROWS - 1][c] = 'J';
  }
  state.runner.x = 1.5;
  state.runner.y = ROWS - 1 - RUNNER_H / 2;
  state.activePiece = {
    id: 1,
    type: 'O',
    x: 3, // fills cols 4,5 at rows ROWS-2 and ROWS-1
    y: ROWS - 2.02,
    rot: 0,
    ghostY: ROWS - 2,
    speed: 6,
    twisted: true,
    willTwist: false,
    twistRow: 99,
    willHardDrop: false,
    hardDropRow: 99,
    telegraphTimer: 0,
    hardDropping: false,
    runnerUnderAt: -99,
  };

  advance(state, 0.02, {}, { rng: seededRng(7) });
  assert.deepEqual(state.clearingRows, [ROWS - 1]);
  assert.ok(state.events.some(e => e.type === 'lineClearStart'));

  let clearedEvent = false;
  const steps = Math.ceil((LINE_CLEAR_FLASH + 0.1) / 0.02);
  for (let i = 0; i < steps; i += 1) {
    advance(state, 0.02, {}, { rng: seededRng(7) });
    if (state.events.some(e => e.type === 'lineClearDone' && e.points === LINE_POINTS)) {
      clearedEvent = true;
    }
  }
  assert.equal(clearedEvent, true);
  assert.equal(state.linesCleared, 1);
  assert.equal(state.clearingRows.length, 0);
});

test('stack exceeding safe height sinks bottom row instead of forcing top-out death', () => {
  const state = newRound({ rng: seededRng(8), starterBlocks: false });
  // Build a tall column in col 0 up to MIN_SAFE_ROW
  for (let r = MIN_SAFE_ROW; r < ROWS; r += 1) {
    state.grid[r][0] = 'J';
  }
  state.runner.x = 8.5;
  state.runner.y = ROWS - RUNNER_H / 2;
  state.activePiece = {
    id: 1,
    type: 'O',
    x: -1, // occupies cols 0 and 1, landing above MIN_SAFE_ROW
    y: MIN_SAFE_ROW - 2.05,
    rot: 0,
    ghostY: MIN_SAFE_ROW - 2,
    speed: 6,
    twisted: true,
    willTwist: false,
    twistRow: 99,
    willHardDrop: false,
    hardDropRow: 99,
    telegraphTimer: 0,
    hardDropping: false,
    runnerUnderAt: -99,
  };

  advance(state, 0.02, {}, { rng: seededRng(8) });
  assert.equal(state.alive, true, 'Game should not top-out kill the runner');
  assert.ok(state.sinkTimer > 0, 'Should start bottom-row crush warning timer first');
  assert.ok(state.events.some(e => e.type === 'floorSinkWarn'), 'Should emit floorSinkWarn before sinking');

  let sinkCount = 0;
  const steps = Math.ceil((FLOOR_SINK_WARN + 0.05) / 0.02);
  for (let i = 0; i < steps; i += 1) {
    advance(state, 0.02, {}, { rng: seededRng(8) });
    if (state.events.some(e => e.type === 'floorSink')) sinkCount += 1;
  }
  assert.equal(sinkCount, 1, 'Should sink exactly one row per warning cycle');
});

test('smart AI actively completes lines during long play', () => {
  const rng = seededRng(99);
  const state = newRound({ rng });
  // Run ~120 seconds of simulated drops while runner stays in a safe side column away from the active piece
  for (let i = 0; i < 6000; i += 1) {
    if (state.activePiece) {
      state.runner.x = state.activePiece.x < 4 ? 9.5 : 0.5;
    }
    state.runner.y = 0.6;
    state.runner.vy = 0;
    advance(state, 0.02, {}, { rng });
    if (!state.alive) break;
  }
  assert.equal(state.alive, true);
  assert.ok(state.linesCleared >= 5, `Expected smart AI to clear multiple lines, got ${state.linesCleared}`);
});

test('jumping into a locked ceiling block shatters it so runner cannot stay trapped in a pocket', () => {
  const state = newRound({ rng: seededRng(10), starterBlocks: false });
  // Seal runner in a 1-row pocket on the bottom floor
  state.runner.x = 5.5;
  state.runner.y = ROWS - RUNNER_H / 2;
  state.grid[ROWS - 1][4] = 'L';
  state.grid[ROWS - 1][6] = 'L';
  state.grid[ROWS - 2][4] = 'J';
  state.grid[ROWS - 2][5] = 'J';
  state.grid[ROWS - 2][6] = 'J';

  let broke = false;
  for (let i = 0; i < 15; i += 1) {
    advance(state, 0.02, { jumpPressed: i === 0, jumpHeld: true }, { rng: seededRng(10) });
    if (state.events.some(e => e.type === 'brickBreak' && e.col === 5 && e.row === ROWS - 2)) {
      broke = true;
      break;
    }
  }
  assert.equal(broke, true, 'Runner should headbutt-break the ceiling block');
  assert.equal(state.grid[ROWS - 2][5], null, 'Broken ceiling block should be cleared');
});

test('staying sealed on the bottom floor when ceiling sinks squishes the runner instead of looping forever', () => {
  const state = newRound({ rng: seededRng(11), starterBlocks: false });
  // Tall stack on col 0 to trigger floorSink, plus a ceiling directly above runner on bottom row
  for (let r = MIN_SAFE_ROW; r < ROWS; r += 1) {
    state.grid[r][0] = 'J';
  }
  state.grid[ROWS - 2][5] = 'T';
  state.runner.x = 5.5;
  state.runner.y = ROWS - RUNNER_H / 2;
  state.activePiece = {
    id: 1,
    type: 'O',
    x: -1,
    y: MIN_SAFE_ROW - 2.05,
    rot: 0,
    ghostY: MIN_SAFE_ROW - 2,
    speed: 6,
    twisted: true,
    willTwist: false,
    twistRow: 99,
    willHardDrop: false,
    hardDropRow: 99,
    telegraphTimer: 0,
    hardDropping: false,
    runnerUnderAt: -99,
  };

  advance(state, 0.02, {}, { rng: seededRng(11) });
  assert.ok(state.sinkTimer > 0, 'Should warn before crushing bottom row');
  const steps = Math.ceil((FLOOR_SINK_WARN + 0.1) / 0.02);
  for (let i = 0; i < steps && state.alive; i += 1) {
    advance(state, 0.02, {}, { rng: seededRng(11) });
  }
  assert.equal(state.alive, false, 'Sinking ceiling onto floor-pinned runner must squish them');
  assert.equal(state.cause, 'squished');
});

test('running into the side of a falling piece blocks/pushes runner instead of killing them', () => {
  const state = newRound({ rng: seededRng(12), starterBlocks: false });
  // Falling O piece occupies cols 4..5, rows 14.3..16.3 -> runner runs into its left side from col 3
  state.runner.x = 3.65;
  state.runner.y = ROWS - RUNNER_H / 2;
  state.activePiece = {
    id: 1,
    type: 'O',
    x: 3, // occupies cols 4 and 5
    y: ROWS - 2.4,
    rot: 0,
    ghostY: ROWS - 2,
    speed: 4,
    twisted: true,
    willTwist: false,
    twistRow: 99,
    willHardDrop: false,
    hardDropRow: 99,
    telegraphTimer: 0,
    hardDropping: false,
    runnerUnderAt: -99,
  };

  for (let i = 0; i < 6; i += 1) {
    advance(state, 0.02, { right: true }, { rng: seededRng(12) });
  }
  assert.equal(state.alive, true, 'Side collision with falling piece should not kill runner');
  assert.ok(state.runner.x <= 4.0, 'Runner should be blocked cleanly on the left side of the piece');
});
