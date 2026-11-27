/**
 * SpiderGame: Main 3D WebGL game loop, dynamic 3rd-person camera,
 * input bindings (LMB katana combo, F finisher/katana, RMB kunai/kaginawa),
 * shinobi rig, and luxury compact obsidian HUD.
 */

import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { NinjaCharacter as SpidermanCharacter, NinjaBiomechanicsContext, SuitType } from './NinjaModel';
import { CityGenerator, BuildingData } from './CityGenerator';
import { SpiderPhysics } from './SpiderPhysics';
import { EnemiesManager, LootType } from './EnemiesManager';
import { soundEngine, MusicTheme } from './SoundEngine';
import { GameMenu, TimeOfDay, GraphicsQuality } from './GameMenu';
import { Language, translations } from './localization';
import { ShopModal, RewardedAdModal, CheckoutModal } from '../components/ShopModal';
import { GameLoadingScreen } from '../components/GameLoadingScreen';
import { TitleStartOverlay } from '../components/TitleStartOverlay';
import { DailyRewardsModal } from '../components/DailyRewardsModal';
import { ShinobiCrest } from '../components/ShinobiCrest';
import {
  DAILY_REWARD_SCHEDULE,
  canClaimDailyToday,
  createDefaultDailyRewards,
  getLocalDateKey,
  getNextClaimDay,
  normalizeDailyRewards,
} from './dailyRewards';
import {
  ARSENAL_PRICES,
  BAG_ITEM_CONFIG,
  ENEMY_KILL_COINS,
  MISSION_BASE_COINS,
  REWARDED_AD_SHOP_COINS,
  WORLD_COIN_VALUE,
  applyXpProgress,
  createDefaultBag,
  getDamageMultiplier,
  getMaxGearStats,
  getMaxHealth,
  getSpeedMultiplier,
  loadGameState,
  resetGameProgress,
  saveGameState,
} from './saveSystem';
import type {
  BagItemKey,
  DailyRewardsSave,
  EnemyWeaponType,
  ShadowNinjaSaveState,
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
  Music,
  Eye,
  RotateCcw,
  Compass,
  Crosshair,
  Sparkles,
  Sliders,
  Menu,
  Target,
  Award,
  Activity,
  Coins,
  Gem,
  Tv,
  Trophy,
  Shield,
  Sword,
  Backpack,
  Heart,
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

export const SpiderGame: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [initialSave] = useState<ShadowNinjaSaveState>(() => loadGameState());

  // Internationalization & Customization states
  const [currentLang, setCurrentLang] = useState<Language>(() => initialSave.lang);
  const [currentSuit, setCurrentSuit] = useState<SuitType>(() => initialSave.activeSuit);
  const [unlockedSuits, setUnlockedSuits] = useState<SuitType[]>(() => initialSave.unlockedSuits);
  const [currentTimeOfDay, setCurrentTimeOfDay] = useState<TimeOfDay>(() => initialSave.timeOfDay);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>(() => initialSave.graphicsQuality);
  const [screenMode, setScreenMode] = useState<'loading' | 'title' | 'playing'>('loading');
  const [loadingProgress, setLoadingProgress] = useState<number>(8);
  const [loadingStage, setLoadingStage] = useState<string>(() => translations[initialSave.lang].loadingStageSdk);
  const [isLoadingFading, setIsLoadingFading] = useState<boolean>(false);
  const [showLoadingOverlay, setShowLoadingOverlay] = useState<boolean>(true);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Economy, Progression, Daily Rewards & Monetization states
  const [coins, setCoins] = useState<number>(() => initialSave.coins);
  const [totalCoinsEarned, setTotalCoinsEarned] = useState<number>(() => initialSave.totalCoinsEarned);
  const [highScore, setHighScore] = useState<number>(() => initialSave.highScore);
  const [playerLevel, setPlayerLevel] = useState<number>(() => initialSave.level);
  const [playerXp, setPlayerXp] = useState<number>(() => initialSave.xp);
  const [missionsCompleted, setMissionsCompleted] = useState<number>(() => initialSave.missionsCompleted);
  const [enemiesDefeatedCount, setEnemiesDefeatedCount] = useState<number>(() => initialSave.enemiesDefeated);
  const [skills, setSkills] = useState<SkillLevels>(() => initialSave.skills);
  const [dailyRewards, setDailyRewards] = useState<DailyRewardsSave>(() => initialSave.dailyRewards);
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

  // Camera Settings states (persisted via SafeSave v2)
  const [invertX, setInvertX] = useState<boolean>(() => initialSave.cameraSettings.invertX);
  const [invertY, setInvertY] = useState<boolean>(() => initialSave.cameraSettings.invertY);
  const [cameraSensitivity, setCameraSensitivity] = useState<number>(() => initialSave.cameraSettings.sensitivity);
  const [cameraSmoothing, setCameraSmoothing] = useState<boolean>(() => initialSave.cameraSettings.smoothing);

  // Derived Max Stats from Skills
  const maxHealth = getMaxHealth(skills);
  const gearCaps = getMaxGearStats(skills);

  // HUD & Inventory States
  const [health, setHealth] = useState(() => getMaxHealth(initialSave.skills));
  const [playerArmor, setPlayerArmor] = useState(0);
  const [activeWeapon, setActiveWeapon] = useState<{ type: EnemyWeaponType; charges: number; maxCharges: number } | null>(null);
  const [webFluid, setWebFluid] = useState(() => getMaxGearStats(initialSave.skills).maxWebFluid);
  const [combo, setCombo] = useState(0);
  const [comboRating, setComboRating] = useState('');
  const [speedKmh, setSpeedKmh] = useState(0);
  const [altitudeM, setAltitudeM] = useState(0);
  const [spiderSenseActive, setSpiderSenseActive] = useState(false);
  const [isCombatHud, setIsCombatHud] = useState(false);
  const [, setIsSwinging] = useState(false);
  const [, setIsWallRunning] = useState(false);
  const [banditsRemaining, setBanditsRemaining] = useState(0);
  const [isMuted, setIsMuted] = useState<boolean>(() => initialSave.isMuted);
  const [musicVolume, setMusicVolume] = useState<number>(() => initialSave.musicVolume);
  const [musicMuted, setMusicMuted] = useState<boolean>(() => initialSave.musicMuted);
  const [musicTheme, setMusicTheme] = useState<MusicTheme>('menu');
  const [showControlsDock, setShowControlsDock] = useState(true);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const [cameraMode, setCameraMode] = useState<'dynamic' | 'cinematic'>('dynamic');
  const [missionComplete, setMissionComplete] = useState(false);
  const [trickBadge, setTrickBadge] = useState<string | null>(null);
  const [nearestTargetM, setNearestTargetM] = useState<number | null>(null);
  const [stealthPromptVisible, setStealthPromptVisible] = useState(false);
  const trickTimeoutRef = useRef<number | null>(null);
  const radarCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Dynamic Night Missions & Gear States
  const [currentMission, setCurrentMission] = useState<CityMission | null>(null);
  const [missionDistance, setMissionDistance] = useState<number>(0);
  const [ninjaScore, setNinjaScore] = useState<number>(() => initialSave.score);
  const [shurikensCount, setShurikensCount] = useState<number>(() => initialSave.shurikens);
  const [smokeCount, setSmokeCount] = useState<number>(() => initialSave.smokeBombs);
  const [bag, setBag] = useState<ShinobiBagInventory>(() => initialSave.bag ?? createDefaultBag());
  const beaconGroupRef = useRef<THREE.Group | null>(null);
  const spawnMissionRef = useRef<() => void>(() => {});

  const triggerTrickBanner = (text: string) => {
    setTrickBadge(text);
    if (trickTimeoutRef.current) clearTimeout(trickTimeoutRef.current);
    trickTimeoutRef.current = window.setTimeout(() => {
      setTrickBadge(null);
    }, 1500);
  };

  // References for render loop & 3D scene elements
  const spidermanRef = useRef<SpidermanCharacter | null>(null);
  const physicsRef = useRef<SpiderPhysics | null>(null);
  const cityRef = useRef<CityGenerator | null>(null);
  const enemiesRef = useRef<EnemiesManager | null>(null);
  const webMeshRef = useRef<THREE.Mesh | null>(null);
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
    webSwing: false,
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
  const webFluidRef = useRef(gearCaps.maxWebFluid);
  const cameraModeRef = useRef<'dynamic' | 'cinematic'>('dynamic');
  const screenModeRef = useRef<'loading' | 'title' | 'playing'>('loading');
  const isMenuOpenRef = useRef(false);
  const isShopOpenRef = useRef(false);
  const isDailyOpenRef = useRef(false);
  const isPausedRef = useRef(true);
  const currentSuitRef = useRef<SuitType>(initialSave.activeSuit);
  const currentLangRef = useRef<Language>(currentLang);
  const graphicsQualityRef = useRef<GraphicsQuality>(graphicsQuality);
  const skillsRef = useRef<SkillLevels>(skills);
  const gearCapsRef = useRef(gearCaps);
  const maxHealthRef = useRef(maxHealth);
  const healthRef = useRef(health);
  const shurikensCountRef = useRef(shurikensCount);
  const smokeCountRef = useRef(smokeCount);
  const bagRef = useRef<ShinobiBagInventory>(bag);
  const playerArmorRef = useRef(0);
  const activeWeaponRef = useRef<{ type: EnemyWeaponType; charges: number; maxCharges: number } | null>(null);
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
  const webPullTargetRef = useRef<{ bandit: any; timer: number } | null>(null);
  const stealthTargetRef = useRef<any>(null);
  const stealthPromptVisibleRef = useRef<boolean>(false);
  const timeOffsetRef = useRef<number>(
    initialSave.timeOfDay === 'day' ? 450 : initialSave.timeOfDay === 'night' ? 2520 : 1440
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

  // Live SafeSave v2 Snapshot Ref
  const buildSaveSnapshot = useCallback((): ShadowNinjaSaveState => ({
    coins,
    totalCoinsEarned,
    score: ninjaScore,
    highScore: Math.max(highScore, ninjaScore),
    level: playerLevel,
    xp: playerXp,
    missionsCompleted,
    enemiesDefeated: enemiesDefeatedCount,
    unlockedSuits,
    activeSuit: currentSuit,
    skills,
    shurikens: shurikensCount,
    smokeBombs: smokeCount,
    bag,
    dailyRewards,
    lang: currentLang,
    isMuted,
    musicVolume,
    musicMuted,
    timeOfDay: currentTimeOfDay,
    graphicsQuality,
    cameraSettings: {
      invertX,
      invertY,
      sensitivity: cameraSensitivity,
      smoothing: cameraSmoothing,
    },
    savedAt: Date.now(),
  }), [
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
    skills,
    shurikensCount,
    smokeCount,
    bag,
    dailyRewards,
    currentLang,
    isMuted,
    musicVolume,
    musicMuted,
    currentTimeOfDay,
    graphicsQuality,
    invertX,
    invertY,
    cameraSensitivity,
    cameraSmoothing,
  ]);
  const saveSnapshotRef = useRef<ShadowNinjaSaveState>(initialSave);
  useEffect(() => {
    const snap = buildSaveSnapshot();
    saveSnapshotRef.current = snap;
  }, [buildSaveSnapshot]);

  // Debounced auto-save to SafeSave v2 + Portal Cloud
  useEffect(() => {
    const tId = window.setTimeout(() => {
      saveGameState(saveSnapshotRef.current);
    }, 650);
    return () => window.clearTimeout(tId);
  }, [
    coins,
    ninjaScore,
    highScore,
    playerLevel,
    playerXp,
    missionsCompleted,
    enemiesDefeatedCount,
    unlockedSuits,
    currentSuit,
    skills,
    shurikensCount,
    smokeCount,
    bag,
    dailyRewards,
    currentLang,
    isMuted,
    musicVolume,
    musicMuted,
    currentTimeOfDay,
    graphicsQuality,
    invertX,
    invertY,
    cameraSensitivity,
    cameraSmoothing,
  ]);

  // Register PGF SDK lifecycle hooks + Web Audio adaptive music initialization & visibility lifecycle
  useEffect(() => {
    soundEngine.setMuted(initialSave.isMuted);
    soundEngine.setMusicVolume(initialSave.musicVolume);
    soundEngine.setMusicMuted(initialSave.musicMuted);

    const unlockAudio = () => {
      soundEngine.unlockAndStartMusic();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });

    const onVisibility = () => {
      soundEngine.handleVisibilityChange(document.hidden);
    };
    document.addEventListener('visibilitychange', onVisibility);

    window.PGF?.registerAutoSave?.(() => saveSnapshotRef.current);
    window.PGF?.ready?.();

    const unsubLocale = window.PGF?.onLocaleChange?.((nextLang) => {
      setCurrentLang(nextLang);
      currentLangRef.current = nextLang;
    });

    const unsubSync = window.PGF?.onSync?.((incoming) => {
      if (typeof incoming.coins === 'number') setCoins(incoming.coins);
      if (typeof incoming.highScore === 'number') setHighScore(incoming.highScore);
      if (typeof incoming.level === 'number') {
        playerLevelRef.current = incoming.level;
        setPlayerLevel(incoming.level);
      }
      if (typeof incoming.xp === 'number') {
        playerXpRef.current = incoming.xp;
        setPlayerXp(incoming.xp);
      }
      if (Array.isArray(incoming.unlockedSuits)) setUnlockedSuits(incoming.unlockedSuits);
      if (incoming.activeSuit) {
        setCurrentSuit(incoming.activeSuit);
        spidermanRef.current?.setSuit(incoming.activeSuit);
      }
      if (incoming.skills) setSkills(incoming.skills);
      if (incoming.dailyRewards) setDailyRewards(normalizeDailyRewards(incoming.dailyRewards));
      if (typeof incoming.musicVolume === 'number') {
        const vol = Math.min(1, Math.max(0, incoming.musicVolume));
        setMusicVolume(vol);
        soundEngine.setMusicVolume(vol);
      }
      if (typeof incoming.musicMuted === 'boolean') {
        setMusicMuted(incoming.musicMuted);
        soundEngine.setMusicMuted(incoming.musicMuted);
      }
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
      soundEngine.stopMusic();
      unsubLocale?.();
      unsubSync?.();
      unsubPurchase?.();
    };
  }, [initialSave.isMuted, initialSave.musicVolume, initialSave.musicMuted]);

  // Adaptive Story Soundtrack Switcher (Menu -> Rooftop Parkour -> Syndicate Combat)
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
      missionComplete
    ) {
      setMusicTheme('menu');
      soundEngine.setMusicTheme('menu');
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
  }, [screenMode, isMenuOpen, isShopOpen, isDailyOpen, missionComplete, isCombatHud]);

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
    isPausedRef.current =
      screenMode !== 'playing' ||
      isMenuOpen ||
      isShopOpen ||
      isDailyOpen ||
      adModalState.open ||
      checkoutPack !== null ||
      missionComplete;
  }, [screenMode, isMenuOpen, isShopOpen, isDailyOpen, adModalState.open, checkoutPack, missionComplete]);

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
  const spiderSenseActiveRef = useRef<boolean>(false);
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
    localStorage.setItem('ninja_suit', suit);
    if (spidermanRef.current) {
      spidermanRef.current.setSuit(suit);
    }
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
    }
  }, []);

  const openShopModal = useCallback((tab: 'armors' | 'skills' | 'arsenal' | 'bag' | 'treasury' = 'armors') => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setShopInitialTab(tab);
    setIsMenuOpen(false);
    setIsShopOpen(true);
  }, []);

  const handleBuyOrEquipSuit = useCallback((suit: SuitType, price: number) => {
    if (unlockedSuits.includes(suit)) {
      setCurrentSuit(suit);
      spidermanRef.current?.setSuit(suit);
      soundEngine.playCoinPickup();
      saveGameState({ ...saveSnapshotRef.current, activeSuit: suit });
      return;
    }
    if (coins < price) return;
    const nextCoins = coins - price;
    const nextUnlocked = [...unlockedSuits, suit];
    setCoins(nextCoins);
    setUnlockedSuits(nextUnlocked);
    setCurrentSuit(suit);
    spidermanRef.current?.setSuit(suit);
    soundEngine.playPurchaseSuccess();
    saveGameState({
      ...saveSnapshotRef.current,
      coins: nextCoins,
      unlockedSuits: nextUnlocked,
      activeSuit: suit,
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
      setWebFluid(nextCaps.maxWebFluid);
      webFluidRef.current = nextCaps.maxWebFluid;
    }
    soundEngine.playPurchaseSuccess();
    saveGameState({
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
    saveGameState({
      ...saveSnapshotRef.current,
      coins: nextCoins,
      shurikens: nextCount,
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
    saveGameState({
      ...saveSnapshotRef.current,
      coins: nextCoins,
      smokeBombs: nextCount,
    });
  }, [coins, smokeCount, gearCaps.maxSmokeBombs]);

  const setSyncedActiveWeapon = useCallback(
    (next: { type: EnemyWeaponType; charges: number; maxCharges: number } | null) => {
      activeWeaponRef.current = next;
      setActiveWeapon(next);
      spidermanRef.current?.setActiveTrophyWeapon(next?.type ?? null);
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
    } else {
      setSyncedActiveWeapon({ ...cur, charges: nextCharges });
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

  const handleUnequipWeapon = useCallback(() => {
    const cur = activeWeaponRef.current;
    if (!cur) return;
    if (cur.charges >= cur.maxCharges) {
      const k = getWeaponBagKey(cur.type);
      const nextBag = { ...bagRef.current, [k]: bagRef.current[k] + 1 };
      bagRef.current = nextBag;
      setBag(nextBag);
      saveGameState({ ...saveSnapshotRef.current, bag: nextBag });
    }
    setSyncedActiveWeapon(null);
  }, [setSyncedActiveWeapon]);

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
        const maxCharges = BAG_ITEM_CONFIG[item].charges;
        const nextBag = { ...currentBag, [item]: currentBag[item] - 1 };

        const prev = activeWeaponRef.current;
        if (prev && prev.charges >= prev.maxCharges) {
          const prevKey = getWeaponBagKey(prev.type);
          nextBag[prevKey] = (nextBag[prevKey] || 0) + 1;
        }

        bagRef.current = nextBag;
        setBag(nextBag);
        setSyncedActiveWeapon({ type: weaponType, charges: maxCharges, maxCharges });
        soundEngine.playPurchaseSuccess();
        triggerTrickBanner(`⚔️ ${tr.weaponEquippedBanner}: ${getWeaponTitle(weaponType, tr)}`);
        saveGameState({ ...saveSnapshotRef.current, bag: nextBag });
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
        saveGameState({ ...saveSnapshotRef.current, bag: nextBag });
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
        saveGameState({ ...saveSnapshotRef.current, bag: nextBag });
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
        saveGameState({ ...saveSnapshotRef.current, shurikens: nextShurikens, bag: nextBag });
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
        saveGameState({ ...saveSnapshotRef.current, smokeBombs: nextSmoke, bag: nextBag });
      }
    },
    [setSyncedActiveWeapon]
  );
  const handleUseBagItemRef = useRef(handleUseBagItem);
  handleUseBagItemRef.current = handleUseBagItem;

  const handleQuickEquipWeapon = useCallback(() => {
    const tr = translations[currentLangRef.current];
    const order: ('rifles' | 'ninjatos' | 'knuckles' | 'bats')[] = ['rifles', 'ninjatos', 'knuckles', 'bats'];
    const currentBag = bagRef.current;
    const available = order.filter((k) => currentBag[k] > 0);

    if (available.length === 0) {
      if (activeWeaponRef.current) {
        handleUnequipWeapon();
      } else {
        triggerTrickBanner(tr.bagNoWeaponsHint);
      }
      return;
    }

    const curKey = activeWeaponRef.current ? getWeaponBagKey(activeWeaponRef.current.type) : null;
    const curIdx = curKey ? available.indexOf(curKey) : -1;
    const nextKey = curIdx >= 0 ? available[(curIdx + 1) % available.length] : available[0];
    handleUseBagItemRef.current(nextKey);
  }, [handleUnequipWeapon]);
  const handleQuickEquipWeaponRef = useRef(handleQuickEquipWeapon);
  handleQuickEquipWeaponRef.current = handleQuickEquipWeapon;

  const handleSellBagItem = useCallback((item: BagItemKey) => {
    const tr = translations[currentLangRef.current];
    const currentBag = bagRef.current;
    if ((currentBag[item] || 0) <= 0) return;

    const price = BAG_ITEM_CONFIG[item].sellPrice;

    const nextBag = { ...currentBag, [item]: currentBag[item] - 1 };
    const nextCoins = saveSnapshotRef.current.coins + price;
    const nextTotal = saveSnapshotRef.current.totalCoinsEarned + price;
    bagRef.current = nextBag;
    setBag(nextBag);
    setCoins(nextCoins);
    setTotalCoinsEarned(nextTotal);
    soundEngine.playCoinPickup();
    triggerTrickBanner(`${tr.bagSoldBanner}: +${price} ${tr.lootCoins}`);
    saveGameState({
      ...saveSnapshotRef.current,
      coins: nextCoins,
      totalCoinsEarned: nextTotal,
      bag: nextBag,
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
      saveGameState({
        ...saveSnapshotRef.current,
        coins: saveSnapshotRef.current.coins + bonusCoins,
        totalCoinsEarned: saveSnapshotRef.current.totalCoinsEarned + bonusCoins,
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
    saveGameState({
      ...saveSnapshotRef.current,
      coins: saveSnapshotRef.current.coins + pack.coins,
      totalCoinsEarned: saveSnapshotRef.current.totalCoinsEarned + pack.coins,
    });
  }, []);

  const openDailyModal = useCallback(() => {
    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    setIsMenuOpen(false);
    setIsDailyOpen(true);
  }, []);

  const handleStartFromTitle = useCallback(() => {
    const hasProg = missionsCompleted > 0 || highScore > 0 || ninjaScore > 0;
    soundEngine.unlockAndStartMusic();
    setScreenMode('playing');
    screenModeRef.current = 'playing';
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
      const isNewCycle = dailyRewards.streakDay >= 30;
      const targetDay = getNextClaimDay(dailyRewards);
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
          spidermanRef.current?.setSuit('ghost');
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
          spidermanRef.current?.setSuit('oni');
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
        claimedDays: isNewCycle
          ? [targetDay]
          : Array.from(new Set([...dailyRewards.claimedDays, targetDay])).sort((a, b) => a - b),
        cycleCount: isNewCycle ? dailyRewards.cycleCount + 1 : dailyRewards.cycleCount,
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

      saveGameState({
        ...saveSnapshotRef.current,
        coins: nextCoins,
        totalCoinsEarned: nextTotalCoins,
        unlockedSuits: nextUnlocked,
        activeSuit: nextActiveSuit,
        skills: nextSkills,
        shurikens: nextShurikens,
        smokeBombs: nextSmoke,
        dailyRewards: nextDaily,
      });
    };

    if (multiplier === 2) {
      const todayEntry = DAILY_REWARD_SCHEDULE[getNextClaimDay(dailyRewards) - 1] || DAILY_REWARD_SCHEDULE[0];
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
    const fresh = resetGameProgress();
    setCoins(fresh.coins);
    setTotalCoinsEarned(fresh.totalCoinsEarned);
    setNinjaScore(0);
    setHighScore(0);
    playerLevelRef.current = 1;
    playerXpRef.current = 0;
    setPlayerLevel(1);
    setPlayerXp(0);
    setMissionsCompleted(0);
    setEnemiesDefeatedCount(0);
    setUnlockedSuits(fresh.unlockedSuits);
    setCurrentSuit(fresh.activeSuit);
    spidermanRef.current?.setSuit(fresh.activeSuit);
    setSkills(fresh.skills);
    setShurikensCount(fresh.shurikens);
    setSmokeCount(fresh.smokeBombs);
    bagRef.current = fresh.bag;
    setBag(fresh.bag);
    setDailyRewards(createDefaultDailyRewards());
    setHealth(getMaxHealth(fresh.skills));
    playerArmorRef.current = 0;
    setPlayerArmor(0);
    setSyncedActiveWeapon(null);
    setWebFluid(getMaxGearStats(fresh.skills).maxWebFluid);
    webFluidRef.current = getMaxGearStats(fresh.skills).maxWebFluid;
  }, [setSyncedActiveWeapon]);

  const handleExitPortal = useCallback(() => {
    saveGameState(saveSnapshotRef.current);
    window.PGF?.exitToPortal?.();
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
        else if (next >= 5) setComboRating('🥋 SHINOBI STRIKE!');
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
          }, 2400);
        }
        return updated;
      });

      webFluidRef.current = caps.maxWebFluid;
      setWebFluid(caps.maxWebFluid);
    }
  }, [grantXp]);

  useEffect(() => {
    const timer = setInterval(() => {
      const maxFluid = gearCapsRef.current.maxWebFluid;
      setWebFluid((f) => {
        const next = Math.min(maxFluid, f + 1);
        webFluidRef.current = next;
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

    // Optional Hardware PBR Reflections (RoomEnvironment, skipped on software renderers)
    let pmremGen: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    try {
      const gl = renderer.getContext();
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      const gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
      const isSoftware = /SwiftShader|llvmpipe|Software/i.test(gpuStr);
      if (!isSoftware) {
        pmremGen = new THREE.PMREMGenerator(renderer);
        envRT = pmremGen.fromScene(new RoomEnvironment(), 0.04);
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

    // City
    reportLoading(48, langT.loadingStageCity);
    const city = new CityGenerator(renderer.capabilities.getMaxAnisotropy());
    cityRef.current = city;
    scene.add(city.cityGroup);

    // Shinobi Character & Physics
    reportLoading(76, langT.loadingStageHero);
    const spawnBuilding = pickSafeRoofBuilding(city.buildings);
    const startY = spawnBuilding ? spawnBuilding.roofY : 40;
    const startX = spawnBuilding ? spawnBuilding.center.x : 0;
    const startZ = spawnBuilding ? spawnBuilding.center.z : 0;

    const physics = new SpiderPhysics(new THREE.Vector3(startX, startY, startZ));
    physics.speedMultiplier = getSpeedMultiplier(skillsRef.current);
    physics.onVaultStart = () => {
      spawnLandingBurst(physics.position, 6, false);
      if (physics.isSprinting) {
        triggerTrickBanner(
          currentLangRef.current === 'ru' ? '⚡ ПАРКУР-ПЕРЕМАХ!' : '⚡ SHINOBI VAULT!'
        );
      }
    };
    let _bioLandingImpulsedThisFrame = false;
    physics.onLanding = (impactSpeed, type) => {
      spawnLandingBurst(physics.position, impactSpeed, type === 'heavy' || type === 'roll');
      spiderman.notifyLandingImpact(impactSpeed);
      _bioLandingImpulsedThisFrame = true;
    };
    physics.onSlideStart = (pos) => {
      spawnLandingBurst(pos, 8, false);
    };
    physicsRef.current = physics;

    const spiderman = new SpidermanCharacter();
    spidermanRef.current = spiderman;
    spiderman.setSuit(currentSuitRef.current);
    spiderman.mesh.position.set(startX, startY, startZ);
    spiderman.mesh.rotation.y = Math.PI;
    scene.add(spiderman.mesh);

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
    spawnDynamicMission();

    // 3D Braided Titanium-Steel Grapple Wire (High-tension shinobi cable)
    const webGeom = new THREE.CylinderGeometry(0.024, 0.024, 1, 6);
    const webMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      emissive: 0x0f172a,
      emissiveIntensity: 0.25,
      roughness: 0.28,
      metalness: 0.92,
    });
    const webMesh = new THREE.Mesh(webGeom, webMat);
    webMesh.visible = false;
    scene.add(webMesh);
    webMeshRef.current = webMesh;

    const webMesh2 = new THREE.Mesh(webGeom, webMat.clone());
    webMesh2.visible = false;
    scene.add(webMesh2);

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
        inputRef.current = { forward: 0, strafe: 0, jump: false, sprint: false, webSwing: false, crouch: false, isInCombat: false, isAttacking: false };
        if (document.pointerLockElement) {
          document.exitPointerLock?.();
        }
        if (isDailyOpenRef.current) {
          setIsDailyOpen(false);
          return;
        }
        if (isShopOpenRef.current) {
          setIsShopOpen(false);
          return;
        }
        if (screenModeRef.current !== 'playing') {
          if (isMenuOpenRef.current) setIsMenuOpen(false);
          return;
        }
        setIsMenuOpen((v) => {
          const next = !v;
          isMenuOpenRef.current = next;
          return next;
        });
        return;
      }
      if (e.code === 'KeyI' && screenModeRef.current === 'playing' && !isMenuOpenRef.current && !isDailyOpenRef.current) {
        e.preventDefault();
        if (isShopOpenRef.current) {
          setIsShopOpen(false);
        } else {
          openShopModal('bag');
        }
        return;
      }
      if (isPausedRef.current) return;
      if (e.code === 'Space') e.preventDefault();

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

          // 1. Marvel's Spider-Man Perfect Dodge window during enemy danger attack
          const imminentBandit = enemies.checkPerfectDodgeWindow(physics.position);
          if (imminentBandit) {
            enemies.triggerPerfectDodgeCounter(imminentBandit, physics.position);
            spiderman.triggerPerfectDodge('back');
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
            spiderman.triggerDodge(inputRef.current.strafe > 0 ? 'right' : inputRef.current.strafe < 0 ? 'left' : 'back');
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
        case 'KeyE': {
          inputRef.current.webSwing = true;
          if (physics.state !== 'SWINGING') {
            const lookDir = new THREE.Vector3(
              -Math.sin(camAngleRef.current.yaw),
              Math.tan(-camAngleRef.current.pitch + 0.1),
              -Math.cos(camAngleRef.current.yaw)
            ).normalize();
            const attached = physics.attachWeb(physics.position, lookDir, city);
            if (attached) {
              spiderman.triggerWebPellet();
            }
          }
          break;
        }
        case 'KeyF': {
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
              (b.health < 50 || b.state === 'WEB_WRAPPED' || b.flinchTimer > 0.15)
          );
          if (targetEnemy) {
            const aimAngle = Math.atan2(targetEnemy.position.x - physics.position.x, targetEnemy.position.z - physics.position.z);
            physics.facingAngle = aimAngle;
            spiderman.mesh.rotation.y = aimAngle;
            spiderman.triggerFinisher(1); // Blade Thrust & Sheath
            const { hitCount, defeatedCount } = enemies.performFinisher(physics.position, physics.facingAngle, 1);
            registerHit(hitCount, defeatedCount);
            hitStopTimerRef.current = 0.08;
            triggerCameraShake(0.35, 0.22);
            triggerSlowMo(0.35, 0.20);
            cinematicFinisherTimerRef.current = 1.0; // Trigger dramatic low camera
            triggerTrickBanner(currentLang === 'ru' ? '🗡️ ДОБИВАНИЕ КАТАНОЙ И ВЛОЖЕНИЕ В НОЖНЫ! +250' : '🗡️ SHINOBI EXECUTE & SHEATH! +250');
            combatTimerRef.current = 4.0;
          } else {
            katanaStanceRef.current = (katanaStanceRef.current + 1) % 3;
            lastKatanaTimeRef.current = Date.now();
            const stanceFwd = new THREE.Vector3(Math.sin(physics.facingAngle), 0, Math.cos(physics.facingAngle)).normalize();
            if (physics.state === 'GROUND') {
              physics.velocity.addScaledVector(stanceFwd, 3.8);
            }
            spiderman.triggerKatanaStance(katanaStanceRef.current);
            pendingStrikeImpactRef.current = {
              series: 0,
              strike: katanaStanceRef.current,
              forward: stanceFwd,
              forwardImpulse: 0.8,
              impactAtProgress: 0.48,
              weapon: activeWeaponRef.current?.type ?? null,
            };
            const stanceNamesRu = ['⚔️ КРУГОВОЙ ВЗМАХ КАТАНОЙ! (I)', '⚔️ РАССЕЧЕНИЕ В ПРЫЖКЕ! (II)', '🌪️ ВИХРЬ 360° БУРЯ КЛИНКА! (III)'];
            const stanceNamesEn = ['⚔️ HORIZONTAL CIRCULAR SLASH! (I)', '⚔️ LEAPING OVERHEAD CLEAVE! (II)', '🌪️ 360° CYCLONE BLADE WHIRLWIND! (III)'];
            triggerTrickBanner(currentLang === 'ru' ? stanceNamesRu[katanaStanceRef.current] : stanceNamesEn[katanaStanceRef.current]);
            combatTimerRef.current = 4.0;
          }
          break;
        }
        case 'KeyV': {
          // KATANA PARRY & DEFLECT WITH BLADE STANCE COUNTER
          const parried = enemies.triggerParry();
          katanaStanceRef.current = (katanaStanceRef.current + 1) % 3;
          lastKatanaTimeRef.current = Date.now();
          const counterFwd = new THREE.Vector3(Math.sin(physics.facingAngle), 0, Math.cos(physics.facingAngle)).normalize();
          if (physics.state === 'GROUND') {
            physics.velocity.addScaledVector(counterFwd, 4.0);
          }
          spiderman.triggerKatanaStance(katanaStanceRef.current);
          pendingStrikeImpactRef.current = {
            series: 0,
            strike: katanaStanceRef.current,
            forward: counterFwd,
            forwardImpulse: 0.8,
            impactAtProgress: 0.48,
            weapon: activeWeaponRef.current?.type ?? null,
          };
          if (parried) {
            hitStopTimerRef.current = 0.07;
            triggerCameraShake(0.24, 0.15);
          }
          triggerTrickBanner(
            parried
              ? (currentLang === 'ru' ? '⚔️ ПАРИРОВАНИЕ КАТАНОЙ!' : '⚔️ KATANA PARRY DEFLECT!')
              : (currentLang === 'ru' ? '⚔️ КОНТРУДАР КАТАНОЙ!' : '⚔️ KATANA COUNTER STANCE!')
          );
          combatTimerRef.current = 4.0;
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
            spiderman.mesh.rotation.y = aimAngle;

            const isAir = physics.state === 'AIR' || physics.isDiving;
            spiderman.triggerShurikenPose(isAir ? 0 : 1);

            const wristPos = new THREE.Vector3();
            spiderman.getRightWristPosition(wristPos);
            const shootDir = new THREE.Vector3(
              -Math.sin(camAngleRef.current.yaw),
              Math.tan(-camAngleRef.current.pitch + 0.05),
              -Math.cos(camAngleRef.current.yaw)
            ).normalize();
            enemies.shootShurikens(wristPos, shootDir);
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
            spiderman.triggerWebPellet();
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
          const isBusyWithCombat = combatTimerRef.current > 0 || spiderman.isAttacking();
          if (!isBusyWithCombat) {
            inputRef.current.crouch = true;
          }
          break;
        }
        case 'ControlLeft':
        case 'ControlRight': {
          const isBusyWithCombat = combatTimerRef.current > 0 || spiderman.isAttacking();
          if (!isBusyWithCombat) {
            inputRef.current.crouch = true;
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
        case 'KeyH':
          setShowControlsDock((v) => !v);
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
        case 'KeyC':
        case 'ControlLeft':
        case 'ControlRight':
          inputRef.current.crouch = false;
          break;
        case 'KeyE':
          inputRef.current.webSwing = false;
          physics.releaseWeb(false);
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
      spiderman.mesh.rotation.y = aimAngle;
      spiderman.triggerFinisher(1);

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

      // TROPHY RIFLE: Fire instant high-velocity tracer round toward crosshair/target!
      if (equipped?.type === 'rifle') {
        const camForward = new THREE.Vector3(
          -Math.sin(camAngleRef.current.yaw) * Math.cos(camAngleRef.current.pitch),
          -Math.sin(camAngleRef.current.pitch),
          -Math.cos(camAngleRef.current.yaw) * Math.cos(camAngleRef.current.pitch)
        ).normalize();

        physics.facingAngle = aimAngle;
        spiderman.mesh.rotation.y = aimAngle;
        spiderman.mesh.updateMatrixWorld(true);

        const muzzlePos = new THREE.Vector3();
        spiderman.getRifleMuzzlePosition(muzzlePos);

        const aimTarget = enemies.findTargetEnemy(physics.position, camForward, 58, 0.78);
        const shootDir = aimTarget
          ? aimTarget.position.clone().add(new THREE.Vector3(0, 1.05, 0)).sub(muzzlePos).normalize()
          : camForward;

        enemies.shootPlayerBullet(muzzlePos, shootDir, (defeated) => {
          registerHit(1, defeated);
        });
        spiderman.triggerRifleShot();
        triggerCameraShake(0.08, 0.06);
        combatTimerRef.current = 4.0;
        consumeActiveWeaponCharge();
        return;
      }

      // Automatic Magnetic Targeting: Soft-lock onto closest living bandit in forward arc within realistic step-in range
      const autoTarget = enemies.findNearestTarget(physics.position, aimAngle, 5.2);
      if (autoTarget) {
        physics.facingAngle = autoTarget.angle;
        spiderman.mesh.rotation.y = autoTarget.angle;
      } else {
        physics.facingAngle = aimAngle;
        spiderman.mesh.rotation.y = aimAngle;
      }

      const activeSeries = equipped?.type === 'knuckle' ? 1 : 0;

      // 5-STRIKE COMBO (Katana/Ninjato/Bat or Wushu Knuckles)
      const now = Date.now();
      if (now - lastComboTimeRef.current > 1550) {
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
      let stepImpulse = 4.2;

      if (autoTarget && autoTarget.distance > 1.6) {
        const gap = Math.min(autoTarget.distance - 1.45, 3.6);
        stepImpulse = Math.max(stepImpulse, Math.min(13.5, gap * 3.8));
      }

      if (currentStrike === 0) stepImpulse = Math.max(stepImpulse, 4.5);
      else if (currentStrike === 1) stepImpulse = Math.max(stepImpulse, 4.8);
      else if (currentStrike === 2) stepImpulse = Math.max(stepImpulse, 4.2);
      else if (currentStrike === 3) stepImpulse = Math.max(stepImpulse, 5.8);
      else if (currentStrike === 4) stepImpulse = Math.max(stepImpulse, 4.8);

      if (physics.state === 'GROUND') {
        physics.velocity.addScaledVector(forward, stepImpulse);
      }

      const strikeDur = currentStrike === 4 ? 0.56 : 0.48;
      spiderman.triggerComboSeriesStrike(currentSeries, currentStrike, strikeDur);

      pendingStrikeImpactRef.current = {
        series: currentSeries,
        strike: currentStrike,
        forward,
        forwardImpulse: stepImpulse * 0.2,
        impactAtProgress: currentStrike === 4 ? 0.46 : 0.50,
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
        const bannerText = seriesBanners[0]?.[4] || '🌪️ SHINOBI FINISHER!';
        triggerTrickBanner(bannerText);
      }

      combatTimerRef.current = 4.0;
    };

    // --- MOUSE CLICK: ATTACK 1 (LMB) & SMART CONTEXTUAL RMB ---
    const onMouseDown = (e: MouseEvent) => {
      if (isPausedRef.current) return;
      if (e.button === 0) {
        // LEFT CLICK: 5-HIT KATANA COMBO OR AERIAL WEB-SLAM
        if (document.pointerLockElement !== container) {
          container.requestPointerLock?.();
        }
        const isAir = physics.state === 'AIR' || physics.isDiving || physics.isAirJuggling;

        if (isAir) {
          const aimAngle = Math.atan2(
            -Math.sin(camAngleRef.current.yaw),
            -Math.cos(camAngleRef.current.yaw)
          );
          const autoTarget = enemies.findNearestTarget(physics.position, aimAngle, 8.5);
          if (autoTarget) {
            physics.facingAngle = autoTarget.angle;
            spiderman.mesh.rotation.y = autoTarget.angle;
          } else {
            physics.facingAngle = aimAngle;
            spiderman.mesh.rotation.y = aimAngle;
          }

          // MARVEL'S SPIDER-MAN AERIAL COMBAT & AIR JUGGLE SYSTEM
          const airStep = airComboStepRef.current % 3;
          spiderman.triggerAirJuggleStrike(airStep);
          physics.triggerAirJugglePhysics(airStep === 2 ? 0.12 : 0.38);

          const { hitCount, defeatedCount, isAirSlam } = enemies.performAirComboStrike(
            physics.position,
            physics.facingAngle,
            airStep
          );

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
        } else {
          // Ground Stealth Takedown first if sneaking up silently, else Katana Combo with 180ms buffer
          if (stealthTargetRef.current && !spiderman.isAttacking()) {
            executeStealthTakedown(stealthTargetRef.current);
            return;
          }
          if (spiderman.comboTimer > 0 && !spiderman.isInComboTransitionWindow()) {
            // Buffer input during windup/strike to seamlessly chain at the 180ms end-of-arc window
            attackBufferUntilRef.current = performance.now() + 550;
            return;
          }
          attackBufferUntilRef.current = 0;
          executeGroundKatanaStrike();
        }
      } else if (e.button === 2) {
        // RIGHT CLICK: SMART CONTEXTUAL KUNAI GRAPPLE-STRIKE / KAGINAWA ZIP / WIRE-ZIP
        e.preventDefault();
        if (document.pointerLockElement !== container) {
          container.requestPointerLock?.();
        }

        const lookDir = new THREE.Vector3(
          -Math.sin(camAngleRef.current.yaw),
          Math.tan(-camAngleRef.current.pitch + 0.05),
          -Math.cos(camAngleRef.current.yaw)
        ).normalize();

        // 1. COMBAT PRIORITY: Kunai Grapple-Strike against targeted or nearest facing enemy
        const targetEnemy = enemies.findTargetEnemy(physics.position, lookDir, 45, 0.55);
        if (targetEnemy) {
          const aimAngle = Math.atan2(
            targetEnemy.position.x - physics.position.x,
            targetEnemy.position.z - physics.position.z
          );
          physics.facingAngle = aimAngle;
          spiderman.mesh.rotation.y = aimAngle;
          triggerTrickBanner(currentLangRef.current === 'ru' ? '🗡️ БРОСОК КУНАЯ!' : '🗡️ KUNAI STRIKE!');
          physics.startWebStrike(targetEnemy.position.clone().add(new THREE.Vector3(0, 0.9, 0)), () => {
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
          spiderman.mesh.rotation.y = aimAngle;
          physics.startZipToTarget(zipTarget, () => {
            const { hitCount, defeatedCount } = enemies.hitBanditAtPosition(zipTarget.point, 2.6, 30);
            registerHit(hitCount, defeatedCount);
          });
          spiderman.triggerWebPellet();
          triggerTrickBanner(currentLangRef.current === 'ru' ? '⚓ ЗАЦЕП КАГИНАВОЙ!' : '⚓ KAGINAWA ZIP!');
          return;
        }

        // 3. MID-AIR WIRE-ZIP (When in mid-air with no target nearby)
        if (physics.state === 'AIR' || physics.state === 'SWINGING') {
          physics.releaseWeb(false);
          const zipDir = new THREE.Vector3(
            -Math.sin(camAngleRef.current.yaw),
            0.16,
            -Math.cos(camAngleRef.current.yaw)
          ).normalize();
          physics.velocity.copy(zipDir).multiplyScalar(32);
          physics.isAirTricking = true;
          spiderman.triggerWebPellet();
          soundEngine.playWebShoot();
          soundEngine.playJump();
          triggerTrickBanner(currentLangRef.current === 'ru' ? '⚡ РЫВОК НА ТРОСЕ!' : '⚡ WIRE-ZIP!');
          return;
        }

        // 4. GROUND FALLBACK: Web Cocoon blast / net
        if (webFluidRef.current >= 1) {
          webFluidRef.current = Math.max(0, webFluidRef.current - 1);
          setWebFluid(webFluidRef.current);
          const aimAngle = Math.atan2(
            -Math.sin(camAngleRef.current.yaw),
            -Math.cos(camAngleRef.current.yaw)
          );
          physics.facingAngle = aimAngle;
          spiderman.mesh.rotation.y = aimAngle;
          spiderman.triggerWebCocoonBlast();
          const wristPos = new THREE.Vector3();
          spiderman.getRightWristPosition(wristPos);
          const blastDir = new THREE.Vector3(
            -Math.sin(camAngleRef.current.yaw),
            Math.tan(-camAngleRef.current.pitch),
            -Math.cos(camAngleRef.current.yaw)
          ).normalize();
          const { trappedCount } = enemies.shootWebCocoonNet(wristPos, blastDir);
          registerHit(trappedCount, 0);
        }
      }

      mouseDragRef.current.isDragging = true;
      mouseDragRef.current.lastX = e.clientX;
      mouseDragRef.current.lastY = e.clientY;
    };

    const onMouseUp = () => {
      mouseDragRef.current.isDragging = false;
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault(); // Prevent native right-click menu
    };

    const onPointerLockChange = () => {
      const isLocked = document.pointerLockElement === container;
      setIsPointerLocked(isLocked);
      if (!isLocked) {
        inputRef.current = { forward: 0, strafe: 0, jump: false, sprint: false, webSwing: false, crouch: false, isInCombat: false, isAttacking: false };
      }
    };

    const onBlur = () => {
      inputRef.current = { forward: 0, strafe: 0, jump: false, sprint: false, webSwing: false, crouch: false, isInCombat: false, isAttacking: false };
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('mouseup', onMouseUp);
    window.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('pointerlockchange', onPointerLockChange);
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
    const webMid = new THREE.Vector3();
    const webDir = new THREE.Vector3();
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

      // Hit-stop micro-pause freeze frame for impactful strikes
      if (hitStopTimerRef.current > 0) {
        hitStopTimerRef.current -= rawDt;
        dt = 0.001;
      } else if (slowMoTimerRef.current > 0) {
        slowMoTimerRef.current -= rawDt;
        dt = rawDt * slowMoScaleRef.current;
      }

      // --- DYNAMIC 60-MINUTE DAY-NIGHT & WEATHER CYCLE (3600 SECONDS) ---
      const cycleSeconds = 3600;
      const totalTime = clock.getElapsedTime() + timeOffsetRef.current;
      const dayProgress = (((totalTime % cycleSeconds) + cycleSeconds) % cycleSeconds) / cycleSeconds;

      let sunInt = 1.8;
      let ambInt = 0.65;
      let isRaining = false;

      if (dayProgress < 0.25) {
        const t = dayProgress / 0.25;
        skyCol.lerpColors(C_DAWN_SKY, C_NOON_SKY, t);
        fogCol.lerpColors(C_DAWN_FOG, C_NOON_FOG, t);
        sunCol.lerpColors(C_WARM_SUN, C_WHITE, t);
        ambCol.lerpColors(C_WARM_AMB, C_WARM_SUN, t);
        rimCol.lerpColors(C_ROSE_RIM, C_NOON_FOG, t);
        sunInt = THREE.MathUtils.lerp(1.7, 2.2, t);
        ambInt = THREE.MathUtils.lerp(0.6, 0.7, t);
      } else if (dayProgress < 0.50) {
        const t = (dayProgress - 0.25) / 0.25;
        skyCol.lerpColors(C_NOON_SKY, C_SUNSET_SKY, t);
        fogCol.lerpColors(C_NOON_FOG, C_SUNSET_SKY, t);
        sunCol.lerpColors(C_WHITE, C_WARM_SUN, t);
        ambCol.lerpColors(C_WARM_SUN, C_WARM_AMB, t);
        rimCol.lerpColors(C_NOON_FOG, C_ROSE_RIM, t);
        sunInt = THREE.MathUtils.lerp(2.2, 1.8, t);
        ambInt = THREE.MathUtils.lerp(0.7, 0.6, t);
      } else if (dayProgress < 0.75) {
        const t = (dayProgress - 0.50) / 0.25;
        skyCol.lerpColors(C_SUNSET_SKY, C_NIGHT_SKY, t);
        fogCol.lerpColors(C_SUNSET_SKY, C_NIGHT_FOG, t);
        sunCol.lerpColors(C_WARM_SUN, C_MOON_SUN, t);
        ambCol.lerpColors(C_WARM_AMB, C_NIGHT_AMB, t);
        rimCol.lerpColors(C_ROSE_RIM, C_NOON_SKY, t);
        sunInt = THREE.MathUtils.lerp(1.8, 1.25, t);
        ambInt = THREE.MathUtils.lerp(0.6, 0.85, t);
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
      }

      if (scene.background instanceof THREE.Color) {
        scene.background.copy(skyCol);
      } else {
        scene.background = skyCol;
      }
      if (scene.fog) {
        scene.fog.color.copy(fogCol);
        // Soften fog density at night so rooftops and city silhouettes are clearly legible
        if ('density' in scene.fog) {
          const isNightTime = dayProgress >= 0.52 && dayProgress <= 0.95;
          const targetDensity = (isNightTime ? 0.0022 : 0.0035) * fogMultiplierRef.current;
          scene.fog.density = THREE.MathUtils.lerp(scene.fog.density, targetDensity, dt * 2.5);
        }
      }
      if (sunLight) {
        sunLight.color.copy(sunCol);
        sunLight.intensity = sunInt;
        const sunAngle = dayProgress * Math.PI * 2;
        sunLight.position.set(Math.cos(sunAngle) * 200, Math.sin(sunAngle) * 180 + 30, Math.sin(sunAngle * 0.5) * 80);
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
        const isNightHour = dayProgress >= 0.50 && dayProgress <= 0.96;
        const lanternTarget = isNightHour ? 1.85 : 0.35;
        rooftopLantern.intensity = THREE.MathUtils.lerp(rooftopLantern.intensity, lanternTarget, dt * 3.5);
      }

      // Update Rain Streaks (respects Graphics Preset)
      const showRain = isRaining && allowWeatherRef.current;
      rainLines.visible = showRain;
      if (showRain) {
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

      // Cancel un-released strike if player dodges or leaves ground
      if (pendingStrikeImpactRef.current && (physics.isDodging || physics.state !== 'GROUND')) {
        pendingStrikeImpactRef.current = null;
        attackBufferUntilRef.current = 0;
      }

      // Execute pending strike impact at exact simulation-synced 180° elbow release frame
      if (pendingStrikeImpactRef.current && spiderman.getComboProgress() >= pendingStrikeImpactRef.current.impactAtProgress) {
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

        if (imp.weapon && (hitCount > 0 || blockedCount > 0)) {
          consumeActiveWeaponCharge();
        }

        if (hitCount > 0) {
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
        registerHit(hitCount, defeatedCount);
      }

      // Execute buffered combo strike seamlessly inside the 180ms end-of-arc window
      if (attackBufferUntilRef.current > 0) {
        if (performance.now() > attackBufferUntilRef.current || physics.state !== 'GROUND' || physics.isDodging) {
          attackBufferUntilRef.current = 0;
        } else if (spiderman.isInComboTransitionWindow() && !pendingStrikeImpactRef.current) {
          attackBufferUntilRef.current = 0;
          executeGroundKatanaStrike();
        }
      }

      const nearestActiveEnemy = enemies.bandits.find(
        (b) => b.state !== 'KNOCKED_OUT' && b.state !== 'DISSOLVING' && b.position.distanceTo(physics.position) < 18
      );
      const isAttacking = spiderman.isAttacking();
      // When no active enemies remain nearby and player is not attacking, smoothly ease into upright idle within 0.3s
      if (!nearestActiveEnemy && !isAttacking && combatTimerRef.current > 0.3) {
        combatTimerRef.current = Math.min(combatTimerRef.current, 0.3);
      }
      const isInCombat = !!nearestActiveEnemy || combatTimerRef.current > 0;

      if (!isPausedRef.current) {
        inputRef.current.isInCombat = isInCombat;
        inputRef.current.isAttacking = isAttacking;
        physics.update(dt, inputRef.current, camAngleRef.current.yaw, city);
        if (!_bioLandingImpulsedThisFrame && _bioPrevState !== 'GROUND' && physics.state === 'GROUND' && _bioPrevVelY < -2.2) {
          spiderman.notifyLandingImpact(Math.abs(_bioPrevVelY));
        }
        _bioLandingImpulsedThisFrame = false;
        city.update(dt);
        const pickedWorldCoins = city.updateCoins(dt, physics.position);
        if (pickedWorldCoins > 0) {
          collectWorldCoinsRef.current(pickedWorldCoins);
        }
      }

      // Dynamic stunt banners (100% Shinobi branding)
      if (physics.isPointLaunching && trickBadgeRef.current !== '⚡ KAGINAWA BOOST +100') {
        triggerTrickBanner('⚡ KAGINAWA BOOST +100');
      } else if (physics.isDiving) {
        const diveText = currentLangRef.current === 'ru' ? '🦅 ПИКЕ СОКОЛА' : '🦅 HAYABUSA DIVE';
        if (trickBadgeRef.current !== diveText) triggerTrickBanner(diveText);
      } else if (physics.isAirTricking && trickBadgeRef.current !== '🌪️ SHADOW FLIP +50') {
        triggerTrickBanner('🌪️ SHADOW FLIP +50');
      }

      spiderman.mesh.position.copy(physics.position);

      // Smooth shortest-path angular rotation (locked crisply on enemy during strikes)
      let diff = physics.facingAngle - spiderman.mesh.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      spiderman.mesh.rotation.y += diff * Math.min(1, dt * (isAttacking ? 34 : 18));

      // Dynamic body pitch (athletic lean into wall run, swan dive, or acrobatic tumble)
      let targetPitch = 0;
      if (physics.state === 'WALL_RUN') {
        targetPitch = 0.35; // Athletic forward lean against the wall facade
      } else if (physics.state === 'WALL_STICK') {
        targetPitch = 0.15; // 4-point spider cling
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
      spiderman.mesh.rotation.x = THREE.MathUtils.damp(
        spiderman.mesh.rotation.x,
        targetPitch,
        18,
        dt
      );

      // Damp body roll: reset smoothly to 0 on jump / ground, bank into turns only during swinging
      const targetRoll = physics.state === 'SWINGING' ? physics.bankAngle : 0;
      spiderman.mesh.rotation.z = THREE.MathUtils.damp(
        spiderman.mesh.rotation.z,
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
        const cosF = Math.cos(spiderman.mesh.rotation.y);
        const sinF = Math.sin(spiderman.mesh.rotation.y);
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

      if (nearestActiveEnemy && nearestActiveEnemy.position.distanceTo(physics.position) < 14) {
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

      _bioCtx.facingAngle = spiderman.mesh.rotation.y;
      _bioCtx.grappleAnchorWorld = physics.state === 'SWINGING' && physics.activeAnchor ? physics.activeAnchor.point : null;
      _bioCtx.verticalVelocity = physics.velocity.y;
      _bioCtx.yawVelocity = yawVel;

      spiderman.update(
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
        _bioCtx
      );

      // Animate 3D Mission Laser Beacon
      if (beaconGroupRef.current) {
        beamMesh.rotation.y += dt * 0.75;
        groundPulseRing.rotation.z += dt * 1.1;
        beamMat.opacity = 0.35 + Math.sin(clock.getElapsedTime() * 3.5) * 0.15;
      }
      if (currentMission) {
        setMissionDistance(Math.round(physics.position.distanceTo(currentMission.targetPos)));
      }

      // VOLUMETRIC BRAIDED STEEL WIRE & SHINOBI KAGINAWA / KUNAI ANCHORS
      const wristLeft = _wristLeft;
      const wristRight = _wristRight;

      if (webPullTargetRef.current && webMesh && webMesh2) {
        webPullTargetRef.current.timer -= dt;
        if (webPullTargetRef.current.timer > 0 && webPullTargetRef.current.bandit.state !== 'KNOCKED_OUT') {
          webMesh.visible = true;
          webMesh2.visible = true;
          spiderman.getLeftWristPosition(wristLeft);
          spiderman.getRightWristPosition(wristRight);
          _tmpVec.copy(webPullTargetRef.current.bandit.position);
          _tmpVec.y += 1.1;
          const targetPt = _tmpVec;

          webMid.copy(wristLeft).add(targetPt).multiplyScalar(0.5);
          webDir.copy(targetPt).sub(wristLeft);
          const distL = webDir.length();
          webMesh.position.copy(webMid);
          webMesh.scale.set(1, distL, 1);
          webMesh.quaternion.setFromUnitVectors(upAxis, webDir.normalize());

          webMid.copy(wristRight).add(targetPt).multiplyScalar(0.5);
          webDir.copy(targetPt).sub(wristRight);
          const distR = webDir.length();
          webMesh2.position.copy(webMid);
          webMesh2.scale.set(1, distR, 1);
          webMesh2.quaternion.setFromUnitVectors(upAxis, webDir.normalize());

          grappleClaw.visible = false;
          kunaiAnchor.position.copy(targetPt);
          kunaiAnchor.quaternion.setFromUnitVectors(upAxis, webDir);
          kunaiAnchor.visible = true;
        } else {
          webPullTargetRef.current = null;
          grappleClaw.visible = false;
          kunaiAnchor.visible = false;
        }
      } else if (((physics.state === 'ZIP_TO_WALL' && physics.zipTarget) || (physics.state === 'WEB_STRIKE' && physics.webStrikeTarget)) && webMesh && webMesh2) {
        // TWIN-WIRE KAGINAWA ZIP / KUNAI STRIKE
        webMesh.visible = true;
        webMesh2.visible = true;

        spiderman.getLeftWristPosition(wristLeft);
        spiderman.getRightWristPosition(wristRight);
        const isKunaiStrike = physics.state === 'WEB_STRIKE';
        const targetPt = isKunaiStrike ? physics.webStrikeTarget! : physics.zipTarget!.point;

        webMid.copy(wristLeft).add(targetPt).multiplyScalar(0.5);
        webDir.copy(targetPt).sub(wristLeft);
        const distL = webDir.length();
        webMesh.position.copy(webMid);
        webMesh.scale.set(1, distL, 1);
        webMesh.quaternion.setFromUnitVectors(upAxis, webDir.normalize());

        webMid.copy(wristRight).add(targetPt).multiplyScalar(0.5);
        webDir.copy(targetPt).sub(wristRight);
        const distR = webDir.length();
        webMesh2.position.copy(webMid);
        webMesh2.scale.set(1, distR, 1);
        webMesh2.quaternion.setFromUnitVectors(upAxis, webDir.normalize());

        if (isKunaiStrike) {
          grappleClaw.visible = false;
          kunaiAnchor.position.copy(targetPt);
          kunaiAnchor.quaternion.setFromUnitVectors(upAxis, webDir);
          kunaiAnchor.visible = true;
        } else {
          kunaiAnchor.visible = false;
          grappleClaw.position.copy(targetPt);
          grappleClaw.quaternion.setFromUnitVectors(upAxis, webDir);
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
      } else if (physics.state === 'SWINGING' && physics.activeAnchor && webMesh) {
        webMesh.visible = true;
        if (webMesh2) webMesh2.visible = false;

        if (physics.activeAnchorSide === 'left') {
          spiderman.getLeftWristPosition(wristTemp);
        } else {
          spiderman.getRightWristPosition(wristTemp);
        }
        const anchor = physics.activeAnchor.point;
        webMid.copy(wristTemp).add(anchor).multiplyScalar(0.5);
        webDir.copy(anchor).sub(wristTemp);
        const dist = webDir.length();
        webMesh.position.copy(webMid);
        webMesh.scale.set(1, dist, 1);
        webMesh.quaternion.setFromUnitVectors(upAxis, webDir.normalize());

        kunaiAnchor.visible = false;
        grappleClaw.position.copy(anchor);
        grappleClaw.quaternion.setFromUnitVectors(upAxis, webDir);
        grappleClaw.visible = true;

        reticleGroup.visible = true;
        reticleGroup.position.copy(anchor);
        reticleGroup.quaternion.copy(camera.quaternion);
        reticleRing.scale.setScalar(1 + Math.sin(clock.getElapsedTime() * 12) * 0.15);
        (reticleRing.material as THREE.MeshBasicMaterial).color.setHex(0xf59e0b);
      } else if (webMesh) {
        webMesh.visible = false;
        if (webMesh2) webMesh2.visible = false;
        grappleClaw.visible = false;
        kunaiAnchor.visible = false;

        _lookDir.set(
          -Math.sin(camAngleRef.current.yaw),
          Math.tan(-camAngleRef.current.pitch + 0.05),
          -Math.cos(camAngleRef.current.yaw)
        ).normalize();

        const prospectiveEnemy = enemies.findTargetEnemy(physics.position, _lookDir, 45, 0.55);
        const prospectiveZip = city.findZipTarget(physics.position, _lookDir, 85);
        const prospectiveSwing = city.findBestWebAnchor(physics.position, _lookDir, 160);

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
        physics.state !== 'WEB_STRIKE';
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
            spiderSenseActiveRef.current = dangerAlert;
            setSpiderSenseActive(dangerAlert);
            spiderman.setSpiderSense(dangerAlert);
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
      const slowMoZoom = slowMoTimerRef.current > 0 ? -6.5 : 0; // Cinematic impact punch-in
      const targetFov = 62 + Math.min(totalSpeed * 0.55, 24) + diveFov + launchFov + slowMoZoom;
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 9, rawDt);
      camera.updateProjectionMatrix();

      const combatActiveNow = isInCombat || isAttacking;
      if (combatActiveNow !== lastCombatHudRef.current) {
        lastCombatHudRef.current = combatActiveNow;
        setIsCombatHud(combatActiveNow);
      }

      setSpeedKmh(Math.round(totalSpeed * 3.6));
      setAltitudeM(Math.round(physics.position.y));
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

      // --- DYNAMIC ROTATING RADAR RENDERING (CAMERA-RELATIVE COORDS & LIVE DISTANCE) ---
      if (radarCanvasRef.current) {
        const cvs = radarCanvasRef.current;
        const ctx = cvs.getContext('2d');
        if (ctx) {
          const w = cvs.width;
          const h = cvs.height;
          const cx = w / 2;
          const cy = h / 2;
          const R = cx - 6;
          const maxRadarRange = 140; // 140 meters detection sphere

          ctx.clearRect(0, 0, w, h);

          // Circular clip
          ctx.save();
          ctx.beginPath();
          ctx.arc(cx, cy, R, 0, Math.PI * 2);
          ctx.clip();

          // Dark radar grid background
          const bgGrad = ctx.createRadialGradient(cx, cy, 6, cx, cy, R);
          bgGrad.addColorStop(0, '#091528');
          bgGrad.addColorStop(0.85, '#030712');
          bgGrad.addColorStop(1, '#020617');
          ctx.fillStyle = bgGrad;
          ctx.fillRect(0, 0, w, h);

          // Range rings (35m, 70m, 105m, 140m)
          ctx.lineWidth = 1;
          for (const distM of [35, 70, 105, 140]) {
            const ringR = (distM / maxRadarRange) * (R - 2);
            ctx.beginPath();
            ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
            ctx.strokeStyle = distM === 140 ? 'rgba(56, 189, 248, 0.45)' : 'rgba(56, 189, 248, 0.16)';
            ctx.setLineDash(distM === 140 ? [] : [2, 4]);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          // Crosshairs
          ctx.beginPath();
          ctx.moveTo(cx, cy - R);
          ctx.lineTo(cx, cy + R);
          ctx.moveTo(cx - R, cy);
          ctx.lineTo(cx + R, cy);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
          ctx.stroke();

          // Forward Camera Vision Cone (translucent sector pointing forward/UP)
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.arc(cx, cy, R, -Math.PI / 2 - 0.42, -Math.PI / 2 + 0.42);
          ctx.closePath();
          ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
          ctx.fill();

          // Rotating radar sweep line
          const sweepAngle = ((clock.getElapsedTime() * 2.8) % (Math.PI * 2)) - Math.PI / 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(sweepAngle) * R, cy + Math.sin(sweepAngle) * R);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.40)';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          // Camera yaw for orientation transform
          const camYaw = camAngleRef.current.yaw;
          const px = physics.position.x;
          const pz = physics.position.z;
          const py = physics.position.y;

          let nearestDist = Infinity;

          // Render live bandit blips
          for (const b of enemies.bandits) {
            if (b.state === 'KNOCKED_OUT' || b.state === 'DISSOLVING') continue;

            const dx = b.position.x - px;
            const dz = b.position.z - pz;
            const dist = Math.hypot(dx, dz);
            const dy = b.position.y - py;

            if (dist < nearestDist) nearestDist = dist;

            // Transform into camera view space:
            // Camera forward in world: (-sin(camYaw), -cos(camYaw))
            // Camera right in world: (cos(camYaw), -sin(camYaw))
            const relX = dx * Math.cos(camYaw) - dz * Math.sin(camYaw);
            const relForward = -dx * Math.sin(camYaw) - dz * Math.cos(camYaw);

            // Scale to radar canvas coordinates
            const maxClamp = R - 8;
            const scale = (R - 10) / maxRadarRange;
            let bx = cx + relX * scale;
            let by = cy - relForward * scale;

            const isClamped = dist > maxRadarRange;
            if (isClamped) {
              const ang = Math.atan2(-relForward, relX);
              bx = cx + Math.cos(ang) * maxClamp;
              by = cy + Math.sin(ang) * maxClamp;
            }

            const isWebbed = b.state === 'WEB_WRAPPED';
            const isAlert = b.state === 'CHASE' || b.state === 'ATTACK_PREP' || b.state === 'ATTACK';

            // Draw Blip
            if (isWebbed) {
              ctx.fillStyle = '#38bdf8';
              ctx.beginPath();
              ctx.arc(bx, by, 3.5, 0, Math.PI * 2);
              ctx.fill();
            } else if (isAlert) {
              const pulse = Math.sin(clock.getElapsedTime() * 12) * 1.5;
              ctx.fillStyle = '#ef4444';
              ctx.beginPath();
              ctx.arc(bx, by, 4.5 + pulse, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#fca5a5';
              ctx.lineWidth = 1.2;
              ctx.stroke();
            } else {
              ctx.fillStyle = '#ef4444';
              ctx.beginPath();
              ctx.arc(bx, by, 3.8, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#991b1b';
              ctx.lineWidth = 1;
              ctx.stroke();
            }

            // Elevation Indicator (▲ on roof, ▼ on street)
            if (dy > 4.5) {
              ctx.fillStyle = '#fca5a5';
              ctx.beginPath();
              ctx.moveTo(bx, by - 6.5);
              ctx.lineTo(bx - 3.5, by - 3);
              ctx.lineTo(bx + 3.5, by - 3);
              ctx.closePath();
              ctx.fill();
            } else if (dy < -4.5) {
              ctx.fillStyle = '#fca5a5';
              ctx.beginPath();
              ctx.moveTo(bx, by + 6.5);
              ctx.lineTo(bx - 3.5, by + 3);
              ctx.lineTo(bx + 3.5, by + 3);
              ctx.closePath();
              ctx.fill();
            }
          }

          // Center Spider-Man Chevron (Pointing UP towards camera look direction)
          ctx.fillStyle = '#38bdf8';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(cx, cy - 7);
          ctx.lineTo(cx - 5.5, cy + 5);
          ctx.lineTo(cx, cy + 2);
          ctx.lineTo(cx + 5.5, cy + 5);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.restore();

          // Outer glowing radar bezel ring
          ctx.beginPath();
          ctx.arc(cx, cy, R, 0, Math.PI * 2);
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
          ctx.lineWidth = 2.5;
          ctx.stroke();

          // Update nearest target distance readout
          if (nearestDist !== Infinity) {
            setNearestTargetM(Math.round(nearestDist));
          } else {
            setNearestTargetM(null);
          }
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
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      window.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);
      if (missionCompleteTimeoutRef.current) {
        window.clearTimeout(missionCompleteTimeoutRef.current);
        missionCompleteTimeoutRef.current = null;
      }
      envRT?.dispose();
      pmremGen?.dispose();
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
    setMissionComplete(false);
    setHealth(maxHealthRef.current);
    playerArmorRef.current = 0;
    setPlayerArmor(0);
    setWebFluid(gearCapsRef.current.maxWebFluid);
    webFluidRef.current = gearCapsRef.current.maxWebFluid;
    cityRef.current?.respawnCoins();
    spawnMissionRef.current();
  };

  const resetHeroPosition = () => {
    if (physicsRef.current && cityRef.current) {
      if (missionCompleteTimeoutRef.current) {
        window.clearTimeout(missionCompleteTimeoutRef.current);
        missionCompleteTimeoutRef.current = null;
      }
      const b = pickSafeRoofBuilding(cityRef.current.buildings) || cityRef.current.buildings[0];
      physicsRef.current.position.set(b.center.x, b.roofY, b.center.z);
      physicsRef.current.prevPosition.set(b.center.x, b.roofY, b.center.z);
      physicsRef.current.velocity.set(0, 0, 0);
      physicsRef.current.state = 'GROUND';
      physicsRef.current.superheroLandingTimer = 0.28;
      physicsRef.current.facingAngle = Math.PI;
      camAngleRef.current.yaw = 0;
      camAngleRef.current.pitch = 0.22;
      targetCamAngleRef.current.yaw = 0;
      targetCamAngleRef.current.pitch = 0.22;
      if (spidermanRef.current) {
        spidermanRef.current.mesh.position.set(b.center.x, b.roofY, b.center.z);
        spidermanRef.current.mesh.rotation.y = Math.PI;
      }
      setHealth(maxHealthRef.current);
      playerArmorRef.current = 0;
      setPlayerArmor(0);
      setWebFluid(gearCapsRef.current.maxWebFluid);
      webFluidRef.current = gearCapsRef.current.maxWebFluid;
      setIsMenuOpen(false);
    }
  };

  const getLocalizedState = () => {
    switch (physicsRef.current?.state) {
      case 'AIR':
        return t.stateAir;
      case 'SWINGING':
        return t.stateSwing;
      case 'WALL_RUN':
        return t.stateWall;
      case 'WALL_STICK':
        return t.stateWallStick;
      case 'ZIP_TO_WALL':
        return t.stateZip;
      case 'VAULTING':
        return t.stateVault;
      default:
        return t.stateGround;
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
      {spiderSenseActive && (
        <div className="absolute inset-0 pointer-events-none z-10 flex items-center justify-center">
          <div className="w-64 h-64 border-2 border-cyan-400 rounded-full animate-ping opacity-75" />
          <div className="absolute top-20 bg-[#070b16]/90 backdrop-blur-md text-amber-300 font-shinobi text-base sm:text-lg px-4 py-1.5 shinobi-bevel-sm shadow-xl border border-amber-400/45 tracking-wider animate-bounce flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400 animate-spin" />
            {t.spiderSenseAlert}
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
        <div className="absolute bottom-24 left-3 z-30 pointer-events-none bg-[#070b16]/92 backdrop-blur-xl border border-cyan-500/35 shinobi-bevel-sm px-3 py-2 text-[11px] font-mono text-slate-200 shadow-2xl min-w-[235px]">
          <div className="flex items-center justify-between border-b border-white/10 pb-1 mb-1.5">
            <span className="flex items-center gap-1.5 text-cyan-400 font-bold tracking-wider">
              <Activity className="w-3.5 h-3.5" />
              SHINOBI TELEMETRY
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
        <div className="absolute top-20 left-1/2 -translate-x-1/2 z-20 pointer-events-none animate-bounce">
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

      {/* TOP-LEFT: CYBER-SHINOBI HERO BADGE */}
      {screenMode === 'playing' && (
      <div className="absolute top-3 left-3 z-20 flex flex-col gap-1.5 pointer-events-auto">
        <div className="flex items-center gap-2.5 bg-[#070b16]/85 backdrop-blur-2xl border border-cyan-500/25 shinobi-bevel-sm px-3 py-2 shadow-2xl text-white min-w-[235px]">
          <ShinobiCrest size="sm" />

          <div className="flex-1 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-shinobi font-bold tracking-wide text-cyan-300 text-xs sm:text-sm whitespace-nowrap">
                {currentSuit === 'shadow'
                  ? 'SHADOW'
                  : currentSuit === 'ronin'
                  ? 'RONIN'
                  : currentSuit === 'ghost'
                  ? 'GHOST'
                  : currentSuit === 'oni'
                  ? 'ONI DEMON'
                  : 'NEON'}
              </span>
              <span className="font-mono text-[10px] font-bold text-amber-300 tabular-nums whitespace-nowrap shrink-0">
                LV.{playerLevel}
              </span>
              <span className="font-mono text-[11px] text-slate-300 tabular-nums whitespace-nowrap shrink-0">
                {health}/{maxHealth}
              </span>
            </div>

            <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  health / maxHealth > 0.5
                    ? 'bg-emerald-400'
                    : health / maxHealth > 0.2
                    ? 'bg-amber-400'
                    : 'bg-red-500'
                }`}
                style={{ width: `${Math.min(100, Math.max(0, Math.round((health / maxHealth) * 100)))}%` }}
              />
            </div>

            {playerArmor > 0 && (
              <div className="flex flex-col gap-0.5 mt-0.5">
                <div className="flex items-center justify-between text-[9px] font-bold text-sky-300">
                  <span className="flex items-center gap-1 tracking-wider uppercase">
                    <Shield className="w-2.5 h-2.5 text-sky-400" />
                    {t.armorLabel}
                  </span>
                  <span className="font-mono tabular-nums">{playerArmor}/100</span>
                </div>
                <div className="w-full h-1 bg-white/10 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-sky-400 transition-all duration-200"
                    style={{ width: `${Math.min(100, Math.max(0, playerArmor))}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between mt-0.5">
              <span className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">
                {t.webFluid}
              </span>
              <div className="flex items-center gap-0.5">
                {[...Array(gearCaps.maxWebFluid)].map((_, i) => (
                  <div
                    key={i}
                    className={`w-2 h-1.5 rounded-xs transition-colors ${
                      i < webFluid
                        ? 'bg-cyan-400 shadow-xs shadow-cyan-400'
                        : 'bg-white/15'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>

        {activeWeapon && (
          <div className="flex items-center justify-between gap-2 bg-[#0b1326]/90 backdrop-blur-md border border-cyan-400/50 shinobi-bevel-sm px-2.5 py-1 text-[11px] text-cyan-100 shadow-lg">
            <span className="flex items-center gap-1.5 font-bold tracking-wide whitespace-nowrap">
              <Sword className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              {getWeaponTitle(activeWeapon.type, t)}
            </span>
            <span className="font-mono text-amber-300 font-bold tabular-nums">
              {activeWeapon.charges}/{activeWeapon.maxCharges}
            </span>
          </div>
        )}

        {/* Coins, Score & Record Strip */}
        <div className="flex items-center justify-between gap-2 bg-black/80 backdrop-blur-md border border-white/10 rounded-xl px-2.5 py-1.5 text-[11px] font-mono shadow-lg">
          <button
            type="button"
            onClick={() => openShopModal('treasury')}
            className="flex items-center gap-1 text-amber-300 hover:text-amber-200 font-bold tabular-nums whitespace-nowrap shrink-0"
            title={t.shop}
          >
            <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>{coins.toLocaleString()}</span>
          </button>
          <div className="w-[1px] h-3 bg-white/15" />
          <div className="flex items-center gap-1 text-slate-200 tabular-nums whitespace-nowrap shrink-0" title={t.score}>
            <Award className="w-3 h-3 text-cyan-400 shrink-0" />
            <span>{ninjaScore.toLocaleString()}</span>
          </div>
          <div className="w-[1px] h-3 bg-white/15" />
          <div className="flex items-center gap-1 text-emerald-300 tabular-nums whitespace-nowrap shrink-0" title={t.record}>
            <Trophy className="w-3 h-3 text-emerald-400 shrink-0" />
            <span>{Math.max(highScore, ninjaScore).toLocaleString()}</span>
          </div>
        </div>

        {/* Dynamic Combo Banner */}
        {combo > 0 && (
          <div className="bg-[#070b16]/85 backdrop-blur-md border border-amber-400/45 text-amber-300 font-shinobi font-bold px-3 py-1 shinobi-bevel-sm shadow-lg flex items-center justify-between">
            <div className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-spin" />
              <span className="text-sm tracking-wider tabular-nums">
                {combo}x COMBO
              </span>
            </div>
            <span className="text-[11px] text-white/80 font-sans font-bold">
              {comboRating}
            </span>
          </div>
        )}

        {/* Ninja Arsenal & Gear Quick Status */}
        <div className="flex items-center gap-1.5 bg-[#070b16]/82 backdrop-blur-md border border-cyan-500/20 shinobi-bevel-sm px-2.5 py-1 text-[11px] shadow-lg">
          <div className="flex items-center gap-1 text-slate-300 tabular-nums" title="Q">
            <kbd className="px-1 py-0.2 bg-white/10 text-[9px] font-mono text-cyan-400 font-bold">Q</kbd>
            <span>🗡️ {shurikensCount}</span>
          </div>
          <div className="w-[1px] h-3 bg-white/15" />
          <div className="flex items-center gap-1 text-slate-300 tabular-nums" title="R">
            <kbd className="px-1 py-0.2 bg-white/10 text-[9px] font-mono text-emerald-400 font-bold">R</kbd>
            <span>🌫️ {smokeCount}</span>
          </div>
          <div className="w-[1px] h-3 bg-white/15" />
          <div className="flex items-center gap-1 text-slate-300" title="V / F">
            <kbd className="px-1 py-0.2 bg-white/10 text-[9px] font-mono text-amber-400 font-bold">V</kbd>
            <span className="text-[10px] text-amber-300 font-semibold">⚔️ PARRY</span>
          </div>
        </div>

        {/* Shinobi Bag Quick-Use Slots (1-3) + Open Bag (I) */}
        <div className="flex items-center gap-1 bg-[#070b16]/82 backdrop-blur-md border border-cyan-500/20 shinobi-bevel-sm px-2 py-1 text-[11px] shadow-lg">
          <button
            type="button"
            onClick={() => handleUseBagItem('healingElixirs')}
            disabled={bag.healingElixirs <= 0}
            className={`flex items-center gap-1 px-1.5 py-0.5 shinobi-bevel-sm transition-colors tabular-nums cursor-pointer ${
              bag.healingElixirs > 0 ? 'text-emerald-300 hover:bg-white/10' : 'text-slate-500 cursor-default'
            }`}
            title={`1 · ${t.bagHealTitle}`}
          >
            <kbd className="px-1 bg-white/10 text-[9px] font-mono text-emerald-400 font-bold">1</kbd>
            <Heart className="w-3 h-3 shrink-0" />
            <span className="font-mono font-bold">{bag.healingElixirs}</span>
          </button>

          <button
            type="button"
            onClick={() => handleUseBagItem('armorPlates')}
            disabled={bag.armorPlates <= 0}
            className={`flex items-center gap-1 px-1.5 py-0.5 shinobi-bevel-sm transition-colors tabular-nums cursor-pointer ${
              bag.armorPlates > 0 ? 'text-sky-300 hover:bg-white/10' : 'text-slate-500 cursor-default'
            }`}
            title={`2 · ${t.bagArmorTitle}`}
          >
            <kbd className="px-1 bg-white/10 text-[9px] font-mono text-sky-400 font-bold">2</kbd>
            <Shield className="w-3 h-3 shrink-0" />
            <span className="font-mono font-bold">{bag.armorPlates}</span>
          </button>

          <button
            type="button"
            onClick={() => handleQuickEquipWeapon()}
            disabled={bag.bats + bag.ninjatos + bag.rifles + bag.knuckles <= 0 && !activeWeapon}
            className={`flex items-center gap-1 px-1.5 py-0.5 shinobi-bevel-sm transition-colors tabular-nums cursor-pointer ${
              bag.bats + bag.ninjatos + bag.rifles + bag.knuckles > 0 || activeWeapon
                ? 'text-amber-300 hover:bg-white/10'
                : 'text-slate-500 cursor-default'
            }`}
            title={`3 · ${t.bagWeaponsSection}`}
          >
            <kbd className="px-1 bg-white/10 text-[9px] font-mono text-amber-400 font-bold">3</kbd>
            <Sword className="w-3 h-3 shrink-0" />
            <span className="font-mono font-bold">
              {bag.bats + bag.ninjatos + bag.rifles + bag.knuckles}
            </span>
          </button>

          <div className="w-[1px] h-3 bg-white/15" />

          <button
            type="button"
            onClick={() => openShopModal('bag')}
            className="flex items-center gap-1 px-1.5 py-0.5 shinobi-bevel-sm text-cyan-300 hover:bg-white/10 transition-colors tabular-nums whitespace-nowrap shrink-0 cursor-pointer"
            title={`I · ${t.tabBag}`}
          >
            <kbd className="px-1 bg-white/10 text-[9px] font-mono text-cyan-400 font-bold">I</kbd>
            <Backpack className="w-3 h-3 shrink-0" />
            <span className="font-mono font-bold">
              {bag.bats +
                bag.ninjatos +
                bag.rifles +
                bag.knuckles +
                bag.healingElixirs +
                bag.armorPlates +
                bag.spareShurikens +
                bag.spareSmokeBombs}
            </span>
          </button>
        </div>

        {/* Dynamic Procedural City Mission Tracker Card */}
        {currentMission && (
          <div className="bg-[#070b16]/88 backdrop-blur-2xl border border-cyan-500/35 shinobi-bevel-sm p-2.5 shadow-2xl text-white max-w-[235px] flex flex-col gap-1 transition-all">
            <div className="flex items-center justify-between text-[11px] font-bold gap-1">
              <span className="text-cyan-300 tracking-wider uppercase flex items-center gap-1.5 truncate">
                <Target className="w-3 h-3 text-cyan-400 shrink-0" />
                {currentLang === 'ru'
                  ? currentMission.districtRu
                  : currentLang === 'zh'
                  ? currentMission.districtZh
                  : currentMission.districtEn}
              </span>
              <span className="text-amber-300 font-mono text-[10px] tabular-nums whitespace-nowrap shrink-0">
                {missionDistance !== null ? `${missionDistance}m` : '0m'}
              </span>
            </div>

            <div className="text-xs font-bold text-slate-100 leading-tight">
              {currentLang === 'ru'
                ? currentMission.titleRu
                : currentLang === 'zh'
                ? currentMission.titleZh
                : currentMission.titleEn}
            </div>

            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-white/10">
              <span className="flex items-center gap-1">
                {t.enemies}:
              </span>
              <span className="font-mono font-bold text-rose-400 tabular-nums">
                {banditsRemaining} / {currentMission.totalEnemies}
              </span>
            </div>
          </div>
        )}
      </div>
      )}

      {/* TOP-RIGHT: CYBER-SHINOBI BAR & MICRO RADAR */}
      {screenMode === 'playing' && (
      <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-1.5 pointer-events-auto">
        <div className="flex items-center gap-1 bg-[#070b16]/85 backdrop-blur-2xl border border-cyan-500/25 shinobi-bevel-sm p-1 shadow-2xl">
          <button
            type="button"
            onClick={() => openShopModal('armors')}
            className="flex items-center gap-1 px-2.5 py-1 bg-amber-400 hover:bg-amber-300 text-slate-950 shinobi-bevel-sm transition-colors font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer"
            title={t.shop}
          >
            <Gem className="w-3.5 h-3.5" />
            <span data-pgf="shop">{t.shop}</span>
          </button>

          <button
            onClick={() => setIsMenuOpen(true)}
            className="flex items-center gap-1 px-2.5 py-1 bg-cyan-400 hover:bg-cyan-300 text-slate-950 shinobi-bevel-sm transition-colors font-bold text-xs whitespace-nowrap shrink-0 cursor-pointer"
            title="Esc"
          >
            <Menu className="w-3.5 h-3.5" />
            <span data-pgf="pause">{t.menu}</span>
          </button>

          <button
            type="button"
            onClick={handleToggleMusicMuted}
            className={`p-1.5 shinobi-bevel-sm transition-colors cursor-pointer ${
              !musicMuted && !isMuted
                ? 'text-cyan-300 hover:bg-white/10'
                : 'text-slate-500 hover:text-slate-300 hover:bg-white/10'
            }`}
            title={t.musicToggle}
          >
            <Music className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={() => {
              const next = !isMuted;
              setIsMuted(next);
              soundEngine.setMuted(next);
            }}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 shinobi-bevel-sm transition-colors cursor-pointer"
            title={t.sound}
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
          </button>

          <button
            onClick={() => setCameraMode((m) => (m === 'dynamic' ? 'cinematic' : 'dynamic'))}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 shinobi-bevel-sm transition-colors text-xs font-semibold cursor-pointer"
            title="Camera (B)"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={toggleInvertY}
            className={`px-2 py-1 shinobi-bevel-sm transition-all text-[10px] font-mono font-bold flex items-center gap-1 border whitespace-nowrap shrink-0 cursor-pointer ${
              invertY
                ? 'bg-amber-500/25 text-amber-300 border-amber-400/40 hover:bg-amber-500/40'
                : 'bg-white/5 text-slate-400 border-white/10 hover:text-white hover:bg-white/10'
            }`}
            title={t.invertY}
          >
            <Sliders className="w-3 h-3 text-purple-400" />
            <span>{invertY ? 'INV.Y' : 'Y'}</span>
          </button>

          <button
            onClick={resetHeroPosition}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title={t.restartGame}
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Rotating Micro Radar with View Direction & Accurate Proximity */}
        <div className="bg-[#070b16]/88 backdrop-blur-2xl border border-cyan-500/25 shinobi-bevel-sm p-2.5 shadow-2xl text-white flex flex-col items-center gap-1.5 w-36">
          <div className="flex items-center justify-between w-full text-[11px] font-bold text-slate-300 px-0.5">
            <span className="flex items-center gap-1 text-cyan-300">
              <Compass className="w-3.5 h-3.5 text-cyan-400 animate-spin" style={{ animationDuration: '8s' }} />
              {t.crimeRadar}
            </span>
            <span className="font-mono text-amber-400 font-extrabold text-xs tabular-nums">
              {banditsRemaining}
            </span>
          </div>

          {/* Active Canvas Radar View */}
          <div className="relative w-28 h-28 flex items-center justify-center">
            <canvas
              ref={radarCanvasRef}
              width={240}
              height={240}
              className="w-28 h-28 rounded-full border border-cyan-500/35 shadow-inner"
            />
          </div>

          {/* Proximity & Distance Telemetry */}
          <div className="flex flex-col w-full gap-0.5 pt-1 border-t border-white/10">
            <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
              <span className="text-slate-400">{t.missionDistance}:</span>
              <span className="font-bold text-amber-400">
                {nearestTargetM !== null ? `${nearestTargetM}m` : '0m'}
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono tabular-nums">
              <span>{t.speed}:</span>
              <span className="text-white font-bold">{speedKmh} km/h</span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono tabular-nums">
              <span>{t.altitude}:</span>
              <span className="text-white font-bold">{altitudeM} m</span>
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

      {/* ULTRA-COMPACT LUXURY BOTTOM DOCK */}
      {screenMode === 'playing' && (
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[94%] max-w-[800px] pointer-events-auto">
        <div className="flex justify-center -mb-1.5">
          <button
            onClick={() => setShowControlsDock((v) => !v)}
            className="px-3 py-0.5 bg-black/80 hover:bg-black text-slate-400 hover:text-white text-[10px] font-semibold rounded-t-lg border-t border-x border-white/10 backdrop-blur-md transition-colors"
          >
            {showControlsDock ? `▲ ${t.hideControls}` : `▼ ${t.showControls}`}
          </button>
        </div>

        {showControlsDock && (
          <div className="bg-black/80 backdrop-blur-2xl border border-white/10 rounded-xl px-3 py-2 shadow-2xl text-white flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center flex-wrap gap-1.5 text-[11px]">
              <div className="flex items-center gap-1 bg-white/5 px-2 py-1 rounded-md border border-white/10">
                <kbd className="px-1 py-0.2 bg-white/10 rounded text-[10px] font-mono font-bold text-amber-300">
                  W A S D
                </kbd>
                <span className="text-slate-300 text-[10px]">{currentLang === 'ru' ? 'Движение' : currentLang === 'zh' ? '移动' : 'Move'}</span>
              </div>

              <div className="flex items-center gap-1 bg-white/5 px-2 py-1 rounded-md border border-white/10">
                <kbd className="px-1 py-0.2 bg-white/10 rounded text-[10px] font-mono font-bold text-amber-300">
                  Space
                </kbd>
                <span className="text-slate-300 text-[10px]">{currentLang === 'ru' ? 'Прыжок / Уклонение' : currentLang === 'zh' ? '跳跃 / 闪避' : 'Jump / Perfect Dodge'}</span>
              </div>

              <div className="flex items-center gap-1 bg-white/5 px-2 py-1 rounded-md border border-white/10">
                <kbd className="px-1 py-0.2 bg-white/10 rounded text-[10px] font-mono font-bold text-amber-300">
                  Shift
                </kbd>
                <span className="text-slate-300 text-[10px]">{currentLang === 'ru' ? 'Спринт / Бег по стене' : currentLang === 'zh' ? '冲刺 / 飞檐走壁' : 'Sprint / Wall-Run'}</span>
              </div>

              <div className="flex items-center gap-1 bg-emerald-950/40 px-2 py-1 rounded-md border border-emerald-500/30">
                <kbd className="px-1 py-0.2 bg-emerald-700 rounded text-[10px] font-mono font-bold text-white">
                  C
                </kbd>
                <span className="text-emerald-200 text-[10px] font-semibold">{currentLang === 'ru' ? 'Подкат / Скрытность' : currentLang === 'zh' ? '滑铲 / 潜行' : 'Slide / Stealth'}</span>
              </div>

              <div className="flex items-center gap-1 bg-cyan-950/40 px-2 py-1 rounded-md border border-cyan-500/30">
                <kbd className="px-1 py-0.2 bg-cyan-600 rounded text-[10px] font-mono font-bold text-white">
                  E
                </kbd>
                <span className="text-cyan-200 text-[10px] font-semibold">{currentLang === 'ru' ? 'Крюк-кошка / Полет' : currentLang === 'zh' ? '抓钩摆荡' : 'Grapple Hook Swing'}</span>
              </div>

              <div className="flex items-center gap-1 bg-cyan-950/40 px-2 py-1 rounded-md border border-cyan-500/30">
                <kbd className="px-1 py-0.2 bg-cyan-700 rounded text-[10px] font-mono font-bold text-white">
                  Q
                </kbd>
                <span className="text-cyan-200 text-[10px] font-semibold">{currentLang === 'ru' ? 'Сюрикены' : currentLang === 'zh' ? '手里剑' : 'Shurikens'}</span>
              </div>

              <div className="flex items-center gap-1 bg-emerald-950/40 px-2 py-1 rounded-md border border-emerald-500/30">
                <kbd className="px-1 py-0.2 bg-emerald-800 rounded text-[10px] font-mono font-bold text-white">
                  R
                </kbd>
                <span className="text-emerald-200 text-[10px] font-semibold">{currentLang === 'ru' ? 'Дымовая бомба' : currentLang === 'zh' ? '烟雾弹' : 'Smoke Bomb'}</span>
              </div>

              <div className="flex items-center gap-1 bg-amber-950/40 px-2 py-1 rounded-md border border-amber-500/30">
                <kbd className="px-1 py-0.2 bg-amber-700 rounded text-[10px] font-mono font-bold text-white">
                  V / F
                </kbd>
                <span className="text-amber-200 text-[10px] font-semibold">{currentLang === 'ru' ? 'Катана / Добивание' : currentLang === 'zh' ? '武士刀 / 处决' : 'Katana / Finisher'}</span>
              </div>

              <div className="flex items-center gap-1 bg-amber-950/40 px-2 py-1 rounded-md border border-amber-500/30">
                <kbd className="px-1 py-0.2 bg-amber-600 rounded text-[10px] font-mono font-bold text-white">
                  LMB
                </kbd>
                <span className="text-amber-200 text-[10px] font-semibold">{currentLang === 'ru' ? 'Комбо / Подброс / Слэм' : currentLang === 'zh' ? '连击 / 挑飞 / 下砸' : 'Combo / Launch / Slam'}</span>
              </div>

              <div className="flex items-center gap-1 bg-purple-950/40 px-2 py-1 rounded-md border border-purple-500/30">
                <kbd className="px-1 py-0.2 bg-purple-700 rounded text-[10px] font-mono font-bold text-white">
                  RMB
                </kbd>
                <span className="text-purple-200 text-[10px] font-semibold">{currentLang === 'ru' ? 'Зацеп / Стан-бола' : currentLang === 'zh' ? '飞钩突进 / 苦无' : 'Grapple Zip / Stun'}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[10px] text-slate-400 font-mono">
              <span className="flex items-center gap-1 text-amber-400 font-bold">
                <Zap className="w-3 h-3" />
                {getLocalizedState()}
              </span>
            </div>
          </div>
        )}
      </div>
      )}

      {/* TITLE START MENU OVER LIVE 3D CITY */}
      {screenMode === 'title' && !isMenuOpen && !isShopOpen && !isDailyOpen && !adModalState.open && !checkoutPack && (
        <TitleStartOverlay
          currentLang={currentLang}
          onSelectLang={handleSelectLang}
          coins={coins}
          level={playerLevel}
          highScore={Math.max(highScore, ninjaScore)}
          hasProgress={missionsCompleted > 0 || highScore > 0 || ninjaScore > 0}
          canClaimDaily={canClaimDailyToday(dailyRewards)}
          streakDay={dailyRewards.streakDay}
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
          onOpenShop={() => openShopModal('armors')}
          onOpenSettings={() => setIsMenuOpen(true)}
        />
      )}

      {/* CYBER-SHINOBI PAUSE & CUSTOMIZATION MENU */}
      <GameMenu
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        currentLang={currentLang}
        onSelectLang={handleSelectLang}
        currentSuit={currentSuit}
        unlockedSuits={unlockedSuits}
        coins={coins}
        level={playerLevel}
        highScore={Math.max(highScore, ninjaScore)}
        dailyStreakDay={dailyRewards.streakDay}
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
        onClose={() => setIsDailyOpen(false)}
        currentLang={currentLang}
        coins={coins}
        dailyRewards={dailyRewards}
        adPending={adModalState.open}
        onClaim={handleClaimDailyReward}
      />

      {/* SHINOBI SHOP MODAL */}
      <ShopModal
        isOpen={isShopOpen}
        onClose={() => setIsShopOpen(false)}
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
        onOpenCheckout={(pack) => setCheckoutPack(pack)}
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
        onClose={() => setCheckoutPack(null)}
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
