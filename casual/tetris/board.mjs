/**
 * casual/tetris/board.mjs
 * Crisp retro pixel / handheld LCD canvas renderer for Block & Run! (块跑).
 */
import { COLS, FLOOR_SINK_WARN, getPieceCells, MIN_SAFE_ROW, ROWS, RUNNER_H, RUNNER_W } from './rules.mjs';

const PALETTE = {
  I: { base: '#2ed9eb', hi: '#a6fbff', mid: '#1fb6c9', lo: '#0f6a7d', motif: 'bar' },
  O: { base: '#ffd23f', hi: '#fff4ad', mid: '#e8ae1e', lo: '#9c6709', motif: 'stud' },
  T: { base: '#b15eff', hi: '#e3bfff', mid: '#8f3be3', lo: '#541b94', motif: 'gem' },
  S: { base: '#3ee076', hi: '#adffc8', mid: '#25b858', lo: '#126e32', motif: 'diag' },
  Z: { base: '#ff4961', hi: '#ffa6b2', mid: '#d92b43', lo: '#8c1224', motif: 'diag' },
  L: { base: '#ff8e36', hi: '#ffc999', mid: '#de6b18', lo: '#8f3b09', motif: 'rivet' },
  J: { base: '#4682ff', hi: '#a8c6ff', mid: '#2a62db', lo: '#14388a', motif: 'rivet' },
};

export function boardRenderer(container) {
  const canvas = document.createElement('canvas');
  canvas.className = 'tetris-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  container.appendChild(canvas);
  const ctx = canvas.getContext('2d', { alpha: false });

  let width = 0;
  let height = 0;
  let dpr = 1;
  let cell = 24;
  let boardX = 0;
  let boardY = 0;
  let boardW = 0;
  let boardH = 0;

  let shakeMag = 0;
  let shakeTime = 0;
  let flashAlpha = 0;
  let deathAnim = null;
  const particles = [];
  const popups = [];

  function resize() {
    const rect = container.getBoundingClientRect();
    width = Math.max(240, Math.floor(rect.width));
    height = Math.max(320, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;

    // Reserve breathing room for top HUD and bottom mobile controls when narrow
    const isCompact = width < 680 || height < 640;
    const padTop = isCompact ? 68 : 74;
    const padBottom = isCompact ? 116 : 36;
    const padSide = 22;

    const availW = Math.max(160, width - padSide * 2);
    const availH = Math.max(240, height - padTop - padBottom);
    cell = Math.max(14, Math.floor(Math.min(availW / COLS, availH / ROWS)));
    boardW = cell * COLS;
    boardH = cell * ROWS;
    boardX = Math.floor((width - boardW) / 2);
    boardY = Math.floor(padTop + (availH - boardH) / 2);
  }

  resize();
  const observer = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(resize)
    : null;
  observer?.observe(container);
  window.addEventListener('resize', resize);

  function addParticles(gx, gy, color, count = 8, speed = 3.2) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.35 + Math.random() * 0.85) * speed;
      particles.push({
        x: gx,
        y: gy,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag - 1.2,
        life: 0.32 + Math.random() * 0.28,
        maxLife: 0.6,
        size: 2 + Math.floor(Math.random() * 3),
        color,
      });
    }
  }

  function addPopup(gx, gy, text, color = '#ffe566') {
    popups.push({
      x: gx,
      y: gy,
      text,
      color,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  function triggerShake(mag = 6, dur = 0.16) {
    shakeMag = Math.max(shakeMag, mag);
    shakeTime = Math.max(shakeTime, dur);
  }

  function handleEvents(events) {
    if (!events || events.length === 0) return;
    for (const ev of events) {
      if (ev.type === 'jump') {
        addParticles(ev.x, ev.y, '#c8d6e5', 5, 2.2);
      } else if (ev.type === 'wallJump') {
        addParticles(ev.x, ev.y, '#8ef5ff', 7, 2.8);
      } else if (ev.type === 'land') {
        const pal = PALETTE[ev.pieceType] || PALETTE.I;
        if (ev.hard) {
          triggerShake(7, 0.2);
          flashAlpha = 0.14;
        } else {
          triggerShake(2.2, 0.08);
        }
        for (const c of ev.cells) {
          addParticles(c.x + 0.5, c.y + 0.95, ev.hard ? pal.hi : '#9aa8bd', ev.hard ? 4 : 2, ev.hard ? 3.5 : 1.8);
        }
      } else if (ev.type === 'closeCall') {
        triggerShake(3.5, 0.1);
        addParticles(ev.x, ev.y, '#ffdf5c', 12, 4.2);
        addPopup(ev.x, ev.y - 0.3, `+${ev.points}`, '#ffe866');
      } else if (ev.type === 'star') {
        addParticles(ev.x, ev.y, '#ffd94a', 14, 4.4);
        addParticles(ev.x, ev.y, '#ffffff', 6, 3.0);
        addPopup(ev.x, ev.y - 0.35, `+${ev.points} ★`, '#fff07c');
      } else if (ev.type === 'lineClearDone') {
        triggerShake(5, 0.18);
        flashAlpha = 0.2;
        for (const row of ev.rows) {
          for (let col = 0; col < COLS; col += 1) {
            addParticles(col + 0.5, row + 0.5, col % 2 === 0 ? '#ffffff' : '#5ef2ff', 3, 4.2);
          }
        }
        const midRow = ev.rows[0] ?? 10;
        addPopup(COLS / 2, midRow, `CLEAR +${ev.points}`, '#7df7ff');
      } else if (ev.type === 'brickBreak') {
        const pal = PALETTE[ev.pieceType] || PALETTE.I;
        triggerShake(3.0, 0.1);
        addParticles(ev.col + 0.5, ev.row + 0.5, pal.base, 8, 3.8);
        addParticles(ev.col + 0.5, ev.row + 0.5, pal.hi, 4, 3.0);
      } else if (ev.type === 'floorSinkWarn') {
        triggerShake(1.6, 0.08);
      } else if (ev.type === 'floorSink') {
        triggerShake(4.2, 0.16);
        flashAlpha = 0.12;
        for (let col = 0; col < COLS; col += 1) {
          addParticles(col + 0.5, ROWS - 0.15, col % 2 === 0 ? '#ffb347' : '#ff5268', 3, 2.8);
        }
      } else if (ev.type === 'die') {
        triggerShake(11, 0.34);
        flashAlpha = 0.42;
        addParticles(ev.x, ev.y, '#c8ed6b', 18, 5.2);
        addParticles(ev.x, ev.y, '#8cc63f', 12, 4.4);
        addParticles(ev.x, ev.y, '#25522c', 8, 3.6);
        addParticles(ev.x, ev.y, '#ffe566', 10, 4.0);
        deathAnim = {
          t: 0,
          x: ev.x,
          y: ev.y,
          pitX: ev.x,
          pitY: ev.y - 0.12,
          pitVx: ev.x < COLS / 2 ? 2.1 : -2.1,
          pitVy: -7.4,
          pitFloorY: Math.min(ROWS - 0.18, ev.y + 0.34),
        };
      }
    }
  }

  function resetEffects() {
    particles.length = 0;
    popups.length = 0;
    shakeMag = 0;
    shakeTime = 0;
    flashAlpha = 0;
    deathAnim = null;
  }

  function drawPixelBlock(px, py, size, type, alpha = 1, isFalling = false) {
    const pal = PALETTE[type] || PALETTE.I;
    const x = Math.round(px);
    const y = Math.round(py);
    const s = Math.round(size);
    const bevel = Math.max(2, Math.floor(s * 0.14));
    const inset = Math.max(4, Math.floor(s * 0.24));

    ctx.save();
    if (alpha < 1) ctx.globalAlpha = alpha;

    // Soft cast shadow onto the light playfield for crisp 3D depth
    ctx.fillStyle = 'rgba(42, 56, 38, 0.22)';
    ctx.fillRect(x + 2, y + 3, s, s);

    // Crisp outer pixel border
    ctx.fillStyle = isFalling ? '#243022' : '#2f3d2c';
    ctx.fillRect(x, y, s, s);

    // Main saturated tile body
    ctx.fillStyle = pal.base;
    ctx.fillRect(x + 1, y + 1, s - 2, s - 2);

    // Top & left bright 3D pixel bevel
    ctx.fillStyle = pal.hi;
    ctx.fillRect(x + 1, y + 1, s - 2, bevel);
    ctx.fillRect(x + 1, y + 1, bevel, s - 2);

    // Bottom & right deep 3D pixel bevel
    ctx.fillStyle = pal.lo;
    ctx.fillRect(x + 1, y + s - 1 - bevel, s - 2, bevel);
    ctx.fillRect(x + s - 1 - bevel, y + 1, bevel, s - 2);

    // Recessed inner face panel (classic GameBoy Color / deluxe arcade tile look)
    const innerSize = s - inset * 2;
    if (innerSize >= 6) {
      ctx.fillStyle = pal.mid;
      ctx.fillRect(x + inset, y + inset, innerSize, innerSize);
      // Inner top-left shadow & bottom-right catch-light for molded feel
      ctx.fillStyle = pal.lo;
      ctx.fillRect(x + inset, y + inset, innerSize, 1);
      ctx.fillRect(x + inset, y + inset, 1, innerSize);
      ctx.fillStyle = pal.hi;
      ctx.fillRect(x + inset, y + inset + innerSize - 1, innerSize, 1);
      ctx.fillRect(x + inset + innerSize - 1, y + inset, 1, innerSize);

      // Subtle distinct pixel motif per block family
      const midX = x + Math.floor(s / 2);
      const midY = y + Math.floor(s / 2);
      if (pal.motif === 'stud') {
        const st = Math.max(2, Math.floor(innerSize * 0.42));
        ctx.fillStyle = pal.base;
        ctx.fillRect(midX - Math.floor(st / 2), midY - Math.floor(st / 2), st, st);
        ctx.fillStyle = pal.hi;
        ctx.fillRect(midX - Math.floor(st / 2), midY - Math.floor(st / 2), Math.max(1, st - 1), 1);
      } else if (pal.motif === 'gem') {
        const g = Math.max(2, Math.floor(innerSize * 0.34));
        ctx.fillStyle = pal.hi;
        ctx.fillRect(midX - Math.floor(g / 2), midY - Math.floor(g / 2), g, g);
      } else if (pal.motif === 'bar') {
        ctx.fillStyle = pal.hi;
        ctx.fillRect(x + inset + 2, midY - 1, Math.max(2, innerSize - 4), 2);
      } else if (pal.motif === 'diag') {
        const dot = Math.max(2, Math.floor(innerSize * 0.25));
        ctx.fillStyle = pal.hi;
        ctx.fillRect(x + inset + 2, y + inset + 2, dot, dot);
        ctx.fillRect(x + inset + innerSize - 2 - dot, y + inset + innerSize - 2 - dot, dot, dot);
      } else if (pal.motif === 'rivet') {
        ctx.fillStyle = pal.hi;
        ctx.fillRect(x + inset + 2, y + inset + 2, 2, 2);
        ctx.fillRect(x + inset + innerSize - 4, y + inset + 2, 2, 2);
        ctx.fillRect(x + inset + 2, y + inset + innerSize - 4, 2, 2);
        ctx.fillRect(x + inset + innerSize - 4, y + inset + innerSize - 4, 2, 2);
      }
    }

    // Crisp corner specular pixel shine
    const shine = Math.max(2, Math.floor(s * 0.13));
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fillRect(x + bevel, y + bevel, shine, shine);

    ctx.restore();
  }

  function drawRunner(state, nowSec) {
    const r = state.runner;
    const cx = boardX + r.x * cell;
    const cy = boardY + r.y * cell;
    const rw = RUNNER_W * cell;
    const rh = RUNNER_H * cell;
    const p = Math.max(1.5, cell / 12); // pixel unit

    ctx.save();

    if (!state.alive && state.cause === 'squished') {
      // Squished pixel guacamole pancake with X_X eyes + popped brown pit + orbiting stars!
      const flatH = Math.max(6, Math.round(p * 3.4));
      const flatW = Math.round(rw * 1.56);
      const fx = Math.round(cx - flatW / 2);
      const fy = Math.round(cy + rh / 2 - flatH);

      // Dark green avocado skin rim
      ctx.fillStyle = '#25522c';
      ctx.fillRect(fx - 2, fy - 1, flatW + 4, flatH + 2);
      // Creamy avocado flesh splat
      ctx.fillStyle = '#c8ed6b';
      ctx.fillRect(fx, fy, flatW, flatH);
      // Popped-out brown avocado pit sitting on top of the splat
      const pitS = Math.max(4, Math.round(p * 2.6));
      ctx.fillStyle = '#5c2d11';
      ctx.fillRect(Math.round(cx - pitS / 2) - 1, fy - Math.round(pitS * 0.55) - 1, pitS + 2, pitS + 2);
      ctx.fillStyle = '#9e5324';
      ctx.fillRect(Math.round(cx - pitS / 2), fy - Math.round(pitS * 0.55), pitS, pitS);
      ctx.fillStyle = '#d48b55';
      ctx.fillRect(Math.round(cx - pitS / 2) + 1, fy - Math.round(pitS * 0.55) + 1, Math.max(1, Math.floor(pitS * 0.35)), Math.max(1, Math.floor(pitS * 0.35)));

      // X_X eyes
      ctx.fillStyle = '#1b2b18';
      const ey = fy + Math.max(2, Math.floor(flatH * 0.38));
      const es = Math.max(2, Math.round(p * 1.1));
      ctx.fillRect(Math.round(cx - flatW * 0.32), ey, es, es);
      ctx.fillRect(Math.round(cx + flatW * 0.22), ey, es, es);

      // Dizzy orbiting pixel stars
      for (let i = 0; i < 2; i += 1) {
        const a = nowSec * 6 + i * Math.PI;
        const sx = Math.round(cx + Math.cos(a) * rw * 0.65);
        const sy = Math.round(fy - p * 3.8 + Math.sin(a) * p * 1.2);
        ctx.fillStyle = '#ff9f1c';
        ctx.fillRect(sx - 2, sy - 2, 4, 4);
      }

      ctx.restore();
      return;
    }

    // Subtle idle bounce or run bob
    const isRunning = r.onGround && Math.abs(r.vx) > 0.35;
    const bob = isRunning
      ? Math.abs(Math.sin(r.runPhase)) * p * 1.15
      : (r.onGround ? Math.sin(nowSec * 5) * p * 0.45 : 0);

    const bx = Math.round(cx - rw / 2);
    const by = Math.round(cy - rh / 2 - bob);
    const bw = Math.round(rw);
    const bh = Math.round(rh);

    // Soft ground shadow
    if (r.onGround) {
      ctx.fillStyle = 'rgba(42, 58, 36, 0.22)';
      ctx.fillRect(bx + 2, Math.round(cy + rh / 2) - 2, bw - 4, 3);
    }

    // Tiny pixel legs (animated stride)
    const legH = Math.max(3, Math.round(bh * 0.2));
    const legW = Math.max(3, Math.round(bw * 0.24));
    const stride = isRunning ? Math.round(Math.sin(r.runPhase) * p * 1.4) : 0;
    const airTuck = !r.onGround ? -Math.round(p * 0.8) : 0;

    ctx.fillStyle = '#254a29';
    ctx.fillRect(bx + Math.round(bw * 0.18) + stride, by + bh - legH + airTuck, legW, legH);
    ctx.fillRect(bx + Math.round(bw * 0.58) - stride, by + bh - legH + airTuck, legW, legH);

    // Boxy square pixel Avocado block!
    const bodyH = bh - legH + 2;

    // Tiny brown stem + little green leaf on top
    const stemW = Math.max(2, Math.round(p * 1.4));
    const stemH = Math.max(2, Math.round(p * 1.5));
    ctx.fillStyle = '#6e3d18';
    ctx.fillRect(Math.round(cx - stemW / 2), by - stemH, stemW, stemH);
    ctx.fillStyle = '#52b848';
    ctx.fillRect(Math.round(cx + stemW / 2), by - stemH, Math.max(2, Math.round(p * 1.7)), Math.max(2, Math.round(p * 1.1)));

    // Single chunky square dark-green avocado skin outline
    ctx.fillStyle = '#23592d';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bodyH + 2);

    // Mid-green skin bevel
    ctx.fillStyle = '#449944';
    ctx.fillRect(bx, by, bw, bodyH);

    // Creamy butter-green avocado flesh square interior
    const rim = Math.max(2, Math.round(p * 1.35));
    ctx.fillStyle = '#d8f27c';
    ctx.fillRect(bx + rim, by + rim, Math.max(2, bw - rim * 2), Math.max(2, bodyH - rim * 2));

    // Bright pale-yellow inner core glow
    ctx.fillStyle = '#eefca9';
    ctx.fillRect(bx + rim + 1, by + rim + 1, Math.max(2, bw - rim * 2 - 2), Math.max(2, bodyH - rim * 2 - 2));

    // Chunky square-rounded chestnut avocado pit on the belly
    const pitW = Math.max(5, Math.round(bw * 0.42));
    const pitH = Math.max(5, Math.round(bodyH * 0.36));
    const pitX = Math.round(cx - pitW / 2);
    const pitY = by + bodyH - rim - pitH - 1;
    ctx.fillStyle = '#693414';
    ctx.fillRect(pitX - 1, pitY - 1, pitW + 2, pitH + 2);
    ctx.fillStyle = '#9c5223';
    ctx.fillRect(pitX, pitY, pitW, pitH);
    // Warm specular highlight on pit
    ctx.fillStyle = '#d99159';
    ctx.fillRect(pitX + 1, pitY + 1, Math.max(2, Math.floor(pitW * 0.34)), Math.max(2, Math.floor(pitH * 0.32)));

    // Cute rosy cheeks
    ctx.fillStyle = 'rgba(255, 118, 128, 0.55)';
    const cheekY = by + Math.round(bodyH * 0.42);
    ctx.fillRect(bx + rim + 1, cheekY, Math.max(2, Math.round(p * 1.3)), Math.max(2, Math.round(p * 1.0)));
    ctx.fillRect(bx + bw - rim - Math.max(2, Math.round(p * 1.3)) - 1, cheekY, Math.max(2, Math.round(p * 1.3)), Math.max(2, Math.round(p * 1.0)));

    // Expressive eyes looking toward the falling block!
    const lookDx = r.lookX - r.x;
    const lookDy = r.lookY - r.y;
    const lookLen = Math.hypot(lookDx, lookDy) || 1;
    const eyeShiftX = Math.round((lookDx / lookLen) * p * 0.75);
    const eyeShiftY = Math.round((lookDy / lookLen) * p * 0.75);

    const eyeSize = Math.max(2, Math.round(p * 1.45));
    const eyeY = by + Math.round(bodyH * 0.24) + Math.min(1, eyeShiftY);
    const leftEyeX = bx + Math.round(bw * 0.24) + eyeShiftX;
    const rightEyeX = bx + Math.round(bw * 0.62) + eyeShiftX;

    ctx.fillStyle = '#182414';
    ctx.fillRect(leftEyeX, eyeY, eyeSize, eyeSize);
    ctx.fillRect(rightEyeX, eyeY, eyeSize, eyeSize);

    // Tiny white glint in eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(leftEyeX, eyeY, Math.max(1, Math.floor(eyeSize * 0.45)), Math.max(1, Math.floor(eyeSize * 0.45)));
    ctx.fillRect(rightEyeX, eyeY, Math.max(1, Math.floor(eyeSize * 0.45)), Math.max(1, Math.floor(eyeSize * 0.45)));

    // Sweat drop when block is overhead!
    if (r.sweating) {
      const dropBob = (nowSec * 6) % 1;
      const sx = Math.round(cx + (r.facing >= 0 ? -bw * 0.68 : bw * 0.56));
      const sy = Math.round(by + p * 0.6 + dropBob * p * 2.2);
      ctx.fillStyle = '#29b6f6';
      ctx.fillRect(sx, sy, Math.max(2, Math.round(p * 1.4)), Math.max(3, Math.round(p * 2.1)));
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx, sy, Math.max(1, Math.round(p * 0.6)), Math.max(1, Math.round(p * 0.8)));
    }

    ctx.restore();
  }

  function drawStar(star, nowSec) {
    if (!star) return;
    const cx = boardX + star.x * cell;
    const cy = boardY + star.y * cell + Math.sin(nowSec * 6) * (cell * 0.1);
    const pulse = 1 + Math.sin(nowSec * 8) * 0.12;
    const s = Math.max(4, Math.round(cell * 0.34 * pulse));

    ctx.save();
    // Glow halo
    ctx.fillStyle = 'rgba(255, 224, 90, 0.22)';
    ctx.fillRect(Math.round(cx - s * 1.3), Math.round(cy - s * 1.3), Math.round(s * 2.6), Math.round(s * 2.6));

    // Chunky 8-bit pixel star cross
    ctx.fillStyle = '#ffd94a';
    ctx.fillRect(Math.round(cx - s), Math.round(cy - s * 0.35), Math.round(s * 2), Math.round(s * 0.7));
    ctx.fillRect(Math.round(cx - s * 0.35), Math.round(cy - s), Math.round(s * 0.7), Math.round(s * 2));
    ctx.fillRect(Math.round(cx - s * 0.65), Math.round(cy - s * 0.65), Math.round(s * 1.3), Math.round(s * 1.3));

    // Bright inner pixel
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(Math.round(cx - s * 0.28), Math.round(cy - s * 0.28), Math.max(2, Math.round(s * 0.56)), Math.max(2, Math.round(s * 0.56)));
    ctx.restore();
  }

  function draw(state, dt = 0.016) {
    const nowSec = performance.now() / 1000;

    // Update shake & particles
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      if (shakeTime === 0) shakeMag = 0;
    }
    if (flashAlpha > 0) {
      flashAlpha = Math.max(0, flashAlpha - dt * 1.35);
    }

    if (deathAnim) {
      deathAnim.t += dt;
      // Bouncing avocado pit physics
      deathAnim.pitVy += 26 * dt;
      deathAnim.pitX = Math.max(0.35, Math.min(COLS - 0.35, deathAnim.pitX + deathAnim.pitVx * dt));
      deathAnim.pitY += deathAnim.pitVy * dt;
      if (deathAnim.pitY >= deathAnim.pitFloorY) {
        deathAnim.pitY = deathAnim.pitFloorY;
        if (Math.abs(deathAnim.pitVy) > 1.3) {
          deathAnim.pitVy = -deathAnim.pitVy * 0.46;
          deathAnim.pitVx *= 0.72;
        } else {
          deathAnim.pitVy = 0;
          deathAnim.pitVx *= 0.85;
        }
      }
    }

    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const pt = particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      pt.vy += 12 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    for (let i = popups.length - 1; i >= 0; i -= 1) {
      const pop = popups[i];
      pop.life -= dt;
      if (pop.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      pop.y -= 1.5 * dt;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = false;

    // 1. Bright warm retro handheld outer shell backdrop (pistachio cream)
    ctx.fillStyle = '#e7eedd';
    ctx.fillRect(0, 0, width, height);

    // Subtle soft sage stripes in background
    ctx.fillStyle = 'rgba(72, 102, 62, 0.045)';
    for (let x = -height; x < width; x += 28) {
      ctx.fillRect(x, 0, 2, height);
    }

    // Apply micro screen shake to handheld LCD frame
    const sx = shakeTime > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
    const sy = shakeTime > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
    ctx.translate(Math.round(sx), Math.round(sy));

    // 2. Classic retro handheld bezel around playfield (warm olive-slate frame)
    const bezelPad = 11;
    ctx.fillStyle = 'rgba(46, 62, 42, 0.16)';
    ctx.fillRect(boardX - bezelPad + 3, boardY - bezelPad + 5, boardW + bezelPad * 2, boardH + bezelPad * 2);
    ctx.fillStyle = '#687a5e';
    ctx.fillRect(boardX - bezelPad - 2, boardY - bezelPad - 2, boardW + (bezelPad + 2) * 2, boardH + (bezelPad + 2) * 2);
    ctx.fillStyle = '#7e9172';
    ctx.fillRect(boardX - bezelPad, boardY - bezelPad, boardW + bezelPad * 2, boardH + bezelPad * 2);

    // Tiny glowing power LED on left bezel
    ctx.fillStyle = '#ff5c6c';
    ctx.fillRect(boardX - bezelPad + 3, boardY + 14, 4, 4);
    ctx.fillStyle = 'rgba(255, 92, 108, 0.35)';
    ctx.fillRect(boardX - bezelPad + 1, boardY + 12, 8, 8);

    // 3. Bright warm-cream LCD playfield interior (easy on the eyes, high contrast!)
    ctx.fillStyle = '#f7f9ef';
    ctx.fillRect(boardX, boardY, boardW, boardH);

    // Gentle sage pixel grid lines
    ctx.fillStyle = 'rgba(116, 138, 102, 0.16)';
    for (let c = 1; c < COLS; c += 1) {
      ctx.fillRect(boardX + c * cell, boardY, 1, boardH);
    }
    for (let r = 1; r < ROWS; r += 1) {
      ctx.fillRect(boardX, boardY + r * cell, boardW, 1);
    }

    // Clip interior entities cleanly inside playfield
    ctx.save();
    ctx.beginPath();
    ctx.rect(boardX, boardY, boardW, boardH);
    ctx.clip();

    // 4. Hard-drop telegraph beam & Ghost landing shadow
    if (state.activePiece) {
      const piece = state.activePiece;
      const ghostCells = getPieceCells(piece, piece.ghostY);
      const pal = PALETTE[piece.type] || PALETTE.I;

      if (piece.telegraphTimer > 0 || piece.hardDropping) {
        let minCol = COLS;
        let maxCol = -1;
        for (const c of ghostCells) {
          if (c.x < minCol) minCol = c.x;
          if (c.x > maxCol) maxCol = c.x;
        }
        const beamX = boardX + minCol * cell;
        const beamW = (maxCol - minCol + 1) * cell;
        const blink = Math.floor(nowSec * 22) % 2 === 0;
        ctx.fillStyle = blink ? 'rgba(255, 82, 104, 0.26)' : 'rgba(255, 190, 70, 0.16)';
        ctx.fillRect(beamX, boardY, beamW, boardH);

        // Flashing pixel "!" icon above active piece
        const topCellY = Math.max(0.6, piece.y - 0.5);
        const iconX = boardX + ((minCol + maxCol + 1) / 2) * cell;
        const iconY = boardY + topCellY * cell;
        ctx.fillStyle = blink ? '#ff5268' : '#ffe566';
        ctx.fillRect(Math.round(iconX - 2), Math.round(iconY - 12), 4, 8);
        ctx.fillRect(Math.round(iconX - 2), Math.round(iconY - 2), 4, 4);
      }

      // Ghost outline
      for (const c of ghostCells) {
        if (c.y < 0 || c.y >= ROWS) continue;
        const gx = boardX + c.x * cell + 2;
        const gy = boardY + c.y * cell + 2;
        ctx.strokeStyle = piece.telegraphTimer > 0 ? '#ff5268' : pal.base;
        ctx.globalAlpha = piece.telegraphTimer > 0 ? 0.72 : 0.34;
        ctx.lineWidth = 2;
        ctx.strokeRect(gx, gy, cell - 4, cell - 4);
      }
      ctx.globalAlpha = 1;
    }

    // 5. Locked grid blocks
    const clearingSet = new Set(state.clearingRows);
    const clearBlink = Math.floor(nowSec * 18) % 2 === 0;
    const isSinking = state.sinkTimer > 0;
    const sinkProgress = isSinking ? 1 - Math.max(0, state.sinkTimer / FLOOR_SINK_WARN) : 0;
    const sinkBlink = Math.floor(nowSec * (12 + sinkProgress * 16)) % 2 === 0;
    const sinkJitter = isSinking ? Math.round(Math.sin(nowSec * 65) * (1.5 + sinkProgress * 2.5)) : 0;

    // Show subtle amber height-trigger line when stack approaches MIN_SAFE_ROW
    let topOccupied = ROWS;
    for (let r = 0; r < ROWS; r += 1) {
      if (state.grid[r].some(cell => cell !== null)) {
        topOccupied = r;
        break;
      }
    }
    if (topOccupied <= MIN_SAFE_ROW + 2 || isSinking) {
      const limitY = boardY + MIN_SAFE_ROW * cell;
      const limitAlpha = isSinking ? (sinkBlink ? 0.78 : 0.35) : 0.28;
      ctx.fillStyle = `rgba(255, 184, 64, ${limitAlpha.toFixed(2)})`;
      for (let x = 0; x < boardW; x += 10) {
        ctx.fillRect(boardX + x, limitY, 6, 2);
      }
    }

    for (let r = 0; r < ROWS; r += 1) {
      const isClearing = clearingSet.has(r);
      const isBottomSinking = isSinking && r === ROWS - 1;
      for (let c = 0; c < COLS; c += 1) {
        const type = state.grid[r][c];
        if (!type) continue;
        const px = boardX + c * cell + (isBottomSinking ? sinkJitter : 0);
        const py = boardY + r * cell;
        if (isClearing && clearBlink) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
        } else {
          drawPixelBlock(px, py, cell, type, 1);
          if (isBottomSinking) {
            ctx.fillStyle = sinkBlink ? 'rgba(255, 82, 104, 0.52)' : 'rgba(255, 196, 61, 0.36)';
            ctx.fillRect(px + 1, py + 1, cell - 2, cell - 2);
          }
        }
      }
    }

    // Clear bottom-row hydraulic crush indicator (hazard band + bouncing ▼ arrows)
    if (isSinking) {
      const rowY = boardY + (ROWS - 1) * cell;
      ctx.fillStyle = sinkBlink ? 'rgba(255, 82, 104, 0.22)' : 'rgba(255, 184, 64, 0.14)';
      ctx.fillRect(boardX, rowY, boardW, cell);

      // Animated pixel hazard stripe along the very bottom edge
      const stripeW = 8;
      const offset = Math.floor(nowSec * 36) % (stripeW * 2);
      for (let x = -stripeW * 2; x < boardW + stripeW * 2; x += stripeW * 2) {
        ctx.fillStyle = '#ffb840';
        ctx.fillRect(boardX + x + offset, boardY + boardH - 4, stripeW, 4);
        ctx.fillStyle = '#141824';
        ctx.fillRect(boardX + x + offset + stripeW, boardY + boardH - 4, stripeW, 4);
      }

      // Bouncing downward ▼ pixel arrows across the row being crushed
      const bounce = Math.round(Math.abs(Math.sin(nowSec * 14)) * 4);
      ctx.fillStyle = sinkBlink ? '#ffffff' : '#ffe566';
      for (const colPos of [1.5, 5, 8.5]) {
        const ax = Math.round(boardX + colPos * cell);
        const ay = Math.round(rowY + cell * 0.25 + bounce);
        ctx.fillRect(ax - 6, ay, 12, 3);
        ctx.fillRect(ax - 4, ay + 3, 8, 3);
        ctx.fillRect(ax - 2, ay + 6, 4, 3);
      }
    }

    // 6. Active falling piece (with subtle speed trail when hard-dropping)
    if (state.activePiece) {
      const cells = getPieceCells(state.activePiece);
      if (state.activePiece.hardDropping) {
        const pal = PALETTE[state.activePiece.type] || PALETTE.I;
        ctx.fillStyle = pal.hi;
        ctx.globalAlpha = 0.22;
        for (const c of cells) {
          ctx.fillRect(boardX + c.x * cell + 2, boardY + (c.y - 1.2) * cell, cell - 4, cell * 1.2);
        }
        ctx.globalAlpha = 1;
      }
      for (const c of cells) {
        if (c.y + 1 < 0) continue;
        drawPixelBlock(boardX + c.x * cell, boardY + c.y * cell, cell, state.activePiece.type, 1, true);
      }
    }

    // 7. Dangerous Star
    drawStar(state.star, nowSec);

    // 8. Pixel Runner
    drawRunner(state, nowSec);

    // 9. Pixel Particles
    for (const pt of particles) {
      const alpha = Math.max(0, Math.min(1, pt.life / pt.maxLife));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.fillRect(
        Math.round(boardX + pt.x * cell - pt.size / 2),
        Math.round(boardY + pt.y * cell - pt.size / 2),
        pt.size,
        pt.size,
      );
    }
    ctx.globalAlpha = 1;

    // 10. Floating pixel popups
    ctx.font = `900 ${Math.max(12, Math.round(cell * 0.56))}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const pop of popups) {
      const alpha = Math.max(0, Math.min(1, pop.life / pop.maxLife));
      const px = Math.round(boardX + pop.x * cell);
      const py = Math.round(boardY + pop.y * cell);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#090c14';
      ctx.fillText(pop.text, px + 2, py + 2);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, px, py);
    }
    ctx.globalAlpha = 1;

    // 10.5 Dramatic pre-settlement death animation (spotlight + bouncing pit + ghost soul + SPLAT!)
    if (deathAnim) {
      const dtAnim = deathAnim.t;
      const sxCenter = boardX + deathAnim.x * cell;
      const syCenter = boardY + deathAnim.y * cell;

      // Soft spotlight vignette highlighting the crush spot
      const vigAlpha = Math.min(0.42, dtAnim * 1.7);
      const grad = ctx.createRadialGradient(sxCenter, syCenter, cell * 1.1, sxCenter, syCenter, boardH * 0.72);
      grad.addColorStop(0, 'rgba(18, 28, 16, 0)');
      grad.addColorStop(0.45, `rgba(18, 28, 16, ${(vigAlpha * 0.38).toFixed(3)})`);
      grad.addColorStop(1, `rgba(18, 28, 16, ${vigAlpha.toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(boardX, boardY, boardW, boardH);

      // Expanding guacamole shockwave ring (0.0s - 0.42s)
      if (dtAnim < 0.42) {
        const prog = dtAnim / 0.42;
        const rad = cell * (0.4 + prog * 2.6);
        ctx.save();
        ctx.strokeStyle = `rgba(200, 237, 107, ${(1 - prog).toFixed(3)})`;
        ctx.lineWidth = Math.max(2, Math.round((1 - prog) * 6));
        ctx.beginPath();
        ctx.arc(sxCenter, syCenter, rad, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Bouncing popped brown avocado pit
      const pitS = Math.max(6, Math.round(cell * 0.3));
      const ppx = Math.round(boardX + deathAnim.pitX * cell);
      const ppy = Math.round(boardY + deathAnim.pitY * cell);
      ctx.fillStyle = '#4e240c';
      ctx.fillRect(ppx - Math.round(pitS / 2) - 1, ppy - Math.round(pitS / 2) - 1, pitS + 2, pitS + 2);
      ctx.fillStyle = '#9e5324';
      ctx.fillRect(ppx - Math.round(pitS / 2), ppy - Math.round(pitS / 2), pitS, pitS);
      ctx.fillStyle = '#e09a64';
      ctx.fillRect(ppx - Math.round(pitS / 2) + 2, ppy - Math.round(pitS / 2) + 2, Math.max(2, Math.floor(pitS * 0.34)), Math.max(2, Math.floor(pitS * 0.34)));

      // Rising translucent avocado ghost soul with pixel halo (0.12s - 1.5s)
      if (dtAnim > 0.12) {
        const gProg = Math.min(1, (dtAnim - 0.12) / 1.35);
        const gx = Math.round(sxCenter + Math.sin(dtAnim * 7) * cell * 0.28);
        const gy = Math.round(syCenter - cell * (0.65 + gProg * 3.1));
        const gw = Math.round(cell * 0.56);
        const gh = Math.round(cell * 0.64);
        const gAlpha = (1 - gProg) * 0.82;
        if (gAlpha > 0.02) {
          ctx.save();
          ctx.globalAlpha = gAlpha;
          // Halo ring
          ctx.strokeStyle = '#fff59d';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(gx, gy - gh * 0.72, gw * 0.38, Math.max(2, gh * 0.13), 0, 0, Math.PI * 2);
          ctx.stroke();
          // Ghost body
          ctx.fillStyle = '#e9f9c9';
          ctx.fillRect(gx - Math.round(gw / 2), gy - Math.round(gh / 2), gw, gh);
          // Wavy ghost tail notches
          ctx.fillStyle = '#c8ed6b';
          ctx.fillRect(gx - Math.round(gw / 2) + 2, gy + Math.round(gh / 2) - 2, Math.max(3, Math.round(gw * 0.24)), 4);
          ctx.fillRect(gx + Math.round(gw / 2) - Math.max(3, Math.round(gw * 0.24)) - 2, gy + Math.round(gh / 2) - 2, Math.max(3, Math.round(gw * 0.24)), 4);
          // Cute ghost eyes
          ctx.fillStyle = '#25522c';
          const es = Math.max(2, Math.round(cell * 0.09));
          ctx.fillRect(gx - Math.round(gw * 0.24), gy - Math.round(gh * 0.14), es, es);
          ctx.fillRect(gx + Math.round(gw * 0.24) - es, gy - Math.round(gh * 0.14), es, es);
          ctx.restore();
        }
      }

      // Elastic arcade SPLAT! stamp (0.2s+)
      if (dtAnim > 0.2) {
        const sProg = Math.min(1, (dtAnim - 0.2) / 0.26);
        const overshoot = sProg < 0.7
          ? (sProg / 0.7) * 1.18
          : 1.18 - ((sProg - 0.7) / 0.3) * 0.18;
        const stampY = Math.round(boardY + boardH * 0.36);
        const stampX = Math.round(boardX + boardW / 2);
        const fontSize = Math.max(24, Math.round(cell * 1.25));
        ctx.save();
        ctx.translate(stampX, stampY);
        ctx.scale(overshoot, overshoot);
        ctx.rotate(-0.06);
        ctx.font = `900 ${fontSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = Math.max(6, Math.round(fontSize * 0.22));
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#1d3b1e';
        ctx.strokeText('SPLAT!', 0, 4);
        ctx.fillStyle = '#d7f76c';
        ctx.fillText('SPLAT!', 0, 0);
        ctx.restore();
      }
    }

    // Impact flash overlay
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${flashAlpha.toFixed(2)})`;
      ctx.fillRect(boardX, boardY, boardW, boardH);
    }

    // Subtle LCD scanline sheen + soft recessed inner edge shadow
    ctx.fillStyle = 'rgba(60, 78, 52, 0.035)';
    for (let y = boardY; y < boardY + boardH; y += 4) {
      ctx.fillRect(boardX, y, boardW, 1);
    }
    ctx.fillStyle = 'rgba(60, 78, 52, 0.14)';
    ctx.fillRect(boardX, boardY, boardW, 4);
    ctx.fillRect(boardX, boardY, 3, boardH);
    ctx.fillRect(boardX + boardW - 3, boardY, 3, boardH);

    ctx.restore(); // end playfield clip
    ctx.restore(); // end dpr & shake
  }

  return {
    draw,
    handleEvents,
    resetEffects,
    resize,
    destroy() {
      observer?.disconnect();
      window.removeEventListener('resize', resize);
    },
  };
}
