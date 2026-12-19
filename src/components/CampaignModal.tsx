import React, { useMemo, useState } from 'react';
import {
  Award,
  ChevronLeft,
  Coins,
  Hammer,
  Lock,
  Play,
  RotateCcw,
  Shield,
  Skull,
  Sparkles,
  Star,
  Swords,
  X,
} from 'lucide-react';
import { Difficulty, SavedProgress, StageConfig } from '../game/types';
import {
  CHAPTERS,
  DIFFICULTY_MODIFIERS,
  DIFFICULTY_ORDER,
  getUnitUnlockedByStage,
  MEDALS,
  meetsDifficulty,
  STAGE_TWIST_META,
  STAGES,
  UNIT_STATS,
} from '../game/units';
import { UnitIcon } from './UnitIcon';

interface CampaignModalProps {
  progress: SavedProgress;
  difficulty: Difficulty;
  onChangeDifficulty: (d: Difficulty) => void;
  onLaunchStage: (stageIndex: number) => void;
  onOpenUpgrades: () => void;
  onOpenSkillTree: () => void;
  onOpenAchievements: () => void;
  onClose: () => void;
}

export const CampaignModal: React.FC<CampaignModalProps> = ({
  progress,
  difficulty,
  onChangeDifficulty,
  onLaunchStage,
  onOpenUpgrades,
  onOpenSkillTree,
  onOpenAchievements,
  onClose,
}) => {
  const [activeChapterId, setActiveChapterId] = useState<1 | 2 | 3 | 4 | null>(null);
  const [selectedStageId, setSelectedStageId] = useState<number>(1);

  const chapterClearedCounts = useMemo(() => {
    const counts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0 };
    for (const s of STAGES) {
      if (progress.clearedStages.includes(s.id)) {
        counts[s.chapterId] = (counts[s.chapterId] ?? 0) + 1;
      }
    }
    return counts;
  }, [progress.clearedStages]);

  const isChapterUnlocked = (chapterId: 1 | 2 | 3 | 4): boolean => {
    if (chapterId === 1) return true;
    return (chapterClearedCounts[chapterId - 1] ?? 0) >= 10;
  };

  const totalStars = useMemo(
    () => Object.values(progress.stageStars).reduce((acc, s) => acc + s, 0),
    [progress.stageStars]
  );

  const isStageUnlocked = (stage: StageConfig): boolean => {
    if (stage.id === 1) return true;
    return progress.clearedStages.includes(stage.id - 1);
  };

  const openChapter = (chapterId: 1 | 2 | 3 | 4) => {
    if (!isChapterUnlocked(chapterId)) return;
    setActiveChapterId(chapterId);
    const chapterStages = STAGES.filter((s) => s.chapterId === chapterId);
    const firstUncleared = chapterStages.find((s) => !progress.clearedStages.includes(s.id) && isStageUnlocked(s));
    const fallback = firstUncleared ?? chapterStages[chapterStages.length - 1] ?? chapterStages[0];
    setSelectedStageId(fallback.id);
  };

  const activeChapter = activeChapterId ? CHAPTERS.find((c) => c.id === activeChapterId) ?? null : null;
  const chapterStages = activeChapter ? STAGES.filter((s) => s.chapterId === activeChapter.id) : [];
  const selectedStage =
    chapterStages.find((s) => s.id === selectedStageId) ?? chapterStages[0] ?? STAGES[0];
  const selectedStageIndex = STAGES.findIndex((s) => s.id === selectedStage.id);
  const selectedUnlocked = isStageUnlocked(selectedStage);
  const selectedCleared = progress.clearedStages.includes(selectedStage.id);
  const selectedStars = progress.stageStars[selectedStage.id] ?? 0;
  const selectedTwist = STAGE_TWIST_META[selectedStage.twist ?? 'standard'];
  const diffMeta = DIFFICULTY_MODIFIERS[difficulty];

  return (
    <div className="ui-modal-backdrop safe-top safe-bottom safe-x absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6">
      <div className="ui-modal-panel flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#725f46] bg-[#1a1510] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3a3126] bg-[#15110d] px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            {activeChapter ? (
              <button
                onClick={() => setActiveChapterId(null)}
                className="flex h-8 items-center gap-1 rounded-lg border border-[#524636] bg-[#241d16] px-2.5 text-xs font-semibold text-[#e8dcc7] transition-colors hover:border-[#e0a83e] hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Chapters
              </button>
            ) : null}
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-[#f7e9cb] sm:text-xl">
                {activeChapter ? activeChapter.title : 'Campaign'}
              </h2>
              <p className="text-[11px] text-[#b9a88e]">
                {activeChapter
                  ? activeChapter.subtitle
                  : '4 chapters · 40 levels · no passive gold — out-mine and out-smart the foe.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden items-center gap-1.5 rounded-lg border border-[#4a3f30] bg-[#211b15] px-2.5 py-1 font-mono text-xs text-[#fde68a] sm:flex">
              <Star className="h-3.5 w-3.5 fill-[#fbbf24] text-[#fbbf24]" />
              <span>{totalStars}/120</span>
            </div>
            <button
              onClick={onOpenAchievements}
              className="flex items-center gap-1.5 rounded-lg border border-[#6e5a3e] bg-[#241e16] px-2.5 py-1.5 text-xs font-semibold text-[#fde68a] transition-colors hover:border-[#e0a83e]"
            >
              <Award className="h-3.5 w-3.5 text-[#fbbf24]" />
              <span className="hidden sm:inline">Achievements</span>
              <span className="font-mono text-[10px] text-[#cbbda4]">
                {progress.medals.length}/{MEDALS.length}
              </span>
            </button>
            <button
              onClick={onOpenUpgrades}
              className="flex items-center gap-1.5 rounded-lg border border-[#b45309] bg-[#2a1f12] px-3 py-1.5 text-xs font-semibold text-[#fde68a] transition-colors hover:bg-[#3b2b18]"
            >
              <Hammer className="h-3.5 w-3.5 text-[#fbbf24]" />
              <span className="hidden sm:inline">Upgrades</span>
              <span className="rounded bg-[#e0a83e] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#17130d]">
                {progress.upgradePoints}
              </span>
            </button>
            <button
              onClick={onOpenSkillTree}
              className="hidden items-center gap-1.5 rounded-lg border border-[#5c4e3c] bg-[#221c15] px-3 py-1.5 text-xs font-semibold text-[#f3e6cb] transition-colors hover:border-[#e0a83e] sm:flex"
            >
              <Sparkles className="h-3.5 w-3.5 text-[#fbbf24]" />
              <span>Skills ({progress.skillPoints})</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Close Campaign"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#4a3f30] bg-[#231d16] text-[#d4c8b4] hover:border-[#e0a83e] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="scrollbar-thin flex-1 overflow-y-auto p-4 sm:p-6">
          {!activeChapter ? (
            <div className="flex flex-col gap-5">
              {/* 4 Chapter Cards */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {CHAPTERS.map((chapter) => {
                  const unlocked = isChapterUnlocked(chapter.id);
                  const clearedCount = chapterClearedCounts[chapter.id] ?? 0;
                  const chapterStars = STAGES.filter((s) => s.chapterId === chapter.id).reduce(
                    (sum, s) => sum + (progress.stageStars[s.id] ?? 0),
                    0
                  );

                  return (
                    <div
                      key={chapter.id}
                      className={`group relative flex flex-col justify-between overflow-hidden rounded-xl border bg-gradient-to-br p-5 transition-all ${chapter.bannerGradient} ${
                        unlocked
                          ? 'border-[#6b5941] hover:border-[#e0a83e]'
                          : 'border-[#3c342b] opacity-75'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#fde68a]">
                            {chapter.storyTheme}
                          </span>
                          {unlocked ? (
                            <span className="flex items-center gap-1 font-mono text-xs font-bold text-[#fbbf24]">
                              <Star className="h-3.5 w-3.5 fill-[#fbbf24]" />
                              {chapterStars}/30
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 text-xs font-semibold text-[#fca5a5]">
                              <Lock className="h-3.5 w-3.5" />
                              Locked
                            </span>
                          )}
                        </div>
                        <h3 className="mt-1.5 font-display text-xl font-extrabold text-[#faf2df]">
                          {chapter.title}
                        </h3>
                        <p className="text-xs font-medium text-[#d8c7ab]">{chapter.subtitle}</p>
                        <p className="mt-3 text-xs leading-relaxed text-[#e6dac6]/90">
                          {chapter.story}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                        <div className="flex-1">
                          <div className="flex items-center justify-between text-[11px] font-semibold text-[#e6dac6]">
                            <span>Progress</span>
                            <span className="font-mono tabular-nums">{clearedCount}/10 Levels</span>
                          </div>
                          <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-black/45">
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${(clearedCount / 10) * 100}%`,
                                backgroundColor: chapter.accentHex,
                              }}
                            />
                          </div>
                        </div>

                        <button
                          onClick={() => openChapter(chapter.id)}
                          disabled={!unlocked}
                          className={`flex shrink-0 items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-bold transition-all ${
                            unlocked
                              ? 'bg-[#e0a83e] text-[#17130d] hover:bg-[#f5b947]'
                              : 'cursor-not-allowed bg-[#2c251d] text-[#8d7e6a]'
                          }`}
                        >
                          {unlocked ? (
                            <>
                              <Swords className="h-3.5 w-3.5" />
                              Enter Chapter
                            </>
                          ) : (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              Clear Ch.{chapter.id - 1}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Compact Achievements Banner */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#453b2e] bg-[#16120e] px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <Award className="h-5 w-5 text-[#fbbf24]" />
                  <div>
                    <div className="text-sm font-bold text-[#f4e5c6]">
                      Campaign & Hardness Achievements
                    </div>
                    <div className="text-xs text-[#b8a78c]">
                      {progress.medals.length}/{MEDALS.length} unlocked across 5 hardness levels & 4 chapters
                    </div>
                  </div>
                </div>
                <button
                  onClick={onOpenAchievements}
                  className="rounded-lg border border-[#a1782e] bg-[#2a2013] px-3.5 py-1.5 text-xs font-bold text-[#fde68a] hover:bg-[#3a2c18]"
                >
                  View All {MEDALS.length} Medals
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Story Scroll Strip + 5-Tier Hardness Picker */}
              <div
                className={`rounded-xl border border-[#594a36] bg-gradient-to-r p-4 ${activeChapter.bannerGradient}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-[#fde68a]">
                    {activeChapter.storyTheme}
                  </span>
                  <div className="flex flex-wrap items-center gap-1 rounded-lg border border-white/15 bg-black/40 p-0.5">
                    {DIFFICULTY_ORDER.map((d) => {
                      const mod = DIFFICULTY_MODIFIERS[d];
                      const active = difficulty === d;
                      return (
                        <button
                          key={d}
                          onClick={() => onChangeDifficulty(d)}
                          className={`rounded-md px-2 py-1 text-[10px] font-semibold transition-colors sm:px-2.5 sm:text-[11px] ${
                            active
                              ? 'bg-[#f5ebd6] font-bold text-[#17130d]'
                              : 'text-[#d8c7ab] hover:text-white'
                          }`}
                        >
                          {mod.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#f0e4cf]">{activeChapter.story}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3 font-mono text-[10px] text-[#e5d8c2]">
                  <span>
                    Hardness: <strong style={{ color: diffMeta.color }}>{diffMeta.label}</strong>
                  </span>
                  <span>Enemy HP ×{diffMeta.enemyHpMult.toFixed(2)}</span>
                  <span>Enemy Gold ×{diffMeta.enemyGoldMult.toFixed(2)}</span>
                  <span>AI Smarts {Math.round(diffMeta.smartAiChance * 100)}%</span>
                  {diffMeta.rewardBonusPts > 0 && (
                    <span className="font-bold text-[#fde047]">
                      +{diffMeta.rewardBonusPts} Bonus Skill {diffMeta.rewardBonusPts === 1 ? 'Pt' : 'Pts'}
                    </span>
                  )}
                </div>
              </div>

              {/* Levels Grid + Selected Stage Intel */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.55fr_1fr]">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  {chapterStages.map((stage) => {
                    const unlocked = isStageUnlocked(stage);
                    const cleared = progress.clearedStages.includes(stage.id);
                    const stars = progress.stageStars[stage.id] ?? 0;
                    const active = selectedStage.id === stage.id;
                    const stageDiffs = progress.stageClearsByDifficulty[stage.id] ?? [];
                    const clearedAtCurrent = stageDiffs.some((c) => meetsDifficulty(c, difficulty));
                    const twistInfo = STAGE_TWIST_META[stage.twist ?? 'standard'];

                    return (
                      <button
                        key={stage.id}
                        onClick={() => setSelectedStageId(stage.id)}
                        className={`relative flex flex-col items-start rounded-xl border p-2.5 text-left transition-all ${
                          active
                            ? 'border-[#e0a83e] bg-[#2e2418] ring-1 ring-[#e0a83e]/50'
                            : unlocked
                              ? cleared
                                ? 'border-[#6f5a38] bg-[#231d15] hover:border-[#d4a03a]'
                                : 'border-[#544636] bg-[#201a14] hover:border-[#c99b44]'
                              : 'border-[#332b23] bg-[#16120e] opacity-60'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span className="font-mono text-[10px] font-bold text-[#c7b392]">
                            Lv.{stage.chapterLevel}
                          </span>
                          {!unlocked ? (
                            <Lock className="h-3 w-3 text-[#7a6d5c]" />
                          ) : stage.hasBoss ? (
                            <Skull className="h-3 w-3 text-[#f472b6]" />
                          ) : clearedAtCurrent ? (
                            <span
                              className="font-mono text-[10px] font-bold"
                              style={{ color: diffMeta.color }}
                              title={`Cleared on ${diffMeta.label}+`}
                            >
                              ✓
                            </span>
                          ) : cleared ? (
                            <span className="font-mono text-[10px] font-bold text-[#34d399]">•</span>
                          ) : null}
                        </div>

                        <div className="mt-1 line-clamp-2 text-[11px] font-bold leading-snug text-[#f6e8c8]">
                          {stage.name}
                        </div>

                        {stage.twist && stage.twist !== 'standard' && (
                          <div
                            className="mt-0.5 truncate font-mono text-[8px] font-semibold uppercase"
                            style={{ color: twistInfo.color }}
                          >
                            {twistInfo.label}
                          </div>
                        )}

                        <div className="mt-auto flex w-full items-center justify-between gap-1 pt-2">
                          <div className="flex items-center gap-0.5">
                            {[1, 2, 3].map((idx) => (
                              <Star
                                key={idx}
                                className={`h-3 w-3 ${
                                  idx <= stars
                                    ? 'fill-[#fbbf24] text-[#fbbf24]'
                                    : 'text-[#473c2f]'
                                }`}
                              />
                            ))}
                          </div>
                          {getUnitUnlockedByStage(stage.id) && (
                            <span
                              title={`Unlocks ${UNIT_STATS[getUnitUnlockedByStage(stage.id)!].name}`}
                              className="flex h-5 w-5 items-center justify-center rounded bg-[#ede3cc]/90 ring-1 ring-[#78613c]"
                            >
                              <UnitIcon unitId={getUnitUnlockedByStage(stage.id)!} className="h-4 w-4" />
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Level Briefing Card */}
                <div className="flex flex-col justify-between rounded-xl border border-[#594a36] bg-[#211b14] p-4">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#fbbf24]">
                        Ch.{selectedStage.chapterId} · Lv.{selectedStage.chapterLevel}
                      </span>
                      {selectedStage.hasBoss ? (
                        <span className="flex items-center gap-1 font-mono text-[10px] font-bold text-[#f472b6]">
                          <Skull className="h-3 w-3" />
                          Boss
                        </span>
                      ) : selectedStage.twist && selectedStage.twist !== 'standard' ? (
                        <span
                          className="font-mono text-[10px] font-bold"
                          style={{ color: selectedTwist.color }}
                        >
                          {selectedTwist.label}
                        </span>
                      ) : null}
                    </div>
                    <h3 className="mt-1 font-display text-xl font-extrabold text-[#faf2df]">
                      {selectedStage.name}
                    </h3>
                    <p className="text-xs font-medium text-[#cbbda4]">{selectedStage.subtitle}</p>
                    <p className="mt-2.5 rounded-lg border border-[#3d3327] bg-[#18140f] p-3 text-xs leading-relaxed text-[#e6dac6]">
                      {selectedStage.storyBeat}
                    </p>

                    {selectedStage.twist && selectedStage.twist !== 'standard' && (
                      <div className="mt-2 rounded-lg border border-white/10 bg-[#18130e] px-2.5 py-1.5 text-[11px]">
                        <span className="font-bold" style={{ color: selectedTwist.color }}>
                          {selectedTwist.label}:{' '}
                        </span>
                        <span className="text-[#d6c8b0]">{selectedTwist.desc}</span>
                      </div>
                    )}

                    <div className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
                      <div className="rounded-lg border border-[#382f25] bg-[#1a1510] p-2">
                        <div className="flex items-center gap-1 text-[10px] text-[#a8987e]">
                          <Coins className="h-3 w-3 text-[#fbbf24]" />
                          Start Gold (You / Foe)
                        </div>
                        <div className="mt-0.5 font-mono font-bold text-[#fde68a]">
                          {selectedStage.startingGold}g / {Math.round(selectedStage.enemyStartingGold * diffMeta.enemyGoldMult)}g
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#382f25] bg-[#1a1510] p-2">
                        <div className="flex items-center gap-1 text-[10px] text-[#a8987e]">
                          <Shield className="h-3 w-3 text-[#d97706]" />
                          Barrier · Miners
                        </div>
                        <div className="mt-0.5 font-mono font-bold text-[#f5ebd6]">
                          {selectedStage.barrierHp} · {selectedStage.enemyStartingMiners ?? 1} Foe
                        </div>
                      </div>
                    </div>

                    {/* Hardness Clear Dots */}
                    <div className="mt-2.5 flex items-center justify-between gap-1 rounded-lg border border-[#342b22] bg-[#17130e] px-2.5 py-1.5 text-[10px]">
                      <span className="text-[#a8987e]">Cleared On:</span>
                      <div className="flex items-center gap-1.5">
                        {DIFFICULTY_ORDER.map((d) => {
                          const hit = (progress.stageClearsByDifficulty[selectedStage.id] ?? []).some((c) =>
                            meetsDifficulty(c, d)
                          );
                          return (
                            <span
                              key={d}
                              title={`${DIFFICULTY_MODIFIERS[d].label}: ${hit ? 'Cleared' : 'Not cleared'}`}
                              className="h-2.5 w-2.5 rounded-full border border-white/20"
                              style={{
                                backgroundColor: hit ? DIFFICULTY_MODIFIERS[d].color : 'transparent',
                              }}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {getUnitUnlockedByStage(selectedStage.id) && (() => {
                      const unlockId = getUnitUnlockedByStage(selectedStage.id)!;
                      const unlockUnit = UNIT_STATS[unlockId];
                      return (
                        <div className="mt-2.5 flex items-center gap-2.5 rounded-lg border border-[#7c5d2c] bg-[#2a2013] px-2.5 py-2">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[#ede3cc]/95 shadow-inner">
                            <UnitIcon unitId={unlockId} className="h-8 w-8" />
                          </div>
                          <div className="min-w-0 flex-1 text-left">
                            <div className="font-mono text-[9px] font-bold uppercase tracking-wider text-[#fbbf24]">
                              {selectedCleared ? 'Soldier Unlocked' : 'First-Clear Unlock'}
                            </div>
                            <div className="truncate text-xs font-bold text-[#faf2df]">
                              {unlockUnit.name}
                            </div>
                            <div className="truncate text-[10px] text-[#d6c4a8]">
                              {unlockUnit.roleTitle} · {unlockUnit.price}g
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                  </div>

                  <button
                    onClick={() => onLaunchStage(selectedStageIndex)}
                    disabled={!selectedUnlocked}
                    className={`mt-4 flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-bold transition-all ${
                      selectedUnlocked
                        ? 'bg-[#e0a83e] text-[#17130d] hover:bg-[#f5b947]'
                        : 'cursor-not-allowed border border-[#3d352a] bg-[#1a1511] text-[#7c6e5b]'
                    }`}
                  >
                    {!selectedUnlocked ? (
                      <>
                        <Lock className="h-4 w-4" />
                        Locked Level
                      </>
                    ) : selectedCleared ? (
                      <>
                        <RotateCcw className="h-4 w-4" />
                        Replay ({diffMeta.label})
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-current" />
                        Start ({diffMeta.label})
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
