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
  webFluid: string;
  crimeRadar: string;
  enemies: string;
  spiderSenseAlert: string;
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
  ctrlWebPellet: string;
  ctrlWebPelletDesc: string;
  ctrlWebCocoon: string;
  ctrlWebCocoonDesc: string;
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
}

export const translations: Record<Language, Translations> = {
  ru: {
    gameTitle: 'SHADOW NINJA: NIGHT CITY',
    gameSubtitle: 'Хроники ночного шиноби',
    menu: 'МЕНЮ',
    resumeGame: 'ПРОДОЛЖИТЬ',
    restartGame: 'НАЧАТЬ ЗАНОВО',
    selectSuit: 'ДОСПЕХИ ШИНОБИ',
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
    webFluid: 'Снаряжение ниндзя',
    crimeRadar: 'РАДАР ЦЕЛЕЙ',
    enemies: 'Синдикат',
    spiderSenseAlert: 'ИНСТИНКТ НИНДЗЯ! ОПАСНОСТЬ! УКЛОНЯЙТЕСЬ!',
    citySaved: 'СЕКТОР ЗАЧИЩЕН!',
    citySavedDesc: 'Бойцы враждебного синдиката обезврежены. Ночной мегаполис под защитой клана тени!',
    patrolAgain: 'НОВЫЙ РЕЙД',
    pointerLockTip: 'Кликните по экрану для захвата мыши (Esc для меню)',
    hideControls: 'Скрыть управление',
    showControls: 'Показать управление',
    suitShadow: 'Тень Шиноби',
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
    ctrlMovement: 'W, A, S, D',
    ctrlMovementDesc: 'Перемещение шиноби в направлении обзора камеры',
    ctrlJump: 'Пробел (Space)',
    ctrlJumpDesc: 'Прыжок / Катапультирование с крюка-кошки / Отскок от стены',
    ctrlSwing: 'Клавиша E',
    ctrlSwingDesc: 'Выстрел титановым крюком-кошкой в небоскреб и полет на тросе',
    ctrlMelee: 'Левая кнопка мыши (ЛКМ)',
    ctrlMeleeDesc: '3 динамические серии по 5 ударов (15 уникальных стоек): I. Мастер Катаны, II. Смешанное Ушу, III. Акробатические вертушки. Серии плавно и случайно сменяют друг друга в бою!',
    ctrlWebPellet: 'Клавиша F',
    ctrlWebPelletDesc: 'Добивание катаной (сквозной выпад с вложением в ножны) / Атака клинком',
    ctrlWebCocoon: 'ПКМ (Правая кнопка)',
    ctrlWebCocoonDesc: 'Гарпунный рывок к зданию / Опутывающая стальная бола',
    ctrlSprint: 'Клавиша Shift',
    ctrlSprintDesc: 'Сверхбыстрый спринт по крышам и вертикальный бег по стенам',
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
  },
  en: {
    gameTitle: 'SHADOW NINJA: NIGHT CITY',
    gameSubtitle: 'Chronicles of the Urban Shinobi',
    menu: 'MENU',
    resumeGame: 'RESUME',
    restartGame: 'RESTART',
    selectSuit: 'SHINOBI ARMOR',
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
    webFluid: 'Ninja Gear',
    crimeRadar: 'TARGET RADAR',
    enemies: 'Syndicate',
    spiderSenseAlert: 'NINJA INSTINCT! DANGER IMMINENT! DODGE NOW!',
    citySaved: 'SECTOR SECURED!',
    citySavedDesc: 'All hostile syndicate operatives eliminated. The skyline belongs to the Shadow Clan!',
    patrolAgain: 'NEW RAID',
    pointerLockTip: 'Click screen to lock cursor (Esc for menu)',
    hideControls: 'Hide Controls',
    showControls: 'Show Controls',
    suitShadow: 'Shadow Shinobi',
    suitShadowDesc: 'Classic stealth matte black shinobi attire with reinforced carbon armor and golden visor.',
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
    ctrlMovement: 'W, A, S, D',
    ctrlMovementDesc: 'Move ninja in camera facing direction',
    ctrlJump: 'Spacebar',
    ctrlJumpDesc: 'Jump / Slingshot Grapple Launch / Wall Eject',
    ctrlSwing: 'E Key',
    ctrlSwingDesc: 'Fire titanium grappling hook and swing like a pendulum',
    ctrlMelee: 'Left Mouse Button (LMB)',
    ctrlMeleeDesc: '3 dynamic 5-hit combo series (15 unique martial poses): I. Katana Master, II. Mixed Wushu, III. Acrobatic Aerial Spins. Chains smoothly and randomly alternate in combat!',
    ctrlWebPellet: 'F Key',
    ctrlWebPelletDesc: 'Katana Execution Finisher (Pinpoint blade thrust & sheath) / Stance attack',
    ctrlWebCocoon: 'Right Mouse Button (RMB)',
    ctrlWebCocoonDesc: 'Grapple Point-Zip to walls / Weighted wire bola snare',
    ctrlSprint: 'Shift Key',
    ctrlSprintDesc: 'Super-sprint across rooftops and vertical wall-run parkour',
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
  },
  zh: {
    gameTitle: '暗影忍者：夜之城',
    gameSubtitle: '夜行忍者的都市传说',
    menu: '菜单',
    resumeGame: '继续游戏',
    restartGame: '重新开始',
    selectSuit: '忍者战甲',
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
    webFluid: '忍者道具',
    crimeRadar: '目标雷达',
    enemies: '辛迪加敌人',
    spiderSenseAlert: '忍者直觉！危险临近！立即闪避！',
    citySaved: '区域肃清！',
    citySavedDesc: '所有敌对辛迪加暴徒已被制服。夜空重归暗影掌控！',
    patrolAgain: '再次突袭',
    pointerLockTip: '点击屏幕锁定鼠标视角 (Esc 打开菜单)',
    hideControls: '隐藏按键',
    showControls: '显示按键',
    suitShadow: '暗影忍者',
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
    ctrlMovement: 'W, A, S, D',
    ctrlMovementDesc: '朝摄像机视角方向移动忍者',
    ctrlJump: '空格键 (Space)',
    ctrlJumpDesc: '跳跃 / 飞钩弹射弹起 / 蹬墙跳',
    ctrlSwing: 'E 键',
    ctrlSwingDesc: '发射钛金属抓钩并如钟摆般荡行',
    ctrlMelee: '鼠标左键 (LMB)',
    ctrlMeleeDesc: '3套动态5连击招式(15种武术架势): I. 武士刀极意, II. 综合武术掌腿, III. 腾空回旋飞踢。战斗中随机流畅轮换！',
    ctrlWebPellet: 'F 键',
    ctrlWebPelletDesc: '高速投掷四角精钢手里剑',
    ctrlWebCocoon: '鼠标右键 (RMB)',
    ctrlWebCocoonDesc: '飞钩突进到建筑 / 钢丝流星索束缚敌人',
    ctrlSprint: 'Shift 键',
    ctrlSprintDesc: '屋顶极速冲刺与垂直爬墙飞奔',
    ctrlZip: 'Q 键',
    ctrlZipDesc: '抓钩拖拽敌人 / 敏捷翻滚闪避',
    ctrlCamera: 'V 键',
    ctrlCameraDesc: '切换摄像机视角 (动态 / 电影级)',
    ctrlMenu: 'Esc 键',
    ctrlMenuDesc: '打开/关闭暂停及设置菜单',
    ctrlSlide: 'C 键 (冲刺时)',
    ctrlSlideDesc: '低姿态滑铲穿过障碍物并保留惯性',
    ctrlSmokeBomb: 'R 键',
    ctrlSmokeBombDesc: '烟雾弹 (半径12米内失明并眩晕敌人5秒)',
    ctrlParry: 'V / F 键',
    ctrlParryDesc: '武士刀格挡反击 (弹反飞行物并震晕敌人)',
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
  },
};
