// Offline artwork. Render with the game's models at square and social card ratios.
import * as T from '../shared/vendor/three.module.min.js';
import { makeCoast } from '../casual/fries/coast.mjs';
import { makeGull } from '../casual/fries/gull.mjs';
import { makeVisitor, makeFries } from '../casual/fries/visitor.mjs';
import { group, box, oval, shade, V } from '../casual/fries/model.mjs';

function flyingGull(scene,wide) {
  const bank = group(scene,[wide?-.57:-.327,wide?1.53:1.51,wide?3.91:3.78]);
  bank.rotation.z = -.15;
  const {gull,bird,head,wings,eyes,feet} = makeGull(bank);
  gull.position.set(0,-.49,0);
  gull.rotation.y=-Math.PI/2+.21;
  feet.visible=false;
  wings.forEach(wing=>wing.visible=false);
  for (const side of [-1,1]) {
    const wing = group(bird,[0,.12,side*.22]);
    wing.rotation.x = -side*(side===1?.56:(wide?.27:.42));
    oval(wing,[0,0,side*.245],[.396,.136,.35],0xdde6ef);
    for(let i=0;i<7;i++){
      const feather=group(wing,[.25-.085*i,.02,side*.35]);
      feather.rotation.y=-side*(.14+i*.11);
      oval(feather,[0,0,side*(.38-.035*i)],[.097,.047,.5-.032*i],i<4?0x27364b:0x91a6bd);
      oval(feather,[0,0,side*(.18-.015*i)],[.108,.069,.344-.02*i],0xbacbdb);
    }
    oval(wing,[.08,.015,side*.47],[.29,.11,.31],0xd2dfea);
    const eye=eyes[side===1?1:0];
    eye.position.set(.251,.055,.205*side);
    eye.rotation.y=side*.94;
    eye.scale.setScalar(1.1);
  }
  head.position.set(.435,.355,0);
  head.rotation.set(0,-.15,-.11);
  box(head,[.47,-.135,-.037],[.092,.09,wide?.81:.71],0xffba0e,.017).rotation.x=-.085;
}

function runner(scene,wide) {
  const chase=group(scene,[wide?1.54:1.00,wide?.085:.145,wide?-.18:-1.46]);
  chase.rotation.y=Math.PI;
  const man=makeVisitor(chase,{chasing:true});
  man.root.position.set(0,0,-.84);
  man.torso.rotation.z=-.13;
  man.torso.updateMatrix();
  man.head.rotation.y=Math.PI-.19;
  man.arms[0](V([wide?-.84:-.78,2.25,-.76]),1,-.38);
  man.arms[1](V([wide?1.24:1.08,wide?2.35:2.57,-.91]),1,-.18);
  man.hands[0].rotation.set(.45,1.19,-.18);
  man.hands[1].rotation.set(1.13,-.48,-.13);
  for(const hand of man.hands) hand.scale.setScalar(1.75);
  const {carton,pieces,shadow}=makeFries(chase);
  pieces.forEach(piece=>piece.visible=false);
  shadow.visible=false;
  carton.position.set(wide?-.91:-.85,2.39,-.91);
  carton.rotation.set(.61,Math.PI+.26,.21,'YXZ');
  carton.scale.setScalar(1.43);
  // Small sand puffs just behind the trailing heel.
  for (const [x,y,r] of [[.49,.22,.14],[.71,.135,.16],[.9,.35,.085],[1.03,.51,.06]]) {
    oval(chase,[x,y,.45],[r,r*.87,r],0xffe7b2);
  }
  shade(scene,[chase.position.x,.002,-.2],2.95,2.25,.53);
}

export function renderCover(renderer,width,height) {
  const scene=new T.Scene(),wide=width>height;
  const camera=new T.PerspectiveCamera(43,width/height,.1,120);
  camera.position.set(0,1.87,6);
  camera.lookAt(0,1.67,0);
  const sun=new T.DirectionalLight(0xfff3df,2.05);
  sun.position.set(-4,7,5);
  sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias=.007;
  sun.shadow.bias=-.00017;
  const rim=new T.DirectionalLight(0xe3f6ff,1.7);
  rim.position.set(1,3,-4);
  scene.add(sun,rim,new T.HemisphereLight(0xfcfdff,0xffd1ac,1.51));
  makeCoast(scene,{clouds:false});
  const white=new T.MeshBasicMaterial({color:0xf7fcff});
  for (const [x,y,r] of [[-6,6,1.1],[-3,4.8,.45],[7,4,.58],[1,2.85,.37]]) {
    const cloud=group(scene,[x,y,-12]);
    cloud.scale.setScalar(r);
    for(const [cx,cy,w,h] of [[0,0,2,.18],[-.62,.22,.75,.34],[.16,.39,.76,.6],[.92,.14,.64,.27]])
      oval(cloud,[cx,cy,0],[w,h,.45],white);
  }
  runner(scene,wide);
  flyingGull(scene,wide);
  renderer.setSize(width,height);
  renderer.render(scene,camera);
  const print = document.createElement('canvas');
  print.width=width; print.height=height;
  const ctx=print.getContext('2d');
  ctx.drawImage(renderer.domElement,0,0);
  // Sunlit streaks at the outer edges converge on the chase.
  ctx.translate(width*.54,height*.48);
  ctx.scale(width,height);
  for(let i=0;i<74;i++) {
    const a=i*2*Math.PI/74 + .016*Math.sin(i*9);
    const x=Math.cos(a), y=Math.sin(a);
    const r=Math.min((x>0?.46:.54)/Math.abs(x),(y>0?.52:.48)/Math.abs(y));
    const start=r*(.62+.32*Math.abs(Math.cos(i*23)));
    ctx.save();
    ctx.rotate(a);
    const grad=ctx.createLinearGradient(start,0,r,0);
    grad.addColorStop(0,'#ffffff00');grad.addColorStop(1,'#ffffff94');
    ctx.fillStyle=grad;
    const t=.003+.008*Math.pow(Math.sin(i*12),4);
    ctx.beginPath();ctx.moveTo(start,0);ctx.lineTo(r+.04,t);ctx.lineTo(r+.04,-t);
    ctx.fill();ctx.restore();
  }
  return print.toDataURL();
}
