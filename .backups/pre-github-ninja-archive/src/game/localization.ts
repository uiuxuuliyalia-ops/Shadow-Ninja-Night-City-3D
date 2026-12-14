/**
 * Localization dictionary supporting Russian (ru), English (en), and Chinese (zh).
 * 100% Original IP: Shadow Ninja: Night City
 */

export type Language = 'ru' | 'en' | 'zh';

export interface Translations {
  gameTitle: string;
  gameSubtitle: string;
  menu: string;
  resumeGame: string;
  restartGame: string;
  selectSuit: string;
  timeOfDay: string;
  controls: string;
  sound: string;
  soundOn: string;
  soundOff: string;
  language: string;
  close: string;
  speed: string;
  altitude: string;
  health: string;
  shadowTraversalGear: string;
  crimeRadar: string;
  enemies: string;
  shadowSenseAlert: string;
  citySaved: string;
  citySavedDesc: string;
  patrolAgain: string;
  pointerLockTip: string;
  hideControls: string;
  showControls: string;
  // Suits
  suitShadow: string;
  suitShadowDesc: string;
  suitRonin: string;
  suitRoninDesc: string;
  suitGhost: string;
  suitGhostDesc: string;
  suitOni: string;
  suitOniDesc: string;
  suitNeon: string;
  suitNeonDesc: string;
  // Times of Day
  timeSunset: string;
  timeSunsetDesc: string;
  timeDay: string;
  timeDayDesc: string;
  timeNight: string;
  timeNightDesc: string;
  // Controls Table
  ctrlMovement: string;
  ctrlMovementDesc: string;
  ctrlJump: string;
  ctrlJumpDesc: string;
  ctrlSwing: string;
  ctrlSwingDesc: string;
  ctrlMelee: string;
  ctrlMeleeDesc: string;
  ctrlShadowTraversalExecute: string;
  ctrlShadowTraversalExecuteDesc: string;
  ctrlShadowTraversalSnare: string;
  ctrlShadowTraversalSnareDesc: string;
  ctrlSprint: string;
  ctrlSprintDesc: string;
  ctrlZip: string;
  ctrlZipDesc: string;
  ctrlCamera: string;
  ctrlCameraDesc: string;
  ctrlMenu: string;
  ctrlMenuDesc: string;
  ctrlSlide: string;
  ctrlSlideDesc: string;
  ctrlSmokeBomb: string;
  ctrlSmokeBombDesc: string;
  ctrlParry: string;
  ctrlParryDesc: string;
  activeMission: string;
  missionDistance: string;
  ninjaScore: string;
  // Statuses
  stateGround: string;
  stateAir: string;
  stateSwing: string;
  stateWall: string;
  stateWallStick: string;
  stateZip: string;
  stateVault: string;
  // Camera Settings
  cameraSettings: string;
  invertX: string;
  invertY: string;
  mouseSensitivity: string;
  cameraSmoothing: string;
  normal: string;
  inverted: string;
  camQuickToggle: string;
  // Graphics Quality & Telemetry
  graphicsQuality: string;
  qualityLow: string;
  qualityMedium: string;
  qualityHigh: string;
  qualityLowDesc: string;
  qualityMediumDesc: string;
  qualityHighDesc: string;
  telemetryHint: string;
  stealthTakedownPrompt: string;
  rooftopKnockoffBanner: string;
  armorLabel: string;
  lootCoins: string;
  lootShuriken: string;
  lootSmoke: string;
  lootHeal: string;
  lootArmor: string;
  lootBat: string;
  lootNinjato: string;
  lootRifle: string;
  lootKnuckle: string;
  // Portal Glossary & SafeSave v2
  play: string;
  pause: string;
  shop: string;
  settings: string;
  record: string;
  coins: string;
  level: string;
  score: string;
  exit: string;
  saveSynced: string;
  resetProgress: string;
  confirmReset: string;
  cancel: string;
  // Shop & Economy
  shopTitle: string;
  shopSubtitle: string;
  tabArmors: string;
  tabSkills: string;
  tabArsenal: string;
  tabBag: string;
  tabTreasury: string;
  bagEmptyTitle: string;
  bagEmptyDesc: string;
  bagWeaponsSection: string;
  bagSuppliesSection: string;
  bagUseBtn: string;
  bagEquipWeaponBtn: string;
  bagEquippedWeapon: string;
  bagUnequipWeaponBtn: string;
  bagRefillBeltBtn: string;
  bagSellBtn: string;
  bagHealTitle: string;
  bagHealDesc: string;
  bagArmorTitle: string;
  bagArmorDesc: string;
  bagBatTitle: string;
  bagBatDesc: string;
  bagNinjatoTitle: string;
  bagNinjatoDesc: string;
  bagRifleTitle: string;
  bagRifleDesc: string;
  bagKnuckleTitle: string;
  bagKnuckleDesc: string;
  bagShurikenTitle: string;
  bagShurikenDesc: string;
  bagSmokeTitle: string;
  bagSmokeDesc: string;
  bagStoredBanner: string;
  bagBeltOverflowBanner: string;
  bagHpFullHint: string;
  bagArmorFullHint: string;
  bagBeltFullHint: string;
  bagSoldBanner: string;
  bagQuickHint: string;
  weaponEquippedBanner: string;
  weaponBrokenBanner: string;
  bagNoWeaponsHint: string;
  katanaName: string;
  weaponShortKatana: string;
  weaponShortBat: string;
  weaponShortNinjato: string;
  weaponShortRifle: string;
  weaponShortKnuckle: string;
  weaponCycleHint: string;
  ctrlWeaponSwitch: string;
  ctrlWeaponSwitchDesc: string;
  buy: string;
  equip: string;
  equipped: string;
  unlocked: string;
  upgrade: string;
  maxed: string;
  notEnoughCoins: string;
  // Skills
  skillVitality: string;
  skillVitalityDesc: string;
  skillKatana: string;
  skillKatanaDesc: string;
  skillAgility: string;
  skillAgilityDesc: string;
  skillGear: string;
  skillGearDesc: string;
  // Arsenal
  shurikenPackTitle: string;
  shurikenPackDesc: string;
  smokePackTitle: string;
  smokePackDesc: string;
  refill: string;
  full: string;
  // Mission Victory & 2x Ad & Checkout
  missionClearReward: string;
  claimDoubleAd: string;
  adClaimed: string;
  watchAdCoins: string;
  watchAdDesc: string;
  watchAdBtn: string;
  realMoneyPacks: string;
  bestValue: string;
  adPlayingTitle: string;
  adPlayingSubtitle: string;
  adCountdown: string;
  checkoutTitle: string;
  payWith: string;
  confirmPurchase: string;
  purchaseSuccess: string;
  coinPickedUp: string;
  // Loading Screen, Studio Attribution, Title Start Menu & 30-Day Daily Rewards
  byStudio: string;
  loadingStageDefault: string;
  loadingStageSdk: string;
  loadingStageCity: string;
  loadingStageHero: string;
  loadingStageReady: string;
  continueGame: string;
  titleSubtitle: string;
  dailyBtn: string;
  dailyReadyBadge: string;
  dailyDoneBadge: string;
  dailyTitle: string;
  dailySubtitle: string;
  dailyCycleLabel: string;
  dailyClaimedLabel: string;
  dailyDayPrefix: string;
  dailyReadyLabel: string;
  dailyClaimBtn: string;
  dailyClaim2xBtn: string;
  dailyComeBackTomorrow: string;
  dailyMilestoneArsenal: string;
  dailyMilestoneSkill: string;
  dailyMilestoneGhost: string;
  dailyMilestoneOni: string;
  dailyClaimToast: string;
  dailyResetNotice: string;
  dailyQuick2xBtn: string;
  // Adaptive Cyber-Shinobi Soundtrack & Audio Settings
  audioSettings: string;
  musicVolume: string;
  musicToggle: string;
  musicOn: string;
  musicOff: string;
  musicTrackLabel: string;
  themeMenu: string;
  themeExplore: string;
  themeCombat: string;
  themeAncient: string;
  sfxLabel: string;
  // Modes & Chapter 0
  modeSwitcherTitle: string;
  modeMissionCh0: string;
  modeMissionCh0Desc: string;
  modeFreeModern: string;
  modeFreeModernDesc: string;
  modeFreeAncient: string;
  modeFreeAncientDesc: string;
  ch0Title: string;
  ch0SkipTip: string;
  ch0PromptGrapple: string;
  ch0PromptParry: string;
  ch0ObjFall: string;
  ch0ObjParry: string;
  ch0ObjDuel: string;
  ch0ObjJammer: string;
  ch0BossName: string;
  ch0BossShield: string;
  ch0FinaleTitle: string;
  ch0FinaleSubtitle: string;
  ch0BtnAncient: string;
  ch0BtnModern: string;
  ch0BtnReplay: string;
  ch0Sub1Strand: string;
  ch0Sub2Kagemaru: string;
  ch0Sub3Kaito: string;
  ch0Sub4Kaito: string;
  ch0Sub5Kagemaru: string;
  ch0Sub6Tengu: string;
  // Hero 2.0 Modular Outfit Silhouette
  outfitModeTitle: string;
  outfitLatexLabel: string;
  outfitLatexDesc: string;
  outfitHoodieLabel: string;
  outfitHoodieDesc: string;
  // Ancient East Stage V Secret Inspection
  inspectPromptPrefix: string;
  inspectChronoRiftTitle: string;
  inspectChronoRiftDesc: string;
  inspectChiScrollsTitle: string;
  inspectChiScrollsDesc: string;
  inspectPagodaCofferTitle: string;
  inspectPagodaCofferDesc: string;
  inspectShoroBellTitle: string;
  inspectShoroBellDesc: string;
  inspectWarTableTitle: string;
  inspectWarTableDesc: string;
  inspectSluiceLeverTitle: string;
  inspectSluiceLeverDesc: string;
  inspectFishMarketTitle: string;
  inspectFishMarketDesc: string;
  inspectSmugglersHatchTitle: string;
  inspectSmugglersHatchDesc: string;
  inspectAlarmBellTitle: string;
  inspectAlarmBellDesc: string;
  inspectPigeonLoftTitle: string;
  inspectPigeonLoftDesc: string;
  inspectNightingaleTitle: string;
  inspectNightingaleDesc: string;
  inspectFloorboardStashTitle: string;
  inspectFloorboardStashDesc: string;
  inspectHimitsuBakoTitle: string;
  inspectHimitsuBakoDesc: string;
  inspectRotatingWallTitle: string;
  inspectRotatingWallDesc: string;
  // Ancient East Stage VI Live World & Interiors
  inspectTavernCellarTitle: string;
  inspectTavernCellarDesc: string;
  inspectArtisanCraftTitle: string;
  inspectArtisanCraftDesc: string;
  inspectWestJunkBellTitle: string;
  inspectWestJunkBellDesc: string;
  inspectEastJunkHoldTitle: string;
  inspectEastJunkHoldDesc: string;
  inspectForgeAnvilTitle: string;
  inspectForgeAnvilDesc: string;
  inspectDojoDummyTitle: string;
  inspectDojoDummyDesc: string;
  inspectWellCryptTitle: string;
  inspectWellCryptDesc: string;
  inspectWaterfallTeaTitle: string;
  inspectWaterfallTeaDesc: string;
  inspectMountainShrineTitle: string;
  inspectMountainShrineDesc: string;
  // Ancient East Stage VII Urban Quarters & Living Crowd
  inspectSentoBathTitle: string;
  inspectSentoBathDesc: string;
  inspectNoodleShopTitle: string;
  inspectNoodleShopDesc: string;
  inspectRoofAtticTitle: string;
  inspectRoofAtticDesc: string;
  inspectPerformerPlazaTitle: string;
  inspectPerformerPlazaDesc: string;
  // Ancient East Stage VIII Night Metropolis & Rideable Warhorse
  inspectWarhorseStableTitle: string;
  inspectWarhorseStableDesc: string;
  inspectAvenueGateTitle: string;
  inspectAvenueGateDesc: string;
  inspectStoneViaductTitle: string;
  inspectStoneViaductDesc: string;
  horseMountPrompt: string;
  horseMountedLabel: string;
  horseControlsHint: string;
  horseMountedBanner: string;
  horseDismountedBanner: string;
  // Hero Version & Restore Point Rollback
  heroVersionTitle: string;
  heroVersionV2Label: string;
  heroVersionV2Desc: string;
  heroVersionClassicLabel: string;
  heroVersionClassicDesc: string;
  restoreClassicBtn: string;
  restorePointUpgradeBtn: string;
  restorePointActive: string;
  // Isolated Character Lab Studio
  characterLabBtn: string;
  characterLabBadge: string;
  heroLabBtn: string;
  heroLabBadge: string;
}

export const translations: Record<Language, Translations> = {
  ru: {
    gameTitle: 'SHADOW NINJA: ГОРОД ТЕНЕЙ',
    gameSubtitle: 'Хроники Ордена Теней',
    menu: 'МЕНЮ',
    resumeGame: 'ПРОДОЛЖИТЬ',
    restartGame: 'НАЧАТЬ ЗАНОВО',
    selectSuit: 'ДОСПЕХИ ОРДЕНА ТЕНЕЙ',
    timeOfDay: 'АТМОСФЕРА ГОРОДА',
    controls: 'УПРАВЛЕНИЕ',
    sound: 'ЗВУКОВЫЕ ЭФФЕКТЫ',
    soundOn: 'Звук включен',
    soundOff: 'Звук выключен',
    language: 'ЯЗЫК / LANGUAGE',
    close: 'Закрыть (Esc)',
    speed: 'СКОРОСТЬ',
    altitude: 'ВЫСОТА',
    health: 'ЗДОРОВЬЕ',
    shadowTraversalGear: 'Снаряжение ниндзя',
    crimeRadar: 'РАДАР ЦЕЛЕЙ',
    enemies: 'Синдикат',
    shadowSenseAlert: 'ИНСТИНКТ НИНДЗЯ! ОПАСНОСТЬ! УКЛОНЯЙТЕСЬ!',
    citySaved: 'СЕКТОР ЗАЧИЩЕН!',
    citySavedDesc: 'Бойцы враждебного синдиката обезврежены. Ночной мегаполис под защитой клана тени!',
    patrolAgain: 'НОВЫЙ РЕЙД',
    pointerLockTip: 'Кликните по экрану для захвата мыши (Esc для меню)',
    hideControls: 'Скрыть управление',
    showControls: 'Показать управление',
    suitShadow: 'Тень Ордена Теней',
    suitShadowDesc: 'Классическое матово-черное одеяние мастера теней с карбоновыми накладками и золотым визором.',
    suitRonin: 'Кибер-Ронин',
    suitRoninDesc: 'Тяжелый высокотехнологичный экзоскелет с неоновыми контурами и хромированными наплечниками.',
    suitGhost: 'Белый Призрак',
    suitGhostDesc: 'Жемчужно-белая титановая стелс-экипировка для скрытных ночных операций на крышах.',
    suitOni: 'Демон Они',
    suitOniDesc: 'Багряно-черный самурайский доспех с грозной рогатой маской Они и золотой инкрустацией.',
    suitNeon: 'Неоновый Агент',
    suitNeonDesc: 'Ультрамариново-фиолетовый тактический костюм городского оперативника со сканерами.',
    timeSunset: 'Золотой закат',
    timeSunsetDesc: 'Кинематографичный золотой час с теплым солнцем и длинными тенями.',
    timeDay: 'Ясный полдень',
    timeDayDesc: 'Яркое полуденное солнце, лазурное небо и четкие отражения в небоскребах.',
    timeNight: 'Полуночный неон',
    timeNightDesc: 'Ночной киберпанк-мегаполис со светящимися окнами и шпилями.',
    ctrlMovement: 'W, A, S, D (+ Alt шаг)',
    ctrlMovementDesc: 'Свободный бег по городу; удерживайте Alt для спокойного шага',
    ctrlJump: 'Пробел (Space)',
    ctrlJumpDesc: 'Прыжок / Катапультирование с крюка-кошки / Отскок от стены',
    ctrlSwing: 'Клавиша E',
    ctrlSwingDesc: 'Выстрел титановым крюком-кошкой в небоскреб и полет на тросе',
    ctrlMelee: 'Левая кнопка мыши (ЛКМ)',
    ctrlMeleeDesc: '3 динамические серии по 5 ударов (15 уникальных стоек): I. Мастер Катаны, II. Смешанное Ушу, III. Акробатические вертушки. Серии плавно и случайно сменяют друг друга в бою!',
    ctrlShadowTraversalExecute: 'Клавиша F',
    ctrlShadowTraversalExecuteDesc: 'Добивание катаной (сквозной выпад с вложением в ножны) / Атака клинком',
    ctrlShadowTraversalSnare: 'ПКМ (Правая кнопка)',
    ctrlShadowTraversalSnareDesc: 'Гарпунный рывок к зданию / Опутывающая стальная бола',
    ctrlSprint: 'Клавиша Shift',
    ctrlSprintDesc: 'Быстрый ровный спринт и вертикальный бег по стенам',
    ctrlZip: 'Клавиша Q',
    ctrlZipDesc: 'Сюрикены (веерный бросок в сальто назад в воздухе / низкий хлыстовой бросок на земле)',
    ctrlCamera: 'Клавиша B',
    ctrlCameraDesc: 'Смена режима камеры (динамический / кинематографичный)',
    ctrlMenu: 'Клавиша Esc',
    ctrlMenuDesc: 'Открыть / закрыть меню паузы',
    ctrlSlide: 'Клавиша C (на бегу)',
    ctrlSlideDesc: 'Скоростной подкат под препятствиями с сохранением инерции',
    ctrlSmokeBomb: 'Клавиша R',
    ctrlSmokeBombDesc: 'Дымовая бомба (ослепляет врагов в радиусе 12м на 5 сек)',
    ctrlParry: 'Клавиша V / F',
    ctrlParryDesc: 'Катана (парирование, стойка Иайдо, разрубание Дзёдан, вихрь 360°)',
    activeMission: 'АКТИВНАЯ МИССИЯ',
    missionDistance: 'Дистанция',
    ninjaScore: 'Очки чести',
    stateGround: 'ЗЕМЛЯ',
    stateAir: 'В ВОЗДУХЕ',
    stateSwing: 'ПОЛЕТ НА ТРОСЕ',
    stateWall: 'БЕГ ПО СТЕНЕ',
    stateWallStick: 'НИНДЗЯ НА СТЕНЕ',
    stateZip: 'ГАРПУННЫЙ РЫВОК',
    stateVault: 'ПЕРЕМАХ',
    cameraSettings: 'НАСТРОЙКИ КАМЕРЫ',
    invertX: 'Инверсия мыши X (горизонталь)',
    invertY: 'Инверсия мыши Y (вертикаль)',
    mouseSensitivity: 'Чувствительность мыши',
    cameraSmoothing: 'Плавность камеры',
    normal: 'Обычная',
    inverted: 'Инверсия',
    camQuickToggle: 'Инверсия камеры',
    graphicsQuality: 'КАЧЕСТВО ГРАФИКИ',
    qualityLow: 'Низкое',
    qualityMedium: 'Среднее',
    qualityHigh: 'Высокое',
    qualityLowDesc: 'Без теней и частиц, максимальный FPS',
    qualityMediumDesc: 'Тени 1024px, баланс качества и скорости',
    qualityHighDesc: 'Тени 2048px, погода, частицы и дальний обзор',
    telemetryHint: 'F1 — телеметрия FPS и скорости',
    stealthTakedownPrompt: '[F / ЛКМ] СКРЫТНОЕ УСТРАНЕНИЕ',
    rooftopKnockoffBanner: '💀 СБРОШЕН С КРЫШИ! +200',
    armorLabel: 'БРОНЯ',
    lootCoins: 'ЗОЛОТЫХ РЁ',
    lootShuriken: 'СЮРИКЕНА',
    lootSmoke: 'ДЫМОВАЯ БОМБА',
    lootHeal: 'ЗДОРОВЬЕ',
    lootArmor: 'БРОНЯ ТЭЦУ-ДО',
    lootBat: 'ДУБИНА ПАНКА',
    lootNinjato: 'НИНДЗЯТО ВРАГА',
    lootRifle: 'ТАКТИЧЕСКАЯ ВИНТОВКА',
    lootKnuckle: 'СТАЛЬНОЙ КАСТЕТ',
    play: 'Играть',
    pause: 'Пауза',
    shop: 'Магазин',
    settings: 'Настройки',
    record: 'Рекорд',
    coins: 'Монеты',
    level: 'Уровень',
    score: 'Счёт',
    exit: 'Выход',
    saveSynced: 'SafeSave v2 · Сохранено',
    resetProgress: 'Сбросить прогресс',
    confirmReset: 'Подтвердить сброс',
    cancel: 'Отмена',
    shopTitle: 'МАГАЗИН ОРДЕНА ТЕНЕЙ',
    shopSubtitle: 'Снаряжение клана, техники и казна',
    tabArmors: 'Доспехи',
    tabSkills: 'Навыки',
    tabArsenal: 'Арсенал',
    tabBag: 'Сумочка',
    tabTreasury: 'Казна',
    bagEmptyTitle: 'Сумочка пока пуста',
    bagEmptyDesc: 'Побеждайте врагов на крышах — их оружие выпадает прямо из рук, а вы можете подбирать его и складывать сюда.',
    bagWeaponsSection: 'Трофейное оружие врагов',
    bagSuppliesSection: 'Расходники и боезапас',
    bagUseBtn: 'Применить',
    bagEquipWeaponBtn: 'Взять в руки',
    bagEquippedWeapon: 'В руках',
    bagUnequipWeaponBtn: 'Убрать',
    bagRefillBeltBtn: 'В пояс',
    bagSellBtn: 'Продать',
    bagHealTitle: 'Лечебный эликсир',
    bagHealDesc: 'Восстанавливает +35 здоровья при применении вручную.',
    bagArmorTitle: 'Пластина Тэцу-до',
    bagArmorDesc: 'Добавляет +45 брони поверх здоровья (до 100).',
    bagBatTitle: 'Дубина панка',
    bagBatDesc: 'Дробящий удар (+25% урона, сильное оглушение и отбрасывание). Прочность: 15 ударов.',
    bagNinjatoTitle: 'Ниндзято врага',
    bagNinjatoDesc: 'Прямой клинок клана (+40% урона в ближнем бою). Прочность: 16 ударов.',
    bagRifleTitle: 'Тактическая винтовка',
    bagRifleDesc: 'Стрельба по прицелу на ЛКМ с крыш. Магазин: 18 выстрелов.',
    bagKnuckleTitle: 'Стальной кастет громилы',
    bagKnuckleDesc: 'Тяжёлые удары ушу (+45% урона, пробивает блок врага). Прочность: 16 ударов.',
    bagShurikenTitle: 'Запасные сюрикены',
    bagShurikenDesc: 'Избыточные звёзды сверх пояса — переложите в пояс или продайте.',
    bagSmokeTitle: 'Запасные дымовые бомбы',
    bagSmokeDesc: 'Дополнительные дымовые заряды — переложите в пояс или продайте.',
    bagStoredBanner: 'в сумочку',
    bagBeltOverflowBanner: 'пояс полон · в сумочку',
    bagHpFullHint: 'Здоровье уже полное',
    bagArmorFullHint: 'Броня уже 100/100',
    bagBeltFullHint: 'Пояс уже полон',
    bagSoldBanner: 'Продано',
    bagQuickHint: '1-2: Применить · Tab / 3: Смена оружия · I: Сумочка',
    weaponEquippedBanner: 'В руках',
    weaponBrokenBanner: 'Трофейное оружие израсходовано!',
    bagNoWeaponsHint: 'В сумочке нет трофейного оружия',
    katanaName: 'Катана клана',
    weaponShortKatana: 'Катана',
    weaponShortBat: 'Дубина',
    weaponShortNinjato: 'Ниндзято',
    weaponShortRifle: 'Автомат',
    weaponShortKnuckle: 'Кастет',
    weaponCycleHint: 'Tab / Колесо',
    ctrlWeaponSwitch: 'Tab / Колесо',
    ctrlWeaponSwitchDesc: 'Переключение между катаной и подобранным оружием',
    buy: 'Купить',
    equip: 'Надеть',
    equipped: 'Надето',
    unlocked: 'Открыто',
    upgrade: 'Улучшить',
    maxed: 'МАКС.',
    notEnoughCoins: 'Недостаточно монет',
    skillVitality: 'Закалка тела',
    skillVitalityDesc: '+20 к макс. здоровью за каждый ранг',
    skillKatana: 'Путь клинка',
    skillKatanaDesc: '+15% к урону катаной и сюрикенами за ранг',
    skillAgility: 'Поступь тени',
    skillAgilityDesc: '+8% к скорости бега и рывку кошки за ранг',
    skillGear: 'Пояс Ордена Теней',
    skillGearDesc: '+1 ячейка кошки, +3 сюрикена и +1 дымовая шашка за ранг',
    shurikenPackTitle: 'Связка сюрикенов (+10)',
    shurikenPackDesc: 'Пополняет запас метательных звёзд для атак на Q.',
    smokePackTitle: 'Дымовые шашки (+3)',
    smokePackDesc: 'Пополняет ослепляющие дымовые заряды для клавиши R.',
    refill: 'Пополнить',
    full: 'Максимум',
    missionClearReward: 'Награда за сектор',
    claimDoubleAd: 'Удвоить x2 за рекламу',
    adClaimed: 'Бонус x2 получен!',
    watchAdCoins: 'Бонусные монеты за просмотр',
    watchAdDesc: 'Посмотрите короткий 5-секундный ролик и получите золотые монеты.',
    watchAdBtn: 'Получить',
    realMoneyPacks: 'Наборы монет (USD)',
    bestValue: 'ВЫГОДНО',
    adPlayingTitle: 'Рекламная пауза Ордена Теней',
    adPlayingSubtitle: 'Награда x2 будет зачислена автоматически по окончании таймера',
    adCountdown: 'Осталось',
    checkoutTitle: 'Оформление набора монет',
    payWith: 'Способ оплаты',
    confirmPurchase: 'Оплатить',
    purchaseSuccess: 'Монеты зачислены!',
    coinPickedUp: 'Золотой кобан',
    byStudio: 'by PlayGameFreeStudio',
    loadingStageDefault: 'Подготовка ночного мегаполиса...',
    loadingStageSdk: 'Инициализация SafeSave v2 и портала...',
    loadingStageCity: 'Генерация небоскрёбов и кварталов...',
    loadingStageHero: 'Подготовка Ордена Теней и боевой системы...',
    loadingStageReady: 'Город готов к патрулю!',
    continueGame: 'Продолжить',
    titleSubtitle: 'Ночной мегаполис ждёт мастера тени. Патрулируйте крыши, собирайте монеты и улучшайте снаряжение.',
    dailyBtn: 'Ежедневные награды',
    dailyReadyBadge: 'Готово!',
    dailyDoneBadge: 'Получено',
    dailyTitle: '30 дней наград Ордена Теней',
    dailySubtitle: 'Заходите каждый день за золотыми кобанами и редкими бонусами клана на 7, 14, 21 и 30 дни.',
    dailyCycleLabel: 'Цикл',
    dailyClaimedLabel: 'получено',
    dailyDayPrefix: 'День',
    dailyReadyLabel: 'СЕГОДНЯ',
    dailyClaimBtn: 'Забрать',
    dailyClaim2xBtn: 'Забрать x2 (Реклама)',
    dailyComeBackTomorrow: 'Награда за сегодня получена — возвращайтесь завтра!',
    dailyMilestoneArsenal: 'Полный боезапас',
    dailyMilestoneSkill: '+1 ранг навыка',
    dailyMilestoneGhost: 'Броня Белый Призрак',
    dailyMilestoneOni: 'Броня Демон Они',
    dailyClaimToast: 'Награда дня получена',
    dailyResetNotice: 'Серия сброшена на День 1 из-за пропуска дня',
    dailyQuick2xBtn: 'Забрать x2',
    audioSettings: 'ЗВУК И МУЗЫКА',
    musicVolume: 'Громкость музыки',
    musicToggle: 'Фоновая музыка',
    musicOn: 'Музыка вкл.',
    musicOff: 'Музыка выкл.',
    musicTrackLabel: 'Адаптивная тема',
    themeMenu: 'Ночь клана (Меню)',
    themeExplore: 'Паркур по крышам',
    themeCombat: 'Схватка с Синдикатом',
    themeAncient: 'Древний Лунмэнь (755 г.)',
    sfxLabel: 'Звуковые эффекты (SFX)',
    modeSwitcherTitle: 'РЕЖИМ И ЭПОХА',
    modeMissionCh0: 'Глава 0: Острие Будущего',
    modeMissionCh0Desc: 'Сюжетный старт на 170 м, Bullet Time и дуэль с Кагэмару',
    modeFreeModern: 'Ночной Мегаполис',
    modeFreeModernDesc: 'Свободный паркур по XXI веку, трафик и сбор кобанов',
    modeFreeAncient: 'Древний Восток (755 г.)',
    modeFreeAncientDesc: 'Спокойная прогулка по горам Лунмэнь: пагода, мост и джонки',
    ch0Title: 'ГЛАВА 0 · ОСТРИЕ БУДУЩЕГО',
    ch0SkipTip: 'Space / ЛКМ — пропустить кат-сцену',
    ch0PromptGrapple: '[ПКМ / E] Зацепись кагинавой за горгулью!',
    ch0PromptParry: '[ЛКМ / V в ритм] Отбей шквал клинками!',
    ch0ObjFall: 'Сорвись с края и зацепись за горгулью [ПКМ / E]',
    ch0ObjParry: 'Парируй магнитные дротики в Bullet Time [ЛКМ / V]',
    ch0ObjDuel: 'Срази Железного Сёгуна Кагэмару (взрывай баллоны, ищи лут)',
    ch0ObjJammer: 'Уничтожь пилоны помех у ног Кагэмару!',
    ch0BossName: 'ЖЕЛЕЗНЫЙ СЁГУН КАГЭМАРУ',
    ch0BossShield: 'ЩИТ',
    ch0FinaleTitle: '755 ГОД Н. Э. · ГОРНЫЙ МОНАСТЫРЬ ЛУНМЭНЬ',
    ch0FinaleSubtitle: 'ЗА ЧАС ДО ПАДЕНИЯ · Хроно-вихрь перенёс память в VIII век.',
    ch0BtnAncient: 'Проснуться в 755 году',
    ch0BtnModern: 'Город Теней (XXI век)',
    ch0BtnReplay: 'Повторить Главу 0',
    ch0Sub1Strand: '«...Рысь, ответь! У нас провалилось всё небо над Мидтауном! Башни не держат...»',
    ch0Sub2Kagemaru: '«Ты опоздал на тысячу двести лет, брат. Даже с половиной талисманов ты — лишь вор, не сумевший защитить наш дом».',
    ch0Sub3Kaito: '«Зато я не продавал этот дом за пару металлических рёбер, Кагэмару!»',
    ch0Sub4Kaito: '«Ты помнишь ту ночь в горах Лунмэнь?! Кто открыл ворота клану Куроганэ, Кагэмару?!»',
    ch0Sub5Kagemaru: '«Ту ночь пережил только тот, кто бросил гордость в грязь! А теперь — падай!»',
    ch0Sub6Tengu: '«Ты всё ещё бежишь от дождя, Кайто… Вспомни, где именно ты впервые отпустил страх?»',
    outfitModeTitle: 'СИЛУЭТ ЭКИПИРОВКИ (HERO 2.0)',
    outfitLatexLabel: 'Тактический Латекс',
    outfitLatexDesc: 'Кевлар-латекс, нагрудные пластины, ремень с кобурами и респиратор',
    outfitHoodieLabel: 'Худи + Кожаная Куртка',
    outfitHoodieDesc: 'Балахон с капюшоном, расстёгнутая куртка на молнии, карго и берцы',
    inspectPromptPrefix: '[G] Осмотреть:',
    inspectChronoRiftTitle: 'Пьедестал Хроно-Разлома (#105)',
    inspectChronoRiftDesc: 'Кольца астролябии вибрируют от энергии Ци — мост между 755 годом и Городом Теней.',
    inspectChiScrollsTitle: 'Алтарь Свитков и Офуда (#59–#74)',
    inspectChiScrollsDesc: 'Четыре свитка стихий, нефритовые талисманы зодиака и чётки Кудзи-ин Ордена.',
    inspectPagodaCofferTitle: 'Ларец Мастера Свитков (#93)',
    inspectPagodaCofferDesc: 'Алый лакированный тайник за северной террасой Пагоды с печатью Дракона.',
    inspectShoroBellTitle: 'Колокол Сёро и фурин (#39)',
    inspectShoroBellDesc: 'Тяжёлый бронзовый звон разносится над долиной, приглушая шаги на черепице.',
    inspectWarTableTitle: 'Стол Стратега (#104)',
    inspectWarTableDesc: 'Карта речного квартала с фишками кланов — маршруты ночных дозоров на ладони.',
    inspectSluiceLeverTitle: 'Рычаг Шлюза Канала (#102)',
    inspectSluiceLeverDesc: 'Дубовый ворот шлюза позволяет сбросить воду в подвалы контрабандистов.',
    inspectFishMarketTitle: 'Рыбный Причал и Вешала (#37)',
    inspectFishMarketDesc: 'Улов сампанов, гирлянды сушёной рыбы и сети, скрывающие береговые лазы.',
    inspectSmugglersHatchTitle: 'Люк Контрабандистов и Фейерверки (#98)',
    inspectSmugglersHatchDesc: 'Подпольный спуск под причалом, отмеченный тайным знаком, и ящики пороховых ракет.',
    inspectAlarmBellTitle: 'Набатный Колокол Стены (#39)',
    inspectAlarmBellDesc: 'Дозорная точка крепостной галереи — верёвку можно перерезать ещё до тревоги.',
    inspectPigeonLoftTitle: 'Голубятня Разведчиков (#18)',
    inspectPigeonLoftDesc: 'Крылатые связные Ордена доставляют шифрованные донесения между крышами.',
    inspectNightingaleTitle: 'Поющий пол «Угуисубари» (#14)',
    inspectNightingaleDesc: 'Скобы под кедровыми досками свистят при каждом шаге — ловушка на непрошеных гостей.',
    inspectFloorboardStashTitle: 'Тайник под Половицей (#101)',
    inspectFloorboardStashDesc: 'Потайная доска со знаком Взгляда Ци хранит шифрованные дневники и золотые кобаны.',
    inspectHimitsuBakoTitle: 'Шкатулка «Химицу-Бако» (#94)',
    inspectHimitsuBakoDesc: 'Инкрустированная головоломка со сдвижными планками: щелчок замка открывает секрет.',
    inspectRotatingWallTitle: 'Поворотная стена Дон-дэн-гаэси (#13)',
    inspectRotatingWallDesc: 'Расписная ширма на скрытой вертикальной оси для мгновенного ухода из зала усадьбы.',
    inspectTavernCellarTitle: 'Винный подпол «Пьяного Журавля» (#2)',
    inspectTavernCellarDesc: 'Тайный люк за стойкой хозяина ведёт в погреб связных Ордена Теней со свитками маршрутов.',
    inspectArtisanCraftTitle: 'Мастерская красильщика и масок (#27)',
    inspectArtisanCraftDesc: 'Чаны с индиго, ритуальные маски но и снадобья для незаметной смены облика в квартале.',
    inspectWestJunkBellTitle: 'Корабельная рында Западной джонки (#22)',
    inspectWestJunkBellDesc: 'Тяжёлый латунный колокол на корме. Его мерный звон над каналом подаёт сигнал лодкам.',
    inspectEastJunkHoldTitle: 'Трюм Восточной джонки и судовой ларь (#92)',
    inspectEastJunkHoldDesc: 'Контрабандные снадобья и морские карты разгрузки, спрятанные под палубной решёткой.',
    inspectForgeAnvilTitle: 'Наковальня и арсенал синоби (#16)',
    inspectForgeAnvilDesc: 'Раскалённый горн и стойка клинков: от парных катан и саи до 6-лучевых сюрикенов.',
    inspectDojoDummyTitle: 'Манекен Вин-Чун в Додзё (#103)',
    inspectDojoDummyDesc: 'Тренировочная стойка из выдержанного кедра для отработки молниеносных серий и отбивов.',
    inspectWellCryptTitle: 'Крипта Секретного колодца (#28)',
    inspectWellCryptDesc: 'Древний каменный спуск, окутанный нефритовым туманом Ци — вход в подземелья под городом.',
    inspectWaterfallTeaTitle: 'Чайная у водопада и какэхи (#102)',
    inspectWaterfallTeaDesc: 'Горная беседка со свитком отшельника и бамбуковым источником сиси-одоси под шелест каскада.',
    inspectMountainShrineTitle: 'Святилище Дзидзо и утёсный тайник (#92)',
    inspectMountainShrineDesc: 'Хранители горной тропы оберегают спрятанный за валуном окованный ларь отшельника.',
    inspectSentoBathTitle: 'Городская купальня «Сэнто» (#2)',
    inspectSentoBathDesc: 'Проходимый зал с горячей каменной купелью, клубами пара и тайной нишей эликсиров.',
    inspectNoodleShopTitle: 'Ночная лапшичная у Восточного переулка (#26)',
    inspectNoodleShopDesc: 'Пышущий паром медный котёл рамэн и стойка, где сплетничают носильщики и ронины.',
    inspectRoofAtticTitle: 'Тайный чердак под черепицей (#101)',
    inspectRoofAtticDesc: 'Скрытый наблюдательный пункт разведчиков Ордена над переулком и тропами крыш.',
    inspectPerformerPlazaTitle: 'Площадь уличных артистов и бивы (#103)',
    inspectPerformerPlazaDesc: 'Жонглёры и музыканты собирают толпу горожан — идеальное прикрытие для тени.',
    inspectWarhorseStableTitle: 'Конюшня ночных гонцов и боевой конь (#19)',
    inspectWarhorseStableDesc: 'Окованный золотом самурайский жеребец с походным фонарём. Нажмите [H], чтобы оседлать и мчать по проспектам.',
    inspectAvenueGateTitle: 'Большие врата южного проспекта (#6)',
    inspectAvenueGateDesc: 'Монументальная багровая арка, освещающая мокрую брусчатку ночной столицы эпохи Тан.',
    inspectStoneViaductTitle: 'Верхний каменный виадук (#8)',
    inspectStoneViaductDesc: 'Многопролётная каменная эстакада над кварталами с экипажами, панорамой гор и сундуком на парапете.',
    horseMountPrompt: '[H] Оседлать боевого коня',
    horseMountedLabel: 'БОЕВОЙ КОНЬ',
    horseControlsHint: 'Shift Галоп · Space Прыжок · H Спешиться',
    horseMountedBanner: '🐎 ВЕРХОМ НА БОЕВОМ КОНЕ! [SHIFT] ГАЛОП · [SPACE] БАРЬЕР',
    horseDismountedBanner: '🥷 СПЕШИВАНИЕ — ПАРКУР И КАГИНАВА АКТИВНЫ',
    heroVersionTitle: 'МОДЕЛЬ ГЕРОЯ И ТОЧКА ВОССТАНОВЛЕНИЯ',
    heroVersionV2Label: 'Синоби 2.0 (65 костей)',
    heroVersionV2Desc: 'Детализированный скелет с 27 мокап-анимациями, наплечниками, маской и динамичным шарфом',
    heroVersionClassicLabel: 'Откат: Классический Ниндзя',
    heroVersionClassicDesc: 'Точка восстановления (бэкап): оригинальный процедурный ИК-персонаж до обновления',
    restoreClassicBtn: 'Откат к бэкапу',
    restorePointUpgradeBtn: 'Вернуть Синоби 2.0',
    restorePointActive: 'БЭКАП АКТИВЕН',
    characterLabBtn: 'Character Lab · 3D Риггинг',
    characterLabBadge: 'С НУЛЯ',
    heroLabBtn: 'Character Lab 2 · Герой',
    heroLabBadge: '1:1 ИЗ ИГРЫ',
  },
  en: {
    gameTitle: 'SHADOW NINJA: SHADOW CITY',
    gameSubtitle: 'Chronicles of the Shadow Order',
    menu: 'MENU',
    resumeGame: 'RESUME',
    restartGame: 'RESTART',
    selectSuit: 'SHADOW ORDER ARMOR',
    timeOfDay: 'CITY ATMOSPHERE',
    controls: 'CONTROLS',
    sound: 'SOUND EFFECTS',
    soundOn: 'Sound Enabled',
    soundOff: 'Sound Muted',
    language: 'LANGUAGE / ЯЗЫК',
    close: 'Close (Esc)',
    speed: 'SPEED',
    altitude: 'ALTITUDE',
    health: 'HEALTH',
    shadowTraversalGear: 'Ninja Gear',
    crimeRadar: 'TARGET RADAR',
    enemies: 'Syndicate',
    shadowSenseAlert: 'NINJA INSTINCT! DANGER IMMINENT! DODGE NOW!',
    citySaved: 'SECTOR SECURED!',
    citySavedDesc: 'All hostile syndicate operatives eliminated. The skyline belongs to the Shadow Clan!',
    patrolAgain: 'NEW RAID',
    pointerLockTip: 'Click screen to lock cursor (Esc for menu)',
    hideControls: 'Hide Controls',
    showControls: 'Show Controls',
    suitShadow: 'Shadow Order',
    suitShadowDesc: 'Classic stealth matte black Shadow Order attire with reinforced carbon armor and golden visor.',
    suitRonin: 'Cyber Ronin',
    suitRoninDesc: 'Heavy mechanized exoskeleton reinforced with neon cyan circuitry and chrome plating.',
    suitGhost: 'Stealth Phantom',
    suitGhostDesc: 'Pearl-white titanium urban camouflage suit designed for rooftop infiltration.',
    suitOni: 'Oni Demon',
    suitOniDesc: 'Crimson and obsidian samurai ninja armor bearing the horned demon crest and gold trim.',
    suitNeon: 'Neon Operative',
    suitNeonDesc: 'Ultramarine and electric purple tactical stealth suit equipped with HUD optics.',
    timeSunset: 'Golden Sunset',
    timeSunsetDesc: 'Cinematic golden hour with amber rays and long skyline shadows.',
    timeDay: 'High Noon',
    timeDayDesc: 'Crisp bright day with vivid blue skies and glass reflections.',
    timeNight: 'Midnight Neon',
    timeNightDesc: 'Atmospheric cyberpunk night with glowing skyscraper beacons and neon signs.',
    ctrlMovement: 'W, A, S, D (+ Alt Walk)',
    ctrlMovementDesc: 'Move / athletic jog on streets; hold Alt for calm walk',
    ctrlJump: 'Spacebar',
    ctrlJumpDesc: 'Jump / Slingshot Grapple Launch / Wall Eject',
    ctrlSwing: 'E Key',
    ctrlSwingDesc: 'Fire titanium grappling hook and swing like a pendulum',
    ctrlMelee: 'Left Mouse Button (LMB)',
    ctrlMeleeDesc: '3 dynamic 5-hit combo series (15 unique martial poses): I. Katana Master, II. Mixed Wushu, III. Acrobatic Aerial Spins. Chains smoothly and randomly alternate in combat!',
    ctrlShadowTraversalExecute: 'F Key',
    ctrlShadowTraversalExecuteDesc: 'Katana Execution Finisher (Pinpoint blade thrust & sheath) / Stance attack',
    ctrlShadowTraversalSnare: 'Right Mouse Button (RMB)',
    ctrlShadowTraversalSnareDesc: 'Grapple Point-Zip to walls / Weighted wire bola snare',
    ctrlSprint: 'Shift Key',
    ctrlSprintDesc: 'Balanced high-speed sprint and vertical wall-run parkour',
    ctrlZip: 'Q Key',
    ctrlZipDesc: 'Shurikens (Airborne backflip spread throw / Low slanted whip throw)',
    ctrlCamera: 'B Key',
    ctrlCameraDesc: 'Toggle camera mode (Dynamic / Cinematic)',
    ctrlMenu: 'Esc Key',
    ctrlMenuDesc: 'Toggle pause and customization menu',
    ctrlSlide: 'Key C (Sprinting)',
    ctrlSlideDesc: 'High-speed slide under obstacles preserving momentum',
    ctrlSmokeBomb: 'Key R',
    ctrlSmokeBombDesc: 'Smoke bomb (blinds and stuns enemies within 12m for 5s)',
    ctrlParry: 'Key V / F',
    ctrlParryDesc: 'Katana Stances & Parry (Iaijutsu slash, Jodan cleave, 360 whirlwind blade)',
    activeMission: 'ACTIVE MISSION',
    missionDistance: 'Distance',
    ninjaScore: 'Honour',
    stateGround: 'GROUND',
    stateAir: 'AIRBORNE',
    stateSwing: 'GRAPPLING',
    stateWall: 'WALL-RUN',
    stateWallStick: 'WALL-PERCH',
    stateZip: 'KAGINAWA ZIP',
    stateVault: 'VAULTING',
    cameraSettings: 'CAMERA SETTINGS',
    invertX: 'Invert Mouse X (Horizontal)',
    invertY: 'Invert Mouse Y (Vertical)',
    mouseSensitivity: 'Mouse Sensitivity',
    cameraSmoothing: 'Camera Smoothing',
    normal: 'Normal',
    inverted: 'Inverted',
    camQuickToggle: 'Quick Invert',
    graphicsQuality: 'GRAPHICS PRESET',
    qualityLow: 'Low',
    qualityMedium: 'Medium',
    qualityHigh: 'High',
    qualityLowDesc: 'No shadows or particles, max FPS',
    qualityMediumDesc: '1024px shadows, balanced visuals',
    qualityHighDesc: '2048px soft shadows, weather & max draw distance',
    telemetryHint: 'F1 — FPS & Speed Telemetry Overlay',
    stealthTakedownPrompt: '[F / LMB] STEALTH TAKEDOWN',
    rooftopKnockoffBanner: '💀 ROOFTOP KNOCKOFF! +200',
    armorLabel: 'ARMOR',
    lootCoins: 'GOLD RYO',
    lootShuriken: 'SHURIKENS',
    lootSmoke: 'SMOKE BOMB',
    lootHeal: 'HEALTH RESTORED',
    lootArmor: 'TETSU-DO ARMOR',
    lootBat: 'PUNK BAT',
    lootNinjato: 'ENEMY NINJATO',
    lootRifle: 'TACTICAL RIFLE',
    lootKnuckle: 'IRON KNUCKLE',
    play: 'Play',
    pause: 'Pause',
    shop: 'Shop',
    settings: 'Settings',
    record: 'Best',
    coins: 'Coins',
    level: 'Level',
    score: 'Score',
    exit: 'Exit',
    saveSynced: 'SafeSave v2 · Synced',
    resetProgress: 'Reset Progress',
    confirmReset: 'Confirm Reset',
    cancel: 'Cancel',
    shopTitle: 'SHADOW ORDER SHOP',
    shopSubtitle: 'Clan Armor, Mastery & Treasury',
    tabArmors: 'Armors',
    tabSkills: 'Skills',
    tabArsenal: 'Arsenal',
    tabBag: 'Bag',
    tabTreasury: 'Treasury',
    bagEmptyTitle: 'Shadow Order Bag is empty',
    bagEmptyDesc: 'Defeat enemies on rooftops — their held weapon drops straight from their hand for you to collect and store here.',
    bagWeaponsSection: 'Captured Enemy Weapons',
    bagSuppliesSection: 'Supplies & Reserve Ammo',
    bagUseBtn: 'Use',
    bagEquipWeaponBtn: 'Equip',
    bagEquippedWeapon: 'Equipped',
    bagUnequipWeaponBtn: 'Unequip',
    bagRefillBeltBtn: 'To Belt',
    bagSellBtn: 'Sell',
    bagHealTitle: 'Healing Elixir',
    bagHealDesc: 'Restores +35 Health when activated manually.',
    bagArmorTitle: 'Tetsu-Do Armor Plate',
    bagArmorDesc: 'Grants +45 Armor shielding above Health (up to 100).',
    bagBatTitle: 'Punk Wooden Bat',
    bagBatDesc: 'Heavy blunt strike (+25% damage, strong stun & knockback). 15 hits.',
    bagNinjatoTitle: 'Syndicate Ninjato',
    bagNinjatoDesc: 'Straight ninja blade (+40% melee damage). 16 hits.',
    bagRifleTitle: 'Mercenary Rifle',
    bagRifleDesc: 'Aimed gunshot on LMB across rooftops. Magazine: 18 rounds.',
    bagKnuckleTitle: 'Bruiser Iron Knuckles',
    bagKnuckleDesc: 'Heavy Wushu strikes (+45% damage, shatters enemy blocks). 16 hits.',
    bagShurikenTitle: 'Spare Shurikens',
    bagShurikenDesc: 'Overflow throwing stars — move to combat belt or sell for coins.',
    bagSmokeTitle: 'Spare Smoke Bombs',
    bagSmokeDesc: 'Reserve blinding smoke charges — move to belt or sell for coins.',
    bagStoredBanner: 'stored in Bag',
    bagBeltOverflowBanner: 'belt full · stored in Bag',
    bagHpFullHint: 'Health already full',
    bagArmorFullHint: 'Armor already 100/100',
    bagBeltFullHint: 'Belt already full',
    bagSoldBanner: 'Sold',
    bagQuickHint: '1-2: Use · Tab / 3: Switch Weapon · I: Bag',
    weaponEquippedBanner: 'Equipped',
    weaponBrokenBanner: 'Captured weapon depleted!',
    bagNoWeaponsHint: 'No captured weapons in Bag',
    katanaName: 'Clan Katana',
    weaponShortKatana: 'Katana',
    weaponShortBat: 'Bat',
    weaponShortNinjato: 'Ninjato',
    weaponShortRifle: 'Rifle',
    weaponShortKnuckle: 'Knuckles',
    weaponCycleHint: 'Tab / Wheel',
    ctrlWeaponSwitch: 'Tab / Wheel',
    ctrlWeaponSwitchDesc: 'Cycle between Katana and captured enemy weapons',
    buy: 'Buy',
    equip: 'Equip',
    equipped: 'Equipped',
    unlocked: 'Unlocked',
    upgrade: 'Upgrade',
    maxed: 'MAX',
    notEnoughCoins: 'Not enough coins',
    skillVitality: 'Iron Vitality',
    skillVitalityDesc: '+20 Max Health per rank',
    skillKatana: 'Katana Mastery',
    skillKatanaDesc: '+15% Katana & Shuriken damage per rank',
    skillAgility: 'Shadow Agility',
    skillAgilityDesc: '+8% Sprint & Grapple speed per rank',
    skillGear: 'Shadow Order Belt',
    skillGearDesc: '+1 Grapple cell, +3 max Shurikens & +1 Smoke Bomb per rank',
    shurikenPackTitle: 'Shuriken Bundle (+10)',
    shurikenPackDesc: 'Restocks throwing stars for Q attacks.',
    smokePackTitle: 'Smoke Bombs (+3)',
    smokePackDesc: 'Restocks blinding smoke charges for R.',
    refill: 'Refill',
    full: 'Full',
    missionClearReward: 'Sector Reward',
    claimDoubleAd: 'Claim 2x Coins (Ad)',
    adClaimed: '2x Bonus Claimed!',
    watchAdCoins: 'Rewarded Ad Bonus',
    watchAdDesc: 'Watch a brief 5-second spot to claim bonus gold coins.',
    watchAdBtn: 'Watch Ad',
    realMoneyPacks: 'Coin Packs (USD)',
    bestValue: 'POPULAR',
    adPlayingTitle: 'Sponsor Break',
    adPlayingSubtitle: 'Your coin reward will be credited automatically when the timer finishes',
    adCountdown: 'Remaining',
    checkoutTitle: 'Complete Coin Pack Order',
    payWith: 'Payment Method',
    confirmPurchase: 'Pay Now',
    purchaseSuccess: 'Coins credited!',
    coinPickedUp: 'Gold Koban',
    byStudio: 'by PlayGameFreeStudio',
    loadingStageDefault: 'Preparing Neon Metropolis...',
    loadingStageSdk: 'Syncing SafeSave v2 & portal locale...',
    loadingStageCity: 'Building skyscrapers & night districts...',
    loadingStageHero: 'Equipping Shadow Order & combat AI...',
    loadingStageReady: 'Shadow City ready!',
    continueGame: 'Continue',
    titleSubtitle: 'The neon skyline awaits the Shadow Clan. Swing across rooftops, collect Koban coins, and upgrade your arsenal.',
    dailyBtn: 'Daily Rewards',
    dailyReadyBadge: 'Ready!',
    dailyDoneBadge: 'Claimed',
    dailyTitle: '30-Day Shadow Order Login Rewards',
    dailySubtitle: 'Log in daily to claim escalating gold Kobans and milestone clan gifts on Days 7, 14, 21 & 30.',
    dailyCycleLabel: 'Cycle',
    dailyClaimedLabel: 'claimed',
    dailyDayPrefix: 'Day',
    dailyReadyLabel: 'TODAY',
    dailyClaimBtn: 'Claim',
    dailyClaim2xBtn: 'Claim 2x (Ad)',
    dailyComeBackTomorrow: 'Today’s reward claimed — come back tomorrow!',
    dailyMilestoneArsenal: 'Full Arsenal Refill',
    dailyMilestoneSkill: '+1 Free Skill Rank',
    dailyMilestoneGhost: 'Stealth Phantom Armor',
    dailyMilestoneOni: 'Oni Demon Armor',
    dailyClaimToast: 'Daily reward claimed',
    dailyResetNotice: 'Streak reset to Day 1 after a missed day',
    dailyQuick2xBtn: 'Claim 2x',
    audioSettings: 'AUDIO & MUSIC',
    musicVolume: 'Music Volume',
    musicToggle: 'Background Music',
    musicOn: 'Music On',
    musicOff: 'Music Off',
    musicTrackLabel: 'Adaptive Theme',
    themeMenu: 'Clan Nocturne (Menu)',
    themeExplore: 'Rooftop Traversal',
    themeCombat: 'Syndicate Clash',
    themeAncient: 'Ancient Lungmen (755 AD)',
    sfxLabel: 'Sound Effects (SFX)',
    modeSwitcherTitle: 'GAME MODE & ERA',
    modeMissionCh0: 'Chapter 0: Edge of Future',
    modeMissionCh0Desc: 'Story cold open at 170m, Bullet Time & Kagemaru boss duel',
    modeFreeModern: 'Modern Shadow City',
    modeFreeModernDesc: 'Free-roam 21st-century skyline parkour & Koban collecting',
    modeFreeAncient: 'Ancient East (755 AD)',
    modeFreeAncientDesc: 'Peaceful free roam in Lungmen: pagoda, river bridge & junks',
    ch0Title: 'CHAPTER 0 · EDGE OF THE FUTURE',
    ch0SkipTip: 'Space / LMB — Skip Cutscene',
    ch0PromptGrapple: '[RMB / E] Hook Kaginawa onto Gargoyle!',
    ch0PromptParry: '[LMB / V in rhythm] Deflect Barrage with Katanas!',
    ch0ObjFall: 'Hook the Gargoyle Ledge with Kaginawa [RMB / E]',
    ch0ObjParry: 'Parry Magnetic Darts in Bullet Time [LMB / V]',
    ch0ObjDuel: 'Defeat Iron-Shogun Kagemaru (detonate cryo tanks & loot crates)',
    ch0ObjJammer: 'Destroy crimson Jammer Pylons to clear visor interference!',
    ch0BossName: 'IRON-SHOGUN KAGEMARU',
    ch0BossShield: 'SHIELD',
    ch0FinaleTitle: '755 AD · LUNGMEN MOUNTAIN MONASTERY',
    ch0FinaleSubtitle: 'ONE HOUR BEFORE THE FALL · The Chrono-Rift echoes back to the 8th century.',
    ch0BtnAncient: 'Awaken in 755 AD',
    ch0BtnModern: 'Explore Modern City',
    ch0BtnReplay: 'Replay Chapter 0',
    ch0Sub1Strand: '“...Lynx, respond! The whole sky over Midtown just collapsed! The towers cannot hold...”',
    ch0Sub2Kagemaru: '“You are twelve hundred years too late, brother. Even with half the talismans, you are merely a thief who failed to protect our home.”',
    ch0Sub3Kaito: '“At least I never sold that home for a pair of steel ribs, Kagemaru!”',
    ch0Sub4Kaito: '“Do you remember that night in the Lungmen mountains?! Who opened the gate to Clan Kurogane, Kagemaru?!”',
    ch0Sub5Kagemaru: '“Only those who cast pride into the mud survived that night! Now — fall!”',
    ch0Sub6Tengu: '“Still running from the rain, Kaito… Remember where you first let go of fear?”',
    outfitModeTitle: 'OUTFIT SILHOUETTE (HERO 2.0)',
    outfitLatexLabel: 'Tactical Latex',
    outfitLatexDesc: 'Contoured kevlar-latex, armor plates, thigh holsters & respirator mask',
    outfitHoodieLabel: 'Street Hoodie & Jacket',
    outfitHoodieDesc: 'Pointed assassin hood, open leather jacket with dynamic tails, cargo pants & boots',
    inspectPromptPrefix: '[G] Inspect:',
    inspectChronoRiftTitle: 'Chrono-Rift Pedestal (#105)',
    inspectChronoRiftDesc: 'Spinning astrolabe rings hum with emerald Chi — bridging 755 AD and Shadow City.',
    inspectChiScrollsTitle: 'Scrolls & Ofuda Sanctum (#59–#74)',
    inspectChiScrollsDesc: 'Four elemental scrolls, jade Zodiac talismans, and ebony Kuji-in beads of the Order.',
    inspectPagodaCofferTitle: 'Master Scroll Coffer (#93)',
    inspectPagodaCofferDesc: 'A crimson-lacquered secret coffer tucked behind the northern Pagoda terrace.',
    inspectShoroBellTitle: 'Shōrō Bell & Furin Chimes (#39)',
    inspectShoroBellDesc: 'Deep bronze resonance drifts over the valley, masking silent steps on wet tiles.',
    inspectWarTableTitle: 'Strategist War Table (#104)',
    inspectWarTableDesc: 'River-quarter tactical map marked with clan stones and patrol corridors.',
    inspectSluiceLeverTitle: 'Canal Sluice Lever (#102)',
    inspectSluiceLeverDesc: 'An oak-and-chain gate mechanism that floods or drains the smugglers’ undercroft.',
    inspectFishMarketTitle: 'South Pier Fish Market (#37)',
    inspectFishMarketDesc: 'Fresh sampan catch, hanging dried-fish racks, and woven nets shielding alley routes.',
    inspectSmugglersHatchTitle: 'Smugglers’ Hatch & Fireworks (#98)',
    inspectSmugglersHatchDesc: 'A recessed timber trapdoor marked with a Chi glyph beside black-powder rocket crates.',
    inspectAlarmBellTitle: 'Fortress Wall Alarm Bell (#39)',
    inspectAlarmBellDesc: 'Sentry bell along the timber defender gallery — ready to be silenced before a raid.',
    inspectPigeonLoftTitle: 'Rooftop Scout Pigeon Loft (#18)',
    inspectPigeonLoftDesc: 'Encrypted bamboo message tubes carried high above the tiled eaves.',
    inspectNightingaleTitle: 'Uguisubari Nightingale Floor (#14)',
    inspectNightingaleDesc: 'Concealed iron clamps beneath cedar planks chirp cleanly under unwary footsteps.',
    inspectFloorboardStashTitle: 'Floorboard Secret Stash (#101)',
    inspectFloorboardStashDesc: 'A loose board bearing the Shadow Eye sigil conceals ledgers and gold koban.',
    inspectHimitsuBakoTitle: 'Himitsu-Bako Puzzle Box (#94)',
    inspectHimitsuBakoDesc: 'Inlaid sliding-panel coffer — a crisp tumbler click unlocks its hidden compartment.',
    inspectRotatingWallTitle: 'Don-den-gaeshi Rotating Wall (#13)',
    inspectRotatingWallDesc: 'A painted mural panel balanced on a hidden pivot for vanishing through manor walls.',
    inspectTavernCellarTitle: 'Drunken Crane Cellar Hatch (#2)',
    inspectTavernCellarDesc: 'Concealed beneath the tavern backroom behind sake jars lies a Shadow Order courier vault.',
    inspectArtisanCraftTitle: 'Dyer & Maskmaker Veranda (#27)',
    inspectArtisanCraftDesc: 'Indigo dye vats, festival masks, and vials used for seamless quarter disguises.',
    inspectWestJunkBellTitle: 'West Junk Brass Bell (#22)',
    inspectWestJunkBellDesc: 'A heavy stern bell casting resonant chimes across the misty harbor canal.',
    inspectEastJunkHoldTitle: 'East Junk Cargo Hold Stash (#92)',
    inspectEastJunkHoldDesc: 'Smuggled iron-bound coffers and sea charts tucked beneath the slatted deck hatch.',
    inspectForgeAnvilTitle: 'Shinobi Forge Anvil & Rack (#16)',
    inspectForgeAnvilDesc: 'Strike molten steel beside twin katanas, sai daggers, kusarigama, and dragon stars.',
    inspectDojoDummyTitle: 'Wing Chun Dojo Dummy (#103)',
    inspectDojoDummyDesc: 'Seasoned cedar training post calibrated for rapid deflection drills and palm strikes.',
    inspectWellCryptTitle: 'Secret Well Crypt Descent (#28)',
    inspectWellCryptDesc: 'Carved rune steles and emerald Chi mist guard the ancient subterranean passage.',
    inspectWaterfallTeaTitle: 'Waterfall Tea Pavilion & Kakehi (#102)',
    inspectWaterfallTeaDesc: 'A cliffside cedar teahouse beside a tipping bamboo shishi-odoshi fountain.',
    inspectMountainShrineTitle: 'Jizo Mountain Shrine & Cliff Coffer (#92)',
    inspectMountainShrineDesc: 'Three mossy stone wayfarer guardians watch over a rare chest hidden beyond the rocks.',
    inspectSentoBathTitle: 'Sentō Timber Bathhouse (#2)',
    inspectSentoBathDesc: 'Steaming cedar soaking hall with open changing screens and a concealed elixir niche.',
    inspectNoodleShopTitle: 'East Alley Night Noodle Stall (#26)',
    inspectNoodleShopDesc: 'Simmering ramen cauldron and lantern-lit counter favored by late-night porters and ronin.',
    inspectRoofAtticTitle: 'Secret Rooftop Attic Stash (#101)',
    inspectRoofAtticDesc: 'Hidden Shadow Order lookout tucked beneath the curved tiles above the alley catwalks.',
    inspectPerformerPlazaTitle: 'Market Juggler & Biwa Plaza (#103)',
    inspectPerformerPlazaDesc: 'Street performers draw crowds along the square — perfect social stealth for passing unseen.',
    inspectWarhorseStableTitle: 'Courier Stables & Armored Warhorse (#19)',
    inspectWarhorseStableDesc: 'Barded night-courier steed with glowing saddlebow lantern. Press [H] anytime to ride the avenues.',
    inspectAvenueGateTitle: 'Grand South Avenue Gate Arch (#6)',
    inspectAvenueGateDesc: 'Twin crimson pillars crowning the lantern-lit boulevard, mirrored in the rain-slicked slate.',
    inspectStoneViaductTitle: 'Elevated Stone Viaduct Overlook (#8)',
    inspectStoneViaductDesc: 'Upper-deck stone overpass sweeping above illuminated roofs, night traffic, and distant mountains.',
    horseMountPrompt: '[H] Mount Warhorse',
    horseMountedLabel: 'WARHORSE',
    horseControlsHint: 'Shift Gallop · Space Hurdle · H Dismount',
    horseMountedBanner: '🐎 WARHORSE MOUNTED! [SHIFT] GALLOP · [SPACE] HURDLE',
    horseDismountedBanner: '🥷 DISMOUNTED — PARKOUR & KAGINAWA READY',
    heroVersionTitle: 'HERO RIG & RESTORE POINT',
    heroVersionV2Label: 'Shinobi 2.0 (65 Bones)',
    heroVersionV2Desc: 'High-detail skeletal rig with 27 motion-captured clips, shinobi armor plates & dynamic scarf',
    heroVersionClassicLabel: 'Rollback: Classic Ninja',
    heroVersionClassicDesc: 'Restore point backup: original pre-upgrade procedural IK shinobi rig',
    restoreClassicBtn: 'Rollback Backup',
    restorePointUpgradeBtn: 'Restore Shinobi 2.0',
    restorePointActive: 'BACKUP ACTIVE',
    characterLabBtn: 'Character Lab · 3D Rigging',
    characterLabBadge: 'FROM SCRATCH',
    heroLabBtn: 'Character Lab 2 · Hero',
    heroLabBadge: '1:1 IN-GAME',
  },
  zh: {
    gameTitle: '暗影忍者：暗影之城',
    gameSubtitle: '暗影教团的都市传说',
    menu: '菜单',
    resumeGame: '继续游戏',
    restartGame: '重新开始',
    selectSuit: '暗影教团战甲',
    timeOfDay: '城市氛围',
    controls: '操作指南',
    sound: '声音设置',
    soundOn: '开启音效',
    soundOff: '静音',
    language: '语言 / LANGUAGE',
    close: '关闭 (Esc)',
    speed: '速度',
    altitude: '高度',
    health: '生命值',
    shadowTraversalGear: '忍者道具',
    crimeRadar: '目标雷达',
    enemies: '辛迪加敌人',
    shadowSenseAlert: '忍者直觉！危险临近！立即闪避！',
    citySaved: '区域肃清！',
    citySavedDesc: '所有敌对辛迪加暴徒已被制服。夜空重归暗影掌控！',
    patrolAgain: '再次突袭',
    pointerLockTip: '点击屏幕锁定鼠标视角 (Esc 打开菜单)',
    hideControls: '隐藏按键',
    showControls: '显示按键',
    suitShadow: '暗影教团',
    suitShadowDesc: '哑光黑色经典潜行忍者服，配以碳纤装甲与金色目镜。',
    suitRonin: '赛博浪人',
    suitRoninDesc: '重型机械化战甲，拥有青色霓虹回路与镀铬肩甲。',
    suitGhost: '隐秘幽灵',
    suitGhostDesc: '珍珠白与钛金属城市伪装装甲，专为屋顶潜行设计。',
    suitOni: '鬼神修罗',
    suitOniDesc: '深红与黑曜石交织的武士忍者装甲，头戴角盔战鬼面具。',
    suitNeon: '霓虹特工',
    suitNeonDesc: '群青色与电光紫高科技战术服，配备先进侦测目镜。',
    timeSunset: '金色夕阳',
    timeSunsetDesc: '绝美的金色黄昏时光，长长的摩天大楼阴影。',
    timeDay: '晴朗正午',
    timeDayDesc: '阳光明媚的白昼，蔚蓝天空与摩天楼玻璃反射。',
    timeNight: '午夜霓虹',
    timeNightDesc: '赛博朋克大都市之夜，璀璨灯火与闪烁霓虹。',
    ctrlMovement: 'W, A, S, D (+ Alt 漫步)',
    ctrlMovementDesc: '朝摄像机方向慢跑或移动；按住 Alt 键平稳漫步',
    ctrlJump: '空格键 (Space)',
    ctrlJumpDesc: '跳跃 / 飞钩弹射弹起 / 蹬墙跳',
    ctrlSwing: 'E 键',
    ctrlSwingDesc: '发射钛金属抓钩并如钟摆般荡行',
    ctrlMelee: '鼠标左键 (LMB)',
    ctrlMeleeDesc: '3套动态5连击招式(15种武术架势): I. 武士刀极意, II. 综合武术掌腿, III. 腾空回旋飞踢。战斗中随机流畅轮换！',
    ctrlShadowTraversalExecute: 'F 键',
    ctrlShadowTraversalExecuteDesc: '武士刀处决终结技（贯穿突刺并收刀入鞘）/ 刀势斩击',
    ctrlShadowTraversalSnare: '鼠标右键 (RMB)',
    ctrlShadowTraversalSnareDesc: '飞钩突进到建筑 / 苦无抓钩突袭',
    ctrlSprint: 'Shift 键',
    ctrlSprintDesc: '高速平衡冲刺与垂直爬墙飞奔',
    ctrlZip: 'Q 键',
    ctrlZipDesc: '手里剑（空中后空翻扇形散射 / 地面低姿甩射）',
    ctrlCamera: 'B 键',
    ctrlCameraDesc: '切换摄像机视角 (动态 / 电影级)',
    ctrlMenu: 'Esc 键',
    ctrlMenuDesc: '打开/关闭暂停及设置菜单',
    ctrlSlide: 'C 键 (冲刺时)',
    ctrlSlideDesc: '低姿态滑铲穿过障碍物并保留惯性',
    ctrlSmokeBomb: 'R 键',
    ctrlSmokeBombDesc: '烟雾弹 (半径12米内失明并眩晕敌人5秒)',
    ctrlParry: 'V / F 键',
    ctrlParryDesc: '武士刀格挡反击 (弹反飞行物与居合斩击)',
    activeMission: '当前任务',
    missionDistance: '目标距离',
    ninjaScore: '忍者声望',
    stateGround: '地面',
    stateAir: '滞空',
    stateSwing: '飞钩荡行',
    stateWall: '飞檐走壁',
    stateWallStick: '攀附于墙',
    stateZip: '飞钩突进',
    stateVault: '翻越障碍',
    cameraSettings: '摄像机设置',
    invertX: '反转鼠标水平轴 (X)',
    invertY: '反转鼠标垂直轴 (Y)',
    mouseSensitivity: '鼠标灵敏度',
    cameraSmoothing: '摄像机平滑阻尼',
    normal: '常规',
    inverted: '反转',
    camQuickToggle: '快速反转',
    graphicsQuality: '画质预设',
    qualityLow: '低画质',
    qualityMedium: '中画质',
    qualityHigh: '高画质',
    qualityLowDesc: '关闭阴影与粒子，最高帧率',
    qualityMediumDesc: '1024px 阴影，性能与画质均衡',
    qualityHighDesc: '2048px 柔和阴影、天气与全视距',
    telemetryHint: 'F1 — 帧率与速度监控面板',
    stealthTakedownPrompt: '[F / 左键] 暗影刺杀',
    rooftopKnockoffBanner: '💀 屋顶击落淘汰！+200',
    armorLabel: '护甲',
    lootCoins: '金币两',
    lootShuriken: '手里剑',
    lootSmoke: '烟雾弹',
    lootHeal: '生命恢复',
    lootArmor: '铁胴护甲',
    lootBat: '混混木棒',
    lootNinjato: '忍者直刀',
    lootRifle: '战术步枪',
    lootKnuckle: '精钢指虎',
    play: '开始游戏',
    pause: '暂停',
    shop: '商店',
    settings: '设置',
    record: '最高分',
    coins: '金币',
    level: '等级',
    score: '分数',
    exit: '退出',
    saveSynced: 'SafeSave v2 · 已同步',
    resetProgress: '重置进度',
    confirmReset: '确认重置',
    cancel: '取消',
    shopTitle: '暗影教团商店',
    shopSubtitle: '宗族战甲、忍术强化与金库',
    tabArmors: '战甲',
    tabSkills: '技能',
    tabArsenal: '军械',
    tabBag: '忍具袋',
    tabTreasury: '金库',
    bagEmptyTitle: '忍具袋空空如也',
    bagEmptyDesc: '击败屋顶敌人即可缴获他们手中掉落的真实武器并存入忍具袋。',
    bagWeaponsSection: '缴获的敌方武器',
    bagSuppliesSection: '补给与备用忍具',
    bagUseBtn: '使用',
    bagEquipWeaponBtn: '装备',
    bagEquippedWeapon: '手持中',
    bagUnequipWeaponBtn: '收起',
    bagRefillBeltBtn: '装填腰带',
    bagSellBtn: '出售',
    bagHealTitle: '疗伤秘药',
    bagHealDesc: '手动使用可立即恢复 +35 生命值。',
    bagArmorTitle: '铁胴护甲片',
    bagArmorDesc: '提供 +45 护甲值（上限 100）。',
    bagBatTitle: '混混木棒',
    bagBatDesc: '重击钝器（+25% 伤害，强力眩晕与击退）。耐久：15次。',
    bagNinjatoTitle: '敌方忍者直刀',
    bagNinjatoDesc: '直刃忍刀（+40% 近战伤害）。耐久：16次。',
    bagRifleTitle: '战术步枪',
    bagRifleDesc: '左键按准星远距离射击。弹匣：18发。',
    bagKnuckleTitle: '重装钢指虎',
    bagKnuckleDesc: '重型拳击（+45% 伤害，直接破除敌人格挡）。耐久：16次。',
    bagShurikenTitle: '备用手里剑',
    bagShurikenDesc: '超出腰带上限的备用手里剑，可装填或出售换取金币。',
    bagSmokeTitle: '备用烟雾弹',
    bagSmokeDesc: '备用致盲烟雾弹，可装填至腰带或出售换取金币。',
    bagStoredBanner: '已存入忍具袋',
    bagBeltOverflowBanner: '腰带已满 · 存入忍具袋',
    bagHpFullHint: '生命值已满',
    bagArmorFullHint: '护甲已满 100/100',
    bagBeltFullHint: '腰带已满',
    bagSoldBanner: '已出售',
    bagQuickHint: '1-2: 道具 · Tab / 3: 切换武器 · I: 忍具袋',
    weaponEquippedBanner: '已装备',
    weaponBrokenBanner: '缴获武器已耗尽！',
    bagNoWeaponsHint: '忍具袋中没有武器',
    katanaName: '宗族武士刀',
    weaponShortKatana: '刀',
    weaponShortBat: '棒',
    weaponShortNinjato: '忍刀',
    weaponShortRifle: '步枪',
    weaponShortKnuckle: '指虎',
    weaponCycleHint: 'Tab / 滚轮',
    ctrlWeaponSwitch: 'Tab / 鼠标滚轮',
    ctrlWeaponSwitchDesc: '在武士刀与缴获武器之间快速切换',
    buy: '购买',
    equip: '装备',
    equipped: '已装备',
    unlocked: '已解锁',
    upgrade: '升级',
    maxed: '已满级',
    notEnoughCoins: '金币不足',
    skillVitality: '铁血体魄',
    skillVitalityDesc: '每级增加 20 点生命上限',
    skillKatana: '剑道极意',
    skillKatanaDesc: '每级提升 15% 武士刀与手里剑伤害',
    skillAgility: '影步身法',
    skillAgilityDesc: '每级提升 8% 冲刺与抓钩速度',
    skillGear: '暗影教团腰带',
    skillGearDesc: '每级增加 1 格抓钩、3 枚手里剑与 1 枚烟雾弹上限',
    shurikenPackTitle: '手里剑补充包 (+10)',
    shurikenPackDesc: '补充 Q 键投掷所需的精钢手里剑。',
    smokePackTitle: '烟雾弹补充包 (+3)',
    smokePackDesc: '补充 R 键致盲烟雾弹数量。',
    refill: '补充',
    full: '已满',
    missionClearReward: '区域奖励',
    claimDoubleAd: '看广告双倍领取 x2',
    adClaimed: '已领取 x2 奖励！',
    watchAdCoins: '观看广告领金币',
    watchAdDesc: '观看 5 秒短片即可免费领取金币奖励。',
    watchAdBtn: '观看领取',
    realMoneyPacks: '金币充值礼包 (USD)',
    bestValue: '超值推荐',
    adPlayingTitle: '赞助商短片',
    adPlayingSubtitle: '倒计时结束后将自动发放双倍金币奖励',
    adCountdown: '剩余时间',
    checkoutTitle: '确认金币礼包订单',
    payWith: '支付方式',
    confirmPurchase: '立即支付',
    purchaseSuccess: '金币已到账！',
    coinPickedUp: '黄金小判',
    byStudio: 'by PlayGameFreeStudio',
    loadingStageDefault: '正在准备暗影之城...',
    loadingStageSdk: '正在同步 SafeSave v2 与语言设置...',
    loadingStageCity: '正在生成摩天大楼与霓虹街区...',
    loadingStageHero: '正在装载忍者战甲与敌人 AI...',
    loadingStageReady: '都市巡逻准备就绪！',
    continueGame: '继续游戏',
    titleSubtitle: '暗夜都市等待暗影之主降临。穿梭于摩天大楼屋顶，收集金币并强化忍者装备。',
    dailyBtn: '每日登录奖励',
    dailyReadyBadge: '可领取',
    dailyDoneBadge: '已领取',
    dailyTitle: '30日暗影教团签到奖励',
    dailySubtitle: '每日登录领取递增金币，并在第 7、14、21、30 天解锁专属豪礼！',
    dailyCycleLabel: '轮次',
    dailyClaimedLabel: '已签到',
    dailyDayPrefix: '第',
    dailyReadyLabel: '今日可领',
    dailyClaimBtn: '领取奖励',
    dailyClaim2xBtn: '看广告双倍领取 x2',
    dailyComeBackTomorrow: '今日奖励已领取，请明天再来！',
    dailyMilestoneArsenal: '全套军械补满',
    dailyMilestoneSkill: '免费技能 +1 级',
    dailyMilestoneGhost: '隐秘幽灵战甲',
    dailyMilestoneOni: '鬼神修罗战甲',
    dailyClaimToast: '已领取每日奖励',
    dailyResetNotice: '因未连续签到，奖励已重置为第 1 天',
    dailyQuick2xBtn: '双倍领取 x2',
    audioSettings: '音频与配乐',
    musicVolume: '音乐音量',
    musicToggle: '背景音乐',
    musicOn: '音乐开启',
    musicOff: '音乐关闭',
    musicTrackLabel: '动态主题曲',
    themeMenu: '暗影夜曲（菜单）',
    themeExplore: '屋顶疾走（探索）',
    themeCombat: '激战辛迪加（战斗）',
    themeAncient: '公元755年·龙门古寺',
    sfxLabel: '游戏音效 (SFX)',
    modeSwitcherTitle: '模式与时代切换',
    modeMissionCh0: '第0章：未来之刃',
    modeMissionCh0Desc: '170米高塔剧情开篇、子弹时间与影丸决战',
    modeFreeModern: '现代暗影之城（自由漫游）',
    modeFreeModernDesc: '自由穿梭于21世纪摩天楼顶，收集小判金币',
    modeFreeAncient: '古代东方（公元755年）',
    modeFreeAncientDesc: '龙门山地自由漫步：四层宝塔、石拱桥与河道帆船',
    ch0Title: '第0章 · 未来之刃',
    ch0SkipTip: '空格 / 左键 — 跳过过场动画',
    ch0PromptGrapple: '[右键 / E] 用钩爪勾住石像鬼边缘！',
    ch0PromptParry: '[左键 / V] 在子弹时间挥刀弹反飞镖！',
    ch0ObjFall: '利用钩爪勾住西侧石像鬼重返塔顶 [右键 / E]',
    ch0ObjParry: '在子弹时间弹反磁力飞镖 [左键 / V]',
    ch0ObjDuel: '击败铁幕将军影丸（可引爆低温气罐并搜刮补给箱）',
    ch0ObjJammer: '摧毁红色干扰信标以清除目镜干扰！',
    ch0BossName: '铁幕将军·影丸',
    ch0BossShield: '护盾',
    ch0FinaleTitle: '公元755年 · 龙门山古寺',
    ch0FinaleSubtitle: '陷落前一小时 · 时空裂隙将意识带回八世纪。',
    ch0BtnAncient: '苏醒于公元755年',
    ch0BtnModern: '自由漫步现代都市',
    ch0BtnReplay: '重玩第0章',
    ch0Sub1Strand: '“……山猫，请回答！中城上空的天幕塌陷了！高塔快撑不住了……”',
    ch0Sub2Kagemaru: '“你迟到了一千两百年，师弟。就算拿回一半符咒，你也只是个没能守住家园的窃贼。”',
    ch0Sub3Kaito: '“至少我没有为了几根冷冰冰的钢骨而出卖师门，影丸！”',
    ch0Sub4Kaito: '“你还记得龙门山的那个夜晚吗？！到底是谁给黑铁众打开的山门？！”',
    ch0Sub5Kagemaru: '“那一夜只有抛弃尊严的人活了下来！现在——坠落吧！”',
    ch0Sub6Tengu: '“你还在逃避这场雨吗，凯特……回想一下，你最初是在哪里放下恐惧的？”',
    outfitModeTitle: '服装廓形（Hero 2.0）',
    outfitLatexLabel: '战术紧身乳胶',
    outfitLatexDesc: '凯夫拉乳胶护甲、胸甲、腿部枪套与战术呼吸面罩',
    outfitHoodieLabel: '街头连帽衫 + 皮夹克',
    outfitHoodieDesc: '尖顶兜帽、敞开动态衣摆皮夹克、工装裤与系带战斗靴',
    inspectPromptPrefix: '[G] 查看：',
    inspectChronoRiftTitle: '时空裂隙石坛 (#105)',
    inspectChronoRiftDesc: '铜制星盘环随气脉旋转共振，连接公元755年与暗影之城。',
    inspectChiScrollsTitle: '秘卷与御札祭坛 (#59–#74)',
    inspectChiScrollsDesc: '四系元素卷轴、十二生肖玉符与暗影教团九字真言念珠。',
    inspectPagodaCofferTitle: '大师秘卷漆箱 (#93)',
    inspectPagodaCofferDesc: '藏于龙门宝塔北侧台基后的朱漆密箱，封有龙纹印记。',
    inspectShoroBellTitle: '钟楼梵钟与风铃 (#39)',
    inspectShoroBellDesc: '厚重的青铜钟声回荡山谷，恰好掩盖屋瓦上的潜行脚步。',
    inspectWarTableTitle: '军师沙盘桌 (#104)',
    inspectWarTableDesc: '绘有河畔街区与各氏族棋子的战术舆图，标明夜巡路线。',
    inspectSluiceLeverTitle: '运河水闸拉杆 (#102)',
    inspectSluiceLeverDesc: '木铁绞盘闸门机关，可控制水路淹没或排空走私暗道。',
    inspectFishMarketTitle: '南岸鱼市与鱼干架 (#37)',
    inspectFishMarketDesc: '舢板鲜鱼摊位、成排风干海鱼与渔网，天然掩护河岸通道。',
    inspectSmugglersHatchTitle: '走私暗门与烟花箱 (#98)',
    inspectSmugglersHatchDesc: '刻有气脉暗记的木质活板门，旁侧堆放火药烟花木箱。',
    inspectAlarmBellTitle: '城墙警钟架 (#39)',
    inspectAlarmBellDesc: '守卫木栈道上的青铜警钟，潜入前可先切断钟绳。',
    inspectPigeonLoftTitle: '屋顶斥候信鸽棚 (#18)',
    inspectPigeonLoftDesc: '穿梭于屋檐之上的加密竹筒信使与哨兵传书站。',
    inspectNightingaleTitle: '莺啼地板 (#14)',
    inspectNightingaleDesc: '雪松木板下的金属暗扣会在踏过时发出清脆鸟鸣般的报警声。',
    inspectFloorboardStashTitle: '地板下暗格密藏 (#101)',
    inspectFloorboardStashDesc: '刻有气之眼徽记的活动木板，内藏密记手札与小判金币。',
    inspectHimitsuBakoTitle: '机关木盒“秘密箱” (#94)',
    inspectHimitsuBakoDesc: '镶嵌滑块机关木盒，轻推暗榫即可开启夹层。',
    inspectRotatingWallTitle: '翻转密门 (#13)',
    inspectRotatingWallDesc: '设于中轴上的彩绘屏风暗墙，可瞬间穿过宅邸内室。',
    inspectTavernCellarTitle: '醉鹤茶肆地窖暗门 (#2)',
    inspectTavernCellarDesc: '藏于柜台后室酒坛旁的铁扣活板门，通往暗影教团地下密道。',
    inspectArtisanCraftTitle: '染坊与面具匠廊檐 (#27)',
    inspectArtisanCraftDesc: '靛蓝染缸、节庆木面具与药瓶，是街区易容潜行的重要据点。',
    inspectWestJunkBellTitle: '西侧商船船尾铜铃 (#22)',
    inspectWestJunkBellDesc: '悬于船尾木架的黄铜号钟，敲响时钟声回荡在雾气弥漫的运河之上。',
    inspectEastJunkHoldTitle: '东侧帆船底舱密藏 (#92)',
    inspectEastJunkHoldDesc: '甲板格栅之下藏有走私铁箱、火药桶与秘密海图。',
    inspectForgeAnvilTitle: '暗影铁匠铺铁砧与兵刃架 (#16)',
    inspectForgeAnvilDesc: '敲击铁砧溅起炽热火星与淬火蒸汽，一旁陈列双刀、铁尺与锁镰。',
    inspectDojoDummyTitle: '道场咏春木人桩 (#103)',
    inspectDojoDummyDesc: '精制雪松木人桩与竹竿阵，用于锤炼格挡与连击身法。',
    inspectWellCryptTitle: '秘井地下石窟入口 (#28)',
    inspectWellCryptDesc: '镌刻符文的石碑与碧翠气雾守卫着通往古城地底的阶梯。',
    inspectWaterfallTeaTitle: '观瀑茶亭与惊鹿竹筒 (#102)',
    inspectWaterfallTeaDesc: '悬崖边的原木茶室伴随有节奏敲石的竹制惊鹿水泉，可远眺飞瀑。',
    inspectMountainShrineTitle: '山道地藏神龛与悬崖密箱 (#92)',
    inspectMountainShrineDesc: '三尊系红围兜的苔石地藏守望着巨石后隐藏的铁箍宝箱。',
    inspectSentoBathTitle: '原木澡堂“钱汤” (#2)',
    inspectSentoBathDesc: '热气缭绕的柏木浴池与敞开式更衣廊檐，内藏补给暗格。',
    inspectNoodleShopTitle: '东巷深夜拉面摊 (#26)',
    inspectNoodleShopDesc: '铜锅沸腾的夜宵面馆，灯笼照亮苦力与浪人聚谈的木凳长柜。',
    inspectRoofAtticTitle: '瓦檐秘密阁楼藏室 (#101)',
    inspectRoofAtticDesc: '藏在曲瓦屋顶下的暗影教团哨站，俯瞰整条灯笼巷与屋顶跑酷通道。',
    inspectPerformerPlazaTitle: '街头艺人杂耍与琵琶广场 (#103)',
    inspectPerformerPlazaDesc: '集市上的杂耍艺人与琵琶乐师吸引民众驻足，是混入人群潜行的绝佳掩护。',
    inspectWarhorseStableTitle: '夜行驿站与披甲战马 (#19)',
    inspectWarhorseStableDesc: '身披金纹铁甲、马鞍悬灯的快马驿站。随时按 [H] 上马纵横湿润的古都大道。',
    inspectAvenueGateTitle: '南大道朱红凯旋牌坊 (#6)',
    inspectAvenueGateDesc: '高耸的朱漆双柱城门拱卫干道，倒映在雨后泛光的青石板长街上。',
    inspectStoneViaductTitle: '双层石砌高架天桥 (#8)',
    inspectStoneViaductDesc: '横跨夜城上空的石拱高架长桥，俯瞰灯火街市、车马行人与远处山峦。',
    horseMountPrompt: '[H] 骑乘战马',
    horseMountedLabel: '披甲战马',
    horseControlsHint: 'Shift 疾驰 · Space 跃障 · H 下马',
    horseMountedBanner: '🐎 已上马！[SHIFT] 夜行疾驰 · [SPACE] 跃马跨障',
    horseDismountedBanner: '🥷 已下马 — 轻功跑酷与钩绳已就绪',
    heroVersionTitle: '主角模型与还原点',
    heroVersionV2Label: '忍者 2.0（65 骨骼）',
    heroVersionV2Desc: '高精度骨骼模型，搭载27组动捕动作、绑定忍甲与动态围巾',
    heroVersionClassicLabel: '回滚：经典忍者',
    heroVersionClassicDesc: '还原点备份：升级前的原版程序化逆向动力学忍者模型',
    restoreClassicBtn: '回滚至备份',
    restorePointUpgradeBtn: '切换至 2.0',
    restorePointActive: '备份已启用',
    characterLabBtn: 'Character Lab · 3D 骨骼实验室',
    characterLabBadge: '全新创建',
    heroLabBtn: 'Character Lab 2 · 主角',
    heroLabBadge: '1:1 游戏同款',
  },
};
