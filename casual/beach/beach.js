"use strict";

const frame = document.getElementById("beach-frame");
const canvas = document.getElementById("beach-canvas");
const context = canvas.getContext("2d");
const hint = document.getElementById("scene-hint");
const windArrow = document.getElementById("wind-arrow");
const clearButton = document.getElementById("clear-beach");
const tools = [...document.querySelectorAll("[data-tool]")];

const random = (() => {
  let seed = 4172;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
})();

let view = { width: 0, height: 0, scale: 1 };
let selectedTool = "draw";
let pointer = null;
let drawingPointer = false;
let activeStroke = null;
let strokes = [];
let shells = [];
let footprints = [];
let grains = [];
let waterHighlights = [];
let gusts = [];
let beachFinds = [];
let gulls = [];
let fishSchools = [];
let shoreCrabs = [];
let windAngle = Math.PI / 4;
let nextWindChange = 0;
let nextGust = 0;
let nextBeachFind = 0;
let nextGull = 0;
let nextFishSchool = 0;
let nextShoreCrab = 0;
let lastFrame = performance.now();
let hintTimeout;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const shellSprite = [
  "...111..",
  "..12221.",
  ".1223321",
  ".1233321",
  ".1222321",
  "..12221.",
  "...111..",
];

function pixel(value) {
  return Math.round(value);
}

function pointFromEvent(event) {
  const bounds = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - bounds.left) / bounds.width,
    y: (event.clientY - bounds.top) / bounds.height,
  };
}

function localPoint(point) {
  return { x: point.x * view.width, y: point.y * view.height };
}

function shoreAt(x) {
  return view.height * (0.265 + Math.sin(x / 85) * 0.012 + Math.sin(x / 39) * 0.005);
}

function sandPoint(point) {
  const { x, y } = localPoint(point);
  return x >= 0 && x <= view.width && y > shoreAt(x) + 18 && y < view.height - 8;
}

function resize() {
  const bounds = frame.getBoundingClientRect();
  view = { width: bounds.width, height: bounds.height, scale: 0.5 };
  canvas.width = Math.max(1, Math.round(view.width * view.scale));
  canvas.height = Math.max(1, Math.round(view.height * view.scale));
  grains = Array.from({ length: 58 }, () => ({
    x: random(),
    y: 0.29 + random() * 0.7,
    size: random() > 0.82 ? 2 : 1,
    color: random() > 0.58 ? "#dfbd83" : "#f3d69e",
  }));
  waterHighlights = Array.from({ length: 16 }, () => ({
    x: random() * view.width,
    y: view.height * (0.035 + random() * 0.2),
    length: 8 + random() * 32,
    color: random() > 0.7 ? "#9bcab9" : "#619fa4",
  }));
  if (gusts.length === 0) gusts = Array.from({ length: 7 }, () => createGust(true));
  draw();
}

function drawWater() {
  const { width, height } = view;
  const tide = height * 0.27;
  context.fillStyle = "#6eafb0";
  context.fillRect(0, 0, width, tide + 10);

  context.fillStyle = "#5a9da4";
  context.fillRect(0, height * 0.105, width, 3);
  context.fillStyle = "#85c1b9";
  context.fillRect(0, height * 0.126, width * 0.43, 2);
  context.fillRect(width * 0.66, height * 0.126, width * 0.27, 2);
  context.fillStyle = "#79b6b3";
  context.fillRect(width * 0.18, height * 0.185, width * 0.2, 3);
  context.fillRect(width * 0.59, height * 0.19, width * 0.32, 3);

  for (const highlight of waterHighlights) {
    context.fillStyle = highlight.color;
    context.fillRect(pixel(highlight.x), pixel(highlight.y), pixel(highlight.length), 2);
  }

  context.fillStyle = "#e5d9a6";
  for (let x = 0; x < width; x += 12) {
    const line = shoreAt(x);
    context.fillRect(pixel(x), pixel(line), 12, 13);
  }
  context.fillStyle = "#f5e5b6";
  for (let x = 0; x < width; x += 22) {
    const line = shoreAt(x + 8);
    context.fillRect(pixel(x), pixel(line - 3), 10, 3);
    context.fillRect(pixel(x + 8), pixel(line + 7), 6, 3);
  }
  context.fillStyle = "#c5bd8b";
  for (let x = 2; x < width; x += 31) {
    const line = shoreAt(x + 4);
    context.fillRect(pixel(x), pixel(line + 13), 9, 2);
  }
}

function drawSand() {
  const { width, height } = view;
  context.fillStyle = "#edcd91";
  context.fillRect(0, height * 0.28, width, height);
  context.fillStyle = "#e4bd7c";
  context.fillRect(0, height * 0.34, width, 5);
  context.fillStyle = "#f1d49b";
  context.fillRect(0, height * 0.57, width, 4);
  context.fillStyle = "#e9c789";
  context.fillRect(0, height * 0.79, width, 5);

  for (const grain of grains) {
    context.fillStyle = grain.color;
    context.fillRect(pixel(grain.x * width), pixel(grain.y * height), grain.size, grain.size);
  }
}

function drawShell(x, y, cell = 3.5, alpha = 1, rotate = 0) {
  const palette = { 1: "#ae7259", 2: "#e7a77e", 3: "#f3c69a" };
  context.save();
  context.globalAlpha = alpha;
  context.translate(pixel(x), pixel(y));
  context.rotate(rotate);
  context.fillStyle = "#b98c5b";
  context.fillRect(-cell * 3, cell * 3, cell * 8, cell * 2);
  for (let row = 0; row < shellSprite.length; row += 1) {
    for (let column = 0; column < shellSprite[row].length; column += 1) {
      const color = palette[shellSprite[row][column]];
      if (!color) continue;
      context.fillStyle = color;
      context.fillRect((column - 4) * cell, (row - 3) * cell, cell, cell);
    }
  }
  context.fillStyle = "#f5d2a5";
  context.fillRect(cell * 2, -cell, cell, cell * 2);
  context.restore();
}

function drawFootprints(mark, alpha = 0.7) {
  const { x, y } = localPoint(mark);
  const step = Math.max(3, view.width * 0.004);
  context.save();
  context.translate(pixel(x), pixel(y));
  context.rotate(mark.angle);
  context.globalAlpha = alpha;
  for (let index = 0; index < 4; index += 1) {
    const side = index % 2 === 0 ? -1 : 1;
    const px = side * step * 1.1;
    const py = index * step * 2.2;
    context.fillStyle = "#c29c67";
    context.fillRect(pixel(px), pixel(py), step * 1.2, step * 1.8);
    context.fillStyle = "#c8a36e";
    context.fillRect(pixel(px - step * 0.4), pixel(py - step * 0.7), step * 0.7, step * 0.7);
    context.fillRect(pixel(px + step * 0.4), pixel(py - step * 0.85), step * 0.6, step * 0.6);
  }
  context.restore();
}

function drawCrab(now, character = crab, size = 1) {
  const { width, height } = view;
  const x = pixel(character.x * width);
  const y = pixel(character.y * height);
  const step = 3.3 * size;
  const walking = !reducedMotion.matches && Math.floor(now / 190 + (character.phase || 0)) % 2 === 1;
  context.fillStyle = "#c1a06d";
  context.fillRect(x - step * 4, y + step * 2, step * 9, step * 2);

  context.fillStyle = "#b84d44";
  context.fillRect(x - step * 3, y - step, step * 6, step * 3);
  context.fillRect(x - step * 5, y, step * 2, step * 2);
  context.fillRect(x + step * 3, y, step * 2, step * 2);
  context.fillStyle = "#dc7055";
  context.fillRect(x - step * 2, y - step * 2, step * 4, step * 2);
  context.fillRect(x - step * 5, y - step * 3, step, step * 2);
  context.fillRect(x + step * 4, y - step * 3, step, step * 2);
  context.fillStyle = "#f5e5c0";
  context.fillRect(x - step * 2, y - step * 2, step, step);
  context.fillRect(x + step, y - step * 2, step, step);
  context.fillStyle = "#344b49";
  context.fillRect(x - step * 2, y - step * 2, step * 0.55, step);
  context.fillRect(x + step, y - step * 2, step * 0.55, step);
  context.fillStyle = "#ad5147";
  const legOffset = walking ? step : 0;
  for (let leg = 0; leg < 3; leg += 1) {
    context.fillRect(x - step * 3 + leg * step, y + step * 2, step, step + (leg % 2 ? legOffset : 0));
    context.fillRect(x + step + leg * step, y + step * 2, step, step + (leg % 2 ? 0 : legOffset));
  }
}

function createGust(startInside = false) {
  const horizontal = Math.abs(Math.cos(windAngle)) > 0.42;
  const x = startInside || !horizontal
    ? 0.08 + random() * 0.84
    : Math.cos(windAngle) > 0 ? -0.12 : 1.12;
  const y = startInside
    ? 0.29 + random() * 0.57
    : horizontal
      ? 0.29 + random() * 0.57
      : Math.sin(windAngle) > 0 ? 0.24 : 0.95;
  return { x, y, speed: 18 + random() * 20, length: 18 + random() * 34, phase: random() * Math.PI * 2 };
}

function drawGust(gust, now) {
  const center = localPoint(gust);
  const dx = Math.cos(windAngle);
  const dy = Math.sin(windAngle);
  const sideX = -dy;
  const sideY = dx;
  const shimmer = 0.5 + Math.sin(now * 0.0023 + gust.phase) * 0.5;
  const isOverSand = center.y > shoreAt(center.x);
  context.save();
  context.globalAlpha = 0.1 + shimmer * 0.19;
  context.strokeStyle = isOverSand ? "#fff3d2" : "#e6f3d5";
  context.lineWidth = 2;
  context.lineCap = "square";
  for (let streak = 0; streak < 3; streak += 1) {
    const offset = (streak - 1) * 3.5;
    const length = gust.length * (1 - streak * 0.16);
    const startX = center.x - dx * length * 0.5 + sideX * offset;
    const startY = center.y - dy * length * 0.5 + sideY * offset;
    context.beginPath();
    context.moveTo(pixel(startX), pixel(startY));
    context.lineTo(pixel(startX + dx * length), pixel(startY + dy * length));
    context.stroke();
  }
  context.fillStyle = isOverSand ? "#f4dfad" : "#d7ebe0";
  context.fillRect(pixel(center.x - dx * gust.length * 0.45), pixel(center.y - dy * gust.length * 0.45), 2, 2);
  context.restore();
}

function drawStarfish(x, y, size, angle, alpha = 1) {
  context.save();
  context.globalAlpha = alpha;
  context.translate(pixel(x), pixel(y));
  context.rotate(angle);
  context.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const radius = point % 2 === 0 ? size : size * 0.44;
    const theta = -Math.PI / 2 + point * Math.PI / 5;
    const px = Math.cos(theta) * radius;
    const py = Math.sin(theta) * radius;
    if (point === 0) context.moveTo(pixel(px), pixel(py));
    else context.lineTo(pixel(px), pixel(py));
  }
  context.closePath();
  context.fillStyle = "#d7855d";
  context.fill();
  context.fillStyle = "#f4c18d";
  context.fillRect(-1, -1, 2, 2);
  context.restore();
}

function drawSeaGlass(x, y, size, angle, alpha = 1) {
  context.save();
  context.globalAlpha = alpha;
  context.translate(pixel(x), pixel(y));
  context.rotate(angle);
  context.fillStyle = "#79a9a0";
  context.fillRect(-size, -size * 0.55, size * 2, size * 1.1);
  context.fillStyle = "#b3d3b5";
  context.fillRect(-size * 0.45, -size * 0.4, size * 0.8, size * 0.5);
  context.restore();
}

function makeBeachFind(now) {
  const x = 0.08 + random() * 0.84;
  const shoreY = shoreAt(x * view.width) / view.height;
  const y = shoreY + 0.08 + random() * 0.57;
  const types = ["shell", "starfish", "glass", "footprints"];
  beachFinds.push({
    type: types[Math.floor(random() * types.length)],
    x,
    y,
    angle: (random() - 0.5) * 1.4,
    createdAt: now,
    expiresAt: now + 22000 + random() * 17000,
  });
  if (beachFinds.length > 8) beachFinds.shift();
}

function drawBeachFind(find, now) {
  const age = now - find.createdAt;
  const remaining = find.expiresAt - now;
  const alpha = Math.min(1, age / 900, remaining / 5000);
  if (alpha <= 0) return;
  const { x, y } = localPoint(find);
  if (find.type === "shell") drawShell(x, y, 2.5, alpha, find.angle);
  if (find.type === "starfish") drawStarfish(x, y, 9, find.angle, alpha);
  if (find.type === "glass") drawSeaGlass(x, y, 5, find.angle, alpha);
  if (find.type === "footprints") drawFootprints(find, alpha * 0.7);
}

function makeGull(now) {
  const direction = random() > 0.5 ? 1 : -1;
  gulls.push({
    x: direction > 0 ? -0.08 : 1.08,
    y: 0.08 + random() * 0.14,
    direction,
    speed: 24 + random() * 22,
    count: 2 + Math.floor(random() * 2),
    createdAt: now,
    expiresAt: now + 16000 + random() * 7000,
  });
  nextGull = now + 10000 + random() * 11000;
}

function drawGull(gull, now) {
  const age = now - gull.createdAt;
  const remaining = gull.expiresAt - now;
  const alpha = Math.min(1, age / 1000, remaining / 1500);
  if (alpha <= 0) return;
  const { x, y } = localPoint(gull);
  const wing = Math.floor(now / 380) % 2;
  context.save();
  context.globalAlpha = alpha * 0.84;
  context.fillStyle = "#f9edce";
  for (let bird = 0; bird < gull.count; bird += 1) {
    const offsetX = x - bird * gull.direction * 15;
    const offsetY = y + bird * 5;
    context.fillRect(pixel(offsetX - 5), pixel(offsetY + (wing ? 2 : 0)), 4, 2);
    context.fillRect(pixel(offsetX - 1), pixel(offsetY + (wing ? 0 : 2)), 4, 2);
    context.fillRect(pixel(offsetX + 3), pixel(offsetY + (wing ? 2 : 0)), 3, 2);
  }
  context.restore();
}

function makeFishSchool(now) {
  const direction = random() > 0.5 ? 1 : -1;
  const speed = 32 + random() * 30;
  const palettes = [
    { body: "#e8bd73", fin: "#c99559", outline: "#607a71" },
    { body: "#d8ddaa", fin: "#9fb58f", outline: "#50777a" },
    { body: "#e69976", fin: "#c87960", outline: "#58787a" },
  ];
  const school = {
    x: direction > 0 ? -0.12 : 1.12,
    y: 0.075 + random() * 0.13,
    direction,
    speed,
    count: 2 + Math.floor(random() * 3),
    palette: palettes[Math.floor(random() * palettes.length)],
    sizes: [],
    createdAt: now,
    expiresAt: now + (view.width / speed) * 1000 + 5500,
  };
  school.sizes = Array.from({ length: school.count }, () => 0.72 + random() * 0.35);
  fishSchools.push(school);
  nextFishSchool = now + 6000 + random() * 9000;
}

function drawFish(school, x, y, size, now) {
  const step = 2.8 * size;
  const palette = school.palette;
  const finLift = Math.floor(now / 320) % 2;
  context.save();
  context.translate(pixel(x), pixel(y));
  context.scale(school.direction, 1);
  context.fillStyle = palette.outline;
  context.fillRect(-step * 3, -step, step * 7, step * 2);
  context.fillRect(-step * 4, -step * 2, step * 2, step * 4);
  context.fillStyle = palette.body;
  context.fillRect(-step * 2, -step * 2, step * 5, step * 4);
  context.fillRect(-step, -step * 3, step * 3, step);
  context.fillStyle = palette.fin;
  context.fillRect(-step * 4, -step * (1 + finLift), step, step * 2);
  context.fillRect(0, step * 2, step * 2, step);
  context.fillStyle = "#f7f0d5";
  context.fillRect(step * 2, -step, step, step);
  context.fillStyle = "#365b5d";
  context.fillRect(step * 2.5, -step, step * 0.55, step);
  context.restore();
}

function drawFishSchool(school, now) {
  const age = now - school.createdAt;
  const remaining = school.expiresAt - now;
  const alpha = Math.min(1, age / 1200, remaining / 1800);
  if (alpha <= 0) return;
  context.save();
  context.globalAlpha = alpha * 0.9;
  for (let index = 0; index < school.count; index += 1) {
    const x = (school.x - index * school.direction * 0.035) * view.width;
    const y = (school.y + Math.sin(now * 0.0018 + index * 1.5) * 0.012) * view.height;
    drawFish(school, x, y, school.sizes[index], now);
  }
  context.restore();
}

function makeShoreCrab(now) {
  const direction = random() > 0.5 ? 1 : -1;
  const speed = 26 + random() * 22;
  shoreCrabs.push({
    x: direction > 0 ? -0.09 : 1.09,
    y: 0.42 + random() * 0.43,
    direction,
    speed,
    size: 0.58 + random() * 0.2,
    phase: random() * 4,
    createdAt: now,
    expiresAt: now + (view.width / speed) * 1000 + 5000,
  });
  nextShoreCrab = now + 13000 + random() * 14000;
}

function drawShoreCrab(visitor, now) {
  const age = now - visitor.createdAt;
  const remaining = visitor.expiresAt - now;
  const alpha = Math.min(1, age / 1200, remaining / 1500);
  if (alpha <= 0) return;
  context.save();
  context.globalAlpha = alpha;
  drawCrab(now, visitor, visitor.size);
  context.restore();
}

function drawStroke(stroke, now) {
  if (stroke.points.length < 2) return;
  const age = now - stroke.createdAt;
  const opacity = Math.max(0, 1 - age / 52000);
  if (opacity <= 0.01) return;

  const localPoints = stroke.points.map(localPoint);
  const eraseChance = (1 - opacity) * 0.55;
  context.lineCap = "square";
  context.lineJoin = "bevel";

  for (let pass = 0; pass < 2; pass += 1) {
    context.beginPath();
    let drawing = false;
    for (let index = 0; index < localPoints.length; index += 1) {
      const current = localPoints[index];
      const erased = ((index * 97 + stroke.seed * 31) % 997) / 997 < eraseChance;
      if (erased) {
        drawing = false;
        continue;
      }
      if (!drawing) {
        context.moveTo(pixel(current.x), pixel(current.y));
        drawing = true;
      } else {
        context.lineTo(pixel(current.x), pixel(current.y));
      }
    }
    context.globalAlpha = opacity * (pass === 0 ? 0.48 : 0.83);
    context.strokeStyle = pass === 0 ? "#70553d" : "#a07b53";
    context.lineWidth = pass === 0 ? 5 : 2.3;
    context.stroke();
  }
  context.globalAlpha = 1;
}

function draw(now = performance.now()) {
  if (!view.width || !view.height) return;
  context.setTransform(view.scale, 0, 0, view.scale, 0, 0);
  context.clearRect(0, 0, view.width, view.height);
  drawWater();
  drawSand();

  const { width, height } = view;
  for (const school of fishSchools) drawFishSchool(school, now);
  drawShell(width * 0.16, height * 0.67, Math.max(2.2, width * 0.0036), 0.9, -0.16);
  for (const find of beachFinds) drawBeachFind(find, now);
  for (const visitor of shoreCrabs) drawShoreCrab(visitor, now);
  for (const shell of shells) {
    const { x, y } = localPoint(shell);
    drawShell(x, y, Math.max(2.2, width * 0.0036), 1, shell.angle);
  }
  for (const mark of footprints) drawFootprints(mark);
  for (const stroke of strokes) drawStroke(stroke, now);
  if (activeStroke) drawStroke({ points: activeStroke, createdAt: now, seed: 1 }, now);
  for (const gust of gusts) drawGust(gust, now);
  for (const gull of gulls) drawGull(gull, now);
  drawCrab(now);
}

function showHint(message, temporary = false) {
  clearTimeout(hintTimeout);
  hint.textContent = message;
  if (temporary) {
    hintTimeout = setTimeout(() => showHint(siteLanguage.text("碰一碰沙滩", "Touch the sand to begin")), 1300);
  }
}

function setTool(tool) {
  selectedTool = tool;
  for (const button of tools) {
    const selected = button.dataset.tool === tool;
    button.classList.toggle("is-selected", selected);
    button.setAttribute("aria-pressed", String(selected));
  }
  const labels = {
    draw: siteLanguage.text("碰一碰沙滩", "Touch the sand to begin"),
    shell: siteLanguage.text("挑个喜欢的位置放下贝壳", "Find a nice spot for a shell"),
    footprints: siteLanguage.text("在沙滩上留下一串脚印", "Leave a trail of footprints"),
  };
  showHint(labels[tool]);
}

function moveCrabAway(point) {
  const { x, y } = point;
  const awayX = crab.x - x;
  const awayY = crab.y - y;
  crab.targetX = Math.max(0.12, Math.min(0.9, crab.x + Math.sign(awayX || 1) * 0.19));
  crab.targetY = Math.max(0.42, Math.min(0.91, crab.y + Math.sign(awayY || 1) * 0.12));
  showHint(siteLanguage.text("小螃蟹咔哒咔哒跑开啦", "The little crab scuttles away"), true);
}

function addMark(point) {
  if (!sandPoint(point)) return;
  if (selectedTool === "shell") {
    shells.push({ ...point, angle: (random() - 0.5) * 0.45 });
    showHint(siteLanguage.text("一枚贝壳，刚刚好", "A shell, just right"), true);
  } else if (selectedTool === "footprints") {
    footprints.push({ ...point, angle: (random() - 0.5) * 0.5 });
    showHint(siteLanguage.text("啪嗒，啪嗒", "Pitter patter"), true);
  }
}

function finishStroke() {
  if (!activeStroke) return;
  if (activeStroke.length > 1) strokes.push({ points: activeStroke, createdAt: performance.now(), seed: strokes.length + 1 });
  activeStroke = null;
}

canvas.addEventListener("pointerdown", (event) => {
  if (pointer !== null || event.button !== 0) return;
  const point = pointFromEvent(event);
  if (!sandPoint(point)) return;
  pointer = event.pointerId;
  canvas.setPointerCapture(pointer);

  const distanceToCrab = Math.hypot((point.x - crab.x) * view.width, (point.y - crab.y) * view.height);
  if (distanceToCrab < 34) {
    moveCrabAway(point);
  } else if (selectedTool === "draw") {
    drawingPointer = true;
    activeStroke = [point];
    showHint(siteLanguage.text("线条会被海风慢慢带走", "The breeze will carry your line away"));
  } else {
    addMark(point);
  }
  draw();
});

canvas.addEventListener("pointermove", (event) => {
  if (event.pointerId !== pointer || !drawingPointer) return;
  const point = pointFromEvent(event);
  if (!sandPoint(point)) {
    finishStroke();
    draw();
    return;
  }
  if (!activeStroke) activeStroke = [point];
  const previous = activeStroke[activeStroke.length - 1];
  const distance = Math.hypot((point.x - previous.x) * view.width, (point.y - previous.y) * view.height);
  if (distance > 1.5) activeStroke.push(point);
  draw();
});

canvas.addEventListener("pointerup", (event) => {
  if (event.pointerId !== pointer) return;
  if (drawingPointer && activeStroke) {
    const point = pointFromEvent(event);
    if (sandPoint(point)) {
      const previous = activeStroke[activeStroke.length - 1];
      if (Math.hypot((point.x - previous.x) * view.width, (point.y - previous.y) * view.height) > 1.5) activeStroke.push(point);
    }
    finishStroke();
  }
  pointer = null;
  drawingPointer = false;
  draw();
});

canvas.addEventListener("pointercancel", (event) => {
  if (event.pointerId !== pointer) return;
  finishStroke();
  pointer = null;
  drawingPointer = false;
  draw();
});

for (const button of tools) button.addEventListener("click", () => setTool(button.dataset.tool));
clearButton.addEventListener("click", () => {
  strokes = [];
  shells = [];
  footprints = [];
  activeStroke = null;
  setTool("draw");
  showHint(siteLanguage.text("海滩又空出来啦", "A fresh stretch of sand"), true);
  draw();
});

const crab = {
  x: 0.76,
  y: 0.62,
  targetX: 0.38,
  targetY: 0.69,
  speed: 12,
};

function updateWind(now) {
  if (now < nextWindChange) return;
  windAngle = random() * Math.PI * 2;
  nextWindChange = now + 9000 + random() * 7000;
  windArrow.style.transform = `rotate(${windAngle}rad)`;
}

function updateBeachLife(now, delta) {
  if (!view.width || !view.height) return;
  if (!nextGust) nextGust = now + 400;
  if (now >= nextGust) {
    if (gusts.length < 10) gusts.push(createGust());
    nextGust = now + 420 + random() * 740;
  }
  const dx = Math.cos(windAngle);
  const dy = Math.sin(windAngle);
  for (const gust of gusts) {
    gust.x += dx * gust.speed * delta / 1000 / view.width;
    gust.y += dy * gust.speed * delta / 1000 / view.height;
    if (gust.x < -0.16 || gust.x > 1.16 || gust.y < 0.24 || gust.y > 1.04) Object.assign(gust, createGust());
  }

  if (!nextBeachFind) nextBeachFind = now + 2200;
  if (now >= nextBeachFind) {
    if (beachFinds.length < 7) makeBeachFind(now);
    nextBeachFind = now + 4700 + random() * 6500;
  }
  beachFinds = beachFinds.filter((find) => now < find.expiresAt);

  if (!nextGull) nextGull = now + 5200;
  if (now >= nextGull && gulls.length < 2) makeGull(now);
  gulls = gulls.filter((gull) => now < gull.expiresAt);
  for (const gull of gulls) gull.x += gull.direction * gull.speed * delta / 1000 / view.width;

  if (!nextFishSchool) nextFishSchool = now + 2700;
  if (now >= nextFishSchool && fishSchools.length < 2) makeFishSchool(now);
  fishSchools = fishSchools.filter((school) => now < school.expiresAt);
  for (const school of fishSchools) school.x += school.direction * school.speed * delta / 1000 / view.width;

  if (!nextShoreCrab) nextShoreCrab = now + 8500;
  if (now >= nextShoreCrab && shoreCrabs.length === 0) makeShoreCrab(now);
  shoreCrabs = shoreCrabs.filter((visitor) => now < visitor.expiresAt);
  for (const visitor of shoreCrabs) visitor.x += visitor.direction * visitor.speed * delta / 1000 / view.width;
}

function updateCrab(delta) {
  if (reducedMotion.matches) return;
  const xDistance = (crab.targetX - crab.x) * view.width;
  const yDistance = (crab.targetY - crab.y) * view.height;
  const distance = Math.hypot(xDistance, yDistance);
  if (distance < 3) {
    crab.targetX = 0.12 + random() * 0.75;
    crab.targetY = 0.42 + random() * 0.48;
    return;
  }
  const travel = Math.min(distance, crab.speed * delta / 1000);
  crab.x += (xDistance / distance) * travel / view.width;
  crab.y += (yDistance / distance) * travel / view.height;
}

function animate(now) {
  const delta = Math.min(50, now - lastFrame);
  lastFrame = now;
  updateWind(now);
  updateBeachLife(now, delta);
  updateCrab(delta);
  strokes = strokes.filter((stroke) => now - stroke.createdAt < 52000);
  draw(now);
  requestAnimationFrame(animate);
}

siteLanguage.onChange(() => {
  const selected = document.querySelector("[data-tool].is-selected");
  if (selected) setTool(selected.dataset.tool);
});
new ResizeObserver(resize).observe(frame);
requestAnimationFrame(animate);
