import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  CloudRain,
  Compass,
  Download,
  Eye,
  Gamepad2,
  Grid,
  Hand,
  Hammer,
  Heart,
  HelpCircle,
  Home,
  Lock,
  Moon,
  Pickaxe,
  RotateCcw,
  RotateCw,
  Save,
  Search,
  ShieldAlert,
  Smartphone,
  Sun,
  TrendingUp,
  Volume2,
  VolumeX,
  X,
  Zap,
  CheckCircle2,
  Beef,
} from 'lucide-react';
import {
  BASE_UPGRADES,
  BLOCKS,
  canAffordCost,
  CATEGORY_TABS,
  getBlocksByCat,
  RESOURCE_INFO,
} from './mc/blocks';
import { BlockIcon } from './mc/BlockIcon';
import { ShadowCityMcEngine } from './mc/engine';
import { BlockCategory, McSnapshot, ResourceId } from './mc/types';

type OpenModal = null | 'inventory' | 'upgrade' | 'help';

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<ShadowCityMcEngine | null>(null);
  const [snap, setSnap] = useState<McSnapshot | null>(null);
  const [modal, setModal] = useState<OpenModal>(null);
  const [cat, setCat] = useState<BlockCategory>('basic');
  const [isTouch, setIsTouch] = useState(false);
  const [showTouchPad, setShowTouchPad] = useState(false);

  useEffect(() => {
    const checkTouch = () => {
      const coarse =
        window.matchMedia?.('(pointer: coarse)').matches ||
        'ontouchstart' in window ||
        navigator.maxTouchPoints > 0;
      setIsTouch(coarse);
      setShowTouchPad(coarse);
    };
    checkTouch();
  }, []);

  const handleRotateScreen = async () => {
    // Rotate camera 90° immediately for instant feedback on any device
    engineRef.current?.rotateCameraBy(Math.PI / 2);
    // On mobile browsers that support Orientation Lock, toggle portrait <-> landscape
    try {
      const orientation = screen.orientation as ScreenOrientation & {
        lock?: (type: string) => Promise<void>;
        unlock?: () => void;
      };
      if (orientation && typeof orientation.lock === 'function') {
        const isPortrait = window.innerHeight >= window.innerWidth;
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen().catch(() => {});
        }
        await orientation.lock(isPortrait ? 'landscape' : 'portrait').catch(() => {});
      }
    } catch {
      // Orientation lock unsupported (e.g. iOS Safari or desktop) — camera already rotated cleanly
    }
  };

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new ShadowCityMcEngine(el, setSnap);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // E key toggles Minecraft inventory menu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyE') {
        setModal((m) => (m === 'inventory' ? null : 'inventory'));
      } else if (e.code === 'Escape') {
        setModal(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const isNight = snap ? snap.timeOfDay < 5.5 || snap.timeOfDay > 19.5 : false;
  const activeHearts = snap ? Math.ceil((snap.hearts / 100) * 5) : 5;
  const activeFood = snap ? Math.ceil((snap.hunger / 100) * 5) : 5;
  const selectedDef = snap ? BLOCKS[snap.selectedBlock] : null;
  const hoverDef = snap?.hoverTarget?.blockId ? BLOCKS[snap.hoverTarget.blockId] : null;

  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-[#7ec8f8] select-none touch-none">
      {/* 3D Minecraft Voxel Canvas */}
      <div
        ref={mountRef}
        onClick={() => {
          if (!isTouch && snap?.cameraMode === 'first_person' && !snap.pointerLocked && !modal) {
            engineRef.current?.requestPointerLock();
          }
        }}
        className="absolute inset-0 h-full w-full touch-none"
      />

      {/* Crisp center crosshair in 1st-person mode */}
      {snap?.cameraMode === 'first_person' && !modal && (
        <div className="pointer-events-none fixed inset-0 z-10 flex items-center justify-center">
          <div className="relative h-6 w-6">
            <div className="absolute left-1/2 top-0 h-full w-[2px] -translate-x-1/2 bg-white/90 shadow" />
            <div className="absolute top-1/2 left-0 w-full h-[2px] -translate-y-1/2 bg-white/90 shadow" />
          </div>
        </div>
      )}

      {/* === TOP COMPACT BAR (Simple Uzbek Controls, Phone Portrait & Landscape Safe) === */}
      {snap && (
        <header className="pointer-events-auto fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-1.5 border-b-2 border-black/35 bg-[#1b1f24]/92 px-2.5 sm:px-3 pt-[max(0.375rem,env(safe-area-inset-top))] pb-1.5 pl-[max(0.625rem,env(safe-area-inset-left))] pr-[max(0.625rem,env(safe-area-inset-right))] text-white">
          {/* Left: Title + Level */}
          <div className="flex items-center gap-2 shrink-0">
            <span
              className="text-xs sm:text-base font-bold tracking-wider text-amber-400"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              SHADOW CITY
            </span>
            <button
              onClick={() => setModal('upgrade')}
              className="flex items-center gap-1 rounded bg-amber-500/20 border border-amber-400/50 px-2 py-0.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/35 cursor-pointer whitespace-nowrap"
            >
              <TrendingUp className="h-3.5 w-3.5" />
              Daraja {snap.baseLevel}
            </button>
          </div>

          {/* Center: Clear Uzbek Resource Counters */}
          <div className="hidden lg:flex items-center gap-3 text-xs font-mono tabular-nums">
            {(['wood', 'stone', 'iron', 'scrap', 'electronics', 'food', 'water'] as ResourceId[]).map((r) => (
              <span key={r} className="flex items-center gap-1 whitespace-nowrap">
                <span className="h-2.5 w-2.5 rounded-sm border border-black/40" style={{ backgroundColor: RESOURCE_INFO[r].color }} />
                <span className="text-slate-300 font-sans">{RESOURCE_INFO[r].name}:</span>
                <span className="text-white font-semibold">{snap.resources[r]}</span>
              </span>
            ))}
            <span className="h-3.5 w-px bg-white/20" />
            <span className={`flex items-center gap-1 ${snap.gridOnline ? 'text-amber-300' : 'text-rose-400'}`}>
              <Zap className="h-3.5 w-3.5" />
              {snap.powerProduced}/{snap.powerConsumed}kW
            </span>
          </div>

          {/* Right: Simple Uzbek Action Buttons */}
          <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 overflow-x-auto no-scrollbar">
            <button
              onClick={() => engineRef.current?.scavengeResources()}
              title="Tezkor resurs qidirish"
              className="flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer whitespace-nowrap"
            >
              <Search className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Qidirish</span>
            </button>

            <button
              onClick={() => engineRef.current?.spawnRaid()}
              className={`flex items-center gap-1 rounded px-2.5 py-1 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                snap.waveActive ? 'bg-rose-600 text-white' : 'bg-rose-600/85 text-white hover:bg-rose-500'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>{snap.waveActive ? `Zombi: ${snap.zombiesAlive}` : 'Hujum!'}</span>
            </button>

            <button
              onClick={() => engineRef.current?.setCameraMode(snap.cameraMode === 'orbit' ? 'first_person' : 'orbit')}
              title="1-chi shaxs / Tashqi kamera (V)"
              className="flex items-center gap-1 rounded bg-sky-600/85 px-2 py-1 text-xs font-medium text-white hover:bg-sky-500 cursor-pointer whitespace-nowrap"
            >
              <Eye className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{snap.cameraMode === 'orbit' ? '1-shaxs' : 'Tashqi'}</span>
            </button>

            <button
              onClick={handleRotateScreen}
              title="Ekranni / kamerani aylantirish"
              className="rounded bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              <Smartphone className="h-4 w-4" />
            </button>

            <button
              onClick={() => setShowTouchPad((v) => !v)}
              title="Telefon tugmalari"
              className={`rounded p-1.5 cursor-pointer ${
                showTouchPad ? 'bg-amber-500 text-[#111]' : 'bg-white/10 text-slate-200 hover:bg-white/20'
              }`}
            >
              <Gamepad2 className="h-4 w-4" />
            </button>

            <button
              onClick={() =>
                engineRef.current?.setWeather(snap.weather === 'clear' ? 'rain' : 'clear')
              }
              title="Ob-havo"
              className="rounded bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              {snap.weather === 'clear' ? (
                isNight ? <Moon className="h-4 w-4 text-sky-300" /> : <Sun className="h-4 w-4 text-amber-300" />
              ) : (
                <CloudRain className="h-4 w-4 text-sky-300" />
              )}
            </button>

            <button
              onClick={() => engineRef.current?.saveNow()}
              title="Saqlash"
              className="rounded bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              <Save className="h-4 w-4" />
            </button>

            <a
              href="/shadow-city-open-world-source.zip"
              download="shadow-city-open-world-source.zip"
              title="O‘yinning to‘liq kodini ZIP qilib yuklab olish"
              className="flex items-center gap-1 rounded bg-indigo-600 px-2 py-1 text-xs font-bold text-white hover:bg-indigo-500 cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>ZIP</span>
            </a>

            <button
              onClick={() => engineRef.current?.toggleMute()}
              title="Ovoz"
              className="hidden sm:flex rounded bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              {snap.muted ? <VolumeX className="h-4 w-4 text-slate-500" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              onClick={() => setModal('help')}
              title="Boshqaruv yordami"
              className="rounded bg-white/10 p-1.5 text-slate-200 hover:bg-white/20 cursor-pointer"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          </div>
        </header>
      )}

      {/* === COMPACT OPEN-WORLD COORDINATES + HOME WARP === */}
      {snap && !modal && (
        <div className="pointer-events-auto fixed top-[max(2.9rem,calc(env(safe-area-inset-top)+2.7rem))] left-[max(0.5rem,env(safe-area-inset-left))] z-10 flex items-center gap-1.5">
          <div className="flex items-center gap-1 rounded border border-white/15 bg-[#1b1f24]/82 px-2 py-0.5 text-[10px] font-mono text-slate-200">
            <Compass className="h-3 w-3 text-amber-300" />
            <span>X:{snap.playerX}</span>
            <span className="text-white/30">·</span>
            <span>Z:{snap.playerZ}</span>
          </div>
          {(Math.abs(snap.playerX) > 16 || Math.abs(snap.playerZ - 9) > 16) && (
            <button
              onClick={() => engineRef.current?.teleportHome()}
              title="Markaziy uyingizga qaytish"
              className="flex items-center gap-1 rounded border border-amber-400/50 bg-[#1b1f24]/88 px-2 py-0.5 text-[10px] font-bold text-amber-300 hover:bg-amber-500 hover:text-[#111] cursor-pointer"
            >
              <Home className="h-3 w-3" />
              Uyga
            </button>
          )}
        </div>
      )}

      {/* === TOAST MESSAGE (Short friendly Uzbek feedback) === */}
      {snap?.toast && (
        <div
          key={snap.toast.id}
          className={`pointer-events-none fixed top-12 left-1/2 z-10 -translate-x-1/2 rounded border-2 px-3 py-1 text-xs font-semibold shadow-lg whitespace-nowrap max-w-[92vw] truncate ${
            snap.toast.tone === 'bad'
              ? 'border-rose-400 bg-[#3a1216]/95 text-rose-200'
              : snap.toast.tone === 'warn'
                ? 'border-amber-400 bg-[#33220a]/95 text-amber-200'
                : 'border-emerald-400 bg-[#0e2a1f]/95 text-emerald-200'
          }`}
        >
          {snap.toast.text}
        </div>
      )}

      {/* === MOBILE TOUCH CONTROLS (Walking D-Pad + Camera Rotate + Jump) === */}
      {snap && showTouchPad && !modal && (
        <>
          {/* Left: Compact Walking D-Pad */}
          <div className="pointer-events-auto fixed bottom-[max(7.2rem,calc(env(safe-area-inset-bottom)+7.2rem))] max-[500px]:bottom-[max(6.2rem,calc(env(safe-area-inset-bottom)+6.2rem))] [@media(max-height:500px)]:bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+5.5rem))] left-[max(0.75rem,env(safe-area-inset-left))] z-20 grid grid-cols-3 gap-1.5 touch-none">
            <div />
            <button
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                engineRef.current?.setVirtualMove(1, 0);
              }}
              onPointerUp={() => engineRef.current?.setVirtualMove(0, 0)}
              onPointerCancel={() => engineRef.current?.setVirtualMove(0, 0)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-white/30 bg-[#1b1f24]/70 text-white active:bg-amber-400 active:text-[#111]"
              aria-label="Oldinga"
            >
              <ArrowUp className="h-5 w-5" />
            </button>
            <div />
            <button
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                engineRef.current?.setVirtualMove(0, -1);
              }}
              onPointerUp={() => engineRef.current?.setVirtualMove(0, 0)}
              onPointerCancel={() => engineRef.current?.setVirtualMove(0, 0)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-white/30 bg-[#1b1f24]/70 text-white active:bg-amber-400 active:text-[#111]"
              aria-label="Chapga"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <button
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                engineRef.current?.setVirtualMove(-1, 0);
              }}
              onPointerUp={() => engineRef.current?.setVirtualMove(0, 0)}
              onPointerCancel={() => engineRef.current?.setVirtualMove(0, 0)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-white/30 bg-[#1b1f24]/70 text-white active:bg-amber-400 active:text-[#111]"
              aria-label="Orqaga"
            >
              <ArrowDown className="h-5 w-5" />
            </button>
            <button
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                engineRef.current?.setVirtualMove(0, 1);
              }}
              onPointerUp={() => engineRef.current?.setVirtualMove(0, 0)}
              onPointerCancel={() => engineRef.current?.setVirtualMove(0, 0)}
              className="flex h-11 w-11 items-center justify-center rounded-lg border-2 border-white/30 bg-[#1b1f24]/70 text-white active:bg-amber-400 active:text-[#111]"
              aria-label="O‘ngga"
            >
              <ArrowRight className="h-5 w-5" />
            </button>
          </div>

          {/* Right: Rotate Left/Right + Jump */}
          <div className="pointer-events-auto fixed bottom-[max(7.2rem,calc(env(safe-area-inset-bottom)+7.2rem))] max-[500px]:bottom-[max(6.2rem,calc(env(safe-area-inset-bottom)+6.2rem))] [@media(max-height:500px)]:bottom-[max(5.5rem,calc(env(safe-area-inset-bottom)+5.5rem))] right-[max(0.75rem,env(safe-area-inset-right))] z-20 flex flex-col items-end gap-1.5 touch-none">
            <div className="flex gap-1.5">
              <button
                onPointerDown={() => engineRef.current?.rotateCameraBy(-Math.PI / 6)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-white/30 bg-[#1b1f24]/70 text-white active:bg-sky-500"
                title="Kamerani chapga burish"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
              <button
                onPointerDown={() => engineRef.current?.rotateCameraBy(Math.PI / 6)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border-2 border-white/30 bg-[#1b1f24]/70 text-white active:bg-sky-500"
                title="Kamerani o‘ngga burish"
              >
                <RotateCw className="h-4 w-4" />
              </button>
            </div>
            <button
              onPointerDown={() => engineRef.current?.triggerJump()}
              className="flex h-12 px-4 items-center justify-center rounded-lg border-2 border-amber-300/70 bg-amber-500/85 text-xs font-bold text-[#111] shadow-lg active:bg-amber-300"
            >
              Sakratish
            </button>
          </div>
        </>
      )}

      {/* === CLASSIC MINECRAFT BOTTOM HOTBAR + TOOLS (Portrait & Landscape Safe) === */}
      {snap && (
        <div className="pointer-events-none fixed bottom-[max(0.5rem,env(safe-area-inset-bottom))] left-1/2 z-20 flex w-full max-w-[98vw] -translate-x-1/2 flex-col items-center gap-1 px-1 pl-[max(0.25rem,env(safe-area-inset-left))] pr-[max(0.25rem,env(safe-area-inset-right))]">
          {/* Small clear hover readout */}
          <div className="hidden [@media(min-height:460px)]:flex items-center gap-2 sm:gap-3 rounded bg-[#14181e]/85 px-2.5 sm:px-3 py-0.5 text-[10px] sm:text-[11px] text-white border border-white/15 max-w-[94vw] truncate">
            <span className="font-semibold text-amber-300 shrink-0">
              {selectedDef?.name}
            </span>
            {hoverDef && (
              <>
                <span className="text-white/30">·</span>
                <span className="text-slate-200 truncate">
                  Nishon: <strong>{hoverDef.name}</strong>
                  {hoverDef.interactLabel ? ` (${hoverDef.interactLabel})` : ''}
                </span>
              </>
            )}
            {snap.toolMode === 'build' && selectedDef && (
              <>
                <span className="hidden sm:inline text-white/30">·</span>
                <span className="hidden sm:inline font-mono text-[10px] text-slate-300">
                  {(Object.entries(selectedDef.cost) as [ResourceId, number][])
                    .map(([k, v]) => `${RESOURCE_INFO[k].name}: ${v}`)
                    .join(', ')}
                </span>
              </>
            )}
          </div>

          {/* Hearts & Food Row (Classic Minecraft placement right above hotbar!) */}
          <div className="flex w-full max-w-[540px] items-center justify-between px-2">
            <div className="flex items-center gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Heart
                  key={i}
                  className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                    i < activeHearts
                      ? 'fill-rose-500 text-rose-950'
                      : 'fill-black/40 text-black/60'
                  }`}
                />
              ))}
              <span className="ml-1.5 text-[10px] sm:text-[11px] font-mono font-bold text-white drop-shadow">
                {snap.day}-kun
              </span>
            </div>

            <div className="flex items-center gap-0.5">
              {Array.from({ length: 5 }).map((_, i) => (
                <Beef
                  key={i}
                  className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${
                    i < activeFood
                      ? 'fill-amber-500 text-amber-950'
                      : 'fill-black/40 text-black/60'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Main Hotbar Row: scrollable cleanly on narrow phones */}
          <div className="pointer-events-auto flex w-full max-w-fit items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 px-1">
            {/* Tool Switcher (Build / Break / Use) */}
            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1 rounded-md border-2 border-black/50 bg-[#2a2f36]/95 p-0.5 sm:p-1 shadow-xl">
              {(
                [
                  { id: 'build', label: 'Qurish', icon: <Hammer className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> },
                  { id: 'break', label: 'Buzish', icon: <Pickaxe className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> },
                  { id: 'interact', label: 'Ishlat', icon: <Hand className="h-3.5 w-3.5 sm:h-4 sm:w-4" /> },
                ] as { id: 'build' | 'break' | 'interact'; label: string; icon: React.ReactNode }[]
              ).map((t) => {
                const active = snap.toolMode === t.id;
                return (
                  <button
                    key={t.id}
                    onClick={() => engineRef.current?.setToolMode(t.id)}
                    className={`flex flex-col items-center justify-center rounded px-2 sm:px-2.5 py-1 text-[9px] sm:text-[10px] font-bold transition-colors cursor-pointer ${
                      active
                        ? t.id === 'break'
                          ? 'bg-rose-500 text-white'
                          : 'bg-amber-400 text-[#111]'
                        : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {t.icon}
                    <span className="mt-0.5">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* 9 Minecraft Hotbar Slots */}
            <div className="flex shrink-0 items-center gap-0.5 rounded-md border-2 border-[#111] bg-[#363b42]/95 p-0.5 sm:p-1 shadow-2xl">
              {snap.hotbar.map((bid, idx) => {
                const selected = snap.activeSlot === idx && snap.toolMode === 'build';
                const def = BLOCKS[bid];
                const locked = def.unlockLevel > snap.baseLevel;
                const affordable = canAffordCost(def.cost, snap.resources);
                return (
                  <button
                    key={`${bid}-${idx}`}
                    onClick={() => engineRef.current?.setActiveSlot(idx)}
                    title={`${idx + 1}. ${def.name} — ${def.desc}`}
                    className={`relative flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center border-2 transition-transform cursor-pointer ${
                      selected
                        ? 'scale-105 border-white bg-[#68707a] shadow-lg z-10'
                        : 'border-[#1f2328] bg-[#4b5159]/90 hover:bg-[#5b626c]'
                    } ${locked || !affordable ? 'opacity-65' : ''}`}
                  >
                    <span className="absolute left-0.5 top-0 text-[8px] sm:text-[9px] font-mono font-bold text-white/80">
                      {idx + 1}
                    </span>
                    <BlockIcon id={bid} size={26} />
                    {locked && (
                      <Lock className="absolute right-0.5 bottom-0.5 h-3 w-3 text-amber-300" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Open Full Block Inventory Button */}
            <button
              onClick={() => setModal('inventory')}
              className="flex h-[48px] sm:h-[58px] shrink-0 flex-col items-center justify-center rounded-md border-2 border-[#111] bg-amber-500 px-2.5 sm:px-3 text-[10px] sm:text-xs font-bold text-[#14181e] shadow-xl hover:bg-amber-400 cursor-pointer"
            >
              <Grid className="h-4 w-4" />
              <span className="mt-0.5">Bloklar</span>
            </button>
          </div>
        </div>
      )}

      {/* === MINECRAFT INVENTORY / BLOCK CATALOG (E) === */}
      {modal === 'inventory' && snap && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 touch-auto"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[85dvh] overflow-y-auto touch-pan-y rounded-lg border-4 border-[#1c2026] bg-[#363b42] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-black/30 pb-2.5">
              <h2 className="text-base font-bold text-white" style={{ fontFamily: 'var(--font-display)' }}>
                Barcha Bloklar va Jihozlar (bosib slotga qo‘ying)
              </h2>
              <button
                onClick={() => setModal(null)}
                className="rounded bg-black/30 p-1 text-white hover:bg-black/50 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Category Tabs */}
            <div className="mt-3 flex flex-wrap gap-1.5">
              {CATEGORY_TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setCat(t.id)}
                  className={`rounded px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    cat === t.id
                      ? 'bg-amber-400 text-[#111]'
                      : 'bg-[#23272d] text-slate-200 hover:bg-[#2d333b]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Block Grid */}
            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
              {getBlocksByCat(cat).map((b) => {
                const locked = b.unlockLevel > snap.baseLevel;
                return (
                  <button
                    key={b.id}
                    onClick={() => {
                      engineRef.current?.assignHotbarBlock(b.id);
                      setModal(null);
                    }}
                    className={`flex flex-col items-center rounded border-2 p-2.5 text-center transition-colors cursor-pointer ${
                      locked
                        ? 'border-black/30 bg-[#252930]/80 opacity-65'
                        : 'border-[#1f2328] bg-[#4b5159] hover:border-amber-400 hover:bg-[#596069]'
                    }`}
                  >
                    <BlockIcon id={b.id} size={38} />
                    <span className="mt-1.5 text-xs font-bold text-white">{b.name}</span>
                    <span className="mt-0.5 text-[10px] text-slate-300 leading-tight">{b.desc}</span>
                    <span className="mt-1 text-[10px] font-mono text-amber-200">
                      {locked
                        ? `🔒 Daraja ${b.unlockLevel}`
                        : (Object.entries(b.cost) as [ResourceId, number][])
                            .map(([k, v]) => `${RESOURCE_INFO[k].name}:${v}`)
                            .join(' ')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* === BASE UPGRADE MODAL === */}
      {modal === 'upgrade' && snap && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 touch-auto"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-xl max-h-[85dvh] overflow-y-auto touch-pan-y rounded-lg border-4 border-[#1c2026] bg-[#2a2f36] p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-black/30 pb-2.5">
              <h2 className="text-base font-bold text-amber-400" style={{ fontFamily: 'var(--font-display)' }}>
                Baza Darajasini Ko‘tarish (1 → 5)
              </h2>
              <button onClick={() => setModal(null)} className="rounded bg-black/30 p-1 text-white cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {BASE_UPGRADES.map((u) => {
                const done = snap.baseLevel >= u.level;
                const next = snap.baseLevel + 1 === u.level;
                const ok = canAffordCost(u.cost, snap.resources);
                return (
                  <div
                    key={u.level}
                    className={`rounded border-2 p-3 ${
                      done
                        ? 'border-emerald-500/60 bg-emerald-950/35'
                        : next
                          ? 'border-amber-400 bg-amber-950/25'
                          : 'border-white/10 bg-black/20 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold text-white">
                          {u.level}-daraja: {u.title}
                        </div>
                        <div className="text-xs text-slate-300">{u.desc}</div>
                        <div className="mt-1 text-[11px] text-amber-200">Ochiladi: {u.unlocks}</div>
                      </div>
                      {done ? (
                        <span className="flex items-center gap-1 text-xs font-bold text-emerald-400 shrink-0">
                          <CheckCircle2 className="h-4 w-4" /> Ochiq
                        </span>
                      ) : next ? (
                        <button
                          onClick={() => engineRef.current?.upgradeBase()}
                          disabled={!ok}
                          className="rounded bg-amber-400 px-3 py-1.5 text-xs font-bold text-[#111] hover:bg-amber-300 disabled:opacity-40 cursor-pointer shrink-0"
                        >
                          Ko‘tarish
                        </button>
                      ) : null}
                    </div>
                    {!done && Object.keys(u.cost).length > 0 && (
                      <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-mono text-slate-200">
                        {(Object.entries(u.cost) as [ResourceId, number][]).map(([k, v]) => (
                          <span key={k} className={snap.resources[k] >= v ? 'text-emerald-300' : 'text-rose-400'}>
                            {RESOURCE_INFO[k].name}: {snap.resources[k]}/{v}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* === HELP MODAL (Simple Uzbek Controls) === */}
      {modal === 'help' && snap && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 p-4 touch-auto"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-md max-h-[85dvh] overflow-y-auto touch-pan-y rounded-lg border-4 border-[#1c2026] bg-[#2a2f36] p-4 shadow-2xl text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-black/30 pb-2">
              <h2 className="text-base font-bold text-amber-400">O‘yin Boshqaruvi</h2>
              <button onClick={() => setModal(null)} className="rounded bg-black/30 p-1 cursor-pointer">
                <X className="h-4 w-4" />
              </button>
            </div>
            <ul className="mt-3 space-y-2 text-xs text-slate-200">
              <li>• <strong>Chap tugma (Bosish):</strong> Tanlangan blokni qo‘yish / buzish / eshik ochish</li>
              <li>• <strong>O‘ng tugma:</strong> Tez buzish yoki eshik/to‘shak/sandiqni ishlatish</li>
              <li>• <strong>1 — 9 raqamlar:</strong> Pastdagi Minecraft slotlarini almashtirish</li>
              <li>• <strong>E tugmasi:</strong> Barcha bloklar katalogini ochish</li>
              <li>• <strong>WASD / Strekalar:</strong> Qahramonni yerda yurgizish</li>
              <li>• <strong>Space / Shift:</strong> Sakrash va tez yugurish</li>
              <li>• <strong>Telefonda:</strong> Barmoq bilan suring — 360° kamera aylanadi, 2 barmoq — yaqinlashtirish</li>
              <li>• <strong>Telefon tugmalari:</strong> Strelkalar bilan yuring, burilish va Sakratish tugmalaridan foydalaning</li>
              <li>• <strong>Katta ochiq dunyo (141×141):</strong> Shimolda kuzatuv minorasi, Sharqda tashlandiq qishloq, G‘arbda tosh koni, Janubda cho‘l vohasi va Shimoli-sharqda ko‘l kabinasi bor!</li>
              <li>• <strong>V tugmasi:</strong> 1-chi shaxs (Minecraft) va Tashqi kamera orasida o‘tish</li>
              <li>• <strong>Hujum! tugmasi:</strong> Zombilarni chaqirib Turret himoyangizni sinang!</li>
              <li>• <strong>Zombini bosing:</strong> Qo‘lda otib yo‘q qilish</li>
            </ul>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              <a
                href="/shadow-city-open-world-source.zip"
                download="shadow-city-open-world-source.zip"
                className="flex items-center gap-1.5 rounded bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-500 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                To‘liq kodni ZIP yuklash
              </a>
              <button
                onClick={() => {
                  engineRef.current?.setTime(snap.timeOfDay < 19 ? 21 : 10);
                }}
                className="rounded bg-sky-600 px-3 py-1.5 text-xs font-bold hover:bg-sky-500 cursor-pointer"
              >
                Kun / Tun
              </button>
              <button
                onClick={() => {
                  engineRef.current?.resetWorld();
                  setModal(null);
                }}
                className="flex items-center gap-1 rounded bg-rose-600 px-3 py-1.5 text-xs font-bold hover:bg-rose-500 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Qaytadan boshlash
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
