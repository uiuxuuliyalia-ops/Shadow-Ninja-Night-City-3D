/**
 * HeroArmKinematics: Direct-Joint Shoulder, Pure 1-Axis Elbow Flexion/Extension,
 * Clamped Wrist, Tight Fist Grip, and Katana Slash Choreography for Hero 2.0 (hero.glb).
 *
 * Built from scratch by porting Character Lab's proven NeonDriveCharacterRig joint model
 * onto Hero 2.0's calibrated T-pose bone frames (clavicle -> upperarm -> lowerarm -> hand).
 * Zero Two-Bone wrist target locking, zero post-mixer elbow twist, and seamless layering
 * over Idle / Walk / Sprint / Jump leg locomotion.
 */

import * as THREE from 'three';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export type HeroKatanaStance = 'chudan' | 'jodan' | 'gedan' | 'hasso' | 'waki';

export interface HeroArmJointState {
  /** Forward shoulder lift in degrees (-75..175; + lifts arm toward +Z / overhead) */
  shoulderForwardDeg: number;
  /** Lateral shoulder abduction in degrees (-25..150; + lifts arm outward away from torso) */
  shoulderAbductDeg: number;
  /** Axial humerus twist in degrees (-105..105; + twists inward across chest) */
  shoulderTwistDeg: number;
  /** Pure 1-axis elbow hinge flexion in degrees (4..138; bends forearm forward) */
  elbowBendDeg: number;
  /** Forearm / wrist pronation-supination roll in degrees (-110..110) */
  wristRollDeg: number;
  /** Wrist flexion/extension pitch in degrees (-55..55) */
  wristPitchDeg: number;
  /** Wrist radial/ulnar yaw in degrees (-45..45) */
  wristYawDeg: number;
  /** Finger curl factor (0 = open palm, 1 = tight pocket fist around grip) */
  gripCurl: number;
}

export interface HeroArmBodyPose {
  rightArm: HeroArmJointState;
  leftArm: HeroArmJointState;
  spineTwistDeg: number;
  spineLeanDeg: number;
  hipYawRad: number;
  lungeAmount: number;
  pelvisBob: number;
  stanceSide: 1 | -1;
}

export interface HeroBoneArmRest {
  calibrated: boolean;
  qHangUpperPivot: THREE.Quaternion;
  qHangForePivot: THREE.Quaternion;
  qHangHandPivot: THREE.Quaternion;
  qHangClavPivot: THREE.Quaternion;
}

export interface HeroArmRigCalibration {
  right: HeroBoneArmRest;
  left: HeroBoneArmRest;
}

export interface HeroArmControllerRuntime {
  curRight: HeroArmJointState;
  curLeft: HeroArmJointState;
  effRight: HeroArmJointState;
  effLeft: HeroArmJointState;
  curSpineTwistDeg: number;
  curSpineLeanDeg: number;
  gaitPhase: number;
  lastMeasuredRightElbowDeg: number;
  lastMeasuredLeftElbowDeg: number;
  targetPose: HeroArmBodyPose;
}

export interface HeroLabArmMode {
  flexExtendTest: boolean;
  flexTargetDeg: number;
  deepCombatSwing: boolean;
}

export interface HeroArmEvalInput {
  dt: number;
  animTime: number;
  speed: number;
  grounded: boolean;
  isSprinting: boolean;
  isInCombat: boolean;
  isParrying: boolean;
  stance: HeroKatanaStance;
  isStriking: boolean;
  isRiposte: boolean;
  isFinisher: boolean;
  isAirJuggle: boolean;
  strikeStep: number;
  strikeProgress: number;
  isHolstering: boolean;
  holsterProgress: number;
  /** Character Lab 2 isolated mode: live elbow flex/extend test (disabled in game) */
  isLabFlexExtendTest?: boolean;
  labFlexTargetDeg?: number;
  /** Character Lab 2 isolated mode: deep shoulder windup + full 6°..134° elbow strikes */
  useDeepLabStrike?: boolean;
}

function makeEmptyArm(): HeroArmJointState {
  return {
    shoulderForwardDeg: 10,
    shoulderAbductDeg: 10,
    shoulderTwistDeg: 12,
    elbowBendDeg: 36,
    wristRollDeg: 0,
    wristPitchDeg: 0,
    wristYawDeg: 0,
    gripCurl: 0.9,
  };
}

export function createHeroArmControllerRuntime(): HeroArmControllerRuntime {
  const chudanR = STANCE_PRESETS.chudan.rightArm;
  const chudanL = STANCE_PRESETS.chudan.leftArm;
  return {
    curRight: { ...chudanR },
    curLeft: { ...chudanL },
    effRight: { ...chudanR },
    effLeft: { ...chudanL },
    curSpineTwistDeg: 18,
    curSpineLeanDeg: 9,
    gaitPhase: 0,
    lastMeasuredRightElbowDeg: 68,
    lastMeasuredLeftElbowDeg: 68,
    targetPose: {
      rightArm: makeEmptyArm(),
      leftArm: makeEmptyArm(),
      spineTwistDeg: 18,
      spineLeanDeg: 9,
      hipYawRad: -0.18,
      lungeAmount: 0.24,
      pelvisBob: -0.02,
      stanceSide: 1,
    },
  };
}

/** Cyber-Cats / Character Lab overlapping smooth strike envelope */
export function pulseWindow(t: number, start: number, end: number): number {
  if (t <= start || t >= end) return 0;
  const u = (t - start) / Math.max(0.0001, end - start);
  return Math.pow(Math.sin(u * Math.PI), 0.72);
}

function easeInOutQuad(t: number): number {
  const x = THREE.MathUtils.clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function copyArm(dst: HeroArmJointState, src: HeroArmJointState) {
  dst.shoulderForwardDeg = src.shoulderForwardDeg;
  dst.shoulderAbductDeg = src.shoulderAbductDeg;
  dst.shoulderTwistDeg = src.shoulderTwistDeg;
  dst.elbowBendDeg = src.elbowBendDeg;
  dst.wristRollDeg = src.wristRollDeg;
  dst.wristPitchDeg = src.wristPitchDeg;
  dst.wristYawDeg = src.wristYawDeg;
  dst.gripCurl = src.gripCurl;
}

function dampArm(cur: HeroArmJointState, target: HeroArmJointState, lambda: number, dt: number) {
  cur.shoulderForwardDeg = THREE.MathUtils.damp(cur.shoulderForwardDeg, target.shoulderForwardDeg, lambda, dt);
  cur.shoulderAbductDeg = THREE.MathUtils.damp(cur.shoulderAbductDeg, target.shoulderAbductDeg, lambda, dt);
  cur.shoulderTwistDeg = THREE.MathUtils.damp(cur.shoulderTwistDeg, target.shoulderTwistDeg, lambda, dt);
  cur.elbowBendDeg = THREE.MathUtils.damp(cur.elbowBendDeg, target.elbowBendDeg, lambda, dt);
  cur.wristRollDeg = THREE.MathUtils.damp(cur.wristRollDeg, target.wristRollDeg, lambda, dt);
  cur.wristPitchDeg = THREE.MathUtils.damp(cur.wristPitchDeg, target.wristPitchDeg, lambda, dt);
  cur.wristYawDeg = THREE.MathUtils.damp(cur.wristYawDeg, target.wristYawDeg, lambda, dt);
  cur.gripCurl = THREE.MathUtils.damp(cur.gripCurl, target.gripCurl, 22, dt);
}

function lerpArm(
  dst: HeroArmJointState,
  a: HeroArmJointState,
  b: HeroArmJointState,
  t: number
) {
  dst.shoulderForwardDeg = THREE.MathUtils.lerp(a.shoulderForwardDeg, b.shoulderForwardDeg, t);
  dst.shoulderAbductDeg = THREE.MathUtils.lerp(a.shoulderAbductDeg, b.shoulderAbductDeg, t);
  dst.shoulderTwistDeg = THREE.MathUtils.lerp(a.shoulderTwistDeg, b.shoulderTwistDeg, t);
  dst.elbowBendDeg = THREE.MathUtils.lerp(a.elbowBendDeg, b.elbowBendDeg, t);
  dst.wristRollDeg = THREE.MathUtils.lerp(a.wristRollDeg, b.wristRollDeg, t);
  dst.wristPitchDeg = THREE.MathUtils.lerp(a.wristPitchDeg, b.wristPitchDeg, t);
  dst.wristYawDeg = THREE.MathUtils.lerp(a.wristYawDeg, b.wristYawDeg, t);
  dst.gripCurl = THREE.MathUtils.lerp(a.gripCurl, b.gripCurl, t);
}

const STANCE_PRESETS: Record<
  HeroKatanaStance,
  {
    rightArm: HeroArmJointState;
    leftArm: HeroArmJointState;
    spineTwistDeg: number;
    spineLeanDeg: number;
    hipYawRad: number;
    lungeAmount: number;
    stanceSide: 1 | -1;
  }
> = {
  // Exact Character Lab Chudan Guard (bent 68° elbow, raised blade forward/up, tight pocket fist)
  chudan: {
    spineTwistDeg: 18,
    spineLeanDeg: 9,
    hipYawRad: -0.18,
    lungeAmount: 0.28,
    stanceSide: 1,
    rightArm: {
      shoulderForwardDeg: 38,
      shoulderAbductDeg: 10,
      shoulderTwistDeg: 14,
      elbowBendDeg: 68,
      wristRollDeg: -10,
      wristPitchDeg: -16,
      wristYawDeg: -4,
      gripCurl: 1.0,
    },
    leftArm: {
      shoulderForwardDeg: 24,
      shoulderAbductDeg: 14,
      shoulderTwistDeg: 20,
      elbowBendDeg: 70,
      wristRollDeg: 12,
      wristPitchDeg: -4,
      wristYawDeg: 0,
      gripCurl: 0.72,
    },
  },
  // Exact Character Lab Jodan High Guard
  jodan: {
    spineTwistDeg: 24,
    spineLeanDeg: -4,
    hipYawRad: -0.16,
    lungeAmount: 0.24,
    stanceSide: -1,
    rightArm: {
      shoulderForwardDeg: 126,
      shoulderAbductDeg: 24,
      shoulderTwistDeg: 20,
      elbowBendDeg: 88,
      wristRollDeg: 8,
      wristPitchDeg: -14,
      wristYawDeg: 0,
      gripCurl: 1.0,
    },
    leftArm: {
      shoulderForwardDeg: 34,
      shoulderAbductDeg: 24,
      shoulderTwistDeg: 22,
      elbowBendDeg: 62,
      wristRollDeg: 0,
      wristPitchDeg: 4,
      wristYawDeg: 0,
      gripCurl: 0.65,
    },
  },
  // Low Gedan Guard
  gedan: {
    spineTwistDeg: 14,
    spineLeanDeg: 7,
    hipYawRad: -0.18,
    lungeAmount: 0.24,
    stanceSide: 1,
    rightArm: {
      shoulderForwardDeg: 28,
      shoulderAbductDeg: 14,
      shoulderTwistDeg: 18,
      elbowBendDeg: 34,
      wristRollDeg: -6,
      wristPitchDeg: 36,
      wristYawDeg: 0,
      gripCurl: 1.0,
    },
    leftArm: {
      shoulderForwardDeg: 18,
      shoulderAbductDeg: 16,
      shoulderTwistDeg: 24,
      elbowBendDeg: 58,
      wristRollDeg: 8,
      wristPitchDeg: 4,
      wristYawDeg: 0,
      gripCurl: 0.65,
    },
  },
  // High Hasso / Parry Guard
  hasso: {
    spineTwistDeg: 28,
    spineLeanDeg: 4,
    hipYawRad: -0.28,
    lungeAmount: 0.28,
    stanceSide: -1,
    rightArm: {
      shoulderForwardDeg: 92,
      shoulderAbductDeg: 34,
      shoulderTwistDeg: 8,
      elbowBendDeg: 98,
      wristRollDeg: -18,
      wristPitchDeg: -12,
      wristYawDeg: 0,
      gripCurl: 1.0,
    },
    leftArm: {
      shoulderForwardDeg: 48,
      shoulderAbductDeg: 22,
      shoulderTwistDeg: 34,
      elbowBendDeg: 82,
      wristRollDeg: 14,
      wristPitchDeg: 6,
      wristYawDeg: 0,
      gripCurl: 0.72,
    },
  },
  // Retracted Waki-Gamae Flank Guard
  waki: {
    spineTwistDeg: 34,
    spineLeanDeg: 8,
    hipYawRad: -0.34,
    lungeAmount: 0.30,
    stanceSide: -1,
    rightArm: {
      shoulderForwardDeg: -26,
      shoulderAbductDeg: 26,
      shoulderTwistDeg: -16,
      elbowBendDeg: 54,
      wristRollDeg: -18,
      wristPitchDeg: 18,
      wristYawDeg: 0,
      gripCurl: 1.0,
    },
    leftArm: {
      shoulderForwardDeg: 24,
      shoulderAbductDeg: 20,
      shoulderTwistDeg: 28,
      elbowBendDeg: 66,
      wristRollDeg: 10,
      wristPitchDeg: 6,
      wristYawDeg: 0,
      gripCurl: 0.68,
    },
  },
};

const RELAXED_HOLSTER_RIGHT: HeroArmJointState = {
  shoulderForwardDeg: 8,
  shoulderAbductDeg: 14,
  shoulderTwistDeg: 10,
  elbowBendDeg: 34,
  wristRollDeg: 0,
  wristPitchDeg: 12,
  wristYawDeg: 0,
  gripCurl: 0.85,
};

const RELAXED_HOLSTER_LEFT: HeroArmJointState = {
  shoulderForwardDeg: 6,
  shoulderAbductDeg: 14,
  shoulderTwistDeg: 8,
  elbowBendDeg: 28,
  wristRollDeg: 0,
  wristPitchDeg: 0,
  wristYawDeg: 0,
  gripCurl: 0.35,
};

/**
 * Evaluates Layer 1 (Stance / Walk / Sprint) + Layer 2 (Character Lab Katana Slash
 * with deep elbow windup ~94° -> extension ~20° -> smooth Chudan return) seamlessly,
 * both stationary and on the move without interrupting leg gait.
 */
export function evaluateHeroArmPose(
  runtime: HeroArmControllerRuntime,
  input: HeroArmEvalInput
): void {
  const safeDt = Math.min(Math.max(input.dt, 0.001), 0.05);
  const breath = Math.sin(input.animTime * 2.2);
  const out = runtime.targetPose;

  // ---------------------------------------------------------------------------
  // LAYER 1: BASE POSTURE & LOCOMOTION ARMS (Chudan Stance, Walk, Energetic Run)
  // ---------------------------------------------------------------------------
  const effectiveStance: HeroKatanaStance = input.isParrying ? 'hasso' : input.stance;
  const preset = STANCE_PRESETS[effectiveStance];

  copyArm(out.rightArm, preset.rightArm);
  copyArm(out.leftArm, preset.leftArm);
  out.spineTwistDeg = preset.spineTwistDeg;
  out.spineLeanDeg = preset.spineLeanDeg + breath * 1.1;
  out.hipYawRad = preset.hipYawRad;
  out.lungeAmount = preset.lungeAmount;
  out.pelvisBob = -0.022 + breath * 0.004;
  out.stanceSide = preset.stanceSide;

  // Breathing micro-motion in stationary guard
  out.rightArm.elbowBendDeg += breath * 1.6;
  out.rightArm.shoulderForwardDeg += breath * 1.2;

  const isMoving = input.grounded && input.speed > 0.32;
  if (isMoving && !input.isStriking) {
    if (input.isSprinting) {
      // Character Lab energetic sprint arm swing: elbows bent crisply 76°..108°!
      const rateScale = THREE.MathUtils.clamp(input.speed / 9.0, 0.85, 1.35);
      runtime.gaitPhase += safeDt * 7.8 * rateScale;
      const s = Math.sin(runtime.gaitPhase);
      const swingDeg = 42 * Math.min(1.25, 0.8 + rateScale * 0.3);

      // Right arm holds katana angled cleanly at chest-side while pumping elbow 76°..108°
      out.rightArm.shoulderForwardDeg = 18 - s * swingDeg * 0.72;
      out.rightArm.shoulderAbductDeg = 16;
      out.rightArm.shoulderTwistDeg = 18;
      out.rightArm.elbowBendDeg = 76 + Math.max(0, -s) * 32;
      out.rightArm.wristPitchDeg = 12;
      out.rightArm.wristRollDeg = -8;
      out.rightArm.wristYawDeg = 0;
      out.rightArm.gripCurl = 1.0;

      // Left arm matches athletic runner pump (76°..108°)
      out.leftArm.shoulderForwardDeg = 18 + s * swingDeg;
      out.leftArm.shoulderAbductDeg = 14;
      out.leftArm.shoulderTwistDeg = 12;
      out.leftArm.elbowBendDeg = 76 + Math.max(0, s) * 32;
      out.leftArm.wristPitchDeg = 0;
      out.leftArm.wristRollDeg = 8;
      out.leftArm.wristYawDeg = 0;
      out.leftArm.gripCurl = 0.88;

      out.spineTwistDeg = -s * 12;
      out.spineLeanDeg = 10;
      out.hipYawRad = 0;
      out.lungeAmount = 0;
      out.pelvisBob = 0;
    } else {
      // Character Lab combat walk swing: relaxed bent elbows 34°..58°
      const rateScale = THREE.MathUtils.clamp(input.speed / 3.4, 0.85, 1.28);
      runtime.gaitPhase += safeDt * 4.6 * rateScale;
      const s = Math.sin(runtime.gaitPhase);
      const swingDeg = 24 * Math.min(1.25, rateScale);

      out.rightArm.shoulderForwardDeg = 24 - s * swingDeg * 0.68;
      out.rightArm.shoulderAbductDeg = 14;
      out.rightArm.shoulderTwistDeg = 16;
      out.rightArm.elbowBendDeg = 36 + Math.max(0, -s) * 24;
      out.rightArm.wristPitchDeg = 14;
      out.rightArm.wristRollDeg = -6;
      out.rightArm.gripCurl = 1.0;

      out.leftArm.shoulderForwardDeg = 12 + s * swingDeg;
      out.leftArm.shoulderAbductDeg = 14;
      out.leftArm.shoulderTwistDeg = 12;
      out.leftArm.elbowBendDeg = 28 + Math.max(0, s) * 24;
      out.leftArm.wristRollDeg = 6;
      out.leftArm.gripCurl = 0.72;

      out.spineTwistDeg = -s * 8;
      out.spineLeanDeg = 4;
      out.hipYawRad = 0;
      out.lungeAmount = 0;
      out.pelvisBob = 0;
    }
  } else if (!input.grounded && !input.isStriking) {
    // Athletic midair katana tuck
    out.rightArm.shoulderForwardDeg = 38;
    out.rightArm.shoulderAbductDeg = 22;
    out.rightArm.shoulderTwistDeg = 22;
    out.rightArm.elbowBendDeg = 82;
    out.rightArm.wristPitchDeg = 18;
    out.rightArm.wristRollDeg = -10;
    out.rightArm.gripCurl = 1.0;

    out.leftArm.shoulderForwardDeg = 34;
    out.leftArm.shoulderAbductDeg = 26;
    out.leftArm.shoulderTwistDeg = 20;
    out.leftArm.elbowBendDeg = 76;
    out.spineTwistDeg = 12;
    out.spineLeanDeg = 10;
  }

  // ---------------------------------------------------------------------------
  // LAYER 1B: CHARACTER LAB 2 FLEX-EXTEND TEST OVERRIDE (Standing or Moving)
  // Keeps legs, torso & left arm natural while isolating right arm 6°..134° test.
  // ---------------------------------------------------------------------------
  if (input.isLabFlexExtendTest && !input.isStriking) {
    if (!input.isInCombat && !input.isParrying && !isMoving && input.grounded) {
      copyArm(out.leftArm, RELAXED_HOLSTER_LEFT);
      out.leftArm.elbowBendDeg += breath * 1.5;
      out.spineTwistDeg = 0;
      out.spineLeanDeg = breath * 0.9;
      out.hipYawRad = 0;
      out.lungeAmount = 0;
      out.pelvisBob = 0;
    }

    out.rightArm.shoulderForwardDeg = 38;
    out.rightArm.shoulderAbductDeg = 14;
    out.rightArm.shoulderTwistDeg = 14;
    out.rightArm.elbowBendDeg = THREE.MathUtils.clamp(input.labFlexTargetDeg ?? 68, 6, 134);
    out.rightArm.wristPitchDeg = -10;
    out.rightArm.wristRollDeg = -8;
    out.rightArm.wristYawDeg = -4;
    out.rightArm.gripCurl = input.isInCombat ? 1.0 : 0.72;
  }

  // ---------------------------------------------------------------------------
  // LAYER 2: CHARACTER LAB KATANA STRIKES (LMB 5-Step Combo / Riposte / F)
  // Exact Chudan (~68°) -> Coiled Windup (~94° / Lab 2 ~134°) -> Extended Slash
  // ---------------------------------------------------------------------------
  if (input.isStriking) {
    const p = THREE.MathUtils.clamp(input.strikeProgress, 0, 1);
    const deepLab = Boolean(input.useDeepLabStrike);

    if (input.isFinisher || input.strikeStep === 4) {
      const windup = pulseWindow(p, 0.0, deepLab ? 0.36 : 0.34);
      const cleave = pulseWindow(p, deepLab ? 0.30 : 0.28, 0.90);

      if (deepLab) {
        out.rightArm.shoulderForwardDeg = 46 + windup * 102 - cleave * 12;
        out.rightArm.shoulderAbductDeg = 14 + windup * 32 - cleave * 18;
        out.rightArm.shoulderTwistDeg = 12 - windup * 20 + cleave * 46;
        out.rightArm.elbowBendDeg = THREE.MathUtils.clamp(68 + windup * 66 - cleave * 62, 6, 134);
        out.rightArm.wristPitchDeg = THREE.MathUtils.clamp(-14 - windup * 18 + cleave * 48, -45, 48);
        out.rightArm.wristRollDeg = -8 + cleave * 52;
      } else {
        out.rightArm.shoulderForwardDeg = 48 + windup * 98 + cleave * 40;
        out.rightArm.shoulderAbductDeg = 12 + windup * 26 - cleave * 22;
        out.rightArm.shoulderTwistDeg = 12 - windup * 12 + cleave * 44;
        out.rightArm.elbowBendDeg = THREE.MathUtils.clamp(68 + windup * 28 - cleave * 72, 18, 108);
        out.rightArm.wristPitchDeg = THREE.MathUtils.clamp(-14 - windup * 16 + cleave * 46, -45, 48);
        out.rightArm.wristRollDeg = -8 + cleave * 52;
      }
      out.rightArm.gripCurl = 1.0;

      out.leftArm.shoulderForwardDeg = 28 + windup * 18 - cleave * 40;
      out.leftArm.shoulderAbductDeg = 18 + cleave * 20;
      out.leftArm.shoulderTwistDeg = 18;
      out.leftArm.elbowBendDeg = 72 - cleave * 18;
      out.leftArm.gripCurl = 0.88;

      out.spineTwistDeg = 18 + windup * (deepLab ? 30 : 24) - cleave * (deepLab ? 60 : 52);
      out.spineLeanDeg = 10 - windup * 8 + cleave * (deepLab ? 20 : 16);
      out.hipYawRad = -0.16 + cleave * 0.32;
      out.lungeAmount = 0.24 + cleave * 0.48;
      out.pelvisBob = -0.024 - cleave * 0.045;
    } else if (input.isRiposte || input.strikeStep === 3) {
      const coil = pulseWindow(p, 0.0, deepLab ? 0.40 : 0.38);
      const thrust = pulseWindow(p, deepLab ? 0.34 : 0.32, deepLab ? 0.90 : 0.88);

      if (deepLab) {
        out.rightArm.shoulderForwardDeg = 38 - coil * 64 + thrust * 54;
        out.rightArm.shoulderAbductDeg = 12 + coil * 18 - thrust * 10;
        out.rightArm.shoulderTwistDeg = 14 + coil * 18 - thrust * 6;
        out.rightArm.elbowBendDeg = THREE.MathUtils.clamp(68 + coil * 66 - thrust * 62, 6, 134);
        out.rightArm.wristPitchDeg = THREE.MathUtils.clamp(-14 - coil * 10 + thrust * 44, -45, 45);
        out.rightArm.wristRollDeg = -8 + thrust * 22;
      } else {
        out.rightArm.shoulderForwardDeg = 38 - coil * 42 + thrust * 68;
        out.rightArm.shoulderAbductDeg = 10 + coil * 14 - thrust * 14;
        out.rightArm.shoulderTwistDeg = 14 + coil * 12 + thrust * 8;
        out.rightArm.elbowBendDeg = THREE.MathUtils.clamp(68 + coil * 46 - thrust * 98, 14, 118);
        out.rightArm.wristPitchDeg = THREE.MathUtils.clamp(-14 - coil * 8 + thrust * 42, -45, 45);
        out.rightArm.wristRollDeg = -8 + thrust * 18;
      }
      out.rightArm.gripCurl = 1.0;

      out.leftArm.shoulderForwardDeg = 24 + coil * 14 - thrust * 40;
      out.leftArm.shoulderAbductDeg = 16 + thrust * 18;
      out.leftArm.shoulderTwistDeg = 16;
      out.leftArm.elbowBendDeg = 70 - thrust * 18;
      out.leftArm.gripCurl = 0.85;

      out.spineTwistDeg = 16 + coil * (deepLab ? 30 : 24) - thrust * (deepLab ? 54 : 48);
      out.spineLeanDeg = 9 + thrust * (deepLab ? 20 : 18);
      out.hipYawRad = -0.18 - coil * 0.18 + thrust * 0.44;
      out.lungeAmount = 0.26 + thrust * 0.72;
      out.pelvisBob = -0.025 - thrust * 0.065;
    } else if (input.strikeStep === 1) {
      const windup = pulseWindow(p, deepLab ? 0.0 : 0.02, 0.42);
      const slash = pulseWindow(p, 0.36, 0.92);

      if (deepLab) {
        out.rightArm.shoulderForwardDeg = 44 + windup * 110 - slash * 18;
        out.rightArm.shoulderAbductDeg = 12 + windup * 18 - slash * 14;
        out.rightArm.shoulderTwistDeg = 12 - windup * 12 + slash * 24;
        out.rightArm.elbowBendDeg = THREE.MathUtils.clamp(68 + windup * 66 - slash * 62, 6, 134);
        out.rightArm.wristPitchDeg = THREE.MathUtils.clamp(-14 - windup * 22 + slash * 50, -45, 45);
        out.rightArm.wristRollDeg = -6 + slash * 18;
      } else {
        out.rightArm.shoulderForwardDeg = 44 + windup * 102 + slash * 32;
        out.rightArm.shoulderAbductDeg = 10 + windup * 10 - slash * 18;
        out.rightArm.shoulderTwistDeg = 12 - windup * 8 + slash * 18;
        out.rightArm.elbowBendDeg = THREE.MathUtils.clamp(68 + windup * 30 - slash * 74, 18, 108);
        out.rightArm.wristPitchDeg = THREE.MathUtils.clamp(-14 - windup * 20 + slash * 44, -45, 45);
        out.rightArm.wristRollDeg = -6 + slash * 14;
      }
      out.rightArm.gripCurl = 1.0;

      out.leftArm.shoulderForwardDeg = 24 + windup * 18 - slash * 32;
      out.leftArm.shoulderAbductDeg = 16 + slash * 14;
      out.leftArm.shoulderTwistDeg = 18;
      out.leftArm.elbowBendDeg = 68 - slash * 14;
      out.leftArm.gripCurl = 0.82;

      out.spineTwistDeg = 14 + windup * (deepLab ? 24 : 18) - slash * (deepLab ? 42 : 34);
      out.spineLeanDeg = 8 - windup * (deepLab ? 10 : 6) + slash * (deepLab ? 20 : 16);
      out.hipYawRad = -0.16 + windup * 0.12 - slash * 0.30;
      out.lungeAmount = 0.26 + slash * 0.48;
      out.pelvisBob = -0.024 - slash * 0.048;
    } else if (input.strikeStep === 2) {
      const windup = pulseWindow(p, deepLab ? 0.0 : 0.02, 0.42);
      const slash = pulseWindow(p, 0.36, 0.92);

      if (deepLab) {
        out.rightArm.shoulderForwardDeg = 40 - windup * 18 + slash * 50;
        out.rightArm.shoulderAbductDeg = 14 - windup * 32 + slash * 44;
        out.rightArm.shoulderTwistDeg = 16 + windup * 34 - slash * 48;
        out.rightArm.elbowBendDeg = THREE.MathUtils.clamp(68 + windup * 62 - slash * 60, 8, 132);
        out.rightArm.wristPitchDeg = THREE.MathUtils.clamp(-12 + windup * 20 - slash * 26, -45, 45);
        out.rightArm.wristRollDeg = -10 - windup * 32 + slash * 48;
      } else {
        out.rightArm.shoulderForwardDeg = 38 - windup * 14 + slash * 58;
        out.rightArm.shoulderAbductDeg = 12 - windup * 22 + slash * 28;
        out.rightArm.shoulderTwistDeg = 16 + windup * 34 - slash * 42;
        out.rightArm.elbowBendDeg = THREE.MathUtils.clamp(68 + windup * 26 - slash * 68, 20, 104);
        out.rightArm.wristPitchDeg = THREE.MathUtils.clamp(-12 + windup * 18 - slash * 28, -45, 45);
        out.rightArm.wristRollDeg = -10 - windup * 28 + slash * 40;
      }
      out.rightArm.gripCurl = 1.0;

      out.leftArm.shoulderForwardDeg = 24 - windup * 22 + slash * 26;
      out.leftArm.shoulderAbductDeg = 16 + windup * 14;
      out.leftArm.shoulderTwistDeg = 16;
      out.leftArm.elbowBendDeg = 70 - slash * 16;
      out.leftArm.gripCurl = 0.82;

      out.spineTwistDeg = 14 - windup * (deepLab ? 34 : 28) + slash * (deepLab ? 52 : 44);
      out.spineLeanDeg = 9 + windup * 6 - slash * 8;
      out.hipYawRad = -0.16 - windup * 0.22 + slash * 0.40;
      out.lungeAmount = 0.24 + slash * 0.45;
      out.pelvisBob = -0.024 - windup * 0.03 + slash * 0.01;
    } else {
      // Strike 0 (Signature): Exact Neon-Drive Lab Kesa Cut
      const windup = pulseWindow(p, deepLab ? 0.0 : 0.02, 0.44);
      const slash = pulseWindow(p, deepLab ? 0.36 : 0.38, 0.92);

      if (deepLab) {
        out.rightArm.shoulderForwardDeg = 46 + windup * 102 - slash * 12;
        out.rightArm.shoulderAbductDeg = 12 + windup * 24 - slash * 18;
        out.rightArm.shoulderTwistDeg = 12 - windup * 18 + slash * 38;
        out.rightArm.elbowBendDeg = THREE.MathUtils.clamp(68 + windup * 66 - slash * 62, 6, 134);
        out.rightArm.wristPitchDeg = THREE.MathUtils.clamp(-14 - windup * 20 + slash * 48, -45, 45);
        out.rightArm.wristRollDeg = -8 + slash * 38;
      } else {
        out.rightArm.shoulderForwardDeg = 40 + windup * 90 + slash * 36;
        out.rightArm.shoulderAbductDeg = 10 + windup * 14 - slash * 18;
        out.rightArm.shoulderTwistDeg = 12 - windup * 10 + slash * 26;
        out.rightArm.elbowBendDeg = THREE.MathUtils.clamp(68 + windup * 28 - slash * 74, 20, 106);
        out.rightArm.wristPitchDeg = -14 - windup * 18 + slash * 42;
        out.rightArm.wristRollDeg = -8 + slash * 32;
      }
      out.rightArm.wristYawDeg = -4;
      out.rightArm.gripCurl = 1.0;

      out.leftArm.shoulderForwardDeg = 24 + windup * 16 - slash * 32;
      out.leftArm.shoulderAbductDeg = 16 + slash * 14;
      out.leftArm.shoulderTwistDeg = 16;
      out.leftArm.elbowBendDeg = 68 - slash * 14;
      out.leftArm.gripCurl = 0.85;

      out.spineTwistDeg = 16 + windup * (deepLab ? 26 : 20) - slash * (deepLab ? 52 : 44);
      out.spineLeanDeg = 8 - windup * (deepLab ? 8 : 4) + slash * (deepLab ? 18 : 14);
      out.hipYawRad = -0.16 + windup * 0.14 - slash * 0.32;
      out.lungeAmount = 0.26 + slash * 0.44;
      out.pelvisBob = -0.022 - slash * 0.04;
    }
  } else if (input.isHolstering) {
    const p = easeInOutQuad(input.holsterProgress);
    lerpArm(out.rightArm, out.rightArm, RELAXED_HOLSTER_RIGHT, p);
    lerpArm(out.leftArm, out.leftArm, RELAXED_HOLSTER_LEFT, p);
    out.spineTwistDeg = THREE.MathUtils.lerp(out.spineTwistDeg, 0, p);
    out.spineLeanDeg = THREE.MathUtils.lerp(out.spineLeanDeg, 2, p);
    out.hipYawRad = THREE.MathUtils.lerp(out.hipYawRad, 0, p);
    out.lungeAmount = THREE.MathUtils.lerp(out.lungeAmount, 0, p);
    out.pelvisBob = THREE.MathUtils.lerp(out.pelvisBob, 0, p);
  }

  // Smooth responsiveness (snappy during deep Lab 2 strikes/flex test, organic in idle/gait)
  const dampRate =
    input.isStriking && input.useDeepLabStrike
      ? 48
      : input.isLabFlexExtendTest
        ? 44
        : input.isStriking
          ? 32
          : input.isParrying
            ? 26
            : 16;
  dampArm(runtime.curRight, out.rightArm, dampRate, safeDt);
  dampArm(runtime.curLeft, out.leftArm, input.isStriking ? 32 : input.isParrying ? 26 : 16, safeDt);
  runtime.curSpineTwistDeg = THREE.MathUtils.damp(runtime.curSpineTwistDeg, out.spineTwistDeg, dampRate, safeDt);
  runtime.curSpineLeanDeg = THREE.MathUtils.damp(runtime.curSpineLeanDeg, out.spineLeanDeg, dampRate, safeDt);

  copyArm(runtime.effRight, runtime.curRight);
  copyArm(runtime.effLeft, runtime.curLeft);
}

// =============================================================================
// CALIBRATED GLTF BONE DRIVER (Zero-GC Pre-Allocated Math Buffers)
// =============================================================================
const _pivotWorldQ = new THREE.Quaternion();
const _pivotWorldQInv = new THREE.Quaternion();
const _boneWorldQ = new THREE.Quaternion();
const _parentWorldQ = new THREE.Quaternion();
const _qBonePivot = new THREE.Quaternion();
const _qParentPivot = new THREE.Quaternion();
const _qDesiredLocal = new THREE.Quaternion();

const _pPosA = new THREE.Vector3();
const _pPosB = new THREE.Vector3();
const _pPosC = new THREE.Vector3();
const _restDir = new THREE.Vector3();
const _downAxis = new THREE.Vector3(0, -1, 0);
const _toDownQuat = new THREE.Quaternion();

const _clavLPos = new THREE.Vector3();
const _clavRPos = new THREE.Vector3();
const _spine3Pos = new THREE.Vector3();
const _neckPos = new THREE.Vector3();
const _chestLeft = new THREE.Vector3();
const _chestUp = new THREE.Vector3();
const _chestFwd = new THREE.Vector3();
const _chestMat = new THREE.Matrix4();
const _qChestFrame = new THREE.Quaternion();

const _qClavChar = new THREE.Quaternion();
const _qAbduct = new THREE.Quaternion();
const _qForward = new THREE.Quaternion();
const _qTwist = new THREE.Quaternion();
const _qElbow = new THREE.Quaternion();
const _qWrist = new THREE.Quaternion();

const _qLabUpper = new THREE.Quaternion();
const _qLabFore = new THREE.Quaternion();
const _qLabHand = new THREE.Quaternion();
const _qTargetUpper = new THREE.Quaternion();
const _qTargetFore = new THREE.Quaternion();
const _qTargetHand = new THREE.Quaternion();
const _eulerWrist = new THREE.Euler(0, 0, 0, 'YXZ');
const _clavEuler = new THREE.Euler(0, 0, 0, 'YXZ');

const _axisX = new THREE.Vector3(1, 0, 0);
const _axisY = new THREE.Vector3(0, 1, 0);
const _axisZ = new THREE.Vector3(0, 0, 1);

function calibrateSideArmRest(
  modelPivot: THREE.Object3D,
  clavicle: THREE.Object3D | null,
  upperArm: THREE.Object3D | null,
  lowerArm: THREE.Object3D | null,
  hand: THREE.Object3D | null,
  fingerChild: THREE.Object3D | null,
  sideSign: -1 | 1
): HeroBoneArmRest {
  const res: HeroBoneArmRest = {
    calibrated: false,
    qHangUpperPivot: new THREE.Quaternion(),
    qHangForePivot: new THREE.Quaternion(),
    qHangHandPivot: new THREE.Quaternion(),
    qHangClavPivot: new THREE.Quaternion(),
  };
  if (!upperArm || !lowerArm || !hand) return res;

  modelPivot.updateMatrixWorld(true);
  modelPivot.getWorldQuaternion(_pivotWorldQ);
  _pivotWorldQInv.copy(_pivotWorldQ).invert();

  const readPivotQuat = (node: THREE.Object3D, out: THREE.Quaternion) => {
    node.getWorldQuaternion(_boneWorldQ);
    out.copy(_pivotWorldQInv).multiply(_boneWorldQ).normalize();
  };

  // Exact rest direction from T-pose bone->child down to hanging (-Y) in Character Lab space
  upperArm.getWorldPosition(_pPosA);
  lowerArm.getWorldPosition(_pPosB);
  modelPivot.worldToLocal(_pPosA);
  modelPivot.worldToLocal(_pPosB);
  _restDir.subVectors(_pPosB, _pPosA);
  if (_restDir.lengthSq() > 1e-6) {
    _restDir.normalize();
  } else {
    _restDir.set(sideSign, 0, 0);
  }
  _toDownQuat.setFromUnitVectors(_restDir, _downAxis);
  readPivotQuat(upperArm, res.qHangUpperPivot);
  res.qHangUpperPivot.premultiply(_toDownQuat).normalize();

  hand.getWorldPosition(_pPosC);
  modelPivot.worldToLocal(_pPosC);
  _restDir.subVectors(_pPosC, _pPosB);
  if (_restDir.lengthSq() > 1e-6) {
    _restDir.normalize();
    _toDownQuat.setFromUnitVectors(_restDir, _downAxis);
  }
  readPivotQuat(lowerArm, res.qHangForePivot);
  res.qHangForePivot.premultiply(_toDownQuat).normalize();

  if (fingerChild) {
    fingerChild.getWorldPosition(_pPosA);
    modelPivot.worldToLocal(_pPosA);
    _restDir.subVectors(_pPosA, _pPosC);
    if (_restDir.lengthSq() > 1e-6) {
      _restDir.normalize();
      _toDownQuat.setFromUnitVectors(_restDir, _downAxis);
    }
  }
  readPivotQuat(hand, res.qHangHandPivot);
  res.qHangHandPivot.premultiply(_toDownQuat).normalize();

  if (clavicle) {
    readPivotQuat(clavicle, res.qHangClavPivot);
  }

  res.calibrated = true;
  return res;
}

/**
 * Captures the exact T-pose bind orientations of Hero 2.0's right & left arm bones
 * so Character Lab's clean spherical shoulder + 1-axis elbow hinge map 1:1 onto hero.glb.
 */
export function calibrateHeroArmRig(
  modelPivot: THREE.Object3D,
  cloned: THREE.Object3D
): HeroArmRigCalibration {
  return {
    right: calibrateSideArmRest(
      modelPivot,
      cloned.getObjectByName('clavicle_r') ?? null,
      cloned.getObjectByName('upperarm_r') ?? null,
      cloned.getObjectByName('lowerarm_r') ?? null,
      cloned.getObjectByName('hand_r') ?? null,
      cloned.getObjectByName('middle_01_r') ?? null,
      -1
    ),
    left: calibrateSideArmRest(
      modelPivot,
      cloned.getObjectByName('clavicle_l') ?? null,
      cloned.getObjectByName('upperarm_l') ?? null,
      cloned.getObjectByName('lowerarm_l') ?? null,
      cloned.getObjectByName('hand_l') ?? null,
      cloned.getObjectByName('middle_01_l') ?? null,
      1
    ),
  };
}

function applyCalibratedSideArm(
  modelPivot: THREE.Object3D,
  sideSign: -1 | 1,
  clavicle: THREE.Object3D | null,
  upperArm: THREE.Object3D | null,
  lowerArm: THREE.Object3D | null,
  hand: THREE.Object3D | null,
  rest: HeroBoneArmRest,
  chestFrame: THREE.Quaternion,
  arm: HeroArmJointState,
  blend: number
): number {
  if (!rest.calibrated || !upperArm || !lowerArm || !hand || blend <= 1e-3) return 0;

  modelPivot.getWorldQuaternion(_pivotWorldQ);
  _pivotWorldQInv.copy(_pivotWorldQ).invert();

  const forwardRad = arm.shoulderForwardDeg * DEG2RAD;
  const abductRad = THREE.MathUtils.clamp(arm.shoulderAbductDeg, -32, 150) * DEG2RAD;
  const twistRad = arm.shoulderTwistDeg * DEG2RAD;
  const elbowRad = THREE.MathUtils.clamp(arm.elbowBendDeg, 4, 138) * DEG2RAD;

  // 1. Clavicle protraction & shrug lift relative to live chestFrame
  if (clavicle && clavicle.parent) {
    const elevFactor = Math.max(0, forwardRad - 0.5) * 0.16 + Math.max(0, abductRad - 0.35) * 0.22;
    _clavEuler.set(
      0,
      sideSign * Math.max(0, forwardRad) * 0.08,
      sideSign * Math.min(0.32, elevFactor),
      'YXZ'
    );
    _qClavChar.setFromEuler(_clavEuler);

    clavicle.parent.getWorldQuaternion(_parentWorldQ);
    _qParentPivot.copy(_pivotWorldQInv).multiply(_parentWorldQ).normalize();

    _qTargetUpper.copy(chestFrame).multiply(_qClavChar).multiply(rest.qHangClavPivot).normalize();
    _qDesiredLocal.copy(_qParentPivot).invert().multiply(_qTargetUpper).normalize();
    clavicle.quaternion.slerp(_qDesiredLocal, blend).normalize();
    clavicle.updateMatrixWorld(true);
  }

  // 2. Direct Character Lab Spherical Shoulder (Abduct * Forward * Twist)
  _qAbduct.setFromAxisAngle(_axisZ, sideSign * abductRad);
  _qForward.setFromAxisAngle(_axisX, -forwardRad);
  _qTwist.setFromAxisAngle(_axisY, sideSign * twistRad);
  _qLabUpper.copy(_qAbduct).multiply(_qForward).multiply(_qTwist);

  _qTargetUpper.copy(chestFrame).multiply(_qLabUpper).multiply(rest.qHangUpperPivot).normalize();
  if (upperArm.parent) {
    upperArm.parent.getWorldQuaternion(_parentWorldQ);
    _qParentPivot.copy(_pivotWorldQInv).multiply(_parentWorldQ).normalize();
    _qDesiredLocal.copy(_qParentPivot).invert().multiply(_qTargetUpper).normalize();
    upperArm.quaternion.slerp(_qDesiredLocal, blend).normalize();
    upperArm.updateMatrixWorld(true);
  }

  // 3. Pure 1-Axis Anatomical Elbow Hinge around +X (zero axial forearm twist!)
  _qElbow.setFromAxisAngle(_axisX, -elbowRad);
  _qLabFore.copy(_qLabUpper).multiply(_qElbow);
  _qTargetFore.copy(chestFrame).multiply(_qLabFore).multiply(rest.qHangForePivot).normalize();

  lowerArm.parent!.getWorldQuaternion(_parentWorldQ);
  _qParentPivot.copy(_pivotWorldQInv).multiply(_parentWorldQ).normalize();
  _qDesiredLocal.copy(_qParentPivot).invert().multiply(_qTargetFore).normalize();
  lowerArm.quaternion.slerp(_qDesiredLocal, blend).normalize();
  lowerArm.updateMatrixWorld(true);

  // 4. Clamped Wrist Pitch / Roll / Yaw relative to Forearm
  _eulerWrist.set(
    THREE.MathUtils.clamp(arm.wristPitchDeg, -55, 55) * DEG2RAD,
    THREE.MathUtils.clamp(sideSign * arm.wristRollDeg, -110, 110) * DEG2RAD,
    THREE.MathUtils.clamp(sideSign * arm.wristYawDeg, -45, 45) * DEG2RAD,
    'YXZ'
  );
  _qWrist.setFromEuler(_eulerWrist);
  _qLabHand.copy(_qLabFore).multiply(_qWrist);
  _qTargetHand.copy(chestFrame).multiply(_qLabHand).multiply(rest.qHangHandPivot).normalize();

  hand.parent!.getWorldQuaternion(_parentWorldQ);
  _qParentPivot.copy(_pivotWorldQInv).multiply(_parentWorldQ).normalize();
  _qDesiredLocal.copy(_qParentPivot).invert().multiply(_qTargetHand).normalize();
  hand.quaternion.slerp(_qDesiredLocal, blend).normalize();
  hand.updateMatrixWorld(true);

  upperArm.getWorldPosition(_pPosA);
  lowerArm.getWorldPosition(_pPosB);
  hand.getWorldPosition(_pPosC);
  _restDir.subVectors(_pPosC, _pPosB);
  _pPosB.sub(_pPosA);
  if (_pPosB.lengthSq() > 1e-6 && _restDir.lengthSq() > 1e-6) {
    _pPosB.normalize();
    _restDir.normalize();
    return Math.acos(THREE.MathUtils.clamp(_pPosB.dot(_restDir), -1, 1)) * RAD2DEG;
  }
  return arm.elbowBendDeg;
}

function computeLiveChestFrame(
  modelPivot: THREE.Object3D,
  clavicleL: THREE.Object3D | null,
  clavicleR: THREE.Object3D | null,
  spine3: THREE.Object3D | null,
  neck: THREE.Object3D | null
) {
  modelPivot.updateMatrixWorld(true);
  if (clavicleL && clavicleR && spine3 && neck) {
    clavicleL.getWorldPosition(_clavLPos);
    clavicleR.getWorldPosition(_clavRPos);
    spine3.getWorldPosition(_spine3Pos);
    neck.getWorldPosition(_neckPos);
    modelPivot.worldToLocal(_clavLPos);
    modelPivot.worldToLocal(_clavRPos);
    modelPivot.worldToLocal(_spine3Pos);
    modelPivot.worldToLocal(_neckPos);

    _chestLeft.subVectors(_clavLPos, _clavRPos);
    _chestUp.subVectors(_neckPos, _spine3Pos);
    if (_chestLeft.lengthSq() > 1e-5 && _chestUp.lengthSq() > 1e-5) {
      _chestLeft.normalize();
      _chestUp.normalize();
      _chestFwd.crossVectors(_chestLeft, _chestUp);
      if (_chestFwd.lengthSq() > 1e-5) {
        _chestFwd.normalize();
        _chestUp.crossVectors(_chestFwd, _chestLeft).normalize();
        _chestMat.makeBasis(_chestLeft, _chestUp, _chestFwd);
        _qChestFrame.setFromRotationMatrix(_chestMat).normalize();
        return;
      }
    }
  }
  _qChestFrame.identity();
}

export interface ApplyHeroArmsNodes {
  modelPivot: THREE.Object3D;
  calibration: HeroArmRigCalibration;
  runtime: HeroArmControllerRuntime;
  clavicleR: THREE.Object3D | null;
  upperArmR: THREE.Object3D | null;
  lowerArmR: THREE.Object3D | null;
  handR: THREE.Object3D | null;
  clavicleL: THREE.Object3D | null;
  upperArmL: THREE.Object3D | null;
  lowerArmL: THREE.Object3D | null;
  handL: THREE.Object3D | null;
  spine3: THREE.Object3D | null;
  neck: THREE.Object3D | null;
  blendWeight: number;
}

export function applyHeroCharacterLabArms(nodes: ApplyHeroArmsNodes): void {
  const { modelPivot, calibration, runtime, blendWeight } = nodes;
  if (blendWeight <= 1e-3) return;

  computeLiveChestFrame(
    modelPivot,
    nodes.clavicleL,
    nodes.clavicleR,
    nodes.spine3,
    nodes.neck
  );

  runtime.lastMeasuredRightElbowDeg = applyCalibratedSideArm(
    modelPivot,
    -1,
    nodes.clavicleR,
    nodes.upperArmR,
    nodes.lowerArmR,
    nodes.handR,
    calibration.right,
    _qChestFrame,
    runtime.effRight,
    blendWeight
  );

  runtime.lastMeasuredLeftElbowDeg = applyCalibratedSideArm(
    modelPivot,
    1,
    nodes.clavicleL,
    nodes.upperArmL,
    nodes.lowerArmL,
    nodes.handL,
    calibration.left,
    _qChestFrame,
    runtime.effLeft,
    blendWeight
  );
}
