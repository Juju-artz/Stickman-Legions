import { ChapterConfig, Difficulty, SkillId, SkillNode, SpellId, StageConfig, StageTwist, UnitId, UnitStats } from './types';

export const WORLD_WIDTH = 2240;
export const GROUND_Y_RATIO = 0.68;
export const PLAYER_STATUE_X = 120;
export const ENEMY_STATUE_X = WORLD_WIDTH - 120;
export const STATUE_RADIUS = 54;
export const PLAYER_BARRIER_X = 400;
export const ENEMY_BARRIER_X = WORLD_WIDTH - 400;
export const BARRIER_RADIUS = 26;
export const PLAYER_ORE_XS = [235, 305];
export const ENEMY_ORE_XS = [WORLD_WIDTH - 235, WORLD_WIDTH - 305];
export const MAX_ARMY_CAPACITY = 30;
export const TOWER_DAMAGE_MULT = 0.5;

export const MAX_BARRIER_HP_LEVEL = 8;
export const MAX_BARRIER_ARCHERS = 4;
export const MAX_UNIT_LEVEL = 5;

export function getPlayerBarrierMaxHp(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_BARRIER_HP_LEVEL, level));
  return 550 + (clamped - 1) * 180;
}

export function getUnitLevelHpMult(level: number): number {
  return 1 + (Math.max(1, Math.min(MAX_UNIT_LEVEL, level)) - 1) * 0.12;
}

export function getUnitLevelDmgMult(level: number): number {
  return 1 + (Math.max(1, Math.min(MAX_UNIT_LEVEL, level)) - 1) * 0.1;
}

export const MINER_MINE_DURATION = 4.2; // seconds spent swinging pickaxe at the ore vein

export function getMinerTripGold(level: number): number {
  return 28 + (Math.max(1, Math.min(MAX_UNIT_LEVEL, level)) - 1) * 5;
}

export const STAGE_TWIST_META: Record<StageTwist, { label: string; desc: string; color: string }> = {
  standard: { label: 'Standard Battle', desc: 'Balanced skirmish — out-mine and out-command the enemy.', color: '#e5dccb' },
  gold_rush: { label: 'Rich Veins', desc: 'Ore veins yield +50% gold per miner trip for both armies.', color: '#fde047' },
  arcane_surge: { label: 'Arcane Leyline', desc: 'Spell cooldowns recharge 30% faster across the battlefield.', color: '#c084fc' },
  iron_winter: { label: 'Frostwind', desc: 'Biting wind slows marching speed by 15% unless rallied.', color: '#7dd3fc' },
  ambush_rush: { label: 'Flank Ambush', desc: 'Enemies send faster assassin & cavalry strike waves.', color: '#fb7185' },
  siege_duel: { label: 'Siege Duel', desc: 'Extra-tough barriers guarded by veteran archers.', color: '#fdba74' },
  boss_conclave: { label: 'Conclave Boss', desc: 'High-stakes boss battle against an arcane champion.', color: '#f472b6' },
};

/**
 * Campaign soldier unlock order:
 * Miner & Ironblade start unlocked on Level 1.
 * Each cleared level in Chapter 1 (Levels 1..9) unlocks the next soldier for the following level!
 */
export const LEVEL_UNLOCK_ORDER: UnitId[] = [
  'ironblade',      // Available from Lv.1
  'swiftshot',      // Unlocked after clearing Lv.1 (usable from Lv.2)
  'pikeguard',      // Unlocked after clearing Lv.2 (usable from Lv.3)
  'aegiswall',      // Unlocked after clearing Lv.3 (usable from Lv.4)
  'thunderhoof',    // Unlocked after clearing Lv.4 (usable from Lv.5)
  'shadowblade',    // Unlocked after clearing Lv.5 (usable from Lv.6)
  'frostcaster',    // Unlocked after clearing Lv.6 (usable from Lv.7)
  'cinderbrew',     // Unlocked after clearing Lv.7 (usable from Lv.8)
  'sunherald',      // Unlocked after clearing Lv.8 (usable from Lv.9)
  'boulderbreaker', // Unlocked after clearing Lv.9 (usable from Lv.10)
];

export function getUnlockLevelForUnit(unitId: UnitId): number {
  if (unitId === 'miner') return 1;
  const idx = LEVEL_UNLOCK_ORDER.indexOf(unitId);
  return idx >= 0 ? idx + 1 : 1;
}

export function getUnitUnlockedByStage(stageId: number): UnitId | null {
  if (stageId >= 1 && stageId <= LEVEL_UNLOCK_ORDER.length - 1) {
    return LEVEL_UNLOCK_ORDER[stageId] ?? null;
  }
  return null;
}

export function isUnitUnlocked(unitId: UnitId, clearedStages: number[], mode: 'campaign' | 'sandbox' | 'endless'): boolean {
  if (mode !== 'campaign') return true;
  if (unitId === 'miner' || unitId === 'ironblade') return true;
  const reqLevel = getUnlockLevelForUnit(unitId);
  return clearedStages.includes(reqLevel - 1);
}

export interface MedalDef {
  id: string;
  name: string;
  desc: string;
  category: 'campaign' | 'hardness' | 'combat' | 'economy' | 'mastery';
}

export const MEDALS: MedalDef[] = [
  // Campaign milestones
  { id: 'first_victory', name: 'First Blood', desc: 'Clear your first campaign level', category: 'campaign' },
  { id: 'chapter_1', name: 'Accord Keeper', desc: 'Clear all 10 levels of Chapter 1', category: 'campaign' },
  { id: 'chapter_2', name: 'Ashen Sealer', desc: 'Clear all 10 levels of Chapter 2', category: 'campaign' },
  { id: 'chapter_3', name: 'Spire Breaker', desc: 'Clear all 10 levels of Chapter 3', category: 'campaign' },
  { id: 'chapter_4', name: 'Void Vanquisher', desc: 'Clear all 10 levels of Chapter 4', category: 'campaign' },
  { id: 'all_chapters', name: 'Grand Marshal', desc: 'Clear every level across all 4 chapters (40/40)', category: 'campaign' },

  // Hardness / Difficulty mastery
  { id: 'clear_recruit_all', name: 'Recruit Champion', desc: 'Clear all 40 levels on Recruit or higher', category: 'hardness' },
  { id: 'clear_standard_all', name: 'Standard Victor', desc: 'Clear all 40 levels on Standard or higher', category: 'hardness' },
  { id: 'clear_hard_all', name: 'Hardened Steel', desc: 'Clear all 40 levels on Hard or higher', category: 'hardness' },
  { id: 'clear_veteran_all', name: 'Veteran Legend', desc: 'Clear all 40 levels on Veteran or higher', category: 'hardness' },
  { id: 'clear_nightmare_all', name: 'Nightmare Sovereign', desc: 'Clear every single level on Nightmare!', category: 'hardness' },
  { id: 'first_hard', name: 'Tested Mettle', desc: 'Win any battle on Hard hardness', category: 'hardness' },
  { id: 'first_veteran', name: 'Iron Will', desc: 'Win any battle on Veteran hardness', category: 'hardness' },
  { id: 'first_nightmare', name: 'Into the Abyss', desc: 'Win any battle on Nightmare hardness', category: 'hardness' },

  // Combat & Tactics
  { id: 'ironwall', name: 'Ironwall Guard', desc: 'Win a level with your wooden barrier intact', category: 'combat' },
  { id: 'flawless_statue', name: 'Untouched Bastion', desc: 'Win a level with ≥95% Statue HP', category: 'combat' },
  { id: 'mage_slayer', name: 'Mage Slayer', desc: 'Defeat 25 arcane enemies (Mages, Golems, Sages)', category: 'combat' },
  { id: 'spell_master', name: 'Storm Caller', desc: 'Cast 3+ spells during a single victorious battle', category: 'combat' },
  { id: 'endless_10', name: 'Titan Slayer', desc: 'Reach Wave 10 in Endless Survival', category: 'combat' },
  { id: 'endless_20', name: 'Immortal Stand', desc: 'Reach Wave 20 in Endless Survival', category: 'combat' },

  // Economy & Progression
  { id: 'gold_miner_pro', name: 'Prospector', desc: 'Mine 1,000 total gold across battles', category: 'economy' },
  { id: 'rich_harvest', name: 'Golden Vein', desc: 'Mine 250g+ in a single campaign battle', category: 'economy' },
  { id: 'star_master', name: 'Star Commander', desc: 'Earn 30 total campaign stars', category: 'mastery' },
  { id: 'star_legend', name: 'Astral General', desc: 'Earn 90 total campaign stars', category: 'mastery' },
  { id: 'roots_master', name: 'Deep Roots', desc: 'Unlock 12 nodes in Roots of Command', category: 'mastery' },
];

export const SPELL_CONFIG: Record<SpellId, { name: string; hotkey: string; cooldown: number; desc: string }> = {
  arrow_volley: {
    name: 'Arrow Volley',
    hotkey: 'Q',
    cooldown: 22,
    desc: 'Rain 14 arrows across the enemy front',
  },
  rally_horn: {
    name: 'Rally Horn',
    hotkey: 'W',
    cooldown: 26,
    desc: '+30% speed & +20% damage for 6s',
  },
  meteor_strike: {
    name: 'Meteor Strike',
    hotkey: 'E',
    cooldown: 38,
    desc: 'Massive AoE meteor + burning ground',
  },
};

export const UNIT_ORDER: UnitId[] = [
  'ironblade',
  'swiftshot',
  'pikeguard',
  'boulderbreaker',
  'thunderhoof',
  'aegiswall',
  'shadowblade',
  'frostcaster',
  'cinderbrew',
  'sunherald',
];

export const VANGUARD_UNITS: UnitId[] = [
  'ironblade',
  'swiftshot',
  'pikeguard',
  'boulderbreaker',
  'thunderhoof',
];

export const SPECIALIST_UNITS: UnitId[] = [
  'aegiswall',
  'shadowblade',
  'frostcaster',
  'cinderbrew',
  'sunherald',
];

export const UNIT_STATS: Record<UnitId, UnitStats> = {
  ironblade: {
    id: 'ironblade',
    name: 'Ironblade',
    roleTitle: 'Swordsman',
    group: 'vanguard',
    hotkey: '1',
    price: 75,
    capacity: 1,
    hp: 160,
    dps: 24,
    damagePerHit: 24,
    attackCooldown: 1.0,
    areaOfDamage: 18,
    areaLabel: '18 px · Single target',
    attackRange: 44,
    rangeLabel: '44 px · Melee',
    speed: 64,
    trainTime: 1.6,
    knockback: 45,
    isRanged: false,
    accentHex: '#2563eb',
    badgeText: 'Balanced Frontline',
    description:
      'Armored in a cobalt blue crested helmet with a kite shield and broadsword. Holds the battle line reliably against infantry and buys time for ranged allies.',
    strengths: 'Affordable, sturdy shield guard, steady close-quarters DPS',
    weakness: 'Outranged by archers and vulnerable to catapult splash',
    height: 58,
    width: 24,
  },
  swiftshot: {
    id: 'swiftshot',
    name: 'Swiftshot',
    roleTitle: 'Archer',
    group: 'vanguard',
    hotkey: '2',
    price: 110,
    capacity: 1,
    hp: 75,
    dps: 22,
    damagePerHit: 20,
    attackCooldown: 0.9,
    areaOfDamage: 10,
    areaLabel: '10 px · Single arrow',
    attackRange: 380,
    rangeLabel: '380 px · Long range',
    speed: 58,
    trainTime: 2.0,
    knockback: 18,
    isRanged: true,
    accentHex: '#15803d',
    badgeText: 'Ranged Marksman',
    description:
      'Cloaked in a forest green hood with a recurve bow and quiver. Stays well behind the front line and looses high-arcing arrows into advancing enemies.',
    strengths: 'Huge firing range, high sustained DPS behind shields',
    weakness: 'Low health if cavalry or assassins close the gap',
    height: 55,
    width: 22,
  },
  pikeguard: {
    id: 'pikeguard',
    name: 'Pikeguard',
    roleTitle: 'Spearman',
    group: 'vanguard',
    hotkey: '3',
    price: 100,
    capacity: 1,
    hp: 195,
    dps: 20,
    damagePerHit: 22,
    attackCooldown: 1.1,
    areaOfDamage: 28,
    areaLabel: '28 px · Thrust reach',
    attackRange: 78,
    rangeLabel: '78 px · Reach melee',
    speed: 55,
    trainTime: 2.2,
    knockback: 95,
    isRanged: false,
    bonusVsCavalry: 2.2,
    accentHex: '#dc2626',
    badgeText: 'Anti-Cavalry Wall',
    description:
      'Wears a red-crested bronze helm, round buckler, and extra-long war spear. Braces against mounted charges and deals devastating bonus damage to Thunderhoof.',
    strengths: '2.2x damage vs Thunderhoof, stops charge knockback, high HP',
    weakness: 'Slower march speed and easy prey for ranged arrow volleys',
    height: 62,
    width: 26,
  },
  boulderbreaker: {
    id: 'boulderbreaker',
    name: 'Boulderbreaker',
    roleTitle: 'Catapult',
    group: 'vanguard',
    hotkey: '4',
    price: 320,
    capacity: 5,
    hp: 210,
    dps: 23,
    damagePerHit: 82,
    attackCooldown: 3.6,
    areaOfDamage: 78,
    areaLabel: '78 px · Siege splash',
    attackRange: 445,
    rangeLabel: '445 px · Siege range',
    speed: 28,
    trainTime: 5.5,
    knockback: 165,
    isRanged: true,
    isSiege: true,
    bonusVsBuilding: 1.55,
    accentHex: '#b45309',
    badgeText: 'Siege Splash Engine',
    description:
      'A heavy oak catapult operated by a stickman engineer crew member. Consumes 5 capacity and rolls slowly, hurling stones that disrupt crowds and siege statues.',
    strengths: 'Wide 78 px splash knockback and bonus vs Statues',
    weakness: 'High cost (5 cap), low HP if flanked, slow reload & movement',
    height: 76,
    width: 68,
  },
  thunderhoof: {
    id: 'thunderhoof',
    name: 'Thunderhoof',
    roleTitle: 'Horseman',
    group: 'vanguard',
    hotkey: '5',
    price: 180,
    capacity: 3,
    hp: 245,
    dps: 34,
    damagePerHit: 34,
    attackCooldown: 1.0,
    areaOfDamage: 42,
    areaLabel: '42 px · Lance cleave',
    attackRange: 64,
    rangeLabel: '64 px · Charge reach',
    speed: 124,
    trainTime: 3.2,
    knockback: 170,
    isRanged: false,
    isCavalry: true,
    chargeMultiplier: 2.4,
    accentHex: '#7c3aed',
    badgeText: 'Shock Cavalry',
    description:
      'A mounted stickman knight on a galloping warhorse with a leveled pennant lance. Blazes across the lane to deliver a devastating opening charge impact.',
    strengths: 'Fastest unit, 2.4x first-hit charge damage with heavy knockback',
    weakness: 'Hard-countered by braced Pikeguard spears',
    height: 82,
    width: 56,
  },
  aegiswall: {
    id: 'aegiswall',
    name: 'Aegiswall',
    roleTitle: 'Shieldbearer',
    group: 'specialist',
    hotkey: '6',
    price: 140,
    capacity: 3,
    hp: 420,
    dps: 14,
    damagePerHit: 21,
    attackCooldown: 1.5,
    areaOfDamage: 20,
    areaLabel: '20 px · Hammer blow',
    attackRange: 38,
    rangeLabel: '38 px · Close melee',
    speed: 40,
    trainTime: 2.8,
    knockback: 60,
    isRanged: false,
    arrowBlockPct: 0.4,
    accentHex: '#64748b',
    badgeText: 'Heavy Tower Tank',
    description:
      'Carries a massive riveted tower shield with a gold crest and a heavy war hammer. Anchors the front line and blocks 40% of incoming arrow damage.',
    strengths: 'Highest HP (420), blocks 40% of arrow damage',
    weakness: 'Very slow march speed and modest DPS',
    height: 64,
    width: 30,
  },
  shadowblade: {
    id: 'shadowblade',
    name: 'Shadowblade',
    roleTitle: 'Assassin',
    group: 'specialist',
    hotkey: '7',
    price: 150,
    capacity: 2,
    hp: 110,
    dps: 40,
    damagePerHit: 24,
    attackCooldown: 0.6,
    areaOfDamage: 16,
    areaLabel: '16 px · Twin daggers',
    attackRange: 40,
    rangeLabel: '40 px · Strike melee',
    speed: 112,
    trainTime: 2.5,
    knockback: 22,
    isRanged: false,
    bonusVsRanged: 1.8,
    accentHex: '#334155',
    badgeText: 'Backline Flanker',
    description:
      'Masked in a dark charcoal hood with a trailing scarf and twin curved daggers. Sprints through open 2.5D depth lanes and deals 1.8x bonus damage to ranged and siege units.',
    strengths: 'Blistering attack speed, 1.8x vs Archers/Mages/Catapults',
    weakness: 'Low HP if caught by Pikeguards or splash blasts',
    height: 56,
    width: 22,
  },
  frostcaster: {
    id: 'frostcaster',
    name: 'Frostcaster',
    roleTitle: 'Ice Mage',
    group: 'specialist',
    hotkey: '8',
    price: 175,
    capacity: 2,
    hp: 95,
    dps: 18,
    damagePerHit: 27,
    attackCooldown: 1.5,
    areaOfDamage: 68,
    areaLabel: '68 px · Frost burst',
    attackRange: 330,
    rangeLabel: '330 px · Spell range',
    speed: 53,
    trainTime: 3.1,
    knockback: 24,
    isRanged: true,
    isCaster: true,
    slowPct: 0.35,
    slowDuration: 2.5,
    accentHex: '#06b6d4',
    badgeText: 'Crowd Control Mage',
    description:
      'Dressed in a pale ice-blue wizard cloak with a glowing crystal staff. Launches frost bolts that burst in a chilling cloud, slowing enemy speed and attacks by 35%.',
    strengths: 'AoE chill disrupts charges and boosts frontline survival',
    weakness: 'Fragile if flanked by Shadowblades or Thunderhoof',
    height: 60,
    width: 24,
  },
  cinderbrew: {
    id: 'cinderbrew',
    name: 'Cinderbrew',
    roleTitle: 'Fire Bomber',
    group: 'specialist',
    hotkey: '9',
    price: 165,
    capacity: 2,
    hp: 105,
    dps: 28,
    damagePerHit: 36,
    attackCooldown: 2.2,
    areaOfDamage: 72,
    areaLabel: '72 px · Fire pool',
    attackRange: 270,
    rangeLabel: '270 px · Mid throw',
    speed: 56,
    trainTime: 2.9,
    knockback: 40,
    isRanged: true,
    isCaster: true,
    burnDps: 14,
    burnDuration: 3.2,
    accentHex: '#ea580c',
    badgeText: 'Area Denial Bomber',
    description:
      'An alchemist with brass goggles and a scorched leather apron. Hurls flaming oil flasks that ignite the lane, scorching clustered enemies for 3.2 seconds.',
    strengths: 'Sustained burning damage wrecks packed shield walls',
    weakness: 'Shorter range than archers and low personal health',
    height: 57,
    width: 24,
  },
  sunherald: {
    id: 'sunherald',
    name: 'Sunherald',
    roleTitle: 'War Healer',
    group: 'specialist',
    hotkey: '0',
    price: 190,
    capacity: 2,
    hp: 135,
    dps: 8,
    damagePerHit: 12,
    attackCooldown: 1.5,
    areaOfDamage: 135,
    areaLabel: '135 px · Heal aura',
    attackRange: 190,
    rangeLabel: '190 px · Aura range',
    speed: 56,
    trainTime: 3.4,
    knockback: 10,
    isRanged: true,
    isSupport: true,
    healPerPulse: 22,
    accentHex: '#eab308',
    badgeText: 'Healer & Buffer',
    description:
      'Carries a radiant golden sun standard beneath a winged white-and-gold helm. Pulses healing light across nearby allies and boosts their attack speed by 15%.',
    strengths: 'Massive 135 px healing aura and +15% haste buff to whole squads',
    weakness: 'Minimal direct damage; relies on allies to fight',
    height: 68,
    width: 26,
  },
  miner: {
    id: 'miner',
    name: 'Gold Miner',
    roleTitle: 'Gatherer',
    group: 'utility',
    hotkey: 'M',
    price: 45,
    capacity: 1,
    hp: 85,
    dps: 5,
    damagePerHit: 8,
    attackCooldown: 1.5,
    areaOfDamage: 12,
    areaLabel: '12 px · Pickaxe',
    attackRange: 28,
    rangeLabel: '28 px · Melee',
    speed: 62,
    trainTime: 2.0,
    knockback: 10,
    isRanged: false,
    isMiner: true,
    accentHex: '#eab308',
    badgeText: 'Gold Harvester',
    description:
      'Harvests glowing gold veins near your statue slowly but steadily, delivering +28g nuggets per trip. Essential since there is no passive gold!',
    strengths: 'Only steady income source besides killing enemies',
    weakness: 'Fragile if enemies breach your base',
    height: 52,
    width: 22,
  },
  warlord: {
    id: 'warlord',
    name: 'Giant Warlord',
    roleTitle: 'Endless Boss',
    group: 'utility',
    hotkey: '',
    price: 0,
    capacity: 0,
    hp: 1650,
    dps: 68,
    damagePerHit: 102,
    attackCooldown: 1.5,
    areaOfDamage: 74,
    areaLabel: '74 px · Shockwave slam',
    attackRange: 84,
    rangeLabel: '84 px · Titan reach',
    speed: 34,
    trainTime: 1,
    knockback: 210,
    isRanged: false,
    isBoss: true,
    bonusVsBuilding: 1.8,
    accentHex: '#991b1b',
    badgeText: 'Wave Boss Titan',
    description:
      'Colossal horned warlord wielding a spiked iron greatclub. Appears every 5th wave in Endless Survival with massive AoE slams.',
    strengths: 'Massive HP, crushing cleave knockback',
    weakness: 'Vulnerable to Frostcaster chill, Sunherald sustain, and Arrow Volley',
    height: 120,
    width: 58,
  },
  arcanist: {
    id: 'arcanist',
    name: 'Rift Mage',
    roleTitle: 'Conclave Arcanist',
    group: 'utility',
    hotkey: '',
    price: 145,
    capacity: 2,
    hp: 108,
    dps: 22,
    damagePerHit: 36,
    attackCooldown: 1.65,
    areaOfDamage: 46,
    areaLabel: '46 px · Arcane blast',
    attackRange: 345,
    rangeLabel: '345 px · Ranged magic',
    speed: 52,
    trainTime: 3.0,
    knockback: 55,
    isRanged: true,
    isCaster: true,
    isArcaneEnemy: true,
    enemyOnly: true,
    accentHex: '#a855f7',
    badgeText: 'Splash Void Caster',
    description:
      'Exiled magician of the Shattered Spire draped in violet runes. Launches volatile arcane orbs that splash clustered troops.',
    strengths: 'Strong AoE magical damage against grouped infantry',
    weakness: 'Low HP — vulnerable to Shadowblades and Thunderhoof',
    height: 60,
    width: 24,
  },
  necromancer: {
    id: 'necromancer',
    name: 'Ashen Necromancer',
    roleTitle: 'Curse Caller',
    group: 'utility',
    hotkey: '',
    price: 165,
    capacity: 2,
    hp: 125,
    dps: 14,
    damagePerHit: 24,
    attackCooldown: 1.75,
    areaOfDamage: 38,
    areaLabel: '38 px · Soul drain',
    attackRange: 320,
    rangeLabel: '320 px · Dark magic',
    speed: 48,
    trainTime: 3.4,
    knockback: 25,
    isRanged: true,
    isCaster: true,
    isArcaneEnemy: true,
    enemyOnly: true,
    accentHex: '#10b981',
    badgeText: 'Siphon Support',
    description:
      'Hooded bone-masked sorcerer carrying a jade soul lantern. Fires curse bolts that damage your troops and siphon life to nearby allies.',
    strengths: 'Sustains enemy pushes while chipping frontline health',
    weakness: 'Weak armor once flanked by cavalry or assassins',
    height: 60,
    width: 24,
  },
  iron_golem: {
    id: 'iron_golem',
    name: 'Runic Golem',
    roleTitle: 'Arcane Colossus',
    group: 'utility',
    hotkey: '',
    price: 255,
    capacity: 4,
    hp: 490,
    dps: 32,
    damagePerHit: 68,
    attackCooldown: 2.1,
    areaOfDamage: 60,
    areaLabel: '60 px · Seismic smash',
    attackRange: 62,
    rangeLabel: '62 px · Heavy slam',
    speed: 31,
    trainTime: 4.8,
    knockback: 145,
    isRanged: false,
    isArcaneEnemy: true,
    enemyOnly: true,
    bonusVsBuilding: 1.55,
    accentHex: '#7c3aed',
    badgeText: 'Siege Tank Construct',
    description:
      'Towering stone guardian animated by a pulsing amethyst rune core. Shrugs off knockback and smashes wooden barriers apart.',
    strengths: 'Massive HP pool, high siege & cleave knockback',
    weakness: 'Very slow; easily kited by Frostcaster & archers',
    height: 82,
    width: 44,
  },
  storm_caller: {
    id: 'storm_caller',
    name: 'Tempest Sage',
    roleTitle: 'Skyweaver',
    group: 'utility',
    hotkey: '',
    price: 195,
    capacity: 3,
    hp: 118,
    dps: 24,
    damagePerHit: 54,
    attackCooldown: 2.25,
    areaOfDamage: 56,
    areaLabel: '56 px · Chain thunder',
    attackRange: 390,
    rangeLabel: '390 px · Lightning strike',
    speed: 46,
    trainTime: 3.9,
    knockback: 85,
    isRanged: true,
    isCaster: true,
    isArcaneEnemy: true,
    enemyOnly: true,
    accentHex: '#38bdf8',
    badgeText: 'Long-Range Lightning',
    description:
      'Master of the upper Spire who channels sky-shattering lightning strikes directly onto your densest formation.',
    strengths: 'Instant vertical lightning AoE ignores front shield walls',
    weakness: 'Fragile and slow to recover after casting',
    height: 64,
    width: 26,
  },
};

export const SKILL_NODES: SkillNode[] = [
  // === ECONOMY & COMMAND (6 branching nodes) ===
  {
    id: 'war_chest',
    branch: 'economy',
    tier: 1,
    name: 'War Chest',
    cost: 1,
    effectShort: '+35% Start Gold · +6g Miner Trip',
    description: 'Begin every battle with 35% extra starting treasury and heavier gold ore sacks per trip.',
  },
  {
    id: 'swift_recruiting',
    branch: 'economy',
    tier: 2,
    name: 'Swift Recruiting',
    cost: 1,
    requires: 'war_chest',
    effectShort: '-25% Unit Cooldown',
    description: 'Barracks train all soldier classes 25% faster so you can react immediately to enemy pushes.',
  },
  {
    id: 'deep_veins',
    branch: 'economy',
    tier: 2,
    name: 'Deep Veins',
    cost: 1,
    requires: 'war_chest',
    effectShort: '+25% Miner Speed · +8g Yield',
    description: 'Surveyors open richer seams so miners work faster and haul heavier nuggets home.',
  },
  {
    id: 'bounty_ledger',
    branch: 'economy',
    tier: 3,
    name: 'Bounty Ledger',
    cost: 2,
    requires: 'swift_recruiting',
    effectShort: '+30% Kill Bounty Gold',
    description: 'Collect larger war bounties from every fallen enemy soldier, mage, and warlord.',
  },
  {
    id: 'garrison_watch',
    branch: 'economy',
    tier: 3,
    name: 'Garrison Watch',
    cost: 2,
    requires: 'deep_veins',
    effectShort: '+220 Barrier HP · +30% Wall Bow',
    description: 'Reinforce your wooden palisade beams and equip free parapet archers with heavier longbows.',
  },
  {
    id: 'fortified_statue',
    branch: 'economy',
    tier: 4,
    name: 'Fortified Statue',
    cost: 3,
    requiresAny: ['bounty_ledger', 'garrison_watch'],
    effectShort: '+500 Statue HP · +7 HP/s Regen',
    description: 'Ancient masonry fortifies your Order Statue and slowly seals structural cracks.',
  },

  // === STEEL & VALOR (6 branching nodes) ===
  {
    id: 'tempered_blades',
    branch: 'valor',
    tier: 1,
    name: 'Tempered Blades',
    cost: 1,
    effectShort: '+15% Melee & Cavalry DMG',
    description: 'Sharpens steel for Ironblade, Pikeguard, Aegiswall, Shadowblade, and Thunderhoof.',
  },
  {
    id: 'shield_wall',
    branch: 'valor',
    tier: 2,
    name: 'Shield Wall',
    cost: 1,
    requires: 'tempered_blades',
    effectShort: '+20% Melee & Cavalry HP',
    description: 'Forges tougher armor plating for frontline, flanking, and mounted units.',
  },
  {
    id: 'war_boots',
    branch: 'valor',
    tier: 2,
    name: 'War Stride',
    cost: 1,
    requires: 'tempered_blades',
    effectShort: '+15% Army Move Speed',
    description: 'Lightweight greaves help infantry close the gap faster against mages and catapults.',
  },
  {
    id: 'blood_fervor',
    branch: 'valor',
    tier: 3,
    name: 'Blood Fervor',
    cost: 2,
    requires: 'shield_wall',
    effectShort: 'Restore 18% Max HP on Kill',
    description: 'Victorious fighters rally on the field, recovering stamina each time they fell an enemy.',
  },
  {
    id: 'shock_impact',
    branch: 'valor',
    tier: 3,
    name: 'Shock Impact',
    cost: 2,
    requires: 'war_boots',
    effectShort: '+25% Charge/Counter/Backstab',
    description: 'Amplifies Thunderhoof charges, Pikeguard anti-cavalry counters, and Shadowblade ambushes.',
  },
  {
    id: 'titan_breaker',
    branch: 'valor',
    tier: 4,
    name: 'Titan Breaker',
    cost: 3,
    requiresAny: ['blood_fervor', 'shock_impact'],
    effectShort: '+28% DMG vs Walls, Bosses & Golems',
    description: 'Masterwork war-forged edges shatter barriers, Runic Golems, and colossal bosses.',
  },

  // === ARCANE & SIEGE (6 branching nodes) ===
  {
    id: 'keen_eyes',
    branch: 'arcane',
    tier: 1,
    name: 'Keen Eyes',
    cost: 1,
    effectShort: '+15% Ranged Attack Range',
    description: 'Extends firing distance for Swiftshot, Frostcaster, Cinderbrew, and Boulderbreaker.',
  },
  {
    id: 'volatile_payload',
    branch: 'arcane',
    tier: 2,
    name: 'Volatile Payload',
    cost: 1,
    requires: 'keen_eyes',
    effectShort: '+25% Splash Radius (AoE)',
    description: 'Widens Boulderbreaker boulders, Frostcaster bursts, and Cinderbrew fire pools by 25%.',
  },
  {
    id: 'ley_conduit',
    branch: 'arcane',
    tier: 2,
    name: 'Ley Conduit',
    cost: 1,
    requires: 'keen_eyes',
    effectShort: '-20% Spell Cooldowns',
    description: 'Taps latent battlefield energy so Arrow Volley, Rally Horn, and Meteor recharge faster.',
  },
  {
    id: 'astral_focus',
    branch: 'arcane',
    tier: 3,
    name: 'Astral Focus',
    cost: 2,
    requires: 'volatile_payload',
    effectShort: '+20% Ranged & Siege DMG',
    description: 'Enchanted arrowheads and rune-inscribed boulders punch straight through armor.',
  },
  {
    id: 'solar_grace',
    branch: 'arcane',
    tier: 3,
    name: 'Solar Grace',
    cost: 2,
    requires: 'ley_conduit',
    effectShort: '+35% Healing · +1.5s Chill',
    description: 'Boosts Sunherald healing pulses by 35% and lengthens Frostcaster slow duration.',
  },
  {
    id: 'meteor_mastery',
    branch: 'arcane',
    tier: 4,
    name: 'Meteor Mastery',
    cost: 3,
    requiresAny: ['astral_focus', 'solar_grace'],
    effectShort: '+40% Spell DMG · +6 Volley Arrows',
    description: 'Unleashes cataclysmic meteors and denser arrow storms worthy of an Archmage.',
  },
];

export interface SkillBonuses {
  goldStartMult: number;
  minerGoldBonus: number;
  minerSpeedMult: number;
  cooldownMult: number;
  bountyMult: number;
  barrierHpBonus: number;
  wallArcherDmgMult: number;
  statueHpBonus: number;
  statueRegenPerSec: number;
  meleeDmgMult: number;
  meleeHpMult: number;
  moveSpeedMult: number;
  killHealPct: number;
  specialMultBonus: number;
  titanSiegeMult: number;
  rangedRangeMult: number;
  rangedDmgMult: number;
  aoeMult: number;
  spellCooldownMult: number;
  spellDmgMult: number;
  volleyBonusArrows: number;
  healMult: number;
  slowDurationBonus: number;
}

export function computeSkillBonuses(unlocked: SkillId[]): SkillBonuses {
  const has = (id: SkillId) => unlocked.includes(id);
  return {
    goldStartMult: has('war_chest') ? 1.35 : 1,
    minerGoldBonus: (has('war_chest') ? 6 : 0) + (has('deep_veins') ? 8 : 0),
    minerSpeedMult: has('deep_veins') ? 1.25 : 1,
    cooldownMult: has('swift_recruiting') ? 0.75 : 1,
    bountyMult: has('bounty_ledger') ? 1.3 : 1,
    barrierHpBonus: has('garrison_watch') ? 220 : 0,
    wallArcherDmgMult: has('garrison_watch') ? 1.3 : 1,
    statueHpBonus: has('fortified_statue') ? 500 : 0,
    statueRegenPerSec: has('fortified_statue') ? 7 : 0,
    meleeDmgMult: has('tempered_blades') ? 1.15 : 1,
    meleeHpMult: has('shield_wall') ? 1.2 : 1,
    moveSpeedMult: has('war_boots') ? 1.15 : 1,
    killHealPct: has('blood_fervor') ? 0.18 : 0,
    specialMultBonus: has('shock_impact') ? 0.25 : 0,
    titanSiegeMult: has('titan_breaker') ? 1.28 : 1,
    rangedRangeMult: has('keen_eyes') ? 1.15 : 1,
    rangedDmgMult: has('astral_focus') ? 1.2 : 1,
    aoeMult: has('volatile_payload') ? 1.25 : 1,
    spellCooldownMult: has('ley_conduit') ? 0.8 : 1,
    spellDmgMult: has('meteor_mastery') ? 1.4 : 1,
    volleyBonusArrows: has('meteor_mastery') ? 6 : 0,
    healMult: has('solar_grace') ? 1.35 : 1,
    slowDurationBonus: has('solar_grace') ? 1.5 : 0,
  };
}

export const CHAPTERS: ChapterConfig[] = [
  {
    id: 1,
    title: 'Chapter 1: The Broken Accord',
    subtitle: 'War Between Nations · Betrayal at Silver Pass',
    storyTheme: 'Nation Conflict & Betrayal',
    story:
      'For three generations, the Iron Order of the High Valleys and the Crimson Empire shared the Silver Pass beneath the Sunstone Pact. When Emperor Varek shatters the boundary stones to seize the valley’s gold veins, the Order marches to defend the frontier—only to learn a traitor inside their council sold the fortress maps.',
    accentHex: '#e0a83e',
    bannerGradient: 'from-[#1e3a8a]/55 via-[#1c1712]/80 to-[#7f1d1d]/55',
    stageIds: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  },
  {
    id: 2,
    title: 'Chapter 2: The Ashen Awakening',
    subtitle: 'Forbidden Alchemy · The Obsidian Seal',
    storyTheme: 'Ancient Curse & Survival',
    story:
      'Beyond the shattered pass lie the Cinder Wastes, where Varek’s alchemists cracked an ancient obsidian seal under the sunken aqueducts. A creeping blight awakens colossal stone-hearted Warlords and corrupts wandering legions. Now survivors fight across frozen gorges and burning ruins to re-seal the vault.',
    accentHex: '#f97316',
    bannerGradient: 'from-[#7c2d12]/60 via-[#1b1512]/85 to-[#312e81]/55',
    stageIds: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20],
  },
  {
    id: 3,
    title: 'Chapter 3: The Shattered Spire',
    subtitle: 'Magician’s Rebellion · Archmage Veyra’s Conclave',
    storyTheme: 'Arcane War & Forbidden Sorcery',
    story:
      'While nations bled in the Wastes, Archmage Veyra’s exiled Conclave climbed the Crystal Spire and drank raw energy from the broken seal. Now Rift Mages tear open violet portals, Ashen Necromancers siphon life from the fallen, Tempest Sages summon lightning from clear skies, and towering Runic Golems march on the realm!',
    accentHex: '#c084fc',
    bannerGradient: 'from-[#581c87]/65 via-[#171226]/88 to-[#0e7490]/55',
    stageIds: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30],
  },
  {
    id: 4,
    title: 'Chapter 4: The Obsidian Reckoning',
    subtitle: 'The Final Convergence · Rift Sovereign Rising',
    storyTheme: 'Grand Finale & Redemption',
    story:
      'Steel, flame, and sorcery collide beneath a fractured sky. Former rivals from the Iron Order and Crimson Empire unite under your banner to storm the Void Citadel, defeat the combined might of Warlords, Golems, and Archmages, and forge a lasting dawn across the continent.',
    accentHex: '#38bdf8',
    bannerGradient: 'from-[#0c4a6e]/65 via-[#140e1f]/90 to-[#881337]/65',
    stageIds: [31, 32, 33, 34, 35, 36, 37, 38, 39, 40],
  },
];

export const STAGES: StageConfig[] = [
  // === CHAPTER 1: THE BROKEN ACCORD (No passive gold — tight starting treasuries!) ===
  {
    id: 1, chapterId: 1, chapterLevel: 1, name: 'Silver Pass',
    subtitle: 'Hold the border gate against Empire scouts',
    storyBeat: 'Crimson vanguard riders cross the boundary stone at dawn. Train miners wisely — gold only comes from ore and victory.',
    mapTheme: 1, twist: 'standard', statueHp: 1100, barrierHp: 460, enemyBarrierArchers: 1,
    startingGold: 210, enemyStartingGold: 110, enemyStartingMiners: 1, passiveGoldPerSec: 0, enemyWaveInterval: 11.2,
    enemyStartingUnits: ['ironblade'], enemyComposition: ['ironblade', 'swiftshot', 'ironblade'],
  },
  {
    id: 2, chapterId: 1, chapterLevel: 2, name: 'Broken Boundary',
    subtitle: 'Reclaim the fallen mile-marker outpost',
    storyBeat: 'The Sunstone boundary pillar lies shattered in rich ore beds. Out-mine their camp to fund your push.',
    mapTheme: 1, twist: 'gold_rush', statueHp: 1200, barrierHp: 520, enemyBarrierArchers: 1,
    startingGold: 195, enemyStartingGold: 170, enemyStartingMiners: 1, passiveGoldPerSec: 0, enemyWaveInterval: 10.2,
    enemyStartingUnits: ['ironblade', 'swiftshot'], enemyComposition: ['ironblade', 'swiftshot', 'pikeguard', 'ironblade'],
  },
  {
    id: 3, chapterId: 1, chapterLevel: 3, name: 'Pinewood Ambush',
    subtitle: 'Counter archers hiding along the forest road',
    storyBeat: 'Empire scouts rain arrows from the treeline as supply wagons stall. Shield your advancing troops.',
    mapTheme: 2, twist: 'standard', statueHp: 1320, barrierHp: 580, enemyBarrierArchers: 1,
    startingGold: 205, enemyStartingGold: 185, enemyStartingMiners: 1, passiveGoldPerSec: 0, enemyWaveInterval: 9.8,
    enemyStartingUnits: ['ironblade', 'swiftshot'], enemyComposition: ['swiftshot', 'pikeguard', 'ironblade', 'swiftshot'],
  },
  {
    id: 4, chapterId: 1, chapterLevel: 4, name: 'Redstone Bridge',
    subtitle: 'Stop Thunderhoof charges across the river crossing',
    storyBeat: 'Hooves echo across the stone bridge. Brace Pikeguards to halt the Empire’s flanking horsemen.',
    mapTheme: 2, twist: 'ambush_rush', statueHp: 1450, barrierHp: 640, enemyBarrierArchers: 1,
    startingGold: 220, enemyStartingGold: 205, enemyStartingMiners: 1, passiveGoldPerSec: 0, enemyWaveInterval: 9.5,
    enemyStartingUnits: ['pikeguard', 'thunderhoof'], enemyComposition: ['ironblade', 'pikeguard', 'thunderhoof', 'swiftshot'],
  },
  {
    id: 5, chapterId: 1, chapterLevel: 5, name: 'Watchtower Ridge',
    subtitle: 'Siege the fortified cliffside stockade',
    storyBeat: 'Two Empire archers command the high timber parapet. Bring siege power or tough shields to crack the wall.',
    mapTheme: 3, twist: 'siege_duel', statueHp: 1580, barrierHp: 780, enemyBarrierArchers: 2,
    startingGold: 230, enemyStartingGold: 220, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 9.2,
    enemyStartingUnits: ['aegiswall', 'pikeguard'], enemyComposition: ['aegiswall', 'pikeguard', 'swiftshot', 'ironblade', 'thunderhoof'],
  },
  {
    id: 6, chapterId: 1, chapterLevel: 6, name: 'Traitors’ Hollow',
    subtitle: 'Eliminate the assassins who leaked the pass maps',
    storyBeat: 'A courier’s burned seal reveals the ambush route was sold from within. Guard your miners against Shadowblades!',
    mapTheme: 3, twist: 'ambush_rush', statueHp: 1680, barrierHp: 820, enemyBarrierArchers: 2,
    startingGold: 245, enemyStartingGold: 235, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 9.0,
    enemyStartingUnits: ['shadowblade', 'ironblade'], enemyComposition: ['shadowblade', 'ironblade', 'pikeguard', 'swiftshot', 'shadowblade'],
  },
  {
    id: 7, chapterId: 1, chapterLevel: 7, name: 'Ironwall Outpost',
    subtitle: 'Crack the Empire’s shieldbearer garrison',
    storyBeat: 'Rival shieldbearers lock their tower shields across the lane. Magic and fire flasks melt their stubborn wall.',
    mapTheme: 2, twist: 'iron_winter', statueHp: 1800, barrierHp: 900, enemyBarrierArchers: 2,
    startingGold: 255, enemyStartingGold: 250, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 8.8,
    enemyStartingUnits: ['aegiswall', 'aegiswall'], enemyComposition: ['aegiswall', 'pikeguard', 'frostcaster', 'swiftshot', 'ironblade'],
  },
  {
    id: 8, chapterId: 1, chapterLevel: 8, name: 'Highland Siege',
    subtitle: 'Endure catapult volleys on the narrow ridge',
    storyBeat: 'Imperial engineers wheel oak Boulderbreakers into range. Push fast before your wooden gate splinters.',
    mapTheme: 4, twist: 'siege_duel', statueHp: 1920, barrierHp: 960, enemyBarrierArchers: 2,
    startingGold: 270, enemyStartingGold: 265, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 8.6,
    enemyStartingUnits: ['aegiswall', 'boulderbreaker'], enemyComposition: ['aegiswall', 'pikeguard', 'thunderhoof', 'boulderbreaker', 'swiftshot'],
  },
  {
    id: 9, chapterId: 1, chapterLevel: 9, name: 'Crimson Vanguard',
    subtitle: 'Break Emperor Varek’s royal escort',
    storyBeat: 'Rich gold pockets line the ridge, drawing both armies into a bitter war of attrition.',
    mapTheme: 4, twist: 'gold_rush', statueHp: 2080, barrierHp: 1040, enemyBarrierArchers: 2,
    startingGold: 280, enemyStartingGold: 285, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 8.4,
    enemyStartingUnits: ['aegiswall', 'thunderhoof', 'sunherald'], enemyComposition: ['aegiswall', 'thunderhoof', 'shadowblade', 'sunherald', 'frostcaster'],
  },
  {
    id: 10, chapterId: 1, chapterLevel: 10, name: 'Emperor’s Gate',
    subtitle: 'Chapter 1 Finale · Defeat the Gatebreaker Warlord',
    storyBeat: 'The last wooden fortress before the pass opens. Varek looses a towering iron-armored Warlord to hold the gate!',
    mapTheme: 4, twist: 'boss_conclave', statueHp: 2300, barrierHp: 1180, enemyBarrierArchers: 3,
    startingGold: 295, enemyStartingGold: 315, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 8.2,
    enemyStartingUnits: ['aegiswall', 'pikeguard', 'sunherald'], enemyComposition: ['aegiswall', 'pikeguard', 'thunderhoof', 'cinderbrew', 'swiftshot', 'sunherald'],
    hasBoss: true, bossName: 'Gatebreaker Warlord', bossUnitId: 'warlord',
  },

  // === CHAPTER 2: THE ASHEN AWAKENING ===
  {
    id: 11, chapterId: 2, chapterLevel: 1, name: 'Cinder Wastes',
    subtitle: 'March into the ash-choked borderlands',
    storyBeat: 'Beyond the gate, the sky burns amber. Varek’s alchemists leave scorched oil trenches across the barren earth.',
    mapTheme: 3, twist: 'standard', statueHp: 2150, barrierHp: 1050, enemyBarrierArchers: 2,
    startingGold: 270, enemyStartingGold: 270, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 8.6,
    enemyStartingUnits: ['cinderbrew', 'ironblade', 'pikeguard'], enemyComposition: ['cinderbrew', 'ironblade', 'swiftshot', 'pikeguard', 'aegiswall'],
  },
  {
    id: 12, chapterId: 2, chapterLevel: 2, name: 'Sunken Aqueduct',
    subtitle: 'Hold the crumbling waterworks from frost mages',
    storyBeat: 'Biting winter gusts sweep through the aqueduct arches where the obsidian seal sleeps.',
    mapTheme: 2, twist: 'iron_winter', statueHp: 2280, barrierHp: 1120, enemyBarrierArchers: 2,
    startingGold: 285, enemyStartingGold: 285, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 8.4,
    enemyStartingUnits: ['frostcaster', 'aegiswall'], enemyComposition: ['frostcaster', 'aegiswall', 'pikeguard', 'swiftshot', 'shadowblade'],
  },
  {
    id: 13, chapterId: 2, chapterLevel: 3, name: 'Plaguewood Clearing',
    subtitle: 'Survive blighted mercenaries striking from the mist',
    storyBeat: 'Wild bands corrupted by the seal’s whispers ambush both Order and Empire survivors alike.',
    mapTheme: 3, twist: 'ambush_rush', statueHp: 2420, barrierHp: 1200, enemyBarrierArchers: 2,
    startingGold: 300, enemyStartingGold: 305, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 8.2,
    enemyStartingUnits: ['shadowblade', 'shadowblade', 'cinderbrew'], enemyComposition: ['shadowblade', 'cinderbrew', 'thunderhoof', 'pikeguard', 'frostcaster'],
  },
  {
    id: 14, chapterId: 2, chapterLevel: 4, name: 'Alchemist’s Crossing',
    subtitle: 'Storm the volatile fire-bomb foundry',
    storyBeat: 'Volatile fire flasks and ley energy crackle above the valley, speeding spell recharge.',
    mapTheme: 4, twist: 'arcane_surge', statueHp: 2560, barrierHp: 1280, enemyBarrierArchers: 2,
    startingGold: 315, enemyStartingGold: 320, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 8.0,
    enemyStartingUnits: ['cinderbrew', 'aegiswall', 'sunherald'], enemyComposition: ['cinderbrew', 'aegiswall', 'sunherald', 'boulderbreaker', 'ironblade'],
  },
  {
    id: 15, chapterId: 2, chapterLevel: 5, name: 'Obsidian Fault',
    subtitle: 'Mid-Chapter Boss · Confront the Ashen Warlord',
    storyBeat: 'The earth splits wide, and a glowing giant forged from the shattered seal rises to block your path.',
    mapTheme: 5, twist: 'boss_conclave', statueHp: 2750, barrierHp: 1380, enemyBarrierArchers: 3,
    startingGold: 330, enemyStartingGold: 345, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.9,
    enemyStartingUnits: ['aegiswall', 'frostcaster', 'sunherald'], enemyComposition: ['aegiswall', 'frostcaster', 'cinderbrew', 'thunderhoof', 'shadowblade'],
    hasBoss: true, bossName: 'Ashen Warlord', bossUnitId: 'warlord',
  },
  {
    id: 16, chapterId: 2, chapterLevel: 6, name: 'Frostbite Gorge',
    subtitle: 'Endure relentless chills and mounted raiders',
    storyBeat: 'The seal’s dark wind drains warmth from the canyon. Pair Sunheralds with Pikeguards to hold steady.',
    mapTheme: 2, twist: 'iron_winter', statueHp: 2880, barrierHp: 1450, enemyBarrierArchers: 3,
    startingGold: 340, enemyStartingGold: 355, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.8,
    enemyStartingUnits: ['frostcaster', 'thunderhoof', 'aegiswall'], enemyComposition: ['frostcaster', 'thunderhoof', 'pikeguard', 'shadowblade', 'sunherald'],
  },
  {
    id: 17, chapterId: 2, chapterLevel: 7, name: 'Ghost Banner Fields',
    subtitle: 'Face the fallen vanguard rallied by the curse',
    storyBeat: 'First rumors of hooded Rift Mages stir through the red mist as siege engines roll forward.',
    mapTheme: 5, twist: 'siege_duel', statueHp: 3050, barrierHp: 1520, enemyBarrierArchers: 3,
    startingGold: 350, enemyStartingGold: 375, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.6,
    enemyStartingUnits: ['boulderbreaker', 'sunherald', 'aegiswall'], enemyComposition: ['boulderbreaker', 'sunherald', 'aegiswall', 'thunderhoof', 'arcanist'],
  },
  {
    id: 18, chapterId: 2, chapterLevel: 8, name: 'Blighted Bastion',
    subtitle: 'Breach the outer fortress of the vault',
    storyBeat: 'Rich gold seams glow beneath the soot as Necromancers raise eerie jade lanterns along the parapet.',
    mapTheme: 4, twist: 'gold_rush', statueHp: 3250, barrierHp: 1650, enemyBarrierArchers: 3,
    startingGold: 365, enemyStartingGold: 390, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.4,
    enemyStartingUnits: ['aegiswall', 'necromancer', 'frostcaster'], enemyComposition: ['aegiswall', 'frostcaster', 'cinderbrew', 'necromancer', 'thunderhoof'],
  },
  {
    id: 19, chapterId: 2, chapterLevel: 9, name: 'Sanctum of Embers',
    subtitle: 'Hold the inner bridge while the seal pulses',
    storyBeat: 'Arcane surges intensify as the Conclave prepares to siphon the awakened vault for themselves.',
    mapTheme: 5, twist: 'arcane_surge', statueHp: 3450, barrierHp: 1750, enemyBarrierArchers: 3,
    startingGold: 380, enemyStartingGold: 410, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.2,
    enemyStartingUnits: ['aegiswall', 'arcanist', 'cinderbrew', 'sunherald'], enemyComposition: ['aegiswall', 'arcanist', 'shadowblade', 'frostcaster', 'cinderbrew', 'necromancer'],
  },
  {
    id: 20, chapterId: 2, chapterLevel: 10, name: 'The Dying Sun',
    subtitle: 'Chapter 2 Finale · Re-seal the vault beneath a darkened sky',
    storyBeat: 'Beneath an eclipsed sun, the Awakened Warlord guards the fractured core. Destroy the last bastion!',
    mapTheme: 5, twist: 'boss_conclave', statueHp: 3800, barrierHp: 1950, enemyBarrierArchers: 4,
    startingGold: 395, enemyStartingGold: 440, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.0,
    enemyStartingUnits: ['aegiswall', 'arcanist', 'sunherald', 'frostcaster'], enemyComposition: ['aegiswall', 'thunderhoof', 'arcanist', 'necromancer', 'cinderbrew', 'boulderbreaker'],
    hasBoss: true, bossName: 'Awakened Warlord', bossUnitId: 'warlord',
  },

  // === CHAPTER 3: THE SHATTERED SPIRE (Magician Storyline!) ===
  {
    id: 21, chapterId: 3, chapterLevel: 1, name: 'Astral Causeway',
    subtitle: 'Archmage Veyra’s Rift Mages seal the glowing bridge',
    storyBeat: 'Purple ley-lines split the marble road as exiled Conclave mages unveil their violet arcane artillery.',
    mapTheme: 6, twist: 'arcane_surge', statueHp: 3550, barrierHp: 1750, enemyBarrierArchers: 3,
    startingGold: 340, enemyStartingGold: 355, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.9,
    enemyStartingUnits: ['arcanist', 'aegiswall', 'pikeguard'], enemyComposition: ['arcanist', 'ironblade', 'swiftshot', 'aegiswall', 'arcanist'],
  },
  {
    id: 22, chapterId: 3, chapterLevel: 2, name: 'Hall of Echoes',
    subtitle: 'Silence the Ashen Necromancers draining the lane',
    storyBeat: 'Jade soul lanterns illuminate ancient statues. Necromancers siphon vitality from your frontline.',
    mapTheme: 6, twist: 'standard', statueHp: 3700, barrierHp: 1850, enemyBarrierArchers: 3,
    startingGold: 355, enemyStartingGold: 370, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.7,
    enemyStartingUnits: ['necromancer', 'aegiswall', 'arcanist'], enemyComposition: ['necromancer', 'arcanist', 'shadowblade', 'pikeguard', 'aegiswall'],
  },
  {
    id: 23, chapterId: 3, chapterLevel: 3, name: 'Crystal Quarry',
    subtitle: 'Claim the mana-laced gold veins beneath the Spire',
    storyBeat: 'Crystal shards amplify every swing of the miner’s pickaxe. Guard your harvesters from mage raids!',
    mapTheme: 6, twist: 'gold_rush', statueHp: 3880, barrierHp: 1920, enemyBarrierArchers: 3,
    startingGold: 370, enemyStartingGold: 390, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 7.5,
    enemyStartingUnits: ['arcanist', 'iron_golem'], enemyComposition: ['arcanist', 'iron_golem', 'swiftshot', 'necromancer', 'thunderhoof'],
  },
  {
    id: 24, chapterId: 3, chapterLevel: 4, name: 'Golem Foundry',
    subtitle: 'Shatter the animated granite guardians of the Spire',
    storyBeat: 'Heavy footsteps shake the ground as Runic Golems march out of violet kilns toward your wooden gate.',
    mapTheme: 6, twist: 'siege_duel', statueHp: 4050, barrierHp: 2100, enemyBarrierArchers: 3,
    startingGold: 385, enemyStartingGold: 410, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.4,
    enemyStartingUnits: ['iron_golem', 'arcanist', 'sunherald'], enemyComposition: ['iron_golem', 'arcanist', 'pikeguard', 'cinderbrew', 'boulderbreaker'],
  },
  {
    id: 25, chapterId: 3, chapterLevel: 5, name: 'Tempest Observatory',
    subtitle: 'Survive sky-shattering lightning under open glass',
    storyBeat: 'Tempest Sages channel forked thunder straight onto clustered soldiers. Spread your lines and strike fast!',
    mapTheme: 6, twist: 'arcane_surge', statueHp: 4200, barrierHp: 2200, enemyBarrierArchers: 3,
    startingGold: 400, enemyStartingGold: 430, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.2,
    enemyStartingUnits: ['storm_caller', 'aegiswall', 'arcanist'], enemyComposition: ['storm_caller', 'arcanist', 'necromancer', 'aegiswall', 'shadowblade'],
  },
  {
    id: 26, chapterId: 3, chapterLevel: 6, name: 'Mirror Cloister',
    subtitle: 'Defeat swift flanking blades and illusionists',
    storyBeat: 'Conclave spies mirror every strike with lethal Shadowblade ambushes supported by frost and void magic.',
    mapTheme: 6, twist: 'ambush_rush', statueHp: 4380, barrierHp: 2280, enemyBarrierArchers: 3,
    startingGold: 415, enemyStartingGold: 445, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.0,
    enemyStartingUnits: ['shadowblade', 'storm_caller', 'frostcaster'], enemyComposition: ['shadowblade', 'storm_caller', 'arcanist', 'thunderhoof', 'frostcaster'],
  },
  {
    id: 27, chapterId: 3, chapterLevel: 7, name: 'Rimefrost Spire',
    subtitle: 'Ascend the frozen outer ramparts of the Conclave',
    storyBeat: 'Magic-chilled winds slow every march. Only rally horns and disciplined formation hold the bridge.',
    mapTheme: 2, twist: 'iron_winter', statueHp: 4550, barrierHp: 2400, enemyBarrierArchers: 4,
    startingGold: 425, enemyStartingGold: 460, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 6.9,
    enemyStartingUnits: ['iron_golem', 'frostcaster', 'necromancer'], enemyComposition: ['iron_golem', 'frostcaster', 'necromancer', 'storm_caller', 'arcanist'],
  },
  {
    id: 28, chapterId: 3, chapterLevel: 8, name: 'Blighted Archives',
    subtitle: 'Burn the forbidden spellbooks behind heavy walls',
    storyBeat: 'Both fortresses stand reinforced with veteran archers while Necromancers shield the library vaults.',
    mapTheme: 6, twist: 'siege_duel', statueHp: 4720, barrierHp: 2550, enemyBarrierArchers: 4,
    startingGold: 440, enemyStartingGold: 475, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 6.8,
    enemyStartingUnits: ['iron_golem', 'necromancer', 'storm_caller', 'boulderbreaker'], enemyComposition: ['iron_golem', 'necromancer', 'storm_caller', 'arcanist', 'boulderbreaker'],
  },
  {
    id: 29, chapterId: 3, chapterLevel: 9, name: 'Conclave Inner Ring',
    subtitle: 'Smash the united council of Archmage Veyra',
    storyBeat: 'Every branch of forbidden sorcery clashes beneath the hovering prism before Veyra’s sanctum.',
    mapTheme: 6, twist: 'arcane_surge', statueHp: 4920, barrierHp: 2680, enemyBarrierArchers: 4,
    startingGold: 455, enemyStartingGold: 495, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 6.6,
    enemyStartingUnits: ['iron_golem', 'arcanist', 'storm_caller', 'necromancer'], enemyComposition: ['iron_golem', 'arcanist', 'storm_caller', 'necromancer', 'thunderhoof', 'cinderbrew'],
  },
  {
    id: 30, chapterId: 3, chapterLevel: 10, name: 'Crown of the Spire',
    subtitle: 'Chapter 3 Finale · Overthrow Archmage Veyra',
    storyBeat: 'Veyra unseals the Astral Rift itself! Shatter her towering Arcane Warlord guardian and break the Conclave!',
    mapTheme: 6, twist: 'boss_conclave', statueHp: 5250, barrierHp: 2880, enemyBarrierArchers: 4,
    startingGold: 470, enemyStartingGold: 520, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 6.4,
    enemyStartingUnits: ['iron_golem', 'storm_caller', 'necromancer', 'arcanist'], enemyComposition: ['iron_golem', 'arcanist', 'storm_caller', 'necromancer', 'shadowblade', 'sunherald'],
    hasBoss: true, bossName: 'Archmage’s Avatar', bossUnitId: 'warlord',
  },

  // === CHAPTER 4: THE OBSIDIAN RECKONING (Grand Finale!) ===
  {
    id: 31, chapterId: 4, chapterLevel: 1, name: 'Fractured Horizon',
    subtitle: 'Unite Order & Empire against the Void Rift',
    storyBeat: 'Red lightning splits an obsidian sky as the shattered armies converge on the final valley.',
    mapTheme: 7, twist: 'standard', statueHp: 5000, barrierHp: 2700, enemyBarrierArchers: 4,
    startingGold: 410, enemyStartingGold: 430, enemyStartingMiners: 2, passiveGoldPerSec: 0, enemyWaveInterval: 7.2,
    enemyStartingUnits: ['iron_golem', 'arcanist', 'aegiswall'], enemyComposition: ['iron_golem', 'arcanist', 'thunderhoof', 'necromancer', 'swiftshot'],
  },
  {
    id: 32, chapterId: 4, chapterLevel: 2, name: 'Riftgold Basin',
    subtitle: 'Seize the last great mineral crater',
    storyBeat: 'Rich veins shimmer in volcanic glass. Secure your miners while fending off rapid mage probes.',
    mapTheme: 7, twist: 'gold_rush', statueHp: 5200, barrierHp: 2820, enemyBarrierArchers: 4,
    startingGold: 425, enemyStartingGold: 455, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 7.0,
    enemyStartingUnits: ['storm_caller', 'thunderhoof', 'iron_golem'], enemyComposition: ['storm_caller', 'thunderhoof', 'iron_golem', 'arcanist', 'shadowblade'],
  },
  {
    id: 33, chapterId: 4, chapterLevel: 3, name: 'Shattered Citadel',
    subtitle: 'Weather heavy siege fire from dual fortresses',
    storyBeat: 'Boulderbreakers and Runic Golems march together against your front timber gate.',
    mapTheme: 7, twist: 'siege_duel', statueHp: 5400, barrierHp: 3000, enemyBarrierArchers: 4,
    startingGold: 440, enemyStartingGold: 475, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 6.8,
    enemyStartingUnits: ['iron_golem', 'boulderbreaker', 'necromancer'], enemyComposition: ['iron_golem', 'boulderbreaker', 'necromancer', 'arcanist', 'aegiswall'],
  },
  {
    id: 34, chapterId: 4, chapterLevel: 4, name: 'Stormscar Bridge',
    subtitle: 'Cross beneath relentless tempest strikes',
    storyBeat: 'Thunder echoes off every pillar as spell cooldowns race beneath the charged sky.',
    mapTheme: 7, twist: 'arcane_surge', statueHp: 5600, barrierHp: 3120, enemyBarrierArchers: 4,
    startingGold: 455, enemyStartingGold: 495, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 6.7,
    enemyStartingUnits: ['storm_caller', 'storm_caller', 'aegiswall'], enemyComposition: ['storm_caller', 'arcanist', 'cinderbrew', 'iron_golem', 'sunherald'],
  },
  {
    id: 35, chapterId: 4, chapterLevel: 5, name: 'Harrowing Trench',
    subtitle: 'Mid-Chapter Boss · Break the Void Ravager',
    storyBeat: 'A brutal ambush hits your flanks while a horned Ravager charges down the rift road.',
    mapTheme: 7, twist: 'boss_conclave', statueHp: 5850, barrierHp: 3250, enemyBarrierArchers: 4,
    startingGold: 470, enemyStartingGold: 515, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 6.6,
    enemyStartingUnits: ['shadowblade', 'iron_golem', 'necromancer', 'arcanist'], enemyComposition: ['shadowblade', 'iron_golem', 'necromancer', 'storm_caller', 'thunderhoof'],
    hasBoss: true, bossName: 'Void Ravager', bossUnitId: 'warlord',
  },
  {
    id: 36, chapterId: 4, chapterLevel: 6, name: 'Glacial Rift',
    subtitle: 'Fight through the deadliest froststorm in history',
    storyBeat: 'Frozen ash lashes your bannermen. Rally Horns keep momentum alive against relentless casters.',
    mapTheme: 2, twist: 'iron_winter', statueHp: 6050, barrierHp: 3380, enemyBarrierArchers: 4,
    startingGold: 485, enemyStartingGold: 530, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 6.5,
    enemyStartingUnits: ['frostcaster', 'iron_golem', 'storm_caller'], enemyComposition: ['frostcaster', 'iron_golem', 'storm_caller', 'necromancer', 'arcanist'],
  },
  {
    id: 37, chapterId: 4, chapterLevel: 7, name: 'Shadow Gauntlet',
    subtitle: 'Repel nonstop stealth & cavalry strike waves',
    storyBeat: 'Assassins weave behind Runic Golems while Tempest Sages rain bolts on your archers.',
    mapTheme: 7, twist: 'ambush_rush', statueHp: 6250, barrierHp: 3500, enemyBarrierArchers: 4,
    startingGold: 500, enemyStartingGold: 550, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 6.3,
    enemyStartingUnits: ['shadowblade', 'shadowblade', 'thunderhoof', 'storm_caller'], enemyComposition: ['shadowblade', 'thunderhoof', 'storm_caller', 'arcanist', 'necromancer'],
  },
  {
    id: 38, chapterId: 4, chapterLevel: 8, name: 'Cathedral of Ash',
    subtitle: 'Topple the last grand bastion before the throne',
    storyBeat: 'Every elite regiment marches as one. Outsmart their counter-comp with balanced arms!',
    mapTheme: 7, twist: 'siege_duel', statueHp: 6500, barrierHp: 3700, enemyBarrierArchers: 4,
    startingGold: 515, enemyStartingGold: 565, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 6.2,
    enemyStartingUnits: ['iron_golem', 'iron_golem', 'necromancer', 'boulderbreaker'], enemyComposition: ['iron_golem', 'necromancer', 'boulderbreaker', 'storm_caller', 'arcanist', 'sunherald'],
  },
  {
    id: 39, chapterId: 4, chapterLevel: 9, name: 'The Sovereign’s Choir',
    subtitle: 'Silence the Archmages fueling the Rift',
    storyBeat: 'Raw arcane power saturates the valley, slashing cooldowns for both sides in an explosive duel.',
    mapTheme: 7, twist: 'arcane_surge', statueHp: 6750, barrierHp: 3850, enemyBarrierArchers: 4,
    startingGold: 530, enemyStartingGold: 585, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 6.0,
    enemyStartingUnits: ['arcanist', 'storm_caller', 'necromancer', 'iron_golem'], enemyComposition: ['arcanist', 'storm_caller', 'necromancer', 'iron_golem', 'cinderbrew', 'shadowblade'],
  },
  {
    id: 40, chapterId: 4, chapterLevel: 10, name: 'Dawn Over the Rift',
    subtitle: 'Grand Finale · Vanquish the Obsidian Sovereign',
    storyBeat: 'The fate of every nation rests on this final gate. Shatter the Sovereign and end the war forever!',
    mapTheme: 7, twist: 'boss_conclave', statueHp: 7200, barrierHp: 4200, enemyBarrierArchers: 4,
    startingGold: 550, enemyStartingGold: 620, enemyStartingMiners: 3, passiveGoldPerSec: 0, enemyWaveInterval: 5.8,
    enemyStartingUnits: ['iron_golem', 'storm_caller', 'necromancer', 'arcanist', 'sunherald'],
    enemyComposition: ['iron_golem', 'storm_caller', 'necromancer', 'arcanist', 'thunderhoof', 'shadowblade', 'cinderbrew', 'boulderbreaker'],
    hasBoss: true, bossName: 'Obsidian Sovereign', bossUnitId: 'warlord',
  },
];

export const DIFFICULTY_ORDER: Difficulty[] = ['recruit', 'standard', 'hard', 'veteran', 'nightmare'];

export const DIFFICULTY_MODIFIERS: Record<
  Difficulty,
  {
    enemyHpMult: number;
    enemyDmgMult: number;
    enemyGoldMult: number;
    waveSpeedMult: number;
    smartAiChance: number;
    rewardBonusPts: number;
    label: string;
    color: string;
  }
> = {
  recruit: {
    enemyHpMult: 0.78,
    enemyDmgMult: 0.75,
    enemyGoldMult: 0.85,
    waveSpeedMult: 1.28,
    smartAiChance: 0.35,
    rewardBonusPts: 0,
    label: 'Recruit',
    color: '#86efac',
  },
  standard: {
    enemyHpMult: 0.94,
    enemyDmgMult: 0.9,
    enemyGoldMult: 1.0,
    waveSpeedMult: 1.08,
    smartAiChance: 0.6,
    rewardBonusPts: 0,
    label: 'Standard',
    color: '#fde68a',
  },
  hard: {
    enemyHpMult: 1.12,
    enemyDmgMult: 1.06,
    enemyGoldMult: 1.15,
    waveSpeedMult: 0.92,
    smartAiChance: 0.82,
    rewardBonusPts: 1,
    label: 'Hard',
    color: '#fdba74',
  },
  veteran: {
    enemyHpMult: 1.3,
    enemyDmgMult: 1.22,
    enemyGoldMult: 1.28,
    waveSpeedMult: 0.8,
    smartAiChance: 0.94,
    rewardBonusPts: 1,
    label: 'Veteran',
    color: '#f87171',
  },
  nightmare: {
    enemyHpMult: 1.52,
    enemyDmgMult: 1.4,
    enemyGoldMult: 1.42,
    waveSpeedMult: 0.7,
    smartAiChance: 1.0,
    rewardBonusPts: 2,
    label: 'Nightmare',
    color: '#c084fc',
  },
};

export function meetsDifficulty(cleared: Difficulty | undefined, req: Difficulty): boolean {
  if (!cleared) return false;
  return DIFFICULTY_ORDER.indexOf(cleared) >= DIFFICULTY_ORDER.indexOf(req);
}

export const MAX_STAT_BARS = {
  price: 320,
  capacity: 5,
  hp: 420,
  dps: 40,
  areaOfDamage: 135,
  attackRange: 445,
  speed: 124,
};
