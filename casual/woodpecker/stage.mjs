import {
  EXTRACT_DURATION_MS,
  getHoleProgress,
  isBugPeeking,
} from './rules.mjs';
import { createStage } from '../../shared/3d/stage.js';
import { enableShadows, mat, toonMat } from '../../shared/3d/primitives.js';
import { createJuice } from '../../shared/3d/juice.js';

const TRUNK_X = 1.25;
const TRUNK_RADIUS = 0.8;
const HOLE_Y = 2.12;
// Hole sits on the front-left surface of the trunk so the beak & hole are NEVER hidden by trunk curvature!
const HOLE_LOCAL_X = -0.702;
const HOLE_LOCAL_Z = 0.284;
const HOLE_WORLD_X = TRUNK_X + HOLE_LOCAL_X;
const HOLE_WORLD_Z = HOLE_LOCAL_Z;
// Bird's feet stay permanently anchored on the front-left bark below the hole!
const GRIP_X = 0.53;
const GRIP_Y = 1.06;
const GRIP_Z = 0.284;

/**
 * Clean minimalist sky gradient backdrop (airy & uncluttered).
 */
function createSkyTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#a8dbff');
  grad.addColorStop(0.6, '#d9f0ff');
  grad.addColorStop(1.0, '#f3f7ee');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Minimal clean bark texture (soft subtle vertical streaks only).
 */
function createBarkTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#92603d';
  ctx.fillRect(0, 0, 128, 256);

  for (let i = 0; i < 14; i += 1) {
    const x = (i * 19.3) % 128;
    const w = 4 + (i % 3) * 3;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(66, 39, 20, 0.18)' : 'rgba(186, 134, 92, 0.14)';
    ctx.fillRect(x, 0, w, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Built-in full-card cartoon bug textures (used before player uploads a photo).
 */
function createDefaultBugTexture(THREE, variant = 'grub') {
  const w = 512;
  const h = 384;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  const palettes = {
    grub: { bg1: '#c6f68d', bg2: '#7bd84f', stripe: '#5eb838', cheek: '#ff8da1' },
    beetle: { bg1: '#ffe68c', bg2: '#f6b93b', stripe: '#d99322', cheek: '#ff7b7b' },
    caterpillar: { bg1: '#ffc4df', bg2: '#ff85b3', stripe: '#e05d90', cheek: '#ffe07d' },
  };
  const pal = palettes[variant] || palettes.grub;

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, pal.bg1);
  grad.addColorStop(1, pal.bg2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = pal.stripe;
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  for (const sx of [92, 168, 356, 430]) {
    ctx.beginPath();
    ctx.moveTo(sx, 26);
    ctx.quadraticCurveTo(sx + (sx < 256 ? -18 : 18), h / 2, sx, h - 26);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.beginPath();
  ctx.ellipse(w / 2, 54, 185, 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Goofy shocked eyes (matching snake's apple expression)
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#16202e';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.ellipse(196, 170, 44, 52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(316, 170, 44, 52, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#16202e';
  ctx.beginPath();
  ctx.arc(204, 174, 12, 0, Math.PI * 2);
  ctx.arc(308, 174, 12, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(156, 108); ctx.lineTo(222, 96);
  ctx.moveTo(356, 108); ctx.lineTo(290, 96);
  ctx.stroke();

  ctx.fillStyle = pal.cheek;
  ctx.globalAlpha = 0.58;
  ctx.beginPath();
  ctx.ellipse(134, 232, 26, 15, 0, 0, Math.PI * 2);
  ctx.ellipse(378, 232, 26, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#d93838';
  ctx.strokeStyle = '#16202e';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.ellipse(256, 274, 34, 42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ff98a4';
  ctx.beginPath();
  ctx.ellipse(256, 296, 20, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#4cc9ff';
  ctx.strokeStyle = '#16202e';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(418, 92);
  ctx.quadraticCurveTo(444, 136, 418, 152);
  ctx.quadraticCurveTo(392, 136, 418, 92);
  ctx.fill();
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return { texture: tex, aspect: w / h };
}

/**
 * Ultra-clean minimalist environment: flat pastel matte ground + 2 subtle distant clouds.
 * No fences, no bushes, no busy grid lines — full visual focus on bird, tree, and photo-bug!
 */
function buildMinimalEnvironment(THREE) {
  const env = new THREE.Group();

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 80),
    mat(0xb8df8e, { roughness: 0.94, metalness: 0 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  env.add(ground);

  // Just 2 soft, subtle low-poly clouds high in the distance
  const cloudM = toonMat(0xffffff, { roughness: 0.92 });
  const clouds = [];
  const cloudSpecs = [
    { x: -3.2, y: 4.5, z: -8.5, s: 0.92, speed: 0.08 },
    { x: 4.4, y: 5.0, z: -9.8, s: 0.78, speed: 0.06 },
  ];
  for (const spec of cloudSpecs) {
    const c = new THREE.Group();
    c.position.set(spec.x, spec.y, spec.z);
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.55 * spec.s, 0.56 * spec.s, 0.65 * spec.s), cloudM);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(0.88 * spec.s, 0.44 * spec.s, 0.58 * spec.s), cloudM);
    p2.position.set(-0.22 * spec.s, 0.36 * spec.s, 0);
    c.add(p1, p2);
    env.add(c);
    clouds.push({ mesh: c, speed: spec.speed });
  }

  return { env, clouds };
}

/**
 * Clean blocky/slightly-faceted toy tree trunk with a front-left tree hollow.
 */
function buildTree(THREE) {
  const root = new THREE.Group();
  root.position.set(TRUNK_X, 0, 0);

  const swayPivot = new THREE.Group();
  root.add(swayPivot);

  const barkTex = createBarkTexture(THREE);
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    roughness: 0.86,
    metalness: 0.01,
    flatShading: true,
  });
  const barkDarkMat = toonMat(0x74492b, { roughness: 0.88 });

  // Chunky 12-sided root flare
  const rootBase = new THREE.Mesh(
    new THREE.CylinderGeometry(TRUNK_RADIUS * 1.0, TRUNK_RADIUS * 1.26, 0.62, 12),
    barkMat
  );
  rootBase.position.y = 0.31;
  swayPivot.add(rootBase);

  // Main sturdy trunk (12-sided for clean blocky charm & predictable bark grip surface)
  const mainTrunk = new THREE.Mesh(
    new THREE.CylinderGeometry(TRUNK_RADIUS * 0.9, TRUNK_RADIUS * 1.02, 5.2, 12),
    barkMat
  );
  mainTrunk.position.y = 2.95;
  swayPivot.add(mainTrunk);

  // One stubby upper-right branch for silhouette balance
  const stubBranch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.95, 0.28), barkMat);
  stubBranch.position.set(0.88, 3.65, -0.08);
  stubBranch.rotation.z = -0.95;
  swayPivot.add(stubBranch);

  // Tree hollow placed on front-left surface so camera always sees the beak hitting cleanly!
  const holeGroup = new THREE.Group();
  holeGroup.position.set(HOLE_LOCAL_X, HOLE_Y, HOLE_LOCAL_Z);
  holeGroup.rotation.y = -1.16;
  swayPivot.add(holeGroup);

  const woodRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.068, 8, 12),
    toonMat(0xdcb481, { roughness: 0.8 })
  );
  holeGroup.add(woodRim);

  const holeVoid = new THREE.Mesh(
    new THREE.CircleGeometry(0.31, 12),
    new THREE.MeshBasicMaterial({ color: 0x1a0e07 })
  );
  holeVoid.position.z = 0.025;
  holeGroup.add(holeVoid);

  const crackRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.37, 0.036, 6, 10),
    barkDarkMat
  );
  crackRim.position.z = -0.01;
  holeGroup.add(crackRim);

  enableShadows(root, true, true);
  holeVoid.castShadow = false;

  return {
    root,
    swayPivot,
    holeGroup,
    setHole(progress) {
      const s = 0.22 + Math.pow(progress, 0.78) * 0.94;
      holeGroup.scale.set(s, s * 1.12, 1);
      woodRim.visible = progress > 0.04;
      holeVoid.visible = progress > 0.06;
    },
  };
}

/**
 * Quirky, boxy, slightly surreal Zounoashi-style 3D Woodpecker!
 * - Feet stay 100% clamped onto the tree trunk bark (never floating in mid-air!)
 * - Body hinges from the anchored ankles while a stiff plank tail braces against the lower bark
 * - Absurdly skinny, stretchy crank-neck topped with a disproportionately HUGE lopsided boxy head,
 *   wildly mismatched bulging googly eyes (one giant cheek-bulge, one tiny high forehead-peeker),
 *   crooked jagged red mohawk, and an angular 4-sided yellow chisel beak!
 */
function buildWoodpecker(THREE) {
  const root = new THREE.Group();

  const blackM = toonMat(0x20252d, { roughness: 0.56 });
  const darkM = toonMat(0x14181f, { roughness: 0.62 });
  const whiteM = toonMat(0xf8f8f4, { roughness: 0.54 });
  const redM = toonMat(0xe63946, { roughness: 0.48 });
  const beakM = toonMat(0xffc93c, { roughness: 0.42 });
  const clawM = toonMat(0xf0b429, { roughness: 0.52 });
  const eyeWhiteM = mat(0xffffff, { roughness: 0.22 });
  const pupilM = mat(0x111318, { roughness: 0.18 });

  // 1. Anchored claws built directly on `root` so they stay permanently locked onto the trunk bark!
  // Front & back foot positions follow the trunk's cylindrical curvature at GRIP_Z.
  const footSpecs = [
    { x: 0.085, y: 0.02, z: 0.15, yaw: -0.34 },  // Camera-facing foot hugging front-left bark
    { x: -0.032, y: -0.02, z: -0.15, yaw: 0.16 }, // Far foot hugging left bark
  ];
  for (const fp of footSpecs) {
    const footGroup = new THREE.Group();
    footGroup.position.set(fp.x, fp.y, fp.z);
    footGroup.rotation.y = fp.yaw;
    root.add(footGroup);

    // Ankle knuckle flush against bark
    const ankle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), clawM);
    footGroup.add(ankle);

    // 2 upper gripping toes + 1 lower gripping toe digging straight into the bark!
    const toeUpperA = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.055), clawM);
    toeUpperA.position.set(0.06, 0.09, 0.045);
    toeUpperA.rotation.z = 0.72;
    footGroup.add(toeUpperA);

    const toeUpperB = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.055), clawM);
    toeUpperB.position.set(0.06, 0.08, -0.045);
    toeUpperB.rotation.z = 0.62;
    footGroup.add(toeUpperB);

    const toeLower = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.06), clawM);
    toeLower.position.set(0.06, -0.09, 0);
    toeLower.rotation.z = -0.78;
    footGroup.add(toeLower);
  }

  // 2. Body pivots right around the anchored ankle joint (0, 0, 0) so the feet NEVER detach!
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Lanky blocky legs connecting the anchored bark claws to the leaned-back torso
  const hipBase = [
    { from: new THREE.Vector3(0.075, 0.02, 0.15), to: new THREE.Vector3(-0.48, 0.18, 0.14) },
    { from: new THREE.Vector3(-0.032, -0.02, -0.15), to: new THREE.Vector3(-0.48, 0.18, -0.14) },
  ];
  for (const seg of hipBase) {
    const dir = new THREE.Vector3().subVectors(seg.to, seg.from);
    const len = dir.length();
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.085, len + 0.04, 0.085), clawM);
    leg.position.copy(seg.from).addScaledVector(dir, 0.5);
    leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    bodyPivot.add(leg);
  }

  // Compact chunky boxy torso (intentionally smaller than the absurd oversized head!)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.80, 0.50), blackM);
  torso.position.set(-0.68, 0.34, 0);
  torso.rotation.z = -0.08;
  bodyPivot.add(torso);

  // Subtle blocky hunch on upper back
  const hunch = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.44), darkM);
  hunch.position.set(-0.84, 0.54, 0);
  hunch.rotation.z = 0.24;
  bodyPivot.add(hunch);

  // Flat white chest plate on front (+X)
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.62, 0.36), whiteM);
  belly.position.set(-0.40, 0.31, 0);
  belly.rotation.z = -0.08;
  bodyPivot.add(belly);

  // Stiff boxy paddle wings with white stripe bars
  function makeWing(side) {
    const wp = new THREE.Group();
    wp.position.set(-0.72, 0.44, side * 0.28);

    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.58, 0.11), blackM);
    wing.position.set(-0.04, -0.15, side * 0.04);
    wing.rotation.z = 0.14;
    wp.add(wing);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.09, 0.13), whiteM);
    stripe.position.set(-0.05, -0.18, side * 0.05);
    stripe.rotation.z = 0.14;
    wp.add(stripe);

    bodyPivot.add(wp);
    return wp;
  }
  const leftWing = makeWing(-1);
  const rightWing = makeWing(1);

  // Stiff plank tail bracing down-right toward the lower trunk bark (real woodpecker tripod!)
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.72, 0.24), darkM);
  tail.position.set(-0.42, -0.24, 0);
  tail.rotation.z = 0.62;
  bodyPivot.add(tail);

  // 3. Absurdly skinny, stretchy crank-neck hinge attached to top of torso!
  const NECK_BASE_LEN = 0.42;
  const neckPivot = new THREE.Group();
  neckPivot.position.set(-0.66, 0.74, 0);
  bodyPivot.add(neckPivot);

  const neckMesh = new THREE.Mesh(new THREE.BoxGeometry(0.135, NECK_BASE_LEN, 0.135), blackM);
  neckMesh.position.set(0, NECK_BASE_LEN * 0.5, 0);
  neckPivot.add(neckMesh);

  // Funny tiny collar kink ring midway up the absurdly skinny neck
  const neckRing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.065, 0.18), whiteM);
  neckRing.position.set(0, NECK_BASE_LEN * 0.36, 0);
  neckPivot.add(neckRing);

  // 4. Disproportionately HUGE, lopsided, absurdly oversized boxy head!
  const headPivot = new THREE.Group();
  headPivot.position.set(0, NECK_BASE_LEN, 0);
  neckPivot.add(headPivot);

  const headSquash = new THREE.Group();
  headPivot.add(headSquash);

  // Giant boxy skull (~1.26x larger, ridiculously oversized for that skinny neck!)
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.78, 0.74), blackM);
  head.position.set(-0.04, 0.31, 0);
  head.rotation.z = 0.05;
  headSquash.add(head);

  // Extra crooked forehead block for slightly deformed silhouette
  const browBlock = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.20, 0.66), darkM);
  browBlock.position.set(0.14, 0.68, 0);
  browBlock.rotation.z = -0.10;
  headSquash.add(browBlock);

  // Blocky white cheek slabs (slightly mismatched height!)
  const cheekR = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.24, 0.09), whiteM);
  cheekR.position.set(0.12, 0.09, 0.38);
  cheekR.rotation.z = -0.09;
  headSquash.add(cheekR);

  const cheekL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.21, 0.09), whiteM);
  cheekL.position.set(0.08, 0.13, -0.38);
  cheekL.rotation.z = 0.06;
  headSquash.add(cheekL);

  // Wild crooked 3-spike jagged red mohawk with secondary bobble pivot
  const crestPivot = new THREE.Group();
  crestPivot.position.set(-0.08, 0.72, 0);
  headSquash.add(crestPivot);

  const crestSpecs = [
    { x: 0.26, y: 0.26, rz: 0.16, w: 0.27, h: 0.50 },
    { x: -0.05, y: 0.26, rz: 0.56, w: 0.26, h: 0.58 },
    { x: -0.34, y: 0.12, rz: 1.02, w: 0.22, h: 0.45 },
  ];
  for (const sp of crestSpecs) {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(sp.w * 0.68, sp.h, 4), redM);
    spike.position.set(sp.x, sp.y, 0);
    spike.rotation.y = Math.PI / 4;
    spike.rotation.z = sp.rz;
    crestPivot.add(spike);
  }

  // Wildly mismatched bulging googly eyes (defies normal bird anatomy!):
  // - Camera-facing right eye is GIGANTIC and bulges way out off the face
  // - Far-side left eye is smaller & perched weirdly high so it peeks over the skull ridge!
  const brows = [];
  const pupils = [];
  const eyeSpecs = [
    { side: 1, x: 0.24, y: 0.42, z: 0.38, radius: 0.255, pupilSize: 0.108, pyOff: 0.024 },
    { side: -1, x: 0.29, y: 0.51, z: -0.30, radius: 0.165, pupilSize: 0.086, pyOff: -0.012 },
  ];
  for (const es of eyeSpecs) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(es.radius, 12, 10), eyeWhiteM);
    eye.position.set(es.x, es.y, es.z);
    headSquash.add(eye);

    const pupil = new THREE.Mesh(
      new THREE.BoxGeometry(es.pupilSize, es.pupilSize, es.pupilSize),
      pupilM
    );
    pupil.position.set(
      es.x + es.radius * 0.56,
      es.y + es.pyOff,
      es.z + es.side * (es.radius * 0.68)
    );
    headSquash.add(pupil);
    pupils.push({ mesh: pupil, baseX: pupil.position.x, baseY: pupil.position.y, side: es.side });

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.095, 0.19), darkM);
    brow.position.set(es.x + 0.02, es.y + es.radius + 0.055, es.z + es.side * 0.02);
    brow.rotation.z = es.side === 1 ? -0.24 : 0.18;
    headSquash.add(brow);
    brows.push({ mesh: brow, baseY: es.y + es.radius + 0.055, side: es.side });
  }

  // Angular 4-sided boxy yellow chisel beak (upper & lower jaws clamp wide around the bug!)
  const upperBeakPivot = new THREE.Group();
  upperBeakPivot.position.set(0.41, 0.34, 0);
  headSquash.add(upperBeakPivot);

  const upperBeak = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.165, 0.66, 4), beakM);
  upperBeak.rotation.z = -Math.PI / 2;
  upperBeak.rotation.x = Math.PI / 4;
  upperBeak.scale.set(1, 1, 0.78);
  upperBeak.position.set(0.31, 0.028, 0);
  upperBeakPivot.add(upperBeak);

  const lowerBeakPivot = new THREE.Group();
  lowerBeakPivot.position.set(0.39, 0.20, 0);
  headSquash.add(lowerBeakPivot);

  const lowerBeak = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.12, 0.58, 4), beakM);
  lowerBeak.rotation.z = -Math.PI / 2;
  lowerBeak.rotation.x = Math.PI / 4;
  lowerBeak.scale.set(1, 1, 0.74);
  lowerBeak.position.set(0.26, -0.016, 0);
  lowerBeakPivot.add(lowerBeak);

  // Exact beak tip & clamping anchor
  const beakTipAnchor = new THREE.Group();
  beakTipAnchor.position.set(1.02, 0.29, 0);
  headSquash.add(beakTipAnchor);

  const beakHoldAnchor = new THREE.Group();
  beakHoldAnchor.position.set(0.86, 0.28, 0);
  headSquash.add(beakHoldAnchor);

  enableShadows(root, true, true);

  return {
    root,
    bodyPivot,
    neckPivot,
    headPivot,
    headSquash,
    crestPivot,
    leftWing,
    rightWing,
    upperBeakPivot,
    lowerBeakPivot,
    beakTipAnchor,
    beakHoldAnchor,
    setNeckStretch(stretch = 1) {
      neckMesh.scale.y = stretch;
      neckMesh.position.y = NECK_BASE_LEN * 0.5 * stretch;
      neckRing.position.y = NECK_BASE_LEN * 0.36 * stretch;
      headPivot.position.y = NECK_BASE_LEN * stretch;
    },
    setExpression(mode, wobble = 0) {
      for (const b of brows) {
        if (mode === 'proud') {
          b.mesh.position.y = b.baseY + (b.side === 1 ? 0.055 : 0.015);
          b.mesh.rotation.z = b.side === 1 ? 0.26 : 0.12;
        } else if (mode === 'intense') {
          b.mesh.position.y = b.baseY - 0.025;
          b.mesh.rotation.z = b.side === 1 ? -0.44 : -0.22;
        } else {
          b.mesh.position.y = b.baseY;
          b.mesh.rotation.z = b.side === 1 ? -0.22 : 0.16;
        }
      }
      for (const p of pupils) {
        p.mesh.position.y = p.baseY + wobble * p.side * 0.022;
      }
    },
    setBeakOpen(amount) {
      upperBeakPivot.rotation.z = amount * 0.36;
      lowerBeakPivot.rotation.z = -amount * 0.38;
    },
  };
}

/**
 * Full-photo OR freehand-circled sticker cutout 3D Bug!
 * - Full-photo / default bugs render on a chunky toy slab
 * - Freehand-circled cutouts render as a thick 3D die-cut sticker (transparent outside the circle!)
 * Both have 6 kicking black legs, 2 bobbing antennae, and a teardrop sweat drop!
 */
function buildPhotoBug(THREE, textureInfo) {
  const root = new THREE.Group();
  const wiggleGroup = new THREE.Group();
  root.add(wiggleGroup);

  const rimMat = mat(0xfffdf7, { roughness: 0.44, metalness: 0.02 });
  const frontMat = new THREE.MeshStandardMaterial({
    map: textureInfo.texture,
    roughness: 0.44,
    metalness: 0.02,
  });
  const backMat = new THREE.MeshStandardMaterial({
    map: textureInfo.texture,
    roughness: 0.44,
    metalness: 0.02,
  });

  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 0.2),
    [rimMat, rimMat, rimMat, rimMat, frontMat, backMat]
  );
  wiggleGroup.add(slab);

  // Thickened 3D die-cut sticker group for freehand-circled photo cutouts!
  const cutoutGroup = new THREE.Group();
  cutoutGroup.visible = false;
  wiggleGroup.add(cutoutGroup);

  const cutoutFrontMat = new THREE.MeshStandardMaterial({
    map: textureInfo.texture,
    alphaTest: 0.45,
    roughness: 0.42,
    metalness: 0.02,
  });
  const cutoutBackMat = new THREE.MeshStandardMaterial({
    map: textureInfo.texture,
    alphaTest: 0.45,
    roughness: 0.42,
    metalness: 0.02,
  });
  const cutoutCoreMat = new THREE.MeshStandardMaterial({
    map: textureInfo.texture,
    color: 0xffffff,
    emissive: 0xfffdf8,
    emissiveIntensity: 0.85,
    alphaTest: 0.45,
    roughness: 0.6,
    metalness: 0,
    side: THREE.DoubleSide,
  });

  const planeGeo = new THREE.PlaneGeometry(1, 1);
  const cutoutFront = new THREE.Mesh(planeGeo, cutoutFrontMat);
  cutoutFront.position.z = 0.05;
  const cutoutBack = new THREE.Mesh(planeGeo, cutoutBackMat);
  cutoutBack.rotation.y = Math.PI;
  cutoutBack.position.z = -0.05;
  const cutoutCoreA = new THREE.Mesh(planeGeo, cutoutCoreMat);
  cutoutCoreA.position.z = 0.022;
  const cutoutCoreB = new THREE.Mesh(planeGeo, cutoutCoreMat);
  cutoutCoreB.position.z = -0.022;
  const cutoutCoreC = new THREE.Mesh(planeGeo, cutoutCoreMat);
  cutoutCoreC.position.z = 0;
  cutoutGroup.add(cutoutFront, cutoutBack, cutoutCoreA, cutoutCoreB, cutoutCoreC);

  const legMat = toonMat(0x1b2129, { roughness: 0.58 });
  const legs = [];
  for (let i = 0; i < 6; i += 1) {
    const pivot = new THREE.Group();
    const t = -0.34 + (i / 5) * 0.68;
    const zSide = i % 2 === 0 ? 0.05 : -0.05;
    pivot.position.set(t, -0.5, zSide);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.24, 0.048), legMat);
    leg.position.y = -0.11;
    pivot.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.06, 0.072), legMat);
    foot.position.y = -0.22;
    pivot.add(foot);
    wiggleGroup.add(pivot);
    legs.push({ pivot, baseX: t, phase: i * 1.15 });
  }

  const tipMat = toonMat(0x8ae04a, { roughness: 0.36 });
  const antennae = [];
  for (const side of [-1, 1]) {
    const ap = new THREE.Group();
    ap.position.set(side * 0.22, 0.5, 0);
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.24, 0.042), legMat);
    stalk.position.set(side * 0.04, 0.11, 0);
    stalk.rotation.z = side * -0.28;
    ap.add(stalk);
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.1), tipMat);
    bulb.position.set(side * 0.09, 0.23, 0);
    ap.add(bulb);
    wiggleGroup.add(ap);
    antennae.push({ pivot: ap, side });
  }

  const sweatGroup = new THREE.Group();
  const sweatMat = mat(0x4cc9ff, { roughness: 0.18, emissive: 0x165e88, emissiveIntensity: 0.22 });
  const dropSphere = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 8), sweatMat);
  dropSphere.position.set(0.56, 0.24, 0.12);
  const dropTip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.11, 10), sweatMat);
  dropTip.position.set(0.525, 0.31, 0.12);
  dropTip.rotation.z = 0.42;
  sweatGroup.add(dropSphere, dropTip);
  wiggleGroup.add(sweatGroup);

  let width = 0.9;
  let height = 0.7;

  function applyTexture(info) {
    const isCutout = Boolean(info.isCutout);
    const naturalAspect = Math.max(0.45, Math.min(2.1, info.aspect || 1.25));
    const targetArea = isCutout ? 0.78 : 0.66;
    width = Math.sqrt(targetArea * naturalAspect);
    height = targetArea / width;

    // Uniformly cap extreme ratios without ever stretching or distorting the photo!
    const maxW = 1.12;
    const maxH = 0.96;
    const fitScale = Math.min(1, maxW / width, maxH / height);
    width *= fitScale;
    height *= fitScale;

    slab.visible = !isCutout;
    cutoutGroup.visible = isCutout;

    frontMat.map = info.texture;
    backMat.map = info.texture;
    frontMat.needsUpdate = true;
    backMat.needsUpdate = true;

    cutoutFrontMat.map = info.texture;
    cutoutBackMat.map = info.texture;
    cutoutCoreMat.map = info.texture;
    cutoutFrontMat.needsUpdate = true;
    cutoutBackMat.needsUpdate = true;
    cutoutCoreMat.needsUpdate = true;

    slab.scale.set(width, height, 1);
    cutoutGroup.scale.set(width, height, 1);

    const legSpread = isCutout ? 0.72 : 1.0;
    const legAnchorY = isCutout ? -height * 0.4 : -height * 0.48;
    for (const item of legs) {
      item.pivot.position.x = item.baseX * width * legSpread;
      item.pivot.position.y = legAnchorY;
    }
    const antAnchorY = isCutout ? height * 0.4 : height * 0.48;
    for (const ant of antennae) {
      ant.pivot.position.x = ant.side * Math.min(0.2, width * 0.22);
      ant.pivot.position.y = antAnchorY;
    }
    sweatGroup.position.set(width * 0.48 - 0.44, height * 0.46 - 0.34, 0);
  }

  applyTexture(textureInfo);
  enableShadows(root, true, true);

  return {
    root,
    wiggleGroup,
    sweatGroup,
    applyTexture,
    getSize: () => ({ width, height }),
    updateWiggle(time, intensity = 1, showSweat = true) {
      const speed = 15 + intensity * 12;
      wiggleGroup.rotation.z = Math.sin(time * speed) * 0.14 * intensity;
      wiggleGroup.rotation.y = Math.cos(time * speed * 0.72) * 0.16 * intensity;
      const sx = 1 + Math.sin(time * speed * 1.15) * 0.055 * intensity;
      const sy = 1 - Math.sin(time * speed * 1.15) * 0.055 * intensity;
      wiggleGroup.scale.set(sx, sy, 1);

      for (const leg of legs) {
        leg.pivot.rotation.z = Math.sin(time * (speed + 6) + leg.phase) * 0.55 * intensity;
        leg.pivot.rotation.x = Math.cos(time * (speed + 4) + leg.phase) * 0.32 * intensity;
      }
      for (const ant of antennae) {
        ant.pivot.rotation.z = ant.side * 0.12 + Math.sin(time * (speed * 0.9) + ant.side) * 0.24 * intensity;
      }

      sweatGroup.visible = showSweat;
      if (showSweat) {
        const pulse = 0.94 + Math.sin(time * 10) * 0.16 * Math.min(1, intensity);
        sweatGroup.scale.setScalar(pulse);
      }
    },
  };
}

/**
 * Create the minimalist 3D Woodpecker stage renderer.
 */
export function createWoodpeckerStage(container, { coverMode = false } = {}) {
  const stage = createStage(container, {
    bg: 0xd9f0ff,
    fog: { color: 0xeaf6ff, near: 16, far: 44 },
    fov: 40,
    cameraPos: [0.15, 2.25, 6.2],
    lookAt: [0.22, 1.78, 0.2],
    shadows: true,
    maxDpr: 2,
  });
  const { THREE, scene } = stage;
  scene.background = createSkyTexture(THREE);

  const juice = createJuice(stage);
  const { env, clouds } = buildMinimalEnvironment(THREE);
  scene.add(env);

  const tree = buildTree(THREE);
  scene.add(tree.root);

  const bird = buildWoodpecker(THREE);
  scene.add(bird.root);

  const defaultTextures = {
    grub: createDefaultBugTexture(THREE, 'grub'),
    beetle: createDefaultBugTexture(THREE, 'beetle'),
    caterpillar: createDefaultBugTexture(THREE, 'caterpillar'),
  };
  let customPhotoInfo = null;

  function activeBugTexture(variant = 'grub') {
    return customPhotoInfo || defaultTextures[variant] || defaultTextures.grub;
  }

  const activeBug = buildPhotoBug(THREE, activeBugTexture('grub'));
  scene.add(activeBug.root);

  // Flying blocky woodchips pool (3-tone bark + bright woodcore splinters)
  const chipGeo = new THREE.BoxGeometry(0.14, 0.095, 0.095);
  const chipMatLight = toonMat(0xf2d09b, { roughness: 0.72 });
  const chipMatMid = toonMat(0xd49c62, { roughness: 0.76 });
  const chipMatDark = toonMat(0x8a5631, { roughness: 0.84 });
  const chips = [];

  function spawnWoodchips(x, y, z, count = 22, power = 1) {
    for (let i = 0; i < count; i += 1) {
      const mat = i % 4 === 0 ? chipMatDark : (i % 2 === 0 ? chipMatLight : chipMatMid);
      const m = new THREE.Mesh(chipGeo, mat);
      const s = 0.7 + Math.random() * 1.15;
      m.scale.set(s * 1.45, s * 0.95, s * 0.72);
      m.position.set(
        x + (Math.random() - 0.5) * 0.14,
        y + (Math.random() - 0.5) * 0.34,
        z + (Math.random() - 0.5) * 0.24
      );
      m.castShadow = true;
      scene.add(m);
      const angle = (Math.random() - 0.5) * 2.1;
      const speed = (2.1 + Math.random() * 3.8) * power;
      chips.push({
        mesh: m,
        vx: -Math.abs(Math.cos(angle)) * speed - 0.65 + (Math.random() - 0.5) * 0.9,
        vy: (1.9 + Math.random() * 3.2) * power,
        vz: 0.65 + Math.random() * 2.1,
        rx: (Math.random() - 0.5) * 20,
        ry: (Math.random() - 0.5) * 20,
        life: 0.58 + Math.random() * 0.42,
        age: 0,
      });
    }
  }

  // Runtime animation state
  let currentRound = null;
  let lastBugVariant = '';
  let trunkWobble = 0;
  let impactShake = 0;
  let impactShakeSeed = 0;
  let camPunch = 0;
  let proudBounce = 0;
  let holdShowBlend = 0;
  let settledFreezeBlend = 0;

  // Explicit 2-stage pull-back -> slam-in -> pull-out peck animation!
  const PECK_ANIM_DURATION = 0.22;
  let peckAnimActive = false;
  let peckAnimTime = 0;
  let peckImpactFired = true;
  let peckImpactExtracting = false;
  let peckImpactCallback = null;

  const camPosCurrent = new THREE.Vector3(0.15, 2.25, 6.2);
  const camLookCurrent = new THREE.Vector3(0.22, 1.78, 0.2);
  const camPosTarget = new THREE.Vector3();
  const camLookTarget = new THREE.Vector3();
  const tmpWorldPos = new THREE.Vector3();

  function fireImpactNow() {
    if (peckImpactFired) return;
    peckImpactFired = true;
    const isExt = peckImpactExtracting;
    trunkWobble = isExt ? 2.2 : 1.55;
    impactShake = isExt ? 1.85 : 1.32;
    impactShakeSeed = Math.random() * Math.PI * 2;
    camPunch = isExt ? 1.65 : 1.25;
    spawnWoodchips(HOLE_WORLD_X - 0.04, HOLE_Y, HOLE_WORLD_Z + 0.08, isExt ? 38 : 22, isExt ? 1.65 : 1.3);
    juice.shake(isExt ? 0.32 : 0.18, isExt ? 0.30 : 0.16);
    if (isExt) {
      proudBounce = 1;
      juice.burst(new THREE.Vector3(HOLE_WORLD_X - 0.12, HOLE_Y, HOLE_WORLD_Z + 0.16), 0xffe066, 20);
    }
    if (peckImpactCallback) {
      const cb = peckImpactCallback;
      peckImpactCallback = null;
      cb();
    }
  }

  function setCustomPhoto(imgOrCanvas, { isCutout = false } = {}) {
    if (!imgOrCanvas) {
      if (customPhotoInfo?.texture) customPhotoInfo.texture.dispose();
      customPhotoInfo = null;
      if (currentRound?.bug) {
        activeBug.applyTexture(activeBugTexture(currentRound.bug.variant));
      }
      return;
    }

    const maxDim = 768;
    const nw = imgOrCanvas.naturalWidth || imgOrCanvas.width || 512;
    const nh = imgOrCanvas.naturalHeight || imgOrCanvas.height || 512;
    const scale = Math.min(1, maxDim / Math.max(nw, nh));
    const cw = Math.max(64, Math.round(nw * scale));
    const ch = Math.max(64, Math.round(nh * scale));

    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(imgOrCanvas, 0, 0, cw, ch);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;

    if (customPhotoInfo?.texture) customPhotoInfo.texture.dispose();
    customPhotoInfo = {
      texture: tex,
      aspect: cw / ch,
      isCutout,
    };

    activeBug.applyTexture(customPhotoInfo);
  }

  /**
   * Kick off a big pull-back -> slam-in -> pull-out peck stroke!
   * If a previous peck was still mid-windup, flush its impact cleanly first so rapid taps feel snappy.
   */
  function triggerPeck(isExtracting = false, onImpact = null) {
    if (!peckImpactFired) {
      fireImpactNow();
    }
    peckAnimActive = true;
    peckAnimTime = 0;
    peckImpactFired = false;
    peckImpactExtracting = isExtracting;
    peckImpactCallback = onImpact;
  }

  function triggerProudSqueak() {
    proudBounce = 1;
    juice.shake(0.06, 0.12);
  }

  function syncRound(round) {
    currentRound = round;
    if (!round?.bug) return;
    if (round.bug.variant !== lastBugVariant || !customPhotoInfo) {
      lastBugVariant = round.bug.variant;
      activeBug.applyTexture(activeBugTexture(round.bug.variant));
    }
  }

  function resetAnimationState() {
    peckAnimActive = false;
    peckAnimTime = 0;
    peckImpactFired = true;
    peckImpactCallback = null;
    trunkWobble = 0;
    impactShake = 0;
    camPunch = 0;
    proudBounce = 0;
    holdShowBlend = 0;
    settledFreezeBlend = 0;
  }

  /**
   * Evaluate the absurd PEZ-dispenser windup -> elastic whip strike -> springy pull-out curve (t in 0..1).
   * Feet stay 100% locked onto the trunk bark while the skinny neck & oversized head defy normal anatomy!
   */
  const REST_POSE = {
    bodyRotZ: 0.16,
    neckRotZ: 0.56,
    headRotZ: 0.24,
    neckStretch: 1.0,
    squashX: 1,
    squashY: 1,
    crestLag: 0,
    wingFlap: 0,
  };

  function evaluatePeckPose(t) {
    // 1. Absurd PEZ-dispenser crank-back (head flips past vertical into open air!)
    if (t < 0.26) {
      const p = t / 0.26;
      const ease = 1 - Math.pow(1 - p, 2);
      return {
        bodyRotZ: 0.16 + (0.28 - 0.16) * ease,
        neckRotZ: 0.56 + (0.94 - 0.56) * ease,
        headRotZ: 0.24 + (0.58 - 0.24) * ease,
        neckStretch: 1.0 + 0.14 * ease,
        squashX: 1 - 0.06 * ease,
        squashY: 1 + 0.08 * ease,
        crestLag: -0.32 * ease,
        wingFlap: 0.28 * ease,
      };
    }
    // 2. Elastic whip-slam straight into the front-left tree hollow!
    if (t < 0.50) {
      const p = (t - 0.26) / 0.24;
      const ease = p * p * (3 - 2 * p);
      // Impact squash bursts right near p=1
      const impactBurst = Math.max(0, (p - 0.72) / 0.28);
      return {
        bodyRotZ: 0.28 + (0.11 - 0.28) * ease,
        neckRotZ: 0.94 + (0.24 - 0.94) * ease,
        headRotZ: 0.58 + (-0.62 - 0.58) * ease,
        neckStretch: 1.14 + 0.12 * ease,
        squashX: 1 + 0.12 * (1 - impactBurst) - 0.18 * impactBurst,
        squashY: 1 - 0.08 * (1 - impactBurst) + 0.16 * impactBurst,
        crestLag: 0.44 * ease,
        wingFlap: 0.28 + 0.42 * ease,
      };
    }
    // 3. Springy bobblehead pull-out all the way back into open air!
    const p = (t - 0.50) / 0.50;
    const ease = 1 - Math.pow(1 - p, 3);
    const springOvershoot = Math.sin(p * Math.PI * 2.0) * (1 - p) * 0.16;
    return {
      bodyRotZ: 0.11 + (0.16 - 0.11) * ease,
      neckRotZ: 0.24 + (0.56 - 0.24) * ease + springOvershoot * 0.7,
      headRotZ: -0.62 + (0.24 - -0.62) * ease + springOvershoot * 1.1,
      neckStretch: 1.26 + (1.0 - 1.26) * ease,
      squashX: 0.82 + (1 - 0.82) * ease,
      squashY: 1.16 + (1 - 1.16) * ease,
      crestLag: 0.44 * (1 - ease) - springOvershoot * 1.4,
      wingFlap: 0.70 * (1 - ease),
    };
  }

  // Cover mode freezes the quirky boxy woodpecker with feet firmly gripping the trunk,
  // leaning its absurd oversized head back proudly while clamping the bug!
  function applyCoverPose() {
    tree.setHole(0.95);
    bird.root.position.set(GRIP_X, GRIP_Y, GRIP_Z);
    bird.root.rotation.set(0, 0, 0);
    bird.bodyPivot.rotation.set(0, 0, 0.24);
    bird.neckPivot.rotation.set(0, -0.24, 0.36);
    bird.setNeckStretch(1.06);
    bird.headPivot.rotation.set(0.04, -0.22, -0.52);
    bird.headSquash.scale.set(1, 1, 1);
    bird.setExpression('proud', 0);
    bird.setBeakOpen(0.58);
    bird.root.updateMatrixWorld(true);

    bird.beakHoldAnchor.getWorldPosition(tmpWorldPos);
    const bugSize = activeBug.getSize();
    activeBug.root.visible = true;
    activeBug.root.position.set(
      tmpWorldPos.x + bugSize.width * 0.34,
      tmpWorldPos.y - bugSize.height * 0.14,
      tmpWorldPos.z + 0.18
    );
    activeBug.root.rotation.set(0.04, -0.1, -0.06);
    activeBug.root.scale.setScalar(0.92);
    activeBug.updateWiggle(0.4, 0.75, true);

    spawnWoodchips(HOLE_WORLD_X, HOLE_Y, HOLE_WORLD_Z + 0.12, 5, 0.4);
    stage.setCamera([0.08, 2.34, 4.9], [0.12, 2.08, 0.42]);
  }

  if (coverMode) {
    applyCoverPose();
  }

  stage.onUpdate((dt, elapsed) => {
    for (const c of clouds) {
      c.mesh.position.x += c.speed * dt;
      if (c.mesh.position.x > 8.5) c.mesh.position.x = -8.5;
    }

    for (let i = chips.length - 1; i >= 0; i -= 1) {
      const ch = chips[i];
      ch.age += dt;
      if (ch.age >= ch.life) {
        scene.remove(ch.mesh);
        chips.splice(i, 1);
        continue;
      }
      ch.vy -= 9.8 * dt;
      ch.mesh.position.x += ch.vx * dt;
      ch.mesh.position.y = Math.max(0.05, ch.mesh.position.y + ch.vy * dt);
      ch.mesh.position.z += ch.vz * dt;
      ch.mesh.rotation.x += ch.rx * dt;
      ch.mesh.rotation.y += ch.ry * dt;
    }

    if (coverMode || !currentRound) return;

    const round = currentRound;
    const progress = getHoleProgress(round);
    tree.setHole(progress);

    // Advance absurd PEZ-dispenser windup -> whip strike -> springy pull-out stroke
    let peckPose = REST_POSE;
    if (peckAnimActive) {
      peckAnimTime += dt;
      const t = Math.min(1, peckAnimTime / PECK_ANIM_DURATION);
      if (t >= 0.46 && !peckImpactFired) {
        fireImpactNow();
      }
      peckPose = evaluatePeckPose(t);
      if (t >= 1) {
        peckAnimActive = false;
      }
    }

    let trunkShakeX = 0;
    let trunkShakeY = 0;
    if (trunkWobble > 0.001) {
      trunkWobble = Math.max(0, trunkWobble - dt * 5.2);
      const decay = Math.min(2.2, trunkWobble * trunkWobble);
      tree.swayPivot.rotation.z = Math.sin(elapsed * 78) * 0.082 * trunkWobble - 0.042 * decay;
      trunkShakeX = Math.sin(elapsed * 66) * 0.095 * trunkWobble + 0.068 * decay;
      trunkShakeY = Math.cos(elapsed * 88) * 0.035 * trunkWobble;
      tree.swayPivot.position.set(trunkShakeX, trunkShakeY, 0);
      tree.swayPivot.scale.set(1 + 0.032 * decay, 1 - 0.028 * decay, 1 + 0.032 * decay);
    } else {
      tree.swayPivot.rotation.z = 0;
      tree.swayPivot.position.set(0, 0, 0);
      tree.swayPivot.scale.set(1, 1, 1);
    }

    if (impactShake > 0.001) {
      impactShake = Math.max(0, impactShake - dt * 6.5);
    } else {
      impactShake = 0;
    }
    if (camPunch > 0.001) {
      camPunch = Math.max(0, camPunch - dt * 7.8);
    } else {
      camPunch = 0;
    }

    if (proudBounce > 0) {
      proudBounce = Math.max(0, proudBounce - dt * 3.8);
    }

    const isHoldingState = round.state === 'holding' || round.state === 'settled';
    const isSettled = round.state === 'settled';
    const targetHoldBlend = isHoldingState ? 1 : (round.state === 'extracting' ? 0.5 : 0);
    holdShowBlend += (targetHoldBlend - holdShowBlend) * Math.min(1, dt * 8.0);

    // Smoothly freeze ("定格") the hero pose when settled so the 3D scene itself IS the victory frame!
    const targetFreeze = isSettled ? 1 : 0;
    settledFreezeBlend += (targetFreeze - settledFreezeBlend) * Math.min(1, dt * 7.5);
    const liveFactor = 1 - settledFreezeBlend;

    const bounceArc = Math.sin(proudBounce * Math.PI) * liveFactor;
    const idleBobble = Math.sin(elapsed * 4.4) * 0.045 * liveFactor;

    // Woodpecker's feet STAY PERMANENTLY LOCKED onto the tree trunk bark (follows bold trunk translation too!)
    bird.root.position.set(GRIP_X + trunkShakeX * 0.92, GRIP_Y + trunkShakeY * 0.85, GRIP_Z);
    bird.root.rotation.set(0, 0, 0);

    // Body hinges cleanly from the anchored claws; skinny neck & giant head whip with surreal bobble!
    const holdBodyRotZ = 0.24 + Math.sin(elapsed * 5.2) * 0.035 * liveFactor + bounceArc * 0.07;
    const holdNeckRotZ = 0.36 + Math.sin(elapsed * 6.0) * 0.04 * liveFactor + bounceArc * 0.1;
    const holdHeadRotZ = -0.52 - Math.sin(elapsed * 5.6) * 0.05 * liveFactor + bounceArc * 0.08;

    bird.bodyPivot.rotation.z = peckPose.bodyRotZ * (1 - holdShowBlend) + holdBodyRotZ * holdShowBlend;
    bird.neckPivot.rotation.z = (peckPose.neckRotZ + idleBobble * 0.6) * (1 - holdShowBlend)
      + holdNeckRotZ * holdShowBlend;
    bird.neckPivot.rotation.y = (-0.24 + Math.sin(elapsed * 3.2) * 0.04 * liveFactor) * holdShowBlend;
    bird.setNeckStretch(
      peckPose.neckStretch * (1 - holdShowBlend) + (1.06 + bounceArc * 0.12) * holdShowBlend
    );

    bird.headPivot.rotation.z = (peckPose.headRotZ + idleBobble) * (1 - holdShowBlend)
      + holdHeadRotZ * holdShowBlend;
    bird.headPivot.rotation.y = (-0.22 + Math.sin(elapsed * 3.6) * 0.05 * liveFactor) * holdShowBlend;
    bird.headSquash.scale.set(
      peckPose.squashX * (1 - holdShowBlend) + (1 + bounceArc * 0.06) * holdShowBlend,
      peckPose.squashY * (1 - holdShowBlend) + (1 - bounceArc * 0.05) * holdShowBlend,
      1
    );
    bird.crestPivot.rotation.z = peckPose.crestLag * (1 - holdShowBlend)
      + Math.sin(elapsed * 12) * 0.08 * liveFactor * holdShowBlend;

    const wingFlap = isHoldingState
      ? 0.24 + (Math.sin(elapsed * 14) * 0.22 + bounceArc * 0.32) * liveFactor
      : peckPose.wingFlap;
    bird.leftWing.rotation.x = -wingFlap;
    bird.rightWing.rotation.x = wingFlap;

    if (isHoldingState) {
      bird.setExpression('proud', Math.sin(elapsed * 8) * liveFactor);
      bird.setBeakOpen(0.56 + bounceArc * 0.1);
    } else if (round.state === 'extracting') {
      bird.setExpression('intense', Math.sin(elapsed * 18));
      bird.setBeakOpen(0.66);
    } else {
      bird.setExpression(peckAnimActive ? 'intense' : 'normal', Math.sin(elapsed * 5));
      bird.setBeakOpen(0);
    }

    bird.root.updateMatrixWorld(true);

    // Position & animate the full-photo bug!
    const bugSize = activeBug.getSize();
    if (round.state === 'pecking') {
      if (isBugPeeking(round)) {
        const peekFrac = (progress - 0.5) / (1 - 0.5);
        activeBug.root.visible = true;
        const pokeOut = 0.06 + peekFrac * 0.30;
        activeBug.root.position.set(
          HOLE_WORLD_X - pokeOut,
          HOLE_Y + Math.sin(elapsed * 22) * 0.025,
          HOLE_WORLD_Z + 0.12
        );
        activeBug.root.rotation.set(0, -0.35, Math.sin(elapsed * 26) * 0.08);
        activeBug.root.scale.setScalar(0.42 + peekFrac * 0.28);
        activeBug.updateWiggle(elapsed, 0.7 + peekFrac * 0.5, true);
      } else {
        activeBug.root.visible = false;
      }
    } else if (round.state === 'extracting') {
      const t = Math.min(1, round.extractMs / EXTRACT_DURATION_MS);
      const ease = 1 - Math.pow(1 - t, 3);
      bird.beakHoldAnchor.getWorldPosition(tmpWorldPos);
      const destX = tmpWorldPos.x + bugSize.width * 0.34;
      const destY = tmpWorldPos.y - bugSize.height * 0.14;
      const destZ = tmpWorldPos.z + 0.18;
      activeBug.root.visible = true;
      activeBug.root.position.set(
        HOLE_WORLD_X + (destX - HOLE_WORLD_X) * ease,
        HOLE_Y + (destY - HOLE_Y) * ease + Math.sin(t * Math.PI) * 0.34,
        HOLE_WORLD_Z + 0.12 + (destZ - (HOLE_WORLD_Z + 0.12)) * ease
      );
      activeBug.root.rotation.set(0.04, -0.1 * ease, Math.sin(t * Math.PI * 3) * 0.14);
      activeBug.root.scale.setScalar(0.68 + ease * 0.26);
      activeBug.updateWiggle(elapsed, 1.5, true);
    } else {
      bird.beakHoldAnchor.getWorldPosition(tmpWorldPos);
      activeBug.root.visible = true;
      activeBug.root.position.set(
        tmpWorldPos.x + bugSize.width * 0.34,
        tmpWorldPos.y - bugSize.height * 0.14,
        tmpWorldPos.z + 0.18
      );
      activeBug.root.rotation.set(
        0.04,
        -0.1 + Math.sin(elapsed * 3.8) * 0.08 * liveFactor,
        -0.06 + Math.sin(elapsed * 15) * 0.06 * liveFactor
      );
      activeBug.root.scale.setScalar(0.94 + bounceArc * 0.08);
      activeBug.updateWiggle(elapsed, (1.05 + bounceArc * 0.5) * liveFactor, true);
    }

    // Smooth camera framing centered cleanly on the clinging bird + giant head + tree hollow + bug
    const isPortrait = stage.camera.aspect < 0.8;
    const baseDist = isPortrait ? 7.6 : 6.2;
    const holdDist = isPortrait ? 5.65 : 4.8;

    if (isHoldingState) {
      camPosTarget.set(0.08, 2.34, holdDist);
      camLookTarget.set(0.12, 2.08, 0.42);
    } else {
      camPosTarget.set(0.08, 2.46, baseDist);
      camLookTarget.set(0.12, 2.12, 0.24);
    }

    const camBlend = Math.min(1, dt * 5.0);
    camPosCurrent.lerp(camPosTarget, camBlend);
    camLookCurrent.lerp(camLookTarget, camBlend);

    // Exaggerated bass-thump camera translation shake & punch on every peck impact
    const shakePow = impactShake * impactShake * liveFactor;
    const shakeX = Math.sin(elapsed * 98 + impactShakeSeed) * 0.24 * shakePow + 0.11 * shakePow;
    const shakeY = Math.cos(elapsed * 116 + impactShakeSeed * 1.7) * 0.18 * shakePow - 0.075 * shakePow;
    const punchZ = -0.36 * (camPunch * camPunch) * liveFactor;

    stage.setCamera(
      [camPosCurrent.x + shakeX, camPosCurrent.y + shakeY, camPosCurrent.z + punchZ],
      [camLookCurrent.x + shakeX * 0.72, camLookCurrent.y + shakeY * 0.72, camLookCurrent.z]
    );
  });

  /**
   * Capture a crisp 1080x1080 square social-share PNG card straight from the live WebGL stage.
   */
  function captureShareCanvas({ isEn = false, pillText } = {}) {
    stage.renderer.render(stage.scene, stage.camera);
    const src = stage.canvas;

    const size = 1080;
    const out = document.createElement('canvas');
    out.width = size;
    out.height = size;
    const ctx = out.getContext('2d');

    const sw = src.width;
    const sh = src.height;
    const cropSize = Math.min(sw, sh);
    const sx = (sw - cropSize) * 0.5;
    const sy = (sh - cropSize) * 0.48;
    ctx.drawImage(src, sx, sy, cropSize, cropSize, 0, 0, size, size);

    const grad = ctx.createLinearGradient(0, size - 170, 0, size);
    grad.addColorStop(0, 'rgba(22, 32, 46, 0)');
    grad.addColorStop(1, 'rgba(22, 32, 46, 0.34)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, size - 170, size, 170);

    const labelText = pillText || (isEn
      ? 'Peck Peck · Break Time'
      : '啄啄乐 · 摸鱼 TIME');

    ctx.font = '800 34px -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans", "Apple SD Gothic Neo", "Segoe UI", sans-serif';
    const textWidth = ctx.measureText(labelText).width;
    const pillW = Math.min(size - 80, textWidth + 72);
    const pillH = 72;
    const pillX = (size - pillW) / 2;
    const pillY = size - 102;

    ctx.save();
    ctx.fillStyle = 'rgba(255, 253, 248, 0.94)';
    ctx.strokeStyle = '#16202e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 36);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#16202e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(labelText, size / 2, pillY + pillH / 2 + 2);
    ctx.restore();

    return out;
  }

  return {
    stage,
    syncRound,
    triggerPeck,
    triggerProudSqueak,
    setCustomPhoto,
    resetAnimationState,
    captureShareCanvas,
    destroy: () => {
      if (customPhotoInfo?.texture) customPhotoInfo.texture.dispose();
      Object.values(defaultTextures).forEach(info => info.texture.dispose());
      stage.destroy();
    },
  };
}
