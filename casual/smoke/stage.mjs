import { arrangeBundle } from './rules.mjs';
import { createStage } from '../../shared/3d/stage.js';
import { createJuice } from '../../shared/3d/juice.js';

const FILTER_LEN = 1.18;
const PAPER_MAX_LEN = 3.12;
const CIG_RADIUS = 0.215;
const ASH_MAX_LEN = 2.6; // scaled by ashRatio (0.02..0.17 => ~0.05..0.44 world units)

function createBackdropTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#192020');
  grad.addColorStop(0.45, '#252f2e');
  grad.addColorStop(0.8, '#2b3534');
  grad.addColorStop(1.0, '#181e1e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 512);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCorkTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, '#c89666');
  grad.addColorStop(0.35, '#dfad7c');
  grad.addColorStop(0.7, '#c49162');
  grad.addColorStop(1, '#b58052');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);

  // Subtle organic cork speckles
  for (let i = 0; i < 420; i += 1) {
    const x = (i * 37.7) % 256;
    const y = (i * 61.3) % 128;
    const w = 1.5 + ((i * 1.9) % 4.2);
    const h = 1.0 + ((i * 1.3) % 2.5);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 229, 192, 0.42)' : 'rgba(116, 74, 42, 0.34)';
    ctx.fillRect(x, y, w, h);
  }

  // Gold foil band near the paper seam (right side in UV or top depending on cylinder wrap)
  ctx.fillStyle = '#e5be6d';
  ctx.fillRect(0, 8, 256, 5);
  ctx.fillStyle = 'rgba(255, 244, 206, 0.55)';
  ctx.fillRect(0, 9, 256, 1.5);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function createFilterEndTexture(THREE) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#b98657';
  ctx.fillRect(0, 0, size, size);

  const paperGrad = ctx.createRadialGradient(cx - 24, cy - 26, 8, cx, cy, size * 0.44);
  paperGrad.addColorStop(0, '#fff9ec');
  paperGrad.addColorStop(0.8, '#efe3ce');
  paperGrad.addColorStop(1, '#c8b89f');
  ctx.fillStyle = paperGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.43, 0, Math.PI * 2);
  ctx.clip();
  const count = 480;
  for (let i = 0; i < count; i += 1) {
    const angle = i * 2.39996;
    const radius = size * 0.42 * Math.sqrt((i + 0.5) / count);
    const x = cx + Math.cos(angle) * radius;
    const y = cy + Math.sin(angle) * radius;
    ctx.fillStyle = i % 4 === 0 ? 'rgba(255, 253, 245, 0.72)' : 'rgba(130, 112, 86, 0.24)';
    ctx.fillRect(x, y, 2 + (i * 1.7) % 3, 1.8 + (i * 1.3) % 2.4);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createPaperTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f6f3e8';
  ctx.fillRect(0, 0, 256, 256);

  // Fine horizontal cigarette paper burn-control ribs
  for (let y = 0; y < 256; y += 6) {
    ctx.fillStyle = 'rgba(155, 148, 134, 0.14)';
    ctx.fillRect(0, y, 256, 1.2);
  }
  // Subtle paper grain
  for (let i = 0; i < 360; i += 1) {
    const x = (i * 47.1) % 256;
    const y = (i * 83.7) % 256;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.35)' : 'rgba(170, 165, 152, 0.12)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createAshTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#7c7871');
  grad.addColorStop(0.35, '#9d9990');
  grad.addColorStop(0.75, '#68645d');
  grad.addColorStop(1.0, '#3a342f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Flaky light/dark ash striations
  for (let i = 0; i < 650; i += 1) {
    const x = (i * 29.3) % 256;
    const y = (i * 53.9) % 256;
    const w = 1.8 + ((i * 2.1) % 6.5);
    const h = 1.2 + ((i * 1.4) % 3.2);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(225, 222, 212, 0.55)' : 'rgba(38, 35, 31, 0.52)';
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createEmberTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  // Deep fiery orange-red coal gradient along the ring
  const grad = ctx.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0.0, '#4a1208');
  grad.addColorStop(0.25, '#e83208');
  grad.addColorStop(0.55, '#ff6814');
  grad.addColorStop(0.82, '#d92806');
  grad.addColorStop(1.0, '#2a130c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 64);

  // Hot glowing coal flecks & dark ash veins
  for (let i = 0; i < 240; i += 1) {
    const x = (i * 31.7) % 256;
    const y = (i * 19.3) % 64;
    const w = 2 + ((i * 1.7) % 5);
    const h = 1.5 + ((i * 1.3) % 3);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 198, 72, 0.72)' : 'rgba(42, 14, 8, 0.55)';
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  return tex;
}

function createSmokeSpriteTexture(THREE, soft = false) {
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const lobes = soft
    ? [[96, 96, 86], [70, 88, 62], [124, 92, 60], [92, 118, 58]]
    : [[96, 96, 76], [72, 82, 54], [122, 88, 52], [90, 120, 52], [112, 114, 44]];

  for (const [x, y, r] of lobes) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0.0, 'rgba(232, 240, 238, 0.52)');
    g.addColorStop(0.38, 'rgba(205, 218, 215, 0.24)');
    g.addColorStop(0.75, 'rgba(182, 198, 195, 0.06)');
    g.addColorStop(1.0, 'rgba(182, 198, 195, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowTexture(THREE) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(255, 212, 130, 0.95)');
  g.addColorStop(0.28, 'rgba(255, 108, 36, 0.65)');
  g.addColorStop(0.65, 'rgba(255, 62, 18, 0.16)');
  g.addColorStop(1.0, 'rgba(255, 50, 12, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSmokeRingTexture(THREE) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2;
  const cy = size / 2;

  // Soft silky circular ring built from overlapping feathered puffs
  const count = 56;
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    const r = 74 + Math.sin(a * 2.0 + 0.5) * 1.4;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    const puffR = 24 + Math.sin(a * 5.0) * 2.5;
    const g = ctx.createRadialGradient(x, y, 0, x, y, puffR);
    g.addColorStop(0.0, 'rgba(238, 246, 244, 0.24)');
    g.addColorStop(0.45, 'rgba(212, 226, 223, 0.11)');
    g.addColorStop(1.0, 'rgba(195, 212, 208, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - puffR, y - puffR, puffR * 2, puffR * 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Create a slightly organic craggy cylinder geometry for realistic cigarette ash.
 * Aligned along -X starting at x = 0 and extending to x = -1.
 */
function createCraggyAshGeometry(THREE) {
  const geo = new THREE.CylinderGeometry(CIG_RADIUS * 0.84, CIG_RADIUS * 0.96, 1, 14, 5);
  geo.rotateZ(Math.PI / 2); // +Y -> -X
  geo.translate(-0.5, 0, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(y, z);
    if (r > 0.02) {
      const ang = Math.atan2(z, y);
      const t = Math.min(1, Math.max(0, -x));
      const bump = 1 + (Math.sin(ang * 5 + t * 9) * 0.07 + Math.cos(ang * 3 - t * 6) * 0.06) * (0.35 + t * 0.65);
      const taper = 1 - t * 0.11;
      pos.setY(i, y * bump * taper);
      pos.setZ(i, z * bump * taper);
    }
    if (x < -0.95) {
      pos.setX(i, x + Math.sin(y * 24 + z * 19) * 0.055);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a chunky faceted ash piece geometry for auto-falling ash drops.
 */
function createAshChunkGeometry(THREE) {
  const geo = new THREE.CylinderGeometry(CIG_RADIUS * 0.78, CIG_RADIUS * 0.88, 1, 10, 3);
  geo.rotateZ(Math.PI / 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const n = Math.sin(x * 13 + y * 19) * 0.022 + Math.cos(z * 17 - x * 9) * 0.018;
    pos.setXYZ(i, x + n, y + n * 0.9, z - n * 0.8);
  }
  geo.computeVertexNormals();
  return geo;
}

export function smokeRenderer(container, { coverMode = false } = {}) {
  const stage = createStage(container, {
    bg: 0x222b2a,
    fov: 38,
    near: 0.1,
    far: 80,
    cameraPos: [0, 0.25, 7.2],
    lookAt: [0, 0.1, 0],
    shadows: false,
    maxDpr: 2,
  });

  const { THREE, scene, camera } = stage;
  const juice = createJuice(stage);

  // Clean atmospheric dark-slate gradient sky backdrop (no clutter, pure cigarette focus)
  scene.background = createBackdropTexture(THREE);

  // Tune studio lights specifically for dark-moody contrast (crisp paper, warm cork, blazing ember)
  stage.lights.hemi.color.setHex(0xdce9e7);
  stage.lights.hemi.groundColor.setHex(0x1f2827);
  stage.lights.hemi.intensity = 1.05;

  stage.lights.sun.color.setHex(0xfff4e4);
  stage.lights.sun.intensity = 1.45;
  stage.lights.sun.position.set(4.5, 6.2, 7.2);

  stage.lights.rim.color.setHex(0xa8cde0);
  stage.lights.rim.intensity = 0.72;
  stage.lights.rim.position.set(-5.8, 3.2, -4.5);

  // Dynamic ember glow light that illuminates the cigarette shaft & nearby smoke when inhaling
  const emberLight = new THREE.PointLight(0xff5b1e, 1.4, 9.5, 1.5);
  emberLight.position.set(-1.6, 0.35, 0.6);
  scene.add(emberLight);

  // Brief golden flash light for lighter ignition (+1 / fresh)
  const lighterFlash = new THREE.PointLight(0xffc966, 0, 10, 1.4);
  lighterFlash.position.set(-1.5, 0.4, 1.2);
  scene.add(lighterFlash);
  let lighterFlashEnergy = 0;

  // Shared procedural textures & geometries
  const corkTex = createCorkTexture(THREE);
  const filterEndTex = createFilterEndTexture(THREE);
  const paperTex = createPaperTexture(THREE);
  const ashTex = createAshTexture(THREE);
  const emberTex = createEmberTexture(THREE);
  const smokeTex = createSmokeSpriteTexture(THREE, false);
  const softHazeTex = createSmokeSpriteTexture(THREE, true);
  const glowTex = createGlowTexture(THREE);
  const ringTex = createSmokeRingTexture(THREE);

  const filterGeo = new THREE.CylinderGeometry(CIG_RADIUS, CIG_RADIUS * 1.02, FILTER_LEN, 28, 1, false);
  filterGeo.rotateZ(Math.PI / 2); // +Y -> -X
  filterGeo.translate(-FILTER_LEN * 0.5, 0, 0);

  const filterCapGeo = new THREE.CircleGeometry(CIG_RADIUS * 1.01, 28);
  filterCapGeo.rotateY(Math.PI / 2); // faces +X toward mouth/camera

  const paperGeo = new THREE.CylinderGeometry(CIG_RADIUS * 0.985, CIG_RADIUS * 0.992, PAPER_MAX_LEN, 28, 1, false);
  paperGeo.rotateZ(Math.PI / 2);
  paperGeo.translate(-PAPER_MAX_LEN * 0.5, 0, 0);

  const charRingGeo = new THREE.CylinderGeometry(CIG_RADIUS * 1.005, CIG_RADIUS * 1.005, 0.055, 28, 1, true);
  charRingGeo.rotateZ(Math.PI / 2);

  const emberRingGeo = new THREE.CylinderGeometry(CIG_RADIUS * 0.992, CIG_RADIUS * 1.0, 0.115, 28);
  emberRingGeo.rotateZ(Math.PI / 2);

  const emberConeGeo = new THREE.SphereGeometry(CIG_RADIUS * 0.93, 18, 12);
  emberConeGeo.scale(0.32, 0.96, 0.96);

  const ashGeo = createCraggyAshGeometry(THREE);
  const ashChunkGeo = createAshChunkGeometry(THREE);
  const dustGeo = new THREE.DodecahedronGeometry(0.028, 0);

  const corkMat = new THREE.MeshStandardMaterial({
    map: corkTex,
    roughness: 0.78,
    metalness: 0.04,
  });
  const filterCapMat = new THREE.MeshStandardMaterial({
    map: filterEndTex,
    roughness: 0.92,
    metalness: 0,
  });
  const paperMat = new THREE.MeshStandardMaterial({
    map: paperTex,
    roughness: 0.86,
    metalness: 0,
  });
  const charMat = new THREE.MeshStandardMaterial({
    color: 0x26201c,
    roughness: 0.96,
    metalness: 0,
  });
  const ashMat = new THREE.MeshStandardMaterial({
    map: ashTex,
    roughness: 0.95,
    metalness: 0,
  });

  // Bundle root (holds all active 3D cigarettes in classic POV diagonal)
  const bundleRoot = new THREE.Group();
  bundleRoot.position.set(1.38, -0.58, 0.55);
  bundleRoot.rotation.set(0.09, 0.38, -0.34);
  scene.add(bundleRoot);

  // Rich atmospheric lingering smoke layer (background + soft foreground veil that stays long like a real smoky room)
  const hazeGroup = new THREE.Group();
  scene.add(hazeGroup);
  const hazePuffs = [];
  for (let i = 0; i < 18; i += 1) {
    const isForeground = i >= 12;
    const mat = new THREE.SpriteMaterial({
      map: softHazeTex,
      color: isForeground ? 0xcad8d5 : 0xb4c4c1,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    const angle = (i / 18) * Math.PI * 2 + 0.35;
    const rad = isForeground ? (0.8 + (i % 3) * 1.1) : (0.9 + (i % 4) * 1.15);
    sprite.position.set(
      Math.cos(angle) * rad,
      Math.sin(angle) * rad * 0.68 + 0.28,
      isForeground ? (2.1 + (i % 3) * 0.45) : (-1.6 - (i % 4) * 0.7)
    );
    const baseScale = isForeground ? (5.0 + (i % 3) * 1.3) : (6.0 + (i % 3) * 1.7);
    sprite.scale.set(baseScale * 1.25, baseScale, 1);
    hazeGroup.add(sprite);
    hazePuffs.push({
      sprite,
      baseX: sprite.position.x,
      baseY: sprite.position.y,
      phase: i * 1.37,
      speed: 0.09 + (i % 3) * 0.035,
      weight: isForeground ? (0.42 + (i % 3) * 0.1) : (0.72 + (i % 4) * 0.12),
    });
  }

  let hazeLevel = 0; // 0..1 atmospheric lingering room haze
  let targetHaze = 0;

  // Dynamic pools
  const cigMeshes = new Map(); // id -> rig
  const smokeParticles = [];
  const smokeRings = [];
  const fallingAsh = [];
  const ashDust = [];
  const sparks = [];

  const tmpWorldPos = new THREE.Vector3();
  const tmpTipDir = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();

  function createCigaretteRig() {
    const root = new THREE.Group();
    const animPivot = new THREE.Group();
    root.add(animPivot);

    const filterMesh = new THREE.Mesh(filterGeo, corkMat);
    animPivot.add(filterMesh);

    const capMesh = new THREE.Mesh(filterCapGeo, filterCapMat);
    capMesh.position.x = 0.002;
    animPivot.add(capMesh);

    const paperMesh = new THREE.Mesh(paperGeo, paperMat);
    paperMesh.position.x = -FILTER_LEN;
    animPivot.add(paperMesh);

    // Tip assembly moves with paper length
    const tipGroup = new THREE.Group();
    tipGroup.position.x = -(FILTER_LEN + PAPER_MAX_LEN);
    animPivot.add(tipGroup);

    const charMesh = new THREE.Mesh(charRingGeo, charMat);
    charMesh.position.x = 0.026;
    tipGroup.add(charMesh);

    const emberMat = new THREE.MeshStandardMaterial({
      map: emberTex,
      emissiveMap: emberTex,
      color: 0x3b1208,
      emissive: 0xff3b08,
      emissiveIntensity: 1.0,
      roughness: 0.88,
      metalness: 0,
    });
    const emberRing = new THREE.Mesh(emberRingGeo, emberMat);
    emberRing.position.x = -0.055;
    tipGroup.add(emberRing);

    const emberCone = new THREE.Mesh(emberConeGeo, emberMat);
    emberCone.position.x = -0.108;
    tipGroup.add(emberCone);

    // Soft additive orange bloom right on the glowing cherry
    const glowMat = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xff6e24,
      transparent: true,
      opacity: 0.42,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glowSprite = new THREE.Sprite(glowMat);
    glowSprite.position.set(-0.075, 0.02, 0.34);
    glowSprite.scale.set(0.85, 0.85, 1);
    tipGroup.add(glowSprite);

    // Growing craggy 3D ash column (with subtle droop pivot!)
    const ashPivot = new THREE.Group();
    ashPivot.position.x = -0.105;
    tipGroup.add(ashPivot);

    const ashMesh = new THREE.Mesh(ashGeo, ashMat);
    ashPivot.add(ashMesh);

    // Tip marker for smoke/ash spawn coordinates
    const emberAnchor = new THREE.Object3D();
    emberAnchor.position.set(-0.08, 0.08, 0);
    tipGroup.add(emberAnchor);

    const ashTipAnchor = new THREE.Object3D();
    ashTipAnchor.position.set(-0.2, 0, 0);
    ashPivot.add(ashTipAnchor);

    bundleRoot.add(root);

    return {
      root,
      animPivot,
      paperMesh,
      tipGroup,
      emberMat,
      glowMat,
      glowSprite,
      ashPivot,
      ashMesh,
      emberAnchor,
      ashTipAnchor,
      recoil: 0,
      bornAt: performance.now(),
      targetPos: new THREE.Vector3(),
      targetRot: new THREE.Euler(),
      initialized: false,
    };
  }

  function disposeCigaretteRig(rig) {
    bundleRoot.remove(rig.root);
    rig.emberMat.dispose();
    rig.glowMat.dispose();
  }

  function spawnSmokePuff({
    x, y, z,
    vx = 0, vy = 0.55, vz = 0,
    startSize = 0.24,
    endSize = 2.1,
    opacity = 0.34,
    life = 3.8,
    curlAmp = 0.32,
    tint = 0xdce7e4,
    warmBoost = 0,
  }) {
    // High particle budget so slow, long-lingering smoke clouds stay lush on screen
    if (smokeParticles.length > 280) {
      const oldest = smokeParticles.shift();
      scene.remove(oldest.sprite);
      oldest.sprite.material.dispose();
    }
    const color = new THREE.Color(tint);
    if (warmBoost > 0) {
      color.lerp(new THREE.Color(0xffb88c), Math.min(0.45, warmBoost));
    }
    const mat = new THREE.SpriteMaterial({
      map: smokeTex,
      color,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      rotation: Math.random() * Math.PI * 2,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.set(startSize, startSize, 1);
    scene.add(sprite);

    smokeParticles.push({
      sprite,
      vx,
      vy,
      vz,
      startSize,
      endSize,
      maxOpacity: opacity,
      age: 0,
      life,
      curlAmp,
      phase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.45,
    });
  }

  function spawnSmokeRing(strength = 1) {
    const mat = new THREE.SpriteMaterial({
      map: ringTex,
      color: 0xe3efec,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      rotation: (Math.random() - 0.5) * 0.6,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(
      0.35 + (Math.random() - 0.5) * 0.45,
      -0.18 + (Math.random() - 0.5) * 0.2,
      2.65
    );
    const startScale = 0.58;
    sprite.scale.set(startScale, startScale * 0.88, 1);
    scene.add(sprite);

    smokeRings.push({
      sprite,
      vx: -0.1 + (Math.random() - 0.5) * 0.12,
      vy: 0.22 + Math.random() * 0.09,
      vz: -0.52 - Math.random() * 0.15,
      startScale,
      endScale: 3.3 + strength * 0.95,
      maxOpacity: Math.min(0.72, 0.48 + strength * 0.18),
      age: 0,
      life: 7.5 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.18,
    });
  }

  function spawnFallingAsh(worldPos, worldQuat, dropLength) {
    const lengthWorld = Math.max(0.14, Math.min(0.46, dropLength * ASH_MAX_LEN));
    const mat = ashMat.clone();
    mat.transparent = true;
    mat.opacity = 1;
    const mesh = new THREE.Mesh(ashChunkGeo, mat);
    mesh.position.copy(worldPos);
    mesh.quaternion.copy(worldQuat);
    mesh.scale.set(lengthWorld, 0.92, 0.92);
    scene.add(mesh);

    fallingAsh.push({
      mesh,
      vx: (Math.random() - 0.5) * 0.55 - 0.18,
      vy: -0.25 - Math.random() * 0.3,
      vz: (Math.random() - 0.5) * 0.35,
      rx: (Math.random() - 0.5) * 7.5,
      ry: (Math.random() - 0.5) * 7.5,
      rz: (Math.random() - 0.5) * 6.5,
      age: 0,
      life: 2.3,
    });

    // Scatter delicate micro ash flecks around the break point
    for (let i = 0; i < 8; i += 1) {
      const isEmberSpark = i === 0;
      const dMat = new THREE.MeshStandardMaterial({
        color: isEmberSpark ? 0xff7733 : (i % 2 === 0 ? 0xa9a49b : 0x5d5952),
        emissive: isEmberSpark ? 0xff4500 : 0x000000,
        emissiveIntensity: isEmberSpark ? 2.2 : 0,
        roughness: 0.92,
        transparent: true,
        opacity: 0.95,
      });
      const speck = new THREE.Mesh(dustGeo, dMat);
      speck.position.copy(worldPos).add(new THREE.Vector3(
        (Math.random() - 0.5) * 0.16,
        (Math.random() - 0.5) * 0.12,
        (Math.random() - 0.5) * 0.16
      ));
      const s = 0.5 + Math.random() * 0.95;
      speck.scale.setScalar(s);
      scene.add(speck);
      ashDust.push({
        mesh: speck,
        vx: (Math.random() - 0.5) * 0.9,
        vy: 0.15 + Math.random() * 0.35,
        vz: (Math.random() - 0.5) * 0.65,
        age: 0,
        life: 1.0 + Math.random() * 0.7,
      });
    }
  }

  function spawnLighterSparks(worldPos) {
    lighterFlash.position.copy(worldPos).add(new THREE.Vector3(0, 0.15, 0.8));
    lighterFlashEnergy = 1.0;

    for (let i = 0; i < 12; i += 1) {
      const sMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: i % 2 === 0 ? 0xffe08a : 0xff7c30,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(sMat);
      sp.position.copy(worldPos);
      const sz = 0.14 + Math.random() * 0.14;
      sp.scale.set(sz, sz, 1);
      scene.add(sp);
      sparks.push({
        sprite: sp,
        vx: (Math.random() - 0.5) * 2.4,
        vy: 0.8 + Math.random() * 2.2,
        vz: (Math.random() - 0.5) * 1.4,
        age: 0,
        life: 0.35 + Math.random() * 0.25,
      });
    }
  }

  let latestRound = null;
  let latestMode = 'ready';
  let wispCooldown = 0;
  let smoothInhale = 0;
  let smoothCount = 1;
  let camPushZ = null;
  let coverSeeded = false;

  // Responsive camera framing + animation loop
  stage.onUpdate((dt, elapsed) => {
    const round = latestRound;
    const count = round ? Math.max(1, round.cigarettes.length) : 1;
    const holding = Boolean(round && round.holding && latestMode === 'playing');
    const heat = round ? round.heat : 0.18;
    const charge = round ? round.holdCharge : 0;

    smoothCount += (count - smoothCount) * (1 - Math.exp(-dt * 6));
    const targetInhale = holding ? 0.35 + charge * 0.65 : 0;
    smoothInhale += (targetInhale - smoothInhale) * (1 - Math.exp(-dt * 8));

    // Exact perspective framing so the full cigarette + ash tip + multi-cig fan never clips on any viewport
    const aspect = Math.max(camera.aspect || 1, 0.35);
    const halfFovTan = Math.tan((camera.fov * Math.PI) / 360);
    const desiredHalfWidth = 2.95 + Math.log2(smoothCount) * 0.42;
    const desiredHalfHeight = 2.25 + Math.log2(smoothCount) * 0.56;
    const zForWidth = desiredHalfWidth / (halfFovTan * aspect);
    const zForHeight = desiredHalfHeight / halfFovTan;
    const inhaleZoom = smoothInhale * 0.52;
    const targetCamZ = Math.max(7.2, zForWidth, zForHeight) - inhaleZoom;
    if (camPushZ === null) {
      camPushZ = targetCamZ;
    } else {
      camPushZ += (targetCamZ - camPushZ) * (1 - Math.exp(-dt * 6));
    }

    const swayX = coverMode ? 0 : Math.sin(elapsed * 0.72) * 0.08;
    const swayY = coverMode ? 0 : Math.cos(elapsed * 0.58) * 0.06;
    stage.setCamera(
      [swayX, 0.22 + swayY, coverMode ? 7.65 : camPushZ],
      [0, 0.14, 0]
    );

    // Subtle organic breathing of the cigarette bundle + gentle draw back on inhale
    const tremble = holding ? charge * 0.018 : 0;
    const tremorX = tremble ? (Math.random() - 0.5) * tremble : 0;
    const tremorY = tremble ? (Math.random() - 0.5) * tremble : 0;

    const baseBundleX = coverMode ? 1.82 : 1.98;
    const baseBundleY = coverMode ? -0.78 : -0.68;
    bundleRoot.position.set(
      baseBundleX + smoothInhale * 0.22 + tremorX,
      baseBundleY - smoothInhale * 0.1 + (coverMode ? 0 : Math.sin(elapsed * 1.35) * 0.035) + tremorY,
      0.45 + smoothInhale * 0.35
    );
    bundleRoot.rotation.set(
      0.08 + (coverMode ? 0 : Math.sin(elapsed * 0.9) * 0.015) - smoothInhale * 0.04,
      0.42 + (coverMode ? 0 : Math.cos(elapsed * 0.7) * 0.02) + smoothInhale * 0.06,
      -0.32 - smoothInhale * 0.055
    );

    // Sync active cigarette rigs
    const slots = round ? arrangeBundle(round.cigarettes) : [];
    const activeIds = new Set(slots.map(s => s.id));

    for (const [id, rig] of cigMeshes.entries()) {
      if (!activeIds.has(id)) {
        disposeCigaretteRig(rig);
        cigMeshes.delete(id);
      }
    }

    const emberSum = new THREE.Vector3();
    let emberCount = 0;

    for (const slot of slots) {
      let rig = cigMeshes.get(slot.id);
      if (!rig) {
        rig = createCigaretteRig();
        cigMeshes.set(slot.id, rig);
      }

      rig.targetPos.set(slot.offsetX, slot.offsetY, slot.offsetZ);
      rig.targetRot.set(0, slot.yaw, slot.pitch);

      if (!rig.initialized) {
        rig.root.position.copy(rig.targetPos);
        rig.root.rotation.copy(rig.targetRot);
        rig.initialized = true;
      } else {
        const k = 1 - Math.exp(-dt * 11);
        rig.root.position.lerp(rig.targetPos, k);
        rig.root.rotation.x += (rig.targetRot.x - rig.root.rotation.x) * k;
        rig.root.rotation.y += (rig.targetRot.y - rig.root.rotation.y) * k;
        rig.root.rotation.z += (rig.targetRot.z - rig.root.rotation.z) * k;
      }

      // Micro-recoil decay after ash drop
      rig.recoil *= Math.exp(-dt * 14);
      const individualWobble = Math.sin(elapsed * 1.8 + slot.wobblePhase) * 0.008;
      rig.animPivot.rotation.z = individualWobble + rig.recoil * 0.09;

      // Update paper length & tip position
      const paperScale = Math.max(0.015, slot.remainingRatio);
      rig.paperMesh.scale.set(paperScale, 1, 1);
      const paperLen = PAPER_MAX_LEN * paperScale;
      rig.tipGroup.position.x = -(FILTER_LEN + paperLen);

      // Update craggy 3D ash column length + gentle droop right before breaking off
      const ashLen = Math.max(0.05, slot.ashRatio * ASH_MAX_LEN);
      rig.ashMesh.scale.set(ashLen, 1, 1);
      rig.ashTipAnchor.position.x = -ashLen * 0.55;
      const stress = Math.max(0, (slot.ashRatio - 0.06) / Math.max(0.04, slot.ashDropThreshold - 0.06));
      rig.ashPivot.rotation.z = stress * stress * 0.14;

      // Ember glow intensity & additive bloom (stays rich fiery orange-red under ACES tone mapping)
      const flicker = 0.92 + Math.sin(elapsed * 17 + slot.wobblePhase) * 0.08;
      const h = (coverMode ? 0.68 : heat) * flicker;
      rig.emberMat.emissiveIntensity = 0.55 + h * 1.45;
      rig.emberMat.emissive.setRGB(
        1.0,
        0.18 + h * 0.22,
        0.02 + h * 0.04
      );
      const glowScale = 0.65 + h * 0.95;
      rig.glowSprite.scale.set(glowScale, glowScale, 1);
      rig.glowMat.opacity = 0.28 + h * 0.56;

      rig.emberAnchor.getWorldPosition(tmpWorldPos);
      emberSum.add(tmpWorldPos);
      emberCount += 1;
    }

    // Update dynamic ember point light (offset slightly outside cylinder in +Z/+Y for smooth warm paper falloff)
    if (emberCount > 0) {
      emberSum.divideScalar(emberCount);
      emberSum.y += 0.22;
      emberSum.z += 0.62;
      emberLight.position.lerp(emberSum, coverMode ? 1 : (1 - Math.exp(-dt * 12)));
      const h = coverMode ? 0.72 : heat;
      const countBoost = 1 + Math.log2(emberCount) * 0.32;
      emberLight.intensity = (0.75 + h * 4.4) * countBoost;
    } else {
      emberLight.intensity *= Math.exp(-dt * 8);
    }

    // Lighter ignition flash decay
    if (lighterFlashEnergy > 0.005) {
      lighterFlashEnergy *= Math.exp(-dt * 12);
      lighterFlash.intensity = lighterFlashEnergy * 6.5;
    } else {
      lighterFlash.intensity = 0;
    }

    // Continuous rising ember wisps
    if (emberCount > 0 && !coverMode && latestMode !== 'paused') {
      wispCooldown -= dt;
      const activity = 1 + Math.log2(emberCount) * 0.55;
      if (wispCooldown <= 0) {
        const pick = slots[Math.floor(Math.random() * slots.length)];
        const rig = cigMeshes.get(pick.id);
        if (rig) {
          rig.emberAnchor.getWorldPosition(tmpWorldPos);
          spawnSmokePuff({
            x: tmpWorldPos.x + (Math.random() - 0.5) * 0.06,
            y: tmpWorldPos.y + 0.06,
            z: tmpWorldPos.z + (Math.random() - 0.5) * 0.06,
            vx: -0.02 + (Math.random() - 0.5) * 0.08,
            vy: holding ? 0.34 + heat * 0.18 : 0.24 + Math.random() * 0.09,
            vz: (Math.random() - 0.5) * 0.05,
            startSize: holding ? 0.24 : 0.19,
            endSize: holding ? 2.45 : 2.1,
            opacity: (holding ? 0.28 + heat * 0.18 : 0.24) * Math.min(1.45, activity),
            life: 8.5 + Math.random() * 3.5,
            curlAmp: 0.14 + Math.random() * 0.1,
            warmBoost: holding ? heat * 0.35 : 0.08,
          });
        }
        wispCooldown = (holding ? 0.14 : 0.26) / activity;
      }
    }

    // Cover mode static graceful smoke ribbon & floating smoke ring
    if (coverMode && !coverSeeded && emberCount > 0) {
      coverSeeded = true;
      const rig = cigMeshes.values().next().value;
      if (rig) {
        rig.emberAnchor.getWorldPosition(tmpWorldPos);
        for (let i = 0; i < 18; i += 1) {
          const t = i / 17;
          spawnSmokePuff({
            x: tmpWorldPos.x + t * 0.25 + Math.sin(t * 5.6) * 0.28,
            y: tmpWorldPos.y + 0.1 + t * 2.2,
            z: tmpWorldPos.z - t * 0.15,
            vx: 0,
            vy: 0,
            vz: 0,
            startSize: 0.24 + t * 1.35,
            endSize: 0.24 + t * 1.35,
            opacity: 0.42 * (1 - t * 0.58),
            life: 999,
            curlAmp: 0,
            warmBoost: (1 - t) * 0.32,
          });
        }
        // Iconic floating smoke ring balancing upper-right
        const rMat = new THREE.SpriteMaterial({
          map: ringTex,
          color: 0xe6f2ef,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
          rotation: -0.18,
        });
        const rSprite = new THREE.Sprite(rMat);
        rSprite.position.set(0.68, 1.28, 0.2);
        rSprite.scale.set(2.15, 1.55, 1);
        scene.add(rSprite);
      }
    }

    // Update smoke particles
    for (let i = smokeParticles.length - 1; i >= 0; i -= 1) {
      const p = smokeParticles[i];
      if (!coverMode) p.age += dt;
      if (p.age >= p.life) {
        scene.remove(p.sprite);
        p.sprite.material.dispose();
        smokeParticles.splice(i, 1);
        continue;
      }
      const t = coverMode ? 0.35 : p.age / p.life;
      if (!coverMode) {
        const curl = Math.sin(p.phase + p.age * 0.85) * p.curlAmp;
        p.sprite.position.x += (p.vx + curl) * dt;
        p.sprite.position.y += p.vy * dt;
        p.sprite.position.z += p.vz * dt;
        // Stronger viscous air drag so smoke slows down and hangs lazily in mid-air
        const drag = Math.exp(-dt * 0.72);
        p.vx *= drag;
        p.vz *= drag;
        p.vy *= Math.exp(-dt * 0.22);
        p.sprite.material.rotation += p.spin * dt * 0.55;
      }
      const size = p.startSize + (p.endSize - p.startSize) * Math.pow(t, 0.58);
      p.sprite.scale.set(size * 1.15, size, 1);
      const fadeIn = Math.min(1, t * 7.5);
      // Hold visible body for the first ~55% of life, then gently dissolve
      const fadeOut = t < 0.45 ? 1 : Math.pow(1 - (t - 0.45) / 0.55, 1.25);
      p.sprite.material.opacity = coverMode ? p.maxOpacity : p.maxOpacity * fadeIn * fadeOut;
    }

    // Update 3D smoke rings
    for (let i = smokeRings.length - 1; i >= 0; i -= 1) {
      const r = smokeRings[i];
      r.age += dt;
      if (r.age >= r.life) {
        scene.remove(r.sprite);
        r.sprite.material.dispose();
        smokeRings.splice(i, 1);
        continue;
      }
      const t = r.age / r.life;
      const wobble = Math.sin(r.phase + r.age * 1.45) * 0.08;
      r.sprite.position.x += (r.vx + wobble) * dt;
      r.sprite.position.y += r.vy * dt;
      r.sprite.position.z += r.vz * dt;
      r.vx *= Math.exp(-dt * 0.35);
      r.vy *= Math.exp(-dt * 0.25);
      r.vz *= Math.exp(-dt * 0.45);
      r.sprite.material.rotation += r.spin * dt;

      const s = r.startScale + (r.endScale - r.startScale) * Math.pow(t, 0.62);
      const aspectWobble = 0.86 + Math.sin(r.phase + r.age * 2.1) * 0.05;
      r.sprite.scale.set(s, s * aspectWobble, 1);
      const fadeIn = Math.min(1, t * 5.5);
      const fadeOut = t < 0.4 ? 1 : Math.pow(1 - (t - 0.4) / 0.6, 1.3);
      r.sprite.material.opacity = r.maxOpacity * fadeIn * fadeOut;
    }

    // Update auto-falling 3D ash chunks
    for (let i = fallingAsh.length - 1; i >= 0; i -= 1) {
      const a = fallingAsh[i];
      a.age += dt;
      if (a.age >= a.life || a.mesh.position.y < -5.2) {
        scene.remove(a.mesh);
        a.mesh.material.dispose();
        fallingAsh.splice(i, 1);
        continue;
      }
      a.vy -= 5.8 * dt;
      a.vx *= Math.exp(-dt * 0.8);
      a.vz *= Math.exp(-dt * 0.8);
      a.mesh.position.x += a.vx * dt;
      a.mesh.position.y += a.vy * dt;
      a.mesh.position.z += a.vz * dt;
      a.mesh.rotation.x += a.rx * dt;
      a.mesh.rotation.y += a.ry * dt;
      a.mesh.rotation.z += a.rz * dt;
      if (a.age > a.life * 0.65) {
        a.mesh.material.opacity = Math.max(0, 1 - (a.age - a.life * 0.65) / (a.life * 0.35));
      }
    }

    // Update micro ash dust
    for (let i = ashDust.length - 1; i >= 0; i -= 1) {
      const d = ashDust[i];
      d.age += dt;
      if (d.age >= d.life) {
        scene.remove(d.mesh);
        d.mesh.material.dispose();
        ashDust.splice(i, 1);
        continue;
      }
      d.vy -= 3.2 * dt;
      d.mesh.position.x += d.vx * dt;
      d.mesh.position.y += d.vy * dt;
      d.mesh.position.z += d.vz * dt;
      d.mesh.material.opacity = Math.max(0, 1 - d.age / d.life);
    }

    // Update lighter sparks
    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const sp = sparks[i];
      sp.age += dt;
      if (sp.age >= sp.life) {
        scene.remove(sp.sprite);
        sp.sprite.material.dispose();
        sparks.splice(i, 1);
        continue;
      }
      sp.vy -= 6.5 * dt;
      sp.sprite.position.x += sp.vx * dt;
      sp.sprite.position.y += sp.vy * dt;
      sp.sprite.position.z += sp.vz * dt;
      sp.sprite.material.opacity = Math.max(0, 1 - sp.age / sp.life);
    }

    // Update lingering atmospheric smoke haze (stays thick and long-lived across the whole break)
    if (!coverMode) {
      // Gentle ongoing ember contribution keeps a soft haze alive even while idle
      if (emberCount > 0 && latestMode === 'playing') {
        targetHaze = Math.min(0.92, targetHaze + dt * 0.0045 * Math.min(2.2, 1 + Math.log2(emberCount) * 0.4));
      } else {
        targetHaze = Math.max(0, targetHaze - dt * 0.0025);
      }
      hazeLevel += (targetHaze - hazeLevel) * (1 - Math.exp(-dt * 0.65));
      for (const h of hazePuffs) {
        h.sprite.position.x = h.baseX + Math.sin(elapsed * h.speed + h.phase) * 0.42;
        h.sprite.position.y = h.baseY + Math.cos(elapsed * h.speed * 0.8 + h.phase) * 0.28;
        h.sprite.material.opacity = hazeLevel * 0.56 * h.weight;
      }
    }
  });

  function getCigaretteAshWorld(cigaretteId) {
    const rig = cigMeshes.get(cigaretteId);
    if (!rig) {
      return {
        pos: emberLight.position.clone(),
        quat: new THREE.Quaternion(),
        rig: null,
      };
    }
    rig.ashTipAnchor.getWorldPosition(tmpWorldPos);
    rig.ashPivot.getWorldQuaternion(tmpQuat);
    return { pos: tmpWorldPos.clone(), quat: tmpQuat.clone(), rig };
  }

  return {
    draw(round, mode = 'playing') {
      latestRound = round;
      latestMode = mode;
    },

    fxExhale({ volume = 0.6, charge = 0.5, ring = false, litCount = 1 }) {
      const puffs = Math.min(24, 8 + Math.ceil(volume * 6.5) + Math.min(6, litCount - 1));
      const baseStrength = Math.min(0.54, 0.26 + volume * 0.1);

      for (let i = 0; i < puffs; i += 1) {
        const spread = (Math.random() - 0.5) * 1.35;
        spawnSmokePuff({
          x: 0.4 + (Math.random() - 0.5) * 0.9,
          y: -0.35 + (Math.random() - 0.5) * 0.45,
          z: 2.2 + Math.random() * 0.95,
          vx: -0.18 + spread * 0.52,
          vy: 0.28 + Math.random() * 0.34,
          vz: -0.58 - Math.random() * 0.45,
          startSize: 0.62 + Math.random() * 0.42,
          endSize: 3.4 + volume * 1.45 + Math.random() * 1.1,
          opacity: baseStrength * (0.78 + Math.random() * 0.32),
          life: 11.5 + Math.random() * 4.5,
          curlAmp: 0.18 + Math.random() * 0.14,
          tint: 0xdbe7e4,
        });
      }

      if (ring) {
        spawnSmokeRing(charge);
        if (charge > 0.9 || litCount >= 3) {
          setTimeout(() => spawnSmokeRing(charge * 0.82), 220);
        }
      }

      // Build rich, long-lingering atmospheric haze with every exhale
      targetHaze = Math.min(0.98, targetHaze + 0.19 + volume * 0.13 + Math.min(0.22, (litCount - 1) * 0.05));
      juice.shake(0.03 + charge * 0.045, 0.16);
    },

    fxAshDrop(drop) {
      const { pos, quat, rig } = getCigaretteAshWorld(drop.cigaretteId);
      spawnFallingAsh(pos, quat, drop.dropLength);
      if (rig) {
        rig.recoil = 1.0;
      }
    },

    fxLighter(cigaretteId) {
      const rig = cigMeshes.get(cigaretteId);
      if (rig) {
        rig.emberAnchor.getWorldPosition(tmpWorldPos);
        spawnLighterSparks(tmpWorldPos);
        juice.squash(rig.animPivot, { sx: 1.06, sy: 1.18, sz: 1.18, duration: 0.28 });
      } else {
        tmpTipDir.set(-1.3, 0.3, 0.5);
        spawnLighterSparks(tmpTipDir);
      }
    },

    resetHaze() {
      targetHaze = 0;
      hazeLevel = 0;
      for (const h of hazePuffs) {
        h.sprite.material.opacity = 0;
      }
    },

    destroy() {
      juice.destroy();
      stage.destroy();
    },
  };
}
