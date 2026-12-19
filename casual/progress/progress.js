"use strict";

const control = document.getElementById("progress-control");
const board = document.getElementById("progress-board");
const fill = document.getElementById("progress-fill");
const value = document.getElementById("progress-value");
const bestValue = document.getElementById("best-value");
const suspicionFill = document.getElementById("suspicion-fill");
const suspicionValue = document.getElementById("suspicion-value");
const suspicionTrack = document.querySelector(".suspicion-track");
const bossStatus = document.getElementById("boss-status");
const bossFigure = document.getElementById("boss-figure");
const bossStatusLabel = document.getElementById("boss-status-label");
const message = document.getElementById("progress-message");
const status = document.getElementById("progress-status");
const controlLabel = document.getElementById("progress-control-label");
const controlSub = document.getElementById("progress-control-sub");
const reset = document.getElementById("progress-reset");
const { text } = siteLanguage;

const bestStorageKey = "moyutime-progress-best";
const fillRate = 30;
const fallRate = 7;
const suspicionLoss = 22;
const turnDuration = 1.15;
const turnSuspicionRate = 145;

let progress = 0;
let best = readBest();
let suspicion = 0;
let holding = false;
let pointerId = null;
let keyboardHolding = false;
let lastFrame = performance.now();
let caught = false;
let bossFacing = null;
let bossTurned = false;
let bossTurnRemaining = 0;
let nextTurnIn = nextBossTurn();

function nextBossTurn() {
  return 0.7 + Math.random() * 1.4;
}

function readBest() {
  try {
    const saved = Number(localStorage.getItem(bestStorageKey));
    return Number.isFinite(saved) ? Math.max(0, Math.min(100, saved)) : 0;
  } catch {
    return 0;
  }
}

function saveBest() {
  try {
    localStorage.setItem(bestStorageKey, String(best));
  } catch {
    // The score still works for the current page when storage is unavailable.
  }
}

function setMessage(zh, en) {
  message.textContent = text(zh, en);
}

function setStatus(zh, en) {
  status.textContent = text(zh, en);
}

function setBossFacing(next) {
  if (bossFacing === next) return;
  bossFacing = next;
  bossFigure.dataset.facing = next;
}

function setHolding(next) {
  if (caught || holding === next) return;
  holding = next;
  control.toggleAttribute("data-holding", holding);
  control.setAttribute("aria-pressed", String(holding));
  if (holding) {
    controlLabel.textContent = text("玩手机中", "Playing");
    controlSub.textContent = text(bossTurned ? "快收起来！" : "老板回头就收起来", bossTurned ? "Put it away!" : "Put it away when the boss turns around");
    setStatus(bossTurned ? "老板正在看你，快收手机！" : "手机正玩得起劲，别让老板逮到。", bossTurned ? "The boss is looking at you. Put your phone away!" : "The phone is fun. Keep an eye on the boss.");
  } else if (!caught) {
    controlLabel.textContent = text("掏手机", "Play");
    controlSub.textContent = text("老板回头就收起来", "Put it away when the boss turns around");
    setStatus(bossTurned ? "老板正在看你，先别摸了。" : "松手了，进度会慢慢回落。", bossTurned ? "The boss is looking at you. Take a break." : "Released. The bar will slowly fall.");
  }
}

function updateBoard(now, delta) {
  if (!caught) {
    if (holding) progress += fillRate * delta;
    else progress -= fallRate * delta;
    progress = Math.max(0, Math.min(100, progress));

    if (bossTurned) {
      bossTurnRemaining -= delta;
      suspicion += (holding ? turnSuspicionRate : -suspicionLoss) * delta;
      if (bossTurnRemaining <= 0) {
        bossTurned = false;
        nextTurnIn = nextBossTurn();
        setBossFacing("back");
        controlSub.textContent = text("老板回头就收起来", "Put it away when the boss turns around");
        setMessage("老板又转回去了。", "The boss turned away again.");
        setStatus(holding ? "老板转回去了，继续摸鱼。" : "老板转回去了，可以继续摸鱼。", holding ? "The boss turned away. Keep playing." : "The boss turned away. You can play again.");
      }
    } else {
      nextTurnIn -= delta;
      if (nextTurnIn <= 0) {
        nextTurnIn = nextBossTurn();
        if (Math.random() < 0.8) {
          bossTurned = true;
          bossTurnRemaining = turnDuration;
          setBossFacing("front");
          controlSub.textContent = text(holding ? "快收起来！" : "老板回头了", holding ? "Put it away!" : "Boss turned around");
          setMessage("老板突然回头了！", "The boss suddenly turned around!");
          setStatus(holding ? "老板回头了，快收手机！" : "老板正在看你。", holding ? "The boss turned around. Put your phone away!" : "The boss is looking at you.");
        }
      }
      suspicion -= suspicionLoss * delta;
    }
    suspicion = Math.max(0, Math.min(100, suspicion));

    if (progress > best) {
      best = progress;
      saveBest();
    }

    if (suspicion >= 100) {
      caught = true;
      holding = false;
      keyboardHolding = false;
      if (pointerId !== null && control.hasPointerCapture(pointerId)) control.releasePointerCapture(pointerId);
      pointerId = null;
      control.removeAttribute("data-holding");
      control.setAttribute("aria-pressed", "false");
      controlLabel.textContent = text("被发现", "Caught");
      controlSub.textContent = text("松手休息一下，再来一局", "Take a breath and try again");
      setStatus("老板发现你在摸鱼，进度清零了。", "The boss caught you slacking. Progress reset.");
      setMessage("糟糕，老板视线锁定了你。", "Oops, the boss caught you.");
    }
  }

  const currentProgress = caught ? 0 : progress;
  fill.style.transform = `scaleX(${currentProgress / 100})`;
  value.textContent = `${Math.round(currentProgress)}%`;
  bestValue.textContent = `${Math.round(best)}%`;
  suspicionFill.style.transform = `scaleX(${suspicion / 100})`;
  suspicionValue.textContent = `${Math.round(suspicion)}%`;
  suspicionTrack.setAttribute("aria-valuenow", String(Math.round(suspicion)));
  const danger = bossTurned && !caught;
  const facing = caught || bossTurned ? "front" : "back";
  setBossFacing(facing);
  bossStatus.dataset.state = danger || caught ? "danger" : "calm";
  bossStatusLabel.textContent = caught
      ? text("老板抓到你了", "Boss caught you")
      : danger
        ? text("老板回头了！", "Boss turned around!")
      : text("老板背对着你", "Boss is facing away");
  board.dataset.state = caught ? "caught" : danger ? "danger" : "active";
}

function frame(now) {
  const delta = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
  lastFrame = now;
  updateBoard(now, delta);
  requestAnimationFrame(frame);
}

function endPointer(event) {
  if (pointerId === null || event?.pointerId !== pointerId) return;
  pointerId = null;
  if (control.hasPointerCapture(event.pointerId)) control.releasePointerCapture(event.pointerId);
  setHolding(false);
}

control.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || caught || pointerId !== null) return;
  event.preventDefault();
  pointerId = event.pointerId;
  control.setPointerCapture(pointerId);
  setHolding(true);
});
control.addEventListener("pointerup", endPointer);
control.addEventListener("pointercancel", endPointer);
control.addEventListener("lostpointercapture", (event) => {
  if (pointerId === event.pointerId) {
    pointerId = null;
    setHolding(false);
  }
});
control.addEventListener("contextmenu", (event) => event.preventDefault());

document.addEventListener("keydown", (event) => {
  if (event.code !== "Space" || event.repeat || caught || keyboardHolding) return;
  event.preventDefault();
  keyboardHolding = true;
  setHolding(true);
});
document.addEventListener("keyup", (event) => {
  if (event.code !== "Space") return;
  event.preventDefault();
  keyboardHolding = false;
  if (pointerId === null) setHolding(false);
});

function stopInput() {
  keyboardHolding = false;
  if (pointerId !== null && control.hasPointerCapture(pointerId)) control.releasePointerCapture(pointerId);
  pointerId = null;
  setHolding(false);
}

window.addEventListener("blur", stopInput);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopInput();
});

reset.addEventListener("click", () => {
  stopInput();
  progress = 0;
  suspicion = 0;
  caught = false;
  bossTurned = false;
  bossTurnRemaining = 0;
  nextTurnIn = nextBossTurn();
  setBossFacing("back");
  board.dataset.state = "active";
  controlLabel.textContent = text("掏手机", "Play");
  controlSub.textContent = text("老板回头就收起来", "Put it away when the boss turns around");
  setMessage("准备好就开始摸鱼。", "Ready when you are.");
  setStatus("长按掏出手机玩，老板可能会突然回头。", "Hold your phone and play. The boss may suddenly turn around.");
});

siteLanguage.onChange(() => {
  if (caught) {
    controlLabel.textContent = text("被发现", "Caught");
    controlSub.textContent = text("松手休息一下，再来一局", "Take a breath and try again");
    setMessage("糟糕，老板视线锁定了你。", "Oops, the boss caught you.");
    setStatus("老板发现你在摸鱼，进度清零了。", "The boss caught you slacking. Progress reset.");
  } else if (bossTurned) {
    controlLabel.textContent = holding ? text("玩手机中", "Playing") : text("掏手机", "Play");
    controlSub.textContent = text(holding ? "快收起来！" : "老板回头了", holding ? "Put it away!" : "Boss turned around");
    setMessage("老板突然回头了！", "The boss suddenly turned around!");
    setStatus(holding ? "老板回头了，快收手机！" : "老板正在看你。", holding ? "The boss turned around. Put your phone away!" : "The boss is looking at you.");
  } else if (holding) {
    controlLabel.textContent = text("玩手机中", "Playing");
    controlSub.textContent = text("老板回头就收起来", "Put it away when the boss turns around");
    setMessage("准备好就开始摸鱼。", "Ready when you are.");
    setStatus("进度条正在上涨，别让老板逮到。", "The bar is rising. Keep an eye on the boss.");
  } else {
    controlLabel.textContent = text("掏手机", "Play");
    controlSub.textContent = text("老板回头就收起来", "Put it away when the boss turns around");
    setMessage("准备好就开始摸鱼。", "Ready when you are.");
    setStatus(progress > 0 ? "松手了，进度会慢慢回落。" : "长按掏出手机玩，老板可能会突然回头。", progress > 0 ? "Released. The bar will slowly fall." : "Hold your phone and play. The boss may suddenly turn around.");
  }
  updateBoard(performance.now(), 0);
});

bestValue.textContent = `${Math.round(best)}%`;
updateBoard(performance.now(), 0);
requestAnimationFrame(frame);
