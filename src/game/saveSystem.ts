/**
 * SafeSave v2 & Economy Configuration for Shadow Ninja: Night City.
 * Integrates seamlessly with window.PGF (public/games/pgf-sdk.js).
 */
import type { Language } from './localization';
import type { OutfitMode, SuitType } from './NinjaModel';
import type { TimeOfDay, GraphicsQuality } from './GameMenu';
import type {
  ShadowNinjaSaveState,
  ShinobiBagInventory,
  SkillKey,
  SkillLevels,
  UsdCoinPack,
} from '../types/pgf';
import { createDefaultDailyRewards, normalizeDailyRewards } from './dailyRewards';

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

export function getMaxGearStats(skills: SkillLevels): { maxWebFluid: number; maxShurikens: number; maxSmokeBombs: number } {
  const rank = Math.min(5, Math.max(0, skills.gearCapacity || 0));
  return {
    maxWebFluid: 6 + rank,
    maxShurikens: 18 + rank * 3,
    maxSmokeBombs: 5 + rank,
  };
}

function readLegacyString(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function detectInitialLang(): Language {
  if (window.PGF?.lang) return window.PGF.lang;
  const legacy = readLegacyString('ninja_lang') || readLegacyString('spidey_lang');
  if (legacy === 'ru' || legacy === 'en' || legacy === 'zh') return legacy;
  return 'ru';
}

export function createDefaultSaveState(): ShadowNinjaSaveState {
  const legacySuit = readLegacyString('ninja_suit') as SuitType | null;
  const validSuits: SuitType[] = ['shadow', 'ronin', 'ghost', 'oni', 'neon'];
  const activeSuit: SuitType = legacySuit && validSuits.includes(legacySuit) ? legacySuit : 'shadow';
  const unlockedSuits: SuitType[] = activeSuit === 'shadow' ? ['shadow'] : ['shadow', activeSuit];

  const legacyQual = readLegacyString('ninja_quality');
  const graphicsQuality: GraphicsQuality =
    legacyQual === 'low' || legacyQual === 'medium' || legacyQual === 'high' ? legacyQual : 'high';

  const legacySens = parseFloat(readLegacyString('ninja_cam_sens') || '1.0');

  const legacyOutfit = readLegacyString('ninja_outfit') as OutfitMode | null;
  const activeOutfit: OutfitMode =
    legacyOutfit === 'street_hoodie' || legacyOutfit === 'latex' ? legacyOutfit : 'latex';

  return {
    coins: 100, // Starter coin pouch so new players can experience upgrades right away
    totalCoinsEarned: 100,
    score: 0,
    highScore: 0,
    level: 1,
    xp: 0,
    missionsCompleted: 0,
    enemiesDefeated: 0,
    unlockedSuits,
    activeSuit,
    activeOutfit,
    skills: {
      vitality: 0,
      katanaMastery: 0,
      shinobiAgility: 0,
      gearCapacity: 0,
    },
    shurikens: 12,
    smokeBombs: 3,
    bag: createDefaultBag(),
    dailyRewards: createDefaultDailyRewards(),
    lang: detectInitialLang(),
    isMuted: false,
    musicVolume: 0.55,
    musicMuted: false,
    timeOfDay: 'sunset',
    graphicsQuality,
    cameraSettings: {
      invertX: readLegacyString('ninja_invert_x') === 'true',
      invertY: readLegacyString('ninja_invert_y') === 'true',
      sensitivity: Number.isFinite(legacySens) ? Math.min(2.5, Math.max(0.4, legacySens)) : 1.0,
      smoothing: readLegacyString('ninja_cam_smooth') !== 'false',
    },
    savedAt: Date.now(),
  };
}

export function normalizeSaveState(raw: Partial<ShadowNinjaSaveState> | null | undefined): ShadowNinjaSaveState {
  const def = createDefaultSaveState();
  if (!raw || typeof raw !== 'object') return def;

  const validSuits: SuitType[] = ['shadow', 'ronin', 'ghost', 'oni', 'neon'];
  const unlockedRaw = Array.isArray(raw.unlockedSuits)
    ? raw.unlockedSuits.filter((s): s is SuitType => validSuits.includes(s as SuitType))
    : def.unlockedSuits;
  if (!unlockedRaw.includes('shadow')) unlockedRaw.unshift('shadow');

  const activeSuit: SuitType =
    raw.activeSuit && unlockedRaw.includes(raw.activeSuit) ? raw.activeSuit : 'shadow';
  const activeOutfit: OutfitMode =
    raw.activeOutfit === 'street_hoodie' || raw.activeOutfit === 'latex'
      ? raw.activeOutfit
      : def.activeOutfit;

  const skills: SkillLevels = {
    vitality: Math.min(5, Math.max(0, Number(raw.skills?.vitality ?? def.skills.vitality) || 0)),
    katanaMastery: Math.min(5, Math.max(0, Number(raw.skills?.katanaMastery ?? def.skills.katanaMastery) || 0)),
    shinobiAgility: Math.min(5, Math.max(0, Number(raw.skills?.shinobiAgility ?? def.skills.shinobiAgility) || 0)),
    gearCapacity: Math.min(5, Math.max(0, Number(raw.skills?.gearCapacity ?? def.skills.gearCapacity) || 0)),
  };

  const gearCaps = getMaxGearStats(skills);
  const rawLang = window.PGF?.lang || raw.lang;
  const lang: Language = rawLang === 'ru' || rawLang === 'en' || rawLang === 'zh' ? rawLang : def.lang;
  const tod: TimeOfDay =
    raw.timeOfDay === 'day' || raw.timeOfDay === 'night' || raw.timeOfDay === 'sunset'
      ? raw.timeOfDay
      : def.timeOfDay;
  const qual: GraphicsQuality =
    raw.graphicsQuality === 'low' || raw.graphicsQuality === 'medium' || raw.graphicsQuality === 'high'
      ? raw.graphicsQuality
      : def.graphicsQuality;

  return {
    coins: Math.max(0, Math.floor(Number(raw.coins ?? def.coins) || 0)),
    totalCoinsEarned: Math.max(0, Math.floor(Number(raw.totalCoinsEarned ?? def.totalCoinsEarned) || 0)),
    score: Math.max(0, Math.floor(Number(raw.score ?? 0) || 0)),
    highScore: Math.max(0, Math.floor(Number(raw.highScore ?? 0) || 0)),
    level: Math.max(1, Math.floor(Number(raw.level ?? 1) || 1)),
    xp: Math.max(0, Math.floor(Number(raw.xp ?? 0) || 0)),
    missionsCompleted: Math.max(0, Math.floor(Number(raw.missionsCompleted ?? 0) || 0)),
    enemiesDefeated: Math.max(0, Math.floor(Number(raw.enemiesDefeated ?? 0) || 0)),
    unlockedSuits: Array.from(new Set(unlockedRaw)),
    activeSuit,
    activeOutfit,
    skills,
    shurikens: Math.min(gearCaps.maxShurikens, Math.max(0, Math.floor(Number(raw.shurikens ?? 12) || 0))),
    smokeBombs: Math.min(gearCaps.maxSmokeBombs, Math.max(0, Math.floor(Number(raw.smokeBombs ?? 3) || 0))),
    bag: {
      bats: Math.min(999, Math.max(0, Math.floor(Number(raw.bag?.bats ?? 0) || 0))),
      ninjatos: Math.min(
        999,
        Math.max(
          0,
          Math.floor(
            Number((raw.bag?.ninjatos ?? 0) || 0) +
              Number(((raw.bag as Record<string, unknown> | undefined)?.bladeSeals ?? 0) || 0)
          )
        )
      ),
      rifles: Math.min(999, Math.max(0, Math.floor(Number(raw.bag?.rifles ?? 0) || 0))),
      knuckles: Math.min(999, Math.max(0, Math.floor(Number(raw.bag?.knuckles ?? 0) || 0))),
      healingElixirs: Math.min(999, Math.max(0, Math.floor(Number(raw.bag?.healingElixirs ?? 0) || 0))),
      armorPlates: Math.min(999, Math.max(0, Math.floor(Number(raw.bag?.armorPlates ?? 0) || 0))),
      spareShurikens: Math.min(999, Math.max(0, Math.floor(Number(raw.bag?.spareShurikens ?? 0) || 0))),
      spareSmokeBombs: Math.min(999, Math.max(0, Math.floor(Number(raw.bag?.spareSmokeBombs ?? 0) || 0))),
    },
    dailyRewards: normalizeDailyRewards(raw.dailyRewards),
    lang,
    isMuted: Boolean(raw.isMuted),
    musicVolume: Number.isFinite(Number(raw.musicVolume))
      ? Math.min(1, Math.max(0, Number(raw.musicVolume)))
      : def.musicVolume,
    musicMuted: Boolean(raw.musicMuted),
    timeOfDay: tod,
    graphicsQuality: qual,
    cameraSettings: {
      invertX: Boolean(raw.cameraSettings?.invertX ?? def.cameraSettings.invertX),
      invertY: Boolean(raw.cameraSettings?.invertY ?? def.cameraSettings.invertY),
      sensitivity: Math.min(2.5, Math.max(0.4, Number(raw.cameraSettings?.sensitivity ?? def.cameraSettings.sensitivity) || 1.0)),
      smoothing: raw.cameraSettings?.smoothing !== undefined ? Boolean(raw.cameraSettings.smoothing) : def.cameraSettings.smoothing,
    },
    savedAt: Number(raw.savedAt) || Date.now(),
  };
}

export function loadGameState(): ShadowNinjaSaveState {
  const sdkLoaded = window.PGF?.load?.();
  if (sdkLoaded) {
    return normalizeSaveState(sdkLoaded);
  }
  const defaults = createDefaultSaveState();
  // Persist migrated/default state immediately into SafeSave v2
  window.PGF?.save?.(defaults, { silentPortal: true });
  return defaults;
}

export function saveGameState(state: ShadowNinjaSaveState): boolean {
  const next: ShadowNinjaSaveState = { ...state, savedAt: Date.now() };
  if (window.PGF?.save) {
    return window.PGF.save(next);
  }
  try {
    localStorage.setItem('playgamefree-shadow-ninja-save-v2', JSON.stringify({
      gameId: 'playgamefree-shadow-ninja',
      schemaVersion: 2,
      updatedAt: next.savedAt,
      gameVersion: '1.0.0',
      meta: { hasProgress: true },
      payload: next,
      state: next,
    }));
    return true;
  } catch {
    return false;
  }
}

export function resetGameProgress(): ShadowNinjaSaveState {
  window.PGF?.clear?.();
  const fresh = createDefaultSaveState();
  fresh.coins = 100;
  fresh.totalCoinsEarned = 100;
  fresh.score = 0;
  fresh.highScore = 0;
  fresh.level = 1;
  fresh.xp = 0;
  fresh.missionsCompleted = 0;
  fresh.enemiesDefeated = 0;
  fresh.unlockedSuits = ['shadow'];
  fresh.activeSuit = 'shadow';
  fresh.skills = { vitality: 0, katanaMastery: 0, shinobiAgility: 0, gearCapacity: 0 };
  fresh.shurikens = 12;
  fresh.smokeBombs = 3;
  fresh.bag = createDefaultBag();
  fresh.dailyRewards = createDefaultDailyRewards();
  saveGameState(fresh);
  return fresh;
}
