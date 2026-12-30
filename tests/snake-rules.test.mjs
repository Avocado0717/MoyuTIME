import assert from 'node:assert/strict';
import test from 'node:test';
import {
  COLUMNS,
  ROWS,
  DIRECTIONS,
  DODGE_POINTS,
  advance,
  newRound,
  score,
} from '../casual/snake/rules.mjs';

test('snake board dimensions are 20x14 with valid initial entities', () => {
  assert.equal(COLUMNS, 20);
  assert.equal(ROWS, 14);
  const round = newRound(() => 0.5);
  assert.equal(round.snake.length, 6);
  assert.equal(round.targetLength, 6);
  assert.ok(round.player.x >= 0 && round.player.x < COLUMNS);
  assert.ok(round.player.y >= 0 && round.player.y < ROWS);
  assert.ok(round.fruits.length >= 2);
});

test('snake sheds tail when trapped in a dead end and gradually regrows once free', () => {
  const round = newRound(() => 0.5);
  // Build a tight spiral dead-end in the top-left corner: head at (0,0) surrounded by its own body.
  round.snake = [
    { x: 0, y: 0 }, // head (blocked right by seg 1, blocked down by seg 5)
    { x: 1, y: 0 },
    { x: 2, y: 0 },
    { x: 2, y: 1 },
    { x: 1, y: 1 },
    { x: 0, y: 1 }, // blocks down
    { x: 0, y: 2 },
    { x: 1, y: 2 },
    { x: 2, y: 2 },
    { x: 3, y: 2 }, // tail
  ];
  round.lastSnake = round.snake;
  round.targetLength = 10;
  round.direction = DIRECTIONS.left;
  round.player = { x: 18, y: 12 };
  round.fruits = [];
  round.fruit = null;
  round.nextFruit = Infinity;
  round.nextSnake = 100;
  round.pounceReadyAt = Infinity;

  // Step until the snake sheds segments to escape (head moves away from (0,0))
  let minLength = round.snake.length;
  let escaped = false;
  for (let i = 0; i < 12; i++) {
    advance(round, 300);
    minLength = Math.min(minLength, round.snake.length);
    if (round.snake[0].x !== 0 || round.snake[0].y !== 0) {
      escaped = true;
      break;
    }
  }

  assert.equal(escaped, true, 'snake should free itself from dead-end by shrinking');
  assert.ok(minLength < 10, `expected snake to shrink below 10, got minLength=${minLength}`);
  assert.equal(round.targetLength, 10, 'targetLength should be preserved while shrinking');

  // Now let it slither in open space (keep player far away) and verify gradual regrow back to 10!
  const lengthRightAfterEscape = round.snake.length;
  assert.ok(lengthRightAfterEscape < 10, 'should not snap back to full length instantaneously');

  let recovered = false;
  for (let i = 0; i < 40; i++) {
    // Keep player out of reach so the snake does not end the round early
    round.player = round.snake[0].x > 10 ? { x: 1, y: 12 } : { x: 18, y: 12 };
    advance(round, 300);
    if (round.snake.length === 10) {
      recovered = true;
      break;
    }
  }

  assert.equal(recovered, true, `expected snake to gradually regrow back to 10, ended at ${round.snake.length}`);
  assert.equal(round.snake.length, 10);
});

test('snake pathfinding avoids diving into a self-made dead-end pocket', () => {
  const round = newRound(() => 0.5);
  // Head at (1, 1) moving left toward a 1-cell dead end at (0, 1) with apple behind wall at (0, 0)/(0, 2)?
  // Construct a pocket at (0,0)-(0,1)-(1,0): head at (2, 1), apple at (0, 0) behind a closed wall at y=2 & x=2..3.
  // Actually, construct a clear 3-cell pocket to the LEFT vs wide open path to the RIGHT/DOWN:
  // Wall formed by snake body along x=3 from y=0..4, with head at (2, 2).
  // Wait: head at (1, 1), body goes (1,2)-(2,2)-(2,1)-(2,0)-(3,0)-(4,0)-(5,0) -> (0,1) is 2 cells (0,0),(0,1) pocket, wait (1,0) is open!
  // Let's make (0,0) and (0,1) a strict 2-cell dead-end pocket:
  // Head at (1, 0), body: (1,1), (1,2), (2,2), (2,1), (3,1), (4,1), (5,1), (6,1), (7,1), (8,1)
  // From head (1, 0):
  //   LEFT -> (0, 0) leads ONLY to (0, 1) -> (0, 2) ... wait x=0 is open down to y=13.
  // Let's block (0, 2) too!
  // Body: (1,0)[head], (1,1), (0,1) -> then LEFT to (0,0) has ZERO exits!
  // Better: 2-cell pocket at (0,0) and (1,0):
  // Head at (2, 0), body: (2,1), (1,1), (0,1), (0,2), (1,2), (2,2), (3,2), (4,2), (5,2)
  // From head (2, 0):
  //   LEFT -> (1, 0) -> only (0, 0) -> trapped! (reachable = 1 cell, cannot reach tail)
  //   RIGHT -> (3, 0) -> wide open board (200+ cells, can reach tail!)
  // Place apple at (0, 0) — wait if apple is at (0,0) and reachable, catching apple wins; place apple at (0, 3) so LEFT looks closer by Manhattan distance!
  round.snake = [
    { x: 2, y: 0 }, // head
    { x: 2, y: 1 },
    { x: 1, y: 1 },
    { x: 0, y: 1 },
    { x: 0, y: 2 },
    { x: 1, y: 2 },
    { x: 2, y: 2 },
    { x: 3, y: 2 },
    { x: 4, y: 2 },
    { x: 5, y: 2 },
  ];
  round.lastSnake = round.snake;
  round.targetLength = round.snake.length;
  round.direction = DIRECTIONS.up;
  round.player = { x: 0, y: 4 }; // Closer to LEFT (1,0) by Manhattan distance (5 vs 7), but LEFT is a 2-cell death trap!
  round.fruits = [];
  round.fruit = null;
  round.nextFruit = Infinity;
  round.nextSnake = 50;
  round.pounceReadyAt = Infinity;

  advance(round, 100);
  // Smart pathfinding MUST go RIGHT to (3, 0) instead of entering the (1, 0) dead-end trap!
  assert.deepEqual(round.snake[0], { x: 3, y: 0 }, 'snake should avoid the 2-cell dead-end pocket and route right');
});

test('last-moment dodge during snake pounce awards bonus points', () => {
  const round = newRound(() => 0.1);
  round.snake = [
    { x: 5, y: 6 }, { x: 4, y: 6 }, { x: 3, y: 6 },
    { x: 2, y: 6 }, { x: 2, y: 7 }, { x: 2, y: 8 },
  ];
  round.lastSnake = round.snake;
  round.player = { x: 7, y: 6 }; // Directly on the 2-tile right pounce route!
  round.pounceReadyAt = 0;
  round.nextSnake = 100;

  // Trigger pounce warning at t=100 -> strikesAt = 600
  advance(round, 150);
  assert.ok(round.pounce, 'snake should trigger pounce when player is 2 tiles ahead');
  assert.equal(round.pounce.eligible, true);

  // Wait until inside LAST_MOMENT (600 - 190 = 410), move player down at t=500
  advance(round, 350); // now = 500
  round.directionQueue = [DIRECTIONS.down];
  advance(round, 250); // strike completes by ~678

  assert.equal(round.alive, true);
  assert.equal(round.dodges, 1);
  assert.ok(score(round) >= DODGE_POINTS);
});
