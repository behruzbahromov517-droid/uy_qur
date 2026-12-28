import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import {
  BASE_UPGRADES,
  BLOCKS,
  canAffordCost,
  DEFAULT_HOTBAR,
  INITIAL_MC_RESOURCES,
  MAX_HEIGHT,
  WORLD_HALF,
} from './blocks';
import { McSound } from './audio';
import { buildBlockyClouds, buildVoxelMesh, buildVoxelPlayer, buildVoxelZombie } from './models';
import { BlockMaterialSet, createMcMaterials } from './textures';
import {
  BlockId,
  CameraMode,
  McSaveData,
  McSnapshot,
  ResourceId,
  ResourceMap,
  ToastMsg,
  ToolMode,
  VoxelBlock,
  WeatherMode,
} from './types';

const SAVE_KEY = 'shadow_city_mc_v2';

interface ZombieRuntime {
  id: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  isBrute: boolean;
  cd: number;
  phase: number;
  mesh: THREE.Group;
}

interface BurstParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface Tracer {
  line: THREE.Line;
  life: number;
}

function keyOf(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

export class ShadowCityMcEngine {
  private container: HTMLElement;
  private onSnap: (s: McSnapshot) => void;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private matSet!: BlockMaterialSet;
  private sound = new McSound();
  private isSoftwareGl = false;

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private sunBox!: THREE.Mesh;
  private clouds!: THREE.Group;
  private rainLines!: THREE.LineSegments;
  private worldSceneryGroup = new THREE.Group();
  private blocksGroup = new THREE.Group();
  private zombiesGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private baseGround!: THREE.Mesh;
  private playerMesh!: THREE.Group;
  private playerWalkPhase = 0;
  private playerFacing = Math.PI;
  private playerFeetY = -0.5;

  private hoverBox!: THREE.LineSegments;
  private previewCube!: THREE.Mesh;
  private previewMat!: THREE.MeshBasicMaterial;
  private torchLights = new Map<string, THREE.PointLight>();

  private voxels = new Map<string, VoxelBlock>();
  private voxelMeshes = new Map<string, THREE.Object3D>();
  private zombies: ZombieRuntime[] = [];
  private particles: BurstParticle[] = [];
  private tracers: Tracer[] = [];
  private partGeo = new THREE.BoxGeometry(0.18, 0.18, 0.18);
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(0, 0);

  // State
  private baseLevel = 1;
  private resources: ResourceMap = { ...INITIAL_MC_RESOURCES };
  private hearts = 100;
  private hunger = 96;
  private thirst = 94;
  private fuelLevel = 80;
  private waterStored = 20;
  private day = 1;
  private timeOfDay = 10.0;
  private weather: WeatherMode = 'clear';
  private cameraMode: CameraMode = 'orbit';
  private toolMode: ToolMode = 'build';
  private hotbar: BlockId[] = [...DEFAULT_HOTBAR];
  private activeSlot = 0;
  private waveActive = false;
  private waveNumber = 0;
  private zombiesKilled = 0;
  private toast: ToastMsg | null = null;
  private toastId = 0;
  private lastSavedAt: number | null = null;
  private pointerLocked = false;

  // Hover result
  private hoverTarget: McSnapshot['hoverTarget'] = null;
  private placePos = new THREE.Vector3();
  private hitBlockPos: { x: number; y: number; z: number } | null = null;

  // Player physics for both 3rd-person & 1st-person walking
  private playerPos = new THREE.Vector3(0, -0.5, 9.0);
  private playerVelY = 0;
  private yaw = 0;
  private pitch = -0.05;
  private onGround = true;

  // Loop
  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private lastPush = 0;
  private autosaveTimer = 0;
  private disposed = false;
  private keys = new Set<string>();
  private downPos = { x: 0, y: 0, button: 0 };
  private lastTouchPos = { x: 0, y: 0 };
  private activePointerId: number | null = null;
  private isTouchDragging = false;
  private virtualMove = { f: 0, s: 0 };
  private virtualSprint = false;
  private virtualJumpQueued = false;
  private resizeObserver: ResizeObserver | null = null;
  private resizeTimers: number[] = [];
  private turretCooldown = new Map<string, number>();

  private skyDay = new THREE.Color('#7ec8f8');
  private skySunset = new THREE.Color('#e08a58');
  private skyNight = new THREE.Color('#0f1a2d');
  private skyRain = new THREE.Color('#5a6d82');
  private tmpColor = new THREE.Color();
  private tmpVec = new THREE.Vector3();
  private tmpRight = new THREE.Vector3();

  private onResizeB = () => this.onResize();
  private onOrientationB = () => this.scheduleOrientationResize();
  private onKeyDownB = (e: KeyboardEvent) => this.onKeyDown(e);
  private onKeyUpB = (e: KeyboardEvent) => this.keys.delete(e.code);
  private onPointerMoveB = (e: PointerEvent) => this.onPointerMove(e);
  private onPointerDownB = (e: PointerEvent) => this.onPointerDown(e);
  private onPointerUpB = (e: PointerEvent) => this.onPointerUp(e);
  private onPointerCancelB = () => {
    this.activePointerId = null;
    this.isTouchDragging = false;
  };
  private onContextMenuB = (e: MouseEvent) => e.preventDefault();
  private onWheelB = (e: WheelEvent) => this.onWheel(e);
  private onPointerLockB = () => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emit(true);
  };

  constructor(container: HTMLElement, onSnap: (s: McSnapshot) => void) {
    this.container = container;
    this.onSnap = onSnap;
    this.initRenderer();
    this.initScene();
    this.initHelpers();
    this.initRain();
    this.bind();

    if (!this.loadAuto()) {
      this.generateWorld();
      this.showToast("Yangi katta ochiq dunyo (141×141) yaratildi! Yo‘llardan yurib kashf qiling.", 'ok');
    } else {
      this.showToast("Ochiq dunyo bazangiz yuklandi!", 'ok');
    }

    this.emit(true);
    this.lastTime = performance.now();
    this.tick();
  }

  private detectSoftGl(): boolean {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRenderer() {
    this.isSoftwareGl = this.detectSoftGl();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      this.container.clientWidth || window.innerWidth,
      this.container.clientHeight || window.innerHeight
    );
    this.renderer.domElement.style.touchAction = 'none';
    this.container.appendChild(this.renderer.domElement);
  }

  private initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = this.skyDay.clone();
    this.scene.fog = new THREE.Fog('#7ec8f8', 65, 195);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const aspect = w / Math.max(1, h);
    const fov = aspect < 0.85 ? 72 : aspect < 1.1 ? 65 : 58;
    this.camera = new THREE.PerspectiveCamera(fov, aspect, 0.15, 290);
    this.camera.position.set(14, 12, 18);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.08;
    this.controls.enableRotate = true;
    this.controls.enableZoom = true;
    this.controls.enablePan = true;
    this.controls.rotateSpeed = 0.85;
    this.controls.touches = {
      ONE: THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
    this.controls.maxPolarAngle = Math.PI / 2 - 0.04;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 78;
    this.controls.target.set(0, 1.5, 0);
    this.controls.update();

    this.matSet = createMcMaterials();

    // Lighting (bright cheerful Minecraft sun + sky bounce!)
    this.hemiLight = new THREE.HemisphereLight('#d4eeff', '#5d7c41', 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff7df', 1.45);
    this.sunLight.position.set(28, 42, 22);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -40;
    this.sunLight.shadow.camera.right = 40;
    this.sunLight.shadow.camera.top = 40;
    this.sunLight.shadow.camera.bottom = -40;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 130;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Blocky Minecraft Sun in sky
    this.sunBox = new THREE.Mesh(
      new THREE.BoxGeometry(8, 8, 1.5),
      new THREE.MeshBasicMaterial({ color: 0xffeb70 })
    );
    this.sunBox.position.set(50, 62, -95);
    this.scene.add(this.sunBox);

    // Blocky floating clouds
    this.clouds = buildBlockyClouds();
    this.scene.add(this.clouds);

    // Infinite green grass base plane under voxel grid (y = -0.5)
    const groundSize = WORLD_HALF * 2 + 1;
    const baseGrassTex = this.matSet.textures[0].clone();
    baseGrassTex.wrapS = THREE.RepeatWrapping;
    baseGrassTex.wrapT = THREE.RepeatWrapping;
    baseGrassTex.repeat.set(groundSize, groundSize);
    baseGrassTex.magFilter = THREE.NearestFilter;
    baseGrassTex.minFilter = THREE.NearestFilter;
    baseGrassTex.needsUpdate = true;

    const farPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 420),
      new THREE.MeshLambertMaterial({ color: 0x4f8c35 })
    );
    farPlane.rotation.x = -Math.PI / 2;
    farPlane.position.y = -0.52;
    farPlane.receiveShadow = true;
    this.scene.add(farPlane);

    // Main clickable voxel floor grid (exact 1x1 block squares across 141x141!)
    this.baseGround = new THREE.Mesh(
      new THREE.PlaneGeometry(groundSize, groundSize),
      new THREE.MeshLambertMaterial({ map: baseGrassTex })
    );
    this.baseGround.rotation.x = -Math.PI / 2;
    this.baseGround.position.y = -0.5;
    this.baseGround.receiveShadow = true;
    this.baseGround.userData.isFloor = true;
    this.scene.add(this.baseGround);

    // Subtle crisp Minecraft-style block grid lines (every 1 block around base, gentle alpha)
    const grid = new THREE.GridHelper(groundSize, groundSize, 0x2f5e1e, 0x3b6e27);
    grid.position.y = -0.49;
    const gMat = grid.material as THREE.Material | THREE.Material[];
    (Array.isArray(gMat) ? gMat : [gMat]).forEach((m) => {
      m.transparent = true;
      m.opacity = 0.18;
    });
    this.scene.add(grid);

    // Build permanent open-world scenery (biomes, lakes, roads, outer forest, snowy peaks)
    this.buildOpenWorldScenery();
    this.scene.add(this.worldSceneryGroup);

    this.scene.add(this.blocksGroup);
    this.scene.add(this.zombiesGroup);
    this.scene.add(this.fxGroup);

    // Visible Minecraft-style Player Character standing on the grass!
    this.playerMesh = buildVoxelPlayer();
    this.playerMesh.position.set(this.playerPos.x, this.playerFeetY, this.playerPos.z);
    this.playerMesh.rotation.y = this.playerFacing;
    this.scene.add(this.playerMesh);
  }

  private initHelpers() {
    // Classic crisp Minecraft black block outline wireframe!
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.03, 1.03, 1.03));
    this.hoverBox = new THREE.LineSegments(
      edges,
      new THREE.LineBasicMaterial({ color: 0x111111, linewidth: 2 })
    );
    this.hoverBox.visible = false;
    this.scene.add(this.hoverBox);

    // Translucent placement ghost cube
    this.previewMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.previewCube = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0), this.previewMat);
    this.previewCube.visible = false;
    this.scene.add(this.previewCube);
  }

  private initRain() {
    const count = 800;
    const pos = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 54;
      const y = Math.random() * 24;
      const z = (Math.random() - 0.5) * 54;
      pos[i * 6] = x;
      pos[i * 6 + 1] = y;
      pos[i * 6 + 2] = z;
      pos[i * 6 + 3] = x;
      pos[i * 6 + 4] = y - 1.1;
      pos[i * 6 + 5] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.rainLines = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0x99ccff, transparent: true, opacity: 0.5 })
    );
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  private bind() {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.onResizeB);
    window.addEventListener('orientationchange', this.onOrientationB);
    window.visualViewport?.addEventListener('resize', this.onOrientationB);
    window.addEventListener('keydown', this.onKeyDownB);
    window.addEventListener('keyup', this.onKeyUpB);
    dom.addEventListener('pointermove', this.onPointerMoveB);
    dom.addEventListener('pointerdown', this.onPointerDownB);
    dom.addEventListener('pointerup', this.onPointerUpB);
    dom.addEventListener('pointercancel', this.onPointerCancelB);
    dom.addEventListener('contextmenu', this.onContextMenuB);
    dom.addEventListener('wheel', this.onWheelB, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockB);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.onResize());
      this.resizeObserver.observe(this.container);
    }
  }

  // === Voxel Manipulation ===
  private setVoxelRaw(
    x: number,
    y: number,
    z: number,
    id: BlockId,
    rotY = 0,
    hpOverride?: number
  ) {
    const k = keyOf(x, y, z);
    if (this.voxelMeshes.has(k)) {
      this.blocksGroup.remove(this.voxelMeshes.get(k)!);
      this.voxelMeshes.delete(k);
    }
    if (this.torchLights.has(k)) {
      this.scene.remove(this.torchLights.get(k)!);
      this.torchLights.delete(k);
    }

    const def = BLOCKS[id];
    const v: VoxelBlock = {
      x,
      y,
      z,
      id,
      hp: hpOverride ?? def.hp,
      maxHp: def.hp,
      isOpen: false,
      isOn: true,
      rotY,
    };
    this.voxels.set(k, v);

    const mesh = buildVoxelMesh(id, this.matSet);
    mesh.position.set(x, y, z);
    mesh.rotation.y = (rotY * Math.PI) / 2;
    mesh.userData.voxelKey = k;
    this.blocksGroup.add(mesh);
    this.voxelMeshes.set(k, mesh);

    if (def.emissive && this.torchLights.size < 16) {
      const pl = new THREE.PointLight(
        id === 'lamp' ? 0xfef08a : 0xffa640,
        id === 'lamp' ? 12 : 7.5,
        id === 'lamp' ? 14 : 9,
        1.6
      );
      pl.position.set(x, y + 0.4, z);
      this.scene.add(pl);
      this.torchLights.set(k, pl);
    }
  }

  private removeVoxelRaw(x: number, y: number, z: number, spawnFx = true): VoxelBlock | null {
    const k = keyOf(x, y, z);
    const v = this.voxels.get(k);
    if (!v) return null;
    this.voxels.delete(k);
    const mesh = this.voxelMeshes.get(k);
    if (mesh) {
      this.blocksGroup.remove(mesh);
      this.voxelMeshes.delete(k);
    }
    const pl = this.torchLights.get(k);
    if (pl) {
      this.scene.remove(pl);
      this.torchLights.delete(k);
    }
    if (spawnFx) {
      this.spawnBurst(x, y, z, BLOCKS[v.id].color, 10);
    }
    return v;
  }

  private clearAllBlocks() {
    this.voxels.clear();
    this.voxelMeshes.forEach((m) => this.blocksGroup.remove(m));
    this.voxelMeshes.clear();
    this.torchLights.forEach((l) => this.scene.remove(l));
    this.torchLights.clear();
  }

  // === Lightweight Open-World Biomes, Lakes, Roads, Outer Forest & Snowy Mountains ===
  private buildOpenWorldScenery() {
    while (this.worldSceneryGroup.children.length > 0) {
      this.worldSceneryGroup.remove(this.worldSceneryGroup.children[0]);
    }

    const addFlatPatch = (x: number, z: number, w: number, d: number, color: number, y = -0.485, opacity = 1) => {
      const mat = new THREE.MeshLambertMaterial({
        color,
        transparent: opacity < 1,
        opacity,
      });
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      this.worldSceneryGroup.add(m);
    };

    // Biome Ground Pads (Desert South, Rocky Quarry West, Village Plaza East, Watchtower North)
    addFlatPatch(6, 40, 44, 28, 0xdcc07c, -0.49); // South Desert Biome
    addFlatPatch(-38, -6, 26, 28, 0x82868c, -0.49); // West Quarry Stone Floor
    addFlatPatch(36, -4, 22, 26, 0x628c3b, -0.49); // East Village Clearing

    // Connecting Minecraft-style gravel/dirt roads out from the Starter Base!
    addFlatPatch(0, -19, 3.2, 34, 0x9b8259, -0.48); // North road -> Watchtower
    addFlatPatch(0, 21, 3.2, 26, 0x9b8259, -0.48); // South road -> Desert Oasis
    addFlatPatch(20, 0, 34, 3.2, 0x9b8259, -0.48); // East road -> Abandoned Village
    addFlatPatch(-18, -4, 28, 3.2, 0x8c877d, -0.48); // West road -> Rocky Quarry
    addFlatPatch(26, -24, 3.0, 22, 0x9b8259, -0.48); // Branch road -> NE Lake Cabin

    // Sparkling Lakes & Oasis Water (walk/build cleanly around them)
    addFlatPatch(10, 5, 6, 5, 0x2b8cd8, -0.46, 0.78); // Starter Pond
    addFlatPatch(6, 40, 12, 9, 0x2798e0, -0.46, 0.8); // Desert Oasis Lake
    addFlatPatch(32, -35, 16, 12, 0x2176bf, -0.46, 0.82); // NE Fishing Lake

    // Lush Distant Blocky Forest (lightweight non-saved scenery trees across outer open world)
    const trunkGeo = new THREE.BoxGeometry(0.9, 4.2, 0.9);
    const crownGeo1 = new THREE.BoxGeometry(4.2, 2.2, 4.2);
    const crownGeo2 = new THREE.BoxGeometry(2.6, 1.5, 2.6);
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4726 });
    const leafMat1 = new THREE.MeshLambertMaterial({ color: 0x3b7a2c });
    const leafMat2 = new THREE.MeshLambertMaterial({ color: 0x2f6823 });

    for (let i = 0; i < 64; i++) {
      const ang = (i / 64) * Math.PI * 2 + (i % 5) * 0.08;
      const dist = 42 + ((i * 11) % 24);
      const tx = Math.cos(ang) * dist;
      const tz = Math.sin(ang) * dist;
      // Keep southern desert biome open & dry
      if (tz > 26 && Math.abs(tx - 6) < 24) continue;
      // Keep NE fishing lake & roads clear
      if (Math.hypot(tx - 32, tz + 35) < 12) continue;
      if (Math.abs(tx) < 4 || Math.abs(tz) < 4) continue;

      const scale = 0.85 + (i % 4) * 0.16;
      const g = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 1.6;
      const c1 = new THREE.Mesh(crownGeo1, i % 2 === 0 ? leafMat1 : leafMat2);
      c1.position.y = 3.6;
      const c2 = new THREE.Mesh(crownGeo2, leafMat1);
      c2.position.y = 5.2;
      g.add(trunk, c1, c2);
      g.position.set(tx, -0.5, tz);
      g.scale.setScalar(scale);
      this.worldSceneryGroup.add(g);
    }

    // Distant Blocky Mountain Ring with Snowy Peaks framing the 141x141 open world!
    const hillMat = new THREE.MeshLambertMaterial({ color: 0x4e8534 });
    const rockMat = new THREE.MeshLambertMaterial({ color: 0x6b7280 });
    const snowMat = new THREE.MeshLambertMaterial({ color: 0xf1f5f9 });
    for (let i = 0; i < 48; i++) {
      const ang = (i / 48) * Math.PI * 2;
      const dist = 92 + (i % 5) * 9;
      const h = 10 + (i % 6) * 5.5;
      const w = 16 + (i % 4) * 7;
      const base = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), i % 3 === 0 ? rockMat : hillMat);
      base.position.set(Math.cos(ang) * dist, h / 2 - 0.5, Math.sin(ang) * dist);
      this.worldSceneryGroup.add(base);
      if (h >= 24) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 3.2, w * 0.65), snowMat);
        cap.position.set(Math.cos(ang) * dist, h - 0.5, Math.sin(ang) * dist);
        this.worldSceneryGroup.add(cap);
      }
    }
  }

  private buildCabin(
    ox: number,
    oz: number,
    wall: BlockId = 'wood_plank',
    withChest = true,
    withBed = true
  ) {
    for (let x = ox - 2; x <= ox + 2; x++) {
      for (let z = oz - 2; z <= oz + 2; z++) {
        this.setVoxelRaw(x, 0, z, 'cobblestone');
      }
    }
    for (let x = ox - 2; x <= ox + 2; x++) {
      for (let z = oz - 2; z <= oz + 2; z++) {
        const edge = x === ox - 2 || x === ox + 2 || z === oz - 2 || z === oz + 2;
        if (!edge) continue;
        for (let y = 1; y <= 3; y++) {
          if (z === oz + 2 && x === ox && y === 1) {
            this.setVoxelRaw(x, y, z, 'door');
          } else if (y === 2 && (x === ox || z === oz)) {
            this.setVoxelRaw(x, y, z, 'glass');
          } else {
            this.setVoxelRaw(x, y, z, wall);
          }
        }
      }
    }
    for (let x = ox - 2; x <= ox + 2; x++) {
      for (let z = oz - 2; z <= oz + 2; z++) {
        this.setVoxelRaw(x, 4, z, 'wood_plank');
      }
    }
    if (withBed) this.setVoxelRaw(ox - 1, 1, oz - 1, 'bed');
    if (withChest) this.setVoxelRaw(ox + 1, 1, oz - 1, 'chest');
    this.setVoxelRaw(ox, 2, oz + 3, 'torch');
  }

  // === Generate Huge 141x141 Minecraft-Style Open World ===
  private generateWorld() {
    this.clearAllBlocks();

    // 1. Starter Pond sand shore (x: 7..13, z: 2..8)
    for (let x = 7; x <= 13; x++) {
      for (let z = 2; z <= 8; z++) {
        if (x === 7 || x === 13 || z === 2 || z === 8) {
          this.setVoxelRaw(x, 0, z, 'sand');
        }
      }
    }

    // 2. Cozy Minecraft Starter House (x: -3..3, z: -3..2)
    for (let x = -3; x <= 3; x++) {
      for (let z = -3; z <= 2; z++) {
        this.setVoxelRaw(x, 0, z, x === -3 || x === 3 || z === -3 || z === 2 ? 'cobblestone' : 'wood_plank');
      }
    }
    for (const x of [-3, 3]) {
      for (const z of [-3, 2]) {
        for (let y = 1; y <= 3; y++) {
          this.setVoxelRaw(x, y, z, 'oak_log');
        }
      }
    }
    for (let x = -2; x <= 2; x++) {
      for (let y = 1; y <= 3; y++) {
        this.setVoxelRaw(x, y, -3, y === 2 && (x === -1 || x === 1) ? 'glass' : 'wood_plank');
        if (x === 0 && y === 1) {
          this.setVoxelRaw(0, 1, 2, 'door');
        } else if (x === 0 && y === 2) {
          this.setVoxelRaw(0, 2, 2, 'glass');
        } else if (y === 2 && (x === -2 || x === 2)) {
          this.setVoxelRaw(x, y, 2, 'glass');
        } else {
          this.setVoxelRaw(x, y, 2, 'wood_plank');
        }
      }
    }
    for (let z = -2; z <= 1; z++) {
      for (let y = 1; y <= 3; y++) {
        this.setVoxelRaw(-3, y, z, y === 2 && z === 0 ? 'glass' : 'wood_plank');
        this.setVoxelRaw(3, y, z, y === 2 && z === 0 ? 'glass' : 'wood_plank');
      }
    }
    for (let x = -4; x <= 4; x++) {
      this.setVoxelRaw(x, 4, -3, 'roof', 0);
      this.setVoxelRaw(x, 4, 2, 'roof', 2);
      for (let z = -2; z <= 1; z++) {
        this.setVoxelRaw(x, 4, z, 'wood_plank');
      }
    }
    this.setVoxelRaw(-2, 1, -2, 'bed');
    this.setVoxelRaw(2, 1, -2, 'chest');
    this.setVoxelRaw(1, 1, -2, 'workbench');
    this.setVoxelRaw(0, 1, -2, 'furnace');
    this.setVoxelRaw(-2, 2, 1, 'torch');
    this.setVoxelRaw(2, 2, 1, 'torch');
    this.setVoxelRaw(-1, 2, 3, 'torch');
    this.setVoxelRaw(1, 2, 3, 'torch');

    // Front yard survival essentials: campfire, generator, working Auto-Turret & banner!
    this.setVoxelRaw(0, 0, 5, 'campfire');
    this.setVoxelRaw(-4, 0, 4, 'generator');
    this.setVoxelRaw(4, 0, 4, 'turret');
    this.setVoxelRaw(5, 0, 2, 'banner');
    this.setVoxelRaw(-5, 0, 2, 'water_tank');

    // Wooden fence yard corners (open gates along roads)
    for (let x = -6; x <= 6; x++) {
      if (Math.abs(x) <= 1) continue;
      this.setVoxelRaw(x, 0, 7, 'fence');
    }
    for (let z = -5; z <= 6; z++) {
      if (Math.abs(z) <= 1 || Math.abs(z + 4) <= 1) continue;
      this.setVoxelRaw(-6, 0, z, 'fence');
      this.setVoxelRaw(6, 0, z, 'fence');
    }

    // 3. EAST LANDMARK: Abandoned Survival Village (x: 34..42, z: -12..6)
    this.buildCabin(35, -8, 'wood_plank', true, true);
    this.buildCabin(36, 6, 'cobblestone', true, false);
    this.setVoxelRaw(31, 0, 0, 'campfire');
    this.setVoxelRaw(31, 0, -2, 'banner');
    this.setVoxelRaw(31, 0, 2, 'water_tank');

    // 4. WEST LANDMARK: Rocky Stone & Ore Quarry (x: -44..-30, z: -14..2)
    for (let x = -43; x <= -35; x++) {
      for (let z = -12; z <= -4; z++) {
        this.setVoxelRaw(x, 0, z, 'cobblestone');
        if (x <= -38 && z <= -7) this.setVoxelRaw(x, 1, z, 'stone_brick');
        if (x <= -41 && z <= -9) this.setVoxelRaw(x, 2, z, 'cobblestone');
      }
    }
    this.setVoxelRaw(-33, 0, -5, 'chest');
    this.setVoxelRaw(-33, 0, -2, 'workbench');
    this.setVoxelRaw(-34, 0, -8, 'torch');
    this.setVoxelRaw(-37, 2, -8, 'torch');

    // 5. SOUTH LANDMARK: Desert Oasis & Ancient Sandstone Ruins (x: -4..18, z: 32..48)
    for (let x = 0; x <= 12; x++) {
      for (let z = 35; z <= 45; z++) {
        if (x === 0 || x === 12 || z === 35 || z === 45) {
          this.setVoxelRaw(x, 0, z, 'sand');
        }
      }
    }
    // Sandstone pillars & hidden loot chest
    for (const [px, pz] of [[-5, 36], [-5, 44], [18, 36], [18, 44]]) {
      for (let y = 0; y <= 3; y++) this.setVoxelRaw(px, y, pz, 'sand');
      this.setVoxelRaw(px, 4, pz, 'torch');
    }
    this.setVoxelRaw(16, 0, 40, 'chest');
    this.setVoxelRaw(15, 0, 39, 'campfire');

    // 6. NORTH LANDMARK: Tall Watchtower Outpost (x: -4..4, z: -40..-32)
    for (const x of [-2, 2]) {
      for (const z of [-38, -34]) {
        for (let y = 0; y <= 7; y++) {
          this.setVoxelRaw(x, y, z, 'oak_log');
        }
      }
    }
    for (let x = -2; x <= 2; x++) {
      for (let z = -38; z <= -34; z++) {
        this.setVoxelRaw(x, 4, z, 'wood_plank');
        this.setVoxelRaw(x, 8, z, 'wood_plank');
        if (x === -2 || x === 2 || z === -38 || z === -34) {
          this.setVoxelRaw(x, 9, z, 'fence');
        }
      }
    }
    for (let y = 0; y <= 4; y++) this.setVoxelRaw(0, y, -33, 'ladder');
    this.setVoxelRaw(0, 5, -36, 'chest');
    this.setVoxelRaw(0, 9, -36, 'lamp');
    this.setVoxelRaw(3, 0, -35, 'solar_panel');
    this.setVoxelRaw(-3, 0, -35, 'banner');

    // 7. NORTH-EAST LANDMARK: Lakeside Fishing Cabin & Wooden Dock
    for (let z = -29; z <= -25; z++) {
      this.setVoxelRaw(28, 0, z, 'wood_plank');
    }
    this.setVoxelRaw(28, 1, -29, 'torch');
    this.buildCabin(22, -34, 'wood_plank', true, true);
    this.setVoxelRaw(25, 0, -31, 'campfire');

    // 8. Interactive Voxel Trees across the open world (all choppable for wood!)
    const treeCoords = [
      [-10, -10],
      [-13, 3],
      [-10, 12],
      [11, -11],
      [15, -6],
      [-5, -15],
      [7, -16],
      [14, 13],
      [-18, -14],
      [-16, 14],
      [18, 9],
      [-22, 6],
      [-24, -18],
      [18, -22],
      [-15, -28],
      [12, -30],
      [44, -16],
      [46, 10],
      [-32, 14],
      [-20, 24],
    ];
    for (const [tx, tz] of treeCoords) {
      this.spawnBlockyTree(tx, tz);
    }

    // Small cobble outcrop near base for fast starter mining
    for (let x = -11; x <= -9; x++) {
      for (let z = -2; z <= 0; z++) {
        this.setVoxelRaw(x, 0, z, 'cobblestone');
        if (x === -10 && z === -1) this.setVoxelRaw(x, 1, z, 'cobblestone');
      }
    }
  }

  private spawnBlockyTree(x: number, z: number) {
    const h = 4;
    for (let y = 0; y < h; y++) this.setVoxelRaw(x, y, z, 'oak_log');
    for (let lx = -2; lx <= 2; lx++) {
      for (let lz = -2; lz <= 2; lz++) {
        if (Math.abs(lx) === 2 && Math.abs(lz) === 2) continue;
        if (!(lx === 0 && lz === 0)) this.setVoxelRaw(x + lx, h - 1, z + lz, 'leaves');
      }
    }
    for (let lx = -1; lx <= 1; lx++) {
      for (let lz = -1; lz <= 1; lz++) {
        this.setVoxelRaw(x + lx, h, z + lz, 'leaves');
      }
    }
    this.setVoxelRaw(x, h + 1, z, 'leaves');
  }

  // === Raycasting (Exact Minecraft Face Snapping!) ===
  private updateHover() {
    if (this.cameraMode === 'first_person') {
      this.pointer.set(0, 0);
    }
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = [this.baseGround, ...this.blocksGroup.children];
    const hits = this.raycaster.intersectObjects(targets, true);

    this.hoverBox.visible = false;
    this.previewCube.visible = false;
    this.hitBlockPos = null;
    this.hoverTarget = null;

    if (hits.length === 0) return;

    // Pick first hit that is a voxel or floor (skip pond decorative box)
    const hit = hits.find((h) => {
      if (h.object.userData.isFloor) return true;
      let o: THREE.Object3D | null = h.object;
      while (o && o !== this.blocksGroup) {
        if (o.userData.voxelKey) return true;
        o = o.parent;
      }
      return false;
    });
    if (!hit || !hit.face) return;

    const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
    // Round normal to dominant axis for crisp integer snap
    const nx = Math.round(normal.x);
    const ny = Math.round(normal.y);
    const nz = Math.round(normal.z);

    if (hit.object.userData.isFloor) {
      const px = Math.round(hit.point.x);
      const pz = Math.round(hit.point.z);
      if (Math.abs(px) > WORLD_HALF || Math.abs(pz) > WORLD_HALF) return;
      this.placePos.set(px, 0, pz);
      const selId = this.hotbar[this.activeSlot];
      const def = BLOCKS[selId];
      const ok =
        this.toolMode === 'build' &&
        !this.voxels.has(keyOf(px, 0, pz)) &&
        def.unlockLevel <= this.baseLevel &&
        canAffordCost(def.cost, this.resources);
      const reason =
        def.unlockLevel > this.baseLevel
          ? `Daraja ${def.unlockLevel} kerak`
          : !canAffordCost(def.cost, this.resources)
            ? 'Resurs yetarli emas'
            : 'Qo‘yish mumkin';

      this.hoverTarget = {
        x: px,
        y: 0,
        z: pz,
        blockId: null,
        hp: 0,
        maxHp: 0,
        canPlace: ok,
        reason,
      };
      if (this.toolMode === 'build') {
        this.previewCube.position.set(px, 0, pz);
        this.previewMat.color.setHex(ok ? 0x22c55e : 0xef4444);
        this.previewCube.visible = true;
        this.hoverBox.position.set(px, 0, pz);
        this.hoverBox.visible = true;
      }
      return;
    }

    // Hit an existing voxel block!
    let o: THREE.Object3D | null = hit.object;
    while (o && o !== this.blocksGroup && !o.userData.voxelKey) o = o.parent;
    const vKey = o?.userData.voxelKey as string | undefined;
    if (!vKey) return;
    const v = this.voxels.get(vKey);
    if (!v) return;

    this.hitBlockPos = { x: v.x, y: v.y, z: v.z };
    this.hoverBox.position.set(v.x, v.y, v.z);
    this.hoverBox.visible = true;

    const px = v.x + nx;
    const py = v.y + ny;
    const pz = v.z + nz;
    this.placePos.set(px, py, pz);

    const selId = this.hotbar[this.activeSlot];
    const def = BLOCKS[selId];
    const inBounds =
      Math.abs(px) <= WORLD_HALF && Math.abs(pz) <= WORLD_HALF && py >= 0 && py <= MAX_HEIGHT;
    const canPlace =
      inBounds &&
      !this.voxels.has(keyOf(px, py, pz)) &&
      def.unlockLevel <= this.baseLevel &&
      canAffordCost(def.cost, this.resources);
    const reason = !inBounds
      ? 'Chegaradan tashqarida'
      : def.unlockLevel > this.baseLevel
        ? `Daraja ${def.unlockLevel} kerak`
        : !canAffordCost(def.cost, this.resources)
          ? 'Resurs yetarli emas'
          : 'Qo‘yish mumkin';

    this.hoverTarget = {
      x: v.x,
      y: v.y,
      z: v.z,
      blockId: v.id,
      hp: Math.ceil(v.hp),
      maxHp: v.maxHp,
      canPlace,
      reason,
    };

    if (this.toolMode === 'build' && inBounds && !this.voxels.has(keyOf(px, py, pz))) {
      this.previewCube.position.set(px, py, pz);
      this.previewMat.color.setHex(canPlace ? 0x22c55e : 0xef4444);
      this.previewCube.visible = true;
    }
  }

  // === Primary Actions (Place / Break / Interact / Attack) ===
  private performPlace() {
    if (!this.hoverTarget) return;
    const px = Math.round(this.placePos.x);
    const py = Math.round(this.placePos.y);
    const pz = Math.round(this.placePos.z);
    if (Math.abs(px) > WORLD_HALF || Math.abs(pz) > WORLD_HALF || py < 0 || py > MAX_HEIGHT) return;
    if (this.voxels.has(keyOf(px, py, pz))) return;

    const id = this.hotbar[this.activeSlot];
    const def = BLOCKS[id];
    if (def.unlockLevel > this.baseLevel) {
      this.sound.error();
      this.showToast(`"${def.name}" uchun Bazani ${def.unlockLevel}-darajaga ko‘taring!`, 'warn');
      return;
    }
    if (!canAffordCost(def.cost, this.resources)) {
      this.sound.error();
      this.showToast(`Resurs yetarli emas! Blok buzib yoki "Qidirish" bilan to‘plang.`, 'warn');
      return;
    }

    // Spend cost
    for (const [k, amt] of Object.entries(def.cost) as [ResourceId, number][]) {
      this.resources[k] = Math.max(0, this.resources[k] - amt);
    }

    // Orient facing camera roughly
    const dir = this.camera.getWorldDirection(this.tmpVec);
    const rotY = Math.abs(dir.x) > Math.abs(dir.z) ? (dir.x > 0 ? 1 : 3) : dir.z > 0 ? 2 : 0;

    this.setVoxelRaw(px, py, pz, id, rotY);
    this.spawnBurst(px, py, pz, def.color, 6);
    this.sound.place();
    this.updateHover();
    this.emit(true);
  }

  private performBreak() {
    if (!this.hitBlockPos) return;
    const { x, y, z } = this.hitBlockPos;
    const removed = this.removeVoxelRaw(x, y, z, true);
    if (!removed) return;

    // Give generous Minecraft-like loot drop!
    const def = BLOCKS[removed.id];
    const cap = this.getStorageCap();
    if (removed.id === 'oak_log' || removed.id === 'wood_plank' || removed.id === 'leaves') {
      this.resources.wood = Math.min(cap, this.resources.wood + (removed.id === 'leaves' ? 1 : 3));
    } else if (removed.id === 'cobblestone' || removed.id === 'stone_brick' || removed.id === 'concrete') {
      this.resources.stone = Math.min(cap, this.resources.stone + 3);
      if (Math.random() > 0.55) this.resources.iron = Math.min(cap, this.resources.iron + 1);
    } else if (removed.id === 'metal_block' || removed.id === 'steel_block') {
      this.resources.iron = Math.min(cap, this.resources.iron + 3);
      this.resources.scrap = Math.min(cap, this.resources.scrap + 2);
    } else {
      for (const [k, amt] of Object.entries(def.cost) as [ResourceId, number][]) {
        this.resources[k] = Math.min(cap, this.resources[k] + amt);
      }
    }
    this.sound.breakBlock();
    this.updateHover();
    this.emit(true);
  }

  private performInteract(pos?: { x: number; y: number; z: number }) {
    const target = pos || this.hitBlockPos;
    if (!target) return;
    const v = this.voxels.get(keyOf(target.x, target.y, target.z));
    if (!v) return;
    const def = BLOCKS[v.id];
    if (!def.interactable) return;

    if (v.id === 'door' || v.id === 'iron_door') {
      v.isOpen = !v.isOpen;
      this.sound.door(!!v.isOpen);
      this.showToast(v.isOpen ? 'Eshik ochildi' : 'Eshik yopildi', 'info');
    } else if (v.id === 'bed') {
      this.timeOfDay = 7.5;
      this.day += 1;
      this.hearts = 100;
      this.sound.levelUp();
      this.showToast(`Xayrli tong! ${this.day}-kun. Jon 100% tiklandi!`, 'ok');
    } else if (v.id === 'chest') {
      const cap = this.getStorageCap();
      this.resources.wood = Math.min(cap, this.resources.wood + 8);
      this.resources.stone = Math.min(cap, this.resources.stone + 6);
      this.resources.food = Math.min(cap, this.resources.food + 3);
      this.sound.place();
      this.showToast('Sandiqdan zaxira olindi (+8 Yog‘och, +6 Tosh, +3 Ovqat)', 'ok');
    } else if (v.id === 'workbench') {
      if (this.resources.wood >= 4 && this.resources.stone >= 4) {
        this.resources.wood -= 4;
        this.resources.stone -= 4;
        this.resources.iron += 4;
        this.resources.scrap += 4;
        this.sound.place();
        this.showToast('Dastgohda yasaldi: +4 Temir, +4 Metall!', 'ok');
      } else {
        this.sound.error();
        this.showToast('Temir yasash uchun 4 Yog‘och va 4 Tosh kerak!', 'warn');
      }
    } else if (v.id === 'furnace') {
      if (this.resources.food >= 2) {
        this.resources.food -= 2;
        this.hunger = Math.min(100, this.hunger + 40);
        this.hearts = Math.min(100, this.hearts + 25);
        this.sound.place();
        this.showToast('Issiq ovqat pishdi! (+40 Ochlik, +25 Jon)', 'ok');
      } else {
        this.sound.error();
        this.showToast('Ovqat pishirish uchun 2 Ovqat kerak!', 'warn');
      }
    } else if (v.id === 'med_station') {
      this.hearts = 100;
      this.sound.levelUp();
      this.showToast('Davolandingiz! Jon 100%!', 'ok');
    } else if (v.id === 'generator') {
      if (this.resources.fuel >= 4) {
        this.resources.fuel -= 4;
        this.fuelLevel = Math.min(100, this.fuelLevel + 40);
        this.sound.levelUp();
        this.showToast('Generatorga yoqilg‘i quyildi (+40%)!', 'ok');
      } else {
        this.sound.error();
        this.showToast('Kamida 4 Yoqilg‘i kerak!', 'warn');
      }
    } else if (v.id === 'water_purifier') {
      this.resources.water += 6;
      this.thirst = 100;
      this.sound.place();
      this.showToast('Toza suv olindi (+6 Suv)!', 'ok');
    } else if (v.id === 'turret') {
      v.isOn = !v.isOn;
      this.sound.click();
      this.showToast(v.isOn ? 'Turret yoqildi!' : 'Turret o‘chirildi', 'info');
    }
    this.emit(true);
  }

  private tryHitZombie(): boolean {
    if (this.zombies.length === 0) return false;
    if (this.cameraMode === 'first_person') this.pointer.set(0, 0);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.zombiesGroup.children, true);
    if (hits.length === 0) return false;
    let o: THREE.Object3D | null = hits[0].object;
    while (o && o !== this.zombiesGroup && !o.userData.zombieId) o = o.parent;
    const z = this.zombies.find((item) => item.id === o?.userData.zombieId);
    if (!z) return false;
    z.hp -= 40;
    this.sound.shoot();
    this.spawnBurst(z.x, 1.1, z.z, '#ef4444', 9);
    if (z.hp <= 0) this.killZombie(z);
    this.emit(true);
    return true;
  }

  // === Public UI API ===
  public setToolMode(m: ToolMode) {
    this.toolMode = m;
    this.sound.click();
    this.updateHover();
    this.emit(true);
  }

  public setActiveSlot(slot: number) {
    this.activeSlot = Math.max(0, Math.min(8, slot));
    this.toolMode = 'build';
    this.sound.click();
    this.updateHover();
    this.emit(true);
  }

  public assignHotbarBlock(id: BlockId) {
    const existing = this.hotbar.indexOf(id);
    if (existing !== -1) {
      this.activeSlot = existing;
    } else {
      this.hotbar[this.activeSlot] = id;
    }
    this.toolMode = 'build';
    this.sound.click();
    this.updateHover();
    this.emit(true);
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    if (mode === 'first_person') {
      this.controls.enabled = false;
      this.playerMesh.visible = false;
      this.yaw = this.playerFacing + Math.PI;
      this.pitch = -0.05;
      this.camera.position.set(this.playerPos.x, this.playerFeetY + 1.65, this.playerPos.z);
      this.showToast('1-chi shaxs: WASD yurish, Space sakrash, V — chiqish', 'info');
    } else {
      if (document.pointerLockElement) document.exitPointerLock?.();
      this.playerMesh.visible = true;
      this.controls.enabled = true;
      this.controls.target.set(this.playerPos.x, this.playerFeetY + 1.2, this.playerPos.z);
      this.camera.position.set(this.playerPos.x + 8, this.playerFeetY + 8, this.playerPos.z + 11);
      this.controls.update();
    }
    this.sound.click();
    this.emit(true);
  }

  public requestPointerLock() {
    if (this.cameraMode === 'first_person') {
      this.renderer.domElement.requestPointerLock?.();
    }
  }

  public setVirtualMove(forward: number, strafe: number) {
    this.virtualMove.f = THREE.MathUtils.clamp(forward, -1, 1);
    this.virtualMove.s = THREE.MathUtils.clamp(strafe, -1, 1);
  }

  public setVirtualSprint(active: boolean) {
    this.virtualSprint = active;
  }

  public triggerJump() {
    this.virtualJumpQueued = true;
  }

  public rotateCameraBy(deltaRad: number) {
    if (this.cameraMode === 'first_person') {
      this.yaw -= deltaRad;
      return;
    }
    const offset = this.camera.position.clone().sub(this.controls.target);
    const cos = Math.cos(deltaRad);
    const sin = Math.sin(deltaRad);
    const nx = offset.x * cos - offset.z * sin;
    const nz = offset.x * sin + offset.z * cos;
    offset.x = nx;
    offset.z = nz;
    this.camera.position.copy(this.controls.target).add(offset);
    this.controls.update();
  }

  public upgradeBase() {
    if (this.baseLevel >= 5) return;
    const next = BASE_UPGRADES[this.baseLevel];
    if (!canAffordCost(next.cost, this.resources)) {
      this.sound.error();
      this.showToast(`${next.level}-daraja uchun resurs yetarli emas!`, 'warn');
      return;
    }
    for (const [k, v] of Object.entries(next.cost) as [ResourceId, number][]) {
      this.resources[k] -= v;
    }
    this.baseLevel = next.level;
    this.sound.levelUp();
    this.spawnBurst(0, 3, 0, '#f59e0b', 24);
    this.showToast(`Tabriklaymiz! Baza ${next.level}-darajaga ko‘tarildi: ${next.title}!`, 'ok');
    this.emit(true);
  }

  public scavengeResources() {
    const cap = this.getStorageCap();
    const gains: Partial<ResourceMap> = {
      wood: 18,
      stone: 14,
      iron: 8,
      scrap: 10,
      fuel: 6,
      electronics: 4,
      food: 5,
      water: 6,
    };
    for (const [k, v] of Object.entries(gains) as [ResourceId, number][]) {
      this.resources[k] = Math.min(cap, this.resources[k] + v);
    }
    this.sound.levelUp();
    this.showToast('Resurs yig‘ildi! (+Yog‘och, +Tosh, +Temir, +Elektr, +Ovqat)', 'ok');
    this.emit(true);
  }

  public teleportHome() {
    this.playerPos.set(0, -0.5, 9.0);
    this.playerFeetY = -0.5;
    this.playerVelY = 0;
    this.playerFacing = Math.PI;
    this.onGround = true;
    if (this.playerMesh) {
      this.playerMesh.position.set(0, -0.5, 9.0);
      this.playerMesh.rotation.y = this.playerFacing;
    }
    if (this.cameraMode === 'orbit') {
      this.controls.target.set(0, 1.5, 0);
      this.camera.position.set(14, 12, 18);
      this.controls.update();
    } else {
      this.yaw = 0;
      this.pitch = -0.05;
      this.camera.position.set(0, 1.15, 9.0);
    }
    this.sound.click();
    this.showToast('Markaziy uyingizga qaytdingiz!', 'info');
    this.emit(true);
  }

  public spawnRaid() {
    this.waveNumber += 1;
    this.waveActive = true;
    const count = Math.min(12, 3 + this.waveNumber * 2);
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      const dist = 20 + Math.random() * 6;
      const isBrute = i % 3 === 2 && this.waveNumber >= 2;
      const mesh = buildVoxelZombie(isBrute);
      const id = `z-${Date.now()}-${i}`;
      mesh.userData.zombieId = id;
      const x = THREE.MathUtils.clamp(this.playerPos.x + Math.cos(ang) * dist, -WORLD_HALF + 3, WORLD_HALF - 3);
      const z = THREE.MathUtils.clamp(this.playerPos.z + Math.sin(ang) * dist, -WORLD_HALF + 3, WORLD_HALF - 3);
      mesh.position.set(x, -0.5, z);
      this.zombiesGroup.add(mesh);
      this.zombies.push({
        id,
        x,
        z,
        hp: isBrute ? 120 : 65,
        maxHp: isBrute ? 120 : 65,
        speed: isBrute ? 1.9 : 2.8,
        damage: isBrute ? 18 : 9,
        isBrute,
        cd: 0,
        phase: Math.random() * 6,
        mesh,
      });
    }
    this.sound.error();
    this.showToast(`${this.waveNumber}-to‘lqin hujumi boshlandi! (${count} ta zombi!)`, 'bad');
    this.emit(true);
  }

  private killZombie(z: ZombieRuntime) {
    const idx = this.zombies.findIndex((i) => i.id === z.id);
    if (idx === -1) return;
    this.zombies.splice(idx, 1);
    this.zombiesGroup.remove(z.mesh);
    this.zombiesKilled += 1;
    const cap = this.getStorageCap();
    this.resources.scrap = Math.min(cap, this.resources.scrap + 4);
    this.resources.iron = Math.min(cap, this.resources.iron + (z.isBrute ? 3 : 1));
    this.resources.food = Math.min(cap, this.resources.food + 1);
    this.spawnBurst(z.x, 1, z.z, '#5c8a47', 12);
    if (this.zombies.length === 0 && this.waveActive) {
      this.waveActive = false;
      this.sound.levelUp();
      this.showToast(`G‘alaba! ${this.waveNumber}-hujum qaytarildi!`, 'ok');
    }
  }

  public setWeather(w: WeatherMode) {
    this.weather = w;
    this.rainLines.visible = w !== 'clear';
    this.sound.setRain(w === 'storm' ? 1 : w === 'rain' ? 0.55 : 0);
    this.emit(true);
  }

  public setTime(t: number) {
    this.timeOfDay = ((t % 24) + 24) % 24;
    this.emit(true);
  }

  public toggleMute() {
    this.sound.setMuted(!this.sound.isMuted());
    this.emit(true);
  }

  public saveNow() {
    const data: McSaveData = {
      version: 1,
      savedAt: Date.now(),
      baseLevel: this.baseLevel,
      day: this.day,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      resources: { ...this.resources },
      hearts: this.hearts,
      hunger: this.hunger,
      thirst: this.thirst,
      fuelLevel: this.fuelLevel,
      waterStored: this.waterStored,
      waveNumber: this.waveNumber,
      zombiesKilled: this.zombiesKilled,
      hotbar: [...this.hotbar],
      blocks: Array.from(this.voxels.values()),
    };
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      this.lastSavedAt = data.savedAt;
      this.sound.levelUp();
      this.showToast('Baza muvaffaqiyatli saqlandi!', 'ok');
      this.emit(true);
    } catch {
      this.showToast('Saqlashda xatolik yuz berdi', 'bad');
    }
  }

  private loadAuto(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw) as McSaveData;
      if (!d || !Array.isArray(d.blocks)) return false;
      this.clearAllBlocks();
      this.baseLevel = d.baseLevel || 1;
      this.day = d.day || 1;
      this.timeOfDay = d.timeOfDay ?? 10;
      this.setWeather(d.weather || 'clear');
      this.resources = { ...INITIAL_MC_RESOURCES, ...d.resources };
      this.hearts = d.hearts ?? 100;
      this.hunger = d.hunger ?? 95;
      this.thirst = d.thirst ?? 95;
      this.fuelLevel = d.fuelLevel ?? 80;
      this.waterStored = d.waterStored ?? 20;
      this.waveNumber = d.waveNumber || 0;
      this.zombiesKilled = d.zombiesKilled || 0;
      if (Array.isArray(d.hotbar) && d.hotbar.length === 9) this.hotbar = d.hotbar;
      for (const b of d.blocks) {
        this.setVoxelRaw(b.x, b.y, b.z, b.id, b.rotY || 0, b.hp);
      }
      this.lastSavedAt = d.savedAt;
      return true;
    } catch {
      return false;
    }
  }

  public resetWorld() {
    this.zombies.forEach((z) => this.zombiesGroup.remove(z.mesh));
    this.zombies = [];
    this.waveActive = false;
    this.baseLevel = 1;
    this.resources = { ...INITIAL_MC_RESOURCES };
    this.hearts = 100;
    this.hunger = 96;
    this.thirst = 94;
    this.day = 1;
    this.timeOfDay = 10;
    this.setWeather('clear');
    this.hotbar = [...DEFAULT_HOTBAR];
    this.playerPos.set(0, -0.5, 9.0);
    this.playerFeetY = -0.5;
    this.playerVelY = 0;
    this.playerFacing = Math.PI;
    this.onGround = true;
    this.playerWalkPhase = 0;
    if (this.playerMesh) {
      this.playerMesh.position.set(0, -0.5, 9.0);
      this.playerMesh.rotation.y = this.playerFacing;
    }
    if (this.cameraMode === 'orbit') {
      this.controls.target.set(0, 1.5, 0);
      this.camera.position.set(12, 10, 14);
      this.controls.update();
    }
    this.generateWorld();
    this.showToast('Dunyo qaytadan yaratildi!', 'info');
    this.emit(true);
  }

  private getStorageCap(): number {
    let cap = 300 + (this.baseLevel - 1) * 180;
    this.voxels.forEach((v) => {
      cap += BLOCKS[v.id].storageBonus || 0;
    });
    return cap;
  }

  private getPowerStats() {
    let produced = 0;
    let consumed = 0;
    const isDay = this.timeOfDay >= 6 && this.timeOfDay <= 19;
    this.voxels.forEach((v) => {
      const p = BLOCKS[v.id].powerDelta || 0;
      if (v.id === 'generator' && this.fuelLevel > 0.5) produced += p;
      else if (v.id === 'solar_panel' && isDay) produced += Math.round(p * (this.weather === 'clear' ? 1 : 0.4));
      else if (p < 0 && v.isOn !== false) consumed += Math.abs(p);
    });
    return { produced, consumed, online: produced >= consumed || consumed === 0 };
  }

  private showToast(text: string, tone: ToastMsg['tone']) {
    this.toast = { id: ++this.toastId, text, tone };
  }

  // === FX ===
  private spawnBurst(x: number, y: number, z: number, color: string, count: number) {
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.partGeo, mat);
      m.position.set(x + (Math.random() - 0.5) * 0.6, y + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 0.6);
      this.fxGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 4.5,
        vy: 1.5 + Math.random() * 3.5,
        vz: (Math.random() - 0.5) * 4.5,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.25,
      });
    }
  }

  private spawnTracer(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x1, y1, z1),
      new THREE.Vector3(x2, y2, z2),
    ]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: 0x22d3ee }));
    this.fxGroup.add(line);
    this.tracers.push({ line, life: 0.1 });
  }

  // === Events ===
  private scheduleOrientationResize() {
    this.onResize();
    this.resizeTimers.forEach((id) => clearTimeout(id));
    this.resizeTimers = [
      window.setTimeout(() => this.onResize(), 120),
      window.setTimeout(() => this.onResize(), 320),
    ];
  }

  private onResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    if (w <= 0 || h <= 0) return;
    const aspect = w / h;
    // Widen FOV smoothly in portrait phone mode so the world never feels cropped
    this.camera.fov = aspect < 0.85 ? 72 : aspect < 1.1 ? 65 : 58;
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private onKeyDown(e: KeyboardEvent) {
    if (document.activeElement && ['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) return;
    this.sound.unlock();
    this.keys.add(e.code);

    if (e.code.startsWith('Digit')) {
      const n = parseInt(e.code.replace('Digit', ''), 10);
      if (n >= 1 && n <= 9) this.setActiveSlot(n - 1);
    } else if (e.code === 'KeyV') {
      this.setCameraMode(this.cameraMode === 'orbit' ? 'first_person' : 'orbit');
    } else if (e.code === 'KeyB') {
      this.setToolMode('build');
    } else if (e.code === 'KeyX') {
      this.setToolMode('break');
    } else if (e.code === 'KeyF') {
      this.setToolMode('interact');
    }
  }

  private onPointerMove(e: PointerEvent) {
    if (this.cameraMode === 'first_person') {
      if (this.pointerLocked) {
        this.yaw -= e.movementX * 0.0024;
        this.pitch = THREE.MathUtils.clamp(this.pitch - e.movementY * 0.0024, -1.35, 1.35);
        this.updateHover();
        return;
      }
      // Smooth touch/drag look on phones & tablets (and mouse drag without pointer lock)
      if (this.activePointerId === e.pointerId) {
        const dx = e.clientX - this.lastTouchPos.x;
        const dy = e.clientY - this.lastTouchPos.y;
        this.lastTouchPos = { x: e.clientX, y: e.clientY };
        const totalDx = e.clientX - this.downPos.x;
        const totalDy = e.clientY - this.downPos.y;
        if (totalDx * totalDx + totalDy * totalDy > 25) {
          this.isTouchDragging = true;
        }
        const sens = e.pointerType === 'touch' ? 0.0065 : 0.004;
        this.yaw -= dx * sens;
        this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens, -1.35, 1.35);
        this.updateHover();
      }
      return;
    }
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.updateHover();
  }

  private onPointerDown(e: PointerEvent) {
    this.sound.unlock();
    this.downPos = { x: e.clientX, y: e.clientY, button: e.button };
    this.lastTouchPos = { x: e.clientX, y: e.clientY };
    this.activePointerId = e.pointerId;
    this.isTouchDragging = false;
  }

  private onPointerUp(e: PointerEvent) {
    const wasDragging = this.isTouchDragging;
    if (this.activePointerId === e.pointerId) {
      this.activePointerId = null;
      this.isTouchDragging = false;
    }
    const dx = e.clientX - this.downPos.x;
    const dy = e.clientY - this.downPos.y;
    if (wasDragging || dx * dx + dy * dy > 49) return; // dragged camera

    if (this.cameraMode !== 'first_person') {
      const rect = this.renderer.domElement.getBoundingClientRect();
      this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    }
    this.updateHover();

    // Right click shortcut: break block (in build) or interact!
    if (e.button === 2) {
      if (this.hitBlockPos) {
        const v = this.voxels.get(keyOf(this.hitBlockPos.x, this.hitBlockPos.y, this.hitBlockPos.z));
        if (v && BLOCKS[v.id].interactable) {
          this.performInteract(this.hitBlockPos);
        } else {
          this.performBreak();
        }
      }
      return;
    }

    // Left click / tap: hit zombie first!
    if (this.tryHitZombie()) return;

    if (this.toolMode === 'build') {
      this.performPlace();
    } else if (this.toolMode === 'break') {
      this.performBreak();
    } else {
      this.performInteract();
    }
  }

  private onWheel(e: WheelEvent) {
    if (this.cameraMode === 'first_person') {
      const next = (this.activeSlot + (e.deltaY > 0 ? 1 : 8)) % 9;
      this.setActiveSlot(next);
    }
  }

  // === Main Loop ===
  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const s = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (s === gl.UNSIGNALED) this.frameId = window.setTimeout(poll, 5);
      else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    // 1. Movement
    this.updateMovement(dt);

    // 2. Day / Night & Weather
    this.timeOfDay += dt * 0.035;
    if (this.timeOfDay >= 24) {
      this.timeOfDay -= 24;
      this.day += 1;
    }
    this.updateSky();
    this.clouds.position.set(this.playerPos.x * 0.4 + Math.sin(this.elapsed * 0.025) * 18, 0, this.playerPos.z * 0.4);

    if (this.rainLines.visible) {
      this.rainLines.position.set(this.playerPos.x, 0, this.playerPos.z);
      const arr = (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= 22 * dt;
        arr[i + 4] -= 22 * dt;
        if (arr[i + 1] < -0.5) {
          arr[i + 1] = 24;
          arr[i + 4] = 22.9;
        }
      }
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
      this.waterStored = Math.min(200, this.waterStored + dt * 0.5);
    }

    // 3. Animations & Defenses
    const pwr = this.getPowerStats();
    if (pwr.produced > 0 && this.fuelLevel > 0) {
      this.fuelLevel = Math.max(0, this.fuelLevel - dt * 0.08);
    }
    this.updateVoxelsAndTurrets(dt, pwr.online);
    this.updateZombies(dt);
    this.updateFx(dt);

    if (this.cameraMode === 'orbit' && this.controls.enableDamping) {
      this.controls.update();
    }
    this.renderer.render(this.scene, this.camera);

    // Autosave every 15s
    this.autosaveTimer += dt;
    if (this.autosaveTimer > 15) {
      this.autosaveTimer = 0;
      try {
        const data: McSaveData = {
          version: 1,
          savedAt: Date.now(),
          baseLevel: this.baseLevel,
          day: this.day,
          timeOfDay: this.timeOfDay,
          weather: this.weather,
          resources: { ...this.resources },
          hearts: this.hearts,
          hunger: this.hunger,
          thirst: this.thirst,
          fuelLevel: this.fuelLevel,
          waterStored: this.waterStored,
          waveNumber: this.waveNumber,
          zombiesKilled: this.zombiesKilled,
          hotbar: [...this.hotbar],
          blocks: Array.from(this.voxels.values()),
        };
        localStorage.setItem(SAVE_KEY, JSON.stringify(data));
        this.lastSavedAt = data.savedAt;
      } catch {
        // ignore
      }
    }

    if (now - this.lastPush > 160) {
      this.emit(false);
      this.lastPush = now;
    }

    if (this.isSoftwareGl) this.afterDraw(this.tick);
    else this.frameId = requestAnimationFrame(this.tick);
  };

  private getGroundHeightAt(x: number, z: number, currentFeetY: number): number {
    let highest = -0.5;
    const rx = Math.round(x);
    const rz = Math.round(z);
    for (let y = 0; y <= MAX_HEIGHT; y++) {
      const v = this.voxels.get(keyOf(rx, y, rz));
      if (v && BLOCKS[v.id].isSolid) {
        const top = v.y + 0.5;
        // Allow stepping smoothly onto blocks up to 1.1m higher than feet
        if (top <= currentFeetY + 1.12 && top > highest) {
          highest = top;
        }
      }
    }
    return highest;
  }

  private updateMovement(dt: number) {
    let f = this.virtualMove.f;
    let s = this.virtualMove.s;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) f += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) f -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) s += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) s -= 1;
    f = THREE.MathUtils.clamp(f, -1, 1);
    s = THREE.MathUtils.clamp(s, -1, 1);

    const moving = Math.abs(f) > 0.05 || Math.abs(s) > 0.05;
    const sprinting = this.virtualSprint || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    const speed = (sprinting ? 8.5 : 5.4) * dt;
    let dx = 0;
    let dz = 0;

    if (this.cameraMode === 'first_person') {
      const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
      this.camera.quaternion.setFromEuler(euler);
      const fwd = this.tmpVec.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = this.tmpRight.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      dx = (fwd.x * f + right.x * s) * speed;
      dz = (fwd.z * f + right.z * s) * speed;
    } else if (moving) {
      this.camera.getWorldDirection(this.tmpVec);
      this.tmpVec.y = 0;
      this.tmpVec.normalize();
      this.tmpRight.crossVectors(this.tmpVec, THREE.Object3D.DEFAULT_UP).normalize();
      dx = (this.tmpVec.x * f + this.tmpRight.x * s) * speed;
      dz = (this.tmpVec.z * f + this.tmpRight.z * s) * speed;
    }

    // Clamp & apply horizontal walking movement
    if (moving) {
      const len = Math.hypot(dx, dz);
      if (len > speed) {
        dx = (dx / len) * speed;
        dz = (dz / len) * speed;
      }
      const nextX = THREE.MathUtils.clamp(this.playerPos.x + dx, -WORLD_HALF, WORLD_HALF);
      const nextZ = THREE.MathUtils.clamp(this.playerPos.z + dz, -WORLD_HALF, WORLD_HALF);

      // Gentle wall collision: block stepping into solid walls taller than 1.1m above feet
      const targetGround = this.getGroundHeightAt(nextX, nextZ, this.playerFeetY);
      const blocked = this.voxels.get(
        keyOf(Math.round(nextX), Math.floor(this.playerFeetY + 1.5), Math.round(nextZ))
      );
      if (!(blocked && BLOCKS[blocked.id].isSolid && targetGround > this.playerFeetY + 0.1)) {
        const movedX = nextX - this.playerPos.x;
        const movedZ = nextZ - this.playerPos.z;
        this.playerPos.x = nextX;
        this.playerPos.z = nextZ;

        // Smoothly follow walking player in 3rd-person orbit mode!
        if (this.cameraMode === 'orbit') {
          this.camera.position.x += movedX;
          this.camera.position.z += movedZ;
          this.controls.target.x += movedX;
          this.controls.target.z += movedZ;
        }
      }

      // Face walking direction
      const targetAngle = Math.atan2(dx, dz);
      let diff = targetAngle - this.playerFacing;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerFacing += diff * Math.min(1, dt * 12);
    }

    // Jump & gravity on voxel ground
    if ((this.keys.has('Space') || this.virtualJumpQueued) && this.onGround) {
      this.playerVelY = 7.2;
      this.onGround = false;
    }
    this.virtualJumpQueued = false;
    this.playerVelY -= 19 * dt;
    this.playerFeetY += this.playerVelY * dt;

    const floorY = this.getGroundHeightAt(this.playerPos.x, this.playerPos.z, this.playerFeetY);
    if (this.playerFeetY <= floorY) {
      this.playerFeetY = floorY;
      this.playerVelY = 0;
      this.onGround = true;
    }

    // Update visible Minecraft player mesh & limb swing animation
    if (this.playerMesh) {
      this.playerMesh.position.set(this.playerPos.x, this.playerFeetY, this.playerPos.z);
      this.playerMesh.rotation.y = this.playerFacing;
      const ll = this.playerMesh.userData.ll as THREE.Object3D;
      const rl = this.playerMesh.userData.rl as THREE.Object3D;
      const la = this.playerMesh.userData.la as THREE.Object3D;
      const ra = this.playerMesh.userData.ra as THREE.Object3D;
      if (moving && this.onGround) {
        this.playerWalkPhase += dt * (sprinting ? 14 : 9.5);
        const swing = Math.sin(this.playerWalkPhase) * 0.65;
        ll.rotation.x = swing;
        rl.rotation.x = -swing;
        la.rotation.x = -swing * 0.8;
        ra.rotation.x = swing * 0.8;
      } else if (!this.onGround) {
        ll.rotation.x = 0.25;
        rl.rotation.x = -0.25;
        la.rotation.x = -0.3;
        ra.rotation.x = -0.3;
      } else {
        ll.rotation.x = THREE.MathUtils.lerp(ll.rotation.x, 0, dt * 10);
        rl.rotation.x = THREE.MathUtils.lerp(rl.rotation.x, 0, dt * 10);
        la.rotation.x = THREE.MathUtils.lerp(la.rotation.x, 0, dt * 10);
        ra.rotation.x = THREE.MathUtils.lerp(ra.rotation.x, 0, dt * 10);
      }
      // Sync held block color with active hotbar slot
      const hand = this.playerMesh.userData.handBlock as THREE.Mesh | undefined;
      if (hand) {
        const col = BLOCKS[this.hotbar[this.activeSlot]].color;
        (hand.material as THREE.MeshLambertMaterial).color.set(col);
      }
    }

    if (this.cameraMode === 'first_person') {
      this.camera.position.set(this.playerPos.x, this.playerFeetY + 1.65, this.playerPos.z);
      this.updateHover();
    }
  }

  private updateSky() {
    const t = this.timeOfDay;
    const isDay = t >= 5.5 && t <= 19.5;
    const ang = ((t - 6) / 12) * Math.PI;
    const elev = Math.max(0.15, Math.sin(ang));
    if (isDay) {
      const dusk = Math.max(0, 1 - elev * 2.2);
      this.tmpColor.copy(this.skyDay).lerp(this.skySunset, dusk * 0.75);
      if (this.weather !== 'clear') this.tmpColor.lerp(this.skyRain, 0.55);
      this.sunLight.intensity = this.weather === 'storm' ? 0.65 : this.weather === 'rain' ? 0.95 : 1.45;
      this.hemiLight.intensity = this.weather === 'storm' ? 0.5 : 0.9;
      this.sunLight.position.set(
        this.playerPos.x + Math.cos(ang) * 42,
        14 + elev * 34,
        this.playerPos.z + 24
      );
      this.sunLight.target.position.set(this.playerPos.x, 0, this.playerPos.z);
      this.sunBox.visible = this.weather === 'clear';
      this.sunBox.position.set(
        this.playerPos.x + Math.cos(ang) * 75,
        24 + elev * 48,
        this.playerPos.z - 95
      );
    } else {
      this.tmpColor.copy(this.skyNight);
      this.sunLight.intensity = 0.42;
      this.hemiLight.intensity = 0.34;
      this.sunBox.visible = false;
    }
    (this.scene.background as THREE.Color).lerp(this.tmpColor, 0.05);
    (this.scene.fog as THREE.Fog).color.copy(this.scene.background as THREE.Color);
  }

  private updateVoxelsAndTurrets(dt: number, gridOnline: boolean) {
    this.voxels.forEach((v, k) => {
      const mesh = this.voxelMeshes.get(k);
      if (!mesh) return;
      if (mesh.userData.doorPivot) {
        const dp = mesh.userData.doorPivot as THREE.Object3D;
        dp.rotation.y = THREE.MathUtils.lerp(dp.rotation.y, v.isOpen ? -1.45 : 0, dt * 8);
      }
      if (mesh.userData.flame) {
        const fl = mesh.userData.flame as THREE.Object3D;
        fl.scale.setScalar(0.9 + Math.sin(this.elapsed * 12 + v.x) * 0.14);
      }
      if (mesh.userData.flag) {
        (mesh.userData.flag as THREE.Object3D).rotation.y = Math.sin(this.elapsed * 3 + v.x) * 0.18;
      }
      if (mesh.userData.camHead) {
        (mesh.userData.camHead as THREE.Object3D).rotation.y = Math.sin(this.elapsed * 1.2 + v.x) * 0.85;
      }
      if (mesh.userData.alarmBeacon) {
        const bm = (mesh.userData.alarmBeacon as THREE.Mesh).material as THREE.MeshBasicMaterial;
        bm.color.setHex(this.zombies.length > 0 && Math.sin(this.elapsed * 16) > 0 ? 0xff2222 : 0x550000);
      }

      // Turret auto-defense!
      if (v.id === 'turret' && v.isOn !== false && gridOnline) {
        const head = mesh.userData.turretHead as THREE.Object3D;
        const flash = mesh.userData.muzzleFlash as THREE.Mesh;
        if (flash) flash.visible = false;
        let nearest: ZombieRuntime | null = null;
        let best = 14;
        for (const z of this.zombies) {
          const d = Math.hypot(z.x - v.x, z.z - v.z);
          if (d < best) {
            best = d;
            nearest = z;
          }
        }
        if (nearest) {
          if (head) {
            head.rotation.y = Math.atan2(nearest.x - v.x, nearest.z - v.z) - mesh.rotation.y;
          }
          const cd = (this.turretCooldown.get(k) || 0) - dt;
          if (cd <= 0) {
            this.turretCooldown.set(k, 0.5);
            nearest.hp -= 24;
            if (flash) flash.visible = true;
            this.sound.shoot();
            this.spawnTracer(v.x, v.y + 0.3, v.z, nearest.x, 1.1, nearest.z);
            this.spawnBurst(nearest.x, 1.0, nearest.z, '#facc15', 4);
            if (nearest.hp <= 0) this.killZombie(nearest);
          } else {
            this.turretCooldown.set(k, cd);
          }
        }
      }
    });
  }

  private updateZombies(dt: number) {
    for (let i = this.zombies.length - 1; i >= 0; i--) {
      const z = this.zombies[i];
      z.phase += dt * 8;
      (z.mesh.userData.ll as THREE.Object3D).rotation.x = Math.sin(z.phase) * 0.55;
      (z.mesh.userData.rl as THREE.Object3D).rotation.x = -Math.sin(z.phase) * 0.55;
      const bar = z.mesh.userData.bar as THREE.Group;
      const fill = z.mesh.userData.fill as THREE.Mesh;
      bar.lookAt(this.camera.position);
      const r = Math.max(0.02, z.hp / z.maxHp);
      fill.scale.x = r;
      fill.position.x = -(1 - r) * 0.38;

      // Check spike trap damage!
      const under = this.voxels.get(keyOf(Math.round(z.x), 0, Math.round(z.z)));
      if (under && under.id === 'spikes') {
        z.hp -= dt * 32;
        if (z.hp <= 0) {
          this.killZombie(z);
          continue;
        }
      }

      // Walk toward house center / nearest block
      let target: VoxelBlock | null = null;
      let best = Infinity;
      this.voxels.forEach((v) => {
        if (v.y > 2) return;
        const d = Math.hypot(v.x - z.x, v.z - z.z);
        if (d < best) {
          best = d;
          target = v;
        }
      });
      const tx = target ? (target as VoxelBlock).x : 0;
      const tz = target ? (target as VoxelBlock).z : 0;
      const dist = Math.hypot(tx - z.x, tz - z.z);
      z.mesh.rotation.y = Math.atan2(tx - z.x, tz - z.z);

      if (dist > 1.25) {
        z.x += ((tx - z.x) / dist) * z.speed * dt;
        z.z += ((tz - z.z) / dist) * z.speed * dt;
        z.mesh.position.set(z.x, -0.5, z.z);
      } else if (target) {
        z.cd -= dt;
        if (z.cd <= 0) {
          z.cd = 1.0;
          const tb = target as VoxelBlock;
          tb.hp -= z.damage;
          this.spawnBurst(tb.x, tb.y, tb.z, '#f59e0b', 4);
          if (tb.hp <= 0) {
            this.removeVoxelRaw(tb.x, tb.y, tb.z, true);
            this.sound.breakBlock();
          }
        }
      }
    }
  }

  private updateFx(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.fxGroup.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 12 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(-0.4, p.mesh.position.y + p.vy * dt);
      p.mesh.position.z += p.vz * dt;
      p.mesh.scale.setScalar(Math.max(0.01, 1 - p.life / p.maxLife));
    }
    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const tr = this.tracers[i];
      tr.life -= dt;
      if (tr.life <= 0) {
        this.fxGroup.remove(tr.line);
        tr.line.geometry.dispose();
        (tr.line.material as THREE.Material).dispose();
        this.tracers.splice(i, 1);
      }
    }
  }

  private emit(force: boolean) {
    void force;
    const pwr = this.getPowerStats();
    this.onSnap({
      baseLevel: this.baseLevel,
      resources: {
        wood: Math.floor(this.resources.wood),
        stone: Math.floor(this.resources.stone),
        iron: Math.floor(this.resources.iron),
        scrap: Math.floor(this.resources.scrap),
        fuel: Math.floor(this.resources.fuel),
        electronics: Math.floor(this.resources.electronics),
        food: Math.floor(this.resources.food),
        water: Math.floor(this.resources.water),
      },
      storageCap: this.getStorageCap(),
      powerProduced: pwr.produced,
      powerConsumed: pwr.consumed,
      fuelLevel: Math.round(this.fuelLevel),
      waterStored: Math.floor(this.waterStored),
      gridOnline: pwr.online,
      hearts: Math.round(this.hearts),
      hunger: Math.round(this.hunger),
      thirst: Math.round(this.thirst),
      day: this.day,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      cameraMode: this.cameraMode,
      toolMode: this.toolMode,
      hotbar: [...this.hotbar],
      activeSlot: this.activeSlot,
      selectedBlock: this.hotbar[this.activeSlot],
      blockCount: this.voxels.size,
      waveActive: this.waveActive,
      waveNumber: this.waveNumber,
      zombiesAlive: this.zombies.length,
      zombiesKilled: this.zombiesKilled,
      muted: this.sound.isMuted(),
      pointerLocked: this.pointerLocked,
      hoverTarget: this.hoverTarget,
      toast: this.toast,
      lastSavedAt: this.lastSavedAt,
      playerX: Math.round(this.playerPos.x),
      playerZ: Math.round(this.playerPos.z),
      worldHalf: WORLD_HALF,
    });
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.onResizeB);
    window.removeEventListener('orientationchange', this.onOrientationB);
    window.visualViewport?.removeEventListener('resize', this.onOrientationB);
    window.removeEventListener('keydown', this.onKeyDownB);
    window.removeEventListener('keyup', this.onKeyUpB);
    dom.removeEventListener('pointermove', this.onPointerMoveB);
    dom.removeEventListener('pointerdown', this.onPointerDownB);
    dom.removeEventListener('pointerup', this.onPointerUpB);
    dom.removeEventListener('pointercancel', this.onPointerCancelB);
    dom.removeEventListener('contextmenu', this.onContextMenuB);
    dom.removeEventListener('wheel', this.onWheelB);
    document.removeEventListener('pointerlockchange', this.onPointerLockB);
    this.resizeObserver?.disconnect();
    this.resizeTimers.forEach((id) => clearTimeout(id));
    this.sound.dispose();
    this.controls.dispose();
    this.matSet.dispose();
    this.partGeo.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) this.container.removeChild(dom);
  }
}
