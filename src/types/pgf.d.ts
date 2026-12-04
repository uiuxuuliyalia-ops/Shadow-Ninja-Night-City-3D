import type { Language } from '../game/localization';
import type { HeroVersion, OutfitMode, SuitType } from '../game/NinjaModel';
import type { TimeOfDay, GraphicsQuality } from '../game/GameMenu';

export type SkillKey = 'vitality' | 'katanaMastery' | 'shinobiAgility' | 'gearCapacity';

export type SkillLevels = Record<SkillKey, number>;

export interface CameraSettingsState {
  invertX: boolean;
  invertY: boolean;
  sensitivity: number;
  smoothing: boolean;
}

export interface DailyRewardsSave {
  streakDay: number;
  lastClaimDate: string | null;
  claimedDays: number[];
  cycleCount: number;
  lastClaimTimestamp: number;
}

export type EnemyWeaponType = 'bat' | 'ninjato' | 'rifle' | 'knuckle';

export type BagItemKey =
  | 'bats'
  | 'ninjatos'
  | 'rifles'
  | 'knuckles'
  | 'healingElixirs'
  | 'armorPlates'
  | 'spareShurikens'
  | 'spareSmokeBombs';

export interface ShinobiBagInventory {
  bats: number;
  ninjatos: number;
  rifles: number;
  knuckles: number;
  healingElixirs: number;
  armorPlates: number;
  spareShurikens: number;
  spareSmokeBombs: number;
}

export type GameModeId = 'mission_ch0' | 'free_modern' | 'free_ancient';

export interface EquippedWeaponSave {
  type: EnemyWeaponType;
  charges: number;
  maxCharges: number;
}

export type PartialWeaponsSave = Partial<
  Record<EnemyWeaponType, { charges: number; maxCharges: number }>
>;

export interface SaveSettingsV3 {
  lang: Language;
  isMuted: boolean;
  musicVolume: number;
  musicMuted: boolean;
  timeOfDay: TimeOfDay;
  graphicsQuality: GraphicsQuality;
  heroVersion?: HeroVersion;
  cameraSettings: CameraSettingsState;
  [key: string]: unknown;
}

export interface SaveStatisticsV3 {
  totalCoinsEarned: number;
  missionsCompleted: number;
  enemiesDefeated: number;
  [key: string]: unknown;
}

export interface ShadowNinjaSaveState {
  coins: number;
  totalCoinsEarned: number;
  score: number;
  highScore: number;
  level: number;
  xp: number;
  missionsCompleted: number;
  enemiesDefeated: number;
  unlockedSuits: SuitType[];
  activeSuit: SuitType;
  activeOutfit: OutfitMode;
  skills: SkillLevels;
  shurikens: number;
  smokeBombs: number;
  bag: ShinobiBagInventory;
  dailyRewards: DailyRewardsSave;
  lang: Language;
  isMuted: boolean;
  musicVolume: number;
  musicMuted: boolean;
  timeOfDay: TimeOfDay;
  graphicsQuality: GraphicsQuality;
  heroVersion?: HeroVersion;
  cameraSettings: CameraSettingsState;
  savedAt: number;
}

export interface ShadowNinjaSaveStateV3 {
  version: 3;
  playerId?: string;
  displayName?: string;

  coins: number;
  score: number;
  highScore: number;
  level: number;
  xp: number;

  skills: Record<string, number> & SkillLevels;
  costumes: SuitType[];
  selectedCostume?: SuitType;
  activeOutfit: OutfitMode;

  inventory: {
    shuriken: number;
    smokeBombs: number;
    ShinobiBagInventory: ShinobiBagInventory;
  };

  activeWeapon?: EquippedWeaponSave | null;
  partsWeapons?: PartialWeaponsSave;
  playerArmor?: number;

  gameMode?: GameModeId | string;
  ch0Completed: boolean;

  dailyRewards?: DailyRewardsSave;
  achievements: unknown[];
  careerHistory: unknown[];
  statistics: SaveStatisticsV3;
  settings: SaveSettingsV3;

  lastUpdated: string;
  migratedFromV2At?: string;
}

export interface SaveValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface SaveDiagnosticsV3 {
  version: number | null;
  lastUpdated: string | null;
  sizeBytes: number;
  storageKey: string;
  keyFieldsPresent: {
    coins: boolean;
    score: boolean;
    highScore: boolean;
    level: boolean;
    xp: boolean;
    skills: boolean;
    shinobiAgility: boolean;
    costumes: boolean;
    inventory: boolean;
    ShinobiBagInventory: boolean;
    activeWeapon: boolean;
    partsWeapons: boolean;
    playerArmor: boolean;
    gameMode: boolean;
    ch0Completed: boolean;
    dailyRewards: boolean;
    settings: boolean;
    statistics: boolean;
  };
  validation: SaveValidationResult;
  migratedFromV2: boolean;
  migratedFromV2At: string | null;
  v2BackupPresent: boolean;
}

export interface UsdCoinPack {
  id: string;
  coins: number;
  priceUsd: number;
  bonusLabel?: string;
}

export interface PgfAdCallbacks {
  adStarted?: () => void;
  adFinished?: () => void;
  adError?: (error?: unknown) => void;
}

export interface PgfPaymentIntent {
  packId: string;
  coins: number;
  priceUsd: number;
  provider: 'stripe' | 'xsolla';
}

export type AnySaveSyncPayload = Partial<ShadowNinjaSaveState> & Partial<ShadowNinjaSaveStateV3>;

export interface PgfSdkApi {
  readonly slug: string;
  readonly gameId: string;
  readonly saveKey: string;
  readonly schemaVersion: number;
  readonly lang: Language;
  getLocale: () => Language;
  setLang: (lang: Language, skipAck?: boolean) => Language;
  setLocale: (lang: Language) => Language;
  onLang: (cb: (lang: Language) => void) => () => void;
  onLocaleChange: (cb: (lang: Language) => void) => () => void;
  onSync: (cb: (data: AnySaveSyncPayload) => void) => () => void;
  onRemoteSync: (cb: (data: AnySaveSyncPayload) => void) => () => void;
  onAdReward: (cb: (msg: { placement?: string; amount?: number }) => void) => () => void;
  onPurchaseComplete: (cb: (msg: { packId?: string; coins?: number }) => void) => () => void;
  tr: (key: string, fallback?: string) => string;
  addDict: (dict: Record<string, Record<string, string>>) => void;
  save: (data: ShadowNinjaSaveState | ShadowNinjaSaveStateV3, options?: { silentPortal?: boolean }) => boolean;
  load: () => AnySaveSyncPayload | null;
  clear: () => void;
  registerAutoSave: (getter: () => ShadowNinjaSaveState | ShadowNinjaSaveStateV3 | null) => void;
  flush: () => void;
  loading: (progress: number, stage?: string) => void;
  ready: () => void;
  started: (mode?: 'continue' | 'new_game' | 'play') => void;
  exit: () => void;
  exitToPortal: () => void;
  ad: {
    requestRewarded: (
      callbacks?: PgfAdCallbacks,
      simulatorTrigger?: (onComplete: () => void, onError: (err?: unknown) => void) => void
    ) => void;
  };
  payments: {
    createSession: (intent: PgfPaymentIntent) => Promise<{
      sessionId: string;
      status: string;
      intent: PgfPaymentIntent;
    }>;
  };
}

declare global {
  interface Window {
    PGF?: PgfSdkApi;
  }
}
