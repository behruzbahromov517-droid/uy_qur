import React from 'react';
import { BLOCKS } from './blocks';
import { BlockId } from './types';

function shade(hex: string, amt: number): string {
  const num = parseInt(hex.replace('#', ''), 16);
  const r = Math.min(255, Math.max(0, ((num >> 16) & 255) + amt));
  const g = Math.min(255, Math.max(0, ((num >> 8) & 255) + amt));
  const b = Math.min(255, Math.max(0, (num & 255) + amt));
  return `rgb(${r},${g},${b})`;
}

export const BlockIcon: React.FC<{ id: BlockId; size?: number }> = ({ id, size = 32 }) => {
  const def = BLOCKS[id];
  const top = def.topColor || shade(def.color, 28);
  const left = shade(def.color, -18);
  const right = shade(def.color, -40);

  if (def.shape === 'torch') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect x="13" y="12" width="6" height="17" fill="#7c5128" />
        <rect x="12" y="6" width="8" height="7" fill="#f97316" />
        <rect x="14" y="7" width="4" height="4" fill="#fde047" />
      </svg>
    );
  }
  if (def.shape === 'door') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect x="7" y="3" width="18" height="26" fill={def.color} stroke="#2a1a0c" strokeWidth="2" />
        <rect x="11" y="7" width="10" height="7" fill={id === 'iron_door' ? '#1f2937' : '#a8dff5'} />
        <rect x="20" y="17" width="3" height="3" fill="#facc15" />
      </svg>
    );
  }
  if (def.shape === 'turret') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect x="6" y="22" width="20" height="6" fill="#334155" />
        <rect x="12" y="15" width="8" height="8" fill="#475569" />
        <rect x="8" y="8" width="16" height="9" fill="#1f2937" />
        <rect x="22" y="10" width="7" height="4" fill="#94a3b8" />
        <rect x="12" y="10" width="6" height="3" fill="#22d3ee" />
      </svg>
    );
  }
  if (def.shape === 'bed') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect x="3" y="14" width="26" height="10" fill="#8c5b2f" />
        <rect x="3" y="11" width="19" height="7" fill="#dc2626" />
        <rect x="22" y="10" width="7" height="8" fill="#f8fafc" />
        <rect x="4" y="23" width="4" height="5" fill="#5c381b" />
        <rect x="24" y="23" width="4" height="5" fill="#5c381b" />
      </svg>
    );
  }
  if (def.shape === 'chest') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect x="4" y="8" width="24" height="19" fill="#a86f2c" stroke="#4a2f14" strokeWidth="2" />
        <rect x="4" y="14" width="24" height="3" fill="#4a2f14" />
        <rect x="14" y="12" width="4" height="6" fill="#facc15" />
      </svg>
    );
  }
  if (def.shape === 'campfire') {
    return (
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
        <rect x="4" y="21" width="24" height="6" fill="#6b4423" />
        <rect x="9" y="10" width="14" height="12" fill="#f97316" />
        <rect x="12" y="12" width="8" height="8" fill="#fde047" />
      </svg>
    );
  }

  // Classic crisp Minecraft isometric voxel cube icon
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <polygon
        points="16,3 29,10 16,17 3,10"
        fill={def.transparent ? 'rgba(143,212,235,0.55)' : top}
        stroke={def.transparent ? '#bae6fd' : 'rgba(0,0,0,0.28)'}
        strokeWidth="1"
      />
      <polygon
        points="3,10 16,17 16,29 3,22"
        fill={def.transparent ? 'rgba(125,200,228,0.42)' : left}
        stroke={def.transparent ? '#bae6fd' : 'rgba(0,0,0,0.28)'}
        strokeWidth="1"
      />
      <polygon
        points="29,10 16,17 16,29 29,22"
        fill={def.transparent ? 'rgba(100,180,210,0.36)' : right}
        stroke={def.transparent ? '#bae6fd' : 'rgba(0,0,0,0.28)'}
        strokeWidth="1"
      />
    </svg>
  );
};
