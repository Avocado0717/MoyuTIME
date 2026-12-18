import { createNut, drawNut, maxChews, refreshNut, spriteHeight, spriteWidth } from "./betel-art.js?v=table-1";

const control = document.getElementById("betel-control");
const label = document.getElementById("betel-label");
const count = document.getElementById("betel-count");
const fatigue = document.getElementById("betel-fatigue");
const status = document.getElementById("betel-status");
const add = document.getElementById("add-betel");
const replace = document.getElementById("replace-betel");
const pieces = document.getElementById("betel-pieces");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const biteAnimationDuration = 340;
const biteMessages = [
  ["外皮压皱了，裂口冒出几根纤维。", "The skin buckles and a few fibers poke through."],
  ["外皮嚼开了，腮帮子开始发酸。", "The skin splits. Your jaw is starting to ache."],
  ["槟榔渐渐嚼成湿纤维了。", "The nut is breaking down into damp fibers."],
  ["腮帮子没力了。换一批再来。", "Your jaw is worn out. Start a new batch."],
];

const batch = [];
let chews = 0;
let fatiguePoints = 0;
let hold = null;
let biteTime = null;
let frame = 0;
let playCounted = false;
let statusCopy = null;

function renderCopy() {
  const { text } = siteLanguage;
  const exhausted = fatiguePoints >= maxChews;
  if (exhausted) label.textContent = text("嚼不动了", "Jaw worn out");
  else if (hold?.completed) label.textContent = text("松手再嚼", "Release to go again");
  else if (hold) label.textContent = text("用力嚼…", "Chewing…");
  else if (batch.length > 1) label.textContent = text("按住一起嚼", "Hold to chew them together");
  else label.textContent = text("按住嚼一口", "Hold to chew");
  control.setAttribute("aria-disabled", String(exhausted));
  add.disabled = exhausted;
  status.textContent = statusCopy ? text(...statusCopy) : "";
}

function renderCounters() {
  count.textContent = chews;
  fatigue.value = fatiguePoints * 100 / maxChews;
}

function requestDraw() {
  if (!frame) frame = requestAnimationFrame(render);
}

function begin(source) {
  if (hold || fatiguePoints >= maxChews) return false;
  const duration = 160 + 57 * fatiguePoints + 13 * fatiguePoints ** 2;
  hold = { source, start: performance.now(), duration, completed: false };
  statusCopy = null;
  renderCopy();
  requestDraw();
  return true;
}

function completeBite(now) {
  hold.completed = true;
  chews += 1;
  fatiguePoints = Math.min(maxChews, fatiguePoints + batch.length);
  for (const { nut } of batch) {
    nut.bites += 1;
    refreshNut(nut);
  }
  if (!playCounted) {
    window.moyuGamePlays?.record("betel");
    playCounted = true;
  }
  if (!reducedMotion.matches) biteTime = now;
  const newestBites = batch.at(-1).nut.bites;
  const stage = fatiguePoints === maxChews ? 3 : newestBites >= 7 ? 2 : newestBites >= 4 ? 1 : 0;
  statusCopy = biteMessages[stage];
  if (hold.source === "activation") hold = null;
  renderCounters();
  renderCopy();
}

function finish(source, released = false) {
  if (!hold || hold.source !== source) return;
  if (released && !hold.completed) {
    const now = performance.now();
    if (now - hold.start >= hold.duration) completeBite(now);
    else statusCopy = ["按住久一点，直到咬下去。", "Hold a little longer for the bite to land."];
  }
  hold = null;
  renderCopy();
  requestDraw();
}

function render(now) {
  frame = 0;
  let progress = 0;
  if (hold && !hold.completed) {
    progress = Math.min(1, Math.max(0, now - hold.start) / hold.duration);
    if (progress === 1) completeBite(now);
  }
  control.style.setProperty("--bite-progress", hold?.completed ? 1 : progress);

  const rebound = biteTime === null ? 1 : Math.max(0, now - biteTime) / biteAnimationDuration;
  if (rebound >= 1 || reducedMotion.matches) biteTime = null;
  const pressure = reducedMotion.matches ? 0 : (biteTime === null ? progress * .62 : (1 - rebound) ** 3);
  for (const { ctx, nut } of batch) drawNut(ctx, nut, pressure);
  if ((hold && !hold.completed) || biteTime !== null) requestDraw();
}

function appendPiece(land = false) {
  const slot = document.createElement("li");
  slot.className = "betel-slot";
  const canvas = document.createElement("canvas");
  canvas.width = spriteWidth;
  canvas.height = spriteHeight;
  canvas.setAttribute("aria-hidden", "true");
  const nut = createNut();
  refreshNut(nut);
  const ctx = canvas.getContext("2d");
  if (land && !reducedMotion.matches) slot.classList.add("betel-landing");
  slot.append(canvas);
  pieces.append(slot);
  const middle = (pieces.childElementCount - 1) / 2;
  const spacing = Math.min(1, 2.5 / Math.max(1, middle));
  Array.from(pieces.children).forEach((item, index) => {
    const offset = (index - middle) * spacing;
    item.style.setProperty("--stack-x", `${(offset * 5.5).toFixed(2)}%`);
    item.style.setProperty("--stack-y", `${(offset * 12).toFixed(2)}%`);
    item.style.setProperty("--stack-angle", `${offset * 5}deg`);
  });
  batch.push({ ctx, nut });
  drawNut(ctx, nut);
}

add.addEventListener("click", () => {
  appendPiece(true);
  statusCopy = [`已加半颗，${batch.length} 片一起嚼。`, `${batch.length} halves ready to chew together.`];
  renderCopy();
});

replace.addEventListener("click", () => {
  chews = 0;
  fatiguePoints = 0;
  hold = null;
  biteTime = null;
  batch.length = 0;
  pieces.replaceChildren();
  appendPiece();
  statusCopy = ["换了一批，腮帮子缓过来了。", "New batch. Your jaw feels rested."];
  renderCounters();
  renderCopy();
  requestDraw();
});

control.addEventListener("pointerdown", (event) => {
  if (event.button === 0 && begin(event.pointerId)) control.setPointerCapture(event.pointerId);
});
control.addEventListener("pointerup", (event) => finish(event.pointerId, true));
control.addEventListener("lostpointercapture", (event) => finish(event.pointerId));
control.addEventListener("pointercancel", (event) => finish(event.pointerId));
control.addEventListener("contextmenu", (event) => event.preventDefault());
const keys = new Set([" ", "Enter"]);
control.addEventListener("keydown", (event) => {
  if (!keys.has(event.key)) return;
  event.preventDefault();
  if (!event.repeat) begin(event.key);
});
control.addEventListener("keyup", (event) => {
  if (!keys.has(event.key)) return;
  event.preventDefault();
  finish(event.key, true);
});
control.addEventListener("click", (event) => {
  if (event.detail === 0) begin("activation");
});
control.addEventListener("blur", () => {
  if (keys.has(hold?.source) || hold?.source === "activation") finish(hold.source);
});
window.addEventListener("blur", () => finish(hold?.source));

siteLanguage.onChange(renderCopy);
appendPiece();
renderCopy();
