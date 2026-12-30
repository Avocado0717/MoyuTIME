import * as THREE from '../vendor/three.module.min.js';

/**
 * Create a lightweight, mobile-first Three.js stage with sensible toy-style lighting,
 * automatic resize handling, background-tab pause, and camera-shake support.
 */
export function createStage(container, options = {}) {
  const {
    bg = 0xf4f0e6,
    fog = null,
    fov = 42,
    near = 0.1,
    far = 120,
    cameraPos = [0, 3.1, 7.6],
    lookAt = [0, 1.15, 0],
    shadows = true,
    maxDpr = 2,
  } = options;

  const scene = new THREE.Scene();
  if (bg !== null) {
    scene.background = new THREE.Color(bg);
  }
  if (fog) {
    scene.fog = new THREE.Fog(fog.color ?? bg ?? 0xf4f0e6, fog.near ?? 12, fog.far ?? 38);
  }

  const width = Math.max(container.clientWidth || window.innerWidth, 1);
  const height = Math.max(container.clientHeight || window.innerHeight, 1);

  const camera = new THREE.PerspectiveCamera(fov, width / height, near, far);
  const baseCamPos = new THREE.Vector3(...cameraPos);
  const baseLookAt = new THREE.Vector3(...lookAt);
  const shakeOffset = new THREE.Vector3();
  camera.position.copy(baseCamPos);
  camera.lookAt(baseLookAt);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: bg === null,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  if (shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  renderer.domElement.classList.add('moyu3d-canvas');
  container.appendChild(renderer.domElement);

  // Clean 3-point toy lighting (bright, readable on both desktop & mobile screens)
  const hemi = new THREE.HemisphereLight(0xfffdf8, 0xbec9d8, 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff6e5, 1.35);
  sun.position.set(5.5, 9.5, 6.5);
  if (shadows) {
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 30;
    const d = 7;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
  }
  scene.add(sun);

  const rim = new THREE.DirectionalLight(0xd2e7ff, 0.48);
  rim.position.set(-6, 4.5, -5);
  scene.add(rim);

  const updaters = new Set();
  const raycaster = new THREE.Raycaster();
  const ndcVec = new THREE.Vector2();

  function resize() {
    const w = Math.max(container.clientWidth || window.innerWidth, 1);
    const h = Math.max(container.clientHeight || window.innerHeight, 1);
    camera.aspect = w / h;
    // Slightly widen vertical FOV on narrow portrait screens so scenes never clip horizontally
    camera.fov = w / h < 0.72 ? Math.min(fov + 10, 58) : fov;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setSize(w, h, false);
  }

  let resizeObserver = null;
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
  }
  window.addEventListener('resize', resize);
  resize();

  let rafId = 0;
  let lastTime = performance.now();
  let elapsed = 0;
  let disposed = false;

  function tick(now) {
    if (disposed) return;
    rafId = requestAnimationFrame(tick);

    if (document.hidden) {
      lastTime = now;
      return;
    }

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;
    elapsed += dt;

    for (const fn of updaters) {
      fn(dt, elapsed);
    }

    camera.position.copy(baseCamPos).add(shakeOffset);
    camera.lookAt(baseLookAt);
    renderer.render(scene, camera);
  }

  rafId = requestAnimationFrame(tick);

  return {
    THREE,
    scene,
    camera,
    renderer,
    canvas: renderer.domElement,
    lights: { hemi, sun, rim },

    onUpdate(fn) {
      updaters.add(fn);
      return () => updaters.delete(fn);
    },

    setCamera(pos, target) {
      if (pos) baseCamPos.set(...pos);
      if (target) baseLookAt.set(...target);
    },

    setBackground(colorHex) {
      scene.background = new THREE.Color(colorHex);
      if (scene.fog) scene.fog.color.set(colorHex);
    },

    setShakeOffset(x, y, z) {
      shakeOffset.set(x, y, z);
    },

    raycast(ndcX, ndcY, targets) {
      ndcVec.set(ndcX, ndcY);
      raycaster.setFromCamera(ndcVec, camera);
      const list = Array.isArray(targets) ? targets : [targets];
      return raycaster.intersectObjects(list, true);
    },

    projectToScreen(worldPos) {
      const v = worldPos.clone().project(camera);
      const rect = renderer.domElement.getBoundingClientRect();
      return {
        x: ((v.x + 1) / 2) * rect.width,
        y: ((-v.y + 1) / 2) * rect.height,
      };
    },

    destroy() {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      if (resizeObserver) resizeObserver.disconnect();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
