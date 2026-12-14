import React, { useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Crosshair,
  RotateCcw,
  Swords,
  Axis3d,
  Hand,
  Wand2,
  Bike,
  Footprints,
  Zap,
} from 'lucide-react';
import { Language } from '../game/localization';
import { CharacterLabViewport } from './CharacterLabViewport';
import { LabTelemetryReadout } from './NeonDriveCharacterRig';
import {
  cloneArmState,
  createInitialLabRigState,
  LAB_POSE_ORDER,
  LAB_POSE_PRESETS,
} from './labPoses';
import {
  ArmJointControlState,
  LabActionId,
  LabArmSide,
  LabGaitMode,
  LabPoseId,
  LabPropType,
  LabRigControlState,
} from './labTypes';

interface CharacterLabViewProps {
  currentLang: Language;
  onExitToMenu: () => void;
}

const LAB_COPY: Record<
  Language,
  {
    backToMenu: string;
    title: string;
    subtitle: string;
    resetCamera: string;
    resetPose: string;
    posesLabel: string;
    propLabel: string;
    gaitLabel: string;
    actionsLabel: string;
    propNone: string;
    propKatana: string;
    propStaff: string;
    propHandlebar: string;
    gaitStand: string;
    gaitWalk: string;
    gaitRun: string;
    gaitSpeed: string;
    actNone: string;
    actElbowTest: string;
    actJabCross: string;
    actHookElbow: string;
    actWizardCast: string;
    actKatanaCombo: string;
    rightArm: string;
    leftArm: string;
    axesToggle: string;
    ikToggle: string;
    collapseDock: string;
    expandDock: string;
    shoulderForward: string;
    shoulderAbduct: string;
    shoulderTwist: string;
    elbowBend: string;
    wristRoll: string;
    wristPitch: string;
    gripCurl: string;
    spineTwist: string;
    ikTargetX: string;
    ikTargetY: string;
    ikTargetZ: string;
    orbitHint: string;
    liveElbowR: string;
    liveElbowL: string;
    handlebarNote: string;
  }
> = {
  ru: {
    backToMenu: 'В меню',
    title: 'CHARACTER LAB',
    subtitle: 'Шарнирный риг Neon-Drive · Кинематика рук и походки',
    resetCamera: 'Камера',
    resetPose: 'Сброс',
    posesLabel: 'Позы',
    propLabel: 'Хват',
    gaitLabel: 'Движение',
    actionsLabel: 'Действия (и на ходу)',
    propNone: 'Кулак',
    propKatana: 'Катана',
    propStaff: 'Посох',
    propHandlebar: 'Руль байка',
    gaitStand: 'Стоит',
    gaitWalk: 'Ходьба',
    gaitRun: 'Бег',
    gaitSpeed: 'Скорость',
    actNone: 'Ручной',
    actElbowTest: 'Сгиб↔Разгиб',
    actJabCross: 'Джеб+Кросс',
    actHookElbow: 'Хук+Локоть',
    actWizardCast: 'Взмах посохом',
    actKatanaCombo: 'Удар катаной',
    rightArm: 'Правая рука',
    leftArm: 'Левая рука',
    axesToggle: 'Оси',
    ikToggle: 'Two-Bone IK',
    collapseDock: 'Свернуть панель',
    expandDock: 'Открыть управление',
    shoulderForward: 'Плечо вперёд',
    shoulderAbduct: 'Плечо вбок',
    shoulderTwist: 'Скрутка плеча',
    elbowBend: 'Сгиб локтя',
    wristRoll: 'Поворот кисти',
    wristPitch: 'Наклон кисти',
    gripCurl: 'Сжатие кулака',
    spineTwist: 'Скрутка торса',
    ikTargetX: 'IK Цель X',
    ikTargetY: 'IK Цель Y',
    ikTargetZ: 'IK Цель Z',
    orbitHint: 'ЛКМ: орбита · Колесо: зум · ПКМ: сдвиг',
    liveElbowR: 'Локоть П',
    liveElbowL: 'Л',
    handlebarNote: 'Обратная IK от руля к плечам: обе кисти жёстко зафиксированы на грипсах.',
  },
  en: {
    backToMenu: 'Menu',
    title: 'CHARACTER LAB',
    subtitle: 'Neon-Drive Articulated Rig · Arms & Locomotion Sandbox',
    resetCamera: 'Camera',
    resetPose: 'Reset',
    posesLabel: 'Poses',
    propLabel: 'Grip',
    gaitLabel: 'Gait',
    actionsLabel: 'Actions (On Move)',
    propNone: 'Fist',
    propKatana: 'Katana',
    propStaff: 'Staff',
    propHandlebar: 'Handlebar',
    gaitStand: 'Stand',
    gaitWalk: 'Walk',
    gaitRun: 'Run',
    gaitSpeed: 'Speed',
    actNone: 'Manual',
    actElbowTest: 'Flex↔Extend',
    actJabCross: 'Jab+Cross',
    actHookElbow: 'Hook+Elbow',
    actWizardCast: 'Staff Cast',
    actKatanaCombo: 'Katana Cut',
    rightArm: 'Right Arm',
    leftArm: 'Left Arm',
    axesToggle: 'Axes',
    ikToggle: 'Two-Bone IK',
    collapseDock: 'Collapse Dock',
    expandDock: 'Rig Controls',
    shoulderForward: 'Shoulder Fwd',
    shoulderAbduct: 'Shoulder Out',
    shoulderTwist: 'Shoulder Twist',
    elbowBend: 'Elbow Bend',
    wristRoll: 'Wrist Roll',
    wristPitch: 'Wrist Pitch',
    gripCurl: 'Fist Grip',
    spineTwist: 'Spine Twist',
    ikTargetX: 'IK Target X',
    ikTargetY: 'IK Target Y',
    ikTargetZ: 'IK Target Z',
    orbitHint: 'LMB: Orbit · Wheel: Zoom · RMB: Pan',
    liveElbowR: 'Elbow R',
    liveElbowL: 'L',
    handlebarNote: 'Inverse handlebar-to-shoulder IK: both fists lock flush onto the moto grips.',
  },
  zh: {
    backToMenu: '返回菜单',
    title: 'CHARACTER LAB',
    subtitle: 'Neon-Drive 关节骨骼 · 手臂与步态沙盒',
    resetCamera: '视角',
    resetPose: '重置',
    posesLabel: '姿势',
    propLabel: '握持',
    gaitLabel: '步态',
    actionsLabel: '动作（行进可用）',
    propNone: '空手拳',
    propKatana: '武士刀',
    propStaff: '法杖',
    propHandlebar: '摩托车把',
    gaitStand: '站立',
    gaitWalk: '行走',
    gaitRun: '奔跑',
    gaitSpeed: '速度',
    actNone: '手动',
    actElbowTest: '屈伸测试',
    actJabCross: '直拳连击',
    actHookElbow: '勾拳肘击',
    actWizardCast: '法杖挥击',
    actKatanaCombo: '武士刀斩',
    rightArm: '右手臂',
    leftArm: '左手臂',
    axesToggle: '轴线',
    ikToggle: '双骨 IK',
    collapseDock: '收起面板',
    expandDock: '展开控制',
    shoulderForward: '肩前抬',
    shoulderAbduct: '肩外展',
    shoulderTwist: '肩扭转',
    elbowBend: '肘弯曲',
    wristRoll: '腕旋转',
    wristPitch: '腕俯仰',
    gripCurl: '握拳度',
    spineTwist: '躯干扭转',
    ikTargetX: 'IK 目标 X',
    ikTargetY: 'IK 目标 Y',
    ikTargetZ: 'IK 目标 Z',
    orbitHint: '左键旋转 · 滚轮缩放 · 右键平移',
    liveElbowR: '右肘',
    liveElbowL: '左',
    handlebarNote: '反向车把 IK：双手紧贴握把锁定，随转向自然驱动双肘。',
  },
};

interface SliderRowProps {
  label: string;
  valueText: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  accent?: 'cyan' | 'amber' | 'emerald';
  onChange: (next: number) => void;
}

const SliderRow: React.FC<SliderRowProps> = ({
  label,
  valueText,
  value,
  min,
  max,
  step = 1,
  accent = 'cyan',
  onChange,
}) => (
  <label className="flex flex-col gap-1 min-w-0">
    <div className="flex items-center justify-between gap-2 text-[11px] leading-none">
      <span className="text-slate-300 truncate">{label}</span>
      <span
        className={`font-mono tabular-nums font-bold shrink-0 ${
          accent === 'amber'
            ? 'text-amber-300'
            : accent === 'emerald'
              ? 'text-emerald-300'
              : 'text-cyan-300'
        }`}
      >
        {valueText}
      </span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className={`w-full h-1.5 bg-slate-800 cursor-pointer ${
        accent === 'amber'
          ? 'accent-amber-400'
          : accent === 'emerald'
            ? 'accent-emerald-400'
            : 'accent-cyan-400'
      }`}
    />
  </label>
);

export const CharacterLabView: React.FC<CharacterLabViewProps> = ({
  currentLang,
  onExitToMenu,
}) => {
  const copy = LAB_COPY[currentLang] || LAB_COPY.ru;

  const [rigState, setRigState] = useState<LabRigControlState>(() =>
    createInitialLabRigState('chudan_guard')
  );
  const [activeSide, setActiveSide] = useState<LabArmSide>('right');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [resetCameraSignal, setResetCameraSignal] = useState(0);
  const [elbowTelemetry, setElbowTelemetry] = useState<LabTelemetryReadout>({
    rightElbowActualDeg: 68,
    leftElbowActualDeg: 68,
  });

  const selectPose = (poseId: LabPoseId) => {
    const preset = LAB_POSE_PRESETS[poseId];
    setRigState((prev) => ({
      ...prev,
      poseId,
      propType: preset.defaultProp,
      gaitMode: 'stand',
      actionId: 'none',
      rightArm: cloneArmState(preset.rightArm),
      leftArm: cloneArmState(preset.leftArm),
      spineTwistDeg: preset.spineTwistDeg,
      spineLeanDeg: preset.spineLeanDeg,
      useIKReachPreview: false,
    }));
  };

  const selectProp = (propType: LabPropType) => {
    setRigState((prev) => ({
      ...prev,
      propType,
      useIKReachPreview: propType === 'handlebar' ? false : prev.useIKReachPreview,
      actionId: propType === 'handlebar' ? 'none' : prev.actionId,
      rightArm: {
        ...prev.rightArm,
        gripCurl: propType === 'none' ? (prev.poseId === 'a_pose' ? 0.15 : 1.0) : 1.0,
      },
    }));
  };

  const selectGait = (gaitMode: LabGaitMode) => {
    setRigState((prev) => ({
      ...prev,
      gaitMode,
      propType: prev.propType === 'handlebar' && gaitMode !== 'stand' ? 'katana' : prev.propType,
      useIKReachPreview: false,
    }));
  };

  const triggerAction = (actionId: LabActionId) => {
    setRigState((prev) => {
      // Automatically ensure matching prop if staff cast / katana combo / boxing chosen
      let nextProp = prev.propType;
      if (actionId === 'wizard_cast') nextProp = 'staff';
      else if (actionId === 'katana_combo') nextProp = 'katana';
      else if (actionId === 'jab_cross' || actionId === 'hook_elbow') nextProp = 'none';
      else if (nextProp === 'handlebar') nextProp = 'none';

      return {
        ...prev,
        propType: nextProp,
        actionId,
        actionTriggerSeq: prev.actionTriggerSeq + 1,
        useIKReachPreview: false,
      };
    });
  };

  const updateActiveArm = <K extends keyof ArmJointControlState>(
    field: K,
    value: ArmJointControlState[K]
  ) => {
    setRigState((prev) => {
      const armKey = activeSide === 'right' ? 'rightArm' : 'leftArm';
      return {
        ...prev,
        actionId: 'none',
        useIKReachPreview:
          activeSide === 'right' &&
          (field === 'shoulderForwardDeg' ||
            field === 'shoulderAbductDeg' ||
            field === 'shoulderTwistDeg' ||
            field === 'elbowBendDeg')
            ? false
            : prev.useIKReachPreview,
        [armKey]: {
          ...prev[armKey],
          [field]: value,
        },
      };
    });
  };

  const activeArm = activeSide === 'right' ? rigState.rightArm : rigState.leftArm;
  const poseLabel = (id: LabPoseId) => {
    const p = LAB_POSE_PRESETS[id];
    if (currentLang === 'en') return p.labelEn;
    if (currentLang === 'zh') return p.labelZh;
    return p.labelRu;
  };

  const propButtons: { id: LabPropType; label: string; Icon: React.FC<{ className?: string }> }[] = [
    { id: 'none', label: copy.propNone, Icon: Hand },
    { id: 'katana', label: copy.propKatana, Icon: Swords },
    { id: 'staff', label: copy.propStaff, Icon: Wand2 },
    { id: 'handlebar', label: copy.propHandlebar, Icon: Bike },
  ];

  const gaitButtons: { id: LabGaitMode; label: string }[] = [
    { id: 'stand', label: copy.gaitStand },
    { id: 'walk', label: copy.gaitWalk },
    { id: 'run', label: copy.gaitRun },
  ];

  const actionButtons: { id: LabActionId; label: string }[] = [
    { id: 'none', label: copy.actNone },
    { id: 'elbow_test', label: copy.actElbowTest },
    { id: 'jab_cross', label: copy.actJabCross },
    { id: 'hook_elbow', label: copy.actHookElbow },
    { id: 'wizard_cast', label: copy.actWizardCast },
    { id: 'katana_combo', label: copy.actKatanaCombo },
  ];

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#060913] text-slate-100 select-none">
      {/* Full-bleed Empty 3D Studio Canvas with Single Character */}
      <CharacterLabViewport
        rigState={rigState}
        resetCameraSignal={resetCameraSignal}
        onElbowReadout={setElbowTelemetry}
      />

      {/* Minimal Top-Left Bar */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 pointer-events-none">
        <button
          type="button"
          onClick={onExitToMenu}
          className="pointer-events-auto h-9 px-3.5 shinobi-bevel-sm bg-[#090f1e]/95 hover:bg-[#111c36] border border-cyan-500/35 text-slate-100 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span>{copy.backToMenu}</span>
        </button>

        <div className="px-3.5 py-1.5 shinobi-bevel-sm bg-[#090f1e]/92 border border-white/10 flex items-center gap-3">
          <div>
            <div className="font-shinobi text-xs sm:text-sm tracking-wider text-white leading-tight whitespace-nowrap">
              {copy.title}
            </div>
            <div className="text-[10px] text-slate-400 leading-tight whitespace-nowrap hidden sm:block">
              {copy.subtitle}
            </div>
          </div>
          <div className="flex items-center gap-2 pl-2.5 border-l border-white/10 text-[11px] font-mono tabular-nums whitespace-nowrap">
            <span className="text-cyan-300">
              {copy.liveElbowR}: {Math.round(elbowTelemetry.rightElbowActualDeg)}°
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300">
              {copy.liveElbowL}: {Math.round(elbowTelemetry.leftElbowActualDeg)}°
            </span>
          </div>
        </div>
      </div>

      {/* Minimal Top-Right Camera & Reset */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-2">
        <span className="hidden lg:inline-block px-2.5 py-1.5 shinobi-bevel-sm bg-[#090f1e]/85 border border-white/10 text-[10px] font-mono text-slate-300 whitespace-nowrap">
          {copy.orbitHint}
        </span>

        <button
          type="button"
          onClick={() => setResetCameraSignal((n) => n + 1)}
          className="h-9 px-3 shinobi-bevel-sm bg-[#090f1e]/95 hover:bg-[#111c36] border border-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Crosshair className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
          <span>{copy.resetCamera}</span>
        </button>

        <button
          type="button"
          onClick={() => selectPose(rigState.poseId)}
          className="h-9 px-3 shinobi-bevel-sm bg-[#090f1e]/95 hover:bg-[#111c36] border border-white/15 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          <span>{copy.resetPose}</span>
        </button>
      </div>

      {/* Bottom Collapsible Rigging & Biomechanics Dock */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[calc(100%-24px)] max-w-5xl">
        {dockCollapsed ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setDockCollapsed(false)}
              className="h-9 px-4 shinobi-bevel bg-[#090f1e]/95 hover:bg-[#111c36] border border-cyan-500/40 text-cyan-200 text-xs font-bold flex items-center gap-2 shadow-lg cursor-pointer whitespace-nowrap"
            >
              <ChevronUp className="w-4 h-4 shrink-0" />
              <span>{copy.expandDock}</span>
            </button>
          </div>
        ) : (
          <div className="shinobi-panel bg-[#070b16]/95 border border-cyan-500/25 px-4 py-2.5 shadow-[0_20px_60px_rgba(0,0,0,0.85)] flex flex-col gap-2">
            {/* Row 1: Poses + Gripped Prop + Studio Toggles + Collapse */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-cyan-500/15">
              <div className="flex items-center gap-1.5 overflow-x-auto shinobi-no-scrollbar">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mr-0.5 whitespace-nowrap">
                  {copy.posesLabel}
                </span>
                {LAB_POSE_ORDER.map((id) => {
                  const active = rigState.poseId === id && rigState.actionId === 'none';
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => selectPose(id)}
                      className={`px-2 py-1 shinobi-bevel-sm border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                          : 'bg-[#0c1326] border-white/10 text-slate-300 hover:border-cyan-400/45'
                      }`}
                    >
                      {poseLabel(id)}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setRigState((p) => ({ ...p, showBoneAxes: !p.showBoneAxes }))
                  }
                  className={`px-2.5 py-1 shinobi-bevel-sm border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
                    rigState.showBoneAxes
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-[#0c1326] border-white/10 text-slate-400'
                  }`}
                >
                  <Axis3d className="w-3 h-3 shrink-0" />
                  <span>{copy.axesToggle}</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setRigState((p) => ({
                      ...p,
                      propType: p.propType === 'handlebar' ? 'katana' : p.propType,
                      actionId: 'none',
                      useIKReachPreview: !p.useIKReachPreview,
                    }))
                  }
                  className={`px-2.5 py-1 shinobi-bevel-sm border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                    rigState.useIKReachPreview
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-[#0c1326] border-white/10 text-slate-400'
                  }`}
                >
                  {copy.ikToggle}
                </button>

                <button
                  type="button"
                  onClick={() => setDockCollapsed(true)}
                  className="p-1.5 shinobi-bevel-sm bg-[#0c1326] hover:bg-slate-800 border border-white/10 text-slate-400 hover:text-white cursor-pointer"
                  title={copy.collapseDock}
                  aria-label={copy.collapseDock}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Row 2: Prop Grip Selector + Gait (Stand/Walk/Run + Speed) + Strike/Elbow Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-cyan-500/15">
              {/* Prop Grip Selector */}
              <div className="flex items-center gap-1 overflow-x-auto shinobi-no-scrollbar">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mr-0.5 whitespace-nowrap">
                  {copy.propLabel}
                </span>
                {propButtons.map(({ id, label, Icon }) => {
                  const active = rigState.propType === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => selectProp(id)}
                      className={`px-2 py-1 shinobi-bevel-sm border text-[11px] font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-amber-400 text-slate-950 border-amber-300'
                          : 'bg-[#0c1326] border-white/10 text-slate-300 hover:border-amber-400/45'
                      }`}
                    >
                      <Icon className="w-3 h-3 shrink-0" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Gait Selector + Speed Slider */}
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1 whitespace-nowrap">
                  <Footprints className="w-3 h-3 text-emerald-300" />
                  {copy.gaitLabel}
                </span>
                <div className="inline-flex p-0.5 shinobi-bevel-sm bg-[#04070f] border border-white/10">
                  {gaitButtons.map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => selectGait(g.id)}
                      className={`px-2.5 py-0.5 text-[11px] font-bold shinobi-bevel-sm transition-colors cursor-pointer whitespace-nowrap ${
                        rigState.gaitMode === g.id
                          ? 'bg-emerald-400 text-slate-950'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
                {rigState.gaitMode !== 'stand' && (
                  <div className="w-28">
                    <SliderRow
                      label={copy.gaitSpeed}
                      valueText={`${rigState.gaitSpeed.toFixed(1)}x`}
                      value={rigState.gaitSpeed}
                      min={0.4}
                      max={1.6}
                      step={0.1}
                      accent="emerald"
                      onChange={(v) => setRigState((p) => ({ ...p, gaitSpeed: v }))}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Row 3: Dynamic Actions (Cyber-Cats, Wizard-War, Neon-Drive Elbow Flex/Extend) */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-cyan-500/15">
              <div className="flex items-center gap-1.5 overflow-x-auto shinobi-no-scrollbar">
                <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1 mr-0.5 whitespace-nowrap">
                  <Zap className="w-3 h-3 text-cyan-300" />
                  {copy.actionsLabel}
                </span>
                {actionButtons.map((act) => {
                  const active = rigState.actionId === act.id;
                  return (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => triggerAction(act.id)}
                      className={`px-2.5 py-1 shinobi-bevel-sm border text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-cyan-400/25 border-cyan-300 text-cyan-100'
                          : 'bg-[#0c1326] border-white/10 text-slate-300 hover:border-cyan-400/45'
                      }`}
                    >
                      {act.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Row 4: Arm Selector + Joint / IK Sliders (or Handlebar Info Banner) */}
            {rigState.propType === 'handlebar' ? (
              <div className="py-1.5 px-3 shinobi-bevel-sm bg-amber-500/10 border border-amber-400/30 text-xs text-amber-200 flex items-center justify-between gap-3">
                <span>{copy.handlebarNote}</span>
                <span className="font-mono text-[11px] tabular-nums text-amber-300 shrink-0">
                  L: {Math.round(elbowTelemetry.leftElbowActualDeg)}° · R: {Math.round(elbowTelemetry.rightElbowActualDeg)}°
                </span>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex p-0.5 shinobi-bevel-sm bg-[#04070f] border border-white/10">
                    <button
                      type="button"
                      onClick={() => setActiveSide('right')}
                      className={`px-3 py-0.5 text-[11px] font-bold shinobi-bevel-sm transition-colors cursor-pointer whitespace-nowrap ${
                        activeSide === 'right'
                          ? 'bg-cyan-400 text-slate-950'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {copy.rightArm}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveSide('left')}
                      className={`px-3 py-0.5 text-[11px] font-bold shinobi-bevel-sm transition-colors cursor-pointer whitespace-nowrap ${
                        activeSide === 'left'
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {copy.leftArm}
                    </button>
                  </div>

                  <div className="w-44 sm:w-56">
                    <SliderRow
                      label={copy.spineTwist}
                      valueText={`${Math.round(rigState.spineTwistDeg)}°`}
                      value={rigState.spineTwistDeg}
                      min={-55}
                      max={55}
                      accent="amber"
                      onChange={(v) =>
                        setRigState((p) => ({ ...p, actionId: 'none', spineTwistDeg: v }))
                      }
                    />
                  </div>
                </div>

                {rigState.useIKReachPreview && activeSide === 'right' ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-x-4 gap-y-2">
                    <SliderRow
                      label={copy.ikTargetX}
                      valueText={`${rigState.ikOffsetX.toFixed(2)}m`}
                      value={rigState.ikOffsetX}
                      min={-0.38}
                      max={0.42}
                      step={0.01}
                      accent="amber"
                      onChange={(v) => setRigState((p) => ({ ...p, ikOffsetX: v }))}
                    />
                    <SliderRow
                      label={copy.ikTargetY}
                      valueText={`${rigState.ikOffsetY.toFixed(2)}m`}
                      value={rigState.ikOffsetY}
                      min={-0.52}
                      max={0.48}
                      step={0.01}
                      accent="amber"
                      onChange={(v) => setRigState((p) => ({ ...p, ikOffsetY: v }))}
                    />
                    <SliderRow
                      label={copy.ikTargetZ}
                      valueText={`${rigState.ikOffsetZ.toFixed(2)}m`}
                      value={rigState.ikOffsetZ}
                      min={-0.25}
                      max={0.55}
                      step={0.01}
                      accent="amber"
                      onChange={(v) => setRigState((p) => ({ ...p, ikOffsetZ: v }))}
                    />
                    <SliderRow
                      label={copy.wristRoll}
                      valueText={`${Math.round(activeArm.wristRollDeg)}°`}
                      value={activeArm.wristRollDeg}
                      min={-110}
                      max={110}
                      onChange={(v) => updateActiveArm('wristRollDeg', v)}
                    />
                    <SliderRow
                      label={copy.wristPitch}
                      valueText={`${Math.round(activeArm.wristPitchDeg)}°`}
                      value={activeArm.wristPitchDeg}
                      min={-75}
                      max={75}
                      onChange={(v) => updateActiveArm('wristPitchDeg', v)}
                    />
                    <SliderRow
                      label={copy.gripCurl}
                      valueText={`${Math.round(activeArm.gripCurl * 100)}%`}
                      value={activeArm.gripCurl}
                      min={0}
                      max={1}
                      step={0.02}
                      onChange={(v) => updateActiveArm('gripCurl', v)}
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-x-3.5 gap-y-2">
                    <SliderRow
                      label={copy.shoulderForward}
                      valueText={`${Math.round(activeArm.shoulderForwardDeg)}°`}
                      value={activeArm.shoulderForwardDeg}
                      min={-75}
                      max={175}
                      accent={activeSide === 'left' ? 'amber' : 'cyan'}
                      onChange={(v) => updateActiveArm('shoulderForwardDeg', v)}
                    />
                    <SliderRow
                      label={copy.shoulderAbduct}
                      valueText={`${Math.round(activeArm.shoulderAbductDeg)}°`}
                      value={activeArm.shoulderAbductDeg}
                      min={-20}
                      max={145}
                      accent={activeSide === 'left' ? 'amber' : 'cyan'}
                      onChange={(v) => updateActiveArm('shoulderAbductDeg', v)}
                    />
                    <SliderRow
                      label={copy.shoulderTwist}
                      valueText={`${Math.round(activeArm.shoulderTwistDeg)}°`}
                      value={activeArm.shoulderTwistDeg}
                      min={-105}
                      max={105}
                      accent={activeSide === 'left' ? 'amber' : 'cyan'}
                      onChange={(v) => updateActiveArm('shoulderTwistDeg', v)}
                    />
                    <SliderRow
                      label={copy.elbowBend}
                      valueText={`${Math.round(activeArm.elbowBendDeg)}°`}
                      value={activeArm.elbowBendDeg}
                      min={4}
                      max={138}
                      accent={activeSide === 'left' ? 'amber' : 'cyan'}
                      onChange={(v) => updateActiveArm('elbowBendDeg', v)}
                    />
                    <SliderRow
                      label={copy.wristRoll}
                      valueText={`${Math.round(activeArm.wristRollDeg)}°`}
                      value={activeArm.wristRollDeg}
                      min={-110}
                      max={110}
                      accent={activeSide === 'left' ? 'amber' : 'cyan'}
                      onChange={(v) => updateActiveArm('wristRollDeg', v)}
                    />
                    <SliderRow
                      label={copy.wristPitch}
                      valueText={`${Math.round(activeArm.wristPitchDeg)}°`}
                      value={activeArm.wristPitchDeg}
                      min={-75}
                      max={75}
                      accent={activeSide === 'left' ? 'amber' : 'cyan'}
                      onChange={(v) => updateActiveArm('wristPitchDeg', v)}
                    />
                    <SliderRow
                      label={copy.gripCurl}
                      valueText={`${Math.round(activeArm.gripCurl * 100)}%`}
                      value={activeArm.gripCurl}
                      min={0}
                      max={1}
                      step={0.02}
                      accent={activeSide === 'left' ? 'amber' : 'cyan'}
                      onChange={(v) => updateActiveArm('gripCurl', v)}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
