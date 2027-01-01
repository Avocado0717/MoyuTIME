import { sfx as shared } from '../../shared/3d/sfx.js';
import { clips, rate } from './clips.mjs';

const buffers = new Map();
const playing = new Set();

function stop() {
  for (const source of playing) source.stop();
  playing.clear();
}

function play(name, speed=1) {
  if (shared.isMuted()) return;
  if (!Object.hasOwn(clips,name)) return shared.play(name);
  const ctx = shared.unlock();
  if (!ctx) return;
  if (!buffers.has(name)) {
    const pcm = atob(clips[name]);
    const buffer = ctx.createBuffer(1,pcm.length,rate);
    const samples = buffer.getChannelData(0);
    for (let i=0;i<pcm.length;i++) samples[i]=(pcm.charCodeAt(i)-128)/128;
    buffers.set(name,buffer);
  }
  const source = ctx.createBufferSource();
  source.buffer=buffers.get(name);
  source.playbackRate.value=speed;
  source.connect(ctx.destination);
  playing.add(source);
  source.onended=()=>playing.delete(source);
  source.start();
}

export const sfx = {
  ...shared, play, stop,
  setMuted(value) {
    if(value) stop();
    shared.setMuted(value);
  }
};

// Trigger once when the animation crosses a contact point, even at low frame rates.
export function soundFrame(round, previousAge) {
  const crossed = fraction => previousAge < round.duration*fraction && round.age >= round.duration*fraction;
  switch (round.phase) {
    case 'peck': if (crossed(.66)) play('peck'); break;
    case 'snack': if (crossed(.46)) play('crunch'); break;
    case 'eat': if (crossed(.62)) play('crunch',.79); break;
    case 'refill':
      if (crossed(.33)) play('paper');
      if (crossed(.92)) play('setDown');
      break;
  }
}
