import * as T from '../../shared/vendor/three.module.min.js';
import { createStage } from '../../shared/3d/stage.js';
import { SLOTS, bellyGrowth } from './rules.mjs';
import { V, box } from './model.mjs';
import { makeGull } from './gull.mjs';
import { makeVisitor, makeFries } from './visitor.mjs';
import { makeCoast, makeRail, makeBag } from './coast.mjs';

export const stage = createStage(document.querySelector('#fries-board'), {maxDpr:1.65});
const { scene, camera, lights: { sun, hemi, rim }, renderer } = stage;
renderer.toneMapping = T.NoToneMapping;
sun.position.set(-2.7,8,3.35);
sun.intensity = 1.68;
hemi.intensity = 1.76;
hemi.groundColor.setHex(0xffddc9);
rim.position.set(2,4,-6);
rim.intensity = 1.13;
sun.shadow.mapSize.set(1024,1024);
Object.assign(sun.shadow.camera,{left:-4,right:4,top:4,bottom:-4});
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.normalBias = .008;
sun.shadow.bias = -.00019;

makeCoast(scene);
const rail = makeRail(scene);
const bag = makeBag(scene);
const man = makeVisitor(scene);
const food = makeFries(rail);
const gull = makeGull(rail);
const loose = box(scene,[0,0,0],[.078,.44,.078],0xffb51a,.011);

let growth = 0;
function frame() {
  const aspect = window.innerWidth/window.innerHeight;
  // Preserve the original wide framing. Allow space for the tail at the far left on phones.
  const leftEdge = SLOTS[0] - 1.2 - Math.max(0, 2*growth-.56);
  const extraHeight = Math.max(0,1.88*growth-.51);
  const height = Math.max(4.51+extraHeight,(2.8-leftEdge)/aspect);
  const distance = 8.65+extraHeight;
  const pitch = .112;
  const dz = distance*Math.cos(pitch);
  // On short landscape screens leave room for the centered buttons beside the feet.
  const center = window.innerHeight <= 500 ? -.82 : -.32;
  const target = [Math.min(center,leftEdge + height*aspect/2),1.485+.5*extraHeight,0];
  stage.setCamera([target[0],target[1]+distance*Math.sin(pitch),dz],target);
  camera.fov = T.MathUtils.radToDeg(2*Math.atan(height/(2*distance)));
  camera.updateProjectionMatrix();
}
new ResizeObserver(frame).observe(document.querySelector('#fries-board'));
frame();

function ease(v) {
  const t = Math.max(0, Math.min(1,v));
  return t*t*(3-2*t);
}
function ramp(p,start,end) {
  return ease((p-start)/(end-start));
}
function pulse(p,up,down) {
  return ramp(p,0,up)*(1-ramp(p,down,1));
}

export function draw(r) {
  const {phase, time:t, left} = r;
  const p = r.duration ? Math.min(1,r.age/r.duration) : 0;
  const caught = phase==='caught' || phase==='over';
  const snatch = phase==='snack';
  const refill = phase==='refill';
  const eating = phase==='eat';
  const lunge = phase==='strike' ? ramp(p,.30,1) : caught ? 1 : phase==='miss' ? pulse(p,.23,.38) : 0;
  const feint = phase==='feint' ? pulse(p,.38,.49) : 0;
  const lift = caught ? ramp(p,0,.52) : 0;
  const peck = phase==='peck' ? ease(p) : phase==='strike' || phase==='feint' ? 1 :
    snatch || phase==='retreat' || phase==='miss' ? 1-ramp(p,0,.64) : 0;

  const hop = Math.sin(Math.PI*r.hop/.18);
  const {gull:body, bird, head, wings, shadow} = gull;
  const x = T.MathUtils.lerp(SLOTS[r.position], SLOTS[r.previous], ease(r.hop/.18));
  const swallow = snatch ? ramp(p,.46,1) : 0;
  const nextGrowth = bellyGrowth(r.score+swallow);
  if (growth !== nextGrowth) {
    growth = nextGrowth;
    frame();
  }
  // Limit the tilt and lift of a heavy bird, independently of its size.
  const weight = growth/(.24+growth);
  body.position.set(x+lift*.83, hop*.235+lift*(.76-.22*weight), lift*.43);
  body.rotation.z = lift*(.35+.14*Math.sin(t*33))/(1+2*growth);
  shadow.visible = !r.hop && !caught;
  gull.setFullness(growth, Math.sin(Math.PI*swallow), peck);
  bird.position.y = .54 + Math.sin(t*3.8)*.013;
  bird.rotation.z = (-.17*peck + (snatch ? .31*Math.sin(p*Math.PI) : 0))/(1+2*growth);
  head.position.x = .31+peck*.13;
  head.rotation.z = -.21 - peck*.12 + Math.sin(t*4)*.035;
  head.rotation.y = -.09 + (r.position===0 ? -.56 : 0);
  wings.forEach((wing,i) => {
    wing.rotation.z = -.19 - hop*.48 - lift*(.84+Math.sin(t*37)*.8);
    wing.rotation.x = (i?1:-1)*lift*.55;
  });

  const {carton, pieces} = food;
  const replacement = refill && p>=.36;
  const take = (snatch || caught || (eating && p>.34)) && left>0;
  pieces.forEach((f,i) => { f.visible = replacement || i < left-Number(take); });
  const grabBag = refill ? ramp(p,.16,.43)*(1-ramp(p,.46,.75)) : 0;
  const bring = ramp(p,.58,.92);
  const boxAt = V([-.5,1.42,0]);
  if (replacement) {
    boxAt.lerpVectors(V([1.88,.20,.85]),V([-.5,1.42,0]),bring);
    boxAt.y += ramp(p,.36,.63)*(1-bring)*1.72 + Math.sin(bring*Math.PI)*.52;
    boxAt.z -= 1.26*Math.sin(bring*Math.PI);
  }
  carton.position.copy(boxAt).sub(rail.position);
  carton.scale.setScalar(1.1*(refill && !replacement ? 1-ramp(p,.12,.31) : 1));
  food.shadow.visible = !refill || p<.19 || p>.9;
  bag.rotation.z = -.062*grabBag;
  const glance = r.watch>0 ? 1 : r.attention*.49;
  const look = phase==='strike'||caught ? 1 : phase==='miss' ? 1-p : eating ? pulse(p,.32,.73) :
    refill ? -grabBag : r.fooled ? -.43 : Math.max(feint,glance);
  man.head.rotation.y = T.MathUtils.lerp(man.head.rotation.y, Math.PI+1.93*look,.28);
  man.head.rotation.x = -.038 + .29*grabBag + .18*Number(eating);
  const lean = lunge*(1-.43*lift);
  man.torso.rotation.z = .57*lean + .19*feint - .72*grabBag + (eating ? .25*pulse(p,.29,.7) : 0);
  man.torso.rotation.x = -.01*Math.sin(t*2.4)-.18*grabBag;
  man.torso.updateMatrix();
  let target = null, reach = 0, bend = 0;
  if (lunge || feint || phase==='strike') {
    reach = Math.max(lunge,feint*.48,phase==='strike' ? .26*ramp(p,0,.34) : 0);
    target = V([-1.27+.66*lift,1.94+growth*.54+lift*(.67-.22*weight),.43+growth*.61+lift*.45]);
    bend = .27-.42*lift;
  } else if (eating) {
    reach = pulse(p,.32,.71);
    target = V([-.39,2.18,.20]).lerp(V([.03,2.44,.32]),ramp(p,.34,.68));
    bend = -.08;
  } else if (refill) {
    reach = replacement ? ramp(p,.68,.77)*(1-ramp(p,.92,1)) : pulse(p/.34,.35,.58);
    target = boxAt.clone().add(V([.29,.19,.18]));
  }
  man.arms[0](target,reach,bend,lunge);
  const rightReach = refill ? ramp(p,.15,.39)*(1-ramp(p,.70,.81)) : 0;
  const bagTarget = replacement ? boxAt.clone().add(V([.24,.34,.18])) : V([2.1,.72,1.015]);
  man.arms[1](bagTarget,rightReach,-.08);
  loose.visible = take;
  if(take) {
    if(eating) {
      loose.position.copy(target).add(V([-.06,.035,-.12]));
      loose.scale.y = 1-ramp(p,.58,.74);
      loose.rotation.z = -.4;
    } else {
      loose.position.copy(head.localToWorld(V([.512,-.15,.034])));
      loose.rotation.z = .95;
      loose.scale.y = caught ? 1 : 1-ramp(p,.42,.91);
    }
  }
}
