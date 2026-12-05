/**
 * KenjutsuKinematics: Direct Pre-Backup-Style Anatomical Joint-Angle Choreography
 * for the 65-bone glTF Ninja Rig:
 *  - Drives shoulder clavicle elevation/protraction, upperarm spherical angles
 *    (armSwingX / armSweepY / armAbductZ), and explicit anatomical elbow flexion
 *    (elbowBendRad 0.14..1.85 rad) directly in character space—completely immune
 *    to Walk_Loop/Sprint_Loop arm swing interference and unreachable IK distance locks.
 *  - Restores high overhead arm raises, post-strike upward inertial follow-through arcs,
 *    180° torso reverse cuts, and 360° full-body cyclone spins.
 */

import * as THREE from 'three';

export type KenjutsuStance = 'chudan' | 'jodan' | 'gedan' | 'hasso' | 'waki';

export interface ArmJointAngles {
  clavicleLift: number; // + lifts shoulder upward
  clavicleFwd: number; // + protracts shoulder forward
  armSwingX: number; // 0 = hanging down, -1.57 = forward, -2.85 = towering overhead
  armSweepY: number; // + sweeps right->left across front, - sweeps left->right
  armAbductZ: number; // - abducts right outward (-X), + abducts left outward (+X)
  elbowBendRad: number; // explicit elbow flexion: 0.14 (~8° straight) .. 1.85 (~106° coiled)
  elbowRollRad: number; // pronation/supination twist of elbow hinge plane around upper arm
}

export interface KenjutsuPoseFrame {
  // Torso & lower-body kinetic chain (pelvis yaw only applied when stationary on ground)
  hipYaw: number;
  spineYaw: number;
  pelvisBob: number;
  stanceSide: 1 | -1; // +1 = right lead, -1 = left lead
  lungeAmount: number;
  frontFootStomp: number;

  // Dominant Right Arm direct joint angles + blade cutting orientation (hasuji)
  rArm: ArmJointAngles;
  bladeTipDir: THREE.Vector3;
  bladeEdgeDir: THREE.Vector3;

  // Left Arm: twoHandWeight blends between counterweight direct joint angles and kashira pommel grip
  twoHandWeight: number;
  lArm: ArmJointAngles;
  lElbowPole: THREE.Vector3;
}

export function createEmptyKenjutsuPose(): KenjutsuPoseFrame {
  return {
    hipYaw: 0,
    spineYaw: 0,
    pelvisBob: 0,
    stanceSide: 1,
    lungeAmount: 0,
    frontFootStomp: 0,
    rArm: {
      clavicleLift: 0.06,
      clavicleFwd: 0.08,
      armSwingX: -0.95,
      armSweepY: 0.18,
      armAbductZ: -0.10,
      elbowBendRad: 0.95,
      elbowRollRad: 0.12,
    },
    bladeTipDir: new THREE.Vector3(0.05, 0.62, 0.78).normalize(),
    bladeEdgeDir: new THREE.Vector3(0.0, -0.78, 0.62).normalize(),
    twoHandWeight: 1,
    lArm: {
      clavicleLift: 0.05,
      clavicleFwd: 0.06,
      armSwingX: -0.85,
      armSweepY: -0.18,
      armAbductZ: 0.12,
      elbowBendRad: 0.95,
      elbowRollRad: -0.12,
    },
    lElbowPole: new THREE.Vector3(0.56, -0.58, -0.35),
  };
}

function easeOutCubic(t: number): number {
  const u = 1 - THREE.MathUtils.clamp(t, 0, 1);
  return 1 - u * u * u;
}

function easeInOutQuad(t: number): number {
  const x = THREE.MathUtils.clamp(t, 0, 1);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function setArm(
  arm: ArmJointAngles,
  clavicleLift: number,
  clavicleFwd: number,
  armSwingX: number,
  armSweepY: number,
  armAbductZ: number,
  elbowBendRad: number,
  elbowRollRad: number
) {
  arm.clavicleLift = clavicleLift;
  arm.clavicleFwd = clavicleFwd;
  arm.armSwingX = armSwingX;
  arm.armSweepY = armSweepY;
  arm.armAbductZ = armAbductZ;
  arm.elbowBendRad = elbowBendRad;
  arm.elbowRollRad = elbowRollRad;
}

function lerpArm(
  arm: ArmJointAngles,
  p: number,
  cL0: number, cL1: number,
  cF0: number, cF1: number,
  sX0: number, sX1: number,
  sY0: number, sY1: number,
  aZ0: number, aZ1: number,
  eB0: number, eB1: number,
  eR0: number, eR1: number
) {
  arm.clavicleLift = THREE.MathUtils.lerp(cL0, cL1, p);
  arm.clavicleFwd = THREE.MathUtils.lerp(cF0, cF1, p);
  arm.armSwingX = THREE.MathUtils.lerp(sX0, sX1, p);
  arm.armSweepY = THREE.MathUtils.lerp(sY0, sY1, p);
  arm.armAbductZ = THREE.MathUtils.lerp(aZ0, aZ1, p);
  arm.elbowBendRad = THREE.MathUtils.lerp(eB0, eB1, p);
  arm.elbowRollRad = THREE.MathUtils.lerp(eR0, eR1, p);
}

/**
 * Evaluates the 5 Gohon Kamae combat guards with natural direct joint angles.
 */
export function evaluateKenjutsuIdlePose(
  stance: KenjutsuStance,
  time: number,
  isParrying: boolean,
  out: KenjutsuPoseFrame
): void {
  const breathe = Math.sin(time * 2.3);
  const effectiveStance: KenjutsuStance = isParrying ? 'hasso' : stance;

  out.pelvisBob = -0.022 + breathe * 0.005;
  out.frontFootStomp = 0;

  switch (effectiveStance) {
    case 'chudan': {
      out.hipYaw = -0.18;
      out.spineYaw = -0.10;
      out.stanceSide = 1;
      out.lungeAmount = 0.28;
      setArm(out.rArm, 0.08, 0.10, -1.02 + breathe * 0.03, 0.22, -0.08, 0.92, 0.15);
      out.bladeTipDir.set(0.06, 0.62, 0.78).normalize();
      out.bladeEdgeDir.set(0.0, -0.78, 0.62).normalize();
      out.twoHandWeight = 1.0;
      setArm(out.lArm, 0.06, 0.08, -0.95, -0.22, 0.10, 0.95, -0.15);
      out.lElbowPole.set(0.56, -0.58, -0.34);
      break;
    }
    case 'jodan': {
      // Towering high overhead Jodan guard clearly above head
      out.hipYaw = -0.16;
      out.spineYaw = -0.06;
      out.stanceSide = -1;
      out.lungeAmount = 0.22;
      setArm(out.rArm, 0.42, 0.08, -2.76 + breathe * 0.03, 0.12, 0.04, 1.48, 0.08);
      out.bladeTipDir.set(0.04, 0.74, -0.67).normalize();
      out.bladeEdgeDir.set(0.0, 0.67, 0.74).normalize();
      out.twoHandWeight = 1.0;
      setArm(out.lArm, 0.38, 0.08, -2.72, -0.12, -0.04, 1.48, -0.08);
      out.lElbowPole.set(0.68, 0.56, 0.38);
      break;
    }
    case 'gedan': {
      out.hipYaw = -0.18;
      out.spineYaw = -0.12;
      out.stanceSide = 1;
      out.lungeAmount = 0.24;
      setArm(out.rArm, -0.04, 0.06, -0.58 + breathe * 0.02, 0.18, -0.12, 0.42, 0.10);
      out.bladeTipDir.set(0.08, -0.62, 0.78).normalize();
      out.bladeEdgeDir.set(0.0, 0.78, 0.62).normalize();
      out.twoHandWeight = 1.0;
      setArm(out.lArm, -0.04, 0.06, -0.54, -0.18, 0.12, 0.44, -0.10);
      out.lElbowPole.set(0.52, -0.52, -0.56);
      break;
    }
    case 'hasso': {
      // High Hasso / Parry guard held proudly clearly above right shoulder & head
      out.hipYaw = -0.32;
      out.spineYaw = -0.24;
      out.stanceSide = -1;
      out.lungeAmount = 0.28;
      setArm(out.rArm, 0.38, 0.04, -2.38 + breathe * 0.03, -0.58, -0.36, 1.58, 0.35);
      out.bladeTipDir.set(-0.26, 0.92, -0.28).normalize();
      out.bladeEdgeDir.set(0.28, -0.28, 0.92).normalize();
      out.twoHandWeight = 1.0;
      setArm(out.lArm, 0.26, 0.14, -2.02, -0.58, 0.10, 1.42, -0.25);
      out.lElbowPole.set(0.72, 0.26, 0.28);
      break;
    }
    case 'waki': {
      out.hipYaw = -0.44;
      out.spineYaw = -0.28;
      out.stanceSide = -1;
      out.lungeAmount = 0.30;
      setArm(out.rArm, -0.04, -0.08, 0.28, -0.55, -0.32, 0.56, -0.20);
      out.bladeTipDir.set(-0.22, -0.55, -0.80).normalize();
      out.bladeEdgeDir.set(-0.45, -0.68, 0.58).normalize();
      out.twoHandWeight = 0.0;
      setArm(out.lArm, 0.04, 0.14, -1.12, -0.25, 0.16, 1.15, -0.15);
      out.lElbowPole.set(0.68, -0.58, -0.25);
      break;
    }
  }
}

/**
 * Smooth 0.55s katana lowering-to-hip transition when exiting combat readiness.
 */
export function evaluateKenjutsuHolsterPose(
  progressRaw: number,
  out: KenjutsuPoseFrame
): void {
  const p = easeInOutQuad(progressRaw);
  out.stanceSide = 1;
  out.hipYaw = THREE.MathUtils.lerp(-0.18, 0.0, p);
  out.spineYaw = THREE.MathUtils.lerp(-0.10, 0.0, p);
  out.lungeAmount = THREE.MathUtils.lerp(0.28, 0.0, p);
  out.frontFootStomp = 0;
  out.pelvisBob = THREE.MathUtils.lerp(-0.022, 0.0, p);

  lerpArm(
    out.rArm,
    p,
    0.08, -0.04,
    0.10, -0.02,
    -1.02, -0.16,
    0.22, -0.05,
    -0.08, -0.16,
    0.92, 0.20,
    0.15, 0.0
  );
  out.bladeTipDir.set(
    THREE.MathUtils.lerp(0.06, 0.14, p),
    THREE.MathUtils.lerp(0.62, -0.82, p),
    THREE.MathUtils.lerp(0.78, -0.55, p)
  ).normalize();
  out.bladeEdgeDir.set(0.0, THREE.MathUtils.lerp(-0.78, -0.55, p), THREE.MathUtils.lerp(0.62, 0.83, p)).normalize();

  out.twoHandWeight = Math.max(0, 1 - THREE.MathUtils.smoothstep(p, 0.15, 0.55));
  lerpArm(
    out.lArm,
    p,
    0.06, 0.0,
    0.08, 0.0,
    -0.95, -0.14,
    -0.22, 0.04,
    0.10, 0.16,
    0.95, 0.18,
    -0.15, 0.0
  );
  out.lElbowPole.set(0.55, -0.45, -0.45);
}

/**
 * Parry-to-Riposte: high defensive parry followed by a straight lunge thrust
 * and smooth upward arc into high Hasso readiness.
 */
export function evaluateKenjutsuRipostePose(
  tRaw: number,
  out: KenjutsuPoseFrame
): void {
  const t = THREE.MathUtils.clamp(tRaw, 0, 1);
  out.stanceSide = 1;

  if (t < 0.22) {
    const p = easeInOutQuad(t / 0.22);
    out.hipYaw = THREE.MathUtils.lerp(-0.32, -0.26, p);
    out.spineYaw = THREE.MathUtils.lerp(-0.22, -0.16, p);
    out.lungeAmount = THREE.MathUtils.lerp(0.28, 0.18, p);
    out.frontFootStomp = 0;
    out.pelvisBob = -0.028;

    setArm(out.rArm, 0.28, 0.06, -2.05, -0.35, -0.22, 1.42, 0.25);
    out.bladeTipDir.set(0.18, 0.94, 0.28).normalize();
    out.bladeEdgeDir.set(-0.25, -0.28, 0.93).normalize();
    out.twoHandWeight = 1.0;
    setArm(out.lArm, 0.18, 0.12, -1.78, -0.40, 0.10, 1.32, -0.20);
    out.lElbowPole.set(0.68, -0.15, 0.24);
  } else if (t < 0.58) {
    const raw = (t - 0.22) / 0.36;
    const armExt = easeOutCubic(Math.min(1, raw / 0.55));
    const footDrive = easeOutCubic(Math.max(0, (raw - 0.12) / 0.88));
    out.hipYaw = THREE.MathUtils.lerp(-0.26, 0.22, footDrive);
    out.spineYaw = THREE.MathUtils.lerp(-0.16, 0.18, footDrive);
    out.lungeAmount = THREE.MathUtils.lerp(0.18, 0.96, footDrive);
    out.frontFootStomp = Math.sin(footDrive * Math.PI);
    out.pelvisBob = THREE.MathUtils.lerp(-0.028, -0.072, footDrive);

    lerpArm(
      out.rArm,
      armExt,
      0.28, 0.12,
      0.06, 0.28,
      -2.05, -1.52,
      -0.35, 0.08,
      -0.22, -0.02,
      1.42, 0.14,
      0.25, 0.05
    );
    out.bladeTipDir.set(
      THREE.MathUtils.lerp(0.18, 0.0, armExt),
      THREE.MathUtils.lerp(0.94, 0.08, armExt),
      THREE.MathUtils.lerp(0.28, 1.0, armExt)
    ).normalize();
    out.bladeEdgeDir.set(0.0, -1.0, 0.08).normalize();
    out.twoHandWeight = 1.0;
    lerpArm(
      out.lArm,
      armExt,
      0.18, 0.10,
      0.12, 0.26,
      -1.78, -1.48,
      -0.40, -0.08,
      0.10, 0.02,
      1.32, 0.16,
      -0.20, -0.05
    );
    out.lElbowPole.set(0.48, -0.72, -0.35);
  } else {
    const p = easeInOutQuad((t - 0.58) / 0.42);
    out.hipYaw = THREE.MathUtils.lerp(0.22, -0.28, p);
    out.spineYaw = THREE.MathUtils.lerp(0.18, -0.20, p);
    out.lungeAmount = THREE.MathUtils.lerp(0.96, 0.28, p);
    out.frontFootStomp = 0;
    out.pelvisBob = THREE.MathUtils.lerp(-0.072, -0.022, p);

    lerpArm(
      out.rArm,
      p,
      0.12, 0.34,
      0.28, 0.06,
      -1.52, -2.28,
      0.08, -0.48,
      -0.02, -0.28,
      0.14, 1.56,
      0.05, 0.35
    );
    out.bladeTipDir.set(
      THREE.MathUtils.lerp(0.0, -0.18, p),
      THREE.MathUtils.lerp(0.08, 0.94, p),
      THREE.MathUtils.lerp(1.0, -0.28, p)
    ).normalize();
    out.bladeEdgeDir.set(0.28, THREE.MathUtils.lerp(-1.0, -0.28, p), THREE.MathUtils.lerp(0.08, 0.92, p)).normalize();
    out.twoHandWeight = 1.0;
    lerpArm(
      out.lArm,
      p,
      0.10, 0.22,
      0.26, 0.14,
      -1.48, -1.90,
      -0.08, -0.62,
      0.02, 0.12,
      0.16, 1.38,
      -0.05, -0.25
    );
    out.lElbowPole.set(0.72, 0.18, 0.28);
  }
}

/**
 * Pre-Backup Signature 5-Strike Katana Choreography with Direct Joint Angles:
 *  0 = Iaijutsu Quick-Draw (left hip coiled elbow) -> Wide Front Slash -> Upward Inertial Arc HIGH OVERHEAD (Jodan)
 *  1 = Towering Overhead Jodan Raise -> Full-Reach Vertical Cleave -> Rebound UP into High Hasso
 *  2 = 180° Reverse Torso Turn + Rising Diagonal Backhand Cut HIGH OVERHEAD
 *  3 = 180° Reverse Snap Turn + Long Extension Forward Cut -> High Upward Spin Prep
 *  4 = 360° Senpuken Cyclone Spin on Wide Straight Extended Arm -> Skyward Spiral Finish
 */
export function evaluateKenjutsuStrikePose(
  strikeIdx: number,
  tRaw: number,
  out: KenjutsuPoseFrame
): void {
  const t = THREE.MathUtils.clamp(tRaw, 0, 1);

  switch (((strikeIdx % 5) + 5) % 5) {
    case 0: {
      // STRIKE 0: Instant High Overhead Draw (elbow bent high above head) -> Wide Explosive Diagonal Arc -> Towering Jodan Follow-Through!
      out.stanceSide = 1;
      if (t < 0.26) {
        const p = easeOutCubic(t / 0.26);
        out.hipYaw = THREE.MathUtils.lerp(-0.18, -0.46, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.10, -0.68, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.28, 0.20, p);
        out.frontFootStomp = 0;
        out.pelvisBob = -0.022;

        // Immediately raise shoulder & bend elbow HIGH OVERHEAD so first click reads unmistakably from behind!
        lerpArm(
          out.rArm,
          p,
          0.16, 0.42,
          0.08, 0.06,
          -1.65, -2.52,
          -0.18, -0.36,
          -0.18, -0.26,
          1.15, 1.72,
          0.20, 0.34
        );
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(-0.15, -0.34, p),
          THREE.MathUtils.lerp(0.75, 0.88, p),
          THREE.MathUtils.lerp(0.64, -0.34, p)
        ).normalize();
        out.bladeEdgeDir.set(0.25, 0.65, 0.72).normalize();
        out.twoHandWeight = Math.max(0, 1 - p * 1.3);
        lerpArm(
          out.lArm,
          p,
          0.08, 0.18,
          0.10, 0.12,
          -0.95, -1.65,
          -0.22, -0.32,
          0.12, 0.18,
          1.05, 1.48,
          -0.15, -0.20
        );
        out.lElbowPole.set(0.64, 0.18, 0.22);
      } else if (t < 0.58) {
        // Beat 2: Wide high-to-front sweeping cleave across silhouette with crisp extension
        const p = easeOutCubic((t - 0.26) / 0.32);
        out.hipYaw = THREE.MathUtils.lerp(-0.46, 0.48, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.68, 0.78, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.20, 0.80, p);
        out.frontFootStomp = Math.sin(p * Math.PI);
        out.pelvisBob = -0.048 * Math.sin(p * Math.PI * 0.8);

        lerpArm(
          out.rArm,
          p,
          0.42, 0.20,
          0.06, 0.18,
          -2.52, -1.56,
          -0.36, 0.92,
          -0.26, -0.18,
          1.72, 0.18,
          0.34, 0.16
        );
        if (p < 0.45) {
          const q = p / 0.45;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(-0.34, 0.0, q),
            THREE.MathUtils.lerp(0.88, 0.28, q),
            THREE.MathUtils.lerp(-0.34, 0.96, q)
          ).normalize();
        } else {
          const q = (p - 0.45) / 0.55;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.0, 0.78, q),
            THREE.MathUtils.lerp(0.28, 0.36, q),
            THREE.MathUtils.lerp(0.96, 0.52, q)
          ).normalize();
        }
        out.bladeEdgeDir.set(0.22, -0.78, 0.58).normalize();
        out.twoHandWeight = 0.0;
        lerpArm(
          out.lArm,
          p,
          0.18, 0.08,
          0.12, -0.08,
          -1.65, 0.52,
          -0.32, 0.44,
          0.18, 0.34,
          1.48, 0.88,
          -0.20, -0.10
        );
        out.lElbowPole.set(0.62, -0.50, -0.45);
      } else {
        // Beat 3: Iconic Post-Strike Inertial Arc HIGH OVERHEAD into Towering Jodan!
        const p = easeInOutQuad((t - 0.58) / 0.42);
        out.hipYaw = THREE.MathUtils.lerp(0.48, -0.16, p);
        out.spineYaw = THREE.MathUtils.lerp(0.78, -0.06, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.80, 0.22, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.036, 0.0, p);

        lerpArm(
          out.rArm,
          p,
          0.20, 0.44,
          0.18, 0.08,
          -1.56, -2.78,
          0.92, 0.08,
          -0.18, 0.04,
          0.18, 1.54,
          0.16, 0.08
        );
        if (p < 0.5) {
          const q = p / 0.5;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.78, 0.14, q),
            THREE.MathUtils.lerp(0.36, 0.96, q),
            THREE.MathUtils.lerp(0.52, 0.24, q)
          ).normalize();
        } else {
          const q = (p - 0.5) / 0.5;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.14, 0.04, q),
            THREE.MathUtils.lerp(0.96, 0.74, q),
            THREE.MathUtils.lerp(0.24, -0.67, q)
          ).normalize();
        }
        out.bladeEdgeDir.set(0.0, 0.67, 0.74).normalize();
        out.twoHandWeight = THREE.MathUtils.smoothstep(p, 0.30, 0.90);
        lerpArm(
          out.lArm,
          p,
          0.08, 0.40,
          -0.08, 0.08,
          0.52, -2.74,
          0.44, -0.08,
          0.34, -0.04,
          0.88, 1.52,
          -0.10, -0.08
        );
        out.lElbowPole.set(0.68, 0.58, 0.38);
      }
      break;
    }

    case 1: {
      // STRIKE 1: Towering Jodan Overhead Raise -> Full Vertical Cleave -> Rebound UP into High Hasso
      out.stanceSide = 1;
      if (t < 0.28) {
        const p = easeInOutQuad(t / 0.28);
        out.hipYaw = THREE.MathUtils.lerp(-0.16, -0.06, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.06, -0.02, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.22, 0.14, p);
        out.frontFootStomp = 0;
        out.pelvisBob = 0.0;

        lerpArm(
          out.rArm,
          p,
          0.34, 0.44,
          0.06, 0.08,
          -2.42, -2.86,
          0.06, 0.04,
          -0.12, 0.04,
          1.35, 1.62,
          0.10, 0.06
        );
        out.bladeTipDir.set(0.0, 0.72, -0.69).normalize();
        out.bladeEdgeDir.set(0.0, 0.69, 0.72).normalize();
        out.twoHandWeight = 1.0;
        lerpArm(
          out.lArm,
          p,
          0.30, 0.42,
          0.06, 0.08,
          -2.38, -2.82,
          -0.06, -0.04,
          0.12, -0.04,
          1.35, 1.62,
          -0.10, -0.06
        );
        out.lElbowPole.set(0.66, 0.60, 0.40);
      } else if (t < 0.60) {
        // Beat 2: Full-power Vertical Cleave from high overhead forward & down (through +Y/+Z!)
        const p = easeOutCubic((t - 0.28) / 0.32);
        out.hipYaw = THREE.MathUtils.lerp(-0.06, 0.22, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.02, 0.16, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.14, 0.88, p);
        out.frontFootStomp = Math.sin(p * Math.PI);
        out.pelvisBob = -0.056 * p;

        lerpArm(
          out.rArm,
          p,
          0.44, 0.02,
          0.08, 0.24,
          -2.86, -1.08,
          0.04, 0.06,
          0.04, 0.0,
          1.62, 0.14,
          0.06, 0.02
        );
        // Must pass OVER the crown (+Y/+Z) before chopping down forward!
        if (p < 0.42) {
          const q = p / 0.42;
          out.bladeTipDir.set(
            0.0,
            THREE.MathUtils.lerp(0.72, 0.86, q),
            THREE.MathUtils.lerp(-0.69, 0.51, q)
          ).normalize();
          out.bladeEdgeDir.set(0.0, THREE.MathUtils.lerp(0.69, -0.51, q), THREE.MathUtils.lerp(0.72, 0.86, q)).normalize();
        } else {
          const q = (p - 0.42) / 0.58;
          out.bladeTipDir.set(
            0.0,
            THREE.MathUtils.lerp(0.86, -0.34, q),
            THREE.MathUtils.lerp(0.51, 0.94, q)
          ).normalize();
          out.bladeEdgeDir.set(0.0, THREE.MathUtils.lerp(-0.51, -0.94, q), THREE.MathUtils.lerp(0.86, -0.34, q)).normalize();
        }
        out.twoHandWeight = 1.0;
        lerpArm(
          out.lArm,
          p,
          0.42, 0.02,
          0.08, 0.24,
          -2.82, -1.04,
          -0.04, -0.06,
          -0.04, 0.0,
          1.62, 0.14,
          -0.06, -0.02
        );
        out.lElbowPole.set(0.44, -0.76, -0.35);
      } else {
        // Beat 3: Wide Rebound Arc UP into High Hasso right above right shoulder/ear!
        const p = easeInOutQuad((t - 0.60) / 0.40);
        out.hipYaw = THREE.MathUtils.lerp(0.22, -0.32, p);
        out.spineYaw = THREE.MathUtils.lerp(0.16, -0.22, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.88, 0.28, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.056, -0.022, p);

        lerpArm(
          out.rArm,
          p,
          0.02, 0.34,
          0.24, 0.06,
          -1.08, -2.28,
          0.06, -0.48,
          0.0, -0.28,
          0.14, 1.56,
          0.02, 0.35
        );
        if (p < 0.5) {
          const q = p / 0.5;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.0, -0.38, q),
            THREE.MathUtils.lerp(-0.34, 0.72, q),
            THREE.MathUtils.lerp(0.94, 0.58, q)
          ).normalize();
        } else {
          const q = (p - 0.5) / 0.5;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(-0.38, -0.18, q),
            THREE.MathUtils.lerp(0.72, 0.94, q),
            THREE.MathUtils.lerp(0.58, -0.28, q)
          ).normalize();
        }
        out.bladeEdgeDir.set(0.28, -0.28, 0.92).normalize();
        out.twoHandWeight = 1.0;
        lerpArm(
          out.lArm,
          p,
          0.02, 0.22,
          0.24, 0.14,
          -1.04, -1.90,
          -0.06, -0.62,
          0.0, 0.12,
          0.14, 1.38,
          -0.02, -0.25
        );
        out.lElbowPole.set(0.72, 0.18, 0.28);
      }
      break;
    }

    case 2: {
      // STRIKE 2: 180° Reverse Torso Turn + Wide Rising Diagonal Cut HIGH OVERHEAD
      out.stanceSide = -1;
      if (t < 0.24) {
        // Beat 1: Deep Reverse Coil clearly visible out to the right shoulder
        const p = easeInOutQuad(t / 0.24);
        out.hipYaw = THREE.MathUtils.lerp(-0.28, -0.62, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.22, -0.95, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.28, 0.50, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.022, -0.055, p);

        lerpArm(
          out.rArm,
          p,
          0.38, 0.04,
          0.04, -0.06,
          -2.38, -1.18,
          -0.58, -0.88,
          -0.36, -0.42,
          1.58, 1.68,
          0.35, -0.25
        );
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(-0.26, -0.64, p),
          THREE.MathUtils.lerp(0.92, -0.42, p),
          THREE.MathUtils.lerp(-0.28, -0.64, p)
        ).normalize();
        out.bladeEdgeDir.set(0.55, 0.62, 0.56).normalize();
        out.twoHandWeight = Math.max(0, 1 - p * 1.5);
        setArm(out.lArm, 0.06, 0.14, -1.08, -0.22, 0.16, 1.12, -0.15);
        out.lElbowPole.set(0.74, -0.45, -0.25);
      } else if (t < 0.66) {
        // Beat 2: Explosive ~180° Torso Reverse Uncoil + Rising Overhead Diagonal Slash!
        const p = easeOutCubic((t - 0.24) / 0.42);
        out.hipYaw = THREE.MathUtils.lerp(-0.62, 0.66, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.95, 1.05, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.50, 0.72, p);
        out.frontFootStomp = Math.sin(p * Math.PI);
        out.pelvisBob = THREE.MathUtils.lerp(-0.055, 0.0, p);

        lerpArm(
          out.rArm,
          p,
          0.04, 0.44,
          -0.06, 0.16,
          -1.18, -2.72,
          -0.88, 0.62,
          -0.42, 0.14,
          1.68, 0.78,
          -0.25, 0.25
        );
        if (p < 0.46) {
          const q = p / 0.46;
          out.rArm.elbowBendRad = THREE.MathUtils.lerp(1.68, 0.18, q);
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(-0.64, 0.16, q),
            THREE.MathUtils.lerp(-0.42, 0.26, q),
            THREE.MathUtils.lerp(-0.64, 0.95, q)
          ).normalize();
        } else {
          const q = (p - 0.46) / 0.54;
          out.rArm.elbowBendRad = THREE.MathUtils.lerp(0.18, 1.08, q);
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.16, 0.42, q),
            THREE.MathUtils.lerp(0.26, 0.86, q),
            THREE.MathUtils.lerp(0.95, 0.28, q)
          ).normalize();
        }
        out.bladeEdgeDir.set(0.56, 0.76, 0.32).normalize();
        out.twoHandWeight = 0.0;
        lerpArm(
          out.lArm,
          p,
          0.06, 0.14,
          0.14, -0.10,
          -1.08, 0.48,
          -0.22, 0.45,
          0.16, 0.38,
          1.12, 0.72,
          -0.15, -0.05
        );
        out.lElbowPole.set(0.56, -0.35, -0.68);
      } else {
        // Beat 3: High Apex Hold curving into High Left-Shoulder Prep for Strike 3
        const p = easeInOutQuad((t - 0.66) / 0.34);
        out.hipYaw = THREE.MathUtils.lerp(0.66, 0.50, p);
        out.spineYaw = THREE.MathUtils.lerp(1.05, 0.88, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.72, 0.32, p);
        out.frontFootStomp = 0;
        out.pelvisBob = 0.0;

        lerpArm(
          out.rArm,
          p,
          0.40, 0.32,
          0.18, 0.22,
          -2.62, -2.35,
          0.68, 0.55,
          0.16, 0.18,
          0.92, 1.48,
          0.25, 0.20
        );
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(0.42, 0.38, p),
          THREE.MathUtils.lerp(0.85, 0.82, p),
          THREE.MathUtils.lerp(0.30, -0.43, p)
        ).normalize();
        out.bladeEdgeDir.set(0.55, 0.68, 0.48).normalize();
        out.twoHandWeight = THREE.MathUtils.smoothstep(p, 0.30, 0.95);
        lerpArm(
          out.lArm,
          p,
          0.14, 0.24,
          -0.10, 0.14,
          0.48, -2.10,
          0.45, 0.28,
          0.38, 0.16,
          0.72, 1.38,
          -0.05, -0.15
        );
        out.lElbowPole.set(0.60, 0.10, 0.22);
      }
      break;
    }

    case 3: {
      // STRIKE 3: 180° Reverse Snap Turn + Long Extension Forward Slash -> High Upward Spin Prep
      out.stanceSide = 1;
      if (t < 0.22) {
        const p = easeInOutQuad(t / 0.22);
        out.hipYaw = THREE.MathUtils.lerp(0.50, 0.54, p);
        out.spineYaw = THREE.MathUtils.lerp(0.88, 0.92, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.32, 0.18, p);
        out.frontFootStomp = 0;
        out.pelvisBob = -0.022;

        setArm(out.rArm, 0.32, 0.22, -2.35, 0.55, 0.18, 1.48, 0.20);
        out.bladeTipDir.set(0.38, 0.82, -0.43).normalize();
        out.bladeEdgeDir.set(0.55, 0.65, 0.52).normalize();
        out.twoHandWeight = 1.0;
        setArm(out.lArm, 0.24, 0.14, -2.10, 0.28, 0.16, 1.38, -0.15);
        out.lElbowPole.set(0.58, 0.22, 0.22);
      } else if (t < 0.60) {
        // Beat 2: Explosive 180° Snap Turn & Long Straight Forward Extension
        const raw = (t - 0.22) / 0.38;
        const armP = easeOutCubic(Math.min(1, raw / 0.62));
        const lungeP = easeOutCubic(Math.max(0, (raw - 0.10) / 0.90));

        out.hipYaw = THREE.MathUtils.lerp(0.54, -0.48, lungeP);
        out.spineYaw = THREE.MathUtils.lerp(0.92, -0.76, lungeP);
        out.lungeAmount = THREE.MathUtils.lerp(0.18, 0.98, lungeP);
        out.frontFootStomp = Math.sin(lungeP * Math.PI);
        out.pelvisBob = THREE.MathUtils.lerp(-0.022, -0.072, lungeP);

        lerpArm(
          out.rArm,
          armP,
          0.32, 0.12,
          0.22, 0.26,
          -2.35, -1.52,
          0.55, -0.58,
          0.18, -0.18,
          1.48, 0.14,
          0.20, 0.05
        );
        if (armP < 0.48) {
          const q = armP / 0.48;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.38, 0.0, q),
            THREE.MathUtils.lerp(0.82, 0.18, q),
            THREE.MathUtils.lerp(-0.43, 0.98, q)
          ).normalize();
        } else {
          const q = (armP - 0.48) / 0.52;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.0, -0.52, q),
            THREE.MathUtils.lerp(0.18, 0.06, q),
            THREE.MathUtils.lerp(0.98, 0.85, q)
          ).normalize();
        }
        out.bladeEdgeDir.set(-0.35, -0.88, 0.32).normalize();
        out.twoHandWeight = 1.0;
        lerpArm(
          out.lArm,
          armP,
          0.24, 0.10,
          0.14, 0.22,
          -2.10, -1.48,
          0.28, -0.48,
          0.16, 0.04,
          1.38, 0.18,
          -0.15, -0.05
        );
        out.lElbowPole.set(0.48, -0.74, -0.35);
      } else {
        // Beat 3: High Upward Sweep Out of Lunge Ready for 360° Finisher!
        const p = easeInOutQuad((t - 0.60) / 0.40);
        out.hipYaw = THREE.MathUtils.lerp(-0.48, -0.30, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.76, -0.46, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.98, 0.28, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.072, -0.022, p);

        lerpArm(
          out.rArm,
          p,
          0.12, 0.34,
          0.26, -0.04,
          -1.52, -2.32,
          -0.58, -0.72,
          -0.18, -0.32,
          0.14, 1.52,
          0.05, 0.28
        );
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(-0.52, -0.48, p),
          THREE.MathUtils.lerp(0.06, 0.80, p),
          THREE.MathUtils.lerp(0.85, -0.36, p)
        ).normalize();
        out.bladeEdgeDir.set(0.45, 0.45, 0.77).normalize();
        out.twoHandWeight = Math.max(0, 1 - p * 1.2);
        lerpArm(
          out.lArm,
          p,
          0.10, 0.18,
          0.22, 0.12,
          -1.48, -1.65,
          -0.48, 0.24,
          0.04, 0.18,
          0.18, 1.25,
          -0.05, -0.12
        );
        out.lElbowPole.set(0.70, -0.20, 0.20);
      }
      break;
    }

    default: {
      // STRIKE 4 (FINISHER): 360° Senpuken Cyclone Spin on Raised Wide Arm -> Towering Skyward Spiral Finish
      out.stanceSide = 1;
      if (t < 0.18) {
        const p = easeInOutQuad(t / 0.18);
        out.hipYaw = THREE.MathUtils.lerp(-0.30, -0.44, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.46, -0.62, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.28, 0.36, p);
        out.frontFootStomp = 0;
        out.pelvisBob = -0.03;

        lerpArm(
          out.rArm,
          p,
          0.36, 0.42,
          -0.02, -0.04,
          -2.32, -2.48,
          -0.62, -0.78,
          -0.28, -0.38,
          1.48, 1.58,
          0.25, 0.25
        );
        out.bladeTipDir.set(-0.50, 0.78, -0.38).normalize();
        out.bladeEdgeDir.set(0.45, 0.42, 0.78).normalize();
        out.twoHandWeight = 0.0;
        setArm(out.lArm, 0.16, 0.12, -1.65, 0.30, 0.22, 1.28, -0.15);
        out.lElbowPole.set(0.74, -0.20, 0.20);
      } else if (t < 0.78) {
        // Beat 2: Full 360° Cyclone Body Spin driven cleanly by modelPivot.rotation.y (0 -> 2π)
        const spinP = easeInOutQuad((t - 0.18) / 0.60);
        out.hipYaw = 0.0;
        out.spineYaw = 0.18;
        out.lungeAmount = 0.42;
        out.frontFootStomp = 0;
        out.pelvisBob = -0.032;

        // Raised above shoulder plane so the sweeping blade arc reads sharply around the 360° spin!
        setArm(
          out.rArm,
          0.32,
          -0.02,
          -1.84 - Math.sin(spinP * Math.PI) * 0.16,
          -1.32,
          -0.34,
          0.16,
          0.12
        );
        out.bladeTipDir.set(-0.92, 0.26, 0.28).normalize();
        out.bladeEdgeDir.set(0.28, 0.0, 0.96).normalize();
        out.twoHandWeight = 0.0;
        setArm(out.lArm, 0.24, -0.04, -1.68, 1.32, 0.30, 0.24, -0.12);
        out.lElbowPole.set(0.35, -0.78, -0.40);
      } else {
        // Beat 3: Smooth Spiral Finish HIGH OVERHEAD into Towering Jodan Ready!
        const p = easeInOutQuad((t - 0.78) / 0.22);
        out.hipYaw = THREE.MathUtils.lerp(0.0, -0.16, p);
        out.spineYaw = THREE.MathUtils.lerp(0.18, -0.08, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.42, 0.24, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.032, -0.018, p);

        lerpArm(
          out.rArm,
          p,
          0.32, 0.42,
          -0.02, 0.08,
          -1.84, -2.68,
          -1.32, 0.12,
          -0.34, 0.02,
          0.16, 1.46,
          0.12, 0.10
        );
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(-0.92, 0.06, p),
          THREE.MathUtils.lerp(0.26, 0.86, p),
          THREE.MathUtils.lerp(0.28, -0.50, p)
        ).normalize();
        out.bladeEdgeDir.set(0.0, 0.50, 0.86).normalize();
        out.twoHandWeight = THREE.MathUtils.smoothstep(p, 0.25, 0.90);
        lerpArm(
          out.lArm,
          p,
          0.24, 0.38,
          -0.04, 0.08,
          -1.68, -2.58,
          1.32, -0.12,
          0.30, -0.02,
          0.24, 1.44,
          -0.12, -0.10
        );
        out.lElbowPole.set(0.66, 0.54, 0.34);
      }
      break;
    }
  }
}

// Module-scope zero-GC scratch helpers for Direct Joint-Angle & Two-Bone Solvers
const _shPos = new THREE.Vector3();
const _elPos = new THREE.Vector3();
const _wrPos = new THREE.Vector3();
const _clPos = new THREE.Vector3();
const _toWrist = new THREE.Vector3();
const _uDir = new THREE.Vector3();
const _poleOrtho = new THREE.Vector3();
const _desUpper = new THREE.Vector3();
const _desFore = new THREE.Vector3();
const _curUpper = new THREE.Vector3();
const _curFore = new THREE.Vector3();
const _curClav = new THREE.Vector3();
const _desClav = new THREE.Vector3();
const _fallbackAxis = new THREE.Vector3(0, 0, 1);
const _fallbackAlt = new THREE.Vector3(1, 0, 0);
const _rotStep = new THREE.Quaternion();
const _idQuat = new THREE.Quaternion();
const _slerpStep = new THREE.Quaternion();

const _armEuler = new THREE.Euler(0, 0, 0, 'YXZ');
const _qUpperArm = new THREE.Quaternion();
const _qRoll = new THREE.Quaternion();
const _axisYVec = new THREE.Vector3(0, 1, 0);
const _localFore = new THREE.Vector3();

const _curSide = new THREE.Vector3();
const _curEdgeO = new THREE.Vector3();
const _tgtTipN = new THREE.Vector3();
const _tgtEdgeN = new THREE.Vector3();
const _tgtSide = new THREE.Vector3();
const _tgtEdgeO = new THREE.Vector3();
const _matCur = new THREE.Matrix4();
const _matTgt = new THREE.Matrix4();
const _qCur = new THREE.Quaternion();
const _qTgt = new THREE.Quaternion();

export interface BoneCharRotator {
  pivot: THREE.Object3D;
  applyBoneCharQuat: (bone: THREE.Object3D | null, charQuat: THREE.Quaternion) => void;
}

function getLocalInPivot(pivot: THREE.Object3D, node: THREE.Object3D, out: THREE.Vector3) {
  node.getWorldPosition(out);
  pivot.worldToLocal(out);
}

/**
 * Direct Joint-Angle Arm Solver (bind-pose-agnostic & clip-override safe):
 * Computes exact clavicle, upperarm, and forearm world directions in modelPivot space
 * directly from (armSwingX, armSweepY, armAbductZ, elbowBendRad, elbowRollRad),
 * completely replacing Walk_Loop / Sprint_Loop arm swing while honoring anatomical
 * elbow hinge bending across 7°..110° without ever locking straight at unreachable IK distances.
 */
export function solveGlTFDirectJointArm(
  rotator: BoneCharRotator,
  isRight: boolean,
  clavicleBone: THREE.Object3D | null,
  upperArmBone: THREE.Object3D | null,
  lowerArmBone: THREE.Object3D | null,
  handBone: THREE.Object3D | null,
  angles: ArmJointAngles,
  blend: number
): void {
  if (!upperArmBone || !lowerArmBone || !handBone || blend <= 1e-3) return;
  const pivot = rotator.pivot;
  const sideSign = isRight ? -1 : 1;

  // 1. Align clavicle directly in character space (eliminates clip shoulder droop/swing)
  if (clavicleBone) {
    pivot.updateMatrixWorld(true);
    getLocalInPivot(pivot, clavicleBone, _clPos);
    getLocalInPivot(pivot, upperArmBone, _shPos);
    _curClav.subVectors(_shPos, _clPos);
    if (_curClav.lengthSq() > 1e-5) {
      _curClav.normalize();
      _desClav.set(
        sideSign * Math.cos(angles.clavicleLift) * Math.cos(angles.clavicleFwd),
        Math.sin(angles.clavicleLift),
        Math.sin(angles.clavicleFwd)
      ).normalize();
      if (_curClav.dot(_desClav) > -0.999) {
        _rotStep.setFromUnitVectors(_curClav, _desClav);
        _slerpStep.copy(_idQuat).slerp(_rotStep, blend);
        rotator.applyBoneCharQuat(clavicleBone, _slerpStep);
      }
    }
  }

  // 2. Align upperarm directly in character space from Euler(armSwingX, armSweepY, armAbductZ, 'YXZ')
  pivot.updateMatrixWorld(true);
  getLocalInPivot(pivot, upperArmBone, _shPos);
  getLocalInPivot(pivot, lowerArmBone, _elPos);
  _curUpper.subVectors(_elPos, _shPos);
  if (_curUpper.lengthSq() < 1e-5) return;
  _curUpper.normalize();

  _armEuler.set(angles.armSwingX, angles.armSweepY, angles.armAbductZ, 'YXZ');
  _qUpperArm.setFromEuler(_armEuler);

  _desUpper.set(0, -1, 0).applyQuaternion(_qUpperArm).normalize();
  if (_curUpper.dot(_desUpper) > -0.999) {
    _rotStep.setFromUnitVectors(_curUpper, _desUpper);
    _slerpStep.copy(_idQuat).slerp(_rotStep, blend);
    rotator.applyBoneCharQuat(upperArmBone, _slerpStep);
  }

  // 3. Align forearm explicitly by elbowBendRad + elbowRollRad in the upper-arm plane
  pivot.updateMatrixWorld(true);
  getLocalInPivot(pivot, lowerArmBone, _elPos);
  getLocalInPivot(pivot, handBone, _wrPos);
  _curFore.subVectors(_wrPos, _elPos);
  if (_curFore.lengthSq() < 1e-5) return;
  _curFore.normalize();

  const bend = THREE.MathUtils.clamp(angles.elbowBendRad, 0.12, 2.15);
  _localFore.set(0, -Math.cos(bend), Math.sin(bend));
  if (Math.abs(angles.elbowRollRad) > 1e-4) {
    _qRoll.setFromAxisAngle(_axisYVec, angles.elbowRollRad);
    _localFore.applyQuaternion(_qRoll);
  }
  _desFore.copy(_localFore).applyQuaternion(_qUpperArm).normalize();

  if (_curFore.dot(_desFore) > -0.999) {
    _rotStep.setFromUnitVectors(_curFore, _desFore);
    _slerpStep.copy(_idQuat).slerp(_rotStep, blend);
    rotator.applyBoneCharQuat(lowerArmBone, _slerpStep);
  }
}

/**
 * Computes distal wrist position & blends toward kashira pommel target for two-handed grips,
 * falling back smoothly to direct joint angles when one-handed (twoHandWeight = 0).
 */
export function solveGlTFUpperLimbIK(
  rotator: BoneCharRotator,
  upperArmBone: THREE.Object3D | null,
  lowerArmBone: THREE.Object3D | null,
  handBone: THREE.Object3D | null,
  targetWristCharPos: THREE.Vector3,
  poleHintCharDir: THREE.Vector3,
  minBendRad: number,
  maxBendRad: number,
  blend: number
): void {
  if (!upperArmBone || !lowerArmBone || !handBone || blend <= 1e-3) return;
  const pivot = rotator.pivot;

  pivot.updateMatrixWorld(true);
  getLocalInPivot(pivot, upperArmBone, _shPos);
  getLocalInPivot(pivot, lowerArmBone, _elPos);
  getLocalInPivot(pivot, handBone, _wrPos);

  const l1 = Math.max(0.05, _shPos.distanceTo(_elPos));
  const l2 = Math.max(0.05, _elPos.distanceTo(_wrPos));

  _toWrist.subVectors(targetWristCharPos, _shPos);
  let dist = _toWrist.length();
  if (dist < 1e-4) {
    _uDir.set(0, -1, 0);
    dist = 1e-4;
  } else {
    _uDir.copy(_toWrist).multiplyScalar(1 / dist);
  }

  const maxExtCos = Math.cos(Math.PI - Math.max(0.05, minBendRad));
  const maxDist = Math.sqrt(Math.max(1e-4, l1 * l1 + l2 * l2 - 2 * l1 * l2 * maxExtCos));
  const minExtCos = Math.cos(Math.PI - Math.min(Math.PI - 0.12, maxBendRad));
  const minDist = Math.max(
    Math.abs(l1 - l2) + 0.04,
    Math.sqrt(Math.max(1e-4, l1 * l1 + l2 * l2 - 2 * l1 * l2 * minExtCos))
  );
  const clampedDist = THREE.MathUtils.clamp(dist, minDist, maxDist);

  const cosAlpha = THREE.MathUtils.clamp(
    (l1 * l1 + clampedDist * clampedDist - l2 * l2) / (2 * l1 * clampedDist),
    -1,
    1
  );
  const alpha = Math.acos(cosAlpha);

  _poleOrtho.copy(poleHintCharDir).addScaledVector(_uDir, -poleHintCharDir.dot(_uDir));
  if (_poleOrtho.lengthSq() < 1e-5) {
    const fb = Math.abs(_uDir.z) < 0.9 ? _fallbackAxis : _fallbackAlt;
    _poleOrtho.copy(fb).addScaledVector(_uDir, -fb.dot(_uDir));
  }
  _poleOrtho.normalize();

  _desUpper
    .copy(_uDir)
    .multiplyScalar(Math.cos(alpha))
    .addScaledVector(_poleOrtho, Math.sin(alpha))
    .normalize();

  _curUpper.subVectors(_elPos, _shPos).normalize();
  if (_curUpper.dot(_desUpper) > -0.999) {
    _rotStep.setFromUnitVectors(_curUpper, _desUpper);
    _slerpStep.copy(_idQuat).slerp(_rotStep, blend);
    rotator.applyBoneCharQuat(upperArmBone, _slerpStep);
  }

  pivot.updateMatrixWorld(true);
  getLocalInPivot(pivot, upperArmBone, _shPos);
  getLocalInPivot(pivot, lowerArmBone, _elPos);
  getLocalInPivot(pivot, handBone, _wrPos);

  _curFore.subVectors(_wrPos, _elPos).normalize();
  _desFore.copy(_shPos).addScaledVector(_uDir, clampedDist).sub(_elPos).normalize();

  if (_curFore.lengthSq() > 0.5 && _desFore.lengthSq() > 0.5 && _curFore.dot(_desFore) > -0.999) {
    _rotStep.setFromUnitVectors(_curFore, _desFore);
    _slerpStep.copy(_idQuat).slerp(_rotStep, blend);
    rotator.applyBoneCharQuat(lowerArmBone, _slerpStep);
  }
}

/**
 * Aligns a hand bone in closed loop using right-handed orthonormal bases (det = +1)
 * so both the katana tip axis AND sharp edge (hasuji) match target directions cleanly.
 */
export function alignGlTFBladeToHasuji(
  rotator: BoneCharRotator,
  handBone: THREE.Object3D | null,
  curTipCharDir: THREE.Vector3,
  curEdgeCharDir: THREE.Vector3,
  tgtTipCharDir: THREE.Vector3,
  tgtEdgeCharDir: THREE.Vector3,
  blend: number
): void {
  if (!handBone || blend <= 1e-3) return;
  if (curTipCharDir.lengthSq() < 1e-5 || tgtTipCharDir.lengthSq() < 1e-5) return;

  _curSide.crossVectors(curTipCharDir, curEdgeCharDir);
  if (_curSide.lengthSq() < 1e-5) return;
  _curSide.normalize();
  _curEdgeO.crossVectors(_curSide, curTipCharDir).normalize();

  _tgtTipN.copy(tgtTipCharDir).normalize();
  _tgtEdgeN.copy(tgtEdgeCharDir).normalize();
  _tgtSide.crossVectors(_tgtTipN, _tgtEdgeN);
  if (_tgtSide.lengthSq() < 1e-5) {
    const fb = Math.abs(_tgtTipN.y) < 0.9 ? _fallbackAlt : _fallbackAxis;
    _tgtSide.crossVectors(_tgtTipN, fb);
  }
  _tgtSide.normalize();
  _tgtEdgeO.crossVectors(_tgtSide, _tgtTipN).normalize();

  _matCur.makeBasis(_curSide, curTipCharDir, _curEdgeO);
  _matTgt.makeBasis(_tgtSide, _tgtTipN, _tgtEdgeO);
  _qCur.setFromRotationMatrix(_matCur).normalize();
  _qTgt.setFromRotationMatrix(_matTgt).normalize();

  _rotStep.copy(_qTgt).multiply(_qCur.invert()).normalize();
  _slerpStep.copy(_idQuat).slerp(_rotStep, blend).normalize();
  rotator.applyBoneCharQuat(handBone, _slerpStep);
}
