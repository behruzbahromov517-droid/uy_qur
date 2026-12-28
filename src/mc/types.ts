export type BlockId =
  // Terrain & Basic Materials
  | 'grass'
  | 'dirt'
  | 'sand'
  | 'oak_log'
  | 'wood_plank'
  | 'cobblestone'
  | 'stone_brick'
  | 'metal_block'
  | 'concrete'
  | 'glass'
  | 'steel_block'
  | 'reinforced'
  // Doors, Windows, Structure
  | 'door'
  | 'iron_door'
  | 'fence'
  | 'roof'
  | 'stairs'
  | 'ladder'
  // Defense
  | 'turret'
  | 'spikes'
  | 'alarm'
  | 'security_cam'
  // Interior & Furniture
  | 'bed'
  | 'chest'
  | 'workbench'
  | 'furnace'
  | 'med_station'
  | 'fridge'
  | 'table'
  // Power & Utilities
  | 'torch'
  | 'lamp'
  | 'generator'
  | 'solar_panel'
  | 'battery'
  | 'water_tank'
  | 'water_purifier'
  // Decor
  | 'campfire'
  | 'leaves'
  | 'bookshelf'
  | 'banner';

export type BlockCategory =
  | 'basic'
  | 'building'
  | 'defense'
  | 'interior'
  | 'power'
  | 'decor';

export type ResourceId = 'wood' | 'stone' | 'iron' | 'scrap' | 'fuel' | 'electronics' | 'food' | 'water';

export type ResourceMap = Record<ResourceId, number>;

export type ToolMode = 'build' | 'break' | 'interact';

export type WeatherMode = 'clear' | 'rain' | 'storm';

export type CameraMode = 'orbit' | 'first_person';

export interface BlockDef {
  id: BlockId;
  name: string; // Uzbek short name
  desc: string; // Uzbek simple explanation
  category: BlockCategory;
  hp: number;
  unlockLevel: number;
  color: string; // swatch / particle color
  topColor?: string;
  cost: Partial<ResourceMap>;
  transparent?: boolean;
  emissive?: boolean;
  powerDelta?: number; // + produces, - consumes
  storageBonus?: number;
  shape: 'cube' | 'door' | 'fence' | 'torch' | 'turret' | 'spikes' | 'solar' | 'bed' | 'chest' | 'stairs' | 'roof' | 'lamp' | 'ladder' | 'campfire' | 'tank' | 'table' | 'banner' | 'alarm' | 'cam' | 'gen';
  interactable?: boolean;
  interactLabel?: string;
  isSolid?: boolean;
}

export interface VoxelBlock {
  x: number;
  y: number;
  z: number;
  id: BlockId;
  hp: number;
  maxHp: number;
  isOpen?: boolean;
  isOn?: boolean;
  rotY?: number; // 0, 1, 2, 3 (multiples of 90 deg)
}

export interface BaseLevelInfo {
  level: number;
  title: string;
  desc: string;
  cost: Partial<ResourceMap>;
  unlocks: string;
}

export interface ToastMsg {
  id: number;
  text: string;
  tone: 'info' | 'ok' | 'warn' | 'bad';
}

export interface McSnapshot {
  baseLevel: number;
  resources: ResourceMap;
  storageCap: number;
  powerProduced: number;
  powerConsumed: number;
  fuelLevel: number;
  waterStored: number;
  gridOnline: boolean;
  hearts: number; // 0..100
  hunger: number; // 0..100
  thirst: number; // 0..100
  day: number;
  timeOfDay: number; // 0..24
  weather: WeatherMode;
  cameraMode: CameraMode;
  toolMode: ToolMode;
  hotbar: BlockId[];
  activeSlot: number; // 0..8
  selectedBlock: BlockId;
  blockCount: number;
  waveActive: boolean;
  waveNumber: number;
  zombiesAlive: number;
  zombiesKilled: number;
  muted: boolean;
  pointerLocked: boolean;
  hoverTarget: {
    x: number;
    y: number;
    z: number;
    blockId: BlockId | null;
    hp: number;
    maxHp: number;
    canPlace: boolean;
    reason: string;
  } | null;
  toast: ToastMsg | null;
  lastSavedAt: number | null;
  playerX: number;
  playerZ: number;
  worldHalf: number;
}

export interface McSaveData {
  version: number;
  savedAt: number;
  baseLevel: number;
  day: number;
  timeOfDay: number;
  weather: WeatherMode;
  resources: ResourceMap;
  hearts: number;
  hunger: number;
  thirst: number;
  fuelLevel: number;
  waterStored: number;
  waveNumber: number;
  zombiesKilled: number;
  hotbar: BlockId[];
  blocks: VoxelBlock[];
}
