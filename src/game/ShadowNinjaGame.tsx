/**
 * ShadowNinjaGame: Main 3D WebGL game loop, dynamic 3rd-person camera,
 * input bindings (LMB katana combo, F finisher/katana, RMB kunai/kaginawa),
 * shinobi rig, and luxury compact obsidian HUD.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { createGlobalSkyAndStars, createNightReflectionEnvMap } from './NightSkyEnvironment';
import { HeroVersion, NinjaCharacter, NinjaBiomechanicsContext, OutfitMode, SuitType } from './NinjaModel';
import { CityGenerator, BuildingData } from './CityGenerator';
import { Chapter0SpireScene, Ch0FrameEvents } from './Chapter0SpireScene';
import { AncientEastWorld } from './AncientEastWorld';
import { AncientEastWarhorseMount } from './AncientEastWarhorseMount';
import type { Chapter0Phase, GameMode, PlayableWorld, SubtitleCue, WorldInspectPrompt } from './WorldTypes';
import { ShadowPhysics } from './ShadowPhysics';
import { EnemiesManager, LootType } from './EnemiesManager';
import { soundEngine, MusicTheme } from './SoundEngine';
import { GameMenu, TimeOfDay, GraphicsQuality } from './GameMenu';
import { Language, translations } from './localization';
import { ShopModal, RewardedAdModal, CheckoutModal } from '../components/ShopModal';
import { GameLoadingScreen } from '../components/GameLoadingScreen';
import { TitleStartOverlay } from '../components/TitleStartOverlay';
import { DailyRewardsModal } from '../components/DailyRewardsModal';
import { ShinobiCrest } from '../components/ShinobiCrest';
import { WeaponWheelHud, WeaponSlotId } from '../components/WeaponWheelHud';
import {
  DAILY_REWARD_SCHEDULE,
  canClaimDailyToday,
  createDefaultDailyRewards,
  getEffectiveDailyRewards,
  getLocalDateKey,
  getNextClaimDay,
  getNextDailyEntry,
  normalizeDailyRewards,
} from './dailyRewards';
import {
  ARSENAL_PRICES,
  BAG_ITEM_CONFIG,
  ENEMY_KILL_COINS,
  HERO_VERSION_STORAGE_KEY,
  MISSION_BASE_COINS,
  REWARDED_AD_SHOP_COINS,
  WORLD_COIN_VALUE,
  applyXpProgress,
  createDefaultBag,
  getDamageMultiplier,
  getMaxGearStats,
  getMaxHealth,
  getSpeedMultiplier,
  loadShadowNinjaSave,
  mergeShadowNinjaSyncPatch,
  resetShadowNinjaSave,
  saveShadowNinjaSave,
} from './saveSystem';
import type {
  BagItemKey,
  DailyRewardsSave,
  EnemyWeaponType,
  EquippedWeaponSave,
  PartialWeaponsSave,
  ShadowNinjaSaveStateV3,
  ShinobiBagInventory,
  SkillKey,
  SkillLevels,
  UsdCoinPack,
} from '../types/pgf';
import {
  ShieldAlert,
  Zap,
  Volume2,
  VolumeX,
  Crosshair,
  Menu,
  Target,
  Activity,
  Coins,
  Gem,
  Tv,
  Backpack,
  Swords,
  Radio,
  Sparkles,
  RotateCcw,
  Building2,
  Landmark,
} from 'lucide-react';

export interface CityMission {
  id: string;
  type: 'syndicate_ambush' | 'hostage_rescue' | 'courier_interception';
  titleRu: string;
  titleEn: string;
  titleZh: string;
  districtRu: string;
  districtEn: string;
  districtZh: string;
  targetPos: THREE.Vector3;
  totalEnemies: number;
  remainingEnemies: number;
  rewardPoints: number;
}

const pickSafeRoofBuilding = (buildings: BuildingData[]): BuildingData | undefined => {
  const ideal = buildings.filter(
    (b) =>
      !b.hasUpperTier &&
      !b.isBridge &&
      b.shape !== 'cylinder' &&
      b.roofY >= 35 &&
      b.width >= 20 &&
      b.depth >= 20
  );
  if (ideal.length > 0) {
    return ideal[Math.floor(ideal.length / 2)];
  }
  const fallback = buildings.filter((b) => !b.isBridge && b.shape !== 'cylinder' && b.roofY >= 12);
  return fallback[0] || buildings[0];
};

export interface ShadowNinjaGameProps {
  onOpenCharacterLab?: (lang: Language) => void;
  onOpenHeroLab?: (lang: Language) => void;
}

export const ShadowNinjaGame: React.FC<ShadowNinjaGameProps> = ({
  onOpenCharacterLab,
  onOpenHeroLab,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [initialSave] = useState<ShadowNinjaSaveStateV3>(() => loadShadowNinjaSave());

  // Internationalization & Customization states
  const [currentLang, setCurrentLang] = useState<Language>(() => initialSave.settings.lang);
  const [currentSuit, setCurrentSuit] = useState<SuitType>(() => initialSave.selectedCostume ?? 'shadow');
  const [currentOutfit, setCurrentOutfit] = useState<OutfitMode>(() => initialSave.activeOutfit);
  const [heroVersion, setHeroVersion] = useState<HeroVersion>(() => initialSave.settings.heroVersion ?? 'mocap_v2');
  const [unlockedSuits, setUnlockedSuits] = useState<SuitType[]>(() => initialSave.costumes);
  const [currentTimeOfDay, setCurrentTimeOfDay] = useState<TimeOfDay>(() => initialSave.settings.timeOfDay);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => initialSave.settings.graphicsQuality);
  const [screenMode, setScreenMode] = useState<'loading' | 'title' | 'playing'>('loading');
  const [loadingProgress, setLoadingProgress] = useState<number>(8);
  const [loadingStage, setLoadingStage] = useState<string>(() => translations[initialSave.settings.lang].loadingStageSdk);
  const [isLoadingFading, setIsLoadingFading] = useState<boolean>(false);
  const [showLoadingOverlay, setShowLoadingOverlay] = useState<boolean>(true);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Economy, Progression, Daily Rewards & Monetization states
  const [coins, setCoins] = useState<number>(() => initialSave.coins);
  const [totalCoinsEarned, setTotalCoinsEarned] = useState<number>(() => initialSave.statistics.totalCoinsEarned);
  const [highScore, setHighScore] = useState<number>(() => initialSave.highScore);
  const [playerLevel, setPlayerLevel] = useState<number>(() => initialSave.level);
  const [playerXp, setPlayerXp] = useState<number>(() => initialSave.xp);
  const [missionsCompleted, setMissionsCompleted] = useState<number>(() => initialSave.statistics.missionsCompleted);
  const [enemiesDefeatedCount, setEnemiesDefeatedCount] = useState<number>(() => initialSave.statistics.enemiesDefeated);
  const [skills, setSkills] = useState<SkillLevels>(() => initialSave.skills);
  const [dailyRewards, setDailyRewards] = useState<DailyRewardsSave>(
    () => initialSave.dailyRewards ?? createDefaultDailyRewards()
  );
  const [isDailyOpen, setIsDailyOpen] = useState(false);
  const [isShopOpen, setIsShopOpen] = useState(false);
  const [shopInitialTab, setShopInitialTab] = useState<'armors' | 'skills' | 'arsenal' | 'bag' | 'treasury'>('armors');
  const [checkoutPack, setCheckoutPack] = useState<UsdCoinPack | null>(null);
  const [adModalState, setAdModalState] = useState<{ open: boolean; secondsLeft: number; rewardLabel: string }>({
    open: false,
    secondsLeft: 5,
    rewardLabel: '',
  });
  const [lastMissionCoins, setLastMissionCoins] = useState<number>(MISSION_BASE_COINS);
  const [missionAdClaimed, setMissionAdClaimed] = useState<boolean>(false);
  const [webglLost, setWebglLost] = useState<boolean>(false);

  // F1 Performance & Physics Telemetry Overlay State
  const [showTelemetry, setShowTelemetry] = useState(false);
  const [telemetry, setTelemetry] = useState({
    fps: 60,
    frameMs: 16.7,
    speedMps: 0,
    speedKmh: 0,
    altitude: 0,
    state: 'GROUND',
    x: 0,
    y: 0,
    z: 0,
    drawCalls: 0,
    triangles: 0,
  });

  // Camera Settings states (persisted via SafeSave v3)
  const [invertX, setInvertX] = useState<boolean>(() => initialSave.settings.cameraSettings.invertX);
  const [invertY, setInvertY] = useState<boolean>(() => initialSave.settings.cameraSettings.invertY);
  const [cameraSensitivity, setCameraSensitivity] = useState<number>(() => initialSave.settings.cameraSettings.sensitivity);
  const [cameraSmoothing, setCameraSmoothing] = useState<boolean>(() => initialSave.settings.cameraSettings.smoothing);

  // Derived Max Stats from Skills
  const maxHealth = getMaxHealth(skills);
  const gearCaps = getMaxGearStats(skills);

  // HUD & Inventory States
  const [health, setHealth] = useState(() => getMaxHealth(initialSave.skills));
  const [playerArmor, setPlayerArmor] = useState<number>(() => initialSave.playerArmor ?? 0);
  const [activeWeapon, setActiveWeapon] = useState<EquippedWeaponSave | null>(() => initialSave.activeWeapon ?? null);
  const [partialWeapons, setPartialWeapons] = useState<PartialWeaponsSave>(() => initialSave.partsWeapons ?? {});
  const [, setShadowTraversalGear] = useState(() => getMaxGearStats(initialSave.skills).maxShadowTraversalGear);
  const [combo, setCombo] = useState(0);
  const [comboRating, setComboRating] = useState('');
  const [speedKmh, setSpeedKmh] = useState(0);
  const [shadowSenseActive, setShadowSenseActive] = useState(false);
  const [isCombatHud, setIsCombatHud] = useState(false);
  const [, setIsSwinging] = useState(false);
  const [, setIsWallRunning] = useState(false);
  const [banditsRemaining, setBanditsRemaining] = useState(0);
  const [isMuted, setIsMuted] = useState<boolean>(() => initialSave.settings.isMuted);
  const [musicVolume, setMusicVolume] = useState<number>(() => initialSave.settings.musicVolume);
  const [musicMuted, setMusicMuted] = useState<boolean>(() => initialSave.settings.musicMuted);
  const [musicTheme, setMusicTheme] = useState<MusicTheme>('menu');
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [cameraMode, setCameraMode] = useState<'dynamic' | 'cinematic'>('dynamic');
  const [missionComplete, setMissionComplete] = useState(false);
  const [trickBadge, setTrickBadge] = useState<string | null>(null);
  const [stealthPromptVisible, setStealthPromptVisible] = useState(false);
  const [inspectPrompt, setInspectPrompt] = useState<WorldInspectPrompt | null>(null);
  const [inspectLore, setInspectLore] = useState<WorldInspectPrompt | null>(null);
  const [isMountedHud, setIsMountedHud] = useState(false);
  const [nearHorsePrompt, setNearHorsePrompt] = useState(false);
  const trickTimeoutRef = useRef<number | null>(null);
  const inspectLoreTimeoutRef = useRef<number | null>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const nearHorsePromptRef = useRef(false);
  const warhorseMountRef = useRef<AncientEastWarhorseMount | null>(null);

  // Dynamic Night Missions, Modes & Chapter 0 Prologue States
  const [gameMode, setGameMode] = useState<GameMode>(() => (initialSave.gameMode as GameMode) || 'mission_ch0');
  const gameModeRef = useRef<GameMode>((initialSave.gameMode as GameMode) || 'mission_ch0');
  const [ch0Completed, setCh0Completed] = useState<boolean>(() => Boolean(initialSave.ch0Completed));
  const ch0CompletedRef = useRef<boolean>(Boolean(initialSave.ch0Completed));
  const [ch0Phase, setCh0Phase] = useState<Chapter0Phase>('intro_cutscene');
  const ch0PhaseRef = useRef<Chapter0Phase>('intro_cutscene');
  const [ch0SubCue, setCh0SubCue] = useState<SubtitleCue | null>(null);
  const [ch0BulletTimeActive, setCh0BulletTimeActive] = useState(false);
  const [ch0PromptText, setCh0PromptText] = useState<string | null>(null);
  const [ch0BossHud, setCh0BossHud] = useState({
    hp: 520,
    maxHp: 520,
    shield: 180,
    maxShield: 180,
    jammersAlive: 2,
  });
  const [ch0FinaleOpen, setCh0FinaleOpen] = useState(false);
  const ch0FinaleOpenRef = useRef(false);
  const switchWorldModeRef = useRef<(mode: GameMode, skipToPlaying?: boolean) => void>(() => {});
  const ch0SceneRef = useRef<Chapter0SpireScene | null>(null);

  const [currentMission, setCurrentMission] = useState<CityMission | null>(null);
  const [missionDistance, setMissionDistance] = useState<number>(0);
  const [ninjaScore, setNinjaScore] = useState<number>(() => initialSave.score);
  const [shurikensCount, setShurikensCount] = useState<number>(() => initialSave.inventory.shuriken);
  const [smokeCount, setSmokeCount] = useState<number>(() => initialSave.inventory.smokeBombs);
  const [bag, setBag] = useState<ShinobiBagInventory>(
    () => initialSave.inventory.ShinobiBagInventory ?? createDefaultBag()
  );
  const beaconGroupRef = useRef<THREE.Group | null>(null);
  const spawnMissionRef = useRef<() => void>(() => {});
  const currentMissionRef = useRef<CityMission | null>(null);
  currentMissionRef.current = currentMission;

  const triggerTrickBanner = (text: string) => {
    setTrickBadge(text);
    if (trickTimeoutRef.current) clearTimeout(trickTimeoutRef.current);
    trickTimeoutRef.current = window.setTimeout(() => {
      setTrickBadge(null);
    }, 1500);
  };

  // References for render loop & 3D scene elements
  const shadowHeroRef = useRef<NinjaCharacter | null>(null);
  const physicsRef = useRef<ShadowPhysics | null>(null);
  const cityRef = useRef<PlayableWorld | null>(null);
  const enemiesRef = useRef<EnemiesManager | null>(null);
  const shadowWireMeshRef = useRef<THREE.Mesh | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const sunLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const ambientLightRef = useRef<THREE.AmbientLight | null>(null);
  const dustParticlesRef = useRef<THREE.Points | null>(null);

  // Input state
  const inputRef = useRef({
    forward: 0,
    strafe: 0,
    jump: false,
    sprint: false,
    walk: false,
    shadowSwing: false,
    crouch: false,
    isInCombat: false,
    isAttacking: false,
  });

  // Camera angles & target angles for silky-smooth damping
  const camAngleRef = useRef({
    yaw: 0,
    pitch: 0.22,
    distance: 6.5,
  });

  const targetCamAngleRef = useRef({
    yaw: 0,
    pitch: 0.22,
  });

  // Hot reference for event listeners to avoid re-binding
  const cameraConfigRef = useRef({
    invertX,
    invertY,
    sensitivity: cameraSensitivity,
    smoothing: cameraSmoothing,
  });

  const comboRef = useRef(0);
  const shadowTraversalGearRef = useRef(gearCaps.maxShadowTraversalGear);
  const cameraModeRef = useRef<'dynamic' | 'cinematic'>('dynamic');
  const screenModeRef = useRef<'loading' | 'title' | 'playing'>('loading');
  const isMenuOpenRef = useRef(false);
  const isShopOpenRef = useRef(false);
  const isDailyOpenRef = useRef(false);
  const adModalOpenRef = useRef(false);
  const checkoutPackOpenRef = useRef(false);
  const missionCompleteRef = useRef(false);
  const hasAutoOpenedDailyRef = useRef(false);
  const isPausedRef = useRef(true);
  const recomputePausedRef = () => {
    isPausedRef.current =
      screenModeRef.current !== 'playing' ||
      isMenuOpenRef.current ||
      isShopOpenRef.current ||
      isDailyOpenRef.current ||
      adModalOpenRef.current ||
      checkoutPackOpenRef.current ||
      missionCompleteRef.current ||
      ch0FinaleOpenRef.current;
  };
  const currentSuitRef = useRef<SuitType>(initialSave.selectedCostume ?? 'shadow');
  const currentOutfitRef = useRef<OutfitMode>(initialSave.activeOutfit);
  const heroVersionRef = useRef<HeroVersion>(initialSave.settings.heroVersion ?? 'mocap_v2');
  const currentLangRef = useRef<Language>(currentLang);
  const graphicsQualityRef = useRef<GraphicsQuality>(graphicsQuality);
  const skillsRef = useRef<SkillLevels>(skills);
  const gearCapsRef = useRef(gearCaps);
  const maxHealthRef = useRef(maxHealth);
  const healthRef = useRef(health);
  const shurikensCountRef = useRef(shurikensCount);
  const smokeCountRef = useRef(smokeCount);
  const bagRef = useRef<ShinobiBagInventory>(bag);
  const playerArmorRef = useRef<number>(initialSave.playerArmor ?? 0);
  const activeWeaponRef = useRef<EquippedWeaponSave | null>(initialSave.activeWeapon ?? null);
  const partialWeaponsRef = useRef<PartialWeaponsSave>(initialSave.partsWeapons ?? {});
  const lastWheelSwitchRef = useRef<number>(0);
  const missionCompleteTimeoutRef = useRef<number | null>(null);
  healthRef.current = health;
  shurikensCountRef.current = shurikensCount;
  smokeCountRef.current = smokeCount;
  bagRef.current = bag;
  const playerLevelRef = useRef<number>(initialSave.level);
  const playerXpRef = useRef<number>(initialSave.xp);
  const trickBadgeRef = useRef<string | null>(trickBadge);
  const showTelemetryRef = useRef<boolean>(false);
  const allowWeatherRef = useRef<boolean>(true);
  const fogMultiplierRef = useRef<number>(1.0);
  const applyQualityFnRef = useRef<((q: GraphicsQuality) => void) | null>(null);
  const camLookAheadRef = useRef(new THREE.Vector3());
  const camRollRef = useRef<number>(0);
  const lastCombatHudRef = useRef<boolean>(false);
  const shadowTraversalPullTargetRef = useRef<{ bandit: any; timer: number } | null>(null);
  const stealthTargetRef = useRef<any>(null);
  const stealthPromptVisibleRef = useRef<boolean>(false);
  const inspectPromptIdRef = useRef<string | null>(null);
  const timeOffsetRef = useRef<number>(
    initialSave.settings.timeOfDay === 'day' ? 450 : initialSave.settings.timeOfDay === 'night' ? 2520 : 1440
  );
  const hitStopTimerRef = useRef<number>(0);
  const katanaStanceRef = useRef<number>(0);
  const lastKatanaTimeRef = useRef<number>(0);
  const comboSeriesRef = useRef<number>(0);
  const comboStrikeRef = useRef<number>(0);
  const lastComboTimeRef = useRef<number>(0);
  const attackBufferUntilRef = useRef<number>(0);
  const pendingStrikeImpactRef = useRef<{
    series: number;
    strike: number;
    forward: THREE.Vector3;
    forwardImpulse: number;
    impactAtProgress: number;
    weapon?: EnemyWeaponType | null;
  } | null>(null);

  // Camera Screen Shake & Finisher Slow-Mo Impact
  const camShakeTimerRef = useRef<number>(0);
  const camShakeDurationRef = useRef<number>(0.12);
  const camShakeIntensityRef = useRef<number>(0.14);
  const slowMoTimerRef = useRef<number>(0);
  const slowMoScaleRef = useRef<number>(0.22);
  const airComboStepRef = useRef<number>(0);
  const cinematicFinisherTimerRef = useRef<number>(0);

  const saveSnapshotRef = useRef<ShadowNinjaSaveStateV3>(initialSave);

  // Live SafeSave v3 Snapshot Builder
  const buildSaveSnapshot = useCallback((): ShadowNinjaSaveStateV3 => {
    const prev = saveSnapshotRef.current;
    return {
      ...prev,
      version: 3,
      coins,
      score: ninjaScore,
      highScore: Math.max(highScore, ninjaScore),
      level: playerLevel,
      xp: playerXp,
      skills,
      costumes: unlockedSuits,
      selectedCostume: currentSuit,
      activeOutfit: currentOutfit,
      inventory: {
        shuriken: shurikensCount,
        smokeBombs: smokeCount,
        ShinobiBagInventory: bag,
      },
      activeWeapon,
      partsWeapons: partialWeapons,
      playerArmor,
      gameMode,
      ch0Completed,
      dailyRewards,
      achievements: prev.achievements ?? [],
      careerHistory: prev.careerHistory ?? [],
      statistics: {
        ...prev.statistics,
        totalCoinsEarned,
        missionsCompleted,
        enemiesDefeated: enemiesDefeatedCount,
      },
      settings: {
        ...prev.settings,
        lang: currentLang,
        isMuted,
        musicVolume,
        musicMuted,
        timeOfDay: currentTimeOfDay,
        graphicsQuality,
        heroVersion,
        cameraSettings: {
          invertX,
          invertY,
          sensitivity: cameraSensitivity,
          smoothing: cameraSmoothing,
        },
      },
      lastUpdated: new Date().toISOString(),
    };
  }, [
    coins,
    totalCoinsEarned,
    ninjaScore,
    highScore,
    playerLevel,
    playerXp,
    missionsCompleted,
    enemiesDefeatedCount,
    unlockedSuits,
    currentSuit,
    currentOutfit,
    skills,
    shurikensCount,
    smokeCount,
    bag,
    activeWeapon,
    partialWeapons,
    playerArmor,
    gameMode,
    ch0Completed,
    dailyRewards,
    currentLang,
    isMuted,
    musicVolume,
    musicMuted,
    currentTimeOfDay,
    graphicsQuality,
    heroVersion,
    invertX,
    invertY,
    cameraSensitivity,
    cameraSmoothing,
  ]);
  useEffect(() => {
    const snap = buildSaveSnapshot();
    saveSnapshotRef.current = snap;
  }, [buildSaveSnapshot]);

  // Debounced auto-save to SafeSave v3
  useEffect(() => {
    const tId = window.setTimeout(() => {
      saveShadowNinjaSave(saveSnapshotRef.current);
    }, 650);
    return () => window.clearTimeout(tId);
  }, [
    coins,
    totalCoinsEarned,
    ninjaScore,
    highScore,
    playerLevel,
    playerXp,
    missionsCompleted,
    enemiesDefeatedCount,
    unlockedSuits,
    currentSuit,
    currentOutfit,
    skills,
    shurikensCount,
    smokeCount,
    bag,
    activeWeapon,
    partialWeapons,
    playerArmor,
    gameMode,
    ch0Completed,
    dailyRewards,
    currentLang,
    isMuted,
    musicVolume,
    musicMuted,
    currentTimeOfDay,
    graphicsQuality,
    heroVersion,
    invertX,
    invertY,
    cameraSensitivity,
    cameraSmoothing,
  ]);

  // Register PGF SDK lifecycle hooks + Web Audio adaptive music initialization & visibility lifecycle
  useEffect(() => {
    soundEngine.setMuted(initialSave.settings.isMuted);
    soundEngine.setMusicVolume(initialSave.settings.musicVolume);
    soundEngine.setMusicMuted(initialSave.settings.musicMuted);

    const unlockAudio = () => {
      soundEngine.unlockAndStartMusic();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });

    const flushSaveV3 = () => {
      saveShadowNinjaSave(saveSnapshotRef.current);
    };
    const onVisibility = () => {
      soundEngine.handleVisibilityChange(document.hidden);
      if (document.hidden) {
        flushSaveV3();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushSaveV3);
    window.addEventListener('beforeunload', flushSaveV3);

    window.PGF?.registerAutoSave?.(() => {
      saveShadowNinjaSave(saveSnapshotRef.current);
      return null;
    });
    window.PGF?.ready?.();

    const unsubLocale = window.PGF?.onLocaleChange?.((nextLang) => {
      setCurrentLang(nextLang);
      currentLangRef.current = nextLang;
    });

    const unsubSync = window.PGF?.onSync?.((incoming) => {
      const merged = mergeShadowNinjaSyncPatch(saveSnapshotRef.current, incoming);
      saveSnapshotRef.current = merged;
      saveShadowNinjaSave(merged);

      setCoins(merged.coins);
      setTotalCoinsEarned(merged.statistics.totalCoinsEarned);
      setNinjaScore(merged.score);
      setHighScore(merged.highScore);
      playerLevelRef.current = merged.level;
      setPlayerLevel(merged.level);
      playerXpRef.current = merged.xp;
      setPlayerXp(merged.xp);
      setMissionsCompleted(merged.statistics.missionsCompleted);
      setEnemiesDefeatedCount(merged.statistics.enemiesDefeated);
      setUnlockedSuits(merged.costumes);
      const nextSuit = merged.selectedCostume ?? 'shadow';
      setCurrentSuit(nextSuit);
      currentSuitRef.current = nextSuit;
      shadowHeroRef.current?.setSuit(nextSuit);
      setCurrentOutfit(merged.activeOutfit);
      currentOutfitRef.current = merged.activeOutfit;
      shadowHeroRef.current?.setOutfit(merged.activeOutfit);
      setSkills(merged.skills);
      shurikensCountRef.current = merged.inventory.shuriken;
      setShurikensCount(merged.inventory.shuriken);
      smokeCountRef.current = merged.inventory.smokeBombs;
      setSmokeCount(merged.inventory.smokeBombs);
      bagRef.current = merged.inventory.ShinobiBagInventory;
      setBag(merged.inventory.ShinobiBagInventory);
      const nextWeapon = merged.activeWeapon ?? null;
      activeWeaponRef.current = nextWeapon;
      setActiveWeapon(nextWeapon);
      shadowHeroRef.current?.setActiveTrophyWeapon(nextWeapon?.type ?? null);
      const nextPartial = merged.partsWeapons ?? {};
      partialWeaponsRef.current = nextPartial;
      setPartialWeapons(nextPartial);
      const nextArmor = merged.playerArmor ?? 0;
      playerArmorRef.current = nextArmor;
      setPlayerArmor(nextArmor);
      ch0CompletedRef.current = merged.ch0Completed;
      setCh0Completed(merged.ch0Completed);
      if (merged.dailyRewards) {
        setDailyRewards(normalizeDailyRewards(merged.dailyRewards));
      }
      setIsMuted(merged.settings.isMuted);
      soundEngine.setMuted(merged.settings.isMuted);
      setMusicVolume(merged.settings.musicVolume);
      soundEngine.setMusicVolume(merged.settings.musicVolume);
      setMusicMuted(merged.settings.musicMuted);
      soundEngine.setMusicMuted(merged.settings.musicMuted);
      setCurrentTimeOfDay(merged.settings.timeOfDay);
      setGraphicsQuality(merged.settings.graphicsQuality);
      const nextHeroVer: HeroVersion = merged.settings.heroVersion ?? 'mocap_v2';
      setHeroVersion(nextHeroVer);
      heroVersionRef.current = nextHeroVer;
      shadowHeroRef.current?.setHeroVersion(nextHeroVer);
      setInvertX(merged.settings.cameraSettings.invertX);
      setInvertY(merged.settings.cameraSettings.invertY);
      setCameraSensitivity(merged.settings.cameraSettings.sensitivity);
      setCameraSmoothing(merged.settings.cameraSettings.smoothing);
    });

    const unsubPurchase = window.PGF?.onPurchaseComplete?.((msg) => {
      if (typeof msg.coins === 'number' && msg.coins > 0) {
        setCoins((c) => c + msg.coins!);
        setTotalCoinsEarned((tc) => tc + msg.coins!);
        soundEngine.playPurchaseSuccess();
      }
    });

    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushSaveV3);
      window.removeEventListener('beforeunload', flushSaveV3);
      soundEngine.stopMusic();
      unsubLocale?.();
      unsubSync?.();
      unsubPurchase?.();
    };
  }, [initialSave.settings.isMuted, initialSave.settings.musicVolume, initialSave.settings.musicMuted]);

  // Adaptive Story Soundtrack Switcher (Menu -> Rooftop Parkour -> Syndicate Combat -> Ancient 755 AD)
  const combatMusicCooldownRef = useRef<number | null>(null);
  useEffect(() => {
    if (combatMusicCooldownRef.current !== null) {
      window.clearTimeout(combatMusicCooldownRef.current);
      combatMusicCooldownRef.current = null;
    }

    if (
      screenMode !== 'playing' ||
      isMenuOpen ||
      isShopOpen ||
      isDailyOpen ||
      missionComplete ||
      ch0FinaleOpen
    ) {
      setMusicTheme('menu');
      soundEngine.setMusicTheme('menu');
      return;
    }

    if (gameMode === 'free_ancient') {
      setMusicTheme('ancient');
      soundEngine.setMusicTheme('ancient');
      return;
    }

    if (gameMode === 'mission_ch0') {
      const nextTheme: MusicTheme =
        ch0Phase === 'boss_duel' || ch0Phase === 'bullet_parry' ? 'combat' : 'explore';
      setMusicTheme(nextTheme);
      soundEngine.setMusicTheme(nextTheme);
      return;
    }

    if (isCombatHud) {
      setMusicTheme('combat');
      soundEngine.setMusicTheme('combat');
      return;
    }

    // Hold combat energy briefly (2.6s) after last encounter before easing back to rooftop traversal
    if (soundEngine.getMusicTheme() === 'combat') {
      combatMusicCooldownRef.current = window.setTimeout(() => {
        setMusicTheme('explore');
        soundEngine.setMusicTheme('explore');
      }, 2600);
    } else {
      setMusicTheme('explore');
      soundEngine.setMusicTheme('explore');
    }

    return () => {
      if (combatMusicCooldownRef.current !== null) {
        window.clearTimeout(combatMusicCooldownRef.current);
        combatMusicCooldownRef.current = null;
      }
    };
  }, [screenMode, isMenuOpen, isShopOpen, isDailyOpen, missionComplete, isCombatHud, gameMode, ch0Phase, ch0FinaleOpen]);

  // Duck background music cleanly while rewarded ad plays
  useEffect(() => {
    soundEngine.setAdDucking(adModalState.open);
  }, [adModalState.open]);

  const triggerCameraShake = useCallback((intensity = 0.14, duration = 0.12) => {
    camShakeIntensityRef.current = intensity;
    camShakeDurationRef.current = duration;
    camShakeTimerRef.current = duration;
  }, []);

  const triggerSlowMo = useCallback((duration = 0.35, scale = 0.22) => {
    slowMoTimerRef.current = duration;
    slowMoScaleRef.current = scale;
  }, []);

  useEffect(() => {
    cameraModeRef.current = cameraMode;
  }, [cameraMode]);

  useEffect(() => {
    screenModeRef.current = screenMode;
    isMenuOpenRef.current = isMenuOpen;
    isShopOpenRef.current = isShopOpen;
    isDailyOpenRef.current = isDailyOpen;
    adModalOpenRef.current = adModalState.open;
    checkoutPackOpenRef.current = checkoutPack !== null;
    missionCompleteRef.current = missionComplete;
    ch0FinaleOpenRef.current = ch0FinaleOpen;
    recomputePausedRef();
  }, [screenMode, isMenuOpen, isShopOpen, isDailyOpen, adModalState.open, checkoutPack, missionComplete, ch0FinaleOpen]);

  // Auto-open Daily Login Rewards once at startup when entering the Title Menu (Shark Empire style)
  useEffect(() => {
    if (hasAutoOpenedDailyRef.current) return;
    if (screenMode !== 'title' || showLoadingOverlay) return;
    hasAutoOpenedDailyRef.current = true;
    if (canClaimDailyToday(dailyRewards)) {
      setIsDailyOpen(true);
    }
  }, [screenMode, showLoadingOverlay, dailyRewards]);

  useEffect(() => {
    currentSuitRef.current = currentSuit;
  }, [currentSuit]);

  useEffect(() => {
    currentLangRef.current = currentLang;
  }, [currentLang]);

  useEffect(() => {
    trickBadgeRef.current = trickBadge;
  }, [trickBadge]);

  useEffect(() => {
    skillsRef.current = skills;
    gearCapsRef.current = getMaxGearStats(skills);
    maxHealthRef.current = getMaxHealth(skills);
    if (physicsRef.current) {
      physicsRef.current.speedMultiplier = getSpeedMultiplier(skills);
    }
    if (enemiesRef.current) {
      enemiesRef.current.damageMultiplier = getDamageMultiplier(skills);
    }
  }, [skills]);

  useEffect(() => {
    showTelemetryRef.current = showTelemetry;
  }, [showTelemetry]);

  useEffect(() => {
    graphicsQualityRef.current = graphicsQuality;
    localStorage.setItem('ninja_quality', graphicsQuality);
    applyQualityFnRef.current?.(graphicsQuality);
  }, [graphicsQuality]);

  useEffect(() => {
    cameraConfigRef.current = {
      invertX,
      invertY,
      sensitivity: cameraSensitivity,
      smoothing: cameraSmoothing,
    };
  }, [invertX, invertY, cameraSensitivity, cameraSmoothing]);

  const toggleInvertX = () => {
    setInvertX((prev) => {
      const next = !prev;
      localStorage.setItem('ninja_invert_x', String(next));
      return next;
    });
  };

  const toggleInvertY = () => {
    setInvertY((prev) => {
      const next = !prev;
      localStorage.setItem('ninja_invert_y', String(next));
      return next;
    });
  };

  const handleSensitivityChange = (val: number) => {
    setCameraSensitivity(val);
    localStorage.setItem('ninja_cam_sens', String(val));
  };

  const toggleCameraSmoothing = () => {
    setCameraSmoothing((prev) => {
      const next = !prev;
      localStorage.setItem('ninja_cam_smooth', String(next));
      return next;
    });
  };

  const mouseDragRef = useRef({
    isDragging: false,
    lastX: 0,
    lastY: 0,
  });

  const comboTimerRef = useRef<number | null>(null);
  const combatTimerRef = useRef<number>(0);
  const practiceCombatUntilRef = useRef<number>(0);
  const shadowSenseActiveRef = useRef<boolean>(false);
  const t = translations[currentLang];

  const handleSelectLang = (lang: Language) => {
    setCurrentLang(lang);
    currentLangRef.current = lang;
    window.PGF?.setLang?.(lang);
    localStorage.setItem('ninja_lang', lang);
  };

  const handleSelectSuit = (suit: SuitType) => {
    if (!unlockedSuits.includes(suit)) return;
    setCurrentSuit(suit);
    currentSuitRef.current = suit;
    localStorage.setItem('ninja_suit', suit);
    if (shadowHeroRef.current) {
      shadowHeroRef.current.setSuit(suit);
    }
    saveShadowNinjaSave({ ...saveSnapshotRef.current, selectedCostume: suit });
  };

  const handleSelectOutfit = (outfit: OutfitMode) => {
    setCurrentOutfit(outfit);
    currentOutfitRef.current = outfit;
    localStorage.setItem('ninja_outfit', outfit);
    if (shadowHeroRef.current) {
      shadowHeroRef.current.setOutfit(outfit);
    }
    soundEngine.playCoinPickup();
    saveShadowNinjaSave({ ...saveSnapshotRef.current, activeOutfit: outfit });
  };

  const handleSelectHeroVersion = (version: HeroVersion) => {
    setHeroVersion(version);
    heroVersionRef.current = version;
    localStorage.setItem(HERO_VERSION_STORAGE_KEY, version);
    if (shadowHeroRef.current) {
      shadowHeroRef.current.setHeroVersion(version);
    }
    soundEngine.playCoinPickup();
    saveShadowNinjaSave({
      ...saveSnapshotRef.current,
      settings: {
        ...saveSnapshotRef.current.settings,
        heroVersion: version,
      },
    });
  };

  const handleSelectTimeOfDay = (time: TimeOfDay) => {
    setCurrentTimeOfDay(time);
    const cycleSeconds = 3600;
    let targetProg = 0.40;
    if (time === 'day') targetProg = 0.125;
    else if (time === 'night') targetProg = 0.70;
    timeOffsetRef.current = targetProg * cycleSeconds;
  };

  const grantXp = useCallback((gainedXp: number) => {
    if (gainedXp <= 0) return;
    const prevLvl = playerLevelRef.current;
    const res = applyXpProgress(prevLvl, playerXpRef.current, gainedXp);
    playerLevelRef.current = res.level;
    playerXpRef.current = res.xp;
    setPlayerXp(res.xp);
    if (res.level > prevLvl) {
      setPlayerLevel(res.level);
      soundEngine.playPurchaseSuccess();
      saveShadowNinjaSave({
        ...saveSnapshotRef.current,
        level: res.level,
        xp: res.xp,
      });
    }
  }, []);

  const openShopModal = useCallback((tab: 'armors' | 'skills' | 'arsenal' | 'bag' | 'treasury' = 'armors') => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setShopInitialTab(tab);
    isMenuOpenRef.current = false;
    isShopOpenRef.current = true;
    recomputePausedRef();
    setIsMenuOpen(false);
    setIsShopOpen(true);
  }, []);

  const handleBuyOrEquipSuit = useCallback((suit: SuitType, price: number) => {
    if (unlockedSuits.includes(suit)) {
      setCurrentSuit(suit);
      currentSuitRef.current = suit;
      shadowHeroRef.current?.setSuit(suit);
      soundEngine.playCoinPickup();
      saveShadowNinjaSave({ ...saveSnapshotRef.current, selectedCostume: suit });
      return;
    }
    if (coins < price) return;
    const nextCoins = coins - price;
    const nextUnlocked = [...unlockedSuits, suit];
    setCoins(nextCoins);
    setUnlockedSuits(nextUnlocked);
    setCurrentSuit(suit);
    currentSuitRef.current = suit;
    shadowHeroRef.current?.setSuit(suit);
    soundEngine.playPurchaseSuccess();
    saveShadowNinjaSave({
      ...saveSnapshotRef.current,
      coins: nextCoins,
      costumes: nextUnlocked,
      selectedCostume: suit,
    });
  }, [coins, unlockedSuits]);

  const handleUpgradeSkill = useCallback((key: SkillKey, cost: number) => {
    const currentRank = skills[key] || 0;
    if (currentRank >= 5 || coins < cost) return;
    const nextCoins = coins - cost;
    const nextSkills: SkillLevels = { ...skills, [key]: currentRank + 1 };
    const nextMaxHp = getMaxHealth(nextSkills);
    const nextCaps = getMaxGearStats(nextSkills);
    setCoins(nextCoins);
    setSkills(nextSkills);
    if (key === 'vitality') {
      setHealth(nextMaxHp);
    }
    if (key === 'gearCapacity') {
      setShadowTraversalGear(nextCaps.maxShadowTraversalGear);
      shadowTraversalGearRef.current = nextCaps.maxShadowTraversalGear;
    }
    soundEngine.playPurchaseSuccess();
    saveShadowNinjaSave({
      ...saveSnapshotRef.current,
      coins: nextCoins,
      skills: nextSkills,
    });
  }, [coins, skills]);

  const handleBuyShurikens = useCallback(() => {
    const cap = gearCaps.maxShurikens;
    if (shurikensCount >= cap || coins < ARSENAL_PRICES.shurikensPackCost) return;
    const nextCoins = coins - ARSENAL_PRICES.shurikensPackCost;
    const nextCount = Math.min(cap, shurikensCount + ARSENAL_PRICES.shurikensPackAmount);
    setCoins(nextCoins);
    setShurikensCount(nextCount);
    soundEngine.playPurchaseSuccess();
    saveShadowNinjaSave({
      ...saveSnapshotRef.current,
      coins: nextCoins,
      inventory: {
        ...saveSnapshotRef.current.inventory,
        shuriken: nextCount,
      },
    });
  }, [coins, shurikensCount, gearCaps.maxShurikens]);

  const handleBuySmoke = useCallback(() => {
    const cap = gearCaps.maxSmokeBombs;
    if (smokeCount >= cap || coins < ARSENAL_PRICES.smokePackCost) return;
    const nextCoins = coins - ARSENAL_PRICES.smokePackCost;
    const nextCount = Math.min(cap, smokeCount + ARSENAL_PRICES.smokePackAmount);
    setCoins(nextCoins);
    setSmokeCount(nextCount);
    soundEngine.playPurchaseSuccess();
    saveShadowNinjaSave({
      ...saveSnapshotRef.current,
      coins: nextCoins,
      inventory: {
        ...saveSnapshotRef.current.inventory,
        smokeBombs: nextCount,
      },
    });
  }, [coins, smokeCount, gearCaps.maxSmokeBombs]);

  const setSyncedActiveWeapon = useCallback(
    (next: { type: EnemyWeaponType; charges: number; maxCharges: number } | null) => {
      activeWeaponRef.current = next;
      setActiveWeapon(next);
      shadowHeroRef.current?.setActiveTrophyWeapon(next?.type ?? null);
    },
    []
  );

  const consumeActiveWeaponCharge = useCallback(() => {
    const cur = activeWeaponRef.current;
    if (!cur) return;
    const nextCharges = cur.charges - 1;
    if (nextCharges <= 0) {
      setSyncedActiveWeapon(null);
      triggerTrickBanner(translations[currentLangRef.current].weaponBrokenBanner);
      saveShadowNinjaSave({ ...saveSnapshotRef.current, activeWeapon: null });
    } else {
      const next = { ...cur, charges: nextCharges };
      setSyncedActiveWeapon(next);
    }
  }, [setSyncedActiveWeapon]);

  const getWeaponBagKey = (w: EnemyWeaponType): 'bats' | 'ninjatos' | 'rifles' | 'knuckles' =>
    w === 'bat' ? 'bats' : w === 'ninjato' ? 'ninjatos' : w === 'rifle' ? 'rifles' : 'knuckles';

  const getWeaponTitle = (w: EnemyWeaponType, tr: typeof translations['en']) =>
    w === 'bat'
      ? tr.bagBatTitle
      : w === 'ninjato'
      ? tr.bagNinjatoTitle
      : w === 'rifle'
      ? tr.bagRifleTitle
      : tr.bagKnuckleTitle;

  const selectWeaponSlot = useCallback(
    (slot: WeaponSlotId) => {
      const tr = translations[currentLangRef.current];
      const cur = activeWeaponRef.current;

      if (slot === 'katana') {
        if (!cur) return;
        const nextBag = { ...bagRef.current };
        const nextPartial = { ...partialWeaponsRef.current };
        if (cur.charges > 0) {
          if (cur.charges >= cur.maxCharges) {
            const k = getWeaponBagKey(cur.type);
            nextBag[k] = (nextBag[k] || 0) + 1;
          } else {
            nextPartial[cur.type] = { charges: cur.charges, maxCharges: cur.maxCharges };
          }
        }
        bagRef.current = nextBag;
        partialWeaponsRef.current = nextPartial;
        setBag(nextBag);
        setPartialWeapons(nextPartial);
        setSyncedActiveWeapon(null);
        soundEngine.playDodgeWhoosh();
        triggerTrickBanner(`⚔️ ${tr.katanaName}`);
        saveShadowNinjaSave({
          ...saveSnapshotRef.current,
          inventory: {
            ...saveSnapshotRef.current.inventory,
            ShinobiBagInventory: nextBag,
          },
          activeWeapon: null,
          partsWeapons: nextPartial,
        });
        return;
      }

      if (cur?.type === slot) return;

      const bagKey = getWeaponBagKey(slot);
      const nextBag = { ...bagRef.current };
      const nextPartial = { ...partialWeaponsRef.current };
      const savedPartial = nextPartial[slot];
      const hasPartial = Boolean(savedPartial && savedPartial.charges > 0);
      const hasInBag = (nextBag[bagKey] || 0) > 0;

      if (!hasPartial && !hasInBag) return;

      if (cur && cur.charges > 0) {
        if (cur.charges >= cur.maxCharges) {
          const prevKey = getWeaponBagKey(cur.type);
          nextBag[prevKey] = (nextBag[prevKey] || 0) + 1;
        } else {
          nextPartial[cur.type] = { charges: cur.charges, maxCharges: cur.maxCharges };
        }
      }

      let nextEquipped: EquippedWeaponSave;
      if (hasPartial && savedPartial) {
        nextEquipped = { type: slot, charges: savedPartial.charges, maxCharges: savedPartial.maxCharges };
        delete nextPartial[slot];
      } else {
        const maxCharges = BAG_ITEM_CONFIG[bagKey].charges;
        nextBag[bagKey] = Math.max(0, (nextBag[bagKey] || 0) - 1);
        nextEquipped = { type: slot, charges: maxCharges, maxCharges };
      }

      bagRef.current = nextBag;
      partialWeaponsRef.current = nextPartial;
      setBag(nextBag);
      setPartialWeapons(nextPartial);
      setSyncedActiveWeapon(nextEquipped);
      soundEngine.playPurchaseSuccess();
      triggerTrickBanner(`⚔️ ${tr.weaponEquippedBanner}: ${getWeaponTitle(slot, tr)} (${nextEquipped.charges}/${nextEquipped.maxCharges})`);
      saveShadowNinjaSave({
        ...saveSnapshotRef.current,
        inventory: {
          ...saveSnapshotRef.current.inventory,
          ShinobiBagInventory: nextBag,
        },
        activeWeapon: nextEquipped,
        partsWeapons: nextPartial,
      });
    },
    [setSyncedActiveWeapon]
  );
  const selectWeaponSlotRef = useRef(selectWeaponSlot);
  selectWeaponSlotRef.current = selectWeaponSlot;

  const cycleWeapon = useCallback(
    (direction: 1 | -1 = 1, showEmptyHint = true) => {
      const tr = translations[currentLangRef.current];
      const slotOrder: WeaponSlotId[] = ['katana', 'bat', 'ninjato', 'rifle', 'knuckle'];
      const curBag = bagRef.current;
      const curPartial = partialWeaponsRef.current;
      const curActive = activeWeaponRef.current;

      const available = slotOrder.filter((id) => {
        if (id === 'katana') return true;
        if (curActive?.type === id) return true;
        if ((curPartial[id]?.charges ?? 0) > 0) return true;
        return (curBag[getWeaponBagKey(id)] || 0) > 0;
      });

      if (available.length <= 1) {
        if (showEmptyHint) {
          triggerTrickBanner(tr.bagNoWeaponsHint);
        }
        return;
      }

      const currentId: WeaponSlotId = curActive?.type ?? 'katana';
      const idx = Math.max(0, available.indexOf(currentId));
      const nextIdx = (idx + direction + available.length) % available.length;
      selectWeaponSlot(available[nextIdx]);
    },
    [selectWeaponSlot]
  );
  const cycleWeaponRef = useRef(cycleWeapon);
  cycleWeaponRef.current = cycleWeapon;

  const handleUnequipWeapon = useCallback(() => {
    selectWeaponSlot('katana');
  }, [selectWeaponSlot]);

  const handleUseBagItem = useCallback(
    (item: BagItemKey) => {
      const tr = translations[currentLangRef.current];
      const currentBag = bagRef.current;
      if ((currentBag[item] || 0) <= 0) return;

      if (item === 'bats' || item === 'ninjatos' || item === 'rifles' || item === 'knuckles') {
        const weaponType: EnemyWeaponType =
          item === 'bats'
            ? 'bat'
            : item === 'ninjatos'
            ? 'ninjato'
            : item === 'rifles'
            ? 'rifle'
            : 'knuckle';
        selectWeaponSlot(weaponType);
        return;
      }

      if (item === 'healingElixirs') {
        if (healthRef.current >= maxHealthRef.current) {
          triggerTrickBanner(tr.bagHpFullHint);
          return;
        }
        const nextHp = Math.min(maxHealthRef.current, healthRef.current + BAG_ITEM_CONFIG.healingElixirs.healAmount);
        healthRef.current = nextHp;
        setHealth(nextHp);
        const nextBag = { ...currentBag, healingElixirs: currentBag.healingElixirs - 1 };
        bagRef.current = nextBag;
        setBag(nextBag);
        soundEngine.playHealPickup();
        triggerTrickBanner(`+${BAG_ITEM_CONFIG.healingElixirs.healAmount} ${tr.lootHeal}`);
        saveShadowNinjaSave({
          ...saveSnapshotRef.current,
          inventory: {
            ...saveSnapshotRef.current.inventory,
            ShinobiBagInventory: nextBag,
          },
        });
        return;
      }

      if (item === 'armorPlates') {
        if (playerArmorRef.current >= 100) {
          triggerTrickBanner(tr.bagArmorFullHint);
          return;
        }
        const nextArmor = Math.min(100, playerArmorRef.current + BAG_ITEM_CONFIG.armorPlates.armorAmount);
        playerArmorRef.current = nextArmor;
        setPlayerArmor(nextArmor);
        const nextBag = { ...currentBag, armorPlates: currentBag.armorPlates - 1 };
        bagRef.current = nextBag;
        setBag(nextBag);
        soundEngine.playArmorPickup();
        triggerTrickBanner(`+${BAG_ITEM_CONFIG.armorPlates.armorAmount} ${tr.lootArmor}`);
        saveShadowNinjaSave({
          ...saveSnapshotRef.current,
          playerArmor: nextArmor,
          inventory: {
            ...saveSnapshotRef.current.inventory,
            ShinobiBagInventory: nextBag,
          },
        });
        return;
      }

      if (item === 'spareShurikens') {
        const cap = gearCapsRef.current.maxShurikens;
        const room = Math.max(0, cap - shurikensCountRef.current);
        if (room <= 0) {
          triggerTrickBanner(tr.bagBeltFullHint);
          return;
        }
        const moveAmt = Math.min(currentBag.spareShurikens, room);
        const nextShurikens = shurikensCountRef.current + moveAmt;
        const nextBag = { ...currentBag, spareShurikens: currentBag.spareShurikens - moveAmt };
        shurikensCountRef.current = nextShurikens;
        bagRef.current = nextBag;
        setShurikensCount(nextShurikens);
        setBag(nextBag);
        soundEngine.playPurchaseSuccess();
        triggerTrickBanner(`+${moveAmt} ${tr.lootShuriken}`);
        saveShadowNinjaSave({
          ...saveSnapshotRef.current,
          inventory: {
            ...saveSnapshotRef.current.inventory,
            shuriken: nextShurikens,
            ShinobiBagInventory: nextBag,
          },
        });
        return;
      }

      if (item === 'spareSmokeBombs') {
        const cap = gearCapsRef.current.maxSmokeBombs;
        const room = Math.max(0, cap - smokeCountRef.current);
        if (room <= 0) {
          triggerTrickBanner(tr.bagBeltFullHint);
          return;
        }
        const moveAmt = Math.min(currentBag.spareSmokeBombs, room);
        const nextSmoke = smokeCountRef.current + moveAmt;
        const nextBag = { ...currentBag, spareSmokeBombs: currentBag.spareSmokeBombs - moveAmt };
        smokeCountRef.current = nextSmoke;
        bagRef.current = nextBag;
        setSmokeCount(nextSmoke);
        setBag(nextBag);
        soundEngine.playPurchaseSuccess();
        triggerTrickBanner(`+${moveAmt} ${tr.lootSmoke}`);
        saveShadowNinjaSave({
          ...saveSnapshotRef.current,
          inventory: {
            ...saveSnapshotRef.current.inventory,
            smokeBombs: nextSmoke,
            ShinobiBagInventory: nextBag,
          },
        });
      }
    },
    [selectWeaponSlot]
  );
  const handleUseBagItemRef = useRef(handleUseBagItem);
  handleUseBagItemRef.current = handleUseBagItem;

  const handleQuickEquipWeapon = useCallback(() => {
    cycleWeapon(1, true);
  }, [cycleWeapon]);
  const handleQuickEquipWeaponRef = useRef(handleQuickEquipWeapon);
  handleQuickEquipWeaponRef.current = handleQuickEquipWeapon;

  const handleSellBagItem = useCallback((item: BagItemKey) => {
    const tr = translations[currentLangRef.current];
    const currentBag = bagRef.current;
    if ((currentBag[item] || 0) <= 0) return;

    const price = BAG_ITEM_CONFIG[item].sellPrice;

    const nextBag = { ...currentBag, [item]: currentBag[item] - 1 };
    const nextCoins = saveSnapshotRef.current.coins + price;
    const nextTotal = saveSnapshotRef.current.statistics.totalCoinsEarned + price;
    bagRef.current = nextBag;
    setBag(nextBag);
    setCoins(nextCoins);
    setTotalCoinsEarned(nextTotal);
    soundEngine.playCoinPickup();
    triggerTrickBanner(`${tr.bagSoldBanner}: +${price} ${tr.lootCoins}`);
    saveShadowNinjaSave({
      ...saveSnapshotRef.current,
      coins: nextCoins,
      inventory: {
        ...saveSnapshotRef.current.inventory,
        ShinobiBagInventory: nextBag,
      },
      statistics: {
        ...saveSnapshotRef.current.statistics,
        totalCoinsEarned: nextTotal,
      },
    });
  }, []);

  const openRewardedAd = useCallback((source: 'mission_2x' | 'treasury', bonusCoins: number) => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    const label = `+${bonusCoins} ${translations[currentLangRef.current].coins}`;
    const grantBonus = () => {
      setCoins((c) => c + bonusCoins);
      setTotalCoinsEarned((tc) => tc + bonusCoins);
      if (source === 'mission_2x') {
        setMissionAdClaimed(true);
      }
      soundEngine.playPurchaseSuccess();
      triggerTrickBanner(`📺 +${bonusCoins} ${translations[currentLangRef.current].coins}`);
      saveShadowNinjaSave({
        ...saveSnapshotRef.current,
        coins: saveSnapshotRef.current.coins + bonusCoins,
        statistics: {
          ...saveSnapshotRef.current.statistics,
          totalCoinsEarned: saveSnapshotRef.current.statistics.totalCoinsEarned + bonusCoins,
        },
      });
    };

    const runSimulator = (onComplete: () => void) => {
      setAdModalState({ open: true, secondsLeft: 5, rewardLabel: label });
      let rem = 5;
      const timer = window.setInterval(() => {
        rem -= 1;
        if (rem <= 0) {
          window.clearInterval(timer);
          setAdModalState({ open: false, secondsLeft: 0, rewardLabel: '' });
          onComplete();
        } else {
          setAdModalState({ open: true, secondsLeft: rem, rewardLabel: label });
        }
      }, 1000);
    };

    if (window.PGF?.ad?.requestRewarded) {
      window.PGF.ad.requestRewarded(
        {
          adFinished: grantBonus,
          adError: () => setAdModalState({ open: false, secondsLeft: 0, rewardLabel: '' }),
        },
        runSimulator
      );
    } else {
      runSimulator(grantBonus);
    }
  }, []);

  const handleConfirmCheckout = useCallback(async (pack: UsdCoinPack, provider: 'stripe' | 'xsolla') => {
    await window.PGF?.payments?.createSession?.({
      packId: pack.id,
      coins: pack.coins,
      priceUsd: pack.priceUsd,
      provider,
    });
    setCheckoutPack(null);
    setCoins((c) => c + pack.coins);
    setTotalCoinsEarned((tc) => tc + pack.coins);
    soundEngine.playPurchaseSuccess();
    triggerTrickBanner(`💎 +${pack.coins.toLocaleString()} ${translations[currentLangRef.current].coins}`);
    saveShadowNinjaSave({
      ...saveSnapshotRef.current,
      coins: saveSnapshotRef.current.coins + pack.coins,
      statistics: {
        ...saveSnapshotRef.current.statistics,
        totalCoinsEarned: saveSnapshotRef.current.statistics.totalCoinsEarned + pack.coins,
      },
    });
  }, []);

  const openDailyModal = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    isMenuOpenRef.current = false;
    isDailyOpenRef.current = true;
    recomputePausedRef();
    setIsMenuOpen(false);
    setIsDailyOpen(true);
  }, []);

  const handleStartFromTitle = useCallback(() => {
    const hasProg = missionsCompleted > 0 || highScore > 0 || ninjaScore > 0;
    soundEngine.unlockAndStartMusic();
    screenModeRef.current = 'playing';
    isMenuOpenRef.current = false;
    isShopOpenRef.current = false;
    isDailyOpenRef.current = false;
    ch0FinaleOpenRef.current = false;
    missionCompleteRef.current = false;
    recomputePausedRef();
    setIsMenuOpen(false);
    setIsShopOpen(false);
    setIsDailyOpen(false);
    setCh0FinaleOpen(false);
    setMissionComplete(false);
    setScreenMode('playing');
    window.PGF?.started?.(hasProg ? 'continue' : 'play');
    soundEngine.playCoinPickup();
  }, [missionsCompleted, highScore, ninjaScore]);

  const handleToggleMusicMuted = useCallback(() => {
    soundEngine.unlockAndStartMusic();
    setMusicMuted((prev) => {
      const next = !prev;
      soundEngine.setMusicMuted(next);
      return next;
    });
  }, []);

  const handleChangeMusicVolume = useCallback((val: number) => {
    const clamped = Math.min(1, Math.max(0, val));
    soundEngine.unlockAndStartMusic();
    setMusicVolume(clamped);
    soundEngine.setMusicVolume(clamped);
    if (clamped > 0 && musicMuted) {
      setMusicMuted(false);
      soundEngine.setMusicMuted(false);
    }
  }, [musicMuted]);

  const handleClaimDailyReward = useCallback((multiplier: 1 | 2) => {
    const applyClaim = (mult: 1 | 2) => {
      const nowMs = Date.now();
      if (!canClaimDailyToday(dailyRewards, getLocalDateKey(), nowMs)) return;

      const todayKey = getLocalDateKey();
      const { effective: effectiveDaily } = getEffectiveDailyRewards(dailyRewards, todayKey);
      const isNewCycle = effectiveDaily.streakDay >= 30;
      const targetDay = getNextClaimDay(effectiveDaily, todayKey);
      const entry = DAILY_REWARD_SCHEDULE[targetDay - 1] || DAILY_REWARD_SCHEDULE[0];

      let coinsGranted = entry.coins * mult;
      let nextUnlocked = [...unlockedSuits];
      let nextActiveSuit = currentSuit;
      let nextSkills = { ...skills };
      let nextShurikens = shurikensCount;
      let nextSmoke = smokeCount;
      let milestoneNote = '';
      const caps = getMaxGearStats(nextSkills);
      const langDict = translations[currentLangRef.current];

      if (entry.milestone === 'arsenal') {
        if (nextShurikens < caps.maxShurikens || nextSmoke < caps.maxSmokeBombs) {
          nextShurikens = caps.maxShurikens;
          nextSmoke = caps.maxSmokeBombs;
          milestoneNote = ` · ${langDict.dailyMilestoneArsenal}`;
        } else {
          const fb = entry.fallbackCoins || 250;
          coinsGranted += fb;
          milestoneNote = ` (+${fb})`;
        }
      } else if (entry.milestone === 'skill') {
        const order: SkillKey[] = ['katanaMastery', 'vitality', 'shinobiAgility', 'gearCapacity'];
        const upgradeKey = order.find((k) => (nextSkills[k] || 0) < 5);
        if (upgradeKey) {
          nextSkills = { ...nextSkills, [upgradeKey]: (nextSkills[upgradeKey] || 0) + 1 };
          milestoneNote = ` · ${langDict.dailyMilestoneSkill}`;
        } else {
          const fb = entry.fallbackCoins || 500;
          coinsGranted += fb;
          milestoneNote = ` (+${fb})`;
        }
      } else if (entry.milestone === 'suit_ghost') {
        if (!nextUnlocked.includes('ghost')) {
          nextUnlocked.push('ghost');
          nextActiveSuit = 'ghost';
          shadowHeroRef.current?.setSuit('ghost');
          milestoneNote = ` · ${langDict.dailyMilestoneGhost}`;
        } else {
          const fb = entry.fallbackCoins || 650;
          coinsGranted += fb;
          milestoneNote = ` (+${fb})`;
        }
      } else if (entry.milestone === 'suit_oni') {
        if (!nextUnlocked.includes('oni')) {
          nextUnlocked.push('oni');
          nextActiveSuit = 'oni';
          shadowHeroRef.current?.setSuit('oni');
          milestoneNote = ` · ${langDict.dailyMilestoneOni}`;
        } else {
          const fb = entry.fallbackCoins || 1500;
          coinsGranted += fb;
          milestoneNote = ` (+${fb})`;
        }
      }

      const nextDaily: DailyRewardsSave = {
        streakDay: targetDay,
        lastClaimDate: todayKey,
        claimedDays:
          isNewCycle || effectiveDaily.streakDay === 0
            ? [targetDay]
            : Array.from(new Set([...effectiveDaily.claimedDays, targetDay])).sort((a, b) => a - b),
        cycleCount: isNewCycle ? effectiveDaily.cycleCount + 1 : effectiveDaily.cycleCount,
        lastClaimTimestamp: nowMs,
      };

      const nextCoins = coins + coinsGranted;
      const nextTotalCoins = totalCoinsEarned + coinsGranted;

      setDailyRewards(nextDaily);
      setCoins(nextCoins);
      setTotalCoinsEarned(nextTotalCoins);
      setUnlockedSuits(nextUnlocked);
      setCurrentSuit(nextActiveSuit);
      setSkills(nextSkills);
      setShurikensCount(nextShurikens);
      setSmokeCount(nextSmoke);
      if (entry.milestone === 'skill') {
        setHealth(getMaxHealth(nextSkills));
      }

      soundEngine.playPurchaseSuccess();
      triggerTrickBanner(
        `📅 ${langDict.dailyClaimToast}: +${coinsGranted.toLocaleString()}${milestoneNote}`
      );

      saveShadowNinjaSave({
        ...saveSnapshotRef.current,
        coins: nextCoins,
        costumes: nextUnlocked,
        selectedCostume: nextActiveSuit,
        skills: nextSkills,
        inventory: {
          ...saveSnapshotRef.current.inventory,
          shuriken: nextShurikens,
          smokeBombs: nextSmoke,
        },
        dailyRewards: nextDaily,
        statistics: {
          ...saveSnapshotRef.current.statistics,
          totalCoinsEarned: nextTotalCoins,
        },
      });
    };

    if (multiplier === 2) {
      const todayEntry = getNextDailyEntry(dailyRewards);
      const bonusLabel = `+${(todayEntry.coins * 2).toLocaleString()} ${translations[currentLangRef.current].coins}`;
      const runSim = (onComplete: () => void) => {
        setAdModalState({ open: true, secondsLeft: 5, rewardLabel: bonusLabel });
        let rem = 5;
        const timer = window.setInterval(() => {
          rem -= 1;
          if (rem <= 0) {
            window.clearInterval(timer);
            setAdModalState({ open: false, secondsLeft: 0, rewardLabel: '' });
            onComplete();
          } else {
            setAdModalState({ open: true, secondsLeft: rem, rewardLabel: bonusLabel });
          }
        }, 1000);
      };
      if (window.PGF?.ad?.requestRewarded) {
        window.PGF.ad.requestRewarded(
          {
            adFinished: () => applyClaim(2),
            adError: () => setAdModalState({ open: false, secondsLeft: 0, rewardLabel: '' }),
          },
          runSim
        );
      } else {
        runSim(() => applyClaim(2));
      }
    } else {
      applyClaim(1);
    }
  }, [dailyRewards, unlockedSuits, currentSuit, skills, shurikensCount, smokeCount, coins, totalCoinsEarned]);

  const handleResetProgress = useCallback(() => {
    const fresh = resetShadowNinjaSave(true);
    saveSnapshotRef.current = fresh;
    setCoins(fresh.coins);
    setTotalCoinsEarned(fresh.statistics.totalCoinsEarned);
    setNinjaScore(0);
    setHighScore(0);
    playerLevelRef.current = 1;
    playerXpRef.current = 0;
    setPlayerLevel(1);
    setPlayerXp(0);
    setMissionsCompleted(0);
    setEnemiesDefeatedCount(0);
    setUnlockedSuits(fresh.costumes);
    const nextSuit = fresh.selectedCostume ?? 'shadow';
    setCurrentSuit(nextSuit);
    currentSuitRef.current = nextSuit;
    setCurrentOutfit(fresh.activeOutfit);
    currentOutfitRef.current = fresh.activeOutfit;
    const nextHeroVer: HeroVersion = fresh.settings.heroVersion ?? 'mocap_v2';
    setHeroVersion(nextHeroVer);
    heroVersionRef.current = nextHeroVer;
    shadowHeroRef.current?.setSuit(nextSuit);
    shadowHeroRef.current?.setOutfit(fresh.activeOutfit);
    shadowHeroRef.current?.setHeroVersion(nextHeroVer);
    setSkills(fresh.skills);
    setShurikensCount(fresh.inventory.shuriken);
    setSmokeCount(fresh.inventory.smokeBombs);
    bagRef.current = fresh.inventory.ShinobiBagInventory;
    setBag(fresh.inventory.ShinobiBagInventory);
    setDailyRewards(fresh.dailyRewards ?? createDefaultDailyRewards());
    setHealth(getMaxHealth(fresh.skills));
    playerArmorRef.current = 0;
    setPlayerArmor(0);
    partialWeaponsRef.current = {};
    setPartialWeapons({});
    setSyncedActiveWeapon(null);
    ch0CompletedRef.current = false;
    setCh0Completed(false);
    const resetMode: GameMode = (fresh.gameMode as GameMode) || 'mission_ch0';
    if (gameModeRef.current !== resetMode) {
      switchWorldModeRef.current(resetMode, false);
    } else {
      gameModeRef.current = resetMode;
      setGameMode(resetMode);
    }
    setShadowTraversalGear(getMaxGearStats(fresh.skills).maxShadowTraversalGear);
    shadowTraversalGearRef.current = getMaxGearStats(fresh.skills).maxShadowTraversalGear;
  }, [setSyncedActiveWeapon]);

  const handleExitPortal = useCallback(() => {
    saveShadowNinjaSave(saveSnapshotRef.current);
    window.PGF?.exitToPortal?.();
    ch0FinaleOpenRef.current = false;
    isMenuOpenRef.current = false;
    screenModeRef.current = 'title';
    recomputePausedRef();
    setCh0FinaleOpen(false);
    setIsMenuOpen(false);
    setScreenMode('title');
  }, []);

  const collectWorldCoinsRef = useRef<(picked: number) => void>(() => {});
  collectWorldCoinsRef.current = (picked: number) => {
    if (picked <= 0) return;
    const gained = picked * WORLD_COIN_VALUE;
    setCoins((c) => c + gained);
    setTotalCoinsEarned((tc) => tc + gained);
    grantXp(picked * 15);
    soundEngine.playCoinPickup();
    triggerTrickBanner(`+${gained} ${translations[currentLangRef.current].coinPickedUp}`);
  };

  const collectLootDropRef = useRef<(loot: { type: LootType; amount: number; position: THREE.Vector3 }) => void>(() => {});
  collectLootDropRef.current = (loot) => {
    const tr = translations[currentLangRef.current];
    const caps = gearCapsRef.current;

    if (loot.type === 'coins') {
      setCoins((c) => c + loot.amount);
      setTotalCoinsEarned((tc) => tc + loot.amount);
      grantXp(loot.amount);
      soundEngine.playCoinPickup();
      triggerTrickBanner(`+${loot.amount} ${tr.lootCoins}`);
    } else if (loot.type === 'shuriken') {
      const currentBelt = shurikensCountRef.current;
      const room = Math.max(0, caps.maxShurikens - currentBelt);
      const toBelt = Math.min(room, loot.amount);
      const overflow = loot.amount - toBelt;
      if (toBelt > 0) {
        shurikensCountRef.current = currentBelt + toBelt;
        setShurikensCount(shurikensCountRef.current);
      }
      if (overflow > 0) {
        const nextBag = { ...bagRef.current, spareShurikens: bagRef.current.spareShurikens + overflow };
        bagRef.current = nextBag;
        setBag(nextBag);
        triggerTrickBanner(
          toBelt > 0
            ? `+${toBelt} ${tr.lootShuriken} (+${overflow} ${tr.bagStoredBanner})`
            : `+${overflow} ${tr.lootShuriken} (${tr.bagBeltOverflowBanner})`
        );
      } else {
        triggerTrickBanner(`+${loot.amount} ${tr.lootShuriken}`);
      }
      soundEngine.playPurchaseSuccess();
    } else if (loot.type === 'smoke') {
      const currentBelt = smokeCountRef.current;
      const room = Math.max(0, caps.maxSmokeBombs - currentBelt);
      const toBelt = Math.min(room, loot.amount);
      const overflow = loot.amount - toBelt;
      if (toBelt > 0) {
        smokeCountRef.current = currentBelt + toBelt;
        setSmokeCount(smokeCountRef.current);
      }
      if (overflow > 0) {
        const nextBag = { ...bagRef.current, spareSmokeBombs: bagRef.current.spareSmokeBombs + overflow };
        bagRef.current = nextBag;
        setBag(nextBag);
        triggerTrickBanner(
          toBelt > 0
            ? `+${toBelt} ${tr.lootSmoke} (+${overflow} ${tr.bagStoredBanner})`
            : `+${overflow} ${tr.lootSmoke} (${tr.bagBeltOverflowBanner})`
        );
      } else {
        triggerTrickBanner(`+${loot.amount} ${tr.lootSmoke}`);
      }
      soundEngine.playPurchaseSuccess();
    } else if (loot.type === 'heal') {
      const nextBag = { ...bagRef.current, healingElixirs: bagRef.current.healingElixirs + 1 };
      bagRef.current = nextBag;
      setBag(nextBag);
      soundEngine.playHealPickup();
      triggerTrickBanner(`+1 ${tr.lootHeal} (${tr.bagStoredBanner})`);
    } else if (loot.type === 'armor') {
      const nextBag = { ...bagRef.current, armorPlates: bagRef.current.armorPlates + 1 };
      bagRef.current = nextBag;
      setBag(nextBag);
      soundEngine.playArmorPickup();
      triggerTrickBanner(`+1 ${tr.lootArmor} (${tr.bagStoredBanner})`);
    } else if (loot.type === 'bat') {
      const nextBag = { ...bagRef.current, bats: bagRef.current.bats + 1 };
      bagRef.current = nextBag;
      setBag(nextBag);
      soundEngine.playArmorPickup();
      triggerTrickBanner(`+1 ${tr.lootBat} (${tr.bagStoredBanner})`);
    } else if (loot.type === 'ninjato') {
      const nextBag = { ...bagRef.current, ninjatos: bagRef.current.ninjatos + 1 };
      bagRef.current = nextBag;
      setBag(nextBag);
      soundEngine.playBladeBuffPickup();
      triggerTrickBanner(`+1 ${tr.lootNinjato} (${tr.bagStoredBanner})`);
    } else if (loot.type === 'rifle') {
      const nextBag = { ...bagRef.current, rifles: bagRef.current.rifles + 1 };
      bagRef.current = nextBag;
      setBag(nextBag);
      soundEngine.playArmorPickup();
      triggerTrickBanner(`+1 ${tr.lootRifle} (${tr.bagStoredBanner})`);
    } else if (loot.type === 'knuckle') {
      const nextBag = { ...bagRef.current, knuckles: bagRef.current.knuckles + 1 };
      bagRef.current = nextBag;
      setBag(nextBag);
      soundEngine.playArmorPickup();
      triggerTrickBanner(`+1 ${tr.lootKnuckle} (${tr.bagStoredBanner})`);
    }
  };

  const registerHit = useCallback((count: number, defeated: number) => {
    if (count > 0) {
      setCombo((prev) => {
        const next = prev + count;
        comboRef.current = next;
        if (next >= 20) setComboRating('🐉 SUPREME DRAGON!');
        else if (next >= 15) setComboRating('⚡ SHADOW MASTER!');
        else if (next >= 10) setComboRating('🗡️ NIGHT RONIN!');
        else if (next >= 5) setComboRating('🥋 SHADOW ORDER STRIKE!');
        else setComboRating('💥 CLEAN HIT!');
        return next;
      });

      if (comboTimerRef.current) window.clearTimeout(comboTimerRef.current);
      comboTimerRef.current = window.setTimeout(() => {
        comboRef.current = 0;
        setCombo(0);
        setComboRating('');
      }, 4000);
    }

    if (defeated > 0) {
      const killScore = defeated * 100;
      const killCoins = defeated * ENEMY_KILL_COINS;
      const caps = gearCapsRef.current;

      setEnemiesDefeatedCount((ed) => ed + defeated);
      setCoins((c) => c + killCoins);
      setTotalCoinsEarned((tc) => tc + killCoins);
      grantXp(defeated * 50);

      setNinjaScore((prevScore) => {
        const updatedScore = prevScore + killScore;
        setHighScore((hs) => Math.max(hs, updatedScore));
        return updatedScore;
      });

      setBanditsRemaining((prev) => {
        const updated = Math.max(0, prev - defeated);
        if (updated === 0 && prev > 0) {
          if (missionCompleteTimeoutRef.current) {
            window.clearTimeout(missionCompleteTimeoutRef.current);
          }
          // Brief delay so the final defeated enemy can collapse, dissolve, and drop rooftop loot
          missionCompleteTimeoutRef.current = window.setTimeout(() => {
            missionCompleteTimeoutRef.current = null;
            const missionCoins = MISSION_BASE_COINS;
            setNinjaScore((s) => {
              const afterMission = s + 500;
              setHighScore((hs) => Math.max(hs, afterMission));
              return afterMission;
            });
            setCoins((c) => c + missionCoins);
            setTotalCoinsEarned((tc) => tc + missionCoins);
            setMissionsCompleted((mc) => mc + 1);
            grantXp(150);
            setLastMissionCoins(missionCoins);
            setMissionAdClaimed(false);
            setHealth(maxHealthRef.current);
            soundEngine.playDefeat();
            if (document.pointerLockElement) {
              document.exitPointerLock?.();
            }
            setMissionComplete(true);
            saveShadowNinjaSave({
              ...saveSnapshotRef.current,
              coins: saveSnapshotRef.current.coins + missionCoins,
              score: saveSnapshotRef.current.score + 500,
              highScore: Math.max(saveSnapshotRef.current.highScore, saveSnapshotRef.current.score + 500),
              statistics: {
                ...saveSnapshotRef.current.statistics,
                totalCoinsEarned: saveSnapshotRef.current.statistics.totalCoinsEarned + missionCoins,
                missionsCompleted: saveSnapshotRef.current.statistics.missionsCompleted + 1,
              },
            });
          }, 2400);
        }
        return updated;
      });

      shadowTraversalGearRef.current = caps.maxShadowTraversalGear;
      setShadowTraversalGear(caps.maxShadowTraversalGear);
    }
  }, [grantXp]);

  useEffect(() => {
    const timer = setInterval(() => {
      const maxGear = gearCapsRef.current.maxShadowTraversalGear;
      setShadowTraversalGear((f) => {
        const next = Math.min(maxGear, f + 1);
        shadowTraversalGearRef.current = next;
        return next;
      });
    }, 3200);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const langT = translations[currentLangRef.current] || translations.ru;
    const reportLoading = (pct: number, stage: string) => {
      setLoadingProgress(pct);
      setLoadingStage(stage);
      window.PGF?.loading?.(pct, stage);
    };
    reportLoading(22, langT.loadingStageSdk);

    // --- THREE.JS SCENE SETUP ---
    const scene = new THREE.Scene();
    sceneRef.current = scene;
    scene.background = new THREE.Color(0xfb923c);
    scene.fog = new THREE.FogExp2(0xf97316, 0.0035);

    const camera = new THREE.PerspectiveCamera(
      62,
      container.clientWidth / container.clientHeight,
      0.1,
      900
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const onContextRestored = () => {
      setWebglLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    container.appendChild(renderer.domElement);

    // --- LIGHTING ---
    const ambientLight = new THREE.AmbientLight(0xfeb272, 0.65);
    ambientLightRef.current = ambientLight;
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xffedd5, 2.0);
    sunLight.position.set(150, 90, 70);
    sunLight.castShadow = true;
    sunLight.shadow.mapSize.width = 2048;
    sunLight.shadow.mapSize.height = 2048;
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 500;
    const d = 130;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0004;
    sunLightRef.current = sunLight;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xf43f5e, 1.1);
    rimLight.position.set(-100, 80, -100);
    rimLightRef.current = rimLight;
    scene.add(rimLight);

    // Soft sky-to-ground hemisphere light (cool sky indigo + warm street bounce)
    // Ensures rooftops and architectural crevices are never pitch-black
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0xf59e0b, 0.55);
    scene.add(hemiLight);

    // Warm rooftop lantern / lamppost fill light (amber glow over combat zone at night)
    const rooftopLantern = new THREE.PointLight(0xf59e0b, 1.85, 55, 1.2);
    rooftopLantern.castShadow = false;
    scene.add(rooftopLantern);

    // Dust particles
    const particleCount = 200;
    const particleGeom = new THREE.BufferGeometry();
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount * 3; i += 3) {
      particlePositions[i] = (Math.random() - 0.5) * 80;
      particlePositions[i + 1] = Math.random() * 60;
      particlePositions[i + 2] = (Math.random() - 0.5) * 80;
    }
    particleGeom.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0xfef08a,
      size: 0.35,
      transparent: true,
      opacity: 0.65,
    });
    const dustPoints = new THREE.Points(particleGeom, particleMat);
    scene.add(dustPoints);
    dustParticlesRef.current = dustPoints;

    // Atmospheric Rain Streaks
    const rainCount = 450;
    const rainGeom = new THREE.BufferGeometry();
    const rainPositions = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 80;
      const ry = Math.random() * 60;
      const rz = (Math.random() - 0.5) * 80;
      const idx = i * 6;
      rainPositions[idx] = rx;
      rainPositions[idx + 1] = ry;
      rainPositions[idx + 2] = rz;
      rainPositions[idx + 3] = rx;
      rainPositions[idx + 4] = ry - 1.5;
      rainPositions[idx + 5] = rz;
    }
    rainGeom.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.55,
    });
    const rainLines = new THREE.LineSegments(rainGeom, rainMat);
    rainLines.visible = false;
    scene.add(rainLines);

    // Global Gradient Sky Dome + Multi-Tint Starfield
    const globalSky = createGlobalSkyAndStars();
    scene.add(globalSky.group);

    // Rideable Samurai Warhorse (#19) for Ancient East Night Metropolis
    const warhorseMount = new AncientEastWarhorseMount(graphicsQualityRef.current !== 'low');
    warhorseMountRef.current = warhorseMount;
    scene.add(warhorseMount.group);

    // Hardware PBR Reflections via Procedural Nocturnal Horizon IBL (skipped on software renderers)
    let pmremGen: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      const isSoftware = /SwiftShader|llvmpipe|Software/i.test(gpuStr);
      if (!isSoftware) {
        pmremGen = new THREE.PMREMGenerator(renderer);
        envRT = createNightReflectionEnvMap(pmremGen);
      }
    } catch {
      // Safe fallback without IBL environment
    }

    // Pooled 3D Landing Dust Puffs & Concrete Shockwave Rings (Zero per-landing allocation)
    const dustBurstGeom = new THREE.SphereGeometry(0.42, 7, 7);
    const dustBurstPool: {
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      vel: THREE.Vector3;
      life: number;
      maxLife: number;
      active: boolean;
    }[] = [];
    for (let i = 0; i < 18; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        roughness: 0.95,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(dustBurstGeom, mat);
      mesh.visible = false;
      scene.add(mesh);
      dustBurstPool.push({ mesh, mat, vel: new THREE.Vector3(), life: 0, maxLife: 0.5, active: false });
    }

    const shockRingGeom = new THREE.RingGeometry(0.65, 1.35, 24);
    const shockRingPool: {
      mesh: THREE.Mesh;
      mat: THREE.MeshBasicMaterial;
      life: number;
      maxLife: number;
      active: boolean;
    }[] = [];
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(shockRingGeom, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      scene.add(mesh);
      shockRingPool.push({ mesh, mat, life: 0, maxLife: 0.36, active: false });
    }

    const spawnLandingBurst = (pos: THREE.Vector3, impactSpeed = 8, isHeavy = false) => {
      if (graphicsQualityRef.current === 'low') return;
      const needed = isHeavy ? 10 : 5;
      let spawned = 0;
      for (const p of dustBurstPool) {
        if (p.active) continue;
        p.active = true;
        p.maxLife = isHeavy ? 0.55 : 0.38;
        p.life = p.maxLife;
        const angle = (spawned / needed) * Math.PI * 2 + Math.random() * 0.4;
        const speed = (isHeavy ? 6.5 : 3.5) + Math.min(8, impactSpeed * 0.25) + Math.random() * 2.5;
        p.mesh.position.set(pos.x + Math.cos(angle) * 0.35, pos.y + 0.18, pos.z + Math.sin(angle) * 0.35);
        p.mesh.scale.setScalar(isHeavy ? 0.85 : 0.55);
        p.vel.set(Math.cos(angle) * speed, 1.2 + Math.random() * (isHeavy ? 2.4 : 1.2), Math.sin(angle) * speed);
        p.mat.opacity = isHeavy ? 0.65 : 0.42;
        p.mesh.visible = true;
        spawned++;
        if (spawned >= needed) break;
      }
      if (isHeavy) {
        for (const r of shockRingPool) {
          if (r.active) continue;
          r.active = true;
          r.maxLife = 0.36;
          r.life = r.maxLife;
          r.mesh.position.set(pos.x, pos.y + 0.08, pos.z);
          r.mesh.scale.setScalar(0.6);
          r.mat.opacity = 0.72;
          r.mesh.visible = true;
          break;
        }
      }
    };

    // Runtime Graphics Quality Applier (updates renderer/shadows/particles/IBL without rebuilding scene)
    const applyGraphicsQuality = (q: GraphicsQuality) => {
      if (q === 'low') {
        renderer.setPixelRatio(1);
        renderer.shadowMap.enabled = false;
        sunLight.castShadow = false;
        dustPoints.visible = false;
        allowWeatherRef.current = false;
        rainLines.visible = false;
        scene.environment = null;
        camera.far = 420;
        fogMultiplierRef.current = 1.35;
      } else if (q === 'medium') {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        renderer.shadowMap.enabled = true;
        sunLight.castShadow = true;
        if (sunLight.shadow.mapSize.width !== 1024) {
          sunLight.shadow.mapSize.set(1024, 1024);
          sunLight.shadow.map?.dispose();
          sunLight.shadow.map = null;
        }
        dustPoints.visible = true;
        allowWeatherRef.current = true;
        scene.environment = null;
        camera.far = 650;
        fogMultiplierRef.current = 1.1;
      } else {
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.shadowMap.enabled = true;
        sunLight.castShadow = true;
        if (sunLight.shadow.mapSize.width !== 2048) {
          sunLight.shadow.mapSize.set(2048, 2048);
          sunLight.shadow.map?.dispose();
          sunLight.shadow.map = null;
        }
        dustPoints.visible = true;
        allowWeatherRef.current = true;
        scene.environment = envRT ? envRT.texture : null;
        camera.far = 900;
        fogMultiplierRef.current = 1.0;
      }
      camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
    };
    applyQualityFnRef.current = applyGraphicsQuality;
    applyGraphicsQuality(graphicsQualityRef.current);

    // Active Playable World reference (Chapter 0 Spire / Modern City / Ancient East 755 AD)
    reportLoading(48, langT.loadingStageCity);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let city!: PlayableWorld;

    // Shinobi Character & Physics
    reportLoading(76, langT.loadingStageHero);
    const physics = new ShadowPhysics(new THREE.Vector3(0, 170, 13.5));
    physics.speedMultiplier = getSpeedMultiplier(skillsRef.current);
    physics.onVaultStart = () => {
      spawnLandingBurst(physics.position, 6, false);
      if (physics.isSprinting) {
        triggerTrickBanner(
          currentLangRef.current === 'ru' ? '⚡ ПАРКУР-ПЕРЕМАХ!' : '⚡ SHADOW ORDER VAULT!'
        );
      }
    };
    let _bioLandingImpulsedThisFrame = false;
    physics.onLanding = (impactSpeed, type) => {
      spawnLandingBurst(physics.position, impactSpeed, type === 'heavy' || type === 'roll');
      shadowHero.notifyLandingImpact(impactSpeed);
      city?.notifyPedestrianThreat(
        physics.position,
        impactSpeed >= 10 || type === 'heavy' || type === 'roll' ? 20 : 11,
        3.8
      );
      _bioLandingImpulsedThisFrame = true;
    };
    physics.onSlideStart = (pos) => {
      spawnLandingBurst(pos, 8, false);
    };
    physicsRef.current = physics;

    const shadowHero = new NinjaCharacter(heroVersionRef.current);
    shadowHeroRef.current = shadowHero;
    shadowHero.setSuit(currentSuitRef.current);
    shadowHero.setOutfit(currentOutfitRef.current);
    shadowHero.setActiveTrophyWeapon(activeWeaponRef.current?.type ?? null);
    shadowHero.mesh.position.set(0, 170, 13.5);
    shadowHero.mesh.rotation.y = Math.PI;
    scene.add(shadowHero.mesh);

    // Enemies
    const enemies = new EnemiesManager();
    enemies.damageMultiplier = getDamageMultiplier(skillsRef.current);
    enemiesRef.current = enemies;
    scene.add(enemies.group);

    // 3D Procedural Laser Beacon for Active Rooftop Missions
    const beaconGroup = new THREE.Group();
    beaconGroupRef.current = beaconGroup;

    const beamGeom = new THREE.CylinderGeometry(0.7, 1.4, 260, 16, 1, true);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x06b6d4,
      transparent: true,
      opacity: 0.45,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamMesh = new THREE.Mesh(beamGeom, beamMat);
    beamMesh.position.y = 130;
    beaconGroup.add(beamMesh);

    const beaconPillarCore = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.18, 260, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false })
    );
    beaconPillarCore.position.y = 130;
    beaconGroup.add(beaconPillarCore);

    const groundPulseRing = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 3.8, 24),
      new THREE.MeshBasicMaterial({ color: 0x0ea5e9, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    groundPulseRing.rotation.x = Math.PI / 2;
    groundPulseRing.position.y = 0.35;
    beaconGroup.add(groundPulseRing);

    scene.add(beaconGroup);

    const missionCatalog = [
      {
        type: 'syndicate_ambush' as const,
        titleRu: 'Ликвидация Синдиката «Орочи»',
        titleEn: 'Orochi Syndicate Outpost',
        titleZh: '肃清“大蛇”辛迪加据点',
        districtsRu: ['Неоновая Башня', 'Сектор Акихабара', 'Квартал Роппонги'],
        districtsEn: ['Neon Tower', 'Akihabara Sector', 'Roppongi District'],
        districtsZh: ['霓虹高塔', '秋叶原街区', '六本木区域'],
        color: 0xef4444,
      },
      {
        type: 'hostage_rescue' as const,
        titleRu: 'Спасение Связного Информатора',
        titleEn: 'Liaison Informant Extraction',
        titleZh: '营救暗影联络线人',
        districtsRu: ['Шибуя-Хайтс', 'Финансовый Центр', 'Квартал Гиндза'],
        districtsEn: ['Shibuya Heights', 'Financial Core', 'Ginza Quarter'],
        districtsZh: ['涩谷高地', '金融核心区', '银座区'],
        color: 0x38bdf8,
      },
      {
        type: 'courier_interception' as const,
        titleRu: 'Перехват Курьера Кибер-Данных',
        titleEn: 'Cyber Data Courier Intercept',
        titleZh: '拦截赛博数据信使',
        districtsRu: ['Шинджуку-Кросс', 'Верхняя Линия', 'Квартал Чиёда'],
        districtsEn: ['Shinjuku Cross', 'Highline Skyline', 'Chiyoda Quarter'],
        districtsZh: ['新宿交叉口', '天际高线', '千代田区'],
        color: 0xf59e0b,
      },
    ];

    const spawnDynamicMission = () => {
      const candidates = city.buildings.filter(
        (b) =>
          !b.hasUpperTier &&
          !b.isBridge &&
          b.shape !== 'cylinder' &&
          b.roofY >= 14 &&
          b.box.max.x - b.box.min.x >= 18 &&
          b.box.max.z - b.box.min.z >= 18
      );
      const chosenBuilding =
        candidates[Math.floor(Math.random() * candidates.length)] ||
        pickSafeRoofBuilding(city.buildings) ||
        city.buildings[2];
      const mType = missionCatalog[Math.floor(Math.random() * missionCatalog.length)];
      const districtIdx = Math.floor(Math.random() * mType.districtsRu.length);

      const targetPos = new THREE.Vector3(chosenBuilding.center.x, chosenBuilding.roofY, chosenBuilding.center.z);
      beaconGroup.position.copy(targetPos);
      beamMat.color.setHex(mType.color);
      (groundPulseRing.material as THREE.MeshBasicMaterial).color.setHex(mType.color);

      // Clear existing active bandits, loot drops, wisps & tokens
      if (missionCompleteTimeoutRef.current) {
        window.clearTimeout(missionCompleteTimeoutRef.current);
        missionCompleteTimeoutRef.current = null;
      }
      enemies.clearAll();
      stealthTargetRef.current = null;
      if (stealthPromptVisibleRef.current) {
        stealthPromptVisibleRef.current = false;
        setStealthPromptVisible(false);
      }

      const bounds = {
        minX: chosenBuilding.box.min.x + 1.5,
        maxX: chosenBuilding.box.max.x - 1.5,
        minZ: chosenBuilding.box.min.z + 1.5,
        maxZ: chosenBuilding.box.max.z - 1.5,
      };
      const spanX = Math.max(2, (bounds.maxX - bounds.minX) * 0.55);
      const spanZ = Math.max(2, (bounds.maxZ - bounds.minZ) * 0.55);

      const count = 3 + Math.floor(Math.random() * 3);
      for (let i = 0; i < count; i++) {
        enemies.spawnBandit(
          chosenBuilding.center.x + (Math.random() - 0.5) * spanX,
          chosenBuilding.roofY,
          chosenBuilding.center.z + (Math.random() - 0.5) * spanZ,
          bounds
        );
      }

      setBanditsRemaining(enemies.bandits.length);
      setCurrentMission({
        id: `mission_${Date.now()}`,
        type: mType.type,
        titleRu: mType.titleRu,
        titleEn: mType.titleEn,
        titleZh: mType.titleZh,
        districtRu: mType.districtsRu[districtIdx],
        districtEn: mType.districtsEn[districtIdx],
        districtZh: mType.districtsZh[districtIdx],
        targetPos,
        totalEnemies: count,
        remainingEnemies: count,
        rewardPoints: 500,
      });

      const bannerLang = currentLangRef.current;
      triggerTrickBanner(
        `📍 ${bannerLang === 'ru' ? mType.titleRu : bannerLang === 'zh' ? mType.titleZh : mType.titleEn}`
      );
    };
    spawnMissionRef.current = spawnDynamicMission;

    // --- CHAPTER 0 PROLOGUE STATE MACHINE & WORLD SWITCHER ---
    let ch0PhaseElapsed = 0;
    let ch0ParriedCount = 0;
    let ch0RiftFlash = 0;
    let ch0LastSubId = '';
    let ch0LastPrompt = '';
    let ch0LastBt = false;
    let ch0HudAccum = 0;

    const setCh0PhaseSync = (next: Chapter0Phase) => {
      ch0PhaseRef.current = next;
      ch0PhaseElapsed = 0;
      setCh0Phase(next);
    };

    const triggerFallGrapplePhase = (ch0: Chapter0SpireScene) => {
      physics.releaseShadowTraversal(false);
      physics.position.set(-22.2, 162, 5.5);
      physics.prevPosition.copy(physics.position);
      physics.velocity.set(-0.4, -3.5, 0);
      physics.state = 'AIR';
      physics.facingAngle = Math.PI * 0.5;
      targetCamAngleRef.current.yaw = -Math.PI * 0.48;
      targetCamAngleRef.current.pitch = -0.16;
      ch0.spawnWallSlideSparks(physics.position);
      soundEngine.playThunder();
      soundEngine.playBulletTimeShift(true);
      setCh0PhaseSync('fall_grapple');
    };

    const triggerBulletParryPhase = (ch0: Chapter0SpireScene) => {
      ch0ParriedCount = 0;
      const toKagemaruYaw = Math.atan2(-physics.position.x, -13.5 - physics.position.z);
      physics.facingAngle = toKagemaruYaw;
      shadowHero.mesh.rotation.y = toKagemaruYaw;
      targetCamAngleRef.current.yaw = Math.atan2(physics.position.x, physics.position.z - -13.5);
      targetCamAngleRef.current.pitch = 0.14;
      ch0.spawnBarrageForBulletTime();
      setCh0PhaseSync('bullet_parry');
    };

    const enterBossDuelPhase = () => {
      soundEngine.playBulletTimeShift(false);
      setCh0PhaseSync('boss_duel');
    };

    const applyPlayerDamageCh0 = (amount: number) => {
      if (amount <= 0 || physics.isDodging) return;
      let remaining = amount;
      if (playerArmorRef.current > 0) {
        const absorbed = Math.min(playerArmorRef.current, remaining);
        playerArmorRef.current = Math.max(0, playerArmorRef.current - absorbed);
        setPlayerArmor(playerArmorRef.current);
        remaining -= absorbed;
      }
      if (remaining > 0) {
        const nextHp = healthRef.current - remaining;
        if (nextHp <= 0) {
          // Rooster Talisman / Nano-Stim emergency stabilization so Prologue stays playable
          const secondWind = Math.round(maxHealthRef.current * 0.55);
          healthRef.current = secondWind;
          setHealth(secondWind);
          soundEngine.playHealPickup();
          triggerCameraShake(0.28, 0.22);
          triggerTrickBanner(
            currentLangRef.current === 'ru'
              ? '⚡ НАНО-СТИМУЛЯТОР: ВТОРОЕ ДЫХАНИЕ!'
              : '⚡ NANO-STIM SECOND WIND!'
          );
        } else {
          healthRef.current = nextHp;
          setHealth(nextHp);
        }
      }
      combatTimerRef.current = 4.0;
      shadowHero.triggerHitReaction(amount >= 18);
    };

    const handleCh0Events = (ch0: Chapter0SpireScene, ev: Ch0FrameEvents) => {
      const tr = translations[currentLangRef.current];
      if (ev.thunderTriggered) {
        soundEngine.playThunder();
      }
      if (ev.explodedCount > 0) {
        soundEngine.playExplosion();
        triggerCameraShake(0.48, 0.34);
        triggerSlowMo(0.32, 0.28);
        registerHit(1, 0);
        triggerTrickBanner(
          currentLangRef.current === 'ru' ? '💥 КРИО-ПРОПАН ДЕТОНИРОВАН!' : '💥 CRYO-PROPANE DETONATED!'
        );
      }
      if (ev.jammerDestroyedCount > 0) {
        soundEngine.playExplosion();
        triggerCameraShake(0.32, 0.22);
        registerHit(1, 0);
        triggerTrickBanner(
          currentLangRef.current === 'ru'
            ? `📡 ГЛУШИЛКА УНИЧТОЖЕНА! (${ch0.jammersAlive}/2)`
            : `📡 JAMMER DESTROYED! (${ch0.jammersAlive}/2)`
        );
      }
      if (ev.lootedCrateCount > 0) {
        const caps = gearCapsRef.current;
        shurikensCountRef.current = Math.min(caps.maxShurikens, shurikensCountRef.current + 4 * ev.lootedCrateCount);
        setShurikensCount(shurikensCountRef.current);
        smokeCountRef.current = Math.min(caps.maxSmokeBombs, smokeCountRef.current + ev.lootedCrateCount);
        setSmokeCount(smokeCountRef.current);
        const bonus = 75 * ev.lootedCrateCount;
        setCoins((c) => c + bonus);
        setTotalCoinsEarned((tc) => tc + bonus);
        soundEngine.playPurchaseSuccess();
        triggerTrickBanner(`📦 +4 ${tr.lootShuriken} · +${bonus} ${tr.coins}`);
      }
      if (ev.healedFromCabinet) {
        const nextHp = Math.min(maxHealthRef.current, healthRef.current + 45);
        healthRef.current = nextHp;
        setHealth(nextHp);
        playerArmorRef.current = Math.min(100, playerArmorRef.current + 25);
        setPlayerArmor(playerArmorRef.current);
        soundEngine.playHealPickup();
        triggerTrickBanner(`🩹 +45 ${tr.lootHeal} · +25 ${tr.armorLabel}`);
      }
      if (ev.hvacLaunched) {
        physics.velocity.y = 22.0;
        physics.state = 'AIR';
        physics.isAirTricking = true;
        soundEngine.playJump();
        triggerTrickBanner(currentLangRef.current === 'ru' ? '🌪️ ВОСХОДЯЩИЙ ПОТОК HVAC!' : '🌪️ HVAC UPDRAFT BOOST!');
      }
      if (ev.kagemaruParriedReturn) {
        soundEngine.playPunch(2);
        triggerCameraShake(0.24, 0.16);
        registerHit(1, 0);
      }
      if (ev.kagemaruDamageDealtToPlayer > 0) {
        applyPlayerDamageCh0(ev.kagemaruDamageDealtToPlayer);
      }
      if (ev.kagemaruDefeatedNow && ch0PhaseRef.current !== 'finale_rift' && ch0PhaseRef.current !== 'complete') {
        setCh0PhaseSync('finale_rift');
        ch0RiftFlash = 1.0;
        ch0CompletedRef.current = true;
        setCh0Completed(true);
        soundEngine.playGong();
        triggerSlowMo(0.6, 0.28);
        setMissionsCompleted((mc) => mc + 1);
        grantXp(250);
        setCoins((c) => c + 300);
        setTotalCoinsEarned((tc) => tc + 300);
        setNinjaScore((s) => {
          const next = s + 1200;
          setHighScore((hs) => Math.max(hs, next));
          return next;
        });
        saveShadowNinjaSave({
          ...saveSnapshotRef.current,
          ch0Completed: true,
          coins: saveSnapshotRef.current.coins + 300,
          score: saveSnapshotRef.current.score + 1200,
          highScore: Math.max(saveSnapshotRef.current.highScore, saveSnapshotRef.current.score + 1200),
          statistics: {
            ...saveSnapshotRef.current.statistics,
            totalCoinsEarned: saveSnapshotRef.current.statistics.totalCoinsEarned + 300,
            missionsCompleted: saveSnapshotRef.current.statistics.missionsCompleted + 1,
          },
        });
      }
    };

    const mountWorld = (mode: GameMode, preserveArmor = false) => {
      if (missionCompleteTimeoutRef.current) {
        window.clearTimeout(missionCompleteTimeoutRef.current);
        missionCompleteTimeoutRef.current = null;
      }
      if (city) {
        scene.remove(city.cityGroup);
        city.dispose?.();
      }
      enemies.clearAll();
      pendingStrikeImpactRef.current = null;
      shadowTraversalPullTargetRef.current = null;
      stealthTargetRef.current = null;
      if (stealthPromptVisibleRef.current) {
        stealthPromptVisibleRef.current = false;
        setStealthPromptVisible(false);
      }
      if (inspectPromptIdRef.current !== null) {
        inspectPromptIdRef.current = null;
        setInspectPrompt(null);
      }
      setInspectLore(null);
      if (inspectLoreTimeoutRef.current) {
        window.clearTimeout(inspectLoreTimeoutRef.current);
        inspectLoreTimeoutRef.current = null;
      }
      physics.dismountHorse(false);
      setIsMountedHud(false);
      if (nearHorsePromptRef.current) {
        nearHorsePromptRef.current = false;
        setNearHorsePrompt(false);
      }
      warhorseMount.dismountAt(new THREE.Vector3(6.5, 0, -10.5), -0.45);
      warhorseMount.setWorldVisibility(mode === 'free_ancient');
      beaconGroup.visible = false;
      setCurrentMission(null);
      setBanditsRemaining(0);
      missionCompleteRef.current = false;
      setMissionComplete(false);

      ch0LastSubId = '';
      ch0LastPrompt = '';
      ch0LastBt = false;
      ch0PhaseElapsed = 0;
      ch0ParriedCount = 0;
      ch0RiftFlash = 0;
      setCh0SubCue(null);
      setCh0PromptText(null);
      setCh0BulletTimeActive(false);
      ch0FinaleOpenRef.current = false;
      setCh0FinaleOpen(false);
      recomputePausedRef();

      if (mode === 'mission_ch0') {
        const ch0 = new Chapter0SpireScene(maxAniso);
        ch0SceneRef.current = ch0;
        city = ch0;
        cityRef.current = ch0;
        scene.add(ch0.cityGroup);

        physics.maxSkyAltitude = 245;
        physics.minFloorY = 120;
        physics.mapBoundsHalf = 60;

        const sp = ch0.getSpawnPoint();
        physics.releaseShadowTraversal(false);
        physics.position.copy(sp);
        physics.prevPosition.copy(sp);
        physics.velocity.set(0, 0, 0);
        physics.state = 'GROUND';
        physics.facingAngle = Math.PI;
        camAngleRef.current.yaw = 0;
        camAngleRef.current.pitch = 0.2;
        targetCamAngleRef.current.yaw = 0;
        targetCamAngleRef.current.pitch = 0.2;
        shadowHero.mesh.position.copy(sp);
        shadowHero.mesh.rotation.y = Math.PI;

        setCh0PhaseSync('intro_cutscene');
        setCh0BossHud({
          hp: ch0.kagemaruMaxHp,
          maxHp: ch0.kagemaruMaxHp,
          shield: ch0.kagemaruMaxShield,
          maxShield: ch0.kagemaruMaxShield,
          jammersAlive: ch0.jammersAlive,
        });
      } else if (mode === 'free_ancient') {
        ch0SceneRef.current = null;
        const anc = new AncientEastWorld(maxAniso);
        city = anc;
        cityRef.current = anc;
        scene.add(anc.cityGroup);

        physics.maxSkyAltitude = 110;
        physics.minFloorY = -0.6;
        physics.mapBoundsHalf = 162;

        const sp = anc.getSpawnPoint();
        physics.releaseShadowTraversal(false);
        physics.position.copy(sp);
        physics.prevPosition.copy(sp);
        physics.velocity.set(0, 0, 0);
        physics.state = 'GROUND';
        physics.facingAngle = Math.PI;
        camAngleRef.current.yaw = 0;
        camAngleRef.current.pitch = 0.22;
        targetCamAngleRef.current.yaw = 0;
        targetCamAngleRef.current.pitch = 0.22;
        shadowHero.mesh.position.copy(sp);
        shadowHero.mesh.rotation.y = Math.PI;
      } else {
        ch0SceneRef.current = null;
        const mod = new CityGenerator(maxAniso);
        city = mod;
        cityRef.current = mod;
        scene.add(mod.cityGroup);

        physics.maxSkyAltitude = 120;
        physics.minFloorY = 0.0;
        physics.mapBoundsHalf = 202;

        const sb = pickSafeRoofBuilding(mod.buildings) || mod.buildings[0];
        const sp = new THREE.Vector3(sb.center.x, sb.roofY, sb.center.z);
        physics.releaseShadowTraversal(false);
        physics.position.copy(sp);
        physics.prevPosition.copy(sp);
        physics.velocity.set(0, 0, 0);
        physics.state = 'GROUND';
        physics.facingAngle = Math.PI;
        camAngleRef.current.yaw = 0;
        camAngleRef.current.pitch = 0.22;
        targetCamAngleRef.current.yaw = 0;
        targetCamAngleRef.current.pitch = 0.22;
        shadowHero.mesh.position.copy(sp);
        shadowHero.mesh.rotation.y = Math.PI;
      }

      healthRef.current = maxHealthRef.current;
      setHealth(maxHealthRef.current);
      if (!preserveArmor) {
        playerArmorRef.current = 0;
        setPlayerArmor(0);
      }
      shadowTraversalGearRef.current = gearCapsRef.current.maxShadowTraversalGear;
      setShadowTraversalGear(gearCapsRef.current.maxShadowTraversalGear);
    };

    switchWorldModeRef.current = (mode: GameMode, skipToPlaying = false) => {
      gameModeRef.current = mode;
      setGameMode(mode);
      mountWorld(mode, false);
      saveShadowNinjaSave({
        ...saveSnapshotRef.current,
        gameMode: mode,
        playerArmor: 0,
      });
      if (skipToPlaying) {
        screenModeRef.current = 'playing';
        isMenuOpenRef.current = false;
        isShopOpenRef.current = false;
        isDailyOpenRef.current = false;
        ch0FinaleOpenRef.current = false;
        missionCompleteRef.current = false;
        recomputePausedRef();
        setScreenMode('playing');
        setIsMenuOpen(false);
        setIsShopOpen(false);
        setIsDailyOpen(false);
        setCh0FinaleOpen(false);
        setMissionComplete(false);
      }
    };

    mountWorld(gameModeRef.current, true);

    // 3D Braided Titanium-Steel Grapple Wire (High-tension shinobi cable)
    const shadowWireGeom = new THREE.CylinderGeometry(0.024, 0.024, 1, 6);
    const shadowWireMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      emissive: 0x0f172a,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.92,
    });
    const shadowWireMesh = new THREE.Mesh(shadowWireGeom, shadowWireMat);
    shadowWireMesh.visible = false;
    scene.add(shadowWireMesh);
    shadowWireMeshRef.current = shadowWireMesh;

    const shadowWireMesh2 = new THREE.Mesh(shadowWireGeom, shadowWireMat.clone());
    shadowWireMesh2.visible = false;
    scene.add(shadowWireMesh2);

    // 3D 4-Pronged Forged Steel Kaginawa Grappling Hook
    const grappleClaw = new THREE.Group();
    const clawBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.085, 0.34, 8),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.95, roughness: 0.18 })
    );
    grappleClaw.add(clawBase);
    const cordCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.068, 0.018, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, metalness: 0.2 })
    );
    cordCollar.rotation.x = Math.PI / 2;
    cordCollar.position.y = -0.13;
    grappleClaw.add(cordCollar);
    for (let cp = 0; cp < 4; cp++) {
      const prong = new THREE.Mesh(
        new THREE.ConeGeometry(0.036, 0.28, 5),
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.95, roughness: 0.12 })
      );
      const prongAngle = (cp * Math.PI * 2) / 4;
      prong.position.set(Math.cos(prongAngle) * 0.11, 0.08, Math.sin(prongAngle) * 0.11);
      prong.rotation.z = Math.cos(prongAngle) * -0.78;
      prong.rotation.x = Math.sin(prongAngle) * 0.78;
      grappleClaw.add(prong);
    }
    grappleClaw.visible = false;
    scene.add(grappleClaw);

    // 3D Combat Throwing Kunai Anchor (for Kunai Strike & Kaginawa Pull)
    const kunaiAnchor = new THREE.Group();
    const kunaiBlade = new THREE.Mesh(
      new THREE.ConeGeometry(0.055, 0.32, 4),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.95, roughness: 0.12 })
    );
    kunaiBlade.position.y = 0.14;
    kunaiAnchor.add(kunaiBlade);
    const kunaiGrip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.024, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 })
    );
    kunaiGrip.position.y = -0.06;
    kunaiAnchor.add(kunaiGrip);
    const kunaiRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.04, 0.012, 6, 12),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, metalness: 0.85, roughness: 0.25 })
    );
    kunaiRing.position.y = -0.17;
    kunaiAnchor.add(kunaiRing);
    kunaiAnchor.visible = false;
    scene.add(kunaiAnchor);

    // 3D Shinobi Diamond Lock-On Reticle (rotated 45-deg diamond geometry)
    const reticleGroup = new THREE.Group();
    const reticleRing = new THREE.Mesh(
      new THREE.RingGeometry(0.75, 1.0, 4),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    reticleRing.rotation.z = Math.PI / 4;
    reticleGroup.add(reticleRing);
    const reticleDot = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 4),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    reticleDot.rotation.z = Math.PI / 4;
    reticleGroup.add(reticleDot);
    reticleGroup.visible = false;
    scene.add(reticleGroup);

    // --- KEYBOARD LISTENERS ---
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'F1') {
        e.preventDefault();
        setShowTelemetry((v) => !v);
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        inputRef.current = { forward: 0, strafe: 0, jump: false, sprint: false, walk: false, shadowSwing: false, crouch: false, isInCombat: false, isAttacking: false };
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        if (isDailyOpenRef.current) {
          isDailyOpenRef.current = false;
          recomputePausedRef();
          setIsDailyOpen(false);
          return;
        }
        if (isShopOpenRef.current) {
          isShopOpenRef.current = false;
          recomputePausedRef();
          setIsShopOpen(false);
          return;
        }
        if (screenModeRef.current !== 'playing') {
          if (isMenuOpenRef.current) {
            isMenuOpenRef.current = false;
            recomputePausedRef();
            setIsMenuOpen(false);
          }
          return;
        }
        setIsMenuOpen((v) => {
          const next = !v;
          isMenuOpenRef.current = next;
          recomputePausedRef();
          return next;
        });
        return;
      }
      if (e.code === 'KeyI' && screenModeRef.current === 'playing' && !isMenuOpenRef.current && !isDailyOpenRef.current) {
        e.preventDefault();
        if (isShopOpenRef.current) {
          isShopOpenRef.current = false;
          recomputePausedRef();
          setIsShopOpen(false);
        } else {
          openShopModal('bag');
        }
        return;
      }
      if (isPausedRef.current) return;
      if (e.code === 'Space') e.preventDefault();
      if (e.code === 'Tab') {
        e.preventDefault();
        cycleWeaponRef.current(1, true);
        return;
      }

      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          inputRef.current.forward = 1;
          break;
        case 'KeyS':
        case 'ArrowDown':
          inputRef.current.forward = -1;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          inputRef.current.strafe = -1;
          break;
        case 'KeyD':
        case 'ArrowRight':
          inputRef.current.strafe = 1;
          break;
        case 'Space': {
          inputRef.current.jump = true;
          if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current && ch0PhaseRef.current === 'intro_cutscene') {
            triggerFallGrapplePhase(ch0SceneRef.current);
            break;
          }

          // 1. Shadow Perfect Dodge window during enemy danger attack
          const imminentBandit = enemies.checkPerfectDodgeWindow(physics.position);
          if (imminentBandit) {
            enemies.triggerPerfectDodgeCounter(imminentBandit, physics.position);
            shadowHero.triggerPerfectDodge('back');
            const toAttacker = imminentBandit.position.clone().sub(physics.position).setY(0).normalize();
            physics.triggerDodge(toAttacker.clone().negate(), true);
            triggerSlowMo(0.45, 0.22);
            triggerCameraShake(0.25, 0.18);
            registerHit(1, 0);
            triggerTrickBanner(currentLang === 'ru' ? '⚡ ИДЕАЛЬНОЕ УКЛОНЕНИЕ! +150' : '⚡ PERFECT DODGE! +150');
            combatTimerRef.current = 4.0;
            break;
          }

          // 2. Acrobatic combat dodge roll / flip when in combat on ground
          if (combatTimerRef.current > 0 && physics.state === 'GROUND') {
            const dodgeDir = new THREE.Vector3();
            if (inputRef.current.forward !== 0 || inputRef.current.strafe !== 0) {
              const fwd = new THREE.Vector3(-Math.sin(camAngleRef.current.yaw), 0, -Math.cos(camAngleRef.current.yaw));
              const right = new THREE.Vector3(Math.cos(camAngleRef.current.yaw), 0, -Math.sin(camAngleRef.current.yaw));
              dodgeDir.addScaledVector(fwd, inputRef.current.forward).addScaledVector(right, inputRef.current.strafe).normalize();
            } else {
              dodgeDir.set(Math.sin(physics.facingAngle), 0, Math.cos(physics.facingAngle)).negate();
            }
            physics.triggerDodge(dodgeDir, false);
            shadowHero.triggerDodge(inputRef.current.strafe > 0 ? 'right' : inputRef.current.strafe < 0 ? 'left' : 'back');
            break;
          }

          if (physics.state === 'WALL_RUN' || physics.state === 'WALL_STICK') {
            const bounced = physics.triggerWallBounce(city);
            if (bounced) {
              triggerTrickBanner('💨 WALL BOUNCE! +75');
            }
          }
          break;
        }
        case 'ShiftLeft':
        case 'ShiftRight':
          inputRef.current.sprint = true;
          break;
        case 'AltLeft':
        case 'AltRight':
          e.preventDefault();
          inputRef.current.walk = true;
          break;
        case 'KeyE': {
          if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current && ch0PhaseRef.current === 'fall_grapple') {
            const ch0 = ch0SceneRef.current;
            const lookDir = new THREE.Vector3(
              -Math.sin(camAngleRef.current.yaw),
              Math.tan(-camAngleRef.current.pitch + 0.1),
              -Math.cos(camAngleRef.current.yaw)
            ).normalize();
            const zipTarget = ch0.findZipTarget(physics.position, lookDir, 140);
            if (zipTarget) {
              physics.startZipToTarget(zipTarget, () => {
                triggerBulletParryPhase(ch0);
              });
              shadowHero.triggerShadowTraversalPellet();
              soundEngine.playShadowTraversalShoot();
              break;
            }
          }
          if (physics.isMounted) {
            const hp = physics.position.clone();
            const hy = physics.facingAngle;
            physics.dismountHorse(false);
            warhorseMount.dismountAt(hp, hy);
            setIsMountedHud(false);
          }
          inputRef.current.shadowSwing = true;
          if (physics.state !== 'SWINGING') {
            const lookDir = new THREE.Vector3(
              -Math.sin(camAngleRef.current.yaw),
              Math.tan(-camAngleRef.current.pitch + 0.1),
              -Math.cos(camAngleRef.current.yaw)
            ).normalize();
            const attached = physics.attachShadowTraversal(physics.position, lookDir, city);
            if (attached) {
              shadowHero.triggerShadowTraversalPellet();
            }
          }
          break;
        }
        case 'KeyF': {
          if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current && ch0PhaseRef.current === 'bullet_parry') {
            const ch0 = ch0SceneRef.current;
            const parried = ch0.tryParryProjectiles(physics.position);
            shadowHero.triggerKatanaStance(ch0ParriedCount % 3);
            if (parried > 0) {
              ch0ParriedCount += parried;
              soundEngine.playBladeBuffPickup();
              triggerCameraShake(0.24, 0.14);
              triggerTrickBanner(currentLangRef.current === 'ru' ? '⚔️ ОТРАЖЕНО В КАГЭМАРУ!' : '⚔️ PARRIED BACK!');
            }
            if (ch0ParriedCount >= 2) {
              enterBossDuelPhase();
            }
            break;
          }

          // 1. STEALTH TAKEDOWN PRIORITY (if eligible unaware/rear/ledge target is in range)
          if (stealthTargetRef.current) {
            executeStealthTakedown(stealthTargetRef.current);
            break;
          }

          // 2. FINISHER OR CONTEXTUAL KATANA STANCE SLASH
          const targetEnemy = enemies.bandits.find(
            (b) =>
              b.state !== 'KNOCKED_OUT' &&
              b.state !== 'DISSOLVING' &&
              b.state !== 'FALLING_OFF_ROOF' &&
              Math.abs(b.position.y - physics.position.y) <= 2.0 &&
              Math.hypot(b.position.x - physics.position.x, b.position.z - physics.position.z) <= 2.65 &&
              (b.health < 50 || b.state === 'SHADOW_SNARED' || b.flinchTimer > 0.15)
          );
          if (targetEnemy) {
            const aimAngle = Math.atan2(targetEnemy.position.x - physics.position.x, targetEnemy.position.z - physics.position.z);
            physics.facingAngle = aimAngle;
            shadowHero.mesh.rotation.y = aimAngle;
            shadowHero.triggerFinisher(1); // Blade Thrust & Sheath
            const { hitCount, defeatedCount } = enemies.performFinisher(physics.position, physics.facingAngle, 1);
            registerHit(hitCount, defeatedCount);
            hitStopTimerRef.current = 0.08;
            triggerCameraShake(0.35, 0.22);
            triggerSlowMo(0.35, 0.20);
            cinematicFinisherTimerRef.current = 1.0; // Trigger dramatic low camera
            triggerTrickBanner(currentLang === 'ru' ? '🗡️ ДОБИВАНИЕ КАТАНОЙ И ВЛОЖЕНИЕ В НОЖНЫ! +250' : '🗡️ SHADOW ORDER EXECUTE & SHEATH! +250');
            combatTimerRef.current = 4.0;
            practiceCombatUntilRef.current = performance.now() + 2800;
          } else {
            katanaStanceRef.current = (katanaStanceRef.current + 1) % 3;
            lastKatanaTimeRef.current = Date.now();
            const stanceFwd = new THREE.Vector3(Math.sin(physics.facingAngle), 0, Math.cos(physics.facingAngle)).normalize();
            if (physics.state === 'GROUND') {
              physics.velocity.addScaledVector(stanceFwd, 2.4);
            }
            shadowHero.triggerKatanaStance(katanaStanceRef.current);
            pendingStrikeImpactRef.current = {
              series: 0,
              strike: katanaStanceRef.current,
              forward: stanceFwd,
              forwardImpulse: 0.7,
              impactAtProgress: 0.44,
              weapon: activeWeaponRef.current?.type ?? null,
            };
            const stanceNamesRu = ['⚔️ КРУГОВОЙ ВЗМАХ КАТАНОЙ! (I)', '⚔️ РАССЕЧЕНИЕ В ПРЫЖКЕ! (II)', '🌪️ ВИХРЬ 360° БУРЯ КЛИНКА! (III)'];
            const stanceNamesEn = ['⚔️ HORIZONTAL CIRCULAR SLASH! (I)', '⚔️ LEAPING OVERHEAD CLEAVE! (II)', '🌪️ 360° CYCLONE BLADE WHIRLWIND! (III)'];
            triggerTrickBanner(currentLang === 'ru' ? stanceNamesRu[katanaStanceRef.current] : stanceNamesEn[katanaStanceRef.current]);
            combatTimerRef.current = 4.0;
            practiceCombatUntilRef.current = performance.now() + 2800;
          }
          break;
        }
        case 'KeyV': {
          if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current) {
            const ch0 = ch0SceneRef.current;
            const parriedCh0 = ch0.tryParryProjectiles(physics.position);
            if (parriedCh0 > 0) {
              ch0ParriedCount += parriedCh0;
              shadowHero.triggerKatanaStance(ch0ParriedCount % 3);
              soundEngine.playBladeBuffPickup();
              triggerCameraShake(0.24, 0.14);
              triggerTrickBanner(currentLangRef.current === 'ru' ? '⚔️ ОТРАЖЕНО В КАГЭМАРУ!' : '⚔️ PARRIED BACK!');
              if (ch0PhaseRef.current === 'bullet_parry' && ch0ParriedCount >= 2) {
                enterBossDuelPhase();
              }
              break;
            }
          }

          // KATANA PARRY & INSTANT RIPOSTE COUNTER-LUNGE
          const parried = enemies.triggerParry();
          katanaStanceRef.current = (katanaStanceRef.current + 1) % 3;
          lastKatanaTimeRef.current = Date.now();
          const counterFwd = new THREE.Vector3(Math.sin(physics.facingAngle), 0, Math.cos(physics.facingAngle)).normalize();
          if (physics.state === 'GROUND') {
            physics.velocity.addScaledVector(counterFwd, 2.8);
          }
          shadowHero.triggerKatanaParry(true);
          pendingStrikeImpactRef.current = {
            series: 0,
            strike: 3,
            forward: counterFwd,
            forwardImpulse: 0.9,
            impactAtProgress: 0.44,
            weapon: activeWeaponRef.current?.type ?? null,
          };
          if (parried) {
            hitStopTimerRef.current = 0.07;
            triggerCameraShake(0.24, 0.15);
          }
          triggerTrickBanner(
            parried
              ? (currentLang === 'ru' ? '⚔️ ПАРИРОВАНИЕ И РИПОСТ!' : '⚔️ PARRY & RIPOSTE!')
              : (currentLang === 'ru' ? '⚔️ ЗАЩИТА И ВЫПАД-РИПОСТ!' : '⚔️ GUARD & RIPOSTE THRUST!')
          );
          combatTimerRef.current = 4.0;
          practiceCombatUntilRef.current = performance.now() + 2800;
          break;
        }
        case 'KeyQ': {
          // SHURIKEN VOLLEY (POSE 9: AIR BACKFLIP FAN / POSE 10: LOW SLANTED WHIP)
          if (shurikensCountRef.current > 0) {
            shurikensCountRef.current = Math.max(0, shurikensCountRef.current - 1);
            setShurikensCount(shurikensCountRef.current);
            const aimAngle = Math.atan2(
              -Math.sin(camAngleRef.current.yaw),
              -Math.cos(camAngleRef.current.yaw)
            );
            physics.facingAngle = aimAngle;
            shadowHero.mesh.rotation.y = aimAngle;

            const isAir = physics.state === 'AIR' || physics.isDiving;
            shadowHero.triggerShurikenPose(isAir ? 0 : 1);

            const wristPos = new THREE.Vector3();
            shadowHero.getRightWristPosition(wristPos);
            const shootDir = new THREE.Vector3(
              -Math.sin(camAngleRef.current.yaw),
              Math.tan(-camAngleRef.current.pitch + 0.05),
              -Math.cos(camAngleRef.current.yaw)
            ).normalize();
            enemies.shootShurikens(wristPos, shootDir);
            if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current && ch0PhaseRef.current === 'boss_duel') {
              const ch0 = ch0SceneRef.current;
              const hitEv: Ch0FrameEvents = {
                thunderTriggered: false,
                lightningFlash: 0,
                explodedCount: 0,
                jammerDestroyedCount: 0,
                lootedCrateCount: 0,
                healedFromCabinet: false,
                hvacLaunched: false,
                kagemaruDamageDealtToPlayer: 0,
                kagemaruParriedReturn: false,
                kagemaruDefeatedNow: false,
              };
              const probe = new THREE.Vector3();
              for (let d = 3; d <= 24; d += 3) {
                probe.copy(physics.position).addScaledVector(shootDir, d);
                probe.y = physics.position.y + 1.0;
                if (ch0.strikeAtPosition(probe, 2.8, 38, hitEv)) {
                  handleCh0Events(ch0, hitEv);
                  break;
                }
              }
            }
            city.notifyPedestrianThreat(physics.position, 14, 3.2);
            triggerTrickBanner(isAir ? '🗡️ AIR BACKFLIP SHURIKEN FAN!' : '🗡️ LOW WHIP SHURIKEN VOLLEY!');
            combatTimerRef.current = 4.0;
          }
          break;
        }
        case 'KeyR': {
          // SMOKE BOMB THROW
          if (smokeCountRef.current > 0) {
            smokeCountRef.current = Math.max(0, smokeCountRef.current - 1);
            setSmokeCount(smokeCountRef.current);
            const shootDir = new THREE.Vector3(
              -Math.sin(camAngleRef.current.yaw),
              Math.tan(-camAngleRef.current.pitch - 0.1),
              -Math.cos(camAngleRef.current.yaw)
            ).normalize();
            enemies.throwSmokeBomb(physics.position, shootDir);
            city.notifyPedestrianThreat(physics.position, 18, 4.0);
            shadowHero.triggerShadowTraversalPellet();
            triggerTrickBanner('🌫️ SMOKE-SCREEN! BLINDED!');
            combatTimerRef.current = 4.0;
          }
          break;
        }
        case 'Digit1': {
          handleUseBagItemRef.current('healingElixirs');
          break;
        }
        case 'Digit2': {
          handleUseBagItemRef.current('armorPlates');
          break;
        }
        case 'Digit3': {
          handleQuickEquipWeaponRef.current();
          break;
        }
        case 'KeyC': {
          const horizSpeed = Math.sqrt(physics.velocity.x * physics.velocity.x + physics.velocity.z * physics.velocity.z);
          if ((inputRef.current.sprint || horizSpeed > 4.5) && physics.state === 'GROUND') {
            const slid = physics.triggerSlide();
            if (slid) {
              triggerTrickBanner('💨 NINJA SLIDE!');
              break;
            }
          }
          // Crouch is strictly allowed ONLY outside of combat when deliberately holding crouch key
          const isBusyWithCombat = combatTimerRef.current > 0 || shadowHero.isAttacking();
          if (!isBusyWithCombat) {
            inputRef.current.crouch = true;
          }
          break;
        }
        case 'ControlLeft':
        case 'ControlRight': {
          const isBusyWithCombat = combatTimerRef.current > 0 || shadowHero.isAttacking();
          if (!isBusyWithCombat) {
            inputRef.current.crouch = true;
          }
          break;
        }
        case 'KeyG': {
          const info = city.triggerInspect?.(physics.position) ?? null;
          if (info) {
            shadowHero.triggerInteract();
            soundEngine.playAncientInspect(info.soundKind);
            setInspectLore(info);
            if (inspectLoreTimeoutRef.current) window.clearTimeout(inspectLoreTimeoutRef.current);
            inspectLoreTimeoutRef.current = window.setTimeout(() => {
              setInspectLore(null);
            }, 4600);
          }
          break;
        }
        case 'KeyH': {
          if (gameModeRef.current !== 'free_ancient') break;
          if (physics.isMounted) {
            const horsePos = physics.position.clone();
            const horseYaw = physics.facingAngle;
            physics.dismountHorse(true);
            warhorseMount.dismountAt(horsePos, horseYaw);
            setIsMountedHud(false);
            soundEngine.playHorseMount(false);
            triggerTrickBanner(translations[currentLangRef.current].horseDismountedBanner);
          } else if (physics.state === 'GROUND' || physics.position.y <= 9.5) {
            const stables = city.getHorseStablePoints?.() ?? [];
            let mountPos = physics.position;
            let mountYaw = physics.facingAngle;
            if (physics.position.distanceTo(warhorseMount.parkedPos) <= 4.5) {
              mountPos = warhorseMount.parkedPos;
              mountYaw = warhorseMount.parkedYaw;
            } else {
              const nearStable = stables.find((st) => st.pos.distanceTo(physics.position) <= 4.5);
              if (nearStable) {
                mountPos = nearStable.pos;
                mountYaw = nearStable.yaw;
              }
            }
            physics.mountHorse(mountPos, mountYaw);
            warhorseMount.mountAt(physics.position, physics.facingAngle);
            setIsMountedHud(true);
            soundEngine.playHorseMount(true);
            triggerTrickBanner(translations[currentLangRef.current].horseMountedBanner);
          }
          break;
        }
        case 'KeyB':
          setCameraMode((m) => {
            const next = m === 'dynamic' ? 'cinematic' : 'dynamic';
            cameraModeRef.current = next;
            return next;
          });
          break;
        case 'KeyM':
          setIsMuted((m) => {
            soundEngine.setMuted(!m);
            return !m;
          });
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          if (inputRef.current.forward === 1) inputRef.current.forward = 0;
          break;
        case 'KeyS':
        case 'ArrowDown':
          if (inputRef.current.forward === -1) inputRef.current.forward = 0;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          if (inputRef.current.strafe === -1) inputRef.current.strafe = 0;
          break;
        case 'KeyD':
        case 'ArrowRight':
          if (inputRef.current.strafe === 1) inputRef.current.strafe = 0;
          break;
        case 'Space':
          inputRef.current.jump = false;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          inputRef.current.sprint = false;
          break;
        case 'AltLeft':
        case 'AltRight':
          inputRef.current.walk = false;
          break;
        case 'KeyC':
        case 'ControlLeft':
        case 'ControlRight':
          inputRef.current.crouch = false;
          break;
        case 'KeyE':
          inputRef.current.shadowSwing = false;
          physics.releaseShadowTraversal(false);
          break;
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      const cfg = cameraConfigRef.current;
      // Standard third-person camera look:
      // Moving mouse RIGHT turns view to the right
      // Moving mouse LEFT turns view to the left
      // Moving mouse UP tilts view upwards
      // Moving mouse DOWN tilts view downwards
      const sens = 0.0028 * cfg.sensitivity;
      const multX = cfg.invertX ? 1 : -1;
      const multY = cfg.invertY ? -1 : 1;

      if (document.pointerLockElement === container) {
        targetCamAngleRef.current.yaw += e.movementX * sens * multX;
        targetCamAngleRef.current.pitch = Math.max(
          -0.72,
          Math.min(0.92, targetCamAngleRef.current.pitch + e.movementY * sens * multY)
        );
      } else if (mouseDragRef.current.isDragging) {
        const dx = e.clientX - mouseDragRef.current.lastX;
        const dy = e.clientY - mouseDragRef.current.lastY;
        mouseDragRef.current.lastX = e.clientX;
        mouseDragRef.current.lastY = e.clientY;
        targetCamAngleRef.current.yaw += dx * sens * 1.5 * multX;
        targetCamAngleRef.current.pitch = Math.max(
          -0.72,
          Math.min(0.92, targetCamAngleRef.current.pitch + dy * sens * 1.5 * multY)
        );
      }
    };

    const executeStealthTakedown = (target: any) => {
      if (!target) return;
      const enemyFwdX = Math.sin(target.mesh.rotation.y);
      const enemyFwdZ = Math.cos(target.mesh.rotation.y);
      physics.position.set(
        target.position.x - enemyFwdX * 1.15,
        target.position.y,
        target.position.z - enemyFwdZ * 1.15
      );
      physics.velocity.set(0, 0, 0);
      const aimAngle = Math.atan2(target.position.x - physics.position.x, target.position.z - physics.position.z);
      physics.facingAngle = aimAngle;
      shadowHero.mesh.rotation.y = aimAngle;
      shadowHero.triggerFinisher(1);

      const { defeatedCount } = enemies.performStealthTakedown(target);
      registerHit(1, defeatedCount);
      setNinjaScore((s) => s + 150);
      hitStopTimerRef.current = 0.075;
      triggerCameraShake(0.28, 0.18);
      triggerSlowMo(0.32, 0.25);
      cinematicFinisherTimerRef.current = 0.85;
      spawnLandingBurst(target.position, 10, true);
      triggerTrickBanner(currentLangRef.current === 'ru' ? '⚔️ СКРЫТНОЕ УСТРАНЕНИЕ! +250' : '⚔️ STEALTH TAKEDOWN! +250');

      stealthTargetRef.current = null;
      if (stealthPromptVisibleRef.current) {
        stealthPromptVisibleRef.current = false;
        setStealthPromptVisible(false);
      }
    };

    const executeGroundKatanaStrike = () => {
      const equipped = activeWeaponRef.current;
      const aimAngle = Math.atan2(
        -Math.sin(camAngleRef.current.yaw),
        -Math.cos(camAngleRef.current.yaw)
      );

      // TROPHY RIFLE: Fire instant high-velocity tracer round toward visible enemy or crosshair!
      if (equipped?.type === 'rifle') {
        const camForward = new THREE.Vector3(
          -Math.sin(camAngleRef.current.yaw) * Math.cos(camAngleRef.current.pitch),
          -Math.sin(camAngleRef.current.pitch),
          -Math.cos(camAngleRef.current.yaw) * Math.cos(camAngleRef.current.pitch)
        ).normalize();

        const aimTarget = enemies.findTargetEnemy(physics.position, camForward, 58, 0.25);
        const targetWorld = aimTarget
          ? aimTarget.position.clone().add(new THREE.Vector3(0, 1.15, 0))
          : physics.position.clone().add(new THREE.Vector3(0, 1.38, 0)).addScaledVector(camForward, 42);

        const targetFacingYaw = aimTarget
          ? Math.atan2(targetWorld.x - physics.position.x, targetWorld.z - physics.position.z)
          : aimAngle;

        physics.facingAngle = targetFacingYaw;
        shadowHero.mesh.rotation.y = targetFacingYaw;
        shadowHero.mesh.updateMatrixWorld(true);

        const muzzlePos = new THREE.Vector3();
        shadowHero.getRifleMuzzlePosition(muzzlePos);

        const shootDir = targetWorld.sub(muzzlePos).normalize();

        enemies.shootPlayerBullet(muzzlePos, shootDir, (defeated) => {
          registerHit(1, defeated);
        });
        city.notifyPedestrianThreat(physics.position, 24, 4.4);
        shadowHero.triggerRifleShot();
        triggerCameraShake(0.08, 0.06);
        combatTimerRef.current = 4.0;
        consumeActiveWeaponCharge();
        return;
      }

      // Automatic Magnetic Targeting: Soft-lock onto closest living bandit in forward arc within realistic step-in range
      const autoTarget = enemies.findNearestTarget(physics.position, aimAngle, 5.2);
      if (autoTarget) {
        physics.facingAngle = autoTarget.angle;
        shadowHero.mesh.rotation.y = autoTarget.angle;
      } else {
        physics.facingAngle = aimAngle;
        shadowHero.mesh.rotation.y = aimAngle;
      }

      const activeSeries = equipped?.type === 'knuckle' ? 1 : 0;

      // 5-STRIKE COMBO (Katana/Ninjato/Bat or Wushu Knuckles)
      const now = Date.now();
      if (now - lastComboTimeRef.current > 2200) {
        comboSeriesRef.current = activeSeries;
        comboStrikeRef.current = 0;
      } else {
        comboStrikeRef.current += 1;
        if (comboStrikeRef.current >= 5) {
          comboSeriesRef.current = activeSeries;
          comboStrikeRef.current = 0;
        }
      }
      lastComboTimeRef.current = now;
      comboSeriesRef.current = activeSeries;
      const currentSeries = activeSeries;
      const currentStrike = comboStrikeRef.current;

      const strikeAngle = physics.facingAngle;
      const forward = new THREE.Vector3(Math.sin(strikeAngle), 0, Math.cos(strikeAngle)).normalize();
      const isMovingNow = Math.abs(inputRef.current.forward) > 0.1 || Math.abs(inputRef.current.strafe) > 0.1;
      let stepImpulse = isMovingNow ? 0.6 : 0.9;

      if (autoTarget && autoTarget.distance > 1.6) {
        const gap = Math.min(autoTarget.distance - 1.45, 3.6);
        stepImpulse = Math.max(stepImpulse, Math.min(13.5, gap * 3.8));
      } else if (currentStrike === 3 && !isMovingNow) {
        stepImpulse = 2.2;
      }

      if (
        physics.state === 'GROUND' ||
        (!physics.isDiving && !physics.isAirJuggling && !physics.isAcrobaticLeap && Math.abs(physics.velocity.y) <= 5.5)
      ) {
        physics.velocity.addScaledVector(forward, stepImpulse);
      }

      const strikeDur = currentStrike === 4 ? 0.86 : 0.72;
      shadowHero.triggerComboSeriesStrike(currentSeries, currentStrike, strikeDur);

      pendingStrikeImpactRef.current = {
        series: currentSeries,
        strike: currentStrike,
        forward,
        forwardImpulse: stepImpulse * 0.2,
        impactAtProgress: currentStrike === 4 ? 0.48 : 0.42,
        weapon: equipped?.type ?? null,
      };

      const comboNamesRu = [
        [
          '🗡️ СЕРИЯ I: БЫСТРЫЙ ИЗВЛЕК ИАЙДЗЮЦУ! (1/5)',
          '⚔️ СЕРИЯ I: ВЕРХНИЙ РАССЕКАЮЩИЙ ДЗЁДАН! (2/5)',
          '🗡️ СЕРИЯ I: ВОСХОДЯЩИЙ ВЗМАХ КЭСАГИРИ! (3/5)',
          '⚡ СЕРИЯ I: ТОЧЕЧНЫЙ ВЫПАД ЦУКИ! (4/5)',
          '🌪️ СЕРИЯ I: ВИХРЬ 360° ЦИКЛОН КЛИНКА! (5/5) [ФИНИШЕР]'
        ]
      ];
      const comboNamesEn = [
        [
          '🗡️ SERIES I: IAIJUTSU QUICK-DRAW! (1/5)',
          '⚔️ SERIES I: JODAN OVERHEAD CLEAVE! (2/5)',
          '🗡️ SERIES I: KESAGIRI RISING SLASH! (3/5)',
          '⚡ SERIES I: TSUKI PIERCING THRUST! (4/5)',
          '🌪️ SERIES I: 360° CYCLONE BLADE FINISHER! (5/5)'
        ]
      ];

      // Only display banner on finisher (5/5) to keep screen clean and cinematic without text spam
      if (currentStrike === 4) {
        const seriesBanners = currentLang === 'ru' ? comboNamesRu : comboNamesEn;
        const bannerText = seriesBanners[0]?.[4] || '🌪️ SHADOW ORDER FINISHER!';
        triggerTrickBanner(bannerText);
      }

      combatTimerRef.current = 4.0;
      practiceCombatUntilRef.current = performance.now() + 2800;
    };

    let wasPointerLocked = document.pointerLockElement === container;
    let lastPointerLockExitAt = -Infinity;

    const requestSafePointerLock = () => {
      if (
        isPausedRef.current ||
        screenModeRef.current !== 'playing' ||
        document.pointerLockElement === container ||
        !container.requestPointerLock
      ) {
        return;
      }
      if (performance.now() - lastPointerLockExitAt < 1400) {
        return;
      }
      try {
        const res = container.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {
            lastPointerLockExitAt = performance.now();
            wasPointerLocked = false;
            setIsPointerLocked(false);
          });
        }
      } catch {
        lastPointerLockExitAt = performance.now();
      }
    };

    // --- MOUSE CLICK: ATTACK 1 (LMB) & SMART CONTEXTUAL RMB ---
    let lastMouseEventAt = -Infinity;
    let lastMouseEventButton = -1;

    const handleViewportMouseDown = (e: MouseEvent | PointerEvent) => {
      if (isPausedRef.current) return;
      if ('pointerType' in e && e.pointerType === 'touch') return;
      const target = e.target as Element | null;
      if (
        target &&
        target.closest('button, a, input, select, textarea, [data-hud-interactive]')
      ) {
        return;
      }
      const insideViewport =
        target === renderer.domElement ||
        target === container ||
        (target !== null && container.contains(target));
      if (!insideViewport) return;

      const nowEv = performance.now();
      if (e.button === lastMouseEventButton && nowEv - lastMouseEventAt < 45) {
        return;
      }
      lastMouseEventAt = nowEv;
      lastMouseEventButton = e.button;

      if (e.button === 0) {
        // LEFT CLICK: CHAPTER 0 CUTSCENE SKIP / BULLET TIME PARRY / 5-HIT KATANA COMBO
        soundEngine.unlockAndStartMusic();
        if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current) {
          const ch0 = ch0SceneRef.current;
          if (ch0PhaseRef.current === 'intro_cutscene') {
            triggerFallGrapplePhase(ch0);
            shadowHero.triggerComboSeriesStrike(0, 0, 0.72);
            combatTimerRef.current = 4.0;
            practiceCombatUntilRef.current = performance.now() + 2800;
            requestSafePointerLock();
            return;
          }
          if (ch0PhaseRef.current === 'bullet_parry') {
            const parried = ch0.tryParryProjectiles(physics.position);
            shadowHero.triggerKatanaParry(true);
            combatTimerRef.current = 4.0;
            practiceCombatUntilRef.current = performance.now() + 2800;
            if (parried > 0) {
              ch0ParriedCount += parried;
              soundEngine.playBladeBuffPickup();
              triggerCameraShake(0.24, 0.14);
              triggerTrickBanner(currentLangRef.current === 'ru' ? '⚔️ ОТРАЖЕНО В КАГЭМАРУ!' : '⚔️ PARRIED BACK!');
            }
            if (ch0ParriedCount >= 2) {
              enterBossDuelPhase();
            }
            requestSafePointerLock();
            return;
          }
        }
        const isTrueAir =
          physics.isDiving ||
          physics.isAirJuggling ||
          physics.isAcrobaticLeap ||
          physics.state === 'SWINGING' ||
          (physics.state === 'AIR' && (physics.velocity.y > 4.0 || physics.velocity.y < -5.5));

        if (isTrueAir) {
          const aimAngle = Math.atan2(
            -Math.sin(camAngleRef.current.yaw),
            -Math.cos(camAngleRef.current.yaw)
          );
          const autoTarget = enemies.findNearestTarget(physics.position, aimAngle, 8.5);
          if (autoTarget) {
            physics.facingAngle = autoTarget.angle;
            shadowHero.mesh.rotation.y = autoTarget.angle;
          } else {
            physics.facingAngle = aimAngle;
            shadowHero.mesh.rotation.y = aimAngle;
          }

          // SHADOW AERIAL COMBAT & AIR JUGGLE SYSTEM
          const airStep = airComboStepRef.current % 3;
          shadowHero.triggerAirJuggleStrike(airStep);
          physics.triggerAirJugglePhysics(airStep === 2 ? 0.12 : 0.38);

          const { hitCount, defeatedCount, isAirSlam } = enemies.performAirComboStrike(
            physics.position,
            physics.facingAngle,
            airStep
          );

          if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current && ch0PhaseRef.current === 'boss_duel') {
            const ch0 = ch0SceneRef.current;
            const fwd = new THREE.Vector3(Math.sin(physics.facingAngle), 0, Math.cos(physics.facingAngle));
            const strikePos = physics.position.clone().addScaledVector(fwd, 2.0);
            const ev: Ch0FrameEvents = {
              thunderTriggered: false,
              lightningFlash: 0,
              explodedCount: 0,
              jammerDestroyedCount: 0,
              lootedCrateCount: 0,
              healedFromCabinet: false,
              hvacLaunched: false,
              kagemaruDamageDealtToPlayer: 0,
              kagemaruParriedReturn: false,
              kagemaruDefeatedNow: false,
            };
            if (ch0.strikeAtPosition(strikePos, 3.2, isAirSlam ? 52 : 34, ev)) {
              soundEngine.playPunch(airStep + 1);
              registerHit(1, 0);
              handleCh0Events(ch0, ev);
            }
          }

          if (isAirSlam) {
            // Air Slam Finisher: dive downward with heavy ground pound!
            physics.velocity.y = -26.0;
            physics.isDiving = true;
            hitStopTimerRef.current = 0.09;
            triggerCameraShake(0.38, 0.25);
            triggerSlowMo(0.38, 0.22);
            cinematicFinisherTimerRef.current = 0.95; // Dramatic low camera on air finisher
            triggerTrickBanner(currentLang === 'ru' ? '💥 ВОЗДУШНЫЙ ДОБИВАЮЩИЙ СЛЭМ!' : '💥 AERIAL SLAM FINISHER!');
            airComboStepRef.current = 0;
          } else {
            hitStopTimerRef.current = 0.05;
            triggerCameraShake(0.18, 0.12);
            const airTitlesRu = ['🗡️ ВОЗДУШНЫЙ РАССЕКАЮЩИЙ ВЗМАХ! (1/3)', '⚓ ПОДТЯГ КАГИНАВОЙ В ВОЗДУХЕ! (2/3)'];
            const airTitlesEn = ['🗡️ AERIAL CYCLONE SLASH! (1/3)', '⚓ KAGINAWA PULL JUGGLE! (2/3)'];
            triggerTrickBanner(currentLangRef.current === 'ru' ? airTitlesRu[airStep] : airTitlesEn[airStep]);
            airComboStepRef.current = (airComboStepRef.current + 1) % 3;
          }

          registerHit(hitCount, defeatedCount);
          combatTimerRef.current = 4.0;
          practiceCombatUntilRef.current = performance.now() + 2800;
          requestSafePointerLock();
        } else {
          // Ground Stealth Takedown first if sneaking up silently, else Katana Combo with seamless transition buffer
          if (stealthTargetRef.current && !shadowHero.isAttacking()) {
            executeStealthTakedown(stealthTargetRef.current);
            requestSafePointerLock();
            return;
          }
          if (shadowHero.comboTimer > 0 && !shadowHero.isInComboTransitionWindow()) {
            // Buffer input during windup/strike to seamlessly chain at the end-of-arc window
            attackBufferUntilRef.current = performance.now() + 900;
            requestSafePointerLock();
            return;
          }
          attackBufferUntilRef.current = 0;
          executeGroundKatanaStrike();
          requestSafePointerLock();
        }
      } else if (e.button === 2) {
        // RIGHT CLICK: SMART CONTEXTUAL KUNAI GRAPPLE-STRIKE / KAGINAWA ZIP / WIRE-ZIP
        e.preventDefault();
        soundEngine.unlockAndStartMusic();
        requestSafePointerLock();
        if (physics.isMounted) {
          const hp = physics.position.clone();
          const hy = physics.facingAngle;
          physics.dismountHorse(false);
          warhorseMount.dismountAt(hp, hy);
          setIsMountedHud(false);
        }

        const lookDir = new THREE.Vector3(
          -Math.sin(camAngleRef.current.yaw),
          Math.tan(-camAngleRef.current.pitch + 0.05),
          -Math.cos(camAngleRef.current.yaw)
        ).normalize();

        if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current) {
          const ch0 = ch0SceneRef.current;
          if (ch0PhaseRef.current === 'fall_grapple') {
            const zipTarget = ch0.findZipTarget(physics.position, lookDir, 140);
            if (zipTarget) {
              physics.startZipToTarget(zipTarget, () => {
                triggerBulletParryPhase(ch0);
              });
              shadowHero.triggerShadowTraversalPellet();
              soundEngine.playShadowTraversalShoot();
              triggerTrickBanner(currentLangRef.current === 'ru' ? '⚓ ЗАЦЕП ЗА ГАРГУЛЬЮ!' : '⚓ GARGOYLE GRAPPLE!');
              return;
            }
          } else if (
            ch0PhaseRef.current === 'boss_duel' &&
            !ch0.kagemaruDefeated &&
            ch0.kagemaruPos.distanceTo(physics.position) <= 28
          ) {
            const toBoss = ch0.kagemaruPos.clone().sub(physics.position).normalize();
            if (toBoss.dot(lookDir) > 0.35) {
              const aimAngle = Math.atan2(
                ch0.kagemaruPos.x - physics.position.x,
                ch0.kagemaruPos.z - physics.position.z
              );
              physics.facingAngle = aimAngle;
              shadowHero.mesh.rotation.y = aimAngle;
              triggerTrickBanner(currentLangRef.current === 'ru' ? '🗡️ БРОСОК КУНАЯ!' : '🗡️ KUNAI STRIKE!');
              physics.startShadowTraversalStrike(ch0.kagemaruPos.clone().add(new THREE.Vector3(0, 1.1, 0)), () => {
                const ev: Ch0FrameEvents = {
                  thunderTriggered: false,
                  lightningFlash: 0,
                  explodedCount: 0,
                  jammerDestroyedCount: 0,
                  lootedCrateCount: 0,
                  healedFromCabinet: false,
                  hvacLaunched: false,
                  kagemaruDamageDealtToPlayer: 0,
                  kagemaruParriedReturn: false,
                  kagemaruDefeatedNow: false,
                };
                ch0.strikeAtPosition(ch0.kagemaruPos, 2.5, 56, ev);
                soundEngine.playPunch(3);
                registerHit(1, 0);
                handleCh0Events(ch0, ev);
              });
              return;
            }
          }
        }

        // 1. COMBAT PRIORITY: Kunai Grapple-Strike against targeted or nearest facing enemy
        const targetEnemy = enemies.findTargetEnemy(physics.position, lookDir, 45, 0.55);
        if (targetEnemy) {
          const aimAngle = Math.atan2(
            targetEnemy.position.x - physics.position.x,
            targetEnemy.position.z - physics.position.z
          );
          physics.facingAngle = aimAngle;
          shadowHero.mesh.rotation.y = aimAngle;
          triggerTrickBanner(currentLangRef.current === 'ru' ? '🗡️ БРОСОК КУНАЯ!' : '🗡️ KUNAI STRIKE!');
          physics.startShadowTraversalStrike(targetEnemy.position.clone().add(new THREE.Vector3(0, 0.9, 0)), () => {
            // When reaching enemy: deliver heavy flying impact!
            targetEnemy.health -= 65;
            targetEnemy.flinchTimer = 0.55;
            const knockDir = targetEnemy.position.clone().sub(physics.position).normalize();
            knockDir.y = 0.35;
            targetEnemy.velocity.addScaledVector(knockDir, 24);
            soundEngine.playPunch(3);
            enemies.spawnComicPopup(targetEnemy.position, 'STRIKE!');

            let defeated = 0;
            if (targetEnemy.health <= 0) {
              defeated = 1;
              enemies.markBanditDefeated(targetEnemy, 0, true);
            }
            registerHit(1, defeated);
          });
          return;
        }

        // 2. TRAVERSAL PRIORITY: Kaginawa Zip to nearby building rooftop / wall perch (within 85m)
        const zipTarget = city.findZipTarget(physics.position, lookDir, 85);
        if (zipTarget) {
          const aimAngle = Math.atan2(
            zipTarget.point.x - physics.position.x,
            zipTarget.point.z - physics.position.z
          );
          physics.facingAngle = aimAngle;
          shadowHero.mesh.rotation.y = aimAngle;
          physics.startZipToTarget(zipTarget, () => {
            const { hitCount, defeatedCount } = enemies.hitBanditAtPosition(zipTarget.point, 2.6, 30);
            registerHit(hitCount, defeatedCount);
          });
          shadowHero.triggerShadowTraversalPellet();
          triggerTrickBanner(currentLangRef.current === 'ru' ? '⚓ ЗАЦЕП КАГИНАВОЙ!' : '⚓ KAGINAWA ZIP!');
          return;
        }

        // 3. MID-AIR WIRE-ZIP (When in mid-air with no target nearby)
        if (physics.state === 'AIR' || physics.state === 'SWINGING') {
          physics.releaseShadowTraversal(false);
          const zipDir = new THREE.Vector3(
            -Math.sin(camAngleRef.current.yaw),
            0.16,
            -Math.cos(camAngleRef.current.yaw)
          ).normalize();
          physics.velocity.copy(zipDir).multiplyScalar(32);
          physics.isAirTricking = true;
          shadowHero.triggerShadowTraversalPellet();
          soundEngine.playShadowTraversalShoot();
          soundEngine.playJump();
          triggerTrickBanner(currentLangRef.current === 'ru' ? '⚡ РЫВОК НА ТРОСЕ!' : '⚡ WIRE-ZIP!');
          return;
        }

        // 4. GROUND FALLBACK: Shadow snare bola / net
        if (shadowTraversalGearRef.current >= 1) {
          shadowTraversalGearRef.current = Math.max(0, shadowTraversalGearRef.current - 1);
          setShadowTraversalGear(shadowTraversalGearRef.current);
          const aimAngle = Math.atan2(
            -Math.sin(camAngleRef.current.yaw),
            -Math.cos(camAngleRef.current.yaw)
          );
          physics.facingAngle = aimAngle;
          shadowHero.mesh.rotation.y = aimAngle;
          shadowHero.triggerShadowTraversalSnareBlast();
          const wristPos = new THREE.Vector3();
          shadowHero.getRightWristPosition(wristPos);
          const blastDir = new THREE.Vector3(
            -Math.sin(camAngleRef.current.yaw),
            Math.tan(-camAngleRef.current.pitch),
            -Math.cos(camAngleRef.current.yaw)
          ).normalize();
          const { trappedCount } = enemies.shootShadowTraversalSnareNet(wristPos, blastDir);
          city.notifyPedestrianThreat(physics.position, 14, 3.2);
          registerHit(trappedCount, 0);
        }
      }

      mouseDragRef.current.isDragging = true;
      mouseDragRef.current.lastX = e.clientX;
      mouseDragRef.current.lastY = e.clientY;
    };

    const onPointerDown = (e: PointerEvent) => {
      handleViewportMouseDown(e);
    };
    const onMouseDown = (e: MouseEvent) => {
      handleViewportMouseDown(e);
    };

    const onMouseUp = () => {
      mouseDragRef.current.isDragging = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault(); // Prevent native right-click menu
    };

    const onPointerLockChange = () => {
      const isLocked = document.pointerLockElement === container;
      if (wasPointerLocked && !isLocked) {
        lastPointerLockExitAt = performance.now();
      }
      wasPointerLocked = isLocked;
      setIsPointerLocked(isLocked);
      if (!isLocked) {
        mouseDragRef.current.isDragging = false;
      }
    };

    const onPointerLockError = () => {
      lastPointerLockExitAt = performance.now();
      wasPointerLocked = false;
      setIsPointerLocked(false);
    };

    const onBlur = () => {
      mouseDragRef.current.isDragging = false;
      inputRef.current = { forward: 0, strafe: 0, jump: false, sprint: false, walk: false, shadowSwing: false, crouch: false, isInCombat: false, isAttacking: false };
    };

    const onWheel = (e: WheelEvent) => {
      if (isPausedRef.current || screenModeRef.current !== 'playing') return;
      if (isMenuOpenRef.current || isShopOpenRef.current || isDailyOpenRef.current) return;
      if (Math.abs(e.deltaY) < 4) return;
      const now = performance.now();
      if (now - lastWheelSwitchRef.current < 90) return;
      lastWheelSwitchRef.current = now;
      cycleWeaponRef.current(e.deltaY > 0 ? 1 : -1, false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    container.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);
    window.addEventListener('wheel', onWheel, { passive: true });
    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('pointerlockerror', onPointerLockError);
    window.addEventListener('blur', onBlur);

    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // --- GAME LOOP ---
    const clock = new THREE.Clock();
    let animFrameId: number;
    let fpsFrames = 0;
    let fpsAccum = 0;
    let telemetryPublishAccum = 0;
    let currentFps = 60;
    let currentFrameMs = 16.7;
    const wristTemp = new THREE.Vector3();
    const camTarget = new THREE.Vector3();
    const shadowWireMid = new THREE.Vector3();
    const shadowWireDir = new THREE.Vector3();
    const upAxis = new THREE.Vector3(0, 1, 0);

    // Zero-allocation scratch colors & vectors for the 60 FPS hot loop
    const skyCol = new THREE.Color();
    const fogCol = new THREE.Color();
    const sunCol = new THREE.Color();
    const ambCol = new THREE.Color();
    const rimCol = new THREE.Color();
    const C_DAWN_SKY = new THREE.Color(0xfb923c);
    const C_NOON_SKY = new THREE.Color(0x38bdf8);
    const C_SUNSET_SKY = new THREE.Color(0xf97316);
    const C_NIGHT_SKY = new THREE.Color(0x0f172a);
    const C_DAWN_FOG = new THREE.Color(0xfdba74);
    const C_NOON_FOG = new THREE.Color(0x7dd3fc);
    const C_NIGHT_FOG = new THREE.Color(0x1e293b);
    const C_WARM_SUN = new THREE.Color(0xffedd5);
    const C_WHITE = new THREE.Color(0xffffff);
    const C_MOON_SUN = new THREE.Color(0xa5f3fc);
    const C_WARM_AMB = new THREE.Color(0xfeb272);
    const C_NIGHT_AMB = new THREE.Color(0x475569);
    const C_ROSE_RIM = new THREE.Color(0xf43f5e);

    const _wristLeft = new THREE.Vector3();
    const _wristRight = new THREE.Vector3();
    const _lookDir = new THREE.Vector3();
    const _charHead = new THREE.Vector3();
    const _camDirNorm = new THREE.Vector3();
    const _testPos = new THREE.Vector3();
    const _camOffset = new THREE.Vector3();
    const _targetCamPos = new THREE.Vector3();
    const _tmpVec = new THREE.Vector3();
    const _zForward = new THREE.Vector3(0, 0, 1);
    const _bioLookTarget = new THREE.Vector3();
    const _bioLookDir = new THREE.Vector3();
    const _bioCtx: NinjaBiomechanicsContext = {
      worldPos: physics.position,
      facingAngle: physics.facingAngle,
      leftFootGroundOffset: 0,
      rightFootGroundOffset: 0,
      lookTargetWorld: null,
      grappleAnchorWorld: null,
      verticalVelocity: 0,
      yawVelocity: 0,
    };
    let _bioPrevState = physics.state;
    let _bioPrevVelY = 0;
    let _bioPrevFacing = physics.facingAngle;

    const animate = () => {
      animFrameId = requestAnimationFrame(animate);
      const rawDt = Math.min(0.08, clock.getDelta());
      let dt = rawDt;

      fpsFrames += 1;
      fpsAccum += rawDt;
      telemetryPublishAccum += rawDt;
      if (fpsAccum >= 0.25) {
        currentFps = Math.round(fpsFrames / fpsAccum);
        currentFrameMs = Math.round((fpsAccum / fpsFrames) * 1000 * 10) / 10;
        fpsFrames = 0;
        fpsAccum = 0;
      }

      // Hit-stop micro-pause freeze frame + Chapter 0 Bullet Time dilation
      const isCh0BtPhase =
        gameModeRef.current === 'mission_ch0' &&
        !isPausedRef.current &&
        (ch0PhaseRef.current === 'fall_grapple' || ch0PhaseRef.current === 'bullet_parry');

      if (hitStopTimerRef.current > 0) {
        hitStopTimerRef.current -= rawDt;
        dt = 0.001;
      } else if (isCh0BtPhase) {
        dt = rawDt * 0.24;
      } else if (slowMoTimerRef.current > 0) {
        slowMoTimerRef.current -= rawDt;
        dt = rawDt * slowMoScaleRef.current;
      }

      // --- DYNAMIC 60-MINUTE DAY-NIGHT & WEATHER CYCLE (3600 SECONDS) + ERA LIGHTING ---
      const cycleSeconds = 3600;
      const totalTime = clock.getElapsedTime() + timeOffsetRef.current;
      const dayProgress = (((totalTime % cycleSeconds) + cycleSeconds) % cycleSeconds) / cycleSeconds;

      let sunInt = 1.8;
      let ambInt = 0.65;
      let isRaining = false;
      let nightFactor = 0.35;

      if (gameModeRef.current === 'mission_ch0') {
        skyCol.setHex(0x060a16);
        fogCol.setHex(0x0b1224);
        sunCol.setHex(0x7dd3fc);
        ambCol.setHex(0x38bdf8);
        rimCol.setHex(0xff2a6d);
        sunInt = 1.35;
        ambInt = 0.9;
        nightFactor = 1.0;
        isRaining = true;
        if (ch0SceneRef.current && ch0SceneRef.current.lightningFlash > 0.02) {
          const lf = ch0SceneRef.current.lightningFlash;
          skyCol.lerp(C_WHITE, lf * 0.45);
          ambInt += lf * 2.2;
          sunInt += lf * 2.6;
        }
        if (ch0RiftFlash > 0.01) {
          ch0RiftFlash = Math.max(0, ch0RiftFlash - rawDt * 0.9);
          skyCol.lerp(new THREE.Color(0x10b981), ch0RiftFlash * 0.65);
          ambCol.lerp(new THREE.Color(0x34d399), ch0RiftFlash * 0.7);
          ambInt += ch0RiftFlash * 1.8;
        }
      } else if (gameModeRef.current === 'free_ancient') {
        skyCol.setHex(0x060d1f);
        fogCol.setHex(0x0f1b33);
        sunCol.setHex(0xcbd5e1);
        ambCol.setHex(0x94a3b8);
        rimCol.setHex(0xf59e0b);
        sunInt = 1.48;
        ambInt = 0.9;
        nightFactor = 0.92;
        isRaining = true;
      } else if (dayProgress < 0.25) {
        const t = dayProgress / 0.25;
        skyCol.lerpColors(C_DAWN_SKY, C_NOON_SKY, t);
        fogCol.lerpColors(C_DAWN_FOG, C_NOON_FOG, t);
        sunCol.lerpColors(C_WARM_SUN, C_WHITE, t);
        ambCol.lerpColors(C_WARM_AMB, C_WARM_SUN, t);
        rimCol.lerpColors(C_ROSE_RIM, C_NOON_FOG, t);
        sunInt = THREE.MathUtils.lerp(1.7, 2.2, t);
        ambInt = THREE.MathUtils.lerp(0.6, 0.7, t);
        nightFactor = THREE.MathUtils.lerp(0.35, 0.05, t);
      } else if (dayProgress < 0.50) {
        const t = (dayProgress - 0.25) / 0.25;
        skyCol.lerpColors(C_NOON_SKY, C_SUNSET_SKY, t);
        fogCol.lerpColors(C_NOON_FOG, C_SUNSET_SKY, t);
        sunCol.lerpColors(C_WHITE, C_WARM_SUN, t);
        ambCol.lerpColors(C_WARM_SUN, C_WARM_AMB, t);
        rimCol.lerpColors(C_NOON_FOG, C_ROSE_RIM, t);
        sunInt = THREE.MathUtils.lerp(2.2, 1.8, t);
        ambInt = THREE.MathUtils.lerp(0.7, 0.6, t);
        nightFactor = THREE.MathUtils.lerp(0.05, 0.45, t);
      } else if (dayProgress < 0.75) {
        const t = (dayProgress - 0.50) / 0.25;
        skyCol.lerpColors(C_SUNSET_SKY, C_NIGHT_SKY, t);
        fogCol.lerpColors(C_SUNSET_SKY, C_NIGHT_FOG, t);
        sunCol.lerpColors(C_WARM_SUN, C_MOON_SUN, t);
        ambCol.lerpColors(C_WARM_AMB, C_NIGHT_AMB, t);
        rimCol.lerpColors(C_ROSE_RIM, C_NOON_SKY, t);
        sunInt = THREE.MathUtils.lerp(1.8, 1.25, t);
        ambInt = THREE.MathUtils.lerp(0.6, 0.85, t);
        nightFactor = THREE.MathUtils.lerp(0.45, 1.0, t);
        isRaining = t > 0.35 && t < 0.95;
      } else {
        const t = (dayProgress - 0.75) / 0.25;
        skyCol.lerpColors(C_NIGHT_SKY, C_DAWN_SKY, t);
        fogCol.lerpColors(C_NIGHT_FOG, C_DAWN_FOG, t);
        sunCol.lerpColors(C_MOON_SUN, C_WARM_SUN, t);
        ambCol.lerpColors(C_NIGHT_AMB, C_WARM_AMB, t);
        rimCol.lerpColors(C_NOON_SKY, C_ROSE_RIM, t);
        sunInt = THREE.MathUtils.lerp(1.25, 1.7, t);
        ambInt = THREE.MathUtils.lerp(0.85, 0.6, t);
        nightFactor = THREE.MathUtils.lerp(1.0, 0.35, t);
      }
      if (isRaining) {
        nightFactor = Math.min(1, nightFactor + 0.15);
      }

      if (scene.background instanceof THREE.Color) {
        scene.background.copy(skyCol);
      } else {
        scene.background = skyCol;
      }
      globalSky.update(camera.position, skyCol, fogCol, nightFactor);
      if (scene.fog) {
        scene.fog.color.copy(fogCol);
        // Soften fog density at night so rooftops and city silhouettes are clearly legible
        if ('density' in scene.fog) {
          const isNightTime =
            gameModeRef.current !== 'free_modern' || (dayProgress >= 0.52 && dayProgress <= 0.95);
          const targetDensity = (isNightTime ? 0.0022 : 0.0035) * fogMultiplierRef.current;
          scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetDensity, dt * 2.5);
        }
      }
      if (sunLight) {
        sunLight.color.copy(sunCol);
        sunLight.intensity = sunInt;
        const sunAngle = dayProgress * Math.PI * 2;
        if (gameModeRef.current === 'mission_ch0') {
          sunLight.position.set(60, 240, 45);
        } else if (gameModeRef.current === 'free_ancient') {
          sunLight.position.set(-70, 140, 65);
        } else {
          sunLight.position.set(Math.cos(sunAngle) * 200, Math.sin(sunAngle) * 180 + 30, Math.sin(sunAngle * 0.5) * 80);
        }
      }
      if (ambientLight) {
        ambientLight.color.copy(ambCol);
        ambientLight.intensity = ambInt;
      }
      if (rimLight) {
        rimLight.color.copy(rimCol);
      }

      // Warm rooftop lantern / street lamp fill following combat area
      if (rooftopLantern) {
        rooftopLantern.position.set(physics.position.x, physics.position.y + 5.5, physics.position.z);
        const isNightHour =
          gameModeRef.current !== 'free_modern' || (dayProgress >= 0.50 && dayProgress <= 0.96);
        const lanternTarget = isNightHour ? 1.85 : 0.35;
        rooftopLantern.intensity = THREE.MathUtils.lerp(rooftopLantern.intensity, lanternTarget, dt * 3.5);
      }

      // Update Rain Streaks (respects Graphics Preset + fine drizzle intensity in 755 AD)
      const showRain = isRaining && allowWeatherRef.current;
      rainLines.visible = showRain;
      if (showRain) {
        rainMat.opacity =
          gameModeRef.current === 'free_ancient'
            ? 0.24
            : gameModeRef.current === 'mission_ch0'
              ? 0.56
              : 0.42;
        const posAttr = rainGeom.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const pY = physics.position.y;
        for (let i = 0; i < rainCount; i++) {
          const idx = i * 6;
          arr[idx + 1] -= dt * 48;
          arr[idx + 4] -= dt * 48;
          if (arr[idx + 1] < pY - 15) {
            const rx = physics.position.x + (Math.random() - 0.5) * 65;
            const rz = physics.position.z + (Math.random() - 0.5) * 65;
            const newY = pY + 28 + Math.random() * 15;
            arr[idx] = rx;
            arr[idx + 1] = newY;
            arr[idx + 2] = rz;
            arr[idx + 3] = rx;
            arr[idx + 4] = newY - 1.5;
            arr[idx + 5] = rz;
          }
        }
        posAttr.needsUpdate = true;
      }

      if (combatTimerRef.current > 0) {
        combatTimerRef.current -= dt;
      }

      // Cancel un-released strike only on dodge or non-combat traversal (never on 1-frame floor seams or sprinting)
      const abortMeleeTraversal =
        physics.isDodging ||
        physics.isMounted ||
        physics.state === 'SWINGING' ||
        physics.state === 'ZIP_TO_WALL' ||
        physics.state === 'WALL_STICK' ||
        physics.state === 'VAULTING' ||
        physics.isDiving;

      if (pendingStrikeImpactRef.current && abortMeleeTraversal) {
        pendingStrikeImpactRef.current = null;
        attackBufferUntilRef.current = 0;
      }

      // Execute pending strike impact at exact simulation-synced 180° elbow release frame
      if (pendingStrikeImpactRef.current && shadowHero.getComboProgress() >= pendingStrikeImpactRef.current.impactAtProgress) {
        const imp = pendingStrikeImpactRef.current;
        pendingStrikeImpactRef.current = null;

        physics.velocity.addScaledVector(imp.forward, imp.forwardImpulse);

        const { hitCount, defeatedCount, blockedCount } = enemies.performComboStrike(
          physics.position,
          physics.facingAngle,
          imp.series,
          imp.strike,
          imp.weapon ?? null
        );

        let ch0MeleeHit = false;
        if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current && ch0PhaseRef.current === 'boss_duel') {
          const ch0 = ch0SceneRef.current;
          const strikePos = physics.position.clone().addScaledVector(imp.forward, 2.0);
          const meleeDmg = Math.round((imp.strike === 4 ? 54 : 32) * getDamageMultiplier(skillsRef.current));
          const ev: Ch0FrameEvents = {
            thunderTriggered: false,
            lightningFlash: 0,
            explodedCount: 0,
            jammerDestroyedCount: 0,
            lootedCrateCount: 0,
            healedFromCabinet: false,
            hvacLaunched: false,
            kagemaruDamageDealtToPlayer: 0,
            kagemaruParriedReturn: false,
            kagemaruDefeatedNow: false,
          };
          if (ch0.strikeAtPosition(strikePos, 3.25, meleeDmg, ev)) {
            ch0MeleeHit = true;
            soundEngine.playPunch(imp.strike + 1);
            handleCh0Events(ch0, ev);
          }
        }

        if (imp.weapon && (hitCount > 0 || blockedCount > 0 || ch0MeleeHit)) {
          consumeActiveWeaponCharge();
        }

        if (hitCount > 0 || ch0MeleeHit) {
          const isFinisher = imp.strike === 4;
          const isTsuki = imp.strike === 3;
          hitStopTimerRef.current = isFinisher ? 0.09 : isTsuki ? 0.065 : 0.045;
          triggerCameraShake(isFinisher ? 0.36 : isTsuki ? 0.22 : 0.14, isFinisher ? 0.24 : 0.12);
          if (isFinisher) {
            triggerSlowMo(0.35, 0.22);
            cinematicFinisherTimerRef.current = 1.0; // Trigger dramatic low camera
          }
        } else if (blockedCount > 0) {
          hitStopTimerRef.current = 0.035;
          triggerCameraShake(0.18, 0.12);
        }
        registerHit(hitCount + (ch0MeleeHit ? 1 : 0), defeatedCount);
      }

      // Execute buffered combo strike seamlessly inside the end-of-arc transition window
      if (attackBufferUntilRef.current > 0) {
        if (performance.now() > attackBufferUntilRef.current || abortMeleeTraversal) {
          attackBufferUntilRef.current = 0;
        } else if (shadowHero.isInComboTransitionWindow() && !pendingStrikeImpactRef.current) {
          attackBufferUntilRef.current = 0;
          executeGroundKatanaStrike();
        }
      }

      const nearestActiveEnemy = enemies.bandits.find(
        (b) => b.state !== 'KNOCKED_OUT' && b.state !== 'DISSOLVING' && b.position.distanceTo(physics.position) < 5.5
      );
      const isCh0Combat =
        gameModeRef.current === 'mission_ch0' &&
        (ch0PhaseRef.current === 'boss_duel' || ch0PhaseRef.current === 'bullet_parry');
      const isAttacking = shadowHero.isAttacking();
      if (abortMeleeTraversal || activeWeaponRef.current !== null) {
        practiceCombatUntilRef.current = 0;
      } else if (isAttacking) {
        practiceCombatUntilRef.current = Math.max(practiceCombatUntilRef.current, performance.now() + 2800);
      }
      const hasPracticeStanceHold = performance.now() < practiceCombatUntilRef.current;
      // Hold En Garde readiness for ~2.8s after strikes/parries, then smoothly lower katana when idle
      if (hasPracticeStanceHold && combatTimerRef.current < 0.25) {
        combatTimerRef.current = 0.25;
      } else if (!nearestActiveEnemy && !isCh0Combat && !isAttacking && !hasPracticeStanceHold && combatTimerRef.current > 0.3) {
        combatTimerRef.current = Math.min(combatTimerRef.current, 0.3);
      }
      const isInCombat = !!nearestActiveEnemy || isCh0Combat || combatTimerRef.current > 0 || hasPracticeStanceHold || isAttacking;

      if (!isPausedRef.current) {
        inputRef.current.isInCombat = isInCombat;
        inputRef.current.isAttacking = isAttacking;
        const lockControls =
          gameModeRef.current === 'mission_ch0' && ch0PhaseRef.current === 'intro_cutscene';
        const stepInput = lockControls
          ? { ...inputRef.current, forward: 0, strafe: 0, jump: false, sprint: false }
          : inputRef.current;
        physics.update(dt, stepInput, camAngleRef.current.yaw, city);
        if (_bioPrevState === 'GROUND' && physics.state !== 'GROUND' && physics.position.y < 6) {
          city.notifyPedestrianThreat(physics.position, 9, 2.8);
        }
        if (!_bioLandingImpulsedThisFrame && _bioPrevState !== 'GROUND' && physics.state === 'GROUND' && _bioPrevVelY < -2.2) {
          shadowHero.notifyLandingImpact(Math.abs(_bioPrevVelY));
          city.notifyPedestrianThreat(physics.position, Math.abs(_bioPrevVelY) >= 10 ? 18 : 11, 3.4);
        }
        _bioLandingImpulsedThisFrame = false;
        city.update(dt, physics.position, Math.hypot(physics.velocity.x, physics.velocity.z), nightFactor);
        const pickedWorldCoins = city.updateCoins(dt, physics.position);
        if (pickedWorldCoins > 0) {
          collectWorldCoinsRef.current(pickedWorldCoins);
        }
        const nextInspect = city.getInspectPrompt?.(physics.position) ?? null;
        const nextInspectId = nextInspect ? nextInspect.id : null;
        if (nextInspectId !== inspectPromptIdRef.current) {
          inspectPromptIdRef.current = nextInspectId;
          setInspectPrompt(nextInspect);
        }
        let isNearHorse = false;
        if (gameModeRef.current === 'free_ancient' && !physics.isMounted && nextInspectId === null) {
          if (physics.position.distanceToSquared(warhorseMount.parkedPos) <= 20.25) {
            isNearHorse = true;
          } else {
            const stables = city.getHorseStablePoints?.();
            if (stables) {
              for (const st of stables) {
                if (physics.position.distanceToSquared(st.pos) <= 20.25) {
                  isNearHorse = true;
                  break;
                }
              }
            }
          }
        }
        if (isNearHorse !== nearHorsePromptRef.current) {
          nearHorsePromptRef.current = isNearHorse;
          setNearHorsePrompt(isNearHorse);
        }

        // --- CHAPTER 0 PROLOGUE PROGRESSION & SUBTITLES ---
        if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current) {
          const ch0 = ch0SceneRef.current;
          ch0PhaseElapsed += rawDt;
          const ev = ch0.updateChapter0(
            dt,
            rawDt,
            physics.position,
            ch0PhaseRef.current === 'boss_duel'
          );
          handleCh0Events(ch0, ev);

          if (ch0PhaseRef.current === 'intro_cutscene') {
            targetCamAngleRef.current.yaw = Math.sin(ch0PhaseElapsed * 0.25) * 0.28;
            targetCamAngleRef.current.pitch = 0.16;
            if (ch0PhaseElapsed >= 8.4) {
              triggerFallGrapplePhase(ch0);
            }
          } else if (ch0PhaseRef.current === 'fall_grapple') {
            if (Math.random() < 0.45) {
              ch0.spawnWallSlideSparks(physics.position);
            }
            // Failsafe auto-grapple if player didn't react in time or dropped low
            if (ch0PhaseElapsed > 10.5 || physics.position.y < 142) {
              const zipTarget = ch0.findZipTarget(physics.position, new THREE.Vector3(1, 0.5, 0), 140);
              if (zipTarget) {
                physics.startZipToTarget(zipTarget, () => {
                  triggerBulletParryPhase(ch0);
                });
                soundEngine.playShadowTraversalShoot();
              } else {
                physics.position.set(-17.5, 170, 5.5);
                triggerBulletParryPhase(ch0);
              }
            }
          } else if (ch0PhaseRef.current === 'bullet_parry') {
            if (ch0PhaseElapsed >= 6.8 || ch0ParriedCount >= 2) {
              enterBossDuelPhase();
            }
          } else if (ch0PhaseRef.current === 'boss_duel') {
            // Keep hero safely bounded on the spire deck if pushed near edge
            if (physics.position.y < 145) {
              physics.position.set(0, 170, 12);
              physics.velocity.set(0, 0, 0);
              physics.state = 'GROUND';
            }
          } else if (ch0PhaseRef.current === 'finale_rift') {
            if (ch0PhaseElapsed >= 3.6) {
              setCh0PhaseSync('complete');
              if (document.pointerLockElement) {
                document.exitPointerLock?.();
              }
              setCh0FinaleOpen(true);
              ch0FinaleOpenRef.current = true;
            }
          }

          // Sync subtitles & prompts cleanly (without per-frame React thrashing)
          const tr = translations[currentLangRef.current];
          let nextCue: SubtitleCue | null = null;
          let nextPrompt: string | null = null;
          const phase = ch0PhaseRef.current;

          if (phase === 'intro_cutscene') {
            nextPrompt = tr.ch0SkipTip;
            if (ch0PhaseElapsed < 2.6) {
              nextCue = {
                id: 's1',
                speaker: currentLangRef.current === 'ru' ? 'СТРЭНД' : currentLangRef.current === 'zh' ? '斯特兰德' : 'STRAND',
                role: 'ally',
                text: tr.ch0Sub1Strand,
              };
            } else if (ch0PhaseElapsed < 5.4) {
              nextCue = {
                id: 's2',
                speaker: tr.ch0BossName,
                role: 'boss',
                text: tr.ch0Sub2Kagemaru,
              };
            } else {
              nextCue = {
                id: 's3',
                speaker: currentLangRef.current === 'ru' ? 'КАЙТО' : currentLangRef.current === 'zh' ? '海斗' : 'KAITO',
                role: 'hero',
                text: tr.ch0Sub3Kaito,
              };
            }
          } else if (phase === 'fall_grapple') {
            nextPrompt = tr.ch0PromptGrapple;
            nextCue = {
              id: 's3_fall',
              speaker: currentLangRef.current === 'ru' ? 'КАЙТО' : currentLangRef.current === 'zh' ? '海斗' : 'KAITO',
              role: 'hero',
              text: tr.ch0Sub3Kaito,
            };
          } else if (phase === 'bullet_parry') {
            nextPrompt = tr.ch0PromptParry;
            nextCue = {
              id: 's4',
              speaker: currentLangRef.current === 'ru' ? 'КАЙТО' : currentLangRef.current === 'zh' ? '海斗' : 'KAITO',
              role: 'hero',
              text: tr.ch0Sub4Kaito,
            };
          } else if (phase === 'boss_duel') {
            if (ch0PhaseElapsed < 4.0) {
              nextCue = {
                id: 's5',
                speaker: tr.ch0BossName,
                role: 'boss',
                text: tr.ch0Sub5Kagemaru,
              };
            }
          } else if (phase === 'finale_rift') {
            nextCue = {
              id: 's6',
              speaker: currentLangRef.current === 'ru' ? 'МАСТЕР ТЭНГУ' : currentLangRef.current === 'zh' ? '天狗大师' : 'MASTER TENGU',
              role: 'sensei',
              text: tr.ch0Sub6Tengu,
            };
          }

          const subId = nextCue ? nextCue.id : '';
          if (subId !== ch0LastSubId) {
            ch0LastSubId = subId;
            setCh0SubCue(nextCue);
          }
          const pKey = nextPrompt || '';
          if (pKey !== ch0LastPrompt) {
            ch0LastPrompt = pKey;
            setCh0PromptText(nextPrompt);
          }
          const btActive = phase === 'fall_grapple' || phase === 'bullet_parry';
          if (btActive !== ch0LastBt) {
            ch0LastBt = btActive;
            setCh0BulletTimeActive(btActive);
          }

          ch0HudAccum += rawDt;
          if (ch0HudAccum >= 0.12) {
            ch0HudAccum = 0;
            setCh0BossHud({
              hp: Math.max(0, Math.round(ch0.kagemaruHp)),
              maxHp: ch0.kagemaruMaxHp,
              shield: Math.max(0, Math.round(ch0.kagemaruShield)),
              maxShield: ch0.kagemaruMaxShield,
              jammersAlive: ch0.jammersAlive,
            });
          }
        }
      } else {
        // Keep ambient world props alive behind Title/Pause overlay
        if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current) {
          ch0SceneRef.current.updateChapter0(rawDt * 0.45, rawDt, physics.position, false);
        } else {
          city.update(rawDt * 0.45, physics.position, 0, nightFactor);
        }
      }

      // Dynamic stunt banners (100% Shinobi branding)
      if (physics.isPointLaunching && trickBadgeRef.current !== '⚡ KAGINAWA BOOST +100') {
        triggerTrickBanner('⚡ KAGINAWA BOOST +100');
      } else if (physics.isDiving) {
        const diveText = currentLangRef.current === 'ru' ? '🦅 ПИКЕ СОКОЛА' : '🦅 KAGEFALL DIVE';
        if (trickBadgeRef.current !== diveText) triggerTrickBanner(diveText);
      } else if (physics.isAirTricking && trickBadgeRef.current !== '🌪️ SHADOW FLIP +50') {
        triggerTrickBanner('🌪️ SHADOW FLIP +50');
      }

      // Continuous rifle target tracking & facing alignment on rooftops/ground
      let rifleAimEnemy: any = null;
      if (activeWeaponRef.current?.type === 'rifle') {
        _bioLookDir
          .set(
            -Math.sin(camAngleRef.current.yaw) * Math.cos(camAngleRef.current.pitch),
            -Math.sin(camAngleRef.current.pitch),
            -Math.cos(camAngleRef.current.yaw) * Math.cos(camAngleRef.current.pitch)
          )
          .normalize();
        rifleAimEnemy = enemies.findTargetEnemy(physics.position, _bioLookDir, 58, 0.25);

        if (physics.state === 'GROUND' && !physics.isDodging && !physics.isSliding && !inputRef.current.sprint) {
          const desiredYaw = rifleAimEnemy
            ? Math.atan2(rifleAimEnemy.position.x - physics.position.x, rifleAimEnemy.position.z - physics.position.z)
            : Math.atan2(-Math.sin(camAngleRef.current.yaw), -Math.cos(camAngleRef.current.yaw));
          let aimDiff = desiredYaw - physics.facingAngle;
          while (aimDiff < -Math.PI) aimDiff += Math.PI * 2;
          while (aimDiff > Math.PI) aimDiff -= Math.PI * 2;
          physics.facingAngle += aimDiff * Math.min(1, dt * 16);
        }
      }

      shadowHero.mesh.position.copy(physics.position);

      // Smooth shortest-path angular rotation (locked crisply on enemy during strikes/aiming)
      let diff = physics.facingAngle - shadowHero.mesh.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      shadowHero.mesh.rotation.y += diff * Math.min(1, dt * (isAttacking || activeWeaponRef.current?.type === 'rifle' ? 28 : 13));

      // Dynamic body pitch (Mocap v2 handles its own calibrated pivot lean so outer mesh never double-pitches)
      let targetPitch = 0;
      const isMocapActive = shadowHero.currentHeroVersion === 'mocap_v2' && shadowHero.isMocapReady();
      if (!isMocapActive) {
        if (physics.state === 'WALL_RUN') {
          targetPitch = 0.35; // Athletic forward lean against the wall facade
        } else if (physics.state === 'WALL_STICK') {
          targetPitch = 0.15; // 4-point wall cling
        } else if (physics.state === 'AIR') {
          if (physics.isDiving) {
            targetPitch = 0.68; // Swan-dive looking down towards the streets
          } else if (physics.isAirTricking) {
            targetPitch = Math.sin(physics.airTrickRotation) * 0.45;
          } else if (physics.isAcrobaticLeap) {
            targetPitch = -0.18; // Athletic forward leap launch angle
          } else {
            targetPitch = Math.max(-0.35, Math.min(0.35, -physics.velocity.y * 0.012));
          }
        }
      }
      shadowHero.mesh.rotation.x = THREE.MathUtils.damp(
        shadowHero.mesh.rotation.x,
        targetPitch,
        18,
        dt
      );

      // Damp body roll: reset smoothly to 0 on jump / ground, bank into turns only during swinging
      const targetRoll = physics.state === 'SWINGING' ? physics.bankAngle : 0;
      shadowHero.mesh.rotation.z = THREE.MathUtils.damp(
        shadowHero.mesh.rotation.z,
        targetRoll,
        physics.state === 'GROUND' ? 24 : 14,
        dt
      );

      const horizSpeed = Math.sqrt(
        physics.velocity.x * physics.velocity.x + physics.velocity.z * physics.velocity.z
      );
      const totalSpeed = physics.velocity.length();

      // Populate Zero-GC Biomechanics IK Context (foot grounding probes, gaze target, angular velocity)
      let yawDelta = physics.facingAngle - _bioPrevFacing;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      const yawVel = dt > 0.0005 ? yawDelta / dt : 0;
      _bioPrevFacing = physics.facingAngle;
      _bioPrevState = physics.state;
      _bioPrevVelY = physics.velocity.y;

      if (physics.state === 'GROUND') {
        const cosF = Math.cos(shadowHero.mesh.rotation.y);
        const sinF = Math.sin(shadowHero.mesh.rotation.y);
        const lSurfY = city.sampleSurfaceHeight(
          physics.position.x + cosF * 0.14,
          physics.position.z - sinF * 0.14,
          physics.position.y
        );
        const rSurfY = city.sampleSurfaceHeight(
          physics.position.x - cosF * 0.14,
          physics.position.z + sinF * 0.14,
          physics.position.y
        );
        _bioCtx.leftFootGroundOffset = THREE.MathUtils.clamp(lSurfY - physics.position.y, -0.34, 0.34);
        _bioCtx.rightFootGroundOffset = THREE.MathUtils.clamp(rSurfY - physics.position.y, -0.34, 0.34);
      } else {
        _bioCtx.leftFootGroundOffset = 0;
        _bioCtx.rightFootGroundOffset = 0;
      }

      if (activeWeaponRef.current?.type === 'rifle') {
        if (rifleAimEnemy) {
          _bioLookTarget.copy(rifleAimEnemy.position);
          _bioLookTarget.y += 1.15;
          _bioCtx.lookTargetWorld = _bioLookTarget;
        } else {
          _bioLookTarget.copy(physics.position).addScaledVector(_bioLookDir, 36);
          _bioLookTarget.y += 1.38;
          _bioCtx.lookTargetWorld = _bioLookTarget;
        }
      } else if (nearestActiveEnemy && nearestActiveEnemy.position.distanceTo(physics.position) < 14) {
        _bioLookTarget.copy(nearestActiveEnemy.position);
        _bioLookTarget.y += 1.45;
        _bioCtx.lookTargetWorld = _bioLookTarget;
      } else if (physics.state === 'SWINGING' && physics.activeAnchor) {
        _bioCtx.lookTargetWorld = physics.activeAnchor.point;
      } else {
        _bioLookDir
          .set(
            -Math.sin(camAngleRef.current.yaw),
            Math.sin(camAngleRef.current.pitch) * 0.35,
            -Math.cos(camAngleRef.current.yaw)
          )
          .normalize();
        _bioLookTarget.copy(physics.position).addScaledVector(_bioLookDir, 12);
        _bioLookTarget.y += 1.5;
        _bioCtx.lookTargetWorld = _bioLookTarget;
      }

      _bioCtx.facingAngle = shadowHero.mesh.rotation.y;
      _bioCtx.grappleAnchorWorld = physics.state === 'SWINGING' && physics.activeAnchor ? physics.activeAnchor.point : null;
      _bioCtx.verticalVelocity = physics.velocity.y;
      _bioCtx.yawVelocity = yawVel;
      _bioCtx.isWalking = physics.isWalking;
      _bioCtx.aimPitch = camAngleRef.current.pitch;
      _bioCtx.isDead = healthRef.current <= 0;

      shadowHero.update(
        dt,
        physics.state,
        horizSpeed,
        physics.isSprinting,
        physics.state === 'SWINGING',
        physics.state === 'WALL_RUN',
        physics.activeAnchorSide,
        physics.bankAngle,
        physics.superheroLandingTimer,
        physics.isDiving,
        physics.isAirTricking,
        physics.isCrouching,
        isInCombat,
        physics.isAcrobaticLeap,
        physics.isSliding,
        physics.isWallBouncing,
        physics.isLandingRolling,
        enemies.isParrying,
        physics.isSkidTurning,
        physics.skidTurnSign,
        physics.accelForwardLean,
        _bioCtx,
        physics.isMounted
      );

      warhorseMount.update(
        dt,
        physics.position,
        physics.facingAngle,
        horizSpeed,
        physics.velocity.y,
        physics.state === 'GROUND',
        physics.bankAngle,
        (isGallop) => {
          soundEngine.playHorseHoof(isGallop);
          if (isGallop) {
            spawnLandingBurst(physics.position, 9, false);
          }
          city.notifyPedestrianThreat(physics.position, isGallop ? 15 : 8, 2.2);
        }
      );

      // Animate 3D Mission Laser Beacon
      if (beaconGroupRef.current) {
        beamMesh.rotation.y += dt * 0.75;
        groundPulseRing.rotation.z += dt * 1.1;
        beamMat.opacity = 0.35 + Math.sin(clock.getElapsedTime() * 3.5) * 0.15;
      }
      const activeMission = currentMissionRef.current;
      if (activeMission) {
        setMissionDistance(Math.round(physics.position.distanceTo(activeMission.targetPos)));
      }

      // VOLUMETRIC BRAIDED STEEL WIRE & SHINOBI KAGINAWA / KUNAI ANCHORS
      const wristLeft = _wristLeft;
      const wristRight = _wristRight;

      if (shadowTraversalPullTargetRef.current && shadowWireMesh && shadowWireMesh2) {
        shadowTraversalPullTargetRef.current.timer -= dt;
        if (shadowTraversalPullTargetRef.current.timer > 0 && shadowTraversalPullTargetRef.current.bandit.state !== 'KNOCKED_OUT') {
          shadowWireMesh.visible = true;
          shadowWireMesh2.visible = true;
          shadowHero.getLeftWristPosition(wristLeft);
          shadowHero.getRightWristPosition(wristRight);
          _tmpVec.copy(shadowTraversalPullTargetRef.current.bandit.position);
          _tmpVec.y += 1.1;
          const targetPt = _tmpVec;

          shadowWireMid.copy(wristLeft).add(targetPt).multiplyScalar(0.5);
          shadowWireDir.copy(targetPt).sub(wristLeft);
          const distL = shadowWireDir.length();
          shadowWireMesh.position.copy(shadowWireMid);
          shadowWireMesh.scale.set(1, distL, 1);
          shadowWireMesh.quaternion.setFromUnitVectors(upAxis, shadowWireDir.normalize());

          shadowWireMid.copy(wristRight).add(targetPt).multiplyScalar(0.5);
          shadowWireDir.copy(targetPt).sub(wristRight);
          const distR = shadowWireDir.length();
          shadowWireMesh2.position.copy(shadowWireMid);
          shadowWireMesh2.scale.set(1, distR, 1);
          shadowWireMesh2.quaternion.setFromUnitVectors(upAxis, shadowWireDir.normalize());

          grappleClaw.visible = false;
          kunaiAnchor.position.copy(targetPt);
          kunaiAnchor.quaternion.setFromUnitVectors(upAxis, shadowWireDir);
          kunaiAnchor.visible = true;
        } else {
          shadowTraversalPullTargetRef.current = null;
          grappleClaw.visible = false;
          kunaiAnchor.visible = false;
        }
      } else if (((physics.state === 'ZIP_TO_WALL' && physics.zipTarget) || (physics.state === 'SHADOW_STRIKE' && physics.shadowTraversalStrikeTarget)) && shadowWireMesh && shadowWireMesh2) {
        // TWIN-WIRE KAGINAWA ZIP / KUNAI STRIKE
        shadowWireMesh.visible = true;
        shadowWireMesh2.visible = true;

        shadowHero.getLeftWristPosition(wristLeft);
        shadowHero.getRightWristPosition(wristRight);
        const isKunaiStrike = physics.state === 'SHADOW_STRIKE';
        const targetPt = isKunaiStrike ? physics.shadowTraversalStrikeTarget! : physics.zipTarget!.point;

        shadowWireMid.copy(wristLeft).add(targetPt).multiplyScalar(0.5);
        shadowWireDir.copy(targetPt).sub(wristLeft);
        const distL = shadowWireDir.length();
        shadowWireMesh.position.copy(shadowWireMid);
        shadowWireMesh.scale.set(1, distL, 1);
        shadowWireMesh.quaternion.setFromUnitVectors(upAxis, shadowWireDir.normalize());

        shadowWireMid.copy(wristRight).add(targetPt).multiplyScalar(0.5);
        shadowWireDir.copy(targetPt).sub(wristRight);
        const distR = shadowWireDir.length();
        shadowWireMesh2.position.copy(shadowWireMid);
        shadowWireMesh2.scale.set(1, distR, 1);
        shadowWireMesh2.quaternion.setFromUnitVectors(upAxis, shadowWireDir.normalize());

        if (isKunaiStrike) {
          grappleClaw.visible = false;
          kunaiAnchor.position.copy(targetPt);
          kunaiAnchor.quaternion.setFromUnitVectors(upAxis, shadowWireDir);
          kunaiAnchor.visible = true;
        } else {
          kunaiAnchor.visible = false;
          grappleClaw.position.copy(targetPt);
          grappleClaw.quaternion.setFromUnitVectors(upAxis, shadowWireDir);
          grappleClaw.visible = true;
        }

        reticleGroup.visible = true;
        reticleGroup.position.copy(targetPt);
        if (physics.state === 'ZIP_TO_WALL' && physics.zipTarget) {
          reticleGroup.quaternion.setFromUnitVectors(_zForward, physics.zipTarget.normal);
        } else {
          reticleGroup.quaternion.copy(camera.quaternion);
        }
        reticleRing.scale.setScalar(1.25);
        (reticleRing.material as THREE.MeshBasicMaterial).color.setHex(isKunaiStrike ? 0xef4444 : 0xf59e0b);
      } else if (physics.state === 'SWINGING' && physics.activeAnchor && shadowWireMesh) {
        shadowWireMesh.visible = true;
        if (shadowWireMesh2) shadowWireMesh2.visible = false;

        if (physics.activeAnchorSide === 'left') {
          shadowHero.getLeftWristPosition(wristTemp);
        } else {
          shadowHero.getRightWristPosition(wristTemp);
        }
        const anchor = physics.activeAnchor.point;
        shadowWireMid.copy(wristTemp).add(anchor).multiplyScalar(0.5);
        shadowWireDir.copy(anchor).sub(wristTemp);
        const dist = shadowWireDir.length();
        shadowWireMesh.position.copy(shadowWireMid);
        shadowWireMesh.scale.set(1, dist, 1);
        shadowWireMesh.quaternion.setFromUnitVectors(upAxis, shadowWireDir.normalize());

        kunaiAnchor.visible = false;
        grappleClaw.position.copy(anchor);
        grappleClaw.quaternion.setFromUnitVectors(upAxis, shadowWireDir);
        grappleClaw.visible = true;

        reticleGroup.visible = true;
        reticleGroup.position.copy(anchor);
        reticleGroup.quaternion.copy(camera.quaternion);
        reticleRing.scale.setScalar(1 + Math.sin(clock.getElapsedTime() * 12) * 0.15);
        (reticleRing.material as THREE.MeshBasicMaterial).color.setHex(0xf59e0b);
      } else if (shadowWireMesh) {
        shadowWireMesh.visible = false;
        if (shadowWireMesh2) shadowWireMesh2.visible = false;
        grappleClaw.visible = false;
        kunaiAnchor.visible = false;

        _lookDir.set(
          -Math.sin(camAngleRef.current.yaw),
          Math.tan(-camAngleRef.current.pitch + 0.05),
          -Math.cos(camAngleRef.current.yaw)
        ).normalize();

        const prospectiveEnemy = enemies.findTargetEnemy(physics.position, _lookDir, 45, 0.55);
        const prospectiveZip = city.findZipTarget(physics.position, _lookDir, 85);
        const prospectiveSwing = city.findBestShadowTraversalAnchor(physics.position, _lookDir, 160);

        if (prospectiveEnemy) {
          reticleGroup.visible = true;
          reticleGroup.position.copy(prospectiveEnemy.position);
          reticleGroup.position.y += 1.1;
          reticleGroup.quaternion.copy(camera.quaternion);
          reticleRing.scale.setScalar(1 + Math.sin(clock.getElapsedTime() * 14) * 0.2);
          (reticleRing.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
        } else if (prospectiveZip && physics.state !== 'WALL_RUN' && physics.state !== 'WALL_STICK') {
          reticleGroup.visible = true;
          reticleGroup.position.copy(prospectiveZip.point);
          reticleGroup.quaternion.setFromUnitVectors(_zForward, prospectiveZip.normal);
          reticleRing.scale.setScalar(1 + Math.sin(clock.getElapsedTime() * 8) * 0.12);
          (reticleRing.material as THREE.MeshBasicMaterial).color.setHex(
            prospectiveZip.isRoof ? 0xf59e0b : 0x38bdf8
          );
        } else if (prospectiveSwing && physics.state !== 'WALL_RUN') {
          reticleGroup.visible = true;
          reticleGroup.position.copy(prospectiveSwing.point);
          reticleGroup.quaternion.setFromUnitVectors(_zForward, prospectiveSwing.normal);
          reticleRing.scale.setScalar(1 + Math.sin(clock.getElapsedTime() * 7) * 0.1);
          (reticleRing.material as THREE.MeshBasicMaterial).color.setHex(0x38bdf8);
        } else {
          reticleGroup.visible = false;
        }
      }

      // Stealth Takedown Detection Update (zero-alloc)
      _lookDir.set(-Math.sin(camAngleRef.current.yaw), 0, -Math.cos(camAngleRef.current.yaw)).normalize();
      const canAssassinate =
        !isAttacking &&
        physics.state !== 'SWINGING' &&
        physics.state !== 'ZIP_TO_WALL' &&
        physics.state !== 'SHADOW_STRIKE';
      const nextStealthTarget = canAssassinate
        ? enemies.findStealthTakedownTarget(physics.position, _lookDir)
        : null;
      stealthTargetRef.current = nextStealthTarget;
      const shouldShowStealthPrompt = Boolean(nextStealthTarget);
      if (shouldShowStealthPrompt !== stealthPromptVisibleRef.current) {
        stealthPromptVisibleRef.current = shouldShowStealthPrompt;
        setStealthPromptVisible(shouldShowStealthPrompt);
      }

      // Update Pooled Landing Dust Puffs & Shockwave Rings
      for (const p of dustBurstPool) {
        if (!p.active) continue;
        p.life -= rawDt;
        if (p.life <= 0) {
          p.active = false;
          p.mesh.visible = false;
          continue;
        }
        const ratio = p.life / p.maxLife;
        p.mesh.position.addScaledVector(p.vel, rawDt);
        p.vel.multiplyScalar(Math.max(0, 1 - 4.5 * rawDt));
        p.mesh.scale.setScalar((1 - ratio) * 1.45 + 0.55);
        p.mat.opacity = ratio * 0.52;
      }
      for (const r of shockRingPool) {
        if (!r.active) continue;
        r.life -= rawDt;
        if (r.life <= 0) {
          r.active = false;
          r.mesh.visible = false;
          continue;
        }
        const ratio = r.life / r.maxLife;
        r.mesh.scale.setScalar(0.6 + (1 - ratio) * 5.2);
        r.mat.opacity = ratio * 0.68;
      }

      // UPDATE BANDITS, LOOT DROPS & COMBAT
      if (!isPausedRef.current) {
        enemies.damageMultiplier = getDamageMultiplier(skillsRef.current);

        enemies.update(
          dt,
          physics.position,
          camera,
          (dangerAlert) => {
            shadowSenseActiveRef.current = dangerAlert;
            setShadowSenseActive(dangerAlert);
            shadowHero.setShadowSense(dangerAlert);
            if (dangerAlert) combatTimerRef.current = 4.0;
          },
          (damage) => {
            if (physics.isDodging) return;
            let remaining = damage;
            if (playerArmorRef.current > 0) {
              const absorbed = Math.min(playerArmorRef.current, remaining);
              playerArmorRef.current = Math.max(0, playerArmorRef.current - absorbed);
              setPlayerArmor(playerArmorRef.current);
              remaining -= absorbed;
            }
            if (remaining > 0) {
              setHealth((h) => Math.max(0, h - remaining));
            }
            shadowHero.triggerHitReaction(damage >= 18);
            combatTimerRef.current = 4.0;
          },
          city.obstacles,
          physics.isCrouching,
          () => {
            registerHit(1, 1);
            triggerTrickBanner(translations[currentLangRef.current].rooftopKnockoffBanner);
          },
          (loot) => {
            collectLootDropRef.current(loot);
          }
        );
      }

      // BEACONS & DUST MOTES
      const beaconTime = clock.getElapsedTime() * 4;
      city.beacons.forEach((b) => {
        b.visible = Math.sin(beaconTime) > 0;
      });

      if (dustPoints) {
        dustPoints.position.copy(physics.position);
        dustPoints.rotation.y += 0.05 * dt;
      }

      // SILKY-SMOOTH CAMERA ROTATION DAMPING & FINISHER LOW-ANGLE CINEMATIC
      if (screenModeRef.current === 'title') {
        targetCamAngleRef.current.yaw += rawDt * 0.14;
      }
      if (cinematicFinisherTimerRef.current > 0) {
        cinematicFinisherTimerRef.current -= dt;
        // Dramatic Low Camera: Camera drops low near rooftop looking up at hero
        targetCamAngleRef.current.pitch = THREE.MathUtils.damp(targetCamAngleRef.current.pitch, -0.16, 12, dt);
        targetCamAngleRef.current.yaw += 0.55 * dt; // Slow cinematic orbital sweep
      }

      if (cameraConfigRef.current.smoothing) {
        camAngleRef.current.yaw = THREE.MathUtils.damp(
          camAngleRef.current.yaw,
          targetCamAngleRef.current.yaw,
          32,
          dt
        );
        camAngleRef.current.pitch = THREE.MathUtils.damp(
          camAngleRef.current.pitch,
          targetCamAngleRef.current.pitch,
          32,
          dt
        );
      } else {
        camAngleRef.current.yaw = targetCamAngleRef.current.yaw;
        camAngleRef.current.pitch = targetCamAngleRef.current.pitch;
      }

      // CAMERA FOLLOW & BUILDING COLLISION AVOIDANCE
      let baseDist =
        cameraModeRef.current === 'cinematic' ? 8.5 : 6.2 + Math.min(totalSpeed * 0.08, 3.2);
      if (physics.isMounted) {
        baseDist += 1.6;
      }
      if (cinematicFinisherTimerRef.current > 0) {
        baseDist = 3.8; // Tight dramatic framing for finisher
      }
      let targetDist = baseDist;

      // Prevent camera from clipping through nearby skyscraper walls (zero-alloc)
      _charHead.set(physics.position.x, physics.position.y + 1.4, physics.position.z);
      _camDirNorm.set(
        Math.sin(camAngleRef.current.yaw) * Math.cos(camAngleRef.current.pitch),
        Math.sin(camAngleRef.current.pitch),
        Math.cos(camAngleRef.current.yaw) * Math.cos(camAngleRef.current.pitch)
      ).normalize();

      for (const b of city.buildings) {
        if (Math.abs(b.center.x - _charHead.x) > 34 || Math.abs(b.center.z - _charHead.z) > 34) continue;
        for (let d = 2.0; d <= targetDist; d += 0.8) {
          _testPos.copy(_charHead).addScaledVector(_camDirNorm, d);
          const insideHoriz =
            b.shape === 'cylinder' && b.radius
              ? Math.hypot(_testPos.x - b.center.x, _testPos.z - b.center.z) <= b.radius + 0.4
              : _testPos.x >= b.box.min.x - 0.4 &&
                _testPos.x <= b.box.max.x + 0.4 &&
                _testPos.z >= b.box.min.z - 0.4 &&
                _testPos.z <= b.box.max.z + 0.4;
          if (insideHoriz && _testPos.y <= b.roofY && _testPos.y >= b.box.min.y) {
            targetDist = Math.max(1.8, d - 0.6);
            break;
          }
        }
      }

      camAngleRef.current.distance = THREE.MathUtils.damp(
        camAngleRef.current.distance,
        targetDist,
        14,
        dt
      );

      _camOffset.set(
        Math.sin(camAngleRef.current.yaw) *
          Math.cos(camAngleRef.current.pitch) *
          camAngleRef.current.distance,
        Math.sin(camAngleRef.current.pitch) * camAngleRef.current.distance + 1.8,
        Math.cos(camAngleRef.current.yaw) *
          Math.cos(camAngleRef.current.pitch) *
          camAngleRef.current.distance
      );

      // Procedural Camera Screen Shake & Finisher Impact
      let shakeX = 0;
      let shakeY = 0;
      let shakeZ = 0;
      if (camShakeTimerRef.current > 0) {
        camShakeTimerRef.current -= rawDt;
        const progress = Math.max(0, camShakeTimerRef.current / Math.max(0.01, camShakeDurationRef.current));
        const amp = camShakeIntensityRef.current * progress;
        shakeX = (Math.random() - 0.5) * amp * 2.0;
        shakeY = (Math.random() - 0.5) * amp * 2.0;
        shakeZ = (Math.random() - 0.5) * amp * 2.0;
      }

      // Camera Velocity Look-Ahead (suppressed during melee combat so lock-on stays steady)
      const combatLockCamera = isInCombat || isAttacking || cinematicFinisherTimerRef.current > 0;
      const desiredLookAheadX = combatLockCamera ? 0 : Math.max(-2.4, Math.min(2.4, physics.velocity.x * 0.065));
      const desiredLookAheadY = combatLockCamera ? 0 : Math.max(-1.0, Math.min(1.0, physics.velocity.y * 0.03));
      const desiredLookAheadZ = combatLockCamera ? 0 : Math.max(-2.4, Math.min(2.4, physics.velocity.z * 0.065));
      camLookAheadRef.current.x = THREE.MathUtils.damp(camLookAheadRef.current.x, desiredLookAheadX, 7, rawDt);
      camLookAheadRef.current.y = THREE.MathUtils.damp(camLookAheadRef.current.y, desiredLookAheadY, 7, rawDt);
      camLookAheadRef.current.z = THREE.MathUtils.damp(camLookAheadRef.current.z, desiredLookAheadZ, 7, rawDt);

      _targetCamPos.copy(physics.position).add(_camOffset);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x + shakeX, 16, rawDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y + shakeY, 16, rawDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z + shakeZ, 16, rawDt);

      camTarget.set(
        physics.position.x + camLookAheadRef.current.x + shakeX * 0.35,
        physics.position.y + 1.2 + camLookAheadRef.current.y + shakeY * 0.35,
        physics.position.z + camLookAheadRef.current.z + shakeZ * 0.35
      );
      camera.lookAt(camTarget);

      // Subtle Dynamic Camera Banking Roll during Kaginawa pendulum turns
      const rawBankRoll = physics.state === 'SWINGING' ? Math.max(-0.055, Math.min(0.055, physics.bankAngle * 0.14)) : 0;
      camRollRef.current = THREE.MathUtils.damp(camRollRef.current, rawBankRoll, 8, rawDt);
      if (Math.abs(camRollRef.current) > 0.0005) {
        camera.rotateZ(camRollRef.current);
      }

      const diveFov = physics.isDiving ? 12 : 0;
      const launchFov = physics.isPointLaunching ? 15 : 0;
      const gallopFov = physics.isMounted && totalSpeed > 22 ? 6 : 0;
      const slowMoZoom = slowMoTimerRef.current > 0 ? -6.5 : 0; // Cinematic impact punch-in
      const targetFov = 62 + Math.min(totalSpeed * 0.55, 24) + diveFov + launchFov + gallopFov + slowMoZoom;
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 9, rawDt);
      camera.updateProjectionMatrix();

      const combatActiveNow = isInCombat || isAttacking;
      if (combatActiveNow !== lastCombatHudRef.current) {
        lastCombatHudRef.current = combatActiveNow;
        setIsCombatHud(combatActiveNow);
      }

      setSpeedKmh(Math.round(totalSpeed * 3.6));
      setIsSwinging(physics.state === 'SWINGING');
      setIsWallRunning(physics.state === 'WALL_RUN');

      if (showTelemetryRef.current && telemetryPublishAccum >= 0.14) {
        telemetryPublishAccum = 0;
        setTelemetry({
          fps: currentFps,
          frameMs: currentFrameMs,
          speedMps: Math.round(totalSpeed * 10) / 10,
          speedKmh: Math.round(totalSpeed * 3.6),
          altitude: Math.round(physics.position.y * 10) / 10,
          state: physics.state,
          x: Math.round(physics.position.x),
          y: Math.round(physics.position.y),
          z: Math.round(physics.position.z),
          drawCalls: renderer.info.render.calls,
          triangles: renderer.info.render.triangles,
        });
      }

      // --- TACTICAL CIRCULAR STREET & BLOCK MINIMAP ---
      if (radarCanvasRef.current) {
        const cvs = radarCanvasRef.current;
        const ctx = cvs.getContext('2d');
        if (ctx) {
          const w = cvs.width;
          const h = cvs.height;
          const cx = w / 2;
          const cy = h / 2;
          const R = cx - 14;
          const maxRadarRange = gameModeRef.current === 'free_ancient' ? 165 : 145;
          const scale = (R - 4) / maxRadarRange;

          ctx.clearRect(0, 0, w, h);

          const camYaw = camAngleRef.current.yaw;
          const cosY = Math.cos(camYaw);
          const sinY = Math.sin(camYaw);
          const px = physics.position.x;
          const pz = physics.position.z;
          const py = physics.position.y;

          const worldToRadar = (wx: number, wz: number): [number, number] => {
            const dx = wx - px;
            const dz = wz - pz;
            return [cx + (dx * cosY - dz * sinY) * scale, cy + (dx * sinY + dz * cosY) * scale];
          };

          // Circular map clip
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, R, 0, Math.PI * 2);
          ctx.clip();

          // Dark asphalt street base
          ctx.fillStyle = '#0f141d';
          ctx.fillRect(0, 0, w, h);

          // Draw Boulevard median stripes along road centerlines
          ctx.strokeStyle = 'rgba(203, 213, 225, 0.25)';
          ctx.lineWidth = 1.6;
          for (const rx of city.roadLinesX) {
            if (!rx.hasMedian) continue;
            const [sx, sy] = worldToRadar(rx.coord, -210);
            const [ex, ey] = worldToRadar(rx.coord, 210);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
          }
          for (const rz of city.roadLinesZ) {
            if (!rz.hasMedian) continue;
            const [sx, sy] = worldToRadar(-210, rz.coord);
            const [ex, ey] = worldToRadar(210, rz.coord);
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(ex, ey);
            ctx.stroke();
          }

          // Draw city blocks (urban concrete, autumn parks, plaza) so streets & avenues carve cleanly
          for (const blk of city.cityBlocks) {
            const [x0, y0] = worldToRadar(blk.minX, blk.minZ);
            const [x1, y1] = worldToRadar(blk.maxX, blk.minZ);
            const [x2, y2] = worldToRadar(blk.maxX, blk.maxZ);
            const [x3, y3] = worldToRadar(blk.minX, blk.maxZ);

            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo(x1, y1);
            ctx.lineTo(x2, y2);
            ctx.lineTo(x3, y3);
            ctx.closePath();

            if (blk.kind === 'park') {
              ctx.fillStyle = '#4e5b32';
              ctx.strokeStyle = '#7e8f53';
            } else if (blk.kind === 'plaza') {
              ctx.fillStyle = '#3f495a';
              ctx.strokeStyle = '#94a3b8';
            } else {
              ctx.fillStyle = '#333a46';
              ctx.strokeStyle = '#64748b';
            }
            ctx.lineWidth = 1.2;
            ctx.fill();
            ctx.stroke();
          }

          // Active mission beacon marker (clamped to minimap rim when distant)
          const mapMission = currentMissionRef.current;
          if (mapMission) {
            const mdx = mapMission.targetPos.x - px;
            const mdz = mapMission.targetPos.z - pz;
            const mDist = Math.hypot(mdx, mdz);
            const mRelX = mdx * cosY - mdz * sinY;
            const mRelFwd = -mdx * sinY - mdz * cosY;
            let mx = cx + mRelX * scale;
            let my = cy - mRelFwd * scale;
            if (mDist > maxRadarRange) {
              const ang = Math.atan2(-mRelFwd, mRelX);
              mx = cx + Math.cos(ang) * (R - 9);
              my = cy + Math.sin(ang) * (R - 9);
            }
            ctx.fillStyle = '#38bdf8';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(mx, my - 6.5);
            ctx.lineTo(mx + 5.5, my);
            ctx.lineTo(mx, my + 6.5);
            ctx.lineTo(mx - 5.5, my);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          // Live enemy blips + height carets
          for (const b of enemies.bandits) {
            if (b.state === 'KNOCKED_OUT' || b.state === 'DISSOLVING') continue;

            const dx = b.position.x - px;
            const dz = b.position.z - pz;
            const dist = Math.hypot(dx, dz);
            const dy = b.position.y - py;

            const relX = dx * cosY - dz * sinY;
            const relForward = -dx * sinY - dz * cosY;

            const maxClamp = R - 8;
            let bx = cx + relX * scale;
            let by = cy - relForward * scale;

            if (dist > maxRadarRange) {
              const ang = Math.atan2(-relForward, relX);
              bx = cx + Math.cos(ang) * maxClamp;
              by = cy + Math.sin(ang) * maxClamp;
            }

            const isSnared = b.state === 'SHADOW_SNARED';
            const isAlert = b.state === 'CHASE' || b.state === 'ATTACK_PREP' || b.state === 'ATTACK';

            if (isSnared) {
              ctx.fillStyle = '#38bdf8';
              ctx.beginPath();
              ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
              ctx.fill();
            } else {
              const pulse = isAlert ? Math.sin(clock.getElapsedTime() * 11) * 1.1 : 0;
              ctx.fillStyle = '#ef4444';
              ctx.beginPath();
              ctx.arc(bx, by, 4.2 + pulse, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#fee2e2';
              ctx.lineWidth = 1.1;
              ctx.stroke();
            }

            if (dy > 4.5) {
              ctx.fillStyle = '#fecaca';
              ctx.beginPath();
              ctx.moveTo(bx, by - 7.5);
              ctx.lineTo(bx - 3.5, by - 3.8);
              ctx.lineTo(bx + 3.5, by - 3.8);
              ctx.closePath();
              ctx.fill();
            } else if (dy < -4.5) {
              ctx.fillStyle = '#fecaca';
              ctx.beginPath();
              ctx.moveTo(bx, by + 7.5);
              ctx.lineTo(bx - 3.5, by + 3.8);
              ctx.lineTo(bx + 3.5, by + 3.8);
              ctx.closePath();
              ctx.fill();
            }
          }

          // Chapter 0 Boss & Jammer / Propane blips on radar
          if (gameModeRef.current === 'mission_ch0' && ch0SceneRef.current) {
            const ch0 = ch0SceneRef.current;
            for (const item of ch0.interactables) {
              if (item.destroyed || item.consumed) continue;
              if (item.kind === 'jammer' || item.kind === 'propane') {
                const [ix, iy] = worldToRadar(item.position.x, item.position.z);
                ctx.fillStyle = item.kind === 'jammer' ? '#f43f5e' : '#38bdf8';
                ctx.beginPath();
                ctx.arc(ix, iy, 3.2, 0, Math.PI * 2);
                ctx.fill();
              }
            }
            if (!ch0.kagemaruDefeated && ch0.kagemaruVisible) {
              const [rx, ry] = worldToRadar(ch0.kagemaruPos.x, ch0.kagemaruPos.z);
              ctx.fillStyle = '#ff2a6d';
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.arc(rx, ry, 5.2, 0, Math.PI * 2);
              ctx.fill();
              ctx.stroke();
            }
          }

          // Parked Warhorse marker on Ancient East radar when dismounted
          if (gameModeRef.current === 'free_ancient' && !physics.isMounted && warhorseMount.visible) {
            const [hx, hy] = worldToRadar(warhorseMount.parkedPos.x, warhorseMount.parkedPos.z);
            ctx.fillStyle = '#f59e0b';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(hx, hy - 5);
            ctx.lineTo(hx + 4.5, hy);
            ctx.lineTo(hx, hy + 5);
            ctx.lineTo(hx - 4.5, hy);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }

          // Center Player Chevron (pointing forward/up)
          ctx.fillStyle = '#f8fafc';
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 8);
          ctx.lineTo(cx - 5.5, cy + 5.5);
          ctx.lineTo(cx, cy + 2);
          ctx.lineTo(cx + 5.5, cy + 5.5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.restore();

          // Tactical Double Bezel (Inner crisp white/steel + outer crimson rim)
          ctx.beginPath();
          ctx.arc(cx, cy, R, 0, Math.PI * 2);
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 2.4;
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(cx, cy, R + 3.5, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(220, 38, 38, 0.88)';
          ctx.lineWidth = 2.6;
          ctx.stroke();

          // Rotating North ('N') Indicator on outer rim
          const nx = cx + sinY * (R + 2);
          const ny = cy - cosY * (R + 2);
          ctx.fillStyle = '#090d14';
          ctx.beginPath();
          ctx.arc(nx, ny, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#e2e8f0';
          ctx.lineWidth = 1.5;
          ctx.stroke();
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('N', nx, ny + 0.5);
        }
      }

      renderer.render(scene, camera);
    };

    animFrameId = requestAnimationFrame(animate);

    // Complete Preloader Splash -> Title Start Menu over Live 3D City
    reportLoading(100, langT.loadingStageReady);
    window.PGF?.ready?.();
    const fadeTimer = window.setTimeout(() => {
      setIsLoadingFading(true);
      setScreenMode((prev) => (prev === 'loading' ? 'title' : prev));
    }, 650);
    const unmountSplashTimer = window.setTimeout(() => {
      setShowLoadingOverlay(false);
    }, 980);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(unmountSplashTimer);
      cancelAnimationFrame(animFrameId);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      window.removeEventListener('wheel', onWheel);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('pointerlockerror', onPointerLockError);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (missionCompleteTimeoutRef.current) {
        window.clearTimeout(missionCompleteTimeoutRef.current);
        missionCompleteTimeoutRef.current = null;
      }
      globalSky.dispose();
      warhorseMount.dispose();
      shadowHero.dispose();
      envRT?.dispose();
      pmremGen?.dispose();
      city?.dispose?.();
      dustBurstGeom.dispose();
      dustBurstPool.forEach((p) => p.mat.dispose());
      shockRingGeom.dispose();
      shockRingPool.forEach((r) => r.mat.dispose());
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [registerHit]);

  const startNextRaid = () => {
    if (missionCompleteTimeoutRef.current) {
      window.clearTimeout(missionCompleteTimeoutRef.current);
      missionCompleteTimeoutRef.current = null;
    }
    missionCompleteRef.current = false;
    recomputePausedRef();
    setMissionComplete(false);
    setHealth(maxHealthRef.current);
    playerArmorRef.current = 0;
    setPlayerArmor(0);
    setShadowTraversalGear(gearCapsRef.current.maxShadowTraversalGear);
    shadowTraversalGearRef.current = gearCapsRef.current.maxShadowTraversalGear;
    cityRef.current?.respawnCoins();
    spawnMissionRef.current();
  };

  const resetHeroPosition = () => {
    if (gameModeRef.current === 'mission_ch0') {
      switchWorldModeRef.current('mission_ch0', true);
      return;
    }
    if (physicsRef.current && cityRef.current) {
      if (missionCompleteTimeoutRef.current) {
        window.clearTimeout(missionCompleteTimeoutRef.current);
        missionCompleteTimeoutRef.current = null;
      }
      const sp = cityRef.current.getSpawnPoint
        ? cityRef.current.getSpawnPoint()
        : (() => {
            const b = pickSafeRoofBuilding(cityRef.current!.buildings) || cityRef.current!.buildings[0];
            return new THREE.Vector3(b.center.x, b.roofY, b.center.z);
          })();
      physicsRef.current.dismountHorse(false);
      setIsMountedHud(false);
      warhorseMountRef.current?.dismountAt(new THREE.Vector3(6.5, 0, -10.5), -0.45);
      physicsRef.current.position.copy(sp);
      physicsRef.current.prevPosition.copy(sp);
      physicsRef.current.velocity.set(0, 0, 0);
      physicsRef.current.state = 'GROUND';
      physicsRef.current.superheroLandingTimer = 0.28;
      physicsRef.current.facingAngle = Math.PI;
      camAngleRef.current.yaw = 0;
      camAngleRef.current.pitch = 0.22;
      targetCamAngleRef.current.yaw = 0;
      targetCamAngleRef.current.pitch = 0.22;
      if (shadowHeroRef.current) {
        shadowHeroRef.current.mesh.position.copy(sp);
        shadowHeroRef.current.mesh.rotation.y = Math.PI;
      }
      setHealth(maxHealthRef.current);
      playerArmorRef.current = 0;
      setPlayerArmor(0);
      setShadowTraversalGear(gearCapsRef.current.maxShadowTraversalGear);
      shadowTraversalGearRef.current = gearCapsRef.current.maxShadowTraversalGear;
      isMenuOpenRef.current = false;
      recomputePausedRef();
      setIsMenuOpen(false);
    }
  };

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      className="relative w-full h-screen overflow-hidden bg-slate-950 font-sans select-none"
    >
      {/* 3D WebGL Canvas Container */}
      <div
        ref={containerRef}
        className="absolute inset-0 cursor-crosshair z-0"
        title={t.pointerLockTip}
      />

      {/* Shinobi Instinct Danger Halo Visual Ripple */}
      {shadowSenseActive && (
        <div className="absolute inset-0 pointer-events-none z-10 flex items-center justify-center">
          <div className="w-64 h-64 border-2 border-cyan-400 rounded-full animate-ping opacity-75" />
          <div className="absolute top-20 bg-[#070b16]/90 backdrop-blur-md text-amber-300 font-shinobi text-base sm:text-lg px-4 py-1.5 shinobi-bevel-sm shadow-xl border border-amber-400/45 tracking-wider animate-bounce flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400 animate-spin" />
            {t.shadowSenseAlert}
          </div>
        </div>
      )}

      {/* Dynamic Radial Wind Speedlines on High-Speed Travel (suppressed during melee combat) */}
      {speedKmh > 65 && !isCombatHud && (
        <div
          className="absolute inset-0 pointer-events-none z-10 ninja-speedlines-radial animate-speedlines transition-opacity duration-200"
          style={{ opacity: Math.min(0.65, Math.max(0.08, (speedKmh - 65) / 85)) }}
        />
      )}

      {/* F1 Performance & Physics Telemetry Overlay */}
      {showTelemetry && (
        <div className="absolute top-4 right-4 z-30 pointer-events-none bg-[#070b16]/94 border border-cyan-500/35 shinobi-bevel-sm px-3 py-2 text-[11px] font-mono text-slate-200 shadow-2xl min-w-[235px]">
          <div className="flex items-center justify-between border-b border-white/10 pb-1 mb-1.5">
            <span className="flex items-center gap-1.5 text-cyan-400 font-bold tracking-wider">
              <Activity className="w-3.5 h-3.5" />
              SHADOW ORDER TELEMETRY
            </span>
            <span className="text-[10px] text-slate-400">F1</span>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
            <span className="text-slate-400">FPS / FRAME:</span>
            <span className={`text-right font-bold ${telemetry.fps >= 50 ? 'text-emerald-400' : telemetry.fps >= 30 ? 'text-amber-400' : 'text-rose-400'}`}>
              {telemetry.fps} ({telemetry.frameMs}ms)
            </span>
            <span className="text-slate-400">SPEED:</span>
            <span className="text-right text-white font-bold">
              {telemetry.speedMps} m/s ({telemetry.speedKmh} km/h)
            </span>
            <span className="text-slate-400">ALTITUDE:</span>
            <span className="text-right text-cyan-300">{telemetry.altitude} m</span>
            <span className="text-slate-400">STATE:</span>
            <span className="text-right text-amber-300 font-bold">{telemetry.state}</span>
            <span className="text-slate-400">POS (XYZ):</span>
            <span className="text-right text-slate-300">
              {telemetry.x}, {telemetry.y}, {telemetry.z}
            </span>
            <span className="text-slate-400">DRAWS / TRIS:</span>
            <span className="text-right text-slate-300">
              {telemetry.drawCalls} / {Math.round(telemetry.triangles / 1000)}k
            </span>
            <span className="text-slate-400">PRESET:</span>
            <span className="text-right text-cyan-300 uppercase font-bold">{graphicsQuality}</span>
          </div>
        </div>
      )}

      {/* Acrobatic Parkour Stunt & Trick Banner */}
      {trickBadge && (
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-[60] pointer-events-none animate-bounce">
          <div className="bg-[#070b16]/92 text-cyan-200 font-shinobi font-bold text-base sm:text-lg px-5 py-1.5 shinobi-bevel shadow-[0_0_25px_rgba(6,182,212,0.35)] border border-cyan-400/60 tracking-wider flex items-center gap-2 backdrop-blur-md">
            <Zap className="w-4 h-4 text-amber-300 animate-spin" />
            <span>{trickBadge}</span>
          </div>
        </div>
      )}

      {/* Minimalist Micro Reticle */}
      {screenMode === 'playing' && (
        <div className="absolute inset-0 pointer-events-none z-10 flex items-center justify-center">
          <div className="relative flex items-center justify-center opacity-65">
            <Crosshair className="w-5 h-5 text-cyan-200/80 stroke-[1.5]" />
            <div className="absolute w-1 h-1 bg-cyan-400 rounded-full" />
          </div>
        </div>
      )}

      {/* Stealth Takedown Context Prompt */}
      {stealthPromptVisible && (
        <div className="absolute top-[56%] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="bg-[#070b16]/92 backdrop-blur-xl border border-emerald-400/60 text-emerald-300 font-bold text-xs tracking-wider px-3.5 py-1.5 shinobi-bevel-sm shadow-2xl flex items-center gap-2">
            <span>{t.stealthTakedownPrompt}</span>
          </div>
        </div>
      )}

      {/* Secret Inspection Context Prompt ([G]) */}
      {screenMode === 'playing' && !stealthPromptVisible && inspectPrompt && (
        <div className="absolute top-[60%] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="bg-[#070b16]/94 border border-emerald-400/70 text-emerald-200 font-bold text-xs tracking-wider px-4 py-1.5 shinobi-bevel-sm shadow-xl flex items-center gap-2">
            <span>
              {t.inspectPromptPrefix}{' '}
              {(t as unknown as Record<string, string>)[inspectPrompt.titleKey] ?? inspectPrompt.id}
            </span>
          </div>
        </div>
      )}

      {/* Armored Warhorse Mount Prompt ([H]) */}
      {screenMode === 'playing' &&
        gameMode === 'free_ancient' &&
        !stealthPromptVisible &&
        !inspectPrompt &&
        nearHorsePrompt &&
        !isMountedHud && (
          <div className="absolute top-[60%] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
            <div className="bg-[#070b16]/94 border border-amber-400/70 text-amber-200 font-bold text-xs tracking-wider px-4 py-1.5 shinobi-bevel-sm shadow-xl flex items-center gap-2">
              <span>{t.horseMountPrompt}</span>
            </div>
          </div>
        )}

      {/* Secret Inspection Lore Banner */}
      {screenMode === 'playing' && inspectLore && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 pointer-events-none max-w-md w-[90%]">
          <div className="bg-[#070b16]/95 border border-emerald-400/65 px-4 py-2.5 shinobi-bevel shadow-2xl">
            <div className="text-emerald-300 font-shinobi font-bold text-xs tracking-wider uppercase">
              {(t as unknown as Record<string, string>)[inspectLore.titleKey] ?? inspectLore.id}
            </div>
            <div className="text-slate-200 text-xs mt-1 leading-relaxed">
              {(t as unknown as Record<string, string>)[inspectLore.descKey] ?? ''}
            </div>
          </div>
        </div>
      )}

      {/* TOP-LEFT: CLEAN TACTICAL HEALTH BAR + CREST */}
      {screenMode === 'playing' && (
        <div className="absolute top-4 left-4 z-20 flex flex-col gap-1.5 pointer-events-none">
          <div className="flex items-center gap-2">
            <div className="relative flex items-center justify-center p-1 rounded-full bg-[#090d14]/90 border border-slate-300/60 shadow-lg">
              <ShinobiCrest size="sm" />
            </div>

            <div className="flex flex-col gap-1">
              <div className="relative w-48 sm:w-56 h-3.5 bg-[#090d14]/90 border border-slate-300/65 shadow-lg overflow-hidden -skew-x-12">
                <div
                  className="h-full bg-gradient-to-r from-red-800 via-red-600 to-rose-500 transition-all duration-150"
                  style={{ width: `${Math.min(100, Math.max(0, Math.round((health / maxHealth) * 100)))}%` }}
                />
              </div>

              {playerArmor > 0 && (
                <div className="w-36 sm:w-44 h-1.5 bg-[#090d14]/90 border border-sky-400/50 overflow-hidden -skew-x-12">
                  <div
                    className="h-full bg-sky-400 transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.max(0, playerArmor))}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          {currentMission ? (
            <div className="flex items-center gap-2 pl-1 text-[11px] font-semibold text-slate-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              <Target className="w-3 h-3 text-red-400 shrink-0" />
              <span className="truncate max-w-[170px]">
                {currentLang === 'ru'
                  ? currentMission.districtRu
                  : currentLang === 'zh'
                  ? currentMission.districtZh
                  : currentMission.districtEn}
              </span>
              <span className="font-mono text-amber-300 tabular-nums">{missionDistance}m</span>
              <span className="font-mono text-red-400 font-bold tabular-nums">
                {banditsRemaining}/{currentMission.totalEnemies}
              </span>
            </div>
          ) : gameMode === 'mission_ch0' ? (
            <div className="flex items-center gap-2 pl-1 text-[11px] font-semibold text-cyan-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              <Swords className="w-3 h-3 text-cyan-400 shrink-0" />
              <span className="truncate max-w-[260px]">
                {ch0Phase === 'fall_grapple'
                  ? t.ch0ObjFall
                  : ch0Phase === 'bullet_parry'
                  ? t.ch0ObjParry
                  : ch0Phase === 'boss_duel' && ch0BossHud.jammersAlive > 0
                  ? t.ch0ObjJammer
                  : ch0Phase === 'boss_duel'
                  ? t.ch0ObjDuel
                  : t.ch0Title}
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 pl-1 text-[11px] font-semibold text-amber-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]">
              {gameMode === 'free_ancient' ? (
                <Landmark className="w-3 h-3 text-amber-400 shrink-0" />
              ) : (
                <Building2 className="w-3 h-3 text-sky-400 shrink-0" />
              )}
              <span>{gameMode === 'free_ancient' ? t.modeFreeAncient : t.modeFreeModern}</span>
            </div>
          )}

          {combo > 1 && (
            <div className="pl-1 font-shinobi font-bold text-sm text-amber-300 tracking-wider drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
              {combo}x {comboRating}
            </div>
          )}
        </div>
      )}

      {/* CHAPTER 0 BULLET TIME & JAMMER VISOR EFFECTS */}
      {screenMode === 'playing' && ch0BulletTimeActive && (
        <div className="absolute inset-0 pointer-events-none z-10 border-[6px] border-cyan-400/35 shadow-[inset_0_0_90px_rgba(6,182,212,0.28)]" />
      )}
      {screenMode === 'playing' &&
        gameMode === 'mission_ch0' &&
        ch0Phase === 'boss_duel' &&
        ch0BossHud.jammersAlive > 0 && (
          <div className="absolute inset-0 pointer-events-none z-10 border-2 border-rose-500/45 shadow-[inset_0_0_65px_rgba(244,63,94,0.22)]" />
        )}

      {/* TOP-CENTER IRON-SHOGUN KAGEMARU BOSS BAR */}
      {screenMode === 'playing' &&
        gameMode === 'mission_ch0' &&
        (ch0Phase === 'bullet_parry' || ch0Phase === 'boss_duel') && (
          <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-full max-w-md px-4">
            <div className="bg-[#050811]/92 border border-rose-500/45 shinobi-bevel-sm px-3.5 py-2 shadow-2xl">
              <div className="flex items-center justify-between gap-2 text-xs font-shinobi tracking-wider mb-1">
                <span className="text-rose-300 font-bold truncate">{t.ch0BossName}</span>
                {ch0BossHud.jammersAlive > 0 && (
                  <span className="flex items-center gap-1 text-[10px] font-mono text-amber-300 whitespace-nowrap shrink-0">
                    <Radio className="w-3 h-3 text-rose-400" />
                    {ch0BossHud.jammersAlive}/2
                  </span>
                )}
              </div>
              {ch0BossHud.shield > 0 && (
                <div className="w-full h-1.5 bg-slate-900 border border-cyan-400/40 overflow-hidden mb-1">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-100"
                    style={{ width: `${Math.min(100, Math.round((ch0BossHud.shield / ch0BossHud.maxShield) * 100))}%` }}
                  />
                </div>
              )}
              <div className="w-full h-2.5 bg-slate-950 border border-rose-400/45 overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-rose-700 via-rose-500 to-amber-400 transition-all duration-100"
                  style={{ width: `${Math.min(100, Math.round((ch0BossHud.hp / ch0BossHud.maxHp) * 100))}%` }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] font-mono text-slate-300 tabular-nums">
                <span className="truncate">
                  {ch0BossHud.jammersAlive > 0 ? t.ch0ObjJammer : t.ch0ObjDuel}
                </span>
                <span className="shrink-0 pl-2">
                  {ch0BossHud.hp}/{ch0BossHud.maxHp}
                </span>
              </div>
            </div>
          </div>
        )}

      {/* CONTEXT PROMPT & CINEMATIC SUBTITLES */}
      {screenMode === 'playing' && ch0PromptText && !ch0FinaleOpen && (
        <div className="absolute bottom-28 left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3">
          <div className="bg-[#050811]/92 border border-amber-400/65 text-amber-200 font-bold text-xs tracking-wider px-4 py-1.5 shinobi-bevel-sm shadow-2xl whitespace-nowrap">
            {ch0PromptText}
          </div>
        </div>
      )}

      {screenMode === 'playing' && ch0SubCue && !ch0FinaleOpen && (
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 pointer-events-none w-full max-w-2xl px-4">
          <div className="bg-[#050811]/92 border border-cyan-500/35 shinobi-bevel-sm px-4 py-2.5 shadow-2xl text-center">
            <span
              className={`inline-block font-mono text-[10px] font-bold uppercase tracking-widest mb-0.5 ${
                ch0SubCue.role === 'boss'
                  ? 'text-rose-400'
                  : ch0SubCue.role === 'sensei'
                  ? 'text-emerald-300'
                  : ch0SubCue.role === 'ally'
                  ? 'text-amber-300'
                  : 'text-cyan-300'
              }`}
            >
              {ch0SubCue.speaker}
            </span>
            <p className="text-xs sm:text-sm text-slate-100 leading-snug font-medium">
              {ch0SubCue.text}
            </p>
          </div>
        </div>
      )}

      {/* CHAPTER 0 FINALE: CHRONO-RIFT 755 AD TRANSITION OVERLAY */}
      {screenMode === 'playing' && ch0FinaleOpen && (
        <div className="absolute inset-0 bg-[#03070b]/88 z-30 flex items-center justify-center p-4 text-white text-center">
          <div className="w-full max-w-lg shinobi-panel bg-[#070b16] bg-shoji-grid border border-emerald-400/50 p-6 shadow-2xl flex flex-col items-center gap-4">
            <ShinobiCrest size="md" />
            <div className="flex items-center gap-2 text-emerald-300 font-mono text-xs uppercase tracking-widest">
              <Sparkles className="w-4 h-4" />
              <span>CHRONO-RIFT // +300 {t.coins}</span>
            </div>
            <h2 className="font-shinobi font-bold text-xl sm:text-2xl text-white">
              {t.ch0FinaleTitle}
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              {t.ch0FinaleSubtitle}
            </p>
            <div className="w-full flex flex-col gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => switchWorldModeRef.current('free_ancient', true)}
                className="w-full py-3 px-4 shinobi-bevel-sm bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-shinobi font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Landmark className="w-4 h-4 shrink-0" />
                <span>{t.ch0BtnAncient}</span>
              </button>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => switchWorldModeRef.current('free_modern', true)}
                  className="py-2.5 px-3 shinobi-bevel-sm bg-[#0b1121] hover:bg-[#121b33] border border-sky-400/40 text-sky-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.ch0BtnModern}</span>
                </button>
                <button
                  type="button"
                  onClick={() => switchWorldModeRef.current('mission_ch0', true)}
                  className="py-2.5 px-3 shinobi-bevel-sm bg-[#0b1121] hover:bg-[#121b33] border border-cyan-400/40 text-cyan-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.ch0BtnReplay}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MISSION VICTORY BANNER WITH 2X REWARDED AD */}
      {missionComplete && (
        <div className="absolute inset-0 bg-[#03050b]/82 backdrop-blur-xl z-30 flex flex-col items-center justify-center p-4 text-white text-center">
          <div className="w-full max-w-md shinobi-panel bg-[#070b16] bg-shoji-grid border border-cyan-400/45 p-6 shadow-2xl flex flex-col items-center gap-3.5">
            <ShinobiCrest size="md" />
            <span className="font-shinobi font-bold text-2xl sm:text-3xl text-cyan-300">
              {t.citySaved}
            </span>
            <p className="text-slate-300 text-xs leading-relaxed">
              {t.citySavedDesc}
            </p>

            <div className="w-full p-3.5 shinobi-bevel-sm bg-slate-900/90 border border-white/10 flex items-center justify-between text-xs font-mono">
              <span className="text-slate-300">{t.missionClearReward}</span>
              <span className="text-amber-300 font-bold text-base flex items-center gap-1.5 tabular-nums">
                <Coins className="w-4 h-4 text-amber-400" />
                +{missionAdClaimed ? lastMissionCoins * 2 : lastMissionCoins}
              </span>
            </div>

            <div className="w-full flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                disabled={missionAdClaimed}
                onClick={() => openRewardedAd('mission_2x', lastMissionCoins)}
                className={`flex-1 px-4 py-2.5 shinobi-bevel-sm font-bold text-xs flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  missionAdClaimed
                    ? 'bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 cursor-default'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                }`}
              >
                <Tv className="w-4 h-4" />
                <span>{missionAdClaimed ? t.adClaimed : `${t.claimDoubleAd} (+${lastMissionCoins})`}</span>
              </button>

              <button
                type="button"
                onClick={startNextRaid}
                className="flex-1 px-5 py-2.5 bg-cyan-400 hover:bg-cyan-300 font-shinobi font-bold text-base text-slate-950 shinobi-bevel-sm shadow-md transition-transform hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t.patrolAgain}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WEBGL CONTEXT LOST SAFE FALLBACK */}
      {webglLost && (
        <div className="absolute inset-0 z-40 bg-[#04060d]/95 flex items-center justify-center p-6 text-center text-white">
          <div className="max-w-sm p-5 shinobi-panel border border-cyan-400/35 bg-[#070b16]">
            <h3 className="font-shinobi font-bold text-xl text-cyan-300 mb-2">{t.gameTitle}</h3>
            <p className="text-xs text-slate-300">Restoring 3D WebGL viewport...</p>
          </div>
        </div>
      )}

      {/* POINTER LOCK NOTIFICATION BADGE */}
      {screenMode === 'playing' && !isPointerLocked && !missionComplete && !isMenuOpen && !isShopOpen && !isDailyOpen && (
        <div className="absolute top-16 inset-x-0 mx-auto w-fit z-10 pointer-events-none bg-[#070b16]/85 backdrop-blur-md border border-cyan-500/25 text-cyan-100 text-[11px] px-3.5 py-1 shinobi-bevel-sm shadow-lg">
          {t.pointerLockTip}
        </div>
      )}

      {/* BOTTOM-LEFT: TACTICAL CIRCULAR STREET MINIMAP & SATELLITE TRIGGERS */}
      {screenMode === 'playing' && (
        <div data-hud-interactive="true" className="absolute bottom-4 left-4 z-20 pointer-events-auto">
          <div className="relative w-36 h-36">
            <canvas
              ref={radarCanvasRef}
              width={280}
              height={280}
              className="w-36 h-36 rounded-full shadow-2xl"
            />

            {/* Orbiting compact circular action triggers along upper-right rim */}
            <button
              type="button"
              onClick={() => openShopModal('armors')}
              className="absolute -top-2 right-5 w-7 h-7 rounded-full bg-[#090d14]/92 border border-slate-300/70 hover:border-amber-400 text-amber-300 flex items-center justify-center shadow-lg transition-colors cursor-pointer"
              title={t.shop}
            >
              <Gem className="w-3.5 h-3.5" />
              <span data-pgf="shop" className="sr-only">{t.shop}</span>
            </button>

            <button
              type="button"
              onClick={() => openShopModal('bag')}
              className="absolute top-3 -right-2.5 w-7 h-7 rounded-full bg-[#090d14]/92 border border-slate-300/70 hover:border-cyan-400 text-cyan-300 flex items-center justify-center shadow-lg transition-colors cursor-pointer"
              title={`I · ${t.tabBag}`}
            >
              <Backpack className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                isMenuOpenRef.current = true;
                recomputePausedRef();
                setIsMenuOpen(true);
              }}
              className="absolute top-12 -right-5 w-7 h-7 rounded-full bg-[#090d14]/92 border border-slate-300/70 hover:border-red-500 text-white flex items-center justify-center shadow-lg transition-colors cursor-pointer"
              title="Esc"
            >
              <Menu className="w-3.5 h-3.5" />
              <span data-pgf="pause" className="sr-only">{t.menu}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                const next = !isMuted;
                setIsMuted(next);
                soundEngine.setMuted(next);
              }}
              className="absolute bottom-2 -right-3.5 w-7 h-7 rounded-full bg-[#090d14]/92 border border-slate-300/70 hover:border-emerald-400 text-slate-200 flex items-center justify-center shadow-lg transition-colors cursor-pointer"
              title={t.sound}
            >
              {isMuted ? (
                <VolumeX className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* BOTTOM-RIGHT: MOUNTED WARHORSE SPEEDOMETER + 5-SLOT WEAPON SELECTOR */}
      {screenMode === 'playing' && !missionComplete && (
        <div className="absolute bottom-4 right-4 z-20 flex flex-col items-end gap-2.5 pointer-events-none">
          {isMountedHud && (
            <div className="bg-[#070b16]/94 border border-amber-400/55 shinobi-bevel-sm px-3.5 py-2 shadow-xl flex flex-col items-end">
              <div className="flex items-baseline gap-2">
                <span className="text-[10px] font-mono uppercase tracking-widest text-amber-300 font-bold">
                  {t.horseMountedLabel}
                </span>
                <span className="font-mono font-bold text-xl text-white tabular-nums leading-none">
                  {speedKmh}
                </span>
                <span className="text-[10px] font-mono text-slate-400 uppercase">km/h</span>
              </div>
              <span className="text-[10px] text-slate-300 mt-1 whitespace-nowrap">
                {t.horseControlsHint}
              </span>
            </div>
          )}
          <div data-hud-interactive="true" className="pointer-events-auto">
            <WeaponWheelHud
              t={t}
              bag={bag}
              activeWeapon={activeWeapon}
              partialWeapons={partialWeapons}
              onSelectSlot={(slot) => selectWeaponSlotRef.current(slot)}
            />
          </div>
        </div>
      )}

      {/* TITLE START MENU OVER LIVE 3D CITY */}
      {screenMode === 'title' && !isMenuOpen && !isShopOpen && !isDailyOpen && !adModalState.open && !checkoutPack && (
        <TitleStartOverlay
          currentLang={currentLang}
          onSelectLang={handleSelectLang}
          selectedMode={gameMode}
          onSelectMode={(mode) => switchWorldModeRef.current(mode, false)}
          coins={coins}
          level={playerLevel}
          highScore={Math.max(highScore, ninjaScore)}
          hasProgress={missionsCompleted > 0 || highScore > 0 || ninjaScore > 0}
          canClaimDaily={canClaimDailyToday(dailyRewards)}
          streakDay={getEffectiveDailyRewards(dailyRewards).effective.streakDay}
          nextDailyCoins={getNextDailyEntry(dailyRewards).coins}
          adPending={adModalState.open}
          isMuted={isMuted}
          onToggleMute={() => {
            const next = !isMuted;
            setIsMuted(next);
            soundEngine.setMuted(next);
          }}
          musicMuted={musicMuted}
          onToggleMusicMuted={handleToggleMusicMuted}
          onStartPlay={handleStartFromTitle}
          onOpenDaily={openDailyModal}
          onQuickClaimDaily2x={() => handleClaimDailyReward(2)}
          onOpenShop={() => openShopModal('armors')}
          onOpenSettings={() => {
            isMenuOpenRef.current = true;
            recomputePausedRef();
            setIsMenuOpen(true);
          }}
          onOpenCharacterLab={
            onOpenCharacterLab ? () => onOpenCharacterLab(currentLang) : undefined
          }
          onOpenHeroLab={
            onOpenHeroLab ? () => onOpenHeroLab(currentLang) : undefined
          }
        />
      )}

      {/* CYBER-SHINOBI PAUSE & CUSTOMIZATION MENU */}
      <GameMenu
        isOpen={isMenuOpen}
        onClose={() => {
          isMenuOpenRef.current = false;
          recomputePausedRef();
          setIsMenuOpen(false);
        }}
        currentLang={currentLang}
        onSelectLang={handleSelectLang}
        currentGameMode={gameMode}
        onSelectGameMode={(mode) => switchWorldModeRef.current(mode, true)}
        currentSuit={currentSuit}
        unlockedSuits={unlockedSuits}
        currentOutfit={currentOutfit}
        onSelectOutfit={handleSelectOutfit}
        currentHeroVersion={heroVersion}
        onSelectHeroVersion={handleSelectHeroVersion}
        coins={coins}
        level={playerLevel}
        highScore={Math.max(highScore, ninjaScore)}
        dailyStreakDay={getEffectiveDailyRewards(dailyRewards).effective.streakDay}
        canClaimDaily={canClaimDailyToday(dailyRewards)}
        onOpenDaily={openDailyModal}
        onOpenShop={() => openShopModal('armors')}
        onSelectSuit={handleSelectSuit}
        currentTimeOfDay={currentTimeOfDay}
        onSelectTimeOfDay={handleSelectTimeOfDay}
        isMuted={isMuted}
        onToggleMute={() => {
          const next = !isMuted;
          setIsMuted(next);
          soundEngine.setMuted(next);
        }}
        musicVolume={musicVolume}
        onChangeMusicVolume={handleChangeMusicVolume}
        musicMuted={musicMuted}
        onToggleMusicMuted={handleToggleMusicMuted}
        musicTheme={musicTheme}
        onRestart={resetHeroPosition}
        onResetProgress={handleResetProgress}
        onExitPortal={handleExitPortal}
        invertX={invertX}
        onToggleInvertX={toggleInvertX}
        invertY={invertY}
        onToggleInvertY={toggleInvertY}
        cameraSensitivity={cameraSensitivity}
        onChangeSensitivity={handleSensitivityChange}
        cameraSmoothing={cameraSmoothing}
        onToggleSmoothing={toggleCameraSmoothing}
        graphicsQuality={graphicsQuality}
        onSelectQuality={setGraphicsQuality}
      />

      {/* 30-DAY DAILY LOGIN REWARDS MODAL */}
      <DailyRewardsModal
        isOpen={isDailyOpen && !adModalState.open}
        onClose={() => {
          isDailyOpenRef.current = false;
          recomputePausedRef();
          setIsDailyOpen(false);
        }}
        currentLang={currentLang}
        coins={coins}
        dailyRewards={dailyRewards}
        adPending={adModalState.open}
        onClaim={handleClaimDailyReward}
      />

      {/* SHINOBI SHOP MODAL */}
      <ShopModal
        isOpen={isShopOpen}
        onClose={() => {
          isShopOpenRef.current = false;
          recomputePausedRef();
          setIsShopOpen(false);
        }}
        currentLang={currentLang}
        coins={coins}
        level={playerLevel}
        unlockedSuits={unlockedSuits}
        activeSuit={currentSuit}
        skills={skills}
        shurikensCount={shurikensCount}
        maxShurikens={gearCaps.maxShurikens}
        smokeCount={smokeCount}
        maxSmoke={gearCaps.maxSmokeBombs}
        bag={bag}
        health={health}
        maxHealth={maxHealth}
        playerArmor={playerArmor}
        activeWeapon={activeWeapon}
        onBuyOrEquipSuit={handleBuyOrEquipSuit}
        onUpgradeSkill={handleUpgradeSkill}
        onBuyShurikens={handleBuyShurikens}
        onBuySmoke={handleBuySmoke}
        onUseBagItem={handleUseBagItem}
        onUnequipWeapon={handleUnequipWeapon}
        onSellBagItem={handleSellBagItem}
        onRequestTreasuryAd={() => openRewardedAd('treasury', REWARDED_AD_SHOP_COINS)}
        onOpenCheckout={(pack) => {
          checkoutPackOpenRef.current = true;
          recomputePausedRef();
          setCheckoutPack(pack);
        }}
        initialTab={shopInitialTab}
      />

      {/* 5-SECOND REWARDED AD PLAYER MODAL */}
      <RewardedAdModal
        isOpen={adModalState.open}
        currentLang={currentLang}
        secondsLeft={adModalState.secondsLeft}
        rewardLabel={adModalState.rewardLabel}
      />

      {/* USD COIN PACK CHECKOUT MODAL */}
      <CheckoutModal
        pack={checkoutPack}
        currentLang={currentLang}
        onClose={() => {
          checkoutPackOpenRef.current = false;
          recomputePausedRef();
          setCheckoutPack(null);
        }}
        onConfirm={handleConfirmCheckout}
      />

      {/* PRELOADER SPLASH SCREEN WITH PLAYGAMEFREESTUDIO BRANDING */}
      {showLoadingOverlay && (
        <GameLoadingScreen
          currentLang={currentLang}
          progress={loadingProgress}
          stage={loadingStage}
          isFadingOut={isLoadingFading}
        />
      )}
    </div>
  );
};
