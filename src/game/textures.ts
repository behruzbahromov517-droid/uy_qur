import * as THREE from 'three';
import { MaterialId } from './types';

export interface MaterialTextureSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
}

function makeCanvas(size = 256): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  maxAniso = 4
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAniso);
  tex.needsUpdate = true;
  return tex;
}

function buildWood(maxAniso: number): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const rand = seededRand(101);

  ctx.fillStyle = '#8b5c34';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#888';
  bctx.fillRect(0, 0, 256, 256);

  const planks = 6;
  const ph = 256 / planks;
  for (let i = 0; i < planks; i++) {
    const y = i * ph;
    const tone = Math.round((rand() - 0.5) * 26);
    ctx.fillStyle = `rgb(${138 + tone}, ${90 + Math.round(tone * 0.7)}, ${50 + Math.round(tone * 0.5)})`;
    ctx.fillRect(0, y + 1, 256, ph - 2);

    // Grain streaks
    for (let g = 0; g < 18; g++) {
      const gy = y + rand() * ph;
      ctx.strokeStyle = `rgba(48, 28, 12, ${0.12 + rand() * 0.16})`;
      ctx.lineWidth = 1 + rand() * 1.4;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + (rand() - 0.5) * 5, 170, gy + (rand() - 0.5) * 5, 256, gy);
      ctx.stroke();

      bctx.strokeStyle = `rgba(110,110,110,${0.25 + rand() * 0.2})`;
      bctx.beginPath();
      bctx.moveTo(0, gy);
      bctx.lineTo(256, gy);
      bctx.stroke();
    }

    // Plank seam
    ctx.fillStyle = 'rgba(28, 16, 8, 0.7)';
    ctx.fillRect(0, y, 256, 2);
    bctx.fillStyle = '#202020';
    bctx.fillRect(0, y, 256, 3);

    // Nail heads
    const seamX = ((i * 73) % 190) + 32;
    ctx.fillStyle = '#2f2925';
    ctx.fillRect(seamX, y, 2, ph);
    bctx.fillStyle = '#202020';
    bctx.fillRect(seamX, y, 2, ph);
    ctx.fillStyle = '#3d3935';
    ctx.beginPath();
    ctx.arc(seamX + 6, y + 8, 2, 0, Math.PI * 2);
    ctx.arc(seamX + 6, y + ph - 8, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTex(c, true, 1, 1, maxAniso),
    bumpMap: finalizeTex(b, false, 1, 1, maxAniso),
  };
}

function buildStone(maxAniso: number): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const rand = seededRand(202);

  ctx.fillStyle = '#4e5358';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#2a2a2a';
  bctx.fillRect(0, 0, 256, 256);

  const rows = 5;
  const rh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rh;
    const cols = r % 2 === 0 ? 3 : 4;
    const cw = 256 / cols;
    const offset = r % 2 === 0 ? 0 : cw * 0.35;
    for (let k = -1; k <= cols; k++) {
      const x = k * cw + offset;
      const tone = Math.round(115 + (rand() - 0.5) * 44);
      ctx.fillStyle = `rgb(${tone}, ${tone + 2}, ${tone + 4})`;
      ctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);

      bctx.fillStyle = `rgb(${175 + Math.round((rand() - 0.5) * 40)},${175},${175})`;
      bctx.fillRect(x + 3, y + 3, cw - 6, rh - 6);

      // Speckles
      for (let s = 0; s < 14; s++) {
        const sx = x + 5 + rand() * (cw - 10);
        const sy = y + 5 + rand() * (rh - 10);
        ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.14)';
        ctx.fillRect(sx, sy, 2 + rand() * 3, 2 + rand() * 3);
      }
    }
  }
  return {
    map: finalizeTex(c, true, 1, 1, maxAniso),
    bumpMap: finalizeTex(b, false, 1, 1, maxAniso),
  };
}

function buildMetal(maxAniso: number): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const rand = seededRand(303);

  ctx.fillStyle = '#6c7682';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 256, 256);

  // Corrugated ribs
  for (let x = 0; x < 256; x += 16) {
    const grad = ctx.createLinearGradient(x, 0, x + 16, 0);
    grad.addColorStop(0, '#555e68');
    grad.addColorStop(0.5, '#86929f');
    grad.addColorStop(1, '#4c545e');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 16, 256);

    const bgrad = bctx.createLinearGradient(x, 0, x + 16, 0);
    bgrad.addColorStop(0, '#383838');
    bgrad.addColorStop(0.5, '#dcdcdc');
    bgrad.addColorStop(1, '#383838');
    bctx.fillStyle = bgrad;
    bctx.fillRect(x, 0, 16, 256);
  }

  // Subtle rust weathering patches
  for (let i = 0; i < 20; i++) {
    const rx = rand() * 256;
    const ry = rand() * 256;
    const rad = 10 + rand() * 24;
    const rg = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
    rg.addColorStop(0, 'rgba(130, 68, 36, 0.25)');
    rg.addColorStop(1, 'rgba(130, 68, 36, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(rx, ry, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  return {
    map: finalizeTex(c, true, 1, 1, maxAniso),
    bumpMap: finalizeTex(b, false, 1, 1, maxAniso),
  };
}

function buildConcrete(maxAniso: number): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const rand = seededRand(404);

  ctx.fillStyle = '#929699';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#909090';
  bctx.fillRect(0, 0, 256, 256);

  // Formwork seams
  ctx.strokeStyle = 'rgba(40,44,48,0.45)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 124, 124);
  ctx.strokeRect(130, 2, 124, 124);
  ctx.strokeRect(2, 130, 124, 124);
  ctx.strokeRect(130, 130, 124, 124);

  // Noise pitting
  for (let i = 0; i < 650; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const sz = 1 + rand() * 3;
    const v = rand() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${0.03 + rand() * 0.08})`;
    ctx.fillRect(x, y, sz, sz);
    bctx.fillStyle = `rgba(${v},${v},${v},${0.1 + rand() * 0.15})`;
    bctx.fillRect(x, y, sz, sz);
  }

  // Tie holes
  const pts = [
    [24, 24],
    [104, 24],
    [24, 104],
    [104, 104],
    [152, 24],
    [232, 24],
    [152, 104],
    [232, 104],
    [24, 152],
    [104, 152],
    [24, 232],
    [104, 232],
    [152, 152],
    [232, 152],
    [152, 232],
    [232, 232],
  ];
  for (const [px, py] of pts) {
    ctx.fillStyle = '#484c50';
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fill();
    bctx.fillStyle = '#202020';
    bctx.beginPath();
    bctx.arc(px, py, 3.5, 0, Math.PI * 2);
    bctx.fill();
  }

  return {
    map: finalizeTex(c, true, 1, 1, maxAniso),
    bumpMap: finalizeTex(b, false, 1, 1, maxAniso),
  };
}

function buildSteel(maxAniso: number): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);
  const rand = seededRand(505);

  ctx.fillStyle = '#4d5764';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#888888';
  bctx.fillRect(0, 0, 256, 256);

  // Brushed streaks
  for (let i = 0; i < 160; i++) {
    const y = rand() * 256;
    ctx.strokeStyle = rand() > 0.5 ? 'rgba(220,235,255,0.06)' : 'rgba(20,25,30,0.09)';
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }

  // Armor plates + rivets
  ctx.strokeStyle = '#20262e';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 248, 248);
  ctx.beginPath();
  ctx.moveTo(128, 4);
  ctx.lineTo(128, 252);
  ctx.moveTo(4, 128);
  ctx.lineTo(252, 128);
  ctx.stroke();

  bctx.strokeStyle = '#202020';
  bctx.lineWidth = 3;
  bctx.strokeRect(4, 4, 248, 248);

  const rivetCoords = [18, 64, 114, 142, 192, 238];
  for (const r of rivetCoords) {
    for (const edge of [16, 116, 140, 240]) {
      ctx.fillStyle = '#7c8a99';
      ctx.beginPath();
      ctx.arc(r, edge, 2.8, 0, Math.PI * 2);
      ctx.fill();
      bctx.fillStyle = '#f0f0f0';
      bctx.beginPath();
      bctx.arc(r, edge, 3, 0, Math.PI * 2);
      bctx.fill();
    }
  }

  return {
    map: finalizeTex(c, true, 1, 1, maxAniso),
    bumpMap: finalizeTex(b, false, 1, 1, maxAniso),
  };
}

function buildReinforced(maxAniso: number): MaterialTextureSet {
  const [c, ctx] = makeCanvas(256);
  const [b, bctx] = makeCanvas(256);

  ctx.fillStyle = '#2e353f';
  ctx.fillRect(0, 0, 256, 256);
  bctx.fillStyle = '#787878';
  bctx.fillRect(0, 0, 256, 256);

  // Diagonal composite weave
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 4;
  for (let i = -256; i < 512; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 256, 256);
    ctx.stroke();

    bctx.strokeStyle = 'rgba(180,180,180,0.25)';
    bctx.lineWidth = 3;
    bctx.beginPath();
    bctx.moveTo(i, 0);
    bctx.lineTo(i + 256, 256);
    bctx.stroke();
  }

  // Heavy hex bolts & amber hazard stripe at base
  ctx.fillStyle = '#1b2026';
  ctx.fillRect(0, 226, 256, 30);
  ctx.fillStyle = '#d97706';
  for (let x = -32; x < 288; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 256);
    ctx.lineTo(x + 16, 226);
    ctx.lineTo(x + 30, 226);
    ctx.lineTo(x + 14, 256);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#526070';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 240, 212);

  return {
    map: finalizeTex(c, true, 1, 1, maxAniso),
    bumpMap: finalizeTex(b, false, 1, 1, maxAniso),
  };
}

function buildGlass(maxAniso: number): MaterialTextureSet {
  const [c, ctx] = makeCanvas(128);
  const [b, bctx] = makeCanvas(128);
  const grad = ctx.createLinearGradient(0, 0, 128, 128);
  grad.addColorStop(0, '#9bd0e2');
  grad.addColorStop(0.5, '#6fa6bd');
  grad.addColorStop(1, '#a9dbe8');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(12, 112);
  ctx.lineTo(112, 12);
  ctx.stroke();

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, 128, 128);
  return {
    map: finalizeTex(c, true, 1, 1, maxAniso),
    bumpMap: finalizeTex(b, false, 1, 1, maxAniso),
  };
}

export function createGroundTexture(maxAniso = 4): MaterialTextureSet {
  const [c, ctx] = makeCanvas(512);
  const [b, bctx] = makeCanvas(512);
  const rand = seededRand(777);

  // Post-apocalyptic dry earth / overgrown ashphalt-olive mix
  ctx.fillStyle = '#4c5244';
  ctx.fillRect(0, 0, 512, 512);
  bctx.fillStyle = '#7f7f7f';
  bctx.fillRect(0, 0, 512, 512);

  // Soft soil/moss patches
  for (let i = 0; i < 60; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 20 + rand() * 68;
    const g = ctx.createRadialGradient(x, y, 4, x, y, r);
    const earthy = rand() > 0.45;
    g.addColorStop(0, earthy ? 'rgba(92, 82, 64, 0.35)' : 'rgba(62, 74, 50, 0.38)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grit & pebbles
  for (let i = 0; i < 2200; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const s = 1 + rand() * 2.5;
    const dark = rand() > 0.5;
    ctx.fillStyle = dark ? 'rgba(28,30,24,0.22)' : 'rgba(130,126,108,0.18)';
    ctx.fillRect(x, y, s, s);
    bctx.fillStyle = dark ? 'rgba(60,60,60,0.35)' : 'rgba(185,185,185,0.35)';
    bctx.fillRect(x, y, s, s);
  }

  return {
    map: finalizeTex(c, true, 16, 16, maxAniso),
    bumpMap: finalizeTex(b, false, 16, 16, maxAniso),
  };
}

export function createSolarTexture(maxAniso = 4): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256);
  ctx.fillStyle = '#0f2547';
  ctx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 32) {
    for (let x = 0; x < 256; x += 32) {
      ctx.fillStyle = (x + y) % 64 === 0 ? '#153463' : '#122c55';
      ctx.fillRect(x + 2, y + 2, 28, 28);
    }
  }
  ctx.strokeStyle = '#9ec5fe';
  ctx.lineWidth = 1.5;
  for (let i = 0; i <= 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  return finalizeTex(c, true, 1, 1, maxAniso);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128);
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.52)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMaterialTextureLibrary(
  maxAniso = 4
): Record<MaterialId, MaterialTextureSet> {
  return {
    wood: buildWood(maxAniso),
    stone: buildStone(maxAniso),
    metal: buildMetal(maxAniso),
    concrete: buildConcrete(maxAniso),
    glass: buildGlass(maxAniso),
    steel: buildSteel(maxAniso),
    reinforced: buildReinforced(maxAniso),
  };
}
