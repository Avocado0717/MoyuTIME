import { createStage } from './stage.js';
import {
  createFloor,
  createPerson,
  createOfficeDesk,
  createSwivelChair,
  createFaceTexture,
  createBillboard,
} from './primitives.js';
import { bindInput } from './input.js';
import { createJuice } from './juice.js';
import { sfx } from './sfx.js';

const wrap = document.getElementById('stage-wrap');
const statusPill = document.getElementById('status-pill');
const spinPill = document.getElementById('spin-pill');
const muteBtn = document.getElementById('mute-btn');

const txt = (zh, en) => (window.siteLanguage ? window.siteLanguage.text(zh, en) : zh);

// 1. Boot the reusable 3D stage (0 external assets!)
const stage = createStage(wrap, {
  bg: 0xf4f0e6,
  fog: { color: 0xf4f0e6, near: 12, far: 30 },
  cameraPos: [0, 3.05, 6.2],
  lookAt: [0, 1.35, 0],
});
const { THREE, scene } = stage;
const juice = createJuice(stage);

// 2. Build the entire scene purely with procedural low-poly primitives
scene.add(createFloor({ radius: 11, color: 0xede6d6, accentColor: 0xe3dac6, tileCount: 14 }));

// Desk slightly behind the chair so the character is front-and-center
const desk = createOfficeDesk();
desk.group.position.set(0, 0, -1.22);
scene.add(desk.group);

// Swivel chair in the middle
const chair = createSwivelChair(0x2f6df6);
chair.group.position.set(0, 0, 0.25);
scene.add(chair.group);

// Goofy low-poly slacker mounted on the swivel seat!
const slacker = createPerson({
  shirtColor: 0xffffff,
  pantsColor: 0x263244,
  tieColor: 0xe0483e,
  headScale: 1.25,
  facePreset: 'smug',
  glasses: true,
});
slacker.group.position.set(0, 0.56, 0.05);
// Sit posture: bend legs forward slightly
slacker.parts.leftLeg.rotation.x = -1.25;
slacker.parts.rightLeg.rotation.x = -1.25;
chair.swivel.add(slacker.group);

// Giant 2D collage Boss head billboard hiding behind the desk until Boss Raid!
const bossFaceTex = createFaceTexture((ctx, w, h) => {
  // Hand-drawn comic collage badge for dramatic Boss pop-up
  ctx.fillStyle = '#ffd5b5';
  ctx.strokeStyle = '#16202e';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 108, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bald shine + side hair tufts
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(98, 62, 24, 12, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // Angry eyebrows
  ctx.strokeStyle = '#16202e';
  ctx.lineWidth = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(60, 96); ctx.lineTo(112, 118);
  ctx.moveTo(196, 96); ctx.lineTo(144, 118);
  ctx.stroke();

  // Glowing angry eyes
  ctx.fillStyle = '#d93838';
  ctx.beginPath();
  ctx.arc(92, 132, 13, 0, Math.PI * 2);
  ctx.arc(164, 132, 13, 0, Math.PI * 2);
  ctx.fill();

  // Mustache + scowl
  ctx.fillStyle = '#16202e';
  ctx.fillRect(92, 166, 72, 14);
  ctx.font = '900 32px sans-serif';
  ctx.fillStyle = '#d93838';
  ctx.textAlign = 'center';
  ctx.fillText('BOSS!!', w / 2, 246);
});
const bossBillboard = createBillboard(bossFaceTex, 1.9, 1.9, true);
bossBillboard.position.set(0, -2.5, -2.35);
bossBillboard.visible = false;
scene.add(bossBillboard);

// State
const faces = [
  { id: 'smug', zh: '摸鱼暗爽', en: 'Smug Slacking' },
  { id: 'calm', zh: '假装认真', en: 'Pretending' },
  { id: 'shock', zh: '惊恐万分', en: 'Panicking' },
  { id: 'dizzy', zh: '晕头转向', en: 'Dizzy' },
  { id: 'soul', zh: '灵魂出窍', en: 'Soul Left' },
];
const proportions = [
  { id: 'bighead', zh: '大头娃娃', en: 'Giant Head' },
  { id: 'noodle', zh: '细长鬼畜', en: 'Noodle Tall' },
  { id: 'wide', zh: '宽肩霸总', en: 'Wide Meme' },
  { id: 'normal', zh: '正常比例', en: 'Normal' },
];

let faceIdx = 0;
let propIdx = 0;
let spinVel = 0;
let bossTimer = 0;
let partyTimer = 0;
let pokeCount = 0;

slacker.setProportions(proportions[propIdx].id);

function refreshStatus() {
  const f = faces[faceIdx];
  const p = proportions[propIdx];
  if (bossTimer > 0) {
    statusPill.textContent = txt('🚨 老板来了！假装写Excel！', '🚨 BOSS HERE! Fake Excel!');
    return;
  }
  statusPill.textContent = `${txt(f.zh, f.en)} · ${txt(p.zh, p.en)}`;
}
refreshStatus();

if (window.siteLanguage) {
  window.siteLanguage.onChange(refreshStatus);
}

// 3. Actions
function triggerPoke(screenX, screenY) {
  sfx.unlock();
  sfx.play('boing');
  pokeCount += 1;

  juice.squash(slacker.group, { sx: 1.32, sy: 0.72, sz: 1.32, duration: 0.34 });
  juice.shake(0.11, 0.16);

  const headWorld = new THREE.Vector3();
  slacker.parts.head.getWorldPosition(headWorld);
  juice.burst(headWorld, { count: 12, speed: 3.6 });

  const pt = screenX != null ? { x: screenX, y: screenY } : stage.projectToScreen(headWorld);
  const words = [
    txt('摸鱼 +1', 'Slack +1'),
    txt('Q弹!', 'Boing!'),
    txt('别卷了!', 'No Work!'),
    txt('爽!', 'Nice!'),
  ];
  juice.floatText(wrap, words[pokeCount % words.length], pt.x, pt.y - 24, '#e0483e');

  // Slight fun spin kick on every poke
  spinVel += (Math.random() > 0.5 ? 1 : -1) * 3.2;
}

function cycleFace() {
  sfx.unlock();
  sfx.play('pop');
  faceIdx = (faceIdx + 1) % faces.length;
  slacker.setFace(faces[faceIdx].id);
  juice.squash(slacker.parts.head, { sx: 1.25, sy: 0.8, sz: 1.25, duration: 0.25 });
  refreshStatus();
}

function cycleProportion() {
  sfx.unlock();
  sfx.play('spin');
  propIdx = (propIdx + 1) % proportions.length;
  slacker.setProportions(proportions[propIdx].id);
  juice.squash(slacker.group, { sx: 1.24, sy: 0.82, sz: 1.24, duration: 0.28 });
  refreshStatus();
}

function triggerBossRaid() {
  sfx.unlock();
  sfx.play('alert');
  bossTimer = 2.6;
  desk.setScreenMode('work');
  slacker.setFace('shock');
  stage.setBackground(0xffe1de);
  bossBillboard.visible = true;
  juice.shake(0.32, 0.36);
  const top = stage.projectToScreen(new THREE.Vector3(0, 2.5, 0));
  juice.floatText(wrap, txt('危!! 切Excel!!', 'DANGER!! EXCEL!!'), top.x, top.y, '#d93838');
  refreshStatus();
}

function triggerParty() {
  sfx.unlock();
  sfx.play('win');
  partyTimer = 1.6;
  slacker.setFace('smug');
  faceIdx = 0;
  juice.squash(slacker.group, { sx: 0.82, sy: 1.28, sz: 0.82, duration: 0.35 });
  juice.burst([0, 2.2, 0.2], { count: 28, speed: 5.2, life: 1.1 });
  const top = stage.projectToScreen(new THREE.Vector3(0, 2.4, 0));
  juice.floatText(wrap, txt('🎉 下班啦!!', '🎉 CLOCK OUT!!'), top.x, top.y, '#16a34a');
  refreshStatus();
}

// 4. Unified touch + mouse input on the 3D canvas
let lastSpinSfx = 0;
bindInput(stage.canvas, {
  onTap(c) {
    triggerPoke(c.x, c.y);
  },
  onDrag({ dx }) {
    sfx.unlock();
    spinVel += dx * 0.11;
    spinVel = Math.max(-28, Math.min(28, spinVel));
    const now = performance.now();
    if (Math.abs(dx) > 10 && now - lastSpinSfx > 160) {
      sfx.play('tap');
      lastSpinSfx = now;
    }
  },
});

// Dock buttons
document.getElementById('btn-poke').addEventListener('click', () => triggerPoke());
document.getElementById('btn-face').addEventListener('click', cycleFace);
document.getElementById('btn-prop').addEventListener('click', cycleProportion);
document.getElementById('btn-boss').addEventListener('click', triggerBossRaid);
document.getElementById('btn-party').addEventListener('click', triggerParty);

muteBtn.addEventListener('click', () => {
  const next = !sfx.isMuted();
  sfx.setMuted(next);
  muteBtn.textContent = next ? '🔇' : '🔊';
  if (!next) sfx.play('tap');
});

// 5. Frame animation loop
let dizzyApplied = false;
stage.onUpdate((dt, t) => {
  // Chair spin physics with natural friction
  chair.swivel.rotation.y += spinVel * dt;
  spinVel *= Math.exp(-1.9 * dt);
  if (Math.abs(spinVel) < 0.02) spinVel = 0;

  const rpm = Math.round((Math.abs(spinVel) / (Math.PI * 2)) * 60);
  spinPill.textContent = `🌀 ${rpm} RPM`;

  // Auto-switch face when spinning super fast!
  if (bossTimer <= 0) {
    if (Math.abs(spinVel) > 11 && !dizzyApplied) {
      dizzyApplied = true;
      slacker.setFace(Math.abs(spinVel) > 18 ? 'soul' : 'dizzy');
      if (Math.abs(spinVel) > 18) {
        sfx.play('fail');
        juice.burst([0, 2.1, 0.2], { count: 14, colors: [0x60a5fa, 0xffffff, 0x93c5fd] });
      }
    } else if (Math.abs(spinVel) < 2.2 && dizzyApplied) {
      dizzyApplied = false;
      slacker.setFace(faces[faceIdx].id);
    }
  }

  // Boss raid animation
  if (bossTimer > 0) {
    bossTimer = Math.max(0, bossTimer - dt);
    const targetY = 2.65 + Math.sin(t * 14) * 0.08;
    bossBillboard.position.y += (targetY - bossBillboard.position.y) * Math.min(1, dt * 12);
    // Spin back to face desk and furiously pretend to type!
    chair.swivel.rotation.y += (Math.PI - chair.swivel.rotation.y) * Math.min(1, dt * 10);
    slacker.parts.leftArm.rotation.x = -1.2 + Math.sin(t * 36) * 0.22;
    slacker.parts.rightArm.rotation.x = -1.2 + Math.cos(t * 36) * 0.22;
    slacker.parts.leftArm.rotation.z = 0.15;
    slacker.parts.rightArm.rotation.z = -0.15;
    slacker.parts.head.rotation.z = Math.sin(t * 28) * 0.08;

    if (bossTimer === 0) {
      bossBillboard.visible = false;
      bossBillboard.position.y = -2.5;
      desk.setScreenMode('slack');
      stage.setBackground(0xf4f0e6);
      slacker.setFace(faces[faceIdx].id);
      refreshStatus();
    }
  } else if (partyTimer > 0) {
    partyTimer = Math.max(0, partyTimer - dt);
    slacker.parts.leftArm.rotation.x = -2.6 + Math.sin(t * 18) * 0.3;
    slacker.parts.rightArm.rotation.x = -2.6 + Math.cos(t * 18) * 0.3;
    slacker.parts.leftArm.rotation.z = 0.35;
    slacker.parts.rightArm.rotation.z = -0.35;
    slacker.group.position.y = 0.56 + Math.abs(Math.sin(t * 12)) * 0.28;
  } else {
    // Idle bounce + arms fly outward with centrifugal spin speed!
    slacker.group.position.y = 0.56 + Math.sin(t * 3.2) * 0.03;
    const fling = Math.min(Math.abs(spinVel) * 0.09, 1.35);
    slacker.parts.leftArm.rotation.x = -0.35 + Math.sin(t * 3.2) * 0.08;
    slacker.parts.rightArm.rotation.x = -0.35 - Math.sin(t * 3.2) * 0.08;
    slacker.parts.leftArm.rotation.z = -0.12 - fling;
    slacker.parts.rightArm.rotation.z = 0.12 + fling;
    slacker.parts.head.rotation.z = Math.sin(t * 2.1) * 0.06;
  }
});
