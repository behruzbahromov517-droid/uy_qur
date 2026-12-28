import React from 'react';
import {
  CloudFog,
  CloudLightning,
  CloudRain,
  Database,
  Droplets,
  HelpCircle,
  Save,
  ShieldAlert,
  Sun,
  Moon,
  TrendingUp,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { BASE_LEVELS, RESOURCE_META, RESOURCE_ORDER } from '../game/catalog';
import { SnapshotState } from '../game/types';

interface TopBarProps {
  snap: SnapshotState;
  onOpenModal: (m: 'upgrade' | 'resources' | 'saves' | 'env' | 'help') => void;
  onTriggerRaid: () => void;
  onToggleMute: () => void;
}

function formatClock(t: number): string {
  const h = Math.floor(t) % 24;
  const m = Math.floor((t - Math.floor(t)) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const TopBar: React.FC<TopBarProps> = ({
  snap,
  onOpenModal,
  onTriggerRaid,
  onToggleMute,
}) => {
  const isNight = snap.timeOfDay < 5.5 || snap.timeOfDay > 19.5;
  const lvlInfo = BASE_LEVELS[snap.baseLevel - 1];

  return (
    <header className="pointer-events-auto fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-4 border-b border-white/10 bg-[#0c1016]/95 px-4 py-2">
      {/* Brand + Base Level */}
      <div className="flex items-center gap-4 shrink-0">
        <span
          className="text-base font-bold tracking-wider text-white whitespace-nowrap"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          SHADOW CITY
        </span>
        <span className="h-4 w-px bg-white/15" aria-hidden="true" />
        <button
          onClick={() => onOpenModal('upgrade')}
          title={`Base Level ${snap.baseLevel}: ${lvlInfo.title} — Click to upgrade`}
          className="flex items-center gap-1.5 text-xs font-medium text-amber-400 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <TrendingUp className="h-3.5 w-3.5" />
          <span className="font-mono tabular-nums">Lv.{snap.baseLevel}</span>
          <span className="hidden lg:inline text-slate-300">{lvlInfo.title}</span>
        </button>
      </div>

      {/* Resource Readout Strip (clickable -> full Resources & Utilities panel) */}
      <button
        onClick={() => onOpenModal('resources')}
        title="Open inventory, power grid & water utilities"
        className="hidden md:flex items-center gap-3 overflow-x-auto text-xs text-slate-200 hover:text-white transition-colors cursor-pointer whitespace-nowrap"
      >
        {RESOURCE_ORDER.map((rid) => {
          const meta = RESOURCE_META[rid];
          return (
            <span key={rid} className="flex items-center gap-1 shrink-0">
              <span
                className="text-[10px] font-semibold tracking-tight"
                style={{ color: meta.color }}
              >
                {meta.short}
              </span>
              <span className="font-mono tabular-nums text-slate-100">
                {snap.resources[rid]}
              </span>
            </span>
          );
        })}
        <span className="h-3.5 w-px bg-white/15 shrink-0" aria-hidden="true" />
        <span
          className={`flex items-center gap-1 font-mono tabular-nums shrink-0 ${
            snap.power.gridOnline ? 'text-amber-400' : 'text-rose-400'
          }`}
        >
          <Zap className="h-3.5 w-3.5" />
          {snap.power.produced}/{snap.power.consumed}kW
        </span>
        <span className="flex items-center gap-1 font-mono tabular-nums text-sky-400 shrink-0">
          <Droplets className="h-3.5 w-3.5" />
          {Math.floor(snap.water.dirtyWater)}
        </span>
      </button>

      {/* Right actions: Time/Weather, Resources (mobile), Raid, Save, Sound, Help */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={() => onOpenModal('env')}
          title="Environment: Day/Night & Weather"
          className="flex items-center gap-1.5 rounded px-2 py-1 text-xs font-mono tabular-nums text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {snap.weather === 'storm' ? (
            <CloudLightning className="h-3.5 w-3.5 text-amber-300" />
          ) : snap.weather === 'rain' ? (
            <CloudRain className="h-3.5 w-3.5 text-sky-300" />
          ) : snap.weather === 'fog' ? (
            <CloudFog className="h-3.5 w-3.5 text-slate-400" />
          ) : isNight ? (
            <Moon className="h-3.5 w-3.5 text-sky-300" />
          ) : (
            <Sun className="h-3.5 w-3.5 text-amber-400" />
          )}
          <span>D{snap.day}</span>
          <span>{formatClock(snap.timeOfDay)}</span>
        </button>

        <button
          onClick={() => onOpenModal('resources')}
          title="Resources & Utilities"
          className="md:hidden rounded p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          <Database className="h-4 w-4" />
        </button>

        <button
          onClick={onTriggerRaid}
          title={snap.waveActive ? `Wave ${snap.waveNumber} active (${snap.enemiesAlive} left)` : 'Launch Enemy Raid Wave'}
          className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            snap.waveActive
              ? 'bg-rose-600 text-white hover:bg-rose-500'
              : 'bg-white/10 text-rose-300 hover:bg-rose-600/80 hover:text-white'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>{snap.waveActive ? `Raid (${snap.enemiesAlive})` : 'Raid'}</span>
        </button>

        <button
          onClick={() => onOpenModal('saves')}
          title="Save / Load Base"
          className="rounded p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          <Save className="h-4 w-4" />
        </button>

        <button
          onClick={onToggleMute}
          title={snap.soundMuted ? 'Unmute Audio' : 'Mute Audio'}
          className="rounded p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          {snap.soundMuted ? <VolumeX className="h-4 w-4 text-slate-500" /> : <Volume2 className="h-4 w-4" />}
        </button>

        <button
          onClick={() => onOpenModal('help')}
          title="Controls & Guide"
          className="rounded p-1.5 text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
        >
          <HelpCircle className="h-4 w-4" />
        </button>
      </div>
    </header>
  );
};
