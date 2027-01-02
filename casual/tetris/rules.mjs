/**
 * casual/tetris/rules.mjs
 * Pure deterministic game engine for Block & Run! (块跑).
 * Zero DOM dependencies so it can be unit-tested directly in Node.
 */

export const COLS = 10;
export const ROWS = 16;
export const MAX_STACK_HEIGHT = 9;
export const MIN_SAFE_ROW = ROWS - MAX_STACK_HEIGHT;

export const DODGE_POINTS = 15;
export const STAR_POINTS = 25;
export const LINE_POINTS = 10;

// Runner dimensions & physics (in grid cells)
export const RUNNER_W = 0.64;
export const RUNNER_H = 0.78;
export const RUN_ACCEL = 42;
export const RUN_DECEL = 38;
export const RUN_MAX_SPEED = 6.4;
export const GRAVITY = 29;
export const MAX_FALL_SPEED = 16.5;
export const JUMP_VEL = -11.5;
export const WALL_JUMP_VX = 6.2;
export const WALL_JUMP_VY = -10.6;
export const WALL_SLIDE_MAX_VY = 3.2;
export const COYOTE_TIME = 0.1;
export const JUMP_BUFFER_TIME = 0.11;

export const CLOSE_CALL_WINDOW = 0.3;
export const LINE_CLEAR_FLASH = 0.6;
export const FLOOR_SINK_WARN = 0.72;
export const HARD_DROP_TELEGRAPH = 0.42;
export const HARD_DROP_SPEED = 32;

// Classic 7 Tetrominoes with retro arcade palette IDs
export const PIECE_TYPES = ['I', 'O', 'T', 'S', 'Z', 'L', 'J'];

export const SHAPES = {
  I: [
    [[0, 1], [1, 1], [2, 1], [3, 1]],
    [[2, 0], [2, 1], [2, 2], [2, 3]],
    [[0, 2], [1, 2], [2, 2], [3, 2]],
    [[1, 0], [1, 1], [1, 2], [1, 3]],
  ],
  O: [
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [2, 1]],
  ],
  T: [
    [[1, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [1, 2]],
    [[1, 0], [0, 1], [1, 1], [1, 2]],
  ],
  S: [
    [[1, 0], [2, 0], [0, 1], [1, 1]],
    [[1, 0], [1, 1], [2, 1], [2, 2]],
    [[1, 1], [2, 1], [0, 2], [1, 2]],
    [[0, 0], [0, 1], [1, 1], [1, 2]],
  ],
  Z: [
    [[0, 0], [1, 0], [1, 1], [2, 1]],
    [[2, 0], [1, 1], [2, 1], [1, 2]],
    [[0, 1], [1, 1], [1, 2], [2, 2]],
    [[1, 0], [0, 1], [1, 1], [0, 2]],
  ],
  L: [
    [[2, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [1, 1], [1, 2], [2, 2]],
    [[0, 1], [1, 1], [2, 1], [0, 2]],
    [[0, 0], [1, 0], [1, 1], [1, 2]],
  ],
  J: [
    [[0, 0], [0, 1], [1, 1], [2, 1]],
    [[1, 0], [2, 0], [1, 1], [1, 2]],
    [[0, 1], [1, 1], [2, 1], [2, 2]],
    [[1, 0], [1, 1], [0, 2], [1, 2]],
  ],
};

function createEmptyGrid() {
  return Array.from({ length: ROWS }, () => Array(COLS).fill(null));
}

function defaultRng() {
  return Math.random();
}

export function getPieceCells(piece, overrideY = piece.y, overrideX = piece.x, overrideRot = piece.rot) {
  const shape = SHAPES[piece.type][overrideRot & 3];
  return shape.map(([dx, dy]) => ({ x: overrideX + dx, y: overrideY + dy }));
}

function getShapeBounds(type, rot) {
  const shape = SHAPES[type][rot & 3];
  let minX = 4;
  let maxX = -1;
  let minY = 4;
  let maxY = -1;
  for (const [dx, dy] of shape) {
    if (dx < minX) minX = dx;
    if (dx > maxX) maxX = dx;
    if (dy < minY) minY = dy;
    if (dy > maxY) maxY = dy;
  }
  return { minX, maxX, minY, maxY };
}

export function isCellSolid(grid, col, row) {
  if (col < 0 || col >= COLS) return true;
  if (row >= ROWS) return true;
  if (row < 0) return false;
  return grid[row][col] !== null;
}

export function pieceFitsAt(grid, type, x, y, rot) {
  const shape = SHAPES[type][rot & 3];
  const rowFloor = Math.floor(y + 1e-6);
  const rowCeil = Math.ceil(y - 1e-6);
  for (const [dx, dy] of shape) {
    const cx = x + dx;
    if (cx < 0 || cx >= COLS) return false;
    if (rowCeil + dy >= ROWS) return false;
    if (rowFloor + dy >= 0 && rowFloor + dy < ROWS && grid[rowFloor + dy][cx] !== null) return false;
    if (rowCeil + dy >= 0 && rowCeil + dy < ROWS && grid[rowCeil + dy][cx] !== null) return false;
  }
  return true;
}

export function computeGhostY(grid, piece) {
  let gy = Math.floor(piece.y);
  const shape = SHAPES[piece.type][piece.rot & 3];
  while (true) {
    const nextY = gy + 1;
    let blocked = false;
    for (const [dx, dy] of shape) {
      const cx = piece.x + dx;
      const cy = nextY + dy;
      if (cy >= ROWS || (cy >= 0 && grid[cy][cx] !== null)) {
        blocked = true;
        break;
      }
    }
    if (blocked) break;
    gy = nextY;
    if (gy > ROWS) break;
  }
  return gy;
}

function getDifficulty(elapsed) {
  if (elapsed < 12) {
    return {
      phase: 1,
      dropSpeed: 3.6 + elapsed * 0.12,
      spawnDelay: 0.52,
      twistChance: 0.08,
      hardDropChance: 0,
      aimChance: 0.42,
    };
  }
  if (elapsed < 28) {
    const t = (elapsed - 12) / 16;
    return {
      phase: 2,
      dropSpeed: 5.0 + t * 1.8,
      spawnDelay: 0.42 - t * 0.1,
      twistChance: 0.34 + t * 0.16,
      hardDropChance: 0.12 + t * 0.14,
      aimChance: 0.55,
    };
  }
  if (elapsed < 55) {
    const t = (elapsed - 28) / 27;
    return {
      phase: 3,
      dropSpeed: 6.8 + t * 2.2,
      spawnDelay: 0.32 - t * 0.08,
      twistChance: 0.52,
      hardDropChance: 0.3 + t * 0.16,
      aimChance: 0.65,
    };
  }
  return {
    phase: 4,
    dropSpeed: Math.min(11.0, 9.0 + (elapsed - 55) * 0.05),
    spawnDelay: 0.2,
    twistChance: 0.56,
    hardDropChance: 0.48,
    aimChance: 0.72,
  };
}

function refillBag(rng) {
  const bag = [...PIECE_TYPES];
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

function evaluatePlacement(grid, type, x, rot, runnerX, pressureWeight, stackHeight, rng) {
  const gy = computeGhostY(grid, { type, x, y: -2, rot });
  const cells = getPieceCells({ type, x, y: gy, rot }, gy, x, rot);

  let minCellY = ROWS;
  let minCellX = COLS;
  let maxCellX = -1;
  for (const c of cells) {
    if (c.y < 0 || c.y >= ROWS || c.x < 0 || c.x >= COLS) return -Infinity;
    if (c.y < minCellY) minCellY = c.y;
    if (c.x < minCellX) minCellX = c.x;
    if (c.x > maxCellX) maxCellX = c.x;
  }

  // Clone only affected rows to score resulting board cheaply
  const temp = grid.map(row => row.slice());
  for (const c of cells) {
    temp[c.y][c.x] = type;
  }

  // Count completed lines
  let lines = 0;
  for (let r = 0; r < ROWS; r += 1) {
    if (temp[r].every(cell => cell !== null)) lines += 1;
  }

  // Column heights & holes
  const heights = new Array(COLS).fill(0);
  let holes = 0;
  let aggHeight = 0;
  for (let c = 0; c < COLS; c += 1) {
    let seenBlock = false;
    for (let r = 0; r < ROWS; r += 1) {
      if (temp[r][c] !== null) {
        if (!seenBlock) {
          heights[c] = ROWS - r;
          aggHeight += heights[c];
          seenBlock = true;
        }
      } else if (seenBlock) {
        holes += 1;
      }
    }
  }

  let bumpiness = 0;
  for (let c = 0; c < COLS - 1; c += 1) {
    bumpiness += Math.abs(heights[c] - heights[c + 1]);
  }

  // Stronger runner pressure + more human imperfection when stack is low;
  // only chase line clears aggressively once the stack grows taller.
  const pieceCenterX = (minCellX + maxCellX + 1) / 2;
  const distToRunner = Math.abs(pieceCenterX - runnerX);
  const runnerPressure = distToRunner <= 3.0 ? (3.0 - distToRunner) * pressureWeight : 0;
  const lineWeight = stackHeight >= 6 ? 9.5 : 3.2;

  return (
    lines * lineWeight
    - holes * 1.9
    - aggHeight * 0.42
    - bumpiness * 0.28
    + runnerPressure
    + rng() * 1.85
  );
}

function chooseSmartPlacement(state, type, rng) {
  const diff = getDifficulty(state.elapsed);
  const stackHeight = ROWS - getTopOccupiedRow(state.grid);
  const pressureWeight = 0.65 + diff.aimChance * 0.75;
  const rotCount = type === 'O' ? 1 : 4;

  let best = null;
  let bestScore = -Infinity;

  for (let rot = 0; rot < rotCount; rot += 1) {
    const { minX, maxX } = getShapeBounds(type, rot);
    const minPos = -minX;
    const maxPos = COLS - 1 - maxX;
    for (let x = minPos; x <= maxPos; x += 1) {
      const val = evaluatePlacement(state.grid, type, x, rot, state.runner.x, pressureWeight, stackHeight, rng);
      if (val > bestScore) {
        bestScore = val;
        best = { x, rot };
      }
    }
  }

  if (best) return best;
  const fallbackRot = Math.floor(rng() * 4);
  const { minX, maxX } = getShapeBounds(type, fallbackRot);
  const x = Math.max(-minX, Math.min(COLS - 1 - maxX, Math.floor(COLS / 2) - 1));
  return { x, rot: fallbackRot };
}

function spawnPiece(state, rng) {
  if (state.bag.length === 0) state.bag = refillBag(rng);
  const type = state.bag.pop();
  const diff = getDifficulty(state.elapsed);
  const target = chooseSmartPlacement(state, type, rng);

  // If this piece will twist mid-air, start 1 rotation off and snap into the optimal rotation on the way down!
  let startRot = target.rot;
  let startX = target.x;
  let willTwist = type !== 'O' && state.runner.y > 6 && rng() < diff.twistChance;
  if (willTwist) {
    const altRot = (target.rot + 3) & 3;
    const { minX, maxX } = getShapeBounds(type, altRot);
    const clampedX = Math.max(-minX, Math.min(COLS - 1 - maxX, target.x));
    if (pieceFitsAt(state.grid, type, clampedX, -1, altRot)) {
      startRot = altRot;
      startX = clampedX;
    } else {
      willTwist = false;
    }
  }

  const { minY } = getShapeBounds(type, startRot);
  const y = -minY - 1.4;

  const piece = {
    id: ++state.nextPieceId,
    type,
    x: startX,
    y,
    rot: startRot,
    targetX: target.x,
    targetRot: target.rot,
    ghostY: 0,
    speed: diff.dropSpeed,
    twisted: false,
    willTwist,
    twistRow: 1.8 + rng() * 2.8,
    willHardDrop: rng() < diff.hardDropChance,
    hardDropRow: 2.6 + rng() * 3.2,
    telegraphTimer: 0,
    hardDropping: false,
    runnerUnderAt: -99,
  };
  piece.ghostY = computeGhostY(state.grid, piece);
  state.activePiece = piece;
}

function spawnStar(state, rng) {
  const candidates = [];
  for (let r = 3; r < ROWS; r += 1) {
    for (let c = 0; c < COLS; c += 1) {
      if (state.grid[r][c] !== null) continue;
      // Prefer cells with a floor within 3 tiles below so the runner can reach them
      let floorDist = 0;
      while (r + floorDist + 1 < ROWS && state.grid[r + floorDist + 1][c] === null) {
        floorDist += 1;
      }
      if (floorDist > 2) continue;
      const distToRunner = Math.hypot(c + 0.5 - state.runner.x, r + 0.5 - state.runner.y);
      if (distToRunner < 2.4) continue;
      candidates.push({ c, r, weight: 1 + (ROWS - r) * 0.25 });
    }
  }
  if (candidates.length === 0) {
    state.star = null;
    return;
  }
  let total = 0;
  for (const item of candidates) total += item.weight;
  let pick = rng() * total;
  let chosen = candidates[candidates.length - 1];
  for (const item of candidates) {
    pick -= item.weight;
    if (pick <= 0) {
      chosen = item;
      break;
    }
  }
  state.star = {
    x: chosen.c + 0.5,
    y: chosen.r + 0.5,
    bornAt: state.elapsed,
  };
}

function seedStarterBlocks(grid, rng) {
  // Pre-populate 2-3 lively rows at the bottom like an active Tetris game,
  // leaving a clean spawn pocket near the center (cols 4-5) and gaps ready for early line clears.
  const templates = [
    // Stepped side terrain with wider gaps so bottom row doesn't instant-clear
    [
      { r: ROWS - 1, cols: [0, 1, 2, 7, 8, 9] },
      { r: ROWS - 2, cols: [0, 1, 8, 9] },
      { r: ROWS - 3, cols: [0, 9] },
    ],
    // Asymmetric staircase with climbable ledges
    [
      { r: ROWS - 1, cols: [0, 1, 2, 6, 7, 8] },
      { r: ROWS - 2, cols: [0, 1, 7, 8] },
      { r: ROWS - 3, cols: [0, 8] },
    ],
    // Twin ledges framing center arena
    [
      { r: ROWS - 1, cols: [0, 1, 3, 6, 8, 9] },
      { r: ROWS - 2, cols: [0, 1, 8, 9] },
      { r: ROWS - 3, cols: [1, 8] },
    ],
  ];
  const chosen = templates[Math.floor(rng() * templates.length)];
  for (const rowSpec of chosen) {
    for (const c of rowSpec.cols) {
      grid[rowSpec.r][c] = PIECE_TYPES[Math.floor(rng() * PIECE_TYPES.length)];
    }
  }
}

function findSpawnY(grid, x) {
  const col = Math.max(0, Math.min(COLS - 1, Math.floor(x)));
  for (let r = 0; r < ROWS; r += 1) {
    if (grid[r][col] !== null) {
      return r - RUNNER_H / 2;
    }
  }
  return ROWS - RUNNER_H / 2;
}

export function newRound({ rng = defaultRng, starterBlocks = true } = {}) {
  const grid = createEmptyGrid();
  if (starterBlocks) {
    seedStarterBlocks(grid, rng);
  }
  const spawnX = COLS / 2;
  const spawnY = findSpawnY(grid, spawnX);

  const state = {
    elapsed: 0,
    alive: true,
    cause: null, // 'squished'
    dodges: 0,
    stars: 0,
    linesCleared: 0,
    blocksDropped: 0,
    bonusAt: -99,
    grid,
    bag: refillBag(rng),
    nextPieceId: 0,
    activePiece: null,
    spawnTimer: 0.45,
    clearingRows: [],
    clearTimer: 0,
    sinkTimer: 0,
    star: null,
    starTimer: 2.2,
    runner: {
      x: spawnX,
      y: spawnY,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: true,
      wallDir: 0, // -1 touching left wall, 1 touching right wall
      coyoteTimer: 0,
      jumpBuffer: 0,
      runPhase: 0,
      squishedAt: -1,
      sweating: false,
      lookX: COLS / 2,
      lookY: 0,
    },
    events: [],
  };
  return state;
}

export function score(state) {
  return (
    Math.floor(state.elapsed * 2)
    + state.dodges * DODGE_POINTS
    + state.stars * STAR_POINTS
    + state.linesCleared * LINE_POINTS
  );
}

function getRunnerBox(runner) {
  const halfW = RUNNER_W / 2;
  const halfH = RUNNER_H / 2;
  return {
    left: runner.x - halfW,
    right: runner.x + halfW,
    top: runner.y - halfH,
    bottom: runner.y + halfH,
  };
}

function boxesOverlap(a, b, eps = 0.001) {
  return (
    a.left < b.right - eps
    && a.right > b.left + eps
    && a.top < b.bottom - eps
    && a.bottom > b.top + eps
  );
}

function resolveRunnerHorizontal(state, dx) {
  const r = state.runner;
  const halfW = RUNNER_W / 2;
  const halfH = RUNNER_H / 2;
  r.x += dx;

  // Arena bounds
  if (r.x - halfW < 0) {
    r.x = halfW;
    r.vx = 0;
  } else if (r.x + halfW > COLS) {
    r.x = COLS - halfW;
    r.vx = 0;
  }

  const topRow = Math.max(0, Math.floor(r.y - halfH + 0.04));
  const botRow = Math.min(ROWS - 1, Math.floor(r.y + halfH - 0.04));

  if (dx > 0) {
    const rightCol = Math.floor(r.x + halfW);
    for (let row = topRow; row <= botRow; row += 1) {
      if (isCellSolid(state.grid, rightCol, row)) {
        r.x = rightCol - halfW;
        r.vx = 0;
        break;
      }
    }
  } else if (dx < 0) {
    const leftCol = Math.floor(r.x - halfW);
    for (let row = topRow; row <= botRow; row += 1) {
      if (isCellSolid(state.grid, leftCol, row)) {
        r.x = leftCol + 1 + halfW;
        r.vx = 0;
        break;
      }
    }
  }
}

function resolveRunnerVertical(state, dy) {
  const r = state.runner;
  const halfW = RUNNER_W / 2;
  const halfH = RUNNER_H / 2;
  r.y += dy;
  r.onGround = false;

  const leftCol = Math.max(0, Math.floor(r.x - halfW + 0.04));
  const rightCol = Math.min(COLS - 1, Math.floor(r.x + halfW - 0.04));

  if (dy >= 0) {
    if (r.y + halfH >= ROWS) {
      r.y = ROWS - halfH;
      r.vy = 0;
      r.onGround = true;
      return;
    }
    const botRow = Math.floor(r.y + halfH);
    for (let col = leftCol; col <= rightCol; col += 1) {
      if (isCellSolid(state.grid, col, botRow)) {
        r.y = botRow - halfH;
        r.vy = 0;
        r.onGround = true;
        return;
      }
    }
  } else {
    const topRow = Math.floor(r.y - halfH);
    if (topRow < 0) {
      r.y = halfH;
      r.vy = 0;
      return;
    }
    // Check if runner headbutts a locked block while jumping upward -> smash it (Mario-style escape!)
    const hitCols = [];
    for (let col = leftCol; col <= rightCol; col += 1) {
      if (isCellSolid(state.grid, col, topRow)) {
        hitCols.push(col);
      }
    }
    if (hitCols.length > 0) {
      if (r.vy < -2.2) {
        // Pick the column closest to runner's center and shatter that single locked block
        let targetCol = hitCols[0];
        let bestDist = Math.abs(targetCol + 0.5 - r.x);
        for (const col of hitCols) {
          const d = Math.abs(col + 0.5 - r.x);
          if (d < bestDist) {
            bestDist = d;
            targetCol = col;
          }
        }
        const brokenType = state.grid[topRow][targetCol];
        if (brokenType !== null) {
          state.grid[topRow][targetCol] = null;
          state.events.push({
            type: 'brickBreak',
            col: targetCol,
            row: topRow,
            pieceType: brokenType,
          });
        }
        r.y = topRow + 1 + halfH;
        r.vy = 1.6;
      } else {
        r.y = topRow + 1 + halfH;
        r.vy = 0;
      }
      return;
    }
  }
}

function detectWallTouch(state) {
  const r = state.runner;
  const halfW = RUNNER_W / 2;
  const halfH = RUNNER_H / 2;
  const topRow = Math.max(0, Math.floor(r.y - halfH + 0.1));
  const botRow = Math.min(ROWS - 1, Math.floor(r.y + halfH - 0.1));

  // Left wall
  if (r.x - halfW <= 0.03) return -1;
  const leftCheck = Math.floor(r.x - halfW - 0.04);
  for (let row = topRow; row <= botRow; row += 1) {
    if (isCellSolid(state.grid, leftCheck, row)) return -1;
  }

  // Right wall
  if (r.x + halfW >= COLS - 0.03) return 1;
  const rightCheck = Math.floor(r.x + halfW + 0.04);
  for (let row = topRow; row <= botRow; row += 1) {
    if (isCellSolid(state.grid, rightCheck, row)) return 1;
  }

  return 0;
}

function killRunner(state, cause) {
  if (!state.alive) return;
  state.alive = false;
  state.cause = cause;
  state.runner.squishedAt = state.elapsed;
  state.events.push({ type: 'die', cause, x: state.runner.x, y: state.runner.y });
}

function checkRunnerInsideSolid(state) {
  const box = getRunnerBox(state.runner);
  const c0 = Math.max(0, Math.floor(box.left + 0.1));
  const c1 = Math.min(COLS - 1, Math.floor(box.right - 0.1));
  const r0 = Math.max(0, Math.floor(box.top + 0.1));
  const r1 = Math.min(ROWS - 1, Math.floor(box.bottom - 0.1));
  for (let row = r0; row <= r1; row += 1) {
    for (let col = c0; col <= c1; col += 1) {
      if (state.grid[row][col] !== null) return true;
    }
  }
  return false;
}

function isRunnerUnderPiece(state, piece) {
  const cells = getPieceCells(piece);
  const r = state.runner;
  let minX = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const c of cells) {
    if (c.x < minX) minX = c.x;
    if (c.x + 1 > maxX) maxX = c.x + 1;
    if (c.y + 1 > maxY) maxY = c.y + 1;
  }
  return r.x >= minX - 0.15 && r.x <= maxX + 0.15 && r.y >= maxY - 0.4;
}

function tryTwistPiece(state, piece) {
  piece.twisted = true;
  const nextRot = piece.targetRot ?? ((piece.rot + 1) & 3);
  const desiredX = piece.targetX ?? piece.x;
  for (const candidateX of [desiredX, piece.x, desiredX - 1, desiredX + 1]) {
    if (pieceFitsAt(state.grid, piece.type, candidateX, piece.y, nextRot)) {
      piece.x = candidateX;
      piece.rot = nextRot;
      piece.ghostY = computeGhostY(state.grid, piece);
      state.events.push({ type: 'rotate', x: piece.x, y: piece.y });
      return;
    }
  }
}

function getTopOccupiedRow(grid) {
  for (let r = 0; r < ROWS; r += 1) {
    if (grid[r].some(cell => cell !== null)) return r;
  }
  return ROWS;
}

function sinkBottomRow(state) {
  // Crush bottommost row and shift entire stack down by 1 so the board never tops out
  state.grid.pop();
  state.grid.unshift(Array(COLS).fill(null));

  // Shift runner down smoothly with the sinking tower
  const maxRunnerY = ROWS - RUNNER_H / 2;
  state.runner.y = Math.min(maxRunnerY, state.runner.y + 1);

  // Shift star down or clear if crushed at the bottom
  if (state.star) {
    if (state.star.y + 1 >= ROWS) {
      state.star = null;
      state.starTimer = 0.8;
    } else {
      state.star.y += 1;
    }
  }

  state.events.push({ type: 'floorSink', row: ROWS - 1 });

  // If the runner stayed trapped on the bottom floor and the sinking ceiling crushed them, squish!
  if (checkRunnerInsideSolid(state)) {
    killRunner(state, 'squished');
  }
}

function lockActivePiece(state) {
  const piece = state.activePiece;
  const lockY = computeGhostY(state.grid, piece);
  const cells = getPieceCells(piece, lockY);

  for (const { x, y } of cells) {
    if (y >= 0 && y < ROWS && x >= 0 && x < COLS) {
      state.grid[y][x] = piece.type;
    }
  }

  state.blocksDropped += 1;
  state.events.push({
    type: 'land',
    hard: piece.hardDropping,
    cells,
    pieceType: piece.type,
  });

  // Check if runner got squished by the locked piece
  if (checkRunnerInsideSolid(state)) {
    killRunner(state, 'squished');
    state.activePiece = null;
    return;
  }

  // Check Close Call (贴脸闪避): runner was under this piece moments before impact and dodged!
  if (state.elapsed - piece.runnerUnderAt <= CLOSE_CALL_WINDOW) {
    let minX = Infinity;
    let maxX = -Infinity;
    for (const c of cells) {
      if (c.x < minX) minX = c.x;
      if (c.x + 1 > maxX) maxX = c.x + 1;
    }
    const nearHorizontally = state.runner.x >= minX - 1.5 && state.runner.x <= maxX + 1.5;
    if (nearHorizontally) {
      state.dodges += 1;
      state.bonusAt = state.elapsed;
      state.events.push({
        type: 'closeCall',
        points: DODGE_POINTS,
        x: state.runner.x,
        y: state.runner.y - 0.7,
      });
    }
  }

  // Check if star got buried
  if (state.star) {
    const sc = Math.floor(state.star.x);
    const sr = Math.floor(state.star.y);
    if (sr >= 0 && sr < ROWS && sc >= 0 && sc < COLS && state.grid[sr][sc] !== null) {
      state.star = null;
      state.starTimer = 0.8;
    }
  }

  state.activePiece = null;

  // Check full rows for Line Clear
  const fullRows = [];
  for (let r = 0; r < ROWS; r += 1) {
    if (state.grid[r].every(cell => cell !== null)) {
      fullRows.push(r);
    }
  }

  if (fullRows.length > 0) {
    state.clearingRows = fullRows;
    state.clearTimer = LINE_CLEAR_FLASH;
    state.sinkTimer = 0;
    state.events.push({ type: 'lineClearStart', rows: fullRows });
  } else if (getTopOccupiedRow(state.grid) < MIN_SAFE_ROW && state.sinkTimer <= 0) {
    // Queue a single bottom-row crush with clear visual + audio warning
    state.sinkTimer = FLOOR_SINK_WARN;
    state.events.push({ type: 'floorSinkWarn', row: ROWS - 1 });
  }

  const diff = getDifficulty(state.elapsed);
  state.spawnTimer = diff.spawnDelay;
}

function finishLineClear(state) {
  const rows = state.clearingRows;
  const count = rows.length;
  const rowSet = new Set(rows);
  const nextGrid = [];
  for (let r = 0; r < ROWS; r += 1) {
    if (!rowSet.has(r)) nextGrid.push(state.grid[r]);
  }
  while (nextGrid.length < ROWS) {
    nextGrid.unshift(Array(COLS).fill(null));
  }
  state.grid = nextGrid;
  state.clearingRows = [];
  state.linesCleared += count;
  state.bonusAt = state.elapsed;
  state.events.push({ type: 'lineClearDone', rows, count, points: count * LINE_POINTS });

  // If the runner was standing under an overhang that collapsed down onto them, squish!
  if (checkRunnerInsideSolid(state)) {
    killRunner(state, 'squished');
  }
}

/**
 * Advance simulation by `dt` seconds.
 * @param {object} state
 * @param {number} dtDelta - seconds (clamped internally to <= 0.05)
 * @param {{ left?: boolean, right?: boolean, jumpPressed?: boolean, jumpHeld?: boolean }} input
 * @param {{ rng?: () => number }} options
 */
export function advance(state, dtDelta, input = {}, { rng = defaultRng } = {}) {
  state.events = [];
  if (!state.alive) return state;

  const dt = Math.min(0.05, Math.max(0, dtDelta));
  state.elapsed += dt;

  const r = state.runner;
  const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);

  // 1. Runner horizontal movement
  if (moveDir !== 0) {
    r.facing = moveDir;
    r.vx += moveDir * RUN_ACCEL * dt;
    if (Math.abs(r.vx) > RUN_MAX_SPEED) {
      r.vx = Math.sign(r.vx) * RUN_MAX_SPEED;
    }
  } else {
    const decel = RUN_DECEL * dt;
    if (Math.abs(r.vx) <= decel) r.vx = 0;
    else r.vx -= Math.sign(r.vx) * decel;
  }

  // Jump buffering & coyote time
  if (input.jumpPressed) r.jumpBuffer = JUMP_BUFFER_TIME;
  else r.jumpBuffer = Math.max(0, r.jumpBuffer - dt);

  if (r.onGround) r.coyoteTimer = COYOTE_TIME;
  else r.coyoteTimer = Math.max(0, r.coyoteTimer - dt);

  r.wallDir = r.onGround ? 0 : detectWallTouch(state);

  // Execute jump or wall-jump
  if (r.jumpBuffer > 0) {
    if (r.coyoteTimer > 0) {
      r.vy = JUMP_VEL;
      r.onGround = false;
      r.coyoteTimer = 0;
      r.jumpBuffer = 0;
      state.events.push({ type: 'jump', x: r.x, y: r.y + RUNNER_H / 2 });
    } else if (r.wallDir !== 0) {
      r.vx = -r.wallDir * WALL_JUMP_VX;
      r.vy = WALL_JUMP_VY;
      r.facing = -r.wallDir;
      r.jumpBuffer = 0;
      state.events.push({ type: 'wallJump', x: r.x + r.wallDir * (RUNNER_W / 2), y: r.y, wallDir: r.wallDir });
    }
  }

  // Variable jump height (short hop when releasing jump early)
  if (!input.jumpHeld && r.vy < -4.5) {
    r.vy += GRAVITY * 1.15 * dt;
  }

  // Gravity & wall slide
  r.vy = Math.min(MAX_FALL_SPEED, r.vy + GRAVITY * dt);
  if (!r.onGround && r.wallDir !== 0 && r.vy > WALL_SLIDE_MAX_VY && moveDir === r.wallDir) {
    r.vy = WALL_SLIDE_MAX_VY;
  }

  resolveRunnerHorizontal(state, r.vx * dt);
  resolveRunnerVertical(state, r.vy * dt);

  if (r.onGround && Math.abs(r.vx) > 0.4) {
    r.runPhase += dt * Math.abs(r.vx) * 2.4;
  } else if (r.onGround) {
    r.runPhase = 0;
  }

  // 2. Line clear countdown
  if (state.clearingRows.length > 0) {
    state.clearTimer -= dt;
    if (state.clearTimer <= 0) {
      finishLineClear(state);
      if (!state.alive) return state;
      if (getTopOccupiedRow(state.grid) < MIN_SAFE_ROW && state.sinkTimer <= 0) {
        state.sinkTimer = FLOOR_SINK_WARN;
        state.events.push({ type: 'floorSinkWarn', row: ROWS - 1 });
      }
    }
  }

  // 2b. One-row-at-a-time bottom crush countdown when stack is too high
  if (state.sinkTimer > 0 && state.clearingRows.length === 0) {
    state.sinkTimer -= dt;
    if (state.sinkTimer <= 0) {
      state.sinkTimer = 0;
      sinkBottomRow(state);
      if (!state.alive) return state;
      // If still too high after removing 1 row, queue the next row clearly one-by-one
      if (getTopOccupiedRow(state.grid) < MIN_SAFE_ROW) {
        state.sinkTimer = FLOOR_SINK_WARN;
        state.events.push({ type: 'floorSinkWarn', row: ROWS - 1 });
      }
    }
  }

  // 3. Active falling piece
  if (!state.activePiece && state.clearingRows.length === 0 && state.sinkTimer <= 0) {
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnPiece(state, rng);
    }
  } else if (state.activePiece) {
    const piece = state.activePiece;
    const prevY = piece.y;

    if (isRunnerUnderPiece(state, piece)) {
      piece.runnerUnderAt = state.elapsed;
    }

    // Mid-air twist (rotate into optimal orientation)
    if (piece.willTwist && !piece.twisted && !piece.hardDropping && piece.telegraphTimer <= 0) {
      if (piece.y >= piece.twistRow) {
        tryTwistPiece(state, piece);
      }
    }

    // Hard drop telegraph
    if (piece.willHardDrop && !piece.hardDropping && piece.telegraphTimer <= 0) {
      const distAboveGhost = piece.ghostY - piece.y;
      if (piece.y >= piece.hardDropRow && distAboveGhost >= 3) {
        piece.telegraphTimer = HARD_DROP_TELEGRAPH;
        piece.willHardDrop = false;
        state.events.push({ type: 'hardDropWarn', x: piece.x, y: piece.y });
      }
    }

    if (piece.telegraphTimer > 0) {
      piece.telegraphTimer -= dt;
      if (piece.telegraphTimer <= 0) {
        piece.hardDropping = true;
      }
    } else {
      const speed = piece.hardDropping ? HARD_DROP_SPEED : piece.speed;
      piece.y += speed * dt;
    }

    piece.ghostY = computeGhostY(state.grid, piece);

    // Check collision between falling piece and runner
    const cells = getPieceCells(piece);
    const pieceSpeed = piece.telegraphTimer > 0 ? 0 : (piece.hardDropping ? HARD_DROP_SPEED : piece.speed);
    for (const c of cells) {
      const rBox = getRunnerBox(r);
      const cellBox = {
        left: c.x + 0.04,
        right: c.x + 0.96,
        top: c.y + 0.04,
        bottom: c.y + 0.96,
      };
      if (!boxesOverlap(rBox, cellBox)) continue;

      const overlapX = Math.min(rBox.right, c.x + 1) - Math.max(rBox.left, c.x);
      const overlapY = Math.min(rBox.bottom, c.y + 1) - Math.max(rBox.top, c.y);

      // 1. Standing / landing on top of the falling block -> ride it and allow jumping off!
      const runnerOnTop = r.y < c.y + 0.25 && rBox.bottom - c.y <= 0.38 && r.vy >= -0.5;
      if (runnerOnTop) {
        r.y = c.y - RUNNER_H / 2;
        r.vy = pieceSpeed;
        r.onGround = true;
        continue;
      }

      // 2. True crush from above: requires substantial horizontal overlap under the block's bottom
      const prevCellBottom = c.y - (piece.y - prevY) + 1;
      const cellAboveRunner = c.y + 0.5 < r.y;
      const enoughHeadOverlap = overlapX >= 0.28;
      const cameFromAbove = cellAboveRunner && (prevCellBottom <= rBox.top + 0.38 || piece.hardDropping);
      if (enoughHeadOverlap && cameFromAbove && overlapY <= overlapX + 0.15) {
        killRunner(state, 'squished');
        return state;
      }

      // 3. Side bump: treat falling block's side as a solid moving wall (never insta-kill!)
      const pushLeft = r.x < c.x + 0.5;
      const targetDx = pushLeft
        ? (c.x - RUNNER_W / 2 - r.x - 0.01)
        : (c.x + 1 + RUNNER_W / 2 - r.x + 0.01);
      resolveRunnerHorizontal(state, targetDx);
      if ((pushLeft && r.vx > 0) || (!pushLeft && r.vx < 0)) {
        r.vx = 0;
      }
      if (checkRunnerInsideSolid(state)) {
        killRunner(state, 'squished');
        return state;
      }
    }

    // Lock piece when it reaches ghostY
    if (piece.y >= piece.ghostY) {
      piece.y = piece.ghostY;
      lockActivePiece(state);
      if (!state.alive) return state;
    }
  }

  // 4. Runner expressive look-at & sweat state
  if (state.activePiece) {
    const cells = getPieceCells(state.activePiece);
    let cx = 0;
    let cy = 0;
    let maxY = -Infinity;
    for (const c of cells) {
      cx += c.x + 0.5;
      cy += c.y + 0.5;
      if (c.y + 1 > maxY) maxY = c.y + 1;
    }
    r.lookX = cx / cells.length;
    r.lookY = cy / cells.length;
    r.sweating = isRunnerUnderPiece(state, state.activePiece) && (r.y - maxY < 5.5);
  } else {
    r.lookX = r.x + r.facing * 2;
    r.lookY = r.y - 1;
    r.sweating = false;
  }

  // 5. Dangerous Star spawn & pickup
  if (!state.star) {
    state.starTimer -= dt;
    if (state.starTimer <= 0) {
      spawnStar(state, rng);
      state.starTimer = 1.6;
    }
  } else {
    const dist = Math.hypot(r.x - state.star.x, r.y - state.star.y);
    if (dist < 0.78) {
      state.stars += 1;
      state.bonusAt = state.elapsed;
      state.events.push({
        type: 'star',
        points: STAR_POINTS,
        x: state.star.x,
        y: state.star.y,
      });
      state.star = null;
      state.starTimer = 1.5;
    }
  }

  return state;
}
