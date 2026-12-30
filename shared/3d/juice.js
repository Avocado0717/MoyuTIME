import * as THREE from '../vendor/three.module.min.js';

/**
 * Tactile game-feel toolkit: camera shake, squash-and-stretch spring, 3D confetti burst,
 * and floating comic popups.
 */
export function createJuice(stage) {
  let shakeTime = 0;
  let shakeDuration = 0.001;
  let shakeIntensity = 0;

  const squashes = new Map();
  const particles = [];
  const particleGeo = new THREE.BoxGeometry(0.11, 0.11, 0.11);

  const unsubscribe = stage.onUpdate((dt) => {
    // 1. Camera shake
    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
      const decay = shakeTime / shakeDuration;
      const amp = shakeIntensity * decay;
      stage.setShakeOffset(
        (Math.random() * 2 - 1) * amp,
        (Math.random() * 2 - 1) * amp,
        (Math.random() * 2 - 1) * amp * 0.4
      );
      if (shakeTime === 0) stage.setShakeOffset(0, 0, 0);
    }

    // 2. Elastic squash-and-stretch
    for (const [obj, st] of squashes.entries()) {
      st.t += dt;
      const p = Math.min(st.t / st.duration, 1);
      // Damped harmonic bounce back to base scale
      const wave = Math.exp(-6.5 * p) * Math.cos(p * Math.PI * 3.2);
      obj.scale.set(
        st.base.x * (1 + (st.sx - 1) * wave),
        st.base.y * (1 + (st.sy - 1) * wave),
        st.base.z * (1 + (st.sz - 1) * wave)
      );
      if (p >= 1) {
        obj.scale.copy(st.base);
        squashes.delete(obj);
      }
    }

    // 3. 3D low-poly particle burst
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      if (p.age >= p.life) {
        stage.scene.remove(p.mesh);
        p.mesh.material.dispose();
        particles.splice(i, 1);
        continue;
      }
      p.vel.y -= 13.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.rotation.x += p.spin.x * dt;
      p.mesh.rotation.y += p.spin.y * dt;
      const remain = 1 - p.age / p.life;
      p.mesh.scale.setScalar(Math.max(remain, 0.01) * p.size);
    }
  });

  return {
    shake(intensity = 0.2, duration = 0.24) {
      shakeIntensity = Math.max(shakeIntensity, intensity);
      shakeDuration = Math.max(duration, 0.05);
      shakeTime = shakeDuration;
    },

    squash(obj, { sx = 1.28, sy = 0.72, sz = 1.28, duration = 0.34 } = {}) {
      const existing = squashes.get(obj);
      const base = existing ? existing.base.clone() : obj.scale.clone();
      squashes.set(obj, { base, sx, sy, sz, duration, t: 0 });
    },

    burst(position, options = {}) {
      const {
        count = 16,
        colors = [0xff6b6b, 0xffd166, 0x06d6a0, 0x3b82f6, 0xf472b6],
        speed = 4.2,
        life = 0.85,
        size = 1,
      } = options;

      const origin = position instanceof THREE.Vector3 ? position : new THREE.Vector3(...position);
      for (let i = 0; i < count; i++) {
        const color = colors[i % colors.length];
        const mesh = new THREE.Mesh(
          particleGeo,
          new THREE.MeshStandardMaterial({ color, roughness: 0.55 })
        );
        mesh.position.copy(origin);
        stage.scene.add(mesh);

        const theta = Math.random() * Math.PI * 2;
        const spread = (0.35 + Math.random() * 0.65) * speed;
        particles.push({
          mesh,
          vel: new THREE.Vector3(
            Math.cos(theta) * spread,
            (0.65 + Math.random() * 0.85) * speed,
            Math.sin(theta) * spread
          ),
          spin: new THREE.Vector3(
            (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 14,
            0
          ),
          age: 0,
          life: life * (0.7 + Math.random() * 0.5),
          size: size * (0.7 + Math.random() * 0.7),
        });
      }
    },

    floatText(container, text, x, y, color = '#16202e') {
      const el = document.createElement('div');
      el.className = 'moyu3d-float-text';
      el.textContent = text;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.style.color = color;
      container.appendChild(el);
      setTimeout(() => el.remove(), 760);
    },

    destroy() {
      unsubscribe();
      particleGeo.dispose();
    },
  };
}
