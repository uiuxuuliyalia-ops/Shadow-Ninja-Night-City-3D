import type { Language } from '../game/localization';
import type { OutfitMode, SuitType } from '../game/NinjaModel';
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
  cameraSettings: CameraSettingsState;
  savedAt: number;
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
  onSync: (cb: (data: Partial<ShadowNinjaSaveState>) => void) => () => void;
  onRemoteSync: (cb: (data: Partial<ShadowNinjaSaveState>) => void) => () => void;
  onAdReward: (cb: (msg: { placement?: string; amount?: number }) => void) => () => void;
  onPurchaseComplete: (cb: (msg: { packId?: string; coins?: number }) => void) => () => void;
  tr: (key: string, fallback?: string) => string;
  addDict: (dict: Record<string, Record<string, string>>) => void;
  save: (data: ShadowNinjaSaveState, options?: { silentPortal?: boolean }) => boolean;
  load: () => Partial<ShadowNinjaSaveState> | null;
  clear: () => void;
  registerAutoSave: (getter: () => ShadowNinjaSaveState | null) => void;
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
