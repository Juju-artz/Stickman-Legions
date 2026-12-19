import { soundEngine } from './audio';
import {
  drawBattleBackground,
  drawCharacter,
  drawFireZone,
  drawOreVein,
  drawParticle,
  drawProjectile,
  drawStatue,
  drawUnitHealthBar,
  drawWoodenBarrierBack,
  drawWoodenBarrierFront,
  getBarrierArcherOffsets,
} from './stickmanRenderer';
import {
  ArmyStance,
  BarrierState,
  BattleEntity,
  BattleSummary,
  Difficulty,
  FireZone,
  GameMode,
  HudSnapshot,
  Particle,
  Projectile,
  SkillId,
  SpellId,
  Team,
  UnitId,
  UpgradeState,
} from './types';
import {
  BARRIER_RADIUS,
  computeSkillBonuses,
  DIFFICULTY_MODIFIERS,
  ENEMY_BARRIER_X,
  ENEMY_ORE_XS,
  ENEMY_STATUE_X,
  getMinerTripGold,
  getPlayerBarrierMaxHp,
  getUnitLevelDmgMult,
  getUnitLevelHpMult,
  getUnitUnlockedByStage,
  GROUND_Y_RATIO,
  isUnitUnlocked,
  MAX_ARMY_CAPACITY,
  MINER_MINE_DURATION,
  PLAYER_BARRIER_X,
  PLAYER_ORE_XS,
  PLAYER_STATUE_X,
  SkillBonuses,
  SPELL_CONFIG,
  STATUE_RADIUS,
  STAGES,
  TOWER_DAMAGE_MULT,
  UNIT_ORDER,
  UNIT_STATS,
  WORLD_WIDTH,
} from './units';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (summary: BattleSummary) => void;
  onBonusSkillPoint?: (points: number) => void;
}

const ALL_TRAINABLE_IDS: UnitId[] = [...UNIT_ORDER, 'miner'];

function emptyCooldowns(): Record<UnitId, number> {
  const map = {} as Record<UnitId, number>;
  for (const id of [
    ...UNIT_ORDER,
    'miner',
    'warlord',
    'arcanist',
    'necromancer',
    'iron_golem',
    'storm_caller',
  ] as UnitId[]) {
    map[id] = 0;
  }
  return map;
}

function emptySpellCooldowns(): Record<SpellId, number> {
  return { arrow_volley: 0, rally_horn: 0, meteor_strike: 0 };
}

function createBarrier(team: Team, hp: number, archerCount: number, breached = false): BarrierState {
  const count = Math.max(0, Math.min(4, archerCount));
  return {
    team,
    x: team === 'player' ? PLAYER_BARRIER_X : ENEMY_BARRIER_X,
    hp: breached ? 0 : hp,
    maxHp: Math.max(1, hp),
    breached,
    fallTimer: breached ? 99 : 0,
    hitFlash: 0,
    archerCount: count,
    archerCooldowns: Array.from({ length: count }, (_, i) => 0.4 + i * 0.35),
    archerAnimProgress: Array.from({ length: count }, () => 0),
    fallingArchers: [],
    gateOpen: 0,
  };
}

export class BattleEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTime = 0;
  private worldTime = 0;
  private hudSyncTimer = 0;

  private width = 1280;
  private height = 720;
  private dpr = 1;
  private cameraX = 0;
  private targetCameraX = 0;
  private shakeTime = 0;
  private shakeMag = 0;

  private mode: GameMode = 'campaign';
  private isDemo = true;
  private paused = false;
  private speedMultiplier: 1 | 2 = 1;
  private showRanges = false;
  private sandboxSpawnTeam: Team = 'player';
  private difficulty: Difficulty = 'standard';
  private skillBonuses: SkillBonuses = computeSkillBonuses([]);
  private upgrades: UpgradeState = { barrierHpLevel: 1, barrierArcherCount: 1, unitLevels: {} };
  private clearedStages: number[] = [];

  private stageIndex = 0;
  private waveNumber = 1;
  private waveTimer = 0;
  private waveSpawnIndex = 0;
  private demoSpawnTimer = 0;
  private rallyGlobalTimer = 0;
  private controlledEntityId: number | null = null;
  private bossSpawnedInStage = false;

  private gold = 185;
  private enemyGold = 155;
  private goldEarned = 0;
  private goldMined = 0;
  private spellsCast = 0;
  private arcaneDefeated = 0;
  private enemyAiTimer = 0;
  private enemyMinerCooldown = 0;
  private elapsedSeconds = 0;
  private unitsDeployed = 0;
  private enemiesDefeated = 0;
  private damageDealt = 0;
  private stance: ArmyStance = 'attack';

  private playerStatueHp = 1150;
  private playerStatueMaxHp = 1150;
  private enemyStatueHp = 1150;
  private enemyStatueMaxHp = 1150;
  private playerStatueFlash = 0;
  private enemyStatueFlash = 0;
  private playerBarrier: BarrierState = createBarrier('player', 550, 1);
  private enemyBarrier: BarrierState = createBarrier('enemy', 460, 1);

  private cooldowns: Record<UnitId, number> = emptyCooldowns();
  private spellCooldowns: Record<SpellId, number> = emptySpellCooldowns();

  private nextId = 1;
  private spawnCounter = 1;
  private entities: BattleEntity[] = [];
  private projectiles: Projectile[] = [];
  private fireZones: FireZone[] = [];
  private particles: Particle[] = [];

  private keysHeld = new Set<string>();
  private touchMoveDir: -1 | 0 | 1 = 0;
  private gameEnded = false;
  private woodHitSoundTimer = 0;
  private stoneHitSoundTimer = 0;
  private collapsingTeam: Team | null = null;
  private statueCollapseTimer = 0;
  private pendingSummary: BattleSummary | null = null;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.resize();
    this.startDemo();
    this.attachEvents();
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (
      e.code === 'ArrowLeft' ||
      e.code === 'KeyA' ||
      e.code === 'ArrowRight' ||
      e.code === 'KeyD' ||
      e.code === 'Space'
    ) {
      this.keysHeld.add(e.code);
      if (e.code === 'Space' && this.controlledEntityId !== null && !this.paused && !this.isDemo) {
        e.preventDefault();
        this.triggerManualAttack();
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysHeld.delete(e.code);
  };

  private handleResize = () => {
    this.resize();
  };

  private attachEvents() {
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
  }

  public destroy() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);
  }

  public setUnlockedSkills(unlocked: SkillId[]) {
    this.skillBonuses = computeSkillBonuses(unlocked);
  }

  public setUpgrades(upgrades: UpgradeState) {
    this.upgrades = upgrades;
  }

  public setClearedStages(clearedStages: number[]) {
    this.clearedStages = clearedStages;
  }

  public resize() {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.width = Math.max(320, w);
    this.height = Math.max(240, h);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.clampCamera();
  }

  private maxCameraX() {
    return Math.max(0, WORLD_WIDTH - this.width);
  }

  private clampCamera() {
    const max = this.maxCameraX();
    this.targetCameraX = Math.max(0, Math.min(max, this.targetCameraX));
    this.cameraX = Math.max(0, Math.min(max, this.cameraX));
  }

  public panBy(deltaX: number) {
    this.targetCameraX += deltaX;
    this.clampCamera();
  }

  public setCameraFraction(frac: number) {
    this.targetCameraX = frac * this.maxCameraX();
    this.clampCamera();
  }

  public getCameraBounds() {
    return {
      cameraX: this.cameraX,
      viewWidth: this.width,
      worldWidth: WORLD_WIDTH,
    };
  }

  public startLoop() {
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0, (now - this.lastTime) / 1000));
      this.lastTime = now;
      this.update(rawDt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public startDemo() {
    this.isDemo = true;
    this.paused = false;
    this.gameEnded = false;
    this.collapsingTeam = null;
    this.statueCollapseTimer = 0;
    this.pendingSummary = null;
    this.mode = 'campaign';
    this.controlledEntityId = null;
    this.entities = [];
    this.projectiles = [];
    this.fireZones = [];
    this.particles = [];
    this.playerStatueHp = 1800;
    this.playerStatueMaxHp = 1800;
    this.enemyStatueHp = 1800;
    this.enemyStatueMaxHp = 1800;
    this.playerBarrier = createBarrier('player', 900, 2);
    this.enemyBarrier = createBarrier('enemy', 900, 2);
    this.bossSpawnedInStage = false;
    this.stance = 'attack';
    this.demoSpawnTimer = 2.0;

    const center = WORLD_WIDTH / 2;
    this.spawnEntity('miner', 'player', PLAYER_STATUE_X + 60);
    this.spawnEntity('aegiswall', 'player', center - 165);
    this.spawnEntity('ironblade', 'player', center - 210);
    this.spawnEntity('sunherald', 'player', center - 300);
    this.spawnEntity('frostcaster', 'player', center - 360);
    this.spawnEntity('shadowblade', 'player', center - 430);
    this.spawnEntity('boulderbreaker', 'player', center - 510);

    this.spawnEntity('aegiswall', 'enemy', center + 165);
    this.spawnEntity('pikeguard', 'enemy', center + 220);
    this.spawnEntity('cinderbrew', 'enemy', center + 310);
    this.spawnEntity('swiftshot', 'enemy', center + 390);
    this.spawnEntity('thunderhoof', 'enemy', center + 470);

    this.targetCameraX = Math.max(0, (WORLD_WIDTH - this.width) / 2);
    this.cameraX = this.targetCameraX;
  }

  public startBattle(
    stageIdx: number,
    difficulty: Difficulty,
    mode: GameMode = 'campaign',
    unlockedSkills: SkillId[] = [],
    upgrades?: UpgradeState,
    clearedStages?: number[]
  ) {
    soundEngine.unlock();
    this.isDemo = false;
    this.paused = false;
    this.gameEnded = false;
    this.collapsingTeam = null;
    this.statueCollapseTimer = 0;
    this.pendingSummary = null;
    this.woodHitSoundTimer = 0;
    this.stoneHitSoundTimer = 0;
    this.mode = mode;
    this.difficulty = difficulty;
    this.controlledEntityId = null;
    this.touchMoveDir = 0;
    this.skillBonuses = computeSkillBonuses(unlockedSkills);
    if (upgrades) this.upgrades = upgrades;
    if (clearedStages) this.clearedStages = clearedStages;
    this.stageIndex = Math.max(0, Math.min(STAGES.length - 1, stageIdx));
    const stage = STAGES[this.stageIndex];
    this.bossSpawnedInStage = false;

    this.entities = [];
    this.projectiles = [];
    this.fireZones = [];
    this.particles = [];
    this.waveNumber = 1;
    this.waveSpawnIndex = 0;
    this.rallyGlobalTimer = 0;
    const isEarlyLevel = mode === 'campaign' && stage.id <= 2;
    this.waveTimer = mode === 'sandbox' ? 9999 : isEarlyLevel ? 8.5 : 6.0;

    const diff = DIFFICULTY_MODIFIERS[difficulty];
    const baseGold = mode === 'endless' ? 220 : stage.startingGold;
    const startGold = Math.round(baseGold * this.skillBonuses.goldStartMult);
    this.gold = mode === 'sandbox' ? 9999 : startGold;
    const baseEnemyGold = mode === 'endless' ? 200 : stage.enemyStartingGold;
    this.enemyGold = mode === 'sandbox' ? 9999 : Math.round(baseEnemyGold * diff.enemyGoldMult);
    this.goldEarned = 0;
    this.goldMined = 0;
    this.spellsCast = 0;
    this.arcaneDefeated = 0;
    this.enemyAiTimer = isEarlyLevel ? 8.5 : 5.5;
    this.enemyMinerCooldown = isEarlyLevel ? 18.0 : 8.0;
    this.elapsedSeconds = 0;
    this.unitsDeployed = 0;
    this.enemiesDefeated = 0;
    this.damageDealt = 0;
    this.stance = 'attack';
    this.speedMultiplier = 1;

    const baseStatue = mode === 'endless' ? 1600 : stage.statueHp;
    this.playerStatueMaxHp = baseStatue + (mode !== 'sandbox' ? this.skillBonuses.statueHpBonus : 0);
    this.playerStatueHp = this.playerStatueMaxHp;
    this.enemyStatueMaxHp = mode === 'sandbox' ? 2800 : mode === 'endless' ? 99999 : stage.statueHp;
    this.enemyStatueHp = this.enemyStatueMaxHp;
    this.playerStatueFlash = 0;
    this.enemyStatueFlash = 0;

    const pBarrierHp =
      mode === 'sandbox'
        ? 1400
        : getPlayerBarrierMaxHp(this.upgrades.barrierHpLevel) + this.skillBonuses.barrierHpBonus;
    const pArchers = mode === 'sandbox' ? 2 : this.upgrades.barrierArcherCount;
    this.playerBarrier = createBarrier('player', pBarrierHp, pArchers, false);
    if (mode === 'endless') {
      this.enemyBarrier = createBarrier('enemy', 1, 0, true);
    } else if (mode === 'sandbox') {
      this.enemyBarrier = createBarrier('enemy', 1400, 2, false);
    } else {
      this.enemyBarrier = createBarrier('enemy', stage.barrierHp, stage.enemyBarrierArchers, false);
    }

    this.cooldowns = emptyCooldowns();
    this.spellCooldowns = emptySpellCooldowns();

    if (mode === 'campaign') {
      this.spawnEntity('miner', 'player', PLAYER_STATUE_X + 75);
      this.spawnEntity('ironblade', 'player', PLAYER_STATUE_X + 125);
      const eMiners = Math.max(1, stage.enemyStartingMiners ?? 1);
      for (let m = 0; m < eMiners; m++) {
        this.spawnEntity('miner', 'enemy', ENEMY_STATUE_X - 75 - m * 24);
      }
      stage.enemyStartingUnits.forEach((uid, i) => {
        this.spawnEntity(uid, 'enemy', ENEMY_STATUE_X - 115 - i * 48);
      });
      this.targetCameraX = 0;
      this.cameraX = 0;
    } else if (mode === 'endless') {
      this.spawnEntity('miner', 'player', PLAYER_STATUE_X + 75);
      this.spawnEntity('ironblade', 'player', PLAYER_STATUE_X + 125);
      this.spawnEntity('swiftshot', 'player', PLAYER_STATUE_X + 95);
      this.spawnEntity('miner', 'enemy', ENEMY_STATUE_X - 75);
      this.spawnEntity('ironblade', 'enemy', ENEMY_STATUE_X - 120);
      this.spawnEntity('ironblade', 'enemy', ENEMY_STATUE_X - 170);
      this.targetCameraX = 0;
      this.cameraX = 0;
    } else {
      this.targetCameraX = Math.max(0, (WORLD_WIDTH - this.width) / 2);
      this.cameraX = this.targetCameraX;
    }

    this.emitHud();
  }

  public setPaused(paused: boolean) {
    this.paused = paused;
  }

  public setStance(stance: ArmyStance) {
    this.stance = stance;
    this.emitHud();
  }

  public setSpeed(mult: 1 | 2) {
    this.speedMultiplier = mult;
    this.emitHud();
  }

  public setShowRanges(show: boolean) {
    this.showRanges = show;
    this.emitHud();
  }

  public setSandboxSpawnTeam(team: Team) {
    this.sandboxSpawnTeam = team;
    this.emitHud();
  }

  public releaseControl() {
    this.controlledEntityId = null;
    this.touchMoveDir = 0;
    this.emitHud();
  }

  public setTouchMoveDir(dir: -1 | 0 | 1) {
    this.touchMoveDir = dir;
  }

  public trySelectUnitAt(clientX: number, clientY: number): boolean {
    if (this.isDemo || this.paused) return false;
    const rect = this.canvas.getBoundingClientRect();
    const worldX = clientX - rect.left + this.cameraX;
    const viewY = clientY - rect.top;
    const groundY = this.getGroundY();

    let picked: BattleEntity | null = null;
    let bestDist = this.width < 900 ? 54 : 42;
    for (const e of this.entities) {
      if (e.isDead || e.team !== 'player' || e.unitId === 'miner') continue;
      const stats = UNIT_STATS[e.unitId];
      const eY = groundY + e.yOffset - stats.height * 0.45;
      const d = Math.hypot(worldX - e.x, viewY - eY);
      if (d < bestDist) {
        bestDist = d;
        picked = e;
      }
    }

    if (picked) {
      this.controlledEntityId = picked.id;
      soundEngine.playRecruit();
      this.particles.push({
        x: picked.x,
        y: groundY + picked.yOffset - UNIT_STATS[picked.unitId].height - 20,
        vx: 0,
        vy: -26,
        radius: 0,
        life: 0,
        maxLife: 0.75,
        color: '#fde047',
        gravity: 0,
        kind: 'text',
        text: 'CONTROL',
      });
      this.emitHud();
      return true;
    }
    return false;
  }

  public triggerManualAttack() {
    if (this.controlledEntityId === null || this.paused || this.gameEnded) return;
    const unit = this.entities.find((e) => e.id === this.controlledEntityId && !e.isDead);
    if (!unit || unit.state === 'attack' || unit.attackTimer > 0) return;
    const stats = UNIT_STATS[unit.unitId];
    unit.state = 'attack';
    unit.attackTimer = stats.attackCooldown * 0.8; // snappier manual play!
    unit.attackAnimProgress = 0;
    unit.hasDealtAttackDamage = false;
  }

  public castSpell(spellId: SpellId): boolean {
    if (this.isDemo || this.paused || this.gameEnded) return false;
    if (this.mode !== 'sandbox' && this.spellCooldowns[spellId] > 0) return false;

    const twist = this.mode === 'campaign' ? (STAGES[this.stageIndex]?.twist ?? 'standard') : 'standard';
    const twistCdMult = twist === 'arcane_surge' ? 0.7 : 1;
    this.spellCooldowns[spellId] =
      SPELL_CONFIG[spellId].cooldown * this.skillBonuses.spellCooldownMult * twistCdMult;
    this.spellsCast += 1;
    const groundY = this.getGroundY();

    if (spellId === 'arrow_volley') {
      soundEngine.playBow();
      // Target densest enemy X cluster (fallback midfield)
      const enemies = this.entities.filter((e) => e.team === 'enemy' && !e.isDead);
      const targetCenter =
        enemies.length > 0
          ? enemies.reduce((sum, e) => sum + e.x, 0) / enemies.length
          : WORLD_WIDTH * 0.55;
      const arrowCount = 14 + this.skillBonuses.volleyBonusArrows;
      const arrowDmg = 34 * this.skillBonuses.spellDmgMult;
      for (let i = 0; i < arrowCount; i++) {
        const tx = targetCenter + (Math.random() - 0.5) * 260;
        const startX = tx - 240 - Math.random() * 60;
        const startY = groundY - 360 - Math.random() * 140;
        const ft = 0.55 + Math.random() * 0.35;
        const g = 620;
        this.projectiles.push({
          id: this.nextId++,
          kind: 'arrow',
          team: 'player',
          x: startX,
          y: startY,
          startX,
          startY,
          targetX: tx,
          targetY: groundY,
          vx: (tx - startX) / ft,
          vy: (groundY - startY - 0.5 * g * ft * ft) / ft,
          gravity: g,
          damage: arrowDmg,
          areaOfDamage: 14,
          bonusVsBuilding: 0.8,
          rotation: 0,
          rotationSpeed: 0,
          alive: true,
          trail: [],
        });
      }
    } else if (spellId === 'rally_horn') {
      soundEngine.playRallyHorn();
      this.rallyGlobalTimer = 6.0;
      for (const e of this.entities) {
        if (e.team === 'player' && !e.isDead) {
          e.rallyTimer = 6.0;
          this.particles.push({
            x: e.x,
            y: groundY + e.yOffset,
            vx: 0,
            vy: 0,
            radius: 32,
            life: 0,
            maxLife: 0.45,
            color: '#f97316',
            gravity: 0,
            kind: 'ring',
          });
        }
      }
    } else {
      // meteor_strike
      soundEngine.playMeteor();
      const enemies = this.entities.filter((e) => e.team === 'enemy' && !e.isDead);
      const targetX =
        enemies.length > 0
          ? enemies.sort((a, b) => a.x - b.x)[0].x + 25
          : WORLD_WIDTH * 0.58;
      const startX = targetX - 280;
      const startY = -60;
      const ft = 0.72;
      const g = 520;
      this.projectiles.push({
        id: this.nextId++,
        kind: 'meteor',
        team: 'player',
        x: startX,
        y: startY,
        startX,
        startY,
        targetX,
        targetY: groundY + 4,
        vx: (targetX - startX) / ft,
        vy: (groundY - startY - 0.5 * g * ft * ft) / ft,
        gravity: g,
        damage: 195 * this.skillBonuses.spellDmgMult,
        areaOfDamage: 140 * this.skillBonuses.aoeMult,
        bonusVsBuilding: 1.5,
        burnDps: 20 * this.skillBonuses.spellDmgMult,
        burnDuration: 4.5,
        rotation: 0,
        rotationSpeed: 7,
        alive: true,
        trail: [],
      });
    }

    this.emitHud();
    return true;
  }

  public clearSandboxUnits() {
    this.entities = [];
    this.projectiles = [];
    this.fireZones = [];
    this.particles = [];
    this.controlledEntityId = null;
    this.playerStatueHp = this.playerStatueMaxHp;
    this.enemyStatueHp = this.enemyStatueMaxHp;
    this.playerBarrier = createBarrier('player', 1400, 2, false);
    this.enemyBarrier = createBarrier('enemy', 1400, 2, false);
    this.emitHud();
  }

  public recruitUnit(unitId: UnitId): boolean {
    if (this.isDemo || this.paused || this.gameEnded) return false;
    const stats = UNIT_STATS[unitId];

    if (this.mode === 'sandbox') {
      const team = this.sandboxSpawnTeam;
      const center = this.cameraX + this.width * (team === 'player' ? 0.32 : 0.68);
      const clampedX = Math.max(PLAYER_STATUE_X + 75, Math.min(ENEMY_STATUE_X - 75, center + (Math.random() - 0.5) * 44));
      this.spawnEntity(unitId, team, clampedX);
      soundEngine.playRecruit();
      this.emitHud();
      return true;
    }

    if (this.mode === 'campaign' && !isUnitUnlocked(unitId, this.clearedStages, this.mode)) {
      return false;
    }
    if (this.gold < stats.price) return false;
    if (this.cooldowns[unitId] > 0) return false;
    if (this.getPlayerCapacityUsed() + stats.capacity > MAX_ARMY_CAPACITY) return false;

    this.gold -= stats.price;
    this.cooldowns[unitId] = stats.trainTime * this.skillBonuses.cooldownMult;
    this.unitsDeployed += 1;
    const spawnX = PLAYER_STATUE_X + 68 + Math.random() * 24;
    this.spawnEntity(unitId, 'player', spawnX);
    soundEngine.playRecruit();
    this.emitHud();
    return true;
  }

  private getPlayerCapacityUsed(): number {
    let used = 0;
    for (const e of this.entities) {
      if (e.team === 'player' && !e.isDead) {
        used += UNIT_STATS[e.unitId].capacity;
      }
    }
    return used;
  }

  private getEffectiveRange(entity: BattleEntity): number {
    const stats = UNIT_STATS[entity.unitId];
    const mult =
      entity.team === 'player' && !this.isDemo && stats.isRanged && !stats.isSupport
        ? this.skillBonuses.rangedRangeMult
        : 1;
    return stats.attackRange * mult;
  }

  private getEffectiveAoe(team: Team, unitId: UnitId): number {
    const stats = UNIT_STATS[unitId];
    const mult =
      team === 'player' && !this.isDemo && (stats.isSiege || stats.isCaster || stats.isSupport)
        ? this.skillBonuses.aoeMult
        : 1;
    return stats.areaOfDamage * mult;
  }

  private spawnEntity(unitId: UnitId, team: Team, x: number): BattleEntity {
    const stats = UNIT_STATS[unitId];
    const diff = DIFFICULTY_MODIFIERS[this.difficulty];
    let hpMult = team === 'enemy' && !this.isDemo && this.mode !== 'sandbox' ? diff.enemyHpMult : 1;
    if (team === 'enemy' && this.mode === 'endless') {
      hpMult *= 1 + (this.waveNumber - 1) * 0.08;
    }
    if (team === 'player' && !this.isDemo && !stats.isRanged && !stats.isSupport && !stats.isMiner) {
      hpMult *= this.skillBonuses.meleeHpMult;
    }
    if (team === 'player' && !this.isDemo && this.mode !== 'sandbox') {
      const unitLv = this.upgrades.unitLevels[unitId] ?? 1;
      hpMult *= getUnitLevelHpMult(unitLv);
    }
    const maxHp = Math.round(stats.hp * hpMult);

    const lanes = [-26, -10, 8, 26];
    const laneIdx = (this.spawnCounter - 1) % lanes.length;
    const yOffset = lanes[laneIdx] + (Math.random() - 0.5) * 6;
    const oreList = team === 'player' ? PLAYER_ORE_XS : ENEMY_ORE_XS;

    const entity: BattleEntity = {
      id: this.nextId++,
      unitId,
      team,
      x,
      yOffset,
      targetYOffset: yOffset,
      spawnOrder: this.spawnCounter++,
      hp: maxHp,
      maxHp,
      state: 'walk',
      facing: team === 'player' ? 1 : -1,
      attackTimer: 0,
      attackAnimProgress: 0,
      hasDealtAttackDamage: false,
      animPhase: Math.random() * 10,
      hitFlash: 0,
      knockbackVx: 0,
      chargeReady: Boolean(stats.isCavalry),
      slowTimer: 0,
      hasteTimer: 0,
      rallyTimer: this.rallyGlobalTimer > 0 && team === 'player' ? this.rallyGlobalTimer : 0,
      deathTimer: 0,
      kills: 0,
      rank: 0,
      carryingGold: 0,
      miningTargetX: stats.isMiner ? oreList[this.spawnCounter % oreList.length] : undefined,
      minerPhase: stats.isMiner ? 'to_ore' : undefined,
      mineTimer: 0,
      preferredGap: (Math.random() - 0.5) * 20,
      isDead: false,
    };
    this.entities.push(entity);
    this.spawnDust(x, this.getGroundY() + entity.yOffset, 4, '#d6c3a5');
    return entity;
  }

  private getGroundY() {
    // Give short landscape phones optimal vertical space between slim top HUD and compact command dock
    const ratio = this.height < 480 ? 0.56 : this.height < 600 ? 0.58 : GROUND_Y_RATIO;
    return Math.round(this.height * ratio);
  }

  private cameraGain(worldX: number): number {
    const viewCenter = this.cameraX + this.width * 0.5;
    const dist = Math.abs(worldX - viewCenter);
    const maxDist = Math.max(460, this.width * 0.92);
    if (dist >= maxDist) return 0;
    const linear = 1 - dist / maxDist;
    return Math.min(1, Math.max(0.18, linear * linear * 0.92 + 0.18));
  }

  private emitHud() {
    const stage = STAGES[this.stageIndex];
    const cooldownFractions = emptyCooldowns();
    for (const id of ALL_TRAINABLE_IDS) {
      const denom = Math.max(0.1, UNIT_STATS[id].trainTime * this.skillBonuses.cooldownMult);
      cooldownFractions[id] = Math.min(1, Math.max(0, this.cooldowns[id] / denom));
    }
    const twist = this.mode === 'campaign' ? (stage.twist ?? 'standard') : 'standard';
    const twistCdMult = twist === 'arcane_surge' ? 0.7 : 1;
    const spellFractions = emptySpellCooldowns();
    (['arrow_volley', 'rally_horn', 'meteor_strike'] as SpellId[]).forEach((sid) => {
      const denom = Math.max(0.1, SPELL_CONFIG[sid].cooldown * this.skillBonuses.spellCooldownMult * twistCdMult);
      spellFractions[sid] = Math.min(1, Math.max(0, this.spellCooldowns[sid] / denom));
    });

    const ctrl =
      this.controlledEntityId !== null
        ? this.entities.find((e) => e.id === this.controlledEntityId && !e.isDead) ?? null
        : null;
    if (this.controlledEntityId !== null && !ctrl) {
      this.controlledEntityId = null;
    }

    const bossUnitId = stage.bossUnitId ?? 'warlord';
    const boss = this.entities.find(
      (e) =>
        e.team === 'enemy' &&
        !e.isDead &&
        (e.unitId === 'warlord' || (this.mode === 'campaign' && stage.hasBoss && e.unitId === bossUnitId))
    );

    this.callbacks.onHudUpdate({
      gold: Math.floor(this.gold),
      enemyGold: Math.floor(this.enemyGold),
      playerStatueHp: Math.max(0, Math.ceil(this.playerStatueHp)),
      playerStatueMaxHp: this.playerStatueMaxHp,
      playerBarrierHp: Math.max(0, Math.ceil(this.playerBarrier.hp)),
      playerBarrierMaxHp: this.playerBarrier.maxHp,
      playerBarrierBreached: this.playerBarrier.breached,
      enemyStatueHp: Math.max(0, Math.ceil(this.enemyStatueHp)),
      enemyStatueMaxHp: this.enemyStatueMaxHp,
      enemyBarrierHp: Math.max(0, Math.ceil(this.enemyBarrier.hp)),
      enemyBarrierMaxHp: this.enemyBarrier.maxHp,
      enemyBarrierBreached: this.enemyBarrier.breached,
      elapsedSeconds: this.elapsedSeconds,
      playerUnitCount: this.entities.filter((e) => e.team === 'player' && !e.isDead && e.unitId !== 'miner').length,
      minerCount: this.entities.filter((e) => e.team === 'player' && !e.isDead && e.unitId === 'miner').length,
      enemyMinerCount: this.entities.filter((e) => e.team === 'enemy' && !e.isDead && e.unitId === 'miner').length,
      armyCapacity: this.getPlayerCapacityUsed(),
      maxArmyCapacity: MAX_ARMY_CAPACITY,
      enemyUnitCount: this.entities.filter((e) => e.team === 'enemy' && !e.isDead && e.unitId !== 'miner').length,
      stance: this.stance,
      cooldowns: cooldownFractions,
      spellCooldowns: spellFractions,
      controlledUnit: ctrl
        ? {
            id: ctrl.id,
            name: UNIT_STATS[ctrl.unitId].name,
            unitId: ctrl.unitId,
            hp: Math.ceil(ctrl.hp),
            maxHp: ctrl.maxHp,
            rank: ctrl.rank,
          }
        : null,
      rallyActive: this.rallyGlobalTimer > 0,
      bossHp: boss
        ? {
            name:
              this.mode === 'endless'
                ? `Wave ${this.waveNumber} Giant Warlord`
                : (stage.bossName ?? 'Giant Warlord'),
            hp: Math.ceil(boss.hp),
            maxHp: boss.maxHp,
          }
        : null,
      stageId: stage.id,
      chapterId: stage.chapterId,
      chapterLevel: stage.chapterLevel,
      stageName: this.mode === 'endless' ? 'Endless Survival' : stage.name,
      stageTwist: twist,
      difficulty: this.difficulty,
      waveNumber: this.waveNumber,
      speedMultiplier: this.speedMultiplier,
      showRanges: this.showRanges,
      sandboxSpawnTeam: this.sandboxSpawnTeam,
    });
  }

  private update(rawDt: number) {
    // Camera follows controlled unit automatically, or pans via keys when free
    const ctrl =
      this.controlledEntityId !== null
        ? this.entities.find((e) => e.id === this.controlledEntityId && !e.isDead) ?? null
        : null;

    if (ctrl && !this.paused && !this.isDemo) {
      this.targetCameraX = ctrl.x - this.width * 0.45;
    } else {
      const panSpeed = 620;
      if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA')) {
        this.targetCameraX -= panSpeed * rawDt;
      }
      if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD')) {
        this.targetCameraX += panSpeed * rawDt;
      }
    }
    this.clampCamera();
    this.cameraX += (this.targetCameraX - this.cameraX) * Math.min(1, rawDt * 12);

    if (this.paused || this.gameEnded) return;

    const dt = rawDt * (this.isDemo ? 1 : this.speedMultiplier);
    this.worldTime += dt;

    if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - rawDt);
    if (this.woodHitSoundTimer > 0) this.woodHitSoundTimer = Math.max(0, this.woodHitSoundTimer - rawDt);
    if (this.stoneHitSoundTimer > 0) this.stoneHitSoundTimer = Math.max(0, this.stoneHitSoundTimer - rawDt);
    if (this.playerStatueFlash > 0) this.playerStatueFlash = Math.max(0, this.playerStatueFlash - dt * 5);
    if (this.enemyStatueFlash > 0) this.enemyStatueFlash = Math.max(0, this.enemyStatueFlash - dt * 5);
    if (this.rallyGlobalTimer > 0) this.rallyGlobalTimer = Math.max(0, this.rallyGlobalTimer - dt);

    // Statue collapse cinematic sequence before Victory/Defeat modal appears
    if (this.collapsingTeam !== null) {
      this.statueCollapseTimer += rawDt;
      const focusX = this.collapsingTeam === 'player' ? PLAYER_STATUE_X : ENEMY_STATUE_X;
      this.targetCameraX = focusX - this.width * (this.collapsingTeam === 'player' ? 0.3 : 0.7);
      this.clampCamera();
      this.updateParticles(rawDt);
      if (this.statueCollapseTimer >= 1.45 && this.pendingSummary) {
        const finalSummary = this.pendingSummary;
        this.pendingSummary = null;
        this.gameEnded = true;
        soundEngine.playFanfare(finalSummary.winner === 'player');
        this.callbacks.onGameOver(finalSummary);
      }
      return;
    }

    if (this.isDemo) {
      this.updateDemoSpawner(dt);
    } else if (this.mode === 'campaign' || this.mode === 'endless') {
      this.elapsedSeconds += dt;
      // STRICT ECONOMY: No passive gold generation! Gold comes solely from miners & killing soldiers.

      if (this.skillBonuses.statueRegenPerSec > 0 && this.playerStatueHp < this.playerStatueMaxHp) {
        this.playerStatueHp = Math.min(
          this.playerStatueMaxHp,
          this.playerStatueHp + this.skillBonuses.statueRegenPerSec * dt
        );
      }
      for (const id of ALL_TRAINABLE_IDS) {
        if (this.cooldowns[id] > 0) {
          this.cooldowns[id] = Math.max(0, this.cooldowns[id] - dt);
        }
      }
      (['arrow_volley', 'rally_horn', 'meteor_strike'] as SpellId[]).forEach((sid) => {
        if (this.spellCooldowns[sid] > 0) {
          this.spellCooldowns[sid] = Math.max(0, this.spellCooldowns[sid] - dt);
        }
      });
      this.updateEnemyCommander(dt);
      this.updateEnemyWaves(dt);
    } else {
      this.elapsedSeconds += dt;
    }

    const groundY = this.getGroundY();
    this.updateBarrier(this.playerBarrier, dt, groundY);
    if (this.mode !== 'endless') {
      this.updateBarrier(this.enemyBarrier, dt, groundY);
    }

    this.updateEntities(dt);
    this.updateProjectiles(dt);
    this.updateFireZones(dt);
    this.updateParticles(dt);

    // Campaign stage boss trigger (Lv 10, 15, 20, 25, 30, 35, 40)
    if (!this.isDemo && this.mode === 'campaign' && !this.bossSpawnedInStage) {
      const stage = STAGES[this.stageIndex];
      if (
        stage.hasBoss &&
        (this.enemyBarrier.breached ||
          this.enemyStatueHp < this.enemyStatueMaxHp * 0.78 ||
          this.waveNumber >= 4)
      ) {
        this.bossSpawnedInStage = true;
        const bossId = stage.bossUnitId ?? 'warlord';
        this.spawnEntity(bossId, 'enemy', ENEMY_STATUE_X - 110);
        const escortId: UnitId = stage.chapterId >= 3 ? 'necromancer' : 'sunherald';
        this.spawnEntity(escortId, 'enemy', ENEMY_STATUE_X - 165);
        soundEngine.playRallyHorn();
        this.addShake(0.32, 7.5);
        this.particles.push({
          x: this.cameraX + this.width * 0.5,
          y: groundY - 135,
          vx: 0,
          vy: -20,
          radius: 0,
          life: 0,
          maxLife: 2.0,
          color: stage.chapterId >= 3 ? '#c084fc' : '#f87171',
          gravity: 0,
          kind: 'text',
          text: `${(stage.bossName ?? 'WARLORD').toUpperCase()}!`,
        });
      }
    }

    if (!this.isDemo && (this.mode === 'campaign' || this.mode === 'endless') && this.collapsingTeam === null) {
      const playerLost = this.playerStatueHp <= 0;
      const playerWon = this.mode === 'campaign' && this.enemyStatueHp <= 0;
      if (playerWon || playerLost) {
        const winner: Team = playerWon ? 'player' : 'enemy';
        const victimTeam: Team = playerLost ? 'player' : 'enemy';
        const stage = STAGES[this.stageIndex];
        const hpRatio = this.playerStatueHp / Math.max(1, this.playerStatueMaxHp);
        const barrierHeld = !this.playerBarrier.breached;
        const starsEarned: 0 | 1 | 2 | 3 =
          this.mode === 'campaign' && winner === 'player'
            ? barrierHeld && hpRatio >= 0.7
              ? 3
              : hpRatio >= 0.55 || barrierHeld
                ? 2
                : 1
            : 0;
        const bonusGoldReward = starsEarned * 100;
        const isFirstClear = winner === 'player' && !this.clearedStages.includes(stage.id);
        const unlockedUnitId =
          this.mode === 'campaign' && isFirstClear ? getUnitUnlockedByStage(stage.id) : null;

        this.collapsingTeam = victimTeam;
        this.statueCollapseTimer = 0.01;
        this.addShake(0.65, 12);
        soundEngine.playStatueCollapse();
        const collapseX = victimTeam === 'player' ? PLAYER_STATUE_X : ENEMY_STATUE_X;
        this.spawnDust(collapseX, groundY - 22, 26, '#c7bfb1');
        for (let i = 0; i < 18; i++) {
          this.particles.push({
            x: collapseX + (Math.random() - 0.5) * 44,
            y: groundY - 25 - Math.random() * 95,
            vx: (Math.random() - 0.5) * 260,
            vy: -90 - Math.random() * 190,
            radius: 4 + Math.random() * 5,
            life: 0,
            maxLife: 0.9 + Math.random() * 0.45,
            color: i % 3 === 0 ? '#94a3b8' : '#cbd5e1',
            gravity: 520,
            kind: 'debris',
          });
        }

        const diff = DIFFICULTY_MODIFIERS[this.difficulty];
        const bonusSkillPts = winner === 'player' && this.mode === 'campaign' ? diff.rewardBonusPts : 0;
        this.pendingSummary = {
          winner,
          mode: this.mode,
          difficulty: this.difficulty,
          stageId: stage.id,
          chapterId: stage.chapterId,
          stageName: this.mode === 'endless' ? 'Endless Survival' : stage.name,
          wavesReached: this.waveNumber,
          elapsedSeconds: this.elapsedSeconds,
          unitsDeployed: this.unitsDeployed,
          enemiesDefeated: this.enemiesDefeated,
          arcaneDefeated: this.arcaneDefeated,
          goldEarned: Math.floor(this.goldEarned),
          goldMined: Math.floor(this.goldMined),
          spellsCast: this.spellsCast,
          damageDealt: Math.floor(this.damageDealt),
          skillPointsEarned:
            winner === 'player'
              ? (stage.hasBoss ? 3 : 2) + bonusSkillPts
              : this.mode === 'endless' && this.waveNumber >= 4
                ? 1
                : 0,
          upgradePointsEarned: winner === 'player' && this.mode === 'campaign' ? (stage.hasBoss ? 2 : 1) : 0,
          starsEarned,
          barrierHeld,
          isFirstClear,
          bonusGoldReward,
          playerStatueHp: Math.max(0, Math.ceil(this.playerStatueHp)),
          playerStatueMaxHp: this.playerStatueMaxHp,
          unlockedUnitId,
        };
      }
    } else if (this.isDemo) {
      if (this.playerStatueHp < 350) this.playerStatueHp = this.playerStatueMaxHp;
      if (this.enemyStatueHp < 350) this.enemyStatueHp = this.enemyStatueMaxHp;
      if (this.playerBarrier.breached && this.playerBarrier.fallTimer > 5.5) {
        this.playerBarrier = createBarrier('player', 900, 2);
      }
      if (this.enemyBarrier.breached && this.enemyBarrier.fallTimer > 5.5) {
        this.enemyBarrier = createBarrier('enemy', 900, 2);
      }
    }

    this.hudSyncTimer += rawDt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      if (!this.isDemo) this.emitHud();
    }
  }

  private updateDemoSpawner(dt: number) {
    this.demoSpawnTimer -= dt;
    if (this.demoSpawnTimer > 0) return;
    this.demoSpawnTimer = 2.8;

    const pCount = this.entities.filter((e) => e.team === 'player' && !e.isDead && e.unitId !== 'miner').length;
    const eCount = this.entities.filter((e) => e.team === 'enemy' && !e.isDead).length;
    if (pCount < 9) {
      const pick = UNIT_ORDER[Math.floor(Math.random() * UNIT_ORDER.length)];
      this.spawnEntity(pick, 'player', PLAYER_STATUE_X + 180 + Math.random() * 80);
    }
    if (eCount < 9) {
      const epick = UNIT_ORDER[Math.floor(Math.random() * UNIT_ORDER.length)];
      this.spawnEntity(epick, 'enemy', ENEMY_STATUE_X - 180 - Math.random() * 80);
    }
  }

  private pickSmartCounterUnit(pool: UnitId[]): UnitId | null {
    const playerUnits = this.entities.filter((e) => e.team === 'player' && !e.isDead && e.unitId !== 'miner');
    let cavCount = 0;
    let rangedCount = 0;
    let tankCount = 0;
    let meleeCount = 0;
    for (const p of playerUnits) {
      const s = UNIT_STATS[p.unitId];
      if (s.isCavalry) cavCount += 1;
      if (s.isRanged || s.isCaster || s.isSupport) rangedCount += 1;
      if (p.unitId === 'aegiswall' || p.unitId === 'boulderbreaker' || p.unitId === 'iron_golem') tankCount += 1;
      if (!s.isRanged && !s.isSupport) meleeCount += 1;
    }

    const canUse = (id: UnitId) => pool.includes(id) && this.enemyGold >= UNIT_STATS[id].price;
    const enemyBarrierLow =
      this.mode !== 'endless' &&
      (this.enemyBarrier.breached || this.enemyBarrier.hp / Math.max(1, this.enemyBarrier.maxHp) < 0.45);

    // Defensive emergency response when enemy barrier is threatened or fallen
    if (enemyBarrierLow) {
      if (canUse('iron_golem')) return 'iron_golem';
      if (canUse('aegiswall')) return 'aegiswall';
      if (canUse('pikeguard')) return 'pikeguard';
    }
    // Counter cavalry charge
    if (cavCount >= 2 && canUse('pikeguard')) return 'pikeguard';
    // Counter backline archers/casters
    if (rangedCount >= 2) {
      if (canUse('storm_caller')) return 'storm_caller';
      if (canUse('shadowblade')) return 'shadowblade';
      if (canUse('arcanist')) return 'arcanist';
    }
    // Counter heavy tanks
    if (tankCount >= 2) {
      if (canUse('arcanist')) return 'arcanist';
      if (canUse('cinderbrew')) return 'cinderbrew';
      if (canUse('boulderbreaker')) return 'boulderbreaker';
    }
    // Counter melee clusters
    if (meleeCount >= 4) {
      if (canUse('storm_caller')) return 'storm_caller';
      if (canUse('cinderbrew')) return 'cinderbrew';
      if (canUse('frostcaster')) return 'frostcaster';
      if (canUse('necromancer')) return 'necromancer';
    }
    return null;
  }

  private getEnemyCapacityUsed(): number {
    let used = 0;
    for (const e of this.entities) {
      if (e.team === 'enemy' && !e.isDead) {
        used += UNIT_STATS[e.unitId].capacity;
      }
    }
    return used;
  }

  private updateEnemyCommander(dt: number) {
    if (this.mode === 'sandbox') return;
    this.enemyMinerCooldown = Math.max(0, this.enemyMinerCooldown - dt);
    this.enemyAiTimer -= dt;
    if (this.enemyAiTimer > 0) return;

    const stage = STAGES[this.stageIndex];
    const diff = DIFFICULTY_MODIFIERS[this.difficulty];
    const twist = this.mode === 'campaign' ? (stage.twist ?? 'standard') : 'standard';
    const twistCdMult = twist === 'ambush_rush' ? 0.85 : 1;
    const isEarlyLevel = this.mode === 'campaign' && stage.id <= 2;
    const baseAiInterval = isEarlyLevel ? 6.2 : 4.2;
    this.enemyAiTimer = Math.max(2.2, baseAiInterval * diff.waveSpeedMult * twistCdMult);

    const enemyCapUsed = this.getEnemyCapacityUsed();
    if (enemyCapUsed >= MAX_ARMY_CAPACITY) return;

    const enemyMiners = this.entities.filter((e) => e.team === 'enemy' && !e.isDead && e.unitId === 'miner').length;
    const playerThreatNear = this.entities.some(
      (e) => e.team === 'player' && !e.isDead && e.x > ENEMY_BARRIER_X - 180
    );
    const desiredMiners = isEarlyLevel
      ? 1
      : this.difficulty === 'nightmare' || this.difficulty === 'veteran'
        ? 3
        : 2;
    if (
      enemyMiners < desiredMiners &&
      this.enemyMinerCooldown <= 0 &&
      !playerThreatNear &&
      this.enemyGold >= UNIT_STATS.miner.price &&
      enemyCapUsed + UNIT_STATS.miner.capacity <= MAX_ARMY_CAPACITY
    ) {
      this.enemyGold -= UNIT_STATS.miner.price;
      this.enemyMinerCooldown = 10.0;
      this.spawnEntity('miner', 'enemy', ENEMY_STATUE_X - 75);
      return;
    }

    const endlessPool: UnitId[] =
      this.waveNumber >= 6
        ? [...UNIT_ORDER, 'arcanist', 'necromancer', 'iron_golem', 'storm_caller']
        : this.waveNumber >= 3
          ? [...UNIT_ORDER, 'arcanist', 'necromancer']
          : UNIT_ORDER;
    const pool = this.mode === 'endless' ? endlessPool : stage.enemyComposition;

    let chosen: UnitId | null = null;
    if (Math.random() < diff.smartAiChance) {
      chosen = this.pickSmartCounterUnit(pool);
    }
    if (!chosen) {
      const affordable = pool.filter(
        (uid) =>
          this.enemyGold >= UNIT_STATS[uid].price &&
          enemyCapUsed + UNIT_STATS[uid].capacity <= MAX_ARMY_CAPACITY
      );
      if (affordable.length > 0) {
        chosen = affordable[Math.floor(Math.random() * affordable.length)];
      }
    }

    if (
      chosen &&
      this.enemyGold >= UNIT_STATS[chosen].price &&
      enemyCapUsed + UNIT_STATS[chosen].capacity <= MAX_ARMY_CAPACITY
    ) {
      this.enemyGold -= UNIT_STATS[chosen].price;
      this.spawnEntity(chosen, 'enemy', ENEMY_STATUE_X - 78 - Math.random() * 24);
    }
  }

  private updateEnemyWaves(dt: number) {
    const stage = STAGES[this.stageIndex];
    const diff = DIFFICULTY_MODIFIERS[this.difficulty];
    const twist = this.mode === 'campaign' ? (stage.twist ?? 'standard') : 'standard';
    const twistWaveMult = twist === 'ambush_rush' ? 0.82 : 1;
    this.waveTimer -= dt;
    if (this.waveTimer > 0) return;

    this.waveNumber += 1;

    if (this.mode === 'endless') {
      this.waveTimer = Math.max(5.5, (9.2 - this.waveNumber * 0.18) * diff.waveSpeedMult);
      if (this.waveNumber % 5 === 0) {
        // Boss wave!
        this.spawnEntity('warlord', 'enemy', ENEMY_STATUE_X - 95);
        this.spawnEntity(this.waveNumber >= 10 ? 'necromancer' : 'sunherald', 'enemy', ENEMY_STATUE_X - 160);
        this.spawnEntity(this.waveNumber >= 10 ? 'storm_caller' : 'swiftshot', 'enemy', ENEMY_STATUE_X - 205);
        soundEngine.playRallyHorn();
        this.particles.push({
          x: this.cameraX + this.width * 0.5,
          y: this.getGroundY() - 120,
          vx: 0,
          vy: -20,
          radius: 0,
          life: 0,
          maxLife: 1.8,
          color: '#f87171',
          gravity: 0,
          kind: 'text',
          text: `BOSS WAVE ${this.waveNumber}!`,
        });
        return;
      }

      const pool: UnitId[] =
        this.waveNumber >= 5
          ? [...UNIT_ORDER, 'arcanist', 'necromancer', 'iron_golem', 'storm_caller']
          : this.waveNumber >= 3
            ? [...UNIT_ORDER, 'arcanist', 'necromancer']
            : UNIT_ORDER;
      const count = Math.min(5, 2 + Math.floor(this.waveNumber / 3));
      for (let i = 0; i < count; i++) {
        const uid =
          (Math.random() < diff.smartAiChance ? this.pickSmartCounterUnit(pool) : null) ??
          pool[(this.waveSpawnIndex + i * 3) % pool.length];
        this.spawnEntity(uid, 'enemy', ENEMY_STATUE_X - 75 - i * 42);
      }
      this.waveSpawnIndex += 1;
      return;
    }

    // Campaign mode: no free double-spawn waves — Enemy Commander strictly buys units from its own treasury & capacity.
    // This timer only advances wave pacing (e.g. boss arrival trigger).
    this.waveTimer = Math.max(6.5, (stage.enemyWaveInterval * diff.waveSpeedMult) * twistWaveMult);
  }

  private isBarrierBlockingForAttacker(attackerTeam: Team): boolean {
    if (attackerTeam === 'player') {
      return this.mode !== 'endless' && !this.enemyBarrier.breached;
    }
    return !this.playerBarrier.breached;
  }

  private getOpposingObjectiveX(attackerTeam: Team): { x: number; radius: number; isBarrier: boolean } {
    if (attackerTeam === 'player') {
      if (this.mode !== 'endless' && !this.enemyBarrier.breached) {
        return { x: this.enemyBarrier.x, radius: BARRIER_RADIUS, isBarrier: true };
      }
      return { x: ENEMY_STATUE_X, radius: STATUE_RADIUS, isBarrier: false };
    }
    if (!this.playerBarrier.breached) {
      return { x: this.playerBarrier.x, radius: BARRIER_RADIUS, isBarrier: true };
    }
    return { x: PLAYER_STATUE_X, radius: STATUE_RADIUS, isBarrier: false };
  }

  private updateBarrier(barrier: BarrierState, dt: number, groundY: number) {
    if (barrier.hitFlash > 0) {
      barrier.hitFlash = Math.max(0, barrier.hitFlash - dt * 5);
    }
    if (barrier.breached) {
      barrier.fallTimer += dt;
      barrier.gateOpen = 0;
      return;
    }

    // Open wooden gate doors smoothly whenever a friendly unit approaches/passes through the gate tunnel
    const friendlyNearGate = this.entities.some(
      (e) => !e.isDead && e.team === barrier.team && Math.abs(e.x - barrier.x) < 78
    );
    const gateTarget = friendlyNearGate ? 1 : 0;
    const gateSpeed = friendlyNearGate ? 4.8 : 3.4;
    barrier.gateOpen += (gateTarget - barrier.gateOpen) * Math.min(1, dt * gateSpeed);
    if (Math.abs(barrier.gateOpen - gateTarget) < 0.01) barrier.gateOpen = gateTarget;

    const offsets = getBarrierArcherOffsets(barrier.archerCount);
    const maxRange = 470;
    const baseCooldown = barrier.team === 'player' ? 1.55 : 1.75;
    const arrowDmg =
      barrier.team === 'player'
        ? 19 * (this.isDemo ? 1 : this.skillBonuses.wallArcherDmgMult)
        : 16 * DIFFICULTY_MODIFIERS[this.difficulty].enemyDmgMult;

    for (let i = 0; i < barrier.archerCount; i++) {
      if (barrier.archerCooldowns[i] > 0) {
        barrier.archerCooldowns[i] = Math.max(0, barrier.archerCooldowns[i] - dt);
      }
      if (barrier.archerAnimProgress[i] > 0) {
        barrier.archerAnimProgress[i] = Math.max(0, barrier.archerAnimProgress[i] - dt * 2.8);
      }
      if (barrier.archerCooldowns[i] > 0) continue;

      // Pick closest enemy within firing range of parapet
      let target: BattleEntity | null = null;
      let bestDist = maxRange;
      for (const e of this.entities) {
        if (e.team === barrier.team || e.isDead) continue;
        const d = Math.abs(e.x - barrier.x);
        if (d < bestDist) {
          bestDist = d;
          target = e;
        }
      }
      if (!target) continue;

      barrier.archerCooldowns[i] = baseCooldown + Math.random() * 0.25;
      barrier.archerAnimProgress[i] = 1;
      const off = offsets[i] ?? { x: 0, y: -112 };
      const startX = barrier.x + off.x + (barrier.team === 'player' ? 10 : -10);
      const startY = groundY + 10 + off.y - 26;
      const targetX = target.x;
      const targetY = groundY + target.yOffset - 26;
      const flightTime = Math.max(0.28, Math.min(0.82, Math.abs(targetX - startX) / 500));
      const gravity = 520;
      const vx = (targetX - startX) / flightTime;
      const vy = (targetY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;

      if (!this.isDemo) soundEngine.playBow();
      this.projectiles.push({
        id: this.nextId++,
        kind: 'arrow',
        team: barrier.team,
        x: startX,
        y: startY,
        startX,
        startY,
        targetX,
        targetY,
        vx,
        vy,
        gravity,
        damage: arrowDmg,
        areaOfDamage: 10,
        bonusVsBuilding: 0.7,
        rotation: 0,
        rotationSpeed: 0,
        alive: true,
        trail: [],
      });
    }
  }

  private clampEntityXForBarrier(entity: BattleEntity) {
    let minX = PLAYER_STATUE_X + 35;
    let maxX = ENEMY_STATUE_X - 35;
    if (entity.team === 'player' && this.mode !== 'endless' && !this.enemyBarrier.breached) {
      maxX = Math.min(maxX, this.enemyBarrier.x - BARRIER_RADIUS - 12);
    } else if (entity.team === 'enemy' && !this.playerBarrier.breached) {
      minX = Math.max(minX, this.playerBarrier.x + BARRIER_RADIUS + 12);
    }
    entity.x = Math.max(minX, Math.min(maxX, entity.x));
  }

  private findClosestEnemy(entity: BattleEntity): { target: BattleEntity | null; dist: number; statueDist: number } {
    let best: BattleEntity | null = null;
    let bestDist = Infinity;

    for (const other of this.entities) {
      if (other.team === entity.team || other.isDead) continue;
      const d = Math.abs(other.x - entity.x);
      if (d < bestDist) {
        bestDist = d;
        best = other;
      }
    }

    const obj = this.getOpposingObjectiveX(entity.team);
    const statueDist = Math.abs(obj.x - entity.x) - obj.radius;
    return { target: best, dist: bestDist, statueDist: Math.max(0, statueDist) };
  }

  private findMostWoundedAlly(healer: BattleEntity, range: number): BattleEntity | null {
    let best: BattleEntity | null = null;
    let lowestRatio = 0.99;
    for (const other of this.entities) {
      if (other.team !== healer.team || other.isDead || other.id === healer.id) continue;
      if (Math.abs(other.x - healer.x) > range + 60) continue;
      const ratio = other.hp / other.maxHp;
      if (ratio < lowestRatio) {
        lowestRatio = ratio;
        best = other;
      }
    }
    return best;
  }

  private updateMiner(e: BattleEntity, dt: number, slowFactor: number, groundY: number) {
    const stats = UNIT_STATS.miner;
    const isPlayer = e.team === 'player';
    const minerSpeedMult = isPlayer && !this.isDemo ? this.skillBonuses.minerSpeedMult : 1;
    const twist = this.mode === 'campaign' ? (STAGES[this.stageIndex]?.twist ?? 'standard') : 'standard';
    const veinYieldMult = twist === 'gold_rush' ? 1.5 : 1;
    const baseDepositX = isPlayer ? PLAYER_STATUE_X + 48 : ENEMY_STATUE_X - 48;
    const retreatX = isPlayer ? PLAYER_STATUE_X + 20 : ENEMY_STATUE_X - 20;

    if (isPlayer && !this.isDemo && this.stance === 'retreat') {
      if (e.x > retreatX + 8) {
        e.facing = -1;
        e.state = 'walk';
        e.x -= stats.speed * 1.15 * minerSpeedMult * slowFactor * dt;
      } else {
        e.facing = 1;
        e.state = 'idle';
      }
      return;
    }

    // Smart enemy miner retreat when player army threatens the enemy base
    if (!isPlayer && !this.isDemo) {
      const threatNear = this.entities.some(
        (p) => p.team === 'player' && !p.isDead && p.x > ENEMY_BARRIER_X - 180
      );
      if (threatNear && e.minerPhase !== 'to_base') {
        if (Math.abs(e.x - retreatX) > 10) {
          e.facing = 1;
          e.state = 'walk';
          e.x += stats.speed * 1.15 * slowFactor * dt;
        } else {
          e.facing = -1;
          e.state = 'idle';
        }
        return;
      }
    }

    const oreX = e.miningTargetX ?? (isPlayer ? PLAYER_ORE_XS[0] : ENEMY_ORE_XS[0]);

    if (e.minerPhase === 'to_ore') {
      if (Math.abs(e.x - oreX) > 22) {
        e.facing = oreX >= e.x ? 1 : -1;
        e.state = 'walk';
        e.x += e.facing * stats.speed * minerSpeedMult * slowFactor * dt;
      } else {
        e.minerPhase = 'mining';
        e.mineTimer = MINER_MINE_DURATION / minerSpeedMult;
        e.state = 'attack';
        e.attackAnimProgress = 0;
      }
    } else if (e.minerPhase === 'mining') {
      e.facing = isPlayer ? 1 : -1;
      e.state = 'attack';
      e.attackAnimProgress = (e.attackAnimProgress + dt * 1.05 * minerSpeedMult) % 1;
      e.mineTimer = (e.mineTimer ?? MINER_MINE_DURATION) - dt;
      if (Math.random() < 0.065) {
        this.particles.push({
          x: oreX + (Math.random() - 0.5) * 14,
          y: groundY - 12,
          vx: (Math.random() - 0.5) * 80,
          vy: -40 - Math.random() * 60,
          radius: 2,
          life: 0,
          maxLife: 0.25,
          color: '#fde047',
          gravity: 280,
          kind: 'spark',
        });
        if (!this.isDemo) soundEngine.playPickaxe(this.cameraGain(e.x));
      }
      if ((e.mineTimer ?? 0) <= 0) {
        const minerLv = isPlayer && !this.isDemo && this.mode !== 'sandbox' ? (this.upgrades.unitLevels.miner ?? 1) : 1;
        const skillBonus = isPlayer && !this.isDemo ? this.skillBonuses.minerGoldBonus : 0;
        e.carryingGold = Math.round((getMinerTripGold(minerLv) + skillBonus) * veinYieldMult);
        e.minerPhase = 'to_base';
      }
    } else {
      if (Math.abs(e.x - baseDepositX) > 16) {
        e.facing = baseDepositX >= e.x ? 1 : -1;
        e.state = 'walk';
        e.x += e.facing * stats.speed * 0.88 * minerSpeedMult * slowFactor * dt;
      } else {
        const minerLv = isPlayer && !this.isDemo && this.mode !== 'sandbox' ? (this.upgrades.unitLevels.miner ?? 1) : 1;
        const skillBonus = isPlayer && !this.isDemo ? this.skillBonuses.minerGoldBonus : 0;
        const deposit = e.carryingGold ?? Math.round((getMinerTripGold(minerLv) + skillBonus) * veinYieldMult);
        e.carryingGold = 0;
        e.minerPhase = 'to_ore';
        if (!this.isDemo) {
          if (isPlayer) {
            this.gold += deposit;
            this.goldEarned += deposit;
            this.goldMined += deposit;
            this.particles.push({
              x: baseDepositX,
              y: groundY - 58,
              vx: 0,
              vy: -32,
              radius: 0,
              life: 0,
              maxLife: 0.85,
              color: '#fde047',
              gravity: 0,
              kind: 'text',
              text: `+${deposit}g`,
            });
          } else {
            this.enemyGold += deposit;
          }
        }
      }
    }
  }

  private updateEntities(dt: number) {
    const groundY = this.getGroundY();

    for (const e of this.entities) {
      const stats = UNIT_STATS[e.unitId];
      e.animPhase += dt;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt * 5);
      if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
      if (e.hasteTimer > 0) e.hasteTimer = Math.max(0, e.hasteTimer - dt);
      if (e.rallyTimer > 0) e.rallyTimer = Math.max(0, e.rallyTimer - dt);

      if (e.isDead) {
        e.state = 'die';
        e.deathTimer += dt;
        if (Math.abs(e.knockbackVx) > 2) {
          e.x = Math.max(
            PLAYER_STATUE_X + 20,
            Math.min(ENEMY_STATUE_X - 20, e.x + e.knockbackVx * dt)
          );
          e.knockbackVx *= Math.pow(0.035, dt);
        } else {
          e.knockbackVx = 0;
        }
        continue;
      }

      const twist = this.mode === 'campaign' ? (STAGES[this.stageIndex]?.twist ?? 'standard') : 'standard';
      const winterFactor = twist === 'iron_winter' && e.rallyTimer <= 0 ? 0.85 : 1;
      const slowFactor = (e.slowTimer > 0 ? 0.65 : 1) * winterFactor;
      const playerSpeedBonus = e.team === 'player' && !this.isDemo && !stats.isMiner ? this.skillBonuses.moveSpeedMult : 1;
      const hasteFactor = (e.hasteTimer > 0 ? 1.15 : 1) * (e.rallyTimer > 0 ? 1.3 : 1) * playerSpeedBonus;

      if (Math.abs(e.knockbackVx) > 2) {
        e.x += e.knockbackVx * dt;
        e.knockbackVx *= Math.pow(0.06, dt);
      } else {
        e.knockbackVx = 0;
      }

      if (e.attackTimer > 0) {
        e.attackTimer = Math.max(0, e.attackTimer - dt * slowFactor * hasteFactor);
      }

      // Direct Player Control (Manual Possession!)
      if (e.id === this.controlledEntityId && !this.isDemo) {
        if (e.state === 'attack') {
          const animSpeed = (1 / Math.max(0.35, stats.attackCooldown * 0.65)) * hasteFactor;
          e.attackAnimProgress += dt * animSpeed;
          const hitMoment = stats.isSiege ? 0.5 : stats.isRanged ? 0.6 : 0.45;
          if (!e.hasDealtAttackDamage && e.attackAnimProgress >= hitMoment) {
            e.hasDealtAttackDamage = true;
            if (stats.isSupport) {
              this.executeHealPulse(e);
            } else {
              const { target, statueDist } = this.findClosestEnemy(e);
              this.executeAttack(e, target, statueDist <= this.getEffectiveRange(e) + 25, true);
            }
          }
          if (e.attackAnimProgress >= 1) {
            e.attackAnimProgress = 0;
            e.hasDealtAttackDamage = false;
            e.state = 'idle';
          }
          continue;
        }

        let move: number = this.touchMoveDir;
        if (this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA')) move -= 1;
        if (this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD')) move += 1;
        move = Math.max(-1, Math.min(1, move));
        if (move !== 0) {
          e.facing = move > 0 ? 1 : -1;
          e.state = e.chargeReady ? 'charge' : 'walk';
          e.x += move * stats.speed * 1.18 * slowFactor * hasteFactor * dt;
          this.clampEntityXForBarrier(e);
        } else {
          e.state = 'idle';
        }
        continue;
      }

      // Gold Miner AI
      if (stats.isMiner) {
        this.updateMiner(e, dt, slowFactor, groundY);
        continue;
      }

      if (e.team === 'player' && !this.isDemo && this.mode !== 'sandbox' && this.stance === 'retreat') {
        const rallyX = PLAYER_STATUE_X + (stats.isRanged ? 65 : 125) + e.preferredGap;
        if (e.x > rallyX + 12) {
          e.facing = -1;
          e.state = 'walk';
          e.x -= stats.speed * 1.15 * slowFactor * dt;
          e.attackAnimProgress = 0;
          continue;
        } else {
          e.facing = 1;
          e.state = 'idle';
          continue;
        }
      }

      if (stats.isSupport) {
        const wounded = this.findMostWoundedAlly(e, stats.attackRange);
        const allies = this.entities.filter((a) => a.team === e.team && !a.isDead && a.id !== e.id && a.unitId !== 'miner');
        const frontAlly = allies.sort((a, b) => (e.team === 'player' ? b.x - a.x : a.x - b.x))[0];

        if (e.state === 'attack') {
          e.attackAnimProgress += dt * 1.4;
          if (!e.hasDealtAttackDamage && e.attackAnimProgress >= 0.45) {
            e.hasDealtAttackDamage = true;
            this.executeHealPulse(e);
          }
          if (e.attackAnimProgress >= 1) {
            e.attackAnimProgress = 0;
            e.hasDealtAttackDamage = false;
            e.state = 'idle';
          }
          continue;
        }

        if ((wounded || allies.length > 0) && e.attackTimer <= 0) {
          const anyNearby = allies.some((a) => Math.abs(a.x - e.x) <= this.getEffectiveAoe(e.team, e.unitId) + 30);
          if (anyNearby) {
            e.state = 'attack';
            e.attackTimer = stats.attackCooldown;
            e.attackAnimProgress = 0;
            e.hasDealtAttackDamage = false;
            continue;
          }
        }

        const anchorX = frontAlly
          ? frontAlly.x - (e.team === 'player' ? 85 : -85)
          : e.team === 'player'
            ? PLAYER_STATUE_X + 180
            : ENEMY_STATUE_X - 180;
        const clampedAnchor = Math.max(PLAYER_STATUE_X + 75, Math.min(ENEMY_STATUE_X - 75, anchorX));
        if (Math.abs(clampedAnchor - e.x) > 18) {
          e.facing = clampedAnchor > e.x ? 1 : -1;
          e.state = 'walk';
          e.x += e.facing * stats.speed * slowFactor * dt;
        } else {
          e.facing = e.team === 'player' ? 1 : -1;
          e.state = 'idle';
        }
        continue;
      }

      const { target, dist, statueDist } = this.findClosestEnemy(e);
      const effectiveRange = this.getEffectiveRange(e) + e.preferredGap * 0.25;
      const inUnitRange = target !== null && dist <= effectiveRange;
      const inStatueRange = this.mode !== 'endless' ? statueDist <= effectiveRange : e.team === 'enemy' && statueDist <= effectiveRange;

      if (e.state === 'attack') {
        const animSpeed = (1 / Math.max(0.35, stats.attackCooldown * 0.72)) * slowFactor * hasteFactor;
        e.attackAnimProgress += dt * animSpeed;

        const hitMoment = stats.isSiege ? 0.5 : stats.isRanged ? 0.6 : 0.45;
        if (!e.hasDealtAttackDamage && e.attackAnimProgress >= hitMoment) {
          e.hasDealtAttackDamage = true;
          this.executeAttack(e, target, inStatueRange, false);
        }

        if (e.attackAnimProgress >= 1) {
          e.attackAnimProgress = 0;
          e.hasDealtAttackDamage = false;
          e.state = 'idle';
        }
        continue;
      }

      if (inUnitRange || inStatueRange) {
        if (target && inUnitRange) {
          e.facing = target.x >= e.x ? 1 : -1;
        } else {
          e.facing = e.team === 'player' ? 1 : -1;
        }
        if (e.attackTimer <= 0) {
          e.state = 'attack';
          e.attackTimer = stats.attackCooldown;
          e.attackAnimProgress = 0;
          e.hasDealtAttackDamage = false;
        } else {
          e.state = 'idle';
        }
        continue;
      }

      if (e.team === 'player' && !this.isDemo && this.mode !== 'sandbox' && this.stance === 'defend') {
        const guardX = PLAYER_STATUE_X + (stats.isRanged ? 210 : 350) + e.preferredGap;
        const enemyClose = target !== null && target.x < guardX + this.getEffectiveRange(e) + 140;
        if (!enemyClose) {
          if (Math.abs(e.x - guardX) > 16) {
            e.facing = e.x < guardX ? 1 : -1;
            e.state = 'walk';
            e.x += e.facing * stats.speed * slowFactor * dt;
          } else {
            e.facing = 1;
            e.state = 'idle';
          }
          continue;
        }
      }

      const moveDir: 1 | -1 = target ? (target.x >= e.x ? 1 : -1) : e.team === 'player' ? 1 : -1;
      e.facing = moveDir;
      const moveSpeed = (e.chargeReady ? stats.speed * 1.32 : stats.speed) * slowFactor * hasteFactor;
      e.state = e.chargeReady ? 'charge' : 'walk';
      e.x += moveDir * moveSpeed * dt;

      if (Math.random() < (e.chargeReady ? 0.35 : 0.08)) {
        this.spawnDust(e.x - moveDir * 12, groundY + e.yOffset, 1, '#c9b389');
      }

      this.clampEntityXForBarrier(e);
    }

    // Play per-unit walking / galloping / wheel-rolling / heavy stomping footsteps on stride phase ticks
    if (!this.isDemo) {
      for (const e of this.entities) {
        if (e.isDead || (e.state !== 'walk' && e.state !== 'charge')) continue;
        const rate =
          e.unitId === 'thunderhoof'
            ? e.state === 'charge'
              ? 4.6
              : 3.4
            : e.unitId === 'boulderbreaker'
              ? 2.2
              : e.unitId === 'iron_golem' || e.unitId === 'warlord'
                ? 1.75
                : e.unitId === 'shadowblade'
                  ? 3.8
                  : e.unitId === 'aegiswall'
                    ? 2.4
                    : 3.0;
        if (Math.floor((e.animPhase - dt) * rate) !== Math.floor(e.animPhase * rate)) {
          const g = this.cameraGain(e.x);
          if (g > 0.08) {
            soundEngine.playFootstep(e.unitId, e.state === 'charge', (e.carryingGold ?? 0) > 0, g);
          }
        }
      }
    }

    // 2.5D Depth-Lane Overtaking (NO horizontal pushing!)
    for (const e of this.entities) {
      if (e.isDead) continue;

      if (e.state === 'walk' || e.state === 'charge') {
        const mySpeed = e.chargeReady ? UNIT_STATS[e.unitId].speed * 1.32 : UNIT_STATS[e.unitId].speed;
        const myHalf = UNIT_STATS[e.unitId].width * 0.55;
        let blockingY: number | null = null;

        for (const other of this.entities) {
          if (other.id === e.id || other.isDead || other.team !== e.team) continue;

          const aheadDist = (other.x - e.x) * e.facing;
          const minXGap = myHalf + UNIT_STATS[other.unitId].width * 0.55 + 14;
          if (aheadDist <= -6 || aheadDist > minXGap) continue;

          const otherSpeed =
            other.state === 'walk' || other.state === 'charge'
              ? other.chargeReady
                ? UNIT_STATS[other.unitId].speed * 1.32
                : UNIT_STATS[other.unitId].speed
              : 0;

          const isNewerOrFaster = e.spawnOrder > other.spawnOrder || mySpeed > otherSpeed + 2;
          if (isNewerOrFaster && Math.abs(other.yOffset - e.yOffset) < 18) {
            blockingY = other.yOffset;
            break;
          }
        }

        if (blockingY !== null) {
          const steerDir = blockingY >= 2 ? -1 : 1;
          e.targetYOffset = Math.max(-32, Math.min(36, blockingY + steerDir * 24));
        }
      }

      // Funnel friendly units cleanly through their own barrier's open gate tunnel!
      const myBarrier = e.team === 'player' ? this.playerBarrier : this.enemyBarrier;
      const passingOwnGate =
        !myBarrier.breached &&
        Math.abs(e.x - myBarrier.x) < 74 &&
        (e.team === 'player' || this.mode !== 'endless');

      if (passingOwnGate) {
        e.targetYOffset = Math.max(-8, Math.min(8, e.targetYOffset * 0.25));
      } else {
        // Also gently center enemy melee attackers near an intact opposing barrier wall face
        const oppBarrier = e.team === 'player' ? this.enemyBarrier : this.playerBarrier;
        const besiegingBarrier =
          !oppBarrier.breached &&
          (e.team === 'enemy' || this.mode !== 'endless') &&
          Math.abs(e.x - oppBarrier.x) < 88;
        if (besiegingBarrier && !UNIT_STATS[e.unitId].isRanged) {
          e.targetYOffset = Math.max(-22, Math.min(22, e.targetYOffset));
        }
      }

      const dy = e.targetYOffset - e.yOffset;
      if (Math.abs(dy) > 0.25) {
        const steerSpeed = passingOwnGate ? 135 : 62;
        e.yOffset += Math.sign(dy) * Math.min(Math.abs(dy), steerSpeed * dt);
      }
      e.yOffset = Math.max(-34, Math.min(38, e.yOffset));
    }

    this.entities = this.entities.filter((e) => !(e.isDead && e.deathTimer > 2.25));
  }

  private executeHealPulse(healer: BattleEntity) {
    const stats = UNIT_STATS[healer.unitId];
    const radius = this.getEffectiveAoe(healer.team, healer.unitId);
    const healAmt = (stats.healPerPulse ?? 20) * (healer.team === 'player' && !this.isDemo ? this.skillBonuses.healMult : 1);
    const gy = this.getGroundY();

    soundEngine.playHealPulse();
    this.particles.push({
      x: healer.x,
      y: gy + healer.yOffset + 2,
      vx: 0,
      vy: 0,
      radius,
      life: 0,
      maxLife: 0.55,
      color: '#facc15',
      gravity: 0,
      kind: 'ring',
    });

    for (const ally of this.entities) {
      if (ally.team !== healer.team || ally.isDead) continue;
      if (Math.abs(ally.x - healer.x) <= radius) {
        ally.hasteTimer = 2.6;
        if (ally.hp < ally.maxHp) {
          ally.hp = Math.min(ally.maxHp, ally.hp + healAmt);
          this.particles.push({
            x: ally.x,
            y: gy + ally.yOffset - UNIT_STATS[ally.unitId].height - 8,
            vx: 0,
            vy: -32,
            radius: 0,
            life: 0,
            maxLife: 0.7,
            color: '#fef08a',
            gravity: 0,
            kind: 'text',
            text: `+${Math.round(healAmt)}`,
          });
        }
      }
    }
  }

  private executeAttack(attacker: BattleEntity, target: BattleEntity | null, hitStatue: boolean, isManual: boolean) {
    const stats = UNIT_STATS[attacker.unitId];
    const diff = DIFFICULTY_MODIFIERS[this.difficulty];
    let dmgMult =
      attacker.team === 'enemy' && !this.isDemo && this.mode !== 'sandbox'
        ? diff.enemyDmgMult
        : !this.isDemo && !stats.isRanged && !stats.isSupport
          ? this.skillBonuses.meleeDmgMult
          : !this.isDemo && (stats.isRanged || stats.isSiege || stats.isCaster)
            ? this.skillBonuses.rangedDmgMult
            : 1;
    if (attacker.team === 'player' && !this.isDemo && this.mode !== 'sandbox') {
      const unitLv = this.upgrades.unitLevels[attacker.unitId] ?? 1;
      dmgMult *= getUnitLevelDmgMult(unitLv);
    }
    // Rally Horn + Veterancy Rank + Manual Mastery bonuses!
    if (attacker.rallyTimer > 0) dmgMult *= 1.2;
    if (attacker.rank === 1) dmgMult *= 1.15;
    if (attacker.rank === 2) dmgMult *= 1.3;
    if (isManual) dmgMult *= 1.35;

    const baseDmg = stats.damagePerHit * dmgMult;
    const groundY = this.getGroundY() + attacker.yOffset;
    const aoe = this.getEffectiveAoe(attacker.team, attacker.unitId);

    if (stats.isRanged) {
      const obj = this.getOpposingObjectiveX(attacker.team);
      const range = this.getEffectiveRange(attacker);
      const targetX =
        target && Math.abs(target.x - attacker.x) <= range + 35
          ? target.x
          : attacker.team === 'player' && this.mode === 'endless'
            ? attacker.x + attacker.facing * range
            : obj.x - attacker.facing * (obj.radius * 0.65);

      const atkGain = this.cameraGain(attacker.x);
      if (attacker.unitId === 'swiftshot') {
        soundEngine.playBow(atkGain);
        const startX = attacker.x + attacker.facing * 14;
        const startY = groundY - 34;
        const flightTime = Math.max(0.32, Math.min(0.85, Math.abs(targetX - startX) / 470));
        const gravity = 520;
        const vx = (targetX - startX) / flightTime;
        const targetY = groundY - 24;
        const vy = (targetY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;

        this.projectiles.push({
          id: this.nextId++,
          kind: 'arrow',
          team: attacker.team,
          x: startX,
          y: startY,
          startX,
          startY,
          targetX,
          targetY,
          vx,
          vy,
          gravity,
          damage: baseDmg,
          areaOfDamage: aoe,
          bonusVsBuilding: 1,
          rotation: 0,
          rotationSpeed: 0,
          alive: true,
          trail: [],
        });
      } else if (attacker.unitId === 'frostcaster') {
        soundEngine.playIceCast(atkGain);
        const startX = attacker.x + attacker.facing * 12;
        const startY = groundY - 46;
        const flightTime = Math.max(0.35, Math.min(0.75, Math.abs(targetX - startX) / 420));
        const gravity = 180;
        const vx = (targetX - startX) / flightTime;
        const targetY = groundY - 12;
        const vy = (targetY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;
        this.projectiles.push({
          id: this.nextId++,
          kind: 'frostbolt',
          team: attacker.team,
          x: startX,
          y: startY,
          startX,
          startY,
          targetX,
          targetY,
          vx,
          vy,
          gravity,
          damage: baseDmg,
          areaOfDamage: aoe,
          bonusVsBuilding: 0.8,
          slowDuration:
            (stats.slowDuration ?? 2.5) +
            (attacker.team === 'player' && !this.isDemo ? this.skillBonuses.slowDurationBonus : 0),
          rotation: 0,
          rotationSpeed: attacker.facing * 8,
          alive: true,
          trail: [],
        });
      } else if (attacker.unitId === 'cinderbrew') {
        soundEngine.playFireBomb(atkGain);
        const startX = attacker.x + attacker.facing * 10;
        const startY = groundY - 38;
        const flightTime = Math.max(0.48, Math.min(0.85, Math.abs(targetX - startX) / 340));
        const gravity = 460;
        const vx = (targetX - startX) / flightTime;
        const targetY = groundY - 2;
        const vy = (targetY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;
        this.projectiles.push({
          id: this.nextId++,
          kind: 'fireflask',
          team: attacker.team,
          x: startX,
          y: startY,
          startX,
          startY,
          targetX,
          targetY,
          vx,
          vy,
          gravity,
          damage: baseDmg,
          areaOfDamage: aoe,
          bonusVsBuilding: 1.25,
          burnDps: stats.burnDps ?? 14,
          burnDuration: stats.burnDuration ?? 3.2,
          rotation: 0,
          rotationSpeed: attacker.facing * 10,
          alive: true,
          trail: [],
        });
      } else if (attacker.unitId === 'arcanist') {
        soundEngine.playArcaneOrb(atkGain);
        const startX = attacker.x + attacker.facing * 12;
        const startY = groundY - 46;
        const flightTime = Math.max(0.32, Math.min(0.72, Math.abs(targetX - startX) / 410));
        const gravity = 120;
        const vx = (targetX - startX) / flightTime;
        const targetY = groundY - 18;
        const vy = (targetY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;
        this.projectiles.push({
          id: this.nextId++,
          kind: 'arcane_orb',
          team: attacker.team,
          x: startX,
          y: startY,
          startX,
          startY,
          targetX,
          targetY,
          vx,
          vy,
          gravity,
          damage: baseDmg,
          areaOfDamage: aoe,
          bonusVsBuilding: 1.0,
          rotation: 0,
          rotationSpeed: attacker.facing * 10,
          alive: true,
          trail: [],
        });
      } else if (attacker.unitId === 'necromancer') {
        soundEngine.playCurseBolt(atkGain);
        const startX = attacker.x + attacker.facing * 12;
        const startY = groundY - 44;
        const flightTime = Math.max(0.35, Math.min(0.78, Math.abs(targetX - startX) / 390));
        const gravity = 90;
        const vx = (targetX - startX) / flightTime;
        const targetY = groundY - 16;
        const vy = (targetY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;
        this.projectiles.push({
          id: this.nextId++,
          kind: 'curse_bolt',
          team: attacker.team,
          x: startX,
          y: startY,
          startX,
          startY,
          targetX,
          targetY,
          vx,
          vy,
          gravity,
          damage: baseDmg,
          areaOfDamage: aoe,
          bonusVsBuilding: 0.7,
          rotation: 0,
          rotationSpeed: attacker.facing * 8,
          alive: true,
          trail: [],
        });
      } else if (attacker.unitId === 'storm_caller') {
        soundEngine.playLightningStrike(atkGain);
        this.addShake(0.22, 6.2);
        this.particles.push({
          x: targetX,
          y: groundY + 2,
          vx: 0,
          vy: 0,
          radius: aoe,
          life: 0,
          maxLife: 0.38,
          color: '#38bdf8',
          gravity: 0,
          kind: 'lightning',
        });
        this.particles.push({
          x: targetX,
          y: groundY + 2,
          vx: 0,
          vy: 0,
          radius: aoe,
          life: 0,
          maxLife: 0.42,
          color: '#7dd3fc',
          gravity: 0,
          kind: 'ring',
        });
        for (let i = 0; i < 8; i++) {
          this.particles.push({
            x: targetX + (Math.random() - 0.5) * 28,
            y: groundY - 14 - Math.random() * 26,
            vx: (Math.random() - 0.5) * 180,
            vy: -70 - Math.random() * 140,
            radius: 2.5,
            life: 0,
            maxLife: 0.32,
            color: i % 2 === 0 ? '#e0f2fe' : '#38bdf8',
            gravity: 260,
            kind: 'spark',
          });
        }
        for (const victim of this.entities) {
          if (victim.team === attacker.team || victim.isDead) continue;
          if (Math.abs(victim.x - targetX) <= aoe) {
            const retreatDir = victim.team === 'enemy' ? 1 : -1;
            this.applyDamage(victim, baseDmg, retreatDir * 85, attacker.team, 'ZAP', '#7dd3fc', attacker);
          }
        }
      } else {
        soundEngine.playCatapultFire(atkGain);
        const startX = attacker.x + attacker.facing * 8;
        const startY = groundY - 52;
        const flightTime = Math.max(0.75, Math.min(1.25, Math.abs(targetX - startX) / 360));
        const gravity = 460;
        const vx = (targetX - startX) / flightTime;
        const targetY = groundY - 6;
        const vy = (targetY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;

        this.projectiles.push({
          id: this.nextId++,
          kind: 'boulder',
          team: attacker.team,
          x: startX,
          y: startY,
          startX,
          startY,
          targetX,
          targetY,
          vx,
          vy,
          gravity,
          damage: baseDmg,
          areaOfDamage: aoe,
          bonusVsBuilding: stats.bonusVsBuilding ?? 1.55,
          rotation: 0,
          rotationSpeed: attacker.facing * 5.8,
          alive: true,
          trail: [],
        });
      }
      return;
    }

    // Melee strikes
    let isChargeHit = false;
    let totalDamage = baseDmg;
    const specialBonus = attacker.team === 'player' && !this.isDemo ? this.skillBonuses.specialMultBonus : 0;

    const meleeGain = this.cameraGain(attacker.x);
    if (attacker.chargeReady && stats.chargeMultiplier) {
      isChargeHit = true;
      attacker.chargeReady = false;
      totalDamage *= stats.chargeMultiplier + specialBonus;
      soundEngine.playCharge(meleeGain);
      this.addShake(0.14, 4.5);
    } else if (attacker.unitId === 'warlord') {
      soundEngine.playWarlordSlam(meleeGain);
      this.addShake(0.24, 6.8);
      this.particles.push({
        x: attacker.x + attacker.facing * 60,
        y: groundY + 2,
        vx: 0,
        vy: 0,
        radius: 74,
        life: 0,
        maxLife: 0.4,
        color: '#ef4444',
        gravity: 0,
        kind: 'ring',
      });
    } else if (attacker.unitId === 'iron_golem') {
      soundEngine.playIronGolemSlam(meleeGain);
      this.addShake(0.22, 6.2);
      this.particles.push({
        x: attacker.x + attacker.facing * 48,
        y: groundY + 2,
        vx: 0,
        vy: 0,
        radius: 60,
        life: 0,
        maxLife: 0.42,
        color: '#a855f7',
        gravity: 0,
        kind: 'ring',
      });
    } else {
      soundEngine.playUnitAttack(attacker.unitId, meleeGain);
    }

    const impactX =
      target && Math.abs(target.x - attacker.x) <= stats.attackRange + 28
        ? target.x
        : attacker.x + attacker.facing * stats.attackRange;

    let hitSomething = false;
    for (const enemy of this.entities) {
      if (enemy.team === attacker.team || enemy.isDead) continue;
      if (Math.abs(enemy.x - impactX) <= aoe + UNIT_STATS[enemy.unitId].width * 0.5) {
        let dmg = totalDamage;
        let popupLabel: string | undefined;
        let popupColor = '#fef08a';

        const eStats = UNIT_STATS[enemy.unitId];
        if (stats.bonusVsCavalry && eStats.isCavalry) {
          dmg *= stats.bonusVsCavalry + specialBonus;
          popupLabel = `COUNTER ${Math.round(dmg)}`;
          popupColor = '#f87171';
        } else if (stats.bonusVsRanged && (eStats.isRanged || eStats.isSiege || eStats.isSupport)) {
          dmg *= stats.bonusVsRanged + specialBonus;
          popupLabel = `CRIT ${Math.round(dmg)}`;
          popupColor = '#e879f9';
        } else if (isChargeHit) {
          if (enemy.unitId === 'pikeguard') {
            dmg *= 0.65;
            popupLabel = `BRACED ${Math.round(dmg)}`;
            popupColor = '#fbbf24';
          } else {
            popupLabel = `CHARGE ${Math.round(dmg)}`;
            popupColor = '#fde047';
          }
        } else if (isManual) {
          popupLabel = `${Math.round(dmg)}!`;
          popupColor = '#fde047';
        }

        if (attacker.team === 'player' && !this.isDemo && (enemy.unitId === 'warlord' || enemy.unitId === 'iron_golem')) {
          dmg *= this.skillBonuses.titanSiegeMult;
        }
        const kbResist =
          enemy.unitId === 'warlord'
            ? 0.08
            : enemy.unitId === 'iron_golem'
              ? 0.12
              : enemy.unitId === 'boulderbreaker'
                ? 0.2
                : enemy.unitId === 'aegiswall'
                  ? 0.25
                  : enemy.unitId === 'pikeguard'
                    ? 0.35
                    : 1;
        this.applyDamage(enemy, dmg, attacker.facing * stats.knockback * kbResist, attacker.team, popupLabel, popupColor, attacker);
        hitSomething = true;

        if ((attacker.unitId === 'ironblade' || attacker.unitId === 'shadowblade' || attacker.unitId === 'aegiswall') && !isChargeHit) {
          break;
        }
      }
    }

    if (hitStatue && (!hitSomething || aoe > 25)) {
      const victimTeam: Team = attacker.team === 'player' ? 'enemy' : 'player';
      const siegeDmg = totalDamage * (stats.bonusVsBuilding ?? 1);
      if (this.isBarrierBlockingForAttacker(attacker.team)) {
        this.applyBarrierDamage(victimTeam, siegeDmg, attacker.team);
      } else {
        this.applyStatueDamage(victimTeam, siegeDmg, attacker.team);
      }
    }
  }

  private updateProjectiles(dt: number) {
    const groundY = this.getGroundY();

    for (const p of this.projectiles) {
      if (!p.alive) continue;
      p.trail.push({ x: p.x, y: p.y });
      if (p.trail.length > (p.kind === 'boulder' || p.kind === 'meteor' ? 10 : 6)) {
        p.trail.shift();
      }

      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.rotationSpeed * dt;

      if (p.kind === 'arrow') {
        let hit = false;
        for (const e of this.entities) {
          if (e.team === p.team || e.isDead) continue;
          const eStats = UNIT_STATS[e.unitId];
          const eGround = groundY + e.yOffset;
          if (
            Math.abs(p.x - e.x) <= eStats.width * 0.65 &&
            p.y >= eGround - eStats.height &&
            p.y <= eGround + 6
          ) {
            let dmg = p.damage;
            let label: string | undefined;
            if (eStats.arrowBlockPct) {
              dmg *= 1 - eStats.arrowBlockPct;
              label = `BLOCK`;
              soundEngine.playBlock(this.cameraGain(e.x));
            }
            this.applyDamage(e, dmg, Math.sign(p.vx) * 20, p.team, label, '#cbd5e1');
            hit = true;
            break;
          }
        }
        if (!hit && this.isBarrierBlockingForAttacker(p.team)) {
          const barrier = p.team === 'player' ? this.enemyBarrier : this.playerBarrier;
          if (Math.abs(p.x - barrier.x) <= BARRIER_RADIUS + 6 && p.y >= groundY - 125) {
            this.applyBarrierDamage(barrier.team, p.damage, p.team);
            hit = true;
          }
        }
        if (!hit && (p.team === 'enemy' || this.mode !== 'endless') && !this.isBarrierBlockingForAttacker(p.team)) {
          const oppStatueX = p.team === 'player' ? ENEMY_STATUE_X : PLAYER_STATUE_X;
          if (Math.abs(p.x - oppStatueX) <= STATUE_RADIUS && p.y >= groundY - 140) {
            this.applyStatueDamage(p.team === 'player' ? 'enemy' : 'player', p.damage, p.team);
            hit = true;
          }
        }
        if (hit || p.y >= groundY + 14) {
          p.alive = false;
          if (!hit) this.spawnDust(p.x, groundY + 4, 3, '#c9b389');
        }
      } else if (p.kind === 'frostbolt') {
        if (p.y >= groundY + 4) {
          p.alive = false;
          this.particles.push({
            x: p.x,
            y: groundY + 2,
            vx: 0,
            vy: 0,
            radius: p.areaOfDamage,
            life: 0,
            maxLife: 0.48,
            color: '#67e8f9',
            gravity: 0,
            kind: 'ring',
          });
          this.spawnDust(p.x, groundY - 4, 10, '#a5f3fc');
          for (const e of this.entities) {
            if (e.team === p.team || e.isDead) continue;
            if (Math.abs(e.x - p.x) <= p.areaOfDamage) {
              e.slowTimer = Math.max(e.slowTimer, p.slowDuration ?? 2.5);
              this.applyDamage(e, p.damage, 0, p.team, 'CHILL', '#67e8f9');
            }
          }
        }
      } else if (p.kind === 'fireflask') {
        if (p.y >= groundY + 2) {
          p.alive = false;
          soundEngine.playFireBomb(this.cameraGain(p.x));
          this.addShake(0.14, 3.2);
          this.particles.push({
            x: p.x,
            y: groundY + 2,
            vx: 0,
            vy: 0,
            radius: p.areaOfDamage,
            life: 0,
            maxLife: 0.4,
            color: '#f97316',
            gravity: 0,
            kind: 'ring',
          });
          this.spawnDust(p.x, groundY + 2, 12, '#fb923c');
          for (const e of this.entities) {
            if (e.team === p.team || e.isDead) continue;
            if (Math.abs(e.x - p.x) <= p.areaOfDamage) {
              const retreatDir = e.team === 'enemy' ? 1 : -1;
              this.applyDamage(e, p.damage, retreatDir * 45, p.team);
            }
          }
          this.fireZones.push({
            x: p.x,
            yOffset: 4,
            radius: p.areaOfDamage,
            team: p.team,
            dps: p.burnDps ?? 14,
            life: p.burnDuration ?? 3.2,
            maxLife: p.burnDuration ?? 3.2,
            tickTimer: 0.35,
          });
        }
      } else if (p.kind === 'meteor') {
        if (p.y >= groundY + 2) {
          p.alive = false;
          soundEngine.playMeteor();
          this.addShake(0.45, 11);
          this.particles.push({
            x: p.x,
            y: groundY + 4,
            vx: 0,
            vy: 0,
            radius: p.areaOfDamage,
            life: 0,
            maxLife: 0.65,
            color: '#f97316',
            gravity: 0,
            kind: 'ring',
          });
          this.spawnDust(p.x, groundY + 2, 24, '#f97316');
          for (const e of this.entities) {
            if (e.team === p.team || e.isDead) continue;
            const d = Math.abs(e.x - p.x);
            if (d <= p.areaOfDamage) {
              const retreatDir = e.team === 'enemy' ? 1 : -1;
              this.applyDamage(e, p.damage, retreatDir * 210, p.team, `METEOR ${Math.round(p.damage)}`, '#fde047');
            }
          }
          this.fireZones.push({
            x: p.x,
            yOffset: 4,
            radius: p.areaOfDamage * 0.85,
            team: p.team,
            dps: p.burnDps ?? 20,
            life: p.burnDuration ?? 4.5,
            maxLife: p.burnDuration ?? 4.5,
            tickTimer: 0.3,
          });
        }
      } else if (p.kind === 'arcane_orb') {
        if (p.y >= groundY + 4 || Math.abs(p.x - p.targetX) < 16) {
          p.alive = false;
          this.particles.push({
            x: p.x,
            y: groundY + 2,
            vx: 0,
            vy: 0,
            radius: p.areaOfDamage,
            life: 0,
            maxLife: 0.44,
            color: '#c084fc',
            gravity: 0,
            kind: 'ring',
          });
          this.spawnDust(p.x, groundY - 6, 8, '#d8b4fe');
          for (const e of this.entities) {
            if (e.team === p.team || e.isDead) continue;
            if (Math.abs(e.x - p.x) <= p.areaOfDamage) {
              const retreatDir = e.team === 'enemy' ? 1 : -1;
              this.applyDamage(e, p.damage, retreatDir * 42, p.team, 'ARCANE', '#d8b4fe');
            }
          }
        }
      } else if (p.kind === 'curse_bolt') {
        if (p.y >= groundY + 4 || Math.abs(p.x - p.targetX) < 18) {
          p.alive = false;
          this.particles.push({
            x: p.x,
            y: groundY + 2,
            vx: 0,
            vy: 0,
            radius: p.areaOfDamage,
            life: 0,
            maxLife: 0.46,
            color: '#34d399',
            gravity: 0,
            kind: 'ring',
          });
          for (const e of this.entities) {
            if (e.team === p.team || e.isDead) continue;
            if (Math.abs(e.x - p.x) <= p.areaOfDamage) {
              this.applyDamage(e, p.damage, 0, p.team, 'CURSE', '#6ee7b7');
            }
          }
          // Life siphon heals nearby wounded allies of the caster!
          let healedCount = 0;
          for (const ally of this.entities) {
            if (ally.team !== p.team || ally.isDead || ally.hp >= ally.maxHp) continue;
            if (Math.abs(ally.x - p.startX) <= 220 && healedCount < 2) {
              ally.hp = Math.min(ally.maxHp, ally.hp + 18);
              healedCount += 1;
              this.particles.push({
                x: ally.x,
                y: groundY + ally.yOffset - 50,
                vx: 0,
                vy: -28,
                radius: 0,
                life: 0,
                maxLife: 0.6,
                color: '#34d399',
                gravity: 0,
                kind: 'text',
                text: '+18',
              });
            }
          }
        }
      } else {
        if (p.y >= groundY + 2) {
          p.alive = false;
          this.handleBoulderImpact(p, groundY);
        }
      }
    }

    this.projectiles = this.projectiles.filter((p) => p.alive);
  }

  private updateFireZones(dt: number) {
    for (const z of this.fireZones) {
      z.life -= dt;
      z.tickTimer -= dt;
      if (z.tickTimer <= 0) {
        z.tickTimer = 0.45;
        for (const e of this.entities) {
          if (e.team === z.team || e.isDead) continue;
          if (Math.abs(e.x - z.x) <= z.radius) {
            this.applyDamage(e, z.dps * 0.45, 0, z.team);
          }
        }
      }
    }
    this.fireZones = this.fireZones.filter((z) => z.life > 0);
  }

  private handleBoulderImpact(p: Projectile, groundY: number) {
    soundEngine.playBoulderImpact(this.cameraGain(p.x));
    this.addShake(0.36, 9.2);

    this.particles.push({
      x: p.x,
      y: groundY + 4,
      vx: 0,
      vy: 0,
      radius: p.areaOfDamage,
      life: 0,
      maxLife: 0.45,
      color: p.team === 'player' ? '#f59e0b' : '#ef4444',
      gravity: 0,
      kind: 'ring',
    });

    this.spawnDust(p.x, groundY + 2, 16, '#8d7b5e');
    for (let i = 0; i < 10; i++) {
      this.particles.push({
        x: p.x + (Math.random() - 0.5) * 24,
        y: groundY - 2,
        vx: (Math.random() - 0.5) * 220,
        vy: -120 - Math.random() * 190,
        radius: 3 + Math.random() * 4,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.25,
        color: '#57534e',
        gravity: 540,
        kind: 'debris',
      });
    }

    for (const e of this.entities) {
      if (e.team === p.team || e.isDead) continue;
      const d = Math.abs(e.x - p.x);
      if (d <= p.areaOfDamage) {
        const falloff = 1 - (d / p.areaOfDamage) * 0.35;
        const dmg = p.damage * falloff;
        // Always knock victims back toward their own base, never forward toward the attacker's base
        const retreatDir = e.team === 'enemy' ? 1 : -1;
        this.applyDamage(e, dmg, retreatDir * 175 * falloff, p.team, `${Math.round(dmg)}`, '#fb923c');
      }
    }

    const obj = this.getOpposingObjectiveX(p.team);
    if (obj.isBarrier) {
      if (Math.abs(p.x - obj.x) <= p.areaOfDamage + BARRIER_RADIUS) {
        const rawSiege = p.damage * p.bonusVsBuilding;
        this.applyBarrierDamage(
          p.team === 'player' ? 'enemy' : 'player',
          rawSiege,
          p.team,
          `SIEGE ${Math.round(rawSiege * 0.72)}`
        );
      }
    } else if (this.mode !== 'endless' || p.team === 'enemy') {
      if (Math.abs(p.x - obj.x) <= p.areaOfDamage + STATUE_RADIUS) {
        const rawSiege = p.damage * p.bonusVsBuilding;
        this.applyStatueDamage(
          p.team === 'player' ? 'enemy' : 'player',
          rawSiege,
          p.team,
          `SIEGE ${Math.round(rawSiege * TOWER_DAMAGE_MULT)}`
        );
      }
    }
  }

  private applyDamage(
    target: BattleEntity,
    dmg: number,
    knockbackVx: number,
    attackerTeam: Team,
    label?: string,
    labelColor = '#fef08a',
    attackerEntity?: BattleEntity
  ) {
    target.hp -= dmg;
    target.hitFlash = 1;
    target.knockbackVx += knockbackVx;

    if (attackerTeam === 'player') {
      this.damageDealt += dmg;
    }

    const groundY = this.getGroundY() + target.yOffset;
    for (let i = 0; i < 4; i++) {
      this.particles.push({
        x: target.x + (Math.random() - 0.5) * 10,
        y: groundY - UNIT_STATS[target.unitId].height * 0.55,
        vx: (Math.random() - 0.5) * 130,
        vy: -50 - Math.random() * 90,
        radius: 2.2,
        life: 0,
        maxLife: 0.25,
        color: '#fef08a',
        gravity: 340,
        kind: 'spark',
      });
    }

    if (label) {
      this.particles.push({
        x: target.x,
        y: groundY - UNIT_STATS[target.unitId].height - 18,
        vx: (Math.random() - 0.5) * 20,
        vy: -42,
        radius: 0,
        life: 0,
        maxLife: 0.85,
        color: labelColor,
        gravity: 0,
        kind: 'text',
        text: label,
      });
    }

    if (target.hp <= 0 && !target.isDead) {
      target.isDead = true;
      target.hp = 0;
      target.state = 'die';
      target.deathTimer = 0;

      // Unit Veterancy / Promotion Ranks!
      if (attackerEntity && !attackerEntity.isDead && attackerEntity.unitId !== 'warlord') {
        attackerEntity.kills += 1;
        if (attackerEntity.kills === 2 && attackerEntity.rank < 1) {
          attackerEntity.rank = 1;
          const bonusHp = Math.round(attackerEntity.maxHp * 0.15);
          attackerEntity.maxHp += bonusHp;
          attackerEntity.hp = Math.min(attackerEntity.maxHp, attackerEntity.hp + bonusHp * 2);
          if (!this.isDemo) soundEngine.playPromote();
          this.particles.push({
            x: attackerEntity.x,
            y: groundY - UNIT_STATS[attackerEntity.unitId].height - 28,
            vx: 0,
            vy: -36,
            radius: 0,
            life: 0,
            maxLife: 1.0,
            color: '#fbbf24',
            gravity: 0,
            kind: 'text',
            text: 'VETERAN!',
          });
        } else if (attackerEntity.kills === 5 && attackerEntity.rank < 2) {
          attackerEntity.rank = 2;
          const bonusHp = Math.round(attackerEntity.maxHp * 0.15);
          attackerEntity.maxHp += bonusHp;
          attackerEntity.hp = attackerEntity.maxHp;
          if (!this.isDemo) soundEngine.playPromote();
          this.particles.push({
            x: attackerEntity.x,
            y: groundY - UNIT_STATS[attackerEntity.unitId].height - 28,
            vx: 0,
            vy: -40,
            radius: 0,
            life: 0,
            maxLife: 1.15,
            color: '#fde047',
            gravity: 0,
            kind: 'text',
            text: 'CHAMPION!',
          });
        }
      }

      // Blood Fervor heal-on-kill for player units
      if (attackerEntity && !attackerEntity.isDead && attackerEntity.team === 'player' && !this.isDemo && this.skillBonuses.killHealPct > 0) {
        const healAmt = Math.round(attackerEntity.maxHp * this.skillBonuses.killHealPct);
        if (healAmt > 0 && attackerEntity.hp < attackerEntity.maxHp) {
          attackerEntity.hp = Math.min(attackerEntity.maxHp, attackerEntity.hp + healAmt);
        }
      }

      if (target.team === 'enemy' && !this.isDemo && this.mode !== 'sandbox') {
        const isBoss = target.unitId === 'warlord';
        const baseReward = isBoss ? 95 : Math.round(UNIT_STATS[target.unitId].price * 0.28);
        const reward = Math.round(baseReward * this.skillBonuses.bountyMult);
        this.gold += reward;
        this.goldEarned += reward;
        this.enemiesDefeated += 1;
        if (UNIT_STATS[target.unitId].isArcaneEnemy) {
          this.arcaneDefeated += 1;
        }
        if (isBoss) {
          this.callbacks.onBonusSkillPoint?.(1);
          soundEngine.playFanfare(true);
        }
        this.particles.push({
          x: target.x,
          y: groundY - (isBoss ? 90 : 48),
          vx: 0,
          vy: -36,
          radius: 0,
          life: 0,
          maxLife: 1.1,
          color: isBoss ? '#fde047' : '#fbbf24',
          gravity: 0,
          kind: 'text',
          text: isBoss ? `BOSS +${reward}g +1 PT` : `+${reward}g`,
        });
      } else if (target.team === 'player' && !this.isDemo && this.mode !== 'sandbox') {
        // Enemy commander also earns bounties from fallen player soldiers!
        this.enemyGold += Math.round(UNIT_STATS[target.unitId].price * 0.28);
      }
    }
  }

  private applyBarrierDamage(victim: Team, dmg: number, attackerTeam: Team, customText?: string) {
    const barrier = victim === 'player' ? this.playerBarrier : this.enemyBarrier;
    if (barrier.breached) return;

    // Barriers take slightly stronger siege damage than stone statues (72% vs 50%)
    const titanMult = attackerTeam === 'player' && !this.isDemo ? this.skillBonuses.titanSiegeMult : 1;
    const scaledDmg = Math.max(1, dmg * 0.72 * titanMult);
    barrier.hp = Math.max(0, barrier.hp - scaledDmg);
    barrier.hitFlash = 1;
    if (attackerTeam === 'player') {
      this.damageDealt += scaledDmg;
    }

    const gy = this.getGroundY();
    if (!this.isDemo && this.woodHitSoundTimer <= 0) {
      soundEngine.playWoodHit();
      this.woodHitSoundTimer = 0.16;
    }
    const impactSide = victim === 'player' ? 18 : -18;
    const hitIntensity = Math.min(2.2, Math.max(0.7, scaledDmg / 18));
    this.spawnDust(barrier.x + impactSide, gy - 42 + (Math.random() - 0.5) * 28, Math.round(4 * hitIntensity), '#c49a6c');
    const splinterCount = Math.min(8, Math.max(2, Math.round(2 * hitIntensity)));
    for (let i = 0; i < splinterCount; i++) {
      this.particles.push({
        x: barrier.x + impactSide * 0.6 + (Math.random() - 0.5) * 16,
        y: gy - 28 - Math.random() * 64,
        vx: (victim === 'player' ? 1 : -1) * (40 + Math.random() * 140) + (Math.random() - 0.5) * 70,
        vy: -70 - Math.random() * 115,
        radius: 2.2 + Math.random() * 2.8,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.2,
        color: i % 2 === 0 ? '#6b4226' : '#a16632',
        gravity: 500,
        kind: 'debris',
      });
    }

    if (customText) {
      this.particles.push({
        x: barrier.x,
        y: gy - 125,
        vx: 0,
        vy: -34,
        radius: 0,
        life: 0,
        maxLife: 0.9,
        color: '#fbbf24',
        gravity: 0,
        kind: 'text',
        text: customText,
      });
    }

    if (barrier.hp <= 0 && !barrier.breached) {
      barrier.breached = true;
      barrier.fallTimer = 0;
      const offsets = getBarrierArcherOffsets(barrier.archerCount);
      barrier.fallingArchers = offsets.map((off, idx) => ({
        offsetX: off.x,
        offsetY: off.y,
        seed: idx * 1.7 + 0.35,
      }));
      if (!this.isDemo) {
        soundEngine.playFortressCollapse();
        this.addShake(0.45, 10);
      }
      this.spawnDust(barrier.x, gy - 20, 22, '#c8a67d');
      for (let i = 0; i < 16; i++) {
        this.particles.push({
          x: barrier.x + (Math.random() - 0.5) * 32,
          y: gy - 28 - Math.random() * 68,
          vx: (Math.random() - 0.5) * 240,
          vy: -110 - Math.random() * 190,
          radius: 3.5 + Math.random() * 5,
          life: 0,
          maxLife: 0.75 + Math.random() * 0.3,
          color: i % 3 === 0 ? '#3b2414' : '#7a4f2c',
          gravity: 520,
          kind: 'debris',
        });
      }
      this.particles.push({
        x: barrier.x,
        y: gy - 155,
        vx: 0,
        vy: -26,
        radius: 0,
        life: 0,
        maxLife: 1.5,
        color: victim === 'enemy' ? '#fde047' : '#f87171',
        gravity: 0,
        kind: 'text',
        text: victim === 'enemy' ? 'FORTRESS BREACHED!' : 'BARRIER FALLEN!',
      });
    }
  }

  private applyStatueDamage(victim: Team, dmg: number, attackerTeam: Team, customText?: string) {
    const titanMult = attackerTeam === 'player' && !this.isDemo ? this.skillBonuses.titanSiegeMult : 1;
    const scaledDmg = Math.max(1, dmg * TOWER_DAMAGE_MULT * titanMult);
    if (victim === 'player') {
      this.playerStatueHp = Math.max(0, this.playerStatueHp - scaledDmg);
      this.playerStatueFlash = 1;
    } else if (this.mode !== 'endless') {
      this.enemyStatueHp = Math.max(0, this.enemyStatueHp - scaledDmg);
      this.enemyStatueFlash = 1;
    }
    if (attackerTeam === 'player') {
      this.damageDealt += scaledDmg;
    }
    const sx = victim === 'player' ? PLAYER_STATUE_X : ENEMY_STATUE_X;
    const gy = this.getGroundY();
    if (!this.isDemo && this.stoneHitSoundTimer <= 0) {
      soundEngine.playStoneHit();
      this.stoneHitSoundTimer = 0.18;
    }
    const impactSide = victim === 'player' ? 28 : -28;
    const chipCount = Math.min(8, Math.max(2, Math.round(scaledDmg / 12)));
    this.spawnDust(sx + impactSide, gy - 40 - Math.random() * 45, 6, '#c7bfb1');
    for (let i = 0; i < chipCount; i++) {
      this.particles.push({
        x: sx + impactSide * 0.7 + (Math.random() - 0.5) * 18,
        y: gy - 30 - Math.random() * 82,
        vx: (victim === 'player' ? 1 : -1) * (35 + Math.random() * 145) + (Math.random() - 0.5) * 80,
        vy: -60 - Math.random() * 130,
        radius: 2.4 + Math.random() * 3.2,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.2,
        color: i % 2 === 0 ? '#cbd5e1' : '#64748b',
        gravity: 540,
        kind: 'debris',
      });
    }
    if (customText) {
      this.particles.push({
        x: sx,
        y: gy - 145,
        vx: 0,
        vy: -36,
        radius: 0,
        life: 0,
        maxLife: 1.0,
        color: '#fb923c',
        gravity: 0,
        kind: 'text',
        text: customText,
      });
    }
  }

  private spawnDust(x: number, y: number, count: number, color: string) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x + (Math.random() - 0.5) * 20,
        y: y - Math.random() * 8,
        vx: (Math.random() - 0.5) * 90,
        vy: -25 - Math.random() * 55,
        radius: 4 + Math.random() * 6,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.25,
        color,
        gravity: -18,
        kind: 'dust',
      });
    }
  }

  private updateParticles(dt: number) {
    for (const pt of this.particles) {
      pt.life += dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += pt.gravity * dt;
    }
    this.particles = this.particles.filter((pt) => pt.life < pt.maxLife);
  }

  private addShake(duration: number, mag: number) {
    this.shakeTime = Math.max(this.shakeTime, duration);
    this.shakeMag = Math.max(this.shakeMag, mag);
  }

  private render() {
    const ctx = this.ctx;
    const groundY = this.getGroundY();

    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    if (this.shakeTime > 0) {
      const sx = (Math.random() - 0.5) * this.shakeMag * 2;
      const sy = (Math.random() - 0.5) * this.shakeMag * 1.4;
      ctx.translate(sx, sy);
    }

    const mapTheme = this.mode === 'endless' ? 5 : (STAGES[this.stageIndex]?.mapTheme ?? 1);
    drawBattleBackground(ctx, this.width, this.height, this.cameraX, groundY, this.worldTime, mapTheme);

    ctx.save();
    ctx.translate(-this.cameraX, 0);

    // Golden Ore Veins near both bases
    for (const ox of [...PLAYER_ORE_XS, ...ENEMY_ORE_XS]) {
      drawOreVein(ctx, ox, groundY - 26, this.worldTime);
    }

    for (const zone of this.fireZones) {
      drawFireZone(ctx, zone, groundY, this.worldTime);
    }

    drawStatue(
      ctx,
      'player',
      this.playerStatueHp,
      this.playerStatueMaxHp,
      groundY,
      this.worldTime,
      this.playerStatueFlash,
      this.collapsingTeam === 'player' ? this.statueCollapseTimer : 0
    );
    if (this.mode !== 'endless') {
      drawStatue(
        ctx,
        'enemy',
        this.enemyStatueHp,
        this.enemyStatueMaxHp,
        groundY,
        this.worldTime,
        this.enemyStatueFlash,
        this.collapsingTeam === 'enemy' ? this.statueCollapseTimer : 0
      );
    }

    // Back layer of full-lane wooden fortress barriers (rear palisade, parapet, garrison archers & rear gate leaf)
    drawWoodenBarrierBack(ctx, this.playerBarrier, groundY, this.worldTime);
    if (this.mode !== 'endless') {
      drawWoodenBarrierBack(ctx, this.enemyBarrier, groundY, this.worldTime);
    }

    const sorted = [...this.entities].sort((a, b) => {
      if (a.isDead !== b.isDead) return a.isDead ? -1 : 1;
      return a.yOffset - b.yOffset;
    });

    for (const e of sorted) {
      const depthNorm = (e.yOffset + 34) / 72;
      const depthScale = 0.89 + depthNorm * 0.21;
      ctx.save();
      ctx.translate(e.x, groundY + e.yOffset);
      drawCharacter(ctx, {
        unitId: e.unitId,
        team: e.team,
        state: e.state,
        facing: e.facing,
        animPhase: e.animPhase,
        attackAnimProgress: e.attackAnimProgress,
        hitFlash: e.hitFlash,
        deathTimer: e.deathTimer,
        chargeReady: e.chargeReady,
        slowed: e.slowTimer > 0,
        hasted: e.hasteTimer > 0,
        rallied: e.rallyTimer > 0,
        controlled: e.id === this.controlledEntityId,
        carryingGold: (e.carryingGold ?? 0) > 0,
        rank: e.rank,
        scale: depthScale,
        showRanges: this.showRanges && !this.isDemo,
      });
      ctx.restore();
    }

    // Front layer of full-lane barriers (front gate pillar, swinging front door, lower palisade wing)
    // Drawn AFTER entities so allies visibly pass THROUGH the open wooden gate tunnel!
    drawWoodenBarrierFront(ctx, this.playerBarrier, groundY, this.worldTime);
    if (this.mode !== 'endless') {
      drawWoodenBarrierFront(ctx, this.enemyBarrier, groundY, this.worldTime);
    }

    for (const e of sorted) {
      drawUnitHealthBar(ctx, e, groundY);
    }

    for (const p of this.projectiles) {
      drawProjectile(ctx, p);
    }

    for (const pt of this.particles) {
      drawParticle(ctx, pt);
    }

    ctx.restore();
    ctx.restore();
  }
}
