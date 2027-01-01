/**
 * shared/3d/game-shell.js
 * Reusable fullscreen Zounoashi-style arcade shell controller for 摸鱼 TIME.
 *
 * Lifecycle phases (reflected as data-phase on root element):
 *   - "loading" : Initial splash screen with loading indicator while 3D/assets boot
 *   - "ready"   : Splash screen ready state with primary Start button (tap to play)
 *   - "playing" : 100vw x 100dvh immersive stage, zero exit button, minimal floating HUD
 *   - "paused"  : Compact pause modal (Resume / Replay icon / Home icon)
 *   - "over"    : Minimal result card (score + compact leaderboard + Replay / X Share icon / Home icon)
 */

const MIN_SPLASH_MS = 380;

function t(zh, en, ja, ko) {
  if (typeof window !== 'undefined' && window.siteLanguage?.text) {
    return window.siteLanguage.text(zh, en, ja, ko);
  }
  return zh;
}

/**
 * Copy text to clipboard with graceful fallback for older/non-HTTPS contexts.
 */
async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback.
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

/**
 * One-click X / social share helper:
 * Opens X (Twitter) intent composer when shareMode === 'x' (and also copies to clipboard),
 * or uses Web Share API with clipboard fallback otherwise.
 */
export async function shareGameResult({
  title,
  text,
  url = window.location.href,
  mode = 'x',
}) {
  const payload = `${text}\n${url}`.trim();

  if (mode === 'x') {
    const intentUrl = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
    const popup = window.open(intentUrl, '_blank', 'noopener,noreferrer');
    const copied = await copyText(payload);
    if (popup) return 'shared';
    return copied ? 'copied' : 'failed';
  }

  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError') return 'cancelled';
    }
  }
  const copied = await copyText(payload);
  return copied ? 'copied' : 'failed';
}

/**
 * Bind standard fullscreen shell behaviors (phase switching, splash reveal, share feedback, mute).
 */
export function createGameShell({
  root = document.querySelector('.moyu-game'),
  splash = document.querySelector('#game-splash'),
  loadingEl = document.querySelector('#game-loading'),
  startButton = document.querySelector('#game-start'),
  pauseOverlay = document.querySelector('#game-pause-overlay'),
  resultOverlay = document.querySelector('#game-result-overlay'),
  pauseButton = document.querySelector('#game-pause-btn'),
  resumeButton = document.querySelector('#game-resume-btn'),
  pauseRestartButton = document.querySelector('#game-pause-restart-btn'),
  retryButton = document.querySelector('#game-retry-btn'),
  shareButton = document.querySelector('#game-share-btn'),
  muteButton = document.querySelector('#game-mute-btn'),
  sfx = null,
  autoStart = false,
  onStart = () => {},
  onPause = () => {},
  onResume = () => {},
  onRestart = () => {},
  shareResult = shareGameResult,
  getSharePayload = () => ({
    title: document.title,
    text: document.title,
    url: window.location.href,
    mode: 'x',
  }),
} = {}) {
  const mountedAt = performance.now();
  let phase = 'loading';
  let shareResetTimer = null;

  function setPhase(next) {
    phase = next;
    if (root) root.dataset.phase = next;
    if (splash) splash.hidden = next !== 'loading' && next !== 'ready';
    if (loadingEl) loadingEl.hidden = next !== 'loading';
    if (startButton) startButton.hidden = next !== 'ready';
    if (pauseOverlay) pauseOverlay.hidden = next !== 'paused';
    if (resultOverlay) resultOverlay.hidden = next !== 'over';
    if (pauseButton) pauseButton.hidden = next !== 'playing';
  }

  function markReady() {
    const elapsed = performance.now() - mountedAt;
    const wait = Math.max(0, MIN_SPLASH_MS - elapsed);
    const finish = () => {
      if (phase !== 'loading') return;
      if (autoStart) {
        onStart({ auto: true });
      } else {
        setPhase('ready');
      }
    };
    if (wait > 0) setTimeout(finish, wait);
    else finish();
  }

  function resetShareLabel() {
    if (!shareButton) return;
    shareButton.removeAttribute('data-copied');
    const label = shareButton.querySelector('[data-share-label]');
    if (label) label.textContent = t('分享', 'Share', 'シェア', '공유');
  }

  async function handleShare() {
    if (!shareButton) return;
    if (sfx) {
      sfx.unlock();
      sfx.play('tap');
    }
    const payload = getSharePayload();
    const mode = shareButton.dataset.shareMode || payload.mode || 'x';
    const outcome = await shareResult({ ...payload, mode });
    if (outcome === 'copied' || outcome === 'shared') {
      const label = shareButton.querySelector('[data-share-label]');
      if (label) {
        label.textContent = outcome === 'copied'
          ? t('已复制', 'Copied!', 'コピー済', '복사됨')
          : t('已分享', 'Shared!', 'シェア済', '공유됨');
      }
      shareButton.setAttribute('data-copied', 'true');
      clearTimeout(shareResetTimer);
      shareResetTimer = setTimeout(resetShareLabel, 1500);
    }
  }

  function syncMuteUI() {
    if (!muteButton || !sfx) return;
    const muted = sfx.isMuted();
    muteButton.textContent = muted ? '🔇' : '🔊';
    muteButton.setAttribute('aria-pressed', String(muted));
  }

  // Wire buttons
  startButton?.addEventListener('click', () => onStart());
  pauseButton?.addEventListener('click', () => onPause());
  resumeButton?.addEventListener('click', () => onResume());
  pauseRestartButton?.addEventListener('click', () => onRestart());
  retryButton?.addEventListener('click', () => onRestart());
  shareButton?.addEventListener('click', handleShare);

  if (muteButton && sfx) {
    syncMuteUI();
    muteButton.addEventListener('click', () => {
      const muted = !sfx.isMuted();
      sfx.setMuted(muted);
      syncMuteUI();
      if (!muted) {
        sfx.unlock();
        sfx.play('tap');
      }
    });
  }

  if (window.siteLanguage?.onChange) {
    window.siteLanguage.onChange(() => {
      if (!shareButton?.hasAttribute('data-copied')) resetShareLabel();
    });
  }

  setPhase('loading');

  return {
    getPhase: () => phase,
    setPhase,
    markReady,
    resetShareLabel,
  };
}
