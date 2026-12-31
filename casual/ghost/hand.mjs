import * as T from '../../shared/vendor/three.module.min.js';

// Helper to build a straight, anatomically proportioned finger chain along a
// given unit direction (dx, dy) from its MCP knuckle toward the card face.
function fingerChain(mcp, dir, segLens, radii, zCurve) {
  const [mx, my, mz] = mcp;
  const [dx, dy] = dir;
  // Metacarpal anchor inside the palm (behind MCP)
  const pts = [[mx - dx * .44, my - dy * .44, mz - .008, radii[0]]];
  let dist = 0;
  pts.push([mx, my, mz, radii[1]]);
  for (let i = 0; i < segLens.length; i++) {
    dist += segLens[i];
    pts.push([mx + dx * dist, my + dy * dist, zCurve[i], radii[i + 2]]);
  }
  return pts;
}

// Opponent (CPU) hand modeled directly from a real card-pinching reference:
// - Wrist -> compact square dorsum -> 4 long, straight, snugly-spaced fingers
//   angled ~39° upward-right, pressing flat against the fanned cards.
// - Real relative finger lengths: Middle (longest) > Ring ≈ Index > Pinky.
const CPU_DIR = [Math.cos(36 * Math.PI / 180), Math.sin(36 * Math.PI / 180)]; // (0.809, 0.588)
const cpuFingers = [
  // Index: highest on the fan, snug beside middle
  fingerChain(
    [-.67, -.20, -.218],
    [Math.cos(37.5 * Math.PI / 180), Math.sin(37.5 * Math.PI / 180)],
    [.27, .20, .17],
    [.115, .093, .085, .078, .071],
    [-.185, -.132, -.084],
  ),
  // Middle: longest finger, straight along 36° hand axis
  fingerChain(
    [-.55, -.32, -.228],
    [Math.cos(36 * Math.PI / 180), Math.sin(36 * Math.PI / 180)],
    [.30, .23, .19],
    [.118, .095, .087, .080, .073],
    [-.190, -.138, -.092],
  ),
  // Ring: tucked snugly beside middle, ~91% of middle length
  fingerChain(
    [-.44, -.45, -.220],
    [Math.cos(35 * Math.PI / 180), Math.sin(35 * Math.PI / 180)],
    [.27, .20, .17],
    [.110, .089, .081, .075, .068],
    [-.185, -.135, -.092],
  ),
  // Pinky: noticeably shorter (~72% of middle) & slenderer, snug along bottom edge
  fingerChain(
    [-.34, -.58, -.200],
    [Math.cos(34 * Math.PI / 180), Math.sin(34 * Math.PI / 180)],
    [.20, .15, .14],
    [.094, .077, .070, .064, .057],
    [-.172, -.128, -.092],
  ),
];

// Player hand (bottom-right, thumb in front of the player's card, fingers behind).
const playerFingers = [
  [[-1.06, -.36, -.248, .142], [-.66, -.10, -.244, .112], [-.46, .08, -.200, .096], [-.29, .19, -.145, .087], [-.15, .24, -.092, .077]],
  [[-1.00, -.46, -.266, .148], [-.54, -.23, -.264, .111], [-.30, -.03, -.215, .097], [-.11, .07, -.155, .088], [.06, .10, -.120, .079]],
  [[-.94, -.56, -.248, .130], [-.46, -.38, -.254, .102], [-.20, -.21, -.208, .090], [.01, -.12, -.152, .082], [.17, -.08, -.116, .074]],
  [[-.92, -.67, -.222, .110], [-.44, -.53, -.228, .091], [-.20, -.39, -.190, .077], [-.03, -.31, -.144, .070], [.10, -.26, -.112, .062]],
];

const thumbData = {
  cpu: [
    [-1.02, -.72, -.15, .165], [-.74, -.64, .04, .158], [-.48, -.42, .17, .132],
    [-.27, -.21, .19, .118], [-.11, -.04, .17, .105], [.03, .09, .14, .096],
  ],
  player: [
    [-1.08, -.64, -.185, .178], [-.76, -.66, .042, .174], [-.49, -.46, .192, .142],
    [-.345, -.340, .196, .130], [-.238, -.222, .179, .121], [-.143, -.132, .136, .108], [-.108, -.102, .113, .077],
  ],
};

// Exported wrist centerline in local palm coordinates so sleeve() aligns the cuff
// 100% collinearly with the wrist joint for both CPU and player.
export function wristAxis(who) {
  if (who === 'cpu') {
    // Runs along 36° through the wrist joint (-1.12, -.76, -.245)
    return {
      at: s => new T.Vector3(
        -1.12 + s * CPU_DIR[0],
        -.76 + s * CPU_DIR[1],
        -.245 + s * .025,
      ),
      cuffBack: -.50,
      cuffFront: -.06,
      cuffInside: -.15,
    };
  }
  return {
    at: s => new T.Vector3(
      -1.35 + s * .93,
      -.56 + s * .367,
      -.271 + s * .031,
    ),
    cuffBack: -.64,
    cuffFront: -.14,
    cuffInside: -.24,
  };
}

// Volume-preserving Taubin smoothing removes surface-net voxel stair-stepping
// without shrinking slender finger tips.
function taubinSmooth(vertices, indices, iterations = 3, lambda = 0.5, mu = -0.53) {
  const n = vertices.length / 3;
  const neighbors = Array.from({ length: n }, () => []);
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2];
    if (!neighbors[a].includes(b)) neighbors[a].push(b);
    if (!neighbors[a].includes(c)) neighbors[a].push(c);
    if (!neighbors[b].includes(a)) neighbors[b].push(a);
    if (!neighbors[b].includes(c)) neighbors[b].push(c);
    if (!neighbors[c].includes(a)) neighbors[c].push(a);
    if (!neighbors[c].includes(b)) neighbors[c].push(b);
  }
  const tmp = new Float32Array(vertices.length);
  function pass(factor) {
    for (let i = 0; i < n; i++) {
      const adj = neighbors[i];
      const count = adj.length;
      const i3 = i * 3;
      if (!count) {
        tmp[i3] = vertices[i3];
        tmp[i3 + 1] = vertices[i3 + 1];
        tmp[i3 + 2] = vertices[i3 + 2];
        continue;
      }
      let sx = 0, sy = 0, sz = 0;
      for (let k = 0; k < count; k++) {
        const j3 = adj[k] * 3;
        sx += vertices[j3];
        sy += vertices[j3 + 1];
        sz += vertices[j3 + 2];
      }
      const inv = 1 / count;
      tmp[i3] = vertices[i3] + factor * (sx * inv - vertices[i3]);
      tmp[i3 + 1] = vertices[i3 + 1] + factor * (sy * inv - vertices[i3 + 1]);
      tmp[i3 + 2] = vertices[i3 + 2] + factor * (sz * inv - vertices[i3 + 2]);
    }
    for (let i = 0; i < vertices.length; i++) vertices[i] = tmp[i];
  }
  for (let it = 0; it < iterations; it++) {
    pass(lambda);
    pass(mu);
  }
}

export function gloveGeometry(who) {
  const isCpu = who === 'cpu';
  const fList = isCpu ? cpuFingers : playerFingers;
  const thumb = thumbData[who];

  const step = .019, nx = 148, ny = 122, nz = 64, plane = nx * ny;
  const start = [-2.24, -1.62, -.72];
  const field = new Float32Array(plane * nz).fill(1);

  function smin(idx, d, blend) {
    const old = field[idx];
    if (blend <= 1e-4) {
      if (d < old) field[idx] = d;
      return;
    }
    const h = Math.max(0, blend - Math.abs(d - old));
    field[idx] = Math.min(old, d) - h * h / (4 * blend);
  }

  function capsule(a, b, blend, depth = 1) {
    const x = b[0] - a[0], y = b[1] - a[1], z = (b[2] - a[2]) / depth;
    const length = x * x + y * y + z * z || 1;
    const reach = Math.max(a[3], b[3]) + blend + .04;
    const lo = start.map((p, i) => Math.max(0, Math.floor((Math.min(a[i], b[i]) - p - reach) / step)));
    const hi = start.map((p, i) => Math.min([nx, ny, nz][i], Math.ceil((Math.max(a[i], b[i]) - p + reach) / step)));
    for (let k = lo[2]; k < hi[2]; k++) for (let j = lo[1]; j < hi[1]; j++) for (let i = lo[0]; i < hi[0]; i++) {
      const u = start[0] + i * step - a[0], v = start[1] + j * step - a[1], w = (start[2] + k * step - a[2]) / depth;
      const t = Math.min(1, Math.max(0, (u * x + v * y + w * z) / length));
      const d = Math.sqrt((u - t * x) ** 2 + (v - t * y) ** 2 + (w - t * z) ** 2) - a[3] - (b[3] - a[3]) * t;
      smin(k * plane + j * nx + i, d, blend);
    }
  }

  function bump(cx, cy, cz, rx, ry, rz, blend) {
    const maxR = Math.max(rx, ry, rz) + blend + .03;
    const lo = [
      Math.max(0, Math.floor((cx - start[0] - maxR) / step)),
      Math.max(0, Math.floor((cy - start[1] - maxR) / step)),
      Math.max(0, Math.floor((cz - start[2] - maxR) / step)),
    ];
    const hi = [
      Math.min(nx, Math.ceil((cx - start[0] + maxR) / step)),
      Math.min(ny, Math.ceil((cy - start[1] + maxR) / step)),
      Math.min(nz, Math.ceil((cz - start[2] + maxR) / step)),
    ];
    const minR = Math.min(rx, ry, rz);
    for (let k = lo[2]; k < hi[2]; k++) for (let j = lo[1]; j < hi[1]; j++) for (let i = lo[0]; i < hi[0]; i++) {
      const dx = (start[0] + i * step - cx) / rx;
      const dy = (start[1] + j * step - cy) / ry;
      const dz = (start[2] + k * step - cz) / rz;
      const d = (Math.sqrt(dx * dx + dy * dy + dz * dz) - 1) * minR;
      smin(k * plane + j * nx + i, d, blend);
    }
  }

  if (isCpu) {
    // Seamless wrist-to-palm geometry: all 3 longitudinal metacarpal beams start
    // deep inside the cuff (s = -.68) and flare linearly to the knuckle line,
    // guaranteeing a 100% continuous, pinch-free, step-free wrist transition.
    const ax = wristAxis('cpu');
    const w0 = ax.at(-.68), w1 = ax.at(.24);
    capsule([w0.x, w0.y, w0.z, .178], [w1.x, w1.y, w1.z, .198], .075, .56);

    // Radial (index-side) continuous beam from deep inside cuff straight to index MCP
    capsule([-1.56, -1.04, -.252, .142], [-.64, -.27, -.218, .158], .080, .54);
    // Ulnar (pinky-side) continuous beam from deep inside cuff straight to pinky MCP
    capsule([-1.50, -1.10, -.248, .136], [-.39, -.51, -.208, .142], .080, .54);
    // Slim cross-knuckle arch connecting index MCP to pinky MCP
    capsule([-.66, -.22, -.220, .106], [-.35, -.56, -.204, .092], .055, .68);
    // Subtle thumb-index web muscle (tucked cleanly on palmar side, starting inside wrist)
    capsule([-1.30, -.86, -.195, .095], [-.74, -.41, -.122, .106], .070, .70);

    // Subtle dorsal metacarpal tendon lines from wrist to each MCP knuckle
    for (let f = 0; f < 4; f++) {
      const mcp = fList[f][1];
      const wx = -1.18 + f * .038;
      const wy = -.78 - f * .044;
      capsule([wx, wy, -.268, .024], [mcp[0] - .02, mcp[1], mcp[2] - .038, .030], .040, .80);
    }
  } else {
    // Player hand wrist & palm
    capsule([-1.85, -.76, -.288, .258], [-1.14, -.48, -.264, .286], .09, .74);
    bump(-1.26, -.645, -.335, .105, .082, .072, .07);
    capsule([-1.08, -.46, -.254, .342], [-.66, -.30, -.240, .368], .12, .45);
    capsule([-.90, -.59, -.230, .248], [-.44, -.43, -.212, .222], .095, .52);
    capsule([-1.10, -.58, -.10, .168], [-.79, -.64, .012, .212], .15, .85);
    bump(-.67, -.55, .065, .175, .145, .108, .11);
  }

  // Thumb
  for (let i = 1; i < thumb.length; i++) {
    capsule(thumb[i - 1], thumb[i], i === 1 ? .068 : .018, .92);
  }
  const tIp = thumb[3];
  bump(tIp[0] - .01, tIp[1] + .01, tIp[2] + .032, .064, .060, .052, .026);

  // 4 Fingers: use tight inter-finger blend past the web so snugly-spaced fingers
  // keep crisp, distinct shadow creases between them (no mitten webbing!).
  for (let f = 0; f < 4; f++) {
    const joint = fList[f];
    for (let i = 1; i < joint.length; i++) {
      // Flatten distal fingertip slightly so pads press naturally onto the cards
      const depth = i === joint.length - 1 ? .74 : i === joint.length - 2 ? .84 : .90;
      const blend = i === 1 ? (isCpu ? .042 : .065) : (isCpu ? .007 : .020);
      capsule(joint[i - 1], joint[i], blend, depth);
    }
    const mcp = joint[1], pip = joint[2], dip = joint[3];
    const scale = 1 - f * .075;
    // Subtle bony MCP knuckle & PIP/DIP joint contours on dorsal (-Z) side
    bump(mcp[0] - .01, mcp[1] + .005, mcp[2] - .052 * scale, .076 * scale, .072 * scale, .052 * scale, .036);
    bump(pip[0], pip[1], pip[2] - .026 * scale, .058 * scale, .056 * scale, .042 * scale, .016);
    bump(dip[0], dip[1], dip[2] - .018 * scale, .048 * scale, .046 * scale, .035 * scale, .014);
  }

  // Surface-nets extraction
  const vertices = [], indices = [], uv = [], vertexAt = new Int32Array(field.length);
  const strides = [1, nx, plane];
  const offsets = [0, 1, nx, 1 + nx, plane, plane + 1, plane + nx, plane + nx + 1];
  const edges = [];
  for (let a = 0; a < 8; a++) for (let axis = 0; axis < 3; axis++) {
    if (!(a & (1 << axis))) edges.push([a, a + (1 << axis), axis]);
  }
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const idx = x + y * nx + z * plane;
    let mask = 0;
    for (let i = 0; i < 8; i++) if (field[idx + offsets[i]] < 0) mask |= 1 << i;
    if (mask === 0 || mask === 255) continue;
    const center = [0, 0, 0];
    let count = 0;
    for (const [a, b, axis] of edges) {
      if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
      const da = field[idx + offsets[a]], db = field[idx + offsets[b]];
      center[0] += a & 1; center[1] += (a >> 1) & 1; center[2] += (a >> 2) & 1;
      center[axis] += da / (da - db);
      count++;
    }
    const v = vertices.length / 3;
    vertexAt[idx] = v;
    const px = start[0] + step * (x + center[0] / count);
    const py = start[1] + step * (y + center[1] / count);
    const pz = start[2] + step * (z + center[2] / count);
    vertices.push(px, py, pz);
    uv.push(px * .45, py * .55 + pz * .18);
    for (let axis = 0; axis < 3; axis++) {
      if ((mask & 1) === ((mask >> (1 << axis)) & 1)) continue;
      const a = strides[(axis + 1) % 3], b = strides[(axis + 2) % 3];
      const one = vertexAt[idx - a], two = vertexAt[idx - a - b], three = vertexAt[idx - b];
      if (mask & 1) indices.push(v, one, two, v, two, three);
      else indices.push(v, three, two, v, two, one);
    }
  }

  // Smooth out surface-net voxel stair-stepping while preserving crisp finger separation.
  taubinSmooth(vertices, indices, 3, 0.5, -0.53);

  // Subtle organic leather compression creases (player wrist & palmar thumb web only;
  // CPU dorsal wrist stays silky-smooth to preserve clean wrist-to-palm flow).
  for (let i = 0; i < vertices.length; i += 3) {
    const px = vertices[i], py = vertices[i + 1], pz = vertices[i + 2];
    const wristFold = isCpu ? 0 : Math.exp(-((px + 1.29 + (py + .54) * .28) ** 2) * 32)
      * Math.sin((px + 1.29) * 34 + py * 3.8) * .0034;
    const web = px + py + .46 + .45 * (px - py) ** 2;
    const webEnv = Math.exp(-web * web * 45) * Math.max(0, Math.min(1, (pz + .05) * 4.5));
    const webFold = webEnv * Math.sin(web * 42) * .0036;
    vertices[i + 2] = pz + wristFold + webFold;
    uv[(i / 3) * 2] = px * .48 + pz * .12;
    uv[(i / 3) * 2 + 1] = py * .56 + pz * .22;
  }

  const geo = new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return geo;
}

// Three classic dress-glove dorsal points (silking) running across the compact
// square back-of-hand from the wrist toward index, middle, and ring knuckles.
export function glovePointCurves() {
  return [
    [[-1.08, -.67, -.36], [-.94, -.52, -.36], [-.81, -.37, -.35], [-.70, -.25, -.33]],
    [[-1.02, -.74, -.37], [-.87, -.60, -.37], [-.72, -.47, -.36], [-.59, -.36, -.34]],
    [[-.95, -.81, -.35], [-.79, -.68, -.35], [-.63, -.57, -.34], [-.48, -.48, -.32]],
  ];
}
