export type MaterialId =
  | 'wood'
  | 'stone'
  | 'metal'
  | 'concrete'
  | 'glass'
  | 'steel'
  | 'reinforced';

export type BuildCategory =
  | 'foundations'
  | 'walls'
  | 'doors_windows'
  | 'roofs'
  | 'defense'
  | 'furniture'
  | 'storage'
  | 'electricity'
  | 'utilities'
  | 'decorations';

export type ResourceId =
  | 'wood'
  | 'stone'
  | 'iron'
  | 'scrap'
  | 'fuel'
  | 'electronics'
  | 'food'
  | 'water';

export type ResourceMap = Record<ResourceId, number>;

export type PartialCost = Partial<ResourceMap>;

export type ComponentId =
  // Foundations
  | 'foundation'
  | 'wood_floor'
  | 'stone_floor'
  | 'balcony'
  | 'underground_shelter'
  // Walls
  | 'wall'
  | 'fence'
  | 'defensive_wall'
  | 'watchtower'
  // Doors & Windows
  | 'door'
  | 'reinforced_door'
  | 'window'
  | 'gate'
  | 'garage_door'
  // Roofs & Vertical
  | 'ceiling'
  | 'roof'
  | 'stairs'
  | 'ladder'
  // Defense
  | 'turret'
  | 'spike_trap'
  | 'security_camera'
  | 'alarm_system'
  | 'perimeter_light'
  // Furniture
  | 'bed'
  | 'crafting_table'
  | 'cooking_station'
  | 'medical_station'
  | 'table_chairs'
  // Storage
  | 'storage_box'
  | 'weapon_rack'
  | 'refrigerator'
  // Electricity
  | 'generator'
  | 'solar_panel'
  | 'battery'
  | 'cable_node'
  | 'floodlight'
  // Utilities
  | 'water_collector'
  | 'water_tank'
  | 'water_purifier'
  // Decorations
  | 'barrel_fire'
  | 'sandbag_decor'
  | 'supply_crate_decor'
  | 'banner_flag';

export type SnapType = 'floor' | 'edge' | 'roof' | 'prop' | 'tall' | 'trap' | 'bunker';

export type InteractionMode = 'explore' | 'build' | 'move' | 'repair' | 'demolish';

export type WeatherType = 'clear' | 'rain' | 'storm' | 'fog';

export interface MaterialDef {
  id: MaterialId;
  name: string;
  color: string;
  accentColor: string;
  roughness: number;
  metalness: number;
  durabilityMult: number;
  resistance: number; // 0..0.75 damage reduction
  costMult: number;
  unlockLevel: number;
  upgradeTo?: MaterialId;
  resourceKey: ResourceId;
  secondaryResource?: ResourceId;
  description: string;
}

export interface ComponentDef {
  id: ComponentId;
  name: string;
  category: BuildCategory;
  snapType: SnapType;
  width: number;
  height: number;
  depth: number;
  baseHp: number;
  cost: PartialCost;
  defaultMaterial: MaterialId;
  allowedMaterials: MaterialId[];
  allowMaterialSwitch: boolean;
  unlockLevel: number;
  powerDelta: number; // positive produces, negative consumes
  waterDelta: number; // positive collects/purifies
  storageBonus: number;
  batteryBonus: number;
  requiresFloorSupport: boolean;
  providesSupport: boolean;
  isDoor?: boolean;
  isTurret?: boolean;
  isLight?: boolean;
  isTrap?: boolean;
  isCamera?: boolean;
  isAlarm?: boolean;
  isGenerator?: boolean;
  isSolar?: boolean;
  isBattery?: boolean;
  isCable?: boolean;
  isPurifier?: boolean;
  isCollector?: boolean;
  interactLabel?: string;
  interactAction?:
    | 'toggle_open'
    | 'toggle_power'
    | 'sleep'
    | 'cook'
    | 'heal'
    | 'craft'
    | 'purify'
    | 'refuel'
    | 'scavenge_bonus'
    | 'toggle_light';
  description: string;
}

export interface BaseLevelDef {
  level: number;
  title: string;
  subtitle: string;
  cost: PartialCost;
  unlocks: string[];
  defenseBonus: number;
  storageBase: number;
  maxStructures: number;
}

export interface PlacedStructure {
  id: string;
  ownerId: string; // multiplayer-ready ownership
  componentId: ComponentId;
  material: MaterialId;
  x: number;
  y: number;
  z: number;
  rotation: number; // radians
  tier: number; // 1..3 reinforcement level
  hp: number;
  maxHp: number;
  isOpen: boolean;
  isOn: boolean;
  connectedToPower: boolean;
  supported: boolean;
  buildProgress: number; // 0..1 animation
  createdAt: number;
}

export interface ResourceNodeState {
  id: string;
  type: 'tree' | 'rock' | 'wreck' | 'fuel_drum' | 'crate';
  x: number;
  z: number;
  hp: number;
  maxHp: number;
  yield: PartialCost;
  respawnTimer: number;
}

export interface PowerSummary {
  produced: number;
  consumed: number;
  batteryCharge: number; // 0..batteryCapacity
  batteryCapacity: number;
  fuelLevel: number; // 0..100
  gridOnline: boolean;
  generatorsActive: number;
  solarOutput: number;
}

export interface WaterSummary {
  collectionRate: number;
  purificationActive: boolean;
  tankCapacity: number;
  dirtyWater: number;
  purifiedWater: number;
}

export interface PlayerVitals {
  health: number;
  maxHealth: number;
  hunger: number;
  thirst: number;
}

export interface AlertItem {
  id: string;
  message: string;
  tone: 'info' | 'warning' | 'danger' | 'success';
  timestamp: number;
}

export interface PlacementStatus {
  valid: boolean;
  reason: string;
  cost: PartialCost;
  missing: PartialCost;
  snapped: boolean;
  x: number;
  y: number;
  z: number;
  rotation: number;
}

export interface SnapshotState {
  baseName: string;
  ownerId: string;
  baseLevel: number;
  resources: ResourceMap;
  storageCapacity: number;
  structuresCount: number;
  selectedStructure: PlacedStructure | null;
  placementStatus: PlacementStatus | null;
  power: PowerSummary;
  water: WaterSummary;
  vitals: PlayerVitals;
  timeOfDay: number; // 0..24
  day: number;
  weather: WeatherType;
  autoCycle: boolean;
  cycleSpeed: number;
  mode: InteractionMode;
  category: BuildCategory;
  componentId: ComponentId;
  material: MaterialId;
  floorLevel: 0 | 1;
  gridSnap: boolean;
  freePlacement: boolean;
  waveActive: boolean;
  waveNumber: number;
  enemiesAlive: number;
  raidCountdown: number;
  autoRaids: boolean;
  alarmTriggered: boolean;
  enemiesKilled: number;
  alerts: AlertItem[];
  soundMuted: boolean;
  lastSavedAt: number | null;
}

export interface SaveSlotData {
  version: number;
  slotId: string;
  baseName: string;
  ownerId: string;
  savedAt: number;
  baseLevel: number;
  day: number;
  timeOfDay: number;
  weather: WeatherType;
  resources: ResourceMap;
  vitals: PlayerVitals;
  fuelLevel: number;
  batteryCharge: number;
  dirtyWater: number;
  waveNumber: number;
  enemiesKilled: number;
  structures: PlacedStructure[];
}
