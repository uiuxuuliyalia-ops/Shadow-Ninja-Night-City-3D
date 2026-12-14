import React, { useCallback, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Footprints,
  RotateCcw,
  Shield,
  Swords,
  Zap,
} from 'lucide-react';
import { Language } from '../game/localization';
import { HeroVersion, OutfitMode, SuitType } from '../game/NinjaModel';
import { getSpeedMultiplier, loadShadowNinjaSave } from '../game/saveSystem';
import { GameHeroLabViewport } from './GameHeroLabViewport';
import {
  HeroLabActionType,
  HeroLabControlState,
  HeroLabMoveMode,
  HeroLabTelemetry,
} from './heroLabTypes';

interface GameHeroLabViewProps {
  currentLang: Language;
  onExitToMenu: () => void;
}

const HERO_LAB_COPY: Record<
  Language,
  {
    backToMenu: string;
    title: string;
    subtitle: string;
    camGame: string;
    camClose: string;
    resetCamera: string;
    resetHero: string;
    orbitHint: string;
    collapseDock: string;
    expandDock: string;
    moveLabel: string;
    moveIdle: string;
    moveWalk: string;
    moveRun: string;
    moveSprint: string;
    moveCrouchIdle: string;
    moveCrouchWalk: string;
    moveSlide: string;
    moveAir: string;
    katanaDrawn: string;
    katanaSheathed: string;
    parryHold: string;
    armFlexTest: string;
    elbowTelemetry: string;
    combatLabel: string;
    comboNext: string;
    stanceChudan: string;
    stanceJodan: string;
    stanceGedan: string;
    parryStrike: string;
    finisher: string;
    dodge: string;
    shuriken: string;
    suitShadow: string;
    suitRonin: string;
    suitGhost: string;
    suitOni: string;
    suitNeon: string;
    outfitLatex: string;
    outfitHoodie: string;
    verV2: string;
    verClassic: string;
    loadingModel: string;
    readyLabel: string;
  }
> = {
  ru: {
    backToMenu: 'В меню',
    title: 'Дальний Восток · 1:1',
    subtitle: 'Реальный мир 755 н.э., физика ShadowPhysics, свет и походка из игры',
    camGame: 'Камера: Игра',
    camClose: 'Камера: Близко',
    resetCamera: 'Камера',
    resetHero: 'Спавн',
    orbitHint: 'WASD: бег · Alt: шаг · Shift: спринт · ЛКМ: удар · ПКМ: блок · Мышь: обзор',
    collapseDock: 'Свернуть панель',
    expandDock: 'Открыть управление',
    moveLabel: 'Движение',
    moveIdle: 'Стоит',
    moveWalk: 'Шаг (Alt)',
    moveRun: 'Бег (WASD)',
    moveSprint: 'Спринт (Shift)',
    moveCrouchIdle: 'Присед',
    moveCrouchWalk: 'Краб',
    moveSlide: 'Подкат',
    moveAir: 'Прыжок',
    katanaDrawn: 'Катана в руке',
    katanaSheathed: 'В ножнах',
    parryHold: 'Блок ПКМ',
    armFlexTest: 'Сгиб↔Разгиб',
    elbowTelemetry: 'Локоть П/Л',
    combatLabel: 'Атаки 1:1',
    comboNext: 'Удар катаной (ЛКМ)',
    stanceChudan: 'Тюдан',
    stanceJodan: 'Дзёдан',
    stanceGedan: 'Гэдан',
    parryStrike: 'Парирование',
    finisher: 'Добивание',
    dodge: 'Уклонение',
    shuriken: 'Сюрикэн',
    suitShadow: 'Тень',
    suitRonin: 'Ронин',
    suitGhost: 'Призрак',
    suitOni: 'Они',
    suitNeon: 'Неон',
    outfitLatex: 'Броня',
    outfitHoodie: 'Худи',
    verV2: 'Синоби 2.0',
    verClassic: 'Классик',
    loadingModel: 'Загрузка...',
    readyLabel: '755 н.э.',
  },
  en: {
    backToMenu: 'Menu',
    title: 'Ancient East · 1:1',
    subtitle: 'Live 755 AD World, ShadowPhysics, Lighting & Exact In-Game Hero',
    camGame: 'Cam: Game',
    camClose: 'Cam: Close',
    resetCamera: 'Camera',
    resetHero: 'Spawn',
    orbitHint: 'WASD: Run · Alt: Walk · Shift: Sprint · LMB: Strike · RMB: Parry · Drag: Look',
    collapseDock: 'Collapse Dock',
    expandDock: 'Hero Controls',
    moveLabel: 'Motion',
    moveIdle: 'Idle',
    moveWalk: 'Walk (Alt)',
    moveRun: 'Run (WASD)',
    moveSprint: 'Sprint (Shift)',
    moveCrouchIdle: 'Crouch',
    moveCrouchWalk: 'Sneak',
    moveSlide: 'Slide',
    moveAir: 'Jump',
    katanaDrawn: 'Katana Drawn',
    katanaSheathed: 'Sheathed',
    parryHold: 'Parry Hold',
    armFlexTest: 'Flex↔Extend',
    elbowTelemetry: 'Elbow R/L',
    combatLabel: '1:1 Strikes',
    comboNext: 'Katana Combo (LMB)',
    stanceChudan: 'Chudan',
    stanceJodan: 'Jodan',
    stanceGedan: 'Gedan',
    parryStrike: 'Parry Riposte',
    finisher: 'Finisher',
    dodge: 'Dodge',
    shuriken: 'Shuriken',
    suitShadow: 'Shadow',
    suitRonin: 'Ronin',
    suitGhost: 'Ghost',
    suitOni: 'Oni',
    suitNeon: 'Neon',
    outfitLatex: 'Armor',
    outfitHoodie: 'Hoodie',
    verV2: 'Shinobi 2.0',
    verClassic: 'Classic',
    loadingModel: 'Loading...',
    readyLabel: '755 AD',
  },
  zh: {
    backToMenu: '返回菜单',
    title: '古东世界 · 1:1',
    subtitle: '原版公元755年场景、ShadowPhysics物理与主角动作',
    camGame: '视角: 游戏',
    camClose: '视角: 近景',
    resetCamera: '视角',
    resetHero: '出生点',
    orbitHint: 'WASD奔跑 · Alt步行 · Shift冲刺 · 左键攻击 · 右键格挡 · 拖拽旋转',
    collapseDock: '收起面板',
    expandDock: '展开控制',
    moveLabel: '移动',
    moveIdle: '站立',
    moveWalk: '步行 (Alt)',
    moveRun: '奔跑 (WASD)',
    moveSprint: '冲刺 (Shift)',
    moveCrouchIdle: '蹲伏',
    moveCrouchWalk: '潜行',
    moveSlide: '滑铲',
    moveAir: '跳跃',
    katanaDrawn: '持刀备战',
    katanaSheathed: '收刀入鞘',
    parryHold: '格挡架势',
    armFlexTest: '屈伸测试',
    elbowTelemetry: '肘角 右/左',
    combatLabel: '1:1 招式',
    comboNext: '武士刀连击',
    stanceChudan: '中段',
    stanceJodan: '上段',
    stanceGedan: '下段',
    parryStrike: '弹反',
    finisher: '处决',
    dodge: '闪避',
    shuriken: '手里剑',
    suitShadow: '暗影',
    suitRonin: '浪人',
    suitGhost: '幽灵',
    suitOni: '鬼面',
    suitNeon: '霓虹',
    outfitLatex: '战甲',
    outfitHoodie: '卫衣',
    verV2: '忍者 2.0',
    verClassic: '经典',
    loadingModel: '加载中...',
    readyLabel: '755 AD',
  },
};

export const GameHeroLabView: React.FC<GameHeroLabViewProps> = ({
  currentLang,
  onExitToMenu,
}) => {
  const copy = HERO_LAB_COPY[currentLang] || HERO_LAB_COPY.ru;

  const [labState, setLabState] = useState<HeroLabControlState>(() => {
    const save = loadShadowNinjaSave();
    return {
      heroVersion: save.settings.heroVersion ?? 'mocap_v2',
      suitType: save.selectedCostume ?? 'shadow',
      outfitMode: save.activeOutfit ?? 'latex',
      activeWeapon: save.activeWeapon?.type ?? null,
      speedMultiplier: getSpeedMultiplier(save.skills),
      cameraPreset: 'game',
      moveMode: 'idle',
      katanaDrawn: false,
      isParryingHold: false,
      armFlexTestActive: false,
      lastComboStep: 4,
      actionRequest: null,
    };
  });

  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [resetCameraSignal, setResetCameraSignal] = useState(0);
  const [resetHeroSignal, setResetHeroSignal] = useState(0);
  const [telemetry, setTelemetry] = useState<HeroLabTelemetry>({
    mocapReady: false,
    activeVersion: labState.heroVersion,
    isAttacking: false,
    comboStep: 0,
    speedMps: 0,
    rightElbowDeg: 0,
    leftElbowDeg: 0,
  });

  const handleUserManualMove = useCallback(() => {
    setLabState((prev) => (prev.moveMode === 'idle' ? prev : { ...prev, moveMode: 'idle' }));
  }, []);

  const triggerAction = (type: HeroLabActionType, step?: number) => {
    setLabState((prev) => {
      const nextStep =
        type === 'combo_next'
          ? (prev.lastComboStep + 1) % 5
          : type === 'combo_step'
            ? (step ?? 0) % 5
            : prev.lastComboStep;
      const nextSeq = (prev.actionRequest?.seq ?? 0) + 1;
      return {
        ...prev,
        lastComboStep: nextStep,
        actionRequest: { type, step: nextStep, seq: nextSeq },
      };
    });
  };

  const resetFromSave = () => {
    const save = loadShadowNinjaSave();
    setLabState((prev) => ({
      heroVersion: save.settings.heroVersion ?? 'mocap_v2',
      suitType: save.selectedCostume ?? 'shadow',
      outfitMode: save.activeOutfit ?? 'latex',
      activeWeapon: save.activeWeapon?.type ?? null,
      speedMultiplier: getSpeedMultiplier(save.skills),
      cameraPreset: prev.cameraPreset,
      moveMode: 'idle',
      katanaDrawn: false,
      isParryingHold: false,
      armFlexTestActive: false,
      lastComboStep: 4,
      actionRequest: null,
    }));
    setResetHeroSignal((n) => n + 1);
  };

  const moveButtons: { id: HeroLabMoveMode; label: string }[] = [
    { id: 'idle', label: copy.moveIdle },
    { id: 'walk', label: copy.moveWalk },
    { id: 'run', label: copy.moveRun },
    { id: 'sprint', label: copy.moveSprint },
    { id: 'crouch_idle', label: copy.moveCrouchIdle },
    { id: 'crouch_walk', label: copy.moveCrouchWalk },
    { id: 'slide', label: copy.moveSlide },
    { id: 'air', label: copy.moveAir },
  ];

  const suitLabels: Record<SuitType, string> = {
    shadow: copy.suitShadow,
    ronin: copy.suitRonin,
    ghost: copy.suitGhost,
    oni: copy.suitOni,
    neon: copy.suitNeon,
  };

  const outfitLabels: Record<OutfitMode, string> = {
    latex: copy.outfitLatex,
    street_hoodie: copy.outfitHoodie,
  };

  const versionLabels: Record<HeroVersion, string> = {
    mocap_v2: copy.verV2,
    classic_v1: copy.verClassic,
  };

  const activeSuitLabel = suitLabels[labState.suitType] ?? labState.suitType;
  const activeOutfitLabel = outfitLabels[labState.outfitMode] ?? labState.outfitMode;
  const activeVerLabel = versionLabels[labState.heroVersion] ?? labState.heroVersion;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#060d1f] text-slate-100 select-none">
      <GameHeroLabViewport
        labState={labState}
        resetCameraSignal={resetCameraSignal}
        resetHeroSignal={resetHeroSignal}
        onUserManualMove={handleUserManualMove}
        onTelemetry={setTelemetry}
      />

      {/* Top-Left Ancient East Hero Summary */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 pointer-events-none">
        <button
          type="button"
          onClick={onExitToMenu}
          className="pointer-events-auto h-9 px-3.5 shinobi-bevel-sm bg-[#090f1e]/92 hover:bg-[#111c36] border border-amber-500/40 text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>{copy.backToMenu}</span>
        </button>

        <div className="px-3.5 py-1.5 shinobi-bevel-sm bg-[#090f1e]/88 border border-white/10 flex items-center gap-3">
          <div>
            <div className="font-shinobi text-xs sm:text-sm tracking-wider text-amber-200 leading-tight whitespace-nowrap">
              {copy.title}
            </div>
            <div className="text-[10px] text-slate-400 leading-tight whitespace-nowrap hidden md:block">
              {copy.subtitle}
            </div>
          </div>
          <div className="flex items-center gap-2 pl-2.5 border-l border-white/10 text-[11px] font-mono tabular-nums whitespace-nowrap text-slate-300">
            <span className="text-amber-300">{activeVerLabel}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-cyan-300">{activeSuitLabel}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span>{activeOutfitLabel}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-emerald-300">{telemetry.speedMps.toFixed(1)} м/с</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-cyan-200">
              {copy.elbowTelemetry} {Math.round(telemetry.rightElbowDeg)}°/{Math.round(telemetry.leftElbowDeg)}°
            </span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className={telemetry.mocapReady || labState.heroVersion === 'classic_v1' ? 'text-amber-200' : 'text-amber-400'}>
              {telemetry.mocapReady || labState.heroVersion === 'classic_v1'
                ? copy.readyLabel
                : copy.loadingModel}
            </span>
          </div>
        </div>
      </div>

      {/* Top-Right Camera Preset, Reset & Controls Hint */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
        <span className="hidden xl:inline-block px-2.5 py-1.5 shinobi-bevel-sm bg-[#090f1e]/85 border border-white/10 text-[10px] font-mono text-slate-300 whitespace-nowrap">
          {copy.orbitHint}
        </span>

        <button
          type="button"
          onClick={() =>
            setLabState((p) => ({
              ...p,
              cameraPreset: p.cameraPreset === 'game' ? 'close' : 'game',
            }))
          }
          className={`h-9 px-3 shinobi-bevel-sm border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            labState.cameraPreset === 'game'
              ? 'bg-amber-400/20 border-amber-300 text-amber-100 hover:bg-amber-400/30'
              : 'bg-cyan-400/20 border-cyan-300 text-cyan-100 hover:bg-cyan-400/30'
          }`}
        >
          <Camera className="w-3.5 h-3.5 shrink-0" />
          <span>{labState.cameraPreset === 'game' ? copy.camGame : copy.camClose}</span>
        </button>

        <button
          type="button"
          onClick={() => setResetCameraSignal((n) => n + 1)}
          className="h-9 px-3 shinobi-bevel-sm bg-[#090f1e]/92 hover:bg-[#111c36] border border-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Crosshair className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span>{copy.resetCamera}</span>
        </button>

        <button
          type="button"
          onClick={resetFromSave}
          className="h-9 px-3 shinobi-bevel-sm bg-[#090f1e]/92 hover:bg-[#111c36] border border-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>{copy.resetHero}</span>
        </button>
      </div>

      {/* Bottom Collapsible 1:1 Game Hero Control Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-24px)] max-w-6xl">
        {dockCollapsed ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockCollapsed(false)}
              className="h-9 px-4 shinobi-bevel bg-[#090f1e]/95 hover:bg-[#111c36] border border-amber-500/45 text-amber-200 text-xs font-bold flex items-center gap-2 shadow-lg cursor-pointer whitespace-nowrap"
            >
              <ChevronUp className="w-4 h-4 shrink-0" />
              <span>{copy.expandDock}</span>
            </button>
          </div>
        ) : (
          <div className="shinobi-panel bg-[#070b16]/92 border border-amber-500/30 px-4 py-2.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)] flex flex-col gap-2">
            {/* Row 1: Locomotion + Katana Draw/Sheath + Parry Hold + Collapse */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-amber-500/15">
              <div className="flex items-center gap-1.5 overflow-x-auto shinobi-no-scrollbar">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1 mr-0.5 whitespace-nowrap shrink-0">
                  <Footprints className="w-3 h-3 text-emerald-300" />
                  {copy.moveLabel}
                </span>
                {moveButtons.map((m) => {
                  const active = labState.moveMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setLabState((p) => ({ ...p, moveMode: m.id }))}
                      className={`px-2.5 py-1 shinobi-bevel-sm border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                          : 'bg-[#0c1326] border-white/10 text-slate-300 hover:border-emerald-400/45'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setLabState((p) => {
                      const nextDrawn = !p.katanaDrawn;
                      return {
                        ...p,
                        katanaDrawn: nextDrawn,
                        isParryingHold: nextDrawn ? p.isParryingHold : false,
                      };
                    })
                  }
                  className={`px-2.5 py-1 shinobi-bevel-sm border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    labState.katanaDrawn
                      ? 'bg-amber-400 text-slate-950 border-amber-300'
                      : 'bg-[#0c1326] border-white/10 text-slate-300 hover:border-amber-400/45'
                  }`}
                >
                  <Swords className="w-3 h-3 shrink-0" />
                  <span>{labState.katanaDrawn ? copy.katanaDrawn : copy.katanaSheathed}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setLabState((p) => ({
                      ...p,
                      isParryingHold: !p.isParryingHold,
                    }))
                  }
                  className={`px-2.5 py-1 shinobi-bevel-sm border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    labState.isParryingHold
                      ? 'bg-cyan-400/25 border-cyan-300 text-cyan-100'
                      : 'bg-[#0c1326] border-white/10 text-slate-300 hover:border-cyan-400/45'
                  }`}
                >
                  <Shield className="w-3 h-3 shrink-0" />
                  <span>{copy.parryHold}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setLabState((p) => ({
                      ...p,
                      armFlexTestActive: !p.armFlexTestActive,
                    }))
                  }
                  className={`px-2.5 py-1 shinobi-bevel-sm border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    labState.armFlexTestActive
                      ? 'bg-emerald-400 text-slate-950 border-emerald-300'
                      : 'bg-[#0c1326] border-white/10 text-slate-300 hover:border-emerald-400/45'
                  }`}
                >
                  <Activity className="w-3 h-3 shrink-0" />
                  <span>{copy.armFlexTest}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDockCollapsed(true)}
                  className="p-1.5 shinobi-bevel-sm bg-[#0c1326] hover:bg-slate-800 border border-white/10 text-slate-400 hover:text-white cursor-pointer shrink-0"
                  title={copy.collapseDock}
                  aria-label={copy.collapseDock}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Row 2: 1:1 Combat Actions (Combo 1-5, Stances, Parry, Finisher, Dodge, Shuriken) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 overflow-x-auto shinobi-no-scrollbar">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1 mr-0.5 whitespace-nowrap shrink-0">
                  <Zap className="w-3 h-3 text-amber-300" />
                  {copy.combatLabel}
                </span>

                <button
                  type="button"
                  onClick={() => triggerAction('combo_next')}
                  className="px-3 py-1 shinobi-bevel-sm border bg-amber-400/20 hover:bg-amber-400/35 border-amber-300 text-amber-100 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copy.comboNext}
                </button>

                {[0, 1, 2, 3, 4].map((step) => (
                  <button
                    key={step}
                    type="button"
                    onClick={() => triggerAction('combo_step', step)}
                    className={`w-7 py-1 shinobi-bevel-sm border text-[11px] font-mono font-bold tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      telemetry.isAttacking && telemetry.comboStep === step
                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                        : 'bg-[#0c1326] border-white/10 text-slate-300 hover:border-cyan-400/45'
                    }`}
                  >
                    {step + 1}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => triggerAction('stance_chudan')}
                  className="px-2.5 py-1 shinobi-bevel-sm border bg-[#0c1326] border-white/10 text-slate-300 hover:border-cyan-400/45 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copy.stanceChudan}
                </button>
                <button
                  type="button"
                  onClick={() => triggerAction('stance_jodan')}
                  className="px-2.5 py-1 shinobi-bevel-sm border bg-[#0c1326] border-white/10 text-slate-300 hover:border-cyan-400/45 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copy.stanceJodan}
                </button>
                <button
                  type="button"
                  onClick={() => triggerAction('stance_gedan')}
                  className="px-2.5 py-1 shinobi-bevel-sm border bg-[#0c1326] border-white/10 text-slate-300 hover:border-cyan-400/45 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copy.stanceGedan}
                </button>
                <button
                  type="button"
                  onClick={() => triggerAction('parry')}
                  className="px-2.5 py-1 shinobi-bevel-sm border bg-[#0c1326] border-white/10 text-slate-300 hover:border-cyan-400/45 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copy.parryStrike}
                </button>
                <button
                  type="button"
                  onClick={() => triggerAction('finisher_1')}
                  className="px-2.5 py-1 shinobi-bevel-sm border bg-[#0c1326] border-white/10 text-slate-300 hover:border-rose-400/45 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copy.finisher}
                </button>
                <button
                  type="button"
                  onClick={() => triggerAction('dodge_back')}
                  className="px-2.5 py-1 shinobi-bevel-sm border bg-[#0c1326] border-white/10 text-slate-300 hover:border-emerald-400/45 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copy.dodge}
                </button>
                <button
                  type="button"
                  onClick={() => triggerAction('shuriken')}
                  className="px-2.5 py-1 shinobi-bevel-sm border bg-[#0c1326] border-white/10 text-slate-300 hover:border-cyan-400/45 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copy.shuriken}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
