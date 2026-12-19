import { useEffect, useRef } from 'react';
import { drawCharacter } from '../game/stickmanRenderer';
import { Team, UnitId } from '../game/types';
import { UNIT_STATS } from '../game/units';

interface UnitPreviewCanvasProps {
  unitId: UnitId;
  team?: Team;
  pose?: 'idle' | 'walk' | 'attack' | 'charge' | 'die';
  scale?: number;
  width?: number;
  height?: number;
  showBackdrop?: boolean;
  showRangeDiagram?: boolean;
  className?: string;
}

export function UnitPreviewCanvas({
  unitId,
  team = 'player',
  pose = 'idle',
  scale = 1.65,
  width = 260,
  height = 200,
  showBackdrop = true,
  showRangeDiagram = false,
  className = '',
}: UnitPreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);

    let rafId = 0;
    let last = performance.now();
    let phase = 0;
    let atk = 0;
    let deathT = 0;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      phase += dt;

      const stats = UNIT_STATS[unitId];
      if (pose === 'attack') {
        atk = (atk + dt / Math.max(0.7, stats.attackCooldown * 0.9)) % 1;
        deathT = 0;
      } else if (pose === 'die') {
        atk = 0;
        deathT = (deathT + dt) % 2.45;
      } else {
        atk = 0;
        deathT = 0;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const groundY = Math.round(height * (showRangeDiagram ? 0.72 : 0.8));

      if (showBackdrop) {
        const sky = ctx.createLinearGradient(0, 0, 0, groundY);
        sky.addColorStop(0, '#cfdbe4');
        sky.addColorStop(0.55, '#ede4ce');
        sky.addColorStop(1, '#e6cf9f');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, groundY);

        // Soft distant ridge
        ctx.fillStyle = '#9aa6ad';
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.lineTo(width * 0.24, groundY - 48);
        ctx.lineTo(width * 0.48, groundY - 24);
        ctx.lineTo(width * 0.76, groundY - 58);
        ctx.lineTo(width, groundY - 20);
        ctx.lineTo(width, groundY);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#758560';
        ctx.beginPath();
        ctx.moveTo(0, groundY);
        ctx.quadraticCurveTo(width * 0.35, groundY - 22, width * 0.65, groundY - 8);
        ctx.quadraticCurveTo(width * 0.85, groundY - 18, width, groundY - 5);
        ctx.lineTo(width, groundY);
        ctx.closePath();
        ctx.fill();

        // Ground strip
        const gGrad = ctx.createLinearGradient(0, groundY - 2, 0, height);
        gGrad.addColorStop(0, '#b89e6b');
        gGrad.addColorStop(1, '#78623d');
        ctx.fillStyle = gGrad;
        ctx.fillRect(0, groundY - 2, width, height - groundY + 2);

        ctx.fillStyle = '#53623d';
        ctx.fillRect(0, groundY - 4, width, 5);
      }

      const charX = showRangeDiagram && pose !== 'die' ? Math.round(width * 0.24) : Math.round(width * 0.52);

      if (showRangeDiagram && pose !== 'die') {
        // Draw scaled visual diagram of Attack Range & Area of Damage
        const maxWorldRange = 540;
        const availW = width - charX - 36;
        const pxPerUnit = availW / maxWorldRange;
        const rangePx = stats.attackRange * pxPerUnit;
        const aoePx = Math.max(5, stats.areaOfDamage * pxPerUnit);

        const targetX = charX + rangePx;

        // Range arrow dashed line
        ctx.save();
        ctx.strokeStyle = team === 'player' ? 'rgba(37, 99, 235, 0.85)' : 'rgba(220, 38, 38, 0.85)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(charX + 10, groundY + 18);
        ctx.lineTo(targetX, groundY + 18);
        ctx.stroke();
        ctx.setLineDash([]);

        // Splash AoE dome on ground at target point
        ctx.fillStyle = team === 'player' ? 'rgba(245, 158, 11, 0.28)' : 'rgba(239, 68, 68, 0.28)';
        ctx.strokeStyle = team === 'player' ? '#d97706' : '#dc2626';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(targetX, groundY - 2, aoePx, Math.PI, 0, false);
        ctx.lineTo(targetX - aoePx, groundY - 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Range label
        ctx.fillStyle = '#1e293b';
        ctx.font = '700 10px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`RNG ${stats.attackRange}`, charX + rangePx * 0.5, groundY + 34);
        ctx.fillStyle = '#9a3412';
        ctx.fillText(`AoE ${stats.areaOfDamage}`, targetX, groundY - aoePx - 8);
        ctx.restore();
      }

      // Draw character
      ctx.save();
      ctx.translate(charX, groundY);
      drawCharacter(ctx, {
        unitId,
        team,
        state: pose === 'charge' && !stats.isCavalry ? 'walk' : pose,
        facing: 1,
        animPhase: phase,
        attackAnimProgress: atk,
        deathTimer: deathT,
        chargeReady: pose === 'charge' && Boolean(stats.isCavalry),
        scale: unitId === 'boulderbreaker' ? scale * 0.88 : unitId === 'thunderhoof' ? scale * 0.88 : scale,
      });
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [unitId, team, pose, scale, width, height, showBackdrop, showRangeDiagram]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: `${width}px`, height: `${height}px` }}
      className={`block ${className}`}
    />
  );
}
