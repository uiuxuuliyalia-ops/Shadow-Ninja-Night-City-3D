/**
 * SafeSave v3 & Economy Configuration for Shadow Ninja: Shadow City.
 * Implements versioned SaveState v3 persistence, v2 -> v3 migration,
 * atomic writes, validation/sanitization, partial-sync protection,
 * and backward-compatible SafeSave v2 adapters for window.PGF.
 */
import type { Language } from './localization';
import type { HeroVersion, OutfitMode, SuitType } from './NinjaModel';
import type { TimeOfDay, GraphicsQuality } from './GameMenu';
import type {
  AnySaveSyncPayload,
  EnemyWeaponType,
  EquippedWeaponSave,
  GameModeId,
  PartialWeaponsSave,
  SaveDiagnosticsV3,
  SaveSettingsV3,
  SaveStatisticsV3,
  SaveValidationResult,
  ShadowNinjaSaveState,
  ShadowNinjaSaveStateV3,
  ShinobiBagInventory,
  SkillKey,
  SkillLevels,
  UsdCoinPack,
} from '../types/pgf';
import { createDefaultDailyRewards, normalizeDailyRewards } from './dailyRewards';

export const SAVE_V3_KEY = 'playgamefree-shadow-ninja-save-v3';
export const SAVE_V3_TMP_KEY = `${SAVE_V3_KEY}-tmp`;
export const SAVE_V3_BACKUP_KEY = `${SAVE_V3_KEY}-corrupt-backup`;

export const SAVE_V2_KEY = 'playgamefree-shadow-ninja-save-v2';
export const SAVE_V2_TMP_KEY = `${SAVE_V2_KEY}-tmp`;
export const SAVE_V2_CORRUPT_BACKUP_KEY = `${SAVE_V2_KEY}-corrupt-backup`;
export const SAVE_V2_PRE_V3_BACKUP_KEY = `${SAVE_V2_KEY}-pre-v3-backup`;

export const MAX_SAVE_BYTES = 150 * 1024;

export const HERO_VERSION_STORAGE_KEY = 'ninja_hero_version';

export const LEGACY_NINJA_KEYS: readonly string[] = [
  'ninja_lang',
  'ninja_suit',
  'ninja_outfit',
  'ninja_quality',
  'ninja_cam_sens',
  'ninja_invert_x',
  'ninja_invert_y',
  'ninja_cam_smooth',
  HERO_VERSION_STORAGE_KEY,
];

const VALID_SUITS: readonly SuitType[] = ['shadow', 'ronin', 'ghost', 'oni', 'neon'];
const VALID_WEAPONS: readonly EnemyWeaponType[] = ['bat', 'ninjato', 'rifle', 'knuckle'];
const VALID_GAME_MODES: readonly GameModeId[] = ['mission_ch0', 'free_modern', 'free_ancient'];

export const USD_COIN_PACKS: UsdCoinPack[] = [
  { id: 'pack_500', coins: 500, priceUsd: 0.99 },
  { id: 'pack_3000', coins: 3000, priceUsd: 4.99, bonusLabel: '+20%' },
  { id: 'pack_7500', coins: 7500, priceUsd: 9.99, bonusLabel: '+50%' },
  { id: 'pack_20000', coins: 20000, priceUsd: 19.99, bonusLabel: '+100%' },
];

export interface SuitCatalogItem {
  id: SuitType;
  price: number;
  accentColor: string;
}

export const SUIT_CATALOG: SuitCatalogItem[] = [
  { id: 'shadow', price: 0, accentColor: 'red' },
  { id: 'ronin', price: 350, accentColor: 'amber' },
  { id: 'ghost', price: 650, accentColor: 'sky' },
  { id: 'oni', price: 1200, accentColor: 'rose' },
  { id: 'neon', price: 1800, accentColor: 'emerald' },
];

export interface SkillCatalogItem {
  key: SkillKey;
  maxLevel: number;
  costs: number[];
}

export const SKILL_CATALOG: SkillCatalogItem[] = [
  { key: 'vitality', maxLevel: 5, costs: [150, 300, 550, 900, 1400] },
  { key: 'katanaMastery', maxLevel: 5, costs: [180, 360, 620, 1000, 1500] },
  { key: 'shinobiAgility', maxLevel: 5, costs: [160, 320, 580, 950, 1450] },
  { key: 'gearCapacity', maxLevel: 5, costs: [140, 280, 500, 820, 1300] },
];

export const ARSENAL_PRICES = {
  shurikensPackAmount: 10,
  shurikensPackCost: 60,
  smokePackAmount: 3,
  smokePackCost: 90,
};

export const BAG_ITEM_CONFIG = {
  bats: { charges: 15, sellPrice: 25 },
  ninjatos: { charges: 16, sellPrice: 32 },
  rifles: { charges: 18, sellPrice: 42 },
  knuckles: { charges: 16, sellPrice: 36 },
  healingElixirs: { healAmount: 35, sellPrice: 22 },
  armorPlates: { armorAmount: 45, sellPrice: 28 },
  spareShurikens: { sellPrice: 5 },
  spareSmokeBombs: { sellPrice: 18 },
};

export function createDefaultBag(): ShinobiBagInventory {
  return {
    bats: 0,
    ninjatos: 0,
    rifles: 0,
    knuckles: 0,
    healingElixirs: 0,
    armorPlates: 0,
    spareShurikens: 0,
    spareSmokeBombs: 0,
  };
}

export const REWARDED_AD_SHOP_COINS = 150;
export const MISSION_BASE_COINS = 200;
export const ENEMY_KILL_COINS = 35;
export const WORLD_COIN_VALUE = 15;

export function getXpForNextLevel(level: number): number {
  return 200 + (Math.max(1, level) - 1) * 140;
}

export function applyXpProgress(currentLevel: number, currentXp: number, gainedXp: number): { level: number; xp: number } {
  let lvl = Math.max(1, currentLevel);
  let xp = Math.max(0, currentXp) + Math.max(0, gainedXp);
  while (xp >= getXpForNextLevel(lvl)) {
    xp -= getXpForNextLevel(lvl);
    lvl += 1;
  }
  return { level: lvl, xp };
}

export function getMaxHealth(skills: SkillLevels): number {
  return 100 + Math.min(5, Math.max(0, skills.vitality || 0)) * 20;
}

export function getDamageMultiplier(skills: SkillLevels): number {
  return 1 + Math.min(5, Math.max(0, skills.katanaMastery || 0)) * 0.15;
}

export function getSpeedMultiplier(skills: SkillLevels): number {
  return 1 + Math.min(5, Math.max(0, skills.shinobiAgility || 0)) * 0.08;
}

export function getMaxGearStats(skills: SkillLevels): { maxShadowTraversalGear: number; maxShurikens: number; maxSmokeBombs: number } {
  const rank = Math.min(5, Math.max(0, skills.gearCapacity || 0));
  return {
    maxShadowTraversalGear: 6 + rank,
    maxShurikens: 18 + rank * 3,
    maxSmokeBombs: 5 + rank,
  };
}

function getWin(): (Window & typeof globalThis) | undefined {
  return typeof window !== 'undefined' ? window : undefined;
}

function getStorage(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
    const win = getWin();
    return win?.localStorage ?? null;
  } catch {
    return null;
  }
}

function safeGetStorage(key: string): string | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeSetStorage(key: string, value: string): boolean {
  const storage = getStorage();
  if (!storage) return false;
  try {
    storage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function safeRemoveStorage(key: string): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(key);
  } catch {
    // ignore storage removal errors
  }
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function isFiniteNumber(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

function sanitizeInt(val: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (!isFiniteNumber(val)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(val)));
}

function sanitizeIsoDate(val: unknown, fallbackIso?: string): string {
  if (typeof val === 'string' && val.trim().length > 0) {
    const parsed = Date.parse(val);
    if (Number.isFinite(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  if (isFiniteNumber(val) && val > 0) {
    return new Date(val).toISOString();
  }
  return fallbackIso ?? new Date().toISOString();
}

function detectInitialLang(): Language {
  const pgfLang = getWin()?.PGF?.lang;
  if (pgfLang === 'ru' || pgfLang === 'en' || pgfLang === 'zh') return pgfLang;
  const legacy = safeGetStorage('ninja_lang');
  if (legacy === 'ru' || legacy === 'en' || legacy === 'zh') return legacy;
  return 'ru';
}

function sanitizeEquippedWeapon(raw: unknown): EquippedWeaponSave | null {
  if (!isPlainRecord(raw)) return null;
  const type = raw.type;
  if (typeof type !== 'string' || !VALID_WEAPONS.includes(type as EnemyWeaponType)) {
    return null;
  }
  const weaponType = type as EnemyWeaponType;
  const bagKey =
    weaponType === 'bat'
      ? 'bats'
      : weaponType === 'ninjato'
      ? 'ninjatos'
      : weaponType === 'rifle'
      ? 'rifles'
      : 'knuckles';
  const defaultMax = BAG_ITEM_CONFIG[bagKey].charges;
  const maxCharges = sanitizeInt(raw.maxCharges, defaultMax, 1, 999);
  const charges = sanitizeInt(raw.charges, maxCharges, 0, maxCharges);
  if (charges <= 0) return null;
  return {
    type: weaponType,
    charges,
    maxCharges,
  };
}

function sanitizePartialWeapons(raw: unknown): PartialWeaponsSave {
  if (!isPlainRecord(raw)) return {};
  const result: PartialWeaponsSave = {};
  for (const w of VALID_WEAPONS) {
    const entry = raw[w];
    if (!isPlainRecord(entry)) continue;
    const bagKey =
      w === 'bat' ? 'bats' : w === 'ninjato' ? 'ninjatos' : w === 'rifle' ? 'rifles' : 'knuckles';
    const defaultMax = BAG_ITEM_CONFIG[bagKey].charges;
    const maxCharges = sanitizeInt(entry.maxCharges, defaultMax, 1, 999);
    const charges = sanitizeInt(entry.charges, 0, 0, maxCharges);
    if (charges > 0) {
      result[w] = { charges, maxCharges };
    }
  }
  return result;
}

function sanitizeBagInventory(raw: unknown): ShinobiBagInventory {
  if (!isPlainRecord(raw)) return createDefaultBag();
  const legacyBladeSeals = isFiniteNumber(raw.bladeSeals) ? Math.max(0, Math.floor(raw.bladeSeals)) : 0;
  return {
    bats: sanitizeInt(raw.bats, 0, 0, 999),
    ninjatos: Math.min(999, sanitizeInt(raw.ninjatos, 0, 0, 999) + legacyBladeSeals),
    rifles: sanitizeInt(raw.rifles, 0, 0, 999),
    knuckles: sanitizeInt(raw.knuckles, 0, 0, 999),
    healingElixirs: sanitizeInt(raw.healingElixirs, 0, 0, 999),
    armorPlates: sanitizeInt(raw.armorPlates, 0, 0, 999),
    spareShurikens: sanitizeInt(raw.spareShurikens, 0, 0, 999),
    spareSmokeBombs: sanitizeInt(raw.spareSmokeBombs, 0, 0, 999),
  };
}

function sanitizeSkills(raw: unknown, fallback: SkillLevels): Record<string, number> & SkillLevels {
  const base: Record<string, number> & SkillLevels = {
    vitality: fallback.vitality,
    katanaMastery: fallback.katanaMastery,
    shinobiAgility: fallback.shinobiAgility,
    gearCapacity: fallback.gearCapacity,
  };
  if (!isPlainRecord(raw)) return base;

  for (const [k, v] of Object.entries(raw)) {
    if (isFiniteNumber(v)) {
      base[k] = Math.min(5, Math.max(0, Math.floor(v)));
    }
  }
  base.vitality = sanitizeInt(raw.vitality, fallback.vitality, 0, 5);
  base.katanaMastery = sanitizeInt(raw.katanaMastery, fallback.katanaMastery, 0, 5);
  base.shinobiAgility = sanitizeInt(raw.shinobiAgility, fallback.shinobiAgility, 0, 5);
  base.gearCapacity = sanitizeInt(raw.gearCapacity, fallback.gearCapacity, 0, 5);
  return base;
}

function sanitizeGameMode(raw: unknown, fallback: GameModeId = 'mission_ch0'): GameModeId {
  if (typeof raw === 'string' && VALID_GAME_MODES.includes(raw as GameModeId)) {
    return raw as GameModeId;
  }
  return fallback;
}

function sanitizeHeroVersion(raw: unknown, fallback: HeroVersion = 'mocap_v2'): HeroVersion {
  if (raw === 'classic_v1' || raw === 'mocap_v2') {
    return raw;
  }
  return fallback;
}

export function createDefaultSaveStateV3(): ShadowNinjaSaveStateV3 {
  const legacySuit = safeGetStorage('ninja_suit') as SuitType | null;
  const selectedCostume: SuitType =
    legacySuit && VALID_SUITS.includes(legacySuit) ? legacySuit : 'shadow';
  const costumes: SuitType[] =
    selectedCostume === 'shadow' ? ['shadow'] : ['shadow', selectedCostume];

  const legacyQual = safeGetStorage('ninja_quality');
  const graphicsQuality: GraphicsQuality =
    legacyQual === 'low' || legacyQual === 'medium' || legacyQual === 'high' ? legacyQual : 'high';

  const legacySens = parseFloat(safeGetStorage('ninja_cam_sens') || '1.0');
  const legacyOutfit = safeGetStorage('ninja_outfit') as OutfitMode | null;
  const activeOutfit: OutfitMode =
    legacyOutfit === 'street_hoodie' || legacyOutfit === 'latex' ? legacyOutfit : 'latex';

  return {
    version: 3,
    coins: 100,
    score: 0,
    highScore: 0,
    level: 1,
    xp: 0,
    skills: {
      vitality: 0,
      katanaMastery: 0,
      shinobiAgility: 0,
      gearCapacity: 0,
    },
    costumes,
    selectedCostume,
    activeOutfit,
    inventory: {
      shuriken: 12,
      smokeBombs: 3,
      ShinobiBagInventory: createDefaultBag(),
    },
    activeWeapon: null,
    partsWeapons: {},
    playerArmor: 0,
    gameMode: 'mission_ch0',
    ch0Completed: false,
    dailyRewards: createDefaultDailyRewards(),
    achievements: [],
    careerHistory: [],
    statistics: {
      totalCoinsEarned: 100,
      missionsCompleted: 0,
      enemiesDefeated: 0,
    },
    settings: {
      lang: detectInitialLang(),
      isMuted: false,
      musicVolume: 0.55,
      musicMuted: false,
      timeOfDay: 'sunset',
      graphicsQuality,
      heroVersion: sanitizeHeroVersion(safeGetStorage(HERO_VERSION_STORAGE_KEY), 'mocap_v2'),
      cameraSettings: {
        invertX: safeGetStorage('ninja_invert_x') === 'true',
        invertY: safeGetStorage('ninja_invert_y') === 'true',
        sensitivity: Number.isFinite(legacySens) ? Math.min(2.5, Math.max(0.4, legacySens)) : 1.0,
        smoothing: safeGetStorage('ninja_cam_smooth') !== 'false',
      },
    },
    lastUpdated: new Date().toISOString(),
  };
}

export function sanitizeSaveStateV3(
  raw: Partial<ShadowNinjaSaveStateV3> | null | undefined
): ShadowNinjaSaveStateV3 {
  const def = createDefaultSaveStateV3();
  if (!isPlainRecord(raw)) return def;

  const rawCostumes = Array.isArray(raw.costumes)
    ? raw.costumes.filter((s): s is SuitType => typeof s === 'string' && VALID_SUITS.includes(s as SuitType))
    : [...def.costumes];
  if (!rawCostumes.includes('shadow')) rawCostumes.unshift('shadow');
  const costumes = Array.from(new Set(rawCostumes));

  const selectedCostume: SuitType =
    typeof raw.selectedCostume === 'string' && costumes.includes(raw.selectedCostume as SuitType)
      ? (raw.selectedCostume as SuitType)
      : 'shadow';

  const activeOutfit: OutfitMode =
    raw.activeOutfit === 'street_hoodie' || raw.activeOutfit === 'latex'
      ? raw.activeOutfit
      : def.activeOutfit;

  const skills = sanitizeSkills(raw.skills, def.skills);
  const gearCaps = getMaxGearStats(skills);

  const emptyRec: Record<string, unknown> = {};
  const rawInv = isPlainRecord(raw.inventory) ? raw.inventory : emptyRec;
  const shuriken = sanitizeInt(rawInv.shuriken, def.inventory.shuriken, 0, gearCaps.maxShurikens);
  const smokeBombs = sanitizeInt(rawInv.smokeBombs, def.inventory.smokeBombs, 0, gearCaps.maxSmokeBombs);
  const bag = sanitizeBagInventory(rawInv.ShinobiBagInventory);

  const rawStats = isPlainRecord(raw.statistics) ? raw.statistics : emptyRec;
  const statistics: SaveStatisticsV3 = {
    ...rawStats,
    totalCoinsEarned: sanitizeInt(rawStats.totalCoinsEarned, def.statistics.totalCoinsEarned, 0),
    missionsCompleted: sanitizeInt(rawStats.missionsCompleted, def.statistics.missionsCompleted, 0),
    enemiesDefeated: sanitizeInt(rawStats.enemiesDefeated, def.statistics.enemiesDefeated, 0),
  };

  const rawSettings = isPlainRecord(raw.settings) ? raw.settings : emptyRec;
  const pgfLang = getWin()?.PGF?.lang;
  const candidateLang = pgfLang || rawSettings.lang;
  const lang: Language =
    candidateLang === 'ru' || candidateLang === 'en' || candidateLang === 'zh'
      ? candidateLang
      : def.settings.lang;
  const timeOfDay: TimeOfDay =
    rawSettings.timeOfDay === 'day' || rawSettings.timeOfDay === 'night' || rawSettings.timeOfDay === 'sunset'
      ? rawSettings.timeOfDay
      : def.settings.timeOfDay;
  const graphicsQuality: GraphicsQuality =
    rawSettings.graphicsQuality === 'low' ||
    rawSettings.graphicsQuality === 'medium' ||
    rawSettings.graphicsQuality === 'high'
      ? rawSettings.graphicsQuality
      : def.settings.graphicsQuality;

  const rawCam = isPlainRecord(rawSettings.cameraSettings) ? rawSettings.cameraSettings : emptyRec;
  const settings: SaveSettingsV3 = {
    ...rawSettings,
    lang,
    isMuted: typeof rawSettings.isMuted === 'boolean' ? rawSettings.isMuted : def.settings.isMuted,
    musicVolume: isFiniteNumber(rawSettings.musicVolume)
      ? Math.min(1, Math.max(0, rawSettings.musicVolume))
      : def.settings.musicVolume,
    musicMuted:
      typeof rawSettings.musicMuted === 'boolean' ? rawSettings.musicMuted : def.settings.musicMuted,
    timeOfDay,
    graphicsQuality,
    heroVersion: sanitizeHeroVersion(rawSettings.heroVersion, def.settings.heroVersion ?? 'mocap_v2'),
    cameraSettings: {
      invertX:
        typeof rawCam.invertX === 'boolean' ? rawCam.invertX : def.settings.cameraSettings.invertX,
      invertY:
        typeof rawCam.invertY === 'boolean' ? rawCam.invertY : def.settings.cameraSettings.invertY,
      sensitivity: isFiniteNumber(rawCam.sensitivity)
        ? Math.min(2.5, Math.max(0.4, rawCam.sensitivity))
        : def.settings.cameraSettings.sensitivity,
      smoothing:
        typeof rawCam.smoothing === 'boolean'
          ? rawCam.smoothing
          : def.settings.cameraSettings.smoothing,
    },
  };

  const score = sanitizeInt(raw.score, 0, 0);
  const highScore = Math.max(score, sanitizeInt(raw.highScore, 0, 0));

  const out: ShadowNinjaSaveStateV3 = {
    version: 3,
    coins: sanitizeInt(raw.coins, def.coins, 0),
    score,
    highScore,
    level: sanitizeInt(raw.level, def.level, 1),
    xp: sanitizeInt(raw.xp, def.xp, 0),
    skills,
    costumes,
    selectedCostume,
    activeOutfit,
    inventory: {
      shuriken,
      smokeBombs,
      ShinobiBagInventory: bag,
    },
    activeWeapon: sanitizeEquippedWeapon(raw.activeWeapon),
    partsWeapons: sanitizePartialWeapons(raw.partsWeapons),
    playerArmor: sanitizeInt(raw.playerArmor, 0, 0, 100),
    gameMode: sanitizeGameMode(raw.gameMode, 'mission_ch0'),
    ch0Completed: Boolean(raw.ch0Completed),
    dailyRewards: normalizeDailyRewards(
      isPlainRecord(raw.dailyRewards) ? (raw.dailyRewards as Partial<ShadowNinjaSaveState['dailyRewards']>) : undefined
    ),
    achievements: Array.isArray(raw.achievements) ? [...raw.achievements] : [],
    careerHistory: Array.isArray(raw.careerHistory) ? [...raw.careerHistory] : [],
    statistics,
    settings,
    lastUpdated: sanitizeIsoDate(raw.lastUpdated),
  };

  if (typeof raw.playerId === 'string' && raw.playerId.trim().length > 0) {
    out.playerId = raw.playerId.trim();
  }
  if (typeof raw.displayName === 'string' && raw.displayName.trim().length > 0) {
    out.displayName = raw.displayName.trim();
  }
  if (typeof raw.migratedFromV2At === 'string' && Number.isFinite(Date.parse(raw.migratedFromV2At))) {
    out.migratedFromV2At = new Date(Date.parse(raw.migratedFromV2At)).toISOString();
  }

  return out;
}

export function validateShadowNinjaSave(state: unknown): SaveValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!isPlainRecord(state)) {
    return { valid: false, errors: ['Save state must be a non-null plain object'], warnings };
  }

  if (state.version !== 3) {
    errors.push(`Expected version === 3, got ${String(state.version)}`);
  }

  const checkNonNegFinite = (val: unknown, path: string, min = 0) => {
    if (!isFiniteNumber(val)) {
      errors.push(`${path} must be a finite number`);
    } else if (val < min) {
      errors.push(`${path} must be >= ${min}, got ${val}`);
    }
  };

  checkNonNegFinite(state.coins, 'coins', 0);
  checkNonNegFinite(state.score, 'score', 0);
  checkNonNegFinite(state.highScore, 'highScore', 0);
  checkNonNegFinite(state.level, 'level', 1);
  checkNonNegFinite(state.xp, 'xp', 0);
  if (state.playerArmor !== undefined) {
    checkNonNegFinite(state.playerArmor, 'playerArmor', 0);
  }

  if (!isPlainRecord(state.skills)) {
    errors.push('skills must be an object');
  } else {
    for (const k of ['vitality', 'katanaMastery', 'shinobiAgility', 'gearCapacity'] as const) {
      checkNonNegFinite(state.skills[k], `skills.${k}`, 0);
      if (isFiniteNumber(state.skills[k]) && state.skills[k] > 5) {
        warnings.push(`skills.${k} exceeds max level 5`);
      }
    }
  }

  if (!Array.isArray(state.costumes) || state.costumes.length === 0) {
    errors.push('costumes must be a non-empty array');
  }

  if (!isPlainRecord(state.inventory)) {
    errors.push('inventory must be an object');
  } else {
    checkNonNegFinite(state.inventory.shuriken, 'inventory.shuriken', 0);
    checkNonNegFinite(state.inventory.smokeBombs, 'inventory.smokeBombs', 0);
    if (!isPlainRecord(state.inventory.ShinobiBagInventory)) {
      errors.push('inventory.ShinobiBagInventory must be an object');
    } else {
      for (const [k, v] of Object.entries(state.inventory.ShinobiBagInventory)) {
        checkNonNegFinite(v, `inventory.ShinobiBagInventory.${k}`, 0);
      }
    }
  }

  if (state.activeWeapon !== undefined && state.activeWeapon !== null) {
    if (!isPlainRecord(state.activeWeapon)) {
      errors.push('activeWeapon must be an object or null');
    } else {
      if (
        typeof state.activeWeapon.type !== 'string' ||
        !VALID_WEAPONS.includes(state.activeWeapon.type as EnemyWeaponType)
      ) {
        errors.push('activeWeapon.type is invalid');
      }
      checkNonNegFinite(state.activeWeapon.charges, 'activeWeapon.charges', 0);
      checkNonNegFinite(state.activeWeapon.maxCharges, 'activeWeapon.maxCharges', 1);
    }
  }

  if (state.partsWeapons !== undefined) {
    if (!isPlainRecord(state.partsWeapons)) {
      errors.push('partsWeapons must be an object');
    } else {
      for (const [wKey, wVal] of Object.entries(state.partsWeapons)) {
        if (!VALID_WEAPONS.includes(wKey as EnemyWeaponType)) {
          warnings.push(`partsWeapons contains unknown key ${wKey}`);
          continue;
        }
        if (!isPlainRecord(wVal)) {
          errors.push(`partsWeapons.${wKey} must be an object`);
        } else {
          checkNonNegFinite(wVal.charges, `partsWeapons.${wKey}.charges`, 0);
          checkNonNegFinite(wVal.maxCharges, `partsWeapons.${wKey}.maxCharges`, 1);
        }
      }
    }
  }

  if (typeof state.ch0Completed !== 'boolean') {
    errors.push('ch0Completed must be a boolean');
  }

  if (!Array.isArray(state.achievements)) {
    errors.push('achievements must be an array');
  }
  if (!Array.isArray(state.careerHistory)) {
    errors.push('careerHistory must be an array');
  }

  if (!isPlainRecord(state.statistics)) {
    errors.push('statistics must be an object');
  } else {
    checkNonNegFinite(state.statistics.totalCoinsEarned, 'statistics.totalCoinsEarned', 0);
    checkNonNegFinite(state.statistics.missionsCompleted, 'statistics.missionsCompleted', 0);
    checkNonNegFinite(state.statistics.enemiesDefeated, 'statistics.enemiesDefeated', 0);
  }

  if (!isPlainRecord(state.settings)) {
    errors.push('settings must be an object');
  } else {
    checkNonNegFinite(state.settings.musicVolume, 'settings.musicVolume', 0);
    if (!isPlainRecord(state.settings.cameraSettings)) {
      errors.push('settings.cameraSettings must be an object');
    } else {
      checkNonNegFinite(state.settings.cameraSettings.sensitivity, 'settings.cameraSettings.sensitivity', 0.1);
    }
  }

  if (typeof state.lastUpdated !== 'string' || !Number.isFinite(Date.parse(state.lastUpdated))) {
    errors.push('lastUpdated must be a valid ISO date string');
  }

  try {
    const serialized = JSON.stringify(state);
    if (serialized.length > MAX_SAVE_BYTES) {
      errors.push(`Save payload exceeds ${MAX_SAVE_BYTES} bytes`);
    }
  } catch {
    errors.push('Save state is not JSON-serializable');
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
  };
}

function unwrapV2Envelope(raw: unknown): Record<string, unknown> | null {
  if (!isPlainRecord(raw)) return null;
  if (raw.schemaVersion === 2 && (isPlainRecord(raw.payload) || isPlainRecord(raw.state))) {
    return (isPlainRecord(raw.payload) ? raw.payload : raw.state) as Record<string, unknown>;
  }
  return raw;
}

export function migrateShadowNinjaSaveV2ToV3(oldSave: unknown): ShadowNinjaSaveStateV3 {
  const unwrapped = unwrapV2Envelope(oldSave);
  if (!unwrapped) {
    return createDefaultSaveStateV3();
  }

  // Re-migration guard: if already v3, preserve it instead of re-migrating over v3 fields
  if (unwrapped.version === 3) {
    return sanitizeSaveStateV3(unwrapped as Partial<ShadowNinjaSaveStateV3>);
  }

  const def = createDefaultSaveStateV3();
  const migrationIso = new Date().toISOString();

  const rawBag = isPlainRecord(unwrapped.bag)
    ? unwrapped.bag
    : isPlainRecord(unwrapped.inventory) && isPlainRecord(unwrapped.inventory.ShinobiBagInventory)
    ? unwrapped.inventory.ShinobiBagInventory
    : undefined;

  const rawInv = isPlainRecord(unwrapped.inventory) ? unwrapped.inventory : undefined;
  const rawStats = isPlainRecord(unwrapped.statistics) ? unwrapped.statistics : undefined;
  const rawSettings = isPlainRecord(unwrapped.settings) ? unwrapped.settings : undefined;

  const rawCostumes = Array.isArray(unwrapped.unlockedSuits)
    ? unwrapped.unlockedSuits
    : Array.isArray(unwrapped.costumes)
    ? unwrapped.costumes
    : def.costumes;

  const selectedCostume =
    (typeof unwrapped.activeSuit === 'string' && unwrapped.activeSuit) ||
    (typeof unwrapped.selectedCostume === 'string' && unwrapped.selectedCostume) ||
    def.selectedCostume;

  const shurikenVal =
    rawInv && isFiniteNumber(rawInv.shuriken)
      ? rawInv.shuriken
      : isFiniteNumber(unwrapped.shurikens)
      ? unwrapped.shurikens
      : def.inventory.shuriken;

  const smokeVal =
    rawInv && isFiniteNumber(rawInv.smokeBombs)
      ? rawInv.smokeBombs
      : isFiniteNumber(unwrapped.smokeBombs)
      ? unwrapped.smokeBombs
      : def.inventory.smokeBombs;

  const lastUpdated =
    typeof unwrapped.lastUpdated === 'string'
      ? sanitizeIsoDate(unwrapped.lastUpdated, migrationIso)
      : isFiniteNumber(unwrapped.savedAt)
      ? sanitizeIsoDate(unwrapped.savedAt, migrationIso)
      : migrationIso;

  const candidate: Partial<ShadowNinjaSaveStateV3> = {
    version: 3,
    playerId: typeof unwrapped.playerId === 'string' ? unwrapped.playerId : undefined,
    displayName: typeof unwrapped.displayName === 'string' ? unwrapped.displayName : undefined,
    coins: isFiniteNumber(unwrapped.coins) ? unwrapped.coins : def.coins,
    score: isFiniteNumber(unwrapped.score) ? unwrapped.score : def.score,
    highScore: isFiniteNumber(unwrapped.highScore) ? unwrapped.highScore : def.highScore,
    level: isFiniteNumber(unwrapped.level) ? unwrapped.level : def.level,
    xp: isFiniteNumber(unwrapped.xp) ? unwrapped.xp : def.xp,
    skills: sanitizeSkills(unwrapped.skills, def.skills),
    costumes: rawCostumes as SuitType[],
    selectedCostume: selectedCostume as SuitType,
    activeOutfit:
      unwrapped.activeOutfit === 'street_hoodie' || unwrapped.activeOutfit === 'latex'
        ? unwrapped.activeOutfit
        : def.activeOutfit,
    inventory: {
      shuriken: sanitizeInt(shurikenVal, def.inventory.shuriken, 0),
      smokeBombs: sanitizeInt(smokeVal, def.inventory.smokeBombs, 0),
      ShinobiBagInventory: sanitizeBagInventory(rawBag),
    },
    activeWeapon: sanitizeEquippedWeapon(unwrapped.activeWeapon),
    partsWeapons: sanitizePartialWeapons(unwrapped.partsWeapons ?? unwrapped.partialWeapons),
    playerArmor: isFiniteNumber(unwrapped.playerArmor) ? unwrapped.playerArmor : 0,
    gameMode: sanitizeGameMode(unwrapped.gameMode, 'mission_ch0'),
    ch0Completed: Boolean(unwrapped.ch0Completed),
    dailyRewards: normalizeDailyRewards(
      isPlainRecord(unwrapped.dailyRewards)
        ? (unwrapped.dailyRewards as Partial<ShadowNinjaSaveState['dailyRewards']>)
        : undefined
    ),
    achievements: Array.isArray(unwrapped.achievements) ? unwrapped.achievements : [],
    careerHistory: Array.isArray(unwrapped.careerHistory) ? unwrapped.careerHistory : [],
    statistics: {
      ...(rawStats || {}),
      totalCoinsEarned: isFiniteNumber(rawStats?.totalCoinsEarned)
        ? rawStats.totalCoinsEarned
        : isFiniteNumber(unwrapped.totalCoinsEarned)
        ? unwrapped.totalCoinsEarned
        : def.statistics.totalCoinsEarned,
      missionsCompleted: isFiniteNumber(rawStats?.missionsCompleted)
        ? rawStats.missionsCompleted
        : isFiniteNumber(unwrapped.missionsCompleted)
        ? unwrapped.missionsCompleted
        : def.statistics.missionsCompleted,
      enemiesDefeated: isFiniteNumber(rawStats?.enemiesDefeated)
        ? rawStats.enemiesDefeated
        : isFiniteNumber(unwrapped.enemiesDefeated)
        ? unwrapped.enemiesDefeated
        : def.statistics.enemiesDefeated,
    },
    settings: {
      ...(rawSettings || {}),
      lang: ((rawSettings?.lang ?? unwrapped.lang) as Language) || def.settings.lang,
      isMuted:
        typeof rawSettings?.isMuted === 'boolean'
          ? rawSettings.isMuted
          : typeof unwrapped.isMuted === 'boolean'
          ? unwrapped.isMuted
          : def.settings.isMuted,
      musicVolume: isFiniteNumber(rawSettings?.musicVolume)
        ? rawSettings.musicVolume
        : isFiniteNumber(unwrapped.musicVolume)
        ? unwrapped.musicVolume
        : def.settings.musicVolume,
      musicMuted:
        typeof rawSettings?.musicMuted === 'boolean'
          ? rawSettings.musicMuted
          : typeof unwrapped.musicMuted === 'boolean'
          ? unwrapped.musicMuted
          : def.settings.musicMuted,
      timeOfDay:
        ((rawSettings?.timeOfDay ?? unwrapped.timeOfDay) as TimeOfDay) || def.settings.timeOfDay,
      graphicsQuality:
        ((rawSettings?.graphicsQuality ?? unwrapped.graphicsQuality) as GraphicsQuality) ||
        def.settings.graphicsQuality,
      heroVersion: sanitizeHeroVersion(
        rawSettings?.heroVersion ?? unwrapped.heroVersion,
        def.settings.heroVersion ?? 'mocap_v2'
      ),
      cameraSettings: isPlainRecord(rawSettings?.cameraSettings)
        ? (rawSettings.cameraSettings as unknown as SaveSettingsV3['cameraSettings'])
        : isPlainRecord(unwrapped.cameraSettings)
        ? (unwrapped.cameraSettings as unknown as SaveSettingsV3['cameraSettings'])
        : def.settings.cameraSettings,
    },
    lastUpdated,
    migratedFromV2At: migrationIso,
  };

  return sanitizeSaveStateV3(candidate);
}

function readExistingV3FromStorage(): ShadowNinjaSaveStateV3 | null {
  const rawPrimary = safeGetStorage(SAVE_V3_KEY);
  if (rawPrimary) {
    try {
      const parsed = JSON.parse(rawPrimary);
      if (isPlainRecord(parsed) && parsed.version === 3) {
        return sanitizeSaveStateV3(parsed as Partial<ShadowNinjaSaveStateV3>);
      }
      // Unrecognized v3 payload shape -> quarantine safely
      safeSetStorage(SAVE_V3_BACKUP_KEY, rawPrimary);
      safeRemoveStorage(SAVE_V3_KEY);
    } catch {
      // Corrupt v3 JSON -> quarantine for recovery without crashing
      safeSetStorage(SAVE_V3_BACKUP_KEY, rawPrimary);
      safeRemoveStorage(SAVE_V3_KEY);
    }
  }

  const rawTmp = safeGetStorage(SAVE_V3_TMP_KEY);
  if (rawTmp) {
    try {
      const parsedTmp = JSON.parse(rawTmp);
      if (isPlainRecord(parsedTmp) && parsedTmp.version === 3) {
        const sanitized = sanitizeSaveStateV3(parsedTmp as Partial<ShadowNinjaSaveStateV3>);
        safeSetStorage(SAVE_V3_KEY, JSON.stringify(sanitized));
        safeRemoveStorage(SAVE_V3_TMP_KEY);
        return sanitized;
      }
    } catch {
      safeRemoveStorage(SAVE_V3_TMP_KEY);
    }
  }

  return null;
}

function readRawV2Candidate(): { rawString: string | null; parsed: unknown | null } {
  const rawV2Str = safeGetStorage(SAVE_V2_KEY);
  if (rawV2Str) {
    try {
      return { rawString: rawV2Str, parsed: JSON.parse(rawV2Str) };
    } catch {
      // Fall through to SDK/backup check
    }
  }
  const sdkLoaded = getWin()?.PGF?.load?.();
  if (sdkLoaded && isPlainRecord(sdkLoaded)) {
    return { rawString: null, parsed: sdkLoaded };
  }
  const rawBackup = safeGetStorage(SAVE_V2_PRE_V3_BACKUP_KEY);
  if (rawBackup) {
    try {
      return { rawString: rawBackup, parsed: JSON.parse(rawBackup) };
    } catch {
      // ignore
    }
  }
  return { rawString: null, parsed: null };
}

export function saveShadowNinjaSave(state: ShadowNinjaSaveStateV3): boolean {
  const next = sanitizeSaveStateV3({
    ...state,
    version: 3,
    lastUpdated: new Date().toISOString(),
  });
  const validation = validateShadowNinjaSave(next);
  if (!validation.valid) {
    return false;
  }

  let json: string;
  try {
    json = JSON.stringify(next);
  } catch {
    return false;
  }

  if (json.length > MAX_SAVE_BYTES) {
    return false;
  }

  // Two-phase atomic SafeSave v3 write: -tmp -> verify -> primary -> cleanup -tmp
  if (!safeSetStorage(SAVE_V3_TMP_KEY, json)) {
    return false;
  }

  try {
    const roundTrip = JSON.parse(safeGetStorage(SAVE_V3_TMP_KEY) || '');
    if (!isPlainRecord(roundTrip) || roundTrip.version !== 3) {
      safeRemoveStorage(SAVE_V3_TMP_KEY);
      return false;
    }
  } catch {
    safeRemoveStorage(SAVE_V3_TMP_KEY);
    return false;
  }

  const committed = safeSetStorage(SAVE_V3_KEY, json);
  if (committed) {
    safeRemoveStorage(SAVE_V3_TMP_KEY);
  }
  return committed;
}

export function migrateShadowNinjaSave(): ShadowNinjaSaveStateV3 {
  const existingV3 = readExistingV3FromStorage();
  if (existingV3) {
    return existingV3;
  }

  const { rawString, parsed } = readRawV2Candidate();
  if (parsed) {
    if (rawString && !safeGetStorage(SAVE_V2_PRE_V3_BACKUP_KEY)) {
      safeSetStorage(SAVE_V2_PRE_V3_BACKUP_KEY, rawString);
    }
    const migrated = migrateShadowNinjaSaveV2ToV3(parsed);
    saveShadowNinjaSave(migrated);
    console.info(
      `[SafeSave v3] Migrated v2 save to v3 (level=${migrated.level}, costumes=${migrated.costumes.length}, ch0Completed=${migrated.ch0Completed})`
    );
    return migrated;
  }

  const fresh = createDefaultSaveStateV3();
  saveShadowNinjaSave(fresh);
  return fresh;
}

export function loadShadowNinjaSave(): ShadowNinjaSaveStateV3 {
  const existingV3 = readExistingV3FromStorage();
  if (existingV3) {
    safeRemoveStorage('ninja_hero_lab_rig_init_v1');
    const rawVer = existingV3.settings.heroVersion as string | undefined;
    if (rawVer === 'scratch_v3' || rawVer === 'lab_rig') {
      const reverted: ShadowNinjaSaveStateV3 = {
        ...existingV3,
        settings: { ...existingV3.settings, heroVersion: 'mocap_v2' },
      };
      safeSetStorage(HERO_VERSION_STORAGE_KEY, 'mocap_v2');
      saveShadowNinjaSave(reverted);
      return reverted;
    }
    return existingV3;
  }
  return migrateShadowNinjaSave();
}

export function mergeShadowNinjaSyncPatch(
  current: ShadowNinjaSaveStateV3,
  incoming: unknown
): ShadowNinjaSaveStateV3 {
  const unwrapped = unwrapV2Envelope(incoming);
  if (!unwrapped) {
    return current;
  }

  const patchInv = isPlainRecord(unwrapped.inventory) ? unwrapped.inventory : undefined;
  const patchBag = isPlainRecord(patchInv?.ShinobiBagInventory)
    ? patchInv.ShinobiBagInventory
    : isPlainRecord(unwrapped.bag)
    ? unwrapped.bag
    : undefined;
  const patchStats = isPlainRecord(unwrapped.statistics) ? unwrapped.statistics : undefined;
  const patchSettings = isPlainRecord(unwrapped.settings) ? unwrapped.settings : undefined;
  const patchCam = isPlainRecord(patchSettings?.cameraSettings)
    ? patchSettings.cameraSettings
    : isPlainRecord(unwrapped.cameraSettings)
    ? unwrapped.cameraSettings
    : undefined;

  const mergedSkills = isPlainRecord(unwrapped.skills)
    ? sanitizeSkills({ ...current.skills, ...unwrapped.skills }, current.skills)
    : current.skills;

  const mergedCostumes = Array.isArray(unwrapped.costumes)
    ? (unwrapped.costumes as SuitType[])
    : Array.isArray(unwrapped.unlockedSuits)
    ? (unwrapped.unlockedSuits as SuitType[])
    : current.costumes;

  const mergedSelectedCostume =
    typeof unwrapped.selectedCostume === 'string'
      ? (unwrapped.selectedCostume as SuitType)
      : typeof unwrapped.activeSuit === 'string'
      ? (unwrapped.activeSuit as SuitType)
      : current.selectedCostume;

  const merged: Partial<ShadowNinjaSaveStateV3> = {
    ...current,
    version: 3,
    playerId:
      typeof unwrapped.playerId === 'string' && unwrapped.playerId.trim().length > 0
        ? unwrapped.playerId
        : current.playerId,
    displayName:
      typeof unwrapped.displayName === 'string' && unwrapped.displayName.trim().length > 0
        ? unwrapped.displayName
        : current.displayName,
    coins: isFiniteNumber(unwrapped.coins) ? unwrapped.coins : current.coins,
    score: isFiniteNumber(unwrapped.score) ? unwrapped.score : current.score,
    highScore: isFiniteNumber(unwrapped.highScore)
      ? Math.max(current.highScore, unwrapped.highScore)
      : current.highScore,
    level: isFiniteNumber(unwrapped.level) ? unwrapped.level : current.level,
    xp: isFiniteNumber(unwrapped.xp) ? unwrapped.xp : current.xp,
    skills: mergedSkills,
    costumes: mergedCostumes,
    selectedCostume: mergedSelectedCostume,
    activeOutfit:
      unwrapped.activeOutfit === 'street_hoodie' || unwrapped.activeOutfit === 'latex'
        ? unwrapped.activeOutfit
        : current.activeOutfit,
    inventory: {
      shuriken:
        patchInv && isFiniteNumber(patchInv.shuriken)
          ? patchInv.shuriken
          : isFiniteNumber(unwrapped.shurikens)
          ? unwrapped.shurikens
          : current.inventory.shuriken,
      smokeBombs:
        patchInv && isFiniteNumber(patchInv.smokeBombs)
          ? patchInv.smokeBombs
          : isFiniteNumber(unwrapped.smokeBombs)
          ? unwrapped.smokeBombs
          : current.inventory.smokeBombs,
      ShinobiBagInventory: patchBag
        ? sanitizeBagInventory({ ...current.inventory.ShinobiBagInventory, ...patchBag })
        : current.inventory.ShinobiBagInventory,
    },
    activeWeapon:
      unwrapped.activeWeapon !== undefined
        ? sanitizeEquippedWeapon(unwrapped.activeWeapon)
        : current.activeWeapon,
    partsWeapons:
      unwrapped.partsWeapons !== undefined || unwrapped.partialWeapons !== undefined
        ? sanitizePartialWeapons({
            ...(current.partsWeapons || {}),
            ...(isPlainRecord(unwrapped.partsWeapons)
              ? unwrapped.partsWeapons
              : isPlainRecord(unwrapped.partialWeapons)
              ? unwrapped.partialWeapons
              : {}),
          })
        : current.partsWeapons,
    playerArmor: isFiniteNumber(unwrapped.playerArmor)
      ? unwrapped.playerArmor
      : current.playerArmor,
    gameMode:
      unwrapped.gameMode !== undefined
        ? sanitizeGameMode(unwrapped.gameMode, (current.gameMode as GameModeId) || 'mission_ch0')
        : current.gameMode,
    ch0Completed:
      typeof unwrapped.ch0Completed === 'boolean' ? unwrapped.ch0Completed : current.ch0Completed,
    dailyRewards: isPlainRecord(unwrapped.dailyRewards)
      ? normalizeDailyRewards(unwrapped.dailyRewards as Partial<ShadowNinjaSaveState['dailyRewards']>)
      : current.dailyRewards,
    achievements: Array.isArray(unwrapped.achievements)
      ? unwrapped.achievements
      : current.achievements,
    careerHistory: Array.isArray(unwrapped.careerHistory)
      ? unwrapped.careerHistory
      : current.careerHistory,
    statistics: {
      ...current.statistics,
      ...(patchStats || {}),
      totalCoinsEarned: isFiniteNumber(patchStats?.totalCoinsEarned)
        ? patchStats.totalCoinsEarned
        : isFiniteNumber(unwrapped.totalCoinsEarned)
        ? unwrapped.totalCoinsEarned
        : current.statistics.totalCoinsEarned,
      missionsCompleted: isFiniteNumber(patchStats?.missionsCompleted)
        ? patchStats.missionsCompleted
        : isFiniteNumber(unwrapped.missionsCompleted)
        ? unwrapped.missionsCompleted
        : current.statistics.missionsCompleted,
      enemiesDefeated: isFiniteNumber(patchStats?.enemiesDefeated)
        ? patchStats.enemiesDefeated
        : isFiniteNumber(unwrapped.enemiesDefeated)
        ? unwrapped.enemiesDefeated
        : current.statistics.enemiesDefeated,
    },
    settings: {
      ...current.settings,
      ...(patchSettings || {}),
      lang:
        ((patchSettings?.lang ?? unwrapped.lang) as Language) || current.settings.lang,
      isMuted:
        typeof patchSettings?.isMuted === 'boolean'
          ? patchSettings.isMuted
          : typeof unwrapped.isMuted === 'boolean'
          ? unwrapped.isMuted
          : current.settings.isMuted,
      musicVolume: isFiniteNumber(patchSettings?.musicVolume)
        ? patchSettings.musicVolume
        : isFiniteNumber(unwrapped.musicVolume)
        ? unwrapped.musicVolume
        : current.settings.musicVolume,
      musicMuted:
        typeof patchSettings?.musicMuted === 'boolean'
          ? patchSettings.musicMuted
          : typeof unwrapped.musicMuted === 'boolean'
          ? unwrapped.musicMuted
          : current.settings.musicMuted,
      timeOfDay:
        ((patchSettings?.timeOfDay ?? unwrapped.timeOfDay) as TimeOfDay) ||
        current.settings.timeOfDay,
      graphicsQuality:
        ((patchSettings?.graphicsQuality ?? unwrapped.graphicsQuality) as GraphicsQuality) ||
        current.settings.graphicsQuality,
      heroVersion: sanitizeHeroVersion(
        patchSettings?.heroVersion ?? unwrapped.heroVersion,
        current.settings.heroVersion ?? 'mocap_v2'
      ),
      cameraSettings: {
        ...current.settings.cameraSettings,
        ...(patchCam
          ? {
              invertX:
                typeof patchCam.invertX === 'boolean'
                  ? patchCam.invertX
                  : current.settings.cameraSettings.invertX,
              invertY:
                typeof patchCam.invertY === 'boolean'
                  ? patchCam.invertY
                  : current.settings.cameraSettings.invertY,
              sensitivity: isFiniteNumber(patchCam.sensitivity)
                ? patchCam.sensitivity
                : current.settings.cameraSettings.sensitivity,
              smoothing:
                typeof patchCam.smoothing === 'boolean'
                  ? patchCam.smoothing
                  : current.settings.cameraSettings.smoothing,
            }
          : {}),
      },
    },
    lastUpdated: new Date().toISOString(),
    migratedFromV2At: current.migratedFromV2At,
  };

  return sanitizeSaveStateV3(merged);
}

export function resetShadowNinjaSave(confirmed = false): ShadowNinjaSaveStateV3 {
  if (confirmed !== true) {
    return loadShadowNinjaSave();
  }

  getWin()?.PGF?.clear?.();

  const keysToDelete = [
    SAVE_V3_KEY,
    SAVE_V3_TMP_KEY,
    SAVE_V3_BACKUP_KEY,
    SAVE_V2_KEY,
    SAVE_V2_TMP_KEY,
    SAVE_V2_CORRUPT_BACKUP_KEY,
    SAVE_V2_PRE_V3_BACKUP_KEY,
    ...LEGACY_NINJA_KEYS,
  ];
  for (const key of keysToDelete) {
    safeRemoveStorage(key);
  }

  const fresh = createDefaultSaveStateV3();
  saveShadowNinjaSave(fresh);
  return fresh;
}

export function toSaveStateV2Compat(v3: ShadowNinjaSaveStateV3): ShadowNinjaSaveState {
  const s = sanitizeSaveStateV3(v3);
  return {
    coins: s.coins,
    totalCoinsEarned: s.statistics.totalCoinsEarned,
    score: s.score,
    highScore: s.highScore,
    level: s.level,
    xp: s.xp,
    missionsCompleted: s.statistics.missionsCompleted,
    enemiesDefeated: s.statistics.enemiesDefeated,
    unlockedSuits: s.costumes,
    activeSuit: s.selectedCostume ?? 'shadow',
    activeOutfit: s.activeOutfit,
    skills: {
      vitality: s.skills.vitality,
      katanaMastery: s.skills.katanaMastery,
      shinobiAgility: s.skills.shinobiAgility,
      gearCapacity: s.skills.gearCapacity,
    },
    shurikens: s.inventory.shuriken,
    smokeBombs: s.inventory.smokeBombs,
    bag: s.inventory.ShinobiBagInventory,
    dailyRewards: s.dailyRewards ?? createDefaultDailyRewards(),
    lang: s.settings.lang,
    isMuted: s.settings.isMuted,
    musicVolume: s.settings.musicVolume,
    musicMuted: s.settings.musicMuted,
    timeOfDay: s.settings.timeOfDay,
    graphicsQuality: s.settings.graphicsQuality,
    heroVersion: s.settings.heroVersion ?? 'mocap_v2',
    cameraSettings: s.settings.cameraSettings,
    savedAt: Date.parse(s.lastUpdated) || Date.now(),
  };
}

export function loadGameState(): ShadowNinjaSaveState {
  return toSaveStateV2Compat(loadShadowNinjaSave());
}

export function saveGameState(state: ShadowNinjaSaveState | ShadowNinjaSaveStateV3): boolean {
  if (isPlainRecord(state) && state.version === 3) {
    const v3Ok = saveShadowNinjaSave(state as ShadowNinjaSaveStateV3);
    getWin()?.PGF?.save?.(toSaveStateV2Compat(state as ShadowNinjaSaveStateV3));
    return v3Ok;
  }
  const current = loadShadowNinjaSave();
  const next = mergeShadowNinjaSyncPatch(current, state);
  const v3Ok = saveShadowNinjaSave(next);
  getWin()?.PGF?.save?.(toSaveStateV2Compat(next));
  return v3Ok;
}

export function resetGameProgress(): ShadowNinjaSaveState {
  return toSaveStateV2Compat(resetShadowNinjaSave(true));
}

export function getShadowNinjaSaveDiagnostics(): SaveDiagnosticsV3 {
  const rawV3 = safeGetStorage(SAVE_V3_KEY);
  const sizeBytes = rawV3 ? rawV3.length : 0;
  let parsed: unknown = null;
  if (rawV3) {
    try {
      parsed = JSON.parse(rawV3);
    } catch {
      parsed = null;
    }
  }
  const validation = validateShadowNinjaSave(parsed);
  const rec = isPlainRecord(parsed) ? parsed : {};
  const skills = isPlainRecord(rec.skills) ? rec.skills : {};
  const inv = isPlainRecord(rec.inventory) ? rec.inventory : {};

  return {
    version: typeof rec.version === 'number' ? rec.version : null,
    lastUpdated: typeof rec.lastUpdated === 'string' ? rec.lastUpdated : null,
    sizeBytes,
    storageKey: SAVE_V3_KEY,
    keyFieldsPresent: {
      coins: isFiniteNumber(rec.coins),
      score: isFiniteNumber(rec.score),
      highScore: isFiniteNumber(rec.highScore),
      level: isFiniteNumber(rec.level),
      xp: isFiniteNumber(rec.xp),
      skills: isPlainRecord(rec.skills),
      shinobiAgility: isFiniteNumber(skills.shinobiAgility),
      costumes: Array.isArray(rec.costumes),
      inventory: isPlainRecord(rec.inventory),
      ShinobiBagInventory: isPlainRecord(inv.ShinobiBagInventory),
      activeWeapon: rec.activeWeapon !== undefined,
      partsWeapons: isPlainRecord(rec.partsWeapons),
      playerArmor: isFiniteNumber(rec.playerArmor),
      gameMode: typeof rec.gameMode === 'string',
      ch0Completed: typeof rec.ch0Completed === 'boolean',
      dailyRewards: isPlainRecord(rec.dailyRewards),
      settings: isPlainRecord(rec.settings),
      statistics: isPlainRecord(rec.statistics),
    },
    validation,
    migratedFromV2: typeof rec.migratedFromV2At === 'string',
    migratedFromV2At: typeof rec.migratedFromV2At === 'string' ? rec.migratedFromV2At : null,
    v2BackupPresent: Boolean(
      safeGetStorage(SAVE_V2_PRE_V3_BACKUP_KEY) || safeGetStorage(SAVE_V2_KEY)
    ),
  };
}

function isDevEnvironment(): boolean {
  try {
    return Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
  } catch {
    return false;
  }
}

if (isDevEnvironment()) {
  const win = getWin() as (Window & { __SHADOW_NINJA_SAVE_DIAGNOSTICS__?: typeof getShadowNinjaSaveDiagnostics }) | undefined;
  if (win) {
    win.__SHADOW_NINJA_SAVE_DIAGNOSTICS__ = getShadowNinjaSaveDiagnostics;
  }
}
