import * as THREE from 'three';
import { BLOCKS } from './blocks';
import { BlockMaterialSet } from './textures';
import { BlockId } from './types';

const _unitCube = new THREE.BoxGeometry(1, 1, 1);

function box(
  parent: THREE.Object3D,
  w: number,
  h: number,
  d: number,
  mat: THREE.Material | THREE.Material[],
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const m = new THREE.Mesh(
    w === 1 && h === 1 && d === 1 ? _unitCube : new THREE.BoxGeometry(w, h, d),
    mat
  );
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

const matCache = new Map<number, THREE.MeshLambertMaterial>();
function solidMat(hex: number): THREE.MeshLambertMaterial {
  if (!matCache.has(hex)) {
    matCache.set(hex, new THREE.MeshLambertMaterial({ color: hex }));
  }
  return matCache.get(hex)!;
}

const glowCache = new Map<number, THREE.MeshBasicMaterial>();
function glowMat(hex: number): THREE.MeshBasicMaterial {
  if (!glowCache.has(hex)) {
    glowCache.set(hex, new THREE.MeshBasicMaterial({ color: hex }));
  }
  return glowCache.get(hex)!;
}

export function buildVoxelMesh(id: BlockId, matSet: BlockMaterialSet): THREE.Object3D {
  const def = BLOCKS[id];
  const base = matSet.materials[id];
  const g = new THREE.Group();

  // Origin of every block group is centered in X/Z at (0,0), bottom at y = -0.5, top at y = +0.5
  switch (def.shape) {
    case 'cube': {
      const m = box(g, 1, 1, 1, base, 0, 0, 0);
      if (def.transparent) m.castShadow = false;
      break;
    }
    case 'door': {
      const isIron = id === 'iron_door';
      const doorColor = isIron ? 0x9ca3af : 0x8f5b2e;
      const trim = isIron ? 0x4b5563 : 0x5c3718;
      // Frame sides
      const pivot = new THREE.Group();
      pivot.position.set(-0.46, -0.5, 0);
      box(pivot, 0.92, 1.0, 0.16, solidMat(doorColor), 0.46, 0.5, 0);
      // Recessed window look
      box(pivot, 0.46, 0.28, 0.18, solidMat(isIron ? 0x1f2937 : 0xb5e2f5), 0.46, 0.72, 0);
      // Handle
      box(pivot, 0.1, 0.08, 0.24, solidMat(0xf59e0b), 0.78, 0.42, 0);
      box(pivot, 0.94, 0.08, 0.18, solidMat(trim), 0.46, 0.04, 0);
      g.add(pivot);
      g.userData.doorPivot = pivot;
      break;
    }
    case 'fence': {
      box(g, 0.22, 1.0, 0.22, base, 0, 0, 0);
      box(g, 1.0, 0.14, 0.12, base, 0, 0.22, 0);
      box(g, 1.0, 0.14, 0.12, base, 0, -0.18, 0);
      break;
    }
    case 'roof': {
      box(g, 1.0, 0.5, 1.0, base, 0, -0.25, 0);
      box(g, 1.0, 0.5, 0.5, base, 0, 0.25, -0.25);
      break;
    }
    case 'stairs': {
      box(g, 1.0, 0.34, 1.0, base, 0, -0.33, 0);
      box(g, 1.0, 0.33, 0.66, base, 0, 0, -0.17);
      box(g, 1.0, 0.33, 0.33, base, 0, 0.335, -0.335);
      break;
    }
    case 'ladder': {
      box(g, 0.12, 1.0, 0.1, solidMat(0x7c5128), -0.34, 0, -0.4);
      box(g, 0.12, 1.0, 0.1, solidMat(0x7c5128), 0.34, 0, -0.4);
      for (const y of [-0.34, -0.1, 0.14, 0.38]) {
        box(g, 0.72, 0.08, 0.08, solidMat(0xa87442), 0, y, -0.4);
      }
      break;
    }
    case 'torch': {
      box(g, 0.16, 0.68, 0.16, solidMat(0x6e4724), 0, -0.16, 0);
      const fl = box(g, 0.2, 0.22, 0.2, glowMat(0xffc93c), 0, 0.28, 0);
      fl.castShadow = false;
      g.userData.flame = fl;
      break;
    }
    case 'lamp': {
      box(g, 0.22, 0.14, 0.22, solidMat(0x374151), 0, -0.43, 0);
      box(g, 0.14, 0.7, 0.14, solidMat(0x4b5563), 0, -0.02, 0);
      const bulb = box(g, 0.44, 0.28, 0.44, glowMat(0xfef08a), 0, 0.38, 0);
      bulb.castShadow = false;
      g.userData.flame = bulb;
      break;
    }
    case 'turret': {
      // Base platform + rotating voxel sentry head
      box(g, 0.9, 0.26, 0.9, solidMat(0x334155), 0, -0.37, 0);
      box(g, 0.36, 0.38, 0.36, solidMat(0x475569), 0, -0.05, 0);
      const head = new THREE.Group();
      head.position.set(0, 0.24, 0);
      box(head, 0.54, 0.36, 0.6, solidMat(0x1f2937), 0, 0, 0);
      // Glowing cyan eye
      const eye = box(head, 0.22, 0.1, 0.08, glowMat(0x22d3ee), 0, 0.06, 0.3);
      eye.castShadow = false;
      // Dual barrels
      box(head, 0.1, 0.1, 0.52, solidMat(0x94a3b8), -0.14, -0.04, 0.46);
      box(head, 0.1, 0.1, 0.52, solidMat(0x94a3b8), 0.14, -0.04, 0.46);
      const flash = box(head, 0.22, 0.22, 0.22, glowMat(0xfde047), 0, -0.04, 0.78);
      flash.visible = false;
      flash.castShadow = false;
      g.add(head);
      g.userData.turretHead = head;
      g.userData.muzzleFlash = flash;
      break;
    }
    case 'spikes': {
      box(g, 0.96, 0.14, 0.96, solidMat(0x5c3c20), 0, -0.43, 0);
      for (const sx of [-0.28, 0.28]) {
        for (const sz of [-0.28, 0.28]) {
          box(g, 0.12, 0.55, 0.12, solidMat(0xcbd5e1), sx, -0.14, sz);
        }
      }
      box(g, 0.14, 0.68, 0.14, solidMat(0xe2e8f0), 0, -0.08, 0);
      break;
    }
    case 'alarm': {
      box(g, 0.5, 0.55, 0.5, solidMat(0x374151), 0, -0.22, 0);
      const beacon = box(g, 0.34, 0.36, 0.34, glowMat(0xef4444), 0, 0.24, 0);
      beacon.castShadow = false;
      g.userData.alarmBeacon = beacon;
      break;
    }
    case 'cam': {
      box(g, 0.16, 0.5, 0.16, solidMat(0x334155), 0, -0.25, 0);
      const camHead = new THREE.Group();
      camHead.position.set(0, 0.05, 0);
      box(camHead, 0.3, 0.24, 0.44, solidMat(0xe2e8f0), 0, 0, 0.12);
      box(camHead, 0.14, 0.14, 0.1, solidMat(0x0f172a), 0, 0, 0.34);
      const dot = box(camHead, 0.07, 0.07, 0.06, glowMat(0x22c55e), 0.1, 0.08, 0.34);
      dot.castShadow = false;
      g.add(camHead);
      g.userData.camHead = camHead;
      break;
    }
    case 'bed': {
      // Classic Minecraft red bed!
      box(g, 0.96, 0.28, 0.96, solidMat(0x8c5b2f), 0, -0.22, 0);
      box(g, 0.96, 0.18, 0.68, solidMat(0xdc2626), 0, 0.0, 0.14);
      box(g, 0.96, 0.2, 0.28, solidMat(0xf8fafc), 0, 0.02, -0.34);
      for (const sx of [-0.38, 0.38]) {
        for (const sz of [-0.38, 0.38]) {
          box(g, 0.16, 0.16, 0.16, solidMat(0x5c381b), sx, -0.42, sz);
        }
      }
      break;
    }
    case 'chest': {
      // Classic Minecraft wooden chest with dark trim & gold latch!
      box(g, 0.86, 0.78, 0.82, solidMat(0xa86f2c), 0, -0.11, 0);
      box(g, 0.88, 0.08, 0.84, solidMat(0x4a2f14), 0, -0.02, 0);
      box(g, 0.16, 0.22, 0.1, solidMat(0xfacc15), 0, 0.02, 0.43);
      break;
    }
    case 'table': {
      box(g, 0.96, 0.14, 0.96, base, 0, 0.18, 0);
      for (const sx of [-0.36, 0.36]) {
        for (const sz of [-0.36, 0.36]) {
          box(g, 0.14, 0.66, 0.14, solidMat(0x6e4622), sx, -0.17, sz);
        }
      }
      break;
    }
    case 'gen': {
      box(g, 0.94, 0.78, 0.9, solidMat(0x334155), 0, -0.11, 0);
      box(g, 0.9, 0.2, 0.84, solidMat(0xf59e0b), 0, 0.35, 0);
      const led = box(g, 0.18, 0.18, 0.08, glowMat(0x22c55e), 0.28, -0.02, 0.46);
      led.castShadow = false;
      break;
    }
    case 'solar': {
      box(g, 0.3, 0.4, 0.3, solidMat(0x334155), 0, -0.3, 0);
      box(g, 0.98, 0.1, 0.92, solidMat(0x1e3a8a), 0, 0.08, 0, -0.45, 0, 0);
      box(g, 0.92, 0.12, 0.84, solidMat(0x3b82f6), 0, 0.09, 0, -0.45, 0, 0);
      break;
    }
    case 'tank': {
      box(g, 0.84, 0.96, 0.84, solidMat(0x0284c7), 0, -0.02, 0);
      box(g, 0.9, 0.1, 0.9, solidMat(0x334155), 0, -0.35, 0);
      box(g, 0.9, 0.1, 0.9, solidMat(0x334155), 0, 0.32, 0);
      break;
    }
    case 'campfire': {
      box(g, 0.9, 0.16, 0.22, solidMat(0x5c3c20), 0, -0.42, 0, 0, 0.45, 0);
      box(g, 0.9, 0.16, 0.22, solidMat(0x5c3c20), 0, -0.42, 0, 0, -0.45, 0);
      const fl = box(g, 0.38, 0.46, 0.38, glowMat(0xff7b1a), 0, -0.14, 0);
      fl.castShadow = false;
      const fl2 = box(g, 0.22, 0.34, 0.22, glowMat(0xfde047), 0, -0.1, 0);
      fl2.castShadow = false;
      g.userData.flame = fl;
      break;
    }
    case 'banner': {
      box(g, 0.12, 1.4, 0.12, solidMat(0x5c3c20), 0, 0.2, 0);
      const flag = box(g, 0.72, 0.46, 0.08, solidMat(0xf59e0b), 0.38, 0.62, 0);
      g.userData.flag = flag;
      break;
    }
  }

  return g;
}

export function buildVoxelZombie(isBrute: boolean): THREE.Group {
  const g = new THREE.Group();
  const s = isBrute ? 1.25 : 1.0;
  const inner = new THREE.Group();
  inner.scale.setScalar(s);

  const skin = solidMat(isBrute ? 0x6b21a8 : 0x5c8a47);
  const shirt = solidMat(isBrute ? 0x7f1d1d : 0x1d7080);
  const pants = solidMat(0x2c3e50);
  const eyes = glowMat(isBrute ? 0xff2222 : 0x111111);

  // Legs
  const ll = box(inner, 0.24, 0.68, 0.24, pants, -0.14, 0.34, 0);
  const rl = box(inner, 0.24, 0.68, 0.24, pants, 0.14, 0.34, 0);
  // Torso
  box(inner, 0.52, 0.66, 0.28, shirt, 0, 1.01, 0);
  // Head
  box(inner, 0.48, 0.48, 0.48, skin, 0, 1.58, 0);
  box(inner, 0.1, 0.08, 0.06, eyes, -0.12, 1.62, 0.24);
  box(inner, 0.1, 0.08, 0.06, eyes, 0.12, 1.62, 0.24);
  // Zombie outstretched arms!
  const la = box(inner, 0.22, 0.22, 0.64, skin, -0.38, 1.18, 0.26);
  const ra = box(inner, 0.22, 0.22, 0.64, skin, 0.38, 1.18, 0.26);

  g.add(inner);

  // Clean small red health bar
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.82, 0.1),
    new THREE.MeshBasicMaterial({ color: 0x111827, side: THREE.DoubleSide })
  );
  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.76, 0.065),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
  );
  fill.position.z = 0.005;
  const bar = new THREE.Group();
  bar.position.set(0, 2.08 * s, 0);
  bar.add(bg, fill);
  g.add(bar);

  g.userData.ll = ll;
  g.userData.rl = rl;
  g.userData.la = la;
  g.userData.ra = ra;
  g.userData.bar = bar;
  g.userData.fill = fill;
  return g;
}

export function buildBlockyClouds(): THREE.Group {
  const grp = new THREE.Group();
  const cMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  for (let i = 0; i < 34; i++) {
    const cloud = new THREE.Group();
    const w = 8 + (i % 5) * 3.5;
    const d = 5 + (i % 4) * 2.5;
    const m1 = new THREE.Mesh(new THREE.BoxGeometry(w, 1.4, d), cMat);
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 1.4, d * 0.7), cMat);
    m2.position.set(1.5, 1.0, 0.8);
    cloud.add(m1, m2);
    cloud.position.set(((i * 37) % 240) - 120, 32 + (i % 4) * 3.5, ((i * 53) % 240) - 120);
    grp.add(cloud);
  }
  return grp;
}

export function buildVoxelPlayer(): THREE.Group {
  const g = new THREE.Group();

  const skin = solidMat(0xe0b692);
  const hair = solidMat(0x3a2515);
  const jacket = solidMat(0x2563eb);
  const accent = solidMat(0xf59e0b);
  const pants = solidMat(0x1f2937);
  const boots = solidMat(0x4a311a);
  const eyeMat = solidMat(0x111827);
  const eyeWhite = solidMat(0xffffff);

  // Legs (pivot at hip y = 0.72 so feet sit flush at y = 0)
  const leftLegGrp = new THREE.Group();
  leftLegGrp.position.set(-0.14, 0.72, 0);
  box(leftLegGrp, 0.24, 0.56, 0.24, pants, 0, -0.28, 0);
  box(leftLegGrp, 0.25, 0.16, 0.27, boots, 0, -0.64, 0.015);
  g.add(leftLegGrp);

  const rightLegGrp = new THREE.Group();
  rightLegGrp.position.set(0.14, 0.72, 0);
  box(rightLegGrp, 0.24, 0.56, 0.24, pants, 0, -0.28, 0);
  box(rightLegGrp, 0.25, 0.16, 0.27, boots, 0, -0.64, 0.015);
  g.add(rightLegGrp);

  // Torso + survival backpack
  box(g, 0.52, 0.68, 0.28, jacket, 0, 1.06, 0);
  box(g, 0.54, 0.1, 0.3, accent, 0, 0.77, 0); // belt
  box(g, 0.38, 0.44, 0.18, solidMat(0x5c3c20), 0, 1.1, -0.22); // backpack
  box(g, 0.24, 0.08, 0.04, accent, 0, 1.16, -0.32); // buckle

  // Head (facing +Z)
  const head = new THREE.Group();
  head.position.set(0, 1.42, 0);
  box(head, 0.46, 0.46, 0.46, skin, 0, 0.23, 0);
  // Hair cap
  box(head, 0.49, 0.16, 0.49, hair, 0, 0.42, -0.01);
  box(head, 0.49, 0.26, 0.12, hair, 0, 0.28, -0.21);
  // Eyes
  box(head, 0.09, 0.07, 0.04, eyeWhite, -0.1, 0.24, 0.23);
  box(head, 0.09, 0.07, 0.04, eyeWhite, 0.1, 0.24, 0.23);
  box(head, 0.05, 0.06, 0.05, eyeMat, -0.09, 0.24, 0.24);
  box(head, 0.05, 0.06, 0.05, eyeMat, 0.09, 0.24, 0.24);
  g.add(head);

  // Arms (pivot at shoulder y = 1.36)
  const leftArmGrp = new THREE.Group();
  leftArmGrp.position.set(-0.37, 1.36, 0);
  box(leftArmGrp, 0.22, 0.48, 0.22, jacket, 0, -0.22, 0);
  box(leftArmGrp, 0.2, 0.18, 0.2, skin, 0, -0.54, 0);
  g.add(leftArmGrp);

  const rightArmGrp = new THREE.Group();
  rightArmGrp.position.set(0.37, 1.36, 0);
  box(rightArmGrp, 0.22, 0.48, 0.22, jacket, 0, -0.22, 0);
  box(rightArmGrp, 0.2, 0.18, 0.2, skin, 0, -0.54, 0);
  // Crisp small voxel tool/block in right hand (own material so color sync won't mutate matCache)
  const handBlock = box(
    rightArmGrp,
    0.26,
    0.26,
    0.26,
    new THREE.MeshLambertMaterial({ color: 0xb5844e }),
    0.04,
    -0.58,
    0.22
  );
  g.add(rightArmGrp);

  g.userData.ll = leftLegGrp;
  g.userData.rl = rightLegGrp;
  g.userData.la = leftArmGrp;
  g.userData.ra = rightArmGrp;
  g.userData.handBlock = handBlock;
  return g;
}
