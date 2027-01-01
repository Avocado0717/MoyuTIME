import * as T from '../../shared/vendor/three.module.min.js';
import { group, box, oval, shade, link, mesh, stroke } from './model.mjs';


export function makeCoast(scene, { clouds = true } = {}) {
  const coast = group(scene);
  const sky = mesh(coast, new T.SphereGeometry(90,48,28), new T.ShaderMaterial({
    side: T.BackSide,
    vertexShader: `
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec3 dir;
      void main(){
        float h=smoothstep(-.047,.212,normalize(dir).y);
        gl_FragColor=vec4(mix(vec3(.79,.966,1.),vec3(.213,.624,.989),h),1.);
        #include <colorspace_fragment>
      }`
  }),[0,0,0]);
  sky.castShadow = sky.receiveShadow = false;
  // Wide beach beyond the promenade. Keep the distant wavelets away from the silhouettes.
  const beach = mesh(coast, new T.PlaneGeometry(160,90), new T.ShaderMaterial({
    vertexShader: `
      varying vec2 p;
      void main(){
        p=position.xy;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      void main(){
        float x=p.x, z=p.y+38.;
        float d=z-16.4+.21*sin(x*1.27)+.48*sin(x*.63)+.06*sin(x*4.1);
        vec3 sand=mix(vec3(1.,.754,.434),vec3(1.,.91,.68),smoothstep(0.,7.,z));
        sand=mix(sand,vec3(.97,.755,.461),smoothstep(-.62,-.53,d));
        vec3 water=mix(vec3(.20,.867,.776),vec3(.029,.486,.785),smoothstep(0.,14.,d));
        water=mix(water,vec3(.353,.754,.94),smoothstep(21.,65.,d));
        float wave=sin(d*4.3+.8*sin(x)+.43*sin(x*2.9));
        water=mix(water,vec3(.86,1.,.97),.47*smoothstep(.88,.96,wave)*(1.-smoothstep(.1,4.,d)));
        vec3 c=mix(sand,water,smoothstep(-.05,.03,d));
        c=mix(c,vec3(1.),1.-smoothstep(.09,.19,abs(d)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }),[0,-.032,-38]);
  beach.rotation.x = -Math.PI/2;
  beach.castShadow = beach.receiveShadow = false;
  for(let i=1;i<=96;i++) {
    const d = 18+Math.abs(Math.sin(i*5.765))*28;
    const x = Math.cos(i*32.76)*.52*(d+8);
    const o = oval(coast,[x,0,-d],[.08+.27*Math.abs(Math.sin(48*i)),.009,.046],0xf3fffb);
    o.castShadow=o.receiveShadow=false;
  }
  if (!clouds) return;
  const porcelain = new T.MeshStandardMaterial({
    color:0xaddbf1, emissive:0xd9e4e9, roughness:1
  });
  for(const [x,y,z,s] of [[-8.34,4.39,-25,.76],[10.81,4.37,-29,.69]]) {
    const cloud = group(coast,[x,y,z]);
    cloud.scale.setScalar(s);
    for(const [a,b,w,h] of [[0,0,3,.26],[-1,.28,1.1,.54],[.12,.51,1.03,.88],[1.09,.18,.81,.45]]) {
      const puff=oval(cloud,[a,b,0],[w,h,.65],porcelain);
      puff.castShadow = puff.receiveShadow = false;
    }
  }
}

export function makeRail(scene) {
  const rail = group(scene,[0,1.42,0]);
  const paint=0x215366, wood=0xcf7a3d;
  box(rail,[0,-.091,0],[36,.182,.435],wood,.042);
  box(rail,[0,-.206,0],[36,.083,.23],paint,.015);

  for(let i=-6;i<=6;i++) {
    const x = 5.27*i-2.61;
    box(rail,[x,-.816,0],[.137,1.252,.144],paint);
    box(rail,[x,-.283,0],[.199,.155,.184],paint);
    box(rail,[x,-1.378,0],[.211,.089,.224],paint);
    link(rail,[x,-.298,.082],[x,-.298,.1],.026,0xe1aa61);
    shade(rail,[x,-1.416,0],.61,.53);
  }
  const deck = group(scene);
  for(let i=-5;i<=16;i++)
    box(deck,[0,-.064,.525*i],[38,.128,.524],[0xe7b680,0xedbd89,0xefc38e][(i+6)%3],.008);
  shade(rail, [.085,.003,0],.48,.34,.4);
  shade(rail, [1.715,.003,.035],.71,.35,.38);
  return rail;
}

export function makeBag(scene) {
  const bag = group(scene,[1.88,0,.85]);
  bag.rotation.y = -.22;
  shade(bag,[0,.003,0],1.25,.77,.45);
  for(const s of [-1,1]) {
    box(bag,[0,.362,.176*s],[.582,.724,.023],0xc48439,.006);
    box(bag,[s*.28,.362,0],[.021,.722,.346],0xa4652d,.005);
    stroke(bag,[[-.131,.666,.162*s],[-.104,.92,.16*s],[.095,.92,.16*s],[.131,.666,.162*s]],.017,0x8e5129);
  }
  box(bag,[0,.556,0],[.53,.045,.325],0x834320);
  box(bag,[0,.075,.19],[.58,.143,.009],0xdf231b,.003);
  const arches = new T.Shape();
  arches.moveTo(-.203,.232);
  arches.bezierCurveTo(-.198,.623,-.06,.73,0,.453);
  arches.bezierCurveTo(.06,.73,.198,.623,.203,.232);
  arches.lineTo(.145,.232);
  arches.bezierCurveTo(.14,.645,.034,.72,.024,.25);
  arches.lineTo(-.024,.25);
  arches.bezierCurveTo(-.034,.72,-.14,.645,-.145,.232);
  arches.closePath();
  mesh(bag,new T.ShapeGeometry(arches,32),new T.MeshBasicMaterial({color:0xffc410}),[0,0,.191]);
  return bag;
}
