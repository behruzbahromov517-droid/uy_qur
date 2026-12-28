import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  CloudFog,
  CloudLightning,
  CloudRain,
  Download,
  Droplets,
  Fuel,
  Lock,
  Save,
  Sun,
  Trash2,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import {
  BASE_LEVELS,
  hasResources,
  RESOURCE_META,
  RESOURCE_ORDER,
} from '../game/catalog';
import { ResourceId, SaveSlotData, SnapshotState, WeatherType } from '../game/types';

export type ModalType = null | 'upgrade' | 'resources' | 'saves' | 'env' | 'help';

interface ModalsProps {
  active: ModalType;
  snap: SnapshotState;
  slots: Record<string, SaveSlotData>;
  onClose: () => void;
  onUpgradeBase: () => void;
  onScavenge: () => void;
  onRefuel: () => void;
  onSaveSlot: (slotId: string) => void;
  onLoadSlot: (slotId: string) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => void;
  onRenameBase: (name: string, owner: string) => void;
  onResetStarter: () => void;
  onClearBase: () => void;
  onSetWeather: (w: WeatherType) => void;
  onSetTime: (t: number) => void;
  onToggleAutoCycle: () => void;
  onSetCycleSpeed: (v: number) => void;
  onToggleAutoRaids: () => void;
}

export const Modals: React.FC<ModalsProps> = ({
  active,
  snap,
  slots,
  onClose,
  onUpgradeBase,
  onScavenge,
  onRefuel,
  onSaveSlot,
  onLoadSlot,
  onExportJson,
  onImportJson,
  onRenameBase,
  onResetStarter,
  onClearBase,
  onSetWeather,
  onSetTime,
  onToggleAutoCycle,
  onSetCycleSpeed,
  onToggleAutoRaids,
}) => {
  const [nameInput, setNameInput] = useState(snap.baseName);
  const [ownerInput, setOwnerInput] = useState(snap.ownerId);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (active === 'saves') {
      setNameInput(snap.baseName);
      setOwnerInput(snap.ownerId);
    }
  }, [active, snap.baseName, snap.ownerId]);

  if (!active) return null;

  const titles: Record<Exclude<ModalType, null>, string> = {
    upgrade: 'Base Upgrade Progression',
    resources: 'Resources, Power & Water Utilities',
    saves: 'Save, Load & Base Ownership',
    env: 'Environment & Simulation Controls',
    help: 'Shadow City Controls Guide',
  };

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-xl border border-white/15 bg-[#0e131a] p-5 shadow-2xl dock-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <h2
            className="text-lg font-semibold tracking-wide text-white"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {titles[active]}
          </h2>
          <button
            onClick={onClose}
            className="rounded p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* === UPGRADE MODAL === */}
        {active === 'upgrade' && (
          <div className="mt-4 flex flex-col gap-3">
            {BASE_LEVELS.map((lvl) => {
              const reached = snap.baseLevel >= lvl.level;
              const isNext = snap.baseLevel + 1 === lvl.level;
              const affordable = hasResources(lvl.cost, snap.resources);
              return (
                <div
                  key={lvl.level}
                  className={`rounded-lg border p-3.5 ${
                    reached
                      ? 'border-emerald-500/35 bg-emerald-950/20'
                      : isNext
                        ? 'border-amber-500/60 bg-amber-950/15'
                        : 'border-white/8 bg-white/3 opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-amber-400">
                          Level {lvl.level}
                        </span>
                        <span className="text-sm font-semibold text-white">
                          {lvl.title}
                        </span>
                        <span className="text-xs text-slate-400">· {lvl.subtitle}</span>
                      </div>
                      <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
                        {lvl.unlocks.map((u) => (
                          <li key={u}>· {u}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="shrink-0">
                      {reached ? (
                        <span className="flex items-center gap-1 text-xs font-medium text-emerald-400">
                          <CheckCircle2 className="h-4 w-4" />
                          Unlocked
                        </span>
                      ) : isNext ? (
                        <button
                          onClick={onUpgradeBase}
                          disabled={!affordable}
                          className="rounded-md bg-amber-500 px-3.5 py-1.5 text-xs font-semibold text-[#0b0e13] hover:bg-amber-400 disabled:opacity-40 cursor-pointer"
                        >
                          Upgrade
                        </button>
                      ) : (
                        <span className="flex items-center gap-1 text-xs text-slate-500">
                          <Lock className="h-3.5 w-3.5" />
                          Locked
                        </span>
                      )}
                    </div>
                  </div>
                  {Object.keys(lvl.cost).length > 0 && !reached && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-white/8 pt-2 text-[11px] font-mono tabular-nums">
                      <span className="text-slate-400">Required:</span>
                      {(Object.entries(lvl.cost) as [ResourceId, number][]).map(([rid, amt]) => {
                        const ok = snap.resources[rid] >= amt;
                        return (
                          <span key={rid} className={ok ? 'text-slate-200' : 'text-rose-400'}>
                            {RESOURCE_META[rid].name}: {snap.resources[rid]}/{amt}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* === RESOURCES & UTILITIES === */}
        {active === 'resources' && (
          <div className="mt-4 flex flex-col gap-5">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
                <span>Inventory (Storage Capacity per resource: {snap.storageCapacity})</span>
                <button
                  onClick={onScavenge}
                  className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-emerald-500 cursor-pointer"
                >
                  Send Scavenge Team
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {RESOURCE_ORDER.map((rid) => {
                  const meta = RESOURCE_META[rid];
                  const val = snap.resources[rid];
                  const pct = Math.min(100, Math.round((val / snap.storageCapacity) * 100));
                  return (
                    <div key={rid} className="rounded-lg border border-white/10 bg-white/4 p-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span style={{ color: meta.color }} className="font-medium">
                          {meta.name}
                        </span>
                        <span className="font-mono tabular-nums text-white">{val}</span>
                      </div>
                      <div className="mt-2 h-1 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full"
                          style={{ width: `${pct}%`, backgroundColor: meta.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3 border-t border-white/10 pt-4">
              {/* Power Grid */}
              <div className="rounded-lg border border-white/10 bg-white/4 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-amber-400">
                    <Zap className="h-4 w-4" />
                    Electricity Grid
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      snap.power.gridOnline ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {snap.power.gridOnline ? 'Online' : 'Overload / Offline'}
                  </span>
                </div>
                <div className="mt-3 space-y-1.5 text-xs font-mono tabular-nums text-slate-300">
                  <div className="flex justify-between">
                    <span>Output (Solar +{snap.power.solarOutput}kW)</span>
                    <span className="text-white">{snap.power.produced} kW</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Consumption</span>
                    <span className="text-white">{snap.power.consumed} kW</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Battery Bank</span>
                    <span className="text-sky-300">
                      {Math.round(snap.power.batteryCharge)} / {snap.power.batteryCapacity} kWh
                    </span>
                  </div>
                  <div className="flex justify-between items-center pt-1">
                    <span className="flex items-center gap-1">
                      <Fuel className="h-3.5 w-3.5 text-amber-400" />
                      Generator Fuel
                    </span>
                    <span className="text-amber-300">{Math.round(snap.power.fuelLevel)}%</span>
                  </div>
                </div>
                <button
                  onClick={onRefuel}
                  className="mt-3 w-full rounded bg-amber-500/20 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/35 cursor-pointer"
                >
                  Refuel Generators (+45% for 5 Fuel)
                </button>
              </div>

              {/* Water System */}
              <div className="rounded-lg border border-white/10 bg-white/4 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-sm font-semibold text-sky-400">
                    <Droplets className="h-4 w-4" />
                    Water System
                  </span>
                  <span className="text-xs text-slate-400">
                    {snap.water.purificationActive ? 'Purifier Running' : 'Passive'}
                  </span>
                </div>
                <div className="mt-3 space-y-1.5 text-xs font-mono tabular-nums text-slate-300">
                  <div className="flex justify-between">
                    <span>Rain Collection Rate</span>
                    <span className="text-white">{snap.water.collectionRate}/hr</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Raw Rainwater Stored</span>
                    <span className="text-sky-300">
                      {Math.floor(snap.water.dirtyWater)} / {snap.water.tankCapacity} L
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Purified Drinking Water</span>
                    <span className="text-emerald-300">{snap.water.purifiedWater} L</span>
                  </div>
                </div>
                <p className="mt-3 text-[11px] text-slate-400">
                  Rain & storms multiply collection speed up to 3.5x. Connect a Water Purifier to convert raw rainwater automatically.
                </p>
              </div>
            </div>
          </div>
        )}

        {/* === SAVE / LOAD === */}
        {active === 'saves' && (
          <div className="mt-4 flex flex-col gap-4">
            <div className="grid sm:grid-cols-2 gap-3 rounded-lg border border-white/10 bg-white/4 p-3">
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                <span>Base Name</span>
                <input
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="rounded border border-white/15 bg-[#0a0e14] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-500"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-slate-300">
                <span>Owner ID (Multiplayer-Ready)</span>
                <input
                  value={ownerInput}
                  onChange={(e) => setOwnerInput(e.target.value)}
                  className="rounded border border-white/15 bg-[#0a0e14] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-500"
                />
              </label>
              <button
                onClick={() => onRenameBase(nameInput, ownerInput)}
                className="sm:col-span-2 rounded bg-white/10 py-1.5 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
              >
                Update Base Identity
              </button>
            </div>

            <div className="space-y-2">
              {['Slot 1', 'Slot 2', 'Slot 3'].map((slotId) => {
                const s = slots[slotId];
                return (
                  <div
                    key={slotId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/4 px-3 py-2.5"
                  >
                    <div>
                      <div className="text-xs font-semibold text-white">{slotId}</div>
                      <div className="text-[11px] text-slate-400 font-mono">
                        {s
                          ? `${s.baseName} · Lv.${s.baseLevel} · ${s.structures.length} parts · Day ${s.day}`
                          : 'Empty slot'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onSaveSlot(slotId)}
                        className="flex items-center gap-1 rounded bg-amber-500 px-2.5 py-1 text-xs font-semibold text-[#0b0e13] hover:bg-amber-400 cursor-pointer"
                      >
                        <Save className="h-3 w-3" />
                        Save
                      </button>
                      <button
                        onClick={() => onLoadSlot(slotId)}
                        disabled={!s}
                        className="rounded bg-white/10 px-2.5 py-1 text-xs text-white hover:bg-white/20 disabled:opacity-35 cursor-pointer"
                      >
                        Load
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              <div className="flex items-center gap-2">
                <button
                  onClick={onExportJson}
                  className="flex items-center gap-1.5 rounded bg-white/10 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/20 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export JSON
                </button>
                <button
                  onClick={() => fileRef.current?.click()}
                  className="flex items-center gap-1.5 rounded bg-white/10 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/20 cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Import JSON
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const reader = new FileReader();
                    reader.onload = () => onImportJson(String(reader.result || ''));
                    reader.readAsText(f);
                    e.target.value = '';
                  }}
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={onResetStarter}
                  className="rounded bg-sky-600/25 px-3 py-1.5 text-xs text-sky-300 hover:bg-sky-600/40 cursor-pointer"
                >
                  Reset Starter
                </button>
                <button
                  onClick={onClearBase}
                  className="flex items-center gap-1 rounded bg-rose-600/25 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-600 hover:text-white cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear All
                </button>
              </div>
            </div>
          </div>
        )}

        {/* === ENVIRONMENT === */}
        {active === 'env' && (
          <div className="mt-4 flex flex-col gap-4">
            <div>
              <div className="flex items-center justify-between text-xs text-slate-300 mb-2">
                <span>Time of Day</span>
                <span className="font-mono tabular-nums text-amber-400">
                  Day {snap.day} · {String(Math.floor(snap.timeOfDay)).padStart(2, '0')}:
                  {String(Math.floor((snap.timeOfDay % 1) * 60)).padStart(2, '0')}
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                step={0.1}
                value={snap.timeOfDay}
                onChange={(e) => onSetTime(parseFloat(e.target.value))}
                className="sc-range w-full"
              />
              <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                <button
                  onClick={onToggleAutoCycle}
                  className={`rounded px-3 py-1 font-medium cursor-pointer ${
                    snap.autoCycle ? 'bg-amber-500 text-[#0b0e13]' : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {snap.autoCycle ? 'Auto Cycle: On' : 'Auto Cycle: Off'}
                </button>
                <div className="flex items-center gap-1.5">
                  <span className="text-slate-400">Speed:</span>
                  {[1, 4, 12].map((sp) => (
                    <button
                      key={sp}
                      onClick={() => onSetCycleSpeed(sp)}
                      className={`rounded px-2 py-1 font-mono cursor-pointer ${
                        snap.cycleSpeed === sp
                          ? 'bg-white/20 text-white'
                          : 'bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {sp}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 pt-4">
              <div className="text-xs text-slate-300 mb-2">Weather</div>
              <div className="grid grid-cols-4 gap-2">
                {(
                  [
                    { id: 'clear', label: 'Clear', icon: <Sun className="h-4 w-4" /> },
                    { id: 'fog', label: 'Fog', icon: <CloudFog className="h-4 w-4" /> },
                    { id: 'rain', label: 'Rain', icon: <CloudRain className="h-4 w-4" /> },
                    { id: 'storm', label: 'Storm', icon: <CloudLightning className="h-4 w-4" /> },
                  ] as { id: WeatherType; label: string; icon: React.ReactNode }[]
                ).map((w) => (
                  <button
                    key={w.id}
                    onClick={() => onSetWeather(w.id)}
                    className={`flex flex-col items-center gap-1.5 rounded-lg border py-2.5 text-xs font-medium cursor-pointer ${
                      snap.weather === w.id
                        ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                        : 'border-white/10 bg-white/4 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {w.icon}
                    <span>{w.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/10 pt-4 text-xs">
              <div>
                <div className="font-medium text-white">Automatic Raider Attacks</div>
                <div className="text-slate-400">
                  Periodically spawn enemy waves to test base defenses.
                </div>
              </div>
              <button
                onClick={onToggleAutoRaids}
                className={`rounded px-3 py-1.5 font-medium cursor-pointer ${
                  snap.autoRaids ? 'bg-rose-600 text-white' : 'bg-white/10 text-slate-300'
                }`}
              >
                {snap.autoRaids ? `On (${snap.raidCountdown}s)` : 'Off'}
              </button>
            </div>
          </div>
        )}

        {/* === HELP === */}
        {active === 'help' && (
          <div className="mt-4 space-y-3 text-xs text-slate-300">
            <div className="grid sm:grid-cols-2 gap-2.5">
              {[
                ['Left Drag / Right Drag', 'Orbit & pan camera'],
                ['Scroll Wheel', 'Zoom in & out'],
                ['W A S D / Arrows', 'Pan across Shadow City'],
                ['B', 'Toggle Build mode'],
                ['R', 'Rotate ghost preview 90°'],
                ['G / F', 'Toggle Grid Snap / Free Place'],
                ['1 / 2', 'Ground floor / Upper floor level'],
                ['X / Delete', 'Demolish selected structure'],
                ['Esc', 'Cancel active tool'],
                ['Click Nodes / Raiders', 'Gather resources / Fire defense shot'],
              ].map(([k, d]) => (
                <div
                  key={k}
                  className="flex items-center justify-between gap-2 rounded border border-white/8 bg-white/4 px-3 py-2"
                >
                  <span className="font-mono text-amber-300">{k}</span>
                  <span className="text-slate-400 text-right">{d}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
