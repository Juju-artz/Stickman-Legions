import { useState } from 'react';
import { Swords, X } from 'lucide-react';
import { Team, UnitId } from '../game/types';
import { MAX_ARMY_CAPACITY, MAX_STAT_BARS, UNIT_ORDER, UNIT_STATS } from '../game/units';
import { UnitPreviewCanvas } from './UnitPreviewCanvas';

interface RosterModalProps {
  onClose: () => void;
  onStartSandbox?: () => void;
  initialUnit?: UnitId;
}

export function RosterModal({ onClose, onStartSandbox, initialUnit = 'ironblade' }: RosterModalProps) {
  const [selectedId, setSelectedId] = useState<UnitId>(initialUnit);
  const [team, setTeam] = useState<Team>('player');
  const [pose, setPose] = useState<'idle' | 'walk' | 'attack' | 'charge' | 'die'>('attack');

  const unit = UNIT_STATS[selectedId];

  const handleSelectUnit = (id: UnitId) => {
    setSelectedId(id);
    if (pose === 'charge' && !UNIT_STATS[id].isCavalry) {
      setPose('attack');
    }
  };

  return (
    <div className="ui-modal-backdrop safe-top safe-bottom safe-x fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 backdrop-blur-sm sm:p-4">
      <div className="ui-modal-panel flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-[#5e523f] bg-[#1e1b17] text-[#f5f2eb] shadow-2xl">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-[#3a3228] px-6 py-4">
          <div className="flex items-baseline gap-3">
            <h2 className="font-display text-2xl font-bold tracking-wide text-[#f6e8c8]">
              Unit Roster
            </h2>
            <span className="text-xs text-[#b8aa93]">
              10 Soldier Classes · Vanguard & Specialists
            </span>
          </div>
          <div className="flex items-center gap-3">
            {onStartSandbox && (
              <button
                onClick={onStartSandbox}
                className="flex items-center gap-2 rounded-lg bg-[#d97706] px-4 py-2 text-xs font-semibold text-[#181410] transition-colors hover:bg-[#f59e0b] whitespace-nowrap shrink-0"
              >
                <Swords className="h-3.5 w-3.5" />
                Test in Sandbox
              </button>
            )}
            <button
              onClick={onClose}
              aria-label="Close Unit Roster"
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#463d30] bg-[#2a251f] text-[#e5dccb] transition-colors hover:bg-[#3a3228]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="scrollbar-thin flex-1 overflow-y-auto px-6 py-5">
          {/* 10-Unit Selector Strip */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {UNIT_ORDER.map((id) => {
              const u = UNIT_STATS[id];
              const active = id === selectedId;
              return (
                <button
                  key={id}
                  onClick={() => handleSelectUnit(id)}
                  className={`flex flex-col items-center rounded-lg border p-2 text-center transition-all ${
                    active
                      ? 'border-[#e0a83e] bg-[#2c261e] shadow-md'
                      : 'border-[#393228] bg-[#181512] hover:border-[#6a5a42] hover:bg-[#231e18]'
                  }`}
                >
                  <div className="overflow-hidden rounded-md border border-[#3a3329]">
                    <UnitPreviewCanvas
                      unitId={id}
                      team={team}
                      pose={active ? pose : 'idle'}
                      scale={0.68}
                      width={126}
                      height={68}
                    />
                  </div>
                  <div className="mt-1.5 w-full">
                    <div className="truncate text-xs font-semibold text-[#f5ecd9]">{u.name}</div>
                    <div className="text-[10px] text-[#afa088]">
                      {u.roleTitle} · <span className="font-mono text-[#fbbf24] tabular-nums">{u.price}g</span> · <span className="font-mono text-[#93c5fd] tabular-nums">{u.capacity}c</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Unit Spotlight */}
          <div className="mt-5 grid grid-cols-1 gap-6 border-t border-[#342d24] pt-5 lg:grid-cols-12">
            {/* Animated Stage */}
            <div className="flex flex-col gap-3 lg:col-span-6">
              <div className="overflow-hidden rounded-lg border border-[#493e30] bg-[#cfdbe4]">
                <UnitPreviewCanvas
                  unitId={selectedId}
                  team={team}
                  pose={pose}
                  scale={1.85}
                  width={460}
                  height={250}
                  showRangeDiagram
                  className="h-auto w-full"
                />
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded-lg bg-[#14120f] p-1">
                  {(['idle', 'walk', 'attack', ...(unit.isCavalry ? ['charge'] : []), 'die'] as Array<
                    'idle' | 'walk' | 'attack' | 'charge' | 'die'
                  >).map((p) => (
                    <button
                      key={p}
                      onClick={() => setPose(p)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                        pose === p
                          ? 'bg-[#e0a83e] text-[#171410]'
                          : 'text-[#c2b59f] hover:text-white'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-1 rounded-lg bg-[#14120f] p-1">
                  <button
                    onClick={() => setTeam('player')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      team === 'player'
                        ? 'bg-[#2563eb] text-white'
                        : 'text-[#c2b59f] hover:text-white'
                    }`}
                  >
                    Order (Blue)
                  </button>
                  <button
                    onClick={() => setTeam('enemy')}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      team === 'enemy'
                        ? 'bg-[#dc2626] text-white'
                        : 'text-[#c2b59f] hover:text-white'
                    }`}
                  >
                    Empire (Red)
                  </button>
                </div>
              </div>
            </div>

            {/* Stats & Tactical Profile */}
            <div className="flex flex-col justify-between gap-4 lg:col-span-6">
              <div>
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="font-display text-2xl font-bold text-[#f6e8c8]">
                    {unit.name}
                  </h3>
                  <span className="text-xs font-medium text-[#d8c8ad]">
                    {unit.roleTitle} · {unit.badgeText}
                  </span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-[#cfc3ae]">
                  {unit.description}
                </p>
              </div>

              {/* Core Metrics */}
              <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-y border-[#342d24] py-4 sm:grid-cols-3">
                <StatBar
                  label="Price"
                  value={`${unit.price} Gold`}
                  pct={(unit.price / MAX_STAT_BARS.price) * 100}
                  barColor="#eab308"
                />
                <StatBar
                  label="Capacity"
                  value={`${unit.capacity} / ${MAX_ARMY_CAPACITY}`}
                  pct={(unit.capacity / MAX_STAT_BARS.capacity) * 100}
                  barColor="#60a5fa"
                />
                <StatBar
                  label="HP (Health)"
                  value={`${unit.hp}`}
                  pct={(unit.hp / MAX_STAT_BARS.hp) * 100}
                  barColor="#22c55e"
                />
                <StatBar
                  label="DPS"
                  value={`${unit.dps} / s`}
                  pct={(unit.dps / MAX_STAT_BARS.dps) * 100}
                  barColor="#ef4444"
                />
                <StatBar
                  label="Area of Damage"
                  value={`${unit.areaOfDamage} px`}
                  pct={(unit.areaOfDamage / MAX_STAT_BARS.areaOfDamage) * 100}
                  barColor="#f59e0b"
                />
                <StatBar
                  label="Attack Range"
                  value={`${unit.attackRange} px`}
                  pct={(unit.attackRange / MAX_STAT_BARS.attackRange) * 100}
                  barColor="#38bdf8"
                />
                <StatBar
                  label="Move Speed"
                  value={`${unit.speed}`}
                  pct={(unit.speed / MAX_STAT_BARS.speed) * 100}
                  barColor="#a78bfa"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <div>
                  <span className="font-semibold text-[#86efac]">Strengths: </span>
                  <span className="text-[#cfc3ae]">{unit.strengths}</span>
                </div>
                <div>
                  <span className="font-semibold text-[#fca5a5]">Weakness: </span>
                  <span className="text-[#cfc3ae]">{unit.weakness}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Full Side-by-Side Comparison Table */}
          <div className="mt-6 border-t border-[#342d24] pt-5">
            <h4 className="mb-3 font-display text-sm font-bold tracking-wider text-[#e8d5ae]">
              All Units Comparison
            </h4>
            <div className="overflow-x-auto rounded-lg border border-[#3a3228]">
              <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                <thead className="bg-[#161310] text-[#b8aa93]">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Unit</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Price</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Cap</th>
                    <th className="px-3 py-2.5 text-right font-semibold">HP</th>
                    <th className="px-3 py-2.5 text-right font-semibold">DPS</th>
                    <th className="px-3 py-2.5 font-semibold">Area of Damage</th>
                    <th className="px-3 py-2.5 font-semibold">Range of Attack</th>
                    <th className="px-4 py-2.5 font-semibold">Specialty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2c261e]">
                  {UNIT_ORDER.map((id) => {
                    const u = UNIT_STATS[id];
                    const selected = id === selectedId;
                    return (
                      <tr
                        key={id}
                        onClick={() => handleSelectUnit(id)}
                        className={`cursor-pointer transition-colors ${
                          selected ? 'bg-[#2c251c]' : 'hover:bg-[#231e17]'
                        }`}
                      >
                        <td className="px-4 py-2.5 font-semibold text-[#f5ecd9]">
                          {u.name} <span className="font-normal text-[#9e9079]">({u.roleTitle})</span>
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#fbbf24] tabular-nums">
                          {u.price}g
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold text-[#93c5fd] tabular-nums">
                          {u.capacity}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[#e5dccb] tabular-nums">
                          {u.hp}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-[#e5dccb] tabular-nums">
                          {u.dps}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[#fcd34d] tabular-nums">
                          {u.areaLabel}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[#7dd3fc] tabular-nums">
                          {u.rangeLabel}
                        </td>
                        <td className="px-4 py-2.5 text-[#cfc3ae]">
                          {u.badgeText}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatBar({
  label,
  value,
  pct,
  barColor,
}: {
  label: string;
  value: string;
  pct: number;
  barColor: string;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between text-xs">
        <span className="text-[#afa088]">{label}</span>
        <span className="font-mono font-semibold text-[#f5ecd9] tabular-nums">{value}</span>
      </div>
      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#312a21]">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${Math.min(100, Math.max(6, pct))}%`, backgroundColor: barColor }}
        />
      </div>
    </div>
  );
}
