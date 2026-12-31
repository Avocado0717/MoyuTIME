import { createStage } from '../../shared/3d/stage.js';
import { buildFigure,mesh } from './figure.mjs';
import { walnut,print } from './materials.mjs';

export function createTable(container) {
  const stage=createStage(container,{
    cameraPos:[0,4.62,9.2],lookAt:[0,0.74,0],fov:34,
    bg:0x100d0a,shadows:true,maxDpr:1.65,far:44,
  });
  const {THREE:T,scene,lights,camera,renderer}=stage;
  const V=T.Vector3;
  lights.sun.castShadow=false;
  lights.sun.color.setHex(0xffd7b2);
  lights.sun.position.set(-3,4,4);
  lights.sun.intensity=.31;
  lights.hemi.intensity=.23;
  lights.rim.intensity=.84;
  lights.rim.color.setHex(0x9fb4c8);
  renderer.toneMappingExposure=1.16;
  const lamp=new T.SpotLight(0xffe2bf,182,17,.545,.9,2);
  lamp.position.set(-2.65,7.4,3.65);
  lamp.target.position.set(0,.35,.62);
  lamp.castShadow=true;
  lamp.shadow.mapSize.set(1536,1536);
  lamp.shadow.camera.near=2;
  lamp.shadow.bias=-.00025;
  lamp.shadow.normalBias=.006;
  scene.add(lamp,lamp.target);
  const fill=new T.PointLight(0xffedd6,3.4,8,2);
  fill.position.set(-2.7,3.4,-1.35);
  scene.add(fill);
  // Backscatter from a narrow shaft of light, clipped against the scene depth.
  const air = new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{ bulb:{value:lamp.position},axis:{value:lamp.target.position.clone().sub(lamp.position).normalize()},
      clock:{value:0} },
    vertexShader:`
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      varying vec3 world;
      uniform vec3 bulb,axis;
      uniform float clock;
      void main(){
        vec3 ray=world-bulb;
        float x=length(cross(axis,ray))/max(dot(ray,axis),.01);
        float a=1.-smoothstep(.04,.49,x);
        float b=1.-smoothstep(.13,.17,x+.02*sin(world.y+clock*.15));
        gl_FragColor=vec4(.91,.75,.56,(a*.028+b*.011)*smoothstep(0.,5.,world.y));
      }`
  });
  const slice=new T.PlaneGeometry(18,10);
  for(let i=0;i<8;i++){
    const layer=new T.Mesh(slice,air);
    layer.position.set(0,4,2.84-i*.67);scene.add(layer);
  }
  const dust=new T.BufferGeometry();
  const specks=[];
  for(let i=0;i<270;i++) specks.push(Math.random()*5-3.5,Math.random()*5,Math.random()*3-1.5);
  dust.setAttribute('position',new T.Float32BufferAttribute(specks,3));
  const particles=new T.Points(dust,new T.PointsMaterial({size:.012,color:0xe5c78a,transparent:true,opacity:.29,depthWrite:false}));
  scene.add(particles);
  const wood=walnut();
  const radius=4.22,center=1.03;
  const desk=mesh(scene,new T.CylinderGeometry(radius,radius-.035,.285,144),
    new T.MeshStandardMaterial({map:wood,roughness:.56,bumpMap:wood,bumpScale:.016}),0,-.1425,center);
  desk.castShadow=false;
  const rim=new T.MeshStandardMaterial({color:0x64391e,roughness:.42});
  const brass=new T.MeshStandardMaterial({color:0xe6b781,roughness:.45,metalness:.56});
  for(const [r,tube,mat,y] of [[radius,.115,rim,-.044],[radius-.165,.013,brass,0],[radius-.212,.006,brass,0],[radius-.055,.075,rim,-.23]]){
    const ring=mesh(scene,new T.TorusGeometry(r,tube,12,172),mat,0,y,center);
    ring.rotation.x=Math.PI/2;
  }
  const grips={cpu:new T.Group(),player:new T.Group()};
  grips.cpu.position.set(0,1.48,0);
  grips.player.position.set(.06,.34,3.34);
  scene.add(grips.cpu,grips.player);
  buildFigure(scene,grips);

  const back=print('back');
  const offset=new T.Vector3(0,.596,0);
  const w=1.224,h=1.795,r=.074;
  const outline=new T.Shape();
  outline.moveTo(r,0);
  outline.lineTo(w-r,0);outline.quadraticCurveTo(w,0,w,r);
  outline.lineTo(w,h-r);outline.quadraticCurveTo(w,h,w-r,h);
  outline.lineTo(r,h);outline.quadraticCurveTo(0,h,0,h-r);
  outline.lineTo(0,r);outline.quadraticCurveTo(0,0,r,0);
  const stock=new T.ExtrudeGeometry(outline,{depth:.009,bevelSegments:2,bevelThickness:.004,bevelSize:.004});
  stock.translate(-w/2,-h/2,-.0045);
  const face=new T.ShapeGeometry(outline);
  const uv=face.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/w,uv.getY(i)/h);
  face.translate(-w/2,-h/2,0);
  const edge=new T.MeshStandardMaterial({color:0xd0a672,roughness:.93});
  function make(id) {
    const root=new T.Group(),paper=new T.Group();
    root.add(paper);
    scene.add(root);
    mesh(paper,stock,edge);
    const foil=new T.MeshStandardMaterial({map:back,roughness:.59,bumpMap:back,bumpScale:.002});
    const ink=new T.MeshStandardMaterial({map:print(id),roughness:.85});
    mesh(paper,face,foil,0,0,.0095).castShadow=false;
    mesh(paper,face,ink,0,0,-.0095).rotation.y=Math.PI;
    paper.userData.id=id;
    return {root,paper,foil,ink};
  }
  const all={heart:make('heart'),diamond:make('diamond'),joker:make('joker')};

  // Load default Evil Avocado Joker art & Wholesome Avocado Ace art,
  // and allow live swapping of the Joker's avocado-pit head with a user photo.
  let defaultJokerImg = null;
  let userJokerImg = null;
  function applyCardTexture(id, baseImg, userImg = null) {
    const prev = all[id].ink.map;
    all[id].ink.map = print(id, baseImg, userImg);
    all[id].ink.needsUpdate = true;
    if (prev) prev.dispose();
  }
  const defaultArt = new Image();
  defaultArt.decoding = 'async';
  defaultArt.onload = () => {
    defaultJokerImg = defaultArt;
    applyCardTexture('joker', defaultJokerImg, userJokerImg);
  };
  defaultArt.src = new URL('./joker-art.webp?v=avocado2', import.meta.url).href;

  const aceArt = new Image();
  aceArt.decoding = 'async';
  aceArt.onload = () => {
    applyCardTexture('heart', aceArt);
    applyCardTexture('diamond', aceArt);
  };
  aceArt.src = new URL('./ace-art.webp?v=avocado2', import.meta.url).href;

  function setJokerImage(img) {
    userJokerImg = img || null;
    applyCardTexture('joker', defaultJokerImg, userJokerImg);
  }
  let hover=null,paused=false,clock=0;
  const motions=new Map();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function pose(who,side=0,show=who==='player',layer=side) {
    const opponent=who==='cpu';
    const angle=side*(opponent ? -.426 : -.25)+(opponent ? -.04 : .075*(1-Math.abs(side)));
    const rotation=new T.Quaternion().setFromEuler(new T.Euler(opponent?-.24:-.53,0,angle));
    const pos=grips[who].position.clone().add(new V(side*(opponent ? .18 : .112),0,layer*.024));
    pos.add(offset.clone().applyQuaternion(rotation));
    if(show) rotation.multiply(new T.Quaternion().setFromAxisAngle(new V(0,1,0),Math.PI));
    return {pos,rotation,who};
  }
  function reveal(side=0) {
    return {pos:new V(side*.568,1.72,1.9+side*.06),
      rotation:new T.Quaternion().setFromEuler(new T.Euler(-.43,Math.PI,.12*side))};
  }
  // Share the same wrist motion with every card held by that hand.
  const wrists = {};
  for (const [name,grip] of Object.entries(grips)) {
    const pivot = new T.Group();
    pivot.position.copy(grip.position);
    pivot.position.x += name === 'cpu' ? -2.64 : 1.68;
    scene.add(pivot);
    pivot.attach(grip);
    wrists[name] = pivot;
  }
  function hold(root,end) {
    if (end.who) wrists[end.who].add(root);
    root.position.copy(end.pos);
    root.quaternion.copy(end.rotation);
  }
  function move(id,end,duration,arc=0) {
    const {root}=all[id];
    scene.attach(root);
    if(!duration) {
      hold(root,end);
      return;
    }
    const start=root.position.clone(),q=root.quaternion.clone();
    const since=clock;
    const target=new V(),rotation=new T.Quaternion();
    const pivot=wrists[end.who];
    return new Promise((resolve,reject)=>{
      motions.set(id,{reject,step(){
        const t=Math.min(1,(clock-since)/(reduced.matches ? .05 : duration));
        const ease=t*t*(3-2*t);
        target.copy(end.pos);
        rotation.copy(end.rotation);
        if (pivot) {
          target.applyQuaternion(pivot.quaternion).add(pivot.position);
          rotation.premultiply(pivot.quaternion);
        }
        root.position.lerpVectors(start,target,ease);
        root.position.y+=arc*Math.sin(Math.PI*ease);
        root.quaternion.slerpQuaternions(q,rotation,ease);
        if(t>=1){hold(root,end);motions.delete(id);resolve();}
      }});
    });
  }
  function wait(seconds) {
    const until=clock+seconds;
    return new Promise((resolve,reject)=>motions.set('wait',{reject,step(){
      if(clock>=until){motions.delete('wait');resolve();}
    }}));
  }
  function reset(state) {
    for(const entry of motions.values())entry.reject(new DOMException('Restart','AbortError'));
    motions.clear();
    paused=false;
    highlight(null);
    for (const pivot of Object.values(wrists)) pivot.rotation.set(0,0,0);
    for(const who of ['cpu','player']) state[who].forEach((id,i)=>{
      move(id,pose(who,state[who].length===1?0:i?1:-1));
    });
  }
  function pick(event,hand) {
    const rect=stage.canvas.getBoundingClientRect();
    const hits=stage.raycast(2*(event.clientX-rect.left)/rect.width-1,
      1-2*(event.clientY-rect.top)/rect.height,hand.map(id=>all[id].paper));
    return hits[0]?.object.parent.userData.id ?? null;
  }
  function highlight(id) {
    hover=id;
    stage.canvas.style.cursor=id?'pointer':'default';
  }
  stage.onUpdate(dt=>{
    const fov=Math.max(34,2*Math.atan(.173/camera.aspect)*180/Math.PI);
    if(camera.fov!==fov) {camera.fov=fov;camera.updateProjectionMatrix();}
    if(paused)return;
    clock+=dt;
    if (!reduced.matches) {
      particles.position.set(.16*Math.sin(clock*.29),.24*Math.cos(clock*.18),0);
      air.uniforms.clock.value=clock;
      const flick=motions.size && !motions.has('wait') ? 1 : 0;
      const motion=dt*6;
      wrists.cpu.rotation.z=T.MathUtils.lerp(wrists.cpu.rotation.z, .006*Math.sin(clock*1.6)+.046*flick, motion);
      wrists.cpu.rotation.y=T.MathUtils.lerp(wrists.cpu.rotation.y, -.084*flick, motion);
      wrists.player.rotation.z=T.MathUtils.lerp(wrists.player.rotation.z, .009*Math.sin(clock*1.36)-.027*flick, motion);
    }
    for(const entry of motions.values())entry.step();
    for(const [id,{paper,foil}] of Object.entries(all)) {
      const u=id===hover?1:0;
      paper.position.y=T.MathUtils.damp(paper.position.y,u*.105,19,dt);
      foil.emissive.setRGB(u*.084,u*.048,u*.017);
    }
  });
  return {move,pose,reveal,pick,highlight,reset,wait,setJokerImage,pause:value=>{paused=value;}};
}
