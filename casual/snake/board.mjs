import { COLUMNS, ROWS, WARNING_MS, sameCell } from './rules.mjs';
import { createStage } from '../../shared/3d/stage.js';
import { mat, toonMat, enableShadows, createFaceTexture } from '../../shared/3d/primitives.js';
import { createJuice } from '../../shared/3d/juice.js';

const TILE = 1;
const HALF_W = COLUMNS / 2;
const HALF_H = ROWS / 2;

function cellToWorld(cell) {
  return {
    x: (cell.x + 0.5 - HALF_W) * TILE,
    z: (cell.y + 0.5 - HALF_H) * TILE,
  };
}

function easedProgress(elapsed, duration) {
  const progress = Math.min(1, Math.max(0, elapsed / duration));
  return 1 - (1 - progress) ** 2;
}

function lerpCell(from, to, progress) {
  return {
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress,
  };
}

function lerpAngle(current, target, alpha) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * alpha;
}

/**
 * Create a crisp checkered meadow texture for the 20x14 arena top.
 */
function createMeadowTexture(THREE) {
  const cellPx = 48;
  const canvas = document.createElement('canvas');
  canvas.width = COLUMNS * cellPx;
  canvas.height = ROWS * cellPx;
  const ctx = canvas.getContext('2d');

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLUMNS; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#a8db7e' : '#99cf70';
      ctx.fillRect(x * cellPx, y * cellPx, cellPx, cellPx);
      // Subtle crisp grid hairlines for effortless tile reading
      ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.fillRect(x * cellPx, y * cellPx, cellPx, 1.5);
      ctx.fillRect(x * cellPx, y * cellPx, 1.5, cellPx);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Create chevron danger tile textures (1 arrow for tile 1, 2 arrows for tile 2).
 */
function createWarningTexture(THREE, arrowCount, urgent) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = urgent ? '#e63946' : '#c94a38';
  ctx.fillRect(0, 0, 128, 128);

  // Dashed bright warning border
  ctx.strokeStyle = urgent ? '#ffe5b4' : '#ffb8a1';
  ctx.lineWidth = 7;
  ctx.setLineDash([14, 10]);
  ctx.strokeRect(10, 10, 108, 108);
  ctx.setLineDash([]);

  // Direction chevrons pointing +X
  ctx.strokeStyle = '#fff5d6';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let i = 0; i < arrowCount; i++) {
    const ox = arrowCount === 1 ? 56 : 36 + i * 32;
    ctx.beginPath();
    ctx.moveTo(ox - 12, 38);
    ctx.lineTo(ox + 12, 64);
    ctx.lineTo(ox - 12, 90);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Build the chunky low-poly 3D tabletop meadow diorama + wooden fence + corner props.
 */
function buildArena(THREE) {
  const arena = new THREE.Group();

  // Warm cream studio ground beneath the floating tabletop
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200),
    mat(0xebe5d5, { roughness: 0.95, metalness: 0 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.68;
  floor.receiveShadow = true;
  arena.add(floor);

  // Grass tabletop slab
  const meadowTex = createMeadowTexture(THREE);
  const sideSoil = mat(0x7d5836, { roughness: 0.88 });
  const topGrass = new THREE.MeshStandardMaterial({
    map: meadowTex,
    roughness: 0.84,
    metalness: 0.02,
  });
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(COLUMNS, 0.56, ROWS),
    [sideSoil, sideSoil, topGrass, sideSoil, sideSoil, sideSoil]
  );
  slab.position.y = -0.28;
  slab.receiveShadow = true;
  slab.castShadow = true;
  arena.add(slab);

  // Low-poly wooden rail rim around all 4 edges
  const woodM = mat(0xb27e4c, { roughness: 0.78 });
  const postM = mat(0x8c5e34, { roughness: 0.8 });
  const railH = 0.28;
  const railThick = 0.36;

  const northRail = new THREE.Mesh(new THREE.BoxGeometry(COLUMNS + railThick * 2, railH, railThick), woodM);
  northRail.position.set(0, railH / 2 - 0.02, -HALF_H - railThick / 2);
  arena.add(northRail);

  const southRail = northRail.clone();
  southRail.position.z = HALF_H + railThick / 2;
  arena.add(southRail);

  const westRail = new THREE.Mesh(new THREE.BoxGeometry(railThick, railH, ROWS), woodM);
  westRail.position.set(-HALF_W - railThick / 2, railH / 2 - 0.02, 0);
  arena.add(westRail);

  const eastRail = westRail.clone();
  eastRail.position.x = HALF_W + railThick / 2;
  arena.add(eastRail);

  // Corner wooden posts
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 0.5), postM);
      post.position.set(sx * (HALF_W + 0.18), 0.18, sz * (HALF_H + 0.18));
      arena.add(post);
    }
  }

  // Cute tiny decorative low-poly bushes tucked tight outside the arena fence
  const bushM = toonMat(0x5da649);
  const flowerColors = [0xffd166, 0xff7b7b, 0xffffff];
  const bushSpots = [
    [-(HALF_W + 0.85), -(HALF_H - 1.4), 0.56],
    [-(HALF_W + 0.92), HALF_H - 2.6, 0.52],
    [HALF_W + 0.85, -(HALF_H - 2.4), 0.56],
    [HALF_W + 0.9, HALF_H - 1.8, 0.54],
    [-(HALF_W * 0.56), -(HALF_H + 0.85), 0.48],
    [HALF_W * 0.62, -(HALF_H + 0.85), 0.5],
  ];
  bushSpots.forEach(([bx, bz, s], i) => {
    const cluster = new THREE.Group();
    cluster.position.set(bx, -0.42, bz);
    const b1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.58 * s, 0), bushM);
    b1.position.y = 0.25 * s;
    cluster.add(b1);
    const b2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42 * s, 0), toonMat(0x74bc55));
    b2.position.set(0.32 * s, 0.16 * s, 0.18 * s);
    cluster.add(b2);
    const flower = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14 * s, 0),
      mat(flowerColors[i % flowerColors.length], { roughness: 0.45 })
    );
    flower.position.set(-0.12 * s, 0.62 * s, 0.22 * s);
    cluster.add(flower);
    arena.add(cluster);
  });

  enableShadows(arena, true, true);
  return arena;
}

/**
 * Build the player: a goofy low-poly 3D red apple with tiny running legs and a 2D face sticker!
 */
function buildApple(THREE) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Glossy plump red apple (slightly oversized for goofy toy charm!)
  const appleM = mat(0xf03e3e, { roughness: 0.32, metalness: 0.06 });
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.49, 18, 14), appleM);
  sphere.scale.set(1.08, 0.95, 1.04);
  sphere.position.y = 0.58;
  body.add(sphere);

  // Crisp highlight dot
  const gloss = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xffd1c4 })
  );
  gloss.scale.set(1.1, 0.6, 0.4);
  gloss.position.set(-0.21, 0.78, 0.38);
  body.add(gloss);

  // Brown stem
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.26, 6), mat(0x6e4323));
  stem.position.set(0, 1.08, 0);
  stem.rotation.z = -0.14;
  body.add(stem);

  // Bright green leaf
  const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.19, 8, 6), toonMat(0x52c41a));
  leaf.scale.set(1.4, 0.35, 0.8);
  leaf.position.set(0.2, 1.13, 0.02);
  leaf.rotation.z = 0.38;
  body.add(leaf);

  // 2D expressive face sticker angled up clearly toward the steeper top-down camera!
  const faceCache = {
    smug: createFaceTexture('smug'),
    calm: createFaceTexture('calm'),
    shock: createFaceTexture('shock'),
    dizzy: createFaceTexture('dizzy'),
    soul: createFaceTexture('soul'),
  };
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceCache.smug,
    transparent: true,
    depthWrite: false,
  });
  const facePlate = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.7), faceMat);
  facePlate.position.set(0, 0.84, 0.34);
  facePlate.rotation.x = -0.92;
  body.add(facePlate);

  // Tiny cartoon running legs!
  const legM = mat(0x1f2937, { roughness: 0.7 });
  const shoeM = mat(0xffd166, { roughness: 0.5 });

  function makeLeg(side) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, 0.22, 0);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.18, 6), legM);
    leg.position.y = -0.09;
    pivot.add(leg);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.18), shoeM);
    shoe.position.set(0, -0.18, 0.04);
    pivot.add(shoe);
    body.add(pivot);
    return pivot;
  }

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  enableShadows(root, true, true);
  let currentFace = 'smug';

  return {
    root,
    body,
    leftLeg,
    rightLeg,
    setFace(name) {
      if (currentFace === name || !faceCache[name]) return;
      currentFace = name;
      faceMat.map = faceCache[name];
      faceMat.needsUpdate = true;
    },
  };
}

/**
 * Build the hungry low-poly 3D snake (big googly eyes, flickering forked tongue, angry brows).
 */
function buildSnake(THREE) {
  const group = new THREE.Group();

  // Head assembly (high-contrast deep emerald so the snake pops sharply off the bright grass!)
  const head = new THREE.Group();
  const headMainMat = mat(0x217a43, { roughness: 0.48 });
  const snout = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.72, 0.94), headMainMat);
  snout.position.set(0.06, 0.4, 0);
  head.add(snout);

  // Rounded nose cap
  const noseCap = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), headMainMat);
  noseCap.scale.set(0.85, 0.76, 1.02);
  noseCap.position.set(0.46, 0.38, 0);
  head.add(noseCap);

  // Articulated wide-open mouth (lower jaw + dark-red inner throat that gapes when chasing/pouncing!)
  const mouthCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.42, 0.72),
    mat(0x9e1c24, { roughness: 0.75 })
  );
  mouthCavity.position.set(0.42, 0.24, 0);
  head.add(mouthCavity);

  const jawPivot = new THREE.Group();
  jawPivot.position.set(0.12, 0.16, 0);
  const jawOuter = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.86), mat(0x1b6637, { roughness: 0.5 }));
  jawOuter.position.set(0.34, -0.05, 0);
  jawPivot.add(jawOuter);
  const jawInner = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.08, 0.74), mat(0xe03b43, { roughness: 0.55 }));
  jawInner.position.set(0.34, 0.04, 0);
  jawPivot.add(jawInner);
  head.add(jawPivot);

  // Giant popping 3D googly eyes!
  const whiteM = mat(0xfffdf5, { roughness: 0.22 });
  const pupilM = mat(0x16202e, { roughness: 0.2 });
  const pupils = [];
  for (const sz of [-0.29, 0.29]) {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(0.26, 0.82, sz);
    const eyeball = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), whiteM);
    eyeSocket.add(eyeball);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), pupilM);
    pupil.position.set(0.17, 0.05, 0);
    eyeSocket.add(pupil);
    pupils.push(pupil);
    head.add(eyeSocket);
  }

  // Angry cartoon eyebrows (visible during pounce!)
  const browGroup = new THREE.Group();
  const browM = mat(0x16202e, { roughness: 0.5 });
  for (const sz of [-0.28, 0.28]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.36), browM);
    brow.position.set(0.36, 1.07, sz);
    brow.rotation.x = sz > 0 ? 0.38 : -0.38;
    browGroup.add(brow);
  }
  browGroup.visible = false;
  head.add(browGroup);

  // Flickering forked red tongue
  const tongue = new THREE.Group();
  tongue.position.set(0.84, 0.3, 0);
  const tongueM = mat(0xf03e4d, { roughness: 0.4 });
  const tongueBase = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.055, 0.12), tongueM);
  tongueBase.position.x = 0.16;
  tongue.add(tongueBase);
  for (const sz of [-0.08, 0.08]) {
    const fork = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.06), tongueM);
    fork.position.set(0.38, 0, sz);
    fork.rotation.y = sz > 0 ? -0.45 : 0.45;
    tongue.add(fork);
  }
  head.add(tongue);

  enableShadows(head, true, true);
  group.add(head);

  // Dynamic body segment pool (rich emerald + jade stripes with bright yellow dorsal scales)
  const segGeo = new THREE.SphereGeometry(0.46, 12, 10);
  const segMatA = mat(0x1e6f3d, { roughness: 0.58 });
  const segMatB = mat(0x2d8f4e, { roughness: 0.58 });
  const bellySpotGeo = new THREE.BoxGeometry(0.26, 0.09, 0.26);
  const bellySpotMat = mat(0xffe066, { roughness: 0.6 });
  const segments = [];

  function ensureSegments(count) {
    while (segments.length < count) {
      const idx = segments.length;
      const seg = new THREE.Mesh(segGeo, idx % 2 === 0 ? segMatA : segMatB);
      seg.castShadow = true;
      seg.receiveShadow = true;
      const stripe = new THREE.Mesh(bellySpotGeo, bellySpotMat);
      stripe.position.y = 0.36;
      seg.add(stripe);
      group.add(seg);
      segments.push(seg);
    }
    for (let i = 0; i < segments.length; i++) {
      segments[i].visible = i < count;
    }
  }

  return {
    group,
    head,
    headMainMat,
    jawPivot,
    browGroup,
    tongue,
    pupils,
    segments,
    ensureSegments,
  };
}

/**
 * Build the spinning golden growth fruit (what makes the snake grow longer).
 */
function buildFruit(THREE) {
  const group = new THREE.Group();

  const gem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.34, 0),
    mat(0xf5b731, { roughness: 0.28, metalness: 0.18, flatShading: true })
  );
  gem.position.y = 0.46;
  group.add(gem);

  const crown = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.22, 5), toonMat(0x5eb846));
  crown.position.y = 0.84;
  group.add(crown);

  // Subtle golden ground ring
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.28, 0.39, 18),
    new THREE.MeshBasicMaterial({ color: 0xffe066, side: THREE.DoubleSide, transparent: true, opacity: 0.65 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.025;
  group.add(ring);

  enableShadows(group, true, false);
  return { group, gem, crown, ring };
}

/**
 * Build the 2 reusable 3D pulsing red warning tiles for the snake's pounce path.
 */
function buildWarningPads(THREE) {
  const pads = [];
  const geo = new THREE.BoxGeometry(0.94, 0.07, 0.94);

  for (let i = 0; i < 2; i++) {
    const texCalm = createWarningTexture(THREE, i + 1, false);
    const texUrgent = createWarningTexture(THREE, i + 1, true);
    const sideMat = mat(0xa82828, { roughness: 0.5 });
    const topMat = new THREE.MeshBasicMaterial({ map: texCalm });
    const mesh = new THREE.Mesh(geo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
    mesh.visible = false;
    mesh.position.y = 0.04;
    pads.push({ mesh, topMat, texCalm, texUrgent });
  }
  return pads;
}

/**
 * 3D board renderer powered by shared/3d/ (stage + primitives + juice).
 * Drop-in replacement for the old 2D canvas renderer, plus tactile juice triggers!
 */
export function boardRenderer(container) {
  const stage = createStage(container, {
    bg: 0xebe5d5,
    fog: { color: 0xebe5d5, near: 48, far: 115 },
    fov: 38,
    far: 180,
    cameraPos: [0, 18.5, 13.8],
    lookAt: [0, -0.2, 0.5],
    shadows: true,
    maxDpr: 2,
  });

  const { THREE, scene, camera, lights } = stage;
  const juice = createJuice(stage);

  // Expand directional shadow frustum so the entire 20x14 meadow tabletop gets crisp shadows
  lights.sun.position.set(8, 22, 12);
  if (lights.sun.castShadow) {
    const d = Math.max(HALF_W, HALF_H) + 4.5;
    lights.sun.shadow.camera.left = -d;
    lights.sun.shadow.camera.right = d;
    lights.sun.shadow.camera.top = d;
    lights.sun.shadow.camera.bottom = -d;
    lights.sun.shadow.camera.far = 62;
    lights.sun.shadow.camera.updateProjectionMatrix();
  }

  // Add arena, warning pads, multiple golden growth fruits, snake, and player apple
  scene.add(buildArena(THREE));

  const warningPads = buildWarningPads(THREE);
  warningPads.forEach(p => scene.add(p.mesh));

  const fruitPool = [buildFruit(THREE), buildFruit(THREE)];
  fruitPool.forEach(f => {
    f.group.visible = false;
    scene.add(f.group);
  });

  const snakeObj = buildSnake(THREE);
  scene.add(snakeObj.group);

  const appleObj = buildApple(THREE);
  scene.add(appleObj.root);

  // Exact bounding-box projection fit: steep top-down (~78 deg) & maximum viewport fill without clipping!
  const outerW = HALF_W + 0.46;
  const outerH = HALF_H + 0.46;
  const fitCorners = [
    new THREE.Vector3(-outerW, 0.44, -outerH),
    new THREE.Vector3(outerW, 0.44, -outerH),
    new THREE.Vector3(-outerW, 0.44, outerH),
    new THREE.Vector3(outerW, 0.44, outerH),
    new THREE.Vector3(-outerW, 0, -outerH),
    new THREE.Vector3(outerW, 0, -outerH),
    new THREE.Vector3(-outerW, 0, outerH),
    new THREE.Vector3(outerW, 0, outerH),
  ];
  const projVec = new THREE.Vector3();

  function fitCamera() {
    const w = Math.max(container.clientWidth || window.innerWidth || 1, 1);
    const h = Math.max(container.clientHeight || window.innerHeight || 1, 1);
    const aspect = w / h;
    const isPortrait = aspect < 1;

    // Steep bird's-eye diorama angle so the board is huge, crisp, and minimally foreshortened
    const dirY = isPortrait ? 2.85 : 2.55;
    const dirZ = isPortrait ? 0.45 : 0.56;
    const dirLen = Math.hypot(dirY, dirZ);
    const sinPitch = dirY / dirLen;
    const cosPitch = dirZ / dirLen;
    const lookZ = isPortrait ? 0 : -0.14;

    const maxNdcX = isPortrait ? 0.965 : 0.96;
    const maxNdcY = isPortrait ? 0.94 : 0.935;

    let lo = 10;
    let hi = 120;
    for (let iter = 0; iter < 18; iter++) {
      const mid = (lo + hi) * 0.5;
      camera.position.set(0, sinPitch * mid, cosPitch * mid + lookZ);
      camera.lookAt(0, -0.05, lookZ);
      camera.updateMatrixWorld();

      let fits = true;
      for (const c of fitCorners) {
        projVec.copy(c).project(camera);
        if (Math.abs(projVec.x) > maxNdcX || Math.abs(projVec.y) > maxNdcY) {
          fits = false;
          break;
        }
      }
      if (fits) hi = mid;
      else lo = mid;
    }

    const dist = hi;
    stage.setCamera(
      [0, sinPitch * dist, cosPitch * dist + lookZ],
      [0, -0.05, lookZ]
    );

    if (scene.fog) {
      scene.fog.near = dist * 1.5;
      scene.fog.far = dist * 2.7;
    }
  }
  fitCamera();

  let currentRound = null;
  let headAngle = 0;
  let lastPlayerMovedAt = -Infinity;
  let appleFacing = 0;
  let legPhase = 0;

  function syncScene(dt, t) {
    const round = currentRound;
    if (!round) return;

    // 1. Warning pads
    if (round.pounce) {
      const { pounce } = round;
      const urgency = Math.min(1, Math.max(0, 1 - (pounce.strikesAt - round.now) / WARNING_MS));
      const urgent = urgency >= 0.62;
      const angle = -Math.atan2(pounce.direction.y, pounce.direction.x);
      const remaining = pounce.route.slice(pounce.steps);

      warningPads.forEach((pad, idx) => {
        const cell = remaining[idx];
        if (!cell) {
          pad.mesh.visible = false;
          return;
        }
        pad.mesh.visible = true;
        const pos = cellToWorld(cell);
        const pulse = Math.sin(t * (urgent ? 28 : 14)) * 0.02;
        pad.mesh.position.set(pos.x, 0.045 + urgency * 0.04 + pulse, pos.z);
        pad.mesh.rotation.y = angle;
        const targetTex = urgent ? pad.texUrgent : pad.texCalm;
        if (pad.topMat.map !== targetTex) {
          pad.topMat.map = targetTex;
          pad.topMat.needsUpdate = true;
        }
      });
    } else {
      warningPads.forEach(p => { p.mesh.visible = false; });
    }

    // 2. Golden growth fruits (supports multiple fruits simultaneously)
    const activeFruits = Array.isArray(round.fruits)
      ? round.fruits
      : (round.fruit ? [round.fruit] : []);
    while (fruitPool.length < activeFruits.length) {
      const extra = buildFruit(THREE);
      scene.add(extra.group);
      fruitPool.push(extra);
    }
    for (let i = 0; i < fruitPool.length; i++) {
      const fruitObj = fruitPool[i];
      const cell = activeFruits[i];
      if (!cell) {
        fruitObj.group.visible = false;
        continue;
      }
      fruitObj.group.visible = true;
      const phase = i * 1.9;
      const fPos = cellToWorld(cell);
      fruitObj.group.position.set(fPos.x, 0, fPos.z);
      fruitObj.gem.position.y = 0.46 + Math.sin(t * 4.2 + phase) * 0.08;
      fruitObj.gem.rotation.y = t * 2.2 + phase;
      fruitObj.crown.position.y = 0.84 + Math.sin(t * 4.2 + phase) * 0.08;
      fruitObj.crown.rotation.y = t * 2.2 + phase;
      const ringScale = 0.92 + Math.sin(t * 5 + phase) * 0.1;
      fruitObj.ring.scale.setScalar(ringScale);
    }

    // 3. Snake interpolation & comical animation
    const snakeProg = easedProgress(round.now - round.snakeMovedAt, round.snakeMotionMs);
    const points = round.snake.map((cell, i) => {
      const prev = round.lastSnake[i] ?? round.lastSnake.at(-1);
      return cellToWorld(lerpCell(prev, cell, snakeProg));
    });

    const headPos = points[0];
    const dir = round.pounce?.direction ?? round.direction;
    const targetHeadAngle = -Math.atan2(dir.y, dir.x);
    headAngle = lerpAngle(headAngle, targetHeadAngle, Math.min(1, dt * 20));

    // Coil/vibrate during 500ms pounce warning!
    const isWarning = Boolean(round.pounce && round.pounce.steps === 0);
    const isStriking = Boolean(round.pounce && round.pounce.steps > 0);
    const shakeX = isWarning ? (Math.random() - 0.5) * 0.09 : 0;
    const shakeZ = isWarning ? (Math.random() - 0.5) * 0.09 : 0;
    const recoil = isWarning ? -0.14 : isStriking ? 0.12 : 0;

    snakeObj.head.position.set(
      headPos.x + Math.cos(-headAngle) * recoil + shakeX,
      isWarning ? 0.14 : 0,
      headPos.z + Math.sin(-headAngle) * recoil + shakeZ
    );
    snakeObj.head.rotation.y = headAngle;
    snakeObj.head.rotation.z = isWarning ? 0.16 : 0;

    // Color & facial rage cue (mouth gapes wide when pouncing or lunging close to the apple!)
    const headDistToApple = Math.abs(round.snake[0].x - round.player.x) + Math.abs(round.snake[0].y - round.player.y);
    snakeObj.headMainMat.color.setHex(round.pounce ? 0xf59f00 : 0x217a43);
    snakeObj.browGroup.visible = Boolean(round.pounce) || headDistToApple <= 3;
    const targetJawAngle = round.pounce ? -0.62 : (headDistToApple <= 3 ? -0.34 : -0.06);
    snakeObj.jawPivot.rotation.z += (targetJawAngle - snakeObj.jawPivot.rotation.z) * Math.min(1, dt * 16);

    // Flickering forked tongue
    const tongueFlick = round.pounce || Math.sin(t * 5.2) > 0.45;
    snakeObj.tongue.visible = tongueFlick;
    snakeObj.tongue.scale.x = 0.75 + Math.abs(Math.sin(t * 22)) * 0.55;

    // Body segments (smoothly taper toward tail + subtle slither bob)
    const bodyPts = points.slice(1);
    snakeObj.ensureSegments(bodyPts.length);
    for (let i = 0; i < bodyPts.length; i++) {
      const seg = snakeObj.segments[i];
      const pt = bodyPts[i];
      const taper = 1 - (i / Math.max(bodyPts.length + 2, 1)) * 0.36;
      const wave = Math.sin(t * 8 - i * 0.8) * 0.03;
      seg.position.set(pt.x, 0.36 * taper + wave, pt.z);
      seg.scale.set(taper * 1.06, taper * 0.92, taper * 1.06);
    }

    // 4. Player Apple animation
    appleObj.root.visible = round.alive;
    if (round.alive) {
      const appleProg = easedProgress(round.now - round.playerMovedAt, 95);
      const aCell = lerpCell(round.lastPlayer, round.player, appleProg);
      const aPos = cellToWorld(aCell);

      // Hop arc whenever moving between tiles!
      const hopArc = appleProg < 1 ? Math.sin(appleProg * Math.PI) * 0.42 : 0;
      const idleBob = appleProg >= 1 ? Math.sin(t * 5.4) * 0.035 : 0;
      appleObj.root.position.set(aPos.x, hopArc + idleBob, aPos.z);

      // Detect fresh step to kick legs & squash on hop
      if (round.playerMovedAt !== lastPlayerMovedAt) {
        lastPlayerMovedAt = round.playerMovedAt;
        legPhase += Math.PI;
        const dx = round.player.x - round.lastPlayer.x;
        if (dx !== 0) appleFacing = dx > 0 ? 0.22 : -0.22;
        juice.squash(appleObj.body, { sx: 1.24, sy: 0.78, sz: 1.24, duration: 0.2 });
      }

      // Scurry legs while hopping, relax when idle
      const kick = appleProg < 1 ? Math.sin(appleProg * Math.PI + legPhase) * 0.85 : Math.sin(t * 5.4) * 0.1;
      appleObj.leftLeg.rotation.x = kick;
      appleObj.rightLeg.rotation.x = -kick;
      appleObj.body.rotation.y += (appleFacing - appleObj.body.rotation.y) * Math.min(1, dt * 10);

      // Dynamic 2D sticker expression based on danger!
      const onRedTile = Boolean(round.pounce?.route.some(c => sameCell(c, round.player)));
      const headDist = Math.abs(round.snake[0].x - round.player.x) + Math.abs(round.snake[0].y - round.player.y);
      const justDodged = round.now - round.bonusAt < 1050;

      if (onRedTile || (round.pounce && headDist <= 3)) {
        appleObj.setFace('shock');
        appleObj.body.rotation.z = Math.sin(t * 36) * 0.12;
      } else if (justDodged) {
        appleObj.setFace('smug');
        appleObj.body.rotation.z = Math.sin(t * 16) * 0.16;
      } else if (headDist <= 2) {
        appleObj.setFace('shock');
        appleObj.body.rotation.z = Math.sin(t * 24) * 0.08;
      } else {
        appleObj.setFace('smug');
        appleObj.body.rotation.z *= 0.85;
      }

      // Make snake pupils track toward the apple!
      const toApple = new THREE.Vector3(aPos.x - headPos.x, 0, aPos.z - headPos.z);
      toApple.applyAxisAngle(new THREE.Vector3(0, 1, 0), -headAngle);
      toApple.normalize();
      for (const pupil of snakeObj.pupils) {
        pupil.position.set(
          0.11 + toApple.x * 0.07,
          0.04,
          toApple.z * 0.07
        );
      }
    }
  }

  stage.onUpdate(syncScene);

  return {
    canvas: stage.canvas,

    draw(round) {
      currentRound = round;
    },

    resize() {
      fitCamera();
    },

    getPlayerScreenPos(cell) {
      const p = cellToWorld(cell);
      return stage.projectToScreen(new THREE.Vector3(p.x, 0.5, p.z));
    },

    // Tactile 3D feedback hooks driven by game events in snake.mjs
    fxWarn() {
      juice.shake(0.12, 0.16);
    },

    fxStrike() {
      juice.shake(0.2, 0.18);
    },

    fxFruit(cell) {
      if (!cell) return;
      const p = cellToWorld(cell);
      juice.burst([p.x, 0.55, p.z], {
        count: 14,
        colors: [0xffd166, 0xfff3b0, 0xf59e0b, 0x88c946],
        speed: 3.8,
        life: 0.7,
      });
    },

    fxDodge(cell, labelText) {
      const p = cellToWorld(cell);
      juice.squash(appleObj.body, { sx: 0.78, sy: 1.35, sz: 0.78, duration: 0.34 });
      juice.burst([p.x, 0.85, p.z], {
        count: 22,
        colors: [0xffd166, 0x9be04a, 0x38bdf8, 0xff6b6b],
        speed: 4.8,
        life: 0.9,
      });
      if (labelText) {
        const pt = stage.projectToScreen(new THREE.Vector3(p.x, 1.35, p.z));
        juice.floatText(container, labelText, pt.x, pt.y, '#1f7a38');
      }
    },

    fxEaten(cell, labelText) {
      const p = cellToWorld(cell);
      juice.shake(0.45, 0.42);
      juice.burst([p.x, 0.65, p.z], {
        count: 30,
        colors: [0xe84a3c, 0xff8c7a, 0xfff3d6, 0x9be04a],
        speed: 5.5,
        life: 1.05,
        size: 1.25,
      });
      if (labelText) {
        const pt = stage.projectToScreen(new THREE.Vector3(p.x, 1.2, p.z));
        juice.floatText(container, labelText, pt.x, pt.y, '#d93838');
      }
    },

    destroy() {
      juice.destroy();
      stage.destroy();
    },
  };
}
