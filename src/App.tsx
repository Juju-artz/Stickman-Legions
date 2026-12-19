/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Coins,
  Crosshair,
  FastForward,
  Flag,
  Flame,
  Gamepad2,
  Hammer,
  Infinity as InfinityIcon,
  Lock,
  Map as MapIcon,
  Megaphone,
  Pause,
  Play,
  RotateCcw,
  Shield,
  ShieldOff,
  Skull,
  Sparkles,
  Star,
  Swords,
  Trash2,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { AchievementsModal } from './components/AchievementsModal';
import { CampaignModal } from './components/CampaignModal';
import { RosterModal } from './components/RosterModal';
import { SkillTreeModal } from './components/SkillTreeModal';
import { UnitIcon } from './components/UnitIcon';
import { UnitPreviewCanvas } from './components/UnitPreviewCanvas';
import { UpgradesModal } from './components/UpgradesModal';
import { soundEngine } from './game/audio';
import { BattleEngine } from './game/battleEngine';
import {
  ArmyStance,
  BattleSummary,
  Difficulty,
  GameMode,
  GameScreen,
  HudSnapshot,
  SavedProgress,
  SkillId,
  SpellId,
  Team,
  UnitId,
  UpgradeState,
} from './game/types';
import {
  DIFFICULTY_MODIFIERS,
  getMinerTripGold,
  getUnlockLevelForUnit,
  isUnitUnlocked,
  MAX_ARMY_CAPACITY,
  MAX_BARRIER_ARCHERS,
  MAX_BARRIER_HP_LEVEL,
  MAX_UNIT_LEVEL,
  MEDALS,
  meetsDifficulty,
  MINER_MINE_DURATION,
  SKILL_NODES,
  SPECIALIST_UNITS,
  SPELL_CONFIG,
  STAGE_TWIST_META,
  STAGES,
  UNIT_ORDER,
  UNIT_STATS,
  VANGUARD_UNITS,
} from './game/units';

const STORAGE_KEY = 'stickman_legions_progress_v3';
const LEGACY_STORAGE_KEY = 'stickman_legions_progress_v2';

const INITIAL_PROGRESS: SavedProgress = {
  bestTimes: {},
  clearedStages: [],
  stageStars: {},
  stageClearsByDifficulty: {},
  totalWins: 0,
  totalMinedGold: 0,
  arcaneDefeated: 0,
  bestEndlessWave: 0,
  muted: false,
  skillPoints: 2,
  unlockedSkills: [],
  upgradePoints: 1,
  barrierHpLevel: 1,
  barrierArcherCount: 1,
  unitLevels: {},
  medals: [],
};

const SPELL_ORDER: SpellId[] = ['arrow_volley', 'rally_horn', 'meteor_strike'];

function makeEmptyCooldowns(): Record<UnitId, number> {
  const m = {} as Record<UnitId, number>;
  for (const id of [...UNIT_ORDER, 'miner', 'warlord'] as UnitId[]) m[id] = 0;
  return m;
}

function makeEmptySpellCooldowns(): Record<SpellId, number> {
  return { arrow_volley: 0, rally_horn: 0, meteor_strike: 0 };
}

function loadProgress(): SavedProgress {
  try {
    const raw = localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_STORAGE_KEY);
    if (!raw) return INITIAL_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      bestTimes: parsed.bestTimes ?? {},
      clearedStages: Array.isArray(parsed.clearedStages) ? parsed.clearedStages : [],
      stageStars: parsed.stageStars ?? {},
      stageClearsByDifficulty: parsed.stageClearsByDifficulty ?? {},
      totalWins: typeof parsed.totalWins === 'number' ? parsed.totalWins : 0,
      totalMinedGold: typeof parsed.totalMinedGold === 'number' ? parsed.totalMinedGold : 0,
      arcaneDefeated: typeof parsed.arcaneDefeated === 'number' ? parsed.arcaneDefeated : 0,
      bestEndlessWave: typeof parsed.bestEndlessWave === 'number' ? parsed.bestEndlessWave : 0,
      muted: Boolean(parsed.muted),
      skillPoints: typeof parsed.skillPoints === 'number' ? parsed.skillPoints : 2,
      unlockedSkills: Array.isArray(parsed.unlockedSkills) ? (parsed.unlockedSkills as SkillId[]) : [],
      upgradePoints: typeof parsed.upgradePoints === 'number' ? parsed.upgradePoints : 1,
      barrierHpLevel: typeof parsed.barrierHpLevel === 'number' ? Math.max(1, Math.min(MAX_BARRIER_HP_LEVEL, parsed.barrierHpLevel)) : 1,
      barrierArcherCount: typeof parsed.barrierArcherCount === 'number' ? Math.max(1, Math.min(MAX_BARRIER_ARCHERS, parsed.barrierArcherCount)) : 1,
      unitLevels: parsed.unitLevels ?? {},
      medals: Array.isArray(parsed.medals) ? parsed.medals : [],
    };
  } catch {
    return INITIAL_PROGRESS;
  }
}

function saveProgress(progress: SavedProgress) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${r.toString().padStart(2, '0')}`;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<BattleEngine | null>(null);
  const dragStateRef = useRef<{ active: boolean; lastX: number; totalMove: number }>({
    active: false,
    lastX: 0,
    totalMove: 0,
  });
  const minimapRef = useRef<HTMLDivElement | null>(null);
  const [cameraThumb, setCameraThumb] = useState({ leftPct: 0, widthPct: 65 });

  const [progress, setProgress] = useState<SavedProgress>(() => loadProgress());
  const [screen, setScreen] = useState<GameScreen>('TITLE_MENU');
  const [mode, setMode] = useState<GameMode>('campaign');
  const [selectedStage, setSelectedStage] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>('standard');
  const [rosterOpen, setRosterOpen] = useState(false);
  const [skillTreeOpen, setSkillTreeOpen] = useState(false);
  const [playPickerOpen, setPlayPickerOpen] = useState(false);
  const [campaignOpen, setCampaignOpen] = useState(false);
  const [upgradesOpen, setUpgradesOpen] = useState(false);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [rosterUnit, setRosterUnit] = useState<UnitId>('ironblade');
  const [summary, setSummary] = useState<BattleSummary | null>(null);
  const [hud, setHud] = useState<HudSnapshot>({
    gold: 210,
    enemyGold: 110,
    playerStatueHp: 1100,
    playerStatueMaxHp: 1100,
    playerBarrierHp: 550,
    playerBarrierMaxHp: 550,
    playerBarrierBreached: false,
    enemyStatueHp: 1100,
    enemyStatueMaxHp: 1100,
    enemyBarrierHp: 460,
    enemyBarrierMaxHp: 460,
    enemyBarrierBreached: false,
    elapsedSeconds: 0,
    playerUnitCount: 0,
    minerCount: 0,
    enemyMinerCount: 0,
    enemyUnitCount: 0,
    armyCapacity: 0,
    maxArmyCapacity: MAX_ARMY_CAPACITY,
    stance: 'attack',
    cooldowns: makeEmptyCooldowns(),
    spellCooldowns: makeEmptySpellCooldowns(),
    controlledUnit: null,
    rallyActive: false,
    bossHp: null,
    stageId: 1,
    chapterId: 1,
    chapterLevel: 1,
    stageName: STAGES[0].name,
    stageTwist: 'standard',
    difficulty: 'standard',
    waveNumber: 1,
    speedMultiplier: 1,
    showRanges: false,
    sandboxSpawnTeam: 'player',
  });

  const currentUpgrades: UpgradeState = {
    barrierHpLevel: progress.barrierHpLevel,
    barrierArcherCount: progress.barrierArcherCount,
    unitLevels: progress.unitLevels,
  };

  useEffect(() => {
    soundEngine.muted = progress.muted;
  }, [progress.muted]);

  useEffect(() => {
    return soundEngine.attachGlobalUnlock();
  }, []);

  useEffect(() => {
    engineRef.current?.setUnlockedSkills(progress.unlockedSkills);
  }, [progress.unlockedSkills]);

  useEffect(() => {
    engineRef.current?.setUpgrades({
      barrierHpLevel: progress.barrierHpLevel,
      barrierArcherCount: progress.barrierArcherCount,
      unitLevels: progress.unitLevels,
    });
  }, [progress.barrierHpLevel, progress.barrierArcherCount, progress.unitLevels]);

  useEffect(() => {
    engineRef.current?.setClearedStages(progress.clearedStages);
  }, [progress.clearedStages]);

  const handleGameOver = useCallback((result: BattleSummary) => {
    setScreen('GAME_OVER');
    setProgress((prev) => {
      const nextMedals = new Set(prev.medals);
      const nextTotalMined = prev.totalMinedGold + Math.max(0, result.goldMined ?? 0);
      const nextArcaneDefeated = prev.arcaneDefeated + Math.max(0, result.arcaneDefeated ?? 0);

      if (nextTotalMined >= 1000) nextMedals.add('gold_miner_pro');
      if (nextArcaneDefeated >= 25) nextMedals.add('mage_slayer');
      if (prev.unlockedSkills.length >= 12) nextMedals.add('roots_master');

      if (result.mode === 'endless') {
        const nextBestWave = Math.max(prev.bestEndlessWave, result.wavesReached);
        if (nextBestWave >= 10) nextMedals.add('endless_10');
        if (nextBestWave >= 20) nextMedals.add('endless_20');
        const newAchievements = Array.from(nextMedals).filter((id) => !prev.medals.includes(id));
        if (newAchievements.length > 0) soundEngine.playAchievementUnlock();
        setSummary({ ...result, isFirstClear: false, upgradePointsEarned: 0, newAchievements });

        const updated: SavedProgress = {
          ...prev,
          bestEndlessWave: nextBestWave,
          totalMinedGold: nextTotalMined,
          arcaneDefeated: nextArcaneDefeated,
          skillPoints: prev.skillPoints + result.skillPointsEarned,
          medals: Array.from(nextMedals),
        };
        saveProgress(updated);
        return updated;
      }

      if (result.winner === 'player') {
        const isFirstClear = !prev.clearedStages.includes(result.stageId);
        const upgradePointsEarned = isFirstClear ? result.upgradePointsEarned : 0;
        const prevDiffClears = prev.stageClearsByDifficulty[result.stageId] ?? [];
        const isFirstAtDiff = !prevDiffClears.includes(result.difficulty);
        const skillPointsEarned = isFirstClear
          ? result.skillPointsEarned
          : isFirstAtDiff
            ? DIFFICULTY_MODIFIERS[result.difficulty].rewardBonusPts
            : 0;

        const nextDiffClears = isFirstAtDiff ? [...prevDiffClears, result.difficulty] : prevDiffClears;
        const nextStageClearsByDiff: Record<number, Difficulty[]> = {
          ...prev.stageClearsByDifficulty,
          [result.stageId]: nextDiffClears,
        };

        const nextCleared = isFirstClear ? [...prev.clearedStages, result.stageId] : prev.clearedStages;
        const prevBest = prev.bestTimes[result.stageId];
        const nextBest =
          prevBest === undefined ? result.elapsedSeconds : Math.min(prevBest, result.elapsedSeconds);
        const prevStars = prev.stageStars[result.stageId] ?? 0;
        const bestStars = Math.max(prevStars, result.starsEarned) as 1 | 2 | 3;
        const nextStars =
          result.starsEarned > 0
            ? { ...prev.stageStars, [result.stageId]: bestStars }
            : prev.stageStars;

        // Campaign & Combat medals
        nextMedals.add('first_victory');
        if (result.barrierHeld) nextMedals.add('ironwall');
        if (result.playerStatueHp / Math.max(1, result.playerStatueMaxHp) >= 0.95) {
          nextMedals.add('flawless_statue');
        }
        if ((result.spellsCast ?? 0) >= 3) nextMedals.add('spell_master');
        if ((result.goldMined ?? 0) >= 250) nextMedals.add('rich_harvest');

        if (meetsDifficulty(result.difficulty, 'hard')) nextMedals.add('first_hard');
        if (meetsDifficulty(result.difficulty, 'veteran')) nextMedals.add('first_veteran');
        if (meetsDifficulty(result.difficulty, 'nightmare')) nextMedals.add('first_nightmare');

        if (STAGES.filter((s) => s.chapterId === 1).every((s) => nextCleared.includes(s.id))) {
          nextMedals.add('chapter_1');
        }
        if (STAGES.filter((s) => s.chapterId === 2).every((s) => nextCleared.includes(s.id))) {
          nextMedals.add('chapter_2');
        }
        if (STAGES.filter((s) => s.chapterId === 3).every((s) => nextCleared.includes(s.id))) {
          nextMedals.add('chapter_3');
        }
        if (STAGES.filter((s) => s.chapterId === 4).every((s) => nextCleared.includes(s.id))) {
          nextMedals.add('chapter_4');
        }
        if (STAGES.every((s) => nextCleared.includes(s.id))) {
          nextMedals.add('all_chapters');
        }

        // Every-level-on-hardness achievements
        const allClearedAt = (req: Difficulty) =>
          STAGES.every((s) => (nextStageClearsByDiff[s.id] ?? []).some((c) => meetsDifficulty(c, req)));
        if (allClearedAt('recruit')) nextMedals.add('clear_recruit_all');
        if (allClearedAt('standard')) nextMedals.add('clear_standard_all');
        if (allClearedAt('hard')) nextMedals.add('clear_hard_all');
        if (allClearedAt('veteran')) nextMedals.add('clear_veteran_all');
        if (allClearedAt('nightmare')) nextMedals.add('clear_nightmare_all');

        const totalStars = Object.values(nextStars).reduce((sum, s) => sum + s, 0);
        if (totalStars >= 30) nextMedals.add('star_master');
        if (totalStars >= 90) nextMedals.add('star_legend');

        const newAchievements = Array.from(nextMedals).filter((id) => !prev.medals.includes(id));
        if (newAchievements.length > 0) soundEngine.playAchievementUnlock();

        setSummary({
          ...result,
          isFirstClear,
          upgradePointsEarned,
          skillPointsEarned,
          newAchievements,
        });

        const updated: SavedProgress = {
          ...prev,
          totalWins: prev.totalWins + 1,
          totalMinedGold: nextTotalMined,
          arcaneDefeated: nextArcaneDefeated,
          clearedStages: nextCleared,
          stageStars: nextStars,
          stageClearsByDifficulty: nextStageClearsByDiff,
          bestTimes: { ...prev.bestTimes, [result.stageId]: nextBest },
          skillPoints: prev.skillPoints + skillPointsEarned,
          upgradePoints: prev.upgradePoints + upgradePointsEarned,
          medals: Array.from(nextMedals),
        };
        saveProgress(updated);
        return updated;
      }

      const newAchievements = Array.from(nextMedals).filter((id) => !prev.medals.includes(id));
      if (newAchievements.length > 0) soundEngine.playAchievementUnlock();
      setSummary({ ...result, isFirstClear: false, upgradePointsEarned: 0, newAchievements });
      if (
        nextTotalMined !== prev.totalMinedGold ||
        nextArcaneDefeated !== prev.arcaneDefeated ||
        newAchievements.length > 0
      ) {
        const updated: SavedProgress = {
          ...prev,
          totalMinedGold: nextTotalMined,
          arcaneDefeated: nextArcaneDefeated,
          medals: Array.from(nextMedals),
        };
        saveProgress(updated);
        return updated;
      }
      return prev;
    });
  }, []);

  const handleBonusSkillPoint = useCallback((points: number) => {
    if (points <= 0) return;
    setProgress((prev) => {
      const updated: SavedProgress = { ...prev, skillPoints: prev.skillPoints + points };
      saveProgress(updated);
      return updated;
    });
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new BattleEngine(canvas, {
      onHudUpdate: (snap) => {
        setHud(snap);
        const bounds = engine.getCameraBounds();
        const widthPct = Math.min(100, (bounds.viewWidth / bounds.worldWidth) * 100);
        const leftPct = Math.max(0, Math.min(100 - widthPct, (bounds.cameraX / bounds.worldWidth) * 100));
        setCameraThumb({ leftPct, widthPct });
      },
      onGameOver: handleGameOver,
      onBonusSkillPoint: handleBonusSkillPoint,
    });
    engineRef.current = engine;
    engine.startLoop();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [handleGameOver, handleBonusSkillPoint]);

  // Hotkeys: 1-9 & 0 recruit combat units, M miner, Q/W/E spells, R ranges, P/Esc pause or release control
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (rosterOpen) {
        if (e.code === 'Escape') {
          setRosterOpen(false);
          if (screen === 'PLAYING') engineRef.current?.setPaused(false);
        }
        return;
      }
      if (skillTreeOpen) {
        if (e.code === 'Escape') {
          setSkillTreeOpen(false);
          if (screen === 'PLAYING') engineRef.current?.setPaused(false);
        }
        return;
      }
      if (upgradesOpen) {
        if (e.code === 'Escape') {
          setUpgradesOpen(false);
          if (screen === 'PLAYING') engineRef.current?.setPaused(false);
        }
        return;
      }
      if (achievementsOpen) {
        if (e.code === 'Escape') {
          setAchievementsOpen(false);
          if (screen === 'PLAYING') engineRef.current?.setPaused(false);
        }
        return;
      }
      if (campaignOpen) {
        if (e.code === 'Escape') setCampaignOpen(false);
        return;
      }
      if (screen !== 'PLAYING' && screen !== 'PAUSED') return;

      if (e.code === 'Escape' && screen === 'PLAYING' && hud.controlledUnit) {
        engineRef.current?.releaseControl();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        const nextPaused = screen === 'PLAYING';
        setScreen(nextPaused ? 'PAUSED' : 'PLAYING');
        engineRef.current?.setPaused(nextPaused);
        return;
      }

      if (screen !== 'PLAYING') return;

      if (e.key >= '1' && e.key <= '9') {
        const unitId = UNIT_ORDER[Number(e.key) - 1];
        if (unitId) engineRef.current?.recruitUnit(unitId);
      } else if (e.key === '0') {
        const unitId = UNIT_ORDER[9];
        if (unitId) engineRef.current?.recruitUnit(unitId);
      } else if (e.code === 'KeyM') {
        engineRef.current?.recruitUnit('miner');
      } else if (e.code === 'KeyQ') {
        engineRef.current?.castSpell('arrow_volley');
      } else if (e.code === 'KeyW') {
        engineRef.current?.castSpell('rally_horn');
      } else if (e.code === 'KeyE') {
        engineRef.current?.castSpell('meteor_strike');
      } else if (e.code === 'KeyR') {
        engineRef.current?.setShowRanges(!hud.showRanges);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen, rosterOpen, skillTreeOpen, upgradesOpen, campaignOpen, achievementsOpen, hud.showRanges, hud.controlledUnit]);

  const startBattle = (stageIdx: number, nextMode: GameMode) => {
    setMode(nextMode);
    setSelectedStage(stageIdx);
    setSummary(null);
    setPlayPickerOpen(false);
    setCampaignOpen(false);
    setUpgradesOpen(false);
    setRosterOpen(false);
    setSkillTreeOpen(false);
    setAchievementsOpen(false);
    setScreen('PLAYING');
    engineRef.current?.startBattle(
      stageIdx,
      difficulty,
      nextMode,
      progress.unlockedSkills,
      currentUpgrades,
      progress.clearedStages
    );
  };

  const returnToTitle = () => {
    setScreen('TITLE_MENU');
    setSummary(null);
    setPlayPickerOpen(false);
    setCampaignOpen(false);
    setUpgradesOpen(false);
    setRosterOpen(false);
    setSkillTreeOpen(false);
    setAchievementsOpen(false);
    engineRef.current?.startDemo();
  };

  const togglePause = () => {
    if (screen === 'PLAYING') {
      setScreen('PAUSED');
      engineRef.current?.setPaused(true);
    } else if (screen === 'PAUSED') {
      setScreen('PLAYING');
      engineRef.current?.setPaused(false);
    }
  };

  const toggleMute = () => {
    setProgress((prev) => {
      const updated = { ...prev, muted: !prev.muted };
      soundEngine.muted = updated.muted;
      if (!updated.muted) {
        soundEngine.playTestChime();
      }
      saveProgress(updated);
      return updated;
    });
  };

  const handleUnlockSkill = (id: SkillId, cost: number) => {
    setProgress((prev) => {
      if (prev.unlockedSkills.includes(id) || prev.skillPoints < cost) return prev;
      const nextSkills = [...prev.unlockedSkills, id];
      const nextMedals = new Set(prev.medals);
      if (nextSkills.length >= 12 && !nextMedals.has('roots_master')) {
        nextMedals.add('roots_master');
        soundEngine.playAchievementUnlock();
      }
      const updated: SavedProgress = {
        ...prev,
        skillPoints: prev.skillPoints - cost,
        unlockedSkills: nextSkills,
        medals: Array.from(nextMedals),
      };
      saveProgress(updated);
      return updated;
    });
  };

  const handleResetSkills = () => {
    setProgress((prev) => {
      const refund = prev.unlockedSkills.reduce((sum, id) => {
        const node = SKILL_NODES.find((n) => n.id === id);
        return sum + (node?.cost ?? 0);
      }, 0);
      const updated: SavedProgress = {
        ...prev,
        skillPoints: prev.skillPoints + refund,
        unlockedSkills: [],
      };
      saveProgress(updated);
      return updated;
    });
  };

  const handleUpgradeBarrierHp = () => {
    setProgress((prev) => {
      if (prev.upgradePoints < 1 || prev.barrierHpLevel >= MAX_BARRIER_HP_LEVEL) return prev;
      const updated: SavedProgress = {
        ...prev,
        upgradePoints: prev.upgradePoints - 1,
        barrierHpLevel: prev.barrierHpLevel + 1,
      };
      saveProgress(updated);
      return updated;
    });
  };

  const handleUpgradeBarrierArchers = () => {
    setProgress((prev) => {
      if (prev.upgradePoints < 1 || prev.barrierArcherCount >= MAX_BARRIER_ARCHERS) return prev;
      const updated: SavedProgress = {
        ...prev,
        upgradePoints: prev.upgradePoints - 1,
        barrierArcherCount: prev.barrierArcherCount + 1,
      };
      saveProgress(updated);
      return updated;
    });
  };

  const handleUpgradeUnit = (unitId: UnitId) => {
    setProgress((prev) => {
      const currentLv = prev.unitLevels[unitId] ?? 1;
      if (prev.upgradePoints < 1 || currentLv >= MAX_UNIT_LEVEL) return prev;
      const updated: SavedProgress = {
        ...prev,
        upgradePoints: prev.upgradePoints - 1,
        unitLevels: { ...prev.unitLevels, [unitId]: currentLv + 1 },
      };
      saveProgress(updated);
      return updated;
    });
  };

  const handleResetUpgrades = () => {
    setProgress((prev) => {
      const refund =
        (prev.barrierHpLevel - 1) +
        (prev.barrierArcherCount - 1) +
        Object.values(prev.unitLevels).reduce((sum, lv) => sum + Math.max(0, (lv ?? 1) - 1), 0);
      const updated: SavedProgress = {
        ...prev,
        upgradePoints: prev.upgradePoints + refund,
        barrierHpLevel: 1,
        barrierArcherCount: 1,
        unitLevels: {},
      };
      saveProgress(updated);
      return updated;
    });
  };

  const openRosterWith = (unitId: UnitId = 'ironblade') => {
    setRosterUnit(unitId);
    setSkillTreeOpen(false);
    setUpgradesOpen(false);
    setRosterOpen(true);
    if (screen === 'PLAYING') engineRef.current?.setPaused(true);
  };

  const closeRoster = () => {
    setRosterOpen(false);
    if (screen === 'PLAYING') engineRef.current?.setPaused(false);
  };

  const openSkillTree = () => {
    setRosterOpen(false);
    setUpgradesOpen(false);
    setSkillTreeOpen(true);
    if (screen === 'PLAYING') engineRef.current?.setPaused(true);
  };

  const closeSkillTree = () => {
    setSkillTreeOpen(false);
    if (screen === 'PLAYING') engineRef.current?.setPaused(false);
  };

  const openUpgrades = () => {
    setRosterOpen(false);
    setSkillTreeOpen(false);
    setUpgradesOpen(true);
    if (screen === 'PLAYING') engineRef.current?.setPaused(true);
  };

  const closeUpgrades = () => {
    setUpgradesOpen(false);
    if (screen === 'PLAYING') engineRef.current?.setPaused(false);
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (screen !== 'PLAYING') return;
    dragStateRef.current = { active: true, lastX: e.clientX, totalMove: 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.active || screen !== 'PLAYING') return;
    const dx = e.clientX - dragStateRef.current.lastX;
    dragStateRef.current.lastX = e.clientX;
    dragStateRef.current.totalMove += Math.abs(dx);
    if (dragStateRef.current.totalMove > 4) {
      engineRef.current?.panBy(-dx * 1.2);
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragStateRef.current.active) return;
    const wasClick = dragStateRef.current.totalMove < 6;
    dragStateRef.current.active = false;
    if (wasClick && screen === 'PLAYING') {
      engineRef.current?.trySelectUnitAt(e.clientX, e.clientY);
    }
  };

  const handleMinimapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = minimapRef.current;
    if (!el || !engineRef.current) return;
    const rect = el.getBoundingClientRect();
    const frac = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    engineRef.current.setCameraFraction(frac);
  };

  const handleStance = (stance: ArmyStance) => engineRef.current?.setStance(stance);
  const handleSandboxTeam = (team: Team) => engineRef.current?.setSandboxSpawnTeam(team);

  const playerHpPct = Math.max(0, Math.min(100, (hud.playerStatueHp / Math.max(1, hud.playerStatueMaxHp)) * 100));
  const enemyHpPct = Math.max(0, Math.min(100, (hud.enemyStatueHp / Math.max(1, hud.enemyStatueMaxHp)) * 100));
  const playerWallPct = Math.max(0, Math.min(100, (hud.playerBarrierHp / Math.max(1, hud.playerBarrierMaxHp)) * 100));
  const enemyWallPct = Math.max(0, Math.min(100, (hud.enemyBarrierHp / Math.max(1, hud.enemyBarrierMaxHp)) * 100));
  const capPct = Math.max(0, Math.min(100, (hud.armyCapacity / Math.max(1, hud.maxArmyCapacity)) * 100));
  const capColor = capPct >= 90 ? '#ef4444' : capPct >= 70 ? '#f59e0b' : '#34d399';
  const totalStars = Object.values(progress.stageStars).reduce((sum, s) => sum + s, 0);

  const renderRecruitButton = (id: UnitId) => {
    const u = UNIT_STATS[id];
    const lv = progress.unitLevels[id] ?? 1;
    const unlocked = isUnitUnlocked(id, progress.clearedStages, mode);
    const reqLv = getUnlockLevelForUnit(id);
    const cd = hud.cooldowns[id] ?? 0;
    const canAfford = mode === 'sandbox' || hud.gold >= u.price;
    const hasCapacity = mode === 'sandbox' || hud.armyCapacity + u.capacity <= hud.maxArmyCapacity;
    const disabled = !unlocked || (mode !== 'sandbox' && (!canAfford || !hasCapacity || cd > 0));
    return (
      <button
        key={id}
        onClick={() => engineRef.current?.recruitUnit(id)}
        disabled={disabled}
        title={
          unlocked
            ? `${u.name} Lv.${lv} (${u.roleTitle}) — Price ${u.price}g, Cap ${u.capacity}, HP ${u.hp}, DPS ${u.dps}, AoE ${u.areaOfDamage}px, Range ${u.attackRange}px${!hasCapacity ? ' (Army full)' : ''}`
            : `${u.name} — Locked! Clear Chapter 1 Level ${reqLv - 1} to unlock.`
        }
        className={`land-unit-btn relative flex min-w-0 flex-col items-center justify-center gap-0.5 overflow-hidden rounded-lg border px-1 py-1 text-center transition-all duration-150 sm:flex-row sm:items-center sm:justify-start sm:gap-2 sm:px-2 sm:py-1.5 sm:text-left ${
          !unlocked
            ? 'cursor-not-allowed border-[#322b23] bg-[#14110e]/85 opacity-55'
            : disabled
              ? 'cursor-not-allowed border-[#3d352a] bg-[#1a1612]/80 opacity-55'
              : mode === 'sandbox' && hud.sandboxSpawnTeam === 'enemy'
                ? 'border-[#991b1b] bg-[#2a1919]/92 hover:border-[#ef4444] hover:bg-[#381e1e]'
                : 'border-[#5c4f3c] bg-[#221c16]/92 hover:border-[#e0a83e] hover:bg-[#2d251d]'
        }`}
      >
        {unlocked && mode !== 'sandbox' && cd > 0 && (
          <div
            className="pointer-events-none absolute inset-0 bg-black/55"
            style={{ transform: `scaleX(${cd})`, transformOrigin: 'left' }}
          />
        )}

        <div className="land-unit-icon relative flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-[#ede3cc]/95 shadow-inner sm:h-9 sm:w-9">
          <div className={!unlocked ? 'opacity-30 grayscale' : ''}>
            <UnitIcon unitId={id} className="h-6 w-6 sm:h-8 sm:w-8" />
          </div>
          {!unlocked ? (
            <span className="absolute inset-0 flex items-center justify-center rounded-md bg-black/45">
              <Lock className="h-3.5 w-3.5 text-[#e5dccb]" />
            </span>
          ) : (
            <>
              <span className="land-hide absolute -top-1 -left-1 hidden h-3.5 w-3.5 items-center justify-center rounded bg-[#181410] font-mono text-[8px] font-bold text-[#e5dccb] ring-1 ring-[#5c4f3c] sm:flex">
                {u.hotkey}
              </span>
              {lv > 1 && mode !== 'sandbox' && (
                <span className="absolute -bottom-1 -right-1 rounded bg-[#e0a83e] px-0.5 font-mono text-[7px] font-bold leading-tight text-[#17130d]">
                  {lv}
                </span>
              )}
            </>
          )}
        </div>

        <div className="relative w-full min-w-0 sm:flex-1">
          <div className="land-unit-text flex flex-col items-center sm:flex-row sm:items-baseline sm:justify-between sm:gap-1">
            <span className={`land-unit-name max-w-full truncate text-[9px] font-bold leading-tight sm:text-xs ${unlocked ? 'text-[#f6ebd4]' : 'text-[#8c7f6c]'}`}>
              {u.name}
            </span>
            {unlocked ? (
              <span className="land-unit-meta shrink-0 font-mono text-[9px] font-bold leading-tight tabular-nums sm:text-[10px]">
                <span className="text-[#fbbf24]">{mode === 'sandbox' ? 'Free' : `${u.price}g`}</span>
                {mode !== 'sandbox' && (
                  <span className={`ml-1 ${hasCapacity ? 'text-[#93c5fd]' : 'text-[#f87171]'}`}>
                    {u.capacity}c
                  </span>
                )}
              </span>
            ) : (
              <span className="land-unit-meta shrink-0 font-mono text-[9px] font-bold leading-tight text-[#a8987e]">
                Lv.{reqLv}
              </span>
            )}
          </div>
          <div className="land-unit-sub hidden truncate font-mono text-[9px] text-[#cbbda4] tabular-nums lg:block">
            {unlocked ? `${u.hp}HP · ${u.dps}DPS · R${u.attackRange}` : `Clear Lv.${reqLv - 1} to unlock`}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="relative h-[100dvh] w-full overflow-hidden bg-[#1a1612]">
      {/* Live 2.5D Battlefield Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        className={`block h-full w-full touch-none ${screen === 'PLAYING' ? 'cursor-grab active:cursor-grabbing' : ''}`}
      />

      {/* TITLE MENU OVERLAY */}
      {screen === 'TITLE_MENU' && !rosterOpen && !skillTreeOpen && !campaignOpen && !upgradesOpen && !achievementsOpen && (
        <div className="land-title-wrap ui-modal-backdrop scrollbar-thin safe-top safe-bottom safe-x absolute inset-0 z-20 flex flex-col justify-between gap-4 overflow-y-auto bg-gradient-to-b from-[#17130e]/75 via-[#17130e]/38 to-[#17130e]/92 sm:p-8">
          <div className="flex items-center justify-between gap-4">
            <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
              <img
                src="./app-logo.jpg"
                alt="Stickman Legions"
                className="h-8 w-8 rounded-lg border border-[#e0a83e]/75 object-cover shadow-md"
              />
              <span className="font-display text-base font-bold tracking-wider text-[#f6e8c8] sm:text-lg">
                Stickman Legions
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-[#e5dccb]">
              {totalStars > 0 && (
                <span className="hidden items-center gap-1 font-mono tabular-nums text-[#fde68a] sm:flex">
                  <Star className="h-3.5 w-3.5 fill-[#fbbf24] text-[#fbbf24]" />
                  {totalStars}/120
                </span>
              )}
              {progress.bestEndlessWave > 0 && (
                <span className="hidden items-center gap-1.5 font-mono tabular-nums text-[#fca5a5] sm:flex">
                  <Skull className="h-3.5 w-3.5" />
                  Best Wave {progress.bestEndlessWave}
                </span>
              )}
              {progress.totalWins > 0 && (
                <span className="hidden items-center gap-1.5 font-mono tabular-nums sm:flex">
                  <Trophy className="h-3.5 w-3.5 text-[#fbbf24]" />
                  {progress.totalWins}
                </span>
              )}
              <button
                onClick={toggleMute}
                aria-label="Toggle Sound"
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#6e5d45]/60 bg-[#1e1913]/75 text-[#f6e8c8] transition-colors hover:bg-[#2c251c]"
              >
                {progress.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="mx-auto flex w-full max-w-4xl flex-col items-center text-center">
            <img
              src="./app-logo.jpg"
              alt="Stickman Legions crest"
              className="land-title-crest mb-3 h-16 w-16 rounded-2xl border-2 border-[#e0a83e]/80 object-cover shadow-[0_8px_32px_rgba(224,168,62,0.28)] sm:h-20 sm:w-20"
            />
            <h1
              className="land-title-h1 font-display text-4xl font-extrabold tracking-wide text-[#faf2df] drop-shadow-md sm:text-6xl"
              style={{ textWrap: 'balance' }}
            >
              Stickman Legions
            </h1>
            <p className="land-title-sub mt-2.5 max-w-xl text-sm text-[#e8decb] drop-shadow sm:text-base">
              Out-mine your rival, breach fortress gates, battle the Arcane Conclave across 4 story chapters, and conquer 5 hardness tiers.
            </p>

            {/* Play Mode Flow: clicking Play reveals Campaign & Endless */}
            {!playPickerOpen ? (
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  onClick={() => {
                    soundEngine.unlock();
                    setPlayPickerOpen(true);
                  }}
                  className="flex items-center gap-2 rounded-lg bg-[#e0a83e] px-8 py-3 text-base font-bold text-[#17130d] shadow-lg transition-transform hover:scale-[1.03] hover:bg-[#f5b947] whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Play
                </button>
                <button
                  onClick={openUpgrades}
                  className="flex items-center gap-2 rounded-lg border border-[#b45309] bg-[#2a1f12]/90 px-4 py-2.5 text-sm font-semibold text-[#fde68a] backdrop-blur-xs transition-colors hover:bg-[#3b2b18] whitespace-nowrap shrink-0"
                >
                  <Hammer className="h-4 w-4" />
                  Upgrades ({progress.upgradePoints})
                </button>
                <button
                  onClick={openSkillTree}
                  className="flex items-center gap-2 rounded-lg border border-[#d97706] bg-[#2a2115]/90 px-4 py-2.5 text-sm font-semibold text-[#fde68a] backdrop-blur-xs transition-colors hover:bg-[#3a2d1b] whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-4 w-4" />
                  Roots ({progress.skillPoints})
                </button>
                <button
                  onClick={() => setAchievementsOpen(true)}
                  className="flex items-center gap-2 rounded-lg border border-[#8f7446] bg-[#231d15]/90 px-4 py-2.5 text-sm font-semibold text-[#fde68a] backdrop-blur-xs transition-colors hover:bg-[#32291d] whitespace-nowrap shrink-0"
                >
                  <Award className="h-4 w-4 text-[#fbbf24]" />
                  Medals ({progress.medals.length}/{MEDALS.length})
                </button>
                <button
                  onClick={() => startBattle(selectedStage, 'sandbox')}
                  className="flex items-center gap-2 rounded-lg border border-[#968162] bg-[#211c16]/85 px-4 py-2.5 text-sm font-semibold text-[#f5ebd6] backdrop-blur-xs transition-colors hover:bg-[#312920] whitespace-nowrap shrink-0"
                >
                  <Swords className="h-4 w-4" />
                  Sandbox
                </button>
                <button
                  onClick={() => openRosterWith('ironblade')}
                  className="flex items-center gap-2 rounded-lg border border-[#968162] bg-[#211c16]/85 px-4 py-2.5 text-sm font-semibold text-[#f5ebd6] backdrop-blur-xs transition-colors hover:bg-[#312920] whitespace-nowrap shrink-0"
                >
                  <BookOpen className="h-4 w-4" />
                  Roster
                </button>
              </div>
            ) : (
              <div className="ui-modal-panel mt-5 w-full max-w-xl rounded-2xl border border-[#7c6648] bg-[#1a1510]/94 p-4 shadow-2xl backdrop-blur-md">
                <div className="mb-3 flex items-center justify-between">
                  <span className="font-display text-base font-bold tracking-wide text-[#f6e8c8]">
                    Select Game Mode
                  </span>
                  <button
                    onClick={() => setPlayPickerOpen(false)}
                    className="flex items-center gap-1 rounded-md border border-[#4a3f30] bg-[#261f17] px-2.5 py-1 text-xs text-[#cbbda4] hover:text-white"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    Back
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    onClick={() => {
                      setPlayPickerOpen(false);
                      setCampaignOpen(true);
                    }}
                    className="group flex flex-col items-start rounded-xl border border-[#a1782e] bg-gradient-to-br from-[#2e2315] to-[#1d1710] p-4 text-left transition-all hover:scale-[1.02] hover:border-[#f5b947]"
                  >
                    <div className="flex w-full items-center justify-between">
                      <MapIcon className="h-6 w-6 text-[#fbbf24]" />
                      <span className="font-mono text-[10px] font-bold text-[#fde68a]">
                        {progress.clearedStages.length}/40 Cleared
                      </span>
                    </div>
                    <div className="mt-2 font-display text-lg font-extrabold text-[#faf2df]">
                      Campaign
                    </div>
                    <p className="mt-1 text-xs text-[#d6c4a8]">
                      4 story chapters, 40 levels, arcane mages, golems, twists & 5 hardness tiers.
                    </p>
                  </button>

                  <button
                    onClick={() => startBattle(0, 'endless')}
                    className="group flex flex-col items-start rounded-xl border border-[#991b1b] bg-gradient-to-br from-[#341818] to-[#1d1212] p-4 text-left transition-all hover:scale-[1.02] hover:border-[#ef4444]"
                  >
                    <div className="flex w-full items-center justify-between">
                      <InfinityIcon className="h-6 w-6 text-[#f87171]" />
                      <span className="font-mono text-[10px] font-bold text-[#fca5a5]">
                        Best W{progress.bestEndlessWave}
                      </span>
                    </div>
                    <div className="mt-2 font-display text-lg font-extrabold text-[#faf2df]">
                      Endless
                    </div>
                    <p className="mt-1 text-xs text-[#e0c7c7]">
                      Hold your barrier against rising waves and Giant Warlords every 5th wave.
                    </p>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 10-Unit Compact Quick Showcase */}
          <div className="no-scrollbar mx-auto flex w-full max-w-6xl gap-1.5 overflow-x-auto pb-1 lg:grid lg:grid-cols-10 lg:overflow-visible lg:pb-0">
            {UNIT_ORDER.map((id) => {
              const u = UNIT_STATS[id];
              return (
                <button
                  key={id}
                  onClick={() => openRosterWith(id)}
                  className="land-title-card-pad group flex shrink-0 flex-col items-center rounded-lg border border-[#6e5d45]/60 bg-[#1c1712]/80 px-1.5 py-1.5 text-center backdrop-blur-xs transition-all hover:border-[#e0a83e] hover:bg-[#282119]/90 lg:shrink"
                >
                  <div className="overflow-hidden rounded border border-[#473c2e]/70">
                    <UnitPreviewCanvas
                      unitId={id}
                      team="player"
                      pose={u.isCavalry ? 'charge' : 'idle'}
                      scale={0.56}
                      width={88}
                      height={48}
                      showBackdrop
                    />
                  </div>
                  <div className="mt-1 truncate text-[10px] font-semibold text-[#f5ebd6] group-hover:text-[#fbbf24]">
                    {u.name}
                  </div>
                  <div className="font-mono text-[9px] text-[#cbbda4] tabular-nums">
                    {u.price}g · <span className="text-[#93c5fd]">{u.capacity}c</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ACTIVE BATTLE HUD */}
      {(screen === 'PLAYING' || screen === 'PAUSED') && (
        <>
          <div className="land-topbar safe-top safe-x pointer-events-none absolute top-0 left-0 right-0 z-10 flex flex-wrap items-center justify-between gap-1.5 bg-gradient-to-b from-[#17130e]/92 via-[#17130e]/65 to-transparent pb-2 sm:gap-2">
            <div className="pointer-events-auto flex shrink-0 items-center gap-1.5 sm:gap-2.5">
              <div className="flex items-center gap-1 rounded-lg border border-[#6e5a3e]/80 bg-[#1e1913]/90 px-2 py-0.5 shadow backdrop-blur-xs sm:gap-1.5 sm:px-2.5 sm:py-1">
                <Coins className="h-3.5 w-3.5 text-[#fbbf24] sm:h-4 sm:w-4" />
                <span className="font-mono text-xs font-bold text-[#fde68a] tabular-nums sm:text-sm">
                  {mode === 'sandbox' ? '∞' : hud.gold}
                </span>
              </div>

              {mode !== 'sandbox' && (
                <div
                  title={`Army Capacity: ${hud.armyCapacity}/${hud.maxArmyCapacity} (freed automatically when a unit falls)`}
                  className="flex flex-col justify-center rounded-lg border border-[#5a4e3d]/80 bg-[#1e1913]/90 px-1.5 py-0.5 shadow backdrop-blur-xs sm:px-2 sm:py-0.5"
                >
                  <div className="flex items-center gap-1 text-[10px] font-bold sm:text-[11px]">
                    <Users className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" style={{ color: capColor }} />
                    <span className="font-mono tabular-nums" style={{ color: capPct >= 100 ? '#fca5a5' : '#f5ebd6' }}>
                      {hud.armyCapacity}/{hud.maxArmyCapacity}
                    </span>
                  </div>
                  <div className="mt-0.5 h-1 w-full min-w-[34px] overflow-hidden rounded-full bg-[#120f0b] sm:min-w-[46px]">
                    <div
                      className="h-full rounded-full transition-all duration-300 ease-out"
                      style={{ width: `${capPct}%`, backgroundColor: capColor }}
                    />
                  </div>
                </div>
              )}

              <div className="land-statue-box flex w-20 flex-col gap-0.5 sm:w-36">
                <div className="flex items-baseline justify-between gap-1 text-[9.5px] font-semibold sm:text-[11px]">
                  <span className="truncate text-[#93c5fd]">
                    <span className="lg:hidden">Order</span>
                    <span className="hidden lg:inline">Order Statue</span>
                  </span>
                  <span className="font-mono text-[#f5ebd6] tabular-nums">
                    <span className="lg:hidden">{hud.playerStatueHp}</span>
                    <span className="hidden lg:inline">{hud.playerStatueHp}/{hud.playerStatueMaxHp}</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#17130e] ring-1 ring-[#475569]">
                  <div
                    className="h-full bg-gradient-to-r from-[#1d4ed8] to-[#3b82f6] transition-all duration-300 ease-out"
                    style={{ width: `${playerHpPct}%` }}
                  />
                </div>
                <div className="flex items-center gap-1 text-[9px] font-mono text-[#d8b482]">
                  <span className="shrink-0">
                    {hud.playerBarrierBreached ? 'Wall Down' : `Wall ${hud.playerBarrierHp}`}
                  </span>
                  <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#140f0a]">
                    <div
                      className="h-full bg-[#d97706] transition-all duration-300"
                      style={{ width: `${hud.playerBarrierBreached ? 0 : playerWallPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="land-stage-pill hidden min-w-0 items-center gap-1.5 truncate text-xs text-[#f2e8d4] lg:flex">
              <span className="truncate font-display font-bold tracking-wide text-[#f6e8c8]">
                {mode === 'sandbox'
                  ? 'Sandbox'
                  : mode === 'endless'
                    ? 'Endless'
                    : (
                      <>
                        <span className="lg:hidden">Ch{hud.chapterId}-{hud.chapterLevel}</span>
                        <span className="hidden lg:inline">Ch{hud.chapterId}-{hud.chapterLevel}: {hud.stageName}</span>
                      </>
                    )}
              </span>
              {mode !== 'sandbox' && (
                <span
                  className="land-hide font-mono text-[10px] font-bold uppercase"
                  style={{ color: DIFFICULTY_MODIFIERS[hud.difficulty].color }}
                >
                  {DIFFICULTY_MODIFIERS[hud.difficulty].label}
                </span>
              )}
              {mode === 'campaign' && hud.stageTwist !== 'standard' && (
                <span
                  className="land-hide font-mono text-[10px] font-semibold"
                  style={{ color: STAGE_TWIST_META[hud.stageTwist].color }}
                  title={STAGE_TWIST_META[hud.stageTwist].desc}
                >
                  · {STAGE_TWIST_META[hud.stageTwist].label}
                </span>
              )}
              <span className="text-[#a8987e]">·</span>
              <span className="font-mono tabular-nums text-[#e5dccb]">{formatTime(hud.elapsedSeconds)}</span>
              {mode !== 'sandbox' && (
                <>
                  <span className="text-[#a8987e]">·</span>
                  <span className="font-mono tabular-nums text-[#e5dccb]">W{hud.waveNumber}</span>
                  <span className="land-hide text-[#a8987e]">·</span>
                  <span className="land-hide font-mono tabular-nums text-[#fca5a5]" title="Enemy treasury gold (earned from enemy miners & kills)">
                    Foe {hud.enemyGold}g
                  </span>
                </>
              )}
              {hud.rallyActive && (
                <>
                  <span className="text-[#a8987e]">·</span>
                  <span className="font-semibold text-[#fde047]">Rally</span>
                </>
              )}
            </div>

            <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-2">
              {mode === 'endless' ? (
                <div className="flex items-center gap-1.5 rounded-lg border border-[#7f1d1d] bg-[#2b1414]/90 px-2 py-0.5 text-[11px] sm:gap-2 sm:px-3 sm:py-1 sm:text-xs">
                  <Skull className="h-3.5 w-3.5 text-[#fca5a5]" />
                  <span className="font-mono font-bold text-[#fecaca] tabular-nums">
                    W{hud.waveNumber}
                  </span>
                  <span className="land-hide hidden text-[#a8987e] sm:inline">·</span>
                  <span className="land-hide hidden font-mono text-[11px] text-[#e5dccb] tabular-nums sm:inline">
                    Best {Math.max(progress.bestEndlessWave, hud.waveNumber)}
                  </span>
                </div>
              ) : (
                <div className="land-statue-box flex w-20 flex-col gap-0.5 sm:w-36">
                  <div className="flex items-baseline justify-between gap-1 text-[9.5px] font-semibold sm:text-[11px]">
                    <span className="font-mono text-[#f5ebd6] tabular-nums">
                      <span className="lg:hidden">{hud.enemyStatueHp}</span>
                      <span className="hidden lg:inline">{hud.enemyStatueHp}/{hud.enemyStatueMaxHp}</span>
                    </span>
                    <span className="truncate text-[#fca5a5]">
                      <span className="lg:hidden">Empire</span>
                      <span className="hidden lg:inline">Empire Statue</span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#17130e] ring-1 ring-[#475569]">
                    <div
                      className="ml-auto h-full bg-gradient-to-l from-[#b91c1c] to-[#ef4444] transition-all duration-300 ease-out"
                      style={{ width: `${enemyHpPct}%` }}
                    />
                  </div>
                  <div className="flex items-center gap-1 text-[9px] font-mono text-[#e5a898]">
                    <div className="h-1 flex-1 overflow-hidden rounded-full bg-[#140f0a]">
                      <div
                        className="ml-auto h-full bg-[#b45309] transition-all duration-300"
                        style={{ width: `${hud.enemyBarrierBreached ? 0 : enemyWallPct}%` }}
                      />
                    </div>
                    <span className="shrink-0">
                      {hud.enemyBarrierBreached ? 'Breached' : `Wall ${hud.enemyBarrierHp}`}
                    </span>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-1">
                <button
                  onClick={openSkillTree}
                  title="Open Skill Tree"
                  className="land-hud-btn flex h-8 items-center gap-1 rounded-md border border-[#9a722d] bg-[#2a2115]/90 px-2 text-[11px] font-semibold text-[#fde68a] transition-colors hover:bg-[#3a2d1b] whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span className="hidden lg:inline">{progress.skillPoints}</span>
                </button>
                <button
                  onClick={() => engineRef.current?.setShowRanges(!hud.showRanges)}
                  title="Toggle Range & AoE Overlay (R)"
                  className={`land-hud-btn flex h-8 items-center gap-1 rounded-md border px-2 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    hud.showRanges
                      ? 'border-[#e0a83e] bg-[#e0a83e] text-[#17130d]'
                      : 'border-[#5c4f3d] bg-[#1e1913]/85 text-[#e5dccb] hover:bg-[#2c251c]'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() => engineRef.current?.setSpeed(hud.speedMultiplier === 1 ? 2 : 1)}
                  title="Toggle Battle Speed"
                  className={`land-hud-btn flex h-8 items-center gap-0.5 rounded-md border px-1.5 font-mono text-[11px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                    hud.speedMultiplier === 2
                      ? 'border-[#e0a83e] bg-[#e0a83e] text-[#17130d]'
                      : 'border-[#5c4f3d] bg-[#1e1913]/85 text-[#e5dccb] hover:bg-[#2c251c]'
                  }`}
                >
                  <FastForward className="h-3.5 w-3.5" />
                  {hud.speedMultiplier}x
                </button>
                <button
                  onClick={() => openRosterWith('ironblade')}
                  title="Open Unit Roster"
                  className="land-hud-btn flex h-8 w-8 items-center justify-center rounded-md border border-[#5c4f3d] bg-[#1e1913]/85 text-[#e5dccb] transition-colors hover:bg-[#2c251c]"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={toggleMute}
                  title="Toggle Sound"
                  className="land-hud-btn flex h-8 w-8 items-center justify-center rounded-md border border-[#5c4f3d] bg-[#1e1913]/85 text-[#e5dccb] transition-colors hover:bg-[#2c251c]"
                >
                  {progress.muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                <button
                  onClick={togglePause}
                  title="Pause (P / Esc)"
                  className="land-hud-btn flex h-8 w-8 items-center justify-center rounded-md border border-[#5c4f3d] bg-[#1e1913]/85 text-[#e5dccb] transition-colors hover:bg-[#2c251c]"
                >
                  {screen === 'PAUSED' ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </div>

          {/* Boss Health Bar & Active Manual Control Bar */}
          <div className="land-boss-offset safe-x pointer-events-none absolute top-[calc(max(0.45rem,env(safe-area-inset-top))+2.65rem)] left-0 right-0 z-10 flex flex-col items-center gap-1.5">
            {hud.bossHp && (
              <div className="ui-hud-drop w-full max-w-md rounded-lg border border-[#991b1b] bg-[#1e1111]/92 px-3 py-1.5 shadow-xl backdrop-blur-xs">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="flex items-center gap-1.5 font-display tracking-wide text-[#fca5a5]">
                    <Skull className="h-3.5 w-3.5" />
                    {hud.bossHp.name}
                  </span>
                  <span className="font-mono text-[#fde68a] tabular-nums">
                    {hud.bossHp.hp}/{hud.bossHp.maxHp}
                  </span>
                </div>
                <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-[#140c0c] ring-1 ring-[#7f1d1d]">
                  <div
                    className="h-full bg-gradient-to-r from-[#991b1b] via-[#dc2626] to-[#f97316] transition-all duration-300 ease-out"
                    style={{
                      width: `${Math.max(0, Math.min(100, (hud.bossHp.hp / Math.max(1, hud.bossHp.maxHp)) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {hud.controlledUnit && (
              <div className="ui-hud-drop pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 rounded-lg border border-[#e0a83e] bg-[#211b13]/94 px-2.5 py-1.5 text-xs shadow-xl backdrop-blur-xs sm:gap-2.5 sm:px-3">
                <div className="flex items-center gap-1.5">
                  <Gamepad2 className="h-4 w-4 text-[#fbbf24]" />
                  <span className="font-bold text-[#fef3c7]">{hud.controlledUnit.name}</span>
                  {hud.controlledUnit.rank > 0 && (
                    <span className="font-mono text-[10px] font-bold text-[#fde047]">
                      {hud.controlledUnit.rank === 2 ? 'Champion' : 'Veteran'}
                    </span>
                  )}
                </div>
                <span className="font-mono text-[11px] text-[#e5dccb] tabular-nums">
                  {hud.controlledUnit.hp}/{hud.controlledUnit.maxHp}
                </span>

                {/* Touch-friendly Left / Right movement controls for iPhone & Android */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Move Left"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      engineRef.current?.setTouchMoveDir(-1);
                    }}
                    onPointerUp={() => engineRef.current?.setTouchMoveDir(0)}
                    onPointerLeave={() => engineRef.current?.setTouchMoveDir(0)}
                    onPointerCancel={() => engineRef.current?.setTouchMoveDir(0)}
                    className="flex h-8 w-10 touch-none items-center justify-center rounded-md border border-[#756248] bg-[#2f261c] text-[#fef3c7] active:bg-[#e0a83e] active:text-[#17130d]"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Move Right"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      engineRef.current?.setTouchMoveDir(1);
                    }}
                    onPointerUp={() => engineRef.current?.setTouchMoveDir(0)}
                    onPointerLeave={() => engineRef.current?.setTouchMoveDir(0)}
                    onPointerCancel={() => engineRef.current?.setTouchMoveDir(0)}
                    className="flex h-8 w-10 touch-none items-center justify-center rounded-md border border-[#756248] bg-[#2f261c] text-[#fef3c7] active:bg-[#e0a83e] active:text-[#17130d]"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <span className="hidden text-[10px] text-[#cbbda4] md:inline">
                  A/D · Space (+35% DMG)
                </span>
                <button
                  onClick={() => engineRef.current?.triggerManualAttack()}
                  className="h-8 rounded-md bg-[#e0a83e] px-3 text-[11px] font-bold text-[#17130d] hover:bg-[#f5b947] active:scale-95"
                >
                  Attack
                </button>
                <button
                  onClick={() => engineRef.current?.releaseControl()}
                  title="Release Control (Esc)"
                  className="flex h-8 items-center gap-1 rounded-md border border-[#5c4f3d] bg-[#2b241c] px-2 text-[11px] font-medium text-[#e5dccb] hover:text-white"
                >
                  <X className="h-3 w-3" />
                  <span className="hidden sm:inline">Release</span>
                </button>
              </div>
            )}
          </div>

          {/* 10-Unit Bottom Command Dock + Miner + Spells */}
          <div className="land-dock safe-bottom safe-x absolute bottom-0 left-0 right-0 z-10 flex flex-col gap-1 bg-gradient-to-t from-[#14110d]/96 via-[#18140f]/94 to-transparent pt-2.5">
            <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-1.5 sm:flex-nowrap sm:gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {SPELL_ORDER.map((spellId) => {
                  const cfg = SPELL_CONFIG[spellId];
                  const cd = hud.spellCooldowns[spellId] ?? 0;
                  const ready = cd <= 0;
                  const activeRally = spellId === 'rally_horn' && hud.rallyActive;
                  const Icon =
                    spellId === 'arrow_volley'
                      ? Crosshair
                      : spellId === 'rally_horn'
                        ? Megaphone
                        : Flame;
                  return (
                    <button
                      key={spellId}
                      onClick={() => engineRef.current?.castSpell(spellId)}
                      disabled={!ready}
                      title={`${cfg.name} (${cfg.hotkey}) — ${cfg.desc} · ${cfg.cooldown}s cooldown`}
                      className={`land-spell-btn relative flex items-center gap-1.5 overflow-hidden rounded-md border px-2 py-1 text-[11px] font-semibold transition-all ${
                        activeRally
                          ? 'border-[#fde047] bg-[#423212] text-[#fef08a]'
                          : ready
                            ? 'border-[#9a722d] bg-[#261f16]/92 text-[#f6e8c8] hover:border-[#e0a83e] hover:bg-[#342a1d]'
                            : 'cursor-not-allowed border-[#3d352a] bg-[#191511]/85 text-[#9c8e78]'
                      }`}
                    >
                      {cd > 0 && (
                        <div
                          className="pointer-events-none absolute inset-0 bg-black/55"
                          style={{ transform: `scaleX(${cd})`, transformOrigin: 'left' }}
                        />
                      )}
                      <span className="land-hide relative rounded bg-[#14110d] px-1 font-mono text-[9px] font-bold text-[#fbbf24]">
                        {cfg.hotkey}
                      </span>
                      <Icon className="relative h-3.5 w-3.5 text-[#fbbf24]" />
                      <span className="relative hidden md:inline">{cfg.name}</span>
                      {cd > 0 && (
                        <span className="relative font-mono text-[10px] tabular-nums">
                          {Math.ceil(cd * cfg.cooldown)}s
                        </span>
                      )}
                    </button>
                  );
                })}

                {mode !== 'sandbox' && (
                  <div className="flex items-center gap-0.5 rounded-md border border-[#4f4334] bg-[#1a1612]/90 p-0.5 sm:hidden">
                    <button
                      onClick={() => handleStance('attack')}
                      aria-label="Attack Stance"
                      className={`rounded px-1.5 py-1 text-[10px] font-semibold ${
                        hud.stance === 'attack' ? 'bg-[#e0a83e] text-[#17130d]' : 'text-[#cbbda4]'
                      }`}
                    >
                      <Swords className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleStance('defend')}
                      aria-label="Defend Stance"
                      className={`rounded px-1.5 py-1 text-[10px] font-semibold ${
                        hud.stance === 'defend' ? 'bg-[#e0a83e] text-[#17130d]' : 'text-[#cbbda4]'
                      }`}
                    >
                      <Shield className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={() => handleStance('retreat')}
                      aria-label="Retreat Stance"
                      className={`rounded px-1.5 py-1 text-[10px] font-semibold ${
                        hud.stance === 'retreat' ? 'bg-[#e0a83e] text-[#17130d]' : 'text-[#cbbda4]'
                      }`}
                    >
                      <Flag className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <div className="hidden items-center gap-2 pl-2 text-[10px] text-[#cbbda4] lg:flex">
                  <span>Tap ally to control · Drag pan · 1–9,0 units · M miner</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">
                    Order {hud.playerUnitCount} vs {hud.enemyUnitCount} Empire
                  </span>
                </div>
              </div>

              <div
                ref={minimapRef}
                onClick={handleMinimapClick}
                title="Tap to pan battlefield camera"
                className="relative h-2 w-20 shrink-0 cursor-pointer overflow-hidden rounded-full border border-[#5c4f3d]/80 bg-[#2b241c]/90 sm:w-52"
              >
                <div
                  className="absolute top-0 bottom-0 rounded-full bg-[#e0a83e]/70 transition-[left,width] duration-75"
                  style={{ left: `${cameraThumb.leftPct}%`, width: `${cameraThumb.widthPct}%` }}
                />
              </div>
            </div>

            <div className="mx-auto flex w-full max-w-7xl items-stretch gap-1 sm:gap-2">
              {/* Gold Miner Quick Button */}
              {(() => {
                const m = UNIT_STATS.miner;
                const cd = hud.cooldowns.miner ?? 0;
                const canAfford = mode === 'sandbox' || hud.gold >= m.price;
                const hasCapacity = mode === 'sandbox' || hud.armyCapacity + m.capacity <= hud.maxArmyCapacity;
                const disabled = mode !== 'sandbox' && (!canAfford || !hasCapacity || cd > 0);
                return (
                  <button
                    onClick={() => engineRef.current?.recruitUnit('miner')}
                    disabled={disabled}
                    title={`Gold Miner (M) — ${m.price}g · Cap ${m.capacity} · ${MINER_MINE_DURATION}s mining (+${getMinerTripGold(progress.unitLevels.miner ?? 1)}g/trip). No passive gold — miners & kills fund your army.${!hasCapacity ? ' (Army full)' : ''}`}
                    className={`land-miner-btn relative flex w-[54px] shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border p-1 text-center transition-all duration-150 sm:w-[82px] sm:p-1.5 ${
                      disabled
                        ? 'cursor-not-allowed border-[#3d352a] bg-[#1a1612]/80 opacity-55'
                        : 'border-[#9a722d] bg-[#241e15]/94 hover:border-[#fbbf24] hover:bg-[#31281b]'
                    }`}
                  >
                    {mode !== 'sandbox' && cd > 0 && (
                      <div
                        className="pointer-events-none absolute inset-0 bg-black/55"
                        style={{ transform: `scaleY(${cd})`, transformOrigin: 'bottom' }}
                      />
                    )}
                    <div className="land-miner-icon relative flex h-8 w-8 items-center justify-center rounded-md bg-[#ede3cc]/95 shadow-inner sm:h-9 sm:w-9">
                      <UnitIcon unitId="miner" className="h-7 w-7 sm:h-8 sm:w-8" />
                      <span className="land-hide absolute -top-1 -left-1 hidden h-3.5 w-3.5 items-center justify-center rounded bg-[#181410] font-mono text-[8px] font-bold text-[#fde047] ring-1 ring-[#9a722d] sm:flex">
                        M
                      </span>
                    </div>
                    <span className="land-unit-name relative mt-0.5 text-[9px] font-bold leading-tight text-[#fef3c7] sm:mt-1 sm:text-[10px]">
                      Miner ({hud.minerCount})
                    </span>
                    <span className="land-unit-meta relative font-mono text-[9px] font-bold leading-tight tabular-nums sm:text-[10px]">
                      <span className="text-[#fbbf24]">{mode === 'sandbox' ? 'Free' : `${m.price}g`}</span>
                      {mode !== 'sandbox' && (
                        <span className={`ml-0.5 ${hasCapacity ? 'text-[#93c5fd]' : 'text-[#f87171]'}`}>
                          {m.capacity}c
                        </span>
                      )}
                    </span>
                  </button>
                );
              })()}

              {/* Two compact rows of 5 units: Vanguard (1-5) + Specialists (6-0) */}
              <div className="flex min-w-0 flex-1 flex-col gap-1 sm:gap-1.5">
                <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                  {VANGUARD_UNITS.map(renderRecruitButton)}
                </div>
                <div className="grid grid-cols-5 gap-1 sm:gap-1.5">
                  {SPECIALIST_UNITS.map(renderRecruitButton)}
                </div>
              </div>

              {/* Formation Stance / Sandbox Team Controls */}
              {mode !== 'sandbox' ? (
                <div className="land-stance-box hidden flex-col justify-between gap-1 rounded-lg border border-[#4f4334] bg-[#1a1612]/90 p-1 shrink-0 sm:flex">
                  <StanceButton
                    active={hud.stance === 'attack'}
                    onClick={() => handleStance('attack')}
                    icon={<Swords className="h-3.5 w-3.5" />}
                    label="Attack"
                  />
                  <StanceButton
                    active={hud.stance === 'defend'}
                    onClick={() => handleStance('defend')}
                    icon={<Shield className="h-3.5 w-3.5" />}
                    label="Defend"
                  />
                  <StanceButton
                    active={hud.stance === 'retreat'}
                    onClick={() => handleStance('retreat')}
                    icon={<Flag className="h-3.5 w-3.5" />}
                    label="Retreat"
                  />
                </div>
              ) : (
                <div className="flex flex-col justify-between gap-1 rounded-lg border border-[#4f4334] bg-[#1a1612]/90 p-1 shrink-0">
                  <button
                    onClick={() => handleSandboxTeam('player')}
                    className={`flex-1 rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      hud.sandboxSpawnTeam === 'player'
                        ? 'bg-[#2563eb] text-white'
                        : 'text-[#cbbda4] hover:text-white'
                    }`}
                  >
                    Order
                  </button>
                  <button
                    onClick={() => handleSandboxTeam('enemy')}
                    className={`flex-1 rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      hud.sandboxSpawnTeam === 'enemy'
                        ? 'bg-[#dc2626] text-white'
                        : 'text-[#cbbda4] hover:text-white'
                    }`}
                  >
                    Empire
                  </button>
                  <button
                    onClick={() => engineRef.current?.clearSandboxUnits()}
                    title="Clear all units"
                    className="flex items-center justify-center rounded-md py-1 text-[#cbbda4] transition-colors hover:bg-[#2c251c] hover:text-white"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* PAUSED OVERLAY */}
      {screen === 'PAUSED' && !rosterOpen && !skillTreeOpen && !upgradesOpen && (
        <div className="ui-modal-backdrop safe-top safe-bottom safe-x absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs">
          <div className="ui-modal-panel scrollbar-thin max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-xl border border-[#61523f] bg-[#1f1b16] p-6 text-center shadow-2xl">
            <h2 className="font-display text-2xl font-bold text-[#f6e8c8]">Paused</h2>
            <p className="mt-1 text-xs text-[#b8aa93]">
              {mode === 'sandbox'
                ? 'Sandbox Skirmish'
                : mode === 'endless'
                  ? `Endless Survival · Wave ${hud.waveNumber}`
                  : `Chapter ${hud.chapterId} · Level ${hud.chapterLevel}: ${hud.stageName}`}
            </p>
            <div className="mt-5 flex flex-col gap-2.5">
              <button
                onClick={togglePause}
                className="flex items-center justify-center gap-2 rounded-lg bg-[#e0a83e] px-4 py-2.5 text-sm font-bold text-[#17130d] hover:bg-[#f5b947]"
              >
                <Play className="h-4 w-4 fill-current" />
                Resume Battle
              </button>
              <button
                onClick={openSkillTree}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#a16207] bg-[#2c2214] px-4 py-2.5 text-sm font-semibold text-[#fde68a] hover:bg-[#3a2d1b]"
              >
                <Sparkles className="h-4 w-4" />
                Skill Tree ({progress.skillPoints} pts)
              </button>
              <button
                onClick={() => openRosterWith('ironblade')}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#524636] bg-[#2a241d] px-4 py-2.5 text-sm font-semibold text-[#f5ebd6] hover:bg-[#362e25]"
              >
                <BookOpen className="h-4 w-4" />
                Inspect Unit Roster
              </button>
              <button
                onClick={() => startBattle(selectedStage, mode)}
                className="flex items-center justify-center gap-2 rounded-lg border border-[#524636] bg-[#2a241d] px-4 py-2.5 text-sm font-semibold text-[#f5ebd6] hover:bg-[#362e25]"
              >
                <RotateCcw className="h-4 w-4" />
                Restart Battle
              </button>
              <button
                onClick={returnToTitle}
                className="rounded-lg px-4 py-2 text-xs font-medium text-[#b8aa93] hover:text-white"
              >
                Return to Title Menu
              </button>
            </div>
          </div>
        </div>
      )}

      {/* VICTORY / DEFEAT / ENDLESS SUMMARY MODAL */}
      {screen === 'GAME_OVER' && summary && !upgradesOpen && !skillTreeOpen && !campaignOpen && (() => {
        const isVictory = summary.mode === 'campaign' && summary.winner === 'player';
        const isDefeat = summary.winner !== 'player' && summary.mode !== 'endless';
        const unlockedUnit = summary.unlockedUnitId ? UNIT_STATS[summary.unlockedUnitId] : null;
        return (
        <div className="ui-modal-backdrop safe-top safe-bottom safe-x fixed inset-0 z-40 flex items-center justify-center overflow-hidden bg-black/74 p-4 backdrop-blur-xs">
          {/* Victory animated golden sunburst & rising golden sparks */}
          {isVictory && (
            <>
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                <div className="victory-rays absolute top-1/2 left-1/2 h-[180vmax] w-[180vmax] opacity-80" />
                {Array.from({ length: 20 }).map((_, i) => (
                  <span
                    key={i}
                    className="victory-confetti absolute rounded-xs"
                    style={{
                      left: `${(i * 5.2 + 3) % 98}%`,
                      bottom: `-${(i % 4) * 14 + 12}px`,
                      width: `${i % 3 === 0 ? 8 : 6}px`,
                      height: `${i % 2 === 0 ? 12 : 6}px`,
                      backgroundColor: i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#f59e0b' : '#ffffff',
                      animationDuration: `${3.2 + (i % 5) * 0.55}s`,
                      animationDelay: `${(i % 7) * 0.28}s`,
                    }}
                  />
                ))}
              </div>
            </>
          )}

          {/* Defeat animated crimson vignette & drifting ash embers */}
          {isDefeat && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              <div className="defeat-vignette absolute inset-0" />
              {Array.from({ length: 18 }).map((_, i) => (
                <span
                  key={i}
                  className="defeat-ash absolute rounded-full"
                  style={{
                    left: `${(i * 5.9 + 2) % 96}%`,
                    top: `-16px`,
                    width: `${i % 3 === 0 ? 5 : 3}px`,
                    height: `${i % 3 === 0 ? 5 : 3}px`,
                    backgroundColor: i % 4 === 0 ? '#f87171' : '#9ca3af',
                    animationDuration: `${4.2 + (i % 5) * 0.85}s`,
                    animationDelay: `${(i % 6) * 0.35}s`,
                  }}
                />
              ))}
            </div>
          )}

          <div
            className={`ui-modal-panel scrollbar-thin relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border p-6 text-center shadow-2xl sm:p-7 ${
              isVictory
                ? 'border-[#d97706] bg-gradient-to-b from-[#2b2214] to-[#1a1510]'
                : isDefeat
                  ? 'border-[#7f1d1d] bg-gradient-to-b from-[#261414] to-[#161110]'
                  : 'border-[#6b5a42] bg-[#1f1b16]'
            }`}
          >
            {/* Victory / Defeat Animated Crest */}
            <div className="mb-2 flex justify-center">
              {isVictory ? (
                <div className="victory-crest flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#fbbf24] bg-gradient-to-br from-[#fde047] to-[#b45309] shadow-lg shadow-amber-500/30">
                  <Trophy className="h-7 w-7 text-[#1f1407]" />
                </div>
              ) : isDefeat ? (
                <div className="defeat-crest flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#991b1b] bg-gradient-to-br from-[#450a0a] to-[#1c0808] shadow-lg shadow-red-900/40">
                  <ShieldOff className="h-7 w-7 text-[#f87171]" />
                </div>
              ) : (
                <div className="victory-crest flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#a16207] bg-[#2a2115]">
                  <InfinityIcon className="h-7 w-7 text-[#fbbf24]" />
                </div>
              )}
            </div>

            <h2
              className={`font-display text-3xl font-extrabold tracking-wide sm:text-4xl ${
                isVictory
                  ? 'victory-title-shimmer'
                  : summary.mode === 'endless'
                    ? 'text-[#fbbf24]'
                    : 'text-[#f87171]'
              }`}
            >
              {summary.mode === 'endless'
                ? 'Endless Ended'
                : summary.winner === 'player'
                  ? 'Victory'
                  : 'Defeat'}
            </h2>
            <p className="mt-1 text-xs text-[#cbbda4]">
              {summary.mode === 'endless'
                ? `Survived ${summary.wavesReached} ${summary.wavesReached === 1 ? 'Wave' : 'Waves'} · Best ${Math.max(progress.bestEndlessWave, summary.wavesReached)} · ${formatTime(summary.elapsedSeconds)}`
                : `Chapter ${summary.chapterId} · ${summary.stageName} · ${formatTime(summary.elapsedSeconds)}`}
            </p>

            {/* Star Rating & Rewards */}
            {isVictory && (
              <div className="mt-3 flex flex-col items-center gap-2">
                <div className="flex items-center gap-2">
                  {[1, 2, 3].map((idx) => (
                    <Star
                      key={idx}
                      style={{ animationDelay: `${idx * 170}ms` }}
                      className={`h-8 w-8 ${
                        idx <= summary.starsEarned
                          ? 'victory-star-pop fill-[#fbbf24] text-[#fbbf24] drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]'
                          : 'text-[#473c2f]'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 font-mono text-[11px] font-bold">
                  {summary.barrierHeld && (
                    <span className="text-[#34d399]">Barrier Held!</span>
                  )}
                  {summary.upgradePointsEarned > 0 && (
                    <span className="text-[#fde047]">
                      +{summary.upgradePointsEarned} Upgrade {summary.upgradePointsEarned === 1 ? 'Pt' : 'Pts'}
                    </span>
                  )}
                  {summary.skillPointsEarned > 0 && (
                    <span className="text-[#93c5fd]">
                      +{summary.skillPointsEarned} Skill {summary.skillPointsEarned === 1 ? 'Pt' : 'Pts'}
                    </span>
                  )}
                  {!summary.isFirstClear && (
                    <span className="text-[#cbbda4]">Replay Clear</span>
                  )}
                </div>

                {/* New Soldier Unlocked Celebration Banner */}
                {unlockedUnit && summary.unlockedUnitId && (
                  <div className="victory-crest mt-1 flex w-full items-center gap-3 rounded-xl border border-[#e0a83e] bg-[#2a2010] px-3 py-2 text-left shadow-md">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#ede3cc] shadow-inner">
                      <UnitIcon unitId={summary.unlockedUnitId} className="h-9 w-9" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#fbbf24]">
                        New Soldier Unlocked!
                      </div>
                      <div className="truncate font-display text-sm font-bold text-[#faf2df]">
                        {unlockedUnit.name}
                      </div>
                      <div className="truncate text-[11px] text-[#d6c4a8]">
                        {unlockedUnit.roleTitle} · Ready for next battle
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {summary.mode === 'endless' && summary.skillPointsEarned > 0 && (
              <p className="mt-2 font-mono text-xs font-bold text-[#fde047]">
                +{summary.skillPointsEarned} Skill {summary.skillPointsEarned === 1 ? 'Point' : 'Points'} Earned
              </p>
            )}

            {summary.newAchievements && summary.newAchievements.length > 0 && (
              <div className="mt-3 rounded-xl border border-[#b4832c] bg-[#2a2010] px-3 py-2 text-left">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-[#fbbf24]">
                  <Award className="h-3.5 w-3.5" />
                  New Achievement{summary.newAchievements.length > 1 ? 's' : ''} Unlocked!
                </div>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {summary.newAchievements.map((id) => {
                    const m = MEDALS.find((med) => med.id === id);
                    return (
                      <span
                        key={id}
                        className="rounded-md border border-[#e0a83e]/50 bg-[#3a2b14] px-2 py-0.5 text-[11px] font-bold text-[#fde68a]"
                      >
                        {m?.name ?? id}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-2 gap-3 border-y border-[#383026] py-4 text-left text-xs">
              <div className="flex flex-col">
                <span className="text-[#a8987e]">
                  {summary.mode === 'endless' ? 'Waves Survived' : 'Units Deployed'}
                </span>
                <span className="font-mono text-lg font-bold text-[#f5ebd6] tabular-nums">
                  {summary.mode === 'endless' ? summary.wavesReached : summary.unitsDeployed}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[#a8987e]">Enemies Defeated</span>
                <span className="font-mono text-lg font-bold text-[#f5ebd6] tabular-nums">
                  {summary.enemiesDefeated}
                  {summary.arcaneDefeated > 0 && (
                    <span className="ml-1 text-xs font-semibold text-[#c084fc]">
                      ({summary.arcaneDefeated} arcane)
                    </span>
                  )}
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[#a8987e]">Gold Mined</span>
                <span className="font-mono text-lg font-bold text-[#fde68a] tabular-nums">
                  {(summary.goldMined ?? 0).toLocaleString()}g
                </span>
              </div>
              <div className="flex flex-col">
                <span className="text-[#a8987e]">Gold Earned</span>
                <span className="font-mono text-lg font-bold text-[#fbbf24] tabular-nums">
                  {summary.goldEarned.toLocaleString()}g
                </span>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {progress.upgradePoints > 0 && (
                <button
                  onClick={openUpgrades}
                  className="flex items-center gap-1.5 rounded-lg border border-[#b45309] bg-[#2c2214] px-4 py-2.5 text-sm font-semibold text-[#fde68a] hover:bg-[#3b2d1b]"
                >
                  <Hammer className="h-4 w-4" />
                  Upgrades ({progress.upgradePoints})
                </button>
              )}
              {(summary.winner === 'player' || summary.skillPointsEarned > 0) && (
                <button
                  onClick={openSkillTree}
                  className="flex items-center gap-1.5 rounded-lg border border-[#d97706] bg-[#2c2214] px-4 py-2.5 text-sm font-semibold text-[#fde68a] hover:bg-[#3b2d1b]"
                >
                  <Sparkles className="h-4 w-4" />
                  Skills
                </button>
              )}
              {summary.mode === 'campaign' && summary.winner === 'player' && selectedStage < STAGES.length - 1 && (
                <button
                  onClick={() => startBattle(selectedStage + 1, 'campaign')}
                  className="rounded-lg bg-[#e0a83e] px-5 py-2.5 text-sm font-bold text-[#17130d] hover:bg-[#f5b947]"
                >
                  Next Level
                </button>
              )}
              <button
                onClick={() => startBattle(summary.mode === 'endless' ? 0 : selectedStage, summary.mode)}
                className="rounded-lg border border-[#5c4f3d] bg-[#2a241d] px-4 py-2.5 text-sm font-semibold text-[#f5ebd6] hover:bg-[#383026]"
              >
                Replay
              </button>
              {summary.mode === 'campaign' && (
                <button
                  onClick={() => setCampaignOpen(true)}
                  className="rounded-lg border border-[#5c4f3d] bg-[#2a241d] px-4 py-2.5 text-sm font-semibold text-[#f5ebd6] hover:bg-[#383026]"
                >
                  Chapters
                </button>
              )}
              <button
                onClick={returnToTitle}
                className="rounded-lg border border-[#4a3f31] px-4 py-2.5 text-sm font-medium text-[#d4c8b4] hover:bg-[#2a241d] hover:text-white"
              >
                Title
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* CAMPAIGN CHAPTER & LEVEL MODAL */}
      {campaignOpen && !upgradesOpen && !skillTreeOpen && !achievementsOpen && (
        <CampaignModal
          progress={progress}
          difficulty={difficulty}
          onChangeDifficulty={setDifficulty}
          onLaunchStage={(idx) => startBattle(idx, 'campaign')}
          onOpenUpgrades={openUpgrades}
          onOpenSkillTree={openSkillTree}
          onOpenAchievements={() => setAchievementsOpen(true)}
          onClose={() => setCampaignOpen(false)}
        />
      )}

      {/* ACHIEVEMENTS MODAL */}
      {achievementsOpen && (
        <AchievementsModal
          progress={progress}
          onClose={() => setAchievementsOpen(false)}
        />
      )}

      {/* UPGRADES MODAL (BARRIER HP, ARCHERS, SOLDIER LEVELS) */}
      {upgradesOpen && (
        <UpgradesModal
          progress={progress}
          onUpgradeBarrierHp={handleUpgradeBarrierHp}
          onUpgradeBarrierArchers={handleUpgradeBarrierArchers}
          onUpgradeUnit={handleUpgradeUnit}
          onResetUpgrades={handleResetUpgrades}
          onClose={closeUpgrades}
        />
      )}

      {/* UNIT ROSTER MODAL */}
      {rosterOpen && (
        <RosterModal
          initialUnit={rosterUnit}
          onClose={closeRoster}
          onStartSandbox={() => startBattle(selectedStage, 'sandbox')}
        />
      )}

      {/* SKILL TREE MODAL */}
      {skillTreeOpen && (
        <SkillTreeModal
          skillPoints={progress.skillPoints}
          unlockedSkills={progress.unlockedSkills}
          onUnlock={handleUnlockSkill}
          onReset={handleResetSkills}
          onClose={closeSkillTree}
        />
      )}
    </div>
  );
}

function StanceButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`land-stance-btn flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[10px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
        active
          ? 'bg-[#e0a83e] text-[#17130d]'
          : 'text-[#cbbda4] hover:bg-[#2a231b] hover:text-white'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
