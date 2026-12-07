/**
 * KenjutsuKinematics: Closed-Loop Two-Bone IK & Katana Hasuji Choreography
 * for the 65-bone glTF Ninja Rig:
 *  - Drives the dominant right arm via clavicle lift/protraction, chest-relative
 *    wrist targets (rWristOffset), and anatomical elbow poles (rElbowPole) solved
 *    by solveGlTFUpperLimbIK — keeping high overhead raises, visible elbow flexion
 *    during windups, crisp extension along the slash, and immunity to clip arm swing.
 *  - Pairs with closed-loop blade hasuji orientation (alignGlTFBladeToHasuji)
 *    and seamless 1H-counterweight / 2H-kashira-pommel coupling for the left arm.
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

  // Dominant Right Arm Two-Bone IK targets (chest-relative in modelPivot space) + blade hasuji
  rClavicleLift: number;
  rClavicleFwd: number;
  rWristOffset: THREE.Vector3;
  rElbowPole: THREE.Vector3;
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
    rClavicleLift: 0.08,
    rClavicleFwd: 0.12,
    rWristOffset: new THREE.Vector3(-0.02, 0.03, 0.36),
    rElbowPole: new THREE.Vector3(-0.62, -0.68, -0.38),
    bladeTipDir: new THREE.Vector3(0.06, 0.62, 0.78).normalize(),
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
 * Evaluates the 5 Gohon Kamae combat guards with natural Two-Bone IK wrist targets.
 */
export function evaluateKenjutsuIdlePose(
  stance: KenjutsuStance,
  time: number,
  isParrying: boolean,
  out: KenjutsuPoseFrame
): void {
  const breathe = Math.sin(time * 2.4);
  const effectiveStance: KenjutsuStance = isParrying ? 'hasso' : stance;

  out.pelvisBob = -0.024 + breathe * 0.005;
  out.frontFootStomp = 0;
  out.twoHandWeight = 0.0;

  switch (effectiveStance) {
    case 'chudan': {
      out.hipYaw = -0.20;
      out.spineYaw = -0.14;
      out.stanceSide = 1;
      out.lungeAmount = 0.28;
      out.rClavicleLift = 0.12;
      out.rClavicleFwd = 0.10;
      // Elbow visibly bent ~92°, pushed outward from right ribs
      out.rWristOffset.set(-0.11, 0.07 + breathe * 0.012, 0.31);
      out.rElbowPole.set(-0.88, -0.44, -0.22);
      out.bladeTipDir.set(0.08, 0.62, 0.78).normalize();
      out.bladeEdgeDir.set(0.0, -0.78, 0.62).normalize();
      // Left counterbalance arm in compact shinobi chest-guard
      setArm(out.lArm, 0.08, 0.10, -1.16, -0.34, 0.28, 1.54, -0.14);
      out.lElbowPole.set(0.84, -0.42, -0.26);
      break;
    }
    case 'jodan': {
      // High one-handed overhead Jodan guard with outward bent elbow
      out.hipYaw = -0.18;
      out.spineYaw = -0.08;
      out.stanceSide = -1;
      out.lungeAmount = 0.24;
      out.rClavicleLift = 0.38;
      out.rClavicleFwd = 0.06;
      out.rWristOffset.set(-0.14, 0.35 + breathe * 0.012, 0.20);
      out.rElbowPole.set(-0.90, -0.18, 0.40);
      out.bladeTipDir.set(-0.04, 0.80, -0.60).normalize();
      out.bladeEdgeDir.set(0.0, 0.60, 0.80).normalize();
      setArm(out.lArm, 0.12, 0.12, -1.42, -0.44, 0.34, 1.66, -0.18);
      out.lElbowPole.set(0.84, -0.30, -0.24);
      break;
    }
    case 'gedan': {
      out.hipYaw = -0.20;
      out.spineYaw = -0.14;
      out.stanceSide = 1;
      out.lungeAmount = 0.24;
      out.rClavicleLift = -0.02;
      out.rClavicleFwd = 0.08;
      out.rWristOffset.set(-0.14, -0.16 + breathe * 0.008, 0.26);
      out.rElbowPole.set(-0.84, -0.26, -0.48);
      out.bladeTipDir.set(0.10, -0.58, 0.81).normalize();
      out.bladeEdgeDir.set(0.0, 0.81, 0.58).normalize();
      setArm(out.lArm, 0.04, 0.08, -1.06, -0.28, 0.28, 1.48, -0.12);
      out.lElbowPole.set(0.82, -0.44, -0.32);
      break;
    }
    case 'hasso': {
      // High Hasso / Parry guard held beside right shoulder, left arm raised in diagonal guard
      out.hipYaw = -0.34;
      out.spineYaw = -0.26;
      out.stanceSide = -1;
      out.lungeAmount = 0.28;
      out.rClavicleLift = 0.36;
      out.rClavicleFwd = 0.04;
      out.rWristOffset.set(-0.26, 0.28 + breathe * 0.010, 0.20);
      out.rElbowPole.set(-0.88, -0.34, 0.32);
      out.bladeTipDir.set(-0.22, 0.92, -0.32).normalize();
      out.bladeEdgeDir.set(0.28, -0.32, 0.90).normalize();
      setArm(out.lArm, 0.16, 0.14, -1.48, -0.52, 0.30, 1.68, -0.22);
      out.lElbowPole.set(0.84, -0.22, -0.20);
      break;
    }
    case 'waki': {
      out.hipYaw = -0.44;
      out.spineYaw = -0.28;
      out.stanceSide = -1;
      out.lungeAmount = 0.30;
      out.rClavicleLift = -0.02;
      out.rClavicleFwd = -0.08;
      out.rWristOffset.set(-0.34, -0.20, -0.18);
      out.rElbowPole.set(-0.84, 0.38, -0.38);
      out.bladeTipDir.set(-0.24, -0.54, -0.81).normalize();
      out.bladeEdgeDir.set(-0.45, -0.68, 0.58).normalize();
      setArm(out.lArm, 0.08, 0.14, -1.24, -0.32, 0.26, 1.56, -0.15);
      out.lElbowPole.set(0.84, -0.44, -0.22);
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
  out.hipYaw = THREE.MathUtils.lerp(-0.20, 0.0, p);
  out.spineYaw = THREE.MathUtils.lerp(-0.14, 0.0, p);
  out.lungeAmount = THREE.MathUtils.lerp(0.28, 0.0, p);
  out.frontFootStomp = 0;
  out.pelvisBob = THREE.MathUtils.lerp(-0.024, 0.0, p);

  out.rClavicleLift = THREE.MathUtils.lerp(0.12, -0.04, p);
  out.rClavicleFwd = THREE.MathUtils.lerp(0.10, 0.0, p);
  out.rWristOffset.set(
    THREE.MathUtils.lerp(-0.11, -0.24, p),
    THREE.MathUtils.lerp(0.07, -0.40, p),
    THREE.MathUtils.lerp(0.31, 0.04, p)
  );
  out.rElbowPole.set(-0.82, -0.28, -0.50);
  out.bladeTipDir.set(
    THREE.MathUtils.lerp(0.08, 0.14, p),
    THREE.MathUtils.lerp(0.62, -0.82, p),
    THREE.MathUtils.lerp(0.78, -0.55, p)
  ).normalize();
  out.bladeEdgeDir.set(0.0, THREE.MathUtils.lerp(-0.78, -0.55, p), THREE.MathUtils.lerp(0.62, 0.83, p)).normalize();

  out.twoHandWeight = 0.0;
  lerpArm(
    out.lArm,
    p,
    0.08, 0.0,
    0.10, 0.0,
    -1.16, -0.14,
    -0.34, 0.04,
    0.28, 0.16,
    1.54, 0.24,
    -0.14, 0.0
  );
  out.lElbowPole.set(0.75, -0.45, -0.45);
}

/**
 * Parry-to-Riposte: high defensive parry followed by a fast one-handed lunge thrust
 * with left arm counter-whipping back for athletic balance.
 */
export function evaluateKenjutsuRipostePose(
  tRaw: number,
  out: KenjutsuPoseFrame
): void {
  const t = THREE.MathUtils.clamp(tRaw, 0, 1);
  out.stanceSide = 1;
  out.twoHandWeight = 0.0;

  if (t < 0.22) {
    const p = easeInOutQuad(t / 0.22);
    out.hipYaw = THREE.MathUtils.lerp(-0.34, -0.28, p);
    out.spineYaw = THREE.MathUtils.lerp(-0.26, -0.20, p);
    out.lungeAmount = THREE.MathUtils.lerp(0.28, 0.18, p);
    out.frontFootStomp = 0;
    out.pelvisBob = -0.028;

    out.rClavicleLift = THREE.MathUtils.lerp(0.36, 0.28, p);
    out.rClavicleFwd = 0.06;
    out.rWristOffset.set(
      THREE.MathUtils.lerp(-0.26, -0.18, p),
      0.28,
      0.20
    );
    out.rElbowPole.set(-0.88, -0.32, 0.34);
    out.bladeTipDir.set(0.14, 0.92, 0.36).normalize();
    out.bladeEdgeDir.set(-0.25, -0.36, 0.90).normalize();
    setArm(out.lArm, 0.14, 0.14, -1.46, -0.48, 0.30, 1.64, -0.20);
    out.lElbowPole.set(0.84, -0.22, -0.20);
  } else if (t < 0.58) {
    const raw = (t - 0.22) / 0.36;
    const armExt = easeOutCubic(Math.min(1, raw / 0.55));
    const footDrive = easeOutCubic(Math.max(0, (raw - 0.12) / 0.88));
    out.hipYaw = THREE.MathUtils.lerp(-0.28, 0.28, footDrive);
    out.spineYaw = THREE.MathUtils.lerp(-0.20, 0.26, footDrive);
    out.lungeAmount = THREE.MathUtils.lerp(0.18, 0.96, footDrive);
    out.frontFootStomp = Math.sin(footDrive * Math.PI);
    out.pelvisBob = THREE.MathUtils.lerp(-0.028, -0.072, footDrive);

    out.rClavicleLift = THREE.MathUtils.lerp(0.28, 0.12, armExt);
    out.rClavicleFwd = THREE.MathUtils.lerp(0.06, 0.26, armExt);
    out.rWristOffset.set(
      THREE.MathUtils.lerp(-0.18, -0.04, armExt),
      THREE.MathUtils.lerp(0.28, 0.06, armExt),
      THREE.MathUtils.lerp(0.20, 0.47, armExt)
    );
    out.rElbowPole.set(
      THREE.MathUtils.lerp(-0.88, -0.78, armExt),
      THREE.MathUtils.lerp(-0.32, -0.54, armExt),
      THREE.MathUtils.lerp(0.34, -0.30, armExt)
    );
    out.bladeTipDir.set(
      THREE.MathUtils.lerp(0.14, 0.0, armExt),
      THREE.MathUtils.lerp(0.92, 0.08, armExt),
      THREE.MathUtils.lerp(0.36, 1.0, armExt)
    ).normalize();
    out.bladeEdgeDir.set(0.0, -1.0, 0.08).normalize();
    // Counterbalance left arm sweeps back/out as right arm thrusts forward
    lerpArm(
      out.lArm,
      armExt,
      0.14, 0.06,
      0.14, -0.10,
      -1.46, 0.62,
      -0.48, 0.34,
      0.30, 0.38,
      1.64, 1.02,
      -0.20, -0.06
    );
    out.lElbowPole.set(0.76, -0.45, -0.45);
  } else {
    const p = easeInOutQuad((t - 0.58) / 0.42);
    out.hipYaw = THREE.MathUtils.lerp(0.28, -0.30, p);
    out.spineYaw = THREE.MathUtils.lerp(0.26, -0.22, p);
    out.lungeAmount = THREE.MathUtils.lerp(0.96, 0.28, p);
    out.frontFootStomp = 0;
    out.pelvisBob = THREE.MathUtils.lerp(-0.072, -0.024, p);

    out.rClavicleLift = THREE.MathUtils.lerp(0.12, 0.36, p);
    out.rClavicleFwd = THREE.MathUtils.lerp(0.26, 0.04, p);
    out.rWristOffset.set(
      THREE.MathUtils.lerp(-0.04, -0.26, p),
      THREE.MathUtils.lerp(0.06, 0.28, p),
      THREE.MathUtils.lerp(0.47, 0.20, p)
    );
    out.rElbowPole.set(
      THREE.MathUtils.lerp(-0.78, -0.88, p),
      THREE.MathUtils.lerp(-0.54, -0.34, p),
      THREE.MathUtils.lerp(-0.30, 0.32, p)
    );
    out.bladeTipDir.set(
      THREE.MathUtils.lerp(0.0, -0.22, p),
      THREE.MathUtils.lerp(0.08, 0.92, p),
      THREE.MathUtils.lerp(1.0, -0.32, p)
    ).normalize();
    out.bladeEdgeDir.set(0.28, THREE.MathUtils.lerp(-1.0, -0.32, p), THREE.MathUtils.lerp(0.08, 0.90, p)).normalize();
    lerpArm(
      out.lArm,
      p,
      0.06, 0.16,
      -0.10, 0.14,
      0.62, -1.48,
      0.34, -0.52,
      0.38, 0.30,
      1.02, 1.68,
      -0.06, -0.22
    );
    out.lElbowPole.set(0.84, -0.22, -0.20);
  }
}

/**
 * Signature 5-Strike Fast One-Handed Shinobi Katana Choreography:
 *  0 = Fast High Coiled Draw -> Wide Diagonal Front Cleave -> Jodan Follow-Through
 *  1 = Overhead Jodan Windup -> Full-Reach Vertical Cleave -> Rebound into High Hasso
 *  2 = 180° Reverse Torso Twist -> Wide Rising Diagonal Slash Overhead
 *  3 = 180° Reverse Snap Turn -> Long Forward Extension Slash -> Spin Prep
 *  4 = 360° Senpuken Cyclone Spin on Extended Arm -> Skyward Finish
 * Left arm drives dynamic boxing/shinobi counterweight throughout every strike (twoHandWeight = 0).
 */
export function evaluateKenjutsuStrikePose(
  strikeIdx: number,
  tRaw: number,
  out: KenjutsuPoseFrame
): void {
  const t = THREE.MathUtils.clamp(tRaw, 0, 1);
  out.twoHandWeight = 0.0;

  switch (((strikeIdx % 5) + 5) % 5) {
    case 0: {
      // STRIKE 0: High Coiled Draw -> Wide Diagonal Front Cut -> Overhead Jodan Arc
      out.stanceSide = 1;
      if (t < 0.26) {
        const p = easeOutCubic(t / 0.26);
        out.hipYaw = THREE.MathUtils.lerp(-0.20, -0.48, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.14, -0.70, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.28, 0.20, p);
        out.frontFootStomp = 0;
        out.pelvisBob = -0.022;

        out.rClavicleLift = THREE.MathUtils.lerp(0.12, 0.42, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.10, 0.02, p);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.11, -0.28, p),
          THREE.MathUtils.lerp(0.07, 0.34, p),
          THREE.MathUtils.lerp(0.31, 0.08, p)
        );
        out.rElbowPole.set(-0.90, -0.24, 0.38);
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(0.08, -0.34, p),
          THREE.MathUtils.lerp(0.62, 0.88, p),
          THREE.MathUtils.lerp(0.78, -0.34, p)
        ).normalize();
        out.bladeEdgeDir.set(0.25, 0.65, 0.72).normalize();
        // Left arm sights forward across chest as right shoulder coils back
        lerpArm(
          out.lArm,
          p,
          0.08, 0.14,
          0.10, 0.16,
          -1.16, -1.42,
          -0.34, -0.46,
          0.28, 0.30,
          1.54, 1.62,
          -0.14, -0.18
        );
        out.lElbowPole.set(0.84, -0.22, -0.22);
      } else if (t < 0.58) {
        // Beat 2: Wide high-to-front sweeping cleave with full reach & counter-whip
        const p = easeOutCubic((t - 0.26) / 0.32);
        out.hipYaw = THREE.MathUtils.lerp(-0.48, 0.52, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.70, 0.80, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.20, 0.82, p);
        out.frontFootStomp = Math.sin(p * Math.PI);
        out.pelvisBob = -0.048 * Math.sin(p * Math.PI * 0.8);

        out.rClavicleLift = THREE.MathUtils.lerp(0.42, 0.18, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.02, 0.22, p);
        if (p < 0.50) {
          const q = p / 0.50;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(-0.28, 0.02, q),
            THREE.MathUtils.lerp(0.34, 0.16, q),
            THREE.MathUtils.lerp(0.08, 0.48, q)
          );
        } else {
          const q = (p - 0.50) / 0.50;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(0.02, 0.24, q),
            THREE.MathUtils.lerp(0.16, 0.08, q),
            THREE.MathUtils.lerp(0.48, 0.30, q)
          );
        }
        out.rElbowPole.set(
          THREE.MathUtils.lerp(-0.90, -0.74, p),
          THREE.MathUtils.lerp(-0.24, -0.58, p),
          THREE.MathUtils.lerp(0.38, -0.34, p)
        );
        if (p < 0.45) {
          const q = p / 0.45;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(-0.34, 0.0, q),
            THREE.MathUtils.lerp(0.88, 0.26, q),
            THREE.MathUtils.lerp(-0.34, 0.96, q)
          ).normalize();
        } else {
          const q = (p - 0.45) / 0.55;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.0, 0.78, q),
            THREE.MathUtils.lerp(0.26, 0.36, q),
            THREE.MathUtils.lerp(0.96, 0.52, q)
          ).normalize();
        }
        out.bladeEdgeDir.set(0.22, -0.78, 0.58).normalize();
        lerpArm(
          out.lArm,
          p,
          0.14, 0.08,
          0.16, -0.12,
          -1.42, 0.68,
          -0.46, 0.40,
          0.30, 0.38,
          1.62, 1.04,
          -0.18, -0.06
        );
        out.lElbowPole.set(0.76, -0.45, -0.45);
      } else {
        // Beat 3: Post-Strike Inertial Arc HIGH OVERHEAD into Jodan!
        const p = easeInOutQuad((t - 0.58) / 0.42);
        out.hipYaw = THREE.MathUtils.lerp(0.52, -0.18, p);
        out.spineYaw = THREE.MathUtils.lerp(0.80, -0.08, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.82, 0.24, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.036, 0.0, p);

        out.rClavicleLift = THREE.MathUtils.lerp(0.18, 0.38, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.22, 0.06, p);
        if (p < 0.50) {
          const q = p / 0.50;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(0.24, 0.06, q),
            THREE.MathUtils.lerp(0.08, 0.36, q),
            THREE.MathUtils.lerp(0.30, 0.28, q)
          );
        } else {
          const q = (p - 0.50) / 0.50;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(0.06, -0.14, q),
            THREE.MathUtils.lerp(0.36, 0.36, q),
            THREE.MathUtils.lerp(0.28, 0.20, q)
          );
        }
        out.rElbowPole.set(
          THREE.MathUtils.lerp(-0.74, -0.90, p),
          THREE.MathUtils.lerp(-0.58, -0.18, p),
          THREE.MathUtils.lerp(-0.34, 0.40, p)
        );
        if (p < 0.5) {
          const q = p / 0.5;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.78, 0.14, q),
            THREE.MathUtils.lerp(0.36, 0.95, q),
            THREE.MathUtils.lerp(0.52, 0.24, q)
          ).normalize();
        } else {
          const q = (p - 0.5) / 0.5;
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.14, -0.04, q),
            THREE.MathUtils.lerp(0.95, 0.80, q),
            THREE.MathUtils.lerp(0.24, -0.60, q)
          ).normalize();
        }
        out.bladeEdgeDir.set(0.0, 0.60, 0.80).normalize();
        lerpArm(
          out.lArm,
          p,
          0.08, 0.12,
          -0.12, 0.12,
          0.68, -1.42,
          0.40, -0.44,
          0.38, 0.34,
          1.04, 1.66,
          -0.06, -0.18
        );
        out.lElbowPole.set(0.84, -0.30, -0.24);
      }
      break;
    }

    case 1: {
      // STRIKE 1: Jodan Overhead Raise -> Full Vertical Cleave -> Rebound UP into High Hasso
      out.stanceSide = 1;
      if (t < 0.28) {
        const p = easeInOutQuad(t / 0.28);
        out.hipYaw = THREE.MathUtils.lerp(-0.18, -0.08, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.08, -0.04, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.24, 0.14, p);
        out.frontFootStomp = 0;
        out.pelvisBob = 0.0;

        out.rClavicleLift = THREE.MathUtils.lerp(0.36, 0.44, p);
        out.rClavicleFwd = 0.06;
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.14, -0.12, p),
          THREE.MathUtils.lerp(0.35, 0.42, p),
          THREE.MathUtils.lerp(0.20, 0.10, p)
        );
        out.rElbowPole.set(-0.90, -0.14, 0.42);
        out.bladeTipDir.set(0.0, 0.78, -0.62).normalize();
        out.bladeEdgeDir.set(0.0, 0.62, 0.78).normalize();
        lerpArm(
          out.lArm,
          p,
          0.12, 0.16,
          0.12, 0.16,
          -1.42, -1.56,
          -0.44, -0.50,
          0.34, 0.34,
          1.66, 1.72,
          -0.18, -0.20
        );
        out.lElbowPole.set(0.84, -0.26, -0.22);
      } else if (t < 0.60) {
        // Beat 2: Full-power Vertical Cleave forward & down + left arm snap counter-swing
        const p = easeOutCubic((t - 0.28) / 0.32);
        out.hipYaw = THREE.MathUtils.lerp(-0.08, 0.26, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.04, 0.22, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.14, 0.88, p);
        out.frontFootStomp = Math.sin(p * Math.PI);
        out.pelvisBob = -0.056 * p;

        out.rClavicleLift = THREE.MathUtils.lerp(0.44, 0.06, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.06, 0.24, p);
        if (p < 0.45) {
          const q = p / 0.45;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(-0.12, -0.04, q),
            THREE.MathUtils.lerp(0.42, 0.18, q),
            THREE.MathUtils.lerp(0.10, 0.48, q)
          );
        } else {
          const q = (p - 0.45) / 0.55;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(-0.04, -0.08, q),
            THREE.MathUtils.lerp(0.18, -0.14, q),
            THREE.MathUtils.lerp(0.48, 0.34, q)
          );
        }
        out.rElbowPole.set(
          THREE.MathUtils.lerp(-0.90, -0.78, p),
          THREE.MathUtils.lerp(-0.14, -0.52, p),
          THREE.MathUtils.lerp(0.42, -0.40, p)
        );
        if (p < 0.42) {
          const q = p / 0.42;
          out.bladeTipDir.set(
            0.0,
            THREE.MathUtils.lerp(0.78, 0.86, q),
            THREE.MathUtils.lerp(-0.62, 0.51, q)
          ).normalize();
          out.bladeEdgeDir.set(0.0, THREE.MathUtils.lerp(0.62, -0.51, q), THREE.MathUtils.lerp(0.78, 0.86, q)).normalize();
        } else {
          const q = (p - 0.42) / 0.58;
          out.bladeTipDir.set(
            0.0,
            THREE.MathUtils.lerp(0.86, -0.34, q),
            THREE.MathUtils.lerp(0.51, 0.94, q)
          ).normalize();
          out.bladeEdgeDir.set(0.0, THREE.MathUtils.lerp(-0.51, -0.94, q), THREE.MathUtils.lerp(0.86, -0.34, q)).normalize();
        }
        lerpArm(
          out.lArm,
          p,
          0.16, 0.06,
          0.16, -0.12,
          -1.56, 0.70,
          -0.50, 0.32,
          0.34, 0.40,
          1.72, 0.98,
          -0.20, -0.05
        );
        out.lElbowPole.set(0.76, -0.45, -0.45);
      } else {
        // Beat 3: Wide Rebound Arc UP into High Hasso right above right shoulder
        const p = easeInOutQuad((t - 0.60) / 0.40);
        out.hipYaw = THREE.MathUtils.lerp(0.26, -0.34, p);
        out.spineYaw = THREE.MathUtils.lerp(0.22, -0.26, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.88, 0.28, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.056, -0.024, p);

        out.rClavicleLift = THREE.MathUtils.lerp(0.06, 0.36, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.24, 0.04, p);
        if (p < 0.50) {
          const q = p / 0.50;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(-0.08, -0.34, q),
            THREE.MathUtils.lerp(-0.14, 0.12, q),
            THREE.MathUtils.lerp(0.34, 0.34, q)
          );
        } else {
          const q = (p - 0.50) / 0.50;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(-0.34, -0.26, q),
            THREE.MathUtils.lerp(0.12, 0.28, q),
            THREE.MathUtils.lerp(0.34, 0.20, q)
          );
        }
        out.rElbowPole.set(
          THREE.MathUtils.lerp(-0.78, -0.88, p),
          THREE.MathUtils.lerp(-0.52, -0.34, p),
          THREE.MathUtils.lerp(-0.40, 0.32, p)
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
            THREE.MathUtils.lerp(-0.38, -0.22, q),
            THREE.MathUtils.lerp(0.72, 0.92, q),
            THREE.MathUtils.lerp(0.58, -0.32, q)
          ).normalize();
        }
        out.bladeEdgeDir.set(0.28, -0.32, 0.90).normalize();
        lerpArm(
          out.lArm,
          p,
          0.06, 0.16,
          -0.12, 0.14,
          0.70, -1.48,
          0.32, -0.52,
          0.40, 0.30,
          0.98, 1.68,
          -0.05, -0.22
        );
        out.lElbowPole.set(0.84, -0.22, -0.20);
      }
      break;
    }

    case 2: {
      // STRIKE 2: 180° Reverse Torso Turn + Wide Rising Diagonal Cut HIGH OVERHEAD
      out.stanceSide = -1;
      if (t < 0.24) {
        const p = easeInOutQuad(t / 0.24);
        out.hipYaw = THREE.MathUtils.lerp(-0.34, -0.66, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.26, -0.98, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.28, 0.50, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.024, -0.055, p);

        out.rClavicleLift = THREE.MathUtils.lerp(0.36, 0.04, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.04, -0.08, p);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.26, -0.38, p),
          THREE.MathUtils.lerp(0.28, -0.12, p),
          THREE.MathUtils.lerp(0.20, -0.18, p)
        );
        out.rElbowPole.set(-0.88, -0.22, -0.46);
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(-0.22, -0.64, p),
          THREE.MathUtils.lerp(0.92, -0.42, p),
          THREE.MathUtils.lerp(-0.32, -0.64, p)
        ).normalize();
        out.bladeEdgeDir.set(0.55, 0.62, 0.56).normalize();
        setArm(out.lArm, 0.10, 0.14, -1.22, -0.34, 0.28, 1.48, -0.16);
        out.lElbowPole.set(0.84, -0.35, -0.24);
      } else if (t < 0.66) {
        // Beat 2: Explosive ~180° Torso Reverse Uncoil + Rising Overhead Diagonal Slash
        const p = easeOutCubic((t - 0.24) / 0.42);
        out.hipYaw = THREE.MathUtils.lerp(-0.66, 0.68, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.98, 1.08, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.50, 0.72, p);
        out.frontFootStomp = Math.sin(p * Math.PI);
        out.pelvisBob = THREE.MathUtils.lerp(-0.055, 0.0, p);

        out.rClavicleLift = THREE.MathUtils.lerp(0.04, 0.44, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(-0.08, 0.16, p);
        if (p < 0.46) {
          const q = p / 0.46;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(-0.38, -0.06, q),
            THREE.MathUtils.lerp(-0.12, 0.14, q),
            THREE.MathUtils.lerp(-0.18, 0.46, q)
          );
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(-0.64, 0.16, q),
            THREE.MathUtils.lerp(-0.42, 0.26, q),
            THREE.MathUtils.lerp(-0.64, 0.95, q)
          ).normalize();
        } else {
          const q = (p - 0.46) / 0.54;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(-0.06, 0.16, q),
            THREE.MathUtils.lerp(0.14, 0.36, q),
            THREE.MathUtils.lerp(0.46, 0.22, q)
          );
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.16, 0.42, q),
            THREE.MathUtils.lerp(0.26, 0.86, q),
            THREE.MathUtils.lerp(0.95, 0.28, q)
          ).normalize();
        }
        out.rElbowPole.set(
          THREE.MathUtils.lerp(-0.88, -0.68, p),
          THREE.MathUtils.lerp(-0.22, -0.62, p),
          THREE.MathUtils.lerp(-0.46, -0.34, p)
        );
        out.bladeEdgeDir.set(0.56, 0.76, 0.32).normalize();
        lerpArm(
          out.lArm,
          p,
          0.10, 0.14,
          0.14, -0.14,
          -1.22, 0.62,
          -0.34, 0.48,
          0.28, 0.42,
          1.48, 0.86,
          -0.16, -0.04
        );
        out.lElbowPole.set(0.72, -0.35, -0.62);
      } else {
        // Beat 3: High Apex Hold curving into High Left-Shoulder Prep for Strike 3
        const p = easeInOutQuad((t - 0.66) / 0.34);
        out.hipYaw = THREE.MathUtils.lerp(0.68, 0.52, p);
        out.spineYaw = THREE.MathUtils.lerp(1.08, 0.90, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.72, 0.32, p);
        out.frontFootStomp = 0;
        out.pelvisBob = 0.0;

        out.rClavicleLift = THREE.MathUtils.lerp(0.44, 0.32, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.16, 0.22, p);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(0.16, 0.08, p),
          THREE.MathUtils.lerp(0.36, 0.34, p),
          THREE.MathUtils.lerp(0.18, 0.18, p)
        );
        out.rElbowPole.set(
          THREE.MathUtils.lerp(-0.68, -0.74, p),
          THREE.MathUtils.lerp(-0.62, -0.54, p),
          THREE.MathUtils.lerp(-0.34, 0.36, p)
        );
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(0.42, 0.36, p),
          THREE.MathUtils.lerp(0.86, 0.82, p),
          THREE.MathUtils.lerp(0.28, -0.44, p)
        ).normalize();
        out.bladeEdgeDir.set(0.55, 0.68, 0.48).normalize();
        lerpArm(
          out.lArm,
          p,
          0.14, 0.14,
          -0.14, 0.14,
          0.62, -1.36,
          0.48, -0.26,
          0.42, 0.32,
          0.86, 1.54,
          -0.04, -0.14
        );
        out.lElbowPole.set(0.82, -0.25, -0.18);
      }
      break;
    }

    case 3: {
      // STRIKE 3: 180° Reverse Snap Turn + Long Extension Forward Slash -> High Spin Prep
      out.stanceSide = 1;
      if (t < 0.22) {
        const p = easeInOutQuad(t / 0.22);
        out.hipYaw = THREE.MathUtils.lerp(0.52, 0.56, p);
        out.spineYaw = THREE.MathUtils.lerp(0.90, 0.94, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.32, 0.18, p);
        out.frontFootStomp = 0;
        out.pelvisBob = -0.022;

        out.rClavicleLift = 0.32;
        out.rClavicleFwd = 0.22;
        out.rWristOffset.set(0.08, 0.34, 0.18);
        out.rElbowPole.set(-0.74, -0.54, 0.36);
        out.bladeTipDir.set(0.36, 0.82, -0.44).normalize();
        out.bladeEdgeDir.set(0.55, 0.65, 0.52).normalize();
        setArm(out.lArm, 0.14, 0.14, -1.36, -0.26, 0.32, 1.54, -0.14);
        out.lElbowPole.set(0.82, -0.25, -0.18);
      } else if (t < 0.60) {
        // Beat 2: Explosive 180° Snap Turn & Long Straight Forward Extension
        const raw = (t - 0.22) / 0.38;
        const armP = easeOutCubic(Math.min(1, raw / 0.62));
        const lungeP = easeOutCubic(Math.max(0, (raw - 0.10) / 0.90));

        out.hipYaw = THREE.MathUtils.lerp(0.56, -0.50, lungeP);
        out.spineYaw = THREE.MathUtils.lerp(0.94, -0.78, lungeP);
        out.lungeAmount = THREE.MathUtils.lerp(0.18, 0.98, lungeP);
        out.frontFootStomp = Math.sin(lungeP * Math.PI);
        out.pelvisBob = THREE.MathUtils.lerp(-0.022, -0.072, lungeP);

        out.rClavicleLift = THREE.MathUtils.lerp(0.32, 0.12, armP);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.22, 0.24, armP);
        if (armP < 0.48) {
          const q = armP / 0.48;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(0.08, -0.04, q),
            THREE.MathUtils.lerp(0.34, 0.10, q),
            THREE.MathUtils.lerp(0.18, 0.48, q)
          );
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.36, 0.0, q),
            THREE.MathUtils.lerp(0.82, 0.18, q),
            THREE.MathUtils.lerp(-0.44, 0.98, q)
          ).normalize();
        } else {
          const q = (armP - 0.48) / 0.52;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(-0.04, -0.48, q),
            THREE.MathUtils.lerp(0.10, 0.08, q),
            THREE.MathUtils.lerp(0.48, 0.28, q)
          );
          out.bladeTipDir.set(
            THREE.MathUtils.lerp(0.0, -0.52, q),
            THREE.MathUtils.lerp(0.18, 0.06, q),
            THREE.MathUtils.lerp(0.98, 0.85, q)
          ).normalize();
        }
        out.rElbowPole.set(
          THREE.MathUtils.lerp(-0.74, -0.82, armP),
          THREE.MathUtils.lerp(-0.54, -0.56, armP),
          THREE.MathUtils.lerp(0.36, -0.28, armP)
        );
        out.bladeEdgeDir.set(-0.35, -0.88, 0.32).normalize();
        lerpArm(
          out.lArm,
          armP,
          0.14, 0.08,
          0.14, -0.10,
          -1.36, 0.64,
          -0.26, 0.38,
          0.32, 0.38,
          1.54, 0.96,
          -0.14, -0.06
        );
        out.lElbowPole.set(0.76, -0.45, -0.42);
      } else {
        // Beat 3: High Upward Sweep Out of Lunge Ready for 360° Finisher
        const p = easeInOutQuad((t - 0.60) / 0.40);
        out.hipYaw = THREE.MathUtils.lerp(-0.50, -0.32, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.78, -0.48, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.98, 0.28, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.072, -0.022, p);

        out.rClavicleLift = THREE.MathUtils.lerp(0.12, 0.34, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.24, -0.02, p);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.44, -0.34, p),
          THREE.MathUtils.lerp(0.06, 0.30, p),
          THREE.MathUtils.lerp(0.16, -0.04, p)
        );
        out.rElbowPole.set(
          THREE.MathUtils.lerp(-0.82, -0.88, p),
          THREE.MathUtils.lerp(-0.56, -0.28, p),
          THREE.MathUtils.lerp(-0.28, 0.42, p)
        );
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(-0.52, -0.48, p),
          THREE.MathUtils.lerp(0.06, 0.80, p),
          THREE.MathUtils.lerp(0.85, -0.36, p)
        ).normalize();
        out.bladeEdgeDir.set(0.45, 0.45, 0.77).normalize();
        lerpArm(
          out.lArm,
          p,
          0.08, 0.16,
          -0.10, 0.12,
          0.64, -1.48,
          0.38, -0.32,
          0.38, 0.34,
          0.96, 1.48,
          -0.06, -0.14
        );
        out.lElbowPole.set(0.82, -0.26, -0.20);
      }
      break;
    }

    default: {
      // STRIKE 4 (FINISHER): 360° Senpuken Cyclone Spin on Extended Arm -> Skyward Finish
      out.stanceSide = 1;
      if (t < 0.18) {
        const p = easeInOutQuad(t / 0.18);
        out.hipYaw = THREE.MathUtils.lerp(-0.32, -0.46, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.48, -0.64, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.28, 0.36, p);
        out.frontFootStomp = 0;
        out.pelvisBob = -0.03;

        out.rClavicleLift = THREE.MathUtils.lerp(0.34, 0.40, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(-0.02, -0.04, p);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.34, -0.36, p),
          THREE.MathUtils.lerp(0.30, 0.32, p),
          THREE.MathUtils.lerp(-0.04, -0.08, p)
        );
        out.rElbowPole.set(-0.88, -0.28, 0.42);
        out.bladeTipDir.set(-0.50, 0.78, -0.38).normalize();
        out.bladeEdgeDir.set(0.45, 0.42, 0.78).normalize();
        setArm(out.lArm, 0.16, 0.12, -1.48, -0.32, 0.34, 1.48, -0.14);
        out.lElbowPole.set(0.82, -0.26, -0.20);
      } else if (t < 0.78) {
        // Beat 2: Full 360° Cyclone Body Spin driven by modelPivot.rotation.y (0 -> 2π)
        const spinP = easeInOutQuad((t - 0.18) / 0.60);
        out.hipYaw = 0.0;
        out.spineYaw = 0.18;
        out.lungeAmount = 0.42;
        out.frontFootStomp = 0;
        out.pelvisBob = -0.032;

        out.rClavicleLift = 0.32;
        out.rClavicleFwd = -0.02;
        out.rWristOffset.set(-0.54, 0.14 + Math.sin(spinP * Math.PI) * 0.05, 0.04);
        out.rElbowPole.set(-0.55, -0.68, -0.48);
        out.bladeTipDir.set(-0.92, 0.26, 0.28).normalize();
        out.bladeEdgeDir.set(0.28, 0.0, 0.96).normalize();
        // Left arm sweeps outward for gyroscopic balance during 360° spin
        setArm(out.lArm, 0.22, -0.04, -1.48, 1.04, 0.36, 0.96, -0.12);
        out.lElbowPole.set(0.68, -0.58, -0.40);
      } else {
        // Beat 3: Smooth Spiral Finish HIGH OVERHEAD into Jodan Ready
        const p = easeInOutQuad((t - 0.78) / 0.22);
        out.hipYaw = THREE.MathUtils.lerp(0.0, -0.18, p);
        out.spineYaw = THREE.MathUtils.lerp(0.18, -0.08, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.42, 0.24, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.032, -0.020, p);

        out.rClavicleLift = THREE.MathUtils.lerp(0.32, 0.38, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(-0.02, 0.06, p);
        if (p < 0.50) {
          const q = p / 0.50;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(-0.54, -0.34, q),
            THREE.MathUtils.lerp(0.14, 0.36, q),
            THREE.MathUtils.lerp(0.04, 0.16, q)
          );
        } else {
          const q = (p - 0.50) / 0.50;
          out.rWristOffset.set(
            THREE.MathUtils.lerp(-0.34, -0.14, q),
            THREE.MathUtils.lerp(0.36, 0.35, q),
            THREE.MathUtils.lerp(0.16, 0.20, q)
          );
        }
        out.rElbowPole.set(
          THREE.MathUtils.lerp(-0.55, -0.90, p),
          THREE.MathUtils.lerp(-0.68, -0.18, p),
          THREE.MathUtils.lerp(-0.48, 0.40, p)
        );
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(-0.92, -0.04, p),
          THREE.MathUtils.lerp(0.26, 0.80, p),
          THREE.MathUtils.lerp(0.28, -0.60, p)
        ).normalize();
        out.bladeEdgeDir.set(0.0, 0.60, 0.80).normalize();
        lerpArm(
          out.lArm,
          p,
          0.22, 0.12,
          -0.04, 0.12,
          -1.48, -1.42,
          1.04, -0.44,
          0.36, 0.34,
          0.96, 1.66,
          -0.12, -0.18
        );
        out.lElbowPole.set(0.84, -0.30, -0.24);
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
const _hingeHintVec = new THREE.Vector3();
const _hingeAxis = new THREE.Vector3();
const _hingeOrtho = new THREE.Vector3();
const _creaseDir = new THREE.Vector3();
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
const _pivotWorldQ = new THREE.Quaternion();
const _pivotWorldQInv = new THREE.Quaternion();
const _boneWorldQ = new THREE.Quaternion();
const _forePivotQ = new THREE.Quaternion();
const _forePivotQInv = new THREE.Quaternion();
const _handPivotQ = new THREE.Quaternion();
const _handTgtQ = new THREE.Quaternion();
const _relWristQ = new THREE.Quaternion();
const _clampedWristQ = new THREE.Quaternion();
const _foreTwistLocal = new THREE.Quaternion();
const _foreTwistChar = new THREE.Quaternion();
const _foreTwistScaled = new THREE.Quaternion();

export interface BoneCharRotator {
  pivot: THREE.Object3D;
  applyBoneCharQuat: (bone: THREE.Object3D | null, charQuat: THREE.Quaternion) => void;
}

function getLocalInPivot(pivot: THREE.Object3D, node: THREE.Object3D, out: THREE.Vector3) {
  node.getWorldPosition(out);
  pivot.worldToLocal(out);
}

function getBoneQuatInPivot(pivot: THREE.Object3D, node: THREE.Object3D, out: THREE.Quaternion) {
  pivot.getWorldQuaternion(_pivotWorldQ);
  _pivotWorldQInv.copy(_pivotWorldQ).invert();
  node.getWorldQuaternion(_boneWorldQ);
  out.copy(_pivotWorldQInv).multiply(_boneWorldQ).normalize();
}

function applyShortestBasisDelta(
  rotator: BoneCharRotator,
  bone: THREE.Object3D,
  hingeAxis: THREE.Vector3,
  boneDir: THREE.Vector3,
  blend: number
) {
  _creaseDir.crossVectors(hingeAxis, boneDir);
  if (_creaseDir.lengthSq() < 1e-6) return;
  _creaseDir.normalize();
  _hingeOrtho.crossVectors(boneDir, _creaseDir).normalize();

  _matTgt.makeBasis(_hingeOrtho, boneDir, _creaseDir);
  _qTgt.setFromRotationMatrix(_matTgt).normalize();
  getBoneQuatInPivot(rotator.pivot, bone, _qCur);

  _rotStep.copy(_qTgt).multiply(_qCur.invert()).normalize();
  if (_rotStep.w < 0) {
    _rotStep.set(-_rotStep.x, -_rotStep.y, -_rotStep.z, -_rotStep.w);
  }
  _slerpStep.copy(_idQuat).slerp(_rotStep, blend).normalize();
  rotator.applyBoneCharQuat(bone, _slerpStep);
}

/**
 * Direct Joint-Angle Arm Solver with zero-twist makeBasis hinge plane:
 * Computes upperarm and forearm directions AND their shared anatomical elbow hinge
 * axis in modelPivot space directly from ArmJointAngles, eliminating residual
 * clip axial twist at the elbow.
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

  // 1. Align clavicle directly in character space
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

  // 2. Align upperarm with unified zero-twist hinge plane
  pivot.updateMatrixWorld(true);
  _armEuler.set(angles.armSwingX, angles.armSweepY, angles.armAbductZ, 'YXZ');
  _qUpperArm.setFromEuler(_armEuler);
  _qRoll.setFromAxisAngle(_axisYVec, angles.elbowRollRad);

  _desUpper.set(0, -1, 0).applyQuaternion(_qUpperArm).normalize();
  _hingeHintVec.set(-1, 0, 0).applyQuaternion(_qRoll).applyQuaternion(_qUpperArm).normalize();
  applyShortestBasisDelta(rotator, upperArmBone, _hingeHintVec, _desUpper, blend);

  // 3. Align forearm in exact co-planar elbow hinge (0° axial twist vs upperarm)
  pivot.updateMatrixWorld(true);
  const bend = THREE.MathUtils.clamp(angles.elbowBendRad, 0.14, 2.22);
  _localFore.set(0, -Math.cos(bend), Math.sin(bend));
  if (Math.abs(angles.elbowRollRad) > 1e-4) {
    _localFore.applyQuaternion(_qRoll);
  }
  _desFore.copy(_localFore).applyQuaternion(_qUpperArm).normalize();
  applyShortestBasisDelta(rotator, lowerArmBone, _hingeHintVec, _desFore, blend);
}

/**
 * Closed-Loop Two-Bone IK with zero-twist makeBasis hinge plane:
 * Locks upperarm (+X/+Y/+Z) and lowerarm (+X/+Y/+Z) onto a single shared anatomical
 * elbow hinge axis (_poleOrtho x _uDir), ensuring clean biceps-to-forearm flexion and 0° elbow twist.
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

  // Single shared hinge axis (+X of glTF arm bones) perpendicular to both upperarm and forearm
  _hingeAxis.crossVectors(_poleOrtho, _uDir);
  if (_hingeAxis.lengthSq() < 1e-6) {
    _hingeAxis.set(0, 1, 0);
  } else {
    _hingeAxis.normalize();
  }

  _desUpper
    .copy(_uDir)
    .multiplyScalar(Math.cos(alpha))
    .addScaledVector(_poleOrtho, Math.sin(alpha))
    .normalize();

  applyShortestBasisDelta(rotator, upperArmBone, _hingeAxis, _desUpper, blend);

  pivot.updateMatrixWorld(true);
  getLocalInPivot(pivot, upperArmBone, _shPos);
  getLocalInPivot(pivot, lowerArmBone, _elPos);

  _desFore.copy(_shPos).addScaledVector(_uDir, clampedDist).sub(_elPos);
  if (_desFore.lengthSq() > 1e-5) {
    _desFore.normalize();
    applyShortestBasisDelta(rotator, lowerArmBone, _hingeAxis, _desFore, blend);
  }
}

/**
 * Aligns a hand bone in closed loop using right-handed orthonormal bases (det = +1)
 * with an anatomical forearm-relative angular limit (maxWristDevRad ~ 45°), so katana
 * hasuji aligns crisply without twisting the wrist abnormally relative to the forearm.
 */
export function alignGlTFBladeToHasuji(
  rotator: BoneCharRotator,
  handBone: THREE.Object3D | null,
  lowerArmBone: THREE.Object3D | null,
  curTipCharDir: THREE.Vector3,
  curEdgeCharDir: THREE.Vector3,
  tgtTipCharDir: THREE.Vector3,
  tgtEdgeCharDir: THREE.Vector3,
  blend: number,
  maxWristDevRad = 0.98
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
  if (_rotStep.w < 0) {
    _rotStep.set(-_rotStep.x, -_rotStep.y, -_rotStep.z, -_rotStep.w);
  }
  _slerpStep.copy(_idQuat).slerp(_rotStep, blend).normalize();

  if (lowerArmBone) {
    // 1. Decompose desired hand-vs-forearm orientation into pure forearm axial pronation/supination
    //    around lowerArmBone's local +Y axis (Twist) + remaining wrist flexion/ulnar bend (Swing).
    getBoneQuatInPivot(rotator.pivot, handBone, _handPivotQ);
    getBoneQuatInPivot(rotator.pivot, lowerArmBone, _forePivotQ);
    _forePivotQInv.copy(_forePivotQ).invert();

    // Target hand orientation in pivot space at full blend=1
    _handTgtQ.copy(_rotStep).multiply(_handPivotQ).normalize();
    _relWristQ.copy(_forePivotQInv).multiply(_handTgtQ).normalize();
    if (_relWristQ.w < 0) {
      _relWristQ.set(-_relWristQ.x, -_relWristQ.y, -_relWristQ.z, -_relWristQ.w);
    }

    // Extract Twist around local +Y (forearm bone axis)
    const twistSq = _relWristQ.y * _relWristQ.y + _relWristQ.w * _relWristQ.w;
    if (twistSq > 1e-6) {
      const invLen = 1 / Math.sqrt(twistSq);
      _foreTwistLocal.set(0, _relWristQ.y * invLen, 0, _relWristQ.w * invLen);
      if (_foreTwistLocal.w < 0) {
        _foreTwistLocal.set(0, -_foreTwistLocal.y, 0, -_foreTwistLocal.w);
      }
      const twistAngle = 2 * Math.acos(THREE.MathUtils.clamp(_foreTwistLocal.w, -1, 1));
      const maxPronationRad = 2.25; // natural forearm pronation/supination (~129°)
      if (twistAngle > maxPronationRad) {
        _clampedWristQ.copy(_idQuat).slerp(_foreTwistLocal, maxPronationRad / twistAngle).normalize();
      } else {
        _clampedWristQ.copy(_foreTwistLocal);
      }
      _foreTwistScaled.copy(_idQuat).slerp(_clampedWristQ, blend).normalize();

      // Apply pronation twist onto lowerArmBone in character space (preserves elbow pos & bend)
      _foreTwistChar.copy(_forePivotQ).multiply(_foreTwistScaled).multiply(_forePivotQInv).normalize();
      rotator.applyBoneCharQuat(lowerArmBone, _foreTwistChar);
      rotator.pivot.updateMatrixWorld(true);

      // Re-measure updated forearm & hand after pronation so remaining delta is pure wrist swing
      getBoneQuatInPivot(rotator.pivot, handBone, _handPivotQ);
      getBoneQuatInPivot(rotator.pivot, lowerArmBone, _forePivotQ);
      _forePivotQInv.copy(_forePivotQ).invert();
    }

    // 2. Remaining wrist swing relative to pronated forearm, clamped within maxWristDevRad (~42°)
    _qCur.copy(_handPivotQ).invert();
    _rotStep.copy(_handTgtQ).multiply(_qCur).normalize();
    if (_rotStep.w < 0) {
      _rotStep.set(-_rotStep.x, -_rotStep.y, -_rotStep.z, -_rotStep.w);
    }
    _slerpStep.copy(_idQuat).slerp(_rotStep, blend).normalize();

    if (maxWristDevRad > 0.05) {
      _handTgtQ.copy(_slerpStep).multiply(_handPivotQ).normalize();
      _relWristQ.copy(_forePivotQInv).multiply(_handTgtQ).normalize();
      if (_relWristQ.w < 0) {
        _relWristQ.set(-_relWristQ.x, -_relWristQ.y, -_relWristQ.z, -_relWristQ.w);
      }
      const devAngle = 2 * Math.acos(THREE.MathUtils.clamp(_relWristQ.w, -1, 1));
      if (devAngle > maxWristDevRad) {
        const capT = maxWristDevRad / Math.max(1e-4, devAngle);
        _clampedWristQ.copy(_idQuat).slerp(_relWristQ, capT).normalize();
        _handTgtQ.copy(_forePivotQ).multiply(_clampedWristQ).normalize();
        _slerpStep.copy(_handTgtQ).multiply(_handPivotQ.invert()).normalize();
        if (_slerpStep.w < 0) {
          _slerpStep.set(-_slerpStep.x, -_slerpStep.y, -_slerpStep.z, -_slerpStep.w);
        }
      }
    }
  }

  rotator.applyBoneCharQuat(handBone, _slerpStep);
}
