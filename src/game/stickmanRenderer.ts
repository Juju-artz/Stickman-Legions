import { BarrierState, BattleEntity, FireZone, Particle, Projectile, Team, UnitId } from './types';
import {
  ENEMY_STATUE_X,
  PLAYER_STATUE_X,
  STATUE_RADIUS,
  UNIT_STATS,
  WORLD_WIDTH,
} from './units';

export interface DrawCharacterOptions {
  unitId: UnitId;
  team: Team;
  state: 'walk' | 'attack' | 'charge' | 'idle' | 'die';
  facing: 1 | -1;
  animPhase: number;
  attackAnimProgress: number; // 0..1
  hitFlash?: number;
  deathTimer?: number;
  chargeReady?: boolean;
  slowed?: boolean;
  hasted?: boolean;
  rallied?: boolean;
  controlled?: boolean;
  carryingGold?: boolean;
  rank?: 0 | 1 | 2;
  scale?: number;
  showRanges?: boolean;
}

function basePalette(team: Team) {
  const isEnemy = team === 'enemy';
  return {
    isEnemy,
    body: isEnemy ? '#20191a' : '#15181c',
    eyeColor: isEnemy ? '#f87171' : '#e2e8f0',
    pennant: isEnemy ? '#dc2626' : '#2563eb',
    cape: isEnemy ? '#7f1d1d' : '#1e3a8a',
  };
}

function ironbladeColors(team: Team) {
  const b = basePalette(team);
  return {
    ...b,
    helmMain: b.isEnemy ? '#3b2c32' : '#2563eb',
    helmHighlight: b.isEnemy ? '#7f1d1d' : '#60a5fa',
    helmTrim: b.isEnemy ? '#dc2626' : '#dbeafe',
    shieldFill: b.isEnemy ? '#451a1f' : '#1d4ed8',
    shieldRim: b.isEnemy ? '#b91c1c' : '#cbd5e1',
    shieldBoss: b.isEnemy ? '#fca5a5' : '#e2e8f0',
  };
}

function swiftshotColors(team: Team) {
  const b = basePalette(team);
  return {
    ...b,
    hoodMain: b.isEnemy ? '#3f2e2b' : '#15803d',
    hoodDark: b.isEnemy ? '#261a18' : '#14532d',
    hoodTrim: b.isEnemy ? '#dc2626' : '#86efac',
    bowWood: b.isEnemy ? '#5c2b29' : '#78350f',
    cape: b.isEnemy ? '#5c1d1d' : '#166534',
  };
}

function pikeguardColors(team: Team) {
  const b = basePalette(team);
  return {
    ...b,
    helmMain: b.isEnemy ? '#3b2f2f' : '#b45309',
    helmHighlight: b.isEnemy ? '#6b4c4c' : '#f59e0b',
    crest: b.isEnemy ? '#991b1b' : '#dc2626',
    crestHighlight: b.isEnemy ? '#ef4444' : '#f87171',
    shieldFill: b.isEnemy ? '#382224' : '#78350f',
    shieldRim: b.isEnemy ? '#dc2626' : '#d97706',
    pennant: b.isEnemy ? '#991b1b' : '#dc2626',
  };
}

function boulderbreakerColors(team: Team) {
  const b = basePalette(team);
  return {
    ...b,
    woodMain: b.isEnemy ? '#422c28' : '#7c4a21',
    woodDark: b.isEnemy ? '#261816' : '#4a2c11',
    woodLight: b.isEnemy ? '#664038' : '#a16632',
    iron: b.isEnemy ? '#1f191a' : '#334155',
    stone: b.isEnemy ? '#52525b' : '#94a3b8',
    stoneDark: b.isEnemy ? '#27272a' : '#475569',
    crewCap: b.isEnemy ? '#991b1b' : '#854d0e',
  };
}

function thunderhoofColors(team: Team) {
  const b = basePalette(team);
  return {
    ...b,
    horseCoat: b.isEnemy ? '#2c2224' : '#7c4724',
    horseDark: b.isEnemy ? '#181113' : '#4a2511',
    horseHighlight: b.isEnemy ? '#4b373a' : '#a86434',
    mane: b.isEnemy ? '#110b0c' : '#26150c',
    saddle: b.isEnemy ? '#991b1b' : '#6d28d9',
    saddleTrim: b.isEnemy ? '#fca5a5' : '#ddd6fe',
    helmMain: b.isEnemy ? '#3b2c32' : '#475569',
    helmPlume: b.isEnemy ? '#dc2626' : '#7c3aed',
    pennant: b.isEnemy ? '#dc2626' : '#7c3aed',
  };
}

function drawLimb(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width: number,
  color: string
) {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Crisp dark silhouette rim so characters read vividly against detailed maps
  ctx.strokeStyle = 'rgba(12, 10, 8, 0.55)';
  ctx.lineWidth = width + 1.9;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Main limb fill
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Subtle top-left specular sheen for 2.5D volume
  if (width >= 3.2) {
    ctx.strokeStyle = 'rgba(255, 250, 238, 0.16)';
    ctx.lineWidth = Math.max(0.9, width * 0.28);
    ctx.beginPath();
    ctx.moveTo(x1 - 0.5, y1 - 0.5);
    ctx.lineTo(x2 - 0.5, y2 - 0.5);
    ctx.stroke();
  }
}

function drawFlowingCape(
  ctx: CanvasRenderingContext2D,
  opts: {
    anchorX: number;
    anchorY: number;
    length: number;
    width: number;
    color: string;
    shadeColor: string;
    trimColor?: string;
    highlightColor?: string;
    animPhase: number;
    state: string;
    style?: 'wave' | 'swallowtail' | 'tattered' | 'scallop';
    lift?: number;
    collarWidth?: number;
  }
) {
  const {
    anchorX,
    anchorY,
    length,
    width,
    color,
    shadeColor,
    trimColor,
    highlightColor = 'rgba(255, 255, 255, 0.28)',
    animPhase,
    state,
    style = 'wave',
    lift = 0,
    collarWidth = 5,
  } = opts;

  const isCharge = state === 'charge';
  const isWalk = state === 'walk';
  const isAttack = state === 'attack';

  // How hard air rushes through the cloth
  const speed = isCharge ? 1.55 : isAttack ? 1.15 : isWalk ? 0.92 : 0.36;
  const freq = isCharge ? 10.5 : isWalk ? 7.2 : 3.4;
  const amp = (2.2 + speed * 4.4) * Math.min(1.3, length / 24);
  const trailLift = (isCharge ? -14 : isWalk ? -6 : 2) + lift;
  const stretch = length * (isCharge ? 1.24 : isWalk ? 1.06 : 0.88);
  const phase = animPhase * freq;

  // Traveling wave crests down the cloth length
  const w1 = Math.sin(phase) * amp * 0.45;
  const w2 = Math.sin(phase - 1.35) * amp * 0.82;
  const w3 = Math.sin(phase - 2.65) * amp * 1.1;
  const wLower = Math.sin(phase - 2.15) * amp * 0.9;

  // Upper trailing edge (wind-lifted crest)
  const top1X = anchorX - stretch * 0.36;
  const top1Y = anchorY + trailLift * 0.25 + w1 - 1.5;
  const top2X = anchorX - stretch * 0.72;
  const top2Y = anchorY + trailLift * 0.6 + w2 + 1;
  const endTopX = anchorX - stretch;
  const endTopY = anchorY + trailLift + w3 * 0.75 + width * 0.08;

  // Lower trailing hem edge
  const endBotX = anchorX - stretch * (style === 'swallowtail' ? 0.92 : 0.86);
  const endBotY = anchorY + trailLift * 0.55 + width + wLower;
  const bot1X = anchorX - stretch * 0.48;
  const bot1Y = anchorY + width * 0.92 + w2 * 0.65 + (isCharge ? -4 : 2);
  const botAnchorX = anchorX + collarWidth;
  const botAnchorY = anchorY + Math.min(10, width * 0.38);

  ctx.save();
  // Smooth billowing cloth gradient for organic volume
  const grad = ctx.createLinearGradient(anchorX, anchorY, endTopX, endBotY);
  grad.addColorStop(0, shadeColor);
  grad.addColorStop(0.45, color);
  grad.addColorStop(1, shadeColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.bezierCurveTo(top1X, top1Y, top2X, top2Y, endTopX, endTopY);

  // Organic trailing hem (never a flat box edge)
  if (style === 'swallowtail') {
    const midX = (endTopX + endBotX) * 0.5 + stretch * 0.26;
    const midY = (endTopY + endBotY) * 0.5 + w2 * 0.35;
    ctx.quadraticCurveTo(endTopX + 2, midY - 4, midX, midY);
    ctx.quadraticCurveTo(endBotX + 4, midY + 5, endBotX, endBotY);
  } else if (style === 'tattered') {
    const t1X = endTopX + stretch * 0.14;
    const t1Y = endTopY + (endBotY - endTopY) * 0.28 + w1 * 0.6;
    const t2X = endTopX + stretch * 0.02;
    const t2Y = endTopY + (endBotY - endTopY) * 0.5 + w2 * 0.7;
    const t3X = endTopX + stretch * 0.19;
    const t3Y = endTopY + (endBotY - endTopY) * 0.74 + wLower * 0.5;
    ctx.quadraticCurveTo(t1X + 2, t1Y - 2, t1X, t1Y);
    ctx.quadraticCurveTo(t2X - 3, t2Y - 1, t2X, t2Y);
    ctx.quadraticCurveTo(t3X + 2, t3Y - 1, t3X, t3Y);
    ctx.quadraticCurveTo(endBotX + 1, endBotY - 2, endBotX, endBotY);
  } else if (style === 'scallop') {
    const mX = (endTopX + endBotX) * 0.5 + stretch * 0.1;
    const mY = (endTopY + endBotY) * 0.5 + w2 * 0.3;
    ctx.quadraticCurveTo(endTopX + stretch * 0.04, endTopY + 5, mX, mY);
    ctx.quadraticCurveTo(endBotX + stretch * 0.06, endBotY - 3, endBotX, endBotY);
  } else {
    const midX = (endTopX + endBotX) * 0.5 + stretch * 0.08;
    const midY = (endTopY + endBotY) * 0.5 + w2 * 0.25;
    ctx.bezierCurveTo(midX - 2, endTopY + 6, midX + 3, endBotY - 5, endBotX, endBotY);
  }

  ctx.bezierCurveTo(bot1X, bot1Y, anchorX - stretch * 0.16, botAnchorY + 4, botAnchorX, botAnchorY);
  ctx.closePath();
  ctx.fill();

  // Flowing inner shadow fold showing air passing underneath
  ctx.save();
  ctx.clip();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.lineWidth = Math.max(2, width * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(anchorX - 1, anchorY + width * 0.2);
  ctx.bezierCurveTo(
    top1X + 2,
    top1Y + width * 0.32,
    top2X + 4,
    top2Y + width * 0.44,
    endTopX + 2,
    (endTopY + endBotY) * 0.5 + 2
  );
  ctx.stroke();

  // Soft sunlit ridge fold showing billowing curve
  ctx.strokeStyle = highlightColor;
  ctx.lineWidth = Math.max(1.2, width * 0.08);
  ctx.beginPath();
  ctx.moveTo(anchorX - 1, anchorY + 1.5);
  ctx.bezierCurveTo(top1X, top1Y + 2.2, top2X, top2Y + 2.5, endTopX + 3, endTopY + 3);
  ctx.stroke();
  ctx.restore();

  // Crisp subtle cloth contour / optional gold trim
  ctx.strokeStyle = trimColor ?? 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = trimColor ? 1.2 : 0.9;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.bezierCurveTo(top1X, top1Y, top2X, top2Y, endTopX, endTopY);
  ctx.stroke();

  // Subtle trailing wind streaks when moving quickly
  if (speed >= 0.88) {
    ctx.strokeStyle = isCharge ? 'rgba(255, 255, 255, 0.38)' : 'rgba(255, 255, 255, 0.2)';
    ctx.lineWidth = isCharge ? 1.25 : 0.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(endTopX - 3, endTopY + 1);
    ctx.quadraticCurveTo(endTopX - 8, endTopY + w1 * 0.3, endTopX - (isCharge ? 15 : 10), endTopY + 1.5);
    ctx.stroke();
    if (isCharge) {
      ctx.beginPath();
      ctx.moveTo(endBotX - 2, endBotY - 1);
      ctx.quadraticCurveTo(endBotX - 7, endBotY + w2 * 0.25, endBotX - 13, endBotY - 0.5);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawFlowingBanner(
  ctx: CanvasRenderingContext2D,
  poleX: number,
  topY: number,
  length: number,
  height: number,
  color: string,
  time: number,
  phaseOffset = 0,
  swallowtail = true
) {
  const t = time * 4.4 + phaseOffset;
  const w1 = Math.sin(t) * (height * 0.22);
  const w2 = Math.sin(t - 1.5) * (height * 0.34);
  const w3 = Math.sin(t - 2.6) * (height * 0.38);

  const endTopX = poleX + length;
  const endTopY = topY + height * 0.14 + w2;
  const endBotX = poleX + length * (swallowtail ? 0.9 : 0.86);
  const endBotY = topY + height * 0.88 + w3;

  ctx.save();
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(poleX, topY);
  ctx.bezierCurveTo(
    poleX + length * 0.34,
    topY - 2 + w1,
    poleX + length * 0.68,
    topY + 2 + w2,
    endTopX,
    endTopY
  );
  if (swallowtail) {
    ctx.quadraticCurveTo(
      poleX + length * 0.72,
      topY + height * 0.52 + w2 * 0.7,
      poleX + length * 0.66,
      topY + height * 0.52 + w1 * 0.5
    );
    ctx.quadraticCurveTo(
      poleX + length * 0.78,
      topY + height * 0.76 + w3 * 0.6,
      endBotX,
      endBotY
    );
  } else {
    ctx.quadraticCurveTo(poleX + length * 1.02, topY + height * 0.5 + w2, endBotX, endBotY);
  }
  ctx.bezierCurveTo(
    poleX + length * 0.62,
    topY + height + w2 * 0.6,
    poleX + length * 0.3,
    topY + height * 0.96 + w1 * 0.5,
    poleX,
    topY + height
  );
  ctx.closePath();
  ctx.fill();

  // Subtle sunlit ripple crest
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = Math.max(0.8, height * 0.08);
  ctx.beginPath();
  ctx.moveTo(poleX + 1, topY + height * 0.26);
  ctx.bezierCurveTo(
    poleX + length * 0.34,
    topY + height * 0.2 + w1,
    poleX + length * 0.66,
    topY + height * 0.28 + w2,
    endTopX - 2,
    endTopY + height * 0.1
  );
  ctx.stroke();
  ctx.restore();
}

function drawArmorPlate(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  light: string,
  dark: string,
  trim: string
) {
  const hw = w * 0.52;
  const waist = w * 0.37;
  const grad = ctx.createLinearGradient(x - hw, y, x + hw, y + h);
  grad.addColorStop(0, light);
  grad.addColorStop(0.5, dark);
  grad.addColorStop(1, light);
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  // Arched neckline shoulder curve
  ctx.moveTo(x - hw, y + h * 0.12);
  ctx.quadraticCurveTo(x, y - h * 0.06, x + hw, y + h * 0.12);
  // Sculpted V-tapered ribcage curve down to waist
  ctx.bezierCurveTo(x + hw * 1.06, y + h * 0.44, x + waist * 1.1, y + h * 0.72, x + waist * 1.02, y + h * 0.9);
  // Rounded curved cuirass fauld hem
  ctx.quadraticCurveTo(x, y + h * 1.1, x - waist * 1.02, y + h * 0.9);
  ctx.bezierCurveTo(x - waist * 1.1, y + h * 0.72, x - hw * 1.06, y + h * 0.44, x - hw, y + h * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Subtle central sternum ridge highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.14);
  ctx.lineTo(x, y + h * 0.92);
  ctx.stroke();
  // Curved gold/team chevron trim
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(x - hw * 0.72, y + h * 0.32);
  ctx.quadraticCurveTo(x, y + h * 0.64, x + hw * 0.72, y + h * 0.32);
  ctx.stroke();
}

function drawPauldron(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  main: string,
  highlight: string,
  trim: string
) {
  ctx.save();
  ctx.fillStyle = main;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x, y, r, Math.PI * 0.9, Math.PI * 2.1, false);
  ctx.quadraticCurveTo(x + r * 0.95, y + r * 0.55, x, y + r * 0.6);
  ctx.quadraticCurveTo(x - r * 0.95, y + r * 0.55, x - r * 0.94, y + r * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x - r * 0.78, y + r * 0.22);
  ctx.quadraticCurveTo(x, y + r * 0.42, x + r * 0.78, y + r * 0.22);
  ctx.stroke();
  ctx.strokeStyle = highlight;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(x - r * 0.15, y - r * 0.15, r * 0.55, Math.PI * 1.1, Math.PI * 1.7, false);
  ctx.stroke();
  ctx.restore();
}

function drawBoot(ctx: CanvasRenderingContext2D, x: number, y: number, color: string, trim: string) {
  ctx.fillStyle = color;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  // Contoured sabaton / rounded boot silhouette
  ctx.moveTo(x - 2.6, y - 3.6);
  ctx.quadraticCurveTo(x - 0.5, y - 4.4, x + 2.2, y - 3.4);
  ctx.quadraticCurveTo(x + 5.8, y - 2.4, x + 5.2, y + 0.2);
  ctx.quadraticCurveTo(x + 1.5, y + 1.1, x - 2.5, y + 0.5);
  ctx.quadraticCurveTo(x - 3.3, y - 1.5, x - 2.6, y - 3.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Curved ankle cuff trim
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.moveTo(x - 2.2, y - 3.1);
  ctx.quadraticCurveTo(x + 0.2, y - 2.5, x + 2.1, y - 3);
  ctx.stroke();
}

function drawUnitDetailOverlay(
  ctx: CanvasRenderingContext2D,
  unitId: UnitId,
  team: Team,
  state: string,
  animPhase: number
) {
  if (state === 'die') return;
  const isEnemy = team === 'enemy';
  const accent = isEnemy ? '#ef4444' : '#38bdf8';
  const bob = state === 'walk' || state === 'charge' ? Math.abs(Math.cos(animPhase * 8)) * 2 : Math.sin(animPhase * 2.5) * 0.8;

  if (unitId === 'frostcaster') {
    // Two orbiting crystalline frost shards
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const ang = animPhase * 3.4 + i * Math.PI;
      const sx = Math.cos(ang) * 16;
      const sy = -36 - bob + Math.sin(ang) * 5;
      ctx.fillStyle = isEnemy ? '#fda4af' : '#a5f3fc';
      ctx.strokeStyle = isEnemy ? '#9f1239' : '#0284c7';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 5);
      ctx.lineTo(sx + 3.2, sy);
      ctx.lineTo(sx, sy + 5);
      ctx.lineTo(sx - 3.2, sy);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (unitId === 'sunherald') {
    // Radiant rotating sun halo behind shoulders
    ctx.save();
    const hy = -54 - bob;
    const glow = ctx.createRadialGradient(0, hy, 2, 0, hy, 18);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.52)');
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, hy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, hy, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (unitId === 'cinderbrew') {
    // Faint warm ember glow from strapped alchemist flask
    ctx.save();
    const glow = ctx.createRadialGradient(-8, -32 - bob, 1, -8, -32 - bob, 13);
    glow.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
    glow.addColorStop(1, 'rgba(234, 88, 12, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(-8, -32 - bob, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (unitId === 'miner') {
    // Soft golden headlamp cone ahead of helmet
    ctx.save();
    const cone = ctx.createLinearGradient(6, -42 - bob, 32, -32 - bob);
    cone.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
    cone.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(6, -44 - bob);
    ctx.lineTo(36, -54 - bob);
    ctx.lineTo(36, -24 - bob);
    ctx.lineTo(6, -38 - bob);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (unitId === 'shadowblade') {
    // Faint razor motion scarf ribbon
    ctx.save();
    const flutter = Math.sin(animPhase * 12) * 3.5;
    ctx.strokeStyle = isEnemy ? 'rgba(220, 38, 38, 0.65)' : 'rgba(148, 163, 184, 0.72)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-4, -38 - bob);
    ctx.quadraticCurveTo(-14, -36 - bob + flutter, -22, -30 - bob - flutter * 0.5);
    ctx.stroke();
    ctx.restore();
  } else if (unitId === 'pikeguard' || unitId === 'thunderhoof') {
    // Crisp team crest glint on helm
    ctx.save();
    const gy = unitId === 'thunderhoof' ? -68 - bob : -49 - bob;
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.arc(2, gy, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (unitId === 'warlord') {
    // Pulsing intimidation aura beneath Giant Warlord
    ctx.save();
    const pulse = 0.16 + Math.sin(animPhase * 5) * 0.06;
    ctx.strokeStyle = `rgba(239, 68, 68, ${pulse + 0.35})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 1, 34 + Math.sin(animPhase * 5) * 3, 9, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (unitId === 'arcanist' || unitId === 'necromancer' || unitId === 'storm_caller') {
    // Orbiting arcane sigil wisps around magician units
    ctx.save();
    const color =
      unitId === 'arcanist' ? '#d946ef' : unitId === 'necromancer' ? '#34d399' : '#38bdf8';
    for (let i = 0; i < 2; i++) {
      const a = animPhase * 3.8 + i * Math.PI;
      const ox = Math.cos(a) * 14;
      const oy = -38 + Math.sin(a) * 7 - bob;
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.arc(ox, oy, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (unitId === 'iron_golem') {
    // Pulsing violet rune aura around Runic Golem
    ctx.save();
    const pulse = 0.25 + Math.sin(animPhase * 4.2) * 0.1;
    ctx.strokeStyle = `rgba(168, 85, 247, ${pulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 1, 28 + Math.sin(animPhase * 4.2) * 2.5, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawGroundShadow(ctx: CanvasRenderingContext2D, rx: number, ry: number) {
  ctx.save();
  ctx.transform(1, 0, -0.55, 1, -4, 1);
  ctx.fillStyle = 'rgba(20, 16, 12, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 2, rx * 1.12, ry * 1.25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRangeOverlay(ctx: CanvasRenderingContext2D, unitId: UnitId, team: Team) {
  const stats = UNIT_STATS[unitId];
  ctx.save();
  // Attack range line along ground
  const dir = 1; // already flipped by facing
  ctx.strokeStyle = team === 'player' ? 'rgba(37, 99, 235, 0.55)' : 'rgba(220, 38, 38, 0.55)';
  ctx.fillStyle = team === 'player' ? 'rgba(37, 99, 235, 0.08)' : 'rgba(220, 38, 38, 0.08)';
  ctx.lineWidth = 1.5;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.lineTo(dir * stats.attackRange, -1);
  ctx.stroke();

  // End marker
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(dir * stats.attackRange, -1, stats.areaOfDamage, Math.PI, 0, false);
  ctx.lineTo(dir * stats.attackRange - stats.areaOfDamage, -1);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawCharacter(ctx: CanvasRenderingContext2D, opts: DrawCharacterOptions) {
  const {
    unitId,
    team,
    state,
    facing,
    animPhase,
    attackAnimProgress,
    hitFlash = 0,
    deathTimer = 0,
    chargeReady = false,
    slowed = false,
    hasted = false,
    rallied = false,
    controlled = false,
    carryingGold = false,
    rank = 0,
    scale = 1,
    showRanges = false,
  } = opts;

  ctx.save();
  ctx.scale(facing * scale, scale);

  if (showRanges && state !== 'die') {
    drawRangeOverlay(ctx, unitId, team);
  }

  // Direct Control golden ring & beacon
  if (controlled && state !== 'die') {
    ctx.save();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 24, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 1, 24 + Math.sin(animPhase * 8) * 2, 7.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Little floating arrow pointer overhead
    const py = -UNIT_STATS[unitId].height - 24 + Math.sin(animPhase * 6) * 3;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, py + 7);
    ctx.lineTo(-5, py);
    ctx.lineTo(5, py);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Sunherald haste or Rally Horn ring under feet
  if ((hasted || rallied) && state !== 'die') {
    ctx.save();
    ctx.strokeStyle = rallied ? 'rgba(249, 115, 22, 0.78)' : 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = rallied ? 2.4 : 2;
    ctx.beginPath();
    ctx.ellipse(0, 1, 20 + Math.sin(animPhase * 7) * 2, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Unique per-unit death animation when dying
  if (state === 'die') {
    drawUnitDeath(ctx, unitId, team, animPhase, deathTimer, attackAnimProgress, carryingGold);
    ctx.restore();
    return;
  }

  if (unitId === 'ironblade') {
    drawIronblade(ctx, team, state, animPhase, attackAnimProgress, hitFlash);
  } else if (unitId === 'swiftshot') {
    drawSwiftshot(ctx, team, state, animPhase, attackAnimProgress, hitFlash);
  } else if (unitId === 'pikeguard') {
    drawPikeguard(ctx, team, state, animPhase, attackAnimProgress, hitFlash);
  } else if (unitId === 'boulderbreaker') {
    drawBoulderbreaker(ctx, team, state, animPhase, attackAnimProgress, hitFlash);
  } else if (unitId === 'thunderhoof') {
    drawThunderhoof(ctx, team, state, animPhase, attackAnimProgress, hitFlash, chargeReady);
  } else if (unitId === 'aegiswall') {
    drawAegiswall(ctx, team, state, animPhase, attackAnimProgress);
  } else if (unitId === 'shadowblade') {
    drawShadowblade(ctx, team, state, animPhase, attackAnimProgress);
  } else if (unitId === 'frostcaster') {
    drawFrostcaster(ctx, team, state, animPhase, attackAnimProgress);
  } else if (unitId === 'cinderbrew') {
    drawCinderbrew(ctx, team, state, animPhase, attackAnimProgress);
  } else if (unitId === 'miner') {
    drawMiner(ctx, team, state, animPhase, attackAnimProgress, carryingGold);
  } else if (unitId === 'warlord') {
    drawWarlord(ctx, team, state, animPhase, attackAnimProgress);
  } else if (unitId === 'arcanist') {
    drawArcanist(ctx, team, state, animPhase, attackAnimProgress);
  } else if (unitId === 'necromancer') {
    drawNecromancer(ctx, team, state, animPhase, attackAnimProgress);
  } else if (unitId === 'iron_golem') {
    drawIronGolem(ctx, team, state, animPhase, attackAnimProgress);
  } else if (unitId === 'storm_caller') {
    drawStormCaller(ctx, team, state, animPhase, attackAnimProgress);
  } else {
    drawSunherald(ctx, team, state, animPhase, attackAnimProgress);
  }

  // Class-specific layered flourishes (halos, orbiting frost shards, headlamp cone, scarf, warlord aura)
  drawUnitDetailOverlay(ctx, unitId, team, state, animPhase);

  // Veterancy Rank Crown above head (1 = Veteran, 2 = Champion)
  if (rank > 0 && unitId !== 'warlord') {
    const cy = -UNIT_STATS[unitId].height - 4;
    ctx.save();
    ctx.fillStyle = rank === 2 ? '#fde047' : '#f59e0b';
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-6, cy + 4);
    ctx.lineTo(-6, cy - 2);
    ctx.lineTo(-2.5, cy + 1);
    ctx.lineTo(0, cy - (rank === 2 ? 6 : 3));
    ctx.lineTo(2.5, cy + 1);
    ctx.lineTo(6, cy - 2);
    ctx.lineTo(6, cy + 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Frost chill overlay when slowed by Frostcaster
  if (slowed) {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.beginPath();
    ctx.ellipse(0, -24, 15, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.7)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 1, 16, 4.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Hit flash tint overlay
  if (hitFlash > 0.05) {
    ctx.fillStyle = `rgba(255, 255, 255, ${hitFlash * 0.45})`;
    ctx.beginPath();
    ctx.arc(0, -28, unitId === 'warlord' ? 42 : unitId === 'iron_golem' || unitId === 'boulderbreaker' ? 32 : unitId === 'thunderhoof' ? 28 : 16, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function seg(t: number, start: number, end: number): number {
  return clamp01((t - start) / Math.max(0.0001, end - start));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInCubic(t: number): number {
  const c = clamp01(t);
  return c * c * c;
}

function easeInOutCubic(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

function easeOutBounce(t: number): number {
  const x = clamp01(t);
  const n1 = 7.5625;
  const d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) {
    const k = x - 1.5 / d1;
    return n1 * k * k + 0.75;
  }
  if (x < 2.5 / d1) {
    const k = x - 2.25 / d1;
    return n1 * k * k + 0.9375;
  }
  const k = x - 2.625 / d1;
  return n1 * k * k + 0.984375;
}

function drawDustPuff(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha: number,
  color = '196, 178, 148'
) {
  if (alpha <= 0.01 || radius <= 0.5) return;
  ctx.save();
  const g = ctx.createRadialGradient(x, y, radius * 0.1, x, y, radius);
  g.addColorStop(0, `rgba(${color}, ${alpha})`);
  g.addColorStop(0.65, `rgba(${color}, ${alpha * 0.45})`);
  g.addColorStop(1, `rgba(${color}, 0)`);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawImpactDustBurst(
  ctx: CanvasRenderingContext2D,
  x: number,
  t: number,
  start: number,
  duration: number,
  spread: number,
  size: number,
  color = '196, 178, 148'
) {
  const p = seg(t, start, start + duration);
  if (p <= 0 || p >= 1) return;
  const ep = easeOutCubic(p);
  const fade = (1 - p) * (1 - p * 0.35) * 0.65;
  drawDustPuff(ctx, x - ep * spread * 0.7, -3 - ep * size * 0.65, size * (0.65 + ep * 0.85), fade, color);
  drawDustPuff(ctx, x + ep * spread * 0.7, -2 - ep * size * 0.5, size * (0.55 + ep * 0.75), fade * 0.9, color);
  drawDustPuff(ctx, x, -4 - ep * size * 0.9, size * (0.5 + ep * 0.65), fade * 0.8, color);
}

function drawDeathCape(
  ctx: CanvasRenderingContext2D,
  anchorX: number,
  anchorY: number,
  length: number,
  width: number,
  color: string,
  shadeColor: string,
  trimColor: string | undefined,
  tailX: number,
  tailY: number,
  wave: number
) {
  const mx1 = lerp(anchorX, tailX, 0.38);
  const my1 = lerp(anchorY, tailY, 0.32) - Math.max(0, wave) * 3.2 - 1.5;
  const mx2 = lerp(anchorX, tailX, 0.74);
  const my2 = lerp(anchorY, tailY, 0.68) + wave * 2.6;
  const endBotX = tailX + 2;
  const endBotY = Math.min(1, tailY + width * 0.72);

  ctx.save();
  const g = ctx.createLinearGradient(anchorX, anchorY, tailX, endBotY);
  g.addColorStop(0, shadeColor);
  g.addColorStop(0.5, color);
  g.addColorStop(1, shadeColor);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(anchorX, anchorY);
  ctx.bezierCurveTo(mx1, my1, mx2, my2, tailX, tailY);
  ctx.quadraticCurveTo(
    lerp(tailX, endBotX, 0.5) - 3,
    lerp(tailY, endBotY, 0.5) + wave * 1.4,
    endBotX,
    endBotY
  );
  ctx.bezierCurveTo(
    lerp(anchorX, endBotX, 0.55),
    lerp(anchorY + 4, endBotY, 0.78) + wave * 1.8,
    lerp(anchorX, endBotX, 0.2),
    anchorY + 6,
    anchorX + 3,
    anchorY + 3
  );
  ctx.closePath();
  ctx.fill();
  if (trimColor) {
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(anchorX, anchorY);
    ctx.bezierCurveTo(mx1, my1, mx2, my2, tailX, tailY);
    ctx.stroke();
  }
  ctx.restore();
}

interface JointPose {
  hipX: number;
  hipY: number;
  shX: number;
  shY: number;
  hdX: number;
  hdY: number;
  // Front/Back knees & ankles
  bkX: number;
  bkY: number;
  baX: number;
  baY: number;
  fkX: number;
  fkY: number;
  faX: number;
  faY: number;
  // Back/Front elbows & hands
  beX: number;
  beY: number;
  bhX: number;
  bhY: number;
  feX: number;
  feY: number;
  fhX: number;
  fhY: number;
}

function lerpPose(a: JointPose, b: JointPose, t: number): JointPose {
  return {
    hipX: lerp(a.hipX, b.hipX, t),
    hipY: lerp(a.hipY, b.hipY, t),
    shX: lerp(a.shX, b.shX, t),
    shY: lerp(a.shY, b.shY, t),
    hdX: lerp(a.hdX, b.hdX, t),
    hdY: lerp(a.hdY, b.hdY, t),
    bkX: lerp(a.bkX, b.bkX, t),
    bkY: lerp(a.bkY, b.bkY, t),
    baX: lerp(a.baX, b.baX, t),
    baY: lerp(a.baY, b.baY, t),
    fkX: lerp(a.fkX, b.fkX, t),
    fkY: lerp(a.fkY, b.fkY, t),
    faX: lerp(a.faX, b.faX, t),
    faY: lerp(a.faY, b.faY, t),
    beX: lerp(a.beX, b.beX, t),
    beY: lerp(a.beY, b.beY, t),
    bhX: lerp(a.bhX, b.bhX, t),
    bhY: lerp(a.bhY, b.bhY, t),
    feX: lerp(a.feX, b.feX, t),
    feY: lerp(a.feY, b.feY, t),
    fhX: lerp(a.fhX, b.fhX, t),
    fhY: lerp(a.fhY, b.fhY, t),
  };
}

function blendPoses(keys: Array<{ t: number; pose: JointPose; ease?: (u: number) => number }>, time: number): JointPose {
  if (time <= keys[0].t) return keys[0].pose;
  for (let i = 0; i < keys.length - 1; i++) {
    const k0 = keys[i];
    const k1 = keys[i + 1];
    if (time <= k1.t) {
      const u = seg(time, k0.t, k1.t);
      const e = k1.ease ? k1.ease(u) : easeInOutCubic(u);
      return lerpPose(k0.pose, k1.pose, e);
    }
  }
  return keys[keys.length - 1].pose;
}

function drawArticulatedBody(
  ctx: CanvasRenderingContext2D,
  p: JointPose,
  opts: {
    bodyColor: string;
    limbW?: number;
    torsoW?: number;
    headR?: number;
    eyeColor?: string;
    bootColor?: string;
    bootTrim?: string;
    torsoOverlay?: () => void;
    backLayer?: () => void;
    frontLayer?: () => void;
    headgear?: () => void;
  }
) {
  const lw = opts.limbW ?? 3.6;
  const tw = opts.torsoW ?? 5.4;
  const hr = opts.headR ?? 6.8;

  if (opts.backLayer) opts.backLayer();

  // Rear leg & boot
  drawLimb(ctx, p.hipX, p.hipY, p.bkX, p.bkY, lw, opts.bodyColor);
  drawLimb(ctx, p.bkX, p.bkY, p.baX, p.baY, lw * 0.92, opts.bodyColor);
  if (opts.bootColor) drawBoot(ctx, p.baX, p.baY, opts.bootColor, opts.bootTrim ?? '#94a3b8');

  // Rear arm
  drawLimb(ctx, p.shX, p.shY + 1, p.beX, p.beY, lw * 0.88, opts.bodyColor);
  drawLimb(ctx, p.beX, p.beY, p.bhX, p.bhY, lw * 0.82, opts.bodyColor);

  // Torso spine
  drawLimb(ctx, p.hipX, p.hipY, p.shX, p.shY, tw, opts.bodyColor);
  if (opts.torsoOverlay) opts.torsoOverlay();

  // Front leg & boot
  drawLimb(ctx, p.hipX, p.hipY, p.fkX, p.fkY, lw, opts.bodyColor);
  drawLimb(ctx, p.fkX, p.fkY, p.faX, p.faY, lw * 0.94, opts.bodyColor);
  if (opts.bootColor) drawBoot(ctx, p.faX, p.faY, opts.bootColor, opts.bootTrim ?? '#cbd5e1');

  // Head
  ctx.fillStyle = opts.bodyColor;
  ctx.beginPath();
  ctx.arc(p.hdX, p.hdY, hr, 0, Math.PI * 2);
  ctx.fill();
  // Soft highlight edge on skull
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.beginPath();
  ctx.arc(p.hdX - hr * 0.25, p.hdY - hr * 0.28, hr * 0.48, 0, Math.PI * 2);
  ctx.fill();
  // Closed/dimmed eye line pointing along torso lean
  const headAng = Math.atan2(p.hdY - p.shY, p.hdX - p.shX) + Math.PI * 0.5;
  ctx.save();
  ctx.translate(p.hdX, p.hdY);
  ctx.rotate(headAng);
  ctx.strokeStyle = opts.eyeColor ?? 'rgba(226, 232, 240, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(hr * 0.22, -hr * 0.08);
  ctx.lineTo(hr * 0.65, -hr * 0.08);
  ctx.stroke();
  ctx.restore();

  if (opts.headgear) opts.headgear();

  // Front arm
  drawLimb(ctx, p.shX, p.shY + 1, p.feX, p.feY, lw * 0.9, opts.bodyColor);
  drawLimb(ctx, p.feX, p.feY, p.fhX, p.fhY, lw * 0.85, opts.bodyColor);

  if (opts.frontLayer) opts.frontLayer();
}

function drawTorsoPlate(
  ctx: CanvasRenderingContext2D,
  p: JointPose,
  w: number,
  h: number,
  color: string,
  darkColor: string,
  trimColor: string
) {
  const mx = lerp(p.hipX, p.shX, 0.56);
  const my = lerp(p.hipY, p.shY, 0.56);
  const ang = Math.atan2(p.shY - p.hipY, p.shX - p.hipX) + Math.PI * 0.5;
  ctx.save();
  ctx.translate(mx, my);
  ctx.rotate(ang);
  drawArmorPlate(ctx, 0, 0, w, h, color, darkColor, trimColor);
  ctx.restore();
}

function drawUnitDeath(
  ctx: CanvasRenderingContext2D,
  unitId: UnitId,
  team: Team,
  animPhase: number,
  deathTimer: number,
  _atk: number,
  carryingGold: boolean
) {
  const t = Math.max(0, deathTimer);
  const fade = t > 1.55 ? Math.max(0, 1 - (t - 1.55) / 0.68) : 1;
  ctx.globalAlpha = fade;

  // Gentle baseline shadow scale helper
  const drawShadow = (cx: number, rx: number, ry = 4.2) => {
    ctx.save();
    ctx.translate(cx, 0);
    drawGroundShadow(ctx, rx, ry);
    ctx.restore();
  };

  if (unitId === 'ironblade') {
    // Smooth choreography: stagger -> drop smoothly to BOTH knees -> plant sword upright -> head bows in honor
    const c = ironbladeColors(team);
    const stand: JointPose = {
      hipX: 0, hipY: -18, shX: 2, shY: -35, hdX: 3, hdY: -44,
      bkX: -4, bkY: -9, baX: -7, baY: 0,
      fkX: 5, fkY: -9, faX: 7, faY: 0,
      beX: -6, beY: -27, bhX: -12, bhY: -20,
      feX: 9, feY: -28, fhX: 15, fhY: -23,
    };
    const recoil: JointPose = {
      hipX: -4, hipY: -18, shX: -6, shY: -34, hdX: -7, hdY: -43,
      bkX: -8, bkY: -9, baX: -12, baY: 0,
      fkX: 2, fkY: -9, faX: 6, faY: 0,
      beX: -14, beY: -28, bhX: -18, bhY: -22,
      feX: 3, feY: -28, fhX: 11, fhY: -24,
    };
    const kneeling: JointPose = {
      hipX: -4, hipY: -10, shX: 2, shY: -25, hdX: 6, hdY: -33,
      bkX: -3, bkY: -1, baX: -15, baY: -1,
      fkX: 5, fkY: -1, faX: -6, faY: -1,
      beX: 6, beY: -21, bhX: 12, bhY: -24,
      feX: 9, feY: -22, fhX: 14, fhY: -26,
    };
    const bowed: JointPose = {
      hipX: -5, hipY: -9, shX: 5, shY: -21, hdX: 11, hdY: -26,
      bkX: -2, bkY: -1, baX: -15, baY: -1,
      fkX: 6, fkY: -1, faX: -6, faY: -1,
      beX: 9, beY: -19, bhX: 14, bhY: -25,
      feX: 11, feY: -20, fhX: 14, fhY: -28,
    };
    const p = blendPoses([
      { t: 0, pose: stand },
      { t: 0.2, pose: recoil, ease: easeOutCubic },
      { t: 0.56, pose: kneeling, ease: easeInOutCubic },
      { t: 1.05, pose: bowed, ease: easeOutCubic },
    ], t);

    const drop = easeOutCubic(seg(t, 0.22, 0.58));
    drawShadow(p.hipX + 2, lerp(14, 20, drop), 4.2);
    drawImpactDustBurst(ctx, 2, t, 0.44, 0.55, 16, 10);

    // Planted sword settling upright right in front of his knees
    const swordPlant = easeOutCubic(seg(t, 0.24, 0.6));
    const swX = lerp(18, 15, swordPlant);
    const swAng = lerp(-0.62, -0.06, swordPlant);
    const capeTailX = p.shX - lerp(18, 22, drop) + Math.sin(t * 2.6 + animPhase) * (1 - drop * 0.7) * 2.5;
    const capeTailY = lerp(p.shY + 20, -1, drop);

    drawArticulatedBody(ctx, p, {
      bodyColor: c.body,
      bootColor: c.isEnemy ? '#3f1d20' : '#1e3a8a',
      bootTrim: c.helmTrim,
      backLayer: () => {
        drawDeathCape(
          ctx,
          p.shX - 2,
          p.shY + 1,
          24,
          14,
          c.cape,
          c.isEnemy ? '#450a0a' : '#172554',
          c.helmTrim,
          capeTailX,
          capeTailY,
          Math.sin(t * 4.5 + animPhase) * (1 - drop * 0.8)
        );
      },
      torsoOverlay: () => {
        drawTorsoPlate(ctx, p, 10, 14, c.helmMain, c.isEnemy ? '#1f1215' : '#1e3a8a', c.helmTrim);
      },
      headgear: () => {
        const tilt = lerp(-0.18, 0.52, easeInOutCubic(seg(t, 0.2, 1.0)));
        ctx.save();
        ctx.translate(p.hdX, p.hdY);
        ctx.rotate(tilt);
        const hGrad = ctx.createRadialGradient(-2, -4, 1, 0, -1, 9);
        hGrad.addColorStop(0, c.helmHighlight);
        hGrad.addColorStop(0.65, c.helmMain);
        hGrad.addColorStop(1, c.isEnemy ? '#1f1215' : '#172554');
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.arc(0, -1.5, 8.2, Math.PI * 0.92, Math.PI * 2.08);
        ctx.lineTo(8, 2.5);
        ctx.lineTo(3, 2.5);
        ctx.lineTo(2, -1);
        ctx.lineTo(-8, 1);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = c.helmTrim;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.restore();
      },
      frontLayer: () => {
        // Shield lowered loosely against left side
        const shTilt = easeOutCubic(seg(t, 0.25, 0.8));
        ctx.save();
        ctx.translate(lerp(p.feX - 4, p.hipX - 10, shTilt), lerp(p.feY + 3, -6, shTilt));
        ctx.rotate(lerp(0.15, -0.78, shTilt));
        const sGrad = ctx.createLinearGradient(-7, -10, 7, 10);
        sGrad.addColorStop(0, c.helmHighlight);
        sGrad.addColorStop(0.5, c.shieldFill);
        sGrad.addColorStop(1, c.isEnemy ? '#260d10' : '#0f172a');
        ctx.fillStyle = sGrad;
        ctx.strokeStyle = c.shieldRim;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-6, -10);
        ctx.lineTo(6, -10);
        ctx.lineTo(6, 2);
        ctx.quadraticCurveTo(0, 11, -6, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      },
    });

    // Memorial sword upright in ground
    ctx.save();
    ctx.translate(swX, 1);
    ctx.rotate(swAng);
    const bGrad = ctx.createLinearGradient(-2.5, -34, 2.5, 0);
    bGrad.addColorStop(0, '#f8fafc');
    bGrad.addColorStop(0.6, '#cbd5e1');
    bGrad.addColorStop(1, '#475569');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.moveTo(-1.8, 0);
    ctx.lineTo(-2.8, -26);
    ctx.lineTo(2.8, -26);
    ctx.lineTo(1.8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.roundRect(-6.5, -28.5, 13, 3.2, 1.2);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fillRect(-1.8, -35.5, 3.6, 7);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(0, -36.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (unitId === 'thunderhoof') {
    // Smooth choreography: horse rears up sharply -> RIDER IS THROWN OFF THE BACK into the air -> bounces & lies flat on back
    // -> lance spins forward and sticks in the dirt -> horse drops to bent front knees and rolls softly onto its side
    const c = thunderhoofColors(team);
    const rear = easeOutCubic(seg(t, 0, 0.3));
    const frontDrop = easeInOutCubic(seg(t, 0.28, 0.72));
    const sideRoll = easeOutCubic(seg(t, 0.64, 1.15));

    // Horse transform
    const hY = lerp(lerp(0, -5, rear), 11, frontDrop) + sideRoll * 3.5;
    const hX = lerp(0, -5, frontDrop) - sideRoll * 3;
    const hRot = lerp(-rear * 0.56, 0.22, frontDrop) + sideRoll * 0.14;
    // Tuck front legs tightly while rearing, fold under body when collapsing
    const rearKick = Math.sin(seg(t, 0, 0.34) * Math.PI) * 14;
    const legFold = easeInOutCubic(seg(t, 0.28, 0.85));

    drawShadow(hX - 4, lerp(28, 38, sideRoll), 6);
    drawImpactDustBurst(ctx, hX + 12, t, 0.62, 0.65, 24, 13);
    drawImpactDustBurst(ctx, hX - 10, t, 0.82, 0.65, 22, 12);

    ctx.save();
    ctx.translate(hX, hY);
    ctx.rotate(hRot);

    // Horse tail flowing & settling
    ctx.strokeStyle = c.mane;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-21, -28);
    ctx.quadraticCurveTo(-32, -24 + sideRoll * 12, -37, -14 + sideRoll * 12);
    ctx.stroke();

    // Far legs
    const bl1X = lerp(-18, -22, legFold);
    const bl1Y = lerp(0, -9, legFold);
    const fl1X = lerp(15, 26, legFold) + rearKick * 0.3;
    const fl1Y = lerp(-rearKick * 0.9, -11, legFold);
    drawLimb(ctx, -16, -22, lerp(-17, -23, legFold), lerp(-11, -15, legFold), 4.5, c.horseDark);
    drawLimb(ctx, lerp(-17, -23, legFold), lerp(-11, -15, legFold), bl1X, bl1Y, 3.6, c.horseDark);
    drawLimb(ctx, 13, -22, lerp(15, 21, legFold), lerp(-11 - rearKick * 0.5, -14, legFold), 4.5, c.horseDark);
    drawLimb(ctx, lerp(15, 21, legFold), lerp(-11 - rearKick * 0.5, -14, legFold), fl1X, fl1Y, 3.6, c.horseDark);

    // Horse muscular torso with gradient
    const coatGrad = ctx.createRadialGradient(-2, -29, 3, 0, -25, 24);
    coatGrad.addColorStop(0, c.isEnemy ? '#57534e' : '#d6a46f');
    coatGrad.addColorStop(0.55, c.horseCoat);
    coatGrad.addColorStop(1, c.horseDark);
    ctx.fillStyle = coatGrad;
    ctx.beginPath();
    ctx.ellipse(0, -25, 22, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Royal saddle blanket
    const sadGrad = ctx.createLinearGradient(-12, -35, 8, -21);
    sadGrad.addColorStop(0, c.isEnemy ? '#ef4444' : '#3b82f6');
    sadGrad.addColorStop(1, c.isEnemy ? '#7f1d1d' : '#1e3a8a');
    ctx.fillStyle = sadGrad;
    ctx.beginPath();
    ctx.moveTo(-12, -34);
    ctx.quadraticCurveTo(-2, -36, 8, -34);
    ctx.lineTo(9, -22);
    ctx.quadraticCurveTo(-2, -19.5, -13, -22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = c.saddleTrim;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-11, -23.5);
    ctx.quadraticCurveTo(-2, -21.5, 7, -23.5);
    ctx.stroke();

    // Articulated horse neck & head dropping forward as horse collapses
    ctx.save();
    ctx.translate(15, -27);
    ctx.rotate(lerp(-rear * 0.25, 0.72, sideRoll));
    const neckGrad = ctx.createLinearGradient(-3, -1, 15, -17);
    neckGrad.addColorStop(0, c.horseDark);
    neckGrad.addColorStop(0.55, c.horseCoat);
    neckGrad.addColorStop(1, c.isEnemy ? '#57534e' : '#d6a46f');
    ctx.fillStyle = neckGrad;
    ctx.beginPath();
    ctx.moveTo(-3, -1);
    ctx.lineTo(7, -19);
    ctx.lineTo(15, -15);
    ctx.lineTo(7, 5);
    ctx.closePath();
    ctx.fill();
    // Snout
    ctx.beginPath();
    ctx.moveTo(7, -19);
    ctx.lineTo(21, -11);
    ctx.lineTo(18, -5);
    ctx.lineTo(5, -10);
    ctx.closePath();
    ctx.fill();
    // Mane & ear
    ctx.strokeStyle = c.mane;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(6, -19);
    ctx.quadraticCurveTo(-2, -14, -4, -6);
    ctx.stroke();
    ctx.fillStyle = c.horseCoat;
    ctx.beginPath();
    ctx.moveTo(7, -19);
    ctx.lineTo(5, -25);
    ctx.lineTo(10, -18);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Near legs
    drawLimb(ctx, -12, -21, lerp(-14, -20, legFold), lerp(-10, -12, legFold), 4.8, c.horseCoat);
    drawLimb(ctx, lerp(-14, -20, legFold), lerp(-10, -12, legFold), lerp(-16, -9, legFold), lerp(0, -6, legFold), 3.8, c.horseDark);
    drawLimb(ctx, 16, -21, lerp(16, 22, legFold), lerp(-10 - rearKick * 0.65, -10, legFold), 4.8, c.horseCoat);
    drawLimb(ctx, lerp(16, 22, legFold), lerp(-10 - rearKick * 0.65, -10, legFold), lerp(18 + rearKick * 0.4, 30, legFold), lerp(-rearKick * 1.1, -6, legFold), 3.8, c.horseDark);
    ctx.restore();

    // === SEPARATE UNSEATED RIDER THROWN OFF THE HORSE ===
    const seatX = -3;
    const seatY = -36 - rear * 5;
    const airP = seg(t, 0.14, 0.72);
    const settleP = easeOutCubic(seg(t, 0.72, 1.1));
    const arcY = -Math.sin(airP * Math.PI) * 34;
    const bounceY = t > 0.72 ? -Math.sin(seg(t, 0.72, 0.94) * Math.PI) * 5.5 : 0;

    const riderX = airP > 0 ? lerp(seatX, -42, easeOutCubic(airP)) - settleP * 6 : seatX;
    const riderY = airP > 0 ? lerp(seatY, -5, easeInCubic(airP)) + arcY + bounceY : seatY;
    const riderRot = airP > 0 ? lerp(-0.4, -1.62, easeOutCubic(airP)) + settleP * 0.06 : -rear * 0.55;

    if (airP > 0.1) {
      drawShadow(riderX - 2, lerp(8, 18, airP), 3.6);
      drawImpactDustBurst(ctx, -41, t, 0.68, 0.55, 18, 10);
    }

    const rPose: JointPose = {
      hipX: 0, hipY: 0, shX: 2, shY: -16, hdX: 3, hdY: -24,
      bkX: lerp(6, 9, airP), bkY: lerp(6, 10, airP), baX: lerp(4, 15, airP), baY: lerp(14, 4, settleP),
      fkX: lerp(8, 6, airP), fkY: lerp(7, 11, airP), faX: lerp(6, 14, airP), faY: lerp(15, 7, settleP),
      beX: -6, beY: lerp(-10, -21, airP), bhX: -12, bhY: lerp(-4, -27, airP),
      feX: 8, feY: lerp(-12, -22, airP), fhX: 14, fhY: lerp(-9, -26, airP),
    };
    ctx.save();
    ctx.translate(riderX, riderY);
    ctx.rotate(riderRot);
    drawArticulatedBody(ctx, rPose, {
      bodyColor: c.body,
      limbW: 3.4,
      torsoW: 4.8,
      headR: 6.2,
      backLayer: () => {
        drawDeathCape(
          ctx,
          0,
          -14,
          20,
          11,
          c.pennant,
          c.isEnemy ? '#450a0a' : '#4c1d95',
          c.saddleTrim,
          -16 - Math.sin(airP * Math.PI) * 10,
          lerp(-2, 4, settleP),
          Math.sin(t * 9) * (1 - settleP)
        );
      },
      torsoOverlay: () => {
        drawTorsoPlate(ctx, rPose, 9, 12, c.helmMain, c.isEnemy ? '#1f1215' : '#1e293b', c.saddleTrim);
      },
      headgear: () => {
        ctx.save();
        ctx.translate(rPose.hdX, rPose.hdY);
        ctx.fillStyle = c.helmMain;
        ctx.beginPath();
        ctx.arc(0, -1, 7.2, Math.PI * 0.9, Math.PI * 2.1);
        ctx.closePath();
        ctx.fill();
        // Flowing helmet plume
        ctx.strokeStyle = c.helmPlume;
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-2, -7);
        ctx.quadraticCurveTo(-12, -11 + settleP * 8, -17, -4 + settleP * 9);
        ctx.stroke();
        ctx.restore();
      },
    });
    ctx.restore();

    // Loose lance spinning forward & sticking diagonally into the dirt
    const lAir = seg(t, 0.12, 0.66);
    const lWobble = t > 0.66 ? Math.sin((t - 0.66) * 20) * Math.exp(-(t - 0.66) * 5) * 0.1 : 0;
    const lx = lerp(16, 36, easeOutCubic(lAir));
    const ly = lerp(-36, -12, easeInCubic(lAir)) - Math.sin(lAir * Math.PI) * 22;
    const lAng = lerp(-0.18, 1.12, easeOutCubic(lAir)) + lWobble;
    if (lAir >= 0.98) drawImpactDustBurst(ctx, 44, t, 0.64, 0.4, 10, 7);
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(lAng);
    const lGrad = ctx.createLinearGradient(-22, 0, 26, 0);
    lGrad.addColorStop(0, '#475569');
    lGrad.addColorStop(0.75, '#f1f5f9');
    lGrad.addColorStop(1, '#94a3b8');
    ctx.fillStyle = lGrad;
    ctx.beginPath();
    ctx.moveTo(-22, -1.6);
    ctx.lineTo(14, -2.5);
    ctx.lineTo(28, 0);
    ctx.lineTo(14, 2.5);
    ctx.lineTo(-22, 1.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.pennant;
    ctx.beginPath();
    ctx.moveTo(10, 2);
    ctx.lineTo(1, 9);
    ctx.lineTo(12, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (unitId === 'swiftshot') {
    // Archer drops to one knee, then crumples gracefully sideways; bow bounces & 4 arrows scatter
    const c = swiftshotColors(team);
    const stand: JointPose = {
      hipX: 0, hipY: -18, shX: 2, shY: -34, hdX: 3, hdY: -43,
      bkX: -4, bkY: -9, baX: -7, baY: 0,
      fkX: 5, fkY: -9, faX: 7, faY: 0,
      beX: -6, beY: -27, bhX: -12, bhY: -24,
      feX: 9, feY: -28, fhX: 15, fhY: -26,
    };
    const kneelHit: JointPose = {
      hipX: -4, hipY: -10, shX: -2, shY: -24, hdX: -1, hdY: -32,
      bkX: -5, bkY: -1, baX: -16, baY: -1,
      fkX: 5, fkY: -8, faX: 6, faY: 0,
      beX: -10, beY: -18, bhX: -14, bhY: -11,
      feX: 4, feY: -20, fhX: 10, fhY: -16,
    };
    const flatSide: JointPose = {
      hipX: -11, hipY: -4, shX: -25, shY: -4, hdX: -33, hdY: -6,
      bkX: -3, bkY: -6, baX: 6, baY: -2,
      fkX: -1, fkY: -3, faX: 9, faY: -1,
      beX: -20, beY: -8, bhX: -14, bhY: -2,
      feX: -18, feY: -2, fhX: -10, fhY: -1,
    };
    const p = blendPoses([
      { t: 0, pose: stand },
      { t: 0.34, pose: kneelHit, ease: easeOutCubic },
      { t: 0.78, pose: flatSide, ease: easeInOutCubic },
    ], t);
    const fall = easeOutCubic(seg(t, 0.34, 0.8));
    drawShadow(lerp(0, -14, fall), lerp(13, 24, fall), 4);
    drawImpactDustBurst(ctx, -20, t, 0.68, 0.52, 16, 9);

    drawArticulatedBody(ctx, p, {
      bodyColor: c.body,
      bootColor: c.isEnemy ? '#3b1d1d' : '#14532d',
      bootTrim: c.hoodTrim,
      backLayer: () => {
        drawDeathCape(ctx, p.shX, p.shY + 1, 20, 11, c.cape, c.hoodDark, c.hoodTrim, p.shX - 18, lerp(-4, -1, fall), Math.sin(t * 4) * (1 - fall));
      },
      torsoOverlay: () => {
        drawTorsoPlate(ctx, p, 8, 12, c.hoodMain, c.hoodDark, c.hoodTrim);
      },
      headgear: () => {
        ctx.save();
        ctx.translate(p.hdX, p.hdY);
        ctx.rotate(lerp(0, -1.35, fall));
        const hGrad = ctx.createRadialGradient(-2, -4, 1, 0, -1, 9);
        hGrad.addColorStop(0, c.hoodTrim);
        hGrad.addColorStop(0.45, c.hoodMain);
        hGrad.addColorStop(1, c.hoodDark);
        ctx.fillStyle = hGrad;
        ctx.beginPath();
        ctx.moveTo(-10, 4);
        ctx.quadraticCurveTo(-8, -10, 3, -9);
        ctx.quadraticCurveTo(9, -6, 7, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      },
    });

    // Loose curved bow bouncing ahead
    const bowP = seg(t, 0.2, 0.85);
    const bx = lerp(15, 28, easeOutCubic(bowP));
    const by = lerp(-24, -3, easeOutBounce(bowP));
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate(lerp(-0.1, 1.48, easeOutCubic(bowP)));
    ctx.strokeStyle = c.bowWood;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 13, -1.1, 1.1);
    ctx.stroke();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(6, -11.5);
    ctx.lineTo(6, 11.5);
    ctx.stroke();
    ctx.restore();

    // 4 arrows tumbling out of quiver onto the earth
    for (let i = 0; i < 4; i++) {
      const ap = seg(t, 0.14 + i * 0.05, 0.72 + i * 0.06);
      const ax = lerp(2, 12 + i * 9, easeOutCubic(ap));
      const ay = lerp(-22, -2, easeOutBounce(ap));
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(lerp(-0.6 - i * 0.3, 0.12 + (i % 2 === 0 ? 0.15 : -0.18), easeOutCubic(ap)));
      ctx.strokeStyle = '#d6c3a5';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(8, 0);
      ctx.stroke();
      ctx.fillStyle = c.hoodMain;
      ctx.fillRect(-8, -1.6, 3.2, 3.2);
      ctx.restore();
    }
  } else if (unitId === 'pikeguard') {
    // Plants spear firmly & slumps to knees behind round bronze shield
    const c = pikeguardColors(team);
    const stand: JointPose = {
      hipX: 0, hipY: -18, shX: 1, shY: -35, hdX: 2, hdY: -44,
      bkX: -4, bkY: -9, baX: -7, baY: 0,
      fkX: 5, fkY: -9, faX: 7, faY: 0,
      beX: -6, beY: -27, bhX: -12, bhY: -21,
      feX: 9, feY: -28, fhX: 14, fhY: -24,
    };
    const kneelSlump: JointPose = {
      hipX: -4, hipY: -9, shX: 4, shY: -22, hdX: 9, hdY: -28,
      bkX: -3, bkY: -1, baX: -16, baY: -1,
      fkX: 6, fkY: -1, faX: -5, faY: -1,
      beX: 8, beY: -19, bhX: 12, bhY: -14,
      feX: 10, feY: -19, fhX: 13, fhY: -11,
    };
    const p = blendPoses([
      { t: 0, pose: stand },
      { t: 0.25, pose: { ...stand, hipX: -4, shX: -5, hdX: -6 }, ease: easeOutCubic },
      { t: 0.72, pose: kneelSlump, ease: easeInOutCubic },
    ], t);
    const k = easeOutCubic(seg(t, 0.25, 0.74));
    drawShadow(0, lerp(14, 21, k), 4.2);
    drawImpactDustBurst(ctx, 2, t, 0.56, 0.5, 16, 10);

    // Tall spear planted at a slight angle
    const sAng = lerp(0.55, 0.2, easeOutCubic(seg(t, 0.2, 0.65)));
    ctx.save();
    ctx.translate(11, 1);
    ctx.rotate(sAng);
    ctx.strokeStyle = '#5c3416';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -60);
    ctx.stroke();
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(-3.2, -59);
    ctx.lineTo(0, -72);
    ctx.lineTo(3.2, -59);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = c.pennant;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.quadraticCurveTo(-7, -54 + k * 5, -10, -49 + k * 8);
    ctx.lineTo(0, -50);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    drawArticulatedBody(ctx, p, {
      bodyColor: c.body,
      bootColor: c.isEnemy ? '#3b1d1d' : '#78350f',
      bootTrim: c.helmHighlight,
      torsoOverlay: () => {
        drawTorsoPlate(ctx, p, 9.5, 13, c.helmMain, c.isEnemy ? '#211515' : '#78350f', c.helmHighlight);
      },
      headgear: () => {
        ctx.save();
        ctx.translate(p.hdX, p.hdY);
        ctx.rotate(lerp(0, 0.48, k));
        ctx.fillStyle = c.helmMain;
        ctx.beginPath();
        ctx.arc(0, -1, 8, Math.PI * 0.9, Math.PI * 2.1);
        ctx.closePath();
        ctx.fill();
        // Drooping crest plume
        ctx.fillStyle = c.crest;
        ctx.beginPath();
        ctx.moveTo(-4, -8);
        ctx.quadraticCurveTo(0, -17 + k * 5, 6, -9 + k * 4);
        ctx.lineTo(-1, -7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      },
      frontLayer: () => {
        // Round bronze shield braced low in front
        ctx.save();
        ctx.translate(lerp(13, 14, k), lerp(-22, -10, k));
        ctx.rotate(lerp(0, 0.2, k));
        const rGrad = ctx.createRadialGradient(-2, -3, 2, 0, 0, 11);
        rGrad.addColorStop(0, c.shieldRim);
        rGrad.addColorStop(1, c.shieldFill);
        ctx.fillStyle = rGrad;
        ctx.strokeStyle = c.shieldRim;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      },
    });
  } else if (unitId === 'aegiswall') {
    // Bastion tank plants giant arched shield solidly, sinks to knee behind it, warhammer thuds down
    const b = basePalette(team);
    const shieldMain = b.isEnemy ? '#57534e' : '#475569';
    const shieldTrim = b.isEnemy ? '#dc2626' : '#f59e0b';
    const stand: JointPose = {
      hipX: -2, hipY: -18, shX: 0, shY: -36, hdX: 1, hdY: -45,
      bkX: -7, bkY: -9, baX: -10, baY: 0,
      fkX: 4, fkY: -9, faX: 6, faY: 0,
      beX: -10, beY: -28, bhX: -14, bhY: -22,
      feX: 8, feY: -29, fhX: 14, fhY: -24,
    };
    const sink: JointPose = {
      hipX: -6, hipY: -9, shX: 2, shY: -22, hdX: 7, hdY: -27,
      bkX: -4, bkY: -1, baX: -18, baY: -1,
      fkX: 4, fkY: -1, faX: -7, faY: -1,
      beX: -10, beY: -16, bhX: -14, bhY: -8,
      feX: 8, feY: -17, fhX: 12, fhY: -11,
    };
    const p = blendPoses([
      { t: 0, pose: stand },
      { t: 0.24, pose: { ...stand, hipX: -4, hipY: -16, shX: -3, shY: -33 }, ease: easeOutCubic },
      { t: 0.78, pose: sink, ease: easeInOutCubic },
    ], t);
    const k = easeOutCubic(seg(t, 0.24, 0.78));
    drawShadow(0, lerp(18, 25, k), 5);
    drawImpactDustBurst(ctx, 12, t, 0.22, 0.5, 16, 10);
    drawImpactDustBurst(ctx, -6, t, 0.65, 0.55, 18, 11);

    drawArticulatedBody(ctx, p, {
      bodyColor: b.body,
      limbW: 4.5,
      torsoW: 6.8,
      headR: 7.4,
      bootColor: shieldMain,
      bootTrim: shieldTrim,
      torsoOverlay: () => {
        drawTorsoPlate(ctx, p, 14, 16, shieldMain, '#1e293b', shieldTrim);
      },
      headgear: () => {
        ctx.save();
        ctx.translate(p.hdX, p.hdY);
        ctx.rotate(lerp(0, 0.44, k));
        ctx.fillStyle = shieldMain;
        ctx.strokeStyle = shieldTrim;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(-8, -7, 16, 13, [7, 7, 3, 3]);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      },
    });

    // Tumbled heavy warhammer behind him
    const hp = seg(t, 0.3, 0.85);
    const hx = lerp(-12, -28, easeOutCubic(hp));
    const hy = lerp(-20, -3, easeOutBounce(hp));
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(lerp(-0.4, -1.55, easeOutCubic(hp)));
    ctx.fillStyle = '#5c3416';
    ctx.fillRect(-1.8, -14, 3.6, 22);
    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = shieldTrim;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(-7, -18, 14, 7, 1.5);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Massive arched bastion pavise shield slamming upright into earth
    const shSlam = easeOutCubic(seg(t, 0.08, 0.36));
    ctx.save();
    ctx.translate(15, lerp(-4, 1, shSlam));
    ctx.rotate(lerp(-0.14, 0.06, shSlam));
    const sGrad = ctx.createLinearGradient(-9, -34, 9, 0);
    sGrad.addColorStop(0, '#94a3b8');
    sGrad.addColorStop(0.5, shieldMain);
    sGrad.addColorStop(1, '#1e293b');
    ctx.fillStyle = sGrad;
    ctx.strokeStyle = shieldTrim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(-8, -28);
    ctx.quadraticCurveTo(0, -38, 8, -28);
    ctx.lineTo(8, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (unitId === 'shadowblade') {
    // Smooth ninja vanish: low crouch -> throws smoke bomb -> flips backward into dissolving mist leaving scarf + crossed daggers
    const b = basePalette(team);
    const scarfColor = b.isEnemy ? '#dc2626' : '#06b6d4';
    const spinP = seg(t, 0.16, 0.72);
    const smokeP = seg(t, 0.14, 1.05);

    if (spinP < 0.96) {
      ctx.save();
      ctx.globalAlpha = fade * Math.max(0, 1 - easeInCubic(spinP));
      ctx.translate(-easeOutCubic(spinP) * 14, -Math.sin(spinP * Math.PI) * 28);
      ctx.rotate(-spinP * Math.PI * 2.1);
      const s = 1 - spinP * 0.45;
      ctx.scale(s, s);
      const crouch: JointPose = {
        hipX: 0, hipY: -12, shX: 4, shY: -26, hdX: 6, hdY: -34,
        bkX: -6, bkY: -6, baX: -10, baY: 0,
        fkX: 6, fkY: -6, faX: 9, faY: 0,
        beX: -6, beY: -20, bhX: -12, bhY: -14,
        feX: 9, feY: -19, fhX: 15, fhY: -13,
      };
      drawArticulatedBody(ctx, crouch, {
        bodyColor: b.body,
        limbW: 3.2,
        torsoW: 4.5,
        headR: 6,
      });
      ctx.restore();
    }

    // Swirl of layered slate smoke puffs
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + smokeP * 1.4;
      const dist = easeOutCubic(smokeP) * (14 + (i % 2) * 12);
      const alpha = (1 - smokeP) * 0.7;
      drawDustPuff(
        ctx,
        Math.cos(a) * dist - 4,
        -16 + Math.sin(a) * dist * 0.65 - smokeP * 12,
        9 + smokeP * 14,
        alpha,
        i % 2 === 0 ? '30, 41, 59' : '71, 85, 105'
      );
    }

    // Floating scarf drifting smoothly down over crossed daggers
    const scP = easeOutCubic(seg(t, 0.25, 1.35));
    ctx.save();
    ctx.strokeStyle = scarfColor;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const sy = lerp(-30, -2, scP);
    const sx = Math.sin(scP * Math.PI * 2) * 6;
    ctx.moveTo(sx - 9, sy);
    ctx.quadraticCurveTo(sx, sy + Math.sin(t * 6) * 4 * (1 - scP) + 2, sx + 11, sy + 1);
    ctx.stroke();
    ctx.restore();

    // Two crossed curved daggers planted smoothly on ground
    const dP = easeOutCubic(seg(t, 0.12, 0.55));
    for (const [ox, ang] of [[-5, -0.78], [5, 0.78]] as Array<[number, number]>) {
      ctx.save();
      ctx.translate(ox, lerp(-14, 0, dP));
      ctx.rotate(ang);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(-1.8, -14);
      ctx.quadraticCurveTo(3, -6, 0, 2);
      ctx.quadraticCurveTo(-2, -6, -1.8, -14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.fillRect(-3.8, -15, 7.6, 2);
      ctx.restore();
    }
  } else if (unitId === 'frostcaster') {
    // Ice mage kneels as frost ring freezes ground, then shatters cleanly into 12 twinkling diamond shards
    const b = basePalette(team);
    const robe = b.isEnemy ? '#4c1d95' : '#0284c7';
    const frostLight = b.isEnemy ? '#e9d5ff' : '#bae6fd';
    const k = easeInOutCubic(seg(t, 0, 0.5));
    const shatter = seg(t, 0.42, 1.15);

    // Expanding frost ring on dirt
    const rP = easeOutCubic(seg(t, 0, 0.7));
    ctx.strokeStyle = `rgba(125, 211, 252, ${(1 - rP * 0.65) * 0.85 * fade})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 1, 10 + rP * 26, 3 + rP * 7, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (shatter < 0.82) {
      const stand: JointPose = {
        hipX: 0, hipY: -18, shX: 1, shY: -35, hdX: 1, hdY: -44,
        bkX: -4, bkY: -9, baX: -7, baY: 0,
        fkX: 4, fkY: -9, faX: 6, faY: 0,
        beX: -6, beY: -27, bhX: -2, bhY: -29,
        feX: 8, feY: -27, fhX: 12, fhY: -26,
      };
      const kneel: JointPose = {
        hipX: -2, hipY: -9, shX: 2, shY: -23, hdX: 5, hdY: -30,
        bkX: -2, bkY: -1, baX: -14, baY: -1,
        fkX: 5, fkY: -1, faX: -5, faY: -1,
        beX: -4, beY: -17, bhX: 3, bhY: -20,
        feX: 7, feY: -18, fhX: 4, fhY: -22,
      };
      const p = lerpPose(stand, kneel, k);
      ctx.save();
      ctx.globalAlpha = fade * Math.max(0, 1 - shatter * 1.2);
      drawArticulatedBody(ctx, p, {
        bodyColor: b.body,
        torsoOverlay: () => {
          drawTorsoPlate(ctx, p, 11, 16, frostLight, robe, '#e0f2fe');
        },
        headgear: () => {
          ctx.save();
          ctx.translate(p.hdX, p.hdY);
          ctx.rotate(k * 0.4);
          ctx.fillStyle = robe;
          ctx.beginPath();
          ctx.moveTo(-9, 3);
          ctx.lineTo(0, -14);
          ctx.lineTo(9, 3);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        },
      });
      ctx.restore();
    }

    // Toppling pronged crystal staff
    const stP = seg(t, 0.16, 0.72);
    ctx.save();
    ctx.translate(12, lerp(-2, 0, easeOutCubic(stP)));
    ctx.rotate(lerp(0.12, 1.48, easeOutCubic(stP)));
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -40);
    ctx.stroke();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(0, -42, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 12 crisp ice diamond shards scattering outward and bouncing gently
    if (shatter > 0) {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2 + 0.2;
        const speed = 16 + (i % 3) * 11;
        const sx = Math.cos(a) * easeOutCubic(shatter) * speed;
        const sy = Math.min(-1, -22 + Math.sin(a) * shatter * speed + easeInCubic(shatter) * 32);
        ctx.save();
        ctx.globalAlpha = fade * (1 - shatter * 0.65);
        ctx.translate(sx, sy);
        ctx.rotate(a + shatter * 3.8);
        ctx.fillStyle = i % 2 === 0 ? '#a5f3fc' : '#38bdf8';
        ctx.beginPath();
        ctx.moveTo(0, -5.5);
        ctx.lineTo(2.8, 0);
        ctx.lineTo(0, 5.5);
        ctx.lineTo(-2.8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  } else if (unitId === 'cinderbrew') {
    // Alchemist stumbles back, drops glowing amber flask -> pops into fiery flash -> knocked flat on back with rising soot
    const b = basePalette(team);
    const flaskP = seg(t, 0.14, 0.36);
    const blastP = seg(t, 0.34, 0.95);
    const knock = easeOutCubic(seg(t, 0.34, 0.8));

    const stand: JointPose = {
      hipX: 0, hipY: -18, shX: 2, shY: -34, hdX: 3, hdY: -43,
      bkX: -4, bkY: -9, baX: -7, baY: 0,
      fkX: 5, fkY: -9, faX: 7, faY: 0,
      beX: -7, beY: -28, bhX: -14, bhY: -30,
      feX: 10, feY: -29, fhX: 16, fhY: -27,
    };
    const flatBack: JointPose = {
      hipX: -16, hipY: -3, shX: -32, shY: -3, hdX: -40, hdY: -6,
      bkX: -7, bkY: -9, baX: -2, baY: -1,
      fkX: -5, fkY: -3, faX: 3, faY: -1,
      beX: -28, beY: -8, bhX: -22, bhY: -2,
      feX: -34, feY: -9, fhX: -44, fhY: -2,
    };
    const p = blendPoses([
      { t: 0, pose: stand },
      { t: 0.34, pose: { ...stand, hipX: -5, shX: -8, hdX: -10, feX: 6, fhX: 10, fhY: -36 }, ease: easeOutCubic },
      { t: 0.82, pose: flatBack, ease: easeOutCubic },
    ], t);

    drawShadow(lerp(0, -18, knock), lerp(14, 26, knock), 4.2);

    drawArticulatedBody(ctx, p, {
      bodyColor: b.body,
      torsoOverlay: () => {
        drawTorsoPlate(ctx, p, 10, 14, '#b45309', '#451a03', '#fbbf24');
      },
      headgear: () => {
        ctx.save();
        ctx.translate(p.hdX, p.hdY);
        ctx.rotate(lerp(0, -1.45, knock));
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(0, -1, 7.2, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(3.5, -1, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    });

    // Dropping flask before shatter
    if (blastP <= 0) {
      const fx = lerp(14, 10, flaskP);
      const fy = lerp(-26, -2, easeInCubic(flaskP));
      ctx.fillStyle = '#fb923c';
      ctx.beginPath();
      ctx.arc(fx, fy, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bright fiery pop flash & drifting embers
    if (blastP > 0) {
      const fGrad = ctx.createRadialGradient(10, -10, 2, 10, -10, 10 + blastP * 32);
      fGrad.addColorStop(0, `rgba(254, 240, 138, ${(1 - blastP) * 0.92})`);
      fGrad.addColorStop(0.45, `rgba(234, 88, 12, ${(1 - blastP) * 0.72})`);
      fGrad.addColorStop(1, 'rgba(67, 20, 7, 0)');
      ctx.fillStyle = fGrad;
      ctx.beginPath();
      ctx.arc(10, -10, 10 + blastP * 32, 0, Math.PI * 2);
      ctx.fill();

      // Rising soot curls
      for (let i = 0; i < 3; i++) {
        drawDustPuff(
          ctx,
          10 + Math.sin(t * 4 + i * 2) * 8,
          -14 - (t - 0.34) * (26 + i * 11),
          9 + (t - 0.34) * 14,
          Math.max(0, 0.55 - (t - 0.34) * 0.35),
          '41, 37, 36'
        );
      }
      // Embers
      for (let i = 0; i < 6; i++) {
        const ex = 10 + Math.sin(i * 2.1 + t * 5) * (10 + i * 3);
        const ey = -10 - (t - 0.34) * (35 + (i % 3) * 14);
        ctx.fillStyle = `rgba(251, 146, 60, ${Math.max(0, 1 - (t - 0.34) * 0.9) * fade})`;
        ctx.beginPath();
        ctx.arc(ex, ey, 1.8 + (i % 2) * 0.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (unitId === 'sunherald') {
    // Cleric sinks gracefully to both knees, plants golden sun-standard, radiant motes float skyward
    const b = basePalette(team);
    const gold = '#f59e0b';
    const white = '#fef3c7';
    const k = easeInOutCubic(seg(t, 0.14, 0.72));

    const stand: JointPose = {
      hipX: 0, hipY: -18, shX: 1, shY: -35, hdX: 2, hdY: -44,
      bkX: -4, bkY: -9, baX: -7, baY: 0,
      fkX: 4, fkY: -9, faX: 6, faY: 0,
      beX: -6, beY: -27, bhX: -2, bhY: -22,
      feX: 9, feY: -28, fhX: 13, fhY: -28,
    };
    const pray: JointPose = {
      hipX: -2, hipY: -9, shX: 4, shY: -22, hdX: 9, hdY: -28,
      bkX: -2, bkY: -1, baX: -14, baY: -1,
      fkX: 5, fkY: -1, faX: -5, faY: -1,
      beX: 8, beY: -19, bhX: 13, bhY: -24,
      feX: 10, feY: -20, fhX: 13, fhY: -26,
    };
    const p = lerpPose(stand, pray, k);

    drawShadow(0, lerp(14, 21, k), 4.2);

    // Planted golden sun-standard
    ctx.save();
    ctx.translate(14, 1);
    ctx.rotate(lerp(0.18, -0.05, k));
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -56);
    ctx.stroke();
    // Sunburst topper
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -58, 5, 0, Math.PI * 2);
    ctx.fill();
    // Banner gently drooping
    ctx.save();
    ctx.scale(-1, 1);
    drawFlowingBanner(ctx, 0, -52, 16, 10, b.isEnemy ? '#dc2626' : gold, animPhase * (1 - k * 0.7), 0.7, false);
    ctx.restore();
    ctx.restore();

    drawArticulatedBody(ctx, p, {
      bodyColor: b.body,
      bootColor: gold,
      bootTrim: white,
      backLayer: () => {
        drawDeathCape(ctx, p.shX - 2, p.shY, 22, 13, white, gold, '#fde047', p.shX - 20, lerp(-6, -1, k), Math.sin(t * 3) * (1 - k));
      },
      torsoOverlay: () => {
        drawTorsoPlate(ctx, p, 10, 14, white, b.isEnemy ? '#7f1d1d' : '#b45309', '#fde047');
      },
      headgear: () => {
        // Golden halo slowly drifting upward as light fades
        ctx.strokeStyle = `rgba(253, 224, 71, ${fade * Math.max(0.2, 1 - t * 0.45)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(p.hdX, p.hdY - 10 - t * 7, 8, 2.5, 0, 0, Math.PI * 2);
        ctx.stroke();
      },
    });

    // Ascending golden sun motes
    for (let i = 0; i < 8; i++) {
      const mx = Math.sin(i * 1.9 + t * 3.5) * 16;
      const my = -8 - t * (26 + (i % 3) * 12) - i * 3;
      ctx.fillStyle = `rgba(254, 240, 138, ${fade * Math.max(0, 1 - t * 0.42)})`;
      ctx.beginPath();
      ctx.arc(mx, my, 2 + (i % 2) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (unitId === 'boulderbreaker') {
    // Smooth mechanical collapse: front wheel splays off -> frame slams asymmetrically -> arm snaps & flops -> crewman tumbles backward
    const c = boulderbreakerColors(team);
    const collapse = easeOutCubic(seg(t, 0.14, 0.72));
    const armSnap = easeOutCubic(seg(t, 0.05, 0.45));
    const crewAir = seg(t, 0.12, 0.78);
    const crewSettle = easeOutCubic(seg(t, 0.78, 1.08));

    drawShadow(0, lerp(36, 46, collapse), 6.5);
    drawImpactDustBurst(ctx, 18, t, 0.34, 0.6, 26, 13);
    drawImpactDustBurst(ctx, -18, t, 0.52, 0.6, 24, 12);

    // Tilting cracked oak chassis
    ctx.save();
    ctx.translate(0, collapse * 10);
    ctx.rotate(collapse * 0.24);
    ctx.fillStyle = c.woodMain;
    ctx.strokeStyle = c.woodDark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.roundRect(-26, -21, 56, 8, 2);
    ctx.fill();
    ctx.stroke();

    // Support struts cracking inward
    ctx.lineWidth = 6;
    ctx.strokeStyle = c.woodMain;
    ctx.beginPath();
    ctx.moveTo(-16, -20);
    ctx.lineTo(14, -44 + collapse * 10);
    ctx.moveTo(22, -20);
    ctx.lineTo(14, -44 + collapse * 10);
    ctx.stroke();

    // Throwing arm snapping up then flopping forward
    ctx.save();
    ctx.translate(6, -18);
    ctx.rotate(lerp(-2.2, -0.35, armSnap) + easeOutBounce(seg(t, 0.45, 0.9)) * 0.3);
    ctx.fillStyle = c.woodMain;
    ctx.fillRect(-4, -3.5, 42, 7);
    ctx.restore();
    // Rear wheel staying on axle
    drawSpokedWheel(ctx, -18, -10, 11, collapse * -1.4, c.woodDark, c.iron);
    ctx.restore();

    // Broken front spoked wheel rolling forward smoothly
    const wRoll = easeOutCubic(seg(t, 0.2, 1.15));
    drawSpokedWheel(ctx, 20 + wRoll * 26, -10 + Math.min(2, collapse * 2), 11, wRoll * 3.8, c.woodMain, c.iron);

    // Loose tumbling boulder bouncing ahead
    const bP = seg(t, 0.14, 0.88);
    drawBoulderPolygon(
      ctx,
      lerp(-24, 34, easeOutCubic(bP)),
      lerp(-40, -9, easeOutBounce(bP)),
      9.5,
      c.stone,
      c.stoneDark
    );

    // Timber splinters flying cleanly outward
    for (let i = 0; i < 6; i++) {
      const sp = seg(t, 0.1, 0.9);
      const ang = -2.4 + i * 0.42;
      const sx = Math.cos(ang) * easeOutCubic(sp) * (24 + (i % 3) * 10);
      const sy = Math.min(-2, -20 + Math.sin(ang) * sp * 28 + easeInCubic(sp) * 34);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang + sp * 4.5);
      ctx.fillStyle = i % 2 === 0 ? c.woodLight : c.iron;
      ctx.fillRect(-5, -1.6, 10, 3.2);
      ctx.restore();
    }

    // Stickman engineer crew member jumping/tumbled backward off the wreck
    const cx = lerp(-36, -58, easeOutCubic(crewAir));
    const cy = lerp(-14, -4, easeInCubic(crewAir)) - Math.sin(crewAir * Math.PI) * 16;
    const cRot = lerp(0, -1.55, easeOutCubic(crewAir));
    const cPose: JointPose = {
      hipX: 0, hipY: 0, shX: 2, shY: -13, hdX: 3, hdY: -20,
      bkX: 6, bkY: 6, baX: 11, baY: 12 - crewSettle * 8,
      fkX: 5, fkY: 7, faX: 12, faY: 11 - crewSettle * 6,
      beX: -5, beY: -10, bhX: -12, bhY: -17,
      feX: 7, feY: -12, fhX: 13, fhY: -18,
    };
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(cRot);
    drawArticulatedBody(ctx, cPose, {
      bodyColor: c.body,
      limbW: 3,
      torsoW: 4,
      headR: 5.5,
      headgear: () => {
        ctx.fillStyle = c.crewCap;
        ctx.beginPath();
        ctx.arc(cPose.hdX, cPose.hdY - 1, 6, Math.PI, Math.PI * 2);
        ctx.fill();
      },
    });
    ctx.restore();
  } else if (unitId === 'miner') {
    // Drops pickaxe, tumbles backward flat, brass headlamp dims while 5 gold nuggets spill & bounce out
    const b = basePalette(team);
    const fall = easeOutCubic(seg(t, 0.16, 0.72));
    const stand: JointPose = {
      hipX: 0, hipY: -16, shX: 2, shY: -32, hdX: 3, hdY: -40,
      bkX: -4, bkY: -8, baX: -7, baY: 0,
      fkX: 5, fkY: -8, faX: 7, faY: 0,
      beX: -5, beY: -26, bhX: -10, bhY: -20,
      feX: 8, feY: -26, fhX: 14, fhY: -22,
    };
    const flatBack: JointPose = {
      hipX: -14, hipY: -3, shX: -28, shY: -3, hdX: -36, hdY: -6,
      bkX: -6, bkY: -8, baX: -1, baY: -1,
      fkX: -4, fkY: -2, faX: 4, faY: -1,
      beX: -24, beY: -7, bhX: -18, bhY: -2,
      feX: -31, feY: -9, fhX: -40, fhY: -3,
    };
    const p = blendPoses([
      { t: 0, pose: stand },
      { t: 0.24, pose: { ...stand, hipX: -4, shX: -6, hdX: -7 }, ease: easeOutCubic },
      { t: 0.74, pose: flatBack, ease: easeOutCubic },
    ], t);

    drawShadow(lerp(0, -14, fall), lerp(13, 24, fall), 3.8);
    drawImpactDustBurst(ctx, -20, t, 0.62, 0.5, 14, 8);

    drawArticulatedBody(ctx, p, {
      bodyColor: b.body,
      bootColor: '#451a03',
      bootTrim: '#b45309',
      headgear: () => {
        ctx.save();
        ctx.translate(p.hdX, p.hdY);
        ctx.rotate(lerp(0, -1.5, fall));
        ctx.fillStyle = '#ca8a04';
        ctx.beginPath();
        ctx.arc(0, -1, 6.8, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = `rgba(254, 240, 138, ${Math.max(0.15, 1 - t * 0.6)})`;
        ctx.beginPath();
        ctx.arc(4.5, -3.5, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      },
    });

    // Tumbled pickaxe bouncing ahead
    const pxP = seg(t, 0.14, 0.75);
    ctx.save();
    ctx.translate(lerp(13, 24, easeOutCubic(pxP)), lerp(-22, -2, easeOutBounce(pxP)));
    ctx.rotate(lerp(-0.4, 1.5, easeOutCubic(pxP)));
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, -12);
    ctx.lineTo(0, 12);
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.arc(0, -8, 8, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
    ctx.restore();

    // 5 gold nuggets spilling & double-bouncing out of sack
    const nuggets = carryingGold ? 5 : 3;
    for (let i = 0; i < nuggets; i++) {
      const np = seg(t, 0.16 + i * 0.04, 0.85 + i * 0.05);
      const nx = lerp(-4, -2 + (i - (nuggets - 1) / 2) * 11, easeOutCubic(np));
      const ny = lerp(-18, -2.5, easeOutBounce(np));
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.ellipse(nx, ny, 3.2, 2.3, i * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (unitId === 'warlord') {
    // Giant Warlord — titanic stagger -> slams onto ONE knee (tremor!) -> dramatic pause -> colossal face-first collapse
    const b = basePalette(team);
    const stand: JointPose = {
      hipX: 0, hipY: -34, shX: 2, shY: -68, hdX: 4, hdY: -83,
      bkX: -8, bkY: -17, baX: -14, baY: 0,
      fkX: 9, fkY: -17, faX: 13, faY: 0,
      beX: -14, beY: -54, bhX: -24, bhY: -40,
      feX: 18, feY: -54, fhX: 28, fhY: -42,
    };
    const kneeCrash: JointPose = {
      hipX: -4, hipY: -20, shX: 8, shY: -50, hdX: 14, hdY: -62,
      bkX: -6, bkY: -2, baX: -28, baY: -2,
      fkX: 14, fkY: -16, faX: 16, faY: 0,
      beX: -8, beY: -38, bhX: -16, bhY: -20,
      feX: 18, feY: -34, fhX: 20, fhY: -2,
    };
    const faceSlam: JointPose = {
      hipX: 14, hipY: -9, shX: 44, shY: -8, hdX: 58, hdY: -6,
      bkX: -4, bkY: -6, baX: -24, baY: -2,
      fkX: -2, fkY: -4, faX: -20, faY: -1,
      beX: 34, beY: -14, bhX: 26, bhY: -2,
      feX: 54, feY: -6, fhX: 70, fhY: -2,
    };
    const p = blendPoses([
      { t: 0, pose: stand },
      { t: 0.28, pose: { ...stand, hipX: -8, shX: -10, hdX: -12 }, ease: easeOutCubic },
      { t: 0.72, pose: kneeCrash, ease: easeInCubic },
      { t: 0.96, pose: { ...kneeCrash, shX: 12, shY: -46, hdX: 20, hdY: -55 }, ease: easeInOutCubic },
      { t: 1.32, pose: faceSlam, ease: easeInCubic },
    ], t);

    const fP = easeOutCubic(seg(t, 0.72, 1.32));
    drawShadow(lerp(0, 22, fP), lerp(32, 54, fP), 8);
    drawImpactDustBurst(ctx, 18, t, 0.68, 0.6, 28, 15);
    drawImpactDustBurst(ctx, 50, t, 1.28, 0.75, 42, 20);

    // Expanding crimson shockwave rings on knee slam and face slam
    for (const [start, maxR] of [[0.7, 56], [1.3, 98]] as Array<[number, number]>) {
      const rp = seg(t, start, start + 0.72);
      if (rp > 0 && rp < 1) {
        ctx.strokeStyle = `rgba(239, 68, 68, ${(1 - rp) * 0.78})`;
        ctx.lineWidth = 4 * (1 - rp * 0.5);
        ctx.beginPath();
        ctx.ellipse(start > 1 ? 42 : 14, 2, 18 + rp * maxR, 5 + rp * (maxR * 0.24), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    drawArticulatedBody(ctx, p, {
      bodyColor: b.body,
      limbW: 8.6,
      torsoW: 13.5,
      headR: 12,
      eyeColor: '#ef4444',
      bootColor: '#1f1215',
      bootTrim: '#b91c1c',
      backLayer: () => {
        drawDeathCape(ctx, p.shX - 6, p.shY + 2, 42, 24, '#7f1d1d', '#2b0909', '#ef4444', p.shX - 38, lerp(-8, -2, fP), Math.sin(t * 4) * (1 - fP));
      },
      torsoOverlay: () => {
        drawTorsoPlate(ctx, p, 24, 30, '#450a0a', '#180909', '#dc2626');
      },
      headgear: () => {
        ctx.save();
        ctx.translate(p.hdX, p.hdY);
        ctx.rotate(lerp(0, 1.45, fP));
        // Massive horned helm
        ctx.fillStyle = '#292524';
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -1, 13, Math.PI * 0.85, Math.PI * 2.15);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Ivory-to-ash horns
        ctx.strokeStyle = '#e7e5e4';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-9, -6);
        ctx.quadraticCurveTo(-18, -14, -14, -22);
        ctx.moveTo(9, -6);
        ctx.quadraticCurveTo(18, -14, 14, -22);
        ctx.stroke();
        ctx.restore();
      },
    });

    // Colossal spiked iron club rolling loose beside fallen hand
    const cP = seg(t, 0.9, 1.48);
    ctx.save();
    ctx.translate(lerp(24, 78, easeOutCubic(cP)), lerp(-12, -5, easeOutBounce(cP)));
    ctx.rotate(lerp(0.25, 1.56, easeOutCubic(cP)));
    ctx.fillStyle = '#44403c';
    ctx.beginPath();
    ctx.roundRect(-5, -24, 10, 44, 4);
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.strokeStyle = '#b91c1c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, -20, 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (unitId === 'iron_golem') {
    // Shattering granite golem drops heavily to one knee as violet core dims
    const kP = easeOutCubic(seg(t, 0, 0.58));
    const coreAlpha = Math.max(0, 1 - t * 0.72);
    drawShadow(0, lerp(24, 30, kP), 6.2);
    ctx.save();
    ctx.translate(0, lerp(0, 14, kP));
    ctx.rotate(lerp(0, 0.48, kP));
    const stone = ctx.createLinearGradient(-16, -68, 18, -10);
    stone.addColorStop(0, '#64748b');
    stone.addColorStop(1, '#1e293b');
    ctx.fillStyle = stone;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-18, -56, 36, 38, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = `rgba(192, 132, 252, ${coreAlpha})`;
    ctx.beginPath();
    ctx.arc(0, -37, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Loose floating rubble chips scattering outward
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const dist = lerp(8, 36, easeOutCubic(seg(t, 0.05, 0.9)));
      ctx.fillStyle = i % 2 === 0 ? '#64748b' : '#475569';
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * dist, -8 - Math.abs(Math.sin(ang)) * 12 + t * 8, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (unitId === 'arcanist' || unitId === 'necromancer' || unitId === 'storm_caller') {
    // Magicians collapse into glowing cloak & dissolve upward into rune motes
    const fallP = easeOutCubic(seg(t, 0, 0.62));
    const robeCol = unitId === 'arcanist' ? '#4c1d95' : unitId === 'necromancer' ? '#134e4a' : '#1e3a8a';
    const glowCol = unitId === 'arcanist' ? '#e879f9' : unitId === 'necromancer' ? '#34d399' : '#38bdf8';
    drawShadow(0, lerp(13, 22, fallP), 4.5);
    ctx.save();
    ctx.translate(0, lerp(0, 4, fallP));
    ctx.scale(lerp(1, 1.35, fallP), lerp(1, 0.25, fallP));
    ctx.fillStyle = robeCol;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(0, -52, 12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    for (let i = 0; i < 7; i++) {
      const px = Math.sin(i * 2.1 + t * 3) * (8 + t * 14);
      const py = -10 - (t * 48 + i * 7);
      ctx.fillStyle = glowCol;
      ctx.globalAlpha = fade * 0.85;
      ctx.beginPath();
      ctx.arc(px, py, 2.5 - (i % 2) * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawArcanist(
  ctx: CanvasRenderingContext2D,
  _team: Team,
  state: string,
  animPhase: number,
  atk: number
) {
  const hover = Math.sin(animPhase * 4.5) * 3.5;
  const castLean = state === 'attack' ? Math.sin(atk * Math.PI) * 7 : 0;
  drawGroundShadow(ctx, 13, 4.4);
  ctx.save();
  ctx.translate(0, -4 + hover);
  // Flowing billowing violet mantle
  const capeWave = Math.sin(animPhase * 6) * 5;
  const robeGrad = ctx.createLinearGradient(-12, -52, 12, 0);
  robeGrad.addColorStop(0, '#a855f7');
  robeGrad.addColorStop(0.5, '#581c87');
  robeGrad.addColorStop(1, '#1e1b4b');
  ctx.fillStyle = robeGrad;
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-6, -42);
  ctx.quadraticCurveTo(-18 + capeWave * 0.5, -22, -16 + capeWave, -2);
  ctx.lineTo(10, -2);
  ctx.quadraticCurveTo(9, -24, 6 + castLean * 0.3, -42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Hooded pointed cowl & glowing violet eyes
  ctx.fillStyle = '#3b0764';
  ctx.beginPath();
  ctx.moveTo(-9, -40);
  ctx.quadraticCurveTo(-4, -64, 4, -58);
  ctx.lineTo(9, -40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#0f0a1e';
  ctx.beginPath();
  ctx.ellipse(2, -45, 5.5, 6.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f0abfc';
  ctx.beginPath();
  ctx.arc(3.8, -45.5, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Arcane crystal staff & pulsing void orb
  const sx = 12 + castLean;
  ctx.strokeStyle = '#e9d5ff';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx - 3, -6);
  ctx.lineTo(sx + 4, -52);
  ctx.stroke();
  const orbR = 5.5 + (state === 'attack' ? Math.sin(atk * Math.PI) * 3.5 : Math.sin(animPhase * 6) * 0.8);
  const orbGrad = ctx.createRadialGradient(sx + 4, -56, 1, sx + 4, -56, orbR * 2.1);
  orbGrad.addColorStop(0, '#fae8ff');
  orbGrad.addColorStop(0.45, '#d946ef');
  orbGrad.addColorStop(1, 'rgba(168,85,247,0)');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(sx + 4, -56, orbR * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawNecromancer(
  ctx: CanvasRenderingContext2D,
  _team: Team,
  state: string,
  animPhase: number,
  atk: number
) {
  const sway = Math.sin(animPhase * 3.6) * 2.2;
  const castPush = state === 'attack' ? Math.sin(atk * Math.PI) * 6 : 0;
  drawGroundShadow(ctx, 13, 4.4);
  ctx.save();
  ctx.translate(0, sway * 0.4);
  const cloakWave = Math.sin(animPhase * 5.2) * 4.5;
  const cloakGrad = ctx.createLinearGradient(-10, -52, 10, 0);
  cloakGrad.addColorStop(0, '#115e59');
  cloakGrad.addColorStop(0.55, '#134e4a');
  cloakGrad.addColorStop(1, '#042f2e');
  ctx.fillStyle = cloakGrad;
  ctx.strokeStyle = '#5eead4';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7, -42);
  ctx.quadraticCurveTo(-19 + cloakWave, -18, -14 + cloakWave, 0);
  ctx.lineTo(10, 0);
  ctx.quadraticCurveTo(9, -22, 6, -42);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Bone skull mask & hood
  ctx.fillStyle = '#0f2f2e';
  ctx.beginPath();
  ctx.arc(0, -45, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.beginPath();
  ctx.ellipse(2, -44.5, 5.2, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(4, -45.5, 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Crooked bone staff with glowing jade lantern
  const sx = 12 + castPush;
  ctx.strokeStyle = '#a8a29e';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx - 2, 0);
  ctx.quadraticCurveTo(sx + 2, -28, sx + 5, -50);
  ctx.stroke();
  const lg = ctx.createRadialGradient(sx + 7, -50, 1, sx + 7, -50, 12);
  lg.addColorStop(0, '#ecfdf5');
  lg.addColorStop(0.5, '#10b981');
  lg.addColorStop(1, 'rgba(16,185,129,0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(sx + 7, -50, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawIronGolem(
  ctx: CanvasRenderingContext2D,
  _team: Team,
  state: string,
  animPhase: number,
  atk: number
) {
  const walk = state === 'walk' || state === 'charge' ? Math.sin(animPhase * 4.5) : 0;
  const slam = state === 'attack' ? Math.sin(atk * Math.PI) : 0;
  drawGroundShadow(ctx, 25, 7);
  ctx.save();
  ctx.translate(0, Math.abs(walk) * -2.8);

  // Heavy pillar legs
  ctx.fillStyle = '#334155';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-14 - walk * 4, -24, 12, 24, 4);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(2 + walk * 4, -24, 12, 24, 4);
  ctx.fill();
  ctx.stroke();

  // Hulking granite torso with beveled gradients
  const bodyGrad = ctx.createLinearGradient(-20, -68, 22, -22);
  bodyGrad.addColorStop(0, '#94a3b8');
  bodyGrad.addColorStop(0.5, '#475569');
  bodyGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(-22, -56);
  ctx.lineTo(-14, -68);
  ctx.lineTo(14, -68);
  ctx.lineTo(22, -54);
  ctx.lineTo(16, -24);
  ctx.lineTo(-16, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing violet rune core in chest
  const corePulse = 7 + Math.sin(animPhase * 5) * 1.3 + slam * 3;
  const coreGrad = ctx.createRadialGradient(2, -46, 1, 2, -46, corePulse * 1.7);
  coreGrad.addColorStop(0, '#fae8ff');
  coreGrad.addColorStop(0.4, '#a855f7');
  coreGrad.addColorStop(1, 'rgba(124,58,237,0)');
  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(2, -46, corePulse * 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Carved visor head
  ctx.fillStyle = '#475569';
  ctx.beginPath();
  ctx.roundRect(-9, -81, 19, 15, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c084fc';
  ctx.fillRect(-1, -76, 8, 3);

  // Massive swinging granite fist
  ctx.save();
  ctx.translate(16, -54);
  ctx.rotate(slam * -1.45 + 0.25 + walk * 0.12);
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.roundRect(-5, 0, 15, 34, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.roundRect(-8, 28, 21, 16, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
}

function drawStormCaller(
  ctx: CanvasRenderingContext2D,
  _team: Team,
  state: string,
  animPhase: number,
  atk: number
) {
  const hover = Math.sin(animPhase * 5.2) * 4;
  const raise = state === 'attack' ? Math.sin(atk * Math.PI) * 10 : 0;
  drawGroundShadow(ctx, 13, 4.4);
  ctx.save();
  ctx.translate(0, -5 + hover);

  // Flowing sky-blue & sapphire mantle
  const wave = Math.sin(animPhase * 7) * 5;
  const grad = ctx.createLinearGradient(-12, -56, 12, 0);
  grad.addColorStop(0, '#38bdf8');
  grad.addColorStop(0.5, '#1d4ed8');
  grad.addColorStop(1, '#172554');
  ctx.fillStyle = grad;
  ctx.strokeStyle = '#bae6fd';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-7, -44);
  ctx.quadraticCurveTo(-20 + wave * 0.6, -20, -16 + wave, 0);
  ctx.lineTo(10, 0);
  ctx.quadraticCurveTo(9, -24, 6, -44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Winged silver circlet & lightning eyes
  ctx.fillStyle = '#1e3a8a';
  ctx.beginPath();
  ctx.arc(0, -47, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-8, -50);
  ctx.lineTo(0, -56);
  ctx.lineTo(8, -50);
  ctx.stroke();
  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.arc(3.5, -47, 1.8, 0, Math.PI * 2);
  ctx.fill();

  // Raised crackling storm rod
  ctx.strokeStyle = '#e0f2fe';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(10, -10 - raise * 0.4);
  ctx.lineTo(16, -54 - raise);
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(16, -56 - raise, 5 + (state === 'attack' ? 3 : 0), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(16, -56 - raise, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMiner(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number,
  carryingGold: boolean
) {
  const b = basePalette(team);
  drawGroundShadow(ctx, 13, 3.4);

  const stride = state === 'walk' ? Math.sin(animPhase * 10) : 0;
  const bob = state === 'walk' ? Math.abs(Math.cos(animPhase * 10)) * 2 : 0;
  const hipX = 0;
  const hipY = -16 - bob;
  const shX = 2;
  const shY = hipY - 16;
  const hdX = shX + 1;
  const hdY = shY - 8;

  // Legs
  drawLimb(ctx, hipX, hipY, hipX - stride * 6, -8, 3.6, b.body);
  drawLimb(ctx, hipX - stride * 6, -8, hipX - stride * 10, 0, 3.4, b.body);
  drawLimb(ctx, hipX, hipY, hipX + stride * 6 + 2, -8, 3.6, b.body);
  drawLimb(ctx, hipX + stride * 6 + 2, -8, hipX + stride * 10 + 2, 0, 3.4, b.body);

  // Soft Drawstring Leather Sack / Glowing Gold Nugget Pouch with gradient volume
  const sackGrad = ctx.createRadialGradient(shX - 7, shY + 6, 1, shX - 6, shY + 9, 10);
  if (carryingGold) {
    sackGrad.addColorStop(0, '#fef08a');
    sackGrad.addColorStop(0.55, '#eab308');
    sackGrad.addColorStop(1, '#a16207');
  } else {
    sackGrad.addColorStop(0, '#b45309');
    sackGrad.addColorStop(0.6, '#78350f');
    sackGrad.addColorStop(1, '#451a03');
  }
  ctx.fillStyle = sackGrad;
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(shX - 4.5, shY + 2.5);
  ctx.quadraticCurveTo(shX - (carryingGold ? 13 : 10), shY + 4, shX - (carryingGold ? 12 : 10), shY + 11.5);
  ctx.quadraticCurveTo(shX - 7, shY + (carryingGold ? 17 : 14), shX - 1.5, shY + 11.5);
  ctx.quadraticCurveTo(shX - 1, shY + 6, shX - 4.5, shY + 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (carryingGold) {
    ctx.fillStyle = '#fffbeb';
    ctx.beginPath();
    ctx.arc(shX - 8, shY + 7, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  // Torso + warm leather harness strap
  drawLimb(ctx, hipX, hipY, shX, shY, 4.6, b.body);
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(shX - 3, shY + 1);
  ctx.lineTo(hipX + 2.5, hipY);
  ctx.stroke();
  drawBoot(ctx, hipX - stride * 10, 0, '#451a03', '#b45309');
  drawBoot(ctx, hipX + stride * 10 + 2, 0, '#451a03', '#d97706');

  // Head + Shaded Miner Helmet with glowing brass headlamp
  ctx.fillStyle = b.body;
  ctx.beginPath();
  ctx.arc(hdX, hdY, 6.8, 0, Math.PI * 2);
  ctx.fill();
  const mHelmGrad = ctx.createRadialGradient(hdX - 2, hdY - 5, 1, hdX, hdY - 1, 9);
  if (b.isEnemy) {
    mHelmGrad.addColorStop(0, '#fca5a5');
    mHelmGrad.addColorStop(0.55, '#dc2626');
    mHelmGrad.addColorStop(1, '#7f1d1d');
  } else {
    mHelmGrad.addColorStop(0, '#fef08a');
    mHelmGrad.addColorStop(0.55, '#eab308');
    mHelmGrad.addColorStop(1, '#854d0e');
  }
  ctx.fillStyle = mHelmGrad;
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(hdX, hdY - 1, 7.6, Math.PI, Math.PI * 2, false);
  ctx.lineTo(hdX + 9.5, hdY - 1);
  ctx.lineTo(hdX - 7.6, hdY - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Brass headlamp bulb
  ctx.fillStyle = '#fef9c3';
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(hdX + 6, hdY - 4.2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Swinging Pickaxe with steel bevel gradient
  const swing = state === 'attack' ? Math.sin(atk * Math.PI * 2) * 1.15 : -0.45;
  const handX = shX + 9;
  const handY = shY + 4;
  drawLimb(ctx, shX, shY + 2, handX, handY, 3, b.body);

  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(swing);
  const handleGrad = ctx.createLinearGradient(-2, 0, 2, 0);
  handleGrad.addColorStop(0, '#92400e');
  handleGrad.addColorStop(1, '#451a03');
  ctx.strokeStyle = handleGrad;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(0, 6);
  ctx.lineTo(0, -18);
  ctx.stroke();
  const pickGrad = ctx.createLinearGradient(-9, -19, 9, -14);
  pickGrad.addColorStop(0, '#f8fafc');
  pickGrad.addColorStop(0.5, '#94a3b8');
  pickGrad.addColorStop(1, '#334155');
  ctx.strokeStyle = pickGrad;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, -15);
  ctx.quadraticCurveTo(0, -21, 9, -15);
  ctx.stroke();
  ctx.restore();
}

function drawWarlord(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number
) {
  const b = basePalette(team);
  drawGroundShadow(ctx, 34, 9);

  const stride = state === 'walk' ? Math.sin(animPhase * 4.8) : 0;
  const bob = state === 'walk' ? Math.abs(Math.cos(animPhase * 4.8)) * 3.5 : Math.sin(animPhase * 1.8) * 1.5;

  const hipX = 0;
  const hipY = -42 - bob;
  const shX = 3;
  const shY = hipY - 40;
  const hdX = shX + 2;
  const hdY = shY - 18;

  const armor = b.isEnemy ? '#2b181b' : '#334155';
  const crimson = b.isEnemy ? '#dc2626' : '#2563eb';
  const gold = '#d97706';

  // Colossal titan legs
  drawLimb(ctx, hipX, hipY, hipX - 8 - stride * 12, -21, 10, b.body);
  drawLimb(ctx, hipX - 8 - stride * 12, -21, hipX - 12 - stride * 18, 0, 10.5, armor);
  drawLimb(ctx, hipX, hipY, hipX + 8 + stride * 12, -21, 10, b.body);
  drawLimb(ctx, hipX + 8 + stride * 12, -21, hipX + 12 + stride * 18, 0, 10.5, armor);

  // Tattered flowing crimson warlord cape billowing in the wind
  drawFlowingCape(ctx, {
    anchorX: shX - 6,
    anchorY: shY - 2,
    length: 44,
    width: 66,
    color: b.isEnemy ? '#991b1b' : '#1d4ed8',
    shadeColor: b.isEnemy ? '#450a0a' : '#172554',
    trimColor: '#d97706',
    animPhase,
    state,
    style: 'tattered',
    collarWidth: 10,
  });

  // Giant Spiked Iron Greatclub
  let clubAngle = -0.8;
  let armX = shX + 20;
  let armY = shY + 14;
  if (state === 'attack') {
    if (atk < 0.45) {
      const p = atk / 0.45;
      clubAngle = -0.8 - p * 1.4;
      armX = shX + 20 - p * 28;
      armY = shY + 14 - p * 36;
    } else {
      const p = (atk - 0.45) / 0.55;
      clubAngle = -2.2 + p * 3.1;
      armX = shX - 8 + p * 44;
      armY = shY - 22 + p * 54;
    }
  }
  drawLimb(ctx, shX, shY + 4, armX, armY, 8.5, b.body);

  ctx.save();
  ctx.translate(armX, armY);
  ctx.rotate(clubAngle);
  // Tapered heavy hardwood shaft & forged gradient iron war-head
  const clubWood = ctx.createLinearGradient(-4, 0, 5, 0);
  clubWood.addColorStop(0, '#78350f');
  clubWood.addColorStop(1, '#2d1103');
  ctx.fillStyle = clubWood;
  ctx.beginPath();
  ctx.moveTo(-2.5, 6);
  ctx.lineTo(2.5, 6);
  ctx.lineTo(4.6, -54);
  ctx.lineTo(-4.6, -54);
  ctx.closePath();
  ctx.fill();
  const clubHead = ctx.createRadialGradient(-4, -66, 2, 0, -64, 22);
  clubHead.addColorStop(0, '#94a3b8');
  clubHead.addColorStop(0.5, '#3f3f46');
  clubHead.addColorStop(1, '#09090b');
  ctx.fillStyle = clubHead;
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-9, -46);
  ctx.quadraticCurveTo(-15, -62, -10.5, -75);
  ctx.quadraticCurveTo(0, -85, 10.5, -75);
  ctx.quadraticCurveTo(15, -62, 9, -46);
  ctx.quadraticCurveTo(0, -42, -9, -46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Spikes with bright steel glint
  for (const sy of [-72, -60, -49]) {
    const spGrad = ctx.createLinearGradient(12, sy, 20, sy);
    spGrad.addColorStop(0, '#94a3b8');
    spGrad.addColorStop(1, '#f8fafc');
    ctx.fillStyle = spGrad;
    ctx.beginPath();
    ctx.moveTo(12, sy - 3);
    ctx.lineTo(20, sy);
    ctx.lineTo(12, sy + 3);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-12, sy - 3);
    ctx.lineTo(-20, sy);
    ctx.lineTo(-12, sy + 3);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Armored titan torso cuirass with gradient sheen & crimson spiked pauldrons
  drawLimb(ctx, hipX, hipY, shX, shY, 16, armor);
  drawArmorPlate(ctx, (hipX + shX) * 0.5 + 1, shY + 2, 28, 34, '#64748b', armor, gold);
  const paulGrad = ctx.createRadialGradient(shX + 1, shY - 3, 2, shX + 4, shY + 2, 15);
  paulGrad.addColorStop(0, b.isEnemy ? '#f87171' : '#60a5fa');
  paulGrad.addColorStop(0.55, crimson);
  paulGrad.addColorStop(1, '#450a0a');
  ctx.fillStyle = paulGrad;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(shX + 4, shY + 2, 13.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Shaded Horned Skull Helm
  ctx.fillStyle = b.body;
  ctx.beginPath();
  ctx.arc(hdX, hdY, 14, 0, Math.PI * 2);
  ctx.fill();
  const wHelmGrad = ctx.createRadialGradient(hdX - 5, hdY - 8, 2, hdX, hdY - 2, 17);
  wHelmGrad.addColorStop(0, '#64748b');
  wHelmGrad.addColorStop(0.55, armor);
  wHelmGrad.addColorStop(1, '#09090b');
  ctx.fillStyle = wHelmGrad;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(hdX, hdY - 2, 15.5, Math.PI * 0.85, Math.PI * 2.15, false);
  ctx.lineTo(hdX + 14, hdY + 6);
  ctx.lineTo(hdX - 14, hdY + 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Glowing menacing eye with soft radial aura
  const eyeGlow = ctx.createRadialGradient(hdX + 7, hdY - 0.4, 1, hdX + 7, hdY - 0.4, 9);
  eyeGlow.addColorStop(0, 'rgba(254, 202, 202, 0.95)');
  eyeGlow.addColorStop(0.45, 'rgba(239, 68, 68, 0.7)');
  eyeGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = eyeGlow;
  ctx.beginPath();
  ctx.arc(hdX + 7, hdY - 0.4, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fecaca';
  ctx.fillRect(hdX + 4, hdY - 2, 6, 3.2);
  // Giant curved ivory-to-ash gradient horns
  for (const s of [-1, 1]) {
    const hGrad = ctx.createLinearGradient(hdX + s * 6, hdY - 10, hdX + s * 18, hdY - 34);
    hGrad.addColorStop(0, '#78716c');
    hGrad.addColorStop(0.5, '#d6d3d1');
    hGrad.addColorStop(1, '#fefce8');
    ctx.fillStyle = hGrad;
    ctx.beginPath();
    ctx.moveTo(hdX + s * 10, hdY - 9);
    ctx.quadraticCurveTo(hdX + s * 24, hdY - 22, hdX + s * 14, hdY - 34);
    ctx.quadraticCurveTo(hdX + s * 14, hdY - 18, hdX + s * 4, hdY - 12);
    ctx.closePath();
    ctx.fill();
  }
}

export function drawOreVein(ctx: CanvasRenderingContext2D, x: number, groundY: number, time: number) {
  ctx.save();
  ctx.translate(x, groundY + 4);
  // Shadow
  ctx.fillStyle = 'rgba(20, 16, 12, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-2, 4, 24, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  // Dark rock base
  ctx.fillStyle = '#57534e';
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-20, 3);
  ctx.lineTo(-14, -18);
  ctx.lineTo(0, -24);
  ctx.lineTo(15, -16);
  ctx.lineTo(20, 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Gleaming gold ore veins
  const pulse = 0.8 + Math.sin(time * 3.5 + x) * 0.2;
  ctx.fillStyle = `rgba(250, 204, 21, ${pulse})`;
  ctx.beginPath();
  ctx.moveTo(-9, -12);
  ctx.lineTo(-3, -20);
  ctx.lineTo(3, -10);
  ctx.lineTo(-4, -5);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(5, -6);
  ctx.lineTo(11, -14);
  ctx.lineTo(14, -4);
  ctx.lineTo(7, -1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawAegiswall(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number
) {
  const b = basePalette(team);
  drawGroundShadow(ctx, 18, 5);

  const stride = state === 'walk' ? Math.sin(animPhase * 6.5) : 0;
  const bob = state === 'walk' ? Math.abs(Math.cos(animPhase * 6.5)) * 1.8 : Math.sin(animPhase * 1.8) * 0.6;
  const hipX = -3;
  const hipY = -19 - bob;
  const shX = hipX + 2;
  const shY = hipY - 19;
  const hdX = shX + 1;
  const hdY = shY - 9;

  const steelMain = b.isEnemy ? '#3b3336' : '#64748b';
  const steelDark = b.isEnemy ? '#1e1819' : '#334155';
  const trim = b.isEnemy ? '#dc2626' : '#d97706';
  const plume = b.isEnemy ? '#b91c1c' : '#991b1b';

  // Sturdy legs with shin greaves
  drawLimb(ctx, hipX, hipY, hipX - 4 - stride * 5, -9, 5, b.body);
  drawLimb(ctx, hipX - 4 - stride * 5, -9, hipX - 6 - stride * 8, 0, 5.2, steelMain);
  drawLimb(ctx, hipX, hipY, hipX + 4 + stride * 5, -9, 5, b.body);
  drawLimb(ctx, hipX + 4 + stride * 5, -9, hipX + 6 + stride * 8, 0, 5.2, steelMain);

  // Back hammer arm (swings overhead during attack)
  let hAngle = 2.3;
  if (state === 'attack') {
    hAngle = atk < 0.4 ? 2.3 - (atk / 0.4) * 3.1 : -0.8 + ((atk - 0.4) / 0.6) * 1.9;
  }
  const armX = shX - 9 + (state === 'attack' && atk >= 0.4 ? 18 * Math.sin((atk - 0.4) * 3) : 0);
  const armY = shY + 5 + (state === 'attack' && atk < 0.4 ? -12 * (atk / 0.4) : 0);
  drawLimb(ctx, shX, shY + 2, armX, armY, 4.2, b.body);
  ctx.save();
  ctx.translate(armX, armY);
  ctx.rotate(hAngle);
  ctx.fillStyle = '#5c3416';
  ctx.fillRect(-1.8, -18, 3.6, 20);
  // Tapered flared warhammer head with steel bevel gradient & brass collar
  const hGrad = ctx.createLinearGradient(-8, -24, 8, -15);
  hGrad.addColorStop(0, '#cbd5e1');
  hGrad.addColorStop(0.5, steelMain);
  hGrad.addColorStop(1, steelDark);
  ctx.fillStyle = hGrad;
  ctx.strokeStyle = steelDark;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-7.5, -24);
  ctx.quadraticCurveTo(0, -21, 7.5, -24);
  ctx.lineTo(8.2, -15.2);
  ctx.quadraticCurveTo(0, -18, -8.2, -15.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = trim;
  ctx.fillRect(-2.4, -15.5, 4.8, 2.5);
  ctx.restore();

  // Flowing armored mantle cape behind Aegiswall
  drawFlowingCape(ctx, {
    anchorX: shX - 4,
    anchorY: shY + 1,
    length: 22,
    width: 28,
    color: b.isEnemy ? '#7f1d1d' : '#1e3a8a',
    shadeColor: b.isEnemy ? '#450a0a' : '#0f172a',
    trimColor: trim,
    animPhase,
    state,
    style: 'scallop',
    collarWidth: 6,
  });

  // Heavy armored torso cuirass + curved waist sash + clasp
  drawLimb(ctx, hipX, hipY, shX, shY, 6.4, b.body);
  drawArmorPlate(ctx, (hipX + shX) * 0.5 + 0.5, shY + 1, 14.5, 17.5, '#cbd5e1', steelDark, trim);
  // Curved leather waist sash
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.moveTo(hipX - 6.6, hipY - 2.6);
  ctx.quadraticCurveTo(hipX, hipY - 0.8, hipX + 6.6, hipY - 2.6);
  ctx.lineTo(hipX + 6.2, hipY + 1.2);
  ctx.quadraticCurveTo(hipX, hipY + 3.2, hipX - 6.2, hipY + 1.2);
  ctx.closePath();
  ctx.fill();
  // Rounded gold clasp
  ctx.fillStyle = '#eab308';
  ctx.beginPath();
  ctx.ellipse(hipX, hipY + 0.3, 2.8, 2.3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Layered shoulder pauldron & boots
  drawPauldron(ctx, shX - 1, shY + 2, 6.8, steelMain, '#e2e8f0', trim);
  drawBoot(ctx, hipX - 6 - stride * 8, 0, steelDark, trim);
  drawBoot(ctx, hipX + 6 + stride * 8, 0, steelDark, trim);

  // Head + Knight Visored Helm & Gradient Plume
  const pGrad = ctx.createLinearGradient(hdX - 14, hdY - 16, hdX + 2, hdY - 6);
  pGrad.addColorStop(0, '#450a0a');
  pGrad.addColorStop(0.5, plume);
  pGrad.addColorStop(1, '#f87171');
  ctx.fillStyle = pGrad;
  ctx.beginPath();
  ctx.moveTo(hdX - 2, hdY - 8);
  ctx.quadraticCurveTo(hdX - 10, hdY - 19, hdX - 14, hdY - 5);
  ctx.quadraticCurveTo(hdX - 4, hdY - 10, hdX + 4, hdY - 8);
  ctx.closePath();
  ctx.fill();

  const helmGrad = ctx.createRadialGradient(hdX - 3, hdY - 4, 1, hdX, hdY - 1, 10);
  helmGrad.addColorStop(0, '#cbd5e1');
  helmGrad.addColorStop(0.55, steelMain);
  helmGrad.addColorStop(1, steelDark);
  ctx.fillStyle = helmGrad;
  ctx.strokeStyle = steelDark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(hdX, hdY - 1, 9.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Visor slit
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(hdX + 1, hdY - 2, 7.5, 2.6);
  ctx.fillStyle = b.eyeColor;
  ctx.fillRect(hdX + 4, hdY - 1.5, 2.8, 1.4);

  // Curved Arched Pavise / Bastion Kite Shield (sculpted silhouette, no boxy rectangle)
  const shieldX = shX + 11;
  const shieldY = -23 - bob;
  ctx.save();
  ctx.translate(shieldX, shieldY);
  const sGrad = ctx.createLinearGradient(-9, -21, 9, 22);
  sGrad.addColorStop(0, '#cbd5e1');
  sGrad.addColorStop(0.45, steelDark);
  sGrad.addColorStop(1, steelMain);
  ctx.fillStyle = sGrad;
  ctx.strokeStyle = trim;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -23);
  ctx.quadraticCurveTo(9.5, -21.5, 9.5, -11);
  ctx.bezierCurveTo(9.8, 3, 6.5, 16, 0, 23);
  ctx.bezierCurveTo(-6.5, 16, -9.8, 3, -9.5, -11);
  ctx.quadraticCurveTo(-9.5, -21.5, 0, -23);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Curved specular bevel ridge
  ctx.fillStyle = 'rgba(241, 245, 249, 0.24)';
  ctx.beginPath();
  ctx.moveTo(-1, -19.5);
  ctx.quadraticCurveTo(-6.8, -18, -6.8, -10);
  ctx.bezierCurveTo(-6.8, 1.5, -4.5, 12.5, -0.8, 19);
  ctx.lineTo(-0.8, -19.5);
  ctx.closePath();
  ctx.fill();
  // Brass rivets hugging the arch
  ctx.fillStyle = '#fde68a';
  for (const [rx, ry] of [[-5.6, -13], [5.6, -13], [-5.2, 6], [5.2, 6]]) {
    ctx.beginPath();
    ctx.arc(rx, ry, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  // Curved gold crest emblem
  ctx.fillStyle = trim;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.quadraticCurveTo(4.5, -5.5, 4.2, 1);
  ctx.quadraticCurveTo(2.5, 5.5, 0, 7.5);
  ctx.quadraticCurveTo(-2.5, 5.5, -4.2, 1);
  ctx.quadraticCurveTo(-4.5, -5.5, 0, -7);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawShadowblade(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number
) {
  const b = basePalette(team);
  drawGroundShadow(ctx, 13, 3.2);

  const stride = state === 'walk' || state === 'charge' ? Math.sin(animPhase * 14) : 0;
  const bob = state === 'walk' ? Math.abs(Math.cos(animPhase * 14)) * 2.8 : Math.sin(animPhase * 3.5) * 1;
  const crouch = state === 'walk' ? 0.42 : state === 'attack' ? 0.48 : 0.22;

  const hipX = -2;
  const hipY = -15 - bob;
  const shX = hipX + Math.sin(crouch) * 18;
  const shY = hipY - Math.cos(crouch) * 18;
  const hdX = shX + Math.sin(crouch) * 7;
  const hdY = shY - 8;

  const cloth = b.isEnemy ? '#2c1719' : '#334155';
  const scarf = b.isEnemy ? '#dc2626' : '#475569';
  const blade = '#e2e8f0';

  // Agile running legs
  drawLimb(ctx, hipX, hipY, hipX - stride * 8, -8, 3.6, b.body);
  drawLimb(ctx, hipX - stride * 8, -8, hipX - stride * 14, 0, 3.2, b.body);
  drawLimb(ctx, hipX, hipY, hipX + stride * 8 + 2, -8, 3.6, b.body);
  drawLimb(ctx, hipX + stride * 8 + 2, -8, hipX + stride * 14 + 2, 0, 3.2, b.body);

  // Flowing multi-wave tapered ninja scarf ribbons
  drawFlowingCape(ctx, {
    anchorX: shX - 2,
    anchorY: shY - 2,
    length: 31,
    width: 11,
    color: scarf,
    shadeColor: b.isEnemy ? '#7f1d1d' : '#1e293b',
    animPhase: animPhase * 1.15,
    state: state === 'idle' ? 'walk' : state,
    style: 'swallowtail',
    lift: -3,
    collarWidth: 4,
  });
  ctx.strokeStyle = scarf;
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shX - 2, shY + 1);
  ctx.bezierCurveTo(
    shX - 10,
    shY + 3 + Math.cos(animPhase * 12) * 3,
    shX - 19,
    shY + 1 + Math.sin(animPhase * 11) * 4,
    shX - 27,
    shY + 9 + Math.cos(animPhase * 10) * 3
  );
  ctx.stroke();

  // Rear dagger arm
  const slash = state === 'attack' ? Math.sin(atk * Math.PI) : 0;
  const rArmX = shX - 6 + slash * 18;
  const rArmY = shY + 6 - slash * 4;
  drawLimb(ctx, shX, shY + 1, rArmX, rArmY, 3, b.body);
  drawCurvedDagger(ctx, rArmX, rArmY, -2.5 + slash * 1.9, blade);

  // Torso + dark armored brigandine vest & crimson/silver belt
  drawLimb(ctx, hipX, hipY, shX, shY, 4.4, cloth);
  drawArmorPlate(ctx, (hipX + shX) * 0.5, shY + 1, 10, 12.5, '#475569', '#1e293b', scarf);
  drawPauldron(ctx, shX - 1, shY + 1, 4.4, '#334155', '#94a3b8', scarf);
  drawBoot(ctx, hipX - stride * 14, 0, '#1e293b', '#64748b');
  drawBoot(ctx, hipX + stride * 14 + 2, 0, '#1e293b', '#64748b');

  // Masked Hood Head
  ctx.fillStyle = b.body;
  ctx.beginPath();
  ctx.arc(hdX, hdY, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.arc(hdX, hdY - 1, 7.9, Math.PI * 0.8, Math.PI * 2.15, false);
  ctx.lineTo(hdX + 7, hdY + 6);
  ctx.lineTo(hdX - 8, hdY + 6);
  ctx.closePath();
  ctx.fill();
  // Glowing sharp eye
  ctx.fillStyle = b.isEnemy ? '#f87171' : '#e2e8f0';
  ctx.fillRect(hdX + 2.5, hdY - 1.5, 3.6, 1.8);

  // Front dagger arm
  const fArmX = shX + 10 + slash * 10;
  const fArmY = shY + 4 + (state === 'attack' ? (atk < 0.5 ? -8 : 8) : 0);
  drawLimb(ctx, shX, shY + 1, fArmX, fArmY, 3, b.body);
  drawCurvedDagger(ctx, fArmX, fArmY, 0.7 - slash * 1.8, blade);

  // Fast twin slash smear
  if (state === 'attack' && atk > 0.3 && atk < 0.75) {
    ctx.strokeStyle = 'rgba(241, 245, 249, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(shX + 12, shY + 2, 18, -1.0, 0.9);
    ctx.stroke();
  }
}

function drawCurvedDagger(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  bladeColor: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-1.5, -5, 3, 6);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(-2.6, -0.8, 5.2, 1.4);
  const dGrad = ctx.createLinearGradient(-2, 0, 3, 15);
  dGrad.addColorStop(0, '#f8fafc');
  dGrad.addColorStop(0.55, bladeColor);
  dGrad.addColorStop(1, '#475569');
  ctx.fillStyle = dGrad;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-1.5, 0);
  ctx.quadraticCurveTo(3.2, 8, 0, 16);
  ctx.quadraticCurveTo(-2.5, 8, -1.5, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawFrostcaster(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number
) {
  const b = basePalette(team);
  drawGroundShadow(ctx, 14, 3.6);

  const bob = state === 'walk' ? Math.abs(Math.cos(animPhase * 7)) * 2 : Math.sin(animPhase * 2.2) * 1;
  const hipX = 0;
  const hipY = -17 - bob;
  const shX = 1;
  const shY = hipY - 19;
  const hdX = shX + 1;
  const hdY = shY - 9;

  const robe = b.isEnemy ? '#334155' : '#67e8f9';
  const robeDark = b.isEnemy ? '#1e293b' : '#0891b2';
  const trim = b.isEnemy ? '#f87171' : '#e0f2fe';
  const crystal = b.isEnemy ? '#38bdf8' : '#a5f3fc';

  // Flowing billowing wizard cloak & curved robe skirt
  drawFlowingCape(ctx, {
    anchorX: shX - 3,
    anchorY: shY + 1,
    length: 20,
    width: 32,
    color: robe,
    shadeColor: robeDark,
    trimColor: trim,
    animPhase,
    state,
    style: 'scallop',
    collarWidth: 6,
  });
  const sway = Math.sin(animPhase * 4.5) * (state === 'walk' ? 4.2 : 1.8);
  const rGrad = ctx.createLinearGradient(shX - 8, shY + 2, 10, 0);
  rGrad.addColorStop(0, robeDark);
  rGrad.addColorStop(0.55, robe);
  rGrad.addColorStop(1, robeDark);
  ctx.fillStyle = rGrad;
  ctx.strokeStyle = robeDark;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(shX - 6.5, shY + 3.5);
  ctx.quadraticCurveTo(shX, shY + 1.5, shX + 6.5, shY + 3.5);
  ctx.bezierCurveTo(shX + 9.5, shY + 16, 12.5, -9, 13.5 + sway * 0.35, -1.5);
  ctx.quadraticCurveTo(4, 1.5, -2.5, -2 + sway * 0.15);
  ctx.quadraticCurveTo(-9, 1.2, -14.5 - sway * 0.55, -2);
  ctx.bezierCurveTo(-11.5, -11, shX - 9, shY + 16, shX - 6.5, shY + 3.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Curved silver robe sash stripe
  ctx.strokeStyle = trim;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(shX + 1.5, shY + 4);
  ctx.quadraticCurveTo(4.5, -12, 4 + sway * 0.25, -1.5);
  ctx.stroke();

  // Shaded Hooded Head with gradient depth
  ctx.fillStyle = b.body;
  ctx.beginPath();
  ctx.arc(hdX, hdY, 7, 0, Math.PI * 2);
  ctx.fill();
  const fHoodGrad = ctx.createRadialGradient(hdX + 2, hdY - 7, 1, hdX - 3, hdY - 1, 14);
  fHoodGrad.addColorStop(0, trim);
  fHoodGrad.addColorStop(0.45, robe);
  fHoodGrad.addColorStop(1, robeDark);
  ctx.fillStyle = fHoodGrad;
  ctx.beginPath();
  ctx.moveTo(hdX + 7, hdY - 3);
  ctx.quadraticCurveTo(hdX + 3, hdY - 13, hdX - 7, hdY - 11);
  ctx.lineTo(hdX - 15, hdY - 5);
  ctx.quadraticCurveTo(hdX - 10, hdY + 2, hdX - 9, hdY + 7);
  ctx.lineTo(hdX + 2, hdY + 5);
  ctx.quadraticCurveTo(hdX - 3, hdY - 1, hdX + 7, hdY - 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = robeDark;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = crystal;
  ctx.fillRect(hdX + 2, hdY - 1, 3.2, 1.9);

  // Staff arm raising on cast
  const raise = state === 'attack' ? Math.sin(atk * Math.PI) * 10 : 0;
  const handX = shX + 12;
  const handY = shY + 6 - raise;
  drawLimb(ctx, shX, shY + 2, handX, handY, 3.2, b.body);

  // Wooden crystal frost staff with radiant multi-stop halo
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(state === 'attack' ? 0.16 * Math.sin(atk * Math.PI) : 0.06);
  const stGrad = ctx.createLinearGradient(-2, 0, 2, 0);
  stGrad.addColorStop(0, '#9a6538');
  stGrad.addColorStop(1, '#3b2416');
  ctx.strokeStyle = stGrad;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(0, -20);
  ctx.stroke();
  // Frost-wrapped metal prongs cradling crystal
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-4, -20);
  ctx.quadraticCurveTo(-5, -24, -2, -26);
  ctx.moveTo(4, -20);
  ctx.quadraticCurveTo(5, -24, 2, -26);
  ctx.stroke();
  // Radial glowing crystal aura
  const glowR = 11 + (state === 'attack' ? 6 * Math.sin(atk * Math.PI) : 0);
  const cGlow = ctx.createRadialGradient(0, -25, 1, 0, -25, glowR);
  cGlow.addColorStop(0, 'rgba(224, 242, 254, 0.8)');
  cGlow.addColorStop(0.5, 'rgba(56, 189, 248, 0.42)');
  cGlow.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = cGlow;
  ctx.beginPath();
  ctx.arc(0, -25, glowR, 0, Math.PI * 2);
  ctx.fill();
  const cryGrad = ctx.createLinearGradient(-5, -33, 5, -17);
  cryGrad.addColorStop(0, '#f0f9ff');
  cryGrad.addColorStop(0.5, crystal);
  cryGrad.addColorStop(1, '#0369a1');
  ctx.fillStyle = cryGrad;
  ctx.strokeStyle = '#0284c7';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -34);
  ctx.lineTo(5.8, -24);
  ctx.lineTo(0, -17);
  ctx.lineTo(-5.8, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCinderbrew(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number
) {
  const b = basePalette(team);
  drawGroundShadow(ctx, 14, 3.5);

  const stride = state === 'walk' ? Math.sin(animPhase * 8.5) : 0;
  const bob = state === 'walk' ? Math.abs(Math.cos(animPhase * 8.5)) * 2 : Math.sin(animPhase * 2) * 0.8;
  const hipX = 0;
  const hipY = -17 - bob;
  const shX = 1;
  const shY = hipY - 18;
  const hdX = shX + 1;
  const hdY = shY - 9;

  const apron = b.isEnemy ? '#5c211a' : '#b45309';

  // Boots & legs
  drawLimb(ctx, hipX, hipY, hipX - stride * 6, -8, 3.8, b.body);
  drawLimb(ctx, hipX - stride * 6, -8, hipX - stride * 10, 0, 4.2, '#3b2416');
  drawLimb(ctx, hipX, hipY, hipX + stride * 6 + 2, -8, 3.8, b.body);
  drawLimb(ctx, hipX + stride * 6 + 2, -8, hipX + stride * 10 + 2, 0, 4.2, '#3b2416');

  // Torso + Gradient Scorched Leather Apron with stitched trim
  drawLimb(ctx, hipX, hipY, shX, shY, 4.8, b.body);
  const apronSway = state === 'walk' ? Math.sin(animPhase * 8.5) * 1.8 : Math.sin(animPhase * 2.6) * 0.6;
  const apGrad = ctx.createLinearGradient(shX - 5, shY + 2, hipX + 8, hipY + 8);
  apGrad.addColorStop(0, b.isEnemy ? '#991b1b' : '#f59e0b');
  apGrad.addColorStop(0.5, apron);
  apGrad.addColorStop(1, '#451a03');
  ctx.fillStyle = apGrad;
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(shX - 4.2, shY + 3);
  ctx.quadraticCurveTo(shX + 0.5, shY + 1.5, shX + 5.2, shY + 3);
  ctx.bezierCurveTo(shX + 6.5, hipY - 2, hipX + 8.5, hipY + 3, hipX + 7.5 + apronSway * 0.4, hipY + 7.5);
  ctx.quadraticCurveTo(hipX + 1, hipY + 9.2, hipX - 6.2 - apronSway * 0.5, hipY + 7);
  ctx.bezierCurveTo(hipX - 6.5, hipY + 2, shX - 5.2, hipY - 3, shX - 4.2, shY + 3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Glowing amber glass oil flask pouch on belt
  const pouchGrad = ctx.createRadialGradient(hipX - 5, hipY + 1, 0.5, hipX - 4, hipY + 2, 4);
  pouchGrad.addColorStop(0, '#fef08a');
  pouchGrad.addColorStop(0.55, '#f97316');
  pouchGrad.addColorStop(1, '#9a3412');
  ctx.fillStyle = pouchGrad;
  ctx.beginPath();
  ctx.arc(hipX - 4, hipY + 2, 3.8, 0, Math.PI * 2);
  ctx.fill();

  // Throwing arm holding radiant flaming bomb
  let armX = shX + 10;
  let armY = shY + 2;
  let hasBomb = true;
  if (state === 'attack') {
    if (atk < 0.55) {
      const p = atk / 0.55;
      armX = shX + 10 - p * 22;
      armY = shY + 2 - p * 12;
    } else {
      const p = (atk - 0.55) / 0.45;
      armX = shX - 12 + p * 28;
      armY = shY - 10 + p * 12;
      hasBomb = p < 0.25;
    }
  }
  drawLimb(ctx, shX, shY + 1, armX, armY, 3.2, b.body);

  if (hasBomb) {
    const bGrad = ctx.createRadialGradient(armX - 1.5, armY - 5.5, 0.8, armX, armY - 4, 5.5);
    bGrad.addColorStop(0, '#fef08a');
    bGrad.addColorStop(0.45, '#f97316');
    bGrad.addColorStop(1, '#7c2d12');
    ctx.fillStyle = bGrad;
    ctx.beginPath();
    ctx.arc(armX, armY - 4, 5.3, 0, Math.PI * 2);
    ctx.fill();
    // Little flickering flame
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(armX - 3, armY - 8);
    ctx.lineTo(armX, armY - 16 - Math.sin(animPhase * 18) * 2);
    ctx.lineTo(armX + 3, armY - 8);
    ctx.closePath();
    ctx.fill();
  }

  // Head + Reflective Brass Goggles
  ctx.fillStyle = b.body;
  ctx.beginPath();
  ctx.arc(hdX, hdY, 7.6, 0, Math.PI * 2);
  ctx.fill();
  // Goggle strap
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(hdX - 7.5, hdY - 1);
  ctx.lineTo(hdX + 7.5, hdY - 1);
  ctx.stroke();
  // Reflective amber brass lens
  const lensGrad = ctx.createRadialGradient(hdX + 3.2, hdY - 2, 0.4, hdX + 4.2, hdY - 1, 3.8);
  lensGrad.addColorStop(0, '#fefce8');
  lensGrad.addColorStop(0.45, '#fbbf24');
  lensGrad.addColorStop(1, '#b45309');
  ctx.fillStyle = lensGrad;
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(hdX + 4.2, hdY - 1, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawSunherald(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number
) {
  const b = basePalette(team);
  drawGroundShadow(ctx, 15, 3.8);

  const stride = state === 'walk' ? Math.sin(animPhase * 7.5) : 0;
  const bob = state === 'walk' ? Math.abs(Math.cos(animPhase * 7.5)) * 1.8 : Math.sin(animPhase * 2) * 0.8;
  const hipX = 0;
  const hipY = -18 - bob;
  const shX = 1;
  const shY = hipY - 19;
  const hdX = shX + 1;
  const hdY = shY - 9;

  const cloak = b.isEnemy ? '#572024' : '#f8fafc';
  const gold = b.isEnemy ? '#ef4444' : '#eab308';
  const bannerFill = b.isEnemy ? '#991b1b' : '#fef08a';

  // Flowing grand ivory & gold herald cape billowing in the wind
  drawFlowingCape(ctx, {
    anchorX: shX - 2,
    anchorY: shY,
    length: 25,
    width: 30,
    color: cloak,
    shadeColor: b.isEnemy ? '#3b1114' : '#cbd5e1',
    trimColor: gold,
    animPhase,
    state,
    style: 'swallowtail',
    collarWidth: 6,
  });

  // Legs
  drawLimb(ctx, hipX, hipY, hipX - stride * 6, -8, 3.8, b.body);
  drawLimb(ctx, hipX - stride * 6, -8, hipX - stride * 9, 0, 3.6, b.body);
  drawLimb(ctx, hipX, hipY, hipX + stride * 6 + 2, -8, 3.8, b.body);
  drawLimb(ctx, hipX + stride * 6 + 2, -8, hipX + stride * 9 + 2, 0, 3.6, b.body);

  // Tunic torso with sculpted ivory-gold chestplate
  drawLimb(ctx, hipX, hipY, shX, shY, 5.2, cloak);
  drawArmorPlate(ctx, (hipX + shX) * 0.5, shY + 1, 11, 14, b.isEnemy ? '#b91c1c' : '#ffffff', cloak, gold);
  drawBoot(ctx, hipX - stride * 9, 0, b.isEnemy ? '#450a0a' : '#b45309', gold);
  drawBoot(ctx, hipX + stride * 9 + 2, 0, b.isEnemy ? '#450a0a' : '#b45309', gold);

  // Winged White & Gold Gradient Helm
  ctx.fillStyle = b.body;
  ctx.beginPath();
  ctx.arc(hdX, hdY, 7.2, 0, Math.PI * 2);
  ctx.fill();
  const sunHelm = ctx.createRadialGradient(hdX - 2, hdY - 5, 1, hdX, hdY - 1, 9);
  sunHelm.addColorStop(0, '#ffffff');
  sunHelm.addColorStop(0.6, cloak);
  sunHelm.addColorStop(1, b.isEnemy ? '#3b1114' : '#94a3b8');
  ctx.fillStyle = sunHelm;
  ctx.strokeStyle = gold;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(hdX, hdY - 1, 8, Math.PI * 0.9, Math.PI * 2.1, false);
  ctx.lineTo(hdX + 7, hdY + 4);
  ctx.lineTo(hdX - 7, hdY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Layered feathery helm wing
  const wGrad = ctx.createLinearGradient(hdX - 13, hdY - 15, hdX - 3, hdY - 4);
  wGrad.addColorStop(0, gold);
  wGrad.addColorStop(0.55, cloak);
  wGrad.addColorStop(1, '#ffffff');
  ctx.fillStyle = wGrad;
  ctx.beginPath();
  ctx.moveTo(hdX - 3, hdY - 5);
  ctx.quadraticCurveTo(hdX - 9, hdY - 17, hdX - 15, hdY - 14);
  ctx.quadraticCurveTo(hdX - 11, hdY - 7, hdX - 6, hdY - 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gleaming Sun Standard with flowing scalloped cloth banner
  const lift = state === 'attack' ? Math.sin(atk * Math.PI) * 8 : 0;
  const handX = shX + 12;
  const handY = shY + 5 - lift;
  drawLimb(ctx, shX, shY + 2, handX, handY, 3.2, b.body);

  ctx.save();
  ctx.translate(handX, handY);
  // Staff pole
  ctx.strokeStyle = gold;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(0, -34);
  ctx.stroke();
  // Flowing scalloped golden sun banner (no flat box!)
  drawFlowingBanner(ctx, 0, -29, 22, 18, bannerFill, animPhase * 0.95, 0.4, false);
  // Sun emblem orbiting banner center
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.arc(9, -20 + Math.sin(animPhase * 4.4) * 1.5, 4, 0, Math.PI * 2);
  ctx.fill();
  // Top radiant sun finial pulse
  const finialR = 8 + (state === 'attack' ? 9 * Math.sin(atk * Math.PI) : 0);
  const fGlow = ctx.createRadialGradient(0, -36, 1, 0, -36, finialR);
  fGlow.addColorStop(0, '#ffffff');
  fGlow.addColorStop(0.5, 'rgba(250, 204, 21, 0.65)');
  fGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = fGlow;
  ctx.beginPath();
  ctx.arc(0, -36, finialR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(0, -36, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawIronblade(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number,
  _hitFlash: number
) {
  const c = ironbladeColors(team);
  drawGroundShadow(ctx, 14, 4);

  const stride = state === 'walk' ? Math.sin(animPhase * 9) : 0;
  const bob = state === 'walk' ? Math.abs(Math.cos(animPhase * 9)) * 2.5 : Math.sin(animPhase * 2.5) * 1;
  const lean = state === 'walk' ? 0.14 : state === 'attack' ? 0.18 * Math.sin(atk * Math.PI) : 0.04;

  const hipX = 0;
  const hipY = -18 - bob;
  const shoulderX = Math.sin(lean) * 18;
  const shoulderY = hipY - Math.cos(lean) * 18;
  const headX = shoulderX + Math.sin(lean) * 9;
  const headY = shoulderY - 9;

  // Back leg
  const backKneeX = hipX - stride * 7 + 1;
  const backKneeY = -9 - Math.max(0, -stride) * 2;
  const backFootX = hipX - stride * 12;
  const backFootY = 0 - Math.max(0, -stride) * 2.5;
  drawLimb(ctx, hipX, hipY, backKneeX, backKneeY, 4.2, c.body);
  drawLimb(ctx, backKneeX, backKneeY, backFootX, backFootY, 3.8, c.body);

  // Front leg
  const frontKneeX = hipX + stride * 7 + 3;
  const frontKneeY = -9 - Math.max(0, stride) * 2;
  const frontFootX = hipX + stride * 12 + 2;
  const frontFootY = 0 - Math.max(0, stride) * 2.5;
  drawLimb(ctx, hipX, hipY, frontKneeX, frontKneeY, 4.2, c.body);
  drawLimb(ctx, frontKneeX, frontKneeY, frontFootX, frontFootY, 3.8, c.body);

  // Flowing scalloped tunic cape reacting to air
  drawFlowingCape(ctx, {
    anchorX: shoulderX - 3,
    anchorY: shoulderY + 1,
    length: 19,
    width: 24,
    color: c.helmMain,
    shadeColor: c.isEnemy ? '#7f1d1d' : '#1e3a8a',
    trimColor: c.helmTrim,
    animPhase,
    state,
    style: 'scallop',
    collarWidth: 6,
  });

  // Sword arm (behind or raised during swing)
  let swordAngle = -0.75; // ready angle
  let armEndX = shoulderX + 10;
  let armEndY = shoulderY + 4;
  if (state === 'attack') {
    if (atk < 0.35) {
      // Windup high back
      const p = atk / 0.35;
      swordAngle = -0.75 - p * 1.45;
      armEndX = shoulderX - 3 * p + 6 * (1 - p);
      armEndY = shoulderY - 12 * p;
    } else if (atk < 0.65) {
      // Fast slash down
      const p = (atk - 0.35) / 0.3;
      swordAngle = -2.2 + p * 2.85;
      armEndX = shoulderX + 16 * p;
      armEndY = shoulderY - 12 * (1 - p) + 8 * p;
    } else {
      // Follow-through return
      const p = (atk - 0.65) / 0.35;
      swordAngle = 0.65 - p * 1.4;
      armEndX = shoulderX + 16 - p * 6;
      armEndY = shoulderY + 8 - p * 4;
    }
  } else {
    swordAngle = -0.8 + Math.sin(animPhase * 2.5) * 0.08;
  }

  // Draw sword behind shoulder if winding up
  drawLimb(ctx, shoulderX, shoulderY + 1, armEndX, armEndY, 3.6, c.body);

  // Broadsword with multi-stop polished steel gradient & pommel
  ctx.save();
  ctx.translate(armEndX, armEndY);
  ctx.rotate(swordAngle);
  // Hilt & gold crossguard
  ctx.fillStyle = '#475569';
  ctx.fillRect(-2.6, -5.5, 5.2, 6.5);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(0, 6.5, 2.2, 0, Math.PI * 2);
  ctx.fill();
  const guardGrad = ctx.createLinearGradient(-6, 0, 6, 0);
  guardGrad.addColorStop(0, '#92400e');
  guardGrad.addColorStop(0.5, '#fde047');
  guardGrad.addColorStop(1, '#92400e');
  ctx.fillStyle = guardGrad;
  ctx.fillRect(-6.5, -1, 13, 3);
  // Shaded steel blade
  const swGrad = ctx.createLinearGradient(-3, -34, 3, -1);
  swGrad.addColorStop(0, '#f8fafc');
  swGrad.addColorStop(0.45, '#e2e8f0');
  swGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = swGrad;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-2.5, -1);
  ctx.lineTo(-2.2, -29);
  ctx.lineTo(0, -36);
  ctx.lineTo(2.2, -29);
  ctx.lineTo(2.5, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Central fuller line
  ctx.strokeStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(0, -4);
  ctx.lineTo(0, -28);
  ctx.stroke();
  ctx.restore();

  // Slash arc effect during strike frame
  if (state === 'attack' && atk >= 0.38 && atk <= 0.68) {
    ctx.save();
    ctx.strokeStyle = `rgba(226, 232, 240, ${0.85 * (1 - (atk - 0.38) / 0.3)})`;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(shoulderX + 6, shoulderY, 32, -1.35, 0.35);
    ctx.stroke();
    ctx.restore();
  }

  // Sculpted steel cuirass torso + belt + armored tasset + shoulder pauldron + greaves/boots
  drawLimb(ctx, hipX, hipY, shoulderX, shoulderY, 5.2, c.body);
  drawArmorPlate(ctx, (hipX + shoulderX) * 0.5 + 0.5, shoulderY + 1, 11.5, 14.5, '#cbd5e1', '#475569', c.helmTrim);
  // Curved waist sash & rounded gold clasp
  ctx.fillStyle = '#451a03';
  ctx.beginPath();
  ctx.moveTo(hipX - 5.6, hipY - 2.3);
  ctx.quadraticCurveTo(hipX, hipY - 0.8, hipX + 5.6, hipY - 2.3);
  ctx.lineTo(hipX + 5.2, hipY + 1);
  ctx.quadraticCurveTo(hipX, hipY + 2.6, hipX - 5.2, hipY + 1);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.ellipse(hipX, hipY + 0.1, 2.2, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Curved scalloped armored skirt faulds (no straight box tasset)
  ctx.fillStyle = c.helmMain;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(hipX - 4.8, hipY + 1.2);
  ctx.quadraticCurveTo(hipX, hipY + 2.2, hipX + 4.8, hipY + 1.2);
  ctx.quadraticCurveTo(hipX + 6.2, hipY + 5.5, hipX + 3.8, hipY + 8.2);
  ctx.quadraticCurveTo(hipX, hipY + 6.8, hipX - 3.8, hipY + 8.2);
  ctx.quadraticCurveTo(hipX - 6.2, hipY + 5.5, hipX - 4.8, hipY + 1.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  drawPauldron(ctx, shoulderX - 1, shoulderY + 2, 5.4, c.helmMain, c.helmHighlight, '#fbbf24');
  drawBoot(ctx, backFootX, backFootY, '#334155', '#94a3b8');
  drawBoot(ctx, frontFootX, frontFootY, '#475569', '#cbd5e1');

  // Head
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.arc(headX, headY, 7.6, 0, Math.PI * 2);
  ctx.fill();

  // Eye slit accent
  ctx.fillStyle = c.eyeColor;
  ctx.fillRect(headX + 2.5, headY - 1.5, 3.2, 1.8);

  // Shaded Steel Helmet (iconic Ironblade look) with gold brow band
  const hGrad = ctx.createRadialGradient(headX - 3, headY - 5, 1, headX, headY - 1, 9.5);
  hGrad.addColorStop(0, c.helmHighlight);
  hGrad.addColorStop(0.55, c.helmMain);
  hGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = hGrad;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(headX, headY - 1.5, 8.8, Math.PI * 0.9, Math.PI * 2.1, false);
  ctx.lineTo(headX + 7.6, headY - 0.5);
  ctx.lineTo(headX + 2, headY - 1.2);
  ctx.lineTo(headX - 8.4, headY + 3.4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Gold crest ridge
  ctx.fillStyle = c.helmTrim;
  ctx.beginPath();
  ctx.moveTo(headX - 5.5, headY - 9);
  ctx.quadraticCurveTo(headX, headY - 15.5, headX + 6.5, headY - 8.5);
  ctx.lineTo(headX + 3, headY - 7);
  ctx.lineTo(headX - 3, headY - 7);
  ctx.closePath();
  ctx.fill();

  // Front shield arm + Shaded Heater Shield with cross emblem & specular glint
  const shieldX = shoulderX + 9 + (state === 'attack' ? -2 : 0);
  const shieldY = shoulderY + 7;
  drawLimb(ctx, shoulderX, shoulderY + 2, shieldX - 2, shieldY, 3.4, c.body);

  ctx.save();
  ctx.translate(shieldX, shieldY);
  ctx.rotate(0.08);
  const shGrad = ctx.createLinearGradient(-7, -10, 7, 14);
  shGrad.addColorStop(0, c.helmHighlight);
  shGrad.addColorStop(0.32, c.shieldFill);
  shGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = shGrad;
  ctx.strokeStyle = c.shieldRim;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-7.5, -10.5);
  ctx.lineTo(7.5, -10.5);
  ctx.lineTo(7.5, 2);
  ctx.quadraticCurveTo(6.2, 10.5, 0, 14.5);
  ctx.quadraticCurveTo(-6.2, 10.5, -7.5, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Shield cross/boss
  ctx.fillStyle = c.shieldBoss;
  ctx.fillRect(-1.5, -8.5, 3, 19);
  ctx.fillRect(-5.5, -2.5, 11, 3);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(0, -1, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSwiftshot(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number,
  _hitFlash: number
) {
  const c = swiftshotColors(team);
  drawGroundShadow(ctx, 13, 3.5);

  const stride = state === 'walk' ? Math.sin(animPhase * 9.5) : 0;
  const bob = state === 'walk' ? Math.abs(Math.cos(animPhase * 9.5)) * 2.2 : Math.sin(animPhase * 2.2) * 0.8;
  const lean = state === 'walk' ? 0.16 : state === 'attack' ? -0.04 : 0.05;

  const hipX = 0;
  const hipY = -17 - bob;
  const shoulderX = Math.sin(lean) * 18;
  const shoulderY = hipY - Math.cos(lean) * 18;
  const headX = shoulderX + Math.sin(lean) * 8;
  const headY = shoulderY - 9;

  // Quiver on back
  ctx.save();
  ctx.translate(shoulderX - 7, shoulderY + 3);
  ctx.rotate(-0.35);
  ctx.fillStyle = '#5c3416';
  ctx.fillRect(-3.5, -6, 6, 16);
  // Arrow fletchings peeking out
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(-2.5, -10, 1.5, 5);
  ctx.fillRect(0.2, -11, 1.5, 6);
  ctx.fillStyle = c.hoodTrim;
  ctx.fillRect(-3, -11, 2.2, 2.2);
  ctx.fillRect(0, -12, 2.2, 2.2);
  ctx.restore();

  // Legs
  drawLimb(ctx, hipX, hipY, hipX - stride * 6.5, -8.5, 3.8, c.body);
  drawLimb(ctx, hipX - stride * 6.5, -8.5, hipX - stride * 11, 0, 3.4, c.body);
  drawLimb(ctx, hipX, hipY, hipX + stride * 6.5 + 2, -8.5, 3.8, c.body);
  drawLimb(ctx, hipX + stride * 6.5 + 2, -8.5, hipX + stride * 11 + 2, 0, 3.4, c.body);

  // Flowing green ranger cloak rippling in the breeze
  drawFlowingCape(ctx, {
    anchorX: shoulderX - 2,
    anchorY: shoulderY - 1,
    length: 23,
    width: 28,
    color: c.hoodMain,
    shadeColor: c.isEnemy ? '#450a0a' : '#064e3b',
    trimColor: c.hoodTrim,
    animPhase,
    state,
    style: 'swallowtail',
    collarWidth: 6,
  });

  // Torso + hunter leather jerkin, cross-strap & ranger boots
  drawLimb(ctx, hipX, hipY, shoulderX, shoulderY, 4.6, c.body);
  drawArmorPlate(ctx, (hipX + shoulderX) * 0.5, shoulderY + 1, 10, 13.5, '#15803d', '#14532d', '#d97706');
  ctx.strokeStyle = '#78350f';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 4, shoulderY + 1);
  ctx.lineTo(hipX + 4, hipY - 1);
  ctx.stroke();
  drawBoot(ctx, hipX - stride * 11, 0, '#5c3416', '#d97706');
  drawBoot(ctx, hipX + stride * 11 + 2, 0, '#5c3416', '#d97706');

  // Bow & aim angle
  const aimAngle = state === 'attack' ? -0.28 : -0.1;
  const pull =
    state === 'attack'
      ? atk < 0.65
        ? atk / 0.65
        : Math.max(0, 1 - (atk - 0.65) / 0.15)
      : 0;

  // Bow hand extended
  const bowX = shoulderX + Math.cos(aimAngle) * 18;
  const bowY = shoulderY + Math.sin(aimAngle) * 18 + 2;
  drawLimb(ctx, shoulderX, shoulderY + 1, bowX, bowY, 3.2, c.body);

  // Draw hand pulling string
  const drawX = shoulderX + 6 - pull * 10;
  const drawY = shoulderY + 2 - pull * 2;
  drawLimb(ctx, shoulderX, shoulderY + 2, drawX, drawY, 3.1, c.body);

  // Curved recurve bow
  ctx.save();
  ctx.translate(bowX, bowY);
  ctx.rotate(aimAngle);
  // Bowstring
  ctx.strokeStyle = '#e5e7eb';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(-2, -16);
  ctx.lineTo(-4 - pull * 10, 0);
  ctx.lineTo(-2, 16);
  ctx.stroke();

  // Wooden bow stave
  ctx.strokeStyle = c.bowWood;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, -16);
  ctx.quadraticCurveTo(9, 0, -2, 16);
  ctx.stroke();

  // Nocked arrow during draw
  if (state === 'attack' && atk < 0.7) {
    ctx.strokeStyle = '#d6c3a5';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-4 - pull * 10, 0);
    ctx.lineTo(14 - pull * 6, 0);
    ctx.stroke();
    // Steel tip
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(14 - pull * 6, -2.5);
    ctx.lineTo(19 - pull * 6, 0);
    ctx.lineTo(14 - pull * 6, 2.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // Head
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.arc(headX, headY, 7.2, 0, Math.PI * 2);
  ctx.fill();

  // Eye glint
  ctx.fillStyle = c.eyeColor;
  ctx.fillRect(headX + 2.5, headY - 1.2, 3, 1.7);

  // Forest Green Pointed Hood with multi-stop gradient & ranger feather
  const hoodGrad = ctx.createRadialGradient(headX + 2, headY - 7, 1, headX - 3, headY - 2, 14);
  hoodGrad.addColorStop(0, c.isEnemy ? '#f87171' : '#4ade80');
  hoodGrad.addColorStop(0.45, c.hoodMain);
  hoodGrad.addColorStop(1, c.isEnemy ? '#450a0a' : '#064e3b');
  ctx.fillStyle = hoodGrad;
  ctx.beginPath();
  ctx.moveTo(headX + 7.5, headY - 4);
  ctx.quadraticCurveTo(headX + 4, headY - 11.5, headX - 4, headY - 10.5);
  ctx.lineTo(headX - 15, headY - 6); // hood tail
  ctx.quadraticCurveTo(headX - 9, headY + 1, headX - 8, headY + 6.5);
  ctx.lineTo(headX + 2, headY + 5);
  ctx.quadraticCurveTo(headX - 3, headY - 1, headX + 7.5, headY - 4);
  ctx.closePath();
  ctx.fill();
  // Little ranger cap feather
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(headX - 2, headY - 10);
  ctx.quadraticCurveTo(headX - 9, headY - 18, headX - 13, headY - 13);
  ctx.quadraticCurveTo(headX - 8, headY - 12, headX - 2, headY - 10);
  ctx.closePath();
  ctx.fill();

  // Hood inner shadow rim
  ctx.strokeStyle = c.hoodTrim;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(headX + 7, headY - 3.8);
  ctx.quadraticCurveTo(headX - 1.5, headY - 1.5, headX - 1.5, headY + 4.5);
  ctx.stroke();
}

function drawPikeguard(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number,
  _hitFlash: number
) {
  const c = pikeguardColors(team);
  drawGroundShadow(ctx, 16, 4);

  const stride = state === 'walk' ? Math.sin(animPhase * 8) : 0;
  const bob = state === 'walk' ? Math.abs(Math.cos(animPhase * 8)) * 2 : Math.sin(animPhase * 2) * 0.8;
  const lean = state === 'attack' ? 0.22 * Math.sin(atk * Math.PI) : 0.08;

  const hipX = 0;
  const hipY = -19 - bob;
  const shoulderX = Math.sin(lean) * 19;
  const shoulderY = hipY - Math.cos(lean) * 19;
  const headX = shoulderX + Math.sin(lean) * 9;
  const headY = shoulderY - 9;

  // Braced legs
  drawLimb(ctx, hipX, hipY, hipX - 4 - stride * 6, -9.5, 4.2, c.body);
  drawLimb(ctx, hipX - 4 - stride * 6, -9.5, hipX - 7 - stride * 10, 0, 3.8, c.body);
  drawLimb(ctx, hipX, hipY, hipX + 4 + stride * 6, -9.5, 4.2, c.body);
  drawLimb(ctx, hipX + 4 + stride * 6, -9.5, hipX + 6 + stride * 10, 0, 3.8, c.body);

  // Bold flowing Spartan crimson cape billowing behind Pikeguard
  drawFlowingCape(ctx, {
    anchorX: shoulderX - 3,
    anchorY: shoulderY,
    length: 24,
    width: 29,
    color: c.crest,
    shadeColor: '#7f1d1d',
    trimColor: '#f59e0b',
    animPhase,
    state,
    style: 'wave',
    collarWidth: 6,
  });

  // Long Spear Thrust Offset
  let thrust = 0;
  let spearAngle = -0.14; // braced slightly upward vs cavalry
  if (state === 'attack') {
    if (atk < 0.3) {
      thrust = -(atk / 0.3) * 10;
      spearAngle = -0.08;
    } else if (atk < 0.6) {
      thrust = -10 + ((atk - 0.3) / 0.3) * 32;
      spearAngle = -0.02;
    } else {
      thrust = 22 * (1 - (atk - 0.6) / 0.4);
      spearAngle = -0.02 - ((atk - 0.6) / 0.4) * 0.12;
    }
  }

  // Spear arm
  const handX = shoulderX + 4 + thrust * 0.4;
  const handY = shoulderY + 6;
  drawLimb(ctx, shoulderX, shoulderY + 2, handX, handY, 3.5, c.body);

  // Extra-long War Spear (distinct silhouette!)
  ctx.save();
  ctx.translate(handX + thrust * 0.55, handY);
  ctx.rotate(spearAngle);
  // Shaft
  ctx.strokeStyle = '#5c3416';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(-26, 0);
  ctx.lineTo(44, 0);
  ctx.stroke();
  // Butt spike
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(-26, -2);
  ctx.lineTo(-32, 0);
  ctx.lineTo(-26, 2);
  ctx.closePath();
  ctx.fill();
  // Red pennant tassel
  ctx.fillStyle = c.pennant;
  ctx.beginPath();
  ctx.moveTo(35, 1.5);
  ctx.lineTo(27, 9 + Math.sin(animPhase * 8) * 1.5);
  ctx.lineTo(40, 2);
  ctx.closePath();
  ctx.fill();
  // Leaf-shaped steel spearhead
  ctx.fillStyle = '#f1f5f9';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(42, -1.5);
  ctx.lineTo(49, -4.5);
  ctx.lineTo(62, 0);
  ctx.lineTo(49, 4.5);
  ctx.lineTo(42, 1.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Torso + bronze Spartan cuirass, crimson skirt pteruges & pauldron
  drawLimb(ctx, hipX, hipY, shoulderX, shoulderY, 5.2, c.body);
  drawArmorPlate(ctx, (hipX + shoulderX) * 0.5 + 0.5, shoulderY + 1, 12, 14.5, '#f59e0b', '#92400e', c.crest);
  // Curved tapered crimson leather pteruges war-skirt tongues
  const pSway = state === 'walk' ? Math.sin(animPhase * 7.5) * 1.4 : Math.sin(animPhase * 2.6) * 0.6;
  ctx.fillStyle = c.crest;
  ctx.strokeStyle = '#450a0a';
  ctx.lineWidth = 0.8;
  for (const offset of [-4, 0, 4]) {
    ctx.beginPath();
    ctx.moveTo(hipX + offset - 1.6, hipY + 0.5);
    ctx.quadraticCurveTo(hipX + offset - 2 + pSway * 0.4, hipY + 4.5, hipX + offset + pSway, hipY + 7.8);
    ctx.quadraticCurveTo(hipX + offset + 2 + pSway * 0.4, hipY + 4.5, hipX + offset + 1.6, hipY + 0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  drawPauldron(ctx, shoulderX - 1, shoulderY + 2, 5.6, '#d97706', '#fde68a', c.crest);

  // Head
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.arc(headX, headY, 7.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.eyeColor;
  ctx.fillRect(headX + 2.5, headY - 1.5, 3, 1.8);

  // Red-crested Spartan Helmet
  // Flowing horsehair crest
  ctx.fillStyle = c.crest;
  ctx.beginPath();
  ctx.moveTo(headX - 10, headY - 5);
  ctx.quadraticCurveTo(headX - 8, headY - 17, headX + 3, headY - 17);
  ctx.quadraticCurveTo(headX + 12, headY - 15, headX + 9, headY - 5);
  ctx.lineTo(headX + 3, headY - 8);
  ctx.lineTo(headX - 4, headY - 8);
  ctx.quadraticCurveTo(headX - 11, headY - 7, headX - 10, headY - 5);
  ctx.closePath();
  ctx.fill();
  // Crest highlight ridge
  ctx.strokeStyle = c.crestHighlight;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(headX - 8, headY - 10);
  ctx.quadraticCurveTo(headX, headY - 16, headX + 7, headY - 10);
  ctx.stroke();

  // Helmet bronze/iron dome with radial metallic gradient
  const spHelmGrad = ctx.createRadialGradient(headX - 3, headY - 6, 1, headX, headY - 1, 9.5);
  spHelmGrad.addColorStop(0, '#fde68a');
  spHelmGrad.addColorStop(0.52, c.helmMain);
  spHelmGrad.addColorStop(1, '#78350f');
  ctx.fillStyle = spHelmGrad;
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(headX, headY - 1.5, 8.6, Math.PI * 0.9, Math.PI * 2.08, false);
  ctx.lineTo(headX + 8.5, headY + 3);
  ctx.lineTo(headX + 4, headY + 3);
  ctx.lineTo(headX + 3, headY - 2);
  ctx.lineTo(headX - 2, headY - 1);
  ctx.lineTo(headX - 2.5, headY + 5);
  ctx.lineTo(headX - 8.2, headY + 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Round Bronze-Rimmed Shield with radial sheen & sunburst rim rivets
  const shieldX = shoulderX + 8;
  const shieldY = shoulderY + 8;
  ctx.save();
  ctx.translate(shieldX, shieldY);
  const rsGrad = ctx.createRadialGradient(-4, -4, 1, 0, 0, 13);
  rsGrad.addColorStop(0, '#fef08a');
  rsGrad.addColorStop(0.45, c.shieldFill);
  rsGrad.addColorStop(1, '#78350f');
  ctx.fillStyle = rsGrad;
  ctx.strokeStyle = c.shieldRim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 11.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Inner concentric pattern
  ctx.fillStyle = c.crest;
  ctx.beginPath();
  ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.shieldRim;
  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBoulderbreaker(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number,
  _hitFlash: number
) {
  const c = boulderbreakerColors(team);
  drawGroundShadow(ctx, 38, 6);

  const wheelAngle = state === 'walk' ? animPhase * 3.8 : 0;

  // Stickman engineer crew member walking/standing behind catapult
  const crewX = -38;
  const crewStride = state === 'walk' ? Math.sin(animPhase * 6.5) : 0;
  const crewLean = state === 'attack' && atk < 0.45 ? 0.25 : 0.1;
  const cHipY = -14;
  const cShX = crewX + Math.sin(crewLean) * 14;
  const cShY = cHipY - Math.cos(crewLean) * 14;
  const cHdX = cShX + Math.sin(crewLean) * 7;
  const cHdY = cShY - 7;

  drawLimb(ctx, crewX, cHipY, crewX - crewStride * 5, -7, 3.2, c.body);
  drawLimb(ctx, crewX - crewStride * 5, -7, crewX - crewStride * 8, 0, 3, c.body);
  drawLimb(ctx, crewX, cHipY, crewX + crewStride * 5, -7, 3.2, c.body);
  drawLimb(ctx, crewX + crewStride * 5, -7, crewX + crewStride * 8, 0, 3, c.body);
  drawLimb(ctx, crewX, cHipY, cShX, cShY, 4, c.body);
  // Crew arms pushing frame or cranking winch
  const armPush = state === 'attack' && atk < 0.45 ? Math.sin(atk * 22) * 3 : 0;
  drawLimb(ctx, cShX, cShY + 2, -20, -17 + armPush, 2.8, c.body);
  // Crew head + leather cap
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.arc(cHdX, cHdY, 5.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.crewCap;
  ctx.beginPath();
  ctx.arc(cHdX, cHdY - 1.2, 6.4, Math.PI, Math.PI * 2, false);
  ctx.lineTo(cHdX + 8.5, cHdY - 1);
  ctx.lineTo(cHdX - 6.4, cHdY - 1);
  ctx.closePath();
  ctx.fill();

  // Rear wheel (behind frame slightly darker)
  drawSpokedWheel(ctx, -18, -11, 11, wheelAngle, c.woodDark, c.iron);
  drawSpokedWheel(ctx, 20, -11, 11, wheelAngle, c.woodDark, c.iron);

  // Heavy wooden throwing arm rotation
  // Idle: cocked partway with boulder loaded
  // Attack 0..0.42: cranks further down
  // Attack 0.42..0.56: whips forward violently!
  // Attack 0.56..1.0: recoils and reloads
  let armAngle = -2.25; // pointing back-left with stone
  let hasStone = true;
  if (state === 'attack') {
    if (atk < 0.42) {
      armAngle = -2.25 - (atk / 0.42) * 0.48;
    } else if (atk < 0.56) {
      const p = (atk - 0.42) / 0.14;
      armAngle = -2.73 + p * 2.15;
      if (p > 0.72) hasStone = false;
    } else {
      const p = (atk - 0.56) / 0.44;
      armAngle = -0.58 - p * 1.67;
      hasStone = p > 0.65;
    }
  }

  // Pivoting Throwing Arm
  ctx.save();
  ctx.translate(6, -18);
  ctx.rotate(armAngle);
  // Oak beam
  ctx.fillStyle = c.woodMain;
  ctx.strokeStyle = c.woodDark;
  ctx.lineWidth = 1.5;
  ctx.fillRect(-4, -3.5, 42, 7);
  ctx.strokeRect(-4, -3.5, 42, 7);
  // Cup / spoon basket
  ctx.fillStyle = c.woodDark;
  ctx.beginPath();
  ctx.arc(38, 0, 9.5, 0.2, Math.PI * 1.8, false);
  ctx.lineWidth = 3;
  ctx.strokeStyle = c.iron;
  ctx.stroke();
  ctx.fill();
  // Jagged Grey Boulder sitting in the cup
  if (hasStone) {
    drawBoulderPolygon(ctx, 38, -2, 10, c.stone, c.stoneDark);
  }
  ctx.restore();

  // Catapult A-frame timber body with oak wood-grain gradients & flowing pennant
  const oakGrad = ctx.createLinearGradient(-26, -21, 30, -13);
  oakGrad.addColorStop(0, c.woodDark);
  oakGrad.addColorStop(0.5, c.woodLight);
  oakGrad.addColorStop(1, c.woodDark);
  ctx.fillStyle = oakGrad;
  ctx.strokeStyle = c.woodDark;
  ctx.lineWidth = 1.5;
  // Base beam
  ctx.beginPath();
  ctx.roundRect(-26, -21, 56, 8, 2);
  ctx.fill();
  ctx.stroke();

  // Diagonal front & rear support struts
  ctx.lineWidth = 6;
  ctx.strokeStyle = c.woodMain;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-16, -20);
  ctx.lineTo(14, -46);
  ctx.moveTo(22, -20);
  ctx.lineTo(14, -46);
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = c.woodDark;
  ctx.strokeRect(10, -48, 8, 28);

  // Crossbar stopper beam with wood sheen
  ctx.fillStyle = c.woodLight;
  ctx.beginPath();
  ctx.roundRect(6, -47, 16, 6, 2);
  ctx.fill();
  ctx.stroke();

  // Tension rope coil at pivot with radial cord highlight
  const ropeGrad = ctx.createRadialGradient(4, -20, 1, 6, -18, 6);
  ropeGrad.addColorStop(0, '#f5e6c8');
  ropeGrad.addColorStop(1, '#6b4f2b');
  ctx.fillStyle = ropeGrad;
  ctx.beginPath();
  ctx.arc(6, -18, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#451a03';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Flowing S-curve team pennant flag atop frame
  ctx.strokeStyle = c.iron;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(14, -47);
  ctx.lineTo(14, -65);
  ctx.stroke();
  ctx.save();
  ctx.scale(-1, 1);
  drawFlowingBanner(ctx, -14, -64, 18, 9, c.pennant, animPhase * 0.9, 1.2, true);
  ctx.restore();

  // Front near wheels
  drawSpokedWheel(ctx, -18, -10, 11.5, wheelAngle, c.woodMain, c.iron);
  drawSpokedWheel(ctx, 20, -10, 11.5, wheelAngle, c.woodMain, c.iron);

  // Iron bolts & reinforcement bands on chassis
  ctx.fillStyle = c.iron;
  for (const bx of [-21, -8, 6, 18, 25]) {
    ctx.beginPath();
    ctx.arc(bx, -17, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSpokedWheel(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  angle: number,
  wood: string,
  iron: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = wood;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, r - 1.2, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -(r - 2), Math.sin(a) * -(r - 2));
    ctx.lineTo(Math.cos(a) * (r - 2), Math.sin(a) * (r - 2));
    ctx.stroke();
  }
  ctx.strokeStyle = iron;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = iron;
  ctx.beginPath();
  ctx.arc(0, 0, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawBoulderPolygon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  fill: string,
  dark: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = fill;
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-r * 0.85, -r * 0.25);
  ctx.lineTo(-r * 0.35, -r * 0.92);
  ctx.lineTo(r * 0.55, -r * 0.78);
  ctx.lineTo(r * 0.95, -r * 0.1);
  ctx.lineTo(r * 0.65, r * 0.75);
  ctx.lineTo(-r * 0.25, r * 0.9);
  ctx.lineTo(-r * 0.88, r * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Facet highlight
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(-r * 0.55, -r * 0.25);
  ctx.lineTo(-r * 0.25, -r * 0.75);
  ctx.lineTo(r * 0.4, -r * 0.6);
  ctx.lineTo(0, -r * 0.05);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawThunderhoof(
  ctx: CanvasRenderingContext2D,
  team: Team,
  state: string,
  animPhase: number,
  atk: number,
  _hitFlash: number,
  chargeReady: boolean
) {
  const c = thunderhoofColors(team);
  drawGroundShadow(ctx, 29, 5);

  const isGalloping = state === 'walk' || state === 'charge';
  const gallop = isGalloping ? animPhase * (state === 'charge' ? 14 : 11) : 0;
  const bounce = isGalloping ? Math.sin(gallop) * 3.5 : Math.sin(animPhase * 2) * 0.6;
  const tilt = state === 'charge' ? 0.08 : isGalloping ? Math.sin(gallop + 0.5) * 0.05 : 0;

  // Charge speed trails
  if (chargeReady && isGalloping) {
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const ly = -16 - i * 16;
      const lx = -32 - ((animPhase * 60 + i * 17) % 18);
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - 18, ly);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(0, bounce);
  ctx.rotate(tilt);

  // Flowing Horse Tail
  ctx.strokeStyle = c.mane;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-21, -28);
  ctx.quadraticCurveTo(
    -31,
    -24 + (isGalloping ? -4 : 5),
    -34 - Math.sin(gallop * 0.7) * 3,
    -15 + (isGalloping ? -6 : 2)
  );
  ctx.stroke();

  // Back legs (darker)
  const bl1 = isGalloping ? Math.sin(gallop) * 11 : -2;
  const bl2 = isGalloping ? Math.sin(gallop + 2.4) * 11 : 4;
  drawLimb(ctx, -16, -22, -16 + bl1 * 0.6, -11, 4.6, c.horseDark);
  drawLimb(ctx, -16 + bl1 * 0.6, -11, -16 + bl1, 0, 3.6, c.horseDark);
  drawLimb(ctx, 13, -22, 13 + bl2 * 0.6, -11, 4.6, c.horseDark);
  drawLimb(ctx, 13 + bl2 * 0.6, -11, 13 + bl2, 0, 3.6, c.horseDark);

  // Horse Body with rich muscular coat gradient
  const coatGrad = ctx.createRadialGradient(-2, -29, 3, 0, -25, 24);
  coatGrad.addColorStop(0, c.isEnemy ? '#57534e' : '#d6a46f');
  coatGrad.addColorStop(0.55, c.horseCoat);
  coatGrad.addColorStop(1, c.horseDark);
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.ellipse(0, -25, 22, 10.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Royal trimmed saddle blanket gradient
  const sadGrad = ctx.createLinearGradient(-12, -35, 8, -21);
  sadGrad.addColorStop(0, c.isEnemy ? '#ef4444' : '#3b82f6');
  sadGrad.addColorStop(1, c.isEnemy ? '#7f1d1d' : '#1e3a8a');
  ctx.fillStyle = sadGrad;
  ctx.beginPath();
  ctx.moveTo(-12, -34);
  ctx.quadraticCurveTo(-2, -36, 8, -34);
  ctx.lineTo(9, -22);
  ctx.quadraticCurveTo(-2, -19.5, -13, -22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = c.saddleTrim;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-11, -23.5);
  ctx.quadraticCurveTo(-2, -21.5, 7, -23.5);
  ctx.stroke();

  // Horse Neck & Head with coat gradient
  const neckGrad = ctx.createLinearGradient(12, -28, 30, -44);
  neckGrad.addColorStop(0, c.horseDark);
  neckGrad.addColorStop(0.5, c.horseCoat);
  neckGrad.addColorStop(1, c.isEnemy ? '#57534e' : '#d6a46f');
  ctx.fillStyle = neckGrad;
  ctx.beginPath();
  ctx.moveTo(12, -28);
  ctx.lineTo(22, -46);
  ctx.lineTo(30, -42);
  ctx.lineTo(22, -22);
  ctx.closePath();
  ctx.fill();

  // Horse Snout
  ctx.beginPath();
  ctx.moveTo(22, -46);
  ctx.lineTo(36, -38);
  ctx.lineTo(33, -32);
  ctx.lineTo(20, -37);
  ctx.closePath();
  ctx.fill();

  // Mane & Ears
  ctx.strokeStyle = c.mane;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(21, -46);
  ctx.quadraticCurveTo(13, -41, 11, -33);
  ctx.stroke();
  ctx.fillStyle = c.horseCoat;
  ctx.beginPath();
  ctx.moveTo(22, -46);
  ctx.lineTo(20, -52);
  ctx.lineTo(25, -45);
  ctx.closePath();
  ctx.fill();
  // Horse eye
  ctx.fillStyle = team === 'enemy' ? '#ef4444' : '#0f172a';
  ctx.beginPath();
  ctx.arc(26, -40, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // Front near legs
  const fl1 = isGalloping ? Math.sin(gallop + 0.6) * 12 : -5;
  const fl2 = isGalloping ? Math.sin(gallop + 3.0) * 12 : 1;
  drawLimb(ctx, -12, -21, -12 + fl1 * 0.65, -10, 4.8, c.horseCoat);
  drawLimb(ctx, -12 + fl1 * 0.65, -10, -12 + fl1, 0, 3.8, c.horseDark);
  drawLimb(ctx, 16, -21, 16 + fl2 * 0.65, -10, 4.8, c.horseCoat);
  drawLimb(ctx, 16 + fl2 * 0.65, -10, 16 + fl2, 0, 3.8, c.horseDark);

  // Stickman Rider (leaning heroically forward)
  const rHipX = -3;
  const rHipY = -34;
  const rShX = rHipX + 4;
  const rShY = rHipY - 17;
  const rHdX = rShX + 2;
  const rHdY = rShY - 9;

  // Long wind-whipped cavalry cape streaming smoothly with gallop airflow
  drawFlowingCape(ctx, {
    anchorX: rShX - 2,
    anchorY: rShY + 1,
    length: isGalloping ? 34 : 26,
    width: isGalloping ? 17 : 22,
    color: c.saddle,
    shadeColor: c.isEnemy ? '#450a0a' : '#1e3a8a',
    trimColor: '#f59e0b',
    animPhase: animPhase * (isGalloping ? 1.3 : 1),
    state: isGalloping ? 'charge' : state,
    style: 'swallowtail',
    lift: isGalloping ? -3 : 1,
    collarWidth: 6,
  });

  // Rider leg gripping saddle
  drawLimb(ctx, rHipX, rHipY, rHipX + 6, -24, 3.8, c.body);
  drawLimb(ctx, rHipX + 6, -24, rHipX + 2, -16, 3.4, c.body);

  // Rider torso
  drawLimb(ctx, rHipX, rHipY, rShX, rShY, 5, c.body);

  // Rider head + Plumed Knight Helm
  ctx.fillStyle = c.body;
  ctx.beginPath();
  ctx.arc(rHdX, rHdY, 7.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.helmMain;
  ctx.beginPath();
  ctx.arc(rHdX, rHdY - 1.5, 8.2, Math.PI * 0.85, Math.PI * 2.1, false);
  ctx.lineTo(rHdX + 8.8, rHdY + 2.5);
  ctx.lineTo(rHdX - 7.5, rHdY + 2.5);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = c.eyeColor;
  ctx.fillRect(rHdX + 2, rHdY - 1, 4, 1.8);
  // Flowing plume
  ctx.fillStyle = c.helmPlume;
  ctx.beginPath();
  ctx.moveTo(rHdX - 1, rHdY - 9.5);
  ctx.quadraticCurveTo(rHdX - 14, rHdY - 17, rHdX - 20, rHdY - 8 + Math.sin(animPhase * 11) * 2);
  ctx.quadraticCurveTo(rHdX - 11, rHdY - 9, rHdX - 4, rHdY - 7);
  ctx.closePath();
  ctx.fill();

  // Heavy Jousting Lance
  let lanceAngle = state === 'charge' ? 0.04 : -0.1;
  let lanceThrust = 0;
  if (state === 'attack') {
    if (atk < 0.3) {
      lanceThrust = -(atk / 0.3) * 8;
    } else if (atk < 0.6) {
      lanceThrust = -8 + ((atk - 0.3) / 0.3) * 22;
    } else {
      lanceThrust = 14 * (1 - (atk - 0.6) / 0.4);
    }
    lanceAngle = 0.02;
  }

  drawLimb(ctx, rShX, rShY + 2, rShX + 8 + lanceThrust * 0.35, rShY + 9, 3.6, c.body);

  ctx.save();
  ctx.translate(rShX + 8 + lanceThrust, rShY + 9);
  ctx.rotate(lanceAngle);
  // Vamplate handguard cone
  ctx.fillStyle = '#cbd5e1';
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-4, -5.5);
  ctx.lineTo(10, -2.5);
  ctx.lineTo(10, 2.5);
  ctx.lineTo(-4, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Tapered lance shaft
  ctx.fillStyle = chargeReady ? '#fef08a' : '#e2e8f0';
  ctx.strokeStyle = '#334155';
  ctx.beginPath();
  ctx.moveTo(-20, -2.2);
  ctx.lineTo(54, -0.5);
  ctx.lineTo(56, 0);
  ctx.lineTo(54, 0.5);
  ctx.lineTo(-20, 2.2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Pennant banner fluttering under tip
  ctx.fillStyle = c.pennant;
  ctx.beginPath();
  ctx.moveTo(32, 1.5);
  ctx.lineTo(22, 11 + Math.sin(animPhase * 12) * 2.5);
  ctx.lineTo(44, 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

interface BiomePalette {
  skyTop: string;
  skyMid: string;
  skyLow: string;
  skyHorizon: string;
  sunColor: string;
  sunGlow: string;
  sunXFrac: number;
  sunYFrac: number;
  cloudColor: string;
  cloudShade: string;
  farRockLight: string;
  farRockDark: string;
  snowCap: string | null;
  midHill: string;
  midHillShade: string;
  nearSlope: string;
  treeDark: string;
  treeLight: string;
  grassTop: string;
  grassEdge: string;
  roadTop: string;
  roadMid: string;
  roadLow: string;
  curbLight: string;
  curbDark: string;
  soilTop: string;
  soilDeep: string;
  ambientKind: 'pollen' | 'snow' | 'ember' | 'gold' | 'ash';
  isNight?: boolean;
  hasLava?: boolean;
  hasAqueduct?: boolean;
  hasCastle?: boolean;
  hasBraziers?: boolean;
  bannerA: string;
  bannerB: string;
}

const BIOMES: Record<number, BiomePalette> = {
  // 1. Border Crossing — Sunlit Highlands
  1: {
    skyTop: '#6c98c2',
    skyMid: '#b9cfe0',
    skyLow: '#ebe1cb',
    skyHorizon: '#f2dcb4',
    sunColor: '#fffbe6',
    sunGlow: 'rgba(255, 232, 165, 0.5)',
    sunXFrac: 0.26,
    sunYFrac: 0.28,
    cloudColor: 'rgba(255, 253, 246, 0.85)',
    cloudShade: 'rgba(180, 194, 210, 0.35)',
    farRockLight: '#97a9b8',
    farRockDark: '#6b7e90',
    snowCap: '#eef4f8',
    midHill: '#6f8b5d',
    midHillShade: '#536b44',
    nearSlope: '#567042',
    treeDark: '#2f4528',
    treeLight: '#496839',
    grassTop: '#3e542e',
    grassEdge: '#668245',
    roadTop: '#c4ab7a',
    roadMid: '#dbc497',
    roadLow: '#b39562',
    curbLight: '#8e8476',
    curbDark: '#595045',
    soilTop: '#6d5434',
    soilDeep: '#3d2e1b',
    ambientKind: 'pollen',
    hasCastle: true,
    bannerA: '#2563eb',
    bannerB: '#dc2626',
  },
  // 2. Iron Ridge — Cool Alpine Fortress
  2: {
    skyTop: '#4e667f',
    skyMid: '#859db3',
    skyLow: '#c2cfd9',
    skyHorizon: '#dbe2e6',
    sunColor: '#f8fafc',
    sunGlow: 'rgba(218, 234, 248, 0.45)',
    sunXFrac: 0.68,
    sunYFrac: 0.25,
    cloudColor: 'rgba(241, 245, 249, 0.72)',
    cloudShade: 'rgba(100, 116, 139, 0.38)',
    farRockLight: '#7b8a99',
    farRockDark: '#475569',
    snowCap: '#f1f5f9',
    midHill: '#4f626e',
    midHillShade: '#364652',
    nearSlope: '#3d4f54',
    treeDark: '#1e2c2e',
    treeLight: '#334849',
    grassTop: '#334144',
    grassEdge: '#52676b',
    roadTop: '#7f8488',
    roadMid: '#9aa0a6',
    roadLow: '#666b70',
    curbLight: '#64748b',
    curbDark: '#334155',
    soilTop: '#474340',
    soilDeep: '#262321',
    ambientKind: 'snow',
    hasCastle: true,
    hasBraziers: true,
    bannerA: '#3b82f6',
    bannerB: '#b91c1c',
  },
  // 3. Ashen Valley — Volcanic Amber Dusk
  3: {
    skyTop: '#43252a',
    skyMid: '#7d3a2c',
    skyLow: '#c86a31',
    skyHorizon: '#f2ab55',
    sunColor: '#ffe4a0',
    sunGlow: 'rgba(255, 145, 58, 0.55)',
    sunXFrac: 0.52,
    sunYFrac: 0.46,
    cloudColor: 'rgba(92, 54, 48, 0.62)',
    cloudShade: 'rgba(42, 20, 18, 0.5)',
    farRockLight: '#63413d',
    farRockDark: '#301d1c',
    snowCap: null,
    midHill: '#4a302b',
    midHillShade: '#2e1c19',
    nearSlope: '#3b2622',
    treeDark: '#1c1210',
    treeLight: '#2e1f1c',
    grassTop: '#3b261d',
    grassEdge: '#593b29',
    roadTop: '#5c4b42',
    roadMid: '#705c51',
    roadLow: '#473932',
    curbLight: '#6b5e58',
    curbDark: '#2e2521',
    soilTop: '#382924',
    soilDeep: '#1d1411',
    ambientKind: 'ember',
    hasLava: true,
    hasBraziers: true,
    bannerA: '#1d4ed8',
    bannerB: '#ef4444',
  },
  // 4. Grand Coalition — Golden Imperial Citadel
  4: {
    skyTop: '#4776a8',
    skyMid: '#8fb4d4',
    skyLow: '#ecd8b0',
    skyHorizon: '#f9e3ad',
    sunColor: '#fffbe0',
    sunGlow: 'rgba(255, 224, 130, 0.58)',
    sunXFrac: 0.36,
    sunYFrac: 0.24,
    cloudColor: 'rgba(255, 250, 236, 0.86)',
    cloudShade: 'rgba(186, 174, 148, 0.32)',
    farRockLight: '#b3a792',
    farRockDark: '#7d725e',
    snowCap: '#f7f2e8',
    midHill: '#7f8c61',
    midHillShade: '#5d6945',
    nearSlope: '#627047',
    treeDark: '#2e4024',
    treeLight: '#4d6535',
    grassTop: '#42522d',
    grassEdge: '#738547',
    roadTop: '#cfc2a6',
    roadMid: '#e6dcc5',
    roadLow: '#bda988',
    curbLight: '#d9b566',
    curbDark: '#785a26',
    soilTop: '#7a6343',
    soilDeep: '#403320',
    ambientKind: 'gold',
    hasAqueduct: true,
    hasCastle: true,
    bannerA: '#2563eb',
    bannerB: '#b91c1c',
  },
  // 5. Endless Survival — Moonlit Siege Pass
  5: {
    skyTop: '#1c1b29',
    skyMid: '#3a2c3d',
    skyLow: '#6e393c',
    skyHorizon: '#9e5440',
    sunColor: '#f5e8ce',
    sunGlow: 'rgba(220, 110, 88, 0.36)',
    sunXFrac: 0.74,
    sunYFrac: 0.26,
    cloudColor: 'rgba(84, 62, 74, 0.52)',
    cloudShade: 'rgba(28, 20, 30, 0.55)',
    farRockLight: '#4f3f4a',
    farRockDark: '#291e28',
    snowCap: null,
    midHill: '#382c33',
    midHillShade: '#21181e',
    nearSlope: '#2c2226',
    treeDark: '#171115',
    treeLight: '#281e23',
    grassTop: '#2c2222',
    grassEdge: '#47342f',
    roadTop: '#594a46',
    roadMid: '#6e5c57',
    roadLow: '#423633',
    curbLight: '#695b58',
    curbDark: '#2b2220',
    soilTop: '#332623',
    soilDeep: '#181110',
    ambientKind: 'ash',
    isNight: true,
    hasBraziers: true,
    bannerA: '#2563eb',
    bannerB: '#991b1b',
  },
  // 6. Chapter 3 — Astral Crystal Spire (Magician Conclave)
  6: {
    skyTop: '#1e1038',
    skyMid: '#3b1d6b',
    skyLow: '#6d28d9',
    skyHorizon: '#a855f7',
    sunColor: '#f5d0fe',
    sunGlow: 'rgba(192, 132, 252, 0.52)',
    sunXFrac: 0.5,
    sunYFrac: 0.24,
    cloudColor: 'rgba(139, 92, 246, 0.34)',
    cloudShade: 'rgba(30, 27, 75, 0.5)',
    farRockLight: '#6b21a8',
    farRockDark: '#2e1065',
    snowCap: '#e9d5ff',
    midHill: '#3b245e',
    midHillShade: '#23133d',
    nearSlope: '#2e1c4a',
    treeDark: '#1b102e',
    treeLight: '#4c1d95',
    grassTop: '#2e1a47',
    grassEdge: '#6d28d9',
    roadTop: '#4c4363',
    roadMid: '#645880',
    roadLow: '#362e47',
    curbLight: '#c084fc',
    curbDark: '#3b0764',
    soilTop: '#2f2240',
    soilDeep: '#160e21',
    ambientKind: 'gold',
    isNight: true,
    hasAqueduct: true,
    hasCastle: true,
    bannerA: '#38bdf8',
    bannerB: '#c084fc',
  },
  // 7. Chapter 4 — Obsidian Rift (Final Convergence)
  7: {
    skyTop: '#0d0914',
    skyMid: '#26142e',
    skyLow: '#5c182a',
    skyHorizon: '#9f2a3b',
    sunColor: '#e0f2fe',
    sunGlow: 'rgba(244, 63, 94, 0.45)',
    sunXFrac: 0.62,
    sunYFrac: 0.28,
    cloudColor: 'rgba(76, 29, 45, 0.58)',
    cloudShade: 'rgba(18, 8, 22, 0.68)',
    farRockLight: '#4c1d2e',
    farRockDark: '#1b0d17',
    snowCap: null,
    midHill: '#2e1a28',
    midHillShade: '#190c17',
    nearSlope: '#251421',
    treeDark: '#120810',
    treeLight: '#361724',
    grassTop: '#2b1821',
    grassEdge: '#612237',
    roadTop: '#3e353d',
    roadMid: '#524752',
    roadLow: '#2b242b',
    curbLight: '#7dd3fc',
    curbDark: '#312e81',
    soilTop: '#291b24',
    soilDeep: '#120a10',
    ambientKind: 'ember',
    isNight: true,
    hasLava: true,
    hasBraziers: true,
    bannerA: '#38bdf8',
    bannerB: '#e11d48',
  },
};

function drawFacetedPeak(
  ctx: CanvasRenderingContext2D,
  cx: number,
  baseY: number,
  halfW: number,
  h: number,
  lightCol: string,
  darkCol: string,
  snowCap: string | null,
  hasLava = false
) {
  const tipX = cx + Math.sin(cx * 0.03) * 14;
  const tipY = baseY - h;
  // Lit left slope
  ctx.fillStyle = lightCol;
  ctx.beginPath();
  ctx.moveTo(cx - halfW, baseY);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(tipX + 6, baseY);
  ctx.closePath();
  ctx.fill();
  // Shaded right slope
  ctx.fillStyle = darkCol;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(cx + halfW, baseY);
  ctx.lineTo(tipX + 6, baseY);
  ctx.closePath();
  ctx.fill();
  // Crisp snow cap or glowing volcanic crater
  if (snowCap && h > 95) {
    ctx.fillStyle = snowCap;
    ctx.beginPath();
    ctx.moveTo(tipX, tipY);
    ctx.lineTo(tipX - halfW * 0.28, tipY + h * 0.34);
    ctx.lineTo(tipX - halfW * 0.07, tipY + h * 0.28);
    ctx.lineTo(tipX + 3, tipY + h * 0.35);
    ctx.lineTo(tipX + halfW * 0.22, tipY + h * 0.29);
    ctx.closePath();
    ctx.fill();
  }
  if (hasLava && h > 110) {
    ctx.strokeStyle = 'rgba(255, 130, 36, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(tipX - 2, tipY + 6);
    ctx.lineTo(tipX - 10, tipY + h * 0.38);
    ctx.lineTo(tipX - 4, tipY + h * 0.65);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 150, 40, 0.55)';
    ctx.beginPath();
    ctx.ellipse(tipX, tipY + 2, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawDistantCastle(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  color: string,
  accent: string,
  bannerColor: string,
  time: number
) {
  ctx.save();
  ctx.fillStyle = color;
  // Slightly tapered curtain wall with gentle curved crown
  ctx.beginPath();
  ctx.moveTo(x - 64, baseY);
  ctx.lineTo(x - 60, baseY - 33);
  ctx.quadraticCurveTo(x, baseY - 36, x + 60, baseY - 33);
  ctx.lineTo(x + 64, baseY);
  ctx.closePath();
  ctx.fill();
  // Tapered central keep
  ctx.beginPath();
  ctx.moveTo(x - 27, baseY);
  ctx.lineTo(x - 22, baseY - 75);
  ctx.quadraticCurveTo(x, baseY - 79, x + 22, baseY - 75);
  ctx.lineTo(x + 27, baseY);
  ctx.closePath();
  ctx.fill();
  // Tapered flank towers
  for (const fx of [x - 63, x + 63]) {
    ctx.beginPath();
    ctx.moveTo(fx - 13, baseY);
    ctx.lineTo(fx - 10, baseY - 62);
    ctx.quadraticCurveTo(fx, baseY - 65, fx + 10, baseY - 62);
    ctx.lineTo(fx + 13, baseY);
    ctx.closePath();
    ctx.fill();
  }
  // Curved sloped slate spire roofs
  ctx.fillStyle = accent;
  for (const [tx, ty, tw, th] of [
    [x, baseY - 75, 29, 28],
    [x - 63, baseY - 62, 15, 23],
    [x + 63, baseY - 62, 15, 23],
  ]) {
    ctx.beginPath();
    ctx.moveTo(tx - tw, ty + 1);
    ctx.quadraticCurveTo(tx - tw * 0.25, ty - th * 0.5, tx, ty - th);
    ctx.quadraticCurveTo(tx + tw * 0.25, ty - th * 0.5, tx + tw, ty + 1);
    ctx.quadraticCurveTo(tx, ty + 4, tx - tw, ty + 1);
    ctx.closePath();
    ctx.fill();
  }
  // Rounded merlon battlements
  ctx.fillStyle = color;
  for (let bx = x - 52; bx <= x + 46; bx += 12) {
    ctx.beginPath();
    ctx.arc(bx + 3, baseY - 36, 3.2, Math.PI, 0, false);
    ctx.lineTo(bx + 6.2, baseY - 32);
    ctx.lineTo(bx - 0.2, baseY - 32);
    ctx.closePath();
    ctx.fill();
  }
  // Tiny sunlit arched windows
  ctx.fillStyle = 'rgba(255, 224, 140, 0.58)';
  for (const [wx, wy, ww, wh] of [
    [x, baseY - 58, 4.5, 11],
    [x - 63, baseY - 47, 3.2, 8],
    [x + 63, baseY - 47, 3.2, 8],
  ]) {
    ctx.beginPath();
    ctx.arc(wx, wy, ww, Math.PI, 0, false);
    ctx.lineTo(wx + ww, wy + wh);
    ctx.lineTo(wx - ww, wy + wh);
    ctx.closePath();
    ctx.fill();
  }
  // Flowing S-curve banner atop keep
  ctx.strokeStyle = '#3f3529';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, baseY - 102);
  ctx.lineTo(x, baseY - 123);
  ctx.stroke();
  drawFlowingBanner(ctx, x, baseY - 122, 22, 11, bannerColor, time, x * 0.02, true);
  ctx.restore();
}

function drawConiferTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  baseY: number,
  s: number,
  dark: string,
  light: string
) {
  ctx.fillStyle = '#3c2a1e';
  ctx.fillRect(x - 2.5 * s, baseY - 12 * s, 5 * s, 12 * s);
  for (let tier = 0; tier < 3; tier++) {
    const ty = baseY - (10 + tier * 11) * s;
    const hw = (17 - tier * 3.8) * s;
    const th = (20 - tier * 2.5) * s;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(x, ty - th);
    ctx.lineTo(x + hw, ty);
    ctx.lineTo(x - hw, ty);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(x, ty - th);
    ctx.lineTo(x - hw, ty);
    ctx.lineTo(x - 1, ty);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBrazier(ctx: CanvasRenderingContext2D, x: number, baseY: number, time: number) {
  // Shadow
  ctx.fillStyle = 'rgba(15, 12, 10, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x - 5, baseY + 1, 10, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  // Iron tripod pole
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, baseY);
  ctx.lineTo(x, baseY - 30);
  ctx.stroke();
  ctx.fillStyle = '#44403c';
  ctx.beginPath();
  ctx.moveTo(x - 9, baseY - 34);
  ctx.lineTo(x + 9, baseY - 34);
  ctx.lineTo(x + 6, baseY - 26);
  ctx.lineTo(x - 6, baseY - 26);
  ctx.closePath();
  ctx.fill();
  // Flickering flame + halo
  const f = Math.sin(time * 12 + x) * 3;
  const glow = ctx.createRadialGradient(x, baseY - 38, 2, x, baseY - 38, 30);
  glow.addColorStop(0, 'rgba(255, 180, 60, 0.65)');
  glow.addColorStop(1, 'rgba(255, 110, 20, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, baseY - 38, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f97316';
  ctx.beginPath();
  ctx.moveTo(x - 6, baseY - 34);
  ctx.quadraticCurveTo(x - 3, baseY - 48 + f, x + f * 0.4, baseY - 52);
  ctx.quadraticCurveTo(x + 4, baseY - 46 - f * 0.4, x + 6, baseY - 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(x - 3, baseY - 34);
  ctx.quadraticCurveTo(x, baseY - 44 + f * 0.5, x + 3, baseY - 34);
  ctx.closePath();
  ctx.fill();
}

export function drawBattleBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  cameraX: number,
  groundY: number,
  time: number,
  mapTheme = 1
) {
  const b = BIOMES[mapTheme] ?? BIOMES[1];
  const horizonY = groundY - 38;

  // 1. Multi-stop atmospheric sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY + 8);
  sky.addColorStop(0, b.skyTop);
  sky.addColorStop(0.42, b.skyMid);
  sky.addColorStop(0.78, b.skyLow);
  sky.addColorStop(1, b.skyHorizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, horizonY + 12);

  // Subtle stars on Endless night pass
  if (b.isNight) {
    ctx.fillStyle = 'rgba(255, 248, 224, 0.65)';
    for (let i = 0; i < 36; i++) {
      const sx = ((i * 197 + 43) % (width + 120)) - (cameraX * 0.02) % 60;
      const sy = 14 + ((i * 89) % Math.max(40, Math.floor(horizonY * 0.58)));
      const sr = (i % 3 === 0 ? 1.6 : 1.0) * (0.7 + Math.sin(time * 2 + i) * 0.3);
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 2. Radiant sun / moon with soft halo & diagonal light shafts
  const sunX = width * b.sunXFrac - cameraX * 0.04;
  const sunY = groundY * b.sunYFrac;
  const sunGlow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  sunGlow.addColorStop(0, b.sunColor);
  sunGlow.addColorStop(0.18, b.sunGlow);
  sunGlow.addColorStop(1, 'rgba(255, 220, 140, 0)');
  ctx.fillStyle = sunGlow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 190, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = b.sunColor;
  ctx.beginPath();
  ctx.arc(sunX, sunY, b.isNight ? 28 : 22, 0, Math.PI * 2);
  ctx.fill();

  if (!b.isNight && !b.hasLava) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 245, 210, 0.09)';
    for (let r = 0; r < 3; r++) {
      const rx = sunX - 18 + r * 28;
      ctx.beginPath();
      ctx.moveTo(rx, sunY + 18);
      ctx.lineTo(rx - 95 + r * 35, horizonY);
      ctx.lineTo(rx - 15 + r * 35, horizonY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. Layered volumetric drifting clouds
  for (let i = 0; i < 6; i++) {
    const span = width + 420;
    const cx = (((i * 310 + time * (7 + (i % 3) * 2.5) - cameraX * 0.07) % span) + span) % span - 180;
    const cy = 44 + (i % 3) * 40;
    const s = 0.85 + (i % 2) * 0.38;
    // Soft shadow underside
    ctx.fillStyle = b.cloudShade;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 7 * s, 54 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    // Lit upper puffs
    ctx.fillStyle = b.cloudColor;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 48 * s, 15 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 28 * s, cy + 4 * s, 30 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 28 * s, cy + 5 * s, 34 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 8 * s, cy - 8 * s, 26 * s, 13 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Jagged Faceted Mountain Range (parallax 0.14)
  for (let m = -1; m <= 9; m++) {
    const mx = m * 235 - (cameraX * 0.14) % 235;
    const seed = Math.abs(Math.floor((m * 235 + cameraX * 0.14) / 235)) * 17;
    const mh = 115 + ((seed * 13) % 78);
    const mw = 135 + ((seed * 7) % 55);
    drawFacetedPeak(ctx, mx, horizonY, mw, mh, b.farRockLight, b.farRockDark, b.snowCap, b.hasLava);
  }

  // 5. Distant Architectural Landmarks (parallax 0.22)
  if (b.hasAqueduct) {
    const axOffset = -cameraX * 0.22;
    ctx.fillStyle = 'rgba(218, 206, 182, 0.78)';
    ctx.fillRect(0, horizonY - 58, width, 8);
    for (let x = ((axOffset % 76) + 76) % 76 - 76; x < width + 80; x += 76) {
      // Gently tapered Roman stone pier with flared base
      ctx.beginPath();
      ctx.moveTo(x - 2, horizonY);
      ctx.lineTo(x + 1, horizonY - 50);
      ctx.lineTo(x + 11, horizonY - 50);
      ctx.lineTo(x + 14, horizonY);
      ctx.closePath();
      ctx.fill();
      // Rounded arch span
      ctx.beginPath();
      ctx.moveTo(x + 10, horizonY - 51);
      ctx.quadraticCurveTo(x + 38, horizonY - 57, x + 66, horizonY - 51);
      ctx.lineTo(x + 66, horizonY - 35);
      ctx.arc(x + 38, horizonY - 35, 27, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
    }
  }
  if (b.hasCastle) {
    drawDistantCastle(ctx, 290 - cameraX * 0.22, horizonY - 24, b.farRockDark, b.midHillShade, b.bannerA, time);
    drawDistantCastle(ctx, 980 - cameraX * 0.22, horizonY - 20, b.farRockDark, b.midHillShade, b.bannerB, time);
  }

  // 6. Mid rolling highland ridges (parallax 0.3)
  ctx.fillStyle = b.midHillShade;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = -40; x <= width + 80; x += 64) {
    const wx = x + cameraX * 0.3;
    const h = Math.sin(wx * 0.0055 + 1.2) * 32 + Math.cos(wx * 0.013) * 18 + 52;
    ctx.lineTo(x, horizonY - h);
  }
  ctx.lineTo(width, horizonY);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = b.midHill;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = -40; x <= width + 80; x += 56) {
    const wx = x + cameraX * 0.36;
    const h = Math.sin(wx * 0.0075 + 2.5) * 24 + Math.cos(wx * 0.018) * 11 + 36;
    ctx.lineTo(x, horizonY - h);
  }
  ctx.lineTo(width, horizonY);
  ctx.closePath();
  ctx.fill();

  // 7. Near slope + conifer silhouettes (parallax 0.5)
  ctx.fillStyle = b.nearSlope;
  ctx.beginPath();
  ctx.moveTo(0, horizonY);
  for (let x = -40; x <= width + 80; x += 48) {
    const wx = x + cameraX * 0.5;
    const h = Math.sin(wx * 0.009 + 0.7) * 14 + Math.cos(wx * 0.021) * 7 + 18;
    ctx.lineTo(x, horizonY - h);
  }
  ctx.lineTo(width, horizonY);
  ctx.closePath();
  ctx.fill();

  for (let tx = -((cameraX * 0.52) % 92) - 40; tx < width + 90; tx += 92) {
    const scale = 0.7 + (Math.abs(Math.sin(tx + cameraX * 0.52)) * 0.55);
    drawConiferTree(ctx, tx, horizonY - 4, scale, b.treeDark, b.treeLight);
  }

  // Soft horizon atmospheric mist ribbon
  const mist = ctx.createLinearGradient(0, horizonY - 42, 0, horizonY + 4);
  mist.addColorStop(0, 'rgba(255, 248, 232, 0)');
  mist.addColorStop(1, b.isNight ? 'rgba(130, 82, 82, 0.28)' : 'rgba(255, 244, 214, 0.34)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, horizonY - 42, width, 46);

  // 8. Lower soil strata
  const soilGrad = ctx.createLinearGradient(0, groundY + 45, 0, height);
  soilGrad.addColorStop(0, b.soilTop);
  soilGrad.addColorStop(1, b.soilDeep);
  ctx.fillStyle = soilGrad;
  ctx.fillRect(0, horizonY, width, height - horizonY);

  // World-space lane details
  ctx.save();
  ctx.translate(-cameraX, 0);

  // Undulating organic grassy embankment lip along back of combat road
  ctx.fillStyle = b.grassTop;
  ctx.beginPath();
  ctx.moveTo(0, groundY - 34);
  for (let gx = 0; gx <= WORLD_WIDTH; gx += 48) {
    ctx.lineTo(gx, groundY - 46 + Math.sin(gx * 0.025) * 2.5);
  }
  ctx.lineTo(WORLD_WIDTH, groundY - 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = b.grassEdge;
  ctx.beginPath();
  ctx.moveTo(0, groundY - 32);
  for (let gx = 0; gx <= WORLD_WIDTH; gx += 36) {
    ctx.lineTo(gx, groundY - 38 + Math.cos(gx * 0.035) * 2);
  }
  ctx.lineTo(WORLD_WIDTH, groundY - 32);
  ctx.closePath();
  ctx.fill();

  // Rough-hewn tapered timber fence with gently curved sagging cross-rails
  for (let fx = 160; fx < WORLD_WIDTH - 150; fx += 240) {
    const leanA = Math.sin(fx * 0.07) * 2.2;
    const leanB = Math.cos(fx * 0.05) * 2.2;
    ctx.fillStyle = '#4a3723';
    for (const [px, lean] of [[fx, leanA], [fx + 54, leanB]]) {
      ctx.beginPath();
      ctx.moveTo(px - 2.5, groundY - 36);
      ctx.lineTo(px + lean - 1.5, groundY - 56);
      ctx.quadraticCurveTo(px + lean + 1.5, groundY - 59, px + lean + 4, groundY - 55);
      ctx.lineTo(px + 4.5, groundY - 36);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4e31';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(fx - 6, groundY - 50);
    ctx.quadraticCurveTo(fx + 27, groundY - 47.5, fx + 62, groundY - 50.5);
    ctx.stroke();
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(fx - 5, groundY - 42.5);
    ctx.quadraticCurveTo(fx + 27, groundY - 40.5, fx + 61, groundY - 43);
    ctx.stroke();
  }

  // 9. Textured 2.5D Combat Causeway Road Plane
  const roadGrad = ctx.createLinearGradient(0, groundY - 36, 0, groundY + 46);
  roadGrad.addColorStop(0, b.roadTop);
  roadGrad.addColorStop(0.32, b.roadMid);
  roadGrad.addColorStop(0.76, b.roadTop);
  roadGrad.addColorStop(1, b.roadLow);
  ctx.fillStyle = roadGrad;
  ctx.fillRect(0, groundY - 36, WORLD_WIDTH, 82);

  // Organic rounded flagstones & worn earth patches across the road depth (no rectangular tiles)
  for (let sx = 12; sx < WORLD_WIDTH; sx += 58) {
    const jitter = Math.sin(sx * 0.13) * 4;
    ctx.fillStyle = 'rgba(255, 245, 224, 0.085)';
    ctx.beginPath();
    ctx.ellipse(sx + 18, groundY - 24 + jitter * 0.4, 21, 6.2, -0.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(30, 22, 14, 0.085)';
    ctx.beginPath();
    ctx.ellipse(sx + 40, groundY - 2 - jitter * 0.3, 24, 7, 0.03, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 245, 224, 0.065)';
    ctx.beginPath();
    ctx.ellipse(sx + 20, groundY + 24 + jitter * 0.35, 20, 7.5, -0.02, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft undulating cart wheel ruts for tactical lane clarity
  ctx.strokeStyle = 'rgba(42, 30, 18, 0.14)';
  ctx.lineWidth = 2.2;
  for (const ly of [groundY - 12, groundY + 15]) {
    ctx.beginPath();
    ctx.moveTo(0, ly);
    for (let rx = 80; rx <= WORLD_WIDTH; rx += 80) {
      ctx.quadraticCurveTo(rx - 40, ly + Math.sin(rx * 0.02 + ly) * 2.2, rx, ly);
    }
    ctx.stroke();
  }

  // Irregular rounded natural stone front curb edging
  ctx.fillStyle = b.curbDark;
  ctx.beginPath();
  ctx.moveTo(0, groundY + 59);
  for (let cx = 0; cx <= WORLD_WIDTH; cx += 48) {
    ctx.lineTo(cx, groundY + 46 + Math.sin(cx * 0.07) * 1.6);
  }
  ctx.lineTo(WORLD_WIDTH, groundY + 59);
  ctx.closePath();
  ctx.fill();
  for (let cx = 24; cx < WORLD_WIDTH; cx += 56) {
    const rw = 24 + Math.sin(cx * 0.19) * 3.5;
    ctx.fillStyle = b.curbLight;
    ctx.beginPath();
    ctx.ellipse(cx, groundY + 49, rw, 5.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // War standards, stone mile pillars, tufts & flickering braziers
  for (let mx = 220; mx < WORLD_WIDTH - 180; mx += 220) {
    const isPlayerSide = mx < WORLD_WIDTH / 2;
    const bannerCol = isPlayerSide ? b.bannerA : b.bannerB;

    if (b.hasBraziers && mx % 440 === 0) {
      drawBrazier(ctx, mx, groundY - 36, time);
    } else {
      // Ground shadow
      ctx.fillStyle = 'rgba(18, 14, 10, 0.25)';
      ctx.beginPath();
      ctx.ellipse(mx - 6, groundY - 35, 11, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Weathered curved standing runestone mile marker
      ctx.fillStyle = b.curbDark;
      ctx.beginPath();
      ctx.moveTo(mx - 7.5, groundY - 35);
      ctx.quadraticCurveTo(mx - 8, groundY - 54, mx - 3, groundY - 68);
      ctx.quadraticCurveTo(mx + 1, groundY - 72, mx + 4.5, groundY - 66);
      ctx.quadraticCurveTo(mx + 8, groundY - 52, mx + 7, groundY - 35);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = b.curbLight;
      ctx.beginPath();
      ctx.moveTo(mx - 7.2, groundY - 35);
      ctx.quadraticCurveTo(mx - 7.6, groundY - 53, mx - 2.6, groundY - 67.5);
      ctx.quadraticCurveTo(mx + 0.5, groundY - 70, mx + 1.5, groundY - 63);
      ctx.quadraticCurveTo(mx + 1, groundY - 48, mx + 0.2, groundY - 35);
      ctx.closePath();
      ctx.fill();
      // Small flowing S-curve heraldic pennant on alternate markers
      if (mx % 440 === 220) {
        ctx.strokeStyle = '#3f3224';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mx + 18, groundY - 36);
        ctx.lineTo(mx + 18, groundY - 82);
        ctx.stroke();
        drawFlowingBanner(ctx, mx + 18, groundY - 81, 24, 14, bannerCol, time, mx * 0.03, true);
      }
    }

    // Swaying grass blades & tiny blossoms
    const sway = Math.sin(time * 2.5 + mx * 0.05) * 2;
    ctx.strokeStyle = b.grassEdge;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(mx + 42, groundY - 35);
    ctx.quadraticCurveTo(mx + 40 + sway * 0.5, groundY - 43, mx + 39 + sway, groundY - 49);
    ctx.moveTo(mx + 46, groundY - 35);
    ctx.quadraticCurveTo(mx + 48 + sway * 0.5, groundY - 42, mx + 50 + sway, groundY - 47);
    ctx.moveTo(mx + 50, groundY - 35);
    ctx.quadraticCurveTo(mx + 52 + sway * 0.4, groundY - 40, mx + 55 + sway, groundY - 44);
    ctx.stroke();
  }

  // Grand Midfield Neutral Curved Stone Archway / Cairn
  const midX = WORLD_WIDTH / 2;
  ctx.fillStyle = 'rgba(18, 14, 10, 0.3)';
  ctx.beginPath();
  ctx.ellipse(midX - 6, groundY - 34, 34, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  // Soft mossy curved base mound
  ctx.fillStyle = b.grassTop;
  ctx.beginPath();
  ctx.ellipse(midX, groundY - 35, 30, 8.5, 0, Math.PI, 0, false);
  ctx.closePath();
  ctx.fill();
  // Curved outer stone arch
  ctx.fillStyle = b.curbDark;
  ctx.beginPath();
  ctx.moveTo(midX - 24, groundY - 36);
  ctx.bezierCurveTo(midX - 26, groundY - 68, midX - 10, groundY - 85, midX, groundY - 86);
  ctx.bezierCurveTo(midX + 10, groundY - 85, midX + 26, groundY - 68, midX + 24, groundY - 36);
  ctx.closePath();
  ctx.fill();
  // Sunlit left curve highlight
  ctx.fillStyle = b.curbLight;
  ctx.beginPath();
  ctx.moveTo(midX - 23, groundY - 36);
  ctx.bezierCurveTo(midX - 24.5, groundY - 66, midX - 9, groundY - 83, midX, groundY - 84.5);
  ctx.lineTo(midX + 2, groundY - 70);
  ctx.quadraticCurveTo(midX - 11, groundY - 64, midX - 12, groundY - 36);
  ctx.closePath();
  ctx.fill();
  // Hollow arched sky-shadow opening
  ctx.fillStyle = 'rgba(20, 16, 12, 0.55)';
  ctx.beginPath();
  ctx.moveTo(midX - 10, groundY - 36);
  ctx.lineTo(midX - 10, groundY - 52);
  ctx.arc(midX, groundY - 52, 10, Math.PI, 0, false);
  ctx.lineTo(midX + 10, groundY - 36);
  ctx.closePath();
  ctx.fill();
  // Glowing keystone emblem ring
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(midX, groundY - 70, 5, 0, Math.PI * 2);
  ctx.stroke();

  // Scattered pebbles across 2.5D depth
  ctx.fillStyle = 'rgba(32, 24, 16, 0.25)';
  for (let px = 36; px < WORLD_WIDTH; px += 79) {
    const py = groundY - 26 + ((px * 19) % 64);
    const pr = 2.5 + ((px * 7) % 4) + ((py - groundY + 36) / 80) * 2.5;
    ctx.beginPath();
    ctx.ellipse(px, py, pr, pr * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // 10. Animated ambient atmosphere particles (pollen / snow / embers / ash)
  ctx.save();
  for (let i = 0; i < 20; i++) {
    const rise = b.ambientKind === 'ember' || b.ambientKind === 'ash';
    const px = (((i * 173 + time * (rise ? 18 : 22) * (i % 2 === 0 ? 1 : 0.7) - cameraX * 0.4) % width) + width) % width;
    const pyBase = (i * 97 + time * (rise ? -26 : 16)) % Math.max(80, groundY + 20);
    const py = ((pyBase % (groundY + 20)) + (groundY + 20)) % (groundY + 20);
    const pr = b.ambientKind === 'snow' ? 2.1 : 1.7;
    ctx.fillStyle =
      b.ambientKind === 'ember'
        ? 'rgba(255, 165, 50, 0.75)'
        : b.ambientKind === 'snow'
          ? 'rgba(241, 245, 249, 0.75)'
          : b.ambientKind === 'ash'
            ? 'rgba(214, 198, 192, 0.45)'
            : b.ambientKind === 'gold'
              ? 'rgba(253, 224, 71, 0.55)'
              : 'rgba(255, 250, 220, 0.52)';
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawStatue(
  ctx: CanvasRenderingContext2D,
  team: Team,
  hp: number,
  maxHp: number,
  groundY: number,
  time: number,
  hitFlash: number,
  collapseTimer = 0
) {
  const x = team === 'player' ? PLAYER_STATUE_X : ENEMY_STATUE_X;
  const dir = team === 'player' ? 1 : -1;
  const hpRatio = Math.max(0, hp / maxHp);
  const isEnemy = team === 'enemy';
  const collapsing = collapseTimer > 0;

  ctx.save();
  ctx.translate(x, groundY + 8);
  ctx.scale(dir, 1);

  // Impact recoil shake when struck
  if (!collapsing && hitFlash > 0.04) {
    ctx.translate(Math.sin(time * 95) * hitFlash * 4.5, Math.abs(Math.cos(time * 80)) * hitFlash * 1.4);
    ctx.rotate(Math.sin(time * 65) * hitFlash * 0.018);
  }

  // Extruded 3D angled ground shadow
  ctx.save();
  ctx.transform(1, 0, -0.5, 1, -18, 4);
  ctx.fillStyle = 'rgba(15, 12, 10, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, 4, STATUE_RADIUS + (collapsing ? 28 : 18), 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const stoneMain = isEnemy ? '#3a3234' : '#d6cfc2';
  const stoneSide = isEnemy ? '#292224' : '#b3aa99';
  const stoneDark = isEnemy ? '#1e191a' : '#8c8376';
  const bannerColor = isEnemy ? '#dc2626' : '#2563eb';
  const goldTrim = isEnemy ? '#991b1b' : '#d97706';

  // Flowing wavy war banners behind statue (lean & tear during collapse)
  for (const bx of [-34, 30]) {
    const lean = collapsing ? easeOutCubic(seg(collapseTimer, 0, 0.9)) * (bx < 0 ? -0.65 : 0.72) : 0;
    ctx.save();
    ctx.translate(bx, 0);
    ctx.rotate(lean);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -138);
    ctx.stroke();
    drawFlowingBanner(ctx, 0, -136, 28, 24, bannerColor, time, bx * 0.15, true);
    ctx.restore();
  }

  // Sculpted chamfered curved stone pedestal
  ctx.fillStyle = stoneDark;
  ctx.beginPath();
  ctx.moveTo(-56, 2);
  ctx.quadraticCurveTo(-55, -16, -44, -18);
  ctx.lineTo(44, -18);
  ctx.quadraticCurveTo(55, -16, 56, 2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = stoneSide;
  ctx.beginPath();
  ctx.moveTo(-56, 2);
  ctx.quadraticCurveTo(-55, -16, -44, -18);
  ctx.lineTo(-26, -18);
  ctx.lineTo(-32, 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = stoneMain;
  ctx.beginPath();
  ctx.moveTo(-46, -17);
  ctx.quadraticCurveTo(-44, -36, -35, -38);
  ctx.lineTo(35, -38);
  ctx.quadraticCurveTo(44, -36, 46, -17);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = stoneSide;
  ctx.beginPath();
  ctx.moveTo(-46, -17);
  ctx.quadraticCurveTo(-44, -36, -35, -38);
  ctx.lineTo(-22, -38);
  ctx.lineTo(-27, -17);
  ctx.closePath();
  ctx.fill();

  // Curved plinth cornice & collar
  ctx.fillStyle = isEnemy ? '#4a4042' : '#ece7dc';
  ctx.beginPath();
  ctx.roundRect(-45, -40, 90, 5, 2.5);
  ctx.fill();
  ctx.fillStyle = stoneDark;
  ctx.beginPath();
  ctx.roundRect(-34, -49, 68, 10, 4);
  ctx.fill();

  // Crest emblem on pedestal
  ctx.fillStyle = bannerColor;
  ctx.beginPath();
  ctx.arc(0, -25, 8, 0, Math.PI * 2);
  ctx.fill();

  // Upper monument body collapse transform
  const bodyFall = collapsing ? easeInCubic(seg(collapseTimer, 0.08, 0.92)) : 0;
  const headDrop = collapsing ? easeOutBounce(seg(collapseTimer, 0.24, 1.05)) : 0;

  if (collapsing) {
    // Massive billowing dust clouds as stone monument breaks apart
    drawImpactDustBurst(ctx, 0, collapseTimer, 0.0, 1.4, 58, 30, '182, 168, 152');
    drawImpactDustBurst(ctx, 32, collapseTimer, 0.28, 1.25, 48, 26, '156, 146, 134');
    drawImpactDustBurst(ctx, -28, collapseTimer, 0.42, 1.2, 46, 24, '142, 134, 126');

    // Flying jagged stone chunks
    if (collapseTimer < 1.8) {
      for (let i = 0; i < 16; i++) {
        const sp = seg(collapseTimer, 0.04 + (i % 4) * 0.05, 1.45);
        const ang = -2.8 + (i / 15) * 2.4;
        const dist = easeOutCubic(sp) * (54 + (i % 5) * 22);
        const sx = Math.cos(ang) * dist;
        const sy = Math.min(2, -72 + Math.sin(ang) * sp * 68 + easeInCubic(sp) * 110);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - sp * 0.7);
        ctx.translate(sx, sy);
        ctx.rotate(ang + sp * (i % 2 === 0 ? 6.5 : -5.5));
        ctx.fillStyle = i % 3 === 0 ? stoneDark : i % 2 === 0 ? stoneSide : stoneMain;
        ctx.beginPath();
        ctx.moveTo(-7, -5);
        ctx.lineTo(5, -6);
        ctx.lineTo(8, 2);
        ctx.lineTo(-4, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Carved Giant Stickman Monument Body
  ctx.save();
  if (collapsing) {
    ctx.translate(bodyFall * 28, bodyFall * 36);
    ctx.rotate(bodyFall * 1.18);
    ctx.globalAlpha = Math.max(0.18, 1 - seg(collapseTimer, 0.9, 1.7) * 0.78);
  }

  const bodyFill = !collapsing && hitFlash > 0.1 ? '#f8fafc' : stoneMain;
  ctx.fillStyle = bodyFill;
  ctx.strokeStyle = stoneDark;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(-26, -46);
  ctx.quadraticCurveTo(-24, -84, -20, -108);
  ctx.quadraticCurveTo(0, -114, 20, -108);
  ctx.quadraticCurveTo(24, -84, 26, -46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Curved Draped Shoulders / Mantle (chipped notch when below 50% HP)
  ctx.beginPath();
  ctx.moveTo(-31, -104);
  ctx.quadraticCurveTo(0, -116, 31, -104);
  if (hpRatio < 0.5) {
    ctx.lineTo(24, -93);
    ctx.lineTo(27, -85);
    ctx.lineTo(19, -73);
  } else {
    ctx.quadraticCurveTo(27, -86, 21, -72);
  }
  ctx.quadraticCurveTo(0, -67, -21, -72);
  if (hpRatio < 0.3) {
    ctx.lineTo(-22, -88);
    ctx.lineTo(-29, -95);
  } else {
    ctx.quadraticCurveTo(-27, -86, -31, -104);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Tapered carved stone greatsword held upright
  ctx.save();
  if (hpRatio < 0.35 && !collapsing) {
    ctx.translate(14, -62);
    ctx.rotate(0.08 + Math.sin(time * 2) * 0.01);
    ctx.translate(-14, 62);
  }
  ctx.fillStyle = isEnemy ? '#52525b' : '#94a3b8';
  ctx.beginPath();
  ctx.moveTo(10, -62);
  ctx.lineTo(18, -62);
  ctx.lineTo(17, hpRatio < 0.25 ? -128 : -142);
  ctx.lineTo(14, hpRatio < 0.25 ? -136 : -158);
  ctx.lineTo(11, hpRatio < 0.25 ? -125 : -142);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = goldTrim;
  ctx.beginPath();
  ctx.moveTo(0, -90);
  ctx.quadraticCurveTo(14, -85, 28, -90);
  ctx.quadraticCurveTo(14, -95, 0, -90);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Progressive stone fracture cracks across torso
  if (hpRatio < 0.78 || collapsing) {
    ctx.strokeStyle = isEnemy ? '#1c0f10' : '#44403c';
    ctx.lineWidth = hpRatio < 0.35 ? 2.6 : 1.9;
    ctx.beginPath();
    ctx.moveTo(-14, -105);
    ctx.lineTo(-5, -91);
    ctx.lineTo(-13, -76);
    ctx.lineTo(-3, -60);
    ctx.stroke();
  }
  if (hpRatio < 0.5 || collapsing) {
    ctx.strokeStyle = hpRatio < 0.25 ? '#f97316' : isEnemy ? '#dc2626' : '#292524';
    ctx.lineWidth = hpRatio < 0.25 ? 2.8 : 2.2;
    ctx.beginPath();
    ctx.moveTo(12, -108);
    ctx.lineTo(3, -94);
    ctx.lineTo(16, -78);
    ctx.lineTo(5, -52);
    ctx.moveTo(-5, -91);
    ctx.lineTo(6, -86);
    ctx.stroke();
  }
  if (hpRatio < 0.28 && !collapsing) {
    // Pulsing warning glow deep inside the fractures
    const pulse = 0.35 + Math.sin(time * 9) * 0.25;
    ctx.strokeStyle = `rgba(249, 115, 22, ${pulse})`;
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(12, -108);
    ctx.lineTo(3, -94);
    ctx.lineTo(16, -78);
    ctx.lineTo(5, -52);
    ctx.stroke();
  }
  ctx.restore();

  // Crowned Monument Head (separates & tumbles off when collapsing!)
  ctx.save();
  if (collapsing) {
    ctx.translate(lerp(0, 44, easeOutCubic(seg(collapseTimer, 0.2, 1.05))), lerp(-126, -14, headDrop));
    ctx.rotate(lerp(0, 1.65, easeOutCubic(seg(collapseTimer, 0.2, 1.05))));
  } else {
    ctx.translate(0, -126);
  }
  ctx.fillStyle = !collapsing && hitFlash > 0.1 ? '#f8fafc' : stoneMain;
  ctx.strokeStyle = stoneDark;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Crack across face when damaged
  if (hpRatio < 0.55 || collapsing) {
    ctx.strokeStyle = isEnemy ? '#dc2626' : '#44403c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(6, -16);
    ctx.lineTo(1, -4);
    ctx.lineTo(8, 8);
    ctx.stroke();
  }

  // Crown spikes (missing right spike when battered below 40%)
  ctx.fillStyle = goldTrim;
  ctx.beginPath();
  ctx.moveTo(-16, -12);
  ctx.lineTo(-10, -30);
  ctx.lineTo(-3, -16);
  ctx.lineTo(0, -34);
  ctx.lineTo(5, -16);
  if (hpRatio >= 0.4) {
    ctx.lineTo(12, -30);
  } else {
    ctx.lineTo(10, -21);
  }
  ctx.lineTo(16, -12);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Ongoing smoke wisps & falling pebbles when heavily damaged (under 50% HP)
  if (!collapsing && hpRatio < 0.5) {
    const count = hpRatio < 0.25 ? 4 : 2;
    for (let i = 0; i < count; i++) {
      const p = (time * 0.65 + i * 0.28) % 1;
      const sx = Math.sin(time * 2 + i * 2.1) * 14 + (i % 2 === 0 ? -12 : 12);
      const sy = -78 - p * 68;
      ctx.fillStyle = `rgba(${hpRatio < 0.25 ? '70, 58, 52' : '150, 142, 132'}, ${(1 - p) * 0.36})`;
      ctx.beginPath();
      ctx.arc(sx, sy, 6 + p * 14, 0, Math.PI * 2);
      ctx.fill();
    }
    // Dripping rubble pebbles
    for (let i = 0; i < 2; i++) {
      const rp = (time * 1.15 + i * 0.53) % 1;
      const rx = (i === 0 ? -15 : 14) + rp * (i === 0 ? -6 : 6);
      const ry = -95 + rp * rp * 98;
      ctx.fillStyle = stoneDark;
      ctx.globalAlpha = 1 - rp * 0.6;
      ctx.fillRect(rx - 2, ry - 2, 4, 4);
      ctx.globalAlpha = 1;
    }
  }

  // Impact flash glow ring
  if (!collapsing && hitFlash > 0.08) {
    ctx.fillStyle = `rgba(255, 244, 214, ${hitFlash * 0.28})`;
    ctx.beginPath();
    ctx.ellipse(0, -82, 42, 82, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // World-space mini health bar above statue
  if (!collapsing) {
    const barW = 92;
    const barH = 9;
    const barX = x - barW / 2;
    const barY = groundY - 178;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(barX - 2, barY - 2, barW + 4, barH + 4);
    ctx.fillStyle = team === 'player' ? '#3b82f6' : '#ef4444';
    ctx.fillRect(barX, barY, barW * hpRatio, barH);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.ceil(hp)}`, x, barY - 5);
  }
}

export function drawProjectile(ctx: CanvasRenderingContext2D, p: Projectile) {
  ctx.save();
  if (p.kind === 'arrow') {
    // Trail
    if (p.trail.length > 1) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) {
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
      }
      ctx.stroke();
    }
    const angle = Math.atan2(p.vy, p.vx);
    ctx.translate(p.x, p.y);
    ctx.rotate(angle);
    ctx.strokeStyle = p.team === 'player' ? '#78350f' : '#3b1515';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(8, 0);
    ctx.stroke();
    // Fletching
    ctx.fillStyle = p.team === 'player' ? '#86efac' : '#f87171';
    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(-17, -3.5);
    ctx.lineTo(-9, 0);
    ctx.lineTo(-17, 3.5);
    ctx.closePath();
    ctx.fill();
    // Tip
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(8, -2.5);
    ctx.lineTo(13, 0);
    ctx.lineTo(8, 2.5);
    ctx.closePath();
    ctx.fill();
  } else if (p.kind === 'frostbolt') {
    if (p.trail.length > 1) {
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) ctx.lineTo(p.trail[i].x, p.trail[i].y);
      ctx.stroke();
    }
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = '#a5f3fc';
    ctx.strokeStyle = '#0284c7';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(7, 0);
    ctx.lineTo(0, 7);
    ctx.lineTo(-7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.kind === 'fireflask') {
    if (p.trail.length > 1) {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) ctx.lineTo(p.trail[i].x, p.trail[i].y);
      ctx.stroke();
    }
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, -4, 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'arcane_orb') {
    if (p.trail.length > 1) {
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.55)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) ctx.lineTo(p.trail[i].x, p.trail[i].y);
      ctx.stroke();
    }
    ctx.translate(p.x, p.y);
    const og = ctx.createRadialGradient(0, 0, 1, 0, 0, 13);
    og.addColorStop(0, '#fae8ff');
    og.addColorStop(0.45, '#d946ef');
    og.addColorStop(1, 'rgba(126, 34, 206, 0)');
    ctx.fillStyle = og;
    ctx.beginPath();
    ctx.arc(0, 0, 13, 0, Math.PI * 2);
    ctx.fill();
  } else if (p.kind === 'curse_bolt') {
    if (p.trail.length > 1) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.5)';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) ctx.lineTo(p.trail[i].x, p.trail[i].y);
      ctx.stroke();
    }
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.fillStyle = '#34d399';
    ctx.strokeStyle = '#064e3b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    // Boulder shadow ring on ground approximation handled by particle; draw stone trail
    if (p.trail.length > 1) {
      ctx.strokeStyle = 'rgba(120, 113, 108, 0.38)';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p.trail[0].x, p.trail[0].y);
      for (let i = 1; i < p.trail.length; i++) {
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
      }
      ctx.stroke();
    }
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    drawBoulderPolygon(
      ctx,
      0,
      0,
      p.kind === 'meteor' ? 24 : 12.5,
      p.kind === 'meteor' ? '#ea580c' : p.team === 'player' ? '#94a3b8' : '#52525b',
      p.kind === 'meteor' ? '#fef08a' : p.team === 'player' ? '#334155' : '#18181b'
    );
    if (p.kind === 'meteor') {
      ctx.fillStyle = 'rgba(253, 224, 71, 0.45)';
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawFireZone(ctx: CanvasRenderingContext2D, zone: FireZone, groundY: number, time: number) {
  const alpha = Math.min(1, zone.life / 0.6);
  ctx.save();
  ctx.globalAlpha = alpha;
  const y = groundY + zone.yOffset;
  const grad = ctx.createRadialGradient(zone.x, y, 6, zone.x, y, zone.radius);
  grad.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
  grad.addColorStop(0.55, 'rgba(234, 88, 12, 0.5)');
  grad.addColorStop(1, 'rgba(154, 52, 18, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(zone.x, y + 2, zone.radius, zone.radius * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated dancing flame tongues
  for (let i = -2; i <= 2; i++) {
    const fx = zone.x + i * (zone.radius * 0.34);
    const fh = 11 + Math.sin(time * 14 + i * 2.1) * 5;
    ctx.fillStyle = i % 2 === 0 ? '#f97316' : '#facc15';
    ctx.beginPath();
    ctx.moveTo(fx - 5, y + 2);
    ctx.quadraticCurveTo(fx + Math.sin(time * 12 + i) * 3, y - fh, fx + 5, y + 2);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

export function drawParticle(ctx: CanvasRenderingContext2D, pt: Particle) {
  const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
  ctx.save();
  ctx.globalAlpha = alpha;
  if (pt.kind === 'ring') {
    const r = pt.radius * (0.25 + (pt.life / pt.maxLife) * 0.95);
    ctx.strokeStyle = pt.color;
    ctx.lineWidth = 4 * alpha + 1;
    ctx.beginPath();
    ctx.ellipse(pt.x, pt.y, r, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (pt.kind === 'lightning') {
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 5 * alpha + 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const topY = pt.y - 320;
    ctx.moveTo(pt.x, topY);
    for (let i = 1; i <= 6; i++) {
      const jy = topY + (i / 6) * 320;
      const jx = i === 6 ? pt.x : pt.x + (Math.sin(i * 4.7 + pt.life * 45) * 18);
      ctx.lineTo(jx, jy);
    }
    ctx.stroke();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2.2 * alpha + 1;
    ctx.stroke();
  } else if (pt.kind === 'text' && pt.text) {
    ctx.font = '700 12px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(pt.text, pt.x, pt.y);
    ctx.fillStyle = pt.color;
    ctx.fillText(pt.text, pt.x, pt.y);
  } else {
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawUnitHealthBar(
  ctx: CanvasRenderingContext2D,
  entity: BattleEntity,
  groundY: number
) {
  if (entity.isDead || entity.hp >= entity.maxHp) return;
  const stats = UNIT_STATS[entity.unitId];
  const depthNorm = (entity.yOffset + 34) / 72;
  const depthScale = 0.89 + depthNorm * 0.21;
  const barW = (entity.unitId === 'boulderbreaker' || entity.unitId === 'iron_golem' ? 50 : entity.unitId === 'thunderhoof' ? 40 : 28) * depthScale;
  const barH = 4.5 * depthScale;
  const bx = entity.x - barW / 2;
  const by = groundY + entity.yOffset - (stats.height + 14) * depthScale;
  const ratio = Math.max(0, entity.hp / entity.maxHp);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
  ctx.fillStyle = entity.team === 'player' ? '#38bdf8' : '#ef4444';
  ctx.fillRect(bx, by, barW * ratio, barH);
}

export function getBarrierArcherOffsets(count: number): Array<{ x: number; y: number }> {
  // Positioned atop the elevated rear gatehouse parapet so they clearly oversee the full lane
  if (count <= 1) return [{ x: 0, y: -116 }];
  if (count === 2) return [{ x: -13, y: -116 }, { x: 13, y: -116 }];
  if (count === 3) return [{ x: -19, y: -116 }, { x: 0, y: -120 }, { x: 19, y: -116 }];
  return [
    { x: -21, y: -116 },
    { x: -7, y: -120 },
    { x: 7, y: -120 },
    { x: 21, y: -116 },
  ];
}

function drawPalisadeWing(
  ctx: CanvasRenderingContext2D,
  baseY: number,
  topY: number,
  width: number,
  xShift: number,
  woodLight: string,
  woodMain: string,
  woodDark: string,
  iron: string,
  hpRatio: number,
  time: number,
  seed: number,
  hitFlash: number
) {
  const stakeCount = 5;
  const stakeH = baseY - topY;
  const skew = -xShift;

  for (let i = 0; i < stakeCount; i++) {
    const frac = i / (stakeCount - 1);
    const sx = xShift * frac;
    const sy = baseY - (baseY - topY) * frac;
    const brokenFactor =
      hpRatio < 0.3 && i === 2 ? 0.72 : hpRatio < 0.55 && i === 3 ? 0.86 : 1;
    const tilt =
      hpRatio < 0.45 ? ((i % 2 === 0 ? -1 : 1) * (0.04 + (0.45 - hpRatio) * 0.14)) : 0;
    const logH = (58 + (i % 2) * 5) * brokenFactor;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(tilt);

    const lg = ctx.createLinearGradient(-width * 0.5, -logH, width * 0.5, 0);
    lg.addColorStop(0, woodLight);
    lg.addColorStop(0.55, woodMain);
    lg.addColorStop(1, woodDark);
    ctx.fillStyle = lg;
    ctx.strokeStyle = woodDark;
    ctx.lineWidth = 1.25;

    ctx.beginPath();
    ctx.moveTo(-width * 0.48, 2);
    ctx.lineTo(-width * 0.48, -logH + 9);
    ctx.lineTo(0, -logH);
    ctx.lineTo(width * 0.48, -logH + 9);
    ctx.lineTo(width * 0.48, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Subtle oak grain highlight line
    ctx.strokeStyle = 'rgba(255,235,200,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-width * 0.14, -6);
    ctx.lineTo(-width * 0.14, -logH + 14);
    ctx.stroke();

    ctx.restore();
  }

  // Slanted crossbeams locking the stakes together across the lane depth
  for (const hOff of [14, 38]) {
    ctx.strokeStyle = iron;
    ctx.lineWidth = 8.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-4, baseY - hOff);
    ctx.lineTo(xShift + 4, topY - hOff);
    ctx.stroke();

    ctx.strokeStyle = woodMain;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(-4, baseY - hOff);
    ctx.lineTo(xShift + 4, topY - hOff);
    ctx.stroke();

    // Iron bolt studs
    ctx.fillStyle = '#94a3b8';
    for (let b = 0; b <= 3; b++) {
      const f = b / 3;
      ctx.beginPath();
      ctx.arc(xShift * f, baseY - stakeH * f - hOff, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Stone earth foundation buttress along base of wall
  ctx.strokeStyle = '#44403c';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-6, baseY + 2);
  ctx.lineTo(xShift + 6, topY + 2);
  ctx.stroke();

  // Jagged damage cracks & charred marks on wing
  if (hpRatio < 0.72) {
    ctx.strokeStyle = '#1a1008';
    ctx.lineWidth = hpRatio < 0.35 ? 2.4 : 1.7;
    ctx.beginPath();
    const midX = xShift * 0.5;
    const midY = (baseY + topY) * 0.5 - 30;
    ctx.moveTo(midX - 6, midY - 12);
    ctx.lineTo(midX + 2, midY);
    ctx.lineTo(midX - 5, midY + 14);
    ctx.stroke();
  }

  // Low HP smoke wisps curling off battered palisade
  if (hpRatio < 0.42) {
    const p = (time * 0.7 + seed) % 1;
    ctx.fillStyle = `rgba(92, 78, 66, ${(1 - p) * 0.34})`;
    ctx.beginPath();
    ctx.arc(skew * -0.4 + Math.sin(time * 2 + seed) * 6, (baseY + topY) * 0.5 - 36 - p * 34, 5 + p * 10, 0, Math.PI * 2);
    ctx.fill();
  }

  // Quick hit flash along wing
  if (hitFlash > 0.08) {
    ctx.strokeStyle = `rgba(255, 240, 210, ${hitFlash * 0.4})`;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(0, baseY - 26);
    ctx.lineTo(xShift, topY - 26);
    ctx.stroke();
  }
}

/**
 * BACK LAYER (drawn BEFORE ground soldiers):
 * - Rear palisade wing spanning from the far lane edge (yOffset -56) down to the upper gate post (-14)
 * - Rear gatehouse timber tower, archer parapet walkway, battlements, banner & free garrison archers
 * - Rear swinging gate door (swings inward when friendly soldiers approach!)
 */
export function drawWoodenBarrierBack(
  ctx: CanvasRenderingContext2D,
  barrier: BarrierState,
  groundY: number,
  time: number
) {
  const dir = barrier.team === 'player' ? 1 : -1;
  const isEnemy = barrier.team === 'enemy';
  const hpRatio = Math.max(0, barrier.hp / Math.max(1, barrier.maxHp));
  const woodLight = isEnemy ? '#6d4c41' : '#a16632';
  const woodMain = isEnemy ? '#4e342e' : '#7c4a21';
  const woodDark = isEnemy ? '#2b1b17' : '#4a2c11';
  const iron = isEnemy ? '#27272a' : '#334155';
  const accent = isEnemy ? '#dc2626' : '#2563eb';
  const trim = isEnemy ? '#fca5a5' : '#dbeafe';

  ctx.save();
  ctx.translate(barrier.x, groundY);
  ctx.scale(dir, 1);

  // Full-lane angled ground shadow stretching behind the wall
  ctx.fillStyle = 'rgba(15, 12, 10, 0.28)';
  ctx.beginPath();
  ctx.ellipse(-8, 12, barrier.breached ? 46 : 36, 58, 0.14, 0, Math.PI * 2);
  ctx.fill();

  if (barrier.breached) {
    const t = Math.max(0, barrier.fallTimer);
    const collapse = easeOutCubic(seg(t, 0, 0.85));

    // Shattered palisade stumps across the REAR lane depth
    for (const [sx, sy, h, ang] of [
      [-18, -50, 22, -0.14],
      [-11, -34, 16, 0.12],
      [-4, -20, 24, -0.08],
      [14, -18, 18, 0.16],
    ]) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang * (0.4 + collapse * 0.6));
      const sg = ctx.createLinearGradient(-5, -h, 5, 0);
      sg.addColorStop(0, woodLight);
      sg.addColorStop(1, woodDark);
      ctx.fillStyle = sg;
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-6, 2);
      ctx.lineTo(-6, -h + 5);
      ctx.lineTo(0, -h);
      ctx.lineTo(6, -h + 6);
      ctx.lineTo(6, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Collapsing rear gatehouse tipping forward into dust
    if (t < 1.9) {
      const upperFade = t > 1.0 ? Math.max(0, 1 - (t - 1.0) / 0.9) : 1;
      ctx.save();
      ctx.globalAlpha = upperFade;
      ctx.translate(collapse * 22, -16 + collapse * 18);
      ctx.rotate(collapse * 1.48);
      for (const lx of [-20, -10, 0, 10, 20]) {
        ctx.fillStyle = lx % 20 === 0 ? woodMain : woodLight;
        ctx.strokeStyle = woodDark;
        ctx.lineWidth = 1;
        ctx.fillRect(lx - 4.5, -88, 9, 66);
        ctx.strokeRect(lx - 4.5, -88, 9, 66);
      }
      ctx.fillStyle = woodDark;
      ctx.fillRect(-30, -96, 60, 10);
      ctx.restore();
    }

    // Towering dust clouds across the rear barrier
    drawImpactDustBurst(ctx, -6, t, 0.0, 1.25, 48, 26, '182, 160, 130');
    drawImpactDustBurst(ctx, 26, t, 0.22, 1.1, 42, 22, '166, 146, 118');

    // Falling garrison archers tumbling smoothly off the breaking parapet
    barrier.fallingArchers.forEach((fa, idx) => {
      const aFade = t > 1.45 ? Math.max(0, 1 - (t - 1.45) / 0.72) : 1;
      if (aFade <= 0.02) return;
      const delay = idx * 0.05;
      const airP = seg(t, delay, delay + 0.78);
      const bounce = t > delay + 0.78 ? -Math.sin(seg(t, delay + 0.78, delay + 1.0) * Math.PI) * 5.5 : 0;
      const ax = lerp(fa.offsetX, fa.offsetX + (fa.seed % 2 === 0 ? -36 - idx * 10 : 28 + idx * 10), easeOutCubic(airP));
      const ay = lerp(fa.offsetY, -4, easeInCubic(airP)) - Math.sin(airP * Math.PI) * 24 + bounce;
      const aRot = lerp(0, (fa.seed % 2 === 0 ? -1.6 : 1.55) * 1.02, easeOutCubic(airP));

      ctx.save();
      ctx.globalAlpha = aFade;
      if (airP >= 0.96) {
        drawImpactDustBurst(ctx, ax, t, delay + 0.72, 0.5, 14, 8);
      }
      ctx.translate(ax, ay);
      ctx.rotate(aRot);
      const fallPose: JointPose = {
        hipX: 0, hipY: 0, shX: 2, shY: -13, hdX: 3, hdY: -20,
        bkX: -4, bkY: 6, baX: -7, baY: 13 - airP * 6,
        fkX: 5, fkY: 6, faX: 9, faY: 12 - airP * 6,
        beX: -6, beY: -10, bhX: -12, bhY: -17,
        feX: 7, feY: -12, fhX: 13, fhY: -17,
      };
      drawArticulatedBody(ctx, fallPose, {
        bodyColor: isEnemy ? '#20191a' : '#15181c',
        limbW: 3,
        torsoW: 4.2,
        headR: 5.5,
        headgear: () => {
          ctx.fillStyle = isEnemy ? '#3f2e2b' : '#15803d';
          ctx.beginPath();
          ctx.moveTo(-7, -17);
          ctx.quadraticCurveTo(-5, -28, 4, -27);
          ctx.quadraticCurveTo(9, -24, 7, -17);
          ctx.closePath();
          ctx.fill();
        },
      });
      ctx.restore();
    });

    ctx.restore();
    return;
  }

  // Impact recoil shake
  if (barrier.hitFlash > 0.04) {
    ctx.translate(Math.sin(time * 95) * barrier.hitFlash * 3.8, 0);
  }

  // 1. Rear full-depth palisade wall wing (from upper gate pillar y=-16 up to back ridge y=-58)
  ctx.save();
  ctx.translate(0, 0);
  drawPalisadeWing(
    ctx,
    -16,
    -58,
    18,
    -18,
    woodLight,
    woodMain,
    woodDark,
    iron,
    hpRatio,
    time,
    0.4,
    barrier.hitFlash
  );
  ctx.restore();

  // 2. Rear Gatehouse Structural Tower & Parapet Platform behind the open gate lane
  const pillarG = ctx.createLinearGradient(-16, -118, 16, -16);
  pillarG.addColorStop(0, woodLight);
  pillarG.addColorStop(0.55, woodMain);
  pillarG.addColorStop(1, woodDark);
  ctx.fillStyle = pillarG;
  ctx.strokeStyle = woodDark;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-24, -116, 48, 102, 3);
  ctx.fill();
  ctx.stroke();

  // Dark inner doorway shadow corridor at center lane (gives clear tunnel depth!)
  ctx.fillStyle = 'rgba(14, 9, 6, 0.72)';
  ctx.beginPath();
  ctx.moveTo(-14, 16);
  ctx.lineTo(-14, -38);
  ctx.quadraticCurveTo(0, -52, 14, -38);
  ctx.lineTo(14, 16);
  ctx.closePath();
  ctx.fill();

  // Animated REAR hinged wooden gate leaf (swings back smoothly when friendly troops pass through)
  const open = barrier.gateOpen;
  ctx.save();
  ctx.translate(-2, -16);
  const leafW = lerp(18, 5, open);
  ctx.fillStyle = woodDark;
  ctx.strokeStyle = iron;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(0, -32, leafW, 44, 2);
  ctx.fill();
  ctx.stroke();
  // Iron strap bars on gate door
  ctx.fillStyle = '#64748b';
  ctx.fillRect(1, -24, Math.max(2, leafW - 2), 3);
  ctx.fillRect(1, -6, Math.max(2, leafW - 2), 3);
  ctx.restore();

  // Horizontal iron-bolted beams on gatehouse tower
  for (const by of [-62, -92]) {
    ctx.fillStyle = woodDark;
    ctx.strokeStyle = iron;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-27, by - 3.5, 54, 7, 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#94a3b8';
    for (const rx of [-20, 0, 20]) {
      ctx.beginPath();
      ctx.arc(rx, by, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Elevated parapet archer walkway deck
  const platG = ctx.createLinearGradient(-32, -118, 32, -108);
  platG.addColorStop(0, woodLight);
  platG.addColorStop(0.5, woodMain);
  platG.addColorStop(1, woodDark);
  ctx.fillStyle = platG;
  ctx.strokeStyle = woodDark;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-33, -116, 66, 9, 2.5);
  ctx.fill();
  ctx.stroke();

  // Shield crenellations along parapet edge
  for (const cx of [-21, 0, 21]) {
    ctx.fillStyle = accent;
    ctx.strokeStyle = trim;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.roundRect(cx - 7.5, -125, 15, 12, [2, 2, 5, 5]);
    ctx.fill();
    ctx.stroke();
  }

  // Flowing team pennant flying high above gatehouse
  ctx.strokeStyle = iron;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-26, -116);
  ctx.lineTo(-26, -154);
  ctx.stroke();
  ctx.save();
  ctx.scale(-1, 1);
  drawFlowingBanner(ctx, 26, -152, 20, 11, accent, time, isEnemy ? 2.1 : 0.4, true);
  ctx.restore();

  // Damage cracks on upper gatehouse tower
  if (hpRatio < 0.72) {
    ctx.strokeStyle = '#180f09';
    ctx.lineWidth = hpRatio < 0.35 ? 2.4 : 1.7;
    ctx.beginPath();
    ctx.moveTo(-12, -104);
    ctx.lineTo(-2, -88);
    ctx.lineTo(-10, -70);
    if (hpRatio < 0.4) {
      ctx.moveTo(14, -98);
      ctx.lineTo(5, -82);
      ctx.lineTo(15, -66);
    }
    ctx.stroke();
  }

  // Subtle amber glow inside cracks when heavily damaged
  if (hpRatio < 0.3) {
    const pulse = 0.25 + Math.sin(time * 8) * 0.18;
    ctx.strokeStyle = `rgba(249, 115, 22, ${pulse})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(14, -98);
    ctx.lineTo(5, -82);
    ctx.lineTo(15, -66);
    ctx.stroke();
  }

  // Free perched garrison archers atop the gatehouse parapet
  const slots = getBarrierArcherOffsets(barrier.archerCount);
  slots.forEach((slot, i) => {
    const atkP = barrier.archerAnimProgress[i] ?? 0;
    ctx.save();
    ctx.translate(slot.x, slot.y);
    drawSwiftshot(ctx, barrier.team, atkP > 0 ? 'attack' : 'idle', time + i * 0.7, atkP, 0);
    ctx.restore();
  });

  // Compact Barrier HP bar right above the gatehouse
  if (hpRatio < 0.999) {
    const barW = 62;
    const barH = 6;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.8)';
    ctx.fillRect(-barW / 2 - 1.5, -168, barW + 3, barH + 3);
    ctx.fillStyle = isEnemy ? '#f97316' : '#f59e0b';
    ctx.fillRect(-barW / 2, -166.5, barW * hpRatio, barH);
  }

  ctx.restore();
}

/**
 * FRONT LAYER (drawn AFTER ground soldiers):
 * - Foreground palisade wing spanning from the lower gate edge (yOffset +16) down to the front edge (+64)
 * - Front gatehouse pillar & wooden gate arch lintel so friendly soldiers visibly walk INSIDE the gate tunnel!
 * - Animated front swinging gate door
 */
export function drawWoodenBarrierFront(
  ctx: CanvasRenderingContext2D,
  barrier: BarrierState,
  groundY: number,
  time: number
) {
  const dir = barrier.team === 'player' ? 1 : -1;
  const isEnemy = barrier.team === 'enemy';
  const hpRatio = Math.max(0, barrier.hp / Math.max(1, barrier.maxHp));
  const woodLight = isEnemy ? '#6d4c41' : '#a16632';
  const woodMain = isEnemy ? '#4e342e' : '#7c4a21';
  const woodDark = isEnemy ? '#2b1b17' : '#4a2c11';
  const iron = isEnemy ? '#27272a' : '#334155';

  ctx.save();
  ctx.translate(barrier.x, groundY);
  ctx.scale(dir, 1);

  if (barrier.breached) {
    const t = Math.max(0, barrier.fallTimer);
    const collapse = easeOutCubic(seg(t, 0, 0.85));
    const settle = easeOutCubic(seg(t, 0.6, 1.35));

    // Shattered palisade stumps across the FRONT lane depth
    for (const [sx, sy, h, ang] of [
      [4, 22, 18, 0.14],
      [9, 36, 15, -0.11],
      [15, 50, 20, 0.16],
      [20, 62, 16, -0.1],
    ]) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang * (0.4 + collapse * 0.6));
      const sg = ctx.createLinearGradient(-5, -h, 5, 0);
      sg.addColorStop(0, woodLight);
      sg.addColorStop(1, woodDark);
      ctx.fillStyle = sg;
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-6, 2);
      ctx.lineTo(-6, -h + 4);
      ctx.lineTo(0, -h);
      ctx.lineTo(6, -h + 5);
      ctx.lineTo(6, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Splintering flying timber planks across front edge
    if (t < 1.65) {
      for (let i = 0; i < 14; i++) {
        const sp = seg(t, 0.02 + (i % 3) * 0.04, 1.3);
        const dirAng = -2.6 + (i / 13) * 2.2;
        const dist = easeOutCubic(sp) * (50 + (i % 4) * 22);
        const sx = Math.cos(dirAng) * dist;
        const sy = Math.min(36, -34 + Math.sin(dirAng) * sp * 60 + easeInCubic(sp) * 95);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - sp * 0.72);
        ctx.translate(sx, sy);
        ctx.rotate(dirAng + sp * (i % 2 === 0 ? 5.5 : -4.8));
        ctx.fillStyle = i % 3 === 0 ? iron : i % 2 === 0 ? woodLight : woodMain;
        ctx.fillRect(-8, -2.5, 16, 5);
        ctx.restore();
      }
    }

    // Resting fallen planks after collapse
    if (settle > 0.15) {
      ctx.save();
      ctx.globalAlpha = 0.85 * settle;
      for (const [px, py, rot, w] of [
        [-22, 26, 0.08, 28],
        [14, 42, -0.1, 32],
        [38, 18, 0.16, 24],
      ]) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        ctx.fillStyle = woodDark;
        ctx.fillRect(-w / 2, -2.5, w, 5);
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  // Impact recoil shake synced with back layer
  if (barrier.hitFlash > 0.04) {
    ctx.translate(Math.sin(time * 95) * barrier.hitFlash * 3.8, 0);
  }

  // Animated FRONT hinged wooden gate leaf (swings outward toward foreground pillar when opened)
  const open = barrier.gateOpen;
  ctx.save();
  ctx.translate(2, 16);
  const leafW = lerp(16, 4.5, open);
  ctx.fillStyle = woodMain;
  ctx.strokeStyle = iron;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-leafW, -32, leafW, 38, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(-leafW + 1, -24, Math.max(2, leafW - 2), 3);
  ctx.fillRect(-leafW + 1, -8, Math.max(2, leafW - 2), 3);
  ctx.restore();

  // Subtle OPEN GATE glow indicator when friendly troops march through
  if (open > 0.2) {
    ctx.fillStyle = isEnemy
      ? `rgba(248, 113, 113, ${open * 0.14})`
      : `rgba(253, 224, 71, ${open * 0.15})`;
    ctx.beginPath();
    ctx.ellipse(0, 6, 18, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heavy foreground oak gate pillar (anchors the front side of the tunnel)
  const pg = ctx.createLinearGradient(-10, -48, 10, 20);
  pg.addColorStop(0, woodLight);
  pg.addColorStop(0.55, woodMain);
  pg.addColorStop(1, woodDark);
  ctx.fillStyle = pg;
  ctx.strokeStyle = woodDark;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(-8, -46, 16, 64, 2.5);
  ctx.fill();
  ctx.stroke();
  // Iron base collar
  ctx.fillStyle = iron;
  ctx.fillRect(-9, 10, 18, 7);

  // Foreground full-depth palisade wall wing covering y=+18 all the way to y=+66 (no walking beside it!)
  drawPalisadeWing(
    ctx,
    66,
    18,
    19,
    -18,
    woodLight,
    woodMain,
    woodDark,
    iron,
    hpRatio,
    time,
    1.7,
    barrier.hitFlash
  );

  // Hit flash sheen on front gate face
  if (barrier.hitFlash > 0.08) {
    ctx.fillStyle = `rgba(255, 240, 210, ${barrier.hitFlash * 0.3})`;
    ctx.fillRect(-10, -46, 20, 66);
  }

  ctx.restore();
}

export function drawWoodenBarrier(
  ctx: CanvasRenderingContext2D,
  barrier: BarrierState,
  groundY: number,
  time: number
) {
  drawWoodenBarrierBack(ctx, barrier, groundY, time);
  drawWoodenBarrierFront(ctx, barrier, groundY, time);
}

