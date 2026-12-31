import * as T from '../../shared/vendor/three.module.min.js';

// Seeded grain keeps the two concealed cards indistinguishable.
let seed = 170;
const random = () => (seed = 16807 * seed % 2147483647) / 2147483647;
const noise = Float32Array.from({length: 65536}, () => random() - .5);
function grain(x,y) {
  const i = Math.floor(x), j = Math.floor(y);
  const a = x-i, b = y-j, k = i + j*257;
  return (1-b)*(noise[k&65535]*(1-a)+noise[k+1&65535]*a)
      + b*(noise[k+257&65535]*(1-a)+noise[k+258&65535]*a);
}
function paint(width,height,fn) {
  const canvas = document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  fn(canvas.getContext('2d'),width,height);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}

export function walnut() {
  return paint(2048,1024,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h), pixels=img.data;
    for(let y=0;y<h;y++) for(let x=0;x<w;x++) {
      const i=4*(x+y*w);
      const a=grain(x/330,y/115);
      const v=y+36*a+grain(x/70,y/36)*3;
      const rings=v/5+grain(x/260,v/32)*3;
      let n=1 + .28*a + .24*grain(x/480,v/21) + .16*grain(x/92,v/2)
        + .14*grain(x/23,v*1.5) + .15*(random()-.5)
        - .18*Math.pow(.5+.5*Math.sin(rings),9);
      const joint=(y+41)%198;
      if(joint<2) n*=joint===0?.36:.72;
      if(joint===2) n+=.16;
      n+=.09*Math.sin(Math.floor((y+41)/198)*42);
      pixels[i]=126*n; pixels[i+1]=76*n; pixels[i+2]=48*n; pixels[i+3]=255;
    }
    ctx.putImageData(img,0,0);
    for(let j=0;j<3300;j++) {
      const x=random()*w,y=random()*h;
      ctx.strokeStyle=j%3?'#421e112f':'#fff3b12f';
      ctx.lineWidth=random()*1.4;
      ctx.beginPath();ctx.moveTo(x,y);
      ctx.lineTo(x+random()*92,y+(random()-.5)*(j<3200?4:140));ctx.stroke();
    }
  });
}

function paintData(width,height,fn,srgb=false) {
  const canvas = document.createElement('canvas');
  canvas.width=width;
  canvas.height=height;
  fn(canvas.getContext('2d'),width,height);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=4;
  return tex;
}

export function fabric() {
  const map=paint(256,256,(c,w,h)=>{
    for(let y=0;y<h;y++) for(let x=0;x<w;x++){
      const a=184+62*random()+27*Math.sin((x+y)*Math.PI/3)+12*grain(x/4,y/30);
      c.fillStyle='rgb('+a+','+a+','+a+')';c.fillRect(x,y,1,1);
    }
  });
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.repeat.set(5,3);
  return map;
}

// Paired albedo, bump, and roughness maps for heavy 3x1 twill / duck canvas denim.
export function fabricMaps(repeatX=5,repeatY=3) {
  const size=512;
  const heightBuf=new Float32Array(size*size);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    // 3x1 diagonal twill ridge + warp/weft yarn slubbing + micro lint
    const diag=(x+y*1.5)%6;
    const twill=diag<3.6 ? Math.sin((diag/3.6)*Math.PI) : .18*Math.sin(((diag-3.6)/2.4)*Math.PI);
    const warp=.5+.5*Math.sin(x*Math.PI*.5);
    const weft=.5+.5*Math.sin(y*Math.PI*.5);
    const slub=grain(x/4.5,y/46)*.38 + grain(x/42,y/5.5)*.28;
    const wash=grain(x/64,y/64)*.22 + grain(x/18,y/18)*.12;
    const lint=(random()-.5)*.14;
    const h=.52 + .24*twill + .07*(warp*weft) + slub + wash + lint;
    heightBuf[y*size+x]=Math.max(0,Math.min(1,h));
  }
  const map=paintData(size,size,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h), d=img.data;
    for(let i=0;i<w*h;i++){
      const v=heightBuf[i];
      // Warm dusty canvas variation: slightly lighter on yarn crowns, darker in weave valleys
      const c=Math.round(168 + v*82);
      const p=i*4;
      d[p]=Math.min(255,c+4);
      d[p+1]=Math.min(255,c);
      d[p+2]=Math.max(0,c-7);
      d[p+3]=255;
    }
    ctx.putImageData(img,0,0);
  },true);
  const bumpMap=paintData(size,size,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h), d=img.data;
    for(let i=0;i<w*h;i++){
      const c=Math.round(heightBuf[i]*255);
      const p=i*4;
      d[p]=d[p+1]=d[p+2]=c; d[p+3]=255;
    }
    ctx.putImageData(img,0,0);
  },false);
  const roughnessMap=paintData(size,size,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h), d=img.data;
    for(let i=0;i<w*h;i++){
      // Valleys are rougher (~0.97), yarn crowns slightly smoother (~0.80)
      const r=Math.round((.97 - heightBuf[i]*.17)*255);
      const p=i*4;
      d[p]=d[p+1]=d[p+2]=r; d[p+3]=255;
    }
    ctx.putImageData(img,0,0);
  },false);
  for(const t of [map,bumpMap,roughnessMap]) t.repeat.set(repeatX,repeatY);
  return {map,bumpMap,roughnessMap};
}

// Paired maps for soft pebbled calfskin dress-glove leather.
export function leatherMaps(repeatX=3.2,repeatY=3.2) {
  const size=512;
  // Tileable jittered cell centers for organic leather pebbles
  const cells=32, cellSize=size/cells;
  const pts=new Float32Array(cells*cells*2);
  for(let cy=0;cy<cells;cy++) for(let cx=0;cx<cells;cx++) {
    const idx=(cy*cells+cx)*2;
    pts[idx]=(cx+.18+random()*.64)*cellSize;
    pts[idx+1]=(cy+.18+random()*.64)*cellSize;
  }
  const heightBuf=new Float32Array(size*size);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const gx=Math.floor(x/cellSize), gy=Math.floor(y/cellSize);
    let d1=1e9, d2=1e9;
    for(let oy=-1;oy<=1;oy++) for(let ox=-1;ox<=1;ox++) {
      const ncx=(gx+ox+cells)%cells, ncy=(gy+oy+cells)%cells;
      const idx=(ncy*cells+ncx)*2;
      let dx=pts[idx]-x, dy=pts[idx+1]-y;
      if(dx>size*.5) dx-=size; else if(dx<-size*.5) dx+=size;
      if(dy>size*.5) dy-=size; else if(dy<-size*.5) dy+=size;
      const dist=dx*dx+dy*dy;
      if(dist<d1){ d2=d1; d1=dist; }
      else if(dist<d2){ d2=dist; }
    }
    // Smooth rounded pebble dome with fine crease channels between pebbles
    const edge=Math.sqrt(d2)-Math.sqrt(d1);
    const pebble=Math.min(1,edge/(cellSize*.36));
    const dome=Math.pow(pebble,.55);
    const macro=grain(x/55,y/55)*.18 + grain(x/19,y/19)*.1;
    const micro=(random()-.5)*.06;
    heightBuf[y*size+x]=Math.max(0,Math.min(1,.22 + .68*dome + macro + micro));
  }
  const map=paintData(size,size,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h), d=img.data;
    for(let i=0;i<w*h;i++){
      const v=heightBuf[i];
      // Subtle tonal depth: darker in pebble pores, slightly warmer on crowns
      const c=Math.round(188 + v*62);
      const p=i*4;
      d[p]=Math.min(255,c+4);
      d[p+1]=Math.min(255,c-2);
      d[p+2]=Math.max(0,c-10);
      d[p+3]=255;
    }
    ctx.putImageData(img,0,0);
  },true);
  const bumpMap=paintData(size,size,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h), d=img.data;
    for(let i=0;i<w*h;i++){
      const c=Math.round(heightBuf[i]*255);
      const p=i*4;
      d[p]=d[p+1]=d[p+2]=c; d[p+3]=255;
    }
    ctx.putImageData(img,0,0);
  },false);
  const roughnessMap=paintData(size,size,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h), d=img.data;
    for(let i=0;i<w*h;i++){
      // Pebble crowns catch soft specular (~0.42), pores stay matte (~0.76)
      const r=Math.round((.78 - heightBuf[i]*.36)*255);
      const p=i*4;
      d[p]=d[p+1]=d[p+2]=r; d[p+3]=255;
    }
    ctx.putImageData(img,0,0);
  },false);
  for(const t of [map,bumpMap,roughnessMap]) t.repeat.set(repeatX,repeatY);
  return {map,bumpMap,roughnessMap};
}

// Ribbed knit texture for the dark crew-neck inner shirt.
export function knitMaps(repeatX=10,repeatY=6) {
  const size=256;
  const heightBuf=new Float32Array(size*size);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const rib=.5+.5*Math.cos(x*Math.PI*2/8);
    const loop=.5+.5*Math.sin(y*Math.PI*2/5 + (x%8<4?.6:-.6));
    const fuzz=(random()-.5)*.14 + grain(x/20,y/20)*.12;
    heightBuf[y*size+x]=Math.max(0,Math.min(1,.28 + .48*rib + .18*loop + fuzz));
  }
  const bumpMap=paintData(size,size,(ctx,w,h)=>{
    const img=ctx.createImageData(w,h), d=img.data;
    for(let i=0;i<w*h;i++){
      const c=Math.round(heightBuf[i]*255);
      const p=i*4;
      d[p]=d[p+1]=d[p+2]=c; d[p+3]=255;
    }
    ctx.putImageData(img,0,0);
  },false);
  bumpMap.repeat.set(repeatX,repeatY);
  return {bumpMap};
}

function border(c,inset,color,width) {
  c.strokeStyle=color;c.lineWidth=width;
  c.beginPath();c.roundRect(inset,inset,600-inset*2,880-inset*2,29);c.stroke();
}
function line(c,x1,y1,x2,y2) {
  c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
}

function engraving(c) {
  const gold='#f1c881', shadow='#421f10';
  c.fillStyle='#774023';
  c.beginPath();c.roundRect(15,15,570,850,34);c.fill();
  border(c,24,gold,3);border(c,34,gold,1.5);border(c,49,gold,5);
  border(c,58,gold,1.6);
  c.save();c.translate(300,440);
  c.strokeStyle='#d99051';c.lineWidth=1.2;
  for(let i=-590;i<=590;i+=18) {
    const x=Math.max(-240,i-375),y=Math.min(240,i+375);
    line(c,x,i-x,y,i-y);line(c,x,x-i,y,y-i);
  }
  c.fillStyle=gold;
  for(let i=-12;i<=12;i++)for(let j=-19;j<=19;j++) c.fillRect(i*18-1.5,j*18-1.5,3,3);
  for(let i=0;i<2;i++){
    c.rotate(Math.PI);c.fillStyle=shadow;c.strokeStyle=gold;c.lineWidth=3;
    const corner=new Path2D('M-232 -365H232V-245Q185 -340 111 -296L0 -209L-111 -296Q-185 -340 -232 -245Z');
    c.fill(corner);c.stroke(corner);
    c.fillStyle=gold;
    c.beginPath();c.moveTo(0,-330);c.lineTo(25,-302);c.lineTo(0,-270);c.lineTo(-25,-302);c.fill();
    for(const s of [-1,1]){
      c.save();c.scale(s,1);c.lineWidth=2;
      for(let j=0;j<7;j++){
        c.beginPath();c.moveTo(0,-222-j*5);
        c.bezierCurveTo(97,-300-j*12,128,-333,205,-345+j*4);c.stroke();
      }
      c.translate(188,-330);
      for(let j=0;j<16;j++){
        c.rotate(Math.PI/8);c.beginPath();c.ellipse(15,0,14,4,0,0,7);c.stroke();
      }
      c.restore();
    }
  }
  c.fillStyle=shadow;
  c.beginPath();c.ellipse(0,0,208,215,0,0,7);c.fill();
  c.strokeStyle=gold;
  for(const r of [208,201,165,154,145,113]) {
    c.beginPath();c.arc(0,0,r,0,7);c.lineWidth=r===154?6:2;c.stroke();
  }
  c.save();
  for(let j=0;j<96;j++) {
    c.rotate(Math.PI/48);c.lineWidth=2.2;
    c.beginPath();c.ellipse(182,0,18,7,0,0,7);c.stroke();
    line(c,115,0,j%2?137:145,0);
    if(j%4===0)line(c,209,0,229,0);
  }
  c.restore();
  const eye=new Path2D('M-103 0Q0 -101 103 0Q0 101 -103 0Z');
  c.fillStyle=gold;c.fill(eye);
  for (const [r,color] of [[48,shadow],[37,gold],[28,shadow]]) {
    c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,7);c.fill();
  }
  c.fillStyle=gold;c.beginPath();c.arc(-12,-13,8,0,7);c.fill();
  for(let i=-5;i<=5;i++) for(const s of [-1,1]) {
    const a=i*.21;line(c,Math.sin(a)*58,Math.cos(a)*s*58,Math.sin(a)*95,Math.cos(a)*s*(i%2?82:100));
  }
  c.restore();
}

function drawCoverImage(c, img, x, y, w, h) {
  const iw = img.naturalWidth || img.width || 1;
  const ih = img.naturalHeight || img.height || 1;
  const scale = Math.max(w / iw, h / ih);
  const sw = w / scale, sh = h / scale;
  const sx = (iw - sw) * .5, sy = (ih - sh) * .5;
  c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function face(c, id, baseImg = null, userImg = null) {
  const ink = id === 'joker' ? '#291e17' : '#8e1d0e';
  if (id === 'joker' && (baseImg || userImg)) {
    if (baseImg) {
      // Draw the vintage Evil Avocado Joker artwork onto the parchment face
      c.save();
      c.beginPath();
      c.roundRect(22, 22, 556, 836, 24);
      c.clip();
      drawCoverImage(c, baseImg, 44, 62, 512, 756);
      c.restore();

      if (userImg) {
        // Composite the user's uploaded photo strictly inside the avocado pit oval
        const cx = 300, cy = 448, rx = 84, ry = 111;
        c.save();
        c.beginPath();
        c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        c.clip();
        drawCoverImage(c, userImg, cx - rx, cy - ry, rx * 2, ry * 2);
        // Subtle warm vintage tint + pit-cavity inner shadow for seamless integration
        c.fillStyle = 'rgba(223, 182, 129, 0.10)';
        c.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
        const vig = c.createRadialGradient(cx, cy, rx * 0.55, cx, cy, ry * 1.04);
        vig.addColorStop(0, 'rgba(34, 20, 10, 0)');
        vig.addColorStop(0.76, 'rgba(34, 20, 10, 0.12)');
        vig.addColorStop(1, 'rgba(34, 20, 10, 0.44)');
        c.fillStyle = vig;
        c.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
        c.restore();

        // Crisp espresso ink rim matching the woodblock outline around the pit
        c.strokeStyle = '#291e17';
        c.lineWidth = 4.5;
        c.beginPath();
        c.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        c.stroke();
      }
    } else if (userImg) {
      // Fallback framed portrait window if user uploads before base art finishes loading
      const fx = 114, fy = 122, fw = 372, fh = 636, fr = 26;
      c.save();
      c.beginPath();
      c.roundRect(fx, fy, fw, fh, fr);
      c.clip();
      drawCoverImage(c, userImg, fx, fy, fw, fh);
      c.fillStyle = 'rgba(223, 182, 129, 0.14)';
      c.fillRect(fx, fy, fw, fh);
      c.restore();
      c.strokeStyle = '#6e391d';
      c.lineWidth = 4;
      c.beginPath();
      c.roundRect(fx, fy, fw, fh, fr);
      c.stroke();
    }
  } else if (id !== 'joker' && baseImg) {
    // Pure Wholesome Avocado card (no A, no suit corner pips)
    c.save();
    c.beginPath();
    c.roundRect(22, 22, 556, 836, 24);
    c.clip();
    drawCoverImage(c, baseImg, 36, 56, 528, 768);
    c.restore();
  }
  border(c, 16, '#6e391d', 3);
  border(c, 24, '#9f6b3d', 1);
  c.fillStyle = ink;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  const suit = new Path2D(id === 'heart'
    ? 'M0 115C-22 76 -145 -4 -113 -79Q-73 -152 0 -69Q73 -152 113 -79C145 -4 22 76 0 115'
    : 'M0 -130L92 0L0 130L-92 0Z');
  if (id === 'joker') {
    for (let i = 0; i < 2; i++) {
      c.save();
      if (i) { c.translate(600, 880); c.rotate(Math.PI); }
      c.font = 'bold 58px Georgia,serif';
      Array.from('JOKER').forEach((v, j) => c.fillText(v, 68, 78 + 58 * j));
      c.restore();
    }
  }
  if ((id === 'joker' && (baseImg || userImg)) || (id !== 'joker' && baseImg)) return;
  c.translate(300, 440);
  if (id === 'joker') {
    c.fill(new Path2D('M-89 71L-103 31Q-179 -162 0 -169Q179 -162 103 31L89 71L53 85L44 142H-44L-53 85Z'));
    c.fillStyle = '#d7ae77';
    for (const s of [-1, 1]) {
      c.beginPath(); c.ellipse(52 * s, -10, 37, 30, -s * .35, 0, 7); c.fill();
      c.beginPath(); c.ellipse(10 * s, 40, 9, 20, s * .31, 0, 7); c.fill();
    }
    c.fillRect(-57, 97, 114, 5);
    for (let i = -3; i <= 3; i++) c.fillRect(i * 14, 85, 3, 60);
  } else {
    c.fill(suit);
    c.scale(1.055, 1.055);
    c.strokeStyle = ink;
    c.lineWidth = 2;
    c.stroke(suit);
  }
}

export function print(id, baseImg = null, userImg = null) {
  return paint(600, 880, (c, w, h) => {
    c.fillStyle = '#dfb681';
    c.fillRect(0, 0, w, h);
    c.save();
    if (id === 'back') engraving(c);
    else face(c, id, baseImg, userImg);
    c.restore();
    const img = c.getImageData(0, 0, w, h), data = img.data;
    const grainStrength = userImg ? .55 : 1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = 4 * (y * w + x), edge = Math.min(x, w - x, y, h - y);
      const n = 1 + grainStrength * (-.02 + grain(x / 78, y / 76) * .12 + grain(x / 15, y / 15) * .1 + (random() - .5) * .20)
        - .31 * Math.exp(-edge / 8);
      for (let j = 0; j < 3; j++) data[i + j] = Math.max(0, Math.min(255, data[i + j] * n));
    }
    c.putImageData(img, 0, 0);
  });
}
