import {
  advance,
  newRound,
  peckOnce,
  setCustomPhotoActive,
} from './rules.mjs';
import { createWoodpeckerStage } from './stage.mjs';
import { sfx } from '../../shared/3d/sfx.js';
import { createGameShell } from '../../shared/3d/game-shell.js';

const root = document.querySelector('.woodpecker-game');
const board = document.querySelector('#woodpecker-board');

const uploadInput = document.querySelector('#woodpecker-photo-input');
const uploadBtn = document.querySelector('#woodpecker-upload-btn');
const clearPhotoBtn = document.querySelector('#woodpecker-clear-photo-btn');

const comboShareBtn = document.querySelector('#woodpecker-combo-share-btn');
const xShareBtn = document.querySelector('#game-share-btn');
const pasteCue = document.querySelector('#woodpecker-paste-cue');
const settledOnlyButtons = [...document.querySelectorAll('.is-settled-only')];
const resumeButton = document.querySelector('#game-resume-btn');

// Freehand lasso / circle cropper elements
const cropOverlay = document.querySelector('#woodpecker-crop-overlay');
const cropCanvas = document.querySelector('#woodpecker-crop-canvas');
const cropCue = document.querySelector('#woodpecker-crop-cue');
const cropCancelBtn = document.querySelector('#woodpecker-crop-cancel');
const cropResetBtn = document.querySelector('#woodpecker-crop-reset');
const cropConfirmBtn = document.querySelector('#woodpecker-crop-confirm');

const isCoverMode = new URLSearchParams(window.location.search).has('cover');
const translate = window.siteLanguage?.text
  ? (zh, en) => window.siteLanguage.text(zh, en)
  : (zh) => zh;

function isEnglish() {
  return window.siteLanguage?.get?.() === 'en';
}

/**
 * Zero-asset procedural Web Audio wood-pecking & cartoon bug SFX.
 */
function createWoodpeckerAudio() {
  let ctx = null;

  function ensureCtx() {
    if (sfx.isMuted()) return null;
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function playPeck(progress = 0) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    const baseFreq = 285 + progress * 175 + (Math.random() - 0.5) * 35;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(baseFreq * 1.48, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq, now + 0.045);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.085);

    const snap = c.createOscillator();
    const snapGain = c.createGain();
    snap.type = 'sine';
    snap.frequency.setValueAtTime(baseFreq * 3.1, now);
    snap.frequency.exponentialRampToValueAtTime(baseFreq * 1.8, now + 0.028);
    snapGain.gain.setValueAtTime(0.09, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    snap.connect(snapGain);
    snapGain.connect(c.destination);
    snap.start(now);
    snap.stop(now + 0.04);
  }

  function playPopExtract() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.25);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.26, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.29);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  function playBugSqueak() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.07);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.15);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  function playUploadConfirm() {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime;
    const notes = [523.25, 659.25, 783.99];
    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.12, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(g);
      g.connect(c.destination);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  return {
    playPeck,
    playPopExtract,
    playBugSqueak,
    playUploadConfirm,
  };
}

/**
 * Interactive freehand lasso / circle photo cropper:
 * - User draws a freehand loop on their uploaded image to circle the part they want
 * - Produces a crisp transparent die-cut sticker cutout (white rim + ink outline)
 * - Or returns the full image if confirmed without circling
 */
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
    return !overlay.hidden;
  }

  function hasValidLasso() {
    if (points.length < 6) return false;
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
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
    ctx.fillStyle = '#16202e';
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    if (!sourceImg) return;
    ctx.drawImage(sourceImg, drawRect.x, drawRect.y, drawRect.w, drawRect.h);

    const valid = hasValidLasso();
    if (cue) {
      cue.hidden = drawing || points.length > 0;
    }

    if (points.length < 2) return;

    // Dim outside the circled region once a loop is formed
    if (!drawing && valid) {
      ctx.save();
      ctx.fillStyle = 'rgba(22, 32, 46, 0.62)';
      ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

      ctx.save();
      traceSmoothPath(ctx, points, true);
      ctx.clip();
      ctx.drawImage(sourceImg, drawRect.x, drawRect.y, drawRect.w, drawRect.h);
      ctx.restore();
      ctx.restore();
    }

    // Draw bold tactile lasso outline
    ctx.save();
    traceSmoothPath(ctx, points, !drawing && valid);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    ctx.strokeStyle = '#16202e';
    ctx.lineWidth = 10;
    ctx.stroke();

    ctx.strokeStyle = '#ffd166';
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

    if (!hasValidLasso()) {
      // No circle drawn -> return clean full image
      const maxDim = 768;
      const nw = sourceImg.naturalWidth || sourceImg.width || 512;
      const nh = sourceImg.naturalHeight || sourceImg.height || 512;
      const sc = Math.min(1, maxDim / Math.max(nw, nh));
      const out = document.createElement('canvas');
      out.width = Math.max(64, Math.round(nw * sc));
      out.height = Math.max(64, Math.round(nh * sc));
      out.getContext('2d').drawImage(sourceImg, 0, 0, out.width, out.height);
      return { canvas: out, isCutout: false };
    }

    // Convert lasso points into source image pixel coordinates
    const nw = sourceImg.naturalWidth || sourceImg.width;
    const nh = sourceImg.naturalHeight || sourceImg.height;
    const srcPts = points.map((p) => ({
      x: ((p.x - drawRect.x) / drawRect.w) * nw,
      y: ((p.y - drawRect.y) / drawRect.h) * nh,
    }));

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const p of srcPts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const boxW = Math.max(16, maxX - minX);
    const boxH = Math.max(16, maxY - minY);
    const pad = Math.max(12, Math.max(boxW, boxH) * 0.08);
    const totalW = boxW + pad * 2;
    const totalH = boxH + pad * 2;

    const maxDim = 768;
    const scale = Math.min(1, maxDim / Math.max(totalW, totalH));
    const outW = Math.max(64, Math.round(totalW * scale));
    const outH = Math.max(64, Math.round(totalH * scale));

    const out = document.createElement('canvas');
    out.width = outW;
    out.height = outH;
    const octx = out.getContext('2d');

    const localPts = srcPts.map((p) => ({
      x: (p.x - minX + pad) * scale,
      y: (p.y - minY + pad) * scale,
    }));

    const rimWidth = Math.max(10, Math.round(Math.min(outW, outH) * 0.055));
    const inkWidth = Math.max(4, Math.round(Math.min(outW, outH) * 0.018));

    // 1. Dark outer contour + crisp white die-cut sticker rim
    octx.save();
    octx.lineJoin = 'round';
    octx.lineCap = 'round';
    traceSmoothPath(octx, localPts, true);
    octx.strokeStyle = '#16202e';
    octx.lineWidth = rimWidth + inkWidth * 2;
    octx.stroke();

    octx.strokeStyle = '#fffdf8';
    octx.lineWidth = rimWidth;
    octx.stroke();
    octx.fillStyle = '#fffdf8';
    octx.fill();
    octx.restore();

    // 2. Clipped photo inside the user's freehand circled region
    octx.save();
    traceSmoothPath(octx, localPts, true);
    octx.clip();
    octx.drawImage(
      sourceImg,
      (-minX + pad) * scale,
      (-minY + pad) * scale,
      nw * scale,
      nh * scale
    );
    octx.restore();

    return { canvas: out, isCutout: true };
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
    drawRect = {
      x: (CANVAS_SIZE - w) * 0.5,
      y: (CANVAS_SIZE - h) * 0.5,
      w,
      h,
    };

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

  canvas.addEventListener('pointerdown', (e) => {
    if (!sourceImg) return;
    e.preventDefault();
    drawing = true;
    activePointerId = e.pointerId;
    canvas.setPointerCapture?.(e.pointerId);
    points = [getCanvasPoint(e)];
    render();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drawing || e.pointerId !== activePointerId) return;
    e.preventDefault();
    const pt = getCanvasPoint(e);
    const prev = points[points.length - 1];
    const dist = Math.hypot(pt.x - prev.x, pt.y - prev.y);
    if (dist >= 6) {
      points.push(pt);
      render();
    }
  });

  function finishStroke(e) {
    if (!drawing || e.pointerId !== activePointerId) return;
    drawing = false;
    activePointerId = null;
    if (!hasValidLasso()) {
      points = [];
    }
    render();
  }

  canvas.addEventListener('pointerup', finishStroke);
  canvas.addEventListener('pointercancel', finishStroke);

  resetBtn?.addEventListener('click', () => {
    sfx.unlock();
    sfx.play('tap');
    points = [];
    drawing = false;
    render();
  });

  cancelBtn?.addEventListener('click', () => {
    sfx.unlock();
    sfx.play('tap');
    close();
  });

  confirmBtn?.addEventListener('click', () => {
    const result = buildResult();
    close();
    if (result) onConfirm(result);
  });

  return { open, close, isOpen };
}

const audio = createWoodpeckerAudio();
const renderer = createWoodpeckerStage(board, { coverMode: isCoverMode });

let round = newRound();
let comboShareResetTimer = null;
let xShareResetTimer = null;
let pasteCueTimer = null;

function isMacLike() {
  return /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent || '');
}

function isTouchDevice() {
  return (navigator.maxTouchPoints || 0) > 0 && window.matchMedia?.('(pointer: coarse)').matches;
}

function showPasteCue(text) {
  if (!pasteCue) return;
  pasteCue.textContent = text;
  pasteCue.hidden = false;
  clearTimeout(pasteCueTimer);
  pasteCueTimer = setTimeout(() => {
    pasteCue.hidden = true;
  }, 2600);
}

function shareUrl() {
  const { protocol, hostname, href } = window.location;
  if (protocol === 'http:' && (hostname === '127.0.0.1' || hostname === 'localhost')) {
    return href;
  }
  return new URL('./', window.location.href).href;
}

function buildShareCaption() {
  return translate(
    '看看我啄出了什么！🪵🐦🐛',
    'Look what I pecked out! 🪵🐦🐛'
  );
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    area.style.pointerEvents = 'none';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  } catch {
    return false;
  }
}

async function copyImageBlob(blob) {
  if (!blob || !navigator.clipboard?.write || typeof window.ClipboardItem !== 'function') {
    return false;
  }
  try {
    await navigator.clipboard.write([
      new window.ClipboardItem({ 'image/png': blob }),
    ]);
    return true;
  } catch {
    return false;
  }
}

function canvasToBlob(canvas) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function captureCurrentSnapshot() {
  const canvas = renderer.captureShareCanvas({ isEn: isEnglish() });
  const blob = await canvasToBlob(canvas);
  const file = blob ? new File([blob], 'woodpecker-catch.png', { type: 'image/png' }) : null;
  return { blob, file };
}

function flashButtonCheck(btn, timerSetter, prevTimer) {
  if (!btn) return;
  btn.setAttribute('data-copied', 'true');
  clearTimeout(prevTimer);
  timerSetter(setTimeout(() => {
    btn.removeAttribute('data-copied');
  }, 1600));
}

/**
 * One-click auto-screenshot share:
 * - Mobile / Safari (Web Share Level 2): directly attaches screenshot PNG + caption + URL into the share sheet / post!
 * - Desktop: copies screenshot PNG straight to clipboard (for instant Ctrl/Cmd+V paste into any post) + downloads PNG!
 */
async function executeOneClickPhotoShare() {
  const snapshot = await captureCurrentSnapshot();
  if (!snapshot) return 'failed';
  const caption = buildShareCaption();
  const url = shareUrl();
  const fullText = `${caption}\n${url}`;

  if (
    snapshot.file
    && typeof navigator.share === 'function'
    && typeof navigator.canShare === 'function'
  ) {
    try {
      if (navigator.canShare({ files: [snapshot.file] })) {
        await navigator.share({
          files: [snapshot.file],
          title: translate('啄啄乐 · 摸鱼 TIME', 'Peck Peck · Break Time'),
          text: fullText,
        });
        flashButtonCheck(comboShareBtn, (id) => { comboShareResetTimer = id; }, comboShareResetTimer);
        return 'shared';
      }
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }

  const imageCopied = await copyImageBlob(snapshot.blob);
  if (!imageCopied) {
    await copyText(fullText);
  }
  if (snapshot.blob) {
    downloadBlob(snapshot.blob, 'woodpecker-catch.png');
  }

  if (imageCopied) {
    showPasteCue(isMacLike() ? '📋 ⌘V' : '📋 Ctrl+V');
  }
  flashButtonCheck(comboShareBtn, (id) => { comboShareResetTimer = id; }, comboShareResetTimer);
  return 'downloaded';
}

/**
 * Share to X: always jumps straight to the X composer (X app via universal link on mobile),
 * never the generic OS share sheet. Runs synchronously inside the tap gesture so mobile
 * browsers don't block the popup; the screenshot PNG is copied to the clipboard in parallel
 * (ClipboardItem accepts a Promise<Blob>) so it can be pasted into the post.
 */
/**
 * Mobile (touch + Web Share Level 2 files): open the native share sheet so the screenshot is
 * attached as a real image to the X post (user picks X in the sheet). Desktop: jump to X directly.
 */
async function shareXViaNativeSheet() {
  const snapshot = await captureCurrentSnapshot();
  const fullText = `${buildShareCaption()}\n${shareUrl()}`;
  try {
    if (snapshot?.file && navigator.canShare({ files: [snapshot.file] })) {
      await navigator.share({
        files: [snapshot.file],
        title: translate('啄啄乐 · 摸鱼 TIME', 'Peck Peck · Break Time'),
        text: fullText,
      });
      flashButtonCheck(xShareBtn, (id) => { xShareResetTimer = id; }, xShareResetTimer);
      return true;
    }
  } catch (err) {
    if (err?.name === 'AbortError') return true;
  }
  return false;
}

function canNativeShareFiles() {
  return isTouchDevice()
    && typeof navigator.share === 'function'
    && typeof navigator.canShare === 'function';
}

function executeXShareWithScreenshot() {
  if (canNativeShareFiles()) {
    shareXViaNativeSheet().then((handled) => {
      if (!handled) jumpToXComposer();
    });
    return;
  }
  jumpToXComposer();
}

function jumpToXComposer() {
  const caption = buildShareCaption();
  const url = shareUrl();
  const intentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(caption)}&url=${encodeURIComponent(url)}`;

  let canvas = null;
  try {
    canvas = renderer.captureShareCanvas({ isEn: isEnglish() });
  } catch {
    canvas = null;
  }
  const blobPromise = canvas ? canvasToBlob(canvas) : Promise.resolve(null);

  let clipboardPromise = Promise.resolve(false);
  if (canvas && navigator.clipboard?.write && typeof window.ClipboardItem === 'function') {
    try {
      clipboardPromise = navigator.clipboard
        .write([new window.ClipboardItem({ 'image/png': blobPromise })])
        .then(() => true, () => false);
    } catch {
      clipboardPromise = Promise.resolve(false);
    }
  }

  const touch = isTouchDevice();
  const win = window.open(intentUrl, '_blank', 'noopener,noreferrer');
  if (!win && touch) {
    window.location.href = intentUrl;
  }

  clipboardPromise.then(async (copied) => {
    if (copied) {
      showPasteCue(touch ? '📋' : (isMacLike() ? '📋 ⌘V' : '📋 Ctrl+V'));
    } else if (!touch) {
      const blob = await blobPromise;
      if (blob) downloadBlob(blob, 'woodpecker-catch.png');
    }
  });

  flashButtonCheck(xShareBtn, (id) => { xShareResetTimer = id; }, xShareResetTimer);
}

function syncUI() {
  root.dataset.state = round.state;
  root.dataset.customPhoto = String(round.hasCustomPhoto);

  const isSettled = round.state === 'settled';
  for (const el of settledOnlyButtons) {
    el.hidden = !isSettled;
  }

  if (clearPhotoBtn) clearPhotoBtn.hidden = !round.hasCustomPhoto;
}

function performSinglePeck() {
  if (shell.getPhase() !== 'playing' || cropper.isOpen()) return;
  sfx.unlock();

  if (round.state === 'holding') {
    renderer.triggerProudSqueak();
    audio.playBugSqueak();
    return;
  }

  if (round.state !== 'pecking') return;

  const ev = peckOnce(round);
  if (!ev.pecked) return;

  if (ev.extracted) {
    renderer.triggerPeck(true, () => {
      audio.playPopExtract();
    });
  } else {
    renderer.triggerPeck(false, () => {
      audio.playPeck(ev.progress);
    });
  }
  syncUI();
}

function enterFrozenSettlement() {
  shell.setPhase('over');
  syncUI();
}

function startFreshRound() {
  const keepCustom = round.hasCustomPhoto;
  round = newRound({ hasCustomPhoto: keepCustom });
  comboShareBtn?.removeAttribute('data-copied');
  xShareBtn?.removeAttribute('data-copied');
  if (pasteCue) pasteCue.hidden = true;
  renderer.resetAnimationState();
  renderer.syncRound(round);
  shell.setPhase('playing');
  syncUI();
}

const shell = createGameShell({
  root,
  resultOverlay: null,
  shareButton: null, // Handled directly so auto-screenshot clipboard image is never overwritten
  sfx,
  autoStart: true,
  onStart() {
    shell.setPhase('playing');
    renderer.syncRound(round);
    syncUI();
  },
  onPause() {
    if (shell.getPhase() !== 'playing' || cropper.isOpen()) return;
    shell.setPhase('paused');
    resumeButton?.focus();
  },
  onResume() {
    if (shell.getPhase() !== 'paused') return;
    shell.setPhase('playing');
    syncUI();
  },
  onRestart() {
    startFreshRound();
  },
});

const cropper = createPhotoLassoCropper({
  overlay: cropOverlay,
  canvas: cropCanvas,
  cue: cropCue,
  cancelBtn: cropCancelBtn,
  resetBtn: cropResetBtn,
  confirmBtn: cropConfirmBtn,
  onConfirm({ canvas, isCutout }) {
    renderer.setCustomPhoto(canvas, { isCutout });
    setCustomPhotoActive(round, true);
    sfx.unlock();
    audio.playUploadConfirm();
    // Auto-restart a fresh round immediately after confirming uploaded photo!
    startFreshRound();
  },
});

function loadUploadedImageFile(file) {
  if (!file || !file.type.startsWith('image/')) return;
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      cropper.open(img);
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

uploadBtn?.addEventListener('click', () => {
  uploadInput?.click();
});

uploadInput?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) loadUploadedImageFile(file);
  e.target.value = '';
});

clearPhotoBtn?.addEventListener('click', () => {
  renderer.setCustomPhoto(null);
  setCustomPhotoActive(round, false);
  sfx.unlock();
  sfx.play('tap');
  syncUI();
});

// Drag & drop photo anywhere onto the game
root.addEventListener('dragover', (e) => {
  e.preventDefault();
});
root.addEventListener('drop', (e) => {
  e.preventDefault();
  const file = e.dataTransfer?.files?.[0];
  if (file) loadUploadedImageFile(file);
});

comboShareBtn?.addEventListener('click', async () => {
  sfx.unlock();
  sfx.play('tap');
  await executeOneClickPhotoShare();
});

xShareBtn?.addEventListener('click', () => {
  executeXShareWithScreenshot();
  sfx.unlock();
  sfx.play('tap');
});

// Tap-only pointer input on the 3D stage (every tap = 1 peck, no hold auto-repeat!)
board.addEventListener('pointerdown', (e) => {
  if (shell.getPhase() !== 'playing' || cropper.isOpen()) return;
  if (e.button !== 0 && e.pointerType === 'mouse') return;
  if (e.target.closest('button, a, input, label')) return;

  e.preventDefault();
  performSinglePeck();
});

board.addEventListener('contextmenu', (e) => {
  e.preventDefault();
});

// Keyboard tap-only support (e.repeat ignored so holding Space doesn't auto-peck)
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (cropper.isOpen()) {
      cropper.close();
      return;
    }
    if (shell.getPhase() === 'playing') {
      shell.setPhase('paused');
    } else if (shell.getPhase() === 'paused') {
      shell.setPhase('playing');
    }
    return;
  }
  if (shell.getPhase() !== 'playing' || cropper.isOpen()) return;
  if (e.code !== 'Space' && e.code !== 'Enter') return;
  if (document.activeElement?.closest('button, a, input')) return;
  e.preventDefault();
  if (e.repeat) return;

  performSinglePeck();
});

// Main simulation tick hooked into Three.js stage loop
renderer.stage.onUpdate((dt) => {
  if (isCoverMode || shell.getPhase() !== 'playing' || cropper.isOpen()) return;
  const ev = advance(round, dt);
  if (ev.enteredHolding) {
    syncUI();
  }
  if (ev.enteredSettled) {
    enterFrozenSettlement();
  }
});

if (isCoverMode) {
  root.dataset.cover = 'true';
  shell.setPhase('playing');
} else {
  renderer.syncRound(round);
  syncUI();
  shell.markReady();
}

if (window.siteLanguage?.onChange) {
  window.siteLanguage.onChange(() => {
    syncUI();
  });
}
