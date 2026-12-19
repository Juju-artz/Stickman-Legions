import React from 'react';
import { Check, Coins, Crown, Lock, RotateCcw, Sparkles, Swords, X } from 'lucide-react';
import { soundEngine } from '../game/audio';
import { SkillBranch, SkillId, SkillNode } from '../game/types';
import { SKILL_NODES } from '../game/units';

interface SkillTreeModalProps {
  skillPoints: number;
  unlockedSkills: SkillId[];
  onUnlock: (id: SkillId, cost: number) => void;
  onReset: () => void;
  onClose: () => void;
}

const BRANCH_META: Record<
  SkillBranch,
  { title: string; accent: string; ring: string; bg: string; glow: string; icon: React.ReactNode }
> = {
  economy: {
    title: 'Economy & Command',
    accent: '#fbbf24',
    ring: 'border-[#d97706]',
    bg: 'bg-[#2a2216]/95',
    glow: 'rgba(251,191,36,0.34)',
    icon: <Coins className="h-3.5 w-3.5 text-[#fbbf24]" />,
  },
  valor: {
    title: 'Steel & Valor',
    accent: '#60a5fa',
    ring: 'border-[#2563eb]',
    bg: 'bg-[#17202e]/95',
    glow: 'rgba(96,165,250,0.34)',
    icon: <Swords className="h-3.5 w-3.5 text-[#60a5fa]" />,
  },
  arcane: {
    title: 'Arcane & Siege',
    accent: '#22d3ee',
    ring: 'border-[#0891b2]',
    bg: 'bg-[#142329]/95',
    glow: 'rgba(34,211,238,0.34)',
    icon: <Sparkles className="h-3.5 w-3.5 text-[#22d3ee]" />,
  },
};

const CANVAS_W = 1120;
const CANVAS_H = 824;
const CORE_X = 560;
const CORE_Y = 54;
const NODE_HALF_H = 52;

// 18 organic branching nodes: Core -> T1 -> fork (T2a, T2b) -> (T3a, T3b) -> converge T4 Capstone
const NODE_POS: Record<SkillId, { x: number; y: number }> = {
  // Economy & Command (left tree)
  war_chest: { x: 185, y: 198 },
  swift_recruiting: { x: 96, y: 378 },
  deep_veins: { x: 274, y: 378 },
  bounty_ledger: { x: 96, y: 558 },
  garrison_watch: { x: 274, y: 558 },
  fortified_statue: { x: 185, y: 738 },

  // Steel & Valor (center tree)
  tempered_blades: { x: 560, y: 192 },
  shield_wall: { x: 471, y: 374 },
  war_boots: { x: 649, y: 374 },
  blood_fervor: { x: 471, y: 554 },
  shock_impact: { x: 649, y: 554 },
  titan_breaker: { x: 560, y: 736 },

  // Arcane & Siege (right tree)
  keen_eyes: { x: 935, y: 198 },
  volatile_payload: { x: 846, y: 378 },
  ley_conduit: { x: 1024, y: 378 },
  astral_focus: { x: 846, y: 558 },
  solar_grace: { x: 1024, y: 558 },
  meteor_mastery: { x: 935, y: 738 },
};

interface RootEdge {
  key: string;
  branch: SkillBranch;
  d: string;
  active: boolean;
  unlocked: boolean;
}

const DECORATIVE_ROOTS: Array<{ d: string; branch: SkillBranch; opacity: number; width: number }> = [
  { d: 'M 435 92 C 365 92, 290 78, 225 104', branch: 'economy', opacity: 0.24, width: 2.2 },
  { d: 'M 96 378 C 48 416, 26 462, 18 518', branch: 'economy', opacity: 0.24, width: 2 },
  { d: 'M 185 738 C 145 780, 108 798, 72 814', branch: 'economy', opacity: 0.28, width: 2.6 },
  { d: 'M 185 738 C 228 780, 266 798, 298 814', branch: 'economy', opacity: 0.24, width: 2.2 },
  { d: 'M 372 470 C 378 515, 366 560, 355 612', branch: 'valor', opacity: 0.16, width: 1.8 },
  { d: 'M 560 736 C 520 778, 488 798, 456 814', branch: 'valor', opacity: 0.28, width: 2.6 },
  { d: 'M 560 736 C 600 778, 634 798, 666 814', branch: 'valor', opacity: 0.24, width: 2.2 },
  { d: 'M 685 92 C 755 92, 830 78, 895 104', branch: 'arcane', opacity: 0.24, width: 2.2 },
  { d: 'M 1024 378 C 1072 416, 1094 462, 1102 518', branch: 'arcane', opacity: 0.24, width: 2 },
  { d: 'M 935 738 C 895 780, 858 798, 822 814', branch: 'arcane', opacity: 0.24, width: 2.2 },
  { d: 'M 935 738 C 978 780, 1016 798, 1048 814', branch: 'arcane', opacity: 0.28, width: 2.6 },
];

function buildCurvedPath(x1: number, y1: number, x2: number, y2: number, bowX = 0): string {
  const midY = (y1 + y2) * 0.5;
  const c1x = x1 + bowX;
  const c1y = y1 + (midY - y1) * 0.9;
  const c2x = x2 - bowX * 0.5;
  const c2y = midY + (y2 - midY) * 0.15;
  return `M ${x1} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}`;
}

function isReqMet(node: SkillNode, unlocked: SkillId[]): boolean {
  const directOk = !node.requires || unlocked.includes(node.requires);
  const anyOk = !node.requiresAny || node.requiresAny.some((id) => unlocked.includes(id));
  return directOk && anyOk;
}

export function SkillTreeModal({
  skillPoints,
  unlockedSkills,
  onUnlock,
  onReset,
  onClose,
}: SkillTreeModalProps) {
  const spentPoints = unlockedSkills.reduce((sum, id) => {
    const node = SKILL_NODES.find((n) => n.id === id);
    return sum + (node?.cost ?? 0);
  }, 0);

  const handleNodeClick = (node: SkillNode) => {
    const isUnlocked = unlockedSkills.includes(node.id);
    const reqMet = isReqMet(node, unlockedSkills);
    if (isUnlocked || !reqMet || skillPoints < node.cost) return;
    soundEngine.playSkillUnlock();
    onUnlock(node.id, node.cost);
  };

  // Build organic root edges supporting single parent & converging Tier 4 capstones
  const edges: RootEdge[] = [];
  for (const node of SKILL_NODES) {
    const to = NODE_POS[node.id];
    const nodeUnlocked = unlockedSkills.includes(node.id);

    if (!node.requires && !node.requiresAny) {
      const bowX = node.branch === 'economy' ? -70 : node.branch === 'arcane' ? 70 : 12;
      edges.push({
        key: `core-${node.id}`,
        branch: node.branch,
        d: buildCurvedPath(CORE_X, CORE_Y + 28, to.x, to.y - NODE_HALF_H, bowX),
        active: true,
        unlocked: nodeUnlocked,
      });
      continue;
    }

    if (node.requires) {
      const from = NODE_POS[node.requires];
      const dx = to.x - from.x;
      const bowX = Math.abs(dx) > 20 ? Math.sign(dx) * 28 : node.tier === 3 ? (to.x % 2 === 0 ? -12 : 12) : 0;
      const parentUnlocked = unlockedSkills.includes(node.requires);
      edges.push({
        key: `${node.requires}-${node.id}`,
        branch: node.branch,
        d: buildCurvedPath(from.x, from.y + NODE_HALF_H, to.x, to.y - NODE_HALF_H, bowX),
        active: parentUnlocked,
        unlocked: nodeUnlocked && parentUnlocked,
      });
    }

    if (node.requiresAny) {
      for (const reqId of node.requiresAny) {
        const from = NODE_POS[reqId];
        const dx = to.x - from.x;
        const parentUnlocked = unlockedSkills.includes(reqId);
        edges.push({
          key: `${reqId}-${node.id}`,
          branch: node.branch,
          d: buildCurvedPath(from.x, from.y + NODE_HALF_H, to.x, to.y - NODE_HALF_H, Math.sign(dx) * 22),
          active: parentUnlocked,
          unlocked: nodeUnlocked && parentUnlocked,
        });
      }
    }
  }

  return (
    <div className="ui-modal-backdrop safe-top safe-bottom safe-x fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-2.5 backdrop-blur-sm sm:p-4">
      <div className="ui-modal-panel flex max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#61523f] bg-[#191510] text-[#f5f2eb] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3a3228] bg-[#14110d] px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-baseline gap-3">
            <h2 className="font-display text-xl font-bold tracking-wide text-[#f6e8c8] sm:text-2xl">
              Roots of Command
            </h2>
            <span className="hidden text-xs text-[#b8aa93] sm:inline">
              {unlockedSkills.length}/{SKILL_NODES.length} roots grown · branch into 3 capstones
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-[#7c6132] bg-[#2a2216] px-3 py-1.5">
              <span className="text-xs text-[#d6c299]">Available</span>
              <span className="font-mono text-sm font-bold text-[#fbbf24] tabular-nums">
                {skillPoints} pts
              </span>
            </div>

            {spentPoints > 0 && (
              <button
                onClick={onReset}
                className="flex items-center gap-1.5 rounded-lg border border-[#4a3f31] bg-[#262019] px-3 py-1.5 text-xs font-medium text-[#d4c8b4] transition-colors hover:bg-[#352c22] hover:text-white whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset ({spentPoints})
              </button>
            )}

            <button
              onClick={onClose}
              aria-label="Close Skill Tree"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#463d30] bg-[#2a251f] text-[#e5dccb] transition-colors hover:bg-[#3a3228]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Organic SVG-connected Branching Root Tree Canvas */}
        <div
          className="scrollbar-thin relative flex-1 overflow-auto p-3 sm:p-4"
          style={{
            background:
              'radial-gradient(ellipse at 50% 6%, rgba(217,119,6,0.13) 0%, rgba(26,21,16,0.96) 52%, rgba(15,12,9,1) 100%)',
          }}
        >
          <div className="relative mx-auto" style={{ width: CANVAS_W, height: CANVAS_H }}>
            <svg
              width={CANVAS_W}
              height={CANVAS_H}
              viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
              className="pointer-events-none absolute inset-0"
            >
              <defs>
                <filter id="rootGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Ambient soil strata arcs */}
              <ellipse cx={CORE_X} cy={CORE_Y + 8} rx={145} ry={40} fill="rgba(251,191,36,0.06)" />
              <path d="M 24 288 Q 560 258 1096 288" stroke="rgba(161,120,70,0.09)" strokeWidth="1.4" fill="none" strokeDasharray="6 8" />
              <path d="M 24 468 Q 560 440 1096 468" stroke="rgba(161,120,70,0.08)" strokeWidth="1.4" fill="none" strokeDasharray="6 8" />
              <path d="M 24 648 Q 560 622 1096 648" stroke="rgba(161,120,70,0.08)" strokeWidth="1.4" fill="none" strokeDasharray="6 8" />

              {/* Decorative tapering side roots */}
              {DECORATIVE_ROOTS.map((r, i) => (
                <path
                  key={`deco-${i}`}
                  d={r.d}
                  fill="none"
                  stroke={BRANCH_META[r.branch].accent}
                  strokeOpacity={r.opacity}
                  strokeWidth={r.width}
                  strokeLinecap="round"
                />
              ))}

              {/* Main organic connecting trunks */}
              {edges.map((edge) => {
                const meta = BRANCH_META[edge.branch];
                return (
                  <g key={edge.key}>
                    <path
                      d={edge.d}
                      fill="none"
                      stroke="#2a2118"
                      strokeWidth={edge.unlocked ? 9 : 6.5}
                      strokeLinecap="round"
                    />
                    <path
                      d={edge.d}
                      fill="none"
                      stroke={edge.unlocked ? meta.accent : edge.active ? '#8a7351' : '#3d342a'}
                      strokeWidth={edge.unlocked ? 4 : edge.active ? 2.6 : 2}
                      strokeLinecap="round"
                      filter={edge.unlocked ? 'url(#rootGlow)' : undefined}
                      opacity={edge.unlocked ? 0.96 : edge.active ? 0.72 : 0.44}
                    />
                    {edge.unlocked && (
                      <path
                        d={edge.d}
                        fill="none"
                        stroke="#fff8db"
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        className="root-flow-line"
                        opacity={0.78}
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Branch Titles */}
            <div
              className="pointer-events-none absolute flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-[#fbbf24]"
              style={{ left: 132, top: 118 }}
            >
              <Coins className="h-3.5 w-3.5" />
              ECONOMY
            </div>
            <div
              className="pointer-events-none absolute flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-[#60a5fa]"
              style={{ left: 522, top: 114 }}
            >
              <Swords className="h-3.5 w-3.5" />
              VALOR
            </div>
            <div
              className="pointer-events-none absolute flex items-center gap-1.5 font-display text-[11px] font-bold tracking-wider text-[#22d3ee]"
              style={{ left: 892, top: 118 }}
            >
              <Sparkles className="h-3.5 w-3.5" />
              ARCANE
            </div>

            {/* Central Order Core Origin */}
            <div
              className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
              style={{ left: CORE_X, top: CORE_Y }}
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#e0a83e] bg-gradient-to-br from-[#453115] via-[#2b1f0e] to-[#17120c] shadow-[0_0_28px_rgba(251,191,36,0.3)]">
                <Crown className="h-6 w-6 text-[#fde047]" />
              </div>
              <span className="mt-1 whitespace-nowrap font-display text-[10px] font-bold uppercase tracking-widest text-[#f6e8c8]">
                Order Core
              </span>
            </div>

            {/* 18 Branching Skill Nodes */}
            {SKILL_NODES.map((node) => {
              const meta = BRANCH_META[node.branch];
              const pos = NODE_POS[node.id];
              const unlocked = unlockedSkills.includes(node.id);
              const reqMet = isReqMet(node, unlockedSkills);
              const canBuy = !unlocked && reqMet && skillPoints >= node.cost;
              const isCapstone = node.tier === 4;

              return (
                <button
                  key={node.id}
                  onClick={() => handleNodeClick(node)}
                  disabled={!canBuy && !unlocked}
                  title={`${node.name} — ${node.description}`}
                  style={{
                    left: pos.x,
                    top: pos.y,
                    width: isCapstone ? 186 : 158,
                    boxShadow: unlocked
                      ? `0 0 18px ${meta.glow}, 0 6px 16px rgba(0,0,0,0.45)`
                      : canBuy
                        ? '0 0 12px rgba(251,191,36,0.22), 0 6px 14px rgba(0,0,0,0.45)'
                        : undefined,
                  }}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-xl border p-2.5 text-left transition-all duration-200 ${
                    unlocked
                      ? `${meta.ring} ${meta.bg}`
                      : canBuy
                        ? 'border-[#b89248] bg-[#262017]/95 hover:scale-[1.04] hover:border-[#fbbf24] hover:bg-[#31281b]'
                        : 'cursor-not-allowed border-[#342d24] bg-[#161310]/90 opacity-60'
                  } ${isCapstone ? 'ring-1 ring-white/10' : ''}`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <div className="min-w-0">
                      <div className="font-mono text-[8px] font-semibold uppercase tracking-wider text-[#a8987e]">
                        {isCapstone ? '★ Capstone' : `Tier ${node.tier}`}
                      </div>
                      <div className="truncate text-[11px] font-bold leading-tight text-[#f6ebd4]">
                        {node.name}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {unlocked ? (
                        <span
                          className="flex h-4.5 w-4.5 items-center justify-center rounded-full text-[#15120e]"
                          style={{ backgroundColor: meta.accent }}
                        >
                          <Check className="h-2.5 w-2.5 stroke-[3]" />
                        </span>
                      ) : !reqMet ? (
                        <span className="flex h-4.5 w-4.5 items-center justify-center rounded-full bg-[#2a241c] text-[#78716c]">
                          <Lock className="h-2.5 w-2.5" />
                        </span>
                      ) : (
                        <span
                          className={`font-mono text-[10px] font-bold tabular-nums ${
                            canBuy ? 'text-[#fbbf24]' : 'text-[#9e9079]'
                          }`}
                        >
                          {node.cost}p
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className="mt-1 font-mono text-[9px] font-semibold leading-tight"
                    style={{ color: unlocked ? meta.accent : '#e2d2b7' }}
                  >
                    {node.effectShort}
                  </div>
                  <p className="mt-1 line-clamp-2 text-[9px] leading-snug text-[#b3a58e]">
                    {node.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
