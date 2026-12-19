import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, Coins, Shield, Sparkles, Swords, Trophy, X } from 'lucide-react';
import { SavedProgress } from '../game/types';
import { DIFFICULTY_MODIFIERS, DIFFICULTY_ORDER, MEDALS, MedalDef, meetsDifficulty, STAGES } from '../game/units';

interface AchievementsModalProps {
  progress: SavedProgress;
  onClose: () => void;
}

type CategoryFilter = 'all' | MedalDef['category'];

const CATEGORY_TABS: Array<{ id: CategoryFilter; label: string; icon: React.ReactNode }> = [
  { id: 'all', label: 'All', icon: <Trophy className="h-3.5 w-3.5" /> },
  { id: 'campaign', label: 'Campaign', icon: <Swords className="h-3.5 w-3.5" /> },
  { id: 'hardness', label: 'Hardness', icon: <Shield className="h-3.5 w-3.5" /> },
  { id: 'combat', label: 'Combat', icon: <Sparkles className="h-3.5 w-3.5" /> },
  { id: 'economy', label: 'Economy', icon: <Coins className="h-3.5 w-3.5" /> },
  { id: 'mastery', label: 'Mastery', icon: <Award className="h-3.5 w-3.5" /> },
];

export function AchievementsModal({ progress, onClose }: AchievementsModalProps) {
  const [filter, setFilter] = useState<CategoryFilter>('all');

  const hardnessCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const req of DIFFICULTY_ORDER) {
      counts[req] = STAGES.filter((s) => {
        const clears = progress.stageClearsByDifficulty[s.id] ?? [];
        return clears.some((c) => meetsDifficulty(c, req));
      }).length;
    }
    return counts;
  }, [progress.stageClearsByDifficulty]);

  const filteredMedals = useMemo(
    () => (filter === 'all' ? MEDALS : MEDALS.filter((m) => m.category === filter)),
    [filter]
  );

  const earnedCount = progress.medals.length;
  const totalCount = MEDALS.length;

  return (
    <div className="ui-modal-backdrop safe-top safe-bottom safe-x fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-5">
      <div className="ui-modal-panel flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#725f46] bg-[#1a1510] text-[#f5f2eb] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3a3126] bg-[#14110d] px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#b4832c] bg-[#2a2013]">
              <Trophy className="h-5 w-5 text-[#fbbf24]" />
            </div>
            <div>
              <h2 className="font-display text-xl font-bold tracking-wide text-[#f6e8c8] sm:text-2xl">
                Hall of Achievements
              </h2>
              <p className="text-xs text-[#b8aa93]">
                {earnedCount}/{totalCount} Medals Earned · {progress.totalMinedGold.toLocaleString()}g Mined · {progress.arcaneDefeated} Arcane Slain
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close Achievements"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#4a3f30] bg-[#231d16] text-[#d4c8b4] transition-colors hover:border-[#e0a83e] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="scrollbar-thin flex-1 overflow-y-auto p-4 sm:p-6">
          {/* Hardness Completion Overview */}
          <div className="mb-5 rounded-xl border border-[#4a3e2f] bg-[#16120e] p-4">
            <div className="mb-3 flex items-center justify-between">
              <span className="font-display text-sm font-bold text-[#f4e5c6]">
                Hardness Mastery Progress
              </span>
              <span className="font-mono text-[11px] text-[#cbbda4]">
                Clear all 40 levels at each hardness
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
              {DIFFICULTY_ORDER.map((d) => {
                const mod = DIFFICULTY_MODIFIERS[d];
                const done = hardnessCounts[d] ?? 0;
                const pct = Math.round((done / STAGES.length) * 100);
                return (
                  <div
                    key={d}
                    className="rounded-lg border border-[#3a3126] bg-[#1f1913] p-2.5"
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span style={{ color: mod.color }}>{mod.label}</span>
                      <span className="font-mono text-[11px] text-[#f5ebd6] tabular-nums">
                        {done}/{STAGES.length}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-black/50">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${pct}%`, backgroundColor: mod.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Category Filter Tabs */}
          <div className="mb-4 flex flex-wrap gap-1.5">
            {CATEGORY_TABS.map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setFilter(tab.id)}
                  className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[#e0a83e] bg-[#e0a83e] text-[#17130d]'
                      : 'border-[#463b2d] bg-[#211b15] text-[#cbbda4] hover:border-[#8f7446] hover:text-white'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Medals Grid */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredMedals.map((medal) => {
              const earned = progress.medals.includes(medal.id);
              return (
                <div
                  key={medal.id}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 transition-colors ${
                    earned
                      ? 'border-[#b4832c] bg-gradient-to-br from-[#2d2213] to-[#1f1911]'
                      : 'border-[#332b22] bg-[#181410] opacity-70'
                  }`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                      earned
                        ? 'border-[#e0a83e] bg-[#3b2c15] text-[#fbbf24]'
                        : 'border-[#3d342a] bg-[#201b15] text-[#6d6150]'
                    }`}
                  >
                    {earned ? <CheckCircle2 className="h-5 w-5" /> : <Award className="h-5 w-5" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`truncate text-sm font-bold ${
                          earned ? 'text-[#fde68a]' : 'text-[#cbbda4]'
                        }`}
                      >
                        {medal.name}
                      </span>
                      <span className="shrink-0 font-mono text-[9px] uppercase tracking-wider text-[#9c8c72]">
                        {medal.category}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs leading-snug text-[#b9aa92]">{medal.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
