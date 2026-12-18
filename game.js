"use strict";

const zone = "Asia/Shanghai";
const dateKeyFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: zone });
const { text } = siteLanguage;
const dateDisplays = ["zh-CN", "en-US"].map(locale => new Intl.DateTimeFormat(locale, {
  timeZone: zone, month: "short", day: "numeric", weekday: "short",
}));
const $ = (id) => document.getElementById(id);
const board = $("board");
const canvas = $("diagram");
const context = canvas.getContext("2d");
const hitArea = $("hit-area");
const advance = $("advance");
const summary = $("summary");
const taskList = $("task-list");
const startDaily = $("start-daily");
const practiceReset = $("practice-reset");
const roundTimer = $("round-timer");
const timeTrack = $("time-track");
const answerChoices = $("answer-choices");
const choiceButtons = [...answerChoices.querySelectorAll("button")];
const roundSeconds = 10;
const roundLimit = roundSeconds * 1000;
const taskButtons = [...document.querySelectorAll("[data-task]")];
const taskTitles = [
  ["夹这里", "Pinch Point"],
  ["猫猫站稳", "Balance the Cat"],
  ["一人一半", "Fair Share"],
];
const taskDescriptions = [
  [
    ["点出两个橙色指尖的", "正中间", "，看看能不能夹到。"],
    ["Tap ", "halfway between", " the orange fingertips. Can you make the pinch?"],
  ],
  [
    ["在猫咪下面点一下，", "放个支点", "让它保持平衡。"],
    ["Tap under the cat to ", "place a support", " and keep it steady."],
  ],
  [
    ["在香肠上点一下，给两只狗分成", "一样长的两份", "。"],
    ["Tap the sausage to give both dogs ", "the same size piece", "."],
  ],
];
const practiceDescription = [
  ["在线段上点出", "正中间", "。"],
  ["Tap the ", "midpoint", " of the line."],
];
const missedSausage = ["点在香肠上，选个下刀的位置。", "Tap the sausage where you want to cut."];

const guessInk = "#a24b26";
const point = (x, y) => ({ x, y });

let day;
let tasks;
let results;
let active = 0;
let mode = "practice";
const practiceTask = {
  kind: "practice",
  target: point(0, 0),
  size: 170,
  ends: [point(-170, 0), point(170, 0)],
};
let practiceResult = null;
let deadline = 0;
let aim = point(0, 0);
let keyboardAiming = false;
let notice = null;
let view = { width: 0, height: 0, unit: 1 };
let animationFrame = 0;
let lastReveal;
let revealStarted = 0;

function generateTasks(key) {
  return weeklyScenes.generateTasks(key) ?? playfulScenes.generateTasks(key);
}

function storageKey() {
  const version = tasks[0].kind === "weekly" ? "weekly-v3" : "playful-v1";
  return "moyutime-eyeball:" + version + ":" + day;
}

function readResults() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey())) ?? [];
    if (!Array.isArray(saved)) return [null, null, null];
    return taskTitles.map((_, index) => {
      const result = saved[index];
      if (result?.timedOut === true) return { timedOut: true };
      return result && Number.isFinite(result.x) && Number.isFinite(result.y)
        ? point(result.x, result.y) : null;
    });
  } catch {
    return [null, null, null];
  }
}

function saveResults() {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(results));
  } catch {
    notice = ["浏览器存储不可用，本页关闭后进度会消失。", "Browser storage is unavailable. Your progress will disappear when you close this page."];
  }
}

function readRound() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey() + ":round"));
    return saved && Number.isInteger(saved.index) && saved.index >= 0 && saved.index < 3
      && Number.isFinite(saved.deadline) && saved.deadline > 0 ? saved : null;
  } catch {
    return null;
  }
}

function stopClock(index) {
  deadline = 0;
  try {
    if (readRound()?.index === index) localStorage.removeItem(storageKey() + ":round");
  } catch {
    // The in-page clock still works when browser storage is unavailable.
  }
}

function renderDate() {
  $("today").textContent = text(...dateDisplays).format(new Date(day + "T00:00:00+08:00"));
  $("today").dateTime = day;
}

function syncDay() {
  const now = new Date();
  const key = dateKeyFormat.format(now);
  if (key === day) return false;
  day = key;
  tasks = generateTasks(key);
  results = readResults();
  publishDailyScore();
  mode = "practice";
  deadline = 0;
  practiceResult = null;
  renderDate();
  selectTask(0);
  return true;
}

function score(index, guess, task = tasks[index]) {
  return playfulScenes.score(task, guess);
}

function dailyTotalScore() {
  return results.reduce((total, result, index) => total + Math.round(score(index, result).points * 10), 0);
}

function publishDailyScore() {
  if (results?.every(Boolean)) window.moyuDailyLeaderboard?.submit(dailyTotalScore());
}

function format(number) {
  return number.toFixed(1);
}

function taskTitle(index) {
  return text(...(tasks[index].title ?? taskTitles[index]));
}

function selectTask(index, focus = false, message = null) {
  active = index;
  aim = point(0, 0);
  keyboardAiming = false;
  notice = message;
  render();
  if (focus) {
    if (mode === "daily" && results[index]) taskButtons[index].focus();
    else if (mode === "daily" && tasks[index].choices) answerChoices.focus({ preventScroll: true });
    else hitArea.focus({ preventScroll: true });
  }
}

function startRound(index, message = null) {
  const saved = readRound();
  const latestDeadline = Date.now() + roundLimit;
  deadline = saved?.index === index ? Math.min(saved.deadline, latestDeadline) : latestDeadline;
  try {
    localStorage.setItem(storageKey() + ":round", JSON.stringify({ index, deadline }));
  } catch {
    // Keep the deadline in memory so the round can still be played.
  }
  selectTask(index, true, message);
  updateTimer();
}

function updateTimer() {
  if (syncDay() || mode !== "daily" || !deadline) return;
  const remaining = Math.max(0, deadline - Date.now());
  $("time-left").textContent = (Math.ceil(remaining / 100) / 10).toFixed(1);
  $("time-fill").style.transform = "scaleX(" + remaining / roundLimit + ")";
  roundTimer.classList.toggle("is-urgent", remaining <= 2000);
  if (tasks[active].choices && choiceButtons[0].disabled && remaining && roundElapsed() >= (tasks[active].answerAfter ?? 0)) {
    choiceButtons.forEach(button => { button.disabled = false; });
    if (document.activeElement === answerChoices) choiceButtons[0].focus({ preventScroll: true });
  }
  if (remaining === 0) finishRound({ timedOut: true });
}

function roundElapsed() {
  return Math.max(0, roundLimit - (deadline - Date.now()));
}

function render() {
  const practicing = mode === "practice";
  const result = practicing ? practiceResult : results[active];
  const done = results.filter(Boolean).length;
  const running = !practicing && !result;
  const progress = $("progress-count");
  taskList.hidden = practicing;
  progress.textContent = done + " / 3";
  progress.setAttribute("aria-label", text(`已完成 ${done} 题，共 3 题`, `${done} of 3 puzzles complete`));
  taskButtons.forEach((button, taskIndex) => {
    const title = taskTitle(taskIndex);
    button.querySelector(".task-label").textContent = title;
    if (taskIndex === active) button.setAttribute("aria-current", "step");
    else button.removeAttribute("aria-current");
    const completed = Boolean(results[taskIndex]);
    const timedOut = results[taskIndex]?.timedOut;
    button.disabled = practicing || running || !completed;
    button.querySelector(".task-status").textContent = timedOut ? "−" : completed ? "✓" : "";
    if (completed) {
      const status = timedOut ? text("，超时，0 分", ", time’s up, 0 points") : text("，已完成", ", complete");
      button.setAttribute("aria-label", title + status);
    } else {
      button.removeAttribute("aria-label");
    }
  });

  const task = practicing ? practiceTask : tasks[active];
  const [before, keyword, after] = text(...(practicing ? practiceDescription : task.description ?? taskDescriptions[active]));
  const highlight = document.createElement("mark");
  highlight.textContent = keyword;
  $("task-title").textContent = practicing ? text("试玩 · 找中点", "Warm-up · Find the Middle") : taskTitle(active);
  const choiceHint = task.choiceAreas ? text(" 直接点图中的选项。", " Tap an answer on the board.") : "";
  $("task-description").replaceChildren(before, highlight, after, choiceHint);
  board.dataset.scene = task.kind;
  hitArea.setAttribute("aria-label", practicing ? text("在线段上点出中点", "Pick the midpoint of the line")
    : task.kind === "weekly" ? text("在图中选择答案", "Choose a point on the board")
      : task.kind === "cat" ? text("在猫咪下方放置支点", "Place a support under the cat")
        : task.kind === "sausage" ? text("在香肠上选择切分位置", "Pick where to cut the sausage")
          : text("点出两个指尖的中间", "Pick the midpoint between the fingertips"));
  hitArea.hidden = Boolean(result) || Boolean(task.choices);
  answerChoices.hidden = !task.choices;
  const choicesOnBoard = Boolean(task.choiceAreas);
  if (choicesOnBoard && answerChoices.parentElement !== board) board.append(answerChoices);
  else if (!choicesOnBoard && answerChoices.parentElement === board) board.after(answerChoices);
  answerChoices.toggleAttribute("data-on-board", choicesOnBoard);
  if (task.choices) {
    task.choices.forEach((choice, index) => {
      const button = choiceButtons[index];
      const correct = choice === task.target;
      const picked = choice.x === result?.x && choice.y === result?.y;
      button.textContent = choice.label;
      button.disabled = Boolean(result) || roundElapsed() < (task.answerAfter ?? 0);
      button.toggleAttribute("data-answer", Boolean(result) && correct);
      button.toggleAttribute("data-picked", picked);
      const answerLabel = result && correct ? text("，正确答案", ", correct answer") : "";
      const pickedLabel = picked ? text("，你的选择", ", your pick") : "";
      button.setAttribute("aria-label", choice.label + answerLabel + pickedLabel);
    });
    spotlightScenes.positionChoices(choiceButtons, task.choiceAreas, view);
  }
  advance.hidden = practicing || !result;
  advance.textContent = done === 3 ? text("查看总分 ↓", "See Total ↓") : text("下一题 →", "Next Puzzle →");
  practiceReset.hidden = !practicing || !result;
  startDaily.hidden = !practicing || !result;
  startDaily.textContent = done === 3 ? text("查看今日成绩 →", "See Today’s Score →")
    : done > 0 ? text("继续每日挑战 →", "Keep Going →")
      : text("开始每日挑战 →", "Start the Daily →");
  roundTimer.hidden = !running;
  timeTrack.hidden = !running;
  summary.hidden = practicing || done < 3;

  const feedback = $("feedback");
  const noticeText = notice ? text(...notice) : "";
  const joinCopy = (...messages) => messages.filter(Boolean).join(text("", " "));
  if (result?.timedOut) {
    feedback.textContent = joinCopy(
      text("时间到，本题记 0 分。", "Time’s up. Zero points for this one."),
      task.choices ? "" : text("绿色是答案。", "The green dot marks the answer."),
      task.answerHint ? text(...task.answerHint) : "",
      noticeText,
    );
  } else if (result) {
    const rating = score(active, result, task);
    const points = document.createElement("strong");
    points.textContent = format(rating.points) + text(" 分", " pts");
    feedback.replaceChildren(points, joinCopy(playfulScenes.feedback(task, result), noticeText));
  } else {
    feedback.textContent = noticeText || (practicing
      ? text("试玩不限时，完成后开始每日挑战。", "No rush on the warm-up. Take your best guess to unlock the daily.")
      : text(`每题 ${roundSeconds} 秒，超时自动进入下一题。`, `${roundSeconds} seconds per puzzle. When time’s up, we move on.`));
  }

  if (!practicing && done === 3) renderSummary();
  draw();
}

function renderSummary() {
  const points = results.map((result, index) => Math.round(score(index, result).points * 10));
  const scores = points.map((value, index) => {
    const item = document.createElement("div");
    const label = document.createElement("span");
    const rating = document.createElement("strong");
    label.textContent = taskTitle(index) + (results[index].timedOut ? text(" · 超时", " · Time’s up") : "");
    rating.textContent = format(value / 10);
    item.append(label, rating);
    return item;
  });

  $("summary-scores").replaceChildren(...scores);
  const total = points.reduce((sum, value) => sum + value, 0);
  $("total-score").textContent = format(total / 10) + " / 300";
}

function finishRound(result) {
  const index = active;
  const latest = readResults();
  results = results.map((saved, taskIndex) => latest[taskIndex] ?? saved);
  notice = null;
  if (!results[index]) {
    results[index] = result;
    saveResults();
  }
  publishDailyScore();
  stopClock(index);

  if (result.timedOut && results[index].timedOut) {
    const next = results.indexOf(null);
    if (next !== -1) {
      startRound(next, [
        `上一题超时，记 0 分。这题还有 ${roundSeconds} 秒。`,
        `Time ran out on the last one. You’ve got ${roundSeconds} seconds for this puzzle.`,
      ]);
      return;
    }
  }

  render();
  if (result.timedOut && results.every(Boolean)) {
    $("summary-title").focus({ preventScroll: true });
  } else {
    advance.focus({ preventScroll: true });
  }
}

function draw() {
  window.cancelAnimationFrame(animationFrame);
  const { width, height, unit } = view;
  if (!width || !height || !tasks) return;
  const ratio = window.devicePixelRatio || 1;
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.translate(width / 2, height / 2);
  context.scale(unit, unit);
  context.lineCap = "round";
  context.lineJoin = "round";
  context.setLineDash([]);

  const task = mode === "practice" ? practiceTask : tasks[active];
  const result = mode === "practice" ? practiceResult : results[active];
  if (result !== lastReveal) {
    lastReveal = result;
    revealStarted = performance.now();
  }
  const elapsed = performance.now() - revealStarted;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const roundTime = deadline ? roundElapsed() : 0;
  playfulScenes.draw(context, task, result, elapsed, reducedMotion, roundTime);
  if (!result && keyboardAiming) {
    context.strokeStyle = guessInk;
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(aim.x - 8, aim.y);
    context.lineTo(aim.x + 8, aim.y);
    context.moveTo(aim.x, aim.y - 8);
    context.lineTo(aim.x, aim.y + 8);
    context.stroke();
  }
  const liveScene = !result && deadline && roundTime < (task.animateFor ?? 0);
  const revealAnimation = result && task.kind !== "practice" && task.kind !== "weekly" && !reducedMotion && elapsed < 1200;
  if ((liveScene || revealAnimation) && !document.hidden) {
    animationFrame = window.requestAnimationFrame(draw);
  }
}

function resize() {
  const width = board.clientWidth;
  const height = board.clientHeight;
  const ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  view = { width, height, unit: Math.min(width / 620, height / 325) };
  if (mode === "daily") spotlightScenes.positionChoices(choiceButtons, tasks[active].choiceAreas, view);
  draw();
}

function submit(guess) {
  if (syncDay()) return;
  if (mode === "practice") {
    if (practiceResult) return;
    const prepared = playfulScenes.prepareGuess(practiceTask, guess);
    if (!prepared) {
      notice = missedSausage;
      render();
      return;
    }
    practiceResult = prepared;
    window.moyuGamePlays?.record("eyeball");
    notice = null;
    render();
    startDaily.focus({ preventScroll: true });
    return;
  }

  if (results[active] || !deadline) return;
  if (Date.now() >= deadline) {
    updateTimer();
    return;
  }
  const task = tasks[active];
  if (roundElapsed() < (task.answerAfter ?? 0)) return;
  const prepared = playfulScenes.prepareGuess(task, guess);
  if (!prepared) {
    notice = task.choices ? ["请选择一个选项。", "Pick one of the answers."] : missedSausage;
    render();
    return;
  }
  finishRound(prepared);
}

choiceButtons.forEach((button, index) => {
  button.addEventListener("click", () => submit(tasks[active].choices[index]));
});

hitArea.addEventListener("click", (event) => {
  if (event.detail === 0) {
    submit(aim);
    return;
  }
  const bounds = hitArea.getBoundingClientRect();
  submit(point(
    (event.clientX - bounds.left - view.width / 2) / view.unit,
    (event.clientY - bounds.top - view.height / 2) / view.unit,
  ));
});

const arrows = new Map([
  ["ArrowLeft", [-1, 0]], ["ArrowRight", [1, 0]],
  ["ArrowUp", [0, -1]], ["ArrowDown", [0, 1]],
]);

hitArea.addEventListener("focus", () => {
  keyboardAiming = hitArea.matches(":focus-visible");
  draw();
});
hitArea.addEventListener("blur", () => {
  keyboardAiming = false;
  draw();
});
hitArea.addEventListener("keydown", (event) => {
  if (!arrows.has(event.key)) return;
  event.preventDefault();
  if (syncDay()) return;
  updateTimer();
  if (hitArea.hidden) return;
  const [x, y] = arrows.get(event.key);
  const delta = event.shiftKey ? 12 : 3;
  const maxX = (view.width / 2 - 6) / view.unit;
  const maxY = (view.height / 2 - 6) / view.unit;
  aim = point(
    Math.max(-maxX, Math.min(maxX, aim.x + x * delta)),
    Math.max(-maxY, Math.min(maxY, aim.y + y * delta)),
  );
  keyboardAiming = true;
  draw();
});

practiceReset.addEventListener("click", () => {
  if (syncDay() || mode !== "practice") return;
  practiceResult = null;
  selectTask(0, true);
});

startDaily.addEventListener("click", () => {
  if (syncDay() || mode !== "practice" || !practiceResult) return;
  window.moyuGamePlays?.record("eyeball");
  results = readResults();
  mode = "daily";
  const next = results.indexOf(null);
  if (next !== -1) startRound(next);
  else {
    selectTask(0);
    $("summary-title").focus({ preventScroll: true });
    summary.scrollIntoView({ block: "nearest" });
  }
});

taskButtons.forEach((button, index) => {
  button.addEventListener("click", () => {
    if (syncDay() || mode !== "daily" || deadline || !results[index]) return;
    selectTask(index);
  });
});

advance.addEventListener("click", () => {
  if (syncDay() || mode !== "daily" || !results[active]) return;
  const next = results.indexOf(null);
  if (next !== -1) {
    startRound(next);
  } else {
    $("summary-title").focus();
    summary.scrollIntoView({ block: "nearest" });
  }
});

window.addEventListener("storage", (event) => {
  if (event.key !== null && event.key !== storageKey() && event.key !== storageKey() + ":round") return;
  if (syncDay()) return;
  results = readResults();
  if (results[active]) deadline = 0;
  const saved = readRound();
  if (deadline && saved?.index === active) deadline = Math.min(deadline, saved.deadline);
  render();
  updateTimer();
});
window.addEventListener("pageshow", updateTimer);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    updateTimer();
    draw();
  }
});
window.setInterval(updateTimer, 100);

siteLanguage.onChange(() => {
  renderDate();
  render();
});
syncDay();
new ResizeObserver(resize).observe(board);
