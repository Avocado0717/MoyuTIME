(() => {
  const board = document.querySelector('#flight-board');
  const canvas = document.querySelector('#flight-canvas');
  const ctx = canvas.getContext('2d');
  const surface = document.querySelector('#flight-control');
  const pauseButton = document.querySelector('#flight-pause');
  const menu = document.querySelector('#flight-menu');
  const title = document.querySelector('#flight-menu-title');
  const result = document.querySelector('#flight-result');
  const retryHint = document.querySelector('#flight-retry-hint');
  const avatars = document.querySelector('#flight-avatars');
  const startButton = document.querySelector('#flight-start');
  const startLabel = document.querySelector('#flight-start-label');
  const scoreDisplay = document.querySelector('#flight-score');
  const bestDisplay = document.querySelector('#flight-best');
  const wingImage = loadSprite('wing.webp');
  const sprites = {
    pig: {
      body: loadSprite('pig-body.webp'), anchor: 0.50,
      nearWing: { x: -0.09, y: -0.12, width: 0.48 },
      farWing: { x: 0.10, y: -0.23, width: 0.42 },
    },
    turtle: {
      body: loadSprite('turtle-body.webp'), anchor: 0.55,
      nearWing: { x: -0.16, y: -0.09, width: 0.43 },
      farWing: { x: 0.01, y: -0.25, width: 0.36 },
    },
  };

  const HEIGHT = 400;
  const CLOUD_FLOOR = 370;
  const CEILING_LIMIT = 2;
  const FLOOR_LIMIT = HEIGHT - 10;
  const SCROLL_SPEED = 150;
  const GRAVITY = 970;
  const MAX_FALL_SPEED = 500;
  const LIFT = -310;
  const LIFT_DURATION = 0.095;
  const WING_DOWN_TIME = 0.095;
  const WING_RETURN_TIME = 0.18;
  const WING_DOWN_ANGLE = -0.30;
  const GAP_START = 180;
  const GAP_MIN = 118;
  const GAP_TIGHTENS_UNTIL = 30;
  const HIT_WIDTH = 15;
  const HIT_HEIGHT = 12;
  const IMPACT_HOLD_MS = 440;
  const PLAYER_START_Y = 181;
  const RECORD_KEY = 'moyu-time.flight.best';
  const palettes = {
    still: { fill: '#c9b4ef', cap: '#d9c7fb', edge: '#8063ac' },
    slide: { fill: '#a7d8cd', cap: '#c5ede4', edge: '#457e79' },
    stretch: { fill: '#f1b7af', cap: '#ffd3c7', edge: '#a65e63' },
    mixed: { fill: '#aea6e4', cap: '#c9bdfb', edge: '#635696' },
  };
  const impactPalette = { fill: '#f1afa5', cap: '#ffdacd', edge: '#a43e4b' };

  const clamp = (value, min, max) => Math.max(min, Math.min(value, max));
  const random = (min, max) => min + Math.random() * (max - min);
  const player = { y: PLAYER_START_Y, velocity: 0, tilt: 0 };
  const gates = [];
  let state = 'ready';
  let impact = null;
  let avatar = avatars.querySelector(':checked').value;
  let width = 0;
  let playerX = 0;
  let sky;
  let score = 0;
  let best = readBest();
  let startingBest = best;
  let time = 0;
  let distance = 0;
  let lastFlap = -1;
  let velocityAtFlap = 0;
  let wingAtFlap = 0;
  let gateIndex = 0;
  let nextGateDistance = 0;
  let previousCenter = PLAYER_START_Y;
  let frame = 0;
  let lastFrame = 0;
  let audioContext;
  let lastFlapSound = -Infinity;

  function loadSprite(src) {
    const image = new Image();
    image.addEventListener('load', paint);
    image.src = src;
    return image;
  }

  function readBest() {
    try {
      const value = Number(localStorage.getItem(RECORD_KEY));
      return Number.isSafeInteger(value) && value >= 0 ? value : 0;
    } catch {
      return 0;
    }
  }

  async function playSound(kind) {
    const isFlap = kind === 'flap';
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext || document.hidden) return;
      if (!audioContext) audioContext = new AudioContext();
      if (isFlap && audioContext.state !== 'running') await audioContext.resume();
      if (audioContext.state !== 'running' || document.hidden) return;

      const start = audioContext.currentTime;
      if (isFlap) {
        if (start - lastFlapSound < 0.07) return;
        lastFlapSound = start;
      }

      const duration = isFlap ? 0.07 : 0.16;
      const tone = audioContext.createOscillator();
      const gain = audioContext.createGain();
      tone.frequency.setValueAtTime(isFlap ? 360 : 740, start);
      tone.frequency.exponentialRampToValueAtTime(isFlap ? 520 : 1047, start + duration * 0.4);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(isFlap ? 0.028 : 0.05, start + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      tone.connect(gain);
      gain.connect(audioContext.destination);
      tone.addEventListener('ended', () => {
        tone.disconnect();
        gain.disconnect();
      }, { once: true });
      tone.start(start);
      tone.stop(start + duration);
    } catch {
      // Browser audio support is optional for gameplay.
    }
  }

  function addPoint() {
    scoreDisplay.textContent = ++score;
    void playSound('gate');
    if (score <= best) return;

    best = Math.max(score, readBest());
    bestDisplay.textContent = best;
    try {
      localStorage.setItem(RECORD_KEY, best);
    } catch {
      // Keep the in-memory score when browser storage is unavailable.
    }
  }

  function gateKind(index) {
    if (index < 5) return 'still';
    if (index < 9) return 'slide';
    if (index === 9) return 'stretch';
    if (index < 13) return Math.random() < 0.55 ? 'stretch' : 'slide';
    if (index === 13 || Math.random() < 0.48) return 'mixed';
    return Math.random() < 0.5 ? 'stretch' : 'slide';
  }

  function fillGates() {
    // Gate distances are relative to the start, so resizing never moves a gate relative to the player.
    while (nextGateDistance - distance < width - playerX + 60) {
      const index = ++gateIndex;
      const difficulty = Math.min((index - 1) / 38, 1);
      const kind = gateKind(index);
      const shift = kind === 'slide' || kind === 'mixed' ? random(22, 31 + 16 * difficulty) : 0;
      const stretch = kind === 'stretch' || kind === 'mixed' ? random(11, 17 + 8 * difficulty) : 0;
      // The gate's index minus one is the score when the player reaches it.
      const gapProgress = Math.min((index - 1) / GAP_TIGHTENS_UNTIL, 1);
      const gap = GAP_START + (GAP_MIN - GAP_START) * gapProgress;
      const margin = gap / 2 + shift + 27;
      const center = clamp(previousCenter + random(-57, 57), margin, CLOUD_FLOOR - margin);

      gates.push({
        distance: nextGateDistance, kind, center, gap, shift, stretch, passed: false,
        phase: random(0, Math.PI * 2), rate: random(1.55, 2.05) + 0.45 * difficulty,
      });
      nextGateDistance += random(231, 268) - 19 * difficulty;
      previousCenter = center;
    }
  }

  function gateBounds(gate) {
    const wave = time * gate.rate + gate.phase;
    const middle = gate.center + Math.sin(wave) * gate.shift;
    const halfWidth = 26 + (1 + Math.cos(wave * 0.83)) * gate.stretch / 2;
    const x = playerX + gate.distance - distance;
    return { left: x - halfWidth, right: x + halfWidth, top: middle - gate.gap / 2, bottom: middle + gate.gap / 2 };
  }

  function resize() {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(canvas.clientWidth * ratio);
    canvas.height = Math.round(canvas.clientHeight * ratio);
    width = canvas.clientWidth / canvas.clientHeight * HEIGHT;
    playerX = clamp(width * 0.20, 55, 154);
    ctx.setTransform(canvas.width / width, 0, 0, canvas.height / HEIGHT, 0, 0);
    sky = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    sky.addColorStop(0, '#e7dcfb');
    sky.addColorStop(0.58, '#f7eafb');
    sky.addColorStop(1, '#fff2e4');
    if (state === 'playing' || state === 'paused') fillGates();
    paint();
  }

  function cloud(x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x - 40 * size, y);
    ctx.bezierCurveTo(x - 61 * size, y, x - 60 * size, y - 24 * size, x - 34 * size, y - 25 * size);
    ctx.bezierCurveTo(x - 23 * size, y - 55 * size, x + 14 * size, y - 57 * size, x + 25 * size, y - 29 * size);
    ctx.bezierCurveTo(x + 55 * size, y - 36 * size, x + 68 * size, y, x + 38 * size, y);
    ctx.closePath();
    ctx.fill();
  }

  function cloudLayer(y, spacing, scale, speed, color) {
    ctx.fillStyle = color;
    const offset = distance * speed % (3 * spacing);
    for (let i = -1; i * spacing - offset < width + spacing; i++) {
      cloud(i * spacing - offset + 20, y - Math.abs(i % 3) * 13, scale);
    }
  }

  function sparkle(x, y, size) {
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.quadraticCurveTo(x + 1, y - 1, x + size, y);
    ctx.quadraticCurveTo(x + 1, y + 1, x, y + size);
    ctx.quadraticCurveTo(x - 1, y + 1, x - size, y);
    ctx.quadraticCurveTo(x - 1, y - 1, x, y - size);
    ctx.fill();
  }

  function paintSky() {
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, HEIGHT);
    ctx.fillStyle = '#fff6e5';
    ctx.beginPath();
    ctx.arc(width * 0.76, 96, 35, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffcff';
    for (let i = 0; i * 177 < width + 177; i++) {
      sparkle(i * 177 + 103 - distance * 0.05 % (3 * 177), 66 + (i % 3) * 41, 4 + i % 3);
    }
    cloudLayer(132, 267, 0.62, 0.12, '#fffaffb5');
    cloudLayer(300, 290, 1.10, 0.23, '#fff7f2b0');
    cloudLayer(CLOUD_FLOOR + 21, 189, 1.85, 0.39, '#e0d3f2');
    ctx.fillRect(0, CLOUD_FLOOR + 3, width, HEIGHT - CLOUD_FLOOR);
  }

  function gateColumn(left, top, gateWidth, height, capY, palette) {
    ctx.fillStyle = palette.fill;
    ctx.fillRect(left + 3, top, gateWidth - 6, height);
    ctx.strokeStyle = palette.edge;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(left + 3, top, gateWidth - 6, height);
    ctx.fillStyle = '#ffffff66';
    ctx.fillRect(left + 10, top, 4, height);

    ctx.beginPath();
    ctx.roundRect(left + 0.75, capY + 0.75, gateWidth - 1.5, 18.5, 4);
    ctx.fillStyle = palette.cap;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.edge;
    for (const x of [left + 9, left + gateWidth - 11]) {
      ctx.fillRect(x, capY + 9, 2, 2);
    }
  }

  function paintGate({ left, right, top, bottom }, kind, impactSide) {
    const palette = palettes[kind];
    const gateWidth = right - left;
    gateColumn(left, -2, gateWidth, top + 2, top - 20, impactSide === 'upper' ? impactPalette : palette);
    gateColumn(left, bottom, gateWidth, HEIGHT - bottom + 2, bottom, impactSide === 'lower' ? impactPalette : palette);
  }

  function paintImpact({ gate, side }) {
    let x = playerX;
    let y;
    if (gate) {
      const { left, right, top, bottom } = gateBounds(gate);
      x = clamp(playerX, left, right);
      y = side === 'upper' ? Math.min(player.y, top) : Math.max(player.y, bottom);
    } else {
      y = side === 'upper' ? CEILING_LIMIT : FLOOR_LIMIT;
      ctx.strokeStyle = impactPalette.edge;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 25, y);
      ctx.lineTo(x + 25, y);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = '#fff6f1';
    ctx.fill();
    ctx.strokeStyle = impactPalette.edge;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = impactPalette.edge;
    sparkle(x, y, 5);
  }

  function paintWing(wing, bodyWidth, angle, mirrored) {
    if (!wingImage.naturalWidth) return;
    const wingWidth = wing.width * bodyWidth;
    const wingHeight = wingWidth * wingImage.naturalHeight / wingImage.naturalWidth;
    ctx.save();
    ctx.translate(wing.x * bodyWidth, wing.y * bodyWidth);
    ctx.scale(mirrored ? -1 : 1, 1);
    ctx.rotate(angle);
    ctx.drawImage(wingImage, -wingWidth * 0.91, -wingHeight * 0.72, wingWidth, wingHeight);
    ctx.restore();
  }

  function wingAngle() {
    const age = time - lastFlap;
    const down = Math.min(age / WING_DOWN_TIME, 1);
    if (down < 1) return wingAtFlap + (WING_DOWN_ANGLE - wingAtFlap) * down ** 2 * (3 - 2 * down);
    const recovery = Math.min((age - WING_DOWN_TIME) / WING_RETURN_TIME, 1);
    return WING_DOWN_ANGLE * (1 - recovery ** 2 * (3 - 2 * recovery));
  }

  function paintPlayer(x, y, tilt, bodyWidth, flapAngle = 0, sprite = avatar) {
    const { body, anchor, nearWing, farWing } = sprites[sprite];
    if (!body.naturalWidth) return;
    const bodyHeight = bodyWidth * body.naturalHeight / body.naturalWidth;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    paintWing(farWing, bodyWidth, flapAngle * 0.8, true);
    ctx.drawImage(body, -bodyWidth / 2, -bodyHeight * anchor, bodyWidth, bodyHeight);
    paintWing(nearWing, bodyWidth, flapAngle, false);
    ctx.restore();
  }

  function paint() {
    if (!width) return;
    paintSky();

    if (state === 'ready') {
      const gateX = width * 0.84;
      paintGate({ left: gateX - 29, right: gateX + 29, top: 119, bottom: 285 }, 'still');
      if (width > 575) {
        ctx.fillStyle = '#fff9e8';
        sparkle(playerX - 49, 171, 9);
        sparkle(playerX + 42, 211, 7);
        paintPlayer(playerX, 202, -0.16, 86);
      }
      return;
    }

    for (const gate of gates) {
      paintGate(gateBounds(gate), gate.kind, impact?.gate === gate ? impact.side : undefined);
    }
    const sinceFlap = time - lastFlap;
    if (sinceFlap < 0.26) {
      ctx.globalAlpha = 1 - sinceFlap / 0.26;
      ctx.fillStyle = '#fffaf0';
      sparkle(playerX - 33 - sinceFlap * 80, player.y + 10, 7);
      sparkle(playerX - 48 - sinceFlap * 70, player.y + 18, 4);
      ctx.globalAlpha = 1;
    }
    paintPlayer(playerX, player.y, player.tilt, 58, wingAngle(), impact?.avatar ?? avatar);
    if (impact) paintImpact(impact);
  }

  function renderMenuCopy() {
    const { text } = siteLanguage;
    if (state === 'paused') {
      title.textContent = text('飞行暂停', 'Flight Paused');
      startLabel.textContent = text('继续飞行', 'Keep Flying');
    } else if (state === 'over') {
      title.textContent = text('本次飞行结束', 'End of the Flight');
      startLabel.textContent = text('再飞一次', 'Fly Again');
      const record = score > startingBest ? text(' · 新纪录', ' · New best!') : '';
      result.textContent = text(`飞过 ${score} 道云门`, `${score} ${score === 1 ? 'gate' : 'gates'} cleared`) + record;
    } else if (state === 'ready') {
      title.textContent = text('准备起飞', 'Ready for Takeoff?');
      startLabel.textContent = text('开始飞行', 'Take Off');
    }
  }

  function showState(nextState, focus = true) {
    state = nextState;
    board.dataset.state = state;
    const playing = state === 'playing';
    const paused = state === 'paused';
    const over = state === 'over';
    menu.hidden = !paused && !over;
    surface.hidden = !playing;
    pauseButton.hidden = !playing;
    avatars.hidden = paused;
    result.hidden = !over;
    retryHint.hidden = !over;

    renderMenuCopy();
    if (focus) (playing ? surface : startButton).focus({ preventScroll: true });
  }

  function endFlight(side, gate = null) {
    impact = { side, gate, avatar };
    showState('impact', false);
    setTimeout(() => showState('over', !document.hidden), IMPACT_HOLD_MS);
    flightLeaderboard.submit(score);
  }

  function update(dt) {
    const liftRemaining = Math.max(0, 1 - (time - lastFlap) / LIFT_DURATION) ** 3;
    time += dt;
    distance += (SCROLL_SPEED + Math.min(score * 2.1, 76)) * dt;
    const nextLiftRemaining = Math.max(0, 1 - (time - lastFlap) / LIFT_DURATION) ** 3;
    const liftStep = (LIFT - velocityAtFlap) * (liftRemaining - nextLiftRemaining);
    const previousVelocity = player.velocity;
    player.velocity = Math.min(previousVelocity + GRAVITY * dt + liftStep, MAX_FALL_SPEED);
    player.y += (previousVelocity + player.velocity) * 0.5 * dt;
    const targetTilt = clamp(player.velocity / 620, -0.27, 0.62);
    player.tilt += (targetTilt - player.tilt) * (1 - Math.exp(-15 * dt));

    // Allow the sprite to graze the scene edges before its center hits the limit.
    const hitCeiling = player.y <= CEILING_LIMIT;
    if (hitCeiling || player.y >= FLOOR_LIMIT) {
      player.y = clamp(player.y, CEILING_LIMIT, FLOOR_LIMIT);
      endFlight(hitCeiling ? 'upper' : 'lower');
      return;
    }

    for (const gate of gates) {
      const { left, right, top, bottom } = gateBounds(gate);
      const hitUpper = player.y - HIT_HEIGHT < top;
      if (left < playerX + HIT_WIDTH && right > playerX - HIT_WIDTH &&
          (hitUpper || player.y + HIT_HEIGHT > bottom)) {
        endFlight(hitUpper ? 'upper' : 'lower', gate);
        return;
      }
      if (!gate.passed && right <= playerX - HIT_WIDTH) {
        gate.passed = true;
        addPoint();
      }
    }

    while (gates.length && gateBounds(gates[0]).right < -8) gates.shift();
    fillGates();
  }

  function tick(timestamp) {
    const elapsed = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.05) : 0;
    lastFrame = timestamp;
    for (let remaining = elapsed; remaining > 0 && state === 'playing'; remaining -= 1 / 120) {
      update(Math.min(remaining, 1 / 120));
    }
    paint();
    if (state === 'playing') frame = requestAnimationFrame(tick);
  }

  function flap() {
    velocityAtFlap = player.velocity;
    wingAtFlap = wingAngle();
    lastFlap = time;
    void playSound('flap');
  }

  function startOrResume() {
    if (state === 'impact' || state === 'playing') return;
    if (state !== 'paused') {
      impact = null;
      best = Math.max(best, readBest());
      bestDisplay.textContent = best;
      startingBest = best;
      score = 0;
      scoreDisplay.textContent = score;
      time = 0;
      distance = 0;
      gates.length = 0;
      gateIndex = 0;
      nextGateDistance = random(238, 258);
      previousCenter = PLAYER_START_Y;
      player.y = PLAYER_START_Y;
      player.velocity = 0;
      player.tilt = 0;
      lastFlap = -1;
      fillGates();
      flap();
    }
    lastFrame = 0;
    showState('playing');
    paint();
    frame = requestAnimationFrame(tick);
  }

  function pause(focus = true) {
    if (state !== 'playing') return;
    cancelAnimationFrame(frame);
    showState('paused', focus);
  }

  avatars.addEventListener('change', (event) => {
    avatar = event.target.value;
    if (state === 'ready') paint();
  });
  startButton.addEventListener('click', startOrResume);
  board.addEventListener('contextmenu', event => event.preventDefault());
  board.addEventListener('click', (event) => {
    if (state === 'over' && !event.target.closest('button, fieldset')) startOrResume();
  });
  pauseButton.addEventListener('click', () => pause());
  surface.addEventListener('click', flap);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pause(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Escape' && state === 'playing') {
      event.preventDefault();
      if (!event.repeat) pause();
      return;
    }
    if (event.code !== 'Space' && event.key !== 'ArrowUp') return;
    const usesNativeControl = event.target.closest('a, button, input, [contenteditable]');
    if (event.target !== surface && event.target !== startButton && usesNativeControl) return;
    event.preventDefault();
    if (event.repeat) return;
    if (state === 'playing') flap();
    else startOrResume();
  });

  bestDisplay.textContent = best;
  siteLanguage.onChange(renderMenuCopy);
  renderMenuCopy();
  new ResizeObserver(resize).observe(canvas);
  resize();
})();
