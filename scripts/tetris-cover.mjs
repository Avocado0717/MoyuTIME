// Offline 3D artwork generator for Block & Run! (块跑).
// Pure procedural Three.js modeling: dramatic wide-angle top-down vertigo shot
// of the boxy 3D Avocado leaping upward & looking up, above stacked Tetris bricks
// and a deep, misty, multi-layered vertical Tetris abyss.
import * as T from '../shared/vendor/three.module.min.js';

const COLORS = {
  I: 0x2ed9eb,
  O: 0xffd23f,
  T: 0xb15eff,
  S: 0x3ee076,
  Z: 0xff4961,
  L: 0xff8e36,
  J: 0x4682ff,
};

function mat(color, roughness = 0.38, metalness = 0.05, extra = {}) {
  return new T.MeshStandardMaterial({ color, roughness, metalness, ...extra });
}

function makeBeveledBrick(colorHex, size = 0.96) {
  const g = new T.Group();
  const baseMat = mat(colorHex, 0.34, 0.06);
  const rimColor = new T.Color(colorHex).lerp(new T.Color(0xffffff), 0.24);
  const innerColor = new T.Color(colorHex).lerp(new T.Color(0x000000), 0.16);

  const core = new T.Mesh(new T.BoxGeometry(size, size * 0.9, size), baseMat);
  core.castShadow = true;
  core.receiveShadow = true;
  g.add(core);

  const topCap = new T.Mesh(new T.BoxGeometry(size * 0.9, size * 0.08, size * 0.9), mat(rimColor, 0.28, 0.06));
  topCap.position.y = size * 0.46;
  topCap.castShadow = true;
  topCap.receiveShadow = true;
  g.add(topCap);

  const inset = new T.Mesh(new T.BoxGeometry(size * 0.62, size * 0.05, size * 0.62), mat(innerColor, 0.42, 0.04));
  inset.position.y = size * 0.485;
  inset.receiveShadow = true;
  g.add(inset);

  const stud = new T.Mesh(new T.BoxGeometry(size * 0.26, size * 0.055, size * 0.26), mat(rimColor, 0.24, 0.08));
  stud.position.y = size * 0.502;
  stud.castShadow = true;
  g.add(stud);

  return g;
}

function makeMistTexture(innerRgba, outerRgba) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.55, outerRgba);
  grad.addColorStop(1, 'rgba(8, 12, 24, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new T.CanvasTexture(c);
}

function makeLeapingAvocado() {
  const avo = new T.Group();

  const footMat = mat(0x1f4224, 0.48);
  const leftFoot = new T.Mesh(new T.BoxGeometry(0.22, 0.22, 0.28), footMat);
  leftFoot.position.set(-0.22, -0.02, -0.08);
  leftFoot.rotation.x = 0.55;
  leftFoot.castShadow = true;
  avo.add(leftFoot);

  const rightFoot = new T.Mesh(new T.BoxGeometry(0.22, 0.22, 0.28), footMat);
  rightFoot.position.set(0.22, 0.08, 0.12);
  rightFoot.rotation.x = -0.35;
  rightFoot.castShadow = true;
  avo.add(rightFoot);

  const skinDark = mat(0x27732c, 0.42, 0.04);
  const skinMid = mat(0x43a847, 0.36, 0.04);
  const flesh = mat(0xecffad, 0.34, 0.02);
  const fleshRim = mat(0xcceb6a, 0.38, 0.02);

  const body = new T.Mesh(new T.BoxGeometry(0.88, 0.88, 0.74), skinDark);
  body.position.y = 0.58;
  body.castShadow = true;
  body.receiveShadow = true;
  avo.add(body);

  const frontSkin = new T.Mesh(new T.BoxGeometry(0.80, 0.80, 0.08), skinMid);
  frontSkin.position.set(0, 0.58, 0.35);
  avo.add(frontSkin);

  const fleshPlate = new T.Mesh(new T.BoxGeometry(0.68, 0.68, 0.07), fleshRim);
  fleshPlate.position.set(0, 0.58, 0.38);
  avo.add(fleshPlate);

  const fleshCore = new T.Mesh(new T.BoxGeometry(0.58, 0.58, 0.05), flesh);
  fleshCore.position.set(0, 0.58, 0.40);
  avo.add(fleshCore);

  const pit = new T.Mesh(new T.SphereGeometry(0.185, 24, 18), mat(0x8c471c, 0.22, 0.08));
  pit.scale.set(1.06, 0.96, 0.64);
  pit.position.set(0, 0.42, 0.45);
  pit.castShadow = true;
  avo.add(pit);

  const whiteMat = new T.MeshBasicMaterial({ color: 0xffffff });
  const pupilMat = mat(0x121c10, 0.12, 0.1);
  for (const sx of [-0.155, 0.155]) {
    const sclera = new T.Mesh(new T.BoxGeometry(0.135, 0.145, 0.04), whiteMat);
    sclera.position.set(sx, 0.72, 0.43);
    avo.add(sclera);

    const pupil = new T.Mesh(new T.BoxGeometry(0.085, 0.09, 0.045), pupilMat);
    pupil.position.set(sx, 0.745, 0.445);
    avo.add(pupil);

    const glint = new T.Mesh(new T.BoxGeometry(0.032, 0.032, 0.02), whiteMat);
    glint.position.set(sx - 0.022, 0.77, 0.468);
    avo.add(glint);
  }

  const mouth = new T.Mesh(new T.BoxGeometry(0.085, 0.065, 0.03), mat(0x702626, 0.4));
  mouth.position.set(0, 0.60, 0.432);
  avo.add(mouth);

  const cheekMat = mat(0xff7282, 0.45);
  for (const sx of [-0.24, 0.24]) {
    const cheek = new T.Mesh(new T.BoxGeometry(0.09, 0.052, 0.03), cheekMat);
    cheek.position.set(sx, 0.62, 0.43);
    avo.add(cheek);
  }

  const stem = new T.Mesh(new T.BoxGeometry(0.09, 0.14, 0.09), mat(0x6b3b17, 0.55));
  stem.position.set(0, 1.09, 0);
  stem.castShadow = true;
  avo.add(stem);

  const leaf = new T.Mesh(new T.BoxGeometry(0.26, 0.06, 0.14), mat(0x52cc4b, 0.35));
  leaf.position.set(0.14, 1.12, -0.02);
  leaf.rotation.set(-0.35, -0.18, 0.32);
  leaf.castShadow = true;
  avo.add(leaf);

  const sweatMat = mat(0x38e2ff, 0.12, 0.1, { emissive: 0x106080, emissiveIntensity: 0.35 });
  for (const [sx, sy, sz, sc] of [[-0.56, 0.88, 0.2, 1.0], [-0.66, 0.68, 0.08, 0.65], [0.58, 0.82, 0.16, 0.78]]) {
    const drop = new T.Mesh(new T.SphereGeometry(0.065 * sc, 16, 12), sweatMat);
    drop.scale.set(0.72, 1.35, 0.72);
    drop.position.set(sx, sy, sz);
    avo.add(drop);
  }

  return avo;
}

function makePixelStar() {
  const g = new T.Group();
  const gold = mat(0xffd94a, 0.18, 0.28, { emissive: 0x805a00, emissiveIntensity: 0.35 });
  const core = new T.Mesh(new T.BoxGeometry(0.32, 0.32, 0.14), gold);
  const hBar = new T.Mesh(new T.BoxGeometry(0.54, 0.16, 0.12), gold);
  const vBar = new T.Mesh(new T.BoxGeometry(0.16, 0.54, 0.12), gold);
  for (const m of [core, hBar, vBar]) {
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

function buildAbyssShaft(scene, wide) {
  const shaftW = wide ? 12.6 : 9.4;
  const shaftD = 9.4;
  const shaftTop = -1.4;
  const shaftH = 20;
  const shaftCenterY = shaftTop - shaftH / 2;
  const wallMat = mat(0x0c1326, 0.85, 0.08);

  // Four enclosing chasm walls strictly below y = -1.4 (never occludes camera or top sunlight!)
  const walls = [
    [0, shaftCenterY, -shaftD / 2, shaftW, shaftH, 0.3],
    [0, shaftCenterY, shaftD / 2, shaftW, shaftH, 0.3],
    [-shaftW / 2, shaftCenterY, 0, 0.3, shaftH, shaftD],
    [shaftW / 2, shaftCenterY, 0, 0.3, shaftH, shaftD],
  ];
  for (const [x, y, z, w, h, d] of walls) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), wallMat);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
  }

  // Receding architectural depth-ribs & faint glowing cyan/indigo strata rings every 1.45 units down!
  const ribMat = mat(0x1b2b4a, 0.62, 0.22);
  const glowMat = new T.MeshBasicMaterial({ color: 0x45d6ff, transparent: true, opacity: 0.34 });
  for (let depth = 0; depth < 11; depth += 1) {
    const y = -2.1 - depth * 1.45;
    const t = depth / 10;
    const insetW = shaftW - 0.35;
    const insetD = shaftD - 0.35;
    for (const [rx, rz, rw, rd] of [
      [0, -insetD / 2, insetW, 0.26],
      [0, insetD / 2, insetW, 0.26],
      [-insetW / 2, 0, 0.26, insetD],
      [insetW / 2, 0, 0.26, insetD],
    ]) {
      const rib = new T.Mesh(new T.BoxGeometry(rw, 0.18, rd), ribMat);
      rib.position.set(rx, y, rz);
      scene.add(rib);
    }
    if (depth % 2 === 0) {
      const stripMat = glowMat.clone();
      stripMat.opacity = 0.36 * (1 - t * 0.5);
      for (const [rx, rz, rw, rd] of [
        [0, -insetD / 2 + 0.14, insetW - 0.2, 0.06],
        [0, insetD / 2 - 0.14, insetW - 0.2, 0.06],
        [-insetW / 2 + 0.14, 0, 0.06, insetD - 0.2],
        [insetW / 2 - 0.14, 0, 0.06, insetD - 0.2],
      ]) {
        const strip = new T.Mesh(new T.BoxGeometry(rw, 0.06, rd), stripMat);
        strip.position.set(rx, y + 0.1, rz);
        scene.add(strip);
      }
    }
  }

  // Deep vertical corner pillars strictly below shaftTop
  const pillarMat = mat(0x162440, 0.72, 0.15);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const p = new T.Mesh(new T.BoxGeometry(0.65, shaftH, 0.65), pillarMat);
      p.position.set(sx * (shaftW / 2 - 0.3), shaftCenterY, sz * (shaftD / 2 - 0.3));
      scene.add(p);
    }
  }

  // Layered translucent volumetric abyss mist planes + eerie cyan-violet core glow from below!
  const mist1 = new T.Mesh(
    new T.PlaneGeometry(shaftW * 1.1, shaftD * 1.1),
    new T.MeshBasicMaterial({
      map: makeMistTexture('rgba(46, 198, 255, 0.22)', 'rgba(20, 32, 68, 0.42)'),
      transparent: true,
      depthWrite: false,
    }),
  );
  mist1.rotation.x = -Math.PI / 2;
  mist1.position.set(0, -4.6, -0.4);
  scene.add(mist1);

  const mist2 = new T.Mesh(
    new T.PlaneGeometry(shaftW * 1.2, shaftD * 1.2),
    new T.MeshBasicMaterial({
      map: makeMistTexture('rgba(138, 72, 255, 0.36)', 'rgba(12, 16, 36, 0.78)'),
      transparent: true,
      depthWrite: false,
    }),
  );
  mist2.rotation.x = -Math.PI / 2;
  mist2.position.set(0, -8.8, -0.3);
  scene.add(mist2);

  const mist3 = new T.Mesh(
    new T.PlaneGeometry(shaftW * 1.3, shaftD * 1.3),
    new T.MeshBasicMaterial({
      map: makeMistTexture('rgba(16, 22, 46, 0.92)', 'rgba(6, 9, 20, 0.98)'),
      transparent: true,
      depthWrite: false,
    }),
  );
  mist3.rotation.x = -Math.PI / 2;
  mist3.position.set(0, -13.5, 0);
  scene.add(mist3);

  // Floating glowing pixel embers / dust motes drifting in the abyss
  const moteMatCyan = new T.MeshBasicMaterial({ color: 0x6ef2ff });
  const moteMatViolet = new T.MeshBasicMaterial({ color: 0xc58aff });
  const motes = [
    [-1.4, -2.8, -0.8], [1.2, -3.5, -1.2], [0.3, -4.4, -0.5], [-0.9, -5.8, -0.2],
    [1.6, -6.2, 0.4], [-2.0, -4.0, 0.6], [0.7, -7.2, -0.9], [-0.4, -8.1, 0.3],
    [2.4, -3.2, -0.4], [-2.6, -5.2, -1.1], [0.1, -2.6, -1.6], [-1.1, -6.6, 0.9],
  ];
  motes.forEach(([mx, my, mz], i) => {
    const m = new T.Mesh(new T.BoxGeometry(0.11, 0.11, 0.11), i % 2 === 0 ? moteMatCyan : moteMatViolet);
    m.position.set(mx, my, mz);
    scene.add(m);
  });
}

export function renderTetrisCover(renderer, width, height) {
  const scene = new T.Scene();
  const wide = width > height;

  // Deep midnight-indigo abyss void
  const abyssColor = 0x0a0f1d;
  scene.background = new T.Color(abyssColor);
  scene.fog = new T.FogExp2(abyssColor, wide ? 0.072 : 0.078);

  // Steep wide-angle vertigo camera looking down the vertical Tetris chasm
  const camera = new T.PerspectiveCamera(wide ? 50 : 52, width / height, 0.1, 60);
  if (wide) {
    camera.position.set(0.55, 6.2, 3.05);
    camera.lookAt(0.0, -0.25, -0.35);
  } else {
    camera.position.set(0.45, 5.95, 2.8);
    camera.lookAt(0.0, -0.15, -0.3);
  }

  // Lighting: bright dramatic sunlight from above + mysterious cyan/violet up-light from deep abyss!
  const topKey = new T.DirectionalLight(0xfff7e6, 2.45);
  topKey.position.set(-3.5, 11.5, 4.5);
  topKey.castShadow = true;
  topKey.shadow.mapSize.set(2048, 2048);
  topKey.shadow.camera.left = -8;
  topKey.shadow.camera.right = 8;
  topKey.shadow.camera.top = 8;
  topKey.shadow.camera.bottom = -8;
  topKey.shadow.normalBias = 0.015;
  topKey.shadow.bias = -0.0004;

  const rim = new T.DirectionalLight(0x88ebff, 1.15);
  rim.position.set(5.5, 6.0, -4.5);

  const heroBounce = new T.PointLight(0xffcf6b, 1.7, 9);
  heroBounce.position.set(0, 1.6, 0.7);

  const abyssGlow = new T.PointLight(0x4b7bff, 6.5, 16);
  abyssGlow.position.set(0, -6.8, -0.4);

  const deepViolet = new T.PointLight(0x9a42ff, 5.0, 14);
  deepViolet.position.set(-1.2, -9.5, 0.6);

  const hemi = new T.HemisphereLight(0xf6ffe6, 0x18254a, 0.95);
  scene.add(topKey, rim, heroBounce, abyssGlow, deepViolet, hemi);

  // Build the architectural vertical Tetris abyss shaft + mist + embers
  buildAbyssShaft(scene, wide);

  // Stepped colorful Tetris bricks lining the rim & plunging deep down the sides (leaving a dramatic dark chasm in the center!)
  const shaftBricks = [
    // Deep chasm bricks (y = -9 .. -5) half-swallowed by the blue/violet abyss mist
    [-3, -9, -2, 'I'], [-2, -9, -2, 'I'], [2, -9, -2, 'O'], [3, -9, -2, 'O'],
    [-3, -8, 1, 'J'], [-2, -8, 1, 'J'], [2, -8, 1, 'L'], [3, -8, 1, 'L'],
    [-3, -7, -1, 'T'], [-2, -7, -1, 'T'], [2, -7, -1, 'S'], [3, -7, -1, 'S'],
    [-2, -6, 2, 'Z'], [-1, -6, 2, 'Z'], [1, -6, 2, 'I'], [2, -6, 2, 'I'],
    [-3, -5, -2, 'L'], [-2, -5, -2, 'L'], [2, -5, -2, 'T'], [3, -5, -2, 'T'],
    [-3, -5, 0, 'S'], [3, -5, 0, 'Z'],

    // Mid-depth walls (y = -4 .. -2)
    [-3, -4, -2, 'Z'], [-2, -4, -2, 'Z'], [2, -4, -2, 'I'], [3, -4, -2, 'I'],
    [-3, -4, -1, 'J'], [-3, -4, 0, 'J'], [3, -4, -1, 'S'], [3, -4, 0, 'S'],
    [-2, -4, 2, 'L'], [-1, -4, 2, 'L'], [1, -4, 2, 'T'], [2, -4, 2, 'T'],

    [-3, -3, -2, 'O'], [-2, -3, -2, 'O'], [2, -3, -2, 'L'], [3, -3, -2, 'L'],
    [-3, -3, 1, 'T'], [-2, -3, 1, 'T'], [2, -3, 1, 'Z'], [3, -3, 1, 'Z'],
    [-1, -3, 2, 'I'], [0, -3, 2, 'I'], [1, -3, 2, 'I'],

    [-3, -2, -1, 'I'], [-3, -2, 0, 'I'], [3, -2, -1, 'O'], [3, -2, 0, 'O'],
    [-2, -2, -2, 'S'], [2, -2, -2, 'J'],
    [-2, -2, 1, 'L'], [2, -2, 1, 'S'],

    // Upper launchpad ledge directly under the leaping avocado (y = -1), cantilevered over the gaping chasm!
    [-1, -1, 0.7, 'O'], [0, -1, 0.7, 'O'], [1, -1, 0.7, 'I'],
    [-2, -1, 1.7, 'J'], [-1, -1, 1.7, 'J'], [2, -1, 1.7, 'L'],
    [-3, -1, -1, 'T'], [-2, -1, -1, 'T'],
    [3, -1, -1, 'Z'], [2, -1, -1, 'Z'],
    [-3, 0, -2, 'S'], [3, 0, -2, 'I'],
    [-3, 0, 1, 'L'], [3, 0, 0, 'T'],
  ];

  // Extra outer canyon cliffs for 1200x630 wide OG card so the edges feel rich & architectural
  if (wide) {
    shaftBricks.push(
      [-4, -1, -2, 'J'], [-4, -1, -1, 'J'], [-4, 0, 0, 'O'], [-4, 0, 1, 'O'],
      [-4, -3, -1, 'L'], [-4, -3, 0, 'L'], [-4, -5, 1, 'I'], [-4, -6, -2, 'T'],
      [4, -1, -2, 'L'], [4, -1, -1, 'L'], [4, 0, 0, 'S'], [4, 0, 1, 'S'],
      [4, -3, -1, 'Z'], [4, -3, 0, 'Z'], [4, -5, 1, 'J'], [4, -6, -2, 'O'],
    );
  }

  for (const [gx, gy, gz, type] of shaftBricks) {
    const brick = makeBeveledBrick(COLORS[type]);
    brick.position.set(gx, gy, gz);
    scene.add(brick);
  }

  // Tumbling broken/falling brick pieces plunging down into the dark center chasm!
  const tumbling = [
    [-0.7, -3.6, -1.1, 'L', 0.4, 0.6, 0.3],
    [0.9, -5.4, -0.7, 'T', -0.5, 0.4, 0.7],
    [-0.2, -7.8, -0.9, 'O', 0.3, -0.5, 0.4],
  ];
  for (const [tx, ty, tz, type, rx, ry, rz] of tumbling) {
    const b = makeBeveledBrick(COLORS[type], 0.84);
    b.position.set(tx, ty, tz);
    b.rotation.set(rx, ry, rz);
    scene.add(b);
  }

  // Hero 3D Boxy Avocado LEAPING UPWARD toward the camera & looking UP!
  const avocado = makeLeapingAvocado();
  avocado.position.set(-0.05, 1.4, 0.18);
  avocado.rotation.set(-0.54, 0.16, -0.06);
  avocado.scale.setScalar(1.24);
  scene.add(avocado);

  // Dynamic white jump-burst puffs directly underneath the leaping avocado's feet!
  const puffMat = mat(0xf4fff0, 0.75, 0.0, { emissive: 0x3b4d38, emissiveIntensity: 0.25 });
  for (const [px, py, pz, r] of [
    [-0.28, 0.34, 0.48, 0.16],
    [0.24, 0.24, 0.44, 0.14],
    [0.02, 0.08, 0.54, 0.18],
    [-0.45, 0.12, 0.36, 0.11],
    [0.42, 0.06, 0.32, 0.10],
  ]) {
    const puff = new T.Mesh(new T.BoxGeometry(r * 1.6, r * 1.6, r * 1.6), puffMat);
    puff.position.set(px, py, pz);
    puff.rotation.set(px * 2, py * 3, pz);
    scene.add(puff);
  }

  // Looming crimson Z-Tetromino plunging past top-left foreground
  const loomingPiece = new T.Group();
  for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [1, 0, 1], [2, 0, 1]]) {
    const b = makeBeveledBrick(COLORS.Z);
    b.position.set(dx, dy, dz);
    loomingPiece.add(b);
  }
  loomingPiece.position.set(-2.55, 3.15, -1.65);
  loomingPiece.rotation.set(0.24, 0.32, -0.22);
  loomingPiece.scale.setScalar(1.08);
  scene.add(loomingPiece);

  // Plunging cyan I-piece on the right
  const rightPiece = new T.Group();
  for (let i = 0; i < 3; i += 1) {
    const b = makeBeveledBrick(COLORS.I);
    b.position.set(0, i, 0);
    rightPiece.add(b);
  }
  rightPiece.position.set(2.55, 0.9, -1.5);
  rightPiece.rotation.set(0.18, -0.25, 0.16);
  scene.add(rightPiece);

  // Gleaming golden pixel star floating above-right
  const star = makePixelStar();
  star.position.set(1.48, 2.38, -0.08);
  star.rotation.set(-0.45, -0.35, 0.18);
  scene.add(star);

  renderer.setSize(width, height, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.14;
  renderer.render(scene, camera);

  // Subtle vignette + crisp anime radial speed-lines
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  ctx.drawImage(renderer.domElement, 0, 0);

  // Soft edge vignette to heighten chasm focus
  const vig = ctx.createRadialGradient(
    width * 0.5, height * 0.45, Math.min(width, height) * 0.25,
    width * 0.5, height * 0.5, Math.max(width, height) * 0.72,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(5,8,18,0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, width, height);

  ctx.save();
  ctx.translate(width * 0.5, height * 0.46);
  ctx.scale(width, height);
  for (let i = 0; i < 64; i += 1) {
    const a = (i * 2 * Math.PI) / 64 + 0.02 * Math.sin(i * 7);
    const r = 0.72;
    const start = 0.44 + 0.14 * Math.abs(Math.cos(i * 19));
    ctx.save();
    ctx.rotate(a);
    const grad = ctx.createLinearGradient(start, 0, r, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(1, 'rgba(255,255,255,0.36)');
    ctx.fillStyle = grad;
    const w = 0.002 + 0.0045 * (Math.sin(i * 13) ** 4);
    ctx.beginPath();
    ctx.moveTo(start, 0);
    ctx.lineTo(r, w);
    ctx.lineTo(r, -w);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  return out.toDataURL('image/png');
}
