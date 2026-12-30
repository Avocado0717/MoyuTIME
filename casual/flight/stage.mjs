import {
  CLOUD_FLOOR,
  HEIGHT,
  HIT_HEIGHT,
  HIT_WIDTH,
  gateBounds,
  wingAngle,
} from './rules.mjs';
import { createStage } from '../../shared/3d/stage.js';
import { enableShadows, mat, toonMat } from '../../shared/3d/primitives.js';
import { createJuice } from '../../shared/3d/juice.js';

const WORLD_SCALE = 0.032;
const HALF_HEIGHT_WORLD = (HEIGHT * 0.5) * WORLD_SCALE; // 6.4
const CLOUD_FLOOR_WORLD = (HEIGHT * 0.5 - CLOUD_FLOOR) * WORLD_SCALE; // -5.44
const GATE_DEPTH = 1.75;
const COLUMN_HEIGHT = 18;
const CAP_HEIGHT = 0.62;
const RIM_HEIGHT = 0.12;

const GATE_PALETTES = {
  still:   { body: 0xb18ef0, cap: 0xd7c4ff, trim: 0x6f4aa8, accent: 0xf7f2ff },
  slide:   { body: 0x5cc4b0, cap: 0x9febdc, trim: 0x2a736b, accent: 0xeafffa },
  stretch: { body: 0xf28c80, cap: 0xffc6bc, trim: 0xa64149, accent: 0xfff1ee },
  mixed:   { body: 0x7e74e6, cap: 0xbcb3ff, trim: 0x483c94, accent: 0xffe07d },
  impact:  { body: 0xf05854, cap: 0xffaca1, trim: 0x9e1f2b, accent: 0xfff4f2 },
  cleared: { body: 0x8ad984, cap: 0xd5f7b0, trim: 0x3b7d3e, accent: 0xfff9c4 },
};

export function yToWorld(y) {
  return (HEIGHT * 0.5 - y) * WORLD_SCALE;
}

export function xToWorld(dx) {
  return dx * WORLD_SCALE;
}

/**
 * Create a cheerful toy-sky gradient backdrop texture.
 */
function createSkyTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#5bb9ff');
  grad.addColorStop(0.52, '#8ed2ff');
  grad.addColorStop(0.82, '#d6eaff');
  grad.addColorStop(1.0, '#ffecd9');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Build a lush two-tier sculpted angel wing with layered primary & covert feathers.
 */
function buildWing(THREE, sideSign) {
  const pivot = new THREE.Group();
  const featherPure = mat(0xffffff, { roughness: 0.34, emissive: 0x1e2033, emissiveIntensity: 0.16 });
  const featherSoft = mat(0xf0eaff, { roughness: 0.4, emissive: 0x18162c, emissiveIntensity: 0.12 });
  const featherTip = mat(0xdfd5ff, { roughness: 0.44, emissive: 0x141226, emissiveIntensity: 0.1 });

  // Plump shoulder covert pad
  const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), featherPure);
  shoulder.scale.set(1.15, 0.52, 1.38);
  shoulder.position.set(0.02, 0.05, sideSign * 0.2);
  pivot.add(shoulder);

  // Leading wing arch bar (gives clean aerodynamic wing sweep from behind!)
  const arch = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), featherPure);
  arch.scale.set(1.25, 0.44, 1.75);
  arch.position.set(0.06, 0.1, sideSign * 0.46);
  arch.rotation.y = sideSign * -0.18;
  pivot.add(arch);

  // Primary outer feathers (4 sculpted tapered plumes fanning outward & back)
  const primaries = [
    { x: 0.06,  y: 0.12, z: 0.72, sx: 1.48, sy: 0.32, sz: 0.62, ry: -0.18, m: featherPure },
    { x: -0.1,  y: 0.1,  z: 0.8,  sx: 1.56, sy: 0.3,  sz: 0.58, ry: -0.34, m: featherPure },
    { x: -0.26, y: 0.07, z: 0.68, sx: 1.36, sy: 0.28, sz: 0.52, ry: -0.52, m: featherSoft },
    { x: -0.36, y: 0.03, z: 0.48, sx: 1.08, sy: 0.26, sz: 0.46, ry: -0.72, m: featherTip },
  ];
  for (const p of primaries) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), p.m);
    f.scale.set(p.sx, p.sy, p.sz);
    f.position.set(p.x, p.y, sideSign * p.z);
    f.rotation.y = sideSign * p.ry;
    pivot.add(f);
  }

  // Secondary upper covert layer (adds rich toy depth when seen from behind & above!)
  const coverts = [
    { x: -0.02, y: 0.14, z: 0.44, sx: 1.05, sy: 0.28, sz: 0.48, ry: -0.25 },
    { x: -0.16, y: 0.12, z: 0.48, sx: 1.0,  sy: 0.26, sz: 0.44, ry: -0.45 },
    { x: -0.24, y: 0.09, z: 0.32, sx: 0.85, sy: 0.24, sz: 0.38, ry: -0.65 },
  ];
  for (const c of coverts) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 6), featherSoft);
    f.scale.set(c.sx, c.sy, c.sz);
    f.position.set(c.x, c.y, sideSign * c.z);
    f.rotation.y = sideSign * c.ry;
    pivot.add(f);
  }

  return pivot;
}

/**
 * Build a spinning star-halo shown above the character's head when bonked!
 */
function buildDizzyHalo(THREE) {
  const halo = new THREE.Group();
  halo.visible = false;
  const starGeo = new THREE.OctahedronGeometry(0.13, 0);
  const colors = [0xffd166, 0xff6b6b, 0xfff3b0];
  for (let i = 0; i < 3; i++) {
    const angle = (i / 3) * Math.PI * 2;
    const star = new THREE.Mesh(
      starGeo,
      new THREE.MeshStandardMaterial({ color: colors[i], emissive: colors[i], emissiveIntensity: 0.4, roughness: 0.3 })
    );
    star.position.set(Math.cos(angle) * 0.46, 0, Math.sin(angle) * 0.46);
    halo.add(star);
  }
  return halo;
}

/**
 * Build a handcrafted chunky low-poly 3D Flying Pig facing +X!
 * Features distinct chubby head + body + cream-pink tummy + folded floppy ears +
 * real 3D helical corkscrew tail + layered wings + expressive face.
 */
function buildPig(THREE) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const pinkM = mat(0xffaebc, { roughness: 0.38, metalness: 0.02 });
  const tummyM = mat(0xffd2db, { roughness: 0.44 });
  const snoutM = mat(0xff7f98, { roughness: 0.42 });
  const snoutRimM = mat(0xff9bb0, { roughness: 0.4 });
  const earInnerM = mat(0xf06282, { roughness: 0.5 });
  const hoofM = mat(0x6b3e52, { roughness: 0.45 });
  const strapM = mat(0xffe07d, { roughness: 0.42, metalness: 0.08 });
  const darkM = mat(0x231b2e, { roughness: 0.3 });
  const whiteM = mat(0xffffff, { roughness: 0.22 });
  const cheekM = mat(0xff6b88, { roughness: 0.5 });

  // 1. Plump pear-shaped piggy torso (slightly fuller rear)
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.55, 24, 18), pinkM);
  torso.scale.set(1.16, 0.92, 0.96);
  torso.position.set(-0.08, -0.02, 0);
  bodyGroup.add(torso);

  // Distinct round piggy head merged smoothly at front (+X)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 22, 16), pinkM);
  head.scale.set(1.04, 0.98, 0.96);
  head.position.set(0.32, 0.08, 0);
  bodyGroup.add(head);

  // Soft lighter-pink chubby tummy patch underneath
  const tummy = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), tummyM);
  tummy.scale.set(1.18, 0.62, 0.82);
  tummy.position.set(-0.04, -0.26, 0);
  bodyGroup.add(tummy);

  // Cute golden wing-harness band around torso (adds charming toy detail from behind!)
  const harness = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.036, 8, 22), strapM);
  harness.rotation.y = Math.PI / 2;
  harness.scale.set(1.02, 0.94, 1);
  harness.position.set(0.02, 0.02, 0);
  bodyGroup.add(harness);

  // Cute glossy highlight pill on upper back
  const sheen = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xffe0e8 })
  );
  sheen.scale.set(1.5, 0.4, 0.82);
  sheen.position.set(-0.18, 0.41, 0.12);
  bodyGroup.add(sheen);

  // 2. Sculpted oval piggy snout with rim + two dark nostrils
  const snoutBase = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.22, 18), snoutRimM);
  snoutBase.rotation.z = -Math.PI / 2;
  snoutBase.scale.set(0.86, 1, 1.2);
  snoutBase.position.set(0.71, 0.02, 0);
  bodyGroup.add(snoutBase);

  const snoutFace = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.19, 0.06, 18), snoutM);
  snoutFace.rotation.z = -Math.PI / 2;
  snoutFace.scale.set(0.84, 1, 1.18);
  snoutFace.position.set(0.81, 0.02, 0);
  bodyGroup.add(snoutFace);

  for (const sz of [-0.085, 0.085]) {
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), darkM);
    nostril.scale.set(0.45, 1.3, 0.82);
    nostril.position.set(0.84, 0.03, sz);
    bodyGroup.add(nostril);
  }

  // Happy little smile curve under snout (hidden when shockMouth is open)
  const smileCurve = new THREE.Mesh(
    new THREE.TorusGeometry(0.11, 0.022, 6, 14, Math.PI * 0.85),
    darkM
  );
  smileCurve.rotation.set(0, Math.PI / 2, Math.PI * 1.08);
  smileCurve.position.set(0.67, -0.14, 0);
  bodyGroup.add(smileCurve);

  // Shock O-mouth
  const shockMouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 10, 8),
    mat(0xd93838, { roughness: 0.4 })
  );
  shockMouth.scale.set(0.58, 1.1, 0.9);
  shockMouth.position.set(0.68, -0.18, 0);
  shockMouth.visible = false;
  bodyGroup.add(shockMouth);

  // 3. Cute folded floppy piggy ears (base + gently flopped forward tip!)
  const ears = [];
  for (const sz of [-1, 1]) {
    const earGroup = new THREE.Group();
    earGroup.position.set(0.24, 0.42, sz * 0.3);
    earGroup.rotation.set(sz * 0.38, sz * 0.14, -0.18);

    // Rounded ear base
    const earBase = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), pinkM);
    earBase.scale.set(0.95, 1.15, 0.45);
    earBase.position.y = 0.07;
    earGroup.add(earBase);

    // Cute gently flopped forward ear tip
    const earTip = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), pinkM);
    earTip.scale.set(1.05, 0.85, 0.38);
    earTip.position.set(0.08, 0.19, sz * 0.03);
    earTip.rotation.z = -0.58;
    earGroup.add(earTip);

    // Rosy inner ear
    const earInner = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), earInnerM);
    earInner.scale.set(0.75, 0.95, 0.25);
    earInner.position.set(0.05, 0.1, sz * 0.045);
    earGroup.add(earInner);

    bodyGroup.add(earGroup);
    ears.push({ group: earGroup, baseRotZ: -0.18 });
  }

  // 4. Expressive glossy eyes, brows & rosy cheeks
  const eyeGroups = [];
  const pupils = [];
  const brows = [];
  for (const sz of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(0.54, 0.22, sz * 0.24);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.145, 14, 10), whiteM);
    eyeGroup.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.082, 10, 8), darkM);
    pupil.position.set(0.105, 0.01, sz * 0.04);
    eyeGroup.add(pupil);
    pupils.push({ mesh: pupil, side: sz });

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), whiteM);
    glint.position.set(0.15, 0.055, sz * 0.06);
    eyeGroup.add(glint);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.042, 0.16), darkM);
    brow.position.set(0.065, 0.14, sz * 0.02);
    brow.rotation.y = sz * 0.45;
    eyeGroup.add(brow);
    brows.push({ mesh: brow, side: sz, baseY: 0.14 });

    eyeGroups.push(eyeGroup);
    bodyGroup.add(eyeGroup);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8), cheekM);
    cheek.scale.set(0.65, 0.5, 0.42);
    cheek.position.set(0.52, 0.01, sz * 0.37);
    bodyGroup.add(cheek);
  }

  // 5. Real 3D helical corkscrew piggy tail (unmistakably adorable from behind!)
  const tailGroup = new THREE.Group();
  tailGroup.position.set(-0.66, 0.07, 0);
  const tailPts = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    const angle = u * Math.PI * 3.1;
    const r = 0.04 + Math.sin(u * Math.PI) * 0.095;
    tailPts.push(new THREE.Vector3(-u * 0.34, Math.sin(angle) * r + u * 0.09, Math.cos(angle) * r));
  }
  const tailCurve = new THREE.CatmullRomCurve3(tailPts);
  const tailMesh = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 26, 0.042, 8, false), snoutM);
  tailGroup.add(tailMesh);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.044, 8, 6), snoutM);
  tailTip.position.copy(tailPts.at(-1));
  tailGroup.add(tailTip);
  bodyGroup.add(tailGroup);

  // 6. 4 cute tapered piggy legs with distinct brown hooves
  const legs = [];
  const legPositions = [
    [0.24, -0.4, 0.24],
    [0.24, -0.4, -0.24],
    [-0.32, -0.4, 0.24],
    [-0.32, -0.4, -0.24],
  ];
  for (const [lx, ly, lz] of legPositions) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, ly, lz);
    const thigh = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), pinkM);
    thigh.scale.set(1, 1.1, 1);
    legPivot.add(thigh);
    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.068, 0.22, 10), pinkM);
    calf.position.y = -0.11;
    legPivot.add(calf);
    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.08, 10), hoofM);
    hoof.position.y = -0.23;
    legPivot.add(hoof);
    bodyGroup.add(legPivot);
    legs.push(legPivot);
  }

  // 7. Two layered angel wings
  const nearWing = buildWing(THREE, 1);
  nearWing.position.set(0.02, 0.2, 0.45);
  bodyGroup.add(nearWing);

  const farWing = buildWing(THREE, -1);
  farWing.position.set(0.02, 0.2, -0.45);
  bodyGroup.add(farWing);

  const dizzyHalo = buildDizzyHalo(THREE);
  dizzyHalo.position.set(0.28, 0.72, 0);
  bodyGroup.add(dizzyHalo);

  enableShadows(root, true, false);
  return {
    root,
    bodyGroup,
    nearWing,
    farWing,
    tailGroup,
    legs,
    ears,
    eyeGroups,
    pupils,
    brows,
    smileCurve,
    shockMouth,
    dizzyHalo,
  };
}

/**
 * Build a handcrafted chunky low-poly 3D Turbo Turtle facing +X!
 * Features sculpted raised hexagonal shell scutes + warm golden rim + segmented plastron belly +
 * expressive turtle head with happy smile + wing harness buckle + paddling flippers.
 */
function buildTurtle(THREE) {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const shellBaseM = toonMat(0x3f823a, { roughness: 0.46 });
  const scuteM = toonMat(0x5aa84d, { roughness: 0.4 });
  const scuteTrimM = mat(0x285a29, { roughness: 0.6 });
  const shellRimM = mat(0xebca6e, { roughness: 0.5 });
  const bellyM = mat(0xfae59d, { roughness: 0.58 });
  const skinM = mat(0x9bd952, { roughness: 0.44 });
  const skinLightM = mat(0xbce874, { roughness: 0.48 });
  const strapM = mat(0x47aef5, { roughness: 0.45 });
  const buckleM = mat(0xffd166, { roughness: 0.3, metalness: 0.25 });
  const darkM = mat(0x1f281d, { roughness: 0.3 });
  const whiteM = mat(0xffffff, { roughness: 0.22 });
  const cheekM = mat(0xff8fa3, { roughness: 0.55 });

  // 1. Domed carapace shell with raised hexagonal scutes!
  const shellGroup = new THREE.Group();
  shellGroup.position.set(-0.08, -0.05, 0);
  bodyGroup.add(shellGroup);

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.56, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    shellBaseM
  );
  dome.scale.set(1.2, 0.96, 1.02);
  shellGroup.add(dome);

  // Center crown hexagonal scute plate on top of shell
  const crownScute = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 6), scuteM);
  crownScute.scale.set(1.18, 1, 1);
  crownScute.position.set(0, 0.51, 0);
  shellGroup.add(crownScute);

  // Ring of 6 raised side hexagonal scutes hugging the dome curve
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 0.075, 6), scuteM);
    const sx = Math.cos(a) * 0.47;
    const sz = Math.sin(a) * 0.4;
    plate.position.set(sx, 0.28, sz);
    // Tilt outward along dome normal
    plate.lookAt(sx * 2.2, 0.92, sz * 2.2);
    plate.rotateX(Math.PI / 2);
    shellGroup.add(plate);
  }

  // Crisp dark green groove rim + warm golden bevel trim around shell edge
  const grooveRim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.068, 8, 20), scuteTrimM);
  grooveRim.rotation.x = Math.PI / 2;
  grooveRim.scale.set(1.18, 1.0, 1);
  grooveRim.position.y = -0.02;
  shellGroup.add(grooveRim);

  const goldRim = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.052, 8, 20), shellRimM);
  goldRim.rotation.x = Math.PI / 2;
  goldRim.scale.set(1.17, 0.99, 1);
  goldRim.position.y = -0.07;
  shellGroup.add(goldRim);

  // Cream-yellow plastron belly underneath
  const belly = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.4, 0.16, 14), bellyM);
  belly.scale.set(1.16, 1, 0.96);
  belly.position.y = -0.14;
  shellGroup.add(belly);

  // Sky-blue aviator wing strap + tiny golden buckle
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.044, 8, 20), strapM);
  strap.rotation.y = Math.PI / 2;
  strap.scale.set(1.04, 0.92, 1);
  strap.position.set(0.06, 0.08, 0);
  shellGroup.add(strap);

  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.08), buckleM);
  buckle.position.set(0.06, -0.22, 0);
  shellGroup.add(buckle);

  // 2. Neck + cute sculpted lime-green turtle head poking forward (+X)
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.21, 0.28, 10), skinM);
  neck.rotation.z = -Math.PI / 2 + 0.32;
  neck.position.set(0.46, 0.03, 0);
  bodyGroup.add(neck);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 14), skinM);
  head.scale.set(1.15, 0.96, 0.96);
  head.position.set(0.68, 0.15, 0);
  bodyGroup.add(head);

  // Lighter green cute turtle chin/jaw
  const jaw = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), skinLightM);
  jaw.scale.set(1.1, 0.56, 0.92);
  jaw.position.set(0.74, 0.02, 0);
  bodyGroup.add(jaw);

  // Tiny nostrils
  for (const sz of [-0.06, 0.06]) {
    const n = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), darkM);
    n.position.set(1.02, 0.17, sz);
    bodyGroup.add(n);
  }

  // Happy turtle smile curve
  const smileCurve = new THREE.Mesh(
    new THREE.TorusGeometry(0.1, 0.022, 6, 14, Math.PI * 0.85),
    darkM
  );
  smileCurve.rotation.set(0, Math.PI / 2, Math.PI * 1.08);
  smileCurve.position.set(0.92, 0.06, 0);
  bodyGroup.add(smileCurve);

  // Shock O-mouth
  const shockMouth = new THREE.Mesh(
    new THREE.SphereGeometry(0.088, 10, 8),
    mat(0xd93838, { roughness: 0.4 })
  );
  shockMouth.scale.set(0.55, 1.05, 0.9);
  shockMouth.position.set(0.94, 0.03, 0);
  shockMouth.visible = false;
  bodyGroup.add(shockMouth);

  // Expressive glossy eyes, brows & blush cheeks
  const eyeGroups = [];
  const pupils = [];
  const brows = [];
  for (const sz of [-1, 1]) {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(0.8, 0.25, sz * 0.2);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.132, 14, 10), whiteM);
    eyeGroup.add(sclera);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.074, 10, 8), darkM);
    pupil.position.set(0.09, 0.01, sz * 0.035);
    eyeGroup.add(pupil);
    pupils.push({ mesh: pupil, side: sz });

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 6), whiteM);
    glint.position.set(0.135, 0.048, sz * 0.05);
    eyeGroup.add(glint);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.04, 0.14), darkM);
    brow.position.set(0.055, 0.13, sz * 0.02);
    brow.rotation.y = sz * 0.45;
    eyeGroup.add(brow);
    brows.push({ mesh: brow, side: sz, baseY: 0.13 });

    eyeGroups.push(eyeGroup);
    bodyGroup.add(eyeGroup);

    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), cheekM);
    cheek.scale.set(0.65, 0.5, 0.4);
    cheek.position.set(0.76, 0.09, sz * 0.3);
    bodyGroup.add(cheek);
  }

  // Cute wagging turtle tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(-0.74, -0.1, 0);
  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.28, 8), skinM);
  tail.rotation.z = Math.PI / 2 + 0.25;
  tailGroup.add(tail);
  bodyGroup.add(tailGroup);

  // 4 adorable paddling turtle flippers with tiny toe-dots
  const legs = [];
  const legPositions = [
    [0.24, -0.24, 0.38, 1.15],
    [0.24, -0.24, -0.38, 1.15],
    [-0.4, -0.24, 0.36, 0.95],
    [-0.4, -0.24, -0.36, 0.95],
  ];
  for (const [lx, ly, lz, sc] of legPositions) {
    const legPivot = new THREE.Group();
    legPivot.position.set(lx, ly, lz);
    const flipper = new THREE.Mesh(new THREE.SphereGeometry(0.14 * sc, 10, 8), skinM);
    flipper.scale.set(1.35, 0.58, 0.85);
    flipper.position.y = -0.06;
    legPivot.add(flipper);
    const nail = new THREE.Mesh(new THREE.SphereGeometry(0.04 * sc, 6, 6), bellyM);
    nail.position.set(0.16 * sc, -0.07, 0);
    legPivot.add(nail);
    bodyGroup.add(legPivot);
    legs.push(legPivot);
  }

  // Layered angel wings strapped to shell
  const nearWing = buildWing(THREE, 1);
  nearWing.position.set(-0.02, 0.22, 0.46);
  bodyGroup.add(nearWing);

  const farWing = buildWing(THREE, -1);
  farWing.position.set(-0.02, 0.22, -0.46);
  bodyGroup.add(farWing);

  const dizzyHalo = buildDizzyHalo(THREE);
  dizzyHalo.position.set(0.46, 0.66, 0);
  bodyGroup.add(dizzyHalo);

  enableShadows(root, true, false);
  return {
    root,
    bodyGroup,
    nearWing,
    farWing,
    tailGroup,
    legs,
    ears: [],
    eyeGroups,
    pupils,
    brows,
    smileCurve,
    shockMouth,
    dizzyHalo,
  };
}

/**
 * Build a bright, wide, fluffy low-poly toy cloud cluster.
 */
function buildCloudCluster(THREE, colorHex = 0xffffff, scale = 1) {
  const group = new THREE.Group();
  const cloudM = toonMat(colorHex, {
    roughness: 0.72,
    emissive: colorHex,
    emissiveIntensity: 0.22,
  });
  const puffs = [
    [0, 0.14, 0, 0.92],
    [-0.96, -0.1, 0.08, 0.68],
    [0.98, -0.12, -0.04, 0.7],
    [0.36, 0.34, 0.16, 0.58],
    [-0.42, 0.28, -0.12, 0.54],
    [1.48, -0.22, 0.05, 0.46],
    [-1.44, -0.2, -0.05, 0.45],
  ];
  for (const [x, y, z, r] of puffs) {
    const puff = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), cloudM);
    puff.position.set(x, y, z);
    puff.scale.set(1.08, 0.86, 0.95);
    puff.rotation.set(x * 0.5, y * 0.8, z);
    group.add(puff);
  }
  group.scale.setScalar(scale);
  return group;
}

/**
 * Build one reusable 3D cloud-gate pair with non-overlapping cap & rim (zero Z-fighting!).
 */
function buildGateUnit(THREE) {
  const root = new THREE.Group();
  root.visible = false;

  const makeColumn = (isUpper) => {
    const col = new THREE.Group();
    const dir = isUpper ? 1 : -1;
    const bodyMat = mat(GATE_PALETTES.still.body, { roughness: 0.48 });
    const capMat = mat(GATE_PALETTES.still.cap, { roughness: 0.38 });
    const trimMat = mat(GATE_PALETTES.still.trim, { roughness: 0.5 });
    const accentMat = mat(GATE_PALETTES.still.accent, { roughness: 0.32 });

    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(1.08, RIM_HEIGHT, GATE_DEPTH + 0.06),
      trimMat
    );
    rim.position.y = dir * (RIM_HEIGHT * 0.5);
    col.add(rim);

    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, CAP_HEIGHT, GATE_DEPTH),
      capMat
    );
    cap.position.y = dir * (RIM_HEIGHT + CAP_HEIGHT * 0.5);
    col.add(cap);

    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.86, COLUMN_HEIGHT, GATE_DEPTH * 0.84),
      bodyMat
    );
    shaft.position.y = dir * (RIM_HEIGHT + CAP_HEIGHT + COLUMN_HEIGHT * 0.5);
    col.add(shaft);

    const shineFront = new THREE.Mesh(new THREE.BoxGeometry(0.16, COLUMN_HEIGHT - 0.1, 0.04), accentMat);
    shineFront.position.set(-0.22, shaft.position.y, GATE_DEPTH * 0.42 + 0.025);
    col.add(shineFront);

    const shineSide = new THREE.Mesh(new THREE.BoxGeometry(0.04, COLUMN_HEIGHT - 0.1, 0.24), accentMat);
    shineSide.position.set(-0.43 - 0.02, shaft.position.y, 0.28);
    col.add(shineSide);

    const boltL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.05), trimMat);
    boltL.position.set(-0.34, cap.position.y, GATE_DEPTH * 0.5 + 0.03);
    col.add(boltL);

    const boltR = boltL.clone();
    boltR.position.x = 0.34;
    col.add(boltR);

    const badgeFront = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.05), accentMat);
    badgeFront.position.set(0, cap.position.y, GATE_DEPTH * 0.5 + 0.03);
    col.add(badgeFront);

    const badgeSide = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.12, 0.65), accentMat);
    badgeSide.position.set(-0.52 - 0.025, cap.position.y, 0);
    col.add(badgeSide);

    enableShadows(col, true, true);
    return { group: col, bodyMat, capMat, trimMat, accentMat };
  };

  const upper = makeColumn(true);
  const lower = makeColumn(false);
  root.add(upper.group, lower.group);

  return { root, upper, lower };
}

function applyColumnPalette(column, palette) {
  column.bodyMat.color.setHex(palette.body);
  column.capMat.color.setHex(palette.cap);
  column.trimMat.color.setHex(palette.trim);
  column.accentMat.color.setHex(palette.accent);
}

/**
 * Create the full 3D Three.js stage for When Pigs Fly (大飞猪).
 */
export function flightRenderer(container, { coverMode = false } = {}) {
  const stage = createStage(container, {
    bg: 0x67bfff,
    fog: coverMode ? { color: 0x9cd9ff, near: 18, far: 58 } : { color: 0xbce2ff, near: 36, far: 82 },
    fov: 40,
    near: 0.1,
    far: 160,
    cameraPos: [2.8, 0.4, 18.2],
    lookAt: [3.2, -0.05, 0],
    shadows: true,
    maxDpr: 2,
  });

  const { THREE, scene, camera } = stage;
  const juice = createJuice(stage);

  stage.lights.hemi.color.setHex(0xffffff);
  stage.lights.hemi.groundColor.setHex(0xf3dffb);
  stage.lights.hemi.intensity = 1.35;
  stage.lights.sun.position.set(7, 14, 10);
  stage.lights.sun.intensity = 1.25;
  stage.lights.rim.color.setHex(0xd4ecff);
  stage.lights.rim.intensity = 0.6;

  // 1. Sky backdrop plane (used in side-view gameplay)
  const skyPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 80),
    new THREE.MeshBasicMaterial({ map: createSkyTexture(THREE), depthWrite: false, fog: false })
  );
  skyPlane.position.set(8, 0, -32);
  scene.add(skyPlane);

  // 2. Chunky sunlit toy sun with soft glow halo
  const sunGroup = new THREE.Group();
  sunGroup.position.set(14.5, 6.2, -24);
  const sunCore = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.1, 1),
    new THREE.MeshBasicMaterial({ color: 0xfff3a8, fog: false })
  );
  const sunHalo = new THREE.Mesh(
    new THREE.RingGeometry(2.45, 3.05, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff8cc, transparent: true, opacity: 0.55, side: THREE.DoubleSide, fog: false })
  );
  sunGroup.add(sunCore, sunHalo);
  scene.add(sunGroup);

  // 3. Multi-layer parallax low-poly fluffy clouds
  const cloudLayers = [
    { z: -20, yBase: 3.6, spacing: 12.0, speed: 0.14, scale: 1.45, color: 0xffffff, items: [] },
    { z: -12, yBase: -0.4, spacing: 10.5, speed: 0.24, scale: 1.15, color: 0xfff9f6, items: [] },
    { z: -6.0, yBase: -3.1, spacing: 9.2, speed: 0.36, scale: 0.95, color: 0xf8f2ff, items: [] },
  ];
  for (const layer of cloudLayers) {
    for (let i = 0; i < 8; i++) {
      const c = buildCloudCluster(THREE, layer.color, layer.scale * (0.86 + (i % 3) * 0.12));
      c.userData.baseY = layer.yBase + ((i % 3) - 1) * 1.45;
      c.userData.slot = i;
      scene.add(c);
      layer.items.push(c);
    }
  }

  // 4. Fluffy sea of clouds along CLOUD_FLOOR_WORLD
  const floorGroup = new THREE.Group();
  const floorStrip = new THREE.Mesh(
    new THREE.BoxGeometry(110, 4.2, 42),
    mat(0xede6ff, { roughness: 0.88, emissive: 0x201830, emissiveIntensity: 0.12 })
  );
  floorStrip.position.set(8, CLOUD_FLOOR_WORLD - 2.35, -4);
  floorStrip.receiveShadow = true;
  floorGroup.add(floorStrip);

  const floorPuffs = [];
  const floorSpacing = 3.1;
  const floorCount = 18;
  for (let i = 0; i < floorCount; i++) {
    const puff = buildCloudCluster(THREE, i % 2 === 0 ? 0xffffff : 0xf4edff, 1.18 + (i % 3) * 0.1);
    puff.userData.slot = i;
    puff.userData.z = (i % 2 === 0 ? 0.85 : -1.05);
    floorGroup.add(puff);
    floorPuffs.push(puff);
  }
  scene.add(floorGroup);

  // 5. Gate pool (10 units so cover mode can render 7+ dramatic receding obstacle layers!)
  const gatePool = [];
  for (let i = 0; i < 10; i++) {
    const g = buildGateUnit(THREE);
    scene.add(g.root);
    gatePool.push(g);
  }

  // 6. Both upgraded 3D characters
  const characters = {
    pig: buildPig(THREE),
    turtle: buildTurtle(THREE),
  };
  scene.add(characters.pig.root);
  scene.add(characters.turtle.root);
  characters.turtle.root.visible = false;

  // Impact contact burst ring
  const impactRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.09, 8, 18),
    new THREE.MeshBasicMaterial({ color: 0xffe082 })
  );
  impactRing.visible = false;
  scene.add(impactRing);

  // Cover-only wind-stream puffs whipping past the left sky edge (zero overlap with gate caps!)
  if (coverMode) {
    const puffGeo = new THREE.DodecahedronGeometry(0.11, 0);
    const puffMat = toonMat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.35 });
    const specs = [
      [1.8, 0.45, -1.75, 0.8],
      [3.4, 0.15, -2.55, 0.62],
    ];
    for (const [px, py, pz, s] of specs) {
      const m = new THREE.Mesh(puffGeo, puffMat);
      m.position.set(px, py, pz);
      m.scale.setScalar(s);
      scene.add(m);
    }
  }

  function fitCamera() {
    if (coverMode) {
      // Sweeping diagonal over-the-pig's-back 3/4 FPV perspective:
      // Lateral +Z camera offset fans the 6 straight-line gates cleanly from left-foreground across to right-horizon,
      // showing crisp 3D side faces, open sky between layers, and the pig's back/ears/wing in the bottom-left (no lower body!).
      camera.fov = 50;
      camera.updateProjectionMatrix();
      stage.setCamera([-1.05, 0.96, 2.38], [10.4, 0.42, -0.45]);
      return;
    }

    const w = Math.max(container.clientWidth || window.innerWidth || 1, 1);
    const h = Math.max(container.clientHeight || window.innerHeight || 1, 1);
    const aspect = w / h;
    const isPortrait = aspect < 0.85;

    const fovDeg = isPortrait ? Math.min(40 + 10, 52) : 40;
    camera.fov = fovDeg;
    camera.updateProjectionMatrix();

    const tanHalfV = Math.tan((fovDeg * Math.PI) / 360);
    const distForHeight = (HALF_HEIGHT_WORLD + 0.35) / tanHalfV;
    const minAheadWidth = isPortrait ? 13.8 : 16.5;
    const distForWidth = (minAheadWidth * 0.5) / (tanHalfV * Math.max(aspect, 0.38));
    const dist = Math.max(distForHeight, isPortrait ? Math.min(distForWidth, 27) : distForHeight);

    const visibleHalfX = dist * tanHalfV * aspect;
    const camX = Math.min(visibleHalfX * 0.44, 4.6);

    stage.setCamera([camX - 0.85, 0.48, dist], [camX, -0.08, 0]);
    skyPlane.position.x = camX;
    floorStrip.position.x = camX;
  }
  fitCamera();

  let currentRound = null;
  let currentPhase = 'ready';
  let selectedAvatar = 'pig';
  let idleTime = 0;

  function activeChar() {
    return characters[selectedAvatar] ?? characters.pig;
  }

  function applyAvatarVisibility(name) {
    selectedAvatar = name === 'turtle' ? 'turtle' : 'pig';
    characters.pig.root.visible = selectedAvatar === 'pig';
    characters.turtle.root.visible = selectedAvatar === 'turtle';
  }

  function animateCharacter(char, { y, tilt, flapRad, kickSpeed, shocked, bonked, lookY, t }) {
    char.root.position.set(0, y, 0);
    char.root.rotation.z = bonked ? -0.65 : -tilt * 1.1;
    char.root.rotation.y = coverMode ? 0.0 : 0.22;

    // Vigorous flapping wings
    const wingLift = -flapRad * 2.45;
    char.nearWing.rotation.x = 0.28 + wingLift;
    char.nearWing.rotation.z = flapRad * 0.42;
    char.farWing.rotation.x = -(0.28 + wingLift);
    char.farWing.rotation.z = flapRad * 0.42;

    // Floppy ears bounce subtly with wing flaps
    for (const ear of char.ears) {
      ear.group.rotation.z = ear.baseRotZ + flapRad * 0.65;
    }

    // Wiggling curly tail & kicking stubby feet/flippers
    char.tailGroup.rotation.z = Math.sin(t * 11) * 0.22;
    char.legs.forEach((leg, idx) => {
      leg.rotation.z = Math.sin(t * kickSpeed + idx * 1.4) * 0.34 - tilt * 0.35;
    });

    // Expressive eyes, smile & shock mouth
    const alarmed = shocked || bonked;
    for (const eg of char.eyeGroups) {
      eg.scale.setScalar(alarmed ? 1.14 : 1.0);
    }
    for (const { mesh, side } of char.pupils) {
      mesh.position.y = 0.01 + Math.max(-0.045, Math.min(0.045, lookY * 0.025));
      mesh.scale.setScalar(shocked ? 0.72 : 1.0);
      mesh.position.z = side * (shocked ? 0.035 : 0.04);
    }
    for (const { mesh, side, baseY } of char.brows) {
      mesh.rotation.z = shocked ? 0.34 : (bonked ? -0.32 : -0.06);
      mesh.position.y = baseY + (shocked ? 0.022 : 0);
      mesh.rotation.y = side * 0.45;
    }
    if (char.smileCurve) char.smileCurve.visible = !alarmed;
    char.shockMouth.visible = alarmed;

    char.dizzyHalo.visible = bonked;
    if (bonked) {
      char.dizzyHalo.rotation.y = t * 6.5;
    }
  }

  function renderCoverScene(t) {
    applyAvatarVisibility('pig');
    const pig = characters.pig;
    animateCharacter(pig, {
      y: -0.58,
      tilt: -0.14,
      flapRad: -0.2,
      kickSpeed: 8,
      shocked: false,
      bonked: false,
      lookY: 0.25,
      t,
    });
    // Riding-on-the-pig's-back in bottom-left foreground: only top of pink back + golden strap + folded ears + sweeping wing!
    // Zero lower body/legs visible; pig banks gently toward Gate 1 along +X.
    pig.root.position.set(0.05, 0.04, 1.64);
    pig.root.rotation.set(0.12, 0.12, 0.05);
    pig.nearWing.rotation.set(0.3, 0, -0.06);
    pig.farWing.rotation.set(-0.24, 0, -0.06);
    for (const { mesh } of pig.brows) mesh.visible = false;

    // Crisp side-top sunlight so every gate shows bright sunlit face + shaded 3D side volume!
    stage.lights.sun.position.set(1, 16, 16);
    stage.lights.sun.intensity = 1.5;
    stage.lights.hemi.intensity = 1.15;

    // 6 obstacle gates marching along z=0: viewed from z=+2.38, they fan cleanly from center-left -> center -> far-right
    // with crisp open sky & clouds between layers and full 3D architectural depth!
    const coverGates = [
      { x: 4.8,  gapTop: 2.25, gapBottom: -1.35, width: 1.72, kind: 'still',   z: 0 },
      { x: 10.2, gapTop: 3.15, gapBottom: -0.25, width: 1.82, kind: 'slide',   z: 0 },
      { x: 16.0, gapTop: 1.45, gapBottom: -1.85, width: 1.9,  kind: 'stretch', z: 0 },
      { x: 22.2, gapTop: 2.85, gapBottom: -0.55, width: 1.88, kind: 'mixed',   z: 0 },
      { x: 28.8, gapTop: 1.85, gapBottom: -1.55, width: 1.92, kind: 'still',   z: 0 },
      { x: 36.0, gapTop: 3.0,  gapBottom: -0.4,  width: 1.88, kind: 'slide',   z: 0 },
    ];
    gatePool.forEach((unit, idx) => {
      const spec = coverGates[idx];
      if (!spec) {
        unit.root.visible = false;
        return;
      }
      unit.root.visible = true;
      unit.root.position.set(spec.x, 0, spec.z);
      unit.root.rotation.y = 0;
      unit.upper.group.position.y = spec.gapTop;
      unit.lower.group.position.y = spec.gapBottom;
      unit.upper.group.scale.x = spec.width;
      unit.lower.group.scale.x = spec.width;
      const pal = GATE_PALETTES[spec.kind];
      applyColumnPalette(unit.upper, pal);
      applyColumnPalette(unit.lower, pal);
    });

    // Multi-depth clouds woven between the receding gate layers and framing left/upper/right sky!
    const coverClouds = [
      [5.5,  4.2, -5.8, 1.3],
      [11.8, -1.6, -4.5, 1.15],
      [13.0,  4.6, -8.2, 1.55],
      [17.8,  1.2, -6.5, 1.35],
      [23.5,  4.9, -9.8, 1.8],
      [24.5, -1.9, -7.2, 1.55],
      [30.5,  3.2, -10.5, 2.0],
      [11.5,  3.4,  5.5, 1.2],
      [21.0,  2.2,  6.2, 1.45],
      [31.0,  0.6,  6.8, 1.75],
    ];
    let ci = 0;
    for (const layer of cloudLayers) {
      for (const cloud of layer.items) {
        const spec = coverClouds[ci++];
        if (spec) {
          cloud.visible = true;
          cloud.position.set(spec[0], spec[1], spec[2]);
          cloud.scale.setScalar(spec[3]);
        } else {
          cloud.visible = false;
        }
      }
    }

    // Wide seamless cloud sea horizon below the gates
    floorStrip.scale.set(4.8, 1, 9.0);
    floorStrip.position.set(22, CLOUD_FLOOR_WORLD - 2.35, -2);
    floorPuffs.forEach((puff, i) => {
      const col = i % 9;
      const row = Math.floor(i / 9);
      const px = col * 4.4 + 1.5;
      puff.position.set(px, CLOUD_FLOOR_WORLD - 0.15, (row === 0 ? -4.2 : 3.4) + (col % 2) * 1.0);
    });

    // Clean bright sky + warm sun glowing cleanly in the open upper-right sky!
    skyPlane.visible = false;
    sunGroup.position.set(25.5, 7.6, 8.8);
    sunGroup.rotation.y = -Math.PI / 2 - 0.18;
  }

  function syncScene(dt, t) {
    idleTime += dt;
    sunHalo.rotation.z = t * 0.25;

    if (coverMode) {
      renderCoverScene(t);
      return;
    }

    const round = currentRound;
    const isPreview = !round || currentPhase === 'loading' || currentPhase === 'ready';
    const scrollDist = isPreview ? idleTime * 58 : round.distance;

    // 1. Parallax clouds
    for (const layer of cloudLayers) {
      const span = layer.spacing * layer.items.length;
      const offset = (scrollDist * WORLD_SCALE * layer.speed) % span;
      for (const cloud of layer.items) {
        let x = cloud.userData.slot * layer.spacing - offset;
        if (x < -span * 0.35) x += span;
        if (x > span * 0.65) x -= span;
        cloud.position.set(x, cloud.userData.baseY + Math.sin(t * 0.9 + cloud.userData.slot) * 0.14, layer.z);
      }
    }

    // 2. Rolling cloud floor
    const floorSpan = floorSpacing * floorCount;
    const floorOffset = (scrollDist * WORLD_SCALE * 0.45) % floorSpan;
    for (const puff of floorPuffs) {
      let x = puff.userData.slot * floorSpacing - floorOffset;
      if (x < -floorSpan * 0.38) x += floorSpan;
      if (x > floorSpan * 0.62) x -= floorSpan;
      puff.position.set(x, CLOUD_FLOOR_WORLD - 0.18 + Math.sin(t * 1.4 + puff.userData.slot) * 0.08, puff.userData.z);
    }

    // 3. Preview mode (Loading / Ready splash screen)
    if (isPreview) {
      impactRing.visible = false;
      const char = activeChar();
      const bobY = yToWorld(188) + Math.sin(t * 3.6) * 0.34;
      const previewFlap = -0.14 + Math.sin(t * 9.5) * 0.16;
      animateCharacter(char, {
        y: bobY,
        tilt: -Math.cos(t * 3.6) * 0.12,
        flapRad: previewFlap,
        kickSpeed: 6.5,
        shocked: false,
        bonked: false,
        lookY: 0,
        t,
      });

      gatePool.forEach((unit, idx) => {
        if (idx === 0) {
          unit.root.visible = true;
          unit.root.position.set(6.2, 0, 0);
          unit.upper.group.position.y = yToWorld(118);
          unit.lower.group.position.y = yToWorld(282);
          unit.upper.group.scale.x = 1.7;
          unit.lower.group.scale.x = 1.7;
          applyColumnPalette(unit.upper, GATE_PALETTES.still);
          applyColumnPalette(unit.lower, GATE_PALETTES.still);
        } else if (idx === 1) {
          unit.root.visible = true;
          unit.root.position.set(13.8, 0, 0);
          const slide = Math.sin(t * 1.8) * 0.7;
          unit.upper.group.position.y = yToWorld(132) + slide;
          unit.lower.group.position.y = yToWorld(296) + slide;
          unit.upper.group.scale.x = 1.7;
          unit.lower.group.scale.x = 1.7;
          applyColumnPalette(unit.upper, GATE_PALETTES.slide);
          applyColumnPalette(unit.lower, GATE_PALETTES.slide);
        } else {
          unit.root.visible = false;
        }
      });
      return;
    }

    // 4. Active / Paused / Impact / Over gameplay rendering
    applyAvatarVisibility(round.avatar);
    const char = activeChar();
    const bonked = !round.alive;

    while (gatePool.length < round.gates.length) {
      const extra = buildGateUnit(THREE);
      scene.add(extra.root);
      gatePool.push(extra);
    }

    let nextGate = null;
    let dangerNear = false;

    for (let i = 0; i < gatePool.length; i++) {
      const unit = gatePool[i];
      const gate = round.gates[i];
      if (!gate) {
        unit.root.visible = false;
        continue;
      }

      const b = gateBounds(gate, round.time, round.distance);
      if (!nextGate && b.right > -HIT_WIDTH) {
        nextGate = { gate, bounds: b };
      }

      if (b.left < 68 && b.right > -22) {
        const topDist = (round.player.y - HIT_HEIGHT) - b.top;
        const botDist = b.bottom - (round.player.y + HIT_HEIGHT);
        if (topDist < 22 || botDist < 22) dangerNear = true;
      }

      unit.root.visible = true;
      unit.root.position.set(xToWorld(b.x), 0, 0);
      const widthWorld = Math.max(0.6, (b.right - b.left) * WORLD_SCALE);
      unit.upper.group.position.y = yToWorld(b.top);
      unit.lower.group.position.y = yToWorld(b.bottom);
      unit.upper.group.scale.x = widthWorld;
      unit.lower.group.scale.x = widthWorld;

      const justCleared = gate.passed && (round.time - gate.passedAt) < 0.28;
      const basePal = justCleared ? GATE_PALETTES.cleared : (GATE_PALETTES[gate.kind] ?? GATE_PALETTES.still);
      const hitThis = round.impact?.gate === gate;
      applyColumnPalette(unit.upper, hitThis && round.impact.side === 'upper' ? GATE_PALETTES.impact : basePal);
      applyColumnPalette(unit.lower, hitThis && round.impact.side === 'lower' ? GATE_PALETTES.impact : basePal);
    }

    const fallingFast = round.player.velocity > 350 || round.player.y > CLOUD_FLOOR - 32 || round.player.y < 30;
    const lookY = nextGate ? (yToWorld(nextGate.bounds.middle) - yToWorld(round.player.y)) : 0;

    animateCharacter(char, {
      y: yToWorld(round.player.y),
      tilt: round.player.tilt,
      flapRad: wingAngle(round),
      kickSpeed: 10 + Math.min(round.score * 0.2, 6),
      shocked: !bonked && (dangerNear || fallingFast),
      bonked,
      lookY,
      t,
    });

    if (round.impact) {
      impactRing.visible = true;
      impactRing.position.set(xToWorld(round.impact.x), yToWorld(round.impact.y), 0.95);
      const pulse = 1 + Math.sin(t * 28) * 0.16;
      impactRing.scale.setScalar(pulse);
    } else {
      impactRing.visible = false;
    }
  }

  stage.onUpdate(syncScene);

  return {
    canvas: stage.canvas,

    draw(round, phase) {
      currentRound = round;
      if (phase) currentPhase = phase;
    },

    setAvatar(name) {
      applyAvatarVisibility(name);
      juice.squash(activeChar().bodyGroup, { sx: 1.24, sy: 0.78, sz: 1.24, duration: 0.28 });
    },

    resize() {
      fitCamera();
    },

    fxFlap(round) {
      const char = activeChar();
      juice.squash(char.bodyGroup, { sx: 0.86, sy: 1.22, sz: 0.9, duration: 0.22 });
      const py = yToWorld(round.player.y);
      juice.burst([-0.45, py - 0.12, 0], {
        count: 6,
        colors: [0xffffff, 0xf3e8ff, 0xffe4ec],
        speed: 2.3,
        life: 0.42,
        size: 0.75,
      });
    },

    fxClear(round, closeCall, labelText) {
      const py = yToWorld(round.player.y);
      juice.burst([0.1, py, 0.2], {
        count: closeCall ? 22 : 12,
        colors: closeCall
          ? [0xffd166, 0xff6b6b, 0x38bdf8, 0xa3e635]
          : [0xffd166, 0xfff3b0, 0xc9b4ef, 0x72c8b7],
        speed: closeCall ? 4.6 : 3.4,
        life: closeCall ? 0.85 : 0.62,
        size: closeCall ? 1.1 : 0.85,
      });
      if (closeCall) {
        juice.squash(activeChar().bodyGroup, { sx: 1.28, sy: 0.82, sz: 1.28, duration: 0.28 });
      }
      if (labelText) {
        const pt = stage.projectToScreen(new THREE.Vector3(0.15, py + 0.85, 0));
        juice.floatText(container, labelText, pt.x, pt.y, closeCall ? '#d97706' : '#533788');
      }
    },

    fxImpact(round, labelText) {
      const ix = round.impact ? xToWorld(round.impact.x) : 0;
      const iy = round.impact ? yToWorld(round.impact.y) : yToWorld(round.player.y);
      juice.shake(0.42, 0.4);
      juice.squash(activeChar().bodyGroup, { sx: 1.35, sy: 0.65, sz: 1.35, duration: 0.36 });
      juice.burst([ix, iy, 0.35], {
        count: 28,
        colors: [0xff6b6b, 0xffd166, 0xffffff, 0xffb3be],
        speed: 5.4,
        life: 0.95,
        size: 1.2,
      });
      if (labelText) {
        const pt = stage.projectToScreen(new THREE.Vector3(ix, iy + 0.75, 0));
        juice.floatText(container, labelText, pt.x, pt.y, '#d93838');
      }
    },

    destroy() {
      juice.destroy();
      stage.destroy();
    },
  };
}
