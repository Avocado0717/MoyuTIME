import { createGameShell } from '../../shared/3d/game-shell.js';
import { sfx, soundFrame } from './sound.mjs';
import { draw, stage } from './scene.mjs';
import { preparePhoto, clearPhoto, sharePhoto } from './share.mjs';
import { startRound, move, steal, tick, PECK_SLOT, SLOTS, bellyGrowth } from './rules.mjs';

const $ = id => document.getElementById(id);
const tr = siteLanguage.text;
const hud = $('fries-score'), mood = $('mood'), tip = $('tip');
const bestKey = 'moyu-time.fries.best';
let best = 0;
try { best = Number(localStorage.getItem(bestKey)) || 0; } catch {}
const board = createGameLeaderboard({
  gameId:'fries',
  scoreUnit:n=>tr(' 根', n===1 ? ' fry' : ' fries', ' 本', ' 개')
});
let round, previousBest, tipUntil, queued, tooFar;
const held = new Map();
const shell = createGameShell({
  sfx, autoStart:true, onStart:restart, onRestart:restart, onPause:pause,
  onResume:()=>shell.setPhase('playing'),
  shareResult:sharePhoto,
  getSharePayload() {
    const n=round.score, rank=board.getRank(n);
    const highlight = rank ? ' 🏆 #'+rank : n>previousBest ? tr(' 新纪录！',' New best!',' 自己ベスト！',' 신기록!') : '';
    return {
      title:document.title, url:document.querySelector('link[rel=canonical]').href,
      text:tr('偷吃了 '+n+' 根薯条，怎么就胖成这样了？',
        'I only stole '+n+(n===1?' fry':' fries')+'… How did I get this round?',
        'ポテトを'+n+'本つまみ食いしただけで、なんでこんなにまんまるに？',
        '감튀 '+n+'개만 몰래 먹었는데, 왜 이렇게 동그래졌지?')+highlight
    };
  }
});

function restart() {
  releaseAll();
  clearPhoto();
  previousBest = best;
  round = startRound();
  tipUntil = 0;
  tooFar = false;
  tip.hidden = true;
  $('fries-best').textContent = best;
  hud.textContent = '0';
  shell.setPhase('playing');
  shell.resetShareLabel();
  draw(round);
  display();
}
function pause() {
  if (shell.getPhase()!=='playing') return;
  releaseAll();
  shell.setPhase('paused');
}
function finish() {
  releaseAll();
  $('fries-record-badge').hidden = round.score<=previousBest;
  $('fries-final-score').textContent = round.score;
  $('fries-final-best').textContent = best;
  $('fries-boxes').textContent = round.boxes;
  if (round.score) board.submit(round.score);
  shell.setPhase('over');
  preparePhoto(stage.renderer,round.score);
}

function flash(message, duration, distanceHint=false) {
  tooFar = distanceHint;
  tip.textContent = message;
  tipUntil = round.time+duration;
  tip.hidden = false;
}
function position(el,x,y) {
  const point = stage.projectToScreen(new stage.THREE.Vector3(x,y,0));
  if (el===tip) {
    // Keep the hint on-screen at the far end of the rail, clear of the alert bubble.
    const half = tip.offsetWidth/2;
    point.x = Math.max(half+8,Math.min(point.x,mood.offsetLeft-mood.offsetWidth/2-half-8));
    if (point.x+half+8 > mood.offsetLeft-mood.offsetWidth/2) {
      point.y -= (tip.offsetHeight+mood.offsetHeight)/2+8;
    }
  }
  el.style.left = point.x+'px';
  el.style.top = point.y+'px';
}
function display() {
  const {phase,position:slot,sign,time} = round;
  const strike = phase==='strike', idle=phase==='idle';
  const level = strike || phase==='caught' ? 3 : phase==='feint' ? 1 : sign;
  const mark = phase==='caught' ? '!!' : ['···','?','!','← !'][level];
  if(mood.textContent!==mark) mood.textContent=mark;
  mood.dataset.level = level;
  mood.hidden = ['eat','refill','caught'].includes(phase);
  position(mood,-.35,strike ? 3.38 : 2.92);
  if (tooFar && slot===PECK_SLOT) tipUntil = 0;
  tip.hidden = time>=tipUntil || strike;
  if (!tip.hidden) {
    const growth = bellyGrowth(round.score);
    const x = (tooFar ? SLOTS[slot] : SLOTS[PECK_SLOT]) - growth*.75;
    // Once the bird fills the sky, use the open space below the railing.
    position(tip,x,growth>.26 ? .82 : 3.25+growth);
  }
  $('right').classList.toggle('focus',!round.started || (tooFar && !tip.hidden));
  $('steal').classList.toggle('focus',idle && slot===PECK_SLOT && !round.hop);
  $('left').classList.toggle('dodge',strike);
}

function act(id) {
  if (shell.getPhase()!=='playing') return;
  if (id==='steal') {
    if (round.position!==PECK_SLOT) {
      flash(tr('靠近一点 →','Move closer →','近づいて →','가까이 가세요 →'),1.25,true);
    } else if (round.hop) {
      queued=true;
    } else steal(round);
  } else if (move(round,id==='left' ? -1 : 1)) {
    queued=false;
    if (round.phase==='miss') {
      sfx.stop();
      sfx.play('dodge');
    } else sfx.play('hop',id==='left' ? .91 : 1.04);
  }
}
function press(source,id) {
  if (shell.getPhase()!=='playing') return;
  sfx.unlock();
  held.set(source,{id,next:round.time+.29});
  $(id).classList.add('pressed');
  act(id);
}
function release(source) {
  const key=held.get(source);
  held.delete(source);
  if(key) $(key.id).classList.remove('pressed');
}
function releaseAll() {
  sfx.stop();
  for(const key of held.keys()) release(key);
  queued=false;
}
const keys = {ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',Space:'steal'};
window.addEventListener('keydown',e=>{
  if(e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.('.lang-switch')) return;
  if(e.code==='Escape' && !e.repeat) {
    if(shell.getPhase()==='paused') shell.setPhase('playing');
    else pause();
  }
  if(!keys[e.code] || shell.getPhase()!=='playing') return;
  e.preventDefault();
  if(!e.repeat) press(e.code,keys[e.code]);
});
window.addEventListener('keyup',e=>release(e.code));
for(const el of document.querySelectorAll('.controls button')) {
  el.addEventListener('pointerdown',e=>{
    if(e.button!==0) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    press(e.pointerId,el.id);
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])
    el.addEventListener(event,e=>release(e.pointerId));
  el.addEventListener('click',e=>{ if(e.detail===0) act(el.id); });
}
window.addEventListener('contextmenu',e=>{e.preventDefault();releaseAll();});
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',()=>{if(document.hidden) pause();});

stage.onUpdate(dt=>{
  if(shell.getPhase()!=='playing') return;
  const {phase,score,age}=round;
  tick(round,dt);
  if (phase===round.phase) soundFrame(round,age);
  for(const key of held.values()){
    if(key.id!=='steal' && round.time>=key.next) {
      act(key.id);
      key.next=round.time+.24;
    }
  }
  if(queued && !round.hop) {
    queued=false;
    act('steal');
  }
  if(phase!==round.phase) {
    // Fit both warning notes inside the shortest dodge window.
    if(round.phase==='strike') sfx.play('strike',Math.min(1.28,Math.max(1,.24/round.duration)));
    if(round.phase==='feint' || round.phase==='caught') sfx.play(round.phase);
    if(round.phase==='over') finish();
  }
  if(score!==round.score) {
    sfx.play('score');
    flash('+1',.48);
    hud.textContent = round.score;
    if(round.score>best) {
      best = round.score;
      $('fries-best').textContent = best;
      try { localStorage.setItem(bestKey,String(best)); } catch {}
    }
  }
  display();
  draw(round);
});
shell.markReady();
