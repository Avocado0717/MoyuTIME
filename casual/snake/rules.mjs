export const COLUMNS = 20;
export const ROWS = 14;
export const WARNING_MS = 500;
export const DODGE_POINTS = 30;
export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const PLAYER_STEP = 138;
const SNAKE_MIN_STEP = PLAYER_STEP + 16;
const LAST_MOMENT = 190;
const POUNCE_STEP = 78;
const MAX_FRUITS = 3;
const FRUIT_RESPAWN_MS = 1050;
const REGROW_INTERVAL_STEPS = 2;
const MIN_SHED_LENGTH = 2;
const GRID_SIZE = COLUMNS * ROWS;
const directions = Object.values(DIRECTIONS);

// Reusable typed arrays for zero-GC BFS / flood-fill on the 20x14 grid.
const bfsVisited = new Uint8Array(GRID_SIZE);
const bfsBlocked = new Uint8Array(GRID_SIZE);
const bfsQueue = new Int16Array(GRID_SIZE);
const bfsDist = new Int16Array(GRID_SIZE);

function cellIndex(cell) {
  return cell.y * COLUMNS + cell.x;
}

export function sameCell(a, b) {
  return a != null && b != null && a.x === b.x && a.y === b.y;
}

function offset(cell, direction) {
  return { x: cell.x + direction.x, y: cell.y + direction.y };
}

function inside(cell) {
  return cell.x >= 0 && cell.y >= 0 && cell.x < COLUMNS && cell.y < ROWS;
}

function distance(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

function hasFruitAt(fruits, cell) {
  return fruits.some(item => sameCell(item, cell));
}

function canMoveSnake(body, cell, fruits, forceGrow = false) {
  if (!inside(cell) || sameCell(cell, body[1])) return false;
  const grows = forceGrow || hasFruitAt(fruits, cell);
  const occupied = grows ? body : body.slice(0, -1);
  return !occupied.some(segment => sameCell(segment, cell));
}

function moveBody(body, cell, grows) {
  return [cell, ...(grows ? body : body.slice(0, -1))];
}

/**
 * Exact obstacle-aware shortest path distance on the grid from `start` to `goal`.
 * `body` segments except the tail (when `tailPassable`) are treated as walls.
 * Stepping directly onto `goal` is always allowed.
 */
function shortestPathDistance(body, start, goal, tailPassable = true) {
  if (!start || !goal) return Infinity;
  if (sameCell(start, goal)) return 0;

  bfsBlocked.fill(0);
  const solidCount = tailPassable ? Math.max(0, body.length - 1) : body.length;
  for (let i = 0; i < solidCount; i++) {
    const seg = body[i];
    if (inside(seg)) bfsBlocked[cellIndex(seg)] = 1;
  }

  const startIdx = cellIndex(start);
  const goalIdx = cellIndex(goal);
  bfsBlocked[goalIdx] = 0;

  bfsVisited.fill(0);
  let headPtr = 0;
  let tailPtr = 0;
  bfsVisited[startIdx] = 1;
  bfsQueue[tailPtr] = startIdx;
  bfsDist[tailPtr] = 0;
  tailPtr++;

  while (headPtr < tailPtr) {
    const cur = bfsQueue[headPtr];
    const d = bfsDist[headPtr];
    headPtr++;

    const cx = cur % COLUMNS;
    const cy = (cur - cx) / COLUMNS;
    const nextD = d + 1;

    // 4-neighbor expansion
    if (cx > 0) {
      const n = cur - 1;
      if (n === goalIdx) return nextD;
      if (!bfsVisited[n] && !bfsBlocked[n]) {
        bfsVisited[n] = 1;
        bfsQueue[tailPtr] = n;
        bfsDist[tailPtr] = nextD;
        tailPtr++;
      }
    }
    if (cx + 1 < COLUMNS) {
      const n = cur + 1;
      if (n === goalIdx) return nextD;
      if (!bfsVisited[n] && !bfsBlocked[n]) {
        bfsVisited[n] = 1;
        bfsQueue[tailPtr] = n;
        bfsDist[tailPtr] = nextD;
        tailPtr++;
      }
    }
    if (cy > 0) {
      const n = cur - COLUMNS;
      if (n === goalIdx) return nextD;
      if (!bfsVisited[n] && !bfsBlocked[n]) {
        bfsVisited[n] = 1;
        bfsQueue[tailPtr] = n;
        bfsDist[tailPtr] = nextD;
        tailPtr++;
      }
    }
    if (cy + 1 < ROWS) {
      const n = cur + COLUMNS;
      if (n === goalIdx) return nextD;
      if (!bfsVisited[n] && !bfsBlocked[n]) {
        bfsVisited[n] = 1;
        bfsQueue[tailPtr] = n;
        bfsDist[tailPtr] = nextD;
        tailPtr++;
      }
    }
  }

  return Infinity;
}

/**
 * Flood-fill from `body[0]` to measure reachable open space, immediate exits,
 * and whether the snake can still reach its own tail (key anti-trap invariant).
 */
function evaluateSpace(body) {
  const head = body[0];
  const tail = body[body.length - 1];
  const tailIdx = cellIndex(tail);

  bfsBlocked.fill(0);
  // All segments except the tail block future moves (the tail vacates next step).
  for (let i = 0; i < body.length - 1; i++) {
    const seg = body[i];
    if (inside(seg)) bfsBlocked[cellIndex(seg)] = 1;
  }

  let exits = 0;
  for (const dir of directions) {
    const nb = offset(head, dir);
    if (inside(nb) && !sameCell(nb, body[1]) && !bfsBlocked[cellIndex(nb)]) {
      exits++;
    }
  }

  const startIdx = cellIndex(head);
  bfsVisited.fill(0);
  bfsVisited[startIdx] = 1;

  let headPtr = 0;
  let tailPtr = 0;
  bfsQueue[tailPtr++] = startIdx;

  let reachable = 0;
  let canReachTail = false;

  while (headPtr < tailPtr) {
    const cur = bfsQueue[headPtr++];
    const cx = cur % COLUMNS;
    const cy = (cur - cx) / COLUMNS;

    const neighbors = [
      cx > 0 ? cur - 1 : -1,
      cx + 1 < COLUMNS ? cur + 1 : -1,
      cy > 0 ? cur - COLUMNS : -1,
      cy + 1 < ROWS ? cur + COLUMNS : -1,
    ];

    for (let i = 0; i < 4; i++) {
      const n = neighbors[i];
      if (n < 0 || bfsVisited[n]) continue;
      if (n === tailIdx) {
        canReachTail = true;
        // Don't expand through the tail if it's adjacent to head (body length 2)
        if (cur !== startIdx || body.length > 2) {
          bfsVisited[n] = 1;
          reachable++;
        }
        continue;
      }
      if (!bfsBlocked[n]) {
        bfsVisited[n] = 1;
        reachable++;
        bfsQueue[tailPtr++] = n;
      }
    }
  }

  return { reachable, canReachTail, exits };
}

function spaceSafetyTier(space, bodyLength) {
  if (space.exits === 0) return 0;
  if (space.canReachTail && space.reachable >= Math.min(bodyLength, 18)) return 3;
  if (space.reachable >= Math.min(bodyLength + 2, 22)) return 2;
  return 1;
}

export function newRound(random = Math.random) {
  const snake = [
    { x: 6, y: 8 }, { x: 5, y: 8 }, { x: 4, y: 8 },
    { x: 3, y: 8 }, { x: 3, y: 9 }, { x: 3, y: 10 },
  ];
  const player = { x: 15, y: 5 };
  const fruits = [{ x: 11, y: 10 }, { x: 8, y: 3 }, { x: 16, y: 11 }];
  return {
    random,
    alive: true,
    now: 0,
    player,
    lastPlayer: player,
    playerMovedAt: -Infinity,
    nextPlayer: 0,
    queuedDirection: null,
    directionQueue: [],
    snake,
    lastSnake: snake,
    targetLength: snake.length,
    regrowSteps: 0,
    snakeMovedAt: -Infinity,
    snakeMotionMs: 100,
    direction: DIRECTIONS.right,
    nextSnake: 680,
    fruits,
    fruit: fruits[0],
    fruitsEaten: 0,
    lastEatenFruit: null,
    nextFruit: Infinity,
    pounce: null,
    pounceReadyAt: 1800,
    dodges: 0,
    bonusAt: -Infinity,
  };
}

export function score(round) {
  return Math.floor(round.now / 100) + round.dodges * DODGE_POINTS;
}

function canMovePlayer(round, direction) {
  const cell = offset(round.player, direction);
  if (!inside(cell)) return false;
  const occupied = round.snake.findIndex(segment => sameCell(segment, cell));
  return occupied <= 0;
}

function movePlayer(round, direction) {
  const cell = offset(round.player, direction);
  if (!inside(cell)) return false;
  const occupied = round.snake.findIndex(segment => sameCell(segment, cell));
  if (occupied > 0) return false;

  round.lastPlayer = round.player;
  round.player = cell;
  round.playerMovedAt = round.now;
  if (occupied === 0) round.alive = false;

  const pounce = round.pounce;
  if (pounce?.eligible && pounce.exitAt === null
      && !pounce.route.some(target => sameCell(target, cell))) {
    pounce.exitAt = round.now;
  }
  return true;
}

function moveSnake(round, direction, motionMs, allowRecoveryRegrow = false) {
  const cell = offset(round.snake[0], direction);
  const fruitIndex = round.fruits.findIndex(item => sameCell(item, cell));
  const eatsFruit = fruitIndex !== -1;

  if (typeof round.targetLength !== 'number' || round.targetLength < round.snake.length) {
    round.targetLength = round.snake.length;
  }
  if (typeof round.regrowSteps !== 'number') {
    round.regrowSteps = 0;
  }

  let regrows = false;
  if (eatsFruit) {
    round.targetLength += 1;
  } else if (allowRecoveryRegrow && round.snake.length < round.targetLength) {
    round.regrowSteps += 1;
    if (round.regrowSteps >= REGROW_INTERVAL_STEPS) {
      // Only regrow on this step if keeping the tail won't collide or seal off all exits.
      if (canMoveSnake(round.snake, cell, round.fruits, true)) {
        const grownBody = moveBody(round.snake, cell, true);
        const grownSpace = evaluateSpace(grownBody);
        if (grownSpace.exits > 0 && (grownSpace.canReachTail || grownSpace.reachable >= Math.min(grownBody.length, 8))) {
          regrows = true;
          round.regrowSteps = 0;
        }
      }
    }
  } else if (round.snake.length >= round.targetLength) {
    round.regrowSteps = 0;
  }

  round.lastSnake = round.snake;
  round.snake = moveBody(round.snake, cell, eatsFruit || regrows);
  round.snakeMovedAt = round.now;
  round.snakeMotionMs = motionMs;
  round.direction = direction;

  if (eatsFruit) {
    round.lastEatenFruit = round.fruits[fruitIndex];
    round.fruits.splice(fruitIndex, 1);
    round.fruit = round.fruits[0] ?? null;
    round.fruitsEaten++;
    if (round.fruits.length < MAX_FRUITS && !Number.isFinite(round.nextFruit)) {
      round.nextFruit = round.now + FRUIT_RESPAWN_MS;
    }
  }
  if (sameCell(cell, round.player)) round.alive = false;
}

function spawnFruit(round) {
  if (round.fruits.length >= MAX_FRUITS) {
    round.nextFruit = Infinity;
    return;
  }
  const spaces = [];
  const preferred = [];
  const head = round.snake[0];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) {
      const cell = { x, y };
      if (!sameCell(round.player, cell)
          && !hasFruitAt(round.fruits, cell)
          && !round.snake.some(segment => sameCell(cell, segment))
          && !round.pounce?.route.some(target => sameCell(target, cell))) {
        spaces.push(cell);
        const gapHead = distance(cell, head);
        if (gapHead >= 3 && gapHead <= 8 && distance(cell, round.player) >= 2) {
          preferred.push(cell);
        }
      }
    }
  }
  const pool = preferred.length > 0 && round.random() < 0.7 ? preferred : spaces;
  const picked = pool[Math.floor(round.random() * pool.length)] ?? null;
  if (picked) {
    round.fruits.push(picked);
    round.fruit = round.fruits[0] ?? null;
  }
  round.nextFruit = round.fruits.length < MAX_FRUITS ? round.now + FRUIT_RESPAWN_MS : Infinity;
}

function pounceRoute(round, direction) {
  const first = offset(round.snake[0], direction);
  const second = offset(first, direction);
  if (!canMoveSnake(round.snake, first, round.fruits)) return null;
  const grows = hasFruitAt(round.fruits, first);
  const body = moveBody(round.snake, first, grows);
  const remainingFruits = grows
    ? round.fruits.filter(item => !sameCell(item, first))
    : round.fruits;
  if (!canMoveSnake(body, second, remainingFruits)) return null;
  const grows2 = hasFruitAt(remainingFruits, second);
  const finalBody = moveBody(body, second, grows2);
  return { route: [first, second], finalBody };
}

function warnPounce(round, options) {
  if (round.now < round.pounceReadyAt || distance(round.snake[0], round.player) > 4) return false;
  const routes = options.flatMap(direction => {
    const res = pounceRoute(round, direction);
    if (!res) return [];
    const gap = Math.min(...res.route.map(cell => distance(cell, round.player)));
    if (gap > 1) return [];
    // Always allow direct-hit pounces (gap === 0); for speculative gap === 1 pounces, avoid self-trapping corners.
    if (gap === 1) {
      const landingSpace = evaluateSpace(res.finalBody);
      if (landingSpace.exits === 0) return [];
    }
    return [{ direction, route: res.route, gap }];
  });
  const nearest = routes.sort((a, b) => a.gap - b.gap)[0];
  if (!nearest || (nearest.gap === 1 && round.random() > 0.28)) return false;

  round.pounce = {
    direction: nearest.direction,
    route: nearest.route,
    strikesAt: round.now + WARNING_MS,
    eligible: nearest.gap === 0,
    exitAt: null,
    dodged: false,
    steps: 0,
  };
  round.nextSnake = round.pounce.strikesAt;
  return true;
}

function strike(round) {
  const pounce = round.pounce;
  if (pounce.steps === 0) {
    pounce.dodged = pounce.exitAt !== null
      && pounce.exitAt >= pounce.strikesAt - LAST_MOMENT
      && !pounce.route.some(cell => sameCell(cell, round.player));
  }
  moveSnake(round, pounce.direction, 62, false);
  pounce.steps++;
  if (pounce.steps === 1) {
    round.nextSnake = round.now + POUNCE_STEP;
    return;
  }
  if (round.alive && pounce.dodged) {
    round.dodges++;
    round.bonusAt = round.now;
  }
  round.pounce = null;
  round.pounceReadyAt = round.now + 2350;
  round.nextSnake = round.now + 420;
}

function stepSnake(round) {
  if (round.pounce) {
    strike(round);
    return;
  }

  const head = round.snake[0];
  const options = directions.filter(direction => canMoveSnake(round.snake, offset(head, direction), round.fruits));
  if (warnPounce(round, options)) return;

  // Slow down at the beginning, then close the speed gap as the round goes on.
  round.nextSnake = round.now + Math.max(SNAKE_MIN_STEP, 285 - round.now / 480);
  if (options.length === 0) {
    // Remember earned length so the snake regrows once it frees itself from the dead end.
    if (typeof round.targetLength !== 'number' || round.targetLength < round.snake.length) {
      round.targetLength = round.snake.length;
    }
    round.regrowSteps = 0;
    if (round.snake.length > MIN_SHED_LENGTH) {
      round.lastSnake = round.snake;
      round.snake = round.snake.slice(0, -1);
      round.snakeMovedAt = round.now;
      round.snakeMotionMs = 110;
    }
    return;
  }

  // Immediate catch if the apple is right next to the head.
  const killMove = options.find(dir => sameCell(offset(head, dir), round.player));
  if (killMove) {
    moveSnake(round, killMove, 105, true);
    return;
  }

  // Choose target using true obstacle-aware BFS distance rather than blind Manhattan distance.
  const playerBfs = shortestPathDistance(round.snake, head, round.player, true);
  let bestFruit = null;
  let bestFruitBfs = Infinity;
  for (const item of round.fruits) {
    const d = shortestPathDistance(round.snake, head, item, true);
    if (d < bestFruitBfs) {
      bestFruitBfs = d;
      bestFruit = item;
    }
  }

  const fruitWorthGrabbing = bestFruit !== null
    && bestFruitBfs <= 6
    && (bestFruitBfs + 1 < playerBfs || playerBfs > 6);
  const target = fruitWorthGrabbing ? bestFruit : round.player;
  const tailCell = round.snake[round.snake.length - 1];

  const ranked = options.map(direction => {
    const next = offset(head, direction);
    const grows = hasFruitAt(round.fruits, next);
    const nextBody = moveBody(round.snake, next, grows);
    const space = evaluateSpace(nextBody);
    const tier = spaceSafetyTier(space, nextBody.length);

    // Exact BFS path length from `next` to chosen target after moving.
    const nextPath = target
      ? shortestPathDistance(nextBody, next, target, !grows)
      : Infinity;

    // Fallback when target is completely walled off: chase own tail to cleanly unwrap!
    const tailPath = nextPath === Infinity
      ? shortestPathDistance(nextBody, next, nextBody[nextBody.length - 1], true)
      : 0;

    let scoreValue = tier * 1000;

    if (tier >= 2) {
      if (Number.isFinite(nextPath)) {
        scoreValue -= nextPath * 10;
      } else {
        // Target temporarily blocked by body: unwrap toward tail & open space
        scoreValue -= 450;
        if (Number.isFinite(tailPath)) scoreValue -= tailPath * 4;
        scoreValue += Math.min(space.reachable, 60) * 1.4;
        if (target) scoreValue -= distance(next, target) * 0.6;
      }

      // Mild bonus for grabbing a golden fruit safely along the way
      if (grows) scoreValue += 6.5;

      // Slight preference for smooth slithering (less erratic zig-zag on ties)
      if (direction === round.direction) scoreValue += 1.4;

      // Extra cushion when body is long: favor tail-reachable & spacious cells
      if (space.canReachTail) scoreValue += 4.5;
      scoreValue += Math.min(space.reachable, 40) * 0.15;

      // Small tie-breaking jitter so movement feels organic without sabotaging pathfinding
      scoreValue += round.random() * 0.9;
    } else {
      // Tight space / near dead-end: prioritize survival space & escaping toward tail!
      scoreValue += space.reachable * 18;
      if (space.canReachTail) scoreValue += 120;
      if (Number.isFinite(nextPath)) scoreValue -= nextPath * 2;
      else scoreValue -= distance(next, tailCell) * 1.5;
      scoreValue += round.random() * 0.4;
    }

    return { direction, scoreValue };
  });

  ranked.sort((a, b) => b.scoreValue - a.scoreValue);
  moveSnake(round, ranked[0].direction, 105, true);
}

export function advance(round, elapsed, heldDirection = null) {
  const end = round.now + elapsed;
  while (round.alive) {
    // Support both a 2-step turn buffer (directionQueue) and legacy queuedDirection
    const queue = round.directionQueue;
    let direction = null;
    let fromQueue = false;
    if (Array.isArray(queue) && queue.length > 0) {
      direction = queue[0];
      fromQueue = true;
    } else if (round.queuedDirection) {
      direction = round.queuedDirection;
      fromQueue = true;
    } else if (heldDirection) {
      direction = heldDirection;
    }

    // Never waste step cooldown trying to walk into a wall or snake body;
    // drop a blocked queued tap and fall back to heldDirection if playable.
    if (direction && !canMovePlayer(round, direction)) {
      if (fromQueue) {
        if (Array.isArray(queue) && queue.length > 0) queue.shift();
        else round.queuedDirection = null;
        continue;
      }
      direction = null;
    }

    const playerAt = direction ? Math.max(round.now, round.nextPlayer) : Infinity;
    const next = Math.min(playerAt, round.nextSnake, round.nextFruit);
    round.now = Math.min(next, end);
    if (next > end) return;

    if (playerAt === next) {
      if (fromQueue) {
        if (Array.isArray(queue) && queue.length > 0) queue.shift();
        else round.queuedDirection = null;
      }
      if (movePlayer(round, direction)) {
        round.nextPlayer = next + PLAYER_STEP;
      }
    }
    if (!round.alive) return;
    if (round.nextFruit === next) spawnFruit(round);
    if (round.nextSnake === next) stepSnake(round);
  }
}
