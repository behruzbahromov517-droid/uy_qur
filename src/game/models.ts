import * as THREE from 'three';
import { COMPONENTS, MATERIALS, WALL_HEIGHT } from './catalog';
import {
  createMaterialTextureLibrary,
  createSolarTexture,
  MaterialTextureSet,
} from './textures';
import { ComponentId, MaterialId, ResourceNodeState } from './types';

export interface MaterialBank {
  textures: Record<MaterialId, MaterialTextureSet>;
  solarTex: THREE.CanvasTexture;
  byId: Record<MaterialId, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>;
  darkSteel: THREE.MeshStandardMaterial;
  trimAmber: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  fabricOlive: THREE.MeshStandardMaterial;
  fabricRed: THREE.MeshStandardMaterial;
  mattress: THREE.MeshStandardMaterial;
  whiteEnamel: THREE.MeshStandardMaterial;
  rust: THREE.MeshStandardMaterial;
  rubber: THREE.MeshStandardMaterial;
  glassPane: THREE.MeshPhysicalMaterial;
  solarMat: THREE.MeshStandardMaterial;
  waterMat: THREE.MeshStandardMaterial;
  waterDirtyMat: THREE.MeshStandardMaterial;
  fireMat: THREE.MeshBasicMaterial;
  leafMat: THREE.MeshStandardMaterial;
  trunkMat: THREE.MeshStandardMaterial;
  rockMat: THREE.MeshStandardMaterial;
  ghostValid: THREE.MeshBasicMaterial;
  ghostInvalid: THREE.MeshBasicMaterial;
  dispose: () => void;
}

export function createMaterialBank(maxAniso: number, isSoftwareGl: boolean): MaterialBank {
  const textures = createMaterialTextureLibrary(maxAniso);
  const solarTex = createSolarTexture(maxAniso);

  const byId: Record<MaterialId, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial> = {
    wood: new THREE.MeshStandardMaterial({
      map: textures.wood.map,
      bumpMap: textures.wood.bumpMap,
      bumpScale: 0.035,
      roughness: MATERIALS.wood.roughness,
      metalness: MATERIALS.wood.metalness,
    }),
    stone: new THREE.MeshStandardMaterial({
      map: textures.stone.map,
      bumpMap: textures.stone.bumpMap,
      bumpScale: 0.05,
      roughness: MATERIALS.stone.roughness,
      metalness: MATERIALS.stone.metalness,
    }),
    metal: new THREE.MeshStandardMaterial({
      map: textures.metal.map,
      bumpMap: textures.metal.bumpMap,
      bumpScale: 0.045,
      roughness: MATERIALS.metal.roughness,
      metalness: MATERIALS.metal.metalness,
    }),
    concrete: new THREE.MeshStandardMaterial({
      map: textures.concrete.map,
      bumpMap: textures.concrete.bumpMap,
      bumpScale: 0.035,
      roughness: MATERIALS.concrete.roughness,
      metalness: MATERIALS.concrete.metalness,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      map: textures.glass.map,
      color: 0xaedbf0,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: isSoftwareGl ? 0.42 : 0.48,
      depthWrite: false,
      clearcoat: 1.0,
    }),
    steel: new THREE.MeshPhysicalMaterial({
      map: textures.steel.map,
      bumpMap: textures.steel.bumpMap,
      bumpScale: 0.03,
      roughness: MATERIALS.steel.roughness,
      metalness: MATERIALS.steel.metalness,
      clearcoat: 0.25,
    }),
    reinforced: new THREE.MeshPhysicalMaterial({
      map: textures.reinforced.map,
      bumpMap: textures.reinforced.bumpMap,
      bumpScale: 0.045,
      roughness: MATERIALS.reinforced.roughness,
      metalness: MATERIALS.reinforced.metalness,
      clearcoat: 0.35,
    }),
  };

  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x262c34,
    roughness: 0.38,
    metalness: 0.86,
  });
  const trimAmber = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.45,
    metalness: 0.35,
  });
  const woodDark = new THREE.MeshStandardMaterial({
    color: 0x4b321d,
    roughness: 0.92,
    metalness: 0.02,
  });
  const fabricOlive = new THREE.MeshStandardMaterial({
    color: 0x4c5a3c,
    roughness: 0.95,
    metalness: 0,
  });
  const fabricRed = new THREE.MeshStandardMaterial({
    color: 0x9b2c2c,
    roughness: 0.9,
    metalness: 0,
  });
  const mattress = new THREE.MeshStandardMaterial({
    color: 0xd4cfc5,
    roughness: 0.92,
    metalness: 0,
  });
  const whiteEnamel = new THREE.MeshStandardMaterial({
    color: 0xcbd2d9,
    roughness: 0.35,
    metalness: 0.25,
  });
  const rust = new THREE.MeshStandardMaterial({
    color: 0x7c4529,
    roughness: 0.86,
    metalness: 0.42,
  });
  const rubber = new THREE.MeshStandardMaterial({
    color: 0x1a1d21,
    roughness: 0.9,
    metalness: 0.05,
  });
  const glassPane = new THREE.MeshPhysicalMaterial({
    color: 0x8fd0ea,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    clearcoat: 1.0,
  });
  const solarMat = new THREE.MeshStandardMaterial({
    map: solarTex,
    roughness: 0.18,
    metalness: 0.65,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.15,
    metalness: 0.2,
    transparent: true,
    opacity: 0.78,
  });
  const waterDirtyMat = new THREE.MeshStandardMaterial({
    color: 0x5c7260,
    roughness: 0.25,
    metalness: 0.1,
    transparent: true,
    opacity: 0.85,
  });
  const fireMat = new THREE.MeshBasicMaterial({
    color: 0xff8a1a,
    transparent: true,
    opacity: 0.92,
  });
  const leafMat = new THREE.MeshStandardMaterial({
    color: 0x45583a,
    roughness: 0.9,
    metalness: 0,
  });
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0x4a392b,
    roughness: 0.94,
    metalness: 0,
  });
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x6b7075,
    roughness: 0.96,
    metalness: 0.04,
    flatShading: true,
  });
  const ghostValid = new THREE.MeshBasicMaterial({
    color: 0x22c55e,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const ghostInvalid = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });

  const dispose = () => {
    Object.values(textures).forEach((t) => {
      t.map.dispose();
      t.bumpMap.dispose();
    });
    solarTex.dispose();
    Object.values(byId).forEach((m) => m.dispose());
    [
      darkSteel,
      trimAmber,
      woodDark,
      fabricOlive,
      fabricRed,
      mattress,
      whiteEnamel,
      rust,
      rubber,
      glassPane,
      solarMat,
      waterMat,
      waterDirtyMat,
      fireMat,
      leafMat,
      trunkMat,
      rockMat,
      ghostValid,
      ghostInvalid,
    ].forEach((m) => m.dispose());
  };

  return {
    textures,
    solarTex,
    byId,
    darkSteel,
    trimAmber,
    woodDark,
    fabricOlive,
    fabricRed,
    mattress,
    whiteEnamel,
    rust,
    rubber,
    glassPane,
    solarMat,
    waterMat,
    waterDirtyMat,
    fireMat,
    leafMat,
    trunkMat,
    rockMat,
    ghostValid,
    ghostInvalid,
    dispose,
  };
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  rx = 0,
  ry = 0,
  rz = 0,
  castShadow = true
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = castShadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function createStructureModel(
  componentId: ComponentId,
  materialId: MaterialId,
  bank: MaterialBank,
  isGhost = false
): THREE.Group {
  const g = new THREE.Group();
  const baseMat = isGhost ? bank.ghostValid : bank.byId[materialId].clone();
  const accentMat = isGhost
    ? bank.ghostValid
    : materialId === 'wood'
      ? bank.woodDark
      : materialId === 'reinforced'
        ? bank.trimAmber
        : bank.darkSteel;

  g.userData.componentId = componentId;
  g.userData.materialId = materialId;
  g.userData.mainMaterial = baseMat;
  g.userData.isGhost = isGhost;

  switch (componentId) {
    case 'foundation': {
      addPart(g, new THREE.BoxGeometry(2, 0.24, 2), baseMat, 0, 0.24, 0);
      addPart(g, new THREE.BoxGeometry(2.04, 0.06, 2.04), accentMat, 0, 0.34, 0);
      // 4 sturdy corner footings
      for (const sx of [-0.82, 0.82]) {
        for (const sz of [-0.82, 0.82]) {
          addPart(g, new THREE.BoxGeometry(0.28, 0.14, 0.28), bank.darkSteel, sx, 0.07, sz);
        }
      }
      break;
    }
    case 'wood_floor':
    case 'stone_floor': {
      const h = componentId === 'stone_floor' ? 0.2 : 0.16;
      addPart(g, new THREE.BoxGeometry(2, h, 2), baseMat, 0, h / 2, 0);
      addPart(g, new THREE.BoxGeometry(2.02, 0.03, 0.08), accentMat, 0, h - 0.01, 0.96);
      addPart(g, new THREE.BoxGeometry(2.02, 0.03, 0.08), accentMat, 0, h - 0.01, -0.96);
      break;
    }
    case 'balcony': {
      addPart(g, new THREE.BoxGeometry(2, 0.14, 2), baseMat, 0, 0.07, 0);
      // Guardrails
      addPart(g, new THREE.BoxGeometry(2.02, 0.08, 0.08), accentMat, 0, 0.98, 0.96);
      addPart(g, new THREE.BoxGeometry(0.08, 0.08, 2.0), accentMat, -0.96, 0.98, 0);
      addPart(g, new THREE.BoxGeometry(0.08, 0.08, 2.0), accentMat, 0.96, 0.98, 0);
      for (let i = -0.8; i <= 0.81; i += 0.4) {
        addPart(g, new THREE.BoxGeometry(0.06, 0.86, 0.06), accentMat, i, 0.55, 0.96);
      }
      addPart(g, new THREE.BoxGeometry(0.06, 0.86, 0.06), accentMat, -0.96, 0.55, 0);
      addPart(g, new THREE.BoxGeometry(0.06, 0.86, 0.06), accentMat, 0.96, 0.55, 0);
      break;
    }
    case 'underground_shelter': {
      // Heavy concrete bunker rim + sloped entry + vent
      addPart(g, new THREE.BoxGeometry(3.8, 0.36, 3.8), baseMat, 0, 0.18, 0);
      addPart(g, new THREE.BoxGeometry(2.8, 0.48, 2.8), bank.darkSteel, 0, 0.42, 0);
      const hatchPivot = new THREE.Group();
      hatchPivot.position.set(0, 0.68, -0.9);
      addPart(hatchPivot, new THREE.BoxGeometry(1.8, 0.14, 1.8), accentMat, 0, 0.07, 0.9);
      addPart(hatchPivot, new THREE.TorusGeometry(0.22, 0.04, 8, 16), bank.trimAmber, 0, 0.18, 1.45, Math.PI / 2, 0, 0);
      g.add(hatchPivot);
      g.userData.doorPivot = hatchPivot;
      // Vent pipe & warning beacon
      addPart(g, new THREE.CylinderGeometry(0.14, 0.16, 1.25, 10), bank.darkSteel, 1.4, 0.62, -1.3);
      addPart(g, new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10), bank.trimAmber, 1.4, 1.25, -1.3);
      addPart(g, new THREE.BoxGeometry(0.32, 0.18, 0.14), bank.darkSteel, -1.4, 0.5, 1.2);
      break;
    }
    case 'wall': {
      addPart(g, new THREE.BoxGeometry(2, WALL_HEIGHT, 0.22), baseMat, 0, WALL_HEIGHT / 2, 0);
      // Baseboard & top beam
      addPart(g, new THREE.BoxGeometry(2.04, 0.14, 0.28), accentMat, 0, 0.07, 0);
      addPart(g, new THREE.BoxGeometry(2.04, 0.14, 0.28), accentMat, 0, WALL_HEIGHT - 0.07, 0);
      // Corner studs
      addPart(g, new THREE.BoxGeometry(0.14, WALL_HEIGHT, 0.28), accentMat, -0.95, WALL_HEIGHT / 2, 0);
      addPart(g, new THREE.BoxGeometry(0.14, WALL_HEIGHT, 0.28), accentMat, 0.95, WALL_HEIGHT / 2, 0);
      break;
    }
    case 'fence': {
      addPart(g, new THREE.BoxGeometry(0.12, 1.22, 0.12), accentMat, -0.92, 0.61, 0);
      addPart(g, new THREE.BoxGeometry(0.12, 1.22, 0.12), accentMat, 0.92, 0.61, 0);
      addPart(g, new THREE.BoxGeometry(1.92, 0.09, 0.08), accentMat, 0, 0.35, 0);
      addPart(g, new THREE.BoxGeometry(1.92, 0.09, 0.08), accentMat, 0, 0.92, 0);
      for (let x = -0.68; x <= 0.69; x += 0.27) {
        addPart(g, new THREE.BoxGeometry(0.14, 1.15, 0.05), baseMat, x, 0.59, 0);
      }
      break;
    }
    case 'defensive_wall': {
      addPart(g, new THREE.BoxGeometry(2, 2.55, 0.42), baseMat, 0, 1.275, 0);
      // Angled buttresses
      addPart(g, new THREE.BoxGeometry(0.24, 1.4, 0.62), accentMat, -0.78, 0.7, 0);
      addPart(g, new THREE.BoxGeometry(0.24, 1.4, 0.62), accentMat, 0.78, 0.7, 0);
      // Battlement top + razor coil
      addPart(g, new THREE.BoxGeometry(2.06, 0.22, 0.52), accentMat, 0, 2.55, 0);
      for (let x = -0.75; x <= 0.76; x += 0.38) {
        addPart(g, new THREE.TorusGeometry(0.16, 0.022, 6, 12), bank.darkSteel, x, 2.78, 0, 0, 0.4, 0);
      }
      break;
    }
    case 'watchtower': {
      // 4 legs + X-bracing
      for (const sx of [-0.9, 0.9]) {
        for (const sz of [-0.9, 0.9]) {
          addPart(g, new THREE.BoxGeometry(0.18, 3.4, 0.18), accentMat, sx, 1.7, sz);
        }
      }
      // Cross braces
      addPart(g, new THREE.BoxGeometry(1.9, 0.1, 0.08), baseMat, 0, 1.4, 0.9, 0, 0, 0.58);
      addPart(g, new THREE.BoxGeometry(1.9, 0.1, 0.08), baseMat, 0, 1.4, -0.9, 0, 0, -0.58);
      // Platform deck
      addPart(g, new THREE.BoxGeometry(2.35, 0.22, 2.35), baseMat, 0, 3.4, 0);
      // Guard box railings
      addPart(g, new THREE.BoxGeometry(2.35, 0.85, 0.12), baseMat, 0, 3.9, 1.1);
      addPart(g, new THREE.BoxGeometry(2.35, 0.85, 0.12), baseMat, 0, 3.9, -1.1);
      addPart(g, new THREE.BoxGeometry(0.12, 0.85, 2.35), baseMat, -1.1, 3.9, 0);
      addPart(g, new THREE.BoxGeometry(0.12, 0.85, 2.35), baseMat, 1.1, 3.9, 0);
      // Canopy posts + sloped roof
      for (const sx of [-1.04, 1.04]) {
        for (const sz of [-1.04, 1.04]) {
          addPart(g, new THREE.BoxGeometry(0.12, 1.3, 0.12), accentMat, sx, 4.7, sz);
        }
      }
      addPart(g, new THREE.ConeGeometry(1.92, 0.85, 4), accentMat, 0, 5.7, 0, 0, Math.PI / 4, 0);
      // Beacon lens
      const lensMat = isGhost ? bank.ghostValid : new THREE.MeshBasicMaterial({ color: 0xffd27a });
      const lens = addPart(g, new THREE.BoxGeometry(0.32, 0.2, 0.32), lensMat, 0, 5.18, 0.9, 0, 0, 0, false);
      g.userData.lightLens = lens;
      break;
    }
    case 'door':
    case 'reinforced_door': {
      const isReinf = componentId === 'reinforced_door';
      // Frame left, right, header
      addPart(g, new THREE.BoxGeometry(0.42, WALL_HEIGHT, 0.26), baseMat, -0.79, WALL_HEIGHT / 2, 0);
      addPart(g, new THREE.BoxGeometry(0.42, WALL_HEIGHT, 0.26), baseMat, 0.79, WALL_HEIGHT / 2, 0);
      addPart(g, new THREE.BoxGeometry(2.02, 0.42, 0.28), baseMat, 0, WALL_HEIGHT - 0.21, 0);
      // Hinged door pivot
      const pivot = new THREE.Group();
      pivot.position.set(-0.56, 0, 0);
      addPart(pivot, new THREE.BoxGeometry(1.12, WALL_HEIGHT - 0.44, isReinf ? 0.16 : 0.1), isReinf ? bank.darkSteel : baseMat, 0.56, (WALL_HEIGHT - 0.44) / 2, 0);
      if (isReinf) {
        addPart(pivot, new THREE.BoxGeometry(1.14, 0.12, 0.22), bank.trimAmber, 0.56, 0.65, 0);
        addPart(pivot, new THREE.BoxGeometry(1.14, 0.12, 0.22), bank.trimAmber, 0.56, 1.35, 0);
        addPart(g, new THREE.BoxGeometry(0.16, 0.26, 0.08), bank.darkSteel, 0.75, 1.2, 0.16);
      }
      addPart(pivot, new THREE.BoxGeometry(0.14, 0.06, 0.2), bank.trimAmber, 0.94, 1.0, 0);
      g.add(pivot);
      g.userData.doorPivot = pivot;
      break;
    }
    case 'window': {
      // Lower sill wall, header, left/right mullions
      addPart(g, new THREE.BoxGeometry(2, 0.85, 0.22), baseMat, 0, 0.425, 0);
      addPart(g, new THREE.BoxGeometry(2, 0.45, 0.22), baseMat, 0, WALL_HEIGHT - 0.225, 0);
      addPart(g, new THREE.BoxGeometry(0.36, 1.1, 0.22), baseMat, -0.82, 1.4, 0);
      addPart(g, new THREE.BoxGeometry(0.36, 1.1, 0.22), baseMat, 0.82, 1.4, 0);
      addPart(g, new THREE.BoxGeometry(1.34, 0.08, 0.3), accentMat, 0, 0.87, 0);
      // Glass pane + cross bar
      addPart(g, new THREE.BoxGeometry(1.26, 1.06, 0.05), isGhost ? bank.ghostValid : bank.glassPane, 0, 1.4, 0, 0, 0, 0, false);
      addPart(g, new THREE.BoxGeometry(0.05, 1.08, 0.09), accentMat, 0, 1.4, 0);
      break;
    }
    case 'gate': {
      // Heavy twin gate pillars
      addPart(g, new THREE.BoxGeometry(0.38, 2.75, 0.44), accentMat, -1.85, 1.375, 0);
      addPart(g, new THREE.BoxGeometry(0.38, 2.75, 0.44), accentMat, 1.85, 1.375, 0);
      addPart(g, new THREE.BoxGeometry(4.1, 0.24, 0.42), accentMat, 0, 2.65, 0);
      // Left & right swinging leaves
      const leftPivot = new THREE.Group();
      leftPivot.position.set(-1.66, 0, 0);
      addPart(leftPivot, new THREE.BoxGeometry(1.62, 2.35, 0.14), baseMat, 0.81, 1.2, 0);
      addPart(leftPivot, new THREE.BoxGeometry(1.62, 0.14, 0.2), bank.trimAmber, 0.81, 1.9, 0);
      const rightPivot = new THREE.Group();
      rightPivot.position.set(1.66, 0, 0);
      addPart(rightPivot, new THREE.BoxGeometry(1.62, 2.35, 0.14), baseMat, -0.81, 1.2, 0);
      addPart(rightPivot, new THREE.BoxGeometry(1.62, 0.14, 0.2), bank.trimAmber, -0.81, 1.9, 0);
      g.add(leftPivot, rightPivot);
      g.userData.doorPivot = leftPivot;
      g.userData.doorRightPivot = rightPivot;
      break;
    }
    case 'garage_door': {
      addPart(g, new THREE.BoxGeometry(0.36, WALL_HEIGHT, 0.34), accentMat, -1.82, WALL_HEIGHT / 2, 0);
      addPart(g, new THREE.BoxGeometry(0.36, WALL_HEIGHT, 0.34), accentMat, 1.82, WALL_HEIGHT / 2, 0);
      addPart(g, new THREE.BoxGeometry(4.0, 0.38, 0.38), accentMat, 0, WALL_HEIGHT - 0.19, 0);
      const shutter = new THREE.Group();
      shutter.position.set(0, 0, 0);
      for (let i = 0; i < 4; i++) {
        addPart(shutter, new THREE.BoxGeometry(3.32, 0.46, 0.12), baseMat, 0, 0.25 + i * 0.5, 0);
      }
      addPart(shutter, new THREE.BoxGeometry(3.34, 0.1, 0.18), bank.trimAmber, 0, 0.12, 0);
      g.add(shutter);
      g.userData.garageDoorMesh = shutter;
      break;
    }
    case 'ceiling': {
      addPart(g, new THREE.BoxGeometry(2, 0.18, 2), baseMat, 0, 0.09, 0);
      addPart(g, new THREE.BoxGeometry(2.04, 0.06, 0.14), accentMat, 0, 0.05, -0.86);
      addPart(g, new THREE.BoxGeometry(2.04, 0.06, 0.14), accentMat, 0, 0.05, 0.86);
      break;
    }
    case 'roof': {
      // Pitched gabled roof built from two angled slabs + gable ends + ridge beam
      addPart(g, new THREE.BoxGeometry(2.22, 0.12, 1.38), baseMat, 0, 0.48, 0.54, 0.52, 0, 0);
      addPart(g, new THREE.BoxGeometry(2.22, 0.12, 1.38), baseMat, 0, 0.48, -0.54, -0.52, 0, 0);
      addPart(g, new THREE.BoxGeometry(2.26, 0.14, 0.18), accentMat, 0, 0.86, 0);
      const triShape = new THREE.Shape();
      triShape.moveTo(-1.02, 0);
      triShape.lineTo(1.02, 0);
      triShape.lineTo(0, 0.72);
      triShape.closePath();
      const triGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.14, bevelEnabled: false });
      addPart(g, triGeo, baseMat, 0.94, 0.06, 0, 0, Math.PI / 2, 0);
      addPart(g, triGeo, baseMat, -1.08, 0.06, 0, 0, Math.PI / 2, 0);
      break;
    }
    case 'stairs': {
      const steps = 8;
      for (let i = 0; i < steps; i++) {
        const y = ((i + 0.5) / steps) * WALL_HEIGHT;
        const z = -0.85 + (i / (steps - 1)) * 1.7;
        addPart(g, new THREE.BoxGeometry(1.45, 0.12, 0.34), baseMat, 0, y, z);
      }
      // Stringer beams
      addPart(g, new THREE.BoxGeometry(0.12, 0.24, 3.0), accentMat, -0.72, WALL_HEIGHT * 0.48, 0, -0.84, 0, 0);
      addPart(g, new THREE.BoxGeometry(0.12, 0.24, 3.0), accentMat, 0.72, WALL_HEIGHT * 0.48, 0, -0.84, 0, 0);
      break;
    }
    case 'ladder': {
      addPart(g, new THREE.BoxGeometry(0.08, WALL_HEIGHT + 0.25, 0.08), accentMat, -0.28, (WALL_HEIGHT + 0.25) / 2, 0);
      addPart(g, new THREE.BoxGeometry(0.08, WALL_HEIGHT + 0.25, 0.08), accentMat, 0.28, (WALL_HEIGHT + 0.25) / 2, 0);
      for (let y = 0.28; y <= WALL_HEIGHT + 0.05; y += 0.34) {
        addPart(g, new THREE.CylinderGeometry(0.032, 0.032, 0.54, 8), baseMat, 0, y, 0, 0, 0, Math.PI / 2);
      }
      break;
    }
    case 'turret': {
      // Heavy tripod pedestal
      addPart(g, new THREE.CylinderGeometry(0.45, 0.62, 0.28, 8), bank.darkSteel, 0, 0.14, 0);
      addPart(g, new THREE.CylinderGeometry(0.16, 0.24, 0.78, 8), baseMat, 0, 0.65, 0);
      // Rotating head
      const head = new THREE.Group();
      head.position.set(0, 1.15, 0);
      addPart(head, new THREE.BoxGeometry(0.56, 0.34, 0.78), baseMat, 0, 0, 0);
      addPart(head, new THREE.BoxGeometry(0.32, 0.24, 0.22), bank.trimAmber, 0, 0.22, -0.1);
      // Dual barrels
      addPart(head, new THREE.CylinderGeometry(0.045, 0.045, 0.72, 8), bank.darkSteel, -0.14, 0.02, 0.68, Math.PI / 2, 0, 0);
      addPart(head, new THREE.CylinderGeometry(0.045, 0.045, 0.72, 8), bank.darkSteel, 0.14, 0.02, 0.68, Math.PI / 2, 0, 0);
      // Sensor eye
      const eyeMat = isGhost ? bank.ghostValid : new THREE.MeshBasicMaterial({ color: 0x22d3ee });
      const eye = addPart(head, new THREE.BoxGeometry(0.18, 0.08, 0.08), eyeMat, 0, 0.1, 0.4, 0, 0, 0, false);
      // Muzzle flash
      const flashMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.95 });
      const flash = addPart(head, new THREE.SphereGeometry(0.16, 8, 8), flashMat, 0, 0.02, 1.08, 0, 0, 0, false);
      flash.visible = false;
      g.add(head);
      g.userData.turretHead = head;
      g.userData.muzzleFlash = flash;
      g.userData.powerLed = eye;
      break;
    }
    case 'spike_trap': {
      addPart(g, new THREE.BoxGeometry(1.75, 0.12, 1.75), accentMat, 0, 0.06, 0);
      for (const sx of [-0.55, 0, 0.55]) {
        for (const sz of [-0.55, 0, 0.55]) {
          addPart(g, new THREE.ConeGeometry(0.09, 0.58, 6), baseMat, sx, 0.34, sz, (sz * 0.25), 0, (-sx * 0.25));
        }
      }
      break;
    }
    case 'security_camera': {
      addPart(g, new THREE.BoxGeometry(0.4, 0.14, 0.4), bank.darkSteel, 0, 0.07, 0);
      addPart(g, new THREE.CylinderGeometry(0.055, 0.07, 2.05, 8), bank.darkSteel, 0, 1.1, 0);
      const camHead = new THREE.Group();
      camHead.position.set(0, 2.15, 0);
      addPart(camHead, new THREE.BoxGeometry(0.22, 0.18, 0.44), bank.whiteEnamel, 0, 0, 0.14);
      addPart(camHead, new THREE.CylinderGeometry(0.07, 0.07, 0.1, 10), bank.rubber, 0, 0, 0.38, Math.PI / 2, 0, 0);
      const ledMat = isGhost ? bank.ghostValid : new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const led = addPart(camHead, new THREE.SphereGeometry(0.035, 8, 8), ledMat, 0.08, 0.07, 0.36, 0, 0, 0, false);
      g.add(camHead);
      g.userData.cameraHead = camHead;
      g.userData.powerLed = led;
      break;
    }
    case 'alarm_system': {
      addPart(g, new THREE.BoxGeometry(0.44, 0.16, 0.44), bank.darkSteel, 0, 0.08, 0);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.08, 2.1, 8), bank.darkSteel, 0, 1.1, 0);
      addPart(g, new THREE.BoxGeometry(0.26, 0.3, 0.22), bank.trimAmber, 0, 1.75, 0.06);
      // Dual siren horns
      addPart(g, new THREE.ConeGeometry(0.14, 0.28, 10), bank.whiteEnamel, -0.22, 2.1, 0, 0, 0, Math.PI / 2);
      addPart(g, new THREE.ConeGeometry(0.14, 0.28, 10), bank.whiteEnamel, 0.22, 2.1, 0, 0, 0, -Math.PI / 2);
      const beaconMat = isGhost ? bank.ghostValid : new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const beacon = addPart(g, new THREE.CylinderGeometry(0.11, 0.13, 0.22, 10), beaconMat, 0, 2.34, 0, 0, 0, 0, false);
      g.userData.alarmBeacon = beacon;
      break;
    }
    case 'perimeter_light':
    case 'floodlight': {
      const isFlood = componentId === 'floodlight';
      const h = isFlood ? 3.2 : 2.9;
      addPart(g, new THREE.BoxGeometry(0.42, 0.14, 0.42), bank.darkSteel, 0, 0.07, 0);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.085, h, 8), bank.darkSteel, 0, h / 2, 0);
      if (isFlood) {
        addPart(g, new THREE.BoxGeometry(0.75, 0.32, 0.22), bank.darkSteel, 0, h, 0.12, 0.28, 0, 0);
      } else {
        addPart(g, new THREE.BoxGeometry(0.12, 0.12, 0.55), bank.darkSteel, 0, h, 0.22);
      }
      const lensMat = isGhost ? bank.ghostValid : new THREE.MeshBasicMaterial({ color: isFlood ? 0xe0f2fe : 0xffcf70 });
      const lens = addPart(
        g,
        new THREE.BoxGeometry(isFlood ? 0.65 : 0.26, isFlood ? 0.22 : 0.1, isFlood ? 0.06 : 0.24),
        lensMat,
        0,
        isFlood ? h - 0.02 : h - 0.09,
        isFlood ? 0.24 : 0.42,
        isFlood ? 0.28 : 0,
        0,
        0,
        false
      );
      g.userData.lightLens = lens;
      break;
    }
    case 'bed': {
      addPart(g, new THREE.BoxGeometry(1.05, 0.22, 1.8), baseMat, 0, 0.26, 0);
      addPart(g, new THREE.BoxGeometry(1.05, 0.62, 0.12), accentMat, 0, 0.42, -0.84);
      addPart(g, new THREE.BoxGeometry(0.95, 0.18, 1.66), isGhost ? bank.ghostValid : bank.mattress, 0, 0.44, 0.02);
      addPart(g, new THREE.BoxGeometry(0.97, 0.1, 1.1), isGhost ? bank.ghostValid : bank.fabricOlive, 0, 0.52, 0.28);
      addPart(g, new THREE.BoxGeometry(0.7, 0.12, 0.36), isGhost ? bank.ghostValid : bank.whiteEnamel, 0, 0.56, -0.58);
      for (const sx of [-0.46, 0.46]) {
        for (const sz of [-0.82, 0.82]) {
          addPart(g, new THREE.BoxGeometry(0.1, 0.2, 0.1), accentMat, sx, 0.1, sz);
        }
      }
      break;
    }
    case 'crafting_table': {
      addPart(g, new THREE.BoxGeometry(1.55, 0.12, 0.85), baseMat, 0, 0.84, 0);
      for (const sx of [-0.66, 0.66]) {
        for (const sz of [-0.32, 0.32]) {
          addPart(g, new THREE.BoxGeometry(0.1, 0.82, 0.1), accentMat, sx, 0.41, sz);
        }
      }
      addPart(g, new THREE.BoxGeometry(1.4, 0.08, 0.68), accentMat, 0, 0.24, 0);
      // Vise + toolbox + pegboard accent
      addPart(g, new THREE.BoxGeometry(0.24, 0.2, 0.2), bank.darkSteel, -0.5, 0.99, 0.24);
      addPart(g, new THREE.BoxGeometry(0.42, 0.18, 0.24), bank.fabricRed, 0.42, 0.99, -0.15);
      addPart(g, new THREE.BoxGeometry(0.32, 0.04, 0.1), bank.trimAmber, 0, 0.92, 0.1);
      break;
    }
    case 'cooking_station': {
      addPart(g, new THREE.BoxGeometry(1.2, 0.86, 0.8), baseMat, 0, 0.43, 0);
      addPart(g, new THREE.BoxGeometry(1.24, 0.08, 0.84), bank.darkSteel, 0, 0.88, 0);
      // Burners + pot
      addPart(g, new THREE.CylinderGeometry(0.18, 0.2, 0.04, 12), bank.rubber, -0.3, 0.93, 0);
      addPart(g, new THREE.CylinderGeometry(0.18, 0.2, 0.04, 12), bank.rubber, 0.3, 0.93, 0);
      addPart(g, new THREE.CylinderGeometry(0.16, 0.15, 0.22, 12), bank.whiteEnamel, -0.3, 1.06, 0);
      // Hood flue
      addPart(g, new THREE.BoxGeometry(1.16, 0.18, 0.62), accentMat, 0, 1.48, -0.06);
      addPart(g, new THREE.CylinderGeometry(0.12, 0.12, 0.55, 10), bank.darkSteel, 0, 1.82, -0.16);
      break;
    }
    case 'medical_station': {
      addPart(g, new THREE.BoxGeometry(1.1, 0.9, 0.65), bank.whiteEnamel, 0, 0.45, 0);
      addPart(g, new THREE.BoxGeometry(0.95, 0.65, 0.28), bank.whiteEnamel, 0, 1.32, -0.18);
      // Red cross badge
      addPart(g, new THREE.BoxGeometry(0.32, 0.09, 0.04), bank.fabricRed, 0, 1.34, -0.02);
      addPart(g, new THREE.BoxGeometry(0.09, 0.32, 0.04), bank.fabricRed, 0, 1.34, -0.02);
      addPart(g, new THREE.BoxGeometry(0.45, 0.06, 0.3), bank.darkSteel, 0.2, 0.93, 0.08);
      break;
    }
    case 'table_chairs': {
      addPart(g, new THREE.BoxGeometry(1.1, 0.09, 1.0), baseMat, 0, 0.76, 0);
      for (const sx of [-0.46, 0.46]) {
        for (const sz of [-0.4, 0.4]) {
          addPart(g, new THREE.BoxGeometry(0.08, 0.75, 0.08), accentMat, sx, 0.375, sz);
        }
      }
      // Two stools
      for (const side of [-0.72, 0.72]) {
        addPart(g, new THREE.BoxGeometry(0.38, 0.07, 0.38), baseMat, side, 0.48, 0);
        addPart(g, new THREE.BoxGeometry(0.06, 0.46, 0.06), accentMat, side - 0.13, 0.23, -0.13);
        addPart(g, new THREE.BoxGeometry(0.06, 0.46, 0.06), accentMat, side + 0.13, 0.23, 0.13);
      }
      break;
    }
    case 'storage_box': {
      addPart(g, new THREE.BoxGeometry(1.06, 0.62, 0.72), baseMat, 0, 0.31, 0);
      addPart(g, new THREE.BoxGeometry(1.12, 0.12, 0.78), accentMat, 0, 0.66, 0);
      addPart(g, new THREE.BoxGeometry(0.14, 0.16, 0.06), bank.trimAmber, -0.28, 0.56, 0.38);
      addPart(g, new THREE.BoxGeometry(0.14, 0.16, 0.06), bank.trimAmber, 0.28, 0.56, 0.38);
      break;
    }
    case 'weapon_rack': {
      addPart(g, new THREE.BoxGeometry(1.2, 0.14, 0.5), baseMat, 0, 0.07, 0);
      addPart(g, new THREE.BoxGeometry(0.1, 1.38, 0.12), accentMat, -0.52, 0.74, -0.12);
      addPart(g, new THREE.BoxGeometry(0.1, 1.38, 0.12), accentMat, 0.52, 0.74, -0.12);
      addPart(g, new THREE.BoxGeometry(1.18, 0.12, 0.18), accentMat, 0, 1.15, -0.12);
      // 3 rifles on rack
      for (const rx of [-0.28, 0, 0.28]) {
        addPart(g, new THREE.BoxGeometry(0.06, 1.02, 0.08), bank.darkSteel, rx, 0.72, -0.02);
        addPart(g, new THREE.BoxGeometry(0.09, 0.34, 0.12), bank.woodDark, rx, 0.36, -0.02);
      }
      break;
    }
    case 'refrigerator': {
      addPart(g, new THREE.BoxGeometry(0.86, 1.72, 0.8), bank.whiteEnamel, 0, 0.86, 0);
      addPart(g, new THREE.BoxGeometry(0.88, 0.04, 0.05), bank.darkSteel, 0, 1.18, 0.41);
      addPart(g, new THREE.BoxGeometry(0.05, 0.38, 0.07), bank.darkSteel, 0.3, 1.44, 0.44);
      addPart(g, new THREE.BoxGeometry(0.05, 0.52, 0.07), bank.darkSteel, 0.3, 0.78, 0.44);
      const ledMat = isGhost ? bank.ghostValid : new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
      const led = addPart(g, new THREE.BoxGeometry(0.16, 0.04, 0.03), ledMat, -0.22, 1.56, 0.41, 0, 0, 0, false);
      g.userData.powerLed = led;
      break;
    }
    case 'generator': {
      // Skid frame
      addPart(g, new THREE.BoxGeometry(1.32, 0.12, 0.9), bank.darkSteel, 0, 0.06, 0);
      // Engine block + yellow fuel tank canopy
      addPart(g, new THREE.BoxGeometry(0.95, 0.62, 0.68), bank.darkSteel, -0.08, 0.43, 0);
      addPart(g, new THREE.BoxGeometry(0.88, 0.24, 0.66), bank.trimAmber, -0.08, 0.84, 0);
      // Exhaust stack
      addPart(g, new THREE.CylinderGeometry(0.055, 0.065, 0.55, 8), bank.rust, 0.48, 0.96, -0.18);
      // Status LED
      const ledMat = isGhost ? bank.ghostValid : new THREE.MeshBasicMaterial({ color: 0x22c55e });
      const led = addPart(g, new THREE.SphereGeometry(0.055, 8, 8), ledMat, 0.4, 0.62, 0.36, 0, 0, 0, false);
      g.userData.powerLed = led;
      break;
    }
    case 'solar_panel': {
      addPart(g, new THREE.BoxGeometry(0.5, 0.1, 0.5), bank.darkSteel, 0, 0.05, 0);
      addPart(g, new THREE.CylinderGeometry(0.06, 0.08, 0.72, 8), bank.darkSteel, 0, 0.4, 0);
      // Angled silicon panel
      const panelGroup = new THREE.Group();
      panelGroup.position.set(0, 0.78, 0);
      panelGroup.rotation.x = -0.46;
      addPart(panelGroup, new THREE.BoxGeometry(1.62, 0.07, 1.18), bank.darkSteel, 0, 0, 0);
      addPart(panelGroup, new THREE.BoxGeometry(1.52, 0.08, 1.08), isGhost ? bank.ghostValid : bank.solarMat, 0, 0.01, 0);
      g.add(panelGroup);
      break;
    }
    case 'battery': {
      addPart(g, new THREE.BoxGeometry(1.02, 1.08, 0.68), bank.darkSteel, 0, 0.54, 0);
      addPart(g, new THREE.BoxGeometry(1.08, 0.1, 0.74), bank.trimAmber, 0, 1.1, 0);
      // Glowing charge cells
      const ledMat = isGhost ? bank.ghostValid : new THREE.MeshBasicMaterial({ color: 0x22d3ee });
      for (const bx of [-0.28, 0, 0.28]) {
        const bar = addPart(g, new THREE.BoxGeometry(0.16, 0.62, 0.06), ledMat, bx, 0.54, 0.35, 0, 0, 0, false);
        if (!g.userData.powerLed) g.userData.powerLed = bar;
      }
      break;
    }
    case 'cable_node': {
      addPart(g, new THREE.BoxGeometry(0.4, 0.12, 0.4), bank.darkSteel, 0, 0.06, 0);
      addPart(g, new THREE.CylinderGeometry(0.055, 0.07, 1.72, 8), bank.darkSteel, 0, 0.94, 0);
      addPart(g, new THREE.BoxGeometry(0.32, 0.22, 0.22), bank.trimAmber, 0, 1.62, 0);
      const nodeLed = addPart(
        g,
        new THREE.SphereGeometry(0.065, 8, 8),
        isGhost ? bank.ghostValid : new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
        0,
        1.88,
        0,
        0,
        0,
        0,
        false
      );
      g.userData.powerLed = nodeLed;
      break;
    }
    case 'water_collector': {
      // 4 posts + slanted rain tarp + collection barrel
      for (const sx of [-0.55, 0.55]) {
        for (const sz of [-0.55, 0.55]) {
          addPart(g, new THREE.BoxGeometry(0.09, 1.3, 0.09), bank.woodDark, sx, 0.65, sz);
        }
      }
      addPart(g, new THREE.BoxGeometry(1.36, 0.06, 1.36), isGhost ? bank.ghostValid : bank.fabricOlive, 0, 1.28, 0, 0.22, 0, 0);
      addPart(g, new THREE.CylinderGeometry(0.36, 0.36, 0.78, 12), bank.darkSteel, 0, 0.39, 0.15);
      addPart(g, new THREE.CylinderGeometry(0.32, 0.32, 0.06, 12), isGhost ? bank.ghostValid : bank.waterDirtyMat, 0, 0.77, 0.15);
      break;
    }
    case 'water_tank': {
      // Elevated steel stand + ribbed blue/steel tank
      for (const sx of [-0.52, 0.52]) {
        for (const sz of [-0.52, 0.52]) {
          addPart(g, new THREE.BoxGeometry(0.12, 0.85, 0.12), bank.darkSteel, sx, 0.425, sz);
        }
      }
      addPart(g, new THREE.BoxGeometry(1.24, 0.1, 1.24), bank.darkSteel, 0, 0.85, 0);
      addPart(g, new THREE.CylinderGeometry(0.68, 0.68, 1.35, 16), baseMat, 0, 1.56, 0);
      addPart(g, new THREE.TorusGeometry(0.69, 0.035, 8, 24), bank.darkSteel, 0, 1.2, 0, Math.PI / 2, 0, 0);
      addPart(g, new THREE.TorusGeometry(0.69, 0.035, 8, 24), bank.darkSteel, 0, 1.9, 0, Math.PI / 2, 0, 0);
      addPart(g, new THREE.CylinderGeometry(0.14, 0.14, 0.18, 10), bank.waterMat, 0, 2.3, 0);
      break;
    }
    case 'water_purifier': {
      addPart(g, new THREE.BoxGeometry(1.16, 0.16, 0.82), bank.darkSteel, 0, 0.08, 0);
      // Twin filter cylinders
      addPart(g, new THREE.CylinderGeometry(0.18, 0.18, 1.15, 12), bank.whiteEnamel, -0.28, 0.74, 0);
      addPart(g, new THREE.CylinderGeometry(0.18, 0.18, 1.15, 12), bank.whiteEnamel, 0.28, 0.74, 0);
      // Blue clean water window column
      addPart(g, new THREE.CylinderGeometry(0.08, 0.08, 0.9, 10), isGhost ? bank.ghostValid : bank.waterMat, 0, 0.76, 0.18);
      addPart(g, new THREE.BoxGeometry(0.85, 0.12, 0.35), bank.darkSteel, 0, 1.38, 0);
      break;
    }
    case 'barrel_fire': {
      addPart(g, new THREE.CylinderGeometry(0.32, 0.32, 0.86, 12), bank.rust, 0, 0.43, 0);
      addPart(g, new THREE.TorusGeometry(0.33, 0.025, 6, 16), bank.darkSteel, 0, 0.26, 0, Math.PI / 2, 0, 0);
      addPart(g, new THREE.TorusGeometry(0.33, 0.025, 6, 16), bank.darkSteel, 0, 0.62, 0, Math.PI / 2, 0, 0);
      if (!isGhost) {
        const flame = new THREE.Group();
        flame.position.set(0, 0.9, 0);
        const f1 = addPart(flame, new THREE.ConeGeometry(0.22, 0.56, 7), bank.fireMat, 0, 0.18, 0, 0, 0, 0, false);
        const f2 = addPart(flame, new THREE.ConeGeometry(0.14, 0.42, 6), new THREE.MeshBasicMaterial({ color: 0xffe066 }), 0.04, 0.15, -0.02, 0, 0.8, 0, false);
        f1.castShadow = false;
        f2.castShadow = false;
        g.add(flame);
        g.userData.flameMesh = flame;
      }
      break;
    }
    case 'sandbag_decor': {
      const bagMat = isGhost ? bank.ghostValid : new THREE.MeshStandardMaterial({ color: 0x9b8c6b, roughness: 0.98 });
      for (let row = 0; row < 3; row++) {
        const count = row === 2 ? 2 : 3;
        for (let i = 0; i < count; i++) {
          const x = (i - (count - 1) / 2) * 0.48;
          addPart(g, new THREE.CapsuleGeometry(0.14, 0.28, 4, 8), bagMat, x, 0.14 + row * 0.22, 0, 0, 0, Math.PI / 2);
        }
      }
      break;
    }
    case 'supply_crate_decor': {
      addPart(g, new THREE.BoxGeometry(0.84, 0.58, 0.84), baseMat, 0, 0.29, 0);
      addPart(g, new THREE.BoxGeometry(0.88, 0.08, 0.88), accentMat, 0, 0.58, 0);
      addPart(g, new THREE.BoxGeometry(0.88, 0.08, 0.88), accentMat, 0, 0.04, 0);
      break;
    }
    case 'banner_flag': {
      addPart(g, new THREE.CylinderGeometry(0.045, 0.06, 3.55, 8), accentMat, 0, 1.775, 0);
      addPart(g, new THREE.SphereGeometry(0.08, 8, 8), bank.trimAmber, 0, 3.58, 0);
      const flag = addPart(g, new THREE.BoxGeometry(1.15, 0.68, 0.04), isGhost ? bank.ghostValid : bank.trimAmber, 0.6, 3.05, 0);
      g.userData.flagMesh = flag;
      break;
    }
  }

  // Health bar sprite (hidden when full HP)
  if (!isGhost) {
    const def = COMPONENTS[componentId];
    const barGroup = new THREE.Group();
    barGroup.position.set(0, Math.max(1.3, def.height + 0.35), 0);
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x0b0e13, side: THREE.DoubleSide })
    );
    const fill = new THREE.Mesh(
      new THREE.PlaneGeometry(1.04, 0.075),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide })
    );
    fill.position.z = 0.006;
    barGroup.add(bg, fill);
    barGroup.visible = false;
    g.add(barGroup);
    g.userData.hpBarGroup = barGroup;
    g.userData.hpBarFill = fill;
  }

  return g;
}

export function setGhostColor(group: THREE.Group, valid: boolean, bank: MaterialBank): void {
  const mat = valid ? bank.ghostValid : bank.ghostInvalid;
  group.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      if (m.userData.ignoreGhost) return;
      m.material = mat;
    }
  });
}

export function createResourceNodeModel(
  node: ResourceNodeState,
  bank: MaterialBank
): THREE.Group {
  const g = new THREE.Group();
  g.userData.resourceNodeId = node.id;

  if (node.type === 'tree') {
    addPart(g, new THREE.CylinderGeometry(0.18, 0.3, 1.8, 7), bank.trunkMat, 0, 0.9, 0);
    addPart(g, new THREE.ConeGeometry(1.25, 2.2, 7), bank.leafMat, 0, 2.3, 0);
    addPart(g, new THREE.ConeGeometry(0.95, 1.8, 7), bank.leafMat, 0, 3.2, 0);
    addPart(g, new THREE.ConeGeometry(0.62, 1.35, 7), bank.leafMat, 0, 3.95, 0);
  } else if (node.type === 'rock') {
    addPart(g, new THREE.DodecahedronGeometry(0.95, 0), bank.rockMat, 0, 0.55, 0, 0.2, 0.4, 0.1);
    addPart(g, new THREE.DodecahedronGeometry(0.55, 0), bank.rockMat, 0.65, 0.32, 0.35, 0.3, 1.1, 0);
    addPart(g, new THREE.DodecahedronGeometry(0.45, 0), bank.rockMat, -0.58, 0.26, -0.22);
  } else if (node.type === 'wreck') {
    // Rusted post-apocalyptic car chassis
    addPart(g, new THREE.BoxGeometry(1.65, 0.6, 3.2), bank.rust, 0, 0.55, 0);
    addPart(g, new THREE.BoxGeometry(1.42, 0.52, 1.55), bank.rust, 0, 1.08, -0.2);
    for (const sx of [-0.78, 0.78]) {
      for (const sz of [-1.05, 1.05]) {
        addPart(g, new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10), bank.rubber, sx, 0.32, sz, 0, 0, Math.PI / 2);
      }
    }
  } else if (node.type === 'fuel_drum') {
    addPart(g, new THREE.CylinderGeometry(0.34, 0.34, 0.94, 12), bank.fabricRed, -0.25, 0.47, 0);
    addPart(g, new THREE.CylinderGeometry(0.34, 0.34, 0.94, 12), bank.trimAmber, 0.32, 0.47, 0.25);
  } else {
    // Supply crate
    addPart(g, new THREE.BoxGeometry(1.0, 0.72, 0.8), bank.fabricOlive, 0, 0.36, 0);
    addPart(g, new THREE.BoxGeometry(1.04, 0.1, 0.84), bank.trimAmber, 0, 0.68, 0);
  }
  return g;
}

export function createEnemyModel(isBrute: boolean): THREE.Group {
  const g = new THREE.Group();
  const bodyColor = isBrute ? 0x7f1d1d : 0x3b2f2f;
  const armorColor = isBrute ? 0x26292e : 0x4b5563;
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb08b72, roughness: 0.8 });
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.85 });
  const armorMat = new THREE.MeshStandardMaterial({ color: armorColor, roughness: 0.48, metalness: 0.65 });
  const visorMat = new THREE.MeshBasicMaterial({ color: isBrute ? 0xff3b3b : 0xf59e0b });

  const scale = isBrute ? 1.24 : 1.0;
  const inner = new THREE.Group();
  inner.scale.setScalar(scale);

  // Legs
  const leftLeg = addPart(inner, new THREE.BoxGeometry(0.22, 0.72, 0.22), bodyMat, -0.14, 0.36, 0);
  const rightLeg = addPart(inner, new THREE.BoxGeometry(0.22, 0.72, 0.22), bodyMat, 0.14, 0.36, 0);
  // Torso
  addPart(inner, new THREE.BoxGeometry(0.56, 0.68, 0.34), armorMat, 0, 1.04, 0);
  // Head + glowing raider visor
  addPart(inner, new THREE.BoxGeometry(0.32, 0.34, 0.32), skinMat, 0, 1.56, 0);
  addPart(inner, new THREE.BoxGeometry(0.35, 0.16, 0.36), armorMat, 0, 1.66, 0);
  addPart(inner, new THREE.BoxGeometry(0.26, 0.08, 0.06), visorMat, 0, 1.56, 0.16, 0, 0, 0, false);
  // Arms + melee pipe/bat
  const rightArm = new THREE.Group();
  rightArm.position.set(0.36, 1.28, 0);
  addPart(rightArm, new THREE.BoxGeometry(0.18, 0.56, 0.18), bodyMat, 0, -0.22, 0.14, -0.7, 0, 0);
  addPart(rightArm, new THREE.CylinderGeometry(0.035, 0.035, 0.72, 6), armorMat, 0, -0.26, 0.5, Math.PI / 2 - 0.35, 0, 0);
  inner.add(rightArm);
  addPart(inner, new THREE.BoxGeometry(0.18, 0.54, 0.18), bodyMat, -0.36, 1.04, 0);

  g.add(inner);

  // Enemy HP bar
  const barBg = new THREE.Mesh(
    new THREE.PlaneGeometry(0.85, 0.11),
    new THREE.MeshBasicMaterial({ color: 0x0b0e13, side: THREE.DoubleSide })
  );
  const barFill = new THREE.Mesh(
    new THREE.PlaneGeometry(0.8, 0.07),
    new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide })
  );
  barFill.position.z = 0.005;
  const barGrp = new THREE.Group();
  barGrp.position.set(0, 2.08 * scale, 0);
  barGrp.add(barBg, barFill);
  g.add(barGrp);

  g.userData.leftLeg = leftLeg;
  g.userData.rightLeg = rightLeg;
  g.userData.rightArm = rightArm;
  g.userData.hpBarGroup = barGrp;
  g.userData.hpBarFill = barFill;
  return g;
}

export function buildRuinedCityBackdrop(): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: 0x1d232b,
    roughness: 0.92,
    metalness: 0.15,
  });
  const winMat = new THREE.MeshBasicMaterial({ color: 0x544028 });
  const rand = (seed: number) => {
    const x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  };

  // Ring of distant ruined towers & hills framing the horizon naturally
  const count = 44;
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2;
    const dist = 56 + rand(i + 1) * 24;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist;
    const isHill = i % 3 === 0;
    if (isHill) {
      const r = 10 + rand(i + 30) * 14;
      const h = 4 + rand(i + 60) * 9;
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, 7),
        new THREE.MeshStandardMaterial({ color: 0x262d26, roughness: 1, flatShading: true })
      );
      hill.position.set(x, h * 0.42 - 1, z);
      hill.rotation.y = rand(i + 90) * Math.PI;
      g.add(hill);
    } else {
      const w = 5 + rand(i + 11) * 7;
      const d = 5 + rand(i + 21) * 7;
      const h = 10 + rand(i + 31) * 28;
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      tower.position.set(x, h / 2 - 0.5, z);
      tower.rotation.y = rand(i + 41) * 0.5;
      g.add(tower);
      // Faint warm survivor window hints on a few buildings
      if (rand(i + 51) > 0.62) {
        const wMesh = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.8, 0.1), winMat);
        wMesh.position.set(x * 0.94, 4 + rand(i + 71) * 8, z * 0.94);
        wMesh.lookAt(0, wMesh.position.y, 0);
        g.add(wMesh);
      }
    }
  }
  return g;
}
