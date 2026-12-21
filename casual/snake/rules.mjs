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

const PLAYER_STEP = 162;
const LAST_MOMENT = 190;
const POUNCE_STEP = 78;
const FRUIT_RESPAWN_MS = 2200;
const directions = Object.values(DIRECTIONS);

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

function canMoveSnake(body, cell, fruit) {
  if (!inside(cell) || sameCell(cell, body[1])) return false;
  const occupied = sameCell(cell, fruit) ? body : body.slice(0, -1);
  return !occupied.some(segment => sameCell(segment, cell));
}

function moveBody(body, cell, grows) {
  return [cell, ...(grows ? body : body.slice(0, -1))];
}

export function newRound(random = Math.random) {
  const snake = [
    { x: 6, y: 8 }, { x: 5, y: 8 }, { x: 4, y: 8 },
    { x: 3, y: 8 }, { x: 3, y: 9 }, { x: 3, y: 10 },
  ];
  const player = { x: 15, y: 5 };
  return {
    random,
    alive: true,
    now: 0,
    player,
    lastPlayer: player,
    playerMovedAt: -Infinity,
    nextPlayer: 0,
    queuedDirection: null,
    snake,
    lastSnake: snake,
    snakeMovedAt: -Infinity,
    snakeMotionMs: 100,
    direction: DIRECTIONS.right,
    nextSnake: 680,
    fruit: { x: 11, y: 10 },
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

function movePlayer(round, direction) {
  const cell = offset(round.player, direction);
  if (!inside(cell)) return;
  const occupied = round.snake.findIndex(segment => sameCell(segment, cell));
  if (occupied > 0) return;

  round.lastPlayer = round.player;
  round.player = cell;
  round.playerMovedAt = round.now;
  if (occupied === 0) round.alive = false;

  const pounce = round.pounce;
  if (pounce?.eligible && pounce.exitAt === null
      && !pounce.route.some(target => sameCell(target, cell))) {
    pounce.exitAt = round.now;
  }
}

function moveSnake(round, direction, motionMs) {
  const cell = offset(round.snake[0], direction);
  const eatsFruit = sameCell(cell, round.fruit);
  round.lastSnake = round.snake;
  round.snake = moveBody(round.snake, cell, eatsFruit);
  round.snakeMovedAt = round.now;
  round.snakeMotionMs = motionMs;
  round.direction = direction;
  if (eatsFruit) {
    round.fruit = null;
    round.nextFruit = round.now + FRUIT_RESPAWN_MS;
  }
  if (sameCell(cell, round.player)) round.alive = false;
}

function spawnFruit(round) {
  const spaces = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) {
      const cell = { x, y };
      if (!sameCell(round.player, cell) && !round.snake.some(segment => sameCell(cell, segment))
          && !round.pounce?.route.some(target => sameCell(target, cell))) {
        spaces.push(cell);
      }
    }
  }
  round.fruit = spaces[Math.floor(round.random() * spaces.length)] ?? null;
  round.nextFruit = round.fruit ? Infinity : round.now + 1000;
}

function pounceRoute(round, direction) {
  const first = offset(round.snake[0], direction);
  const second = offset(first, direction);
  if (!canMoveSnake(round.snake, first, round.fruit)) return null;
  const grows = sameCell(first, round.fruit);
  const body = moveBody(round.snake, first, grows);
  return canMoveSnake(body, second, grows ? null : round.fruit) ? [first, second] : null;
}

function warnPounce(round, options) {
  if (round.now < round.pounceReadyAt || distance(round.snake[0], round.player) > 4) return false;
  const routes = options.flatMap(direction => {
    const route = pounceRoute(round, direction);
    if (!route) return [];
    return [{ direction, route, gap: Math.min(...route.map(cell => distance(cell, round.player))) }];
  });
  const nearest = routes.sort((a, b) => a.gap - b.gap)[0];
  if (!nearest || nearest.gap > 1 || (nearest.gap === 1 && round.random() > 0.28)) return false;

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
  moveSnake(round, pounce.direction, 62);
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
  const options = directions.filter(direction => canMoveSnake(round.snake, offset(head, direction), round.fruit));
  if (warnPounce(round, options)) return;

  // Slow down at the beginning, then close the speed gap as the round goes on.
  round.nextSnake = round.now + Math.max(132, 285 - round.now / 480);
  if (options.length === 0) {
    // A coiled snake can free itself one tail segment at a time.
    round.snake = round.snake.slice(0, -1);
    return;
  }

  const playerGap = distance(head, round.player);
  const fruitWithinReach = round.fruit && distance(head, round.fruit) <= 2;
  const chasingPlayer = playerGap <= 4 || (playerGap <= 6 && !fruitWithinReach);
  const target = chasingPlayer ? round.player : round.fruit;
  const ranked = options.map(direction => {
    const next = offset(head, direction);
    const grows = sameCell(next, round.fruit);
    const body = moveBody(round.snake, next, grows);
    const hasExit = directions.some(turn => canMoveSnake(body, offset(next, turn), grows ? null : round.fruit));
    const toward = target ? distance(head, target) - distance(next, target) : 0;
    const value = toward * (chasingPlayer ? 0.74 : 0.94)
      + (direction === round.direction ? 0.34 : 0)
      + (hasExit ? 0 : -2.4)
      + round.random() * 1.2;
    return { direction, value };
  });
  ranked.sort((a, b) => b.value - a.value);
  moveSnake(round, ranked[0].direction, 105);
}

export function advance(round, elapsed, heldDirection = null) {
  const end = round.now + elapsed;
  while (round.alive) {
    const direction = round.queuedDirection ?? heldDirection;
    const playerAt = direction ? Math.max(round.now, round.nextPlayer) : Infinity;
    const next = Math.min(playerAt, round.nextSnake, round.nextFruit);
    round.now = Math.min(next, end);
    if (next > end) return;

    if (playerAt === next) {
      round.queuedDirection = null;
      round.nextPlayer = next + PLAYER_STEP;
      movePlayer(round, direction);
    }
    if (!round.alive) return;
    if (round.nextFruit === next) spawnFruit(round);
    if (round.nextSnake === next) stepSnake(round);
  }
}
