import React, { useState } from 'react';
import { Crosshair, Hammer, RotateCcw, Shield, Swords, X } from 'lucide-react';
import { UnitIcon } from './UnitIcon';
import { SavedProgress, UnitId } from '../game/types';
import {
  getMinerTripGold,
  getPlayerBarrierMaxHp,
  getUnitLevelDmgMult,
  getUnitLevelHpMult,
  MAX_BARRIER_ARCHERS,
  MAX_BARRIER_HP_LEVEL,
  MAX_UNIT_LEVEL,
  UNIT_ORDER,
  UNIT_STATS,
} from '../game/units';

interface UpgradesModalProps {
  progress: SavedProgress;
  onUpgradeBarrierHp: () => void;
  onUpgradeBarrierArchers: () => void;
  onUpgradeUnit: (unitId: UnitId) => void;
  onResetUpgrades: () => void;
  onClose: () => void;
}

const UPGRADEABLE_UNITS: UnitId[] = [...UNIT_ORDER, 'miner'];

export const UpgradesModal: React.FC<UpgradesModalProps> = ({
  progress,
  onUpgradeBarrierHp,
  onUpgradeBarrierArchers,
  onUpgradeUnit,
  onResetUpgrades,
  onClose,
}) => {
  const [tab, setTab] = useState<'fortress' | 'soldiers'>('fortress');

  const points = progress.upgradePoints;
  const barrierHp = getPlayerBarrierMaxHp(progress.barrierHpLevel);
  const nextBarrierHp = getPlayerBarrierMaxHp(progress.barrierHpLevel + 1);
  const canUpgradeBarrierHp = points >= 1 && progress.barrierHpLevel < MAX_BARRIER_HP_LEVEL;
  const canUpgradeArchers = points >= 1 && progress.barrierArcherCount < MAX_BARRIER_ARCHERS;

  const spentPoints =
    (progress.barrierHpLevel - 1) +
    (progress.barrierArcherCount - 1) +
    Object.values(progress.unitLevels).reduce((sum, lv) => sum + Math.max(0, (lv ?? 1) - 1), 0);

  return (
    <div className="ui-modal-backdrop safe-top safe-bottom safe-x absolute inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6">
      <div className="ui-modal-panel flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#725f46] bg-[#1a1510] shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3a3126] bg-[#15110d] px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5">
            <Hammer className="h-5 w-5 text-[#fbbf24]" />
            <div>
              <h2 className="font-display text-lg font-bold tracking-wide text-[#f7e9cb] sm:text-xl">
                Fortress & Soldier Upgrades
              </h2>
              <p className="text-[11px] text-[#b9a88e]">
                Spend points earned from clearing campaign levels to fortify your barrier or level up soldiers.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="rounded-lg border border-[#b45309] bg-[#2a1f12] px-3 py-1.5 font-mono text-xs font-bold text-[#fde68a]">
              {points} {points === 1 ? 'Point' : 'Points'} Available
            </div>
            {spentPoints > 0 && (
              <button
                onClick={onResetUpgrades}
                title="Refund all spent upgrade points"
                className="flex h-8 items-center gap-1 rounded-lg border border-[#524636] bg-[#241d16] px-2.5 text-xs font-medium text-[#cbbda4] hover:border-[#e0a83e] hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close Upgrades"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#4a3f30] bg-[#231d16] text-[#d4c8b4] hover:border-[#e0a83e] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 border-b border-[#342b21] bg-[#18130e] px-4 py-2 sm:px-6">
          <button
            onClick={() => setTab('fortress')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
              tab === 'fortress'
                ? 'bg-[#e0a83e] text-[#17130d]'
                : 'text-[#cbbda4] hover:bg-[#261f17] hover:text-white'
            }`}
          >
            <Shield className="h-3.5 w-3.5" />
            Wooden Barrier & Archers
          </button>
          <button
            onClick={() => setTab('soldiers')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors ${
              tab === 'soldiers'
                ? 'bg-[#e0a83e] text-[#17130d]'
                : 'text-[#cbbda4] hover:bg-[#261f17] hover:text-white'
            }`}
          >
            <Swords className="h-3.5 w-3.5" />
            Soldier Levels (1–{MAX_UNIT_LEVEL})
          </button>
        </div>

        {/* Content */}
        <div className="scrollbar-thin flex-1 overflow-y-auto p-4 sm:p-6">
          {tab === 'fortress' ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {/* Barrier Health Upgrade Card */}
              <div className="flex flex-col justify-between rounded-xl border border-[#5d4c37] bg-[#211b14] p-5">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-display text-lg font-bold text-[#faf2df]">
                      <Shield className="h-5 w-5 text-[#f59e0b]" />
                      Wooden Barrier Health
                    </span>
                    <span className="font-mono text-xs font-bold text-[#fde68a]">
                      Lv.{progress.barrierHpLevel}/{MAX_BARRIER_HP_LEVEL}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#cbbda4]">
                    Reinforces the oak palisade protecting your gold miners and statue. Enemies must break through the barrier before advancing further.
                  </p>

                  <div className="mt-4 rounded-lg border border-[#3a3025] bg-[#17130e] p-3">
                    <div className="flex items-baseline justify-between font-mono text-xs">
                      <span className="text-[#a8987e]">Current Barrier HP</span>
                      <span className="text-base font-bold text-[#fde68a]">{barrierHp} HP</span>
                    </div>
                    {progress.barrierHpLevel < MAX_BARRIER_HP_LEVEL && (
                      <div className="mt-1 flex items-baseline justify-between font-mono text-xs">
                        <span className="text-[#a8987e]">Next Level</span>
                        <span className="font-bold text-[#34d399]">{nextBarrierHp} HP (+180)</span>
                      </div>
                    )}
                    <div className="mt-2.5 flex gap-1">
                      {Array.from({ length: MAX_BARRIER_HP_LEVEL }).map((_, i) => (
                        <div
                          key={i}
                          className={`h-2 flex-1 rounded-sm ${
                            i < progress.barrierHpLevel ? 'bg-[#e0a83e]' : 'bg-[#2f271e]'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  onClick={onUpgradeBarrierHp}
                  disabled={!canUpgradeBarrierHp}
                  className={`mt-4 w-full rounded-lg px-4 py-2.5 text-sm font-bold transition-all ${
                    canUpgradeBarrierHp
                      ? 'bg-[#e0a83e] text-[#17130d] hover:bg-[#f5b947]'
                      : 'cursor-not-allowed border border-[#3d352a] bg-[#18130f] text-[#7c6e5b]'
                  }`}
                >
                  {progress.barrierHpLevel >= MAX_BARRIER_HP_LEVEL
                    ? 'Max Level Reached'
                    : 'Upgrade Barrier (+180 HP) · 1 pt'}
                </button>
              </div>

              {/* Barrier Archers Upgrade Card */}
              <div className="flex flex-col justify-between rounded-xl border border-[#5d4c37] bg-[#211b14] p-5">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 font-display text-lg font-bold text-[#faf2df]">
                      <Crosshair className="h-5 w-5 text-[#34d399]" />
                      Barrier Garrison Archers
                    </span>
                    <span className="font-mono text-xs font-bold text-[#fde68a]">
                      {progress.barrierArcherCount}/{MAX_BARRIER_ARCHERS} Archers
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#cbbda4]">
                    Free archers stationed atop your wooden barrier parapet. They cost 0 gold and 0 army capacity, firing automatically at enemies in range. If the barrier collapses, they fall with it!
                  </p>

                  <div className="mt-4 rounded-lg border border-[#3a3025] bg-[#17130e] p-3">
                    <div className="flex items-center justify-between font-mono text-xs">
                      <span className="text-[#a8987e]">Active Garrison</span>
                      <span className="text-base font-bold text-[#34d399]">
                        {progress.barrierArcherCount} Free {progress.barrierArcherCount === 1 ? 'Archer' : 'Archers'}
                      </span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-4 gap-1.5">
                      {Array.from({ length: MAX_BARRIER_ARCHERS }).map((_, i) => (
                        <div
                          key={i}
                          className={`flex h-9 items-center justify-center rounded-md border font-mono text-[11px] font-bold ${
                            i < progress.barrierArcherCount
                              ? 'border-[#34d399]/70 bg-[#132920] text-[#6ee7b7]'
                              : 'border-[#352d24] bg-[#1d1712] text-[#6d604e]'
                          }`}
                        >
                          {i < progress.barrierArcherCount ? `Bow ${i + 1}` : 'Empty'}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  onClick={onUpgradeBarrierArchers}
                  disabled={!canUpgradeArchers}
                  className={`mt-4 w-full rounded-lg px-4 py-2.5 text-sm font-bold transition-all ${
                    canUpgradeArchers
                      ? 'bg-[#e0a83e] text-[#17130d] hover:bg-[#f5b947]'
                      : 'cursor-not-allowed border border-[#3d352a] bg-[#18130f] text-[#7c6e5b]'
                  }`}
                >
                  {progress.barrierArcherCount >= MAX_BARRIER_ARCHERS
                    ? 'Max Garrison Reached'
                    : 'Add 1 Garrison Archer · 1 pt'}
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {UPGRADEABLE_UNITS.map((unitId) => {
                const u = UNIT_STATS[unitId];
                const lv = progress.unitLevels[unitId] ?? 1;
                const maxed = lv >= MAX_UNIT_LEVEL;
                const canUpgrade = !maxed && points >= 1;
                const effHp = Math.round(u.hp * getUnitLevelHpMult(lv));
                const effDmg = Math.round(u.damagePerHit * getUnitLevelDmgMult(lv));
                const tripGold = getMinerTripGold(lv);

                return (
                  <div
                    key={unitId}
                    className="flex flex-col justify-between rounded-xl border border-[#4c3f2f] bg-[#211b14] p-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#ede3cc]/95 shadow-inner">
                        <UnitIcon unitId={unitId} className="h-9 w-9" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-1">
                          <span className="truncate font-bold text-[#faf2df]">{u.name}</span>
                          <span className="shrink-0 font-mono text-[11px] font-bold text-[#fbbf24]">
                            Lv.{lv}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#b9a88e]">{u.roleTitle}</div>
                        <div className="mt-1 font-mono text-[10px] text-[#e6dac6]">
                          {unitId === 'miner' ? (
                            <>
                              {effHp} HP · <span className="text-[#fde047]">+{tripGold}g/trip</span>
                            </>
                          ) : (
                            <>
                              {effHp} HP · {effDmg} DMG
                            </>
                          )}
                        </div>
                        <div className="mt-1.5 flex gap-1">
                          {Array.from({ length: MAX_UNIT_LEVEL }).map((_, i) => (
                            <div
                              key={i}
                              className={`h-1.5 flex-1 rounded-sm ${
                                i < lv ? 'bg-[#e0a83e]' : 'bg-[#312920]'
                              }`}
                            />
                          ))}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={() => onUpgradeUnit(unitId)}
                      disabled={!canUpgrade}
                      className={`mt-3 w-full rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                        canUpgrade
                          ? 'bg-[#e0a83e] text-[#17130d] hover:bg-[#f5b947]'
                          : 'cursor-not-allowed border border-[#3a3127] bg-[#18140f] text-[#7c6e5b]'
                      }`}
                    >
                      {maxed
                        ? 'Max Level'
                        : unitId === 'miner'
                          ? 'Upgrade (+12% HP / +6g) · 1 pt'
                          : 'Upgrade (+12% HP / +10% DMG) · 1 pt'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
