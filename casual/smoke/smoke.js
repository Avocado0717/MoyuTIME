"use strict";

const canvas = document.getElementById("smoke-canvas");
const context = canvas.getContext("2d");
const smokeCanvas = document.getElementById("page-smoke");
const smokeContext = smokeCanvas.getContext("2d");
const blurLayer = document.getElementById("page-smoke-blur");
const control = document.getElementById("smoke-control");
const label = document.getElementById("smoke-label");
const status = document.getElementById("smoke-status");
const reset = document.getElementById("replace-cigarette");
const add = document.getElementById("add-cigarette");
const clockLabel = document.getElementById("smoke-clock-label");
const clock = document.getElementById("smoke-time");
const smokeCount = document.getElementById("smoke-count");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const burnDuration = 60_000;
const extraInhaleBurnRate = 0.65;
const filterRadius = 16;
const cigaretteAngle = 0.34;
const filterBack = -35;
const paperLength = 110;
const hazeOpacity = 0.53;

let view = { width: 0, height: 0, ratio: 1 };
let viewport = { width: 0, height: 0 };
let deadlines = [Date.now() + burnDuration];
let shownSeconds = 60;
let shownCount = 1;
let hold = null;
let playCounted = false;
let statusCopy = null;
let smoke = [];
let nextEmberSmoke = 0;
let lastExhale = null;
let nextBlurUpdate = 0;
let frame = 0;

const lingeringSmoke = document.createElement("canvas");
lingeringSmoke.width = 640;
lingeringSmoke.height = 480;
const hazeContext = lingeringSmoke.getContext("2d");
hazeContext.scale(lingeringSmoke.width, lingeringSmoke.height);

const blurMask = document.createElement("canvas");
blurMask.width = 96;
blurMask.height = 72;
const blurMaskContext = blurMask.getContext("2d");
blurMaskContext.scale(blurMask.width, blurMask.height);

function createSmokeTexture(core, edge) {
  const image = document.createElement("canvas");
  image.width = image.height = 96;
  const texture = image.getContext("2d");
  for (const [x, y, radius] of [[45, 50, 42], [64, 44, 30], [33, 35, 29], [48, 65, 27]]) {
    const haze = texture.createRadialGradient(x, y, 0, x, y, radius);
    haze.addColorStop(0, core);
    haze.addColorStop(0.38, edge + "73");
    haze.addColorStop(1, edge + "00");
    texture.fillStyle = haze;
    texture.fillRect(0, 0, image.width, image.height);
  }
  return image;
}

const smokeTexture = createSmokeTexture("#dce6e1", "#cad8d3");
const fogTexture = createSmokeTexture("#a5b3b0", "#b9c5c2");

function charge(now) {
  return Math.min(1, Math.max(0, now - hold.start) / 1400);
}

function createFilterTexture() {
  const displaySize = filterRadius * 2 + 12;
  const image = document.createElement("canvas");
  image.width = image.height = displaySize * 3;
  const face = image.getContext("2d");
  face.scale(3, 3);
  face.translate(displaySize / 2, displaySize / 2);

  const rim = face.createLinearGradient(-16, -22, 18, 23);
  rim.addColorStop(0, "#deb48a");
  rim.addColorStop(0.52, "#a16c4a");
  rim.addColorStop(1, "#74513e");
  face.fillStyle = rim;
  face.beginPath();
  face.arc(0, 0, filterRadius, 0, Math.PI * 2);
  face.fill();

  const edge = filterRadius - 2.6;
  const paper = face.createRadialGradient(-7, -9, 2, 0, 0, edge);
  paper.addColorStop(0, "#fff7e7");
  paper.addColorStop(0.82, "#eee2ce");
  paper.addColorStop(1, "#c5b7a2");
  face.fillStyle = paper;
  face.beginPath();
  face.arc(0, 0, edge, 0, Math.PI * 2);
  face.fill();
  face.clip();

  // Place small fibers across the entire cut face.
  const count = 470;
  for (let index = 0; index < count; index += 1) {
    const angle = index * 2.39996;
    const radius = edge * Math.sqrt((index + 0.5) / count);
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    face.fillStyle = index % 4 === 0 ? "#fffdf3b3" : "#7e705435";
    face.fillRect(x, y, 0.35 + (index * 1.71) % 0.95, 0.32 + (index * 1.37) % 0.55);
  }

  return image;
}

const filterTexture = createFilterTexture();

function strokeGradient(radius, colors, surface = context) {
  const gradient = surface.createLinearGradient(0, -radius, 0, radius);
  colors.forEach(([position, color]) => gradient.addColorStop(position, color));
  return gradient;
}

function createCorkTexture() {
  const image = document.createElement("canvas");
  image.width = 138;
  image.height = 102;
  const cork = image.getContext("2d");
  cork.scale(3, 3);
  cork.translate(45, 17);
  cork.fillStyle = strokeGradient(filterRadius, [
    [0, "#876747"], [0.19, "#c99b70"], [0.38, "#e1b587"], [0.73, "#b58b64"], [1, "#77553d"],
  ], cork);
  cork.beginPath();
  cork.moveTo(0, -filterRadius);
  cork.lineTo(filterBack, -14);
  cork.quadraticCurveTo(filterBack - 10, 0, filterBack, 14);
  cork.lineTo(0, filterRadius);
  cork.closePath();
  cork.fill();

  cork.save();
  cork.clip();
  for (let fleck = 0; fleck < 157; fleck += 1) {
    const x = -3 - (fleck * 7.83) % 39;
    const y = -filterRadius + (fleck * 11.93) % (filterRadius * 2);
    cork.fillStyle = fleck % 3 === 0 ? "#f4d6ae8c" : "#67462e75";
    cork.fillRect(x, y, 0.45 + (fleck * 1.7) % 1.35, 0.36 + (fleck * 0.91) % 0.83);
  }
  cork.restore();

  cork.strokeStyle = "#d4a362";
  cork.lineWidth = 0.75;
  cork.beginPath();
  cork.moveTo(filterBack - 1.7, -14);
  cork.quadraticCurveTo(filterBack - 11.5, 0, filterBack - 1.7, 14);
  cork.stroke();
  return image;
}

const corkTexture = createCorkTexture();

function drawEmberGlow(x, y, heat) {
  const radius = 12 + heat * 20;
  const glow = context.createRadialGradient(x, y, 0, x, y, radius);
  glow.addColorStop(0, `rgba(255, 110, 48, ${0.17 + heat * 0.48})`);
  glow.addColorStop(0.47, `rgba(255, 83, 29, ${0.04 + heat * 0.16})`);
  glow.addColorStop(1, "#ff531d00");
  context.fillStyle = glow;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function drawAsh(tip, radius, heat, lit) {
  const end = tip - 7;
  const ash = strokeGradient(radius, [
    [0, "#615c56"], [0.27, "#a8a49a"], [0.52, "#6d6961"], [0.75, "#56514c"], [1, "#282623"],
  ]);
  context.fillStyle = ash;
  context.beginPath();
  context.moveTo(tip + 2, -radius);
  context.lineTo(end - 2, -radius + 2);
  context.lineTo(end - 6, -radius * 0.44);
  context.lineTo(end - 5, radius * 0.16);
  context.lineTo(end - 4, radius * 0.58);
  context.lineTo(end + 1, radius - 1);
  context.lineTo(tip + 2, radius);
  context.closePath();
  context.fill();

  context.save();
  context.clip();
  for (let fleck = 0; fleck < 52; fleck += 1) {
    const x = end - 6 + (fleck * 3.13) % 15;
    const y = -radius + (fleck * 5.27) % (radius * 2);
    context.fillStyle = fleck % 3 === 0 ? "#dedbd080" : "#25231f91";
    context.fillRect(x, y, 0.55 + (fleck * 1.39) % 1.55, 0.4 + (fleck * 1.93) % 1.4);
  }
  context.restore();

  context.beginPath();
  context.moveTo(tip + 1, -radius + 0.8);
  context.bezierCurveTo(tip - 4, -radius * 0.64, tip - 8, radius * 0.34, tip + 1, radius - 0.8);
  context.strokeStyle = "#3e342d";
  context.lineWidth = 2.7;
  context.stroke();
  if (lit) {
    context.strokeStyle = `rgba(246, ${103 + Math.round(heat * 96)}, 43, ${0.56 + heat * 0.44})`;
    context.lineWidth = 0.7 + heat * 1.2;
    context.stroke();
  }
}

function drawCigarette(tip, tipRadius, angle, heat, lit) {
  context.save();
  context.rotate(angle);
  drawAsh(tip, tipRadius, heat, lit);

  const paper = strokeGradient(filterRadius, [
    [0, "#aaa9a1"], [0.2, "#e8e6dc"], [0.38, "#fbf8eb"], [0.72, "#d9d6ca"], [1, "#8c8a81"],
  ]);
  context.fillStyle = paper;
  context.beginPath();
  context.moveTo(0, -filterRadius);
  context.lineTo(tip + 1, -tipRadius);
  context.bezierCurveTo(tip - 4, -tipRadius * 0.64, tip - 8, tipRadius * 0.34, tip + 1, tipRadius);
  context.lineTo(0, filterRadius);
  context.closePath();
  context.fill();
  context.save();
  context.clip();
  context.strokeStyle = "#77746b21";
  context.lineWidth = 0.55;
  for (let x = filterBack; x > tip; x -= 2.9) {
    context.beginPath();
    context.moveTo(x, -filterRadius);
    context.quadraticCurveTo(x - 10, 0, x, filterRadius);
    context.stroke();
  }
  context.restore();

  context.drawImage(corkTexture, -45, -17, corkTexture.width / 3, corkTexture.height / 3);

  const halfSize = filterTexture.width / 6;
  const halfWidth = halfSize * 0.93;
  context.drawImage(filterTexture, -halfWidth, -halfSize, halfWidth * 2, halfSize * 2);
  context.restore();
}

function drawWisp(x, y, time, heat) {
  const phase = time / 1100;
  const height = 81;
  const fade = context.createLinearGradient(x, y, x, y - height);
  fade.addColorStop(0, "rgba(203, 217, 211, 0.23)");
  fade.addColorStop(0.35, `rgba(194, 212, 206, ${0.14 - heat * 0.05})`);
  fade.addColorStop(1, "#e1e6e300");
  context.strokeStyle = fade;
  context.lineCap = "round";

  for (let strand = 0; strand < 4; strand += 1) {
    context.lineWidth = 0.6 + strand * 0.85;
    context.beginPath();
    context.moveTo(x, y);
    for (let step = 1; step <= 30; step += 1) {
      const t = step / 30;
      const drift = t * (11 * Math.sin(t * 7 - phase) + 5 * Math.sin(t * 17 - phase * 0.7 + strand * 0.34));
      context.lineTo(x - 8 * t + drift + (strand - 1.5) * 3 * t ** 2, y - t * height);
    }
    context.stroke();
  }
}

function smokeOrigin() {
  const board = canvas.getBoundingClientRect();
  const unit = Math.min(board.width / 380, board.height / 320);
  return { x: board.left + board.width * 0.56 + 26 * unit, y: board.top + board.height * 0.57, unit };
}

function emitSmoke(origin, x, y, start, exhaled, strength) {
  if (!viewport.width || !viewport.height) return;
  smoke.push({
    x: (origin.x + x * origin.unit) / viewport.width,
    y: (origin.y + y * origin.unit) / viewport.height,
    scaleX: origin.unit / viewport.width,
    scaleY: origin.unit / viewport.height,
    start,
    exhaled,
    strength,
    retainedStrength: strength * (exhaled ? 0.34 : 0.22),
    phase: Math.random() * Math.PI * 2,
    drift: Math.random() * 2 - 1,
    destinationX: Math.random(),
    destinationY: Math.random() ** 1.3,
    settlesAt: start + (exhaled ? 20_000 : 15_000) + Math.random() * 6000,
  });
}

function smokeShape(particle, age, diffusion) {
  const { exhaled, drift, phase, scaleX, scaleY } = particle;
  const launch = 1 - Math.exp(-age * 1.25);
  const curl = Math.sin(phase + age * 0.65);
  const localX = particle.x + ((exhaled ? 36 : 3) + drift * 27 + curl * 14) * launch * scaleX;
  const localY = particle.y - ((exhaled ? 44 : 32) + curl * 9) * launch * scaleY;
  const x = localX + (particle.destinationX - localX) * diffusion;
  const y = localY + (particle.destinationY - localY) * diffusion;
  const size = (exhaled ? 18 : 8) + (exhaled ? 92 : 70) * launch;
  const width = size * scaleX * (1 - diffusion) + (0.59 + drift * 0.15) * diffusion;
  const height = size * 0.8 * scaleY * (1 - diffusion) + (0.54 + Math.cos(phase) * 0.15) * diffusion;
  return [x - width / 2, y - height / 2, width, height];
}

function drawSmoke(surface, texture, shape, opacity) {
  surface.globalAlpha = opacity;
  surface.drawImage(texture, ...shape);
}

function drawMovingSmokeLayer(texture, shape, opacity, updateBlur) {
  drawSmoke(smokeContext, texture, shape, opacity);
  if (updateBlur) {
    drawSmoke(blurMaskContext, texture, shape, Math.min(1, opacity * 1.75));
  }
}

function drawMovingSmoke(particle, now, still, updateBlur) {
  const age = (now - particle.start) / 1000;
  if (age <= 0) return;
  const progress = (now - particle.start) / (particle.settlesAt - particle.start);
  const diffusion = 1 - (1 - progress) ** 2;
  const fogMix = 1 - (1 - progress) ** 4;
  const opacity = particle.strength + (particle.retainedStrength - particle.strength) * progress ** 1.6;
  const appearance = opacity * Math.min(1, age * 5);
  const shape = still ? smokeShape(particle, 1.2, 0) : smokeShape(particle, age, diffusion);
  const fogShape = still ? smokeShape(particle, 0, 1) : shape;
  drawMovingSmokeLayer(smokeTexture, shape, appearance * (1 - fogMix), updateBlur);
  drawMovingSmokeLayer(fogTexture, fogShape, appearance * fogMix, updateBlur);
}

function settleSmoke(now) {
  smoke = smoke.filter((particle) => {
    if (now < particle.settlesAt) return true;
    // Keep settled smoke in one layer so the particle list can drain while the haze stays.
    drawSmoke(hazeContext, fogTexture, smokeShape(particle, 0, 1), particle.retainedStrength / hazeOpacity);
    return false;
  });
}

function extraBurnTime(now) {
  return hold ? Math.max(0, now - hold.start) * extraInhaleBurnRate : 0;
}

function remainingTime(deadline, now) {
  return Math.max(0, Math.min(burnDuration, deadline - now - extraBurnTime(now)));
}

function renderClockCopy() {
  const { text } = siteLanguage;
  smokeCount.textContent = text(shownCount + " 根", shownCount + " lit");
  clockLabel.textContent = shownCount > 1 ? text("下根燃尽", "Next to burn out") : text("剩余", "Time left");
}

function showTime(timeLeft, count) {
  if (count !== shownCount) {
    shownCount = count;
    smokeCount.hidden = count < 2;
    renderClockCopy();
  }
  const seconds = Math.ceil(timeLeft / 1000);
  if (seconds === shownSeconds) return;
  shownSeconds = seconds;
  clock.textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

function hasLitCigarette(now) {
  return deadlines.some((deadline) => remainingTime(deadline, now) > 0);
}

function renderControlCopy() {
  const { text } = siteLanguage;
  let instruction;
  if (control.getAttribute("aria-disabled") === "true") instruction = text("已燃尽", "Burnt out");
  else if (hold) instruction = text("松手吐烟", "Release to exhale");
  else instruction = text("按住吸一口", "Hold to take a puff");
  label.textContent = instruction;
  control.setAttribute("aria-label", instruction);
  status.textContent = statusCopy ? text(...statusCopy) : "";
}

function showBurnout() {
  control.setAttribute("aria-disabled", "true");
  statusCopy = ["已燃尽，可以加一根。", "It’s gone out. Light another if you like."];
  renderControlCopy();
}

function arrangeBundle(times) {
  const bundle = [];
  const rowCount = Math.ceil(times.length / 5);
  const baseColumns = Math.floor(times.length / rowCount);
  const unevenRows = times.length % rowCount;
  const depthSpan = Math.min(68, (rowCount - 1) * 30);
  const cos = Math.cos(cigaretteAngle);
  const sin = Math.sin(cigaretteAngle);

  for (let row = 0; row < rowCount; row += 1) {
    const columns = baseColumns + Number(row < unevenRows);
    const depth = rowCount === 1 ? 0 : (row / (rowCount - 1) - 0.5) * depthSpan;
    const spacing = columns > 3 ? 84 / (columns - 1) : 33;
    for (let column = 0; column < columns; column += 1) {
      const offset = (column - (columns - 1) / 2) * spacing + (rowCount === 1 ? 0 : (row % 2 - 0.5) * 11);
      const x = depth * cos - offset * sin;
      const y = depth * sin + offset * cos;
      // Extend the projected shaft past the filter and every angle meets at the same mouth point.
      const angle = cigaretteAngle - Math.atan2(offset, 76 - depth);
      const remaining = times[bundle.length] / burnDuration;
      const tip = filterBack - paperLength * remaining;
      const radius = 14 - 3 * remaining;
      const emberX = x + (tip - 8) * Math.cos(angle) + radius * 0.72 * Math.sin(angle);
      const emberY = y + (tip - 8) * Math.sin(angle) - radius * 0.72 * Math.cos(angle);
      bundle.push({ x, y, angle, tip, radius, emberX, emberY, lit: remaining > 0 });
    }
  }
  return bundle;
}

function render() {
  frame = 0;
  const now = Date.now();
  const { width, height, ratio } = view;
  const still = reducedMotion.matches;
  const times = [];
  let nextBurnout = burnDuration;
  deadlines = deadlines.filter((deadline) => {
    const time = remainingTime(deadline, now);
    if (time === 0) return false;
    times.push(time);
    nextBurnout = Math.min(time, nextBurnout);
    return true;
  });
  const hasFire = times.length > 0;
  if (!hasFire && control.getAttribute("aria-disabled") !== "true") {
    if (hold) finish(hold.source, true, now);
    else showBurnout();
  }
  showTime(hasFire ? nextBurnout : 0, times.length);
  settleSmoke(now);
  const cooldown = lastExhale ? Math.max(0, 1 - (now - lastExhale.start) / 550) * lastExhale.heat : 0;
  const heat = hold ? 0.24 + 0.76 * charge(now) : Math.max(0.12, cooldown);

  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  if (width && height) {
    const unit = Math.min(width / 380, height / 320);
    context.translate(width * 0.56 + 26 * unit, height * 0.57);
    context.scale(unit, unit);
    const bundle = arrangeBundle(hasFire ? times : [0]);
    if (hasFire && now >= nextEmberSmoke) {
      const source = bundle[Math.floor(Math.random() * bundle.length)];
      const activity = 1 + Math.log2(bundle.length) * 0.45;
      emitSmoke(smokeOrigin(), source.emberX, source.emberY, now, false, (hold ? 0.23 + heat * 0.22 : 0.16) * Math.min(1.7, activity));
      nextEmberSmoke = now + (hold ? 230 : 770) / activity;
    }
    bundle.forEach(({ lit, emberX, emberY }, index) => {
      if (!lit) return;
      drawEmberGlow(emberX, emberY, heat);
      if (bundle.length < 6) drawWisp(emberX, emberY, still ? 0 : now + index * 530, heat);
    });
    bundle.forEach(({ x, y, tip, radius, angle, lit }) => {
      context.save();
      context.translate(x, y);
      drawCigarette(tip, radius, angle, heat, lit);
      context.restore();
    });
  }

  smokeContext.setTransform(smokeCanvas.width, 0, 0, smokeCanvas.height, 0, 0);
  smokeContext.clearRect(0, 0, 1, 1);
  smokeContext.globalAlpha = hazeOpacity;
  smokeContext.drawImage(lingeringSmoke, 0, 0, 1, 1);
  const updateBlur = now >= nextBlurUpdate || (!hasFire && !smoke.length);
  if (updateBlur) {
    blurMaskContext.clearRect(0, 0, 1, 1);
    blurMaskContext.globalAlpha = 1;
    blurMaskContext.drawImage(lingeringSmoke, 0, 0, 1, 1);
  }
  smoke.forEach((particle) => drawMovingSmoke(particle, now, still, updateBlur));
  if (updateBlur) {
    // The small, soft mask can update less often than the smoke animation.
    blurLayer.style.setProperty("--smoke-mask", 'url("' + blurMask.toDataURL() + '")');
    nextBlurUpdate = now + 120;
  }

  if (hasFire || smoke.length) requestDraw();
}

function requestDraw() {
  if (!frame) frame = requestAnimationFrame(render);
}

function resize() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  view = { width, height, ratio };
  viewport = { width: smokeCanvas.clientWidth, height: smokeCanvas.clientHeight };
  // Smoke uses soft textures, so one pixel per CSS pixel is enough for the full-screen layer.
  smokeCanvas.width = viewport.width;
  smokeCanvas.height = viewport.height;
  requestDraw();
}

function begin(source) {
  const now = Date.now();
  if (hold || !hasLitCigarette(now)) return false;
  if (!playCounted) {
    window.moyuGamePlays?.record("smoke");
    playCounted = true;
  }
  hold = { source, start: now, deadlines: [...deadlines] };
  control.dataset.holding = "";
  statusCopy = ["吸气中", "Inhaling…"];
  renderControlCopy();
  requestDraw();
  return true;
}

function finish(source, exhale = true, now = Date.now()) {
  if (!hold || hold.source !== source) return;
  if (exhale) {
    const elapsed = Math.max(0, now - hold.start);
    const inhaled = hold.deadlines.reduce((total, deadline) => {
      const available = Math.max(0, deadline - hold.start) / (1 + extraInhaleBurnRate);
      return total + Math.min(elapsed, available) / 1000;
    }, 0);
    const volume = Math.log1p(inhaled * 2.5);
    const count = 4 + Math.ceil(volume * 6);
    const origin = smokeOrigin();
    for (let index = 0; index < count; index += 1) {
      emitSmoke(origin, 14, -5, now + index * 32, true, Math.min(0.37, 0.12 + volume * 0.047));
    }
    lastExhale = { start: now, heat: Math.max(0.17, charge(now)) };
  }
  const extra = extraBurnTime(now);
  deadlines = deadlines.map((deadline) => deadline - extra);
  hold = null;
  delete control.dataset.holding;
  if (!hasLitCigarette(now)) {
    showBurnout();
  } else {
    statusCopy = exhale ? ["已吐烟。", "And breathe out."] : null;
    renderControlCopy();
  }
  requestDraw();
}

control.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || !begin(event.pointerId)) return;
  event.preventDefault();
  control.setPointerCapture(event.pointerId);
});
control.addEventListener("pointerup", (event) => finish(event.pointerId));
control.addEventListener("lostpointercapture", (event) => finish(event.pointerId, false));
for (const button of [control, add, reset]) {
  button.addEventListener("contextmenu", (event) => event.preventDefault());
}

const keys = new Set([" ", "Enter"]);
control.addEventListener("keydown", (event) => {
  if (!keys.has(event.key)) return;
  event.preventDefault();
  if (!event.repeat) begin(event.key);
});
control.addEventListener("keyup", (event) => {
  if (!keys.has(event.key)) return;
  event.preventDefault();
  finish(event.key);
});
control.addEventListener("click", (event) => {
  if (event.detail === 0 && begin("activation")) finish("activation");
});
control.addEventListener("blur", () => finish(hold?.source, false));
window.addEventListener("blur", () => finish(hold?.source, false));

function enableInhale(message) {
  control.removeAttribute("aria-disabled");
  statusCopy = message;
  renderControlCopy();
  requestDraw();
}

add.addEventListener("click", () => {
  finish(hold?.source, false);
  const now = Date.now();
  deadlines = deadlines.filter((deadline) => deadline > now);
  deadlines.push(now + burnDuration);
  enableInhale(["已点上一根。", "Another one lit."]);
});

reset.addEventListener("click", () => {
  finish(hold?.source, false);
  const now = Date.now();
  deadlines.shift();
  deadlines = deadlines.filter((deadline) => deadline > now);
  deadlines.push(now + burnDuration);
  enableInhale(["已换上一支。", "Fresh one lit."]);
});

function renderSmokeCopy() {
  renderControlCopy();
  renderClockCopy();
}

siteLanguage.onChange(renderSmokeCopy);
renderSmokeCopy();
const resizeObserver = new ResizeObserver(resize);
resizeObserver.observe(canvas);
resizeObserver.observe(smokeCanvas);
