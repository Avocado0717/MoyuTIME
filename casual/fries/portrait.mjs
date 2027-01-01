import * as T from '../../shared/vendor/three.module.min.js';
import { makeCoast } from './coast.mjs';
import { box } from './model.mjs';
import { makeGull } from './gull.mjs';
import { bellyGrowth } from './rules.mjs';

const size = 1024;
let studio;

function makeStudio() {
  const scene = new T.Scene();
  makeCoast(scene,{clouds:false});
  const sun = new T.DirectionalLight(0xfff6e5,1.85);
  sun.position.set(-3,7,4);
  const rim = new T.DirectionalLight(0xd2e7ff,1.3);
  rim.position.set(2,4,-6);
  scene.add(sun,rim,new T.HemisphereLight(0xfffdf8,0xffddc9,1.73));
  box(scene,[0,1.329,0],[40,.182,.435],0xcf7a3d,.042);
  box(scene,[0,1.214,0],[40,.083,.23],0x215366,.015);
  const model = makeGull(scene);
  model.gull.position.set(0,1.42,0);
  model.head.rotation.y = -.29;
  return {scene, model};
}

// Frame the same full belly as in play, without the catching hand or result overlay.
export function portrait(renderer,score) {
  studio ??= makeStudio();
  const {scene,model} = studio;
  model.setFullness(bellyGrowth(score),0,0);
  const bounds = new T.Box3().setFromObject(model.gull,true);
  const center = bounds.getCenter(new T.Vector3());
  const span = bounds.getSize(new T.Vector3());
  const height = Math.max(2.12,span.x*1.22,span.y*1.47);
  center.y += height*.035;
  const camera = new T.PerspectiveCamera(29,1,.1,120);
  const distance = height/(2*Math.tan(T.MathUtils.degToRad(14.5)));
  camera.position.copy(center).addScaledVector(new T.Vector3(.32,.086,1).normalize(),distance);
  camera.lookAt(center);

  // Read a square offscreen render without resizing the player's WebGL canvas.
  const previous = renderer.getRenderTarget();
  const target = new T.WebGLRenderTarget(size,size,{colorSpace:T.SRGBColorSpace,samples:4});
  const pixels = new Uint8Array(size*size*4);
  try {
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    renderer.readRenderTargetPixels(target,0,0,size,size,pixels);
  } finally {
    renderer.setRenderTarget(previous);
    target.dispose();
  }
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const photo = ctx.createImageData(size,size);
  for(let y=0;y<size;y++) {
    const start = (size-1-y)*size*4;
    photo.data.set(pixels.subarray(start,start+size*4),y*size*4);
  }
  ctx.putImageData(photo,0,0);
  ctx.font = '900 68px system-ui';
  const width = ctx.measureText(String(score)).width + 143;
  ctx.fillStyle = '#fffbee';
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#183647';
  ctx.beginPath();
  ctx.roundRect(42,42,width,104,52);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#183647';
  ctx.fillText(score,148,118);
  ctx.font = '62px system-ui';
  ctx.fillText('🍟',66,115);
  ctx.textAlign = 'right';
  ctx.font = 'italic 900 64px system-ui';
  ctx.lineWidth = 11;
  ctx.lineJoin = 'round';
  ctx.strokeText('Fry Me!',size-52,117);
  ctx.fillStyle = '#ffdf59';
  ctx.fillText('Fry Me!',size-52,117);
  return canvas;
}
