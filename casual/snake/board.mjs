import { COLUMNS, ROWS, WARNING_MS } from './rules.mjs';

const CELL = 42;
const SIZE = { width: COLUMNS * CELL, height: ROWS * CELL };
const APPLE = [
  '.......ll...',
  '......lll...',
  '.....sll....',
  '...rrsrrr...',
  '..rrrrrrrr..',
  '.rrhhrrrrrr.',
  '.rrhrrrrrrr.',
  '.rrrrrrrrdd.',
  '.rrrrrrrrdd.',
  '..rrrrrrdd..',
  '...dd.ddd...',
];
const APPLE_COLORS = { r: '#f36750', d: '#c53f39', h: '#ffd09b', l: '#dce88b', s: '#875735' };

function center(cell) {
  return { x: (cell.x + 0.5) * CELL, y: (cell.y + 0.5) * CELL };
}

function easedProgress(elapsed, duration) {
  const progress = Math.min(1, Math.max(0, elapsed / duration));
  return 1 - (1 - progress) ** 2;
}

function lerpCell(from, to, progress) {
  return { x: from.x + (to.x - from.x) * progress, y: from.y + (to.y - from.y) * progress };
}

export function boardRenderer(canvas) {
  const context = canvas.getContext('2d');
  const field = document.createElement('canvas');
  field.width = SIZE.width;
  field.height = SIZE.height;
  const grid = field.getContext('2d');
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) {
      grid.fillStyle = (x + y) % 2 === 0 ? '#293c2c' : '#28392a';
      grid.fillRect(x * CELL, y * CELL, CELL, CELL);
      grid.fillStyle = '#3b4e39';
      grid.fillRect(x * CELL, y * CELL, 1, CELL);
      grid.fillRect(x * CELL, y * CELL, CELL, 1);
      grid.fillStyle = '#4b5c43';
      grid.fillRect(x * CELL, y * CELL, 2, 2);
    }
  }

  function paintRoute(round) {
    const { pounce } = round;
    const urgency = 1 - (pounce.strikesAt - round.now) / WARNING_MS;
    pounce.route.slice(pounce.steps).forEach((cell, index) => {
      const { x, y } = center(cell);
      context.save();
      context.translate(x, y);
      context.rotate(Math.atan2(pounce.direction.y, pounce.direction.x));
      context.fillStyle = urgency >= 0.62 ? '#a74736' : '#733c32';
      context.fillRect(-20, -20, 40, 40);
      context.strokeStyle = '#f59776';
      context.lineWidth = 1.5;
      context.setLineDash([4, 3]);
      context.strokeRect(-17, -17, 34, 34);
      context.setLineDash([]);
      context.strokeStyle = '#ffb290';
      context.lineWidth = 3;
      for (let arrow = 0; arrow <= index; arrow++) {
        const start = index === 0 ? -2 : -8 + arrow * 8;
        context.beginPath();
        context.moveTo(start, -6);
        context.lineTo(start + 5, 0);
        context.lineTo(start, 6);
        context.stroke();
      }
      context.restore();
    });
  }

  function paintFruit(cell) {
    const { x, y } = center(cell);
    context.fillStyle = '#1c2a20';
    context.fillRect(x - 9, y + 6, 18, 7);
    context.fillStyle = '#e7b74f';
    context.beginPath();
    context.moveTo(x, y - 10);
    context.lineTo(x + 10, y);
    context.lineTo(x, y + 10);
    context.lineTo(x - 10, y);
    context.closePath();
    context.fill();
    context.fillStyle = '#fff1aa';
    context.fillRect(x - 2, y - 5, 4, 4);
  }

  function paintSnake(round) {
    const progress = easedProgress(round.now - round.snakeMovedAt, round.snakeMotionMs);
    const body = round.snake.map((cell, index) => {
      const previous = round.lastSnake[index] ?? round.lastSnake.at(-1);
      return center(lerpCell(previous, cell, progress));
    });
    const head = body[0];

    context.lineCap = 'round';
    context.lineJoin = 'round';
    for (const [width, color, drop] of [[32, '#19291c', 3], [27, '#688a48', 1], [22, '#90ae57', -1]]) {
      context.strokeStyle = color;
      context.lineWidth = width;
      context.beginPath();
      context.moveTo(head.x, head.y + drop);
      for (const cell of body.slice(1)) context.lineTo(cell.x, cell.y + drop);
      context.stroke();
    }

    context.fillStyle = '#b1c96b';
    for (const cell of body.slice(1)) {
      context.fillRect(cell.x - 5, cell.y - 5, 4, 4);
      context.fillRect(cell.x + 2, cell.y - 1, 3, 3);
    }

    const direction = round.pounce?.direction ?? round.direction;
    context.save();
    context.translate(head.x, head.y);
    context.rotate(Math.atan2(direction.y, direction.x));
    context.fillStyle = '#243923';
    context.beginPath();
    context.roundRect(-17, -17, 36, 35, 9);
    context.fill();
    context.fillStyle = round.pounce ? '#ddc26c' : '#b4ce6b';
    context.beginPath();
    context.roundRect(-15, -15, 32, 30, 7);
    context.fill();
    for (const y of [-10, 3]) {
      context.fillStyle = '#f8f5ce';
      context.fillRect(3, y, 8, 7);
      context.fillStyle = '#263a24';
      context.fillRect(8, y + 1, 3, 5);
    }
    context.fillStyle = round.pounce ? '#ab3c31' : '#577447';
    context.fillRect(13, -2, 4, 4);
    context.restore();
  }

  function paintApple(round) {
    const progress = easedProgress(round.now - round.playerMovedAt, 85);
    const { x, y } = center(lerpCell(round.lastPlayer, round.player, progress));
    const pixel = 3;
    const left = Math.round(x) - 18;
    const top = Math.round(y) - 18;
    context.fillStyle = '#19291d';
    context.beginPath();
    context.ellipse(x, y + 13, 15, 6, 0, 0, Math.PI * 2);
    context.fill();
    for (const [row, line] of APPLE.entries()) {
      for (const [column, shade] of Array.from(line).entries()) {
        if (!APPLE_COLORS[shade]) continue;
        context.fillStyle = APPLE_COLORS[shade];
        context.fillRect(left + column * pixel, top + row * pixel, pixel, pixel);
      }
    }
  }

  function draw(round) {
    context.drawImage(field, 0, 0);
    if (round.pounce) paintRoute(round);
    if (round.fruit) paintFruit(round.fruit);
    paintSnake(round);
    if (round.alive) paintApple(round);
  }

  function resize() {
    const ratio = canvas.getBoundingClientRect().width / SIZE.width * Math.min(window.devicePixelRatio || 1, 3);
    const width = Math.max(1, Math.round(SIZE.width * ratio));
    const height = Math.max(1, Math.round(SIZE.height * ratio));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    context.setTransform(width / SIZE.width, 0, 0, height / SIZE.height, 0, 0);
  }

  return { draw, resize };
}
