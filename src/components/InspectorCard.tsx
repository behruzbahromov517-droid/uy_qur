import React from 'react';
import {
  ArrowUpCircle,
  Move,
  Power,
  Trash2,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  COMPONENTS,
  computeRefund,
  computeRepairCost,
  getUpgradeCostForStructure,
  MATERIALS,
  RESOURCE_META,
} from '../game/catalog';
import { PlacedStructure, ResourceId, ResourceMap } from '../game/types';

interface InspectorCardProps {
  structure: PlacedStructure;
  resources: ResourceMap;
  baseLevel: number;
  onClose: () => void;
  onInteract: (id: string) => void;
  onRepair: (id: string) => void;
  onUpgrade: (id: string) => void;
  onMove: (id: string) => void;
  onDemolish: (id: string) => void;
}

export const InspectorCard: React.FC<InspectorCardProps> = ({
  structure,
  resources,
  baseLevel,
  onClose,
  onInteract,
  onRepair,
  onUpgrade,
  onMove,
  onDemolish,
}) => {
  const def = COMPONENTS[structure.componentId];
  const mat = MATERIALS[structure.material];
  const hpPct = Math.round((structure.hp / structure.maxHp) * 100);
  const repairCost = computeRepairCost(structure);
  const refund = computeRefund(structure);
  const upgradePlan = getUpgradeCostForStructure(structure);
  const upgradeLocked =
    upgradePlan?.nextMaterial && MATERIALS[upgradePlan.nextMaterial].unlockLevel > baseLevel;

  const canAfford = (cost: Partial<ResourceMap>) =>
    (Object.entries(cost) as [ResourceId, number][]).every(([k, v]) => resources[k] >= v);

  return (
    <div className="pointer-events-auto fixed bottom-36 right-4 z-20 w-72 rounded-xl border border-white/14 bg-[#0c1016]/95 p-3.5 shadow-2xl">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">{def.name}</h3>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {mat.name} · Tier {structure.tier} · {Math.round(mat.resistance * 100)}% Resist
          </div>
        </div>
        <button
          onClick={onClose}
          className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Integrity Bar */}
      <div className="mt-3">
        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-300">
          <span>Integrity</span>
          <span>
            {Math.round(structure.hp)} / {structure.maxHp} ({hpPct}%)
          </span>
        </div>
        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className={`h-full transition-all ${
              hpPct > 60 ? 'bg-emerald-500' : hpPct > 30 ? 'bg-amber-500' : 'bg-rose-500'
            }`}
            style={{ width: `${hpPct}%` }}
          />
        </div>
      </div>

      {/* Power / Owner Metadata */}
      <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
        <span>Owner: {structure.ownerId}</span>
        {def.powerDelta !== 0 && (
          <span className="flex items-center gap-1 font-mono tabular-nums text-amber-400">
            <Zap className="h-3 w-3" />
            {def.powerDelta > 0 ? `+${def.powerDelta}` : def.powerDelta}kW
          </span>
        )}
      </div>

      {/* Contextual Actions */}
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        {def.interactLabel && (
          <button
            onClick={() => onInteract(structure.id)}
            className="col-span-2 flex items-center justify-center gap-1.5 rounded-md bg-amber-500 px-3 py-1.5 text-xs font-semibold text-[#0b0e13] hover:bg-amber-400 cursor-pointer"
          >
            <Power className="h-3.5 w-3.5" />
            <span>{def.interactLabel}</span>
          </button>
        )}

        {structure.hp < structure.maxHp && (
          <button
            onClick={() => onRepair(structure.id)}
            disabled={!canAfford(repairCost)}
            title={Object.entries(repairCost)
              .map(([k, v]) => `${RESOURCE_META[k as ResourceId].short}:${v}`)
              .join(' ')}
            className="flex items-center justify-center gap-1 rounded-md bg-emerald-600/80 px-2 py-1.5 text-xs font-medium text-white hover:bg-emerald-500 disabled:opacity-40 cursor-pointer"
          >
            <Wrench className="h-3.5 w-3.5" />
            <span>Repair</span>
          </button>
        )}

        {upgradePlan && (
          <button
            onClick={() => onUpgrade(structure.id)}
            disabled={!!upgradeLocked || !canAfford(upgradePlan.cost)}
            title={
              upgradeLocked
                ? `Requires Base Level ${MATERIALS[upgradePlan.nextMaterial!].unlockLevel}`
                : Object.entries(upgradePlan.cost)
                    .map(([k, v]) => `${RESOURCE_META[k as ResourceId].short}:${v}`)
                    .join(' ')
            }
            className={`${
              structure.hp < structure.maxHp ? '' : 'col-span-2'
            } flex items-center justify-center gap-1 rounded-md bg-sky-600/80 px-2 py-1.5 text-xs font-medium text-white hover:bg-sky-500 disabled:opacity-40 cursor-pointer`}
          >
            <ArrowUpCircle className="h-3.5 w-3.5" />
            <span>
              {upgradePlan.nextMaterial
                ? `To ${MATERIALS[upgradePlan.nextMaterial].name}`
                : `Tier ${upgradePlan.nextTier}`}
            </span>
          </button>
        )}

        <button
          onClick={() => onMove(structure.id)}
          className="flex items-center justify-center gap-1 rounded-md bg-white/10 px-2 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/20 cursor-pointer"
        >
          <Move className="h-3.5 w-3.5" />
          <span>Move</span>
        </button>

        <button
          onClick={() => onDemolish(structure.id)}
          title={`Refund: ${Object.entries(refund)
            .map(([k, v]) => `${RESOURCE_META[k as ResourceId].short}:+${v}`)
            .join(' ')}`}
          className="flex items-center justify-center gap-1 rounded-md bg-rose-600/25 px-2 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-600 hover:text-white cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
          <span>Remove</span>
        </button>
      </div>
    </div>
  );
};
