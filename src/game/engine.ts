import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import {
  BASE_LEVELS,
  BUILD_RADIUS,
  COMPONENTS,
  computeBuildCost,
  computeMaxHp,
  computeMissing,
  computeRefund,
  computeRepairCost,
  getUpgradeCostForStructure,
  GRID_SIZE,
  hasResources,
  INITIAL_RESOURCES,
  MATERIALS,
  WALL_HEIGHT,
} from './catalog';
import {
  buildRuinedCityBackdrop,
  createEnemyModel,
  createMaterialBank,
  createResourceNodeModel,
  createStructureModel,
  MaterialBank,
  setGhostColor,
} from './models';
import { createContactShadowTexture, createGroundTexture } from './textures';
import {
  AlertItem,
  BuildCategory,
  ComponentId,
  InteractionMode,
  MaterialId,
  PartialCost,
  PlacedStructure,
  PlacementStatus,
  PlayerVitals,
  PowerSummary,
  ResourceId,
  ResourceMap,
  ResourceNodeState,
  SaveSlotData,
  SnapshotState,
  WaterSummary,
  WeatherType,
} from './types';

const SAVE_KEY_AUTO = 'shadow_city_autosave_v1';
const SAVE_KEY_SLOTS = 'shadow_city_slots_v1';

// Module-level scratch vectors to avoid GC in render loop
const _vec3 = new THREE.Vector3();
const _vec3b = new THREE.Vector3();
const _color = new THREE.Color();
const _skyDay = new THREE.Color('#8ea8bd');
const _skySunset = new THREE.Color('#c88255');
const _skyNight = new THREE.Color('#0c121c');
const _skyStorm = new THREE.Color('#27313b');
const _sunColorDay = new THREE.Color('#fff2d6');
const _sunColorSunset = new THREE.Color('#ff9d5c');
const _moonColor = new THREE.Color('#7ca0d0');

interface EnemyRuntime {
  id: string;
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  attackCooldown: number;
  isBrute: boolean;
  mesh: THREE.Group;
  walkPhase: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  gravity: number;
}

interface TracerBeam {
  line: THREE.Line;
  life: number;
}

export class ShadowCityEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: SnapshotState) => void;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private controls!: OrbitControls;
  private bank!: MaterialBank;
  private sound = new SoundEngine();
  private isSoftwareGl = false;

  private sunLight!: THREE.DirectionalLight;
  private rimLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private groundMesh!: THREE.Mesh;
  private buildGrid!: THREE.GridHelper;
  private boundaryRing!: THREE.Mesh;
  private rainLines!: THREE.LineSegments;
  private cableGroup = new THREE.Group();
  private structureGroup = new THREE.Group();
  private nodeGroup = new THREE.Group();
  private enemyGroup = new THREE.Group();
  private fxGroup = new THREE.Group();
  private ghostGroup: THREE.Group | null = null;
  private selectionRing!: THREE.Mesh;
  private turretLights = new Map<string, THREE.PointLight>();
  private dynamicLights = new Map<string, THREE.PointLight>();

  private structureMeshes = new Map<string, THREE.Group>();
  private nodeMeshes = new Map<string, THREE.Group>();
  private particles: Particle[] = [];
  private tracers: TracerBeam[] = [];
  private particleGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private lastSnapPush = 0;
  private lastRaycast = 0;
  private autosaveTimer = 0;
  private thunderTimer = 14;
  private pointerDownPos = { x: 0, y: 0 };
  private keys = new Set<string>();
  private disposed = false;

  // === Game State ===
  private baseName = 'Outpost Alpha';
  private ownerId = 'local-commander';
  private baseLevel = 1;
  private resources: ResourceMap = { ...INITIAL_RESOURCES };
  private vitals: PlayerVitals = { health: 100, maxHealth: 100, hunger: 92, thirst: 88 };
  private structures: PlacedStructure[] = [];
  private resourceNodes: ResourceNodeState[] = [];
  private enemies: EnemyRuntime[] = [];

  private timeOfDay = 10.5; // crisp mid-morning daylight
  private day = 1;
  private weather: WeatherType = 'clear';
  private autoCycle = true;
  private cycleSpeed = 1;

  private mode: InteractionMode = 'explore';
  private category: BuildCategory = 'foundations';
  private componentId: ComponentId = 'foundation';
  private material: MaterialId = 'wood';
  private floorLevel: 0 | 1 = 0;
  private gridSnap = true;
  private freePlacement = false;
  private ghostRotation = 0;
  private selectedStructureId: string | null = null;
  private movingStructureId: string | null = null;
  private placementStatus: PlacementStatus | null = null;

  private power: PowerSummary = {
    produced: 0,
    consumed: 0,
    batteryCharge: 60,
    batteryCapacity: 0,
    fuelLevel: 72,
    gridOnline: false,
    generatorsActive: 0,
    solarOutput: 0,
  };
  private water: WaterSummary = {
    collectionRate: 0,
    purificationActive: false,
    tankCapacity: 60,
    dirtyWater: 14,
    purifiedWater: 30,
  };

  private waveActive = false;
  private waveNumber = 0;
  private raidCountdown = 110;
  private autoRaids = false;
  private alarmTriggered = false;
  private enemiesKilled = 0;
  private alerts: AlertItem[] = [];
  private lastSavedAt: number | null = null;
  private turretCooldowns = new Map<string, number>();

  private ghostPos = new THREE.Vector3(0, 0, 0);
  private ghostValid = false;

  private handleResizeBound = () => this.handleResize();
  private handleKeyDownBound = (e: KeyboardEvent) => this.onKeyDown(e);
  private handleKeyUpBound = (e: KeyboardEvent) => this.keys.delete(e.code);
  private handlePointerMoveBound = (e: PointerEvent) => this.onPointerMove(e);
  private handlePointerDownBound = (e: PointerEvent) => this.onPointerDown(e);
  private handlePointerUpBound = (e: PointerEvent) => this.onPointerUp(e);
  private handleContextLostBound = (e: Event) => {
    e.preventDefault();
  };

  constructor(container: HTMLElement, onSnapshot: (snap: SnapshotState) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.initRenderer();
    this.initScene();
    this.initEnvironment();
    this.initRain();
    this.bindEvents();

    // Load autosave if present, otherwise initialize dramatic starter base
    const loaded = this.tryLoadAutosave();
    if (!loaded) {
      this.spawnResourceNodes();
      this.buildStarterBase();
      this.pushAlert('Welcome to Shadow City. Explore, gather, or enter Build mode (B).', 'info');
    } else {
      this.spawnResourceNodes();
      this.pushAlert(`Loaded saved base "${this.baseName}".`, 'success');
    }

    this.recomputeSystems();
    this.rebuildCables();
    this.emitSnapshot(true);

    this.lastTime = performance.now();
    this.tick();
  }

  private detectSoftwareGl(): boolean {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return true;
    }
  }

  private initRenderer(): void {
    this.isSoftwareGl = this.detectSoftwareGl();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);

    this.container.appendChild(this.renderer.domElement);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLostBound);
  }

  private initScene(): void {
    this.scene = new THREE.Scene();
    this.scene.background = _skyDay.clone();
    this.scene.fog = new THREE.FogExp2('#8ea8bd', 0.0095);

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.25, 220);
    this.camera.position.set(16, 14, 19);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.06;
    this.controls.minPolarAngle = 0.16;
    this.controls.minDistance = 5;
    this.controls.maxDistance = 56;
    this.controls.target.set(0, 1.2, 0);
    this.controls.update();

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.bank = createMaterialBank(maxAniso, this.isSoftwareGl);

    // Lighting rig (warm sun key + cool hemisphere fill + rim)
    this.hemiLight = new THREE.HemisphereLight('#a8c7e0', '#3f382e', 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#fff2d6', 2.0);
    this.sunLight.position.set(22, 28, 16);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.left = -28;
    this.sunLight.shadow.camera.right = 28;
    this.sunLight.shadow.camera.top = 28;
    this.sunLight.shadow.camera.bottom = -28;
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 90;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight('#7ea1c4', 0.45);
    this.rimLight.position.set(-22, 16, -18);
    this.scene.add(this.rimLight);

    this.scene.add(this.structureGroup);
    this.scene.add(this.nodeGroup);
    this.scene.add(this.enemyGroup);
    this.scene.add(this.cableGroup);
    this.scene.add(this.fxGroup);

    // Selection ring beneath currently selected structure
    this.selectionRing = new THREE.Mesh(
      new THREE.RingGeometry(0.92, 1.12, 32),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      })
    );
    this.selectionRing.rotation.x = -Math.PI / 2;
    this.selectionRing.visible = false;
    this.scene.add(this.selectionRing);
  }

  private initEnvironment(): void {
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const groundTex = createGroundTexture(maxAniso);

    const groundMat = new THREE.MeshStandardMaterial({
      map: groundTex.map,
      bumpMap: groundTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.96,
      metalness: 0.02,
    });
    this.groundMesh = new THREE.Mesh(new THREE.PlaneGeometry(190, 190), groundMat);
    this.groundMesh.rotation.x = -Math.PI / 2;
    this.groundMesh.receiveShadow = true;
    this.scene.add(this.groundMesh);

    // Soft central base pad tint (contact grounding)
    const padTex = createContactShadowTexture();
    const pad = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 18),
      new THREE.MeshBasicMaterial({ map: padTex, transparent: true, opacity: 0.18, depthWrite: false })
    );
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.01;
    this.scene.add(pad);

    // Build grid (shown in build / move modes)
    this.buildGrid = new THREE.GridHelper(BUILD_RADIUS * 2, BUILD_RADIUS, 0xf59e0b, 0x3b4654);
    this.buildGrid.position.y = 0.025;
    const gMat = this.buildGrid.material as THREE.Material | THREE.Material[];
    const mats = Array.isArray(gMat) ? gMat : [gMat];
    mats.forEach((m) => {
      m.transparent = true;
      m.opacity = 0.42;
      m.polygonOffset = true;
      m.polygonOffsetFactor = -1;
      m.polygonOffsetUnits = -1;
    });
    this.buildGrid.visible = false;
    this.scene.add(this.buildGrid);

    // Subtle build perimeter boundary marker
    this.boundaryRing = new THREE.Mesh(
      new THREE.RingGeometry(BUILD_RADIUS * 1.15, BUILD_RADIUS * 1.165, 64),
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.boundaryRing.rotation.x = -Math.PI / 2;
    this.boundaryRing.position.y = 0.02;
    this.boundaryRing.visible = false;
    this.scene.add(this.boundaryRing);

    // Ruined city backdrop ring
    const skyline = buildRuinedCityBackdrop();
    this.scene.add(skyline);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private initRain(): void {
    const count = 900;
    const positions = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 62;
      const y = Math.random() * 28;
      const z = (Math.random() - 0.5) * 62;
      const idx = i * 6;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;
      positions[idx + 3] = x + 0.16;
      positions[idx + 4] = y - 1.15;
      positions[idx + 5] = z + 0.08;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0x9cc4e4,
      transparent: true,
      opacity: 0.48,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.visible = false;
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;
    window.addEventListener('resize', this.handleResizeBound);
    window.addEventListener('keydown', this.handleKeyDownBound);
    window.addEventListener('keyup', this.handleKeyUpBound);
    dom.addEventListener('pointermove', this.handlePointerMoveBound);
    dom.addEventListener('pointerdown', this.handlePointerDownBound);
    dom.addEventListener('pointerup', this.handlePointerUpBound);
  }

  private handleResize(): void {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private onKeyDown(e: KeyboardEvent): void {
    if (
      document.activeElement &&
      ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)
    ) {
      return;
    }
    this.sound.unlock();
    this.keys.add(e.code);

    if (e.code === 'KeyB') {
      this.setMode(this.mode === 'build' ? 'explore' : 'build');
    } else if (e.code === 'KeyR') {
      this.rotateGhost();
    } else if (e.code === 'KeyG') {
      this.setGridSnap(!this.gridSnap);
    } else if (e.code === 'KeyF') {
      this.setFreePlacement(!this.freePlacement);
    } else if (e.code === 'Escape') {
      this.cancelActiveTool();
    } else if (e.code === 'KeyX' || e.code === 'Delete') {
      if (this.selectedStructureId) {
        this.demolishStructure(this.selectedStructureId);
      }
    } else if (e.code === 'Digit1') {
      this.setFloorLevel(0);
    } else if (e.code === 'Digit2') {
      this.setFloorLevel(1);
    }
  }

  private updatePointer(e: PointerEvent): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private onPointerDown(e: PointerEvent): void {
    this.sound.unlock();
    this.pointerDownPos = { x: e.clientX, y: e.clientY };
  }

  private onPointerMove(e: PointerEvent): void {
    this.updatePointer(e);
    if (this.mode === 'build' || this.mode === 'move') {
      const now = performance.now();
      if (now - this.lastRaycast < 22) return;
      this.lastRaycast = now;
      this.updateGhostPlacement();
    }
  }

  private onPointerUp(e: PointerEvent): void {
    if (e.button !== 0) return;
    const dx = e.clientX - this.pointerDownPos.x;
    const dy = e.clientY - this.pointerDownPos.y;
    if (dx * dx + dy * dy > 36) return; // dragged camera, not a click

    this.updatePointer(e);

    if (this.mode === 'build') {
      this.updateGhostPlacement();
      this.confirmPlacement();
      return;
    }

    if (this.mode === 'move') {
      if (this.movingStructureId) {
        this.updateGhostPlacement();
        this.confirmMove();
      } else {
        const hitId = this.pickStructureId();
        if (hitId) this.startMoveStructure(hitId);
      }
      return;
    }

    if (this.mode === 'repair') {
      const hitId = this.pickStructureId();
      if (hitId) this.repairStructure(hitId);
      return;
    }

    if (this.mode === 'demolish') {
      const hitId = this.pickStructureId();
      if (hitId) this.demolishStructure(hitId);
      return;
    }

    // Explore mode: check enemies first (player defense shot!), then resource nodes, then structures
    const enemyHit = this.pickEnemy();
    if (enemyHit) {
      this.playerAttackEnemy(enemyHit);
      return;
    }

    const nodeHit = this.pickResourceNode();
    if (nodeHit) {
      this.harvestResourceNode(nodeHit);
      return;
    }

    const structHit = this.pickStructureId();
    this.selectStructure(structHit);
  }

  private pickStructureId(): string | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.structureGroup.children, true);
    for (const hit of hits) {
      let obj: THREE.Object3D | null = hit.object;
      while (obj && obj !== this.structureGroup) {
        if (obj.userData.structureId) return obj.userData.structureId as string;
        obj = obj.parent;
      }
    }
    return null;
  }

  private pickResourceNode(): string | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.nodeGroup.children, true);
    for (const hit of hits) {
      let obj: THREE.Object3D | null = hit.object;
      while (obj && obj !== this.nodeGroup) {
        if (obj.userData.resourceNodeId) return obj.userData.resourceNodeId as string;
        obj = obj.parent;
      }
    }
    return null;
  }

  private pickEnemy(): EnemyRuntime | null {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObjects(this.enemyGroup.children, true);
    for (const hit of hits) {
      let obj: THREE.Object3D | null = hit.object;
      while (obj && obj !== this.enemyGroup) {
        if (obj.userData.enemyId) {
          return this.enemies.find((en) => en.id === obj!.userData.enemyId) || null;
        }
        obj = obj.parent;
      }
    }
    return null;
  }

  // === Starter Base & Resource Nodes ===
  private spawnResourceNodes(): void {
    this.resourceNodes = [];
    this.nodeMeshes.forEach((m) => this.nodeGroup.remove(m));
    this.nodeMeshes.clear();

    const specs: { type: ResourceNodeState['type']; count: number; hp: number; yield: PartialCost }[] = [
      { type: 'tree', count: 16, hp: 3, yield: { wood: 14 } },
      { type: 'rock', count: 10, hp: 4, yield: { stone: 12, iron: 4 } },
      { type: 'wreck', count: 5, hp: 4, yield: { scrap: 14, iron: 5, electronics: 2 } },
      { type: 'fuel_drum', count: 4, hp: 2, yield: { fuel: 10, scrap: 3 } },
      { type: 'crate', count: 5, hp: 2, yield: { food: 6, water: 6, electronics: 3 } },
    ];

    let idx = 0;
    for (const sp of specs) {
      for (let i = 0; i < sp.count; i++) {
        const angle = (idx / 40) * Math.PI * 2 + (i * 0.41);
        const radius = 14 + ((idx * 7) % 15);
        const x = Math.round(Math.cos(angle) * radius * 10) / 10;
        const z = Math.round(Math.sin(angle) * radius * 10) / 10;
        idx++;
        const node: ResourceNodeState = {
          id: `node-${idx}`,
          type: sp.type,
          x,
          z,
          hp: sp.hp,
          maxHp: sp.hp,
          yield: sp.yield,
          respawnTimer: 0,
        };
        this.resourceNodes.push(node);
        const mesh = createResourceNodeModel(node, this.bank);
        mesh.position.set(x, 0, z);
        mesh.rotation.y = (idx * 1.3) % (Math.PI * 2);
        this.nodeGroup.add(mesh);
        this.nodeMeshes.set(node.id, mesh);
      }
    }
  }

  private buildStarterBase(): void {
    this.clearStructuresOnly();
    const add = (
      componentId: ComponentId,
      material: MaterialId,
      x: number,
      y: number,
      z: number,
      rotation = 0
    ) => {
      const s: PlacedStructure = {
        id: this.uid('str'),
        ownerId: this.ownerId,
        componentId,
        material,
        x,
        y,
        z,
        rotation,
        tier: 1,
        hp: computeMaxHp(componentId, material, 1, this.baseLevel),
        maxHp: computeMaxHp(componentId, material, 1, this.baseLevel),
        isOpen: false,
        isOn: true,
        connectedToPower: false,
        supported: true,
        buildProgress: 1,
        createdAt: Date.now(),
      };
      this.structures.push(s);
      this.spawnStructureMesh(s);
    };

    // Cozy 3x2 wooden starter shelter facing camera (+Z)
    for (const x of [-2, 0, 2]) {
      for (const z of [-2, 0]) {
        add('foundation', 'wood', x, 0, z, 0);
      }
    }
    const fTop = 0.36;
    // Back wall (z = -3)
    add('wall', 'wood', -2, fTop, -3, 0);
    add('wall', 'wood', 0, fTop, -3, 0);
    add('wall', 'wood', 2, fTop, -3, 0);
    // Side walls
    add('wall', 'wood', -3, fTop, -2, Math.PI / 2);
    add('wall', 'wood', -3, fTop, 0, Math.PI / 2);
    add('wall', 'wood', 3, fTop, -2, Math.PI / 2);
    add('wall', 'wood', 3, fTop, 0, Math.PI / 2);
    // Front walls with door center & window right
    add('wall', 'wood', -2, fTop, 1, 0);
    add('door', 'wood', 0, fTop, 1, 0);
    add('window', 'wood', 2, fTop, 1, 0);
    // Sloped roof over back row so interior stays clearly readable
    add('roof', 'wood', -2, fTop + WALL_HEIGHT, -2, 0);
    add('roof', 'wood', 0, fTop + WALL_HEIGHT, -2, 0);
    add('roof', 'wood', 2, fTop + WALL_HEIGHT, -2, 0);

    // Interior furnishings
    add('bed', 'wood', -2, fTop, -1.8, Math.PI / 2);
    add('crafting_table', 'wood', 1.8, fTop, -2.1, 0);
    add('storage_box', 'wood', 0, fTop, -2.1, 0);
    add('table_chairs', 'wood', 1.6, fTop, -0.3, 0);

    // Exterior camp survival essentials
    add('barrel_fire', 'metal', -0.4, 0, 3.6, 0);
    add('water_collector', 'wood', -4.8, 0, -1.0, 0);
    add('banner_flag', 'wood', 4.6, 0, 2.2, 0);
    add('fence', 'wood', -4, 0, 3, 0);
    add('fence', 'wood', 4, 0, 3, 0);
    add('sandbag_decor', 'stone', 2.2, 0, 3.4, 0);
    add('supply_crate_decor', 'wood', -3.6, 0, -2.6, 0.3);
  }

  private clearStructuresOnly(): void {
    this.structures = [];
    this.structureMeshes.forEach((m) => this.structureGroup.remove(m));
    this.structureMeshes.clear();
    this.dynamicLights.forEach((l) => this.scene.remove(l));
    this.dynamicLights.clear();
    this.turretLights.clear();
    this.selectedStructureId = null;
    this.selectionRing.visible = false;
  }

  private spawnStructureMesh(s: PlacedStructure): void {
    const mesh = createStructureModel(s.componentId, s.material, this.bank, false);
    mesh.position.set(s.x, s.y, s.z);
    mesh.rotation.y = s.rotation;
    mesh.userData.structureId = s.id;
    if (s.buildProgress < 1) {
      mesh.scale.set(1, Math.max(0.08, s.buildProgress), 1);
    }
    this.structureGroup.add(mesh);
    this.structureMeshes.set(s.id, mesh);

    // PointLight for lights & barrel fires
    const def = COMPONENTS[s.componentId];
    if (def.isLight) {
      const isFire = s.componentId === 'barrel_fire';
      const color = isFire ? 0xff9233 : s.componentId === 'floodlight' ? 0xdbeafe : 0xffcf75;
      const intensity = isFire ? 4.5 : s.componentId === 'floodlight' ? 9.0 : 5.5;
      const dist = isFire ? 9 : s.componentId === 'floodlight' ? 20 : 13;
      const pl = new THREE.PointLight(color, intensity, dist, 1.7);
      pl.position.set(s.x, s.y + Math.min(def.height, 3.1), s.z);
      pl.visible = s.isOn;
      this.scene.add(pl);
      this.dynamicLights.set(s.id, pl);
    }
  }

  // === Ghost & Placement Logic ===
  private rebuildGhost(): void {
    if (this.ghostGroup) {
      this.scene.remove(this.ghostGroup);
      this.ghostGroup = null;
    }
    const compId = this.mode === 'move' && this.movingStructureId
      ? this.structures.find((s) => s.id === this.movingStructureId)?.componentId || this.componentId
      : this.componentId;
    const matId = this.mode === 'move' && this.movingStructureId
      ? this.structures.find((s) => s.id === this.movingStructureId)?.material || this.material
      : this.resolveMaterial(compId, this.material);

    this.ghostGroup = createStructureModel(compId, matId, this.bank, true);
    this.ghostGroup.visible = this.mode === 'build' || (this.mode === 'move' && !!this.movingStructureId);
    this.scene.add(this.ghostGroup);
    this.updateGhostPlacement();
  }

  private resolveMaterial(compId: ComponentId, preferred: MaterialId): MaterialId {
    const def = COMPONENTS[compId];
    if (def.allowedMaterials.includes(preferred) && MATERIALS[preferred].unlockLevel <= this.baseLevel) {
      return preferred;
    }
    return def.defaultMaterial;
  }

  private updateGhostPlacement(): void {
    if (!this.ghostGroup) return;
    if (this.mode !== 'build' && !(this.mode === 'move' && this.movingStructureId)) {
      this.ghostGroup.visible = false;
      this.placementStatus = null;
      return;
    }

    const activeCompId = this.mode === 'move' && this.movingStructureId
      ? this.structures.find((s) => s.id === this.movingStructureId)!.componentId
      : this.componentId;
    const activeMatId = this.mode === 'move' && this.movingStructureId
      ? this.structures.find((s) => s.id === this.movingStructureId)!.material
      : this.resolveMaterial(activeCompId, this.material);
    const def = COMPONENTS[activeCompId];

    // Raycast against ground plane or upper height plane
    this.raycaster.setFromCamera(this.pointer, this.camera);
    let targetYPlane = this.floorLevel === 1 ? 0.36 + WALL_HEIGHT : 0;
    if (def.snapType === 'roof' && this.floorLevel === 0) {
      targetYPlane = 0.36 + WALL_HEIGHT;
    }
    this.groundPlane.constant = -targetYPlane;
    const hit = this.raycaster.ray.intersectPlane(this.groundPlane, _vec3);
    if (!hit) return;

    let x = hit.x;
    let z = hit.z;
    let y = targetYPlane;
    let snapped = false;

    if (this.gridSnap && !this.freePlacement) {
      snapped = true;
      if (def.snapType === 'floor' || def.snapType === 'roof' || def.snapType === 'bunker') {
        x = Math.round(x / GRID_SIZE) * GRID_SIZE;
        z = Math.round(z / GRID_SIZE) * GRID_SIZE;
      } else if (def.snapType === 'edge') {
        // Snap edge walls/doors to grid edges based on rotation
        const rotMod = Math.abs(Math.round(this.ghostRotation / (Math.PI / 2))) % 2;
        if (rotMod === 0) {
          x = Math.round(x / GRID_SIZE) * GRID_SIZE;
          z = Math.round((z - GRID_SIZE / 2) / GRID_SIZE) * GRID_SIZE + GRID_SIZE / 2;
        } else {
          x = Math.round((x - GRID_SIZE / 2) / GRID_SIZE) * GRID_SIZE + GRID_SIZE / 2;
          z = Math.round(z / GRID_SIZE) * GRID_SIZE;
        }
      } else {
        x = Math.round(x / 0.5) * 0.5;
        z = Math.round(z / 0.5) * 0.5;
      }
    }

    // If prop/wall/door placed over a foundation, lift cleanly onto foundation top!
    if (def.snapType !== 'floor' && def.snapType !== 'roof' && def.snapType !== 'bunker' && this.floorLevel === 0) {
      const f = this.structures.find(
        (s) =>
          (s.componentId === 'foundation' || s.componentId === 'wood_floor' || s.componentId === 'stone_floor') &&
          Math.abs(s.x - x) < 1.05 &&
          Math.abs(s.z - z) < 1.05 &&
          s.y < 0.5
      );
      if (f) {
        y = f.y + (COMPONENTS[f.componentId].height || 0.36);
      } else {
        y = 0;
      }
    }

    this.ghostPos.set(x, y, z);
    this.ghostGroup.position.set(x, y, z);
    this.ghostGroup.rotation.y = this.ghostRotation;
    this.ghostGroup.visible = true;

    // Validate placement
    const cost = this.mode === 'move' ? {} : computeBuildCost(activeCompId, activeMatId, 1);
    const missing = this.mode === 'move' ? {} : computeMissing(cost, this.resources);
    let valid = true;
    let reason = 'Ready to place';

    if (Math.abs(x) > BUILD_RADIUS || Math.abs(z) > BUILD_RADIUS) {
      valid = false;
      reason = 'Outside build perimeter';
    } else if (def.unlockLevel > this.baseLevel && this.mode === 'build') {
      valid = false;
      reason = `Requires Base Level ${def.unlockLevel}`;
    } else if (
      this.structures.length >= BASE_LEVELS[this.baseLevel - 1].maxStructures &&
      this.mode === 'build'
    ) {
      valid = false;
      reason = 'Max base structures reached';
    } else if (Object.keys(missing).length > 0 && this.mode === 'build') {
      valid = false;
      reason = 'Insufficient resources';
    } else if (this.checkOverlap(activeCompId, x, y, z, this.ghostRotation, this.movingStructureId)) {
      valid = false;
      reason = 'Overlaps existing structure';
    } else if (def.requiresFloorSupport && !this.hasSupportAt(x, y, z, this.movingStructureId)) {
      valid = false;
      reason = 'Needs supporting wall underneath';
    }

    this.ghostValid = valid;
    setGhostColor(this.ghostGroup, valid, this.bank);
    this.placementStatus = {
      valid,
      reason,
      cost,
      missing,
      snapped,
      x,
      y,
      z,
      rotation: this.ghostRotation,
    };
  }

  private checkOverlap(
    compId: ComponentId,
    x: number,
    y: number,
    z: number,
    rotation: number,
    ignoreId: string | null
  ): boolean {
    const def = COMPONENTS[compId];
    for (const s of this.structures) {
      if (s.id === ignoreId) continue;
      if (Math.abs(s.y - y) > 0.9) continue;
      const otherDef = COMPONENTS[s.componentId];
      // Allow props on foundations
      const isFoundationOther = otherDef.snapType === 'floor';
      const isFloorNew = def.snapType === 'floor';
      if ((isFoundationOther && !isFloorNew) || (!isFoundationOther && isFloorNew && def.snapType !== 'floor')) {
        continue;
      }
      if (def.snapType === 'edge' && otherDef.snapType === 'edge') {
        if (Math.hypot(s.x - x, s.z - z) < 0.75 && Math.abs(Math.sin(s.rotation - rotation)) < 0.5) {
          return true;
        }
        continue;
      }
      if (def.snapType === 'floor' && otherDef.snapType === 'floor') {
        if (Math.hypot(s.x - x, s.z - z) < 1.2) return true;
        continue;
      }
      if (def.snapType === 'roof' && otherDef.snapType === 'roof') {
        if (Math.hypot(s.x - x, s.z - z) < 1.2) return true;
        continue;
      }
      const minDist = (Math.min(def.width, def.depth) + Math.min(otherDef.width, otherDef.depth)) * 0.36;
      if (Math.hypot(s.x - x, s.z - z) < Math.max(0.55, minDist)) {
        return true;
      }
    }
    return false;
  }

  private hasSupportAt(x: number, y: number, z: number, ignoreId: string | null): boolean {
    if (y <= 0.4) return true;
    return this.structures.some((s) => {
      if (s.id === ignoreId) return false;
      const def = COMPONENTS[s.componentId];
      if (!def.providesSupport) return false;
      return s.y < y - 0.5 && Math.hypot(s.x - x, s.z - z) < 2.25;
    });
  }

  private confirmPlacement(): void {
    if (!this.placementStatus) return;
    if (!this.ghostValid) {
      this.sound.playInvalid();
      this.pushAlert(this.placementStatus.reason, 'warning');
      return;
    }

    const matId = this.resolveMaterial(this.componentId, this.material);
    const cost = computeBuildCost(this.componentId, matId, 1);
    this.spendResources(cost);

    const maxHp = computeMaxHp(this.componentId, matId, 1, this.baseLevel);
    const structure: PlacedStructure = {
      id: this.uid('str'),
      ownerId: this.ownerId,
      componentId: this.componentId,
      material: matId,
      x: this.ghostPos.x,
      y: this.ghostPos.y,
      z: this.ghostPos.z,
      rotation: this.ghostRotation,
      tier: 1,
      hp: maxHp,
      maxHp,
      isOpen: false,
      isOn: true,
      connectedToPower: false,
      supported: true,
      buildProgress: 0.08, // animated construction rise!
      createdAt: Date.now(),
    };

    this.structures.push(structure);
    this.spawnStructureMesh(structure);
    this.spawnBurst(structure.x, structure.y + 0.5, structure.z, MATERIALS[matId].color, 12);
    this.sound.playBuild(matId);
    this.recomputeSystems();
    this.rebuildCables();
    this.emitSnapshot(true);
  }

  private confirmMove(): void {
    if (!this.movingStructureId || !this.ghostValid) {
      this.sound.playInvalid();
      return;
    }
    const s = this.structures.find((item) => item.id === this.movingStructureId);
    if (!s) return;
    s.x = this.ghostPos.x;
    s.y = this.ghostPos.y;
    s.z = this.ghostPos.z;
    s.rotation = this.ghostRotation;

    const mesh = this.structureMeshes.get(s.id);
    if (mesh) {
      mesh.position.set(s.x, s.y, s.z);
      mesh.rotation.y = s.rotation;
    }
    const pl = this.dynamicLights.get(s.id);
    if (pl) {
      pl.position.set(s.x, s.y + Math.min(COMPONENTS[s.componentId].height, 3.1), s.z);
    }

    this.sound.playBuild(s.material);
    this.spawnBurst(s.x, s.y + 0.5, s.z, '#f59e0b', 8);
    this.movingStructureId = null;
    this.mode = 'explore';
    this.buildGrid.visible = false;
    this.boundaryRing.visible = false;
    if (this.ghostGroup) this.ghostGroup.visible = false;
    this.placementStatus = null;
    this.recomputeStructuralSupport();
    this.recomputeSystems();
    this.rebuildCables();
    this.emitSnapshot(true);
  }

  // === Structural Support Cascade ===
  private recomputeStructuralSupport(): void {
    let collapsed = true;
    while (collapsed) {
      collapsed = false;
      for (let i = this.structures.length - 1; i >= 0; i--) {
        const s = this.structures[i];
        const def = COMPONENTS[s.componentId];
        if (!def.requiresFloorSupport || s.y <= 0.4) {
          s.supported = true;
          continue;
        }
        const ok = this.hasSupportAt(s.x, s.y, s.z, s.id);
        s.supported = ok;
        if (!ok) {
          this.removeStructureRaw(s.id, true);
          this.pushAlert(`${def.name} collapsed due to lost structural support!`, 'danger');
          collapsed = true;
          break;
        }
      }
    }
  }

  private removeStructureRaw(id: string, spawnDebris: boolean): PlacedStructure | null {
    const idx = this.structures.findIndex((s) => s.id === id);
    if (idx === -1) return null;
    const [removed] = this.structures.splice(idx, 1);
    const mesh = this.structureMeshes.get(id);
    if (mesh) {
      if (spawnDebris) {
        this.spawnBurst(removed.x, removed.y + 0.8, removed.z, MATERIALS[removed.material].color, 18);
      }
      this.structureGroup.remove(mesh);
      this.structureMeshes.delete(id);
    }
    const pl = this.dynamicLights.get(id);
    if (pl) {
      this.scene.remove(pl);
      this.dynamicLights.delete(id);
    }
    if (this.selectedStructureId === id) {
      this.selectedStructureId = null;
      this.selectionRing.visible = false;
    }
    return removed;
  }

  // === Power, Water & Storage Calculations ===
  private recomputeSystems(): void {
    let storage = BASE_LEVELS[this.baseLevel - 1].storageBase;
    let produced = 0;
    let consumed = 0;
    let batteryCap = 0;
    let generatorsActive = 0;
    let solarOutput = 0;
    let waterCap = 60;
    let waterRate = 0;
    let purifierOn = false;

    const isDay = this.timeOfDay >= 6 && this.timeOfDay <= 19;
    const weatherSolarMult =
      this.weather === 'clear' ? 1.0 : this.weather === 'fog' ? 0.65 : this.weather === 'rain' ? 0.35 : 0.15;
    const rainWaterMult = this.weather === 'rain' ? 2.6 : this.weather === 'storm' ? 3.5 : 1.0;

    for (const s of this.structures) {
      const def = COMPONENTS[s.componentId];
      storage += def.storageBonus;
      batteryCap += def.batteryBonus;
      if (s.componentId === 'water_tank') waterCap += 90;
      if (def.isCollector) waterRate += def.waterDelta * rainWaterMult;
      if (def.isPurifier && s.isOn) purifierOn = true;

      if (def.isGenerator && s.isOn && this.power.fuelLevel > 0.2) {
        produced += def.powerDelta;
        generatorsActive++;
      } else if (def.isSolar) {
        const sunCurve = isDay ? Math.sin(((this.timeOfDay - 6) / 13) * Math.PI) : 0;
        const out = Math.round(def.powerDelta * Math.max(0, sunCurve) * weatherSolarMult);
        solarOutput += out;
        produced += out;
      } else if (def.powerDelta < 0 && s.isOn) {
        consumed += Math.abs(def.powerDelta);
      }
    }

    this.power.produced = produced;
    this.power.consumed = consumed;
    this.power.batteryCapacity = batteryCap;
    this.power.batteryCharge = Math.min(this.power.batteryCharge, batteryCap);
    this.power.generatorsActive = generatorsActive;
    this.power.solarOutput = solarOutput;
    this.power.gridOnline = produced >= consumed || this.power.batteryCharge > 0.5;

    this.water.tankCapacity = waterCap;
    this.water.collectionRate = Math.round(waterRate * 10) / 10;
    this.water.purificationActive = purifierOn && this.power.gridOnline;

    // Mark each structure connectedToPower
    const sources = this.structures.filter((s) => {
      const d = COMPONENTS[s.componentId];
      return d.isGenerator || d.isSolar || d.isBattery || d.isCable;
    });
    for (const s of this.structures) {
      const d = COMPONENTS[s.componentId];
      if (d.powerDelta >= 0 && !d.isCable) {
        s.connectedToPower = true;
      } else if (sources.length === 0) {
        s.connectedToPower = false;
      } else {
        s.connectedToPower = sources.some(
          (src) => src.id !== s.id && Math.hypot(src.x - s.x, src.z - s.z) < 18
        );
      }
    }

    // Clamp storage readout
    void storage;
  }

  private getStorageCapacity(): number {
    let cap = BASE_LEVELS[this.baseLevel - 1].storageBase;
    for (const s of this.structures) {
      cap += COMPONENTS[s.componentId].storageBonus;
    }
    return cap;
  }

  private rebuildCables(): void {
    while (this.cableGroup.children.length > 0) {
      const child = this.cableGroup.children.pop()!;
      if ((child as THREE.Line).geometry) (child as THREE.Line).geometry.dispose();
    }

    const sources = this.structures.filter((s) => {
      const d = COMPONENTS[s.componentId];
      return d.isGenerator || d.isSolar || d.isBattery || d.isCable;
    });
    const consumers = this.structures.filter((s) => COMPONENTS[s.componentId].powerDelta < 0);
    if (sources.length === 0) return;

    const lineMatOn = new THREE.LineBasicMaterial({
      color: this.power.gridOnline ? 0xf59e0b : 0xef4444,
      transparent: true,
      opacity: 0.65,
    });

    for (const c of consumers) {
      let nearest = sources[0];
      let bestDist = Infinity;
      for (const src of sources) {
        const dist = Math.hypot(src.x - c.x, src.z - c.z);
        if (dist < bestDist) {
          bestDist = dist;
          nearest = src;
        }
      }
      if (bestDist < 18) {
        const start = new THREE.Vector3(nearest.x, nearest.y + 1.0, nearest.z);
        const end = new THREE.Vector3(c.x, c.y + 1.0, c.z);
        const mid = start.clone().lerp(end, 0.5);
        mid.y = Math.max(0.25, mid.y - Math.min(0.65, bestDist * 0.06));
        const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
        const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(10));
        this.cableGroup.add(new THREE.Line(geo, lineMatOn));
      }
    }
  }

  // === Player Interactions & Public API ===
  public setMode(mode: InteractionMode): void {
    this.mode = mode;
    if (mode !== 'move') this.movingStructureId = null;
    const showGrid = mode === 'build' || mode === 'move';
    this.buildGrid.visible = showGrid;
    this.boundaryRing.visible = showGrid;
    if (mode === 'build') {
      this.selectStructure(null);
      this.rebuildGhost();
    } else if (mode !== 'move' && this.ghostGroup) {
      this.ghostGroup.visible = false;
      this.placementStatus = null;
    }
    this.sound.playClick();
    this.emitSnapshot(true);
  }

  public setCategory(cat: BuildCategory): void {
    this.category = cat;
    const first = Object.values(COMPONENTS).find((c) => c.category === cat);
    if (first) {
      this.componentId = first.id;
      if (!first.allowedMaterials.includes(this.material)) {
        this.material = first.defaultMaterial;
      }
    }
    if (this.mode === 'build') this.rebuildGhost();
    this.sound.playClick();
    this.emitSnapshot(true);
  }

  public selectComponent(compId: ComponentId): void {
    this.componentId = compId;
    const def = COMPONENTS[compId];
    this.category = def.category;
    if (!def.allowedMaterials.includes(this.material)) {
      this.material = def.defaultMaterial;
    }
    if (this.mode !== 'build') {
      this.setMode('build');
    } else {
      this.rebuildGhost();
      this.sound.playClick();
      this.emitSnapshot(true);
    }
  }

  public setMaterial(mat: MaterialId): void {
    if (MATERIALS[mat].unlockLevel > this.baseLevel) {
      this.pushAlert(`Upgrade to Base Level ${MATERIALS[mat].unlockLevel} to unlock ${MATERIALS[mat].name}.`, 'warning');
      this.sound.playInvalid();
      return;
    }
    this.material = mat;
    if (this.mode === 'build') this.rebuildGhost();
    this.sound.playClick();
    this.emitSnapshot(true);
  }

  public rotateGhost(step = Math.PI / 2): void {
    this.ghostRotation = (this.ghostRotation + step) % (Math.PI * 2);
    this.sound.playRotate();
    this.updateGhostPlacement();
    this.emitSnapshot(true);
  }

  public setFloorLevel(lvl: 0 | 1): void {
    this.floorLevel = lvl;
    this.updateGhostPlacement();
    this.sound.playClick();
    this.emitSnapshot(true);
  }

  public setGridSnap(v: boolean): void {
    this.gridSnap = v;
    if (v) this.freePlacement = false;
    this.updateGhostPlacement();
    this.sound.playClick();
    this.emitSnapshot(true);
  }

  public setFreePlacement(v: boolean): void {
    this.freePlacement = v;
    if (v) this.gridSnap = false;
    this.updateGhostPlacement();
    this.sound.playClick();
    this.emitSnapshot(true);
  }

  public cancelActiveTool(): void {
    this.movingStructureId = null;
    this.setMode('explore');
    this.selectStructure(null);
  }

  public selectStructure(id: string | null): void {
    this.selectedStructureId = id;
    if (!id) {
      this.selectionRing.visible = false;
      this.emitSnapshot(true);
      return;
    }
    const s = this.structures.find((x) => x.id === id);
    if (s) {
      const def = COMPONENTS[s.componentId];
      const rad = Math.max(def.width, def.depth) * 0.72;
      this.selectionRing.position.set(s.x, s.y + 0.05, s.z);
      this.selectionRing.scale.setScalar(rad);
      this.selectionRing.visible = true;
      this.sound.playClick();
    }
    this.emitSnapshot(true);
  }

  public startMoveStructure(id: string): void {
    const s = this.structures.find((x) => x.id === id);
    if (!s) return;
    this.movingStructureId = id;
    this.mode = 'move';
    this.ghostRotation = s.rotation;
    this.buildGrid.visible = true;
    this.boundaryRing.visible = true;
    this.selectStructure(null);
    this.rebuildGhost();
    this.sound.playClick();
    this.emitSnapshot(true);
  }

  public repairStructure(id: string): void {
    const s = this.structures.find((x) => x.id === id);
    if (!s) return;
    if (s.hp >= s.maxHp) {
      this.pushAlert(`${COMPONENTS[s.componentId].name} is already at full integrity.`, 'info');
      return;
    }
    const cost = computeRepairCost(s);
    if (!hasResources(cost, this.resources)) {
      this.sound.playInvalid();
      this.pushAlert('Not enough materials to repair this structure.', 'warning');
      return;
    }
    this.spendResources(cost);
    s.hp = s.maxHp;
    this.spawnBurst(s.x, s.y + 1, s.z, '#22c55e', 10);
    this.sound.playRepair();
    this.pushAlert(`Repaired ${COMPONENTS[s.componentId].name} to 100%.`, 'success');
    this.emitSnapshot(true);
  }

  public repairAllDamaged(): void {
    let repaired = 0;
    for (const s of this.structures) {
      if (s.hp < s.maxHp) {
        const cost = computeRepairCost(s);
        if (hasResources(cost, this.resources)) {
          this.spendResources(cost);
          s.hp = s.maxHp;
          repaired++;
        }
      }
    }
    if (repaired > 0) {
      this.sound.playRepair();
      this.pushAlert(`Repaired ${repaired} damaged structure${repaired > 1 ? 's' : ''}.`, 'success');
    } else {
      this.pushAlert('Nothing repaired (all healthy or missing resources).', 'info');
    }
    this.emitSnapshot(true);
  }

  public demolishStructure(id: string): void {
    const s = this.structures.find((x) => x.id === id);
    if (!s) return;
    const refund = computeRefund(s);
    this.addResources(refund);
    const name = COMPONENTS[s.componentId].name;
    this.removeStructureRaw(id, true);
    this.sound.playDemolish();
    this.recomputeStructuralSupport();
    this.recomputeSystems();
    this.rebuildCables();
    this.pushAlert(`Demolished ${name} (+55% resources refunded).`, 'info');
    this.emitSnapshot(true);
  }

  public upgradeStructure(id: string): void {
    const s = this.structures.find((x) => x.id === id);
    if (!s) return;
    const plan = getUpgradeCostForStructure(s);
    if (!plan) {
      this.pushAlert('Structure is already at maximum fortification.', 'info');
      return;
    }
    if (plan.nextMaterial && MATERIALS[plan.nextMaterial].unlockLevel > this.baseLevel) {
      this.sound.playInvalid();
      this.pushAlert(
        `Requires Base Level ${MATERIALS[plan.nextMaterial].unlockLevel} for ${MATERIALS[plan.nextMaterial].name}.`,
        'warning'
      );
      return;
    }
    if (!hasResources(plan.cost, this.resources)) {
      this.sound.playInvalid();
      this.pushAlert('Insufficient resources for upgrade.', 'warning');
      return;
    }
    this.spendResources(plan.cost);
    if (plan.nextMaterial) s.material = plan.nextMaterial;
    if (plan.nextTier) s.tier = plan.nextTier;
    s.maxHp = computeMaxHp(s.componentId, s.material, s.tier, this.baseLevel);
    s.hp = s.maxHp;

    // Replace 3D mesh with upgraded material look
    const oldMesh = this.structureMeshes.get(s.id);
    if (oldMesh) this.structureGroup.remove(oldMesh);
    this.spawnStructureMesh(s);
    this.spawnBurst(s.x, s.y + 1, s.z, '#f59e0b', 16);
    this.sound.playUpgrade();
    this.pushAlert(
      `Upgraded ${COMPONENTS[s.componentId].name} to ${MATERIALS[s.material].name} Tier ${s.tier}.`,
      'success'
    );
    this.emitSnapshot(true);
  }

  public interactWithStructure(id: string): void {
    const s = this.structures.find((x) => x.id === id);
    if (!s) return;
    const def = COMPONENTS[s.componentId];

    switch (def.interactAction) {
      case 'toggle_open':
        s.isOpen = !s.isOpen;
        this.sound.playDoor(s.isOpen);
        break;
      case 'toggle_power':
      case 'toggle_light':
        s.isOn = !s.isOn;
        this.sound.playClick();
        const pl = this.dynamicLights.get(s.id);
        if (pl) pl.visible = s.isOn;
        this.recomputeSystems();
        this.rebuildCables();
        break;
      case 'sleep':
        this.timeOfDay = 7.0;
        this.day += 1;
        this.vitals.health = Math.min(100, this.vitals.health + 45);
        this.sound.playUpgrade();
        this.pushAlert(`Rested until Day ${this.day}, 07:00. Health restored.`, 'success');
        break;
      case 'cook':
        if (this.resources.food >= 2) {
          this.resources.food -= 2;
          this.vitals.hunger = Math.min(100, this.vitals.hunger + 35);
          this.vitals.health = Math.min(100, this.vitals.health + 20);
          this.sound.playBuild('wood');
          this.pushAlert('Cooked hot meal (+35 Hunger, +20 HP).', 'success');
        } else {
          this.sound.playInvalid();
          this.pushAlert('Need 2 Food to cook a meal.', 'warning');
        }
        break;
      case 'heal':
        if (this.resources.water >= 2) {
          this.resources.water -= 2;
          this.vitals.health = 100;
          this.sound.playRepair();
          this.pushAlert('Medical treatment complete. Health 100%.', 'success');
        } else {
          this.sound.playInvalid();
          this.pushAlert('Need 2 Clean Water to use medical station.', 'warning');
        }
        break;
      case 'craft':
        if (this.resources.wood >= 5 && this.resources.stone >= 3) {
          this.resources.wood -= 5;
          this.resources.stone -= 3;
          this.addResources({ scrap: 6, iron: 4 });
          this.sound.playBuild('metal');
          this.pushAlert('Fabricated +6 Scrap & +4 Iron at workbench.', 'success');
        } else {
          this.sound.playInvalid();
          this.pushAlert('Need 5 Wood + 3 Stone to fabricate parts.', 'warning');
        }
        break;
      case 'purify':
        if (this.water.dirtyWater >= 4 && this.power.gridOnline) {
          this.water.dirtyWater -= 4;
          this.addResources({ water: 6 });
          this.sound.playRepair();
          this.pushAlert('Purified +6 clean Water.', 'success');
        } else {
          this.sound.playInvalid();
          this.pushAlert(this.power.gridOnline ? 'Need 4 collected rainwater.' : 'Purifier needs active power.', 'warning');
        }
        break;
      case 'refuel':
        if (this.power.fuelLevel < 95 && this.resources.fuel >= 5) {
          this.resources.fuel -= 5;
          this.power.fuelLevel = Math.min(100, this.power.fuelLevel + 40);
          s.isOn = true;
          this.sound.playRepair();
          this.pushAlert('Generator refueled (+40% fuel reserve).', 'success');
        } else {
          s.isOn = !s.isOn;
          this.sound.playClick();
          this.pushAlert(s.isOn ? 'Generator started.' : 'Generator shut down.', 'info');
        }
        this.recomputeSystems();
        this.rebuildCables();
        break;
      case 'scavenge_bonus':
        this.sound.playClick();
        this.pushAlert(`Storage organized (${this.getStorageCapacity()} capacity).`, 'info');
        break;
    }
    this.emitSnapshot(true);
  }

  public upgradeBaseLevel(): void {
    if (this.baseLevel >= 5) return;
    const next = BASE_LEVELS[this.baseLevel];
    if (!hasResources(next.cost, this.resources)) {
      this.sound.playInvalid();
      this.pushAlert(`Missing resources for Level ${next.level} upgrade.`, 'warning');
      return;
    }
    this.spendResources(next.cost);
    this.baseLevel = next.level;
    // Boost max HP of all placed structures
    for (const s of this.structures) {
      s.maxHp = computeMaxHp(s.componentId, s.material, s.tier, this.baseLevel);
      s.hp = s.maxHp;
    }
    this.sound.playUpgrade();
    this.spawnBurst(0, 2, 0, '#f59e0b', 28);
    this.pushAlert(`Base upgraded to Level ${next.level}: ${next.title}!`, 'success');
    this.emitSnapshot(true);
  }

  public harvestResourceNode(nodeId: string): void {
    const node = this.resourceNodes.find((n) => n.id === nodeId);
    if (!node || node.hp <= 0) return;
    node.hp -= 1;
    this.addResources(node.yield);
    this.spawnBurst(
      node.x,
      0.9,
      node.z,
      node.type === 'tree' ? '#7c5330' : node.type === 'rock' ? '#9aa3ad' : '#f59e0b',
      10
    );
    this.sound.playGather();

    const mesh = this.nodeMeshes.get(nodeId);
    if (node.hp <= 0) {
      node.respawnTimer = 45;
      if (mesh) mesh.visible = false;
      this.pushAlert(`Depleted ${node.type.replace('_', ' ')} (+resources gathered).`, 'success');
    } else if (mesh) {
      mesh.scale.setScalar(0.92 + Math.random() * 0.05);
      setTimeout(() => mesh.scale.setScalar(1), 120);
    }
    this.emitSnapshot(true);
  }

  public quickScavengeExpedition(): void {
    const loot: PartialCost = {
      wood: 18 + Math.floor(Math.random() * 14),
      stone: 14 + Math.floor(Math.random() * 12),
      iron: 6 + Math.floor(Math.random() * 8),
      scrap: 10 + Math.floor(Math.random() * 10),
      fuel: 5 + Math.floor(Math.random() * 6),
      electronics: 3 + Math.floor(Math.random() * 5),
      food: 4 + Math.floor(Math.random() * 5),
      water: 4 + Math.floor(Math.random() * 5),
    };
    this.addResources(loot);
    this.vitals.hunger = Math.max(10, this.vitals.hunger - 4);
    this.vitals.thirst = Math.max(10, this.vitals.thirst - 5);
    this.sound.playGather();
    this.spawnBurst(0, 1.2, 4, '#22d3ee', 12);
    this.pushAlert('Scavenge team returned with supplies!', 'success');
    this.emitSnapshot(true);
  }

  public refuelAllGenerators(): void {
    if (this.resources.fuel < 5) {
      this.sound.playInvalid();
      this.pushAlert('Need at least 5 Fuel.', 'warning');
      return;
    }
    this.resources.fuel -= 5;
    this.power.fuelLevel = Math.min(100, this.power.fuelLevel + 45);
    this.sound.playRepair();
    this.pushAlert('Added 5 Fuel to generator reserve (+45%).', 'success');
    this.recomputeSystems();
    this.rebuildCables();
    this.emitSnapshot(true);
  }

  public setWeather(w: WeatherType): void {
    this.weather = w;
    this.rainLines.visible = w === 'rain' || w === 'storm';
    this.sound.setRainIntensity(w === 'storm' ? 1.0 : w === 'rain' ? 0.55 : 0);
    if (w === 'storm') this.sound.playThunder();
    this.recomputeSystems();
    this.emitSnapshot(true);
  }

  public setTimeOfDay(t: number): void {
    this.timeOfDay = ((t % 24) + 24) % 24;
    this.recomputeSystems();
    this.emitSnapshot(true);
  }

  public setAutoCycle(v: boolean): void {
    this.autoCycle = v;
    this.emitSnapshot(true);
  }

  public setCycleSpeed(v: number): void {
    this.cycleSpeed = v;
    this.emitSnapshot(true);
  }

  public setAutoRaids(v: boolean): void {
    this.autoRaids = v;
    this.emitSnapshot(true);
  }

  public setMuted(m: boolean): void {
    this.sound.setMuted(m);
    this.emitSnapshot(true);
  }

  public setBaseIdentity(name: string, owner: string): void {
    this.baseName = name.trim() || 'Outpost Alpha';
    this.ownerId = owner.trim() || 'local-commander';
    this.structures.forEach((s) => (s.ownerId = this.ownerId));
    this.emitSnapshot(true);
  }

  public focusCameraPreset(preset: 'overview' | 'front' | 'top' | 'interior'): void {
    if (preset === 'overview') {
      this.camera.position.set(16, 14, 19);
      this.controls.target.set(0, 1.2, 0);
    } else if (preset === 'front') {
      this.camera.position.set(0, 6, 16);
      this.controls.target.set(0, 1.6, -1);
    } else if (preset === 'top') {
      this.camera.position.set(0, 32, 4);
      this.controls.target.set(0, 0, 0);
    } else {
      this.camera.position.set(2.5, 5.2, 5.2);
      this.controls.target.set(0, 1.2, -1.2);
    }
    this.controls.update();
    this.sound.playClick();
  }

  // === Enemy Waves & Combat ===
  public spawnRaidWave(): void {
    this.waveNumber += 1;
    this.waveActive = true;
    this.raidCountdown = 120;
    const count = Math.min(12, 3 + this.waveNumber * 2);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const dist = 29 + Math.random() * 7;
      const isBrute = i % 3 === 2 && this.waveNumber >= 2;
      const mesh = createEnemyModel(isBrute);
      const id = this.uid('enemy');
      mesh.userData.enemyId = id;
      const ex = Math.cos(angle) * dist;
      const ez = Math.sin(angle) * dist;
      mesh.position.set(ex, 0, ez);
      this.enemyGroup.add(mesh);

      this.enemies.push({
        id,
        x: ex,
        z: ez,
        hp: isBrute ? 140 + this.waveNumber * 25 : 65 + this.waveNumber * 12,
        maxHp: isBrute ? 140 + this.waveNumber * 25 : 65 + this.waveNumber * 12,
        speed: isBrute ? 2.1 : 3.2,
        damage: isBrute ? 22 : 11,
        attackCooldown: 0,
        isBrute,
        mesh,
        walkPhase: Math.random() * Math.PI * 2,
      });
    }
    this.sound.playInvalid();
    this.pushAlert(`Raid Wave ${this.waveNumber} incoming (${count} raiders)! Click raiders to defend.`, 'danger');
    this.emitSnapshot(true);
  }

  private playerAttackEnemy(enemy: EnemyRuntime): void {
    enemy.hp -= 38;
    this.sound.playTurretShot();
    this.spawnTracer(this.camera.position.x * 0.25, 2.2, this.camera.position.z * 0.25, enemy.x, 1.2, enemy.z, 0xf59e0b);
    this.spawnBurst(enemy.x, 1.1, enemy.z, '#ef4444', 8);
    if (enemy.hp <= 0) {
      this.killEnemy(enemy);
    }
    this.emitSnapshot(true);
  }

  private killEnemy(enemy: EnemyRuntime): void {
    const idx = this.enemies.findIndex((e) => e.id === enemy.id);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    this.enemyGroup.remove(enemy.mesh);
    this.enemiesKilled += 1;
    this.addResources({ scrap: enemy.isBrute ? 8 : 4, food: 1, electronics: enemy.isBrute ? 2 : 0 });
    this.spawnBurst(enemy.x, 1.0, enemy.z, '#ef4444', 14);
    if (this.enemies.length === 0 && this.waveActive) {
      this.waveActive = false;
      this.alarmTriggered = false;
      this.sound.playUpgrade();
      this.pushAlert(`Wave ${this.waveNumber} repelled! Bonus scrap looted.`, 'success');
    }
  }

  // === Resource Helpers ===
  private spendResources(cost: PartialCost): void {
    for (const [k, v] of Object.entries(cost) as [ResourceId, number][]) {
      this.resources[k] = Math.max(0, (this.resources[k] || 0) - v);
    }
  }

  private addResources(gain: PartialCost): void {
    const cap = this.getStorageCapacity();
    for (const [k, v] of Object.entries(gain) as [ResourceId, number][]) {
      this.resources[k] = Math.min(cap, Math.round(((this.resources[k] || 0) + v) * 10) / 10);
    }
  }

  private pushAlert(message: string, tone: AlertItem['tone']): void {
    this.alerts.unshift({ id: this.uid('al'), message, tone, timestamp: Date.now() });
    if (this.alerts.length > 5) this.alerts.length = 5;
  }

  private uid(prefix: string): string {
    return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36).slice(-4)}`;
  }

  // === Particles & Tracers ===
  private spawnBurst(x: number, y: number, z: number, colorHex: string, count: number): void {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.particleGeo, mat);
      m.position.set(x + (Math.random() - 0.5) * 0.6, y, z + (Math.random() - 0.5) * 0.6);
      const s = 0.55 + Math.random() * 1.1;
      m.scale.setScalar(s);
      this.fxGroup.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * 5.2,
        vy: 1.8 + Math.random() * 3.8,
        vz: (Math.random() - 0.5) * 5.2,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.4,
        gravity: 9.5,
      });
    }
  }

  private spawnTracer(x1: number, y1: number, z1: number, x2: number, y2: number, z2: number, color: number): void {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(x1, y1, z1),
      new THREE.Vector3(x2, y2, z2),
    ]);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.95 });
    const line = new THREE.Line(geo, mat);
    this.fxGroup.add(line);
    this.tracers.push({ line, life: 0.09 });
  }

  // === Save / Load / Export ===
  private buildSaveData(slotId: string): SaveSlotData {
    return {
      version: 1,
      slotId,
      baseName: this.baseName,
      ownerId: this.ownerId,
      savedAt: Date.now(),
      baseLevel: this.baseLevel,
      day: this.day,
      timeOfDay: this.timeOfDay,
      weather: this.weather,
      resources: { ...this.resources },
      vitals: { ...this.vitals },
      fuelLevel: this.power.fuelLevel,
      batteryCharge: this.power.batteryCharge,
      dirtyWater: this.water.dirtyWater,
      waveNumber: this.waveNumber,
      enemiesKilled: this.enemiesKilled,
      structures: this.structures.map((s) => ({ ...s })),
    };
  }

  public applySaveData(data: SaveSlotData): void {
    this.clearStructuresOnly();
    this.enemies.forEach((e) => this.enemyGroup.remove(e.mesh));
    this.enemies = [];
    this.waveActive = false;

    this.baseName = data.baseName || 'Outpost Alpha';
    this.ownerId = data.ownerId || 'local-commander';
    this.baseLevel = data.baseLevel || 1;
    this.day = data.day || 1;
    this.timeOfDay = data.timeOfDay ?? 10.5;
    this.setWeather(data.weather || 'clear');
    this.resources = { ...INITIAL_RESOURCES, ...data.resources };
    this.vitals = { ...this.vitals, ...data.vitals };
    this.power.fuelLevel = data.fuelLevel ?? 70;
    this.power.batteryCharge = data.batteryCharge ?? 60;
    this.water.dirtyWater = data.dirtyWater ?? 12;
    this.waveNumber = data.waveNumber || 0;
    this.enemiesKilled = data.enemiesKilled || 0;
    this.lastSavedAt = data.savedAt || Date.now();

    for (const s of data.structures || []) {
      const cloned: PlacedStructure = { ...s, buildProgress: 1 };
      this.structures.push(cloned);
      this.spawnStructureMesh(cloned);
    }

    this.recomputeSystems();
    this.rebuildCables();
    this.pushAlert(`Loaded "${this.baseName}" (${this.structures.length} structures).`, 'success');
    this.emitSnapshot(true);
  }

  public saveToSlot(slotId: string): void {
    const slots = this.listSaveSlots();
    const payload = this.buildSaveData(slotId);
    slots[slotId] = payload;
    try {
      localStorage.setItem(SAVE_KEY_SLOTS, JSON.stringify(slots));
      localStorage.setItem(SAVE_KEY_AUTO, JSON.stringify(payload));
      this.lastSavedAt = payload.savedAt;
      this.sound.playRepair();
      this.pushAlert(`Saved base to ${slotId}.`, 'success');
      this.emitSnapshot(true);
    } catch {
      this.pushAlert('Could not save to browser storage.', 'danger');
    }
  }

  public loadFromSlot(slotId: string): boolean {
    const slots = this.listSaveSlots();
    const data = slots[slotId];
    if (!data) return false;
    this.applySaveData(data);
    this.sound.playUpgrade();
    return true;
  }

  public listSaveSlots(): Record<string, SaveSlotData> {
    try {
      const raw = localStorage.getItem(SAVE_KEY_SLOTS);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  private tryLoadAutosave(): boolean {
    try {
      const raw = localStorage.getItem(SAVE_KEY_AUTO);
      if (!raw) return false;
      const data = JSON.parse(raw) as SaveSlotData;
      if (!data || !Array.isArray(data.structures)) return false;
      this.applySaveData(data);
      return true;
    } catch {
      return false;
    }
  }

  public exportBaseJson(): string {
    return JSON.stringify(this.buildSaveData('export'), null, 2);
  }

  public importBaseJson(raw: string): boolean {
    try {
      const data = JSON.parse(raw) as SaveSlotData;
      if (!Array.isArray(data.structures)) return false;
      this.applySaveData(data);
      return true;
    } catch {
      this.pushAlert('Invalid base JSON file.', 'danger');
      return false;
    }
  }

  public resetToStarterBase(): void {
    this.enemies.forEach((e) => this.enemyGroup.remove(e.mesh));
    this.enemies = [];
    this.waveActive = false;
    this.baseLevel = 1;
    this.resources = { ...INITIAL_RESOURCES };
    this.vitals = { health: 100, maxHealth: 100, hunger: 92, thirst: 88 };
    this.day = 1;
    this.timeOfDay = 10.5;
    this.setWeather('clear');
    this.buildStarterBase();
    this.recomputeSystems();
    this.rebuildCables();
    this.sound.playClick();
    this.pushAlert('Reset to starter Level 1 wooden shelter.', 'info');
    this.emitSnapshot(true);
  }

  public clearEntireBase(): void {
    this.clearStructuresOnly();
    this.recomputeSystems();
    this.rebuildCables();
    this.sound.playDemolish();
    this.pushAlert('Cleared build plot. Ready to build from scratch.', 'info');
    this.emitSnapshot(true);
  }

  // === Main Simulation Loop ===
  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastTime) / 1000);
    this.lastTime = now;
    this.elapsed += dt;

    this.updateCameraPan(dt);
    this.updateDayNightAndWeather(dt);
    this.updateResourcesAndPower(dt);
    this.updateStructuresAnimation(dt);
    this.updateEnemiesAndDefenses(dt);
    this.updateParticles(dt);

    if (this.controls.enableDamping) {
      this.controls.update();
    }
    this.renderer.render(this.scene, this.camera);

    // Autosave every 15s
    this.autosaveTimer += dt;
    if (this.autosaveTimer > 15) {
      this.autosaveTimer = 0;
      try {
        localStorage.setItem(SAVE_KEY_AUTO, JSON.stringify(this.buildSaveData('auto')));
        this.lastSavedAt = Date.now();
      } catch {
        // ignore quota issues
      }
    }

    if (now - this.lastSnapPush > 180) {
      this.emitSnapshot(false);
      this.lastSnapPush = now;
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateCameraPan(dt: number): void {
    const panSpeed = 16 * dt;
    let dx = 0;
    let dz = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dz += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (dx !== 0 || dz !== 0) {
      this.camera.getWorldDirection(_vec3);
      _vec3.y = 0;
      _vec3.normalize();
      _vec3b.crossVectors(_vec3, THREE.Object3D.DEFAULT_UP).normalize();
      const moveX = (_vec3.x * -dz + _vec3b.x * dx) * panSpeed;
      const moveZ = (_vec3.z * -dz + _vec3b.z * dx) * panSpeed;
      this.camera.position.x += moveX;
      this.camera.position.z += moveZ;
      this.controls.target.x = THREE.MathUtils.clamp(this.controls.target.x + moveX, -32, 32);
      this.controls.target.z = THREE.MathUtils.clamp(this.controls.target.z + moveZ, -32, 32);
    }
  }

  private updateDayNightAndWeather(dt: number): void {
    if (this.autoCycle) {
      this.timeOfDay += dt * 0.08 * this.cycleSpeed;
      if (this.timeOfDay >= 24) {
        this.timeOfDay -= 24;
        this.day += 1;
      }
    }

    const t = this.timeOfDay;
    const sunAngle = ((t - 6) / 12) * Math.PI;
    const isDay = t >= 5.5 && t <= 19.5;
    const elev = Math.max(0.12, Math.sin(sunAngle));

    if (isDay) {
      this.sunLight.position.set(Math.cos(sunAngle) * 34, 8 + elev * 28, 16);
      const duskFactor = Math.max(0, 1 - elev * 2.2);
      _color.copy(_sunColorDay).lerp(_sunColorSunset, duskFactor);
      this.sunLight.color.copy(_color);
      this.sunLight.intensity = this.weather === 'storm' ? 0.65 : this.weather === 'rain' ? 1.05 : 2.15 - duskFactor * 0.55;
      _color.copy(_skyDay).lerp(_skySunset, duskFactor * 0.85);
      if (this.weather === 'rain' || this.weather === 'storm') _color.lerp(_skyStorm, 0.7);
      this.hemiLight.intensity = this.weather === 'storm' ? 0.42 : 0.78;
    } else {
      this.sunLight.position.set(-20, 24, -18);
      this.sunLight.color.copy(_moonColor);
      this.sunLight.intensity = 0.55;
      _color.copy(_skyNight);
      this.hemiLight.intensity = 0.28;
    }

    // Lightning flash during storm
    if (this.weather === 'storm') {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = 9 + Math.random() * 14;
        this.sound.playThunder();
        this.sunLight.intensity = 4.2;
      }
    }

    (this.scene.background as THREE.Color).lerp(_color, Math.min(1, dt * 3));
    const fog = this.scene.fog as THREE.FogExp2;
    fog.color.copy(this.scene.background as THREE.Color);
    const targetDensity =
      this.weather === 'fog' ? 0.026 : this.weather === 'storm' ? 0.017 : this.weather === 'rain' ? 0.013 : 0.0085;
    fog.density = THREE.MathUtils.lerp(fog.density, targetDensity, dt * 2);

    // Animate rain streaks
    if (this.rainLines.visible) {
      const pos = this.rainLines.geometry.attributes.position as THREE.BufferAttribute;
      const arr = pos.array as Float32Array;
      const speed = this.weather === 'storm' ? 28 : 19;
      for (let i = 0; i < arr.length; i += 6) {
        arr[i + 1] -= speed * dt;
        arr[i + 4] -= speed * dt;
        if (arr[i + 1] < 0) {
          const resetY = 26 + Math.random() * 5;
          arr[i + 1] = resetY;
          arr[i + 4] = resetY - 1.25;
        }
      }
      pos.needsUpdate = true;
    }
  }

  private updateResourcesAndPower(dt: number): void {
    // Respawn depleted world nodes
    for (const node of this.resourceNodes) {
      if (node.hp <= 0 && node.respawnTimer > 0) {
        node.respawnTimer -= dt;
        if (node.respawnTimer <= 0) {
          node.hp = node.maxHp;
          const m = this.nodeMeshes.get(node.id);
          if (m) m.visible = true;
        }
      }
    }

    // Fuel consumption by running generators
    if (this.power.generatorsActive > 0 && this.power.fuelLevel > 0) {
      this.power.fuelLevel = Math.max(0, this.power.fuelLevel - dt * 0.22 * this.power.generatorsActive);
    }

    // Battery charging / discharging
    const net = this.power.produced - this.power.consumed;
    if (this.power.batteryCapacity > 0) {
      if (net > 0) {
        this.power.batteryCharge = Math.min(this.power.batteryCapacity, this.power.batteryCharge + net * dt * 0.25);
      } else if (net < 0) {
        this.power.batteryCharge = Math.max(0, this.power.batteryCharge + net * dt * 0.2);
      }
    }
    this.power.gridOnline = net >= 0 || this.power.batteryCharge > 0.5;

    // Rain water collection & purification
    if (this.water.collectionRate > 0) {
      this.water.dirtyWater = Math.min(this.water.tankCapacity, this.water.dirtyWater + this.water.collectionRate * dt * 0.08);
    }
    if (this.water.purificationActive && this.water.dirtyWater > 1) {
      const moved = Math.min(this.water.dirtyWater, dt * 0.14);
      this.water.dirtyWater -= moved;
      this.resources.water = Math.min(this.getStorageCapacity(), this.resources.water + moved);
    }

    // Slow realistic hunger/thirst drift
    this.vitals.hunger = Math.max(0, this.vitals.hunger - dt * 0.04);
    this.vitals.thirst = Math.max(0, this.vitals.thirst - dt * 0.055);

    // Optional auto-raids countdown
    if (this.autoRaids && !this.waveActive) {
      this.raidCountdown -= dt;
      if (this.raidCountdown <= 0) {
        this.spawnRaidWave();
      }
    }
  }

  private updateStructuresAnimation(dt: number): void {
    const camDetected = this.enemies.length > 0;
    this.alarmTriggered = false;

    for (const s of this.structures) {
      const mesh = this.structureMeshes.get(s.id);
      if (!mesh) continue;

      // Construction rise-in animation
      if (s.buildProgress < 1) {
        s.buildProgress = Math.min(1, s.buildProgress + dt * 2.4);
        const eased = 1 - Math.pow(1 - s.buildProgress, 3);
        mesh.scale.set(1, Math.max(0.05, eased), 1);
      }

      // Door / Gate / Garage animations
      const dp = mesh.userData.doorPivot as THREE.Object3D | undefined;
      if (dp) {
        const isHatch = s.componentId === 'underground_shelter';
        if (isHatch) {
          dp.rotation.x = THREE.MathUtils.lerp(dp.rotation.x, s.isOpen ? -1.45 : 0, dt * 6);
        } else {
          dp.rotation.y = THREE.MathUtils.lerp(dp.rotation.y, s.isOpen ? -1.45 : 0, dt * 7);
        }
      }
      const drp = mesh.userData.doorRightPivot as THREE.Object3D | undefined;
      if (drp) {
        drp.rotation.y = THREE.MathUtils.lerp(drp.rotation.y, s.isOpen ? 1.45 : 0, dt * 7);
      }
      const gdm = mesh.userData.garageDoorMesh as THREE.Object3D | undefined;
      if (gdm) {
        gdm.position.y = THREE.MathUtils.lerp(gdm.position.y, s.isOpen ? 1.78 : 0, dt * 5);
      }

      // Flame flicker
      const flame = mesh.userData.flameMesh as THREE.Object3D | undefined;
      if (flame) {
        flame.visible = s.isOn;
        if (s.isOn) {
          flame.scale.set(
            0.9 + Math.sin(this.elapsed * 11 + s.x) * 0.14,
            0.88 + Math.cos(this.elapsed * 14 + s.z) * 0.18,
            0.9 + Math.sin(this.elapsed * 9) * 0.12
          );
        }
      }
      const pl = this.dynamicLights.get(s.id);
      if (pl) {
        const poweredOk = s.componentId === 'barrel_fire' ? s.isOn : s.isOn && this.power.gridOnline;
        pl.visible = poweredOk;
        if (s.componentId === 'barrel_fire' && poweredOk) {
          pl.intensity = 4.2 + Math.sin(this.elapsed * 12 + s.x) * 0.8;
        }
      }

      // Banner wind wave
      const flag = mesh.userData.flagMesh as THREE.Mesh | undefined;
      if (flag) {
        flag.rotation.y = Math.sin(this.elapsed * 2.8 + s.x) * (this.weather === 'storm' ? 0.34 : 0.12);
      }

      // Security camera swivel
      const camHead = mesh.userData.cameraHead as THREE.Object3D | undefined;
      if (camHead && s.isOn && this.power.gridOnline) {
        camHead.rotation.y = Math.sin(this.elapsed * 1.1 + s.x) * 0.9;
        if (camDetected) this.alarmTriggered = true;
      }

      // Alarm beacon strobe
      const beacon = mesh.userData.alarmBeacon as THREE.Mesh | undefined;
      if (beacon) {
        const mat = beacon.material as THREE.MeshBasicMaterial;
        const active = s.isOn && this.power.gridOnline && this.enemies.length > 0;
        if (active) this.alarmTriggered = true;
        mat.color.setHex(active && Math.sin(this.elapsed * 16) > 0 ? 0xff2222 : active ? 0x550000 : 0x331111);
      }

      // Damage bar & visual darkening
      const barGrp = mesh.userData.hpBarGroup as THREE.Group | undefined;
      const barFill = mesh.userData.hpBarFill as THREE.Mesh | undefined;
      if (barGrp && barFill) {
        const ratio = Math.max(0, s.hp / s.maxHp);
        barGrp.visible = ratio < 0.99;
        if (barGrp.visible) {
          barGrp.lookAt(this.camera.position);
          barFill.scale.x = Math.max(0.02, ratio);
          barFill.position.x = -(1 - ratio) * 0.52;
          (barFill.material as THREE.MeshBasicMaterial).color.setHex(
            ratio > 0.6 ? 0x22c55e : ratio > 0.3 ? 0xf59e0b : 0xef4444
          );
        }
      }
      const mainMat = mesh.userData.mainMaterial as THREE.MeshStandardMaterial | undefined;
      if (mainMat && !mesh.userData.isGhost && mainMat.color) {
        const ratio = Math.max(0.45, 0.5 + 0.5 * (s.hp / s.maxHp));
        mainMat.color.setRGB(ratio, ratio, ratio);
      }
    }

    this.sound.tickAlarm(this.alarmTriggered);
  }

  private updateEnemiesAndDefenses(dt: number): void {
    // 1. Turrets auto-target nearest enemy
    for (const s of this.structures) {
      if (!COMPONENTS[s.componentId].isTurret || !s.isOn || !this.power.gridOnline) continue;
      const mesh = this.structureMeshes.get(s.id);
      const head = mesh?.userData.turretHead as THREE.Object3D | undefined;
      const flash = mesh?.userData.muzzleFlash as THREE.Mesh | undefined;
      if (flash && flash.visible) flash.visible = false;

      let target: EnemyRuntime | null = null;
      let bestDist = 18;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - s.x, e.z - s.z);
        if (d < bestDist) {
          bestDist = d;
          target = e;
        }
      }
      if (!target) continue;
      if (head) {
        const worldAngle = Math.atan2(target.x - s.x, target.z - s.z);
        head.rotation.y = worldAngle - s.rotation;
      }
      const cd = (this.turretCooldowns.get(s.id) || 0) - dt;
      if (cd <= 0) {
        this.turretCooldowns.set(s.id, this.baseLevel >= 5 ? 0.38 : 0.55);
        target.hp -= this.baseLevel >= 5 ? 28 : 20;
        if (flash) flash.visible = true;
        this.sound.playTurretShot();
        this.spawnTracer(s.x, s.y + 1.2, s.z, target.x, 1.1, target.z, 0x22d3ee);
        this.spawnBurst(target.x, 1.1, target.z, '#f59e0b', 4);
        if (target.hp <= 0) this.killEnemy(target);
      } else {
        this.turretCooldowns.set(s.id, cd);
      }
    }

    // 2. Enemy movement, spike traps & structure attacks
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.walkPhase += dt * (e.isBrute ? 6 : 9);
      const ll = e.mesh.userData.leftLeg as THREE.Object3D;
      const rl = e.mesh.userData.rightLeg as THREE.Object3D;
      const ra = e.mesh.userData.rightArm as THREE.Object3D;
      ll.rotation.x = Math.sin(e.walkPhase) * 0.5;
      rl.rotation.x = -Math.sin(e.walkPhase) * 0.5;

      // Update enemy HP bar
      const barGrp = e.mesh.userData.hpBarGroup as THREE.Group;
      const barFill = e.mesh.userData.hpBarFill as THREE.Mesh;
      if (barGrp && barFill) {
        barGrp.lookAt(this.camera.position);
        const r = Math.max(0.02, e.hp / e.maxHp);
        barFill.scale.x = r;
        barFill.position.x = -(1 - r) * 0.4;
      }

      // Check spike trap damage
      for (const s of this.structures) {
        if (!COMPONENTS[s.componentId].isTrap) continue;
        if (Math.hypot(e.x - s.x, e.z - s.z) < 1.35) {
          e.hp -= dt * 28;
          s.hp -= dt * 4;
          if (e.hp <= 0) {
            this.killEnemy(e);
            break;
          }
        }
      }
      if (e.hp <= 0) continue;

      // Find nearest target structure
      let target: PlacedStructure | null = null;
      let bestDist = Infinity;
      for (const s of this.structures) {
        const d = Math.hypot(s.x - e.x, s.z - e.z);
        if (d < bestDist) {
          bestDist = d;
          target = s;
        }
      }

      const tx = target ? target.x : 0;
      const tz = target ? target.z : 0;
      const dist = Math.hypot(tx - e.x, tz - e.z);
      e.mesh.rotation.y = Math.atan2(tx - e.x, tz - e.z);

      if (dist > 1.75) {
        e.x += ((tx - e.x) / dist) * e.speed * dt;
        e.z += ((tz - e.z) / dist) * e.speed * dt;
        e.mesh.position.set(e.x, 0, e.z);
        ra.rotation.x = 0;
      } else if (target) {
        ra.rotation.x = -Math.abs(Math.sin(this.elapsed * 9)) * 0.9;
        e.attackCooldown -= dt;
        if (e.attackCooldown <= 0) {
          e.attackCooldown = e.isBrute ? 1.15 : 0.95;
          const resist = MATERIALS[target.material].resistance;
          const dmg = Math.max(2, e.damage * (1 - resist));
          target.hp -= dmg;
          this.spawnBurst(target.x, target.y + 0.9, target.z, '#f59e0b', 5);
          if (target.hp <= 0) {
            this.removeStructureRaw(target.id, true);
            this.sound.playDemolish();
            this.recomputeStructuralSupport();
            this.recomputeSystems();
            this.rebuildCables();
          }
        }
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.fxGroup.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y = Math.max(0.06, p.mesh.position.y + p.vy * dt);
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

  private emitSnapshot(force: boolean): void {
    void force;
    const selected = this.selectedStructureId
      ? this.structures.find((s) => s.id === this.selectedStructureId) || null
      : null;

    this.onSnapshot({
      baseName: this.baseName,
      ownerId: this.ownerId,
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
      storageCapacity: this.getStorageCapacity(),
      structuresCount: this.structures.length,
      selectedStructure: selected ? { ...selected } : null,
      placementStatus: this.placementStatus ? { ...this.placementStatus } : null,
      power: { ...this.power },
      water: {
        ...this.water,
        purifiedWater: Math.floor(this.resources.water),
      },
      vitals: { ...this.vitals },
      timeOfDay: this.timeOfDay,
      day: this.day,
      weather: this.weather,
      autoCycle: this.autoCycle,
      cycleSpeed: this.cycleSpeed,
      mode: this.mode,
      category: this.category,
      componentId: this.componentId,
      material: this.material,
      floorLevel: this.floorLevel,
      gridSnap: this.gridSnap,
      freePlacement: this.freePlacement,
      waveActive: this.waveActive,
      waveNumber: this.waveNumber,
      enemiesAlive: this.enemies.length,
      raidCountdown: Math.max(0, Math.ceil(this.raidCountdown)),
      autoRaids: this.autoRaids,
      alarmTriggered: this.alarmTriggered,
      enemiesKilled: this.enemiesKilled,
      alerts: [...this.alerts],
      soundMuted: this.sound.isMuted(),
      lastSavedAt: this.lastSavedAt,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    const dom = this.renderer.domElement;
    window.removeEventListener('resize', this.handleResizeBound);
    window.removeEventListener('keydown', this.handleKeyDownBound);
    window.removeEventListener('keyup', this.handleKeyUpBound);
    dom.removeEventListener('pointermove', this.handlePointerMoveBound);
    dom.removeEventListener('pointerdown', this.handlePointerDownBound);
    dom.removeEventListener('pointerup', this.handlePointerUpBound);
    dom.removeEventListener('webglcontextlost', this.handleContextLostBound);

    this.sound.dispose();
    this.controls.dispose();
    this.bank.dispose();
    this.particleGeo.dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
