import * as T from '../../shared/vendor/three.module.min.js';
import { group, box, oval, form, stroke, link, shade } from './model.mjs';

const skin = 0xffac74, blush = 0xf38558, hair = 0x502b24, ink = 0x271a22;
const teal = 0x019896, cuff = 0x05777b, pants = 0x344268, cream = 0xffefc9;

function alohaPrint() {
  const fabric = document.createElement('canvas');
  fabric.width = 1024;
  fabric.height = 384;
  const ctx = fabric.getContext('2d');
  ctx.fillStyle = '#069b9a';
  ctx.fillRect(0,0,1024,384);
  for (let j=0;j<4;j++) for (let i=-1;i<=8;i++) {
    ctx.save();
    ctx.translate(128*i + 64*(j%2), 104*j + 46);
    ctx.rotate(i*1.7+j*.8);
    ctx.fillStyle = (i+j)%3 ? '#31b9ad' : '#99dbc0';
    for(let k=0;k<5;k++){
      ctx.rotate(2*Math.PI/5);
      ctx.beginPath();
      ctx.ellipse(0,17,10,17,-.23,0,Math.PI*2);
      ctx.fill();
    }
    ctx.fillStyle = '#068b8b';
    ctx.beginPath(); ctx.arc(0,0,5,0,Math.PI*2);ctx.fill();
    ctx.restore();
  }
  const tex = new T.CanvasTexture(fabric);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return new T.MeshStandardMaterial({map:tex,roughness:.94});
}

function makeHead(root, chasing) {
  const head = group(root,[0,2.64,.155]);
  head.rotation.order = 'YXZ';
  head.rotation.y = Math.PI;
  head.rotation.x = -.038;
  form(head,[0,0,0],[
    [-.54,0,0,0,.06],[-.506,.24,.249,0,.05],[-.42,.395,.39,0,.048],
    [-.28,.49,.485,0,.033],[-.14,.505,.499,0,.02],[.09,.47,.49],
    [.27,.45,.46],[.40,.38,.384],[.48,.25,.28],[.54,0,0]
  ],skin);
  form(head,[0,0,0],[
    [-.292,0,0,0,-.358],[-.27,.237,.226,0,-.244],[-.203,.372,.297,0,-.224],
    [-.063,.463,.385,0,-.193],[.142,.518,.478,0,-.117],[.31,.507,.478,0,-.079],
    [.451,.442,.419,0,-.041],[.553,.321,.328,0,-.035],[.602,.203,.227],[.626,0,0]
  ],hair);

  oval(head,[0,.435,.075],[.494,.204,.459],hair);
  oval(head,[.073,.478,.329],[.388,.189,.265],0x623328,.28);
  oval(head,[-.17,.426,.357],[.242,.116,.181],hair,.19);
  for (const s of [-1,1]) {
    oval(head,[.394*s,.218,.057],[.115,.205,.249],hair);
    box(head,[.453*s,.062,.112],[.077,.248,.117],hair,.032).rotation.x = -.14;
    oval(head,[.481*s,-.022,-.05],[.112,.147,.135],skin);
    oval(head,[.556*s,-.03,-.041],[.046,.087,.076],blush);
    const eye = group(head,[s*.207,.034,.432]);
    eye.rotation.y = s*.46;
    oval(eye,[0,0,0],[.105,.121,.043],0xfffae8);
    oval(eye,[-.032,.004,.039],[.044,.067,.023],ink);
    oval(eye,[-.044,.029,.061],[.011,.014,.007],0xffffff);
    const frown = chasing ? .074 : 0;
    stroke(eye,[[-.096*s,.162-frown,-.019],[0,.18,-.002],[.09*s,.158+frown,-.017]],.034,hair);
    oval(head,[s*.314,-.136,.394],[.078,.039,.017],blush).rotation.y = .73*s;
    oval(head,[.126*s,-.228,.501],[.166,.071,.086],hair,-.29*s);
  }
  oval(head,[0,-.089,.539],[.17,.149,.174],0xff905c);
  if (chasing) {
    oval(head,[0,-.337,.452],[.135,.106,.054],ink).rotation.x=.45;
    oval(head,[0,-.376,.484],[.077,.039,.02],0xff7161).rotation.x=.45;
  } else stroke(head,[[-.09,-.329,.478],[0,-.337,.49],[.111,-.308,.471]],.015,ink);
  return head;
}

export function makeFries(rail) {
  const carton = group(rail,[-.50,0,0]);
  carton.rotation.y = .10;
  carton.scale.setScalar(1.1);
  const shadow = shade(rail,[-.5,.004,0],.825,.4,.59);
  const red = 0xe42f28;
  const pieces = [];
  // Open carton with a lower lip on the camera side.
  for(const side of [-1,1]) {
    box(carton,[side*.193,.195,0],[.026,.39,.266],red,.009).rotation.z = -.07*side;
    box(carton,[0,side>0?.167:.194,.125*side],[.407,side>0?.334:.39,.025],red,.011);
  }
  box(carton,[0,.015,0],[.373,.03,.25],red);
  for(let i=0;i<8;i++){
    const x = i%4 - 1.5, h = [.43,.49,.448,.402,.52,.46,.51,.485][i];
    const stick = box(carton,[x*.093,.158+h*.5,i<4?.058:-.044],[.078,h,.082],
      [0xffb000,0xffcc33,0xffb613][i%3],.011);
    stick.rotation.z = -.14*x + .045*Math.sin(i*21);
    stick.rotation.x = i<4?.16:-.15;
    pieces.push(stick);
  }
  // Stylised flying gull mark.
  stroke(carton,[[-.108,.196,.14],[-.038,.187,.14],[0,.147,.14],[.038,.187,.14],[.105,.196,.14]],.014,cream);

  return {carton,pieces,shadow};
}

export function makeVisitor(scene, { chasing = false } = {}) {
  const root = group(scene,[.90,0,0]);
  const hips = group(root,[0,.964,.839]);
  hips.rotation.y = Math.PI;
  form(hips,[0,0,0],[
    [-.306,0,0],[-.30,.41,.326],[-.24,.535,.402],
    [-.087,.569,.439],[.089,.538,.414],[.176,0,0]
  ],pants);
  for(const s of [-1,1]) {
    const leg = group(hips,[.268*s,0,0]);
    if (chasing) leg.rotation.x = s>0 ? -.77 : .91;
    leg.rotation.y = s*.18;
    link(leg,[0,0,0],[s*.044,-.391,-.088],.256,pants,.222);
    link(leg,[s*.039,-.341,-.078],[s*.045,-.4,-.091],.232,0x40517a,.23);
    link(leg,[s*.04,-.34,-.08],[s*.06,-.863,-.25+s*.065],.151,skin,.108);
    const foot = group(leg,[.063*s,-.964,-.191+s*.065]);
    box(foot,[0,.05,.036],[.32,.1,.594],0x482e2a,.05);
    oval(foot,[0,.13,.04],[.138,.086,.266],skin);
    box(foot,[0,.152,.14],[.305,.126,.145],cuff,.046);
    if (!chasing) shade(foot,[0,.006,.067],.76,.94,.48);
  }
  const torso = group(root,[0,.946,.838]);
  const upper = group(torso,[0,-.946,-.838]);
  const shirt = group(upper,[0,.946,.838]);
  shirt.rotation.order = 'YXZ';
  shirt.rotation.y = Math.PI;
  shirt.rotation.x = .371;
  form(shirt,[0,0,0],[
    [0,0,0],[.012,.547,.454],[.055,.60,.49],[.277,.654,.517,0,.013],
    [.53,.644,.497,0,.028],[.811,.605,.415],[1.021,.637,.369],
    [1.14,.562,.327],[1.211,.342,.268],[1.22,0,0]
  ],alohaPrint());
  link(upper,[0,1.98,.43],[0,2.35,.202],.282,skin,.238);
  link(upper,[0,2.016,.434],[0,2.135,.387],.369,cuff,.323);
  const head = makeHead(upper,chasing);
  const arms = [];
  const hands = [];
  // The hips and feet stay on the camera side. Both elbows bear weight on the cap.
  for (const side of [-1,1]) {
    const a = [.544*side,1.919,.414];
    const b = [.821*side,1.561,.088];
    const tip = a.map((v,i)=>v+(b[i]-v)*.592);
    const edge = a.map((v,i)=>v+(b[i]-v)*.676);
    const shoulder = oval(root,a,[.234,.238,.228],teal);
    const sleeve = link(root,a,edge,.235,teal,.202);
    const band = link(root,tip,edge,.214,cuff,.214);
    const arm = link(root,tip,b,.16,skin,.141);
    const elbow = oval(root,b,[.143,.144,.143],skin);
    const wrist = [.437*side,1.541,-.20];
    const forearm = link(root,b,wrist,.14,skin,.101);
    const joint = oval(root,wrist,[.105,.109,.105],skin);
    const hand = group(root,[.355*side,1.52,-.258]);
    hands.push(hand);
    hand.rotation.y = -.68*side;
    box(hand,[0,0,-.04],[.224,.129,.225],skin,.058);
    for(let i=0;i<4;i++) {
      const x = -.086+.057*i;
      stroke(hand,[[x,0,-.109],[x,-.023,-.193],[x,-.079,-.256+.018*Math.abs(i-1)]],.029,skin);
    }
    stroke(hand,[[-.074*side,0,-.03],[-.126*side,.014,-.078],[-.165*side,-.007,-.131]],.037,skin);
    const axis = new T.Vector3(0,1,0);
    function span(part, from, to) {
      const dir = to.clone().sub(from);
      part.position.lerpVectors(from,to,.5);
      part.scale.y = dir.length()/part.geometry.parameters.height;
      part.quaternion.setFromUnitVectors(axis,dir.normalize());
    }
    // Targets are in scene space. Blend from a relaxed pose into each reach.
    arms.push((target, weight, lift, grip = 0) => {
      const start = shoulder.position.set(...a).applyMatrix4(upper.matrix).applyMatrix4(torso.matrix);
      const end = joint.position.set(...wrist);
      if (target) end.lerp(target.clone().sub(root.position),weight);
      const mid = elbow.position.set(...b);
      const bend = start.clone().lerp(end,.49);
      bend.y += lift;
      bend.z += .19;
      mid.lerp(bend,weight);
      const hem = start.clone().lerp(mid,.676);
      const trim = start.clone().lerp(mid,.592);
      span(sleeve,start,hem);
      span(band,trim,hem);
      span(arm,trim,mid);
      span(forearm,mid,end);
      hand.position.copy(end).add(new T.Vector3(-side*.082,-.021,-.058));
      hand.rotation.y = -side*.68 + weight*side*1.93;
      hand.rotation.x = -weight*.65;
      if(grip) {
        hand.position.x -= .17*grip;
        hand.rotation.y += 2.8*grip;
        hand.rotation.x += .9*grip;
        hand.scale.setScalar(1+.38*grip);
      } else hand.scale.setScalar(1);
    });
  }
  upper.updateMatrix();
  return {root,head,torso,arms,hands};
}
