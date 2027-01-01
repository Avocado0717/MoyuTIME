import * as T from '../../shared/vendor/three.module.min.js';
import { mat } from '../../shared/3d/primitives.js';

export const V = xyz => new T.Vector3(...xyz);
const colors = new Map();
function material(c) {
  if (c.isMaterial) return c;
  if (!colors.has(c)) colors.set(c, mat(c, { roughness: .88, metalness: 0 }));
  return colors.get(c);
}
export function group(p, pos = [0, 0, 0]) {
  const o = new T.Group();
  p.add(o);
  o.position.set(...pos);
  return o;
}
export function mesh(p, geo, c, pos) {
  const o = new T.Mesh(geo, material(c));
  p.add(o);
  o.castShadow = o.receiveShadow = true;
  o.position.set(...pos);
  return o;
}

const sphere = new T.SphereGeometry(1, 28, 18);
export function oval(p, pos, radii, color, tilt = 0) {
  const o = mesh(p, sphere, color, pos);
  o.scale.set(...radii);
  o.rotation.z = tilt;
  return o;
}

// Bevel the edges by projecting the outer grid onto a rounded inner box.
export function box(p, pos, size, color, radius = .02) {
  const r = Math.min(radius, ...size.map(s => s * .49));
  const geo = new T.BoxGeometry(...size, 7, 7, 7);
  const a = geo.attributes.position, n = geo.attributes.normal;
  const v = new T.Vector3(), core = new T.Vector3();
  const half = V(size).multiplyScalar(.5).addScalar(-r);
  const low = half.clone().negate();
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i);
    for (const k of ['x', 'y', 'z']) {
      const t = v[k] / (half[k] + r);
      v[k] = Math.sign(t) * (half[k] + r * (Math.abs(t) * 7 - 1) / 6);
    }
    core.copy(v).clamp(low, half);
    v.sub(core).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(r).add(core);
    a.setXYZ(i, v.x, v.y, v.z);
  }
  return mesh(p, geo, color, pos);
}
export function link(p, a, b, r, c, end = r) {
  const axis = V(b).sub(V(a));
  const mid = V(a).lerp(V(b), .5);
  const o = mesh(p, new T.CylinderGeometry(end, r, axis.length(), 20), c, mid.toArray());
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), axis.normalize());
  return o;
}
export function stroke(p, points, radius, c) {
  const curve = new T.CatmullRomCurve3(points.map(V));
  const o = mesh(p, new T.TubeGeometry(curve, 16, radius, 10), c, [0, 0, 0]);
  for (const pt of [points[0], points.at(-1)]) oval(p, pt, [radius, radius, radius], c);
  return o;
}

// Rings from bottom to top, with independent widths, depths and offsets.
export function form(p, pos, rings, color, count = 32) {
  const vertices = [], uv = [], triangles = [];
  rings.forEach(([y, w, d, x = 0, z = 0], j) => {
    for (let i = 0; i <= count; i++) {
      const a = i * 2 * Math.PI / count;
      vertices.push(x + w * Math.sin(a), y, z + d * Math.cos(a));
      uv.push(i / count, (y - rings[0][0]) / (rings.at(-1)[0] - rings[0][0]));
      const k = j * (count + 1) + i;
      if (i && j) triangles.push(k-count-2, k-count-1, k, k-count-2, k, k-1);
    }
  });
  const g = new T.BufferGeometry();
  g.setIndex(triangles);
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return mesh(p, g, color, pos);
}

const shadowMap = document.createElement('canvas');
shadowMap.width = shadowMap.height = 128;
const ctx = shadowMap.getContext('2d');
const grad = ctx.createRadialGradient(64,64,0,64,64,64);
grad.addColorStop(0,'#fff'); grad.addColorStop(.45,'#ffffff7a'); grad.addColorStop(1,'#ffffff00');
ctx.fillStyle = grad;
ctx.fillRect(0,0,128,128);
const tex = new T.CanvasTexture(shadowMap);
export function shade(p, pos, w, d, opacity = .3) {
  const o = mesh(p, new T.PlaneGeometry(w,d), new T.MeshBasicMaterial({
    color: 0x522b23, map: tex, transparent: true, opacity, depthWrite: false
  }), pos);
  o.rotation.x = -Math.PI / 2;
  o.castShadow = o.receiveShadow = false;
  return o;
}
