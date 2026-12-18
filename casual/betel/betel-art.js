export const maxChews = 10;
export const spriteWidth = 400;
export const spriteHeight = 250;

const palettes = [
  { skin: [89, 43, 24], rim: [181, 119, 65], core: [47, 27, 17] },
  { skin: [78, 40, 25], rim: [168, 112, 67], core: [43, 26, 19] },
  { skin: [102, 52, 28], rim: [192, 130, 75], core: [53, 30, 19] },
];
const biteLocations = [
  [.66, .78], [.79, -.68], [.27, .92], [-.23, -.81], [-.64, .72],
  [.44, -.91], [-.7, -.61], [.0, .92], [-.3, .55], [.32, -.52],
];

function clamp(value) {
  return Math.max(0, Math.min(1, value));
}

function smooth(low, high, value) {
  const fraction = clamp((value - low) / (high - low));
  return fraction * fraction * (3 - 2 * fraction);
}

function randomFrom(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function distance(x, y, centerX, centerY, radiusX, radiusY) {
  return ((x - centerX) / radiusX) ** 2 + ((y - centerY) / radiusY) ** 2;
}

export function createNut(seed = Math.floor(Math.random() * 2 ** 32)) {
  const random = randomFrom(seed);
  return {
    seed,
    angle: -.56 + random() * .17,
    length: .95 + random() * .1,
    palette: palettes[Math.floor(random() * palettes.length)],
    bites: 0,
    image: document.createElement("canvas"),
  };
}

function surface(nut) {
  const wear = nut.bites / maxChews;
  const phase = (nut.seed % 1000) * .069;
  const length = (154 - 55 * wear) * nut.length;
  const halfWidth = 55 - 12 * wear;
  const bruises = biteLocations.slice(0, nut.bites);

  function width(u) {
    const taper = Math.max(.003, 1 - u * u);
    return halfWidth * taper ** (.58 - wear * .24)
      * (1 + .085 * Math.sin(u * 7 + phase) + (.032 + .045 * wear) * Math.sin(u * 18 - phase));
  }

  function profile(x, y) {
    const u = x / length;
    const bend = 7 * Math.sin(u * 2.7 + .5) - 4 + wear * 4 * Math.sin(u * 5);
    const v = (y - bend) / width(u);
    const ripple = Math.sin(v * 9 + u * 6 + phase);
    const margin = 1 - Math.abs(v) + .022 * ripple + .017 * Math.sin(u * 68 + v * 8);
    return { u, v, ripple, margin };
  }

  function biteDamage(u, v) {
    let damaged = 0;
    bruises.forEach(([at, side], index) => {
      const spread = Math.min(.34, .15 + (nut.bites - index - 1) * .034);
      damaged = Math.max(damaged, Math.exp(-distance(u, v, at, side, spread, .25 + wear * .20)));
    });
    return damaged;
  }

  function relief(u, v, ripple, damage) {
    const side = Math.abs(v);
    const tip = smooth(.72, 1, Math.abs(u));
    const wall = Math.exp(-((side - .73 - .035 * Math.sin(u * 9 + phase)) ** 2) / .019);
    const filling = Math.exp(-distance(u, v, .04, -.04, .58, .35));
    const center = filling * (3.8 + 2.4 * Math.cos(u * 17 - v * 4 + phase))
      + Math.cos(u * 23 - v * 9) * 1.5 + 1.8 * Math.cos(v * 5 + u);
    const grain = Math.sin(v * 118 + u * 3 + ripple * 1.8) + .44 * Math.sin(v * 271 + u * 7);
    return (1 - side ** 3) * (6 + 5 * tip)
      + wall * (19 - wear * 11) * (1 - .66 * tip)
      + (1 - wall) * center * (1 - tip)
      + grain * (.09 + .24 * wall + .34 * wear)
      + Math.sin(u * 34 + v * 28) * .47
      - damage * (7 + 5 * wear);
  }

  return { length, wear, profile, biteDamage, relief };
}

function paintBody(ctx, nut, shape) {
  const { length, wear, profile, biteDamage, relief } = shape;
  const { skin, rim, core } = nut.palette;
  const pixels = ctx.createImageData(spriteWidth, spriteHeight);
  const color = pixels.data;
  const random = randomFrom(nut.seed);
  const cos = Math.cos(nut.angle);
  const sin = Math.sin(nut.angle);

  for (let y = 0; y < spriteHeight; y++) {
    for (let x = 0; x < spriteWidth; x++) {
      const dx = x - spriteWidth / 2;
      const dy = y - spriteHeight / 2 - 5;
      const along = dx * cos + dy * sin;
      if (Math.abs(along) >= length) continue;
      const across = dy * cos - dx * sin;
      const p = profile(along, across);
      if (p.margin < -.025) continue;

      const damage = biteDamage(p.u, p.v);
      const alpha = clamp((p.margin - Math.max(0, damage - .64) * .29) * 27 + .5);
      const height = relief(p.u, p.v, p.ripple, damage);
      const right = profile(along + 1, across);
      const below = profile(along, across + 1);
      const slopeX = relief(right.u, right.v, right.ripple, damage) - height;
      const slopeY = relief(below.u, below.v, below.ripple, damage) - height;
      const normal = Math.hypot(slopeX, slopeY, 1);
      const diffuse = Math.max(0, (.23 * slopeX + .55 * slopeY + .80) / normal);
      const shine = Math.max(0, (.13 * slopeX + .29 * slopeY + .95) / normal);
      const side = Math.abs(p.v);
      const tip = smooth(.67, .94, Math.abs(p.u));
      const fiber = Math.sin(p.v * 138 + p.u * 7 + p.ripple * 2 + Math.sin(p.u * 21) * .35);
      const fineGrain = Math.sin(p.v * 387 + p.u * 24 + 2 * Math.sin(p.u * 17 + p.v * 9));
      const mottling = Math.sin(p.u * 35 + p.v * 7) * Math.cos(p.u * 14 - p.v * 18);
      const strand = smooth(.38, .92, fiber) * smooth(-.55, .72, Math.sin(p.u * (16 + p.v * 6) + p.v * 25));
      const edge = side + .022 * Math.sin(p.u * 35 + p.v * 8) + .014 * Math.sin(p.u * 82);
      const cut = Math.max(smooth(.47, .75, edge), tip * .69)
        * (1 - smooth(.77, .98, edge)) * (1 - wear * .65);
      const outer = smooth(.76, .98, edge);
      const exposed = smooth(.3, .79, damage) * (.51 + strand * .3)
        + wear ** 2 * (.21 + strand * .38);
      const filling = Math.exp(-distance(p.u, p.v, .04, -.04, .56, .35));
      const cavityShade = smooth(.18, .54, side) * (1 - smooth(.43, .65, side)) * (1 - wear);
      const glossy = shine ** (17 - 6 * wear) * (3 + 34 * filling + 9 * cut)
        * (.32 + .68 * smooth(-.64, .75, Math.cos(p.u * 29 - p.v * 15) + .4 * fineGrain));
      const grain = (random() - .5) * 10 + fineGrain * 3 + mottling * 8 + strand * (4 + 9 * cut + 11 * wear);
      const light = (.52 + diffuse * .76) * (1 - .39 * cavityShade);
      const offset = (y * spriteWidth + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const tint = core[channel] + (skin[channel] - core[channel]) * outer
          + (rim[channel] - core[channel]) * cut + (rim[channel] - skin[channel]) * exposed;
        color[offset + channel] = (tint + grain) * light + glossy;
      }
      color[offset + 3] = 255 * alpha;
    }
  }
  ctx.putImageData(pixels, 0, 0);
}

function paintFray(ctx, nut, shape) {
  if (!nut.bites) return;
  const random = randomFrom(nut.seed + 5021);
  const { length, wear } = shape;
  ctx.save();
  ctx.translate(spriteWidth / 2, spriteHeight / 2 + 5);
  ctx.rotate(nut.angle);
  ctx.lineCap = "round";
  for (let index = 0; index < nut.bites; index++) {
    const [center, side] = biteLocations[index];
    for (let strand = 0; strand < 11 + wear * 22; strand++) {
      const u = center + (random() - .5) * (.15 + wear * .19);
      const x = u * length;
      const y = side * (42 - wear * 12) * Math.sqrt(1 - u * u) + (random() - .5) * 8;
      const dx = (random() - .48) * (10 + wear * 15);
      const dy = Math.sign(side) * (2 + random() ** 2 * (8 + wear * 8));
      ctx.strokeStyle = ["#d8a36b9e", "#ac7244c9", "#5d3523cd", "#e2ba8b8c"][strand % 4];
      ctx.lineWidth = .35 + random() ** 2 * 1.2;
      ctx.beginPath();
      ctx.moveTo(x - dx * .4, y - dy * .5);
      ctx.quadraticCurveTo(x + dx * .55, y - dy * .4, x + dx, y + dy);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function refreshNut(nut) {
  nut.image.width = spriteWidth;
  nut.image.height = spriteHeight;
  const ctx = nut.image.getContext("2d");
  const shape = surface(nut);
  paintBody(ctx, nut, shape);
  paintFray(ctx, nut, shape);
}

export function drawNut(ctx, nut, pressure = 0) {
  const squeeze = pressure * 12;
  ctx.clearRect(0, 0, spriteWidth, spriteHeight);
  ctx.drawImage(nut.image, 0, squeeze, spriteWidth, spriteHeight - squeeze * 2);
}
