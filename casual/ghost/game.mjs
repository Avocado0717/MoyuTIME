import { createGameShell } from '../../shared/3d/game-shell.js';
import { sfx } from '../../shared/3d/sfx.js';
import { deal, draw, JOKER, randomSide } from './round.mjs';
import { createTable } from './scene.mjs';
import { ghostAudio } from './sound.mjs';

const $ = id => document.getElementById(id);
const t = siteLanguage.text;
const table = $('table');
const stage = createTable(table);
let locked = true;
const labels = {
  player: ['抽一张牌', 'Pick a card', '1枚引こう', '한 장 뽑기'],
  cpu: ['对手抽牌', 'Opponent’s turn', '相手の番', '상대 차례'],
  shuffle: ['洗牌中…', 'Shuffling…', 'シャッフル中…', '섞는 중…'],
  win: ['你赢了！', 'You win!', 'あなたの勝ち！', '승리!'],
  loss: ['你输了', 'You lost', 'あなたの負け', '패배'],
  winBadge: ['🏆 胜利', '🏆 WIN', '🏆 勝ち', '🏆 승리'],
  lossBadge: ['🃏 惜败', '🃏 DEFEAT', '🃏 負け', '🃏 패배'],
};
let state, prompt;

function translate() {
  if (!state) return;
  if (state.winner) {
    const won = state.winner === 'player';
    const n = state.draws;
    const drawUnit = t('次抽牌', n === 1 ? 'draw' : 'draws', '回', '회');
    const headline = won ? t('🏆 你赢了！', '🏆 You win!', '🏆 あなたの勝ち！', '🏆 승리!') : t('🃏 你输了', '🃏 You lost', '🃏 あなたの負け', '🃏 패배');
    $('prompt').textContent = `${headline} · ${n} ${drawUnit}`;
    return;
  }
  $('prompt').textContent = prompt ? t(...labels[prompt]) : '';
}

function status(key) {
  prompt = key;
  translate();
}

function start() {
  state = deal();
  table.inert = false;
  stage.reset(state);
  shell.setPhase('playing');
  locked = false;
  status('player');
}
function select(side) {
  if (locked || shell.getPhase() !== 'playing' || state.turn !== 'player') return;
  locked = true;
  stage.highlight(null);
  ghostAudio.unlock();
  play(side);
}
let lastHovered = null;
table.addEventListener('pointermove', event => {
  if (!locked && event.pointerType === 'mouse') {
    const picked = stage.pick(event, state.cpu);
    if (picked && picked !== lastHovered) ghostAudio.hover();
    lastHovered = picked;
    stage.highlight(picked);
  }
});
table.addEventListener('pointerleave', () => {
  lastHovered = null;
  stage.highlight(null);
});
table.addEventListener('click', event => {
  if (locked) return;
  const index = state.cpu.indexOf(stage.pick(event,state.cpu));
  if (index !== -1) select(index);
});
document.addEventListener('keydown', event => {
  if (event.repeat || document.querySelector('.lang-switch.is-open')) return;
  if (event.key === 'Escape' && cropper.isOpen()) {
    cropper.close();
    return;
  }
  if (cropper.isOpen()) return;
  if (event.key === 'ArrowLeft') select(0);
  if (event.key === 'ArrowRight') select(1);
});

async function shuffle(who, pair) {
  status('shuffle');
  const fan = (amount, duration) => Promise.all(pair.map((id,i) =>
    stage.move(id,stage.pose(who,(i ? 1 : -1)*amount,who === 'player',i ? 1 : -1),duration)));
  await fan(.22,.32);
  ghostAudio.shuffle();
  await fan(-.7,.21);
  await fan(.12,.16);
  await fan(1,.29);
}

async function play(side) {
  try {
    while (true) {
      const actor = state.turn, other = actor === 'player' ? 'cpu' : 'player';
      const own = state[actor][0];
      state = draw(state,side);
      const picked = state.drawn, left = state[other][0];
      status(null);
      ghostAudio.draw();
      await Promise.all([
        stage.move(left,stage.pose(other),.32),
        stage.move(picked,stage.reveal(),.48,.32),
      ]);
      if (picked !== JOKER) {
        await Promise.all([
          stage.move(own,stage.reveal(-1),.41,.21),
          stage.move(left,stage.pose(other,0,true),.36),
          stage.move(picked,stage.reveal(1),.36),
        ]);
        if (actor === 'player') ghostAudio.win();
        else ghostAudio.fail();
        await stage.wait(.43);
        // Keep both aces in the winner’s grip and the joker in the loser’s.
        await Promise.all([
          stage.move(own,stage.pose(actor,-1,true),.39,.06),
          stage.move(picked,stage.pose(actor,1,true),.39,.06),
        ]);
        finish();
        return;
      }
      ghostAudio.joker();
      await stage.wait(.32);
      await shuffle(actor,state[actor]);
      if (state.turn === 'player') {
        locked = false;
        status('player');
        return;
      }
      status('cpu');
      await stage.wait(.68);
      side = randomSide();
    }
  } catch (error) {
    if (error.name !== 'AbortError') throw error;
  }
}

function finish() {
  translate();
  table.inert = true;
  shell.setPhase('over');
}

function pause() {
  if (shell.getPhase() !== 'playing') return;
  table.inert = true;
  stage.pause(true);
  shell.setPhase('paused');
  $('game-resume-btn').focus({preventScroll:true});
}

const shell = createGameShell({
  sfx,
  autoStart: true, onStart: start, onRestart: start, onPause: pause,
  onResume() {
    table.inert = false;
    stage.pause(false);
    shell.setPhase('playing');
  },
  getSharePayload() {
    const n = state?.draws || 0;
    const shareText = state?.winner === 'player'
      ? t(`我在摸鱼 TIME 玩抽鬼牌，第 ${n} 抽避开鬼牌赢了！`,`Ghost Draw: dodged the Joker and won on draw ${n}!`,`ババ抜き、${n}回目で揃った！`,`유령 도둑잡기 ${n}번째에 성공!`)
      : state?.winner === 'cpu'
        ? t(`抽鬼牌，第 ${n} 抽对手赢了！`,`My opponent beat me on draw ${n} in Ghost Draw!`,`ババ抜き、${n}回目で相手に負けた！`,`유령 도둑잡기 ${n}번째에 졌어요!`)
        : t('我在摸鱼 TIME 玩牛油果抽鬼牌，来试试手气！', 'Playing Avocado Ghost Draw on Break Time!', 'サボりTIMEでアボカドババ抜き中！', '딴짓 TIME에서 아보카도 도둑잡기 플레이 중!');
    return { title:document.title, url: location.hostname === 'moyutime.work' ? location.href : 'https://moyutime.work/', text: shareText };
  },
});
siteLanguage.onChange(translate);

// Freehand lasso / circle photo cropper for custom Joker pit-head replacement
function createPhotoLassoCropper({
  overlay,
  canvas,
  cue,
  cancelBtn,
  resetBtn,
  confirmBtn,
  onConfirm,
}) {
  const ctx = canvas.getContext('2d');
  const CANVAS_SIZE = 720;
  canvas.width = CANVAS_SIZE;
  canvas.height = CANVAS_SIZE;

  let sourceImg = null;
  let drawRect = { x: 0, y: 0, w: CANVAS_SIZE, h: CANVAS_SIZE };
  let points = [];
  let drawing = false;
  let activePointerId = null;

  function isOpen() {
    return Boolean(overlay && !overlay.hidden);
  }

  function hasValidLasso() {
    if (points.length < 6) return false;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return (maxX - minX) >= 22 && (maxY - minY) >= 22;
  }

  function traceSmoothPath(targetCtx, pts, close = true) {
    if (pts.length < 2) return;
    targetCtx.beginPath();
    targetCtx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i += 1) {
      const mx = (pts[i].x + pts[i + 1].x) * 0.5;
      const my = (pts[i].y + pts[i + 1].y) * 0.5;
      targetCtx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    const last = pts[pts.length - 1];
    targetCtx.lineTo(last.x, last.y);
    if (close) targetCtx.closePath();
  }

  function render() {
    ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    ctx.fillStyle = '#17231b';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    if (!sourceImg) return;

    ctx.drawImage(sourceImg, drawRect.x, drawRect.y, drawRect.w, drawRect.h);
    const valid = hasValidLasso();
    if (cue) cue.hidden = drawing || points.length > 0;
    if (points.length < 2) return;

    if (!drawing && valid) {
      ctx.save();
      ctx.fillStyle = 'rgba(23, 35, 27, 0.62)';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
      ctx.save();
      traceSmoothPath(ctx, points, true);
      ctx.clip();
      ctx.drawImage(sourceImg, drawRect.x, drawRect.y, drawRect.w, drawRect.h);
      ctx.restore();
      ctx.restore();
    }

    ctx.save();
    traceSmoothPath(ctx, points, !drawing && valid);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#17231b';
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.strokeStyle = '#d8eb88';
    ctx.lineWidth = 5;
    if (drawing) ctx.setLineDash([12, 8]);
    ctx.stroke();
    ctx.restore();
  }

  function getCanvasPoint(e) {
    const rect = canvas.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * CANVAS_SIZE;
    const rawY = ((e.clientY - rect.top) / rect.height) * CANVAS_SIZE;
    return {
      x: Math.max(drawRect.x, Math.min(drawRect.x + drawRect.w, rawX)),
      y: Math.max(drawRect.y, Math.min(drawRect.y + drawRect.h, rawY)),
    };
  }

  function buildResult() {
    if (!sourceImg) return null;
    const nw = sourceImg.naturalWidth || sourceImg.width || 512;
    const nh = sourceImg.naturalHeight || sourceImg.height || 512;

    if (!hasValidLasso()) {
      const maxDim = 768;
      const sc = Math.min(1, maxDim / Math.max(nw, nh));
      const out = document.createElement('canvas');
      out.width = Math.max(64, Math.round(nw * sc));
      out.height = Math.max(64, Math.round(nh * sc));
      out.getContext('2d').drawImage(sourceImg, 0, 0, out.width, out.height);
      return out;
    }

    // Crop cleanly around the user's circled region so it fills the oval avocado pit
    const srcPts = points.map(p => ({
      x: ((p.x - drawRect.x) / drawRect.w) * nw,
      y: ((p.y - drawRect.y) / drawRect.h) * nh,
    }));
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of srcPts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const padX = Math.max(6, (maxX - minX) * 0.06);
    const padY = Math.max(6, (maxY - minY) * 0.06);
    const sx = Math.max(0, minX - padX);
    const sy = Math.max(0, minY - padY);
    const sw = Math.min(nw - sx, (maxX - minX) + padX * 2);
    const sh = Math.min(nh - sy, (maxY - minY) + padY * 2);

    const maxDim = 768;
    const sc = Math.min(1, maxDim / Math.max(sw, sh));
    const out = document.createElement('canvas');
    out.width = Math.max(64, Math.round(sw * sc));
    out.height = Math.max(64, Math.round(sh * sc));
    out.getContext('2d').drawImage(sourceImg, sx, sy, sw, sh, 0, 0, out.width, out.height);
    return out;
  }

  function open(img) {
    sourceImg = img;
    points = [];
    drawing = false;
    activePointerId = null;
    const nw = img.naturalWidth || img.width || 512;
    const nh = img.naturalHeight || img.height || 512;
    const fit = Math.min(CANVAS_SIZE / nw, CANVAS_SIZE / nh);
    const w = nw * fit;
    const h = nh * fit;
    drawRect = { x: (CANVAS_SIZE - w) * 0.5, y: (CANVAS_SIZE - h) * 0.5, w, h };
    overlay.hidden = false;
    render();
  }

  function close() {
    drawing = false;
    activePointerId = null;
    points = [];
    sourceImg = null;
    overlay.hidden = true;
  }

  canvas.addEventListener('pointerdown', e => {
    if (!sourceImg) return;
    e.preventDefault();
    drawing = true;
    activePointerId = e.pointerId;
    canvas.setPointerCapture?.(e.pointerId);
    points = [getCanvasPoint(e)];
    render();
  });

  canvas.addEventListener('pointermove', e => {
    if (!drawing || e.pointerId !== activePointerId) return;
    e.preventDefault();
    const pt = getCanvasPoint(e);
    const prev = points[points.length - 1];
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 6) {
      points.push(pt);
      render();
    }
  });

  function finishStroke(e) {
    if (!drawing || e.pointerId !== activePointerId) return;
    drawing = false;
    activePointerId = null;
    if (!hasValidLasso()) points = [];
    render();
  }

  canvas.addEventListener('pointerup', finishStroke);
  canvas.addEventListener('pointercancel', finishStroke);

  resetBtn?.addEventListener('click', () => {
    ghostAudio.unlock();
    ghostAudio.ui();
    points = [];
    drawing = false;
    render();
  });
  cancelBtn?.addEventListener('click', () => {
    ghostAudio.unlock();
    ghostAudio.ui();
    close();
  });
  confirmBtn?.addEventListener('click', () => {
    const cropped = buildResult();
    close();
    if (cropped) onConfirm(cropped);
  });

  return { open, close, isOpen };
}

// Custom Joker photo upload (file picker, drag & drop, and clipboard paste)
const photoInput = $('ghost-photo-input');
const uploadBtn = $('ghost-upload-btn');
const clearPhotoBtn = $('ghost-clear-photo-btn');
const photoGroup = uploadBtn?.closest('.ghost-photo-group');
const toastEl = $('ghost-toast');
let toastTimer = null;
let activePhotoUrl = null;

function showToast(text) {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toastEl.hidden = true; }, 2200);
}

const cropper = createPhotoLassoCropper({
  overlay: $('ghost-crop-overlay'),
  canvas: $('ghost-crop-canvas'),
  cue: $('ghost-crop-cue'),
  cancelBtn: $('ghost-crop-cancel'),
  resetBtn: $('ghost-crop-reset'),
  confirmBtn: $('ghost-crop-confirm'),
  onConfirm(croppedCanvas) {
    stage.setJokerImage(croppedCanvas);
    photoGroup?.classList.add('has-custom');
    if (clearPhotoBtn) clearPhotoBtn.hidden = false;
    start();
    ghostAudio.unlock();
    ghostAudio.ui();
    showToast(t('🃏 已换上自定义鬼牌', '🃏 Custom Joker set!', '🃏 ジョーカーを変更！', '🃏 커스텀 조커 적용!'));
  },
});

function applyCustomJokerFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.onload = () => {
    if (activePhotoUrl) URL.revokeObjectURL(activePhotoUrl);
    activePhotoUrl = url;
    cropper.open(img);
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}

uploadBtn?.addEventListener('click', () => photoInput?.click());
photoInput?.addEventListener('change', e => {
  const file = e.target.files?.[0];
  if (file) applyCustomJokerFile(file);
  photoInput.value = '';
});
clearPhotoBtn?.addEventListener('click', e => {
  e.stopPropagation();
  if (activePhotoUrl) {
    URL.revokeObjectURL(activePhotoUrl);
    activePhotoUrl = null;
  }
  stage.setJokerImage(null);
  photoGroup?.classList.remove('has-custom');
  clearPhotoBtn.hidden = true;
  ghostAudio.unlock();
  ghostAudio.ui();
  showToast(t('🃏 已恢复默认鬼牌', '🃏 Default Joker restored', '🃏 元のジョーカーに戻した', '🃏 기본 조커로 복원'));
});

window.addEventListener('dragover', e => e.preventDefault());
window.addEventListener('drop', e => {
  e.preventDefault();
  const file = e.dataTransfer?.files?.[0];
  if (file) applyCustomJokerFile(file);
});
window.addEventListener('paste', e => {
  const items = e.clipboardData?.items;
  if (!items) return;
  for (const item of items) {
    if (item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) { applyCustomJokerFile(file); break; }
    }
  }
});

document.addEventListener('contextmenu',event => event.preventDefault());
document.addEventListener('visibilitychange',() => { if (document.hidden) pause(); });
shell.markReady();
