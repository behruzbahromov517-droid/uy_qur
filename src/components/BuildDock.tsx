import React from 'react';
import {
  Box,
  ChevronDown,
  ChevronUp,
  Compass,
  DoorOpen,
  Grid3x3,
  Hammer,
  Layers,
  Lock,
  Move,
  Package,
  RotateCw,
  Shield,
  Sofa,
  Sparkles,
  Trash2,
  Triangle,
  Wrench,
  Zap,
  Droplets,
  Square,
  BrickWall,
  Navigation,
  Search,
} from 'lucide-react';
import {
  CATEGORY_LIST,
  COMPONENTS,
  computeBuildCost,
  getComponentsByCategory,
  hasResources,
  MATERIAL_ORDER,
  MATERIALS,
  RESOURCE_META,
} from '../game/catalog';
import {
  BuildCategory,
  ComponentId,
  InteractionMode,
  MaterialId,
  ResourceId,
  SnapshotState,
} from '../game/types';

interface BuildDockProps {
  snap: SnapshotState;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSetMode: (m: InteractionMode) => void;
  onSetCategory: (c: BuildCategory) => void;
  onSelectComponent: (id: ComponentId) => void;
  onSetMaterial: (m: MaterialId) => void;
  onRotate: () => void;
  onSetFloor: (lvl: 0 | 1) => void;
  onToggleGridSnap: () => void;
  onToggleFree: () => void;
  onRepairAll: () => void;
  onScavenge: () => void;
  onCameraPreset: (p: 'overview' | 'front' | 'top' | 'interior') => void;
}

const CAT_ICONS: Record<BuildCategory, React.ReactNode> = {
  foundations: <Square className="h-3.5 w-3.5" />,
  walls: <BrickWall className="h-3.5 w-3.5" />,
  doors_windows: <DoorOpen className="h-3.5 w-3.5" />,
  roofs: <Triangle className="h-3.5 w-3.5" />,
  defense: <Shield className="h-3.5 w-3.5" />,
  furniture: <Sofa className="h-3.5 w-3.5" />,
  storage: <Package className="h-3.5 w-3.5" />,
  electricity: <Zap className="h-3.5 w-3.5" />,
  utilities: <Droplets className="h-3.5 w-3.5" />,
  decorations: <Sparkles className="h-3.5 w-3.5" />,
};

export const BuildDock: React.FC<BuildDockProps> = ({
  snap,
  collapsed,
  onToggleCollapse,
  onSetMode,
  onSetCategory,
  onSelectComponent,
  onSetMaterial,
  onRotate,
  onSetFloor,
  onToggleGridSnap,
  onToggleFree,
  onRepairAll,
  onScavenge,
  onCameraPreset,
}) => {
  const items = getComponentsByCategory(snap.category);
  const activeDef = COMPONENTS[snap.componentId];

  return (
    <div
      className={`pointer-events-none fixed bottom-3 left-1/2 z-20 flex w-[min(1180px,96vw)] -translate-x-1/2 flex-col items-center transition-transform duration-200 ${
        collapsed ? 'translate-y-[calc(100%-34px)]' : 'translate-y-0'
      }`}
    >
      {/* Live placement cost / validity readout directly above dock when building */}
      {!collapsed && snap.placementStatus && (snap.mode === 'build' || snap.mode === 'move') && (
        <div
          className={`pointer-events-auto mb-2 flex flex-wrap items-center gap-3 rounded-lg border px-3 py-1.5 text-xs ${
            snap.placementStatus.valid
              ? 'border-emerald-500/40 bg-[#0c1412]/95 text-emerald-300'
              : 'border-rose-500/45 bg-[#180d10]/95 text-rose-300'
          }`}
        >
          <span className="font-semibold">{activeDef.name}</span>
          <span className="text-white/25">·</span>
          <span>{snap.placementStatus.reason}</span>
          {snap.mode === 'build' && Object.keys(snap.placementStatus.cost).length > 0 && (
            <>
              <span className="text-white/25">·</span>
              <span className="flex items-center gap-2 font-mono tabular-nums">
                {(Object.entries(snap.placementStatus.cost) as [ResourceId, number][]).map(
                  ([rid, amt]) => {
                    const missing = snap.placementStatus!.missing[rid] || 0;
                    return (
                      <span
                        key={rid}
                        className={missing > 0 ? 'text-rose-400 font-semibold' : 'text-slate-200'}
                      >
                        {RESOURCE_META[rid].short} {amt}
                        {missing > 0 ? ` (-${missing})` : ''}
                      </span>
                    );
                  }
                )}
              </span>
            </>
          )}
        </div>
      )}

      {/* Collapse / Expand toggle tab */}
      <button
        onClick={onToggleCollapse}
        className="pointer-events-auto flex items-center gap-1.5 rounded-t-lg border border-b-0 border-white/12 bg-[#0c1016]/95 px-3.5 py-1 text-[11px] font-medium text-slate-300 hover:text-white transition-colors cursor-pointer"
      >
        {collapsed ? (
          <>
            <ChevronUp className="h-3.5 w-3.5 text-amber-400" />
            <span>Show Controls</span>
          </>
        ) : (
          <>
            <ChevronDown className="h-3.5 w-3.5 text-amber-400" />
            <span>Hide Controls</span>
          </>
        )}
      </button>

      {/* Main Dock Body */}
      <div className="pointer-events-auto w-full rounded-xl border border-white/12 bg-[#0c1016]/95 p-2.5 shadow-2xl">
        {/* Top Row: Tool Modes + Quick Camera/Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/10">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'explore', label: 'Explore', icon: <Compass className="h-3.5 w-3.5" /> },
                { id: 'build', label: 'Build', icon: <Hammer className="h-3.5 w-3.5" /> },
                { id: 'move', label: 'Move', icon: <Move className="h-3.5 w-3.5" /> },
                { id: 'repair', label: 'Repair', icon: <Wrench className="h-3.5 w-3.5" /> },
                { id: 'demolish', label: 'Remove', icon: <Trash2 className="h-3.5 w-3.5" /> },
              ] as { id: InteractionMode; label: string; icon: React.ReactNode }[]
            ).map((tool) => {
              const active = snap.mode === tool.id;
              return (
                <button
                  key={tool.id}
                  onClick={() => onSetMode(tool.id)}
                  className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? tool.id === 'demolish'
                        ? 'bg-rose-600 text-white'
                        : 'bg-amber-500 text-[#0b0e13]'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {tool.icon}
                  <span>{tool.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            {snap.mode === 'build' || snap.mode === 'move' ? (
              <>
                <button
                  onClick={() => onSetFloor(snap.floorLevel === 0 ? 1 : 0)}
                  title="Switch Floor Level (1 / 2)"
                  className="flex items-center gap-1 rounded bg-white/8 px-2 py-1 text-[11px] font-mono text-slate-200 hover:bg-white/15 cursor-pointer whitespace-nowrap"
                >
                  <Layers className="h-3 w-3 text-amber-400" />
                  {snap.floorLevel === 0 ? 'Ground' : 'Upper'}
                </button>
                <button
                  onClick={onRotate}
                  title="Rotate 90° (R)"
                  className="flex items-center gap-1 rounded bg-white/8 px-2 py-1 text-[11px] text-slate-200 hover:bg-white/15 cursor-pointer whitespace-nowrap"
                >
                  <RotateCw className="h-3 w-3 text-amber-400" />
                  <span>Rotate</span>
                </button>
                <button
                  onClick={onToggleGridSnap}
                  title="Toggle Grid Snapping (G)"
                  className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] cursor-pointer whitespace-nowrap ${
                    snap.gridSnap ? 'bg-amber-500/20 text-amber-300' : 'bg-white/8 text-slate-400'
                  }`}
                >
                  <Grid3x3 className="h-3 w-3" />
                  <span>Snap</span>
                </button>
                <button
                  onClick={onToggleFree}
                  title="Free Placement Mode (F)"
                  className={`flex items-center gap-1 rounded px-2 py-1 text-[11px] cursor-pointer whitespace-nowrap ${
                    snap.freePlacement ? 'bg-sky-500/20 text-sky-300' : 'bg-white/8 text-slate-400'
                  }`}
                >
                  <Navigation className="h-3 w-3" />
                  <span>Free</span>
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={onScavenge}
                  className="flex items-center gap-1 rounded bg-white/10 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-600/30 cursor-pointer whitespace-nowrap"
                >
                  <Search className="h-3.5 w-3.5" />
                  <span>Scavenge</span>
                </button>
                <button
                  onClick={onRepairAll}
                  className="flex items-center gap-1 rounded bg-white/10 px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-sky-600/30 cursor-pointer whitespace-nowrap"
                >
                  <Wrench className="h-3.5 w-3.5" />
                  <span>Repair All</span>
                </button>
                <div className="hidden sm:flex items-center gap-1 border-l border-white/10 pl-2">
                  {(['overview', 'front', 'top', 'interior'] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => onCameraPreset(p)}
                      className="rounded px-2 py-1 text-[11px] capitalize text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Build Mode: Categories + Component Cards + Material Bar */}
        {snap.mode === 'build' ? (
          <div className="pt-2 flex flex-col gap-2">
            {/* 10 Category Tabs */}
            <div className="dock-scroll flex items-center gap-1 overflow-x-auto pb-1">
              {CATEGORY_LIST.map((cat) => {
                const active = snap.category === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => onSetCategory(cat.id)}
                    className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white/16 text-amber-300'
                        : 'text-slate-400 hover:bg-white/8 hover:text-slate-200'
                    }`}
                  >
                    {CAT_ICONS[cat.id]}
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Component Cards + Material Selector */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
              <div className="dock-scroll flex flex-1 items-center gap-1.5 overflow-x-auto pb-1">
                {items.map((item) => {
                  const locked = item.unlockLevel > snap.baseLevel;
                  const matForCost =
                    item.allowedMaterials.includes(snap.material) &&
                    MATERIALS[snap.material].unlockLevel <= snap.baseLevel
                      ? snap.material
                      : item.defaultMaterial;
                  const cost = computeBuildCost(item.id, matForCost, 1);
                  const affordable = hasResources(cost, snap.resources);
                  const active = snap.componentId === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => onSelectComponent(item.id)}
                      title={item.description}
                      className={`relative flex min-w-[126px] flex-col items-start rounded-lg border px-2.5 py-2 text-left transition-colors shrink-0 cursor-pointer ${
                        active
                          ? 'border-amber-500 bg-amber-500/15'
                          : locked
                            ? 'border-white/5 bg-white/3 opacity-55 hover:opacity-75'
                            : 'border-white/10 bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span className="truncate text-xs font-medium text-white">
                          {item.name}
                        </span>
                        {locked ? (
                          <Lock className="h-3 w-3 text-slate-400 shrink-0" />
                        ) : (
                          <Box className="h-3 w-3 text-amber-400/70 shrink-0" />
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-[10px] font-mono tabular-nums">
                        {locked ? (
                          <span className="text-slate-400">Lv.{item.unlockLevel} req</span>
                        ) : (
                          (Object.entries(cost) as [ResourceId, number][])
                            .slice(0, 3)
                            .map(([rid, amt]) => (
                              <span
                                key={rid}
                                className={
                                  affordable ? 'text-slate-300' : 'text-rose-400'
                                }
                              >
                                {RESOURCE_META[rid].short}:{amt}
                              </span>
                            ))
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Material Switcher */}
              {activeDef.allowMaterialSwitch && (
                <div className="flex items-center gap-1 border-t md:border-t-0 md:border-l border-white/10 pt-1.5 md:pt-0 md:pl-2 shrink-0 overflow-x-auto">
                  {MATERIAL_ORDER.filter((m) => activeDef.allowedMaterials.includes(m)).map(
                    (matId) => {
                      const m = MATERIALS[matId];
                      const locked = m.unlockLevel > snap.baseLevel;
                      const active = snap.material === matId;
                      return (
                        <button
                          key={matId}
                          onClick={() => onSetMaterial(matId)}
                          title={`${m.name} — ${m.durabilityMult}x HP, ${Math.round(
                            m.resistance * 100
                          )}% Resist${locked ? ` (Requires Base Lv.${m.unlockLevel})` : ''}`}
                          className={`flex flex-col items-center rounded border px-1.5 py-1 transition-colors cursor-pointer shrink-0 ${
                            active
                              ? 'border-amber-400 bg-white/15'
                              : locked
                                ? 'border-white/5 opacity-40'
                                : 'border-white/10 hover:bg-white/10'
                          }`}
                        >
                          <span
                            className="h-3.5 w-6 rounded-sm border border-black/40"
                            style={{ backgroundColor: m.color }}
                          />
                          <span className="mt-0.5 text-[9px] text-slate-300">
                            {m.name.slice(0, 5)}
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Compact vitals & quick summary strip when not in build mode */
          <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-300">
            <div className="flex items-center gap-4">
              <span className="font-mono tabular-nums">
                HP <strong className="text-emerald-400">{Math.round(snap.vitals.health)}</strong>
              </span>
              <span className="font-mono tabular-nums">
                Hunger <strong className="text-amber-300">{Math.round(snap.vitals.hunger)}</strong>
              </span>
              <span className="font-mono tabular-nums">
                Thirst <strong className="text-sky-300">{Math.round(snap.vitals.thirst)}</strong>
              </span>
              <span className="text-white/20">·</span>
              <span className="font-mono tabular-nums text-slate-400">
                Structures {snap.structuresCount}
              </span>
              <span className="font-mono tabular-nums text-slate-400">
                Raiders KO {snap.enemiesKilled}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">
              {snap.mode === 'explore' && 'Click nodes to gather · Click structures to interact · B to build'}
              {snap.mode === 'move' && 'Click a structure to relocate it · R to rotate · Esc to cancel'}
              {snap.mode === 'repair' && 'Click any damaged structure to repair it'}
              {snap.mode === 'demolish' && 'Click any structure to remove (+55% refund)'}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
