import { saveScore, selectLeaderboard } from "./leaderboard.js";

"use strict";

const canvas = document.getElementById("paper-canvas");
const ctx = canvas.getContext("2d");
const scoreNode = document.getElementById("score");
const timeNode = document.getElementById("time");
const hint = document.getElementById("hint");
const result = document.getElementById("result");
const modeButtons = document.querySelectorAll("[data-mode]");
const { text } = siteLanguage;
const bucket = { x: 500, y: 244 };
const capacity = 15;
const timeLimit = 60000;
let mode = "practice";
let balls = [];
let score = 0;
let startedAt = null;
let elapsed = 0;
let drag = null;
let flight = null;
let finished = false;
let lastFrame = 0;

function formatTime(milliseconds) {
  const seconds = Math.floor(milliseconds / 1000);
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}.${Math.floor(milliseconds % 1000 / 100)}`;
}

function newBatch() {
  balls = [];
  const count = 3 + Math.floor(Math.random() * 3);
  while (balls.length < count) {
    const ball = { x: 100 + Math.random() * 800, y: 385 + Math.random() * 230, rotation: Math.random() * 6 };
    const overlapsBucket = ball.x > 390 && ball.x < 610 && ball.y < 415;
    if (!overlapsBucket && balls.every(other => Math.hypot(ball.x - other.x, ball.y - other.y) >= 90)) balls.push(ball);
  }
}

function reset() {
  score = 0;
  startedAt = null;
  elapsed = 0;
  drag = null;
  flight = null;
  finished = false;
  result.hidden = true;
  hint.classList.remove("hide");
  newBatch();
  updateStats();
}

function updateStats() {
  scoreNode.textContent = mode === "race" ? `${score} / ${capacity}` : score;
  timeNode.textContent = formatTime(mode === "timed" ? Math.max(0, timeLimit - elapsed) : elapsed);
  document.getElementById("time-label").textContent = mode === "timed" ? text("剩余", "Left") : text("用时", "Time");
  document.getElementById("time-stat").hidden = mode === "practice";
  document.getElementById("paper-leaderboard").hidden = mode === "practice";
  document.getElementById("mode-label").textContent = { practice: text("自由练习", "Free practice"), timed: text("一分钟挑战", "One-minute challenge"), race: text("竞速挑战", "Race to 15") }[mode];
}

function roundedRect(x, y, width, height, radius, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
  ctx.fill();
}

function drawPaper(x, y, radius, rotation = 0, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.fillStyle = "#d0cfc0";
  ctx.beginPath();
  ctx.ellipse(3, radius * .9, radius * 1.05, radius * .32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#fbfaf0";
  ctx.strokeStyle = "#bdbdb0";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6;
    const r = radius * [1, .9, 1.02, .91, 1, .92, 1.03, .92, 1, .93, 1.02, .9][i];
    if (i === 0) ctx.moveTo(Math.cos(angle) * r, Math.sin(angle) * r);
    else ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "#d4d2c7";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-radius * .7, -radius * .35); ctx.lineTo(-radius * .15, -.1 * radius); ctx.lineTo(-radius * .35, radius * .55);
  ctx.moveTo(-radius * .1, -radius * .8); ctx.lineTo(radius * .18, -radius * .22); ctx.lineTo(radius * .7, -radius * .35);
  ctx.moveTo(radius * .18, -radius * .22); ctx.lineTo(radius * .35, radius * .35); ctx.lineTo(radius * .7, radius * .55);
  ctx.moveTo(-radius * .35, radius * .55); ctx.lineTo(radius * .35, radius * .35);
  ctx.stroke();
  ctx.restore();
}

function drawScene() {
  ctx.clearRect(0, 0, 1000, 680);
  ctx.fillStyle = "#e9e9de"; ctx.fillRect(0, 0, 1000, 680);
  ctx.fillStyle = "#f2f0e6"; ctx.fillRect(0, 0, 1000, 275);
  ctx.fillStyle = "#dfdfd3"; ctx.fillRect(0, 264, 1000, 11);
  ctx.strokeStyle = "#dadbd0"; ctx.lineWidth = 1;
  for (let x = -300; x < 1300; x += 180) { ctx.beginPath(); ctx.moveTo(500 + (x - 500) * .24, 275); ctx.lineTo(x, 680); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(0, 390); ctx.lineTo(1000, 390); ctx.moveTo(0, 500); ctx.lineTo(1000, 500); ctx.moveTo(0, 625); ctx.lineTo(1000, 625); ctx.stroke();
  // A small notice and plant make the target feel at home in the room.
  roundedRect(107, 55, 142, 116, 2, "#ddd8c9");
  roundedRect(115, 63, 126, 100, 1, "#faf8ec");
  ctx.fillStyle = "#e6a17c"; ctx.fillRect(132, 82, 47, 5);
  ctx.fillStyle = "#d6d4c7"; ctx.fillRect(132, 98, 89, 3); ctx.fillRect(132, 109, 75, 3); ctx.fillRect(132, 120, 83, 3);
  ctx.fillStyle = "#a2ad91"; ctx.beginPath(); ctx.ellipse(854, 238, 43, 11, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "#839578"; ctx.lineWidth = 4;
  [[850, 133], [823, 157], [883, 155]].forEach(([x, y]) => { ctx.beginPath(); ctx.moveTo(854, 230); ctx.quadraticCurveTo(x, 190, x, y); ctx.stroke(); ctx.fillStyle = "#9bab8d"; ctx.beginPath(); ctx.ellipse(x, y, 14, 30, x < 850 ? -.6 : .6, 0, Math.PI * 2); ctx.fill(); });
  ctx.fillStyle = "#c7967e"; ctx.beginPath(); ctx.moveTo(819, 225); ctx.lineTo(889, 225); ctx.lineTo(878, 273); ctx.lineTo(830, 273); ctx.closePath(); ctx.fill();
  // Tall wire-mesh wastebasket.
  ctx.fillStyle = "#d1d2c7"; ctx.beginPath(); ctx.ellipse(500, 388, 112, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.moveTo(414, 244); ctx.lineTo(430, 375); ctx.quadraticCurveTo(500, 403, 570, 375); ctx.lineTo(586, 244); ctx.closePath();
  ctx.clip();
  const bucketGradient = ctx.createLinearGradient(414, 0, 586, 0);
  bucketGradient.addColorStop(0, "#737978"); bucketGradient.addColorStop(.45, "#a6aaa7"); bucketGradient.addColorStop(1, "#6c7271");
  ctx.fillStyle = bucketGradient; ctx.fillRect(410, 240, 180, 160);
  ctx.strokeStyle = "#505655"; ctx.globalAlpha = .65; ctx.lineWidth = 1.4;
  for (let x = 390; x < 610; x += 11) {
    ctx.beginPath(); ctx.moveTo(x, 238); ctx.lineTo(x + 65, 405); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, 405); ctx.lineTo(x + 65, 238); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = "#525957"; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(414, 244); ctx.lineTo(430, 375); ctx.quadraticCurveTo(500, 403, 570, 375); ctx.lineTo(586, 244); ctx.stroke();
  ctx.strokeStyle = "#bbc0bc"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(431, 374); ctx.quadraticCurveTo(500, 397, 569, 374); ctx.stroke();
  ctx.fillStyle = "#555b5a"; ctx.beginPath(); ctx.ellipse(500, 245, 88, 28, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#b9bfbb"; ctx.beginPath(); ctx.ellipse(500, 242, 87, 25, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#3e4443"; ctx.beginPath(); ctx.ellipse(500, 242, 77, 19, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#69706e"; ctx.beginPath(); ctx.ellipse(500, 249, 63, 10, 0, 0, Math.PI); ctx.fill();

  for (const ball of balls) {
    if ((flight && flight.ball === ball) || (drag && drag.ball === ball)) continue;
    drawPaper(ball.x, ball.y, 22, ball.rotation);
  }
  if (drag) {
    const dx = drag.x - drag.ball.x;
    const dy = drag.y - drag.ball.y;
    drawPaper(drag.ball.x + dx * .35, drag.ball.y + dy * .35, 22, drag.ball.rotation);
  }
  if (flight) {
    const t = Math.min(1, flight.progress);
    let x = flight.startX + (flight.targetX - flight.startX) * t;
    let y = flight.startY + (flight.targetY - flight.startY) * t - Math.sin(Math.PI * t) * 130;
    if (flight.bounce) {
      if (t < flight.bounce.time) {
        const phase = t / flight.bounce.time;
        x = flight.startX + (flight.bounce.x - flight.startX) * phase;
        y = flight.startY + (flight.bounce.y - flight.startY) * phase - Math.sin(Math.PI * phase) * 70;
      } else {
        const phase = (t - flight.bounce.time) / (1 - flight.bounce.time);
        x = flight.bounce.x + (flight.targetX - flight.bounce.x) * phase;
        y = flight.bounce.y + (flight.targetY - flight.bounce.y) * phase - Math.sin(Math.PI * phase) * 45;
      }
    }
    drawPaper(x, y, 22 - (flight.hit ? t * 8 : Math.sin(Math.PI * t) * 7), flight.ball.rotation + t * 7, flight.hit ? 1 - Math.max(0, (t - .85) / .15) : 1);
  }
}

function pointerPosition(event) {
  const rect = canvas.getBoundingClientRect();
  return { x: (event.clientX - rect.left) * 1000 / rect.width, y: (event.clientY - rect.top) * 680 / rect.height };
}
canvas.addEventListener("pointerdown", event => {
  if (finished || flight || drag) return;
  const point = pointerPosition(event);
  const ball = balls.find(item => Math.hypot(item.x - point.x, item.y - point.y) < 38);
  if (!ball) return;
  drag = { ball, ...point, samples: [{ ...point, time: performance.now() }] };
  canvas.setPointerCapture(event.pointerId);
  event.preventDefault();
});
canvas.addEventListener("pointermove", event => {
  if (!drag) return;
  const point = pointerPosition(event);
  const dx = point.x - drag.ball.x;
  const dy = point.y - drag.ball.y;
  const scale = Math.min(1, 180 / Math.hypot(dx, dy));
  drag.x = drag.ball.x + dx * scale;
  drag.y = drag.ball.y + dy * scale;
  const now = performance.now();
  drag.samples.push({ ...point, time: now });
  while (drag.samples.length > 2 && drag.samples[1].time < now - 120) drag.samples.shift();
});
function release(event, cancelled = false) {
  if (!drag) return;
  const now = performance.now();
  const point = pointerPosition(event);
  drag.samples.push({ ...point, time: now });
  while (drag.samples.length > 2 && drag.samples[1].time < now - 120) drag.samples.shift();
  const first = drag.samples[0];
  const duration = Math.max(30, now - first.time);
  const velocityX = (point.x - first.x) / duration;
  const velocityY = (point.y - first.y) / duration;
  const speed = Math.hypot(velocityX, velocityY);
  if (!cancelled && speed > .04) {
    if (mode !== "practice" && startedAt === null) startedAt = now;
    hint.classList.add("hide");
    const distance = Math.min(800, speed * 350);
    const projectedX = drag.ball.x + velocityX / speed * distance;
    const projectedY = drag.ball.y + velocityY / speed * distance;
    const travelX = projectedX - drag.ball.x;
    const travelY = projectedY - drag.ball.y;
    const scaledX = travelX / 70;
    const scaledY = travelY / 30;
    const offsetX = (bucket.x - drag.ball.x) / 70;
    const offsetY = (bucket.y - drag.ball.y) / 30;
    const closest = Math.max(0, Math.min(1, (offsetX * scaledX + offsetY * scaledY) / (scaledX ** 2 + scaledY ** 2)));
    const hit = Math.hypot(offsetX - scaledX * closest, offsetY - scaledY * closest) <= 1;
    let targetX = hit ? Math.max(435, Math.min(565, drag.ball.x + travelX * closest)) : projectedX;
    let targetY = hit ? bucket.y : projectedY;
    let bounce = null;
    if (!hit && projectedY < 285) {
      const fraction = Math.max(0, Math.min(1, (drag.ball.y - 285) / (drag.ball.y - projectedY)));
      bounce = { x: drag.ball.x + (projectedX - drag.ball.x) * fraction, y: 285, time: Math.max(.25, Math.min(.8, fraction)) };
      targetX = bounce.x + (projectedX - bounce.x) * .55;
      targetY = 285 + (285 - projectedY) * .55;
    }
    if (!hit) {
      targetX = Math.max(25, Math.min(975, targetX));
      targetY = Math.max(310, Math.min(650, targetY));
      if (targetX > 390 && targetX < 610 && targetY < 415) {
        const distances = [targetX - 390, 610 - targetX, 415 - targetY];
        const closest = distances.indexOf(Math.min(...distances));
        if (closest === 0) targetX = 390;
        else if (closest === 1) targetX = 610;
        else targetY = 415;
      }
      if (bounce) bounce.x = Math.max(25, Math.min(975, bounce.x));
    }
    flight = { ball: drag.ball, startX: drag.ball.x, startY: drag.ball.y, targetX, targetY, hit, bounce, progress: 0 };
  }
  drag = null;
}
canvas.addEventListener("pointerup", release);
canvas.addEventListener("pointercancel", event => release(event, true));
function cancelDrag() {
  drag = null;
}
canvas.addEventListener("lostpointercapture", cancelDrag);
canvas.addEventListener("contextmenu", event => {
  event.preventDefault();
  cancelDrag();
});
window.addEventListener("blur", cancelDrag);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cancelDrag();
});

function updateResult() {
  if (!finished) return;
  const timed = mode === "timed";
  document.getElementById("result-title").textContent = timed ? text("时间到！", "Time's up!") : text("挑战完成！", "You did it!");
  document.getElementById("result-label").textContent = timed ? text("投进纸团", "In the bin") : text("你的用时", "Your time");
  document.getElementById("final-time").textContent = timed ? text(`${score} 个`, `${score} ${score === 1 ? "ball" : "balls"}`) : formatTime(elapsed);
}

function frame(now) {
  const delta = lastFrame ? Math.min(now - lastFrame, 50) : 0;
  lastFrame = now;
  if (startedAt !== null && !finished) elapsed = now - startedAt;
  if (mode === "timed" && !finished && elapsed >= timeLimit) {
    elapsed = timeLimit;
    finished = true;
    flight = null;
    drag = null;
    updateResult();
    saveScore("timed", score);
    result.hidden = false;
  }
  if (flight) {
    flight.progress += delta / 700;
    if (flight.progress >= 1) {
      if (flight.hit) {
        balls = balls.filter(ball => ball !== flight.ball);
        score++;
        if (mode === "race" && score >= capacity) {
          finished = true;
          updateResult();
          saveScore("race", Math.round(elapsed));
          result.hidden = false;
        } else if (balls.length === 0) newBatch();
      } else {
        flight.ball.x = flight.targetX;
        flight.ball.y = flight.targetY;
        flight.ball.rotation += 7;
      }
      flight = null;
    }
  }
  updateStats();
  drawScene();
  requestAnimationFrame(frame);
}
function resize() {
  const ratio = window.devicePixelRatio || 1;
  const width = canvas.clientWidth;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(width * .68 * ratio);
  ctx.setTransform(canvas.width / 1000, 0, 0, canvas.height / 680, 0, 0);
}
modeButtons.forEach(button => button.addEventListener("click", () => {
  mode = button.dataset.mode;
  selectLeaderboard(mode);
  modeButtons.forEach(item => { const active = item === button; item.classList.toggle("active", active); item.setAttribute("aria-pressed", String(active)); });
  reset();
}));
document.getElementById("restart").addEventListener("click", reset);
document.getElementById("again").addEventListener("click", reset);
siteLanguage.onChange(() => { updateStats(); updateResult(); });
window.addEventListener("resize", resize);
resize();
reset();
requestAnimationFrame(frame);
