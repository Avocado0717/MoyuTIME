"use strict";

const board = document.getElementById("circle-board");
const canvas = document.getElementById("circle-canvas");
const context = canvas.getContext("2d");
const prompt = document.getElementById("circle-prompt");
const result = document.getElementById("circle-result");
const clear = document.getElementById("clear-circle");

let view = { width: 0, height: 0, unit: 1, ratio: 1 };
let points = [];
let pointer = null;
let lastScore;

function draw() {
  const { width, height, unit, ratio } = view;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  if (!points.length) return;

  context.translate(width / 2, height / 2);
  context.scale(unit, unit);
  context.strokeStyle = "#b34833";
  context.fillStyle = context.strokeStyle;
  context.lineWidth = 3 / unit;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.beginPath();

  const [start] = points;
  if (points.length === 1) {
    context.arc(start.x, start.y, 1.5 / unit, 0, Math.PI * 2);
    context.fill();
    return;
  }

  context.moveTo(start.x, start.y);
  for (const point of points.slice(1)) context.lineTo(point.x, point.y);
  context.stroke();
}

function resize() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  view = { width, height, unit: Math.max(1, Math.min(width, height)), ratio };
  draw();
}

function addPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  const x = Math.min(bounds.width, Math.max(0, event.clientX - bounds.left));
  const y = Math.min(bounds.height, Math.max(0, event.clientY - bounds.top));
  points.push({
    x: (x - bounds.width / 2) / view.unit,
    y: (y - bounds.height / 2) / view.unit,
  });
}

function measureRoundness(path) {
  const lengths = [0];
  for (let index = 1; index < path.length; index += 1) {
    const current = path[index];
    const previous = path[index - 1];
    lengths.push(lengths[index - 1] + Math.hypot(current.x - previous.x, current.y - previous.y));
  }

  const length = lengths.at(-1);
  if (length * view.unit < 70) return null;

  // Equal spacing keeps a slow part of the stroke from influencing the score more.
  const sampleCount = 96;
  let segment = 1;
  const samples = Array.from({ length: sampleCount }, (_, index) => {
    const distance = length * index / sampleCount;
    while (lengths[segment] <= distance) segment += 1;
    const start = path[segment - 1];
    const end = path[segment];
    const fraction = (distance - lengths[segment - 1]) / (lengths[segment] - lengths[segment - 1]);
    return { x: start.x + (end.x - start.x) * fraction, y: start.y + (end.y - start.y) * fraction };
  });

  const centerX = samples.reduce((sum, point) => sum + point.x, 0) / sampleCount;
  const centerY = samples.reduce((sum, point) => sum + point.y, 0) / sampleCount;
  const radii = samples.map((point) => Math.hypot(point.x - centerX, point.y - centerY));
  const radius = radii.reduce((sum, value) => sum + value, 0) / sampleCount;
  if (radius * view.unit < 12) return null;

  const radialError = Math.sqrt(radii.reduce((sum, value) => sum + (value - radius) ** 2, 0) / sampleCount) / radius;
  const start = path[0];
  const end = path.at(-1);
  const gap = Math.hypot(start.x - end.x, start.y - end.y) / radius;
  let turn = 0;
  let previousAngle = Math.atan2(start.y - centerY, start.x - centerX);
  for (const point of [...samples.slice(1), end]) {
    const angle = Math.atan2(point.y - centerY, point.x - centerX);
    const delta = angle - previousAngle;
    turn += Math.atan2(Math.sin(delta), Math.cos(delta));
    previousAngle = angle;
  }

  const turnError = Math.abs(Math.abs(turn) / (Math.PI * 2) - 1);
  return 100 * Math.max(0, 1 - radialError * 2 - gap * 0.18 - turnError * 0.45);
}

function showResult() {
  const { text } = siteLanguage;
  if (lastScore === undefined) {
    result.textContent = "";
  } else if (lastScore === null) {
    result.textContent = text("画大一点，再试一笔。", "A little bigger. Give it another spin.");
  } else {
    const value = document.createElement("strong");
    value.textContent = lastScore.toFixed(1) + "%";
    result.replaceChildren(value, text("圆度", "roundness"));
  }
}

function clearDrawing() {
  if (pointer !== null && canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
  pointer = null;
  points = [];
  prompt.hidden = false;
  clear.disabled = true;
  lastScore = undefined;
  showResult();
  draw();
}

canvas.addEventListener("pointerdown", (event) => {
  if (pointer !== null || event.button !== 0) return;
  window.moyuGamePlays?.record("circle");
  pointer = event.pointerId;
  canvas.setPointerCapture(pointer);
  points = [];
  prompt.hidden = true;
  clear.disabled = false;
  lastScore = undefined;
  showResult();
  addPoint(event);
  draw();
});

canvas.addEventListener("pointermove", (event) => {
  if (event.pointerId !== pointer) return;
  addPoint(event);
  draw();
});

canvas.addEventListener("pointerup", (event) => {
  if (event.pointerId !== pointer) return;
  pointer = null;
  addPoint(event);
  draw();

  lastScore = measureRoundness(points);
  showResult();
});

canvas.addEventListener("lostpointercapture", (event) => {
  if (event.pointerId === pointer) clearDrawing();
});
clear.addEventListener("click", clearDrawing);
siteLanguage.onChange(showResult);
new ResizeObserver(resize).observe(board);
