import * as THREE from 'three';
import { BlockId } from './types';

function mk(size = 16): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function texFrom(c: HTMLCanvasElement): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

function noiseFill(
  ctx: CanvasRenderingContext2D,
  base: string,
  shades: string[],
  seed: number,
  size = 16
) {
  let s = seed;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const r = rnd();
      if (r < 0.42) {
        ctx.fillStyle = shades[Math.floor(rnd() * shades.length)];
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }
}

export interface BlockMaterialSet {
  materials: Record<BlockId, THREE.Material | THREE.Material[]>;
  textures: THREE.CanvasTexture[];
  dispose: () => void;
}

export function createMcMaterials(): BlockMaterialSet {
  const textures: THREE.CanvasTexture[] = [];
  const track = (c: HTMLCanvasElement) => {
    const t = texFrom(c);
    textures.push(t);
    return t;
  };
  const matte = (map: THREE.CanvasTexture, opts: Partial<THREE.MeshLambertMaterialParameters> = {}) =>
    new THREE.MeshLambertMaterial({ map, ...opts });

  // Grass top / side / dirt
  const [gTopC, gTop] = mk();
  noiseFill(gTop, '#63ab42', ['#559636', '#72bc4e', '#4c8a2f'], 11);
  const gTopTex = track(gTopC);

  const [dirtC, dirtCtx] = mk();
  noiseFill(dirtCtx, '#825937', ['#6e492b', '#916641', '#5f3f25'], 22);
  const dirtTex = track(dirtC);

  const [gSideC, gSide] = mk();
  noiseFill(gSide, '#825937', ['#6e492b', '#916641'], 33);
  gSide.fillStyle = '#63ab42';
  gSide.fillRect(0, 0, 16, 4);
  [1, 3, 4, 7, 10, 12, 14].forEach((px, i) => {
    gSide.fillStyle = i % 2 === 0 ? '#559636' : '#72bc4e';
    gSide.fillRect(px, 4, 1, i % 3 === 0 ? 2 : 1);
  });
  const gSideTex = track(gSideC);

  // Sand
  const [sandC, sandCtx] = mk();
  noiseFill(sandCtx, '#dfd095', ['#d4c27f', '#e7dca8', '#c8b672'], 44);
  const sandTex = track(sandC);

  // Oak log bark + top rings
  const [logC, logCtx] = mk();
  noiseFill(logCtx, '#6c492a', ['#5c3c20', '#7a5534', '#4a311a'], 55);
  for (let x = 2; x < 16; x += 4) {
    logCtx.fillStyle = '#4a3019';
    logCtx.fillRect(x, 0, 1, 16);
  }
  const logTex = track(logC);

  const [logTopC, logTopCtx] = mk();
  logTopCtx.fillStyle = '#5c3c20';
  logTopCtx.fillRect(0, 0, 16, 16);
  logTopCtx.fillStyle = '#b48a57';
  logTopCtx.fillRect(2, 2, 12, 12);
  logTopCtx.fillStyle = '#9b7242';
  logTopCtx.fillRect(4, 4, 8, 8);
  logTopCtx.fillStyle = '#b48a57';
  logTopCtx.fillRect(6, 6, 4, 4);
  const logTopTex = track(logTopC);

  // Oak planks
  const [plankC, plankCtx] = mk();
  noiseFill(plankCtx, '#b5844e', ['#a57540', '#c2935c', '#986936'], 66);
  for (const y of [0, 4, 8, 12]) {
    plankCtx.fillStyle = '#754e26';
    plankCtx.fillRect(0, y, 16, 1);
  }
  plankCtx.fillRect(5, 1, 1, 3);
  plankCtx.fillRect(12, 5, 1, 3);
  plankCtx.fillRect(3, 9, 1, 3);
  plankCtx.fillRect(10, 13, 1, 3);
  const plankTex = track(plankC);

  // Cobblestone
  const [cobC, cobCtx] = mk();
  noiseFill(cobCtx, '#7d8287', ['#686d72', '#92979d', '#55595d'], 77);
  cobCtx.fillStyle = '#4e5256';
  cobCtx.fillRect(0, 5, 16, 1);
  cobCtx.fillRect(0, 11, 16, 1);
  cobCtx.fillRect(7, 0, 1, 5);
  cobCtx.fillRect(3, 6, 1, 5);
  cobCtx.fillRect(11, 6, 1, 5);
  cobCtx.fillRect(8, 12, 1, 4);
  const cobTex = track(cobC);

  // Stone Brick
  const [brkC, brkCtx] = mk();
  noiseFill(brkCtx, '#757a80', ['#656a70', '#848a90'], 88);
  brkCtx.fillStyle = '#44484d';
  brkCtx.fillRect(0, 0, 16, 1);
  brkCtx.fillRect(0, 8, 16, 1);
  brkCtx.fillRect(0, 15, 16, 1);
  brkCtx.fillRect(7, 0, 1, 8);
  brkCtx.fillRect(15, 8, 1, 8);
  brkCtx.fillRect(3, 8, 1, 8);
  const brkTex = track(brkC);

  // Metal / Iron Block
  const [metC, metCtx] = mk();
  noiseFill(metCtx, '#a7b0ba', ['#96a0aa', '#b8c1cb'], 99);
  metCtx.strokeStyle = '#626b75';
  metCtx.lineWidth = 1;
  metCtx.strokeRect(0.5, 0.5, 15, 15);
  metCtx.fillStyle = '#535c66';
  [[2,2],[13,2],[2,13],[13,13]].forEach(([x,y]) => metCtx.fillRect(x, y, 1, 1));
  const metTex = track(metC);

  // Concrete
  const [conC, conCtx] = mk();
  noiseFill(conCtx, '#959a9f', ['#888d92', '#a2a7ac'], 111);
  conCtx.strokeStyle = '#6c7176';
  conCtx.strokeRect(0.5, 0.5, 15, 15);
  const conTex = track(conC);

  // Steel
  const [stlC, stlCtx] = mk();
  noiseFill(stlCtx, '#4d5866', ['#414b57', '#5a6777'], 122);
  stlCtx.strokeStyle = '#242a32';
  stlCtx.strokeRect(0.5, 0.5, 15, 15);
  stlCtx.fillStyle = '#8b99aa';
  [[2,2],[13,2],[2,13],[13,13]].forEach(([x,y]) => stlCtx.fillRect(x, y, 1, 1));
  const stlTex = track(stlC);

  // Reinforced Obsidian + Amber Hazard stripe
  const [reiC, reiCtx] = mk();
  noiseFill(reiCtx, '#282d36', ['#1f232a', '#353c48'], 133);
  for (let i = 0; i < 16; i += 4) {
    reiCtx.fillStyle = '#d97706';
    reiCtx.fillRect(i, 13, 2, 3);
    reiCtx.fillRect(i, 0, 2, 2);
  }
  const reiTex = track(reiC);

  // Glass (clear frame + diagonal glint)
  const [glsC, glsCtx] = mk();
  glsCtx.clearRect(0, 0, 16, 16);
  glsCtx.fillStyle = 'rgba(170, 226, 245, 0.32)';
  glsCtx.fillRect(1, 1, 14, 14);
  glsCtx.strokeStyle = '#cdeeff';
  glsCtx.lineWidth = 1;
  glsCtx.strokeRect(0.5, 0.5, 15, 15);
  glsCtx.fillStyle = 'rgba(255,255,255,0.7)';
  glsCtx.fillRect(3, 3, 2, 1);
  glsCtx.fillRect(2, 4, 1, 2);
  glsCtx.fillRect(11, 11, 2, 1);
  const glsTex = track(glsC);

  // Leaves
  const [lfC, lfCtx] = mk();
  noiseFill(lfCtx, '#3f7d2f', ['#2f6422', '#4f933c', '#26521b'], 144);
  const lfTex = track(lfC);

  // Workbench top & side
  const [wbTopC, wbTopCtx] = mk();
  noiseFill(wbTopCtx, '#a97442', ['#966536', '#bb8652'], 155);
  wbTopCtx.fillStyle = '#5c3c20';
  for (let i = 2; i < 15; i += 4) {
    wbTopCtx.fillRect(i, 2, 1, 12);
    wbTopCtx.fillRect(2, i, 12, 1);
  }
  const wbTopTex = track(wbTopC);

  const [wbSideC, wbSideCtx] = mk();
  noiseFill(wbSideCtx, '#946235', ['#83542b', '#a57141'], 156);
  wbSideCtx.fillStyle = '#50565e';
  wbSideCtx.fillRect(3, 4, 3, 6);
  wbSideCtx.fillRect(10, 5, 2, 7);
  wbSideCtx.fillStyle = '#d97706';
  wbSideCtx.fillRect(9, 4, 4, 1);
  const wbSideTex = track(wbSideC);

  // Furnace front (glowing ember oven!)
  const [furC, furCtx] = mk();
  noiseFill(furCtx, '#71767b', ['#5e6368', '#83888e'], 166);
  furCtx.fillStyle = '#1f2328';
  furCtx.fillRect(3, 3, 10, 4);
  furCtx.fillRect(3, 9, 10, 5);
  furCtx.fillStyle = '#f97316';
  furCtx.fillRect(4, 11, 8, 2);
  furCtx.fillStyle = '#fde047';
  furCtx.fillRect(6, 11, 4, 1);
  const furTex = track(furC);

  // Med station (white + red cross)
  const [medC, medCtx] = mk();
  noiseFill(medCtx, '#f1f5f9', ['#e2e8f0', '#ffffff'], 177);
  medCtx.fillStyle = '#dc2626';
  medCtx.fillRect(6, 3, 4, 10);
  medCtx.fillRect(3, 6, 10, 4);
  const medTex = track(medC);

  // Fridge
  const [friC, friCtx] = mk();
  noiseFill(friCtx, '#e2e8f0', ['#cbd5e1', '#f8fafc'], 188);
  friCtx.fillStyle = '#475569';
  friCtx.fillRect(0, 6, 16, 1);
  friCtx.fillRect(12, 2, 1, 3);
  friCtx.fillRect(12, 8, 1, 5);
  const friTex = track(friC);

  // Battery
  const [batC, batCtx] = mk();
  noiseFill(batCtx, '#1f2937', ['#111827', '#2f3b4d'], 199);
  batCtx.fillStyle = '#22d3ee';
  batCtx.fillRect(3, 4, 2, 8);
  batCtx.fillRect(7, 4, 2, 8);
  batCtx.fillRect(11, 4, 2, 8);
  batCtx.fillStyle = '#f59e0b';
  batCtx.fillRect(0, 0, 16, 2);
  const batTex = track(batC);

  // Water purifier
  const [purC, purCtx] = mk();
  noiseFill(purCtx, '#cbd5e1', ['#b4c1d1', '#e2e8f0'], 211);
  purCtx.fillStyle = '#0ea5e9';
  purCtx.fillRect(4, 3, 8, 10);
  purCtx.fillStyle = '#7dd3fc';
  purCtx.fillRect(5, 4, 2, 8);
  const purTex = track(purC);

  // Bookshelf
  const [bkC, bkCtx] = mk();
  noiseFill(bkCtx, '#a57443', ['#8e6234'], 222);
  bkCtx.fillStyle = '#3b2412';
  bkCtx.fillRect(1, 2, 14, 5);
  bkCtx.fillRect(1, 9, 14, 5);
  const colors = ['#dc2626', '#2563eb', '#16a34a', '#d97706', '#7c3aed'];
  for (let i = 0; i < 6; i++) {
    bkCtx.fillStyle = colors[i % colors.length];
    bkCtx.fillRect(2 + i * 2, 3, 2, 4);
    bkCtx.fillStyle = colors[(i + 2) % colors.length];
    bkCtx.fillRect(2 + i * 2, 10, 2, 4);
  }
  const bkTex = track(bkC);

  // Roof terracotta tiles
  const [rfC, rfCtx] = mk();
  noiseFill(rfCtx, '#9a4332', ['#843627', '#b0513f'], 233);
  rfCtx.fillStyle = '#5c2319';
  rfCtx.fillRect(0, 4, 16, 1);
  rfCtx.fillRect(0, 9, 16, 1);
  rfCtx.fillRect(0, 14, 16, 1);
  const rfTex = track(rfC);

  const materials: Record<BlockId, THREE.Material | THREE.Material[]> = {
    grass: [
      matte(gSideTex),
      matte(gSideTex),
      matte(gTopTex),
      matte(dirtTex),
      matte(gSideTex),
      matte(gSideTex),
    ],
    dirt: matte(dirtTex),
    sand: matte(sandTex),
    oak_log: [
      matte(logTex),
      matte(logTex),
      matte(logTopTex),
      matte(logTopTex),
      matte(logTex),
      matte(logTex),
    ],
    wood_plank: matte(plankTex),
    cobblestone: matte(cobTex),
    stone_brick: matte(brkTex),
    metal_block: matte(metTex),
    concrete: matte(conTex),
    glass: new THREE.MeshLambertMaterial({
      map: glsTex,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    }),
    steel_block: matte(stlTex),
    reinforced: matte(reiTex),
    door: matte(plankTex),
    iron_door: matte(metTex),
    fence: matte(plankTex),
    roof: matte(rfTex),
    stairs: matte(plankTex),
    ladder: matte(plankTex),
    turret: matte(stlTex),
    spikes: matte(plankTex),
    alarm: matte(stlTex),
    security_cam: matte(metTex),
    bed: matte(plankTex),
    chest: matte(plankTex),
    workbench: [
      matte(wbSideTex),
      matte(wbSideTex),
      matte(wbTopTex),
      matte(plankTex),
      matte(wbSideTex),
      matte(wbSideTex),
    ],
    furnace: [
      matte(cobTex),
      matte(cobTex),
      matte(cobTex),
      matte(cobTex),
      matte(furTex),
      matte(cobTex),
    ],
    med_station: matte(medTex),
    fridge: [
      matte(conTex),
      matte(conTex),
      matte(conTex),
      matte(conTex),
      matte(friTex),
      matte(conTex),
    ],
    table: matte(plankTex),
    torch: matte(plankTex),
    lamp: matte(stlTex),
    generator: matte(stlTex),
    solar_panel: matte(stlTex),
    battery: [
      matte(stlTex),
      matte(stlTex),
      matte(stlTex),
      matte(stlTex),
      matte(batTex),
      matte(stlTex),
    ],
    water_tank: matte(metTex),
    water_purifier: [
      matte(metTex),
      matte(metTex),
      matte(metTex),
      matte(metTex),
      matte(purTex),
      matte(metTex),
    ],
    campfire: matte(logTex),
    leaves: matte(lfTex),
    bookshelf: [
      matte(bkTex),
      matte(bkTex),
      matte(plankTex),
      matte(plankTex),
      matte(bkTex),
      matte(bkTex),
    ],
    banner: matte(plankTex),
  };

  return {
    materials,
    textures,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      Object.values(materials).forEach((m) => {
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m.dispose();
      });
    },
  };
}
