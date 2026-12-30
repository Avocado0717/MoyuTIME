import * as THREE from '../vendor/three.module.min.js';

/**
 * Clean matte toy material helper.
 */
export function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.72,
    metalness: 0.05,
    flatShading: false,
    ...opts,
  });
}

/**
 * Crisp faceted low-poly material helper.
 */
export function toonMat(color, opts = {}) {
  return mat(color, { flatShading: true, roughness: 0.65, ...opts });
}

/**
 * Enable shadow casting & receiving across a mesh or group.
 */
export function enableShadows(obj, cast = true, receive = true) {
  obj.traverse((child) => {
    if (child.isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
  return obj;
}

/**
 * Create a clean studio floor with optional subtle checkerboard/grid canvas texture.
 */
export function createFloor(options = {}) {
  const {
    radius = 12,
    color = 0xebe4d4,
    accentColor = 0xe1d8c5,
    tileCount = 12,
    y = 0,
  } = options;

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const c1 = '#' + new THREE.Color(color).getHexString();
  const c2 = '#' + new THREE.Color(accentColor).getHexString();
  const step = 512 / tileCount;

  for (let row = 0; row < tileCount; row++) {
    for (let col = 0; col < tileCount; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? c1 : c2;
      ctx.fillRect(col * step, row * step, step, step);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 48),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0 })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Create a crisp 2D face/collage texture on an offscreen canvas (or pass a custom draw callback).
 * Works great for Zounoashi-style 2D stickers slapped onto low-poly 3D heads!
 */
export function createFaceTexture(preset = 'calm') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  if (typeof preset === 'function') {
    preset(ctx, 256, 256);
  } else {
    drawPresetFace(ctx, preset);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawPresetFace(ctx, preset) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#16202e';
  ctx.fillStyle = '#16202e';

  if (preset === 'calm') {
    // Deadpan "pretending to work" face
    ctx.fillStyle = '#16202e';
    ctx.beginPath();
    ctx.arc(88, 114, 11, 0, Math.PI * 2);
    ctx.arc(168, 114, 11, 0, Math.PI * 2);
    ctx.fill();
    // Flat eyebrows
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(68, 92); ctx.lineTo(106, 94);
    ctx.moveTo(150, 94); ctx.lineTo(188, 92);
    ctx.stroke();
    // Slight straight mouth
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(106, 166); ctx.lineTo(150, 166);
    ctx.stroke();
  } else if (preset === 'smug') {
    // Slacking off smug face
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(68, 114); ctx.quadraticCurveTo(88, 94, 108, 114);
    ctx.moveTo(148, 114); ctx.quadraticCurveTo(168, 94, 188, 114);
    ctx.stroke();
    // Rosy cheeks
    ctx.fillStyle = 'rgba(255, 112, 112, 0.45)';
    ctx.beginPath();
    ctx.ellipse(66, 146, 20, 12, 0, 0, Math.PI * 2);
    ctx.ellipse(190, 146, 20, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    // Smirk
    ctx.strokeStyle = '#16202e';
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(96, 162);
    ctx.quadraticCurveTo(136, 194, 174, 152);
    ctx.stroke();
  } else if (preset === 'shock') {
    // Boss spotted! Wide white eyes + screaming mouth + sweat drop
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#16202e';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(86, 106, 24, 30, 0, 0, Math.PI * 2);
    ctx.ellipse(170, 106, 24, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Tiny pupils
    ctx.fillStyle = '#16202e';
    ctx.beginPath();
    ctx.arc(86, 108, 6, 0, Math.PI * 2);
    ctx.arc(170, 108, 6, 0, Math.PI * 2);
    ctx.fill();
    // Screaming O mouth
    ctx.fillStyle = '#d93838';
    ctx.beginPath();
    ctx.ellipse(128, 178, 30, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Blue sweat drop
    ctx.fillStyle = '#3ba4ff';
    ctx.beginPath();
    ctx.moveTo(214, 54);
    ctx.quadraticCurveTo(234, 88, 214, 100);
    ctx.quadraticCurveTo(194, 88, 214, 54);
    ctx.fill();
    ctx.stroke();
  } else if (preset === 'dizzy') {
    // Spinning spirals
    ctx.lineWidth = 8;
    for (const cx of [86, 170]) {
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4.5; a += 0.25) {
        const r = 2.5 + a * 2.1;
        const x = cx + Math.cos(a) * r;
        const y = 110 + Math.sin(a) * r;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // Wavy mouth
    ctx.beginPath();
    ctx.moveTo(86, 172);
    ctx.bezierCurveTo(106, 152, 120, 192, 134, 172);
    ctx.bezierCurveTo(148, 152, 162, 192, 174, 172);
    ctx.stroke();
  } else if (preset === 'soul') {
    // Soul left the body (X_X + pale blue gloom stripes)
    ctx.fillStyle = 'rgba(72, 118, 200, 0.35)';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(36 + i * 34, 18, 12, 58);
    }
    ctx.lineWidth = 10;
    const drawX = (cx, cy) => {
      ctx.beginPath();
      ctx.moveTo(cx - 18, cy - 18); ctx.lineTo(cx + 18, cy + 18);
      ctx.moveTo(cx + 18, cy - 18); ctx.lineTo(cx - 18, cy + 18);
      ctx.stroke();
    };
    drawX(86, 118);
    drawX(170, 118);
    // Drool mouth
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(128, 178, 28, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (preset === 'boss') {
    // Angry boss eyebrows + fierce stare
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(58, 86); ctx.lineTo(110, 108);
    ctx.moveTo(198, 86); ctx.lineTo(146, 108);
    ctx.stroke();
    ctx.fillStyle = '#16202e';
    ctx.beginPath();
    ctx.arc(88, 122, 11, 0, Math.PI * 2);
    ctx.arc(168, 122, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(92, 178);
    ctx.quadraticCurveTo(128, 154, 164, 178);
    ctx.stroke();
  }
}

/**
 * Load a real 2D photo/WebP cutout as a crisp sRGB texture for 3D collage gags.
 */
export function loadPhotoTexture(url) {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(url);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a 2D cutout billboard (plane or always-facing Sprite) in 3D space.
 */
export function createBillboard(texture, width = 1, height = 1, alwaysFaceCamera = true) {
  if (alwaysFaceCamera) {
    const sprite = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, transparent: true })
    );
    sprite.scale.set(width, height, 1);
    return sprite;
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, side: THREE.DoubleSide })
  );
  return mesh;
}

/**
 * Zounoashi-style modular low-poly articulated person!
 * Supports dynamic proportion tuning (normal / giant-head / noodle-tall) and 2D face stickers.
 */
export function createPerson(options = {}) {
  const {
    shirtColor = 0xffffff,
    pantsColor = 0x263244,
    skinColor = 0xffd5b5,
    hairColor = 0x1e2430,
    tieColor = 0xe0483e,
    shoeColor = 0x1b2029,
    facePreset = 'calm',
    headScale = 1.15,
    bodyScale = [1, 1, 1],
    glasses = true,
  } = options;

  const group = new THREE.Group();
  const body = new THREE.Group();
  group.add(body);

  const skinM = mat(skinColor, { roughness: 0.78 });
  const shirtM = mat(shirtColor, { roughness: 0.8 });
  const pantsM = mat(pantsColor, { roughness: 0.85 });
  const hairM = toonMat(hairColor);
  const tieM = mat(tieColor, { roughness: 0.6 });
  const shoeM = mat(shoeColor, { roughness: 0.6 });

  // Torso (slightly tapered low-poly capsule/box)
  const torso = new THREE.Group();
  torso.position.y = 1.12;
  body.add(torso);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.76, 0.38), shirtM);
  chest.position.y = 0.08;
  torso.add(chest);

  // Tie
  if (tieColor !== null) {
    const tieKnot = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.1, 0.06), tieM);
    tieKnot.position.set(0, 0.36, 0.2);
    torso.add(tieKnot);
    const tieBlade = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.44, 4), tieM);
    tieBlade.rotation.z = Math.PI;
    tieBlade.rotation.y = Math.PI / 4;
    tieBlade.position.set(0, 0.12, 0.2);
    torso.add(tieBlade);
  }

  // Pelvis
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.22, 0.36), pantsM);
  pelvis.position.y = -0.34;
  torso.add(pelvis);

  // Head group (pivots at neck)
  const head = new THREE.Group();
  head.position.set(0, 0.52, 0);
  head.scale.setScalar(headScale);
  torso.add(head);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 14), skinM);
  headMesh.position.y = 0.34;
  headMesh.scale.set(1, 1.04, 0.96);
  head.add(headMesh);

  // Hair cap (low-poly blocky bangs lifted above eyes so 2D face stickers stay super readable)
  const hairTop = new THREE.Mesh(
    new THREE.SphereGeometry(0.375, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.43),
    hairM
  );
  hairTop.position.set(0, 0.39, -0.02);
  head.add(hairTop);

  // Sideburns/cowlick for character
  const cowlick = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.24, 5), hairM);
  cowlick.position.set(0.08, 0.8, 0.04);
  cowlick.rotation.z = -0.35;
  head.add(cowlick);

  // 2D sticker face plane mounted right on front of the head
  const faceMat = new THREE.MeshBasicMaterial({
    map: createFaceTexture(facePreset),
    transparent: true,
    depthWrite: false,
  });
  const facePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.54), faceMat);
  facePlate.position.set(0, 0.31, 0.36);
  head.add(facePlate);

  // Optional goofy low-poly glasses
  if (glasses) {
    const frameM = mat(0x16202e, { roughness: 0.4, metalness: 0.3 });
    const glassGroup = new THREE.Group();
    glassGroup.position.set(0, 0.33, 0.372);
    for (const sx of [-0.125, 0.125]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.011, 6, 12), frameM);
      rim.position.x = sx;
      glassGroup.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.014, 0.02), frameM);
    glassGroup.add(bridge);
    head.add(glassGroup);
  }

  // Arms (pivoting at shoulders)
  function makeArm(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.44, 0.38, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.085, 0.54, 8), shirtM);
    sleeve.position.y = -0.25;
    pivot.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), skinM);
    hand.position.y = -0.55;
    pivot.add(hand);
    torso.add(pivot);
    return pivot;
  }
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs (pivoting at hips)
  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.18, 0.72, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.62, 8), pantsM);
    leg.position.y = -0.31;
    pivot.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.13, 0.32), shoeM);
    shoe.position.set(0, -0.65, 0.06);
    pivot.add(shoe);
    body.add(pivot);
    return pivot;
  }
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  body.scale.set(...bodyScale);
  enableShadows(group, true, true);

  return {
    group,
    parts: { body, torso, head, facePlate, leftArm, rightArm, leftLeg, rightLeg },

    setFace(presetOrTexture) {
      if (faceMat.map && faceMat.map.image instanceof HTMLCanvasElement) {
        faceMat.map.dispose();
      }
      faceMat.map = typeof presetOrTexture === 'string' || typeof presetOrTexture === 'function'
        ? createFaceTexture(presetOrTexture)
        : presetOrTexture;
      faceMat.needsUpdate = true;
    },

    setProportions(mode) {
      if (mode === 'normal') {
        head.scale.setScalar(1.05);
        body.scale.set(1, 1, 1);
      } else if (mode === 'bighead') {
        head.scale.setScalar(1.75);
        body.scale.set(0.95, 0.88, 0.95);
      } else if (mode === 'noodle') {
        head.scale.set(0.82, 1.35, 0.82);
        body.scale.set(0.76, 1.48, 0.76);
      } else if (mode === 'wide') {
        head.scale.set(1.45, 0.92, 1.2);
        body.scale.set(1.55, 0.85, 1.2);
      }
    },
  };
}

/**
 * Low-poly office desk + laptop + coffee mug prop bundle built purely from code.
 */
export function createOfficeDesk() {
  const desk = new THREE.Group();

  const woodM = mat(0xd8b182, { roughness: 0.75 });
  const legM = mat(0x2c3645, { roughness: 0.55, metalness: 0.2 });

  // Tabletop
  const top = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.12, 1.2), woodM);
  top.position.y = 1.02;
  desk.add(top);

  // 4 legs
  for (const [x, z] of [[-1.12, -0.48], [1.12, -0.48], [-1.12, 0.48], [1.12, 0.48]]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 1.0, 0.09), legM);
    leg.position.set(x, 0.5, z);
    desk.add(leg);
  }

  // Laptop
  const laptop = new THREE.Group();
  laptop.position.set(-0.08, 1.08, 0.06);
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.5), mat(0x8894a4, { metalness: 0.35, roughness: 0.4 }));
  laptop.add(base);

  const screenPivot = new THREE.Group();
  screenPivot.position.set(0, 0.02, -0.24);
  screenPivot.rotation.x = -0.35;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.46, 0.03), mat(0x7c8898, { metalness: 0.35, roughness: 0.4 }));
  lid.position.y = 0.23;
  screenPivot.add(lid);

  // Fake spreadsheet / game screen texture
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = 256;
  screenCanvas.height = 160;
  const sctx = screenCanvas.getContext('2d');
  const screenTex = new THREE.CanvasTexture(screenCanvas);
  screenTex.colorSpace = THREE.SRGBColorSpace;

  function drawScreen(mode) {
    if (mode === 'work') {
      // Fake Excel sheet!
      sctx.fillStyle = '#f8fafc';
      sctx.fillRect(0, 0, 256, 160);
      sctx.fillStyle = '#1f7a4d';
      sctx.fillRect(0, 0, 256, 26);
      sctx.fillStyle = '#fff';
      sctx.font = 'bold 14px sans-serif';
      sctx.fillText('Q4_KPI_FINAL_v9.xlsx', 10, 18);
      sctx.strokeStyle = '#cbd5e1';
      for (let y = 26; y < 160; y += 22) {
        sctx.beginPath(); sctx.moveTo(0, y); sctx.lineTo(256, y); sctx.stroke();
      }
      for (let x = 0; x < 256; x += 64) {
        sctx.beginPath(); sctx.moveTo(x, 26); sctx.lineTo(x, 160); sctx.stroke();
      }
      sctx.fillStyle = '#334155';
      sctx.font = '12px monospace';
      sctx.fillText('99.4%', 12, 43);
      sctx.fillText('OK', 76, 65);
      sctx.fillText('128,400', 140, 87);
    } else {
      // Slacking game screen!
      sctx.fillStyle = '#1b263b';
      sctx.fillRect(0, 0, 256, 160);
      sctx.fillStyle = '#f4a261';
      sctx.fillRect(18, 114, 220, 28);
      sctx.fillStyle = '#ffd166';
      sctx.beginPath();
      sctx.arc(128, 72, 26, 0, Math.PI * 2);
      sctx.fill();
      sctx.fillStyle = '#ffffff';
      sctx.font = 'bold 18px sans-serif';
      sctx.fillText('MOYU GAME!', 68, 34);
    }
    screenTex.needsUpdate = true;
  }
  drawScreen('slack');

  const display = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 0.4),
    new THREE.MeshBasicMaterial({ map: screenTex })
  );
  display.position.set(0, 0.23, 0.018);
  screenPivot.add(display);
  laptop.add(screenPivot);
  desk.add(laptop);

  // Coffee mug
  const mug = new THREE.Group();
  mug.position.set(0.78, 1.08, 0.16);
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.22, 12), mat(0xf6f3ec));
  cup.position.y = 0.11;
  mug.add(cup);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.095, 12), mat(0x4b2c1a, { roughness: 0.35 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.215;
  mug.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.02, 6, 10, Math.PI), mat(0xf6f3ec));
  handle.rotation.z = -Math.PI / 2;
  handle.position.set(0.11, 0.11, 0);
  mug.add(handle);
  desk.add(mug);

  // Messy paper stack
  const stack = new THREE.Group();
  stack.position.set(-0.84, 1.08, -0.1);
  for (let i = 0; i < 4; i++) {
    const sheet = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.46), mat(i % 2 === 0 ? 0xffffff : 0xf4f1e8));
    sheet.position.y = 0.02 + i * 0.036;
    sheet.rotation.y = (i - 1.5) * 0.11;
    stack.add(sheet);
  }
  desk.add(stack);

  enableShadows(desk, true, true);
  return { group: desk, setScreenMode: drawScreen };
}

/**
 * Low-poly rolling office swivel chair.
 */
export function createSwivelChair(color = 0x2f6df6) {
  const chair = new THREE.Group();
  const seatM = mat(color, { roughness: 0.75 });
  const metalM = mat(0x2a3342, { roughness: 0.45, metalness: 0.4 });

  // Seat cushion + backrest inside a spinning pivot
  const swivel = new THREE.Group();
  chair.add(swivel);

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.12, 0.72), seatM);
  seat.position.y = 0.68;
  swivel.add(seat);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.82, 0.12), seatM);
  back.position.set(0, 1.12, -0.32);
  back.rotation.x = -0.08;
  swivel.add(back);

  // Center pole
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.54, 8), metalM);
  pole.position.y = 0.36;
  chair.add(pole);

  // 5-star caster legs
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.44), metalM);
    arm.position.set(Math.sin(angle) * 0.2, 0.11, Math.cos(angle) * 0.2);
    arm.rotation.y = angle;
    chair.add(arm);

    const wheel = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), metalM);
    wheel.position.set(Math.sin(angle) * 0.38, 0.055, Math.cos(angle) * 0.38);
    chair.add(wheel);
  }

  enableShadows(chair, true, true);
  return { group: chair, swivel };
}
