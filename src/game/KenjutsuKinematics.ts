/**
 * KenjutsuKinematics: Biomechanically authentic Japanese swordsmanship (Kenjutsu / Kendo / Iaido)
 * blended with classical fencing cadence:
 *  1) Clear 4-phase strike rhythm: Chamber/Raise -> Extension-Before-Step Strike -> Zanshin Hold -> Controlled Lower/Recovery
 *  2) Gohon Kamae combat stances (Chudan, Jodan, Gedan, Hasso/Parry Shield, Waki)
 *  3) Dedicated Parry-to-Riposte counter-lunge & smooth Katana Lowering-to-Scabbard sequence
 *  4) Zero-GC closed-loop Two-Bone Arm & Hasuji Blade IK solver
 */

import * as THREE from 'three';

export type KenjutsuStance = 'chudan' | 'jodan' | 'gedan' | 'hasso' | 'waki';

export interface KenjutsuPoseFrame {
  // Lower-body & torso kinetic chain (applied BEFORE closed-loop spine/head 0° horizon lock)
  hipYaw: number;
  spineYaw: number;
  pelvisBob: number;
  stanceSide: 1 | -1; // +1 = right lead (Chudan/Kesa/Lunge), -1 = left lead (Jodan/Hasso/Gyaku)
  lungeAmount: number; // 0..1 forward knee flexion / rear-leg triple extension drive
  frontFootStomp: number; // 0..1 fumikomi vertical stomp

  // Right arm (dominant katana guide hand) in chest/spine_03-centered character space
  rClavicleLift: number;
  rClavicleFwd: number;
  rWristOffset: THREE.Vector3; // Offset from spine_03 origin (+X left, +Y up, +Z fwd)
  rElbowPole: THREE.Vector3; // Anatomical elbow bend hint
  bladeTipDir: THREE.Vector3; // Desired katana kissaki tip direction
  bladeEdgeDir: THREE.Vector3; // Desired sharp edge (hasuji) direction

  // Left arm (kashira pommel lever in 2-handed phases OR counterweight/guard in 1-handed phases)
  twoHandWeight: number; // 1 = left wrist locked onto kashira grip, 0 = one-handed guard/counterweight
  lClavicleLift: number;
  lClavicleFwd: number;
  lGuardWristOffset: THREE.Vector3;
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
    rClavicleLift: 0,
    rClavicleFwd: 0,
    rWristOffset: new THREE.Vector3(-0.04, -0.06, 0.37),
    rElbowPole: new THREE.Vector3(-0.48, -0.72, -0.38),
    bladeTipDir: new THREE.Vector3(0.04, 0.48, 0.88).normalize(),
    bladeEdgeDir: new THREE.Vector3(0.0, -0.88, 0.48).normalize(),
    twoHandWeight: 1,
    lClavicleLift: 0,
    lClavicleFwd: 0,
    lGuardWristOffset: new THREE.Vector3(0.16, -0.10, 0.24),
    lElbowPole: new THREE.Vector3(0.50, -0.72, -0.35),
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

/**
 * Evaluates the 5 Gohon Kamae combat guards with living breathing cadence.
 * 'hasso' / Parry positions the blade diagonally across the upper chest & head centerline
 * so blocking stands out immediately from behind the trailing camera.
 */
export function evaluateKenjutsuIdlePose(
  stance: KenjutsuStance,
  time: number,
  isParrying: boolean,
  out: KenjutsuPoseFrame
): void {
  const breathe = Math.sin(time * 2.3);
  const effectiveStance: KenjutsuStance = isParrying ? 'hasso' : stance;

  out.pelvisBob = -0.028 + breathe * 0.005;
  out.frontFootStomp = 0;

  switch (effectiveStance) {
    case 'chudan': {
      // Classic En Garde / Chudan-no-kamae: tip at opponent's throat, relaxed soft elbow bend
      out.hipYaw = -0.18;
      out.spineYaw = -0.10;
      out.stanceSide = 1;
      out.lungeAmount = 0.30;
      out.rClavicleLift = 0.0;
      out.rClavicleFwd = 0.08;
      out.rWristOffset.set(-0.04, -0.05 + breathe * 0.008, 0.38);
      out.rElbowPole.set(-0.52, -0.70, -0.36);
      out.bladeTipDir.set(0.05, 0.50, 0.86).normalize();
      out.bladeEdgeDir.set(0.0, -0.86, 0.50).normalize();
      out.twoHandWeight = 1.0;
      out.lClavicleLift = 0.0;
      out.lClavicleFwd = 0.06;
      out.lGuardWristOffset.set(0.05, -0.14, 0.28);
      out.lElbowPole.set(0.52, -0.70, -0.35);
      break;
    }
    case 'jodan': {
      // High overhead guard: arms lifted high above head silhouette so stance reads clearly from behind
      out.hipYaw = -0.20;
      out.spineYaw = -0.08;
      out.stanceSide = -1;
      out.lungeAmount = 0.26;
      out.rClavicleLift = 0.24;
      out.rClavicleFwd = 0.06;
      out.rWristOffset.set(-0.05, 0.44 + breathe * 0.010, 0.12);
      out.rElbowPole.set(-0.84, 0.28, 0.34);
      out.bladeTipDir.set(0.04, 0.62, -0.78).normalize();
      out.bladeEdgeDir.set(0.0, 0.78, 0.62).normalize();
      out.twoHandWeight = 1.0;
      out.lClavicleLift = 0.24;
      out.lClavicleFwd = 0.06;
      out.lGuardWristOffset.set(0.06, 0.35, 0.12);
      out.lElbowPole.set(0.84, 0.28, 0.34);
      break;
    }
    case 'gedan': {
      // Low guard: blade lowered steadily down in front of right knee
      out.hipYaw = -0.18;
      out.spineYaw = -0.12;
      out.stanceSide = 1;
      out.lungeAmount = 0.24;
      out.rClavicleLift = -0.06;
      out.rClavicleFwd = 0.04;
      out.rWristOffset.set(-0.10, -0.28 + breathe * 0.006, 0.31);
      out.rElbowPole.set(-0.48, -0.52, -0.58);
      out.bladeTipDir.set(0.08, -0.62, 0.78).normalize();
      out.bladeEdgeDir.set(0.0, 0.78, 0.62).normalize();
      out.twoHandWeight = 1.0;
      out.lClavicleLift = -0.05;
      out.lClavicleFwd = 0.04;
      out.lGuardWristOffset.set(0.06, -0.34, 0.22);
      out.lElbowPole.set(0.48, -0.52, -0.56);
      break;
    }
    case 'hasso': {
      // Parry / Defensive Shield: tight elbow-braced guard raised in front of upper chest & shoulder
      out.hipYaw = -0.34;
      out.spineYaw = -0.22;
      out.stanceSide = -1;
      out.lungeAmount = 0.34;
      out.rClavicleLift = 0.14;
      out.rClavicleFwd = 0.06;
      out.rWristOffset.set(-0.14, 0.22 + breathe * 0.006, 0.28);
      out.rElbowPole.set(-0.62, -0.65, 0.22);
      out.bladeTipDir.set(0.28, 0.92, 0.26).normalize();
      out.bladeEdgeDir.set(-0.30, -0.22, 0.93).normalize();
      out.twoHandWeight = 1.0;
      out.lClavicleLift = 0.10;
      out.lClavicleFwd = 0.16;
      out.lGuardWristOffset.set(0.02, 0.12, 0.26);
      out.lElbowPole.set(0.70, -0.45, 0.28);
      break;
    }
    case 'waki': {
      // Flank guard: katana lowered to right flank (1-handed), left palm guarding centerline
      out.hipYaw = -0.44;
      out.spineYaw = -0.28;
      out.stanceSide = -1;
      out.lungeAmount = 0.30;
      out.rClavicleLift = -0.06;
      out.rClavicleFwd = -0.06;
      out.rWristOffset.set(-0.30, -0.24 + breathe * 0.006, -0.05);
      out.rElbowPole.set(-0.56, -0.35, -0.70);
      out.bladeTipDir.set(-0.22, -0.60, -0.77).normalize();
      out.bladeEdgeDir.set(-0.45, -0.68, 0.58).normalize();
      out.twoHandWeight = 0.0;
      out.lClavicleLift = 0.02;
      out.lClavicleFwd = 0.12;
      out.lGuardWristOffset.set(0.12, -0.06, 0.28);
      out.lElbowPole.set(0.68, -0.58, -0.25);
      break;
    }
  }
}

/**
 * Smooth 0.55s katana lowering-to-hip transition when exiting combat readiness:
 * drops hands gently from Chudan -> Gedan -> relaxed right/hip carry before sheathing.
 */
export function evaluateKenjutsuHolsterPose(
  progressRaw: number,
  out: KenjutsuPoseFrame
): void {
  const p = easeInOutQuad(progressRaw);
  out.stanceSide = 1;
  out.hipYaw = THREE.MathUtils.lerp(-0.18, 0.0, p);
  out.spineYaw = THREE.MathUtils.lerp(-0.10, 0.0, p);
  out.lungeAmount = THREE.MathUtils.lerp(0.30, 0.0, p);
  out.frontFootStomp = 0;
  out.pelvisBob = THREE.MathUtils.lerp(-0.028, 0.0, p);

  out.rClavicleLift = THREE.MathUtils.lerp(0.0, -0.06, p);
  out.rClavicleFwd = THREE.MathUtils.lerp(0.08, -0.02, p);
  // First lower blade downward across front (Gedan), then rest gently down by right thigh
  out.rWristOffset.set(
    THREE.MathUtils.lerp(-0.04, -0.24, p),
    THREE.MathUtils.lerp(-0.05, -0.44, p),
    THREE.MathUtils.lerp(0.38, 0.06, p)
  );
  out.rElbowPole.set(-0.55, -0.45, -0.55);
  out.bladeTipDir.set(
    THREE.MathUtils.lerp(0.05, 0.14, p),
    THREE.MathUtils.lerp(0.50, -0.82, p),
    THREE.MathUtils.lerp(0.86, -0.55, p)
  ).normalize();
  out.bladeEdgeDir.set(0.0, THREE.MathUtils.lerp(-0.86, -0.55, p), THREE.MathUtils.lerp(0.50, 0.83, p)).normalize();

  // Left hand naturally releases from pommel midway down and relaxes at left side
  out.twoHandWeight = Math.max(0, 1 - THREE.MathUtils.smoothstep(p, 0.15, 0.55));
  out.lClavicleLift = 0.0;
  out.lClavicleFwd = THREE.MathUtils.lerp(0.06, 0.0, p);
  out.lGuardWristOffset.set(0.24, THREE.MathUtils.lerp(-0.16, -0.44, p), THREE.MathUtils.lerp(0.20, 0.04, p));
  out.lElbowPole.set(0.55, -0.45, -0.45);
}

/**
 * Parry-to-Riposte: lightning-tight chest parry shield followed by an explosive
 * linear Extension-Before-Step counter-lunge thrust and clean back-step recovery.
 */
export function evaluateKenjutsuRipostePose(
  tRaw: number,
  out: KenjutsuPoseFrame
): void {
  const t = THREE.MathUtils.clamp(tRaw, 0, 1);
  out.stanceSide = 1;

  if (t < 0.22) {
    // Beat 1: Tight defensive parry absorb in front of chest/head
    const p = easeInOutQuad(t / 0.22);
    out.hipYaw = THREE.MathUtils.lerp(-0.34, -0.28, p);
    out.spineYaw = THREE.MathUtils.lerp(-0.22, -0.18, p);
    out.lungeAmount = THREE.MathUtils.lerp(0.34, 0.18, p);
    out.frontFootStomp = 0;
    out.pelvisBob = -0.03;

    out.rClavicleLift = 0.12;
    out.rClavicleFwd = 0.02;
    out.rWristOffset.set(-0.12, 0.20, 0.26);
    out.rElbowPole.set(-0.62, -0.65, 0.22);
    out.bladeTipDir.set(0.22, 0.92, 0.32).normalize();
    out.bladeEdgeDir.set(-0.25, -0.32, 0.91).normalize();
    out.twoHandWeight = 1.0;
    out.lClavicleLift = 0.08;
    out.lClavicleFwd = 0.10;
    out.lElbowPole.set(0.65, -0.50, 0.20);
  } else if (t < 0.52) {
    // Beat 2: Instant Riposte — Arm rockets straight forward BEFORE foot lands lunge!
    const raw = (t - 0.22) / 0.30;
    const armExt = easeOutCubic(Math.min(1, raw / 0.55));
    const footDrive = easeOutCubic(Math.max(0, (raw - 0.15) / 0.85));
    out.hipYaw = THREE.MathUtils.lerp(-0.28, 0.18, footDrive);
    out.spineYaw = THREE.MathUtils.lerp(-0.18, 0.12, footDrive);
    out.lungeAmount = THREE.MathUtils.lerp(0.18, 0.98, footDrive);
    out.frontFootStomp = Math.sin(footDrive * Math.PI);
    out.pelvisBob = THREE.MathUtils.lerp(-0.03, -0.085, footDrive);

    out.rClavicleLift = THREE.MathUtils.lerp(0.12, 0.02, armExt);
    out.rClavicleFwd = THREE.MathUtils.lerp(0.02, 0.24, armExt);
    out.rWristOffset.set(
      THREE.MathUtils.lerp(-0.12, -0.02, armExt),
      THREE.MathUtils.lerp(0.20, 0.02, armExt),
      THREE.MathUtils.lerp(0.26, 0.56, armExt)
    );
    out.rElbowPole.set(-0.46, -0.78, -0.35);
    out.bladeTipDir.set(0.0, 0.05, 1.0).normalize();
    out.bladeEdgeDir.set(0.0, -1.0, 0.05).normalize();
    out.twoHandWeight = 1.0;
    out.lClavicleLift = 0.02;
    out.lClavicleFwd = THREE.MathUtils.lerp(0.10, 0.24, armExt);
    out.lElbowPole.set(0.46, -0.78, -0.35);
  } else if (t < 0.68) {
    // Beat 3: Zanshin Hold at peak riposte reach
    out.hipYaw = 0.18;
    out.spineYaw = 0.12;
    out.lungeAmount = 0.98;
    out.frontFootStomp = 0;
    out.pelvisBob = -0.085;
    out.rClavicleLift = 0.02;
    out.rClavicleFwd = 0.24;
    out.rWristOffset.set(-0.02, 0.02, 0.56);
    out.rElbowPole.set(-0.46, -0.78, -0.35);
    out.bladeTipDir.set(0.0, 0.05, 1.0).normalize();
    out.bladeEdgeDir.set(0.0, -1.0, 0.05).normalize();
    out.twoHandWeight = 1.0;
    out.lClavicleLift = 0.02;
    out.lClavicleFwd = 0.24;
    out.lElbowPole.set(0.46, -0.78, -0.35);
  } else {
    // Beat 4: Crisp Back-Step Recovery into En Garde
    const p = easeInOutQuad((t - 0.68) / 0.32);
    out.hipYaw = THREE.MathUtils.lerp(0.18, -0.18, p);
    out.spineYaw = THREE.MathUtils.lerp(0.12, -0.10, p);
    out.lungeAmount = THREE.MathUtils.lerp(0.98, 0.30, p);
    out.frontFootStomp = 0;
    out.pelvisBob = THREE.MathUtils.lerp(-0.085, -0.028, p);
    out.rClavicleLift = 0.0;
    out.rClavicleFwd = THREE.MathUtils.lerp(0.24, 0.08, p);
    out.rWristOffset.set(
      THREE.MathUtils.lerp(-0.02, -0.04, p),
      THREE.MathUtils.lerp(0.02, -0.05, p),
      THREE.MathUtils.lerp(0.56, 0.38, p)
    );
    out.rElbowPole.set(-0.52, -0.70, -0.36);
    out.bladeTipDir.set(0.05, THREE.MathUtils.lerp(0.05, 0.50, p), THREE.MathUtils.lerp(1.0, 0.86, p)).normalize();
    out.bladeEdgeDir.set(0.0, THREE.MathUtils.lerp(-1.0, -0.86, p), THREE.MathUtils.lerp(0.05, 0.50, p)).normalize();
    out.twoHandWeight = 1.0;
    out.lClavicleLift = 0.0;
    out.lClavicleFwd = THREE.MathUtils.lerp(0.24, 0.06, p);
    out.lElbowPole.set(0.52, -0.70, -0.35);
  }
}

/**
 * Evaluates readable 4-beat fencing & kenjutsu strikes:
 *  0 = Overhead Raise (Jodan) -> Vertical Cleave -> Zanshin Hold -> Lower to Gedan/Chudan
 *  1 = Wide Right Chamber -> Diagonal Kesa-giri Lunge -> Zanshin Hold -> Recover to Chudan
 *  2 = Low Flank Reverse Chamber -> Rising Gyaku-kesa Slash -> High Hold -> Lower to Chudan
 *  3 = Classic Fencing Lunge (Arm Extends BEFORE Step) -> Tip Hold -> Back-Step Recovery
 *  4 = Wide Horizontal Cyclone Cut -> Zanshin Follow-Through -> Lower to Chudan
 */
export function evaluateKenjutsuStrikePose(
  strikeIdx: number,
  tRaw: number,
  out: KenjutsuPoseFrame
): void {
  const t = THREE.MathUtils.clamp(tRaw, 0, 1);

  switch (((strikeIdx % 5) + 5) % 5) {
    case 0: {
      // STRIKE 0: Raise High to Jodan -> Vertical Shomen-uchi Cleave -> Zanshin Hold -> Lower down to Gedan -> Chudan
      out.stanceSide = 1;
      if (t < 0.30) {
        // Beat 1: Deliberate Furikaburi Overhead Raise (hands lift high above head so elbow bend & raise read clearly)
        const p = easeInOutQuad(t / 0.30);
        out.hipYaw = THREE.MathUtils.lerp(-0.18, -0.06, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.10, -0.04, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.30, 0.14, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.028, 0.0, p);

        out.rClavicleLift = THREE.MathUtils.lerp(0.0, 0.24, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.08, 0.06, p);
        out.rWristOffset.set(-0.03, THREE.MathUtils.lerp(-0.05, 0.46, p), THREE.MathUtils.lerp(0.38, 0.08, p));
        out.rElbowPole.set(-0.85, 0.28, 0.34);
        out.bladeTipDir.set(0.0, THREE.MathUtils.lerp(0.50, 0.60, p), THREE.MathUtils.lerp(0.86, -0.80, p)).normalize();
        out.bladeEdgeDir.set(0.0, 0.80, 0.60).normalize();
        out.twoHandWeight = 1.0;
        out.lClavicleLift = out.rClavicleLift;
        out.lClavicleFwd = 0.06;
        out.lElbowPole.set(0.85, 0.28, 0.34);
      } else if (t < 0.56) {
        // Beat 2: Vertical Downward Cleave + Fumikomi Lunge + Full Arm Extension (~172°)
        const p = easeOutCubic((t - 0.30) / 0.26);
        out.hipYaw = THREE.MathUtils.lerp(-0.06, 0.14, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.04, 0.06, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.14, 0.92, p);
        out.frontFootStomp = Math.sin(p * Math.PI);
        out.pelvisBob = -0.062 * p;

        out.rClavicleLift = THREE.MathUtils.lerp(0.24, -0.02, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.06, 0.20, p);
        out.rWristOffset.set(
          -0.02,
          THREE.MathUtils.lerp(0.46, -0.22, p),
          THREE.MathUtils.lerp(0.08, 0.50, Math.sin(p * Math.PI * 0.72))
        );
        out.rElbowPole.set(-0.42, -0.78, -0.36);
        out.bladeTipDir.set(
          0.0,
          THREE.MathUtils.lerp(0.60, -0.26, p),
          THREE.MathUtils.lerp(-0.80, 0.96, Math.sin(p * Math.PI * 0.65))
        ).normalize();
        out.bladeEdgeDir.set(0.0, -0.96, 0.26).normalize();
        out.twoHandWeight = 1.0;
        out.lClavicleLift = out.rClavicleLift;
        out.lClavicleFwd = 0.20;
        out.lElbowPole.set(0.42, -0.78, -0.36);
      } else if (t < 0.72) {
        // Beat 3: Zanshin Impact Hold (crisp pause in downward extended cut)
        out.hipYaw = 0.14;
        out.spineYaw = 0.06;
        out.lungeAmount = 0.92;
        out.frontFootStomp = 0;
        out.pelvisBob = -0.062;

        out.rClavicleLift = -0.02;
        out.rClavicleFwd = 0.20;
        out.rWristOffset.set(-0.02, -0.22, 0.45);
        out.rElbowPole.set(-0.42, -0.78, -0.36);
        out.bladeTipDir.set(0.0, -0.26, 0.96).normalize();
        out.bladeEdgeDir.set(0.0, -0.96, 0.26).normalize();
        out.twoHandWeight = 1.0;
        out.lClavicleLift = -0.02;
        out.lClavicleFwd = 0.20;
        out.lElbowPole.set(0.42, -0.78, -0.36);
      } else {
        // Beat 4: Smooth Lower through Gedan & Rise Back into En Garde Chudan
        const p = easeInOutQuad((t - 0.72) / 0.28);
        const gedanDip = Math.sin(p * Math.PI);
        out.hipYaw = THREE.MathUtils.lerp(0.14, -0.18, p);
        out.spineYaw = THREE.MathUtils.lerp(0.06, -0.10, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.92, 0.30, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.062, -0.028, p);

        out.rClavicleLift = THREE.MathUtils.lerp(-0.02, 0.0, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.20, 0.08, p);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.02, -0.04, p),
          THREE.MathUtils.lerp(-0.22, -0.05, p) - gedanDip * 0.10,
          THREE.MathUtils.lerp(0.45, 0.38, p) - gedanDip * 0.06
        );
        out.rElbowPole.set(-0.52, -0.70, -0.36);
        out.bladeTipDir.set(
          0.04 * p,
          THREE.MathUtils.lerp(-0.26, 0.50, Math.max(0, (p - 0.35) / 0.65)) - gedanDip * 0.30,
          THREE.MathUtils.lerp(0.96, 0.86, p)
        ).normalize();
        out.bladeEdgeDir.set(0.0, -0.86, 0.50).normalize();
        out.twoHandWeight = 1.0;
        out.lClavicleLift = 0.0;
        out.lClavicleFwd = THREE.MathUtils.lerp(0.20, 0.06, p);
        out.lElbowPole.set(0.52, -0.70, -0.35);
      }
      break;
    }

    case 1: {
      // STRIKE 1: Wide Right-Shoulder Chamber -> 45° Diagonal Kesa-giri Lunge -> Zanshin Hold -> Lower to Chudan
      out.stanceSide = 1;
      if (t < 0.28) {
        // Beat 1: Pull elbow tightly back & wide outside torso silhouette (~92° flexion)
        const p = easeInOutQuad(t / 0.28);
        out.hipYaw = THREE.MathUtils.lerp(-0.18, -0.48, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.10, -0.36, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.30, 0.14, p);
        out.frontFootStomp = 0;
        out.pelvisBob = -0.032;

        out.rClavicleLift = THREE.MathUtils.lerp(0.0, 0.20, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.08, -0.06, p);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.04, -0.32, p),
          THREE.MathUtils.lerp(-0.05, 0.26, p),
          THREE.MathUtils.lerp(0.38, 0.05, p)
        );
        out.rElbowPole.set(-0.70, -0.22, -0.58);
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(0.05, -0.34, p),
          THREE.MathUtils.lerp(0.50, 0.84, p),
          THREE.MathUtils.lerp(0.86, -0.42, p)
        ).normalize();
        out.bladeEdgeDir.set(0.45, 0.35, 0.82).normalize();
        out.twoHandWeight = Math.max(0, 1 - p * 1.4);
        out.lGuardWristOffset.set(0.18, -0.10, 0.24);
        out.lElbowPole.set(0.75, -0.55, -0.25);
      } else if (t < 0.56) {
        // Beat 2: Diagonal Kesa-giri Slash (Arm leads -> Lunge -> Full Extension ~172°)
        const raw = (t - 0.28) / 0.28;
        const armP = easeOutCubic(raw);
        const footP = easeOutCubic(Math.max(0, (raw - 0.10) / 0.90));
        out.hipYaw = THREE.MathUtils.lerp(-0.48, 0.40, footP);
        out.spineYaw = THREE.MathUtils.lerp(-0.36, 0.32, footP);
        out.lungeAmount = THREE.MathUtils.lerp(0.14, 0.88, footP);
        out.frontFootStomp = Math.sin(footP * Math.PI);
        out.pelvisBob = -0.06 * footP;

        out.rClavicleLift = THREE.MathUtils.lerp(0.20, 0.02, armP);
        out.rClavicleFwd = THREE.MathUtils.lerp(-0.06, 0.16, armP);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.32, 0.26, armP),
          THREE.MathUtils.lerp(0.26, -0.26, armP),
          THREE.MathUtils.lerp(0.05, 0.45, Math.sin(armP * Math.PI * 0.72))
        );
        out.rElbowPole.set(-0.45, -0.78, -0.35);
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(-0.34, 0.55, armP),
          THREE.MathUtils.lerp(0.84, -0.45, armP),
          THREE.MathUtils.lerp(-0.42, 0.70, Math.sin(armP * Math.PI * 0.65))
        ).normalize();
        out.bladeEdgeDir.set(0.68, -0.68, 0.25).normalize();
        out.twoHandWeight = THREE.MathUtils.smoothstep(armP, 0.50, 0.95) * 0.45;
        out.lGuardWristOffset.set(0.28, -0.08, 0.14);
        out.lElbowPole.set(0.70, -0.60, -0.35);
      } else if (t < 0.72) {
        // Beat 3: Zanshin Follow-Through Pause
        out.hipYaw = 0.40;
        out.spineYaw = 0.32;
        out.lungeAmount = 0.88;
        out.frontFootStomp = 0;
        out.pelvisBob = -0.06;

        out.rClavicleLift = 0.02;
        out.rClavicleFwd = 0.16;
        out.rWristOffset.set(0.26, -0.26, 0.34);
        out.rElbowPole.set(-0.45, -0.78, -0.35);
        out.bladeTipDir.set(0.55, -0.45, 0.70).normalize();
        out.bladeEdgeDir.set(0.68, -0.68, 0.25).normalize();
        out.twoHandWeight = 0.45;
        out.lGuardWristOffset.set(0.26, -0.10, 0.16);
        out.lElbowPole.set(0.70, -0.60, -0.35);
      } else {
        // Beat 4: Crisp Lower / Recover into 2H Chudan En Garde
        const p = easeInOutQuad((t - 0.72) / 0.28);
        out.hipYaw = THREE.MathUtils.lerp(0.40, -0.18, p);
        out.spineYaw = THREE.MathUtils.lerp(0.32, -0.10, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.88, 0.30, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.06, -0.028, p);

        out.rClavicleLift = 0.0;
        out.rClavicleFwd = THREE.MathUtils.lerp(0.16, 0.08, p);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(0.26, -0.04, p),
          THREE.MathUtils.lerp(-0.26, -0.05, p),
          THREE.MathUtils.lerp(0.34, 0.38, p)
        );
        out.rElbowPole.set(-0.52, -0.70, -0.36);
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(0.55, 0.05, p),
          THREE.MathUtils.lerp(-0.45, 0.50, p),
          THREE.MathUtils.lerp(0.70, 0.86, p)
        ).normalize();
        out.bladeEdgeDir.set(0.0, -0.86, 0.50).normalize();
        out.twoHandWeight = THREE.MathUtils.lerp(0.45, 1.0, p);
        out.lGuardWristOffset.set(0.05, -0.14, 0.28);
        out.lElbowPole.set(0.52, -0.70, -0.35);
      }
      break;
    }

    case 2: {
      // STRIKE 2: Low Reverse Draw -> Upward Rising Gyaku-kesa Slash -> High Hold -> Smooth Lower to Chudan
      out.stanceSide = -1;
      if (t < 0.26) {
        // Beat 1: Sink into knees & drop katana wide-low to right flank
        const p = easeInOutQuad(t / 0.26);
        out.hipYaw = THREE.MathUtils.lerp(-0.18, -0.50, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.10, -0.38, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.28, 0.56, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.028, -0.075, p);

        out.rClavicleLift = -0.05;
        out.rClavicleFwd = -0.04;
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.04, -0.32, p),
          THREE.MathUtils.lerp(-0.05, -0.32, p),
          THREE.MathUtils.lerp(0.38, 0.04, p)
        );
        out.rElbowPole.set(-0.64, -0.28, -0.72);
        out.bladeTipDir.set(-0.35, -0.68, -0.64).normalize();
        out.bladeEdgeDir.set(0.55, 0.60, 0.58).normalize();
        out.twoHandWeight = Math.max(0, 1 - p * 1.5);
        out.lGuardWristOffset.set(0.20, -0.04, 0.26);
        out.lElbowPole.set(0.75, -0.55, -0.25);
      } else if (t < 0.56) {
        // Beat 2: Rising Uncoil Up-Left + Left Counterbalance Sweep
        const p = easeOutCubic((t - 0.26) / 0.30);
        out.hipYaw = THREE.MathUtils.lerp(-0.50, 0.44, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.38, 0.38, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.56, 0.74, p);
        out.frontFootStomp = Math.sin(p * Math.PI);
        out.pelvisBob = THREE.MathUtils.lerp(-0.075, 0.0, p);

        out.rClavicleLift = THREE.MathUtils.lerp(-0.05, 0.18, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(-0.04, 0.14, p);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.32, 0.28, p),
          THREE.MathUtils.lerp(-0.32, 0.34, p),
          THREE.MathUtils.lerp(0.04, 0.45, Math.sin(p * Math.PI * 0.74))
        );
        out.rElbowPole.set(-0.35, -0.82, -0.30);
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(-0.35, 0.55, p),
          THREE.MathUtils.lerp(-0.68, 0.66, p),
          THREE.MathUtils.lerp(-0.64, 0.52, Math.sin(p * Math.PI * 0.65))
        ).normalize();
        out.bladeEdgeDir.set(0.60, 0.75, 0.28).normalize();
        out.twoHandWeight = 0.0;
        out.lClavicleLift = 0.08;
        out.lClavicleFwd = -0.08;
        out.lGuardWristOffset.set(0.36, -0.06, -0.16);
        out.lElbowPole.set(0.55, -0.45, -0.68);
      } else if (t < 0.72) {
        // Beat 3: High Zanshin Apex Hold
        out.hipYaw = 0.44;
        out.spineYaw = 0.38;
        out.lungeAmount = 0.74;
        out.frontFootStomp = 0;
        out.pelvisBob = 0.0;
        out.rClavicleLift = 0.18;
        out.rClavicleFwd = 0.14;
        out.rWristOffset.set(0.28, 0.34, 0.35);
        out.rElbowPole.set(-0.35, -0.82, -0.30);
        out.bladeTipDir.set(0.55, 0.66, 0.52).normalize();
        out.bladeEdgeDir.set(0.60, 0.75, 0.28).normalize();
        out.twoHandWeight = 0.0;
        out.lClavicleLift = 0.08;
        out.lClavicleFwd = -0.08;
        out.lGuardWristOffset.set(0.36, -0.06, -0.16);
        out.lElbowPole.set(0.55, -0.45, -0.68);
      } else {
        // Beat 4: Smoothly lower weapon back into 2H Chudan En Garde
        const p = easeInOutQuad((t - 0.72) / 0.28);
        out.hipYaw = THREE.MathUtils.lerp(0.44, -0.18, p);
        out.spineYaw = THREE.MathUtils.lerp(0.38, -0.10, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.74, 0.30, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(0.0, -0.028, p);

        out.rClavicleLift = THREE.MathUtils.lerp(0.18, 0.0, p);
        out.rClavicleFwd = THREE.MathUtils.lerp(0.14, 0.08, p);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(0.28, -0.04, p),
          THREE.MathUtils.lerp(0.34, -0.05, p),
          THREE.MathUtils.lerp(0.35, 0.38, p)
        );
        out.rElbowPole.set(-0.52, -0.70, -0.36);
        out.bladeTipDir.set(
          THREE.MathUtils.lerp(0.55, 0.05, p),
          THREE.MathUtils.lerp(0.66, 0.50, p),
          THREE.MathUtils.lerp(0.52, 0.86, p)
        ).normalize();
        out.bladeEdgeDir.set(0.0, -0.86, 0.50).normalize();
        out.twoHandWeight = p;
        out.lGuardWristOffset.set(0.05, -0.14, 0.28);
        out.lElbowPole.set(0.52, -0.70, -0.35);
      }
      break;
    }

    case 3: {
      // STRIKE 3: Classical Fencing Lunge (Arm Extension BEFORE Foot Lunge) -> Tip Hold -> Back-Step Recovery
      out.stanceSide = 1;
      if (t < 0.22) {
        // Beat 1: Tight Chamber at Right Chest (~88° elbow flexion)
        const p = easeInOutQuad(t / 0.22);
        out.hipYaw = THREE.MathUtils.lerp(-0.18, -0.38, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.10, -0.26, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.30, 0.12, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.028, -0.045, p);

        out.rClavicleLift = 0.0;
        out.rClavicleFwd = THREE.MathUtils.lerp(0.08, -0.06, p);
        out.rWristOffset.set(-0.08, -0.10, THREE.MathUtils.lerp(0.38, 0.16, p));
        out.rElbowPole.set(-0.58, -0.52, -0.62);
        out.bladeTipDir.set(0.0, 0.06, 1.0).normalize();
        out.bladeEdgeDir.set(0.0, -1.0, 0.06).normalize();
        out.twoHandWeight = 1.0;
        out.lClavicleLift = 0.0;
        out.lClavicleFwd = -0.02;
        out.lElbowPole.set(0.58, -0.52, -0.62);
      } else if (t < 0.54) {
        // Beat 2: True Classical Fencing Sequence — Arm Extends (~85% reached by t=0.35) BEFORE Deep Foot Lunge!
        const raw = (t - 0.22) / 0.32;
        const armP = easeOutCubic(Math.min(1, raw / 0.45));
        const lungeP = easeOutCubic(Math.max(0, (raw - 0.22) / 0.78));

        out.hipYaw = THREE.MathUtils.lerp(-0.38, 0.16, lungeP);
        out.spineYaw = THREE.MathUtils.lerp(-0.26, 0.10, lungeP);
        out.lungeAmount = THREE.MathUtils.lerp(0.12, 1.0, lungeP);
        out.frontFootStomp = Math.sin(lungeP * Math.PI);
        out.pelvisBob = THREE.MathUtils.lerp(-0.045, -0.088, lungeP);

        out.rClavicleLift = 0.02;
        out.rClavicleFwd = THREE.MathUtils.lerp(-0.06, 0.24, armP);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.08, -0.02, armP),
          THREE.MathUtils.lerp(-0.10, -0.02, armP),
          THREE.MathUtils.lerp(0.16, 0.56, armP)
        );
        out.rElbowPole.set(-0.46, -0.78, -0.35);
        out.bladeTipDir.set(0.0, 0.04, 1.0).normalize();
        out.bladeEdgeDir.set(0.0, -1.0, 0.04).normalize();
        out.twoHandWeight = 1.0;
        out.lClavicleLift = 0.02;
        out.lClavicleFwd = THREE.MathUtils.lerp(-0.02, 0.24, armP);
        out.lElbowPole.set(0.46, -0.78, -0.35);
      } else if (t < 0.70) {
        // Beat 3: Point Hold at Full Lunge Reach
        out.hipYaw = 0.16;
        out.spineYaw = 0.10;
        out.lungeAmount = 1.0;
        out.frontFootStomp = 0;
        out.pelvisBob = -0.088;

        out.rClavicleLift = 0.02;
        out.rClavicleFwd = 0.24;
        out.rWristOffset.set(-0.02, -0.02, 0.56);
        out.rElbowPole.set(-0.46, -0.78, -0.35);
        out.bladeTipDir.set(0.0, 0.04, 1.0).normalize();
        out.bladeEdgeDir.set(0.0, -1.0, 0.04).normalize();
        out.twoHandWeight = 1.0;
        out.lClavicleLift = 0.02;
        out.lClavicleFwd = 0.24;
        out.lElbowPole.set(0.46, -0.78, -0.35);
      } else {
        // Beat 4: Back-Step Recovery — front leg drives body back to Chudan En Garde
        const p = easeInOutQuad((t - 0.70) / 0.30);
        out.hipYaw = THREE.MathUtils.lerp(0.16, -0.18, p);
        out.spineYaw = THREE.MathUtils.lerp(0.10, -0.10, p);
        out.lungeAmount = THREE.MathUtils.lerp(1.0, 0.30, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.088, -0.028, p);

        out.rClavicleLift = 0.0;
        out.rClavicleFwd = THREE.MathUtils.lerp(0.24, 0.08, p);
        out.rWristOffset.set(
          THREE.MathUtils.lerp(-0.02, -0.04, p),
          THREE.MathUtils.lerp(-0.02, -0.05, p),
          THREE.MathUtils.lerp(0.56, 0.38, p)
        );
        out.rElbowPole.set(-0.52, -0.70, -0.36);
        out.bladeTipDir.set(0.05 * p, THREE.MathUtils.lerp(0.04, 0.50, p), THREE.MathUtils.lerp(1.0, 0.86, p)).normalize();
        out.bladeEdgeDir.set(0.0, THREE.MathUtils.lerp(-1.0, -0.86, p), THREE.MathUtils.lerp(0.04, 0.50, p)).normalize();
        out.twoHandWeight = 1.0;
        out.lClavicleLift = 0.0;
        out.lClavicleFwd = THREE.MathUtils.lerp(0.24, 0.06, p);
        out.lElbowPole.set(0.52, -0.70, -0.35);
      }
      break;
    }

    default: {
      // STRIKE 4: Suihei-giri Horizontal Cyclone Sweep -> Wide Zanshin Hold -> Lower to Chudan
      out.stanceSide = 1;
      if (t < 0.22) {
        const p = easeInOutQuad(t / 0.22);
        out.hipYaw = THREE.MathUtils.lerp(-0.18, -0.54, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.10, -0.42, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.30, 0.38, p);
        out.frontFootStomp = 0;
        out.pelvisBob = -0.04;

        out.rClavicleLift = 0.04;
        out.rClavicleFwd = -0.06;
        out.rWristOffset.set(THREE.MathUtils.lerp(-0.04, -0.34, p), -0.02, THREE.MathUtils.lerp(0.38, 0.06, p));
        out.rElbowPole.set(-0.75, -0.30, -0.58);
        out.bladeTipDir.set(-0.78, 0.08, -0.62).normalize();
        out.bladeEdgeDir.set(0.62, 0.0, 0.78).normalize();
        out.twoHandWeight = 0.0;
        out.lGuardWristOffset.set(0.18, -0.04, 0.26);
        out.lElbowPole.set(0.75, -0.50, -0.30);
      } else if (t < 0.58) {
        const p = easeOutCubic((t - 0.22) / 0.36);
        out.hipYaw = THREE.MathUtils.lerp(-0.54, 0.56, p);
        out.spineYaw = THREE.MathUtils.lerp(-0.42, 0.48, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.38, 0.80, p);
        out.frontFootStomp = Math.sin(p * Math.PI);
        out.pelvisBob = -0.058;

        out.rClavicleLift = 0.02;
        out.rClavicleFwd = 0.14;
        const arcAngle = THREE.MathUtils.lerp(-1.25, 1.38, p);
        out.rWristOffset.set(Math.sin(arcAngle) * 0.46, -0.04, Math.cos(arcAngle) * 0.46 + 0.04);
        out.rElbowPole.set(-0.45, -0.78, -0.35);
        const tipAng = arcAngle + 0.35;
        out.bladeTipDir.set(Math.sin(tipAng), 0.04, Math.cos(tipAng)).normalize();
        out.bladeEdgeDir.set(Math.cos(tipAng), 0.0, -Math.sin(tipAng)).normalize();
        out.twoHandWeight = 0.0;
        out.lClavicleFwd = -0.08;
        out.lGuardWristOffset.set(0.36, -0.06, -0.16);
        out.lElbowPole.set(0.65, -0.45, -0.60);
      } else if (t < 0.74) {
        // Beat 3: Zanshin Follow-Through Hold
        out.hipYaw = 0.56;
        out.spineYaw = 0.48;
        out.lungeAmount = 0.80;
        out.frontFootStomp = 0;
        out.pelvisBob = -0.058;

        out.rClavicleLift = 0.02;
        out.rClavicleFwd = 0.14;
        const arcAngle = 1.38;
        out.rWristOffset.set(Math.sin(arcAngle) * 0.46, -0.04, Math.cos(arcAngle) * 0.46 + 0.04);
        out.rElbowPole.set(-0.45, -0.78, -0.35);
        const tipAng = arcAngle + 0.35;
        out.bladeTipDir.set(Math.sin(tipAng), 0.04, Math.cos(tipAng)).normalize();
        out.bladeEdgeDir.set(Math.cos(tipAng), 0.0, -Math.sin(tipAng)).normalize();
        out.twoHandWeight = 0.0;
        out.lClavicleFwd = -0.08;
        out.lGuardWristOffset.set(0.36, -0.06, -0.16);
        out.lElbowPole.set(0.65, -0.45, -0.60);
      } else {
        // Beat 4: Crisp Lower & Return to Chudan En Garde
        const p = easeInOutQuad((t - 0.74) / 0.26);
        out.hipYaw = THREE.MathUtils.lerp(0.56, -0.18, p);
        out.spineYaw = THREE.MathUtils.lerp(0.48, -0.10, p);
        out.lungeAmount = THREE.MathUtils.lerp(0.80, 0.30, p);
        out.frontFootStomp = 0;
        out.pelvisBob = THREE.MathUtils.lerp(-0.058, -0.028, p);

        out.rClavicleLift = 0.0;
        out.rClavicleFwd = THREE.MathUtils.lerp(0.14, 0.08, p);
        out.rWristOffset.set(THREE.MathUtils.lerp(0.44, -0.04, p), -0.05, THREE.MathUtils.lerp(0.14, 0.38, p));
        out.rElbowPole.set(-0.52, -0.70, -0.36);
        out.bladeTipDir.set(THREE.MathUtils.lerp(0.95, 0.05, p), THREE.MathUtils.lerp(0.04, 0.50, p), THREE.MathUtils.lerp(-0.20, 0.86, p)).normalize();
        out.bladeEdgeDir.set(0.0, -0.86, 0.50).normalize();
        out.twoHandWeight = p;
        out.lGuardWristOffset.set(0.05, -0.14, 0.28);
        out.lElbowPole.set(0.52, -0.70, -0.35);
      }
      break;
    }
  }
}

// Module-scope zero-GC scratch helpers for Analytical Two-Bone Limb & Blade IK
const _shPos = new THREE.Vector3();
const _elPos = new THREE.Vector3();
const _wrPos = new THREE.Vector3();
const _toWrist = new THREE.Vector3();
const _uDir = new THREE.Vector3();
const _poleOrtho = new THREE.Vector3();
const _desUpper = new THREE.Vector3();
const _desFore = new THREE.Vector3();
const _curUpper = new THREE.Vector3();
const _curFore = new THREE.Vector3();
const _fallbackAxis = new THREE.Vector3(0, 0, 1);
const _fallbackAlt = new THREE.Vector3(1, 0, 0);
const _rotStep = new THREE.Quaternion();
const _idQuat = new THREE.Quaternion();
const _slerpStep = new THREE.Quaternion();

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
 * Bind-pose-agnostic closed-loop Two-Bone Arm IK solver for 65-bone glTF skeletons:
 * measures true shoulder -> elbow -> wrist coordinates in modelPivot space, enforces
 * physiological elbow flexion/extension limits (minBendRad ~ 8° so elbow never hyperextends,
 * maxBendRad ~ 127° for tight windups), and aligns both upperarm and forearm smoothly.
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
  _qCur.setFromRotationMatrix(_matCur);
  _qTgt.setFromRotationMatrix(_matTgt);

  _rotStep.copy(_qTgt).multiply(_qCur.invert());
  _slerpStep.copy(_idQuat).slerp(_rotStep, blend);
  rotator.applyBoneCharQuat(handBone, _slerpStep);
}
