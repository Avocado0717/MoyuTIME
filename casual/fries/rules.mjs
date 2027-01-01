// Slots on the rail, from the retreat position to pecking distance.
export const SLOTS = [-2.36, -1.90, -1.47];
export const PECK_SLOT = SLOTS.length - 1;
const START_SLOT = PECK_SLOT - 1;
export const COUNT = 8;
// Logarithmic growth keeps every fry meaningful without a maximum body size.
export function bellyGrowth(eaten) {
  return .36 * Math.log1p(eaten / 4);
}
export function reactionTime(score) {
  if (score < 3) return .65;
  if (score < 6) return .55;
  if (score < 10) return .38;
  if (score < 15) return .27;
  if (score < 20) return .21;
  return .16;
}
export function startRound() {
  return {
    phase: 'idle', age: 0, duration: 0, time: 0, score: 0, boxes: 0, left: COUNT,
    position: START_SLOT, previous: START_SLOT, hop: 0, started: false, hunger: 3.8, attention: .1,
    sign: 0, sample: 0, fooled: 0, noise: 0, watch: 0, glance: 3, outcome: ''
  };
}
function enter(r, phase, duration) {
  r.phase = phase;
  r.duration = duration;
  r.age = 0;
}
export function move(r, dir, random = Math.random) {
  if (['caught','over'].includes(r.phase) || r.hop > 0) return false;
  const slot = r.position + dir;
  if (slot < 0 || slot >= SLOTS.length) return false;
  r.started = true;
  r.previous = r.position;
  r.position = slot;
  r.hop = .18;
  if (['peck','strike','feint'].includes(r.phase)) {
    enter(r, r.phase === 'strike' ? 'miss' : 'retreat', .44);
    r.attention = .63;
  } else if (dir < 0 && random() < .85 - Math.min(.72, r.noise*.19 + r.score*.009)) {
    r.fooled = 1.45;
    r.watch = 0;
    r.attention *= .24;
  }
  r.noise += 1;
  if (r.noise > 3) {
    r.fooled = 0;
    r.attention = Math.min(1, r.attention+.26);
  }
  return true;
}

export function steal(r, random = Math.random) {
  if (r.phase !== 'idle' || r.hop > 0 || !r.left || r.position !== PECK_SLOT) return false;
  const danger = r.fooled > 0 ? .045 + r.score*.005 :
    .035 + r.attention*.73 + Math.min(.31, r.score*.021) + (r.watch > 0 ? .22 : 0);
  const roll = random();
  r.outcome = roll < Math.min(.95,danger) ? 'strike' :
    r.score >= 3 && random() < .33 ? 'feint' : 'snack';
  r.fooled = 0;
  enter(r, 'peck', .19);
  return true;
}

export function tick(r, dt, random = Math.random) {
  if (r.phase === 'over') return;
  r.age += dt;
  r.time += dt;
  r.hop = Math.max(0,r.hop-dt);
  if (!r.started) return;
  r.noise = Math.max(0,r.noise-dt*1.7);
  r.fooled = Math.max(0,r.fooled-dt);
  r.watch = Math.max(0,r.watch-dt);
  r.sample -= dt;
  // A delayed, occasionally misleading signal. A real lunge always has its own cue.
  if (r.sample <= 0) {
    r.sample = .32 + random()*.22;
    const level = r.attention + (r.watch ? .45 : 0);
    r.sign = r.fooled || (r.score >= 6 && random()<.18) ? 0 : level>.68 ? 2 : level>.32 ? 1 : 0;
  }
  if (r.phase === 'idle') {
    r.attention = Math.max(0,Math.min(1,r.attention + dt*(r.position===PECK_SLOT ? .18 : -.37)));
    r.glance -= dt;
    if (r.glance <= 0) {
      if (!r.fooled) r.watch = .9;
      r.glance = 1.5 + random()*2.3;
    }
    if (!r.left) enter(r,'refill',2.12);
    else if (r.hunger <= 0) enter(r,'eat',1.14);
  }
  if (!['refill','eat'].includes(r.phase)) r.hunger -= dt;
  if (r.age < r.duration) return;
  switch (r.phase) {
    case 'peck':
      enter(r,r.outcome,r.outcome==='strike' ? reactionTime(r.score) : r.outcome==='feint' ? .38 : .43);
      break;
    case 'feint': enter(r,'snack',.43); break;
    case 'snack':
      r.score++;
      r.left--;
      r.attention = Math.min(1,r.attention+.34);
      enter(r,'idle',0);
      break;
    case 'strike': enter(r,'caught',1.36); break;
    case 'caught': enter(r,'over',0); break;
    case 'eat':
      r.left--;
      r.hunger = Math.max(1.9,3.6-r.score*.08) + random();
      enter(r,'idle',0);
      break;
    case 'refill':
      r.boxes++;
      r.left = COUNT;
      r.hunger = 3.1;
      r.attention = .18;
      enter(r,'idle',0);
      break;
    case 'miss':
    case 'retreat': enter(r,'idle',0); break;
  }
}
