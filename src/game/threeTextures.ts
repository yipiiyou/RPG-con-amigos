import * as THREE from 'three';
import { spriteAtlas } from './sprites.ts';
import type { EnemyType } from '../shared/types.ts';

const textureCache = new Map<string, THREE.CanvasTexture>();
const textureVersions = new Map<string, number>();
const activeRegenerators = new Map<string, () => void>();
const badgeCache = new Map<string, { texture: THREE.CanvasTexture; aspect: number }>();
let maxAnisotropy = 4;
let proceduralMaxSize = 1024;
let proceduralVersion = 1;

export function setTextureMaxAnisotropy(aniso: number) {
  maxAnisotropy = Math.max(1, Math.min(16, aniso));
}

export function getProceduralTextureMaxSize(): number {
  return proceduralMaxSize;
}

export function setProceduralTextureMaxSize(maxSize: number) {
  const clamped = maxSize <= 256 ? 256 : 1024;
  if (clamped === proceduralMaxSize) return;
  proceduralMaxSize = clamped;
  proceduralVersion += 1;
  for (const regen of activeRegenerators.values()) {
    regen();
  }
}

function seededRand(seed: number): () => number {
  let s = seed | 0 || 1337;
  return () => {
    s = (s * 1664525 + 1013904223) | 0;
    return ((s >>> 0) % 100000) / 100000;
  };
}

function configureModernTexture(
  canvas: HTMLCanvasElement,
  isColor = true,
  repeat = false,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = maxAnisotropy;
  if (repeat || repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

function upsertCachedTexture(
  key: string,
  canvas: HTMLCanvasElement,
  isColor = true,
  repeat = false,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const existing = textureCache.get(key);
  if (existing) {
    existing.image = canvas;
    existing.anisotropy = maxAnisotropy;
    existing.needsUpdate = true;
    textureVersions.set(key, proceduralVersion);
    return existing;
  }
  const tex = configureModernTexture(canvas, isColor, repeat, repeatX, repeatY);
  textureCache.set(key, tex);
  textureVersions.set(key, proceduralVersion);
  return tex;
}

function makeCanvas(width = 512, height = width): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function makeScaledCanvas(
  logicalW: number,
  logicalH: number,
  desiredPxW: number,
  desiredPxH = desiredPxW
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const maxW = desiredPxW > desiredPxH && proceduralMaxSize <= 256 ? 512 : proceduralMaxSize;
  const pw = Math.max(64, Math.min(desiredPxW, maxW));
  const ph = Math.max(64, Math.min(desiredPxH, proceduralMaxSize));
  const [c, ctx] = makeCanvas(pw, ph);
  ctx.scale(pw / logicalW, ph / logicalH);
  return [c, ctx];
}

function paintNoiseSpeckles(
  ctx: CanvasRenderingContext2D,
  size: number,
  rand: () => number,
  count: number,
  colors: string[],
  minR = 1,
  maxR = 6,
  tileWrap = false
) {
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = minR + rand() * (maxR - minR);
    ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (tileWrap) {
      if (x < r) {
        ctx.beginPath();
        ctx.arc(x + size, y, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (x > size - r) {
        ctx.beginPath();
        ctx.arc(x - size, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (y < r) {
        ctx.beginPath();
        ctx.arc(x, y + size, r, 0, Math.PI * 2);
        ctx.fill();
      } else if (y > size - r) {
        ctx.beginPath();
        ctx.arc(x, y - size, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export type ModernTerrainKind =
  | 'grass'
  | 'path'
  | 'ruin'
  | 'frost'
  | 'volcanic'
  | 'bridge'
  | 'water'
  | 'lava'
  | 'wall'
  | 'crate'
  | 'mountain';

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

export function getTerrainPbrTextures(kind: ModernTerrainKind): PbrTextureSet {
  const mapKey = `tl2:map:${kind}`;
  const bumpKey = `tl2:bump:${kind}`;
  const roughKey = `tl2:rough:${kind}`;
  const cachedMap = textureCache.get(mapKey);
  const cachedBump = textureCache.get(bumpKey);
  const cachedRough = textureCache.get(roughKey);
  if (
    cachedMap &&
    cachedBump &&
    cachedRough &&
    textureVersions.get(mapKey) === proceduralVersion
  ) {
    return { map: cachedMap, bumpMap: cachedBump, roughnessMap: cachedRough };
  }
  activeRegenerators.set(mapKey, () => {
    getTerrainPbrTextures(kind);
  });

  const size = 512;
  const texSize = 1024;
  const [c, ctx] = makeScaledCanvas(size, size, texSize);
  const [bc, bctx] = makeScaledCanvas(size, size, texSize);
  const [rc, rctx] = makeScaledCanvas(size, size, texSize);
  const rand = seededRand(
    kind.split('').reduce((acc, ch, i) => acc + ch.charCodeAt(0) * (i + 17), 313)
  );

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#d4d4d4';
  rctx.fillRect(0, 0, size, size);

  const isSeamlessFlow = kind === 'water' || kind === 'lava';

  if (kind === 'grass') {
    // Torchlight II Estherian Steppes hand-painted meadow turf
    ctx.fillStyle = '#3a6b33';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      480,
      [
        'rgba(82,138,56,0.46)',
        'rgba(38,74,34,0.46)',
        'rgba(118,168,72,0.34)',
        'rgba(86,98,48,0.3)',
      ],
      12,
      46,
      true
    );
    paintNoiseSpeckles(bctx, size, rand, 380, ['#686868', '#9e9e9e'], 5, 22, true);
    paintNoiseSpeckles(rctx, size, rand, 200, ['#b6b6b6', '#e4e4e4'], 10, 34, true);

    // Painterly sunlit warm soil/pebble patches & clover clusters
    for (let i = 0; i < 48; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = 5 + rand() * 9;
      const ry = 3 + rand() * 6;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(136,124,90,0.4)' : 'rgba(88,80,62,0.42)';
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#b4b4b4';
      bctx.beginPath();
      bctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      bctx.fill();
    }

    // Stylized painted grass tuft clusters & warm sunlit tips
    for (let i = 0; i < 1350; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 7 + rand() * 14;
      const ang = (rand() - 0.5) * 0.85;
      const ex = x + Math.sin(ang) * len;
      const ey = y - Math.cos(ang) * len;
      ctx.strokeStyle =
        rand() > 0.64
          ? 'rgba(142,198,82,0.54)'
          : rand() > 0.28
          ? 'rgba(68,124,52,0.56)'
          : 'rgba(30,64,28,0.54)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      bctx.strokeStyle = rand() > 0.5 ? '#bababa' : '#565656';
      bctx.lineWidth = 1.6;
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(ex, ey);
      bctx.stroke();
    }

    // Tiny painted wildflower & clover flecks
    for (let i = 0; i < 55; i++) {
      const fx = rand() * size;
      const fy = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(250,204,21,0.55)' : 'rgba(187,247,208,0.48)';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.8 + rand() * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp HD micro-blade pass for close-up first-person sharpness
    for (let i = 0; i < 680; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 4 + rand() * 8;
      const ang = (rand() - 0.5) * 0.75;
      const ex = x + Math.sin(ang) * len;
      const ey = y - Math.cos(ang) * len;
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(156,214,94,0.42)' : 'rgba(26,56,24,0.44)';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
    }
  } else if (kind === 'path') {
    // Torchlight II irregular hand-painted Imperial ochre-sandstone cobblestones with moss mortar
    ctx.fillStyle = '#3f382e';
    ctx.fillRect(0, 0, size, size);

    const rowHeights = [72, 86, 68, 92, 76, 84, 34];
    let curY = 0;
    let r = 0;
    while (curY < size) {
      const rh = Math.min(rowHeights[r % rowHeights.length], size - curY);
      let curX = (r % 2) * -36;
      while (curX < size) {
        const bwRaw = 64 + Math.floor(rand() * 44);
        const bx = curX + 4;
        const by = curY + 4;
        const bw = bwRaw - 8;
        const bh = Math.max(18, rh - 8);
        const warmShift = Math.floor(rand() * 28);
        const coolStone = rand() < 0.28;
        const rr = coolStone ? 104 + warmShift : 132 + warmShift;
        const gg = coolStone ? 108 + Math.floor(warmShift * 0.9) : 118 + Math.floor(warmShift * 0.88);
        const bb = coolStone ? 114 + Math.floor(warmShift * 0.95) : 94 + Math.floor(warmShift * 0.7);
        ctx.fillStyle = `rgb(${rr}, ${gg}, ${bb})`;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 10);
        ctx.fill();

        // Hand-painted top-left sunlit stone bevel
        ctx.strokeStyle = 'rgba(255,244,214,0.32)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(bx + 8, by + bh - 9);
        ctx.lineTo(bx + 8, by + 6);
        ctx.lineTo(bx + bw - 8, by + 6);
        ctx.stroke();

        // Dark charcoal mortar outline
        ctx.strokeStyle = 'rgba(28,22,16,0.78)';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, 10);
        ctx.stroke();

        const bShade = 154 + Math.floor(rand() * 42);
        bctx.fillStyle = `rgb(${bShade},${bShade},${bShade})`;
        bctx.beginPath();
        bctx.roundRect(bx + 2, by + 2, bw - 4, bh - 4, 8);
        bctx.fill();

        const rShade = 144 + Math.floor(rand() * 46);
        rctx.fillStyle = `rgb(${rShade},${rShade},${rShade})`;
        rctx.beginPath();
        rctx.roundRect(bx, by, bw, bh, 8);
        rctx.fill();

        curX += bwRaw;
      }
      curY += rh;
      r++;
    }

    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      500,
      ['rgba(68,104,50,0.28)', 'rgba(218,198,160,0.18)', 'rgba(36,30,22,0.3)'],
      3,
      11
    );

    // Subtle specular damp sheen patches
    for (let p = 0; p < 5; p++) {
      const px = rand() * size;
      const py = rand() * size;
      const pr = 26 + rand() * 34;
      const grad = rctx.createRadialGradient(px, py, 4, px, py, pr);
      grad.addColorStop(0, '#363636');
      grad.addColorStop(0.7, '#585858');
      grad.addColorStop(1, 'rgba(180,180,180,0)');
      rctx.fillStyle = grad;
      rctx.beginPath();
      rctx.arc(px, py, pr, 0, Math.PI * 2);
      rctx.fill();
    }
  } else if (kind === 'ruin') {
    // Ancient Estherian temple slabs with bronze trim, moss & glowing cyan Ember rune inlays
    ctx.fillStyle = '#2d3b4a';
    ctx.fillRect(0, 0, size, size);

    const step = 128;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        const s = 62 + Math.floor(rand() * 20);
        ctx.fillStyle = `rgb(${s}, ${s + 14}, ${s + 28})`;
        ctx.fillRect(x + 4, y + 4, step - 8, step - 8);
        ctx.strokeStyle = 'rgba(18,24,32,0.82)';
        ctx.lineWidth = 4;
        ctx.strokeRect(x + 2, y + 2, step - 4, step - 4);

        // Carved inner geometric temple trim + glowing Ember trace on select tiles
        const hasEmberRune = rand() < 0.38;
        ctx.strokeStyle = hasEmberRune ? 'rgba(56, 224, 248, 0.55)' : 'rgba(168, 146, 108, 0.34)';
        ctx.lineWidth = hasEmberRune ? 2.5 : 2;
        ctx.strokeRect(x + 15, y + 15, step - 30, step - 30);

        bctx.fillStyle = '#b0b0b0';
        bctx.fillRect(x + 4, y + 4, step - 8, step - 8);
        bctx.strokeStyle = '#383838';
        bctx.lineWidth = 4;
        bctx.strokeRect(x + 2, y + 2, step - 4, step - 4);
      }
    }

    // Cracks & vibrant temple moss
    for (let i = 0; i < 18; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      ctx.strokeStyle = 'rgba(14,20,28,0.7)';
      ctx.lineWidth = 2.2;
      bctx.strokeStyle = '#282828';
      bctx.lineWidth = 2.6;
      ctx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let seg = 0; seg < 5; seg++) {
        cx += (rand() - 0.5) * 44;
        cy += (rand() - 0.5) * 44;
        ctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      bctx.stroke();
    }
    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      440,
      ['rgba(68,124,62,0.42)', 'rgba(140,170,196,0.22)', 'rgba(22,30,40,0.36)'],
      5,
      22
    );
  } else if (kind === 'frost') {
    // Torchlight II luminous Frosted Hills snowdrifts & vivid cyan Ember ice fissures
    ctx.fillStyle = '#8db8d8';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      540,
      ['rgba(232,246,255,0.52)', 'rgba(92,138,176,0.44)', 'rgba(168,210,240,0.42)'],
      10,
      40,
      true
    );
    paintNoiseSpeckles(bctx, size, rand, 400, ['#bababa', '#686868'], 5, 20, true);
    paintNoiseSpeckles(rctx, size, rand, 320, ['#484848', '#a0a0a0'], 8, 28, true);

    for (let i = 0; i < 18; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(56,224,248,0.58)' : 'rgba(224,242,254,0.6)';
      ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.8;
      rctx.strokeStyle = '#282828';
      rctx.lineWidth = 3;
      ctx.beginPath();
      rctx.beginPath();
      ctx.moveTo(cx, cy);
      rctx.moveTo(cx, cy);
      for (let seg = 0; seg < 5; seg++) {
        cx += (rand() - 0.5) * 58;
        cy += (rand() - 0.5) * 58;
        ctx.lineTo(cx, cy);
        rctx.lineTo(cx, cy);
      }
      ctx.stroke();
      rctx.stroke();
    }
  } else if (kind === 'volcanic') {
    // Torchlight II Ember Forge basalt plates with vivid orange-gold Ember veins
    ctx.fillStyle = '#2b2022';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      520,
      ['rgba(22,16,18,0.62)', 'rgba(84,58,54,0.46)', 'rgba(62,44,42,0.48)'],
      6,
      26,
      true
    );
    paintNoiseSpeckles(bctx, size, rand, 460, ['#4a4a4a', '#b8b8b8'], 3, 14, true);
    rctx.fillStyle = '#dcdcdc';
    rctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 20; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(251,146,60,0.68)' : 'rgba(234,88,12,0.55)';
      ctx.lineWidth = i % 2 === 0 ? 2.8 : 2.0;
      bctx.strokeStyle = '#222222';
      bctx.lineWidth = 3.2;
      ctx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let seg = 0; seg < 5; seg++) {
        cx += (rand() - 0.5) * 54;
        cy += (rand() - 0.5) * 54;
        ctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      bctx.stroke();
    }
  } else if (kind === 'bridge') {
    // Hand-painted warm golden cedar & brass-bolted bridge planks
    ctx.fillStyle = '#734827';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 64) {
      ctx.fillStyle = y % 128 === 0 ? '#875731' : '#6c4324';
      ctx.fillRect(0, y + 2, size, 60);
      ctx.fillStyle = 'rgba(255,220,168,0.16)';
      ctx.fillRect(0, y + 3, size, 4);
      ctx.fillStyle = 'rgba(22,12,6,0.72)';
      ctx.fillRect(0, y, size, 3);
      bctx.fillStyle = '#2a2a2a';
      bctx.fillRect(0, y, size, 3);
      bctx.fillStyle = '#a2a2a2';
      bctx.fillRect(0, y + 3, size, 60);
      rctx.fillStyle = '#c4c4c4';
      rctx.fillRect(0, y + 3, size, 60);

      ctx.strokeStyle = 'rgba(42,22,10,0.42)';
      ctx.lineWidth = 1.8;
      for (let g = 0; g < 6; g++) {
        const gy = y + 9 + g * 8;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.bezierCurveTo(
          size * 0.33,
          gy + (rand() - 0.5) * 8,
          size * 0.66,
          gy + (rand() - 0.5) * 8,
          size,
          gy
        );
        ctx.stroke();
      }
      // Brass rivets
      ctx.fillStyle = '#d97706';
      ctx.fillRect(14, y + 18, 9, 9);
      ctx.fillRect(size - 23, y + 36, 9, 9);
      rctx.fillStyle = '#484848';
      rctx.fillRect(14, y + 18, 9, 9);
      rctx.fillRect(size - 23, y + 36, 9, 9);
    }
  } else if (kind === 'water') {
    // Vibrant stylized Torchlight turquoise-cerulean water with crisp painted foam ripples
    ctx.fillStyle = '#146288';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#222222';
    rctx.fillRect(0, 0, size, size);

    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      400,
      ['rgba(34,154,196,0.45)', 'rgba(10,58,86,0.48)', 'rgba(125,224,248,0.28)'],
      12,
      38,
      true
    );
    for (let i = 0; i < 38; i++) {
      const yBase = (i / 38) * size;
      const amp = 4 + rand() * 5;
      ctx.strokeStyle = i % 3 === 0 ? 'rgba(186,246,255,0.34)' : 'rgba(103,232,249,0.2)';
      ctx.lineWidth = 2.4;
      bctx.strokeStyle = '#b8b8b8';
      bctx.lineWidth = 2.5;
      ctx.beginPath();
      bctx.beginPath();
      for (let x = 0; x <= size; x += 16) {
        const wy = yBase + Math.sin((x / size) * Math.PI * 4 + i) * amp;
        if (x === 0) {
          ctx.moveTo(x, wy);
          bctx.moveTo(x, wy);
        } else {
          ctx.lineTo(x, wy);
          bctx.lineTo(x, wy);
        }
      }
      ctx.stroke();
      bctx.stroke();
    }
  } else if (kind === 'lava') {
    ctx.fillStyle = '#431407';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#5c5c5c';
    rctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      460,
      ['rgba(249,115,22,0.82)', 'rgba(253,224,71,0.68)', 'rgba(220,38,38,0.65)'],
      10,
      36,
      true
    );
    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      95,
      ['rgba(34,20,18,0.84)', 'rgba(58,32,24,0.74)'],
      10,
      26,
      true
    );
    paintNoiseSpeckles(bctx, size, rand, 180, ['#cccccc', '#444444'], 8, 24, true);
  } else if (kind === 'wall') {
    // Stylized warm sandstone & slate ashlar masonry with painted edge highlights
    ctx.fillStyle = '#545f6e';
    ctx.fillRect(0, 0, size, size);
    const bh = 64;
    const bw = 128;
    for (let y = 0; y < size; y += bh) {
      const off = (y / bh) % 2 === 0 ? 0 : bw / 2;
      for (let x = -bw; x < size + bw; x += bw) {
        const bx = x + off;
        const tone = 84 + Math.floor(rand() * 24);
        ctx.fillStyle = `rgb(${tone},${tone + 6},${tone + 14})`;
        ctx.fillRect(bx + 3, y + 3, bw - 6, bh - 6);

        ctx.fillStyle = 'rgba(255,246,224,0.16)';
        ctx.fillRect(bx + 4, y + 4, bw - 8, 4);

        ctx.strokeStyle = 'rgba(20,24,32,0.76)';
        ctx.lineWidth = 4;
        ctx.strokeRect(bx, y, bw, bh);

        const bt = 148 + Math.floor(rand() * 44);
        bctx.fillStyle = `rgb(${bt},${bt},${bt})`;
        bctx.fillRect(bx + 3, y + 3, bw - 6, bh - 6);
        bctx.strokeStyle = '#323232';
        bctx.lineWidth = 4;
        bctx.strokeRect(bx, y, bw, bh);
      }
    }
    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      540,
      ['rgba(30,36,44,0.28)', 'rgba(148,162,178,0.26)', 'rgba(72,118,62,0.28)'],
      4,
      16
    );
  } else if (kind === 'crate') {
    // Torchlight II breakable golden-cedar crate with brass trim & glowing Ember seal
    ctx.fillStyle = '#8b5a2b';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#c8c8c8';
    rctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 64) {
      ctx.fillStyle = y % 128 === 0 ? '#9c6633' : '#805126';
      ctx.fillRect(0, y, size, 61);
      ctx.fillStyle = 'rgba(255,228,180,0.16)';
      ctx.fillRect(0, y + 2, size, 4);
      ctx.fillStyle = 'rgba(26,14,6,0.58)';
      ctx.fillRect(0, y + 61, size, 3);
      bctx.fillStyle = '#343434';
      bctx.fillRect(0, y + 61, size, 3);
    }
    ctx.strokeStyle = '#5c3818';
    ctx.lineWidth = 42;
    ctx.beginPath();
    ctx.moveTo(36, 36);
    ctx.lineTo(size - 36, size - 36);
    ctx.stroke();

    // Brass-bronze frame & glowing turquoise Ember seal center
    ctx.strokeStyle = '#4a3520';
    ctx.lineWidth = 44;
    ctx.strokeRect(22, 22, size - 44, size - 44);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 9;
    ctx.strokeRect(48, 48, size - 96, size - 96);

    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(size / 2, size / 2 - 34);
    ctx.lineTo(size / 2 + 26, size / 2);
    ctx.lineTo(size / 2, size / 2 + 34);
    ctx.lineTo(size / 2 - 26, size / 2);
    ctx.closePath();
    ctx.fill();

    bctx.strokeStyle = '#c8c8c8';
    bctx.lineWidth = 44;
    bctx.strokeRect(22, 22, size - 44, size - 44);
    rctx.strokeStyle = '#484848';
    rctx.lineWidth = 44;
    rctx.strokeRect(22, 22, size - 44, size - 44);
  } else if (kind === 'mountain') {
    // Stylized Torchlight painted granite cliff facets with warm ochre lichen
    ctx.fillStyle = '#626d7d';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#cccccc';
    rctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      640,
      ['rgba(44,52,64,0.52)', 'rgba(148,162,180,0.45)', 'rgba(84,120,70,0.34)'],
      6,
      30,
      true
    );
    paintNoiseSpeckles(bctx, size, rand, 580, ['#4e4e4e', '#cfcfcf', '#8e8e8e'], 4, 20, true);
    for (let i = 0; i < 22; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(24,30,38,0.65)' : 'rgba(186,204,224,0.34)';
      ctx.lineWidth = 3;
      bctx.strokeStyle = '#282828';
      bctx.lineWidth = 4;
      ctx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let seg = 0; seg < 5; seg++) {
        cx += (rand() - 0.5) * 68;
        cy += (rand() - 0.5) * 40;
        ctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      bctx.stroke();
    }
  }

  const map = upsertCachedTexture(mapKey, c, true, isSeamlessFlow);
  const bumpMap = upsertCachedTexture(bumpKey, bc, false, isSeamlessFlow);
  const roughnessMap = upsertCachedTexture(roughKey, rc, false, isSeamlessFlow);
  return { map, bumpMap, roughnessMap };
}

export function getAtlasPixelTexture(spriteKey: string): THREE.CanvasTexture | null {
  const cacheKey = `atlas:${spriteKey}`;
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const src = spriteAtlas.get(spriteKey);
  if (!src) return null;

  const [c, ctx] = makeCanvas(128);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, 128, 128);

  const tex = configureModernTexture(c, true);
  textureCache.set(cacheKey, tex);
  return tex;
}

export function getBuildingWallPbr(wallColor: string): PbrTextureSet {
  const mapKey = `tl2:bwall:map:${wallColor}`;
  const bumpKey = `tl2:bwall:bump:${wallColor}`;
  const roughKey = `tl2:bwall:rough:${wallColor}`;
  const cachedMap = textureCache.get(mapKey);
  const cachedBump = textureCache.get(bumpKey);
  const cachedRough = textureCache.get(roughKey);
  if (
    cachedMap &&
    cachedBump &&
    cachedRough &&
    textureVersions.get(mapKey) === proceduralVersion
  ) {
    return { map: cachedMap, bumpMap: cachedBump, roughnessMap: cachedRough };
  }
  activeRegenerators.set(mapKey, () => {
    getBuildingWallPbr(wallColor);
  });

  const size = 512;
  const texSize = 1024;
  const [c, ctx] = makeScaledCanvas(size, size, texSize);
  const [bc, bctx] = makeScaledCanvas(size, size, texSize);
  const [rc, rctx] = makeScaledCanvas(size, size, texSize);
  const rand = seededRand(wallColor.length * 41 + wallColor.charCodeAt(1));

  // Warm stylized Torchlight plaster/stucco facade
  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = 'rgba(255, 240, 208, 0.14)';
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#cfcfcf';
  rctx.fillRect(0, 0, size, size);

  paintNoiseSpeckles(
    ctx,
    size,
    rand,
    440,
    ['rgba(45,30,18,0.12)', 'rgba(255,248,228,0.12)', 'rgba(130,96,58,0.14)'],
    6,
    28
  );
  paintNoiseSpeckles(bctx, size, rand, 360, ['#707070', '#969696'], 3, 12);

  // Warm sandstone lower wainscoting band
  ctx.fillStyle = '#565d68';
  ctx.fillRect(0, size - 110, size, 110);
  bctx.fillStyle = '#a4a4a4';
  bctx.fillRect(0, size - 110, size, 110);
  for (let x = 0; x < size; x += 64) {
    ctx.strokeStyle = 'rgba(24,22,20,0.62)';
    ctx.lineWidth = 3;
    ctx.strokeRect(x, size - 110, 64, 55);
    ctx.strokeRect((x + 32) % size, size - 55, 64, 55);
    bctx.strokeStyle = '#383838';
    bctx.lineWidth = 3;
    bctx.strokeRect(x, size - 110, 64, 55);
    bctx.strokeRect((x + 32) % size, size - 55, 64, 55);
  }

  // Warm chestnut Tudor timber framing beams + brass corner plates
  ctx.fillStyle = '#4a2e1a';
  bctx.fillStyle = '#c8c8c8';
  rctx.fillStyle = '#a8a8a8';
  const rects: [number, number, number, number][] = [
    [0, 0, size, 28],
    [0, size - 122, size, 18],
    [0, 0, 26, size],
    [size - 26, 0, 26, size],
    [size / 2 - 12, 0, 24, size - 110],
  ];
  for (const [rx, ry, rw, rh] of rects) {
    ctx.fillRect(rx, ry, rw, rh);
    bctx.fillRect(rx, ry, rw, rh);
    rctx.fillRect(rx, ry, rw, rh);
  }

  ctx.strokeStyle = '#4a2e1a';
  ctx.lineWidth = 18;
  bctx.strokeStyle = '#c2c2c2';
  bctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(26, 175);
  ctx.lineTo(140, 28);
  ctx.moveTo(size - 26, 175);
  ctx.lineTo(size - 140, 28);
  ctx.stroke();
  bctx.beginPath();
  bctx.moveTo(26, 175);
  bctx.lineTo(140, 28);
  bctx.moveTo(size - 26, 175);
  bctx.lineTo(size - 140, 28);
  bctx.stroke();

  // Brass corner rivets
  ctx.fillStyle = '#d97706';
  for (const [bx, by] of [
    [8, 8],
    [size - 20, 8],
    [size / 2 - 6, 8],
    [8, size - 118],
    [size - 20, size - 118],
  ]) {
    ctx.fillRect(bx, by, 10, 10);
  }

  const map = upsertCachedTexture(mapKey, c, true);
  const bumpMap = upsertCachedTexture(bumpKey, bc, false);
  const roughnessMap = upsertCachedTexture(roughKey, rc, false);
  return { map, bumpMap, roughnessMap };
}

export function getBuildingWallTexture(wallColor: string): THREE.CanvasTexture {
  return getBuildingWallPbr(wallColor).map;
}

export function getRoofShinglePbr(roofColor: string, roofTrim: string): PbrTextureSet {
  const mapKey = `tl2:roof:map:${roofColor}:${roofTrim}`;
  const bumpKey = `tl2:roof:bump:${roofColor}:${roofTrim}`;
  const roughKey = `tl2:roof:rough:${roofColor}:${roofTrim}`;
  const cachedMap = textureCache.get(mapKey);
  const cachedBump = textureCache.get(bumpKey);
  const cachedRough = textureCache.get(roughKey);
  if (
    cachedMap &&
    cachedBump &&
    cachedRough &&
    textureVersions.get(mapKey) === proceduralVersion
  ) {
    return { map: cachedMap, bumpMap: cachedBump, roughnessMap: cachedRough };
  }
  activeRegenerators.set(mapKey, () => {
    getRoofShinglePbr(roofColor, roofTrim);
  });

  const size = 512;
  const texSize = 1024;
  const [c, ctx] = makeScaledCanvas(size, size, texSize);
  const [bc, bctx] = makeScaledCanvas(size, size, texSize);
  const [rc, rctx] = makeScaledCanvas(size, size, texSize);
  const rand = seededRand(roofColor.charCodeAt(1) + 77);

  ctx.fillStyle = roofColor;
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c0c0c0';
  rctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 36) {
    ctx.fillStyle = 'rgba(18,12,10,0.48)';
    ctx.fillRect(0, y, size, 5);
    bctx.fillStyle = '#383838';
    bctx.fillRect(0, y, size, 5);

    for (let x = y % 72 === 0 ? 0 : 20; x < size; x += 40) {
      const bright = rand() > 0.45;
      ctx.fillStyle = bright ? 'rgba(255,242,210,0.14)' : 'rgba(0,0,0,0.14)';
      ctx.fillRect(x + 2, y + 5, 36, 30);
      ctx.fillStyle = 'rgba(255,255,255,0.1)';
      ctx.fillRect(x + 3, y + 5, 34, 4);
      ctx.strokeStyle = 'rgba(15,12,10,0.38)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y + 4, 40, 32);

      const bs = 144 + Math.floor(rand() * 44);
      bctx.fillStyle = `rgb(${bs},${bs},${bs})`;
      bctx.fillRect(x + 2, y + 5, 36, 30);

      if (rand() < 0.08) {
        ctx.fillStyle = 'rgba(72,126,56,0.45)';
        ctx.beginPath();
        ctx.arc(x + 18, y + 18, 11, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  const map = upsertCachedTexture(mapKey, c, true);
  const bumpMap = upsertCachedTexture(bumpKey, bc, false);
  const roughnessMap = upsertCachedTexture(roughKey, rc, false);
  return { map, bumpMap, roughnessMap };
}

export function getRoofShingleTexture(roofColor: string, roofTrim: string): THREE.CanvasTexture {
  return getRoofShinglePbr(roofColor, roofTrim).map;
}

export function getPixelWindowTexture(): THREE.CanvasTexture {
  const cacheKey = 'tl2:window';
  const cached = textureCache.get(cacheKey);
  if (cached && textureVersions.get(cacheKey) === proceduralVersion) return cached;
  activeRegenerators.set(cacheKey, () => {
    getPixelWindowTexture();
  });

  const size = 256;
  const [c, ctx] = makeScaledCanvas(size, size, 512);
  ctx.fillStyle = '#291c14';
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createRadialGradient(size / 2, size / 2, 14, size / 2, size / 2, 118);
  grad.addColorStop(0, '#fffbeb');
  grad.addColorStop(0.45, '#fbbf24');
  grad.addColorStop(0.85, '#b45309');
  grad.addColorStop(1, '#78350f');
  ctx.fillStyle = grad;
  ctx.fillRect(18, 18, size - 36, size - 36);

  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(26, 26);
  ctx.lineTo(104, 26);
  ctx.lineTo(26, 104);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#3b2414';
  ctx.lineWidth = 18;
  ctx.strokeRect(10, 10, size - 20, size - 20);
  ctx.fillStyle = '#3b2414';
  ctx.fillRect(size / 2 - 7, 14, 14, size - 28);
  ctx.fillRect(14, size / 2 - 7, size - 28, 14);
  ctx.fillRect(size * 0.25 - 2, 14, 4, size - 28);
  ctx.fillRect(size * 0.75 - 2, 14, 4, size - 28);

  return upsertCachedTexture(cacheKey, c, true);
}

export function getGuildEmblemTexture(bannerBg = '#1e3a8a'): THREE.CanvasTexture {
  const cacheKey = `tl2:guild_emblem:${bannerBg}`;
  const cached = textureCache.get(cacheKey);
  if (cached && textureVersions.get(cacheKey) === proceduralVersion) return cached;
  activeRegenerators.set(cacheKey, () => {
    getGuildEmblemTexture(bannerBg);
  });

  const w = 256;
  const h = 384;
  const [c, ctx] = makeScaledCanvas(w, h, 256);

  // Rich cloth banner background with darker border & golden fringe trim
  ctx.fillStyle = bannerBg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 20, w - 40, h - 40);

  // Crossed longswords behind shield
  const drawSword = (angle: number) => {
    ctx.save();
    ctx.translate(w / 2, h * 0.44);
    ctx.rotate(angle);
    // Blade
    const grad = ctx.createLinearGradient(-8, -98, 8, 98);
    grad.addColorStop(0, '#f8fafc');
    grad.addColorStop(0.5, '#cbd5e1');
    grad.addColorStop(1, '#64748b');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, -112);
    ctx.lineTo(10, -82);
    ctx.lineTo(8, 52);
    ctx.lineTo(-8, 52);
    ctx.lineTo(-10, -82);
    ctx.closePath();
    ctx.fill();
    // Crossguard & pommel
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-26, 48, 52, 10);
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(-5, 58, 10, 28);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, 90, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawSword(-0.56);
  drawSword(0.56);

  // Central Heraldic Guild Shield
  ctx.save();
  ctx.translate(w / 2, h * 0.45);
  ctx.beginPath();
  ctx.moveTo(0, -56);
  ctx.lineTo(50, -44);
  ctx.lineTo(46, 12);
  ctx.lineTo(0, 62);
  ctx.lineTo(-46, 12);
  ctx.lineTo(-50, -44);
  ctx.closePath();
  ctx.fillStyle = '#065f46';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#fbbf24';
  ctx.stroke();

  // Golden Crest Star inside shield
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? 24 : 10;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Bottom scroll label: GREMIO
  ctx.fillStyle = 'rgba(10, 14, 20, 0.88)';
  ctx.fillRect(28, h - 84, w - 56, 44);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.strokeRect(28, h - 84, w - 56, 44);
  ctx.font = '700 28px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('GREMIO', w / 2, h - 62);

  return upsertCachedTexture(cacheKey, c, true);
}

export function createGuildFloatingIconTexture(): THREE.CanvasTexture {
  const cacheKey = 'tl2:guild_floating_icon';
  const cached = textureCache.get(cacheKey);
  if (cached && textureVersions.get(cacheKey) === proceduralVersion) return cached;
  activeRegenerators.set(cacheKey, () => {
    createGuildFloatingIconTexture();
  });

  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  // Medallion glow ring
  ctx.fillStyle = 'rgba(6, 78, 59, 0.94)';
  ctx.beginPath();
  ctx.arc(64, 52, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#fbbf24';
  ctx.stroke();

  // Crossed mini swords
  for (const ang of [-0.62, 0.62]) {
    ctx.save();
    ctx.translate(64, 52);
    ctx.rotate(ang);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(-3, -34, 6, 44);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(-10, 4, 20, 4);
    ctx.restore();
  }

  // Mini shield crest
  ctx.beginPath();
  ctx.moveTo(64, 30);
  ctx.lineTo(82, 35);
  ctx.lineTo(80, 56);
  ctx.lineTo(64, 72);
  ctx.lineTo(48, 56);
  ctx.lineTo(46, 35);
  ctx.closePath();
  ctx.fillStyle = '#10b981';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#fde68a';
  ctx.stroke();

  // Crisp pill caption
  ctx.fillStyle = 'rgba(10, 14, 20, 0.92)';
  ctx.fillRect(14, 94, 100, 26);
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 94, 100, 26);
  ctx.font = '700 15px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde68a';
  ctx.fillText('GREMIO', 64, 107);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  textureCache.set(cacheKey, tex);
  textureVersions.set(cacheKey, proceduralVersion);
  return tex;
}

export function getBarkPbrTextures(): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const mapKey = 'tl2:bark:map';
  const bumpKey = 'tl2:bark:bump';
  const cachedMap = textureCache.get(mapKey);
  const cachedBump = textureCache.get(bumpKey);
  if (
    cachedMap &&
    cachedBump &&
    textureVersions.get(mapKey) === proceduralVersion
  ) {
    return { map: cachedMap, bumpMap: cachedBump };
  }
  activeRegenerators.set(mapKey, () => {
    getBarkPbrTextures();
  });

  const size = 256;
  const [c, ctx] = makeScaledCanvas(size, size, 1024);
  const [bc, bctx] = makeScaledCanvas(size, size, 1024);
  const rand = seededRand(512);

  // Warm Torchlight II cinnamon-umber gnarled painted bark
  ctx.fillStyle = '#573920';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 240; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const h = 28 + rand() * 76;
    const curve = (rand() - 0.5) * 14;
    const light = rand() > 0.45;
    ctx.strokeStyle = light ? 'rgba(148,102,58,0.58)' : 'rgba(30,18,8,0.68)';
    ctx.lineWidth = 2.4 + rand() * 3.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + curve, y + h * 0.5, x + curve * 0.3, y + h);
    ctx.stroke();

    bctx.strokeStyle = light ? '#c4c4c4' : '#323232';
    bctx.lineWidth = ctx.lineWidth;
    bctx.lineCap = 'round';
    bctx.beginPath();
    bctx.moveTo(x, y);
    bctx.quadraticCurveTo(x + curve, y + h * 0.5, x + curve * 0.3, y + h);
    bctx.stroke();
  }

  // Painted bark knots
  for (let k = 0; k < 6; k++) {
    const kx = 24 + rand() * (size - 48);
    const ky = 24 + rand() * (size - 48);
    ctx.strokeStyle = 'rgba(28,16,8,0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(kx, ky, 7 + rand() * 5, 13 + rand() * 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    bctx.strokeStyle = '#303030';
    bctx.lineWidth = 2.5;
    bctx.beginPath();
    bctx.ellipse(kx, ky, 8, 14, 0, 0, Math.PI * 2);
    bctx.stroke();
  }
  paintNoiseSpeckles(ctx, size, rand, 78, ['rgba(78,136,52,0.48)'], 4, 13);

  const map = upsertCachedTexture(mapKey, c, true);
  const bumpMap = upsertCachedTexture(bumpKey, bc, false);
  return { map, bumpMap };
}

export function getPixelBarkTexture(): THREE.CanvasTexture {
  return getBarkPbrTextures().map;
}

export function getPixelLeavesTexture(
  tintDark: string,
  tintMid: string,
  tintLight: string
): THREE.CanvasTexture {
  const cacheKey = `tl2:leaves:v2:${tintDark}:${tintMid}:${tintLight}`;
  const cached = textureCache.get(cacheKey);
  if (cached && textureVersions.get(cacheKey) === proceduralVersion) return cached;
  activeRegenerators.set(cacheKey, () => {
    getPixelLeavesTexture(tintDark, tintMid, tintLight);
  });

  const size = 256;
  const [c, ctx] = makeScaledCanvas(size, size, 512);
  const rand = seededRand(tintMid.charCodeAt(2) * 33 + 19);
  ctx.fillStyle = tintDark;
  ctx.fillRect(0, 0, size, size);

  // Hand-painted Torchlight II layered foliage leaf clusters (shadows -> mid -> sunlit leaf rims)
  const layers: Array<{ color: string; count: number; rxMin: number; rxMax: number }> = [
    { color: tintDark, count: 220, rxMin: 9, rxMax: 18 },
    { color: tintMid, count: 340, rxMin: 7, rxMax: 15 },
    { color: tintLight, count: 210, rxMin: 5, rxMax: 11 },
  ];
  for (const layer of layers) {
    ctx.fillStyle = layer.color;
    for (let i = 0; i < layer.count; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const rx = layer.rxMin + rand() * (layer.rxMax - layer.rxMin);
      const ry = rx * (0.48 + rand() * 0.24);
      const rot = rand() * Math.PI * 2;
      for (const ox of [0, x < rx ? size : x > size - rx ? -size : 0]) {
        ctx.beginPath();
        ctx.ellipse(x + ox, y, rx, ry, rot, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle painted leaf veins & sunlit edge strokes
  ctx.strokeStyle = 'rgba(255, 250, 210, 0.22)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const ang = rand() * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(ang) * 9, y + Math.sin(ang) * 9);
    ctx.stroke();
  }

  return upsertCachedTexture(cacheKey, c, true);
}

/**
 * 360° Torchlight II Stylized Fantasy Twilight-to-Amber Sky Dome with Painterly Clouds & Mountain Ridges
 */
export function createSkyDomeTexture(): THREE.CanvasTexture {
  const cacheKey = 'tl2:skydome';
  const cached = textureCache.get(cacheKey);
  if (cached && textureVersions.get(cacheKey) === proceduralVersion) return cached;
  activeRegenerators.set(cacheKey, () => {
    createSkyDomeTexture();
  });

  const w = 1024;
  const h = 512;
  const [c, ctx] = makeScaledCanvas(w, h, 2048, 1024);
  const rand = seededRand(9042);

  // Rich cobalt-teal zenith warming into golden-amber twilight haze at horizon
  const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
  skyGrad.addColorStop(0.0, '#1e3557');
  skyGrad.addColorStop(0.26, '#335d82');
  skyGrad.addColorStop(0.45, '#5b93a8');
  skyGrad.addColorStop(0.54, '#c7a474');
  skyGrad.addColorStop(0.62, '#62798f');
  skyGrad.addColorStop(1.0, '#2a3a4d');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, w, h);

  // Crisp stars in upper twilight dome
  for (let i = 0; i < 140; i++) {
    const sx = rand() * w;
    const sy = rand() * (h * 0.28);
    const alpha = 0.2 + rand() * 0.45;
    ctx.fillStyle = `rgba(240, 249, 255, ${alpha.toFixed(2)})`;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Radiant golden twilight sun/moon halo
  const moonX = w * 0.72;
  const moonY = h * 0.34;
  const halo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 185);
  halo.addColorStop(0, 'rgba(255, 250, 224, 0.9)');
  halo.addColorStop(0.22, 'rgba(253, 214, 138, 0.44)');
  halo.addColorStop(0.55, 'rgba(125, 211, 252, 0.14)');
  halo.addColorStop(1, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 185, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 251, 235, 0.94)';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 15, 0, Math.PI * 2);
  ctx.fill();

  // Painterly stylized clouds rim-lit with warm amber & cool violet shadow
  for (let i = 0; i < 190; i++) {
    const cx = rand() * w;
    const cy = h * 0.1 + rand() * (h * 0.38);
    const rx = 42 + rand() * 110;
    const ry = 10 + rand() * 26;
    const warm = cy > h * 0.32 ? rand() > 0.35 : rand() > 0.65;
    const col = warm ? 'rgba(253, 224, 172, 0.14)' : 'rgba(30, 48, 76, 0.16)';
    ctx.fillStyle = col;
    for (const shift of [0, -w, w]) {
      ctx.beginPath();
      ctx.ellipse(cx + shift, cy, rx, ry, (rand() - 0.5) * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Stylized distant jagged fantasy mountain range (violet-blue silhouette)
  const horizonY = h * 0.53;
  ctx.fillStyle = 'rgba(42, 58, 82, 0.72)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 8) {
    const t = (x / w) * Math.PI * 2;
    const ridge =
      Math.sin(t * 3 + 0.4) * 24 +
      Math.sin(t * 7 + 1.9) * 14 +
      Math.cos(t * 13) * 8 +
      Math.sin(t * 23) * 4;
    ctx.lineTo(x, horizonY - Math.max(0, 22 + ridge));
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Closer pine-forested foothill silhouette
  ctx.fillStyle = 'rgba(24, 38, 48, 0.85)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 6) {
    const t = (x / w) * Math.PI * 2;
    const hill =
      Math.sin(t * 5 + 2.1) * 11 +
      Math.cos(t * 11 + 0.7) * 6 +
      Math.sin(t * 29) * 3;
    ctx.lineTo(x, horizonY + 5 - Math.max(0, 10 + hill));
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  const hadExisting = textureCache.has(cacheKey);
  const tex = upsertCachedTexture(cacheKey, c, true);
  if (!hadExisting) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
  }
  return tex;
}

export function createSoftParticleTexture(): THREE.CanvasTexture {
  const cacheKey = 'modern2:particle';
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const size = 128;
  const [c, ctx] = makeCanvas(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(cacheKey, tex);
  return tex;
}

export function createSparkParticleTexture(): THREE.CanvasTexture {
  const cacheKey = 'vfx:spark_particle';
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const size = 128;
  const [c, ctx] = makeCanvas(size);
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 1, cx, cx, cx);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.2, 'rgba(255,255,255,0.92)');
  grad.addColorStop(0.5, 'rgba(255,255,255,0.38)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle 4-point star flare core
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.ellipse(cx, cx, cx * 0.72, cx * 0.08, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(cx, cx, cx * 0.08, cx * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(cacheKey, tex);
  return tex;
}

export function createFrostParticleTexture(): THREE.CanvasTexture {
  const cacheKey = 'vfx:frost_particle';
  const cached = textureCache.get(cacheKey);
  if (cached) return cached;

  const size = 128;
  const [c, ctx] = makeCanvas(size);
  const cx = size / 2;

  const grad = ctx.createRadialGradient(cx, cx, 2, cx, cx, cx * 0.82);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(0.45, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x1 = cx + Math.cos(a) * 44;
    const y1 = cx + Math.sin(a) * 44;
    ctx.beginPath();
    ctx.moveTo(cx, cx);
    ctx.lineTo(x1, y1);
    ctx.stroke();

    const bx = cx + Math.cos(a) * 26;
    const by = cx + Math.sin(a) * 26;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(bx + Math.cos(a + 0.7) * 14, by + Math.sin(a + 0.7) * 14);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx + Math.cos(a - 0.7) * 14, by + Math.sin(a - 0.7) * 14);
    ctx.stroke();
    ctx.lineWidth = 4;
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  textureCache.set(cacheKey, tex);
  return tex;
}

export function createTextBadgeTexture(
  text: string,
  textColor: string,
  bgColor = 'rgba(13, 17, 23, 0.85)',
  borderColor?: string,
  fontPx = 20
): { texture: THREE.CanvasTexture; aspect: number } {
  const shouldCache = text.length <= 44 && !/^[+\-]?\d/.test(text);
  const cacheKey = shouldCache
    ? `${text}|${textColor}|${bgColor}|${borderColor ?? ''}|${fontPx}`
    : '';
  if (cacheKey) {
    const hit = badgeCache.get(cacheKey);
    if (hit) return hit;
  }

  const c = document.createElement('canvas');
  const tmpCtx = c.getContext('2d')!;
  const font = `700 ${fontPx}px "Chakra Petch", "Plus Jakarta Sans", sans-serif`;
  tmpCtx.font = font;
  const textW = Math.ceil(tmpCtx.measureText(text).width);
  const padX = 16;
  const padY = 8;
  c.width = Math.max(48, textW + padX * 2);
  c.height = fontPx + padY * 2;

  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, c.width, c.height);
  if (borderColor) {
    ctx.strokeStyle = borderColor;
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, c.width - 2, c.height - 2);
  }
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(0,0,0,0.85)';
  ctx.fillText(text, c.width / 2 + 1, c.height / 2 + 1);
  ctx.fillStyle = textColor;
  ctx.fillText(text, c.width / 2, c.height / 2);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  const result = { texture: tex, aspect: c.width / c.height };
  if (cacheKey) {
    tex.userData.isCachedBadge = true;
    if (badgeCache.size >= 180) {
      const oldestKey = badgeCache.keys().next().value;
      if (oldestKey !== undefined) {
        badgeCache.delete(oldestKey);
      }
    }
    badgeCache.set(cacheKey, result);
  }
  return result;
}

function drawNameHpBarToCanvas(
  c: HTMLCanvasElement,
  label: string,
  nameColor: string,
  hpRatio: number,
  barColor: string,
  statusLabel?: string
): boolean {
  const ctx = c.getContext('2d')!;
  ctx.font = '700 18px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
  const textW = Math.ceil(ctx.measureText(label).width);
  const targetW = Math.max(128, textW + 24);
  const targetH = statusLabel ? 52 : 36;
  let resized = false;
  if (c.width !== targetW || c.height !== targetH) {
    c.width = targetW;
    c.height = targetH;
    resized = true;
  } else {
    ctx.clearRect(0, 0, targetW, targetH);
  }

  const centerX = targetW / 2;
  let yCursor = 14;

  if (statusLabel) {
    ctx.font = '700 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#090d12';
    ctx.fillText(statusLabel, centerX + 1, yCursor + 1);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(statusLabel, centerX, yCursor);
    yCursor += 15;
  }

  ctx.font = '700 17px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#090d12';
  ctx.fillText(label, centerX + 1, yCursor + 1);
  ctx.fillStyle = nameColor;
  ctx.fillText(label, centerX, yCursor);

  const barW = Math.min(targetW - 14, 108);
  const barH = 7;
  const barX = Math.round(centerX - barW / 2);
  const barY = yCursor + 6;
  ctx.fillStyle = '#090d12';
  ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = barColor;
  ctx.fillRect(barX, barY, Math.round(Math.max(0, Math.min(1, hpRatio)) * barW), barH);
  return resized;
}

export function createNameHpBarTexture(
  label: string,
  nameColor: string,
  hpRatio: number,
  barColor: string,
  statusLabel?: string
): { texture: THREE.CanvasTexture; aspect: number } {
  const c = document.createElement('canvas');
  drawNameHpBarToCanvas(c, label, nameColor, hpRatio, barColor, statusLabel);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return { texture: tex, aspect: c.width / c.height };
}

export function updateOrCreateNameHpBarTexture(
  existingTex: THREE.Texture | null | undefined,
  label: string,
  nameColor: string,
  hpRatio: number,
  barColor: string,
  statusLabel?: string
): { texture: THREE.CanvasTexture; aspect: number; replaced: boolean } {
  if (
    existingTex instanceof THREE.CanvasTexture &&
    existingTex.image instanceof HTMLCanvasElement &&
    !existingTex.userData?.isCachedBadge
  ) {
    const canvas = existingTex.image;
    const prevW = canvas.width;
    const prevH = canvas.height;
    drawNameHpBarToCanvas(canvas, label, nameColor, hpRatio, barColor, statusLabel);
    if (canvas.width === prevW && canvas.height === prevH) {
      existingTex.needsUpdate = true;
      return { texture: existingTex, aspect: canvas.width / canvas.height, replaced: false };
    }
    const fresh = new THREE.CanvasTexture(canvas);
    fresh.colorSpace = THREE.SRGBColorSpace;
    fresh.magFilter = THREE.LinearFilter;
    fresh.minFilter = THREE.LinearFilter;
    fresh.needsUpdate = true;
    existingTex.dispose();
    return { texture: fresh, aspect: canvas.width / canvas.height, replaced: true };
  }
  const created = createNameHpBarTexture(label, nameColor, hpRatio, barColor, statusLabel);
  return { ...created, replaced: true };
}

export type OrganicCharacterFaceVariant =
  | 'hero'
  | 'knight'
  | 'vanguard'
  | 'mage'
  | 'healer'
  | 'merchant'
  | 'guard'
  | 'villager';

export function getOrganicCharacterFaceTexture(
  variant: OrganicCharacterFaceVariant,
  skinHex = '#f5c79c'
): THREE.CanvasTexture {
  const cacheKey = `tl2:face:v3:${variant}:${skinHex}`;
  const cached = textureCache.get(cacheKey);
  if (cached && textureVersions.get(cacheKey) === proceduralVersion) return cached;
  activeRegenerators.set(cacheKey, () => {
    getOrganicCharacterFaceTexture(variant, skinHex);
  });

  const size = 256;
  const [c, ctx] = makeScaledCanvas(size, size, 512);
  ctx.clearRect(0, 0, size, size);

  const eyeY = 98;
  const leftEyeX = 82;
  const rightEyeX = 174;
  const eyeW = 19;
  const eyeH = variant === 'healer' || variant === 'mage' ? 22 : 19;

  // Soft cheek blush / shading + subtle nose shadow (blends smoothly over 3D skin)
  ctx.fillStyle =
    variant === 'healer' || variant === 'villager'
      ? 'rgba(244,114,182,0.22)'
      : 'rgba(180,83,9,0.12)';
  ctx.beginPath();
  ctx.ellipse(58, 134, 20, 9, 0, 0, Math.PI * 2);
  ctx.ellipse(198, 134, 20, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(120,62,20,0.16)';
  ctx.beginPath();
  ctx.ellipse(128, 132, 7, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  // Defined Stylized Anime/ARPG Eyes (upper lash arc, clean sclera, rich iris, pupil, twin catchlights)
  const irisHex =
    variant === 'mage'
      ? '#38bdf8'
      : variant === 'healer'
      ? '#10b981'
      : variant === 'knight'
      ? '#2563eb'
      : variant === 'vanguard' || variant === 'guard'
      ? '#d97706'
      : '#475569';

  for (const ex of [leftEyeX, rightEyeX]) {
    // Crisp sclera
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY + 2, eyeW, eyeH - 2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Rich Iris + darker upper rim
    ctx.fillStyle = irisHex;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY + 2, eyeW * 0.64, eyeH * 0.74, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY + 3, eyeW * 0.34, eyeH * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Defined Upper Eyelash Line
    ctx.strokeStyle = '#1c1917';
    ctx.lineWidth = 6.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY + 1, eyeW + 2, eyeH - 1, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // Subtle lower lid line
    ctx.strokeStyle = 'rgba(41,29,20,0.45)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(ex, eyeY + 3, eyeW * 0.78, eyeH * 0.75, 0, Math.PI * 0.18, Math.PI * 0.82);
    ctx.stroke();

    // Twin specular catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex - 5, eyeY - 5, 4.4, 5.2, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 5, eyeY + 8, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive Eyebrows
  ctx.strokeStyle = variant === 'mage' ? '#1e293b' : variant === 'healer' ? '#5c371b' : '#291d14';
  ctx.lineCap = 'round';
  ctx.lineWidth = variant === 'vanguard' || variant === 'guard' ? 6.5 : 4.8;
  if (variant === 'knight' || variant === 'vanguard' || variant === 'guard') {
    ctx.beginPath();
    ctx.moveTo(56, 62);
    ctx.lineTo(106, 74);
    ctx.moveTo(200, 62);
    ctx.lineTo(150, 74);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(58, 68);
    ctx.quadraticCurveTo(82, 56, 104, 68);
    ctx.moveTo(152, 68);
    ctx.quadraticCurveTo(174, 56, 198, 68);
    ctx.stroke();
  }

  // Battle scar for Knight / Vanguard
  if (variant === 'knight' || variant === 'vanguard') {
    ctx.strokeStyle = 'rgba(153,27,27,0.55)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(188, 66);
    ctx.lineTo(170, 122);
    ctx.stroke();
  }

  // Merchant brass monocle
  if (variant === 'merchant') {
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(rightEyeX, eyeY + 1, 27, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Mustache / goatee shading for Vanguard & Guards
  if (variant === 'vanguard' || variant === 'guard') {
    ctx.fillStyle = variant === 'vanguard' ? '#3b1c0a' : '#334155';
    ctx.beginPath();
    ctx.moveTo(92, 162);
    ctx.quadraticCurveTo(128, 150, 164, 162);
    ctx.quadraticCurveTo(146, 174, 128, 168);
    ctx.quadraticCurveTo(110, 174, 92, 162);
    ctx.fill();
  }

  // Defined Mouth
  ctx.strokeStyle = '#3b2416';
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  if (variant === 'knight' || variant === 'guard') {
    ctx.moveTo(104, 178);
    ctx.quadraticCurveTo(130, 186, 154, 173);
  } else if (variant === 'vanguard') {
    ctx.moveTo(106, 182);
    ctx.quadraticCurveTo(128, 186, 150, 180);
  } else if (variant === 'merchant') {
    ctx.moveTo(98, 174);
    ctx.quadraticCurveTo(128, 194, 158, 174);
  } else {
    ctx.moveTo(104, 176);
    ctx.quadraticCurveTo(128, 188, 152, 176);
  }
  ctx.stroke();

  return upsertCachedTexture(cacheKey, c, true);
}

export type HeroSurfaceKind =
  | 'plate'
  | 'cloth'
  | 'leather'
  | 'wood'
  | 'steel'
  | 'brass'
  | 'cape'
  | 'iron'
  | 'gold'
  | 'obsidian';

/**
 * Neutral-luminance Torchlight II hand-painted surface PBR sets for champions, NPCs, armor, weapons & props.
 * Designed to multiply cleanly with MeshStandardMaterial.color so class & rarity hues stay vibrant.
 */
export function getHeroSurfacePbr(kind: HeroSurfaceKind): PbrTextureSet {
  const mapKey = `tl2:hero:map:${kind}`;
  const bumpKey = `tl2:hero:bump:${kind}`;
  const roughKey = `tl2:hero:rough:${kind}`;
  const cachedMap = textureCache.get(mapKey);
  const cachedBump = textureCache.get(bumpKey);
  const cachedRough = textureCache.get(roughKey);
  if (
    cachedMap &&
    cachedBump &&
    cachedRough &&
    textureVersions.get(mapKey) === proceduralVersion
  ) {
    return { map: cachedMap, bumpMap: cachedBump, roughnessMap: cachedRough };
  }
  activeRegenerators.set(mapKey, () => {
    getHeroSurfacePbr(kind);
  });

  const size = 256;
  const [c, ctx] = makeScaledCanvas(size, size, 1024);
  const [bc, bctx] = makeScaledCanvas(size, size, 1024);
  const [rc, rctx] = makeScaledCanvas(size, size, 1024);
  const rand = seededRand(kind.charCodeAt(0) * 97 + kind.length * 31);

  ctx.fillStyle = '#ebebeb';
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#b4b4b4';
  rctx.fillRect(0, 0, size, size);

  if (kind === 'plate' || kind === 'steel' || kind === 'iron' || kind === 'gold') {
    // Hammered / brushed metallic bevels, battle-scuffed scratches & riveted seams
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, kind === 'iron' ? '#d4d8de' : '#ffffff');
    grad.addColorStop(0.5, kind === 'iron' ? '#aeb4bd' : '#dfdfdf');
    grad.addColorStop(1, kind === 'iron' ? '#8c929c' : '#c4c4c4');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 190; i++) {
      const y = rand() * size;
      const x = rand() * size;
      const w = 22 + rand() * 58;
      ctx.strokeStyle =
        kind === 'gold'
          ? rand() > 0.45
            ? 'rgba(255,252,220,0.34)'
            : 'rgba(148,108,24,0.18)'
          : rand() > 0.48
          ? 'rgba(255,255,255,0.22)'
          : 'rgba(60,68,78,0.18)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w, y + (rand() - 0.5) * 8);
      ctx.stroke();
      bctx.strokeStyle = rand() > 0.5 ? '#9e9e9e' : '#626262';
      bctx.lineWidth = 1.4;
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x + w, y);
      bctx.stroke();
    }

    if (kind === 'plate' || kind === 'gold') {
      ctx.strokeStyle = kind === 'gold' ? 'rgba(130,86,18,0.38)' : 'rgba(40,46,56,0.42)';
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 14, size - 28, size - 28);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)';
      ctx.lineWidth = 2;
      ctx.strokeRect(18, 18, size - 36, size - 36);
      bctx.strokeStyle = '#383838';
      bctx.lineWidth = 4;
      bctx.strokeRect(14, 14, size - 28, size - 28);

      for (const [rx, ry] of [
        [26, 26],
        [size - 26, 26],
        [26, size - 26],
        [size - 26, size - 26],
        [size / 2, 26],
        [size / 2, size - 26],
      ]) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(rx, ry, 5, 0, Math.PI * 2);
        ctx.fill();
        bctx.fillStyle = '#dcdcdc';
        bctx.beginPath();
        bctx.arc(rx, ry, 5, 0, Math.PI * 2);
        bctx.fill();
      }
      rctx.fillStyle = kind === 'gold' ? '#323232' : '#5a5a5a';
      rctx.fillRect(0, 0, size, size);
    } else if (kind === 'iron') {
      paintNoiseSpeckles(bctx, size, rand, 280, ['#555555', '#9d9d9d'], 3, 9, true);
      rctx.fillStyle = '#929292';
      rctx.fillRect(0, 0, size, size);
    } else {
      // Damascus steel blade edge polish
      rctx.fillStyle = '#363636';
      rctx.fillRect(0, 0, size, size);
    }
  } else if (kind === 'obsidian') {
    // Volcanic black-violet obsidian with sharp conchoidal fracture bevels
    ctx.fillStyle = '#2d2638';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#2a2a2a';
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 48; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 16 + rand() * 34;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(92,76,128,0.28)' : 'rgba(18,14,24,0.5)';
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.6);
      ctx.lineTo(x + r * 0.65, y);
      ctx.lineTo(x, y + r * 0.75);
      ctx.lineTo(x - r * 0.55, y + r * 0.15);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(196,181,253,0.25)';
      ctx.lineWidth = 1.4;
      ctx.stroke();

      bctx.strokeStyle = '#d4d4d4';
      bctx.lineWidth = 2;
      bctx.stroke();
      rctx.strokeStyle = '#989898';
      rctx.lineWidth = 2.5;
      rctx.stroke();
    }
  } else if (kind === 'cloth' || kind === 'cape') {
    // Stylized Torchlight II woven brocade fabric with subtle diamond damask & stitched border
    ctx.fillStyle = '#ededed';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 16) {
      ctx.strokeStyle = y % 32 === 0 ? 'rgba(90,90,90,0.12)' : 'rgba(255,255,255,0.18)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    for (let x = 0; x < size; x += 32) {
      for (let y = 0; y < size; y += 32) {
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x + 16, y + 4);
        ctx.lineTo(x + 28, y + 16);
        ctx.lineTo(x + 16, y + 28);
        ctx.lineTo(x + 4, y + 16);
        ctx.closePath();
        ctx.stroke();
        bctx.strokeStyle = '#989898';
        bctx.stroke();
      }
    }
    for (let x = 24; x < size; x += 48) {
      const fGrad = ctx.createLinearGradient(x - 16, 0, x + 16, 0);
      fGrad.addColorStop(0, 'rgba(0,0,0,0)');
      fGrad.addColorStop(0.5, 'rgba(0,0,0,0.16)');
      fGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = fGrad;
      ctx.fillRect(x - 16, 0, 32, size);
    }
  } else if (kind === 'leather') {
    ctx.fillStyle = '#e0d6cc';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(ctx, size, rand, 320, ['rgba(90,70,54,0.16)', 'rgba(255,248,238,0.16)'], 3, 10, true);
    paintNoiseSpeckles(bctx, size, rand, 320, ['#686868', '#989898'], 2, 7, true);
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = 'rgba(255,245,220,0.48)';
    ctx.lineWidth = 2.2;
    ctx.strokeRect(14, 14, size - 28, size - 28);
    ctx.setLineDash([]);
  } else if (kind === 'wood') {
    ctx.fillStyle = '#e6d8c8';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 10) {
      ctx.strokeStyle = rand() > 0.45 ? 'rgba(92,58,30,0.22)' : 'rgba(255,238,210,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.33, y + (rand() - 0.5) * 10, size * 0.66, y + (rand() - 0.5) * 10, size, y);
      ctx.stroke();
      bctx.strokeStyle = rand() > 0.5 ? '#9c9c9c' : '#5e5e5e';
      bctx.stroke();
    }
  } else if (kind === 'brass') {
    ctx.fillStyle = '#f2eadb';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(ctx, size, rand, 180, ['rgba(255,255,255,0.28)', 'rgba(130,96,42,0.18)'], 5, 16, true);
    paintNoiseSpeckles(bctx, size, rand, 180, ['#a2a2a2', '#646464'], 5, 14, true);
    rctx.fillStyle = '#4c4c4c';
    rctx.fillRect(0, 0, size, size);
  }

  const map = upsertCachedTexture(mapKey, c, true);
  const bumpMap = upsertCachedTexture(bumpKey, bc, false);
  const roughnessMap = upsertCachedTexture(roughKey, rc, false);
  return { map, bumpMap, roughnessMap };
}

export type MonsterSurfaceKind = EnemyType;

export interface MonsterPbrTextureSet extends PbrTextureSet {
  emissiveMap?: THREE.CanvasTexture;
}

/**
 * Torchlight II hand-painted 1024x1024 monster surface textures (fur, scales, jelly, chitin, bone, bark, magma, runes).
 */
export function getMonsterSurfacePbr(kind: MonsterSurfaceKind): MonsterPbrTextureSet {
  const mapKey = `tl2:mob:hd:map:${kind}`;
  const bumpKey = `tl2:mob:hd:bump:${kind}`;
  const roughKey = `tl2:mob:hd:rough:${kind}`;
  const emKey = `tl2:mob:hd:em:${kind}`;
  const cachedMap = textureCache.get(mapKey);
  const cachedBump = textureCache.get(bumpKey);
  const cachedRough = textureCache.get(roughKey);
  if (
    cachedMap &&
    cachedBump &&
    cachedRough &&
    textureVersions.get(mapKey) === proceduralVersion
  ) {
    return {
      map: cachedMap,
      bumpMap: cachedBump,
      roughnessMap: cachedRough,
      emissiveMap: textureCache.get(emKey),
    };
  }
  activeRegenerators.set(mapKey, () => {
    getMonsterSurfacePbr(kind);
  });

  const size = 256;
  const [c, ctx] = makeScaledCanvas(size, size, 1024);
  const [bc, bctx] = makeScaledCanvas(size, size, 1024);
  const [rc, rctx] = makeScaledCanvas(size, size, 1024);
  const rand = seededRand(kind.charCodeAt(0) * 131 + kind.charCodeAt(kind.length - 1) * 43 + kind.length * 19);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);
  rctx.fillStyle = '#c4c4c4';
  rctx.fillRect(0, 0, size, size);

  let emissiveCanvas: HTMLCanvasElement | null = null;

  if (kind === 'wolf' || kind === 'fenrir' || kind === 'tiger' || kind === 'boar' || kind === 'chimera') {
    const baseHex =
      kind === 'fenrir'
        ? '#5b7ea6'
        : kind === 'tiger'
        ? '#d97706'
        : kind === 'boar'
        ? '#4d3326'
        : kind === 'chimera'
        ? '#9a622a'
        : '#616670';
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 640; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const len = 10 + rand() * 18;
      const ang = (rand() - 0.5) * 0.45;
      if (kind === 'fenrir') {
        ctx.strokeStyle =
          rand() > 0.6 ? 'rgba(224,242,254,0.56)' : rand() > 0.25 ? 'rgba(125,211,252,0.42)' : 'rgba(30,58,95,0.52)';
      } else if (kind === 'tiger') {
        ctx.strokeStyle =
          rand() > 0.65 ? 'rgba(254,215,170,0.45)' : rand() > 0.2 ? 'rgba(245,158,11,0.55)' : 'rgba(120,53,15,0.45)';
      } else if (kind === 'boar') {
        ctx.strokeStyle = rand() > 0.55 ? 'rgba(120,82,58,0.52)' : 'rgba(38,24,18,0.62)';
      } else {
        ctx.strokeStyle =
          rand() > 0.65 ? 'rgba(212,216,226,0.48)' : rand() > 0.25 ? 'rgba(82,88,98,0.52)' : 'rgba(34,36,42,0.52)';
      }
      ctx.lineWidth = kind === 'boar' ? 2.8 : 2.3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(ang) * len, y + Math.cos(ang) * len);
      ctx.stroke();

      bctx.strokeStyle = rand() > 0.5 ? '#b4b4b4' : '#525252';
      bctx.lineWidth = 2;
      bctx.beginPath();
      bctx.moveTo(x, y);
      bctx.lineTo(x + Math.sin(ang) * len, y + Math.cos(ang) * len);
      bctx.stroke();
    }
    if (kind === 'tiger') {
      // Bold jagged black tiger stripes
      ctx.strokeStyle = 'rgba(20,16,14,0.88)';
      ctx.lineCap = 'round';
      for (let s = 0; s < 7; s++) {
        const sy = 18 + s * 36;
        ctx.lineWidth = 6 + rand() * 5;
        ctx.beginPath();
        ctx.moveTo(0, sy);
        ctx.bezierCurveTo(size * 0.3, sy + (rand() - 0.5) * 26, size * 0.68, sy + (rand() - 0.5) * 26, size, sy + 6);
        ctx.stroke();
      }
    } else if (kind === 'chimera') {
      // Mottled crimson-gold scale accents along haunches
      paintNoiseSpeckles(ctx, size, rand, 120, ['rgba(185,28,28,0.4)', 'rgba(245,158,11,0.35)'], 6, 16, true);
    }
  } else if (kind === 'slime') {
    // Glossy translucent emerald-cyan gel with floating suspended air bubbles
    const g = ctx.createRadialGradient(size * 0.5, size * 0.45, 16, size * 0.5, size * 0.5, size * 0.7);
    g.addColorStop(0, '#6ee7b7');
    g.addColorStop(0.55, '#10b981');
    g.addColorStop(1, '#047857');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#181818';
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 65; i++) {
      const bx = rand() * size;
      const by = rand() * size;
      const br = 4 + rand() * 14;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(209,250,229,0.42)' : 'rgba(6,78,59,0.24)';
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
      ctx.beginPath();
      ctx.arc(bx - br * 0.3, by - br * 0.3, br * 0.25, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#9a9a9a';
      bctx.beginPath();
      bctx.arc(bx, by, br * 0.85, 0, Math.PI * 2);
      bctx.fill();
    }
  } else if (kind === 'mimic') {
    // Reinforced dark oak planks + wrought iron straps + gilded trim
    ctx.fillStyle = '#5c3820';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? 'rgba(138,88,48,0.45)' : 'rgba(40,22,12,0.35)';
      ctx.fillRect(0, y + 2, size, 28);
      ctx.fillStyle = 'rgba(24,12,8,0.65)';
      ctx.fillRect(0, y, size, 3);
      bctx.fillStyle = '#3c3c3c';
      bctx.fillRect(0, y, size, 3);
    }
    ctx.fillStyle = '#334155';
    ctx.fillRect(22, 0, 26, size);
    ctx.fillRect(size - 48, 0, 26, size);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 4;
    ctx.strokeRect(24, 2, 22, size - 4);
    ctx.strokeRect(size - 46, 2, 22, size - 4);
    rctx.fillStyle = '#707070';
    rctx.fillRect(0, 0, size, size);
  } else if (kind === 'spider' || kind === 'scorpion' || kind === 'wasp') {
    // Glossy segmented insect exoskeleton chitin
    ctx.fillStyle = kind === 'wasp' ? '#ca8a04' : kind === 'scorpion' ? '#581c28' : '#231d32';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#323232';
    rctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 28) {
      if (kind === 'wasp' && (Math.floor(y / 28) % 2 === 1)) {
        ctx.fillStyle = '#18181b';
        ctx.fillRect(0, y, size, 26);
      } else {
        ctx.fillStyle = kind === 'scorpion' ? 'rgba(153,27,54,0.45)' : kind === 'wasp' ? 'rgba(250,204,21,0.38)' : 'rgba(67,56,102,0.42)';
        ctx.fillRect(0, y + 2, size, 22);
      }
      ctx.fillStyle = 'rgba(10,8,14,0.72)';
      ctx.fillRect(0, y, size, 3.5);
      bctx.fillStyle = '#363636';
      bctx.fillRect(0, y, size, 4);
      bctx.fillStyle = '#a8a8a8';
      bctx.fillRect(0, y + 5, size, 20);
    }
    if (kind === 'spider') {
      // Crimson hourglass/widow markings
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.35);
      ctx.lineTo(size * 0.62, size * 0.22);
      ctx.lineTo(size * 0.38, size * 0.22);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.35);
      ctx.lineTo(size * 0.62, size * 0.48);
      ctx.lineTo(size * 0.38, size * 0.48);
      ctx.closePath();
      ctx.fill();
    }
    paintNoiseSpeckles(ctx, size, rand, 180, ['rgba(255,255,255,0.16)', 'rgba(0,0,0,0.22)'], 2, 8, true);
  } else if (kind === 'goblin' || kind === 'orc') {
    const isOrc = kind === 'orc';
    ctx.fillStyle = isOrc ? '#3f6236' : '#477c43';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      420,
      isOrc
        ? ['rgba(78,124,62,0.48)', 'rgba(26,48,26,0.52)', 'rgba(132,160,92,0.32)']
        : ['rgba(96,154,72,0.48)', 'rgba(34,62,36,0.48)', 'rgba(138,180,88,0.34)'],
      6,
      24,
      true
    );
    paintNoiseSpeckles(bctx, size, rand, 320, ['#9c9c9c', '#5e5e5e'], 4, 14, true);
    ctx.strokeStyle = isOrc ? 'rgba(248,113,113,0.42)' : 'rgba(220,38,38,0.45)';
    ctx.lineWidth = isOrc ? 8 : 6;
    for (let s = 0; s < (isOrc ? 4 : 5); s++) {
      const sy = 36 + s * 46;
      ctx.beginPath();
      ctx.moveTo(18, sy);
      ctx.lineTo(size - 18, sy + 14);
      ctx.stroke();
    }
  } else if (kind === 'kobold') {
    ctx.fillStyle = '#993822';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(ctx, size, rand, 360, ['rgba(217,119,6,0.36)', 'rgba(69,20,14,0.48)'], 5, 18, true);
    paintNoiseSpeckles(bctx, size, rand, 280, ['#9a9a9a', '#555555'], 3, 12, true);
  } else if (kind === 'archer' || kind === 'skeleton') {
    // Aged bleached bone grain & dark crack striations
    ctx.fillStyle = '#d6d0c4';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(ctx, size, rand, 260, ['rgba(120,108,90,0.28)', 'rgba(255,252,244,0.34)'], 5, 22, true);
    for (let i = 0; i < 42; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.strokeStyle = 'rgba(54,48,40,0.48)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 38, y + (rand() - 0.5) * 38);
      ctx.stroke();
      bctx.strokeStyle = '#383838';
      bctx.stroke();
    }
  } else if (kind === 'golem' || kind === 'demon_king' || kind === 'demon' || kind === 'elemental') {
    const isDemon = kind === 'demon_king' || kind === 'demon';
    const isElem = kind === 'elemental';
    ctx.fillStyle = isElem ? '#1e293b' : isDemon ? '#7c1d1d' : '#423e3b';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      360,
      isElem
        ? ['rgba(15,23,42,0.55)', 'rgba(56,189,248,0.32)']
        : isDemon
        ? ['rgba(42,10,12,0.55)', 'rgba(185,28,28,0.42)']
        : ['rgba(28,26,24,0.55)', 'rgba(108,100,94,0.45)'],
      6,
      24,
      true
    );
    paintNoiseSpeckles(bctx, size, rand, 320, ['#484848', '#b8b8b8'], 4, 16, true);

    const [ec, ectx] = makeScaledCanvas(size, size, 1024);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, size, size);
    emissiveCanvas = ec;

    for (let i = 0; i < 24; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      ctx.strokeStyle = isElem ? '#67e8f9' : isDemon ? '#fbbf24' : '#f97316';
      ctx.lineWidth = 3.2;
      ectx.strokeStyle = isElem ? '#22d3ee' : isDemon ? '#f59e0b' : '#fb923c';
      ectx.lineWidth = 3.4;
      bctx.strokeStyle = '#1f1f1f';
      bctx.lineWidth = 4;
      ctx.beginPath();
      ectx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      ectx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let seg = 0; seg < 5; seg++) {
        cx += (rand() - 0.5) * 52;
        cy += (rand() - 0.5) * 52;
        ctx.lineTo(cx, cy);
        ectx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      ectx.stroke();
      bctx.stroke();
    }
  } else if (kind === 'necromancer' || kind === 'lich' || kind === 'wraith') {
    const isLich = kind === 'lich';
    const isWraith = kind === 'wraith';
    ctx.fillStyle = isLich ? '#271447' : isWraith ? '#1e1b4b' : '#241c36';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(
      ctx,
      size,
      rand,
      300,
      isWraith
        ? ['rgba(129,140,248,0.28)', 'rgba(15,23,42,0.55)']
        : ['rgba(16,12,26,0.5)', 'rgba(76,29,149,0.28)'],
      6,
      22,
      true
    );
    ctx.strokeStyle = isLich ? 'rgba(56,189,248,0.68)' : isWraith ? 'rgba(165,180,252,0.56)' : 'rgba(192,132,252,0.52)';
    ctx.lineWidth = 3;
    ctx.strokeRect(18, 18, size - 36, size - 36);
    for (let x = 28; x < size - 28; x += 36) {
      ctx.beginPath();
      ctx.arc(x + 12, size - 32, 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (isLich) {
      const [ec, ectx] = makeScaledCanvas(size, size, 1024);
      ectx.fillStyle = '#000000';
      ectx.fillRect(0, 0, size, size);
      ectx.strokeStyle = '#38bdf8';
      ectx.lineWidth = 3;
      ectx.strokeRect(18, 18, size - 36, size - 36);
      emissiveCanvas = ec;
    }
  } else if (kind === 'warden' || kind === 'dark_knight') {
    const isDk = kind === 'dark_knight';
    ctx.fillStyle = isDk ? '#1c1f29' : '#332e2c';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(ctx, size, rand, 280, ['rgba(20,18,18,0.5)', 'rgba(116,108,104,0.34)'], 5, 18, true);
    ctx.strokeStyle = isDk ? '#a855f7' : '#ef4444';
    ctx.lineWidth = 3;
    ctx.strokeRect(16, 16, size - 32, size - 32);
    bctx.strokeStyle = '#303030';
    bctx.lineWidth = 4;
    bctx.strokeRect(16, 16, size - 32, size - 32);
    rctx.fillStyle = isDk ? '#444444' : '#585858';
    rctx.fillRect(0, 0, size, size);
  } else if (kind === 'treant') {
    // Deeply furrowed ancient bark with bioluminescent emerald moss veins
    ctx.fillStyle = '#4a301a';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 260; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const h = 28 + rand() * 72;
      const curve = (rand() - 0.5) * 14;
      const light = rand() > 0.45;
      ctx.strokeStyle = light ? 'rgba(128,88,48,0.58)' : 'rgba(24,14,6,0.7)';
      ctx.lineWidth = 2.6 + rand() * 3.8;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + curve, y + h * 0.5, x + curve * 0.3, y + h);
      ctx.stroke();
      bctx.strokeStyle = light ? '#c4c4c4' : '#303030';
      bctx.lineWidth = ctx.lineWidth;
      bctx.stroke();
    }
    paintNoiseSpeckles(ctx, size, rand, 150, ['rgba(52,211,153,0.45)', 'rgba(16,185,129,0.35)'], 4, 14, true);
  } else if (kind === 'raven') {
    ctx.fillStyle = '#1b193f';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size; y += 22) {
      for (let x = y % 44 === 0 ? 0 : 14; x < size; x += 28) {
        ctx.fillStyle = rand() > 0.5 ? '#272356' : '#14132e';
        ctx.beginPath();
        ctx.ellipse(x + 12, y + 12, 14, 18, 0.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(129,140,248,0.35)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(x + 12, y);
        ctx.lineTo(x + 12, y + 24);
        ctx.stroke();
        bctx.fillStyle = '#a8a8a8';
        bctx.beginPath();
        bctx.ellipse(x + 12, y + 12, 12, 16, 0.15, 0, Math.PI * 2);
        bctx.fill();
      }
    }
    rctx.fillStyle = '#727272';
    rctx.fillRect(0, 0, size, size);
  } else if (kind === 'gargoyle') {
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 0, size, size);
    paintNoiseSpeckles(ctx, size, rand, 360, ['rgba(30,41,59,0.48)', 'rgba(148,163,184,0.38)', 'rgba(72,118,64,0.32)'], 5, 20, true);
    paintNoiseSpeckles(bctx, size, rand, 320, ['#525252', '#b0b0b0'], 4, 14, true);
  } else {
    // Wyvern / Dragon / Lizardman overlapping diamond scales
    const isDragon = kind === 'dragon';
    const isLizard = kind === 'lizardman';
    ctx.fillStyle = isLizard ? '#1b4d3e' : isDragon ? '#581010' : '#7c201d';
    ctx.fillRect(0, 0, size, size);
    for (let y = 0; y < size + 24; y += 22) {
      for (let x = y % 44 === 0 ? 0 : 14; x < size + 24; x += 28) {
        ctx.fillStyle = isLizard
          ? rand() > 0.45 ? '#10b981' : '#065f46'
          : rand() > 0.45
          ? isDragon ? '#7f1d1d' : '#991b1b'
          : isDragon ? '#450a0a' : '#651616';
        ctx.beginPath();
        ctx.moveTo(x, y - 12);
        ctx.lineTo(x + 13, y);
        ctx.lineTo(x, y + 14);
        ctx.lineTo(x - 13, y);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isLizard
          ? 'rgba(167,243,208,0.36)'
          : isDragon
          ? 'rgba(251,191,36,0.42)'
          : 'rgba(245,158,11,0.3)';
        ctx.lineWidth = 1.6;
        ctx.stroke();

        bctx.fillStyle = '#bdbdbd';
        bctx.beginPath();
        bctx.moveTo(x, y - 10);
        bctx.lineTo(x + 11, y);
        bctx.lineTo(x, y + 12);
        bctx.lineTo(x - 11, y);
        bctx.closePath();
        bctx.fill();
      }
    }
    rctx.fillStyle = '#787878';
    rctx.fillRect(0, 0, size, size);
  }

  const map = upsertCachedTexture(mapKey, c, true);
  const bumpMap = upsertCachedTexture(bumpKey, bc, false);
  const roughnessMap = upsertCachedTexture(roughKey, rc, false);
  let emissiveMap: THREE.CanvasTexture | undefined;
  if (emissiveCanvas) {
    emissiveMap = upsertCachedTexture(emKey, emissiveCanvas, true);
  }
  return { map, bumpMap, roughnessMap, emissiveMap };
}

export type MonsterElementVariant = 'fire' | 'ice' | 'lightning' | 'wind' | 'void';

/**
 * Generates 1024x1024 elemental variant PBR sets (magma cracks for fire, crystalline frost facets for ice, etc.).
 */
export function getElementalMonsterPbr(
  kind: MonsterSurfaceKind,
  element?: MonsterElementVariant | null
): MonsterPbrTextureSet {
  if (!element) return getMonsterSurfacePbr(kind);

  const mapKey = `tl2:mob:hd:el:map:${kind}:${element}`;
  const bumpKey = `tl2:mob:hd:el:bump:${kind}:${element}`;
  const roughKey = `tl2:mob:hd:el:rough:${kind}:${element}`;
  const emKey = `tl2:mob:hd:el:em:${kind}:${element}`;
  const cachedMap = textureCache.get(mapKey);
  const cachedBump = textureCache.get(bumpKey);
  const cachedRough = textureCache.get(roughKey);
  if (
    cachedMap &&
    cachedBump &&
    cachedRough &&
    textureVersions.get(mapKey) === proceduralVersion
  ) {
    return {
      map: cachedMap,
      bumpMap: cachedBump,
      roughnessMap: cachedRough,
      emissiveMap: textureCache.get(emKey),
    };
  }
  activeRegenerators.set(mapKey, () => {
    getElementalMonsterPbr(kind, element);
  });

  const base = getMonsterSurfacePbr(kind);
  const size = 256;
  const [c, ctx] = makeScaledCanvas(size, size, 1024);
  const [bc, bctx] = makeScaledCanvas(size, size, 1024);
  const [rc, rctx] = makeScaledCanvas(size, size, 1024);
  const [ec, ectx] = makeScaledCanvas(size, size, 1024);
  const rand = seededRand(kind.charCodeAt(0) * 71 + element.charCodeAt(0) * 193);

  ctx.drawImage(base.map.image as HTMLCanvasElement, 0, 0, size, size);
  bctx.drawImage(base.bumpMap.image as HTMLCanvasElement, 0, 0, size, size);
  rctx.drawImage(base.roughnessMap.image as HTMLCanvasElement, 0, 0, size, size);

  ectx.fillStyle = '#000000';
  ectx.fillRect(0, 0, size, size);
  if (base.emissiveMap) {
    ectx.drawImage(base.emissiveMap.image as HTMLCanvasElement, 0, 0, size, size);
  }

  if (element === 'fire') {
    // Charred basalt glaze + glowing molten magma fissure cracks
    ctx.fillStyle = 'rgba(36, 12, 8, 0.45)';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 28; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      ctx.strokeStyle = i % 3 === 0 ? '#fde047' : '#f97316';
      ctx.lineWidth = 2.6 + rand() * 1.8;
      ectx.strokeStyle = i % 3 === 0 ? '#fef08a' : '#ff6b1a';
      ectx.lineWidth = 3.2 + rand() * 2.0;
      bctx.strokeStyle = '#181818';
      bctx.lineWidth = 4.2;

      ctx.beginPath();
      ectx.beginPath();
      bctx.beginPath();
      ctx.moveTo(cx, cy);
      ectx.moveTo(cx, cy);
      bctx.moveTo(cx, cy);
      for (let seg = 0; seg < 6; seg++) {
        cx += (rand() - 0.5) * 48;
        cy += (rand() - 0.5) * 48;
        ctx.lineTo(cx, cy);
        ectx.lineTo(cx, cy);
        bctx.lineTo(cx, cy);
      }
      ctx.stroke();
      ectx.stroke();
      bctx.stroke();
    }
  } else if (element === 'ice') {
    // Translucent glacial crystal facets & icy cyan refraction veins
    ctx.fillStyle = 'rgba(186, 230, 253, 0.56)';
    ctx.fillRect(0, 0, size, size);
    rctx.fillStyle = '#242424';
    rctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 42; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 14 + rand() * 32;
      ctx.fillStyle = rand() > 0.45 ? 'rgba(224,242,254,0.42)' : 'rgba(56,189,248,0.34)';
      ctx.beginPath();
      ctx.moveTo(x, y - r * 0.7);
      ctx.lineTo(x + r * 0.6, y);
      ctx.lineTo(x, y + r * 0.75);
      ctx.lineTo(x - r * 0.6, y + r * 0.1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ectx.strokeStyle = 'rgba(125,211,252,0.58)';
      ectx.lineWidth = 1.6;
      ectx.stroke();
      bctx.strokeStyle = '#ececec';
      bctx.lineWidth = 2.4;
      bctx.stroke();
    }
  } else {
    const veinCol =
      element === 'lightning'
        ? '#facc15'
        : element === 'wind'
        ? '#34d399'
        : '#c084fc';
    ctx.fillStyle =
      element === 'lightning'
        ? 'rgba(50,42,10,0.26)'
        : element === 'wind'
        ? 'rgba(12,56,42,0.26)'
        : 'rgba(38,14,66,0.32)';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 18; i++) {
      let cx = rand() * size;
      let cy = rand() * size;
      ectx.strokeStyle = veinCol;
      ectx.lineWidth = 2.4;
      ctx.strokeStyle = veinCol;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ectx.beginPath();
      ctx.moveTo(cx, cy);
      ectx.moveTo(cx, cy);
      for (let seg = 0; seg < 4; seg++) {
        cx += (rand() - 0.5) * 44;
        cy += (rand() - 0.5) * 44;
        ctx.lineTo(cx, cy);
        ectx.lineTo(cx, cy);
      }
      ctx.stroke();
      ectx.stroke();
    }
  }

  const map = upsertCachedTexture(mapKey, c, true);
  const bumpMap = upsertCachedTexture(bumpKey, bc, false);
  const roughnessMap = upsertCachedTexture(roughKey, rc, false);
  const emissiveMap = upsertCachedTexture(emKey, ec, true);
  return { map, bumpMap, roughnessMap, emissiveMap };
}

export type MagicSigilElement =
  | 'fire'
  | 'ice'
  | 'lightning'
  | 'holy'
  | 'void'
  | 'earth'
  | 'martial';

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  sides: number,
  rotOffset = 0
) {
  ctx.beginPath();
  for (let i = 0; i <= sides; i++) {
    const a = rotOffset + (i * Math.PI * 2) / sides;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}

function drawArcaneGlyph(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  angle: number,
  seed: number
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle + Math.PI / 2);
  ctx.beginPath();
  const s = size;
  const kind = seed % 6;
  if (kind === 0) {
    ctx.moveTo(0, -s);
    ctx.lineTo(0, s);
    ctx.moveTo(-s * 0.65, -s * 0.35);
    ctx.lineTo(s * 0.65, s * 0.15);
    ctx.moveTo(-s * 0.45, s * 0.65);
    ctx.lineTo(s * 0.45, s * 0.65);
  } else if (kind === 1) {
    ctx.moveTo(-s * 0.6, s);
    ctx.lineTo(0, -s);
    ctx.lineTo(s * 0.6, s);
    ctx.moveTo(-s * 0.4, s * 0.1);
    ctx.lineTo(s * 0.4, s * 0.1);
  } else if (kind === 2) {
    ctx.arc(0, -s * 0.25, s * 0.42, 0, Math.PI * 2);
    ctx.moveTo(0, s * 0.18);
    ctx.lineTo(0, s);
    ctx.moveTo(-s * 0.5, s * 0.65);
    ctx.lineTo(s * 0.5, s * 0.65);
  } else if (kind === 3) {
    ctx.moveTo(-s * 0.6, -s * 0.8);
    ctx.lineTo(s * 0.6, 0);
    ctx.lineTo(-s * 0.6, s * 0.8);
    ctx.moveTo(s * 0.2, -s * 0.8);
    ctx.lineTo(s * 0.2, s * 0.8);
  } else if (kind === 4) {
    ctx.moveTo(0, -s);
    ctx.lineTo(s * 0.6, 0);
    ctx.lineTo(0, s);
    ctx.lineTo(-s * 0.6, 0);
    ctx.closePath();
  } else {
    ctx.moveTo(-s * 0.55, -s);
    ctx.lineTo(s * 0.55, -s);
    ctx.moveTo(0, -s);
    ctx.lineTo(0, s);
    ctx.moveTo(-s * 0.6, s * 0.35);
    ctx.lineTo(0, s);
    ctx.lineTo(s * 0.6, s * 0.35);
  }
  ctx.stroke();
  ctx.restore();
}

/**
 * Generates crisp 1024x1024 anime-style magic circle textures (white+alpha so material.color tints cleanly).
 */
export function createMagicSigilTexture(element: MagicSigilElement): THREE.CanvasTexture {
  const key = `sigil:${element}`;
  const cached = textureCache.get(key);
  if (cached && textureVersions.get(key) === proceduralVersion) return cached;
  activeRegenerators.set(key, () => {
    createMagicSigilTexture(element);
  });

  const size = 1024;
  const [c, ctx] = makeScaledCanvas(size, size, 1024);
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Subtle radial outer aura
  const auraGrad = ctx.createRadialGradient(cx, cy, size * 0.08, cx, cy, size * 0.49);
  auraGrad.addColorStop(0, 'rgba(255,255,255,0.22)');
  auraGrad.addColorStop(0.65, 'rgba(255,255,255,0.08)');
  auraGrad.addColorStop(0.88, 'rgba(255,255,255,0.16)');
  auraGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.shadowColor = 'rgba(255,255,255,0.85)';
  ctx.shadowBlur = 10;

  // Outer dual concentric rings
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(cx, cy, 472, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 452, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 384, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 366, 0, Math.PI * 2);
  ctx.stroke();

  // Graduation degree ticks between outer and inner rings
  ctx.shadowBlur = 4;
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI * 2) / 72;
    const major = i % 6 === 0;
    const r0 = major ? 446 : 454;
    const r1 = 472;
    ctx.lineWidth = major ? 4.5 : 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Arcane rune inscription ring (24 custom glyphs)
  ctx.lineWidth = 3.2;
  const runeCount = 24;
  const elemSeed = element.charCodeAt(0) * 13 + element.charCodeAt(element.length - 1);
  for (let i = 0; i < runeCount; i++) {
    const a = (i * Math.PI * 2) / runeCount;
    const rx = cx + Math.cos(a) * 418;
    const ry = cy + Math.sin(a) * 418;
    drawArcaneGlyph(ctx, rx, ry, 16, a, i + elemSeed);
  }

  // 12 cardinal node circles on outer rim
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const nx = cx + Math.cos(a) * 375;
    const ny = cy + Math.sin(a) * 375;
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : 'rgba(255,255,255,0.7)';
    ctx.beginPath();
    ctx.arc(nx, ny, i % 3 === 0 ? 9 : 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Element-specific sacred central geometry
  ctx.shadowBlur = 12;
  ctx.strokeStyle = 'rgba(255,255,255,0.96)';

  if (element === 'fire') {
    // Hexagram + flame petal rings + inner triad
    ctx.lineWidth = 6;
    drawPolygon(ctx, cx, cy, 355, 3, -Math.PI / 2);
    drawPolygon(ctx, cx, cy, 355, 3, Math.PI / 2);
    ctx.lineWidth = 3.5;
    drawPolygon(ctx, cx, cy, 240, 6, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 260, cy + Math.sin(a) * 260, 48, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    drawPolygon(ctx, cx, cy, 140, 3, -Math.PI / 2);
  } else if (element === 'ice') {
    // 6-fold crystalline snowflake star + hexagon diamond lattice
    ctx.lineWidth = 5;
    drawPolygon(ctx, cx, cy, 358, 6, 0);
    drawPolygon(ctx, cx, cy, 310, 6, Math.PI / 6);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const x1 = cx + Math.cos(a) * 362;
      const y1 = cy + Math.sin(a) * 362;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      // Crystalline branch chevrons
      for (const dist of [190, 275]) {
        const bx = cx + Math.cos(a) * dist;
        const by = cy + Math.sin(a) * dist;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(bx + Math.cos(a + 0.75) * 42, by + Math.sin(a + 0.75) * 42);
        ctx.lineTo(bx, by);
        ctx.lineTo(bx + Math.cos(a - 0.75) * 42, by + Math.sin(a - 0.75) * 42);
        ctx.stroke();
      }
    }
  } else if (element === 'lightning') {
    // Twin overlapping squares (8-point thunder star) + jagged arcs
    ctx.lineWidth = 6;
    drawPolygon(ctx, cx, cy, 355, 4, 0);
    drawPolygon(ctx, cx, cy, 355, 4, Math.PI / 4);
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI * 2) / 8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 110, cy + Math.sin(a) * 110);
      ctx.lineTo(cx + Math.cos(a + 0.14) * 230, cy + Math.sin(a + 0.14) * 230);
      ctx.lineTo(cx + Math.cos(a - 0.08) * 355, cy + Math.sin(a - 0.08) * 355);
      ctx.stroke();
    }
  } else if (element === 'holy') {
    // 12-petal angelic rose + nested octagram + radiant cross
    ctx.lineWidth = 4.5;
    drawPolygon(ctx, cx, cy, 352, 4, 0);
    drawPolygon(ctx, cx, cy, 352, 4, Math.PI / 4);
    ctx.lineWidth = 3.5;
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI * 2) / 12;
      ctx.beginPath();
      ctx.ellipse(
        cx + Math.cos(a) * 215,
        cy + Math.sin(a) * 215,
        84,
        28,
        a,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 170, cy);
    ctx.lineTo(cx + 170, cy);
    ctx.moveTo(cx, cy - 170);
    ctx.lineTo(cx, cy + 170);
    ctx.stroke();
  } else if (element === 'void') {
    // 5-point occult pentagram + crescent lunar nodes + eccentric dual orbits
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    for (let i = 0; i <= 5; i++) {
      const idx = (i * 2) % 5;
      const a = -Math.PI / 2 + (idx * Math.PI * 2) / 5;
      const x = cx + Math.cos(a) * 355;
      const y = cy + Math.sin(a) * 355;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.lineWidth = 3.5;
    drawPolygon(ctx, cx, cy, 355, 5, -Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 255, cy + Math.sin(a) * 255, 42, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (element === 'earth') {
    // Heavy bastion octagon + double fortress squares + 4 anchor pillars
    ctx.lineWidth = 7;
    drawPolygon(ctx, cx, cy, 355, 8, Math.PI / 8);
    ctx.lineWidth = 5;
    drawPolygon(ctx, cx, cy, 315, 4, 0);
    drawPolygon(ctx, cx, cy, 240, 4, Math.PI / 4);
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI * 2) / 4;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 285, cy + Math.sin(a) * 285, 36, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // Martial kinetic seal: twin crescent blades + 4 strike chevrons
    ctx.lineWidth = 6;
    drawPolygon(ctx, cx, cy, 350, 4, Math.PI / 4);
    ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI * 2) / 4;
      ctx.beginPath();
      ctx.arc(cx, cy, 290, a - 0.42, a + 0.42);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a - 0.25) * 185, cy + Math.sin(a - 0.25) * 185);
      ctx.lineTo(cx + Math.cos(a) * 340, cy + Math.sin(a) * 340);
      ctx.lineTo(cx + Math.cos(a + 0.25) * 185, cy + Math.sin(a + 0.25) * 185);
      ctx.stroke();
    }
  }

  // Inner core circles
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, cy, 138, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, 96, 0, Math.PI * 2);
  ctx.stroke();

  return upsertCachedTexture(key, c, true);
}

/**
 * Crisp 1024x1024 bright cyan transparent magic circle texture for the hero's casting hand:
 * concentric fine rings, degree ticks, 6-point & 8-point geometric stars, and runic symbols.
 */
export function createHandMagicCircleTexture(): THREE.CanvasTexture {
  const key = 'hand:magic_circle:cyan:1024';
  const cached = textureCache.get(key);
  if (cached && textureVersions.get(key) === proceduralVersion) return cached;
  activeRegenerators.set(key, () => {
    createHandMagicCircleTexture();
  });

  const size = 1024;
  const [c, ctx] = makeScaledCanvas(size, size, 1024);
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Luminous soft cyan core & halo
  const aura = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.49);
  aura.addColorStop(0, 'rgba(165, 243, 252, 0.34)');
  aura.addColorStop(0.35, 'rgba(34, 211, 238, 0.16)');
  aura.addColorStop(0.75, 'rgba(34, 211, 238, 0.06)');
  aura.addColorStop(0.9, 'rgba(34, 211, 238, 0.18)');
  aura.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#67e8f9';
  ctx.fillStyle = '#a5f3fc';
  ctx.shadowColor = '#22d3ee';
  ctx.shadowBlur = 12;

  // Fine concentric outer & inner rings
  for (const [r, lw, col] of [
    [474, 5.5, '#67e8f9'],
    [454, 2.5, '#a5f3fc'],
    [392, 4.5, '#22d3ee'],
    [372, 2.2, '#cffafe'],
    [250, 3.0, '#67e8f9'],
    [138, 3.5, '#a5f3fc'],
    [82, 2.4, '#cffafe'],
  ] as Array<[number, number, string]>) {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Degree graduation ticks
  ctx.shadowBlur = 6;
  for (let i = 0; i < 72; i++) {
    const a = (i * Math.PI * 2) / 72;
    const major = i % 6 === 0;
    ctx.strokeStyle = major ? '#cffafe' : '#22d3ee';
    ctx.lineWidth = major ? 4 : 1.8;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (major ? 448 : 458), cy + Math.sin(a) * (major ? 448 : 458));
    ctx.lineTo(cx + Math.cos(a) * 474, cy + Math.sin(a) * 474);
    ctx.stroke();
  }

  // 24 sharp glowing runic glyphs in outer band
  ctx.strokeStyle = '#a5f3fc';
  ctx.lineWidth = 3.2;
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI * 2) / 24;
    drawArcaneGlyph(ctx, cx + Math.cos(a) * 423, cy + Math.sin(a) * 423, 15, a, i * 3 + 1);
  }

  // Geometric stars: hexagram (6-point) + octagram (8-point)
  ctx.shadowBlur = 10;
  ctx.strokeStyle = '#67e8f9';
  ctx.lineWidth = 4.2;
  drawPolygon(ctx, cx, cy, 370, 3, -Math.PI / 2);
  drawPolygon(ctx, cx, cy, 370, 3, Math.PI / 2);

  ctx.strokeStyle = '#22d3ee';
  ctx.lineWidth = 2.6;
  drawPolygon(ctx, cx, cy, 326, 4, 0);
  drawPolygon(ctx, cx, cy, 326, 4, Math.PI / 4);

  // Cardinal jewel nodes on star intersections
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const nx = cx + Math.cos(a) * 372;
    const ny = cy + Math.sin(a) * 372;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#67e8f9';
    ctx.beginPath();
    ctx.arc(nx, ny, i % 2 === 0 ? 7 : 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  return upsertCachedTexture(key, c, true);
}

export function getBeamEnergyTexture(): THREE.CanvasTexture {
  const key = 'vfx:beam_energy:512x256';
  const cached = textureCache.get(key);
  if (cached && textureVersions.get(key) === proceduralVersion) return cached;
  activeRegenerators.set(key, () => {
    getBeamEnergyTexture();
  });

  const w = 512;
  const h = 256;
  const [c, ctx] = makeScaledCanvas(w, h, 512, 256);
  ctx.clearRect(0, 0, w, h);

  // Horizontal base luminous band (U = circumference around cylinder, V = along beam length)
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  bg.addColorStop(0.5, 'rgba(255, 255, 255, 0.42)');
  bg.addColorStop(1, 'rgba(255, 255, 255, 0.14)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Seamless looping sine plasma ribbons running vertically along V (beam axis)
  for (let lane = 0; lane < 7; lane++) {
    const baseX = ((lane + 0.5) / 7) * w;
    const amp = 18 + (lane % 3) * 10;
    const freq = (1 + (lane % 2)) * Math.PI * 2;
    ctx.strokeStyle = lane % 2 === 0 ? 'rgba(255, 255, 255, 0.85)' : 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = lane % 2 === 0 ? 10 : 6;
    ctx.beginPath();
    for (let y = 0; y <= h; y += 8) {
      const t = y / h;
      const x = (baseX + Math.sin(t * freq + lane * 1.1) * amp + w) % w;
      if (y === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Soft plasma flecks
  for (let i = 0; i < 64; i++) {
    const sx = ((i * 83) % w);
    const sy = ((i * 137) % h);
    const sr = 3 + (i % 4) * 2.5;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.ellipse(sx, sy, sr * 0.55, sr * 1.9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const existing = textureCache.get(key);
  if (existing) {
    existing.image = c;
    existing.needsUpdate = true;
    textureVersions.set(key, proceduralVersion);
    return existing;
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3.5);
  tex.needsUpdate = true;
  textureCache.set(key, tex);
  textureVersions.set(key, proceduralVersion);
  return tex;
}

export function getRoadSignTexture(lines: string[], accentHex = '#4ade80'): THREE.CanvasTexture {
  const key = `sign:${lines.join('|')}:${accentHex}`;
  const cached = textureCache.get(key);
  if (cached && textureVersions.get(key) === proceduralVersion) return cached;
  activeRegenerators.set(key, () => {
    getRoadSignTexture(lines, accentHex);
  });

  const w = 512;
  const h = 256;
  const [c, ctx] = makeScaledCanvas(w, h, 512, 256);

  // Dark weathered cedar signboard with brass nails and carved border
  ctx.fillStyle = '#2b1b11';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#422a18';
  ctx.fillRect(8, 8, w - 16, h - 16);
  ctx.strokeStyle = '#6d4522';
  ctx.lineWidth = 6;
  ctx.strokeRect(16, 16, w - 32, h - 32);
  ctx.strokeStyle = '#1a0f08';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, w - 44, h - 44);

  // Brass corner bolts
  ctx.fillStyle = '#f59e0b';
  for (const [bx, by] of [
    [28, 28],
    [w - 36, 28],
    [28, h - 36],
    [w - 36, h - 36],
  ]) {
    ctx.beginPath();
    ctx.arc(bx + 4, by + 4, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Accent line
  ctx.fillStyle = accentHex;
  ctx.fillRect(40, 114, w - 80, 4);

  // Main direction & destination line
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 36px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = accentHex;
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = 10;
  ctx.fillText(lines[0] || 'Camino Real', w / 2, 70);

  // Subtitle / warning line
  ctx.shadowBlur = 0;
  ctx.font = '600 24px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#fef3c7';
  ctx.fillText(lines[1] || 'Ruta del Continente', w / 2, 160);

  // Fine runic footer
  if (lines[2]) {
    ctx.font = '500 18px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(lines[2], w / 2, 210);
  }

  return upsertCachedTexture(key, c, true);
}

export function getBorderBarrierTexture(unlocked: boolean): THREE.CanvasTexture {
  const key = `barrier:${unlocked ? 'open' : 'locked'}`;
  const cached = textureCache.get(key);
  if (cached && textureVersions.get(key) === proceduralVersion) return cached;
  activeRegenerators.set(key, () => {
    getBorderBarrierTexture(unlocked);
  });

  const size = 512;
  const [c, ctx] = makeScaledCanvas(size, size, 512);
  ctx.clearRect(0, 0, size, size);

  const baseCol = unlocked ? 'rgba(16, 185, 129, ' : 'rgba(239, 68, 68, ';
  const glowCol = unlocked ? 'rgba(52, 211, 153, ' : 'rgba(251, 146, 60, ';

  // Vertical energetic plasma sheet
  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, `${baseCol}0.08)`);
  grad.addColorStop(0.5, `${baseCol}0.42)`);
  grad.addColorStop(1, `${baseCol}0.08)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Arcane barrier lattices & runes
  ctx.lineWidth = 4;
  ctx.strokeStyle = unlocked ? '#34d399' : '#f87171';
  ctx.shadowColor = unlocked ? '#10b981' : '#ef4444';
  ctx.shadowBlur = 8;

  const cols = 8;
  const stepX = size / cols;
  for (let col = 0; col <= cols; col++) {
    const x = col * stepX;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, size);
    ctx.stroke();
  }

  // Warning chevron ribbons or gentle open wave curves
  ctx.lineWidth = 3;
  for (let y = 32; y < size; y += 64) {
    ctx.beginPath();
    for (let x = 0; x <= size; x += 32) {
      const cy = unlocked ? y + Math.sin(x * 0.05) * 12 : y + ((x / 32) % 2 === 0 ? 14 : -14);
      if (x === 0) ctx.moveTo(x, cy);
      else ctx.lineTo(x, cy);
    }
    ctx.stroke();
  }

  // Central Seal
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, 70, 0, Math.PI * 2);
  ctx.strokeStyle = unlocked ? '#a7f3d0' : '#fde047';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.font = 'bold 38px "Chakra Petch", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = unlocked ? '#6ee7b7' : '#fde047';
  ctx.fillText(unlocked ? '✓ LIBRE' : '🔒 BLOQUEADO', size / 2, size / 2);

  const tex = upsertCachedTexture(key, c, true, true, 1, 1);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function getBorderSignTexture(unlocked: boolean, toName: string, reqLevel: number): THREE.CanvasTexture {
  const key = `bsign:${unlocked ? 'open' : 'locked'}:${toName}:${reqLevel}`;
  const cached = textureCache.get(key);
  if (cached && textureVersions.get(key) === proceduralVersion) return cached;
  activeRegenerators.set(key, () => {
    getBorderSignTexture(unlocked, toName, reqLevel);
  });

  const w = 512;
  const h = 128;
  const [c, ctx] = makeScaledCanvas(w, h, 512, 128);

  ctx.fillStyle = 'rgba(10, 14, 22, 0.94)';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = unlocked ? '#34d399' : '#ef4444';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 26px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = unlocked ? '#6ee7b7' : '#f87171';
  ctx.shadowColor = unlocked ? '#10b981' : '#dc2626';
  ctx.shadowBlur = 8;
  ctx.fillText(
    unlocked ? `✓ ACCESO LIBRE · ${toName.toUpperCase()}` : `⚠️ ZONA PELIGROSA · REQUIERE NV. ${reqLevel}+`,
    w / 2,
    42
  );

  ctx.shadowBlur = 0;
  ctx.font = '500 18px "Chakra Petch", "Plus Jakarta Sans", sans-serif';
  ctx.fillStyle = '#fef3c7';
  ctx.fillText(
    unlocked ? 'Paso de frontera abierto a los aventureros' : `Derrota al Guardián de la zona anterior o sube a Nv. ${reqLevel}`,
    w / 2,
    86
  );

  return upsertCachedTexture(key, c, true);
}

export function disposeAllCachedTextures() {
  for (const tex of textureCache.values()) {
    tex.dispose();
  }
  textureCache.clear();
  textureVersions.clear();
  activeRegenerators.clear();
  for (const entry of badgeCache.values()) {
    entry.texture.dispose();
  }
  badgeCache.clear();
}
