import { gloveGeometry, glovePointCurves, wristAxis } from './hand.mjs';
import * as T from '../../shared/vendor/three.module.min.js';
import { fabricMaps, leatherMaps, knitMaps } from './materials.mjs';

const V = T.Vector3;

export function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geo, mat);
  obj.position.set(x, y, z);
  obj.castShadow = obj.receiveShadow = true;
  parent.add(obj);
  return obj;
}

// Elliptical cross sections follow a curve through the arm, torso, or cuff.
// Supports natural gravity sag and localized compression folds (e.g. inner elbow).
function loft(parent, sections, mat, axis = [0, 0, 1], fold = 0, opts = {}) {
  const {
    lengthMult = 7,
    sides = 44,
    sag = 0,
    creaseAt = -1, // normalized t along loft where elbow/joint compression creases concentrate
    creaseStrength = 0,
  } = opts;
  const route = new T.CatmullRomCurve3(sections.map(([x, y, z]) => new V(x, y, z)));
  const profile = new T.CatmullRomCurve3(sections.map(([,,, a, b = a], i) => new V(a, b, i)));
  const geo = new T.BufferGeometry(), p = [], uv = [], index = [];
  const length = sections.length * lengthMult;
  const refAxis = new V(...axis);
  const down = new V(0, -1, 0);

  for (let j = 0; j <= length; j++) {
    const t = j / length;
    const origin = route.getPoint(t);
    const tangent = route.getTangent(t).normalize();
    const u = new V().crossVectors(tangent, refAxis);
    if (u.lengthSq() < 1e-5) u.crossVectors(tangent, new V(1, 0, 0));
    u.normalize();
    const v = new V().crossVectors(tangent, u).normalize();
    const size = profile.getPoint(t);

    // Localized compression crease envelope (e.g. inside elbow crook or above cuff)
    const elbowEnv = creaseAt >= 0 ? Math.exp(-((t - creaseAt) ** 2) * 28) : 0;

    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);

      // Organic multi-frequency drapery waves
      const wave = t * sections.length * 4.4 + Math.cos(a * 2 + 4.2 * t) * 1.9 + Math.sin(a * 3 - 3.6 * t) * .65;
      let r = 1 + fold * (.65 * Math.sin(wave) + .32 * Math.sin(wave * 2.1 + 1.1) + .14 * Math.cos(a * 4 + t * 14));

      // Localized compression folds at joint bend
      if (elbowEnv > .01 && creaseStrength) {
        const foldWave = Math.sin((t - creaseAt) * 42 + Math.cos(a) * 1.4);
        r += elbowEnv * creaseStrength * (.7 * foldWave + .3 * Math.sin((t - creaseAt) * 78));
      }

      const pt = origin.clone()
        .addScaledVector(u, size.x * ca * r)
        .addScaledVector(v, size.y * sa * r);

      // Subtle gravity drape pulling the underside of horizontal cloth downward
      if (sag) {
        const radial = pt.clone().sub(origin).normalize();
        const under = Math.max(0, radial.dot(down));
        pt.y -= sag * under * under * Math.sin(Math.PI * t);
      }

      p.push(pt.x, pt.y, pt.z);
      uv.push(i / sides, t * (sections.length * .42));
      if (i < sides && j < length) {
        const k = j * (sides + 1) + i;
        index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1);
      }
    }
  }
  geo.setIndex(index);
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return mesh(parent, geo, mat);
}

function piping(root, mat, r, ...points) {
  const path = new T.CatmullRomCurve3(points.map(q => (q instanceof V ? q : new V(...q))));
  return mesh(root, new T.TubeGeometry(path, 40, r, 8), mat);
}

// Materials
const brass = new T.MeshStandardMaterial({ color: 0xc99c62, metalness: .74, roughness: .33 });
const brassDark = new T.MeshStandardMaterial({ color: 0x452d1a, metalness: .48, roughness: .56 });
const welt = new T.MeshStandardMaterial({ color: 0x3f2315, roughness: .86 });
const threadMat = new T.MeshStandardMaterial({ color: 0xdca869, roughness: .78, metalness: .04 });

// Collects all 3D topstitching dashes in a group into one batched BufferGeometry.
// Replaces crisp 1px WebGL lines with physical stitched thread beads that catch light.
class StitchBuilder {
  constructor() {
    this.pos = [];
    this.idx = [];
  }
  addCurve(points, dashLen = .034, gapLen = .024, radius = .0058, lift = .005, normalFn = null) {
    if (points.length < 2) return;
    const curve = new T.CatmullRomCurve3(points);
    const totalLen = curve.getLength();
    if (totalLen < dashLen) return;
    const step = dashLen + gapLen;
    const count = Math.max(1, Math.floor(totalLen / step));
    const refUp = new V(0, 0, 1);
    const side = new V();
    const norm = new V();

    for (let k = 0; k < count; k++) {
      const t0 = Math.min(1, (k * step) / totalLen);
      const t1 = Math.min(1, (k * step + dashLen) / totalLen);
      if (t1 - t0 < 1e-4) continue;
      const p0 = curve.getPoint(t0);
      const p1 = curve.getPoint(t1);
      const dir = p1.clone().sub(p0).normalize();
      const midRaw = p0.clone().add(p1).multiplyScalar(.5);
      const desiredN = normalFn ? normalFn(midRaw) : refUp;
      side.crossVectors(dir, desiredN);
      if (side.lengthSq() < 1e-4) side.crossVectors(dir, new V(0, 1, 0));
      side.normalize();
      norm.crossVectors(side, dir).normalize();
      if (norm.dot(desiredN) < 0) norm.negate();

      // Tiny 3D pillowed thread bead (6 vertices: tapered start/end + 4 mid-ring verts)
      const mid = midRaw.clone().addScaledVector(norm, lift);
      const a = p0.clone().addScaledVector(norm, lift * .35);
      const b = p1.clone().addScaledVector(norm, lift * .35);
      const mTop = mid.clone().addScaledVector(norm, radius);
      const mBot = mid.clone().addScaledVector(norm, -radius * .4);
      const mL = mid.clone().addScaledVector(side, radius * 1.05);
      const mR = mid.clone().addScaledVector(side, -radius * 1.05);

      const base = this.pos.length / 3;
      for (const v of [a, b, mTop, mL, mBot, mR]) this.pos.push(v.x, v.y, v.z);
      // Connect a -> mid-ring -> b (8 triangles per stitch bead)
      const ring = [2, 3, 4, 5];
      for (let r = 0; r < 4; r++) {
        const c1 = base + ring[r];
        const c2 = base + ring[(r + 1) % 4];
        this.idx.push(base, c1, c2, base + 1, c2, c1);
      }
    }
  }
  build(parent, mat = threadMat) {
    if (!this.pos.length) return null;
    const geo = new T.BufferGeometry();
    geo.setIndex(this.idx);
    geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    geo.computeVertexNormals();
    const m = new T.Mesh(geo, mat);
    m.castShadow = false;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  }
}

// Detailed antiqued brass tack button / snap with recessed patina groove and domed cap.
function snap(root, point, size, tiltY = 0, tiltX = 0) {
  const group = new T.Group();
  group.position.copy(point);
  group.rotation.y = tiltY;
  group.rotation.x = tiltX;
  root.add(group);
  // Dark recessed base collar (gives ambient occlusion shadow around the snap)
  const base = mesh(group, new T.CylinderGeometry(size * 1.08, size * 1.16, .028, 28), brassDark);
  base.rotation.x = Math.PI / 2;
  // Main brass body
  const disc = mesh(group, new T.CylinderGeometry(size * .96, size * 1.04, .038, 28), brass, 0, 0, .009);
  disc.rotation.x = Math.PI / 2;
  // Rolled outer rim
  mesh(group, new T.TorusGeometry(size * .82, .011, 8, 28), brass, 0, 0, .025);
  // Inner patina groove + slight center dome
  mesh(group, new T.TorusGeometry(size * .58, .007, 6, 24), brassDark, 0, 0, .026);
  const dome = mesh(group, new T.SphereGeometry(size * .42, 16, 10, 0, Math.PI * 2, 0, Math.PI * .5), brass, 0, 0, .019);
  dome.rotation.x = Math.PI / 2;
  dome.scale.z = .35;
}

// Curved cloth panel with optional beveled 3D hem thickness so edges catch light
// and cast soft self-shadows instead of looking like paper-thin sheets.
function patch(parent, material, surface, nu = 32, nv = 20, opts = {}) {
  const { thickness = 0, stitches = null, edges = null } = opts;
  const points = [], uv = [], index = [];
  const grid = [];
  for (let i = 0; i <= nu; i++) {
    grid[i] = [];
    for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = j / nv;
      const pt = surface(u, v);
      grid[i][j] = pt;
      points.push(pt.x, pt.y, pt.z);
      uv.push(u, v);
      if (i === nu || j === nv) continue;
      const p = i * (nv + 1) + j;
      index.push(p, p + nv + 1, p + 1, p + 1, p + nv + 1, p + nv + 2);
    }
  }

  // Add rolled/beveled thickness skirt along perimeter edges
  if (thickness > 0) {
    const e = edges || { u0: true, u1: true, v0: true, v1: true };
    const addSkirt = (ringPts, flip) => {
      const n = ringPts.length;
      const startIdx = points.length / 3;
      // 2-step beveled edge: slight tuck + back edge
      for (let step = 0; step < 3; step++) {
        const dz = step === 0 ? 0 : step === 1 ? -thickness * .45 : -thickness;
        for (let k = 0; k < n; k++) {
          const src = ringPts[k];
          points.push(src.x, src.y, src.z + dz);
          uv.push(k / (n - 1), step * .04);
        }
      }
      for (let step = 0; step < 2; step++) {
        const r0 = startIdx + step * n;
        const r1 = startIdx + (step + 1) * n;
        for (let k = 0; k < n - 1; k++) {
          if (flip) index.push(r0 + k, r0 + k + 1, r1 + k, r0 + k + 1, r1 + k + 1, r1 + k);
          else index.push(r0 + k, r1 + k, r0 + k + 1, r0 + k + 1, r1 + k, r1 + k + 1);
        }
      }
    };
    if (e.u0) addSkirt(grid[0], false);
    if (e.u1) addSkirt(grid[nu], true);
    if (e.v0) addSkirt(Array.from({ length: nu + 1 }, (_, i) => grid[i][0]), true);
    if (e.v1) addSkirt(Array.from({ length: nu + 1 }, (_, i) => grid[i][nv]), false);
  }

  const geo = new T.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  mesh(parent, geo, material);

  return (u0, v0, u1, v1, raised = false) => {
    const pts = Array.from({ length: 41 }, (_, i) => {
      const p = surface(u0 + (u1 - u0) * i / 40, v0 + (v1 - v0) * i / 40);
      p.z += raised ? .010 : .007;
      return p;
    });
    if (raised) piping(parent, welt, .012, ...pts);
    else if (stitches) stitches.addCurve(pts);
  };
}

function jacket(scene, denim, knitMat) {
  const body = new T.Group();
  scene.add(body);
  body.position.set(.07, -.24, -4.56);

  const stitches = new StitchBuilder();

  // Shadowed neck (matte warm shadow instead of shiny brown leather)
  const neckMat = new T.MeshStandardMaterial({ color: 0x241913, roughness: .88 });
  loft(body, [[0, 3.62, -.16, .70, .64], [0, 4.35, -.14, .66, .62], [0, 5.15, -.13, .76, .72]], neckMat);

  // Dark ribbed crew-neck shirt underneath the open trucker jacket
  loft(body, [
    [0, -.6, -.20, 1.72, .78],
    [0, 1.9, -.20, 1.98, .92],
    [0, 3.55, -.20, 1.92, .90],
    [0, 4.02, -.18, 1.02, .76],
  ], knitMat, [0, 0, 1], .012);

  // Ribbed crew-neck collar band
  const collarBand = mesh(body, new T.TorusGeometry(.79, .085, 14, 48), knitMat, 0, 3.92, -.14);
  collarBand.rotation.x = Math.PI / 2 + .22;
  collarBand.scale.set(1.06, .92, 1);

  const front = (x, y) => 1.03 - .096 * x * x - .062 * (y - 2.54) ** 2
    + .024 * Math.sin(6.4 * x + 1.25 * y) + .014 * Math.sin(x * 10.5 - y * 3.8);
  const opening = y => .03 + .80 * Math.pow(Math.max(0, y / 4), 2.25);

  const flapMat = denim.clone();
  flapMat.color.setHex(0xa86f47);
  const lapelMat = denim.clone();
  lapelMat.color.setHex(0x9e6640);

  // Back collar stand wrapping naturally around the neck behind the lapels
  const standPts = [];
  for (let i = 0; i <= 24; i++) {
    const a = -Math.PI * .78 + (i / 24) * Math.PI * 1.56;
    standPts.push(a);
  }
  patch(body, lapelMat, (u, v) => {
    const a = -Math.PI * .72 + u * Math.PI * 1.44;
    const rx = .96 + v * .16;
    const rz = .86 + v * .18;
    const x = Math.sin(a) * rx;
    const z = -.12 + Math.cos(a) * rz * (a > -Math.PI * .5 && a < Math.PI * .5 ? .88 : 1);
    const y = 3.88 + v * .54 - .16 * Math.cos(a);
    return new V(x, y, z);
  }, 28, 10, { thickness: .035, edges: { u0: true, u1: true, v0: false, v1: true } });

  for (const s of [-1, 1]) {
    const fabricAt = (x, y, dz = 0) => new V(s * x, y, front(x, y) + dz);

    // Main jacket front panel with soft shoulder drape
    const base = patch(body, denim, (u, v) => {
      const y = -.5 + v * 4.80 - u * u * .60;
      const x = opening(y) * (1 - u) + u * (2.08 + .28 * Math.sin(v * 2.45));
      const drape = .034 * Math.sin(x * 8.4 + y * 3.0) * (1 - v) + .018 * Math.cos(v * 5.2) * u;
      return fabricAt(x, y, drape);
    }, 52, 60, { stitches });

    // Classic Type III trucker jacket vertical V-seams & side welt
    base(.64, .04, .62, .74, true);
    base(.662, .04, .642, .74);
    base(.72, .04, .70, .74);
    base(.98, 0, .98, 1);

    // Dedicated raised front placket strip with real 3D cloth thickness
    const placket = patch(body, flapMat, (u, v) => {
      const y = -.48 + v * 4.22;
      const x = opening(y) + u * .26;
      const crown = Math.sin(u * Math.PI) * .014;
      return fabricAt(x, y, .042 + crown);
    }, 10, 44, { thickness: .028, stitches, edges: { u0: true, u1: true, v0: true, v1: false } });
    placket(.08, .02, .08, .98);
    placket(.88, .02, .88, .98);

    // Upper shoulder yoke with beveled cloth thickness
    const yoke = patch(body, flapMat, (u, v) => {
      const x = .56 + 1.78 * u;
      const bottom = 2.82 + .33 * u;
      const top = 4.14 - .40 * u;
      return fabricAt(x, bottom + v * (top - bottom), .048 + .012 * Math.sin(v * Math.PI));
    }, 28, 18, { thickness: .026, stitches, edges: { u0: false, u1: false, v0: true, v1: false } });
    yoke(0, 0, 1, 0, true);
    yoke(.04, .045, .97, .045);
    yoke(.04, .095, .97, .095);

    // Chest pocket body with realistic 3D thickness and subtle pouch fullness
    const pocket = patch(body, denim, (u, v) => {
      const x = .93 + 1.07 * u;
      const yBottom = 1.62 + .18 * Math.abs(2 * u - 1) + .10 * u;
      const yTop = 2.83 + .13 * u;
      const fullness = .058 + .046 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI * .85);
      return fabricAt(x, yBottom + (yTop - yBottom) * v, fullness);
    }, 24, 22, { thickness: .026, stitches, edges: { u0: true, u1: true, v0: true, v1: false } });
    pocket(0, 1, 0, 0, true);
    pocket(0, 0, 1, 0, true);
    pocket(1, 0, 1, 1, true);
    for (const d of [.042, .088]) {
      pocket(d, .98, d, d);
      pocket(d, d, 1 - d, d);
      pocket(1 - d, d, 1 - d, .98);
    }

    // Pointed pocket flap with beveled hem thickness and gentle outward drape
    const fold = (u, v) => {
      const x = .88 + 1.17 * u;
      const yBottom = 2.40 + .22 * Math.abs(2 * u - 1) + .13 * u;
      const yTop = 2.90 + .18 * u;
      const arch = .018 * Math.sin(u * Math.PI);
      return fabricAt(x, yBottom + (yTop - yBottom) * v, .148 + .044 * (1 - v) + arch);
    };
    const flapEdge = patch(body, flapMat, fold, 26, 14, {
      thickness: .028,
      stitches,
      edges: { u0: true, u1: true, v0: true, v1: false },
    });
    flapEdge(0, 0, 1, 0, true);
    flapEdge(.035, .13, .965, .13);
    flapEdge(.035, .24, .965, .24);
    flapEdge(.035, .14, .035, .94);
    flapEdge(.965, .14, .965, .94);
    snap(body, fold(.5, .42), .084, s * .28, .06);

    // Sculpted 3D folded lapel/collar — rolls gently over the collarbone instead of a flat triangle
    const lapel = patch(body, lapelMat, (u, v) => {
      // u: 0 at inner fold crease -> 1 at outer collar point
      // v: 0 at lower lapel tip -> 1 at upper neck roll
      const outerReach = .66 * Math.sin(v * Math.PI * .78 + .35);
      const x = (.58 + u * outerReach) * (1 - v) + (.76 + u * .44) * v;
      const y = (3.32 - .24 * u) * (1 - v) + (4.24 - .08 * u) * v;
      // Softly rolls outward in the middle and settles down toward the chest at u=1
      const roll = .22 * Math.sin(Math.PI * Math.pow(u, .85)) * (1 - .25 * v) + .12 * (1 - u);
      return fabricAt(x, y, .08 + roll);
    }, 24, 24, {
      thickness: .034,
      stitches,
      edges: { u0: false, u1: true, v0: true, v1: true },
    });
    lapel(0, 0, 1, 0, true);
    lapel(1, 0, 1, 1, true);
    lapel(.06, .06, .93, .06);
    lapel(.93, .06, .93, .95);
    lapel(.06, .06, .06, .95);

    // Brass placket buttons + subtle stitched buttonhole accents on the opposite side
    if (s === 1) {
      for (const y of [.86, 1.88, 2.89]) {
        snap(body, fabricAt(opening(y) + .13, y, .084), .084, .06);
      }
    } else {
      for (const y of [.86, 1.88, 2.89]) {
        const bx = opening(y) + .06;
        stitches.addCurve([fabricAt(bx, y, .066), fabricAt(bx + .14, y, .066)], .02, .012, .0065, .006);
      }
    }
  }

  // Right arm (viewer's right, relaxed downward) with fuller shoulder cap & drapery
  loft(body, [
    [2.54, -.85, -.06, .51, .48],
    [2.53, 1.38, .04, .60, .57],
    [2.40, 2.95, .05, .64, .60],
    [2.16, 3.52, .04, .56, .52],
    [1.86, 3.66, .02, .24, .22],
  ], denim, [0, 0, 1], .038, { sag: .03 });

  // Left arm (viewer's left, bent forward toward the card hand) with smooth shoulder-to-elbow curve
  // and natural fabric compression folds inside the elbow crook.
  loft(body, [
    [-1.88, 3.64, .01, .26, .24],
    [-2.24, 3.44, .12, .58, .54],
    [-2.48, 2.68, .38, .65, .61],
    [-2.66, 1.54, 1.36, .60, .58],
    [-2.80, .94, 2.66, .63, .60],
    [-2.88, .85, 3.46, .54, .52],
  ], denim, [0, 0, 1], .036, { sag: .07, creaseAt: .68, creaseStrength: .048 });

  stitches.build(body);
}

function sleeve(wrist, palm, who, denim) {
  palm.updateMatrix();
  const ax = wristAxis(who);
  const wristAt = s => ax.at(s).applyMatrix4(palm.matrix);

  const pBack = wristAt(ax.cuffBack);
  const pFront = wristAt(ax.cuffFront);
  const pInside = wristAt(ax.cuffInside);
  const cuffDir = pFront.clone().sub(pBack).normalize();

  // Orthonormal frame aligned to the exact wrist/cuff axis (U toward +Z, W toward +Y).
  const U = new V().crossVectors(cuffDir, new V(0, 1, 0)).normalize();
  if (U.z < 0) U.negate();
  const W = new V().crossVectors(cuffDir, U).normalize();
  if (W.y < 0) W.negate();

  const forearm = new T.Group();
  wrist.add(forearm);

  const p0 = wristAt(ax.cuffBack - .34);
  const p1 = wristAt(ax.cuffBack - .08);
  const p2 = wristAt(ax.cuffBack + .14);
  const leadPath = who === 'cpu'
    ? [
      [-2.86, -.74, -1.52, .44, .42],
      [-2.82, -.88, -1.06, .55, .52],
      [-2.68, -1.04, -.40, .54, .51],
      [-2.34, -1.16, .18, .46, .43],
      [-1.96, -1.18, .46, .39, .36],
    ]
    : [
      [-3.38, -1.48, .55, .60, .57],
      [-2.90, -1.16, .16, .57, .54],
      [-2.48, -.98, -.26, .51, .48],
    ];

  // Forearm sleeve flowing straight into the cuff centerline with natural drapery
  loft(forearm, [
    ...leadPath,
    [p0.x, p0.y, p0.z, who === 'cpu' ? .36 : .44, who === 'cpu' ? .33 : .41],
    [p1.x, p1.y, p1.z, who === 'cpu' ? .33 : .41, who === 'cpu' ? .30 : .38],
    [p2.x, p2.y, p2.z, who === 'cpu' ? .30 : .37, who === 'cpu' ? .27 : .34],
  ], denim, [0, 1, 0], .026, { sag: .030, creaseAt: .82, creaseStrength: .024 });

  // Tailored denim cuff built directly along the wrist axis — fits closely around the gloved wrist
  const cuffMat = denim.clone();
  cuffMat.color.setHex(0x885736);
  const rZ0 = who === 'cpu' ? .328 : .438, rY0 = who === 'cpu' ? .290 : .396;
  const rZ1 = who === 'cpu' ? .284 : .388, rY1 = who === 'cpu' ? .248 : .350;
  const cuffPt = (t, rZ, rY) => {
    const c = pBack.clone().lerp(pFront, t);
    return [c.x, c.y, c.z, rZ, rY];
  };
  loft(forearm, [
    cuffPt(-.06, rZ0 - .038, rY0 - .034),
    cuffPt(0.00, rZ0, rY0),
    cuffPt(0.50, (rZ0 + rZ1) * .5, (rY0 + rY1) * .5),
    cuffPt(0.92, rZ1, rY1),
    cuffPt(0.99, rZ1 - .008, rY1 - .006),
    cuffPt(1.01, rZ1 - .034, rY1 - .030), // rounded hem lip
    [pFront.x - cuffDir.x * .02, pFront.y - cuffDir.y * .02, pFront.z - cuffDir.z * .02, rZ1 - .066, rY1 - .058],
    [pInside.x, pInside.y, pInside.z, rZ1 - .090, rY1 - .080], // tucked inner cuff lining
  ], cuffMat, [0, 1, 0], .005, { lengthMult: 6, sides: 48 });

  // Helper to evaluate a point on the cuff outer surface in the exact (cuffDir, U, W) frame
  const cuffSurface = (t, ang, offset = 0) => {
    const c = pBack.clone().lerp(pFront, t);
    const rZ = (rZ0 + t * (rZ1 - rZ0)) + offset;
    const rY = (rY0 + t * (rY1 - rY0)) + offset;
    return c.addScaledVector(U, rZ * Math.cos(ang)).addScaledVector(W, rY * Math.sin(ang));
  };

  // Overlapping cuff placket / vent tab wrapping the camera-facing side of the cuff
  const cuffStitches = new StitchBuilder();
  patch(forearm, cuffMat, (u, v) => cuffSurface(.05 + u * .86, -.28 + v * .64, .010), 14, 10, {
    thickness: .015,
    stitches: cuffStitches,
    edges: { u0: true, u1: true, v0: true, v1: true },
  });

  // 3D double-row cuff topstitching hugging the exact elliptical cuff cross-section
  for (const t of [.07, .15, .81, .89]) {
    const center = pBack.clone().lerp(pFront, t);
    const pts = Array.from({ length: 49 }, (_, i) => cuffSurface(t, (i / 48) * Math.PI * 2, .003));
    cuffStitches.addCurve(pts, .028, .022, .0048, .0025, p => p.clone().sub(center).normalize());
  }
  cuffStitches.build(forearm);

  // Brass tack button centered on the cuff placket
  const snapPos = cuffSurface(.48, .04, .022);
  snap(forearm, snapPos, .092, who === 'cpu' ? -.16 : .16, .08);
}

// Project decorative dress-glove dorsal points (triple silking ridges) cleanly
// onto the smoothed leather glove surface so they never clip or float.
function addGloveDetails(wrist, palmMesh, who, seamMat) {
  palmMesh.updateMatrixWorld(true);
  const raycaster = new T.Raycaster();

  if (who === 'cpu') {
    const prevSide = palmMesh.material.side;
    palmMesh.material.side = T.DoubleSide;
    const curves = glovePointCurves();
    for (const ctrl of curves) {
      const spline = new T.CatmullRomCurve3(ctrl.map(p => new V(...p)));
      const projected = [];
      for (let i = 0; i <= 16; i++) {
        const pt = spline.getPoint(i / 16);
        // Raycast from dorsal (-Z in local palm space) toward +Z in world space
        const originW = palmMesh.localToWorld(new V(pt.x, pt.y, -1.2));
        const targetW = palmMesh.localToWorld(new V(pt.x, pt.y, 1.2));
        const dirW = targetW.sub(originW).normalize();
        raycaster.set(originW, dirW);
        const hits = raycaster.intersectObject(palmMesh, false);
        if (hits.length) {
          const localHit = palmMesh.worldToLocal(hits[0].point.clone());
          localHit.z -= .004;
          projected.push(localHit);
        }
      }
      if (projected.length >= 4) {
        piping(palmMesh, seamMat, .007, ...projected);
      }
    }
    palmMesh.material.side = prevSide;
  } else {
    // Player hand thumb-gusset seam
    piping(wrist, seamMat, .0065,
      [-.814, -.835, .081], [-.642, -.717, .201],
      [-.46, -.575, .316], [-.313, -.384, .333],
      [-.177, -.274, .272], [-.074, -.184, .201], [-.023, -.104, .125],
    );
  }
}

export function buildFigure(scene, grips) {
  const { map: dMap, bumpMap: dBump, roughnessMap: dRough } = fabricMaps(5, 3);
  const denim = new T.MeshPhysicalMaterial({
    color: 0x945f39,
    map: dMap,
    bumpMap: dBump,
    bumpScale: .022,
    roughness: 1.0,
    roughnessMap: dRough,
    sheen: .42,
    sheenRoughness: .82,
    sheenColor: new T.Color(0xcba07a),
    side: T.DoubleSide,
  });

  const { map: lMap, bumpMap: lBump, roughnessMap: lRough } = leatherMaps(5.4, 5.4);
  const leather = new T.MeshPhysicalMaterial({
    color: 0x3b261c,
    map: lMap,
    bumpMap: lBump,
    bumpScale: .0045,
    roughness: 1.0,
    roughnessMap: lRough,
    clearcoat: .16,
    clearcoatRoughness: .46,
    sheen: .24,
    sheenColor: new T.Color(0x634232),
    sheenRoughness: .72,
  });

  const gloveSeam = new T.MeshPhysicalMaterial({
    color: 0x261710,
    roughness: .52,
    clearcoat: .12,
    clearcoatRoughness: .5,
  });

  const { bumpMap: kBump } = knitMaps(10, 6);
  const knitMat = new T.MeshPhysicalMaterial({
    color: 0x16120f,
    bumpMap: kBump,
    bumpScale: .012,
    roughness: .95,
    sheen: .28,
    sheenColor: new T.Color(0x3a3028),
    sheenRoughness: .88,
    side: T.DoubleSide,
  });

  jacket(scene, denim, knitMat);

  for (const who of ['cpu', 'player']) {
    const grip = grips[who];
    const wrist = new T.Group();
    grip.add(wrist);
    const player = who === 'player';
    if (player) {
      wrist.scale.x = -1;
      wrist.rotation.x = -.53;
      wrist.position.set(.23, .452, -.267);
    }
    const palm = mesh(wrist, gloveGeometry(who), leather);
    if (!player) {
      // Palm faces the dealer: fingers on our side of the cards, thumb behind.
      palm.rotation.x = -.24;
      palm.scale.z = -1;
      palm.position.z = .001;
      palm.position.y = -.011;
    }
    addGloveDetails(wrist, palm, who, gloveSeam);
    sleeve(wrist, palm, who, denim);
  }
}
