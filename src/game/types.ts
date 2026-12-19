export type UnitId =
  | 'ironblade'
  | 'swiftshot'
  | 'pikeguard'
  | 'boulderbreaker'
  | 'thunderhoof'
  | 'aegiswall'
  | 'shadowblade'
  | 'frostcaster'
  | 'cinderbrew'
  | 'sunherald'
  | 'miner'
  | 'warlord'
  | 'arcanist'
  | 'necromancer'
  | 'iron_golem'
  | 'storm_caller';

export type SpellId = 'arrow_volley' | 'rally_horn' | 'meteor_strike';

export type Team = 'player' | 'enemy';

export type GameMode = 'campaign' | 'sandbox' | 'endless';

export type GameScreen = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'ROSTER' | 'GAME_OVER';

export type ArmyStance = 'defend' | 'attack' | 'retreat';

export type Difficulty = 'recruit' | 'standard' | 'hard' | 'veteran' | 'nightmare';

export type SkillBranch = 'economy' | 'valor' | 'arcane';

export type SkillId =
  // Economy & Command (6 nodes)
  | 'war_chest'
  | 'swift_recruiting'
  | 'deep_veins'
  | 'bounty_ledger'
  | 'garrison_watch'
  | 'fortified_statue'
  // Steel & Valor (6 nodes)
  | 'tempered_blades'
  | 'shield_wall'
  | 'war_boots'
  | 'blood_fervor'
  | 'shock_impact'
  | 'titan_breaker'
  // Arcane & Siege (6 nodes)
  | 'keen_eyes'
  | 'volatile_payload'
  | 'ley_conduit'
  | 'astral_focus'
  | 'solar_grace'
  | 'meteor_mastery';

export interface SkillNode {
  id: SkillId;
  branch: SkillBranch;
  tier: 1 | 2 | 3 | 4;
  name: string;
  cost: number;
  requires?: SkillId;
  requiresAny?: SkillId[];
  effectShort: string;
  description: string;
}

export type StageTwist =
  | 'standard'
  | 'gold_rush'
  | 'arcane_surge'
  | 'iron_winter'
  | 'ambush_rush'
  | 'siege_duel'
  | 'boss_conclave';

export interface UnitStats {
  id: UnitId;
  name: string;
  roleTitle: string;
  group: 'vanguard' | 'specialist' | 'utility';
  hotkey: string;
  price: number;
  capacity: number; // army population slots consumed while alive
  hp: number;
  dps: number;
  damagePerHit: number;
  attackCooldown: number; // seconds between attacks
  areaOfDamage: number; // splash/aura radius in battlefield units
  areaLabel: string;
  attackRange: number; // distance in battlefield units
  rangeLabel: string;
  speed: number; // units per second
  trainTime: number; // seconds recruitment cooldown
  knockback: number;
  isRanged: boolean;
  isCavalry?: boolean;
  isSiege?: boolean;
  isSupport?: boolean;
  isCaster?: boolean;
  isMiner?: boolean;
  isBoss?: boolean;
  isArcaneEnemy?: boolean;
  enemyOnly?: boolean;
  bonusVsCavalry?: number;
  bonusVsBuilding?: number;
  bonusVsRanged?: number;
  arrowBlockPct?: number;
  chargeMultiplier?: number;
  slowPct?: number;
  slowDuration?: number;
  burnDps?: number;
  burnDuration?: number;
  healPerPulse?: number;
  accentHex: string;
  badgeText: string;
  description: string;
  strengths: string;
  weakness: string;
  height: number; // visual scale height for hitboxes & health bars
  width: number;
}

export interface ChapterConfig {
  id: 1 | 2 | 3 | 4;
  title: string;
  subtitle: string;
  storyTheme: string;
  story: string;
  accentHex: string;
  bannerGradient: string;
  stageIds: number[];
}

export interface StageConfig {
  id: number;
  chapterId: 1 | 2 | 3 | 4;
  chapterLevel: number; // 1..10 inside chapter
  name: string;
  subtitle: string;
  storyBeat: string;
  mapTheme: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  twist?: StageTwist;
  statueHp: number;
  barrierHp: number;
  enemyBarrierArchers: number;
  startingGold: number;
  enemyStartingGold: number;
  enemyStartingMiners?: number;
  passiveGoldPerSec: number; // Always 0 — kept strictly for backwards type safety
  enemyWaveInterval: number;
  enemyComposition: UnitId[];
  enemyStartingUnits: UnitId[];
  hasBoss?: boolean;
  bossName?: string;
  bossUnitId?: UnitId;
}

export interface UpgradeState {
  barrierHpLevel: number; // 1..8
  barrierArcherCount: number; // 1..4
  unitLevels: Partial<Record<UnitId, number>>; // 1..5 per unit
}

export interface BarrierState {
  team: Team;
  x: number;
  hp: number;
  maxHp: number;
  breached: boolean;
  fallTimer: number; // counts up once breached for dramatic collapse + falling archers
  hitFlash: number;
  gateOpen: number; // 0 = closed, 1 = fully swung open for friendly soldiers passing through gate
  archerCount: number;
  archerCooldowns: number[];
  archerAnimProgress: number[];
  fallingArchers: Array<{
    offsetX: number;
    offsetY: number;
    seed: number;
  }>;
}

export interface BattleEntity {
  id: number;
  unitId: UnitId;
  team: Team;
  x: number;
  yOffset: number; // 2.5D depth lane (-36 back .. +36 front)
  targetYOffset: number; // smooth steering depth target for overtaking
  spawnOrder: number; // monotonically increasing so newer units yield/overtake older ones
  hp: number;
  maxHp: number;
  state: 'walk' | 'attack' | 'charge' | 'idle' | 'die';
  facing: 1 | -1;
  attackTimer: number;
  attackAnimProgress: number; // 0..1 during swing/fire
  hasDealtAttackDamage: boolean;
  animPhase: number;
  hitFlash: number; // 0..1 white/red flash
  knockbackVx: number;
  chargeReady: boolean;
  slowTimer: number; // Frostcaster chill remaining
  hasteTimer: number; // Sunherald attack-speed aura remaining
  rallyTimer: number; // Rally Horn buff remaining
  deathTimer: number; // counts up to remove corpse
  kills: number;
  rank: 0 | 1 | 2; // 0=Regular, 1=Veteran (2 kills), 2=Champion (5 kills)
  // Miner state
  carryingGold?: number;
  miningTargetX?: number;
  minerPhase?: 'to_ore' | 'mining' | 'to_base';
  mineTimer?: number;
  preferredGap: number; // slight spacing variation
  isDead: boolean;
}

export interface Projectile {
  id: number;
  kind: 'arrow' | 'boulder' | 'frostbolt' | 'fireflask' | 'meteor' | 'arcane_orb' | 'curse_bolt';
  team: Team;
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  gravity: number;
  damage: number;
  areaOfDamage: number;
  bonusVsBuilding: number;
  slowDuration?: number;
  burnDps?: number;
  burnDuration?: number;
  rotation: number;
  rotationSpeed: number;
  alive: boolean;
  trail: Array<{ x: number; y: number }>;
}

export interface FireZone {
  x: number;
  yOffset: number;
  radius: number;
  team: Team;
  dps: number;
  life: number;
  maxLife: number;
  tickTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  kind: 'dust' | 'spark' | 'blood' | 'debris' | 'ring' | 'text' | 'flame' | 'frost' | 'heal' | 'lightning';
  text?: string;
}

export interface BattleSummary {
  winner: Team;
  mode: GameMode;
  difficulty: Difficulty;
  stageId: number;
  chapterId: 1 | 2 | 3 | 4;
  stageName: string;
  wavesReached: number;
  elapsedSeconds: number;
  unitsDeployed: number;
  enemiesDefeated: number;
  arcaneDefeated: number;
  goldEarned: number;
  goldMined: number;
  spellsCast: number;
  damageDealt: number;
  skillPointsEarned: number;
  upgradePointsEarned: number;
  starsEarned: 0 | 1 | 2 | 3;
  barrierHeld: boolean;
  isFirstClear: boolean;
  bonusGoldReward: number;
  unlockedUnitId?: UnitId | null;
  newAchievements?: string[];
  playerStatueHp: number;
  playerStatueMaxHp: number;
}

export interface HudSnapshot {
  gold: number;
  enemyGold: number;
  playerStatueHp: number;
  playerStatueMaxHp: number;
  playerBarrierHp: number;
  playerBarrierMaxHp: number;
  playerBarrierBreached: boolean;
  enemyStatueHp: number;
  enemyStatueMaxHp: number;
  enemyBarrierHp: number;
  enemyBarrierMaxHp: number;
  enemyBarrierBreached: boolean;
  elapsedSeconds: number;
  playerUnitCount: number;
  minerCount: number;
  enemyMinerCount: number;
  armyCapacity: number;
  maxArmyCapacity: number;
  enemyUnitCount: number;
  stance: ArmyStance;
  cooldowns: Record<UnitId, number>; // remaining fraction 0..1
  spellCooldowns: Record<SpellId, number>; // remaining fraction 0..1
  controlledUnit: { id: number; name: string; unitId: UnitId; hp: number; maxHp: number; rank: 0 | 1 | 2 } | null;
  rallyActive: boolean;
  bossHp: { name: string; hp: number; maxHp: number } | null;
  stageId: number;
  chapterId: 1 | 2 | 3 | 4;
  chapterLevel: number;
  stageName: string;
  stageTwist: StageTwist;
  difficulty: Difficulty;
  waveNumber: number;
  speedMultiplier: 1 | 2;
  showRanges: boolean;
  sandboxSpawnTeam: Team;
}

export interface SavedProgress {
  bestTimes: Record<number, number>;
  clearedStages: number[];
  stageStars: Record<number, 1 | 2 | 3>;
  stageClearsByDifficulty: Record<number, Difficulty[]>;
  totalWins: number;
  totalMinedGold: number;
  arcaneDefeated: number;
  bestEndlessWave: number;
  muted: boolean;
  skillPoints: number;
  unlockedSkills: SkillId[];
  upgradePoints: number;
  barrierHpLevel: number;
  barrierArcherCount: number;
  unitLevels: Partial<Record<UnitId, number>>;
  medals: string[];
}
