import { group, oval, link, shade, stroke, form } from './model.mjs';

const feather = 0xfffdf4, ink = 0x202636, orange = 0xff9014;
export function makeGull(rail) {
  const gull = group(rail, [-1.90, 0, 0]);
  gull.scale.setScalar(.9);
  const feet = group(gull);
  const shadow = shade(feet, [0,.004,0], 1.18, .34, .43);
  for (const x of [-.16,.16]) {
    const foot = group(feet, [x, 0, x * .37]);
    link(foot, [0,.054,0], [.03,.36,0], .036, orange, .044);
    oval(foot,[.03,.048,0],[.13,.044,.085],orange);
    for(const z of [-1,0,1]) {
      oval(foot,[.10,.043,z*.053],[.103,.038,.037],orange,-.09).rotation.y = -.23*z;
    }
    shade(foot,[.05,.006,0], .46,.26,.55);
  }

  const wings = [];
  const bird = group(gull, [0,.54,0]);
  const belly = oval(bird, [0,0,0], [.60,.395,.37], feather,.14);
  for (const side of [-1,1]) {
    const wing = group(bird,[0,.055,side*.258]);
    wings.push(wing);
    wing.rotation.z = -.19;
    for (let i=0;i<3;i++) {
      oval(wing,[-.57+i*.063,.025-i*.063,side*(.024+i*.016)],[.29,.077,.06],ink,.05+i*.07);
      oval(wing,[-.41+i*.085,.046-i*.066,side*(.05+i*.018)],[.25,.094,.073],0x9dacc2,.07+i*.09);
    }
    oval(wing,[-.105,.008,.038*side],[.433,.244,.122],0xb8c6d5,.03);
    for(let i=0;i<3;i++)
      oval(wing,[-.34+.097*i,.065-i*.043,.121*side],[.108,.059,.037],0xc8d6e1,.25);
  }
  const neck = oval(bird,[.247,.212,0],[.30,.365,.294],feather,-.30);
  const head = group(bird,[.31,.465,0]);
  head.rotation.y = -.09;
  head.rotation.z = -.21;
  oval(head,[0,0,0],[.349,.325,.313],feather);
  for (let i=0;i<2;i++) oval(head,[-.15-i*.064,.29-i*.048,0],[.144,.036,.042],feather,-.43+i*.19);
  const eyes = [];
  for (const s of [-1,1]) {
    const eye = group(head,[.129,.064,.277*s]);
    eyes.push(eye);
    eye.rotation.y = s*.36;
    oval(eye,[0,0,0],[.073,.087,.032],0xf4ac27);
    oval(eye,[.011,0,.017*s],[.060,.073,.03],ink);
    oval(eye,[.022,.024,.045*s],[.015,.018,.007],0xffffff);
    stroke(eye,[[-.070,.134,-.048*s],[-.018,.126,-.022*s],[.05,.102,-.025*s]],.017,ink);
  }

  const bill = group(head,[.255,-.048,0]);
  // Run the sections along the length of the bill.
  bill.rotation.z = -Math.PI/2;
  form(bill,[0,0,0],[
    [-.04,.079,.12], [.05,.086,.119,-.012], [.24,.063,.078,-.022],
    [.32,.063,.064,-.014], [.363,.051,.051,.014], [.387,0,0,.073]
  ],0xffb40e);
  oval(bill,[.059,.134,0],[.033,.19,.082],0x9f4913);
  oval(bill,[.087,.127,0],[.044,.181,.081],orange);
  oval(bill,[.082,.262,.045],[.034,.039,.021],0xf34913);
  oval(bill,[-.048,.076,.102],[.015,.034,.011],0x934614);
  // Grow away from the carton. The feet follow the center of mass along the rail.
  function setFullness(growth, gulp, peck) {
    const settle = growth / (.13 + growth);
    const puff = .067 * gulp;
    const back = .19*settle - growth;
    const rise = growth*(.94-.15*peck);
    const depth = .37 + .76*growth + puff;
    feet.position.x = back*.89;
    belly.scale.set(.60+growth+puff, .395+rise, depth);
    belly.position.set(back - .095*settle*peck, rise-.066*settle, 0);
    belly.rotation.z = .14*(1-settle);
    shadow.scale.x = 1+1.55*growth;

    // The head rides up on the rounded chest, then reaches down to a fixed bite point.
    head.position.y = .465 + 1.19*growth*(1-peck) + .034*settle*peck;
    head.position.z = (.53-.39*peck)*growth;
    neck.position.lerpVectors(belly.position,head.position,.67);
    neck.scale.set(.30+.12*growth, .365+.19*growth, .294+.1*growth);
    for (const [i,wing] of wings.entries()) {
      wing.position.set(back,.055+rise,(i?1:-1)*(depth-.112));
      wing.scale.setScalar(1+.14*growth);
    }
  }
  return {gull, bird, head, wings, shadow, feet, eyes, setFullness};
}
