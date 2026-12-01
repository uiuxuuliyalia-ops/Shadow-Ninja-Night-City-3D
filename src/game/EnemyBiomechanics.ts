/**
 * EnemyBiomechanics: Full-Body Articulated Skeleton, Analytical Two-Bone IK &
 * Second-Order Spring Physics for all enemy archetypes (matching the main character's rig).
 */

import * as THREE from 'three';
import {
  SecondOrderSpring,
  SecondOrderSpringVec3,
  solveTwoBoneIK,
  computeStrideFootTarget,
  computeHeadLookAngles,
} from './BiomechanicsIK';

export type EnemyArchetype = 'bruiser' | 'punk' | 'ninja' | 'merc';

export interface EnemyRig {
  bodyRoot: THREE.Group;
  hips: THREE.Group;
  spineLumbar: THREE.Group;
  spineThorax: THREE.Group;
  spine: THREE.Group; // Alias to spineThorax for compatibility
  neck: THREE.Group;
  head: THREE.Group;
  leftClavicle: THREE.Group;
  leftUpperArm: THREE.Group;
  leftForearm: THREE.Group;
  leftHand: THREE.Group;
  rightClavicle: THREE.Group;
  rightUpperArm: THREE.Group;
  rightForearm: THREE.Group;
  rightHand: THREE.Group;
  weapon: THREE.Group;
  leftThigh: THREE.Group;
  leftShin: THREE.Group;
  leftFoot: THREE.Group;
  rightThigh: THREE.Group;
  rightShin: THREE.Group;
  rightFoot: THREE.Group;
  walkPhase: number;
  bio: EnemyBioState;
  materials: THREE.Material[];
}

export interface EnemyBioState {
  scaleVal: number;
  hipsYSpring: SecondOrderSpring;
  hipsXSpring: SecondOrderSpring;
  spinePitchSpring: SecondOrderSpring;
  spineRollSpring: SecondOrderSpring;
  spineYawSpring: SecondOrderSpring;
  headYawSpring: SecondOrderSpring;
  headPitchSpring: SecondOrderSpring;
  accelLeanSpring: SecondOrderSpring;
  leftHandSpring: SecondOrderSpringVec3;
  rightHandSpring: SecondOrderSpringVec3;
  idleShiftPhase: number;
  breathPhase: number;
  prevPosX: number;
  prevPosZ: number;
  smoothFacingAngle: number;
  prevSpeed: number;
  smoothSpeed: number;
  smoothMoveFwd: number;
  smoothMoveRight: number;
  wasAirborne: boolean;
  wasAttacking: boolean;
  combatRecoverTimer: number;
}

export interface EnemyAnimationInput {
  archetype: EnemyArchetype;
  state: string;
  alertState: 'UNAWARE' | 'SUSPICIOUS' | 'ALERT';
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  facingAngle: number;
  flinchTimer: number;
  hitReactionType?: 'slash_h' | 'slash_v' | 'thrust' | 'heavy';
  attackTimer: number;
  attackComboPhase?: number;
  attackDuration?: number;
  aimTimer: number;
  dodgeTimer: number;
  flankDashTimer?: number;
  stumbleTimer: number;
  isAirborne: boolean;
  spawnY: number;
  fallTimer?: number;
}

// Module-scope zero-GC scratch math buffers
const _hipRootL = new THREE.Vector3(0.12, -0.10, 0);
const _hipRootR = new THREE.Vector3(-0.12, -0.10, 0);
const _footTargetL = new THREE.Vector3();
const _footTargetR = new THREE.Vector3();
const _kneePoleL = new THREE.Vector3(0.14, 0.05, 1.0);
const _kneePoleR = new THREE.Vector3(-0.14, 0.05, 1.0);
const _handTargetL = new THREE.Vector3();
const _handTargetR = new THREE.Vector3();
const _elbowPoleL = new THREE.Vector3(0.32, -0.15, -0.95);
const _elbowPoleR = new THREE.Vector3(-0.32, -0.15, -0.95);

const _upperQuatL = new THREE.Quaternion();
const _lowerQuatL = new THREE.Quaternion();
const _upperQuatR = new THREE.Quaternion();
const _lowerQuatR = new THREE.Quaternion();
const _armUpperQuatL = new THREE.Quaternion();
const _armLowerQuatL = new THREE.Quaternion();
const _armUpperQuatR = new THREE.Quaternion();
const _armLowerQuatR = new THREE.Quaternion();
const _twistQuat = new THREE.Quaternion();
const _legCombinedQuat = new THREE.Quaternion();
const _shinForward = new THREE.Vector3();
const _shinRight = new THREE.Vector3();
const _yDown = new THREE.Vector3(0, -1, 0);
const _xRightAxis = new THREE.Vector3(1, 0, 0);
const _invClavQuat = new THREE.Quaternion();
const _clavLocalTarget = new THREE.Vector3();
const _clavLocalPole = new THREE.Vector3();
const _clavLocalRoot = new THREE.Vector3();
const _footTargetEuler = new THREE.Euler();
const _footTargetQuat = new THREE.Quaternion();
const _handTargetEuler = new THREE.Euler();
const _handTargetQuat = new THREE.Quaternion();
const _lookAngles = { yaw: 0, pitch: 0 };

function createEnemyBioState(scaleVal: number, startX: number, startZ: number): EnemyBioState {
  return {
    scaleVal,
    hipsYSpring: new SecondOrderSpring(4.6, 0.64, 0.55, 0.94),
    hipsXSpring: new SecondOrderSpring(3.4, 0.78, 0.4, 0),
    spinePitchSpring: new SecondOrderSpring(4.2, 0.68, 0.7, 0.05),
    spineRollSpring: new SecondOrderSpring(4.4, 0.72, 0.65, 0),
    spineYawSpring: new SecondOrderSpring(4.8, 0.74, 0.75, 0),
    headYawSpring: new SecondOrderSpring(3.8, 0.84, 0.35, 0),
    headPitchSpring: new SecondOrderSpring(3.8, 0.84, 0.35, 0),
    accelLeanSpring: new SecondOrderSpring(3.6, 0.72, 0.5, 0),
    leftHandSpring: new SecondOrderSpringVec3(6.6, 0.78, 0.75, new THREE.Vector3(0.295, -0.282, 0.015)),
    rightHandSpring: new SecondOrderSpringVec3(6.6, 0.78, 0.75, new THREE.Vector3(-0.295, -0.282, 0.015)),
    idleShiftPhase: Math.random() * Math.PI * 2,
    breathPhase: Math.random() * Math.PI * 2,
    prevPosX: startX,
    prevPosZ: startZ,
    smoothFacingAngle: 0,
    prevSpeed: 0,
    smoothSpeed: 0,
    smoothMoveFwd: 0,
    smoothMoveRight: 0,
    wasAirborne: false,
    wasAttacking: false,
    combatRecoverTimer: 0,
  };
}

/**
 * Builds an articulated enemy human rig with exact 1:1 anatomical bone proportions
 * matching NinjaCharacter (allowing shared Two-Bone IK and locomotion math).
 */
export function buildArticulatedEnemyRig(
  parentGroup: THREE.Group,
  archetype: EnemyArchetype,
  scaleVal: number,
  startX: number,
  startZ: number,
  vestMat: THREE.MeshStandardMaterial,
  pantsMat: THREE.MeshStandardMaterial,
  skinMat: THREE.MeshStandardMaterial,
  metalMat: THREE.MeshStandardMaterial,
  bootMat: THREE.MeshStandardMaterial
): {
  rig: EnemyRig;
  dangerIndicator: THREE.Mesh;
} {
  const bodyRoot = new THREE.Group();
  bodyRoot.scale.setScalar(scaleVal);
  parentGroup.add(bodyRoot);

  // Hips Root (exact height y = 0.94 so thigh 0.38 + shin 0.38 + hipOffset 0.10 + ankle 0.08 = 0.94)
  const hips = new THREE.Group();
  hips.position.y = 0.94;
  bodyRoot.add(hips);

  const pelvisWidth = archetype === 'bruiser' ? 0.42 : 0.34;
  const pelvisMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(pelvisWidth * 0.52, pelvisWidth * 0.48, 0.22, 10),
    pantsMat
  );
  pelvisMesh.castShadow = true;
  hips.add(pelvisMesh);

  if (archetype === 'bruiser') {
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.08, 10), metalMat);
    belt.position.y = 0.05;
    hips.add(belt);
  } else {
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.06, 10), bootMat);
    belt.position.y = 0.06;
    hips.add(belt);
  }

  // Lumbar Spine (y = 0.11)
  const spineLumbar = new THREE.Group();
  spineLumbar.position.y = 0.11;
  hips.add(spineLumbar);

  const abdomenW = archetype === 'bruiser' ? 0.22 : 0.17;
  const abdomenMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(abdomenW * 1.12, abdomenW * 0.96, 0.22, 10),
    vestMat
  );
  abdomenMesh.position.y = 0.11;
  abdomenMesh.castShadow = true;
  spineLumbar.add(abdomenMesh);

  // Thoracic Spine (Chest & Shoulders, y = 0.22)
  const spineThorax = new THREE.Group();
  spineThorax.position.y = 0.22;
  spineLumbar.add(spineThorax);

  const chestTopR = archetype === 'bruiser' ? 0.28 : 0.24;
  const chestBotR = archetype === 'bruiser' ? 0.22 : 0.19;
  const chestMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(chestTopR, chestBotR, 0.30, 12),
    vestMat
  );
  chestMesh.position.y = 0.15;
  chestMesh.castShadow = true;
  spineThorax.add(chestMesh);

  if (archetype === 'merc') {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.28, 0.08), metalMat);
    plate.position.set(0, 0.16, 0.17);
    spineThorax.add(plate);
  } else if (archetype === 'ninja') {
    const sash = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.34, 0.29),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 })
    );
    sash.rotation.z = 0.55;
    sash.position.set(0, 0.15, 0);
    spineThorax.add(sash);
  }

  // Neck & Head (y = 0.30 -> head at y = 0.08)
  const neck = new THREE.Group();
  neck.position.y = 0.30;
  spineThorax.add(neck);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.105, 0.13, 8), skinMat);
  neckMesh.position.y = 0.04;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.y = 0.08;
  neck.add(head);

  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), skinMat);
  headMesh.scale.set(0.92, 1.08, 1.0);
  headMesh.position.y = 0.09;
  headMesh.castShadow = true;
  head.add(headMesh);

  const chinMesh = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.12, 6), skinMat);
  chinMesh.rotation.x = Math.PI;
  chinMesh.position.set(0, 0.02, 0.05);
  head.add(chinMesh);

  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
  const browMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

  for (const side of [-1, 1]) {
    const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.030, 8, 8), eyeWhiteMat);
    eyeWhite.position.set(side * 0.062, 0.11, 0.142);
    head.add(eyeWhite);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.015, 6, 6), pupilMat);
    pupil.position.set(side * 0.062, 0.11, 0.164);
    head.add(pupil);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.02, 0.038), browMat);
    brow.position.set(side * 0.062, 0.142, 0.15);
    brow.rotation.z = side * -0.25;
    head.add(brow);

    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.062, 0.038), skinMat);
    ear.position.set(side * 0.158, 0.10, 0);
    head.add(ear);
  }

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.07, 4), skinMat);
  nose.rotation.x = -Math.PI / 2.3;
  nose.position.set(0, 0.08, 0.175);
  head.add(nose);

  const mouthCavity = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.028, 0.02),
    new THREE.MeshBasicMaterial({ color: 0x450a0a })
  );
  mouthCavity.position.set(0, 0.022, 0.148);
  head.add(mouthCavity);

  const teeth = new THREE.Mesh(
    new THREE.BoxGeometry(0.064, 0.013, 0.022),
    new THREE.MeshBasicMaterial({ color: 0xf8fafc })
  );
  teeth.position.set(0, 0.026, 0.152);
  head.add(teeth);

  // Archetype Headgear
  if (archetype === 'bruiser') {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.18, 0.075, 10), vestMat);
    cap.position.y = 0.22;
    head.add(cap);
  } else if (archetype === 'punk') {
    const mohawk = new THREE.Mesh(
      new THREE.BoxGeometry(0.055, 0.17, 0.32),
      new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xbe185d, emissiveIntensity: 0.5 })
    );
    mohawk.position.set(0, 0.25, 0);
    head.add(mohawk);
    const bandana = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.075, 0.21),
      new THREE.MeshStandardMaterial({ color: 0xef4444 })
    );
    bandana.position.set(0, 0.02, 0.05);
    head.add(bandana);
  } else if (archetype === 'ninja') {
    const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), vestMat);
    cowl.position.y = 0.09;
    head.add(cowl);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.044, 0.04),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    visor.position.set(0, 0.11, 0.168);
    head.add(visor);
  } else {
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.195, 10, 10), metalMat);
    helmet.position.y = 0.125;
    head.add(helmet);
    const optic = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.11, 8),
      new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
    );
    optic.rotation.x = Math.PI / 2;
    optic.position.set(0.075, 0.125, 0.205);
    head.add(optic);
  }

  // --- ARTICULATED ARMS (Clavicle -> UpperArm -> Forearm -> Hand) ---
  const buildArm = (isRight: boolean) => {
    const sign = isRight ? -1 : 1;

    const clavicle = new THREE.Group();
    clavicle.position.set(sign * 0.14, 0.24, 0);
    spineThorax.add(clavicle);

    const deltoid = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 8), vestMat);
    deltoid.position.set(sign * 0.14, 0, 0);
    clavicle.add(deltoid);

    const upperArm = new THREE.Group();
    upperArm.position.set(sign * 0.14, 0, 0);
    clavicle.add(upperArm);

    const shoulderSocket = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), vestMat);
    upperArm.add(shoulderSocket);

    const bicepRadius = archetype === 'bruiser' ? 0.082 : 0.068;
    const bicep = new THREE.Mesh(
      new THREE.CylinderGeometry(bicepRadius, bicepRadius * 0.85, 0.26, 8),
      skinMat
    );
    bicep.position.y = -0.13;
    bicep.castShadow = true;
    upperArm.add(bicep);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), vestMat);
    elbowCap.position.set(0, -0.26, -0.02);
    upperArm.add(elbowCap);

    const forearm = new THREE.Group();
    forearm.position.set(0, -0.26, 0);
    upperArm.add(forearm);

    const elbowJoint = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), skinMat);
    forearm.add(elbowJoint);

    const forearmMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(bicepRadius * 0.85, bicepRadius * 0.72, 0.26, 8),
      skinMat
    );
    forearmMesh.position.y = -0.13;
    forearmMesh.castShadow = true;
    forearm.add(forearmMesh);

    const hand = new THREE.Group();
    hand.position.set(0, -0.26, 0);
    forearm.add(hand);

    const wristSphere = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 8), skinMat);
    hand.add(wristSphere);

    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.075, 0.046), metalMat);
    palm.position.y = -0.038;
    hand.add(palm);

    const thumb = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.012, 0.052, 6), skinMat);
    thumb.position.set(sign * 0.04, -0.035, 0.018);
    thumb.rotation.z = sign * 0.55;
    hand.add(thumb);

    const knuckles = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.032, 0.04), metalMat);
    knuckles.position.set(0, -0.068, 0.015);
    hand.add(knuckles);

    return { clavicle, upperArm, forearm, hand };
  };

  const leftArm = buildArm(false);
  const rightArm = buildArm(true);

  // Weapon Group attached directly to articulated Right Hand
  const weapon = new THREE.Group();
  weapon.position.set(0, -0.05, 0.02);
  rightArm.hand.add(weapon);

  const dangerIndicator = new THREE.Mesh(
    new THREE.SphereGeometry(0.09, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0 })
  );
  dangerIndicator.position.set(0, 0.45, 0.1);
  weapon.add(dangerIndicator);

  if (archetype === 'bruiser') {
    const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), metalMat);
    knuckle.position.y = -0.01;
    weapon.add(knuckle);
  } else if (archetype === 'punk') {
    const bat = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.065, 0.82, 8),
      new THREE.MeshStandardMaterial({ color: 0x92400e })
    );
    bat.rotation.x = Math.PI / 2.2;
    bat.position.set(0, 0.04, 0.34);
    weapon.add(bat);
  } else if (archetype === 'ninja') {
    const ninjato = new THREE.Group();
    ninjato.rotation.x = Math.PI / 2;
    const swordHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.22, 6), metalMat);
    ninjato.add(swordHilt);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.76, 0.046), metalMat);
    blade.position.y = 0.43;
    ninjato.add(blade);
    weapon.add(ninjato);
  } else {
    const rifle = new THREE.Group();
    const rifleBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.62), metalMat);
    rifleBody.position.set(0, 0.04, 0.16);
    rifle.add(rifleBody);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 8), metalMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.07, 0.54);
    rifle.add(barrel);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.17, 0.095), metalMat);
    mag.position.set(0, -0.09, 0.18);
    mag.rotation.x = -0.2;
    rifle.add(mag);
    rifle.rotation.x = 0.12;
    weapon.add(rifle);
  }

  // --- ARTICULATED LEGS (Thigh -> Shin -> Foot) ---
  const buildLeg = (isRight: boolean) => {
    const sign = isRight ? -1 : 1;

    const thigh = new THREE.Group();
    thigh.position.set(sign * 0.12, -0.10, 0);
    hips.add(thigh);

    const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 8), pantsMat);
    thigh.add(hipJoint);

    const thighRadius = archetype === 'bruiser' ? 0.105 : 0.092;
    const thighMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(thighRadius, thighRadius * 0.78, 0.38, 8),
      pantsMat
    );
    thighMesh.position.y = -0.19;
    thighMesh.castShadow = true;
    thigh.add(thighMesh);

    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), vestMat);
    kneePad.position.set(0, -0.38, 0.035);
    thigh.add(kneePad);

    const shin = new THREE.Group();
    shin.position.set(0, -0.38, 0);
    thigh.add(shin);

    const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.072, 8, 8), pantsMat);
    shin.add(kneeJoint);

    const shinMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(thighRadius * 0.78, thighRadius * 0.62, 0.38, 8),
      pantsMat
    );
    shinMesh.position.y = -0.19;
    shinMesh.castShadow = true;
    shin.add(shinMesh);

    const foot = new THREE.Group();
    foot.position.set(0, -0.38, 0.02);
    shin.add(foot);

    const ankleJoint = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 8), bootMat);
    foot.add(ankleJoint);

    const footInstep = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.065, 0.145), bootMat);
    footInstep.position.set(0, -0.032, 0.02);
    foot.add(footInstep);

    const heelCup = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), bootMat);
    heelCup.position.set(0, -0.025, -0.06);
    foot.add(heelCup);

    const toeBox = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.036, 0.075), bootMat);
    toeBox.position.set(0, -0.046, 0.105);
    foot.add(toeBox);

    const sole = new THREE.Mesh(
      new THREE.BoxGeometry(0.105, 0.018, 0.225),
      new THREE.MeshBasicMaterial({ color: 0x09090b })
    );
    sole.position.set(0, -0.066, 0.02);
    foot.add(sole);

    return { thigh, shin, foot };
  };

  const leftLeg = buildLeg(false);
  const rightLeg = buildLeg(true);

  const materialSet = new Set<THREE.Material>();
  bodyRoot.traverse((obj) => {
    if (obj === dangerIndicator) return;
    if (obj instanceof THREE.Mesh && obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        materialSet.add(m);
      }
    }
  });
  const materials = Array.from(materialSet);

  const rig: EnemyRig = {
    bodyRoot,
    hips,
    spineLumbar,
    spineThorax,
    spine: spineThorax,
    neck,
    head,
    leftClavicle: leftArm.clavicle,
    leftUpperArm: leftArm.upperArm,
    leftForearm: leftArm.forearm,
    leftHand: leftArm.hand,
    rightClavicle: rightArm.clavicle,
    rightUpperArm: rightArm.upperArm,
    rightForearm: rightArm.forearm,
    rightHand: rightArm.hand,
    weapon,
    leftThigh: leftLeg.thigh,
    leftShin: leftLeg.shin,
    leftFoot: leftLeg.foot,
    rightThigh: rightLeg.thigh,
    rightShin: rightLeg.shin,
    rightFoot: rightLeg.foot,
    walkPhase: Math.random() * Math.PI * 2,
    bio: createEnemyBioState(scaleVal, startX, startZ),
    materials,
  };

  return { rig, dangerIndicator };
}

export function setEnemyRigOpacity(rig: EnemyRig, opacity: number) {
  const clamped = Math.max(0, Math.min(1, opacity));
  const isTransparent = clamped < 0.995;
  for (let i = 0; i < rig.materials.length; i++) {
    const mat = rig.materials[i] as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial;
    if (mat.transparent !== isTransparent) {
      mat.transparent = isTransparent;
      mat.needsUpdate = true;
    }
    mat.opacity = clamped;
    mat.depthWrite = !isTransparent || clamped > 0.45;
  }
}

export function disposeEnemyRig(rig: EnemyRig) {
  for (let i = 0; i < rig.materials.length; i++) {
    rig.materials[i].dispose();
  }
  rig.bodyRoot.traverse((obj) => {
    if (obj instanceof THREE.Mesh && obj.geometry) {
      obj.geometry.dispose();
    }
  });
}

function applyEnemyLegIK(
  rig: EnemyRig,
  isRight: boolean,
  targetInHips: THREE.Vector3,
  poleInHips: THREE.Vector3,
  footPitch: number,
  blendSpeed: number,
  dt: number
) {
  const thigh = isRight ? rig.rightThigh : rig.leftThigh;
  const shin = isRight ? rig.rightShin : rig.leftShin;
  const foot = isRight ? rig.rightFoot : rig.leftFoot;
  const rootPos = isRight ? _hipRootR : _hipRootL;
  const upperQ = isRight ? _upperQuatR : _upperQuatL;
  const lowerQ = isRight ? _lowerQuatR : _lowerQuatL;

  solveTwoBoneIK(rootPos, targetInHips, poleInHips, 0.38, 0.38, 1, 0.06, 2.32, upperQ, lowerQ);

  const alpha = 1 - Math.exp(-blendSpeed * dt);
  thigh.quaternion.slerp(upperQ, alpha);
  shin.quaternion.slerp(lowerQ, alpha);

  _legCombinedQuat.multiplyQuaternions(thigh.quaternion, shin.quaternion);
  _shinForward.copy(_yDown).applyQuaternion(_legCombinedQuat);
  _shinRight.copy(_xRightAxis).applyQuaternion(_legCombinedQuat);

  const shinSagittalPitch = Math.atan2(-_shinForward.z, -_shinForward.y);
  const shinLateralRoll = Math.atan2(_shinRight.y, _shinRight.x);

  _footTargetEuler.set(-shinSagittalPitch + footPitch, 0, -shinLateralRoll);
  _footTargetQuat.setFromEuler(_footTargetEuler);
  foot.quaternion.slerp(_footTargetQuat, alpha);
}

function applyEnemyArmIK(
  rig: EnemyRig,
  isRight: boolean,
  targetInThorax: THREE.Vector3,
  poleInThorax: THREE.Vector3,
  pronationTwist: number,
  wristPitch: number,
  wristRoll: number,
  blendSpeed: number,
  dt: number,
  minBendRad = 0.08
) {
  const sign = isRight ? -1 : 1;
  const clav = isRight ? rig.rightClavicle : rig.leftClavicle;
  const upperArm = isRight ? rig.rightUpperArm : rig.leftUpperArm;
  const forearm = isRight ? rig.rightForearm : rig.leftForearm;
  const hand = isRight ? rig.rightHand : rig.leftHand;
  const upperQ = isRight ? _armUpperQuatR : _armUpperQuatL;
  const lowerQ = isRight ? _armLowerQuatR : _armLowerQuatL;

  const dy = targetInThorax.y - 0.24;
  const dz = targetInThorax.z;
  const clavElev = THREE.MathUtils.clamp(dy * 0.48, -0.02, 0.34);
  const clavProtract = THREE.MathUtils.clamp(dz * 0.45, -0.22, 0.34);
  const alpha = 1 - Math.exp(-blendSpeed * dt);

  clav.rotation.x = THREE.MathUtils.damp(clav.rotation.x, 0, blendSpeed, dt);
  clav.rotation.y = THREE.MathUtils.damp(clav.rotation.y, -sign * clavProtract, blendSpeed, dt);
  clav.rotation.z = THREE.MathUtils.damp(clav.rotation.z, sign * clavElev, blendSpeed, dt);

  _invClavQuat.copy(clav.quaternion).invert();
  _clavLocalTarget.copy(targetInThorax).sub(clav.position).applyQuaternion(_invClavQuat);
  _clavLocalPole.copy(poleInThorax).applyQuaternion(_invClavQuat);
  _clavLocalRoot.set(sign * 0.14, 0, 0);

  solveTwoBoneIK(_clavLocalRoot, _clavLocalTarget, _clavLocalPole, 0.26, 0.26, -1, minBendRad, 2.28, upperQ, lowerQ);

  if (Math.abs(pronationTwist) > 0.001) {
    _twistQuat.setFromAxisAngle(_yDown, pronationTwist);
    lowerQ.multiply(_twistQuat);
  }

  upperArm.quaternion.slerp(upperQ, alpha);
  forearm.quaternion.slerp(lowerQ, alpha);

  _handTargetEuler.set(wristPitch, 0, wristRoll);
  _handTargetQuat.setFromEuler(_handTargetEuler);
  hand.quaternion.slerp(_handTargetQuat, alpha);
}

function dampSecondaryAxes(rig: EnemyRig, dt: number, speedVal = 24) {
  const d = (curr: number) => THREE.MathUtils.damp(curr, 0, speedVal, dt);
  rig.hips.position.x = rig.bio.hipsXSpring.update(dt, 0);
  rig.hips.rotation.x = d(rig.hips.rotation.x);
  rig.hips.rotation.y = d(rig.hips.rotation.y);
  rig.hips.rotation.z = d(rig.hips.rotation.z);
  rig.spineLumbar.rotation.y = d(rig.spineLumbar.rotation.y);
  rig.spineLumbar.rotation.z = d(rig.spineLumbar.rotation.z);
  rig.spineThorax.rotation.y = d(rig.spineThorax.rotation.y);
  rig.spineThorax.rotation.z = d(rig.spineThorax.rotation.z);
  rig.neck.rotation.y = d(rig.neck.rotation.y);
  rig.head.rotation.y = d(rig.head.rotation.y);
  rig.head.rotation.z = d(rig.head.rotation.z);
  rig.leftClavicle.rotation.set(d(rig.leftClavicle.rotation.x), d(rig.leftClavicle.rotation.y), d(rig.leftClavicle.rotation.z));
  rig.rightClavicle.rotation.set(d(rig.rightClavicle.rotation.x), d(rig.rightClavicle.rotation.y), d(rig.rightClavicle.rotation.z));
  rig.leftUpperArm.rotation.y = d(rig.leftUpperArm.rotation.y);
  rig.rightUpperArm.rotation.y = d(rig.rightUpperArm.rotation.y);
  rig.leftForearm.rotation.y = d(rig.leftForearm.rotation.y);
  rig.leftForearm.rotation.z = d(rig.leftForearm.rotation.z);
  rig.rightForearm.rotation.y = d(rig.rightForearm.rotation.y);
  rig.rightForearm.rotation.z = d(rig.rightForearm.rotation.z);
  rig.leftHand.rotation.set(d(rig.leftHand.rotation.x), d(rig.leftHand.rotation.y), d(rig.leftHand.rotation.z));
  rig.rightHand.rotation.set(d(rig.rightHand.rotation.x), d(rig.rightHand.rotation.y), d(rig.rightHand.rotation.z));
  rig.leftThigh.rotation.y = d(rig.leftThigh.rotation.y);
  rig.leftThigh.rotation.z = d(rig.leftThigh.rotation.z);
  rig.rightThigh.rotation.y = d(rig.rightThigh.rotation.y);
  rig.rightThigh.rotation.z = d(rig.rightThigh.rotation.z);
  rig.leftShin.rotation.y = d(rig.leftShin.rotation.y);
  rig.leftShin.rotation.z = d(rig.leftShin.rotation.z);
  rig.rightShin.rotation.y = d(rig.rightShin.rotation.y);
  rig.rightShin.rotation.z = d(rig.rightShin.rotation.z);
  rig.leftFoot.rotation.set(d(rig.leftFoot.rotation.x), d(rig.leftFoot.rotation.y), d(rig.leftFoot.rotation.z));
  rig.rightFoot.rotation.set(d(rig.rightFoot.rotation.x), d(rig.rightFoot.rotation.y), d(rig.rightFoot.rotation.z));
}

/**
 * Updates full-body biomechanics (IK limbs, clavicles, wrists, ankles, spine springs, and head gaze)
 * for any enemy across locomotion, idle, guard, multi-phase strikes, flinches, juggles, and KO.
 */
export function updateEnemyBiomechanics(
  rig: EnemyRig,
  input: EnemyAnimationInput,
  dt: number,
  playerPos: THREE.Vector3,
  animTime: number
) {
  const safeDt = Math.max(0.001, Math.min(dt, 0.05));
  const bio = rig.bio;
  const damp = (curr: number, target: number, s = 18) => THREE.MathUtils.damp(curr, target, s, safeDt);

  // Compute true world velocity from position delta (captures AI stepping + knockback)
  const dx = input.position.x - bio.prevPosX;
  const dz = input.position.z - bio.prevPosZ;
  bio.prevPosX = input.position.x;
  bio.prevPosZ = input.position.z;

  const instVx = dx / safeDt;
  const instVz = dz / safeDt;
  const instSpeed = Math.hypot(instVx, instVz);
  bio.smoothSpeed = damp(bio.smoothSpeed, Math.min(14, instSpeed), 16);

  // Turning angular velocity & forward acceleration lean for authentic hero-grade torso inertia
  const yawDiff = Math.atan2(
    Math.sin(input.facingAngle - bio.smoothFacingAngle),
    Math.cos(input.facingAngle - bio.smoothFacingAngle)
  );
  const yawVelocity = THREE.MathUtils.clamp(yawDiff / safeDt, -8, 8);
  bio.smoothFacingAngle = input.facingAngle;

  const rawAccel = THREE.MathUtils.clamp(((bio.smoothSpeed - bio.prevSpeed) / safeDt) * 0.018, -0.14, 0.22);
  bio.prevSpeed = bio.smoothSpeed;
  const accelPitch = bio.accelLeanSpring.update(safeDt, rawAccel);

  if (bio.wasAttacking && input.state !== 'ATTACK_PREP') {
    bio.combatRecoverTimer = 0.26;
    bio.spinePitchSpring.impulse(0.65);
  }
  bio.wasAttacking = input.state === 'ATTACK_PREP';
  bio.combatRecoverTimer = Math.max(0, bio.combatRecoverTimer - safeDt);

  const fwdX = Math.sin(input.facingAngle);
  const fwdZ = Math.cos(input.facingAngle);
  const rightX = -fwdZ;
  const rightZ = fwdX;
  const rawMoveFwd = instVx * fwdX + instVz * fwdZ;
  const rawMoveRight = instVx * rightX + instVz * rightZ;
  bio.smoothMoveFwd = damp(bio.smoothMoveFwd, rawMoveFwd, 14);
  bio.smoothMoveRight = damp(bio.smoothMoveRight, rawMoveRight, 14);

  bio.breathPhase += safeDt * 2.25;
  bio.idleShiftPhase += safeDt * 0.78;

  // Landing spring compression impulse when enemy touches down after juggle/knockup
  if (bio.wasAirborne && !input.isAirborne && input.state !== 'AIRBORNE_JUGGLE') {
    bio.hipsYSpring.impulse(-2.2);
    bio.spinePitchSpring.impulse(1.1);
  }
  bio.wasAirborne = input.isAirborne || input.state === 'AIRBORNE_JUGGLE';

  // Head look tracking toward hero when suspicious or alerted
  if (input.alertState !== 'UNAWARE') {
    computeHeadLookAngles(input.position, input.facingAngle, playerPos, _lookAngles);
  } else {
    _lookAngles.yaw = 0;
    _lookAngles.pitch = 0;
  }

  // 1. FALLING OFF ROOF
  if (input.state === 'FALLING_OFF_ROOF') {
    dampSecondaryAxes(rig, safeDt, 20);
    const ft = input.fallTimer || 0;
    rig.hips.position.y = bio.hipsYSpring.update(safeDt, 0.94);
    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, -0.45);
    rig.leftUpperArm.rotation.x = damp(rig.leftUpperArm.rotation.x, -2.5 + Math.sin(ft * 15) * 0.35, 16);
    rig.rightUpperArm.rotation.x = damp(rig.rightUpperArm.rotation.x, -2.5 - Math.sin(ft * 15) * 0.35, 16);
    rig.leftForearm.rotation.x = damp(rig.leftForearm.rotation.x, -0.35, 16);
    rig.rightForearm.rotation.x = damp(rig.rightForearm.rotation.x, -0.35, 16);
    rig.leftThigh.rotation.x = Math.sin(ft * 14) * 0.7;
    rig.rightThigh.rotation.x = -Math.sin(ft * 14) * 0.7;
    rig.leftShin.rotation.x = 0.65;
    rig.rightShin.rotation.x = 0.65;
    return;
  }

  // 2. KNOCKED OUT / DISSOLVING (Gravity Ragdoll Collapse across all anatomical joints)
  if (input.state === 'KNOCKED_OUT' || input.state === 'DISSOLVING') {
    rig.hips.position.y = damp(rig.hips.position.y, 0.42, 6);
    rig.hips.position.x = damp(rig.hips.position.x, 0, 6);
    rig.hips.rotation.x = damp(rig.hips.rotation.x, 0.15, 5);
    rig.hips.rotation.z = damp(rig.hips.rotation.z, 0.18, 5);

    rig.spineLumbar.rotation.x = damp(rig.spineLumbar.rotation.x, -0.35, 5);
    rig.spineThorax.rotation.x = damp(rig.spineThorax.rotation.x, -0.28, 5);
    rig.spineThorax.rotation.z = damp(rig.spineThorax.rotation.z, 0.25, 5);
    rig.neck.rotation.x = damp(rig.neck.rotation.x, -0.2, 6);
    rig.head.rotation.x = damp(rig.head.rotation.x, -0.38, 7);

    rig.leftThigh.rotation.x = damp(rig.leftThigh.rotation.x, -1.15, 6);
    rig.leftShin.rotation.x = damp(rig.leftShin.rotation.x, 1.55, 6);
    rig.leftFoot.rotation.x = damp(rig.leftFoot.rotation.x, 0.4, 6);
    rig.rightThigh.rotation.x = damp(rig.rightThigh.rotation.x, 0.35, 6);
    rig.rightShin.rotation.x = damp(rig.rightShin.rotation.x, 0.85, 6);
    rig.rightFoot.rotation.x = damp(rig.rightFoot.rotation.x, 0.35, 6);

    rig.leftClavicle.rotation.z = damp(rig.leftClavicle.rotation.z, 0.2, 5);
    rig.rightClavicle.rotation.z = damp(rig.rightClavicle.rotation.z, -0.2, 5);
    rig.leftUpperArm.rotation.x = damp(rig.leftUpperArm.rotation.x, 0.40, 5);
    rig.leftUpperArm.rotation.z = damp(rig.leftUpperArm.rotation.z, 0.72, 5);
    rig.rightUpperArm.rotation.x = damp(rig.rightUpperArm.rotation.x, -0.32, 5);
    rig.rightUpperArm.rotation.z = damp(rig.rightUpperArm.rotation.z, -0.72, 5);
    rig.leftForearm.rotation.x = damp(rig.leftForearm.rotation.x, -0.18, 5);
    rig.rightForearm.rotation.x = damp(rig.rightForearm.rotation.x, -0.18, 5);
    rig.leftHand.rotation.x = damp(rig.leftHand.rotation.x, 0.12, 5);
    rig.rightHand.rotation.x = damp(rig.rightHand.rotation.x, 0.12, 5);
    return;
  }

  // 3. FLANK DASH OR DODGE ROLL (Acrobatic tuck/sprint via Two-Bone IK)
  if (input.flankDashTimer && input.flankDashTimer > 0) {
    rig.walkPhase = (rig.walkPhase + safeDt * 18) % (Math.PI * 2);
    const pR = rig.walkPhase;
    const pL = (rig.walkPhase + Math.PI) % (Math.PI * 2);
    const springHipsY = bio.hipsYSpring.update(safeDt, 0.88);
    rig.hips.position.y = springHipsY;
    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, 0.34);
    rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, -Math.cos(pR) * 0.18);
    rig.head.rotation.x = bio.headPitchSpring.update(safeDt, -0.26 + _lookAngles.pitch * 0.4);
    rig.head.rotation.y = bio.headYawSpring.update(safeDt, _lookAngles.yaw * 0.6);

    const fpR = computeStrideFootTarget(-1, pR, 0.9, 0.9, springHipsY, 0, _footTargetR);
    const fpL = computeStrideFootTarget(1, pL, 0.9, 0.9, springHipsY, 0, _footTargetL);
    applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, fpR, 26, safeDt);
    applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, fpL, 26, safeDt);

    const sCos = Math.cos(pR);
    _handTargetR.set(-0.22, -0.05 + Math.max(0, -sCos) * 0.18, -sCos * 0.28);
    _handTargetL.set(0.22, -0.05 + Math.max(0, sCos) * 0.18, sCos * 0.28);
    applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.15, -0.1, 0, 24, safeDt, 0.18);
    applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.15, -0.1, 0, 24, safeDt, 0.18);
    return;
  }

  if (input.dodgeTimer > 0) {
    dampSecondaryAxes(rig, safeDt, 32);
    const springHipsY = bio.hipsYSpring.update(safeDt, 0.62);
    rig.hips.position.y = springHipsY;
    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, 0.85);
    rig.head.rotation.x = bio.headPitchSpring.update(safeDt, -0.45);
    _handTargetR.set(-0.24, 0.05, 0.26);
    _handTargetL.set(0.24, 0.05, 0.26);
    applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.1, -0.2, 0, 28, safeDt, 0.25);
    applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.1, -0.2, 0, 28, safeDt, 0.25);
    _footTargetR.set(-0.14, -springHipsY + 0.18, 0.18);
    _footTargetL.set(0.14, -springHipsY + 0.14, -0.14);
    applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, 0.25, 28, safeDt);
    applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, 0.25, 28, safeDt);
    return;
  }

  // 4. SHADOW SNARED / BLINDED / STUNNED (Articulated IK Poses)
  if (input.state === 'SHADOW_SNARED') {
    const struggle = Math.sin(animTime * 16);
    const springHipsY = bio.hipsYSpring.update(safeDt, 0.91);
    rig.hips.position.y = springHipsY;
    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, 0.12);
    rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, struggle * 0.18);
    rig.head.rotation.y = bio.headYawSpring.update(safeDt, -struggle * 0.22);

    _handTargetR.set(-0.18, 0.18, 0.16);
    _handTargetL.set(0.18, 0.18, 0.16);
    applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.2, -0.15, 0, 20, safeDt, 0.45);
    applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.2, -0.15, 0, 20, safeDt, 0.45);

    _footTargetR.set(-0.14, -springHipsY + 0.08, 0.05);
    _footTargetL.set(0.14, -springHipsY + 0.08, -0.05);
    applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, 0, 18, safeDt);
    applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, 0, 18, safeDt);
    return;
  }

  if (input.state === 'BLINDED') {
    const springHipsY = bio.hipsYSpring.update(safeDt, 0.87);
    rig.hips.position.y = springHipsY;
    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, 0.26);
    rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, Math.sin(animTime * 5.2) * 0.25);
    rig.head.rotation.x = bio.headPitchSpring.update(safeDt, 0.35);

    _handTargetR.set(-0.14, 0.44, 0.22);
    _handTargetL.set(0.14, 0.42, 0.24);
    applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, -0.25, -0.3, 0, 16, safeDt, 0.4);
    applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, 0.25, -0.3, 0, 16, safeDt, 0.4);

    _footTargetR.set(-0.16, -springHipsY + 0.08, 0.10);
    _footTargetL.set(0.16, -springHipsY + 0.08, -0.10);
    applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, 0, 16, safeDt);
    applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, 0, 16, safeDt);
    return;
  }

  if (input.state === 'STUNNED') {
    const sway = Math.sin(animTime * 6.5) * 0.06;
    const springHipsY = bio.hipsYSpring.update(safeDt, 0.84);
    rig.hips.position.y = springHipsY;
    rig.hips.position.x = bio.hipsXSpring.update(safeDt, sway);
    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, -0.28);
    rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, sway * 1.8);
    rig.head.rotation.x = bio.headPitchSpring.update(safeDt, -0.35);

    _handTargetR.set(-0.34, 0.04, 0.12);
    _handTargetL.set(0.34, 0.04, 0.12);
    applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.1, 0.05, 0, 16, safeDt, 0.16);
    applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.1, 0.05, 0, 16, safeDt, 0.16);

    _footTargetR.set(-0.17, -springHipsY + 0.08, 0.14);
    _footTargetL.set(0.17, -springHipsY + 0.08, -0.12);
    applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, -0.05, 16, safeDt);
    applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, 0.08, 16, safeDt);
    return;
  }

  // 5. AIRBORNE JUGGLE OR MID-AIR KNOCKUP
  if (input.state === 'AIRBORNE_JUGGLE' || input.isAirborne || input.position.y > input.spawnY + 0.12) {
    dampSecondaryAxes(rig, safeDt, 20);
    rig.hips.position.y = bio.hipsYSpring.update(safeDt, 0.94);
    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, -0.45);
    rig.head.rotation.x = bio.headPitchSpring.update(safeDt, -0.35);
    rig.leftUpperArm.rotation.x = damp(rig.leftUpperArm.rotation.x, -2.2, 16);
    rig.rightUpperArm.rotation.x = damp(rig.rightUpperArm.rotation.x, -2.2, 16);
    rig.leftForearm.rotation.x = damp(rig.leftForearm.rotation.x, -0.65, 16);
    rig.rightForearm.rotation.x = damp(rig.rightForearm.rotation.x, -0.65, 16);
    rig.leftThigh.rotation.x = damp(rig.leftThigh.rotation.x, -0.95, 16);
    rig.leftShin.rotation.x = damp(rig.leftShin.rotation.x, 1.15, 16);
    rig.rightThigh.rotation.x = damp(rig.rightThigh.rotation.x, 0.45, 16);
    rig.rightShin.rotation.x = damp(rig.rightShin.rotation.x, 0.75, 16);
    return;
  }

  // 6. DIRECTIONAL IMPACT FLINCH (Responds across pelvis, lumbar, thorax, neck, head, clavicles, limbs)
  if (input.flinchTimer > 0) {
    const springHipsY = bio.hipsYSpring.update(safeDt, 0.87);
    rig.hips.position.y = springHipsY;
    rig.hips.rotation.x = damp(rig.hips.rotation.x, -0.08, 22);
    rig.hips.rotation.z = damp(rig.hips.rotation.z, 0, 22);

    if (input.hitReactionType === 'slash_h') {
      rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, 0.08);
      rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, 0.62);
      rig.spineThorax.rotation.z = bio.spineRollSpring.update(safeDt, 0.28);
      rig.head.rotation.y = bio.headYawSpring.update(safeDt, 0.55);
      rig.head.rotation.x = bio.headPitchSpring.update(safeDt, -0.32);
      _handTargetR.set(-0.36, 0.06, -0.05);
      _handTargetL.set(0.34, 0.14, 0.12);
    } else if (input.hitReactionType === 'slash_v') {
      rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, 0.48);
      rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, 0.08);
      rig.spineThorax.rotation.z = bio.spineRollSpring.update(safeDt, 0);
      rig.head.rotation.x = bio.headPitchSpring.update(safeDt, 0.45);
      rig.head.rotation.y = bio.headYawSpring.update(safeDt, 0);
      _handTargetR.set(-0.28, 0.16, 0.18);
      _handTargetL.set(0.28, 0.16, 0.18);
    } else {
      // Thrust or Heavy impact: crisp backward torso whip
      rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, -0.52);
      rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, 0.18);
      rig.spineThorax.rotation.z = bio.spineRollSpring.update(safeDt, 0.24);
      rig.head.rotation.x = bio.headPitchSpring.update(safeDt, -0.62);
      rig.head.rotation.y = bio.headYawSpring.update(safeDt, -0.2);
      _handTargetR.set(-0.36, 0.20, -0.10);
      _handTargetL.set(0.36, 0.20, -0.10);
    }

    applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.1, 0, 0, 26, safeDt, 0.20);
    applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.1, 0, 0, 26, safeDt, 0.20);

    _footTargetR.set(-0.16, -springHipsY + 0.08, 0.16);
    _footTargetL.set(0.16, -springHipsY + 0.08, -0.12);
    applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, -0.1, 24, safeDt);
    applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, 0.12, 24, safeDt);
    return;
  }

  // 7. ARTICULATED MULTI-PHASE COMBAT STRIKES (Smoothstep Windup -> Explosive Extension -> Follow-Through)
  if (input.state === 'ATTACK_PREP' && input.attackTimer > 0) {
    const isSecondHit = input.attackComboPhase === 1;
    const windupStart = isSecondHit ? 0.58 : 0.0;
    const windupEnd = isSecondHit ? 0.95 : 0.58;
    const swingEnd = input.attackDuration ?? (isSecondHit ? 1.14 : 0.76);
    const coilSign = isSecondHit ? -1 : 1;

    if (input.attackTimer < windupEnd) {
      // PHASE 1: SMOOTH COILED WINDUP (Progressive pelvis, lumbar, thorax & weapon arm chambering)
      const w = THREE.MathUtils.smoothstep(input.attackTimer, windupStart, windupEnd);
      const springHipsY = bio.hipsYSpring.update(safeDt, THREE.MathUtils.lerp(0.92, 0.87, w));
      rig.hips.position.y = springHipsY;
      rig.hips.position.x = bio.hipsXSpring.update(safeDt, coilSign * 0.035 * w);
      rig.hips.rotation.y = damp(rig.hips.rotation.y, coilSign * 0.38 * w, 24);

      rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, THREE.MathUtils.lerp(0.08, -0.18, w));
      rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, coilSign * 0.64 * w);
      rig.spineThorax.rotation.z = bio.spineRollSpring.update(safeDt, coilSign * 0.14 * w);
      rig.neck.rotation.y = damp(rig.neck.rotation.y, _lookAngles.yaw * 0.42, 20);
      rig.head.rotation.x = bio.headPitchSpring.update(safeDt, THREE.MathUtils.lerp(-0.04, 0.08, w) + _lookAngles.pitch * 0.6);
      rig.head.rotation.y = bio.headYawSpring.update(safeDt, -coilSign * 0.44 * w + _lookAngles.yaw * 0.55);

      if (input.archetype === 'ninja') {
        _handTargetR.set(
          THREE.MathUtils.lerp(-0.22, isSecondHit ? -0.30 : -0.22, w),
          THREE.MathUtils.lerp(0.02, isSecondHit ? 0.44 : 0.50, w),
          THREE.MathUtils.lerp(0.24, -0.10, w)
        );
        _handTargetL.set(0.24, THREE.MathUtils.lerp(0.04, 0.10, w), THREE.MathUtils.lerp(0.18, 0.28, w));
      } else if (input.archetype === 'punk') {
        _handTargetR.set(
          THREE.MathUtils.lerp(-0.24, -0.36, w),
          THREE.MathUtils.lerp(0.08, 0.36, w),
          THREE.MathUtils.lerp(0.20, -0.18, w)
        );
        _handTargetL.set(0.22, THREE.MathUtils.lerp(0.04, 0.24, w), THREE.MathUtils.lerp(0.18, 0.12, w));
      } else {
        // Bruiser & Merc coiled heavy haymaker / rifle stock chamber
        _handTargetR.set(
          THREE.MathUtils.lerp(-0.22, -0.34, w),
          THREE.MathUtils.lerp(0.12, 0.18, w),
          THREE.MathUtils.lerp(0.24, -0.20, w)
        );
        _handTargetL.set(0.22, THREE.MathUtils.lerp(0.14, 0.20, w), THREE.MathUtils.lerp(0.26, 0.32, w));
      }
      applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.18, THREE.MathUtils.lerp(-0.15, -0.32, w), 0, 26, safeDt, THREE.MathUtils.lerp(0.22, 0.48, w));
      applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.15, 0.10, 0, 24, safeDt, 0.28);

      // Coiled weight shifting smoothly onto rear drive leg
      _footTargetR.set(-0.16, -springHipsY + 0.08, THREE.MathUtils.lerp(0.10, -0.18, w));
      _footTargetL.set(0.16, -springHipsY + 0.08, THREE.MathUtils.lerp(0.06, 0.22, w));
      applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, 0.05 * w, 24, safeDt);
      applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, -0.06 * w, 24, safeDt);
    } else {
      // PHASE 2: EXPLOSIVE EXTENSION & FOLLOW-THROUGH (Hip snap, lumbar crunch, full thorax rotation & near-180° elbow snap)
      const s = THREE.MathUtils.smoothstep(input.attackTimer, windupEnd, swingEnd);
      const springHipsY = bio.hipsYSpring.update(safeDt, THREE.MathUtils.lerp(0.87, 0.85, s));
      rig.hips.position.y = springHipsY;
      rig.hips.position.x = bio.hipsXSpring.update(safeDt, THREE.MathUtils.lerp(coilSign * 0.035, -coilSign * 0.025, s));
      rig.hips.rotation.y = damp(rig.hips.rotation.y, THREE.MathUtils.lerp(coilSign * 0.38, -coilSign * 0.42, s), 44);

      rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, THREE.MathUtils.lerp(-0.14, 0.38, s));
      rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, THREE.MathUtils.lerp(coilSign * 0.64, -coilSign * 0.68, s));
      rig.spineThorax.rotation.z = bio.spineRollSpring.update(safeDt, THREE.MathUtils.lerp(coilSign * 0.14, -coilSign * 0.15, s));
      rig.neck.rotation.y = damp(rig.neck.rotation.y, _lookAngles.yaw * 0.40, 38);
      rig.head.rotation.x = bio.headPitchSpring.update(safeDt, THREE.MathUtils.lerp(0.04, -0.24, s) + _lookAngles.pitch * 0.55);
      rig.head.rotation.y = bio.headYawSpring.update(safeDt, THREE.MathUtils.lerp(-coilSign * 0.40, coilSign * 0.48, s) + _lookAngles.yaw * 0.55);

      // Sweeping weapon arc from shoulder/hip into full forward reach with off-hand counterbalance
      const arcX = isSecondHit
        ? THREE.MathUtils.lerp(-0.30, 0.14, s)
        : THREE.MathUtils.lerp(-0.24, 0.04, s);
      const arcY = input.archetype === 'ninja'
        ? THREE.MathUtils.lerp(0.46, 0.14, s)
        : input.archetype === 'punk'
        ? THREE.MathUtils.lerp(0.32, 0.16, s)
        : THREE.MathUtils.lerp(0.18, 0.18, s);
      const arcZ = THREE.MathUtils.lerp(-0.08, 0.52, s);
      _handTargetR.set(arcX, arcY, arcZ);
      _handTargetL.set(0.28, THREE.MathUtils.lerp(0.14, 0.04, s), THREE.MathUtils.lerp(0.24, -0.18, s));
      applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.34 * s, THREE.MathUtils.lerp(-0.20, 0.18, s), 0, 50, safeDt, THREE.MathUtils.lerp(0.42, 0.05, s));
      applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.16, 0.06, 0, 38, safeDt, 0.24);

      // Forward lunge step with rear heel-rise
      _footTargetR.set(-0.15, -springHipsY + 0.08, THREE.MathUtils.lerp(-0.14, 0.26, s));
      _footTargetL.set(0.15, -springHipsY + THREE.MathUtils.lerp(0.08, 0.10, s), THREE.MathUtils.lerp(0.18, -0.24, s));
      applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, -0.05 * s, 40, safeDt);
      applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, 0.34 * s, 40, safeDt);
    }
    return;
  }

  // 8. MERCENARY LASER AIMING (Two-handed braced carbine rifle pose via Dual Arm IK)
  if (input.archetype === 'merc' && input.alertState === 'ALERT' && input.aimTimer > 0.05) {
    const springHipsY = bio.hipsYSpring.update(safeDt, 0.90);
    rig.hips.position.y = springHipsY;
    rig.hips.rotation.y = damp(rig.hips.rotation.y, 0.32, 16);
    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, 0.10);
    rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, 0.22);
    rig.head.rotation.x = bio.headPitchSpring.update(safeDt, _lookAngles.pitch * 0.7);
    rig.head.rotation.y = bio.headYawSpring.update(safeDt, -0.18 + _lookAngles.yaw * 0.7);

    // Right hand at trigger grip, Left hand extended forward supporting carbine barrel
    _handTargetR.set(-0.18, 0.12, 0.22);
    _handTargetL.set(0.06, 0.14, 0.42);
    applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.25, -0.15, 0, 22, safeDt, 0.25);
    applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.25, -0.1, 0, 22, safeDt, 0.22);

    _footTargetR.set(-0.16, -springHipsY + 0.08, -0.16);
    _footTargetL.set(0.16, -springHipsY + 0.08, 0.18);
    applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, 0, 20, safeDt);
    applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, 0, 20, safeDt);
    return;
  }

  // 9. STUMBLE RECOVERY AFTER LANDING
  if (input.stumbleTimer > 0) {
    const springHipsY = bio.hipsYSpring.update(safeDt, 0.80);
    rig.hips.position.y = springHipsY;
    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, 0.42);
    _handTargetR.set(-0.30, -0.02, 0.24);
    _handTargetL.set(0.30, -0.02, 0.24);
    applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.1, -0.1, 0, 22, safeDt, 0.18);
    applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.1, -0.1, 0, 22, safeDt, 0.18);
    _footTargetR.set(-0.17, -springHipsY + 0.08, 0.16);
    _footTargetL.set(0.17, -springHipsY + 0.08, -0.12);
    applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, -0.05, 22, safeDt);
    applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, 0.05, 22, safeDt);
    return;
  }

  // 10. LOCOMOTION (Walk / Chase / Ring Encircle Strafe) vs. LIVING IDLE STANCE
  const speed = bio.smoothSpeed;
  const isInCombat = input.alertState === 'ALERT';
  const breath = Math.sin(bio.breathPhase);

  if (speed > 0.35) {
    const speedNorm = THREE.MathUtils.clamp((speed - 0.35) / 8.0, 0, 1);
    const sprintBlend = speed > 4.8 ? THREE.MathUtils.clamp((speed - 4.0) / 5.5, 0, 1) : speedNorm * 0.45;
    const strideFreq = Math.max(5.2, Math.min(16.0, speed * 1.45 + 4.2));

    // Advance stride phase forward/backward based on movement direction relative to facingAngle
    const strideDir = bio.smoothMoveFwd >= -0.35 ? 1 : -1;
    rig.walkPhase = (rig.walkPhase + safeDt * strideFreq * strideDir + Math.PI * 2) % (Math.PI * 2);

    const pRight = rig.walkPhase;
    const pLeft = (rig.walkPhase + Math.PI) % (Math.PI * 2);
    const strideCos = Math.cos(rig.walkPhase);

    const bouncePhase = rig.walkPhase * 2;
    const hipBounce = -Math.cos(bouncePhase) * (0.016 + sprintBlend * 0.028);
    const targetHipsY = 0.935 - sprintBlend * 0.04 + hipBounce;
    const springHipsY = bio.hipsYSpring.update(safeDt, targetHipsY);

    const turnBank = THREE.MathUtils.clamp(-yawVelocity * 0.045, -0.22, 0.22);
    const recoverFade = bio.combatRecoverTimer / 0.26;

    const pelvicYaw = -strideCos * (0.058 + sprintBlend * 0.05);
    const pelvicRoll = strideCos * (0.018 + sprintBlend * 0.016);
    rig.hips.position.y = springHipsY;
    rig.hips.position.x = bio.hipsXSpring.update(safeDt, -strideCos * 0.016);
    rig.hips.rotation.x = damp(rig.hips.rotation.x, 0.03 + sprintBlend * 0.04, 18);
    rig.hips.rotation.y = damp(rig.hips.rotation.y, pelvicYaw, 20);
    rig.hips.rotation.z = damp(rig.hips.rotation.z, pelvicRoll, 22);

    const thoraxCounterYaw = -pelvicYaw * 1.45;
    const targetLumbarPitch = (isInCombat ? 0.14 : 0.06) + sprintBlend * 0.16 + accelPitch + recoverFade * 0.12;
    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, targetLumbarPitch);
    rig.spineLumbar.rotation.y = damp(rig.spineLumbar.rotation.y, 0, 20);
    rig.spineLumbar.rotation.z = damp(rig.spineLumbar.rotation.z, -pelvicRoll * 0.85, 22);

    const strafeLean = THREE.MathUtils.clamp(-bio.smoothMoveRight * 0.028, -0.20, 0.20);
    rig.spineThorax.rotation.x = damp(rig.spineThorax.rotation.x, 0.04 + sprintBlend * 0.06, 18);
    rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, thoraxCounterYaw);
    rig.spineThorax.rotation.z = bio.spineRollSpring.update(safeDt, strafeLean + turnBank);

    rig.neck.rotation.y = damp(rig.neck.rotation.y, _lookAngles.yaw * 0.38, 14);
    rig.head.rotation.x = bio.headPitchSpring.update(safeDt, -(0.08 + sprintBlend * 0.14) + _lookAngles.pitch * 0.55);
    rig.head.rotation.y = bio.headYawSpring.update(
      safeDt,
      -thoraxCounterYaw * 0.65 + _lookAngles.yaw * 0.65 + yawVelocity * 0.05
    );
    rig.head.rotation.z = damp(rig.head.rotation.z, -(strafeLean + turnBank) * 0.45, 20);

    // Legs via Two-Bone IK + Lateral Strafe Offset when circling in the combat ring
    const footPitchR = computeStrideFootTarget(-1, pRight, speedNorm, sprintBlend, springHipsY, 0, _footTargetR);
    const footPitchL = computeStrideFootTarget(1, pLeft, speedNorm, sprintBlend, springHipsY, 0, _footTargetL);

    const strafeFactor = THREE.MathUtils.clamp(bio.smoothMoveRight / Math.max(1.2, speed), -1, 1);
    if (Math.abs(strafeFactor) > 0.25) {
      const lateralStep = strafeFactor * 0.18;
      _footTargetR.x += Math.sin(pRight) * lateralStep;
      _footTargetL.x += Math.sin(pLeft) * lateralStep;
    }

    applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, footPitchR, 28, safeDt);
    applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, footPitchL, 28, safeDt);

    // Arms: Athletic contralateral pumping synced to stride phase across ALL moving speeds
    if (isInCombat && input.archetype === 'merc' && speed < 4.6) {
      // Merc keeps carbine gripped two-handed with lively stride torso sway & muzzle lead
      const bob = Math.sin(rig.walkPhase * 2) * 0.018;
      const sway = strideCos * 0.035;
      _handTargetR.set(-0.18, 0.06 + bob, 0.22 + sway);
      _handTargetL.set(0.10, 0.08 + bob, 0.36 + sway);
      applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.22, -0.14, 0, 22, safeDt, 0.24);
      applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.22, -0.08, 0, 22, safeDt, 0.22);
    } else {
      const combatPace = isInCombat ? Math.max(speedNorm, 0.48) : speedNorm;
      const armBendBlend = THREE.MathUtils.clamp(
        isInCombat ? 0.35 + combatPace * 0.65 : (speed - 2.4) / 4.2,
        0,
        1
      );
      const armMinBend = THREE.MathUtils.lerp(0.03, 0.22, armBendBlend);
      const swingFactor = isInCombat && speed < 4.6 ? 0.58 : 1.0;
      const armReachFwd = (0.14 + armBendBlend * 0.22) * swingFactor;
      const armReachBack = (-0.12 - armBendBlend * 0.20) * swingFactor;

      const rArmPhase = strideCos;
      const lArmPhase = -strideCos;
      const rFwdBlend = THREE.MathUtils.clamp(-rArmPhase, 0, 1);
      const lFwdBlend = THREE.MathUtils.clamp(-lArmPhase, 0, 1);

      const guardZBias = isInCombat && speed < 4.6 ? 0.14 : 0;
      const guardYBias = isInCombat && speed < 4.6 ? 0.08 : 0;

      const rZ = THREE.MathUtils.lerp(armReachBack, armReachFwd, 0.5 - rArmPhase * 0.5) + guardZBias;
      const rY = THREE.MathUtils.lerp(-0.26 + rFwdBlend * 0.04, -0.08 + rFwdBlend * 0.22, armBendBlend) + guardYBias;
      const rX = THREE.MathUtils.lerp(-0.285, -0.21 + rFwdBlend * 0.05, armBendBlend);
      _handTargetR.set(rX, rY, rZ);
      const rSmoothed = bio.rightHandSpring.update(safeDt, _handTargetR);
      applyEnemyArmIK(rig, true, rSmoothed, _elbowPoleR, rFwdBlend * 0.25 * armBendBlend, isInCombat ? -0.22 : -0.12 * armBendBlend, 0, 24, safeDt, armMinBend);

      const lZ = THREE.MathUtils.lerp(armReachBack, armReachFwd, 0.5 - lArmPhase * 0.5) + guardZBias * 0.85;
      const lY = THREE.MathUtils.lerp(-0.26 + lFwdBlend * 0.04, -0.08 + lFwdBlend * 0.22, armBendBlend) + guardYBias * 0.7;
      const lX = THREE.MathUtils.lerp(0.285, 0.21 - lFwdBlend * 0.05, armBendBlend);
      _handTargetL.set(lX, lY, lZ);
      const lSmoothed = bio.leftHandSpring.update(safeDt, _handTargetL);
      applyEnemyArmIK(rig, false, lSmoothed, _elbowPoleL, -lFwdBlend * 0.25 * armBendBlend, -0.08 * armBendBlend, 0, 24, safeDt, armMinBend);
    }
  } else if (isInCombat) {
    // COMBAT READY STANCE (When holding ring position stationary)
    const weightSway = Math.sin(animTime * 1.45) * 0.02;
    const springHipsY = bio.hipsYSpring.update(safeDt, 0.90 + breath * 0.012);
    rig.hips.position.y = springHipsY;
    rig.hips.position.x = bio.hipsXSpring.update(safeDt, weightSway * 0.6);
    rig.hips.rotation.x = damp(rig.hips.rotation.x, 0.02, 18);
    rig.hips.rotation.y = damp(rig.hips.rotation.y, 0.16 + weightSway * 0.4, 18);
    rig.hips.rotation.z = damp(rig.hips.rotation.z, weightSway * 0.4, 18);

    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, 0.10 + breath * 0.015);
    rig.spineLumbar.rotation.y = damp(rig.spineLumbar.rotation.y, 0, 18);
    rig.spineLumbar.rotation.z = damp(rig.spineLumbar.rotation.z, -weightSway * 0.3, 18);

    rig.spineThorax.rotation.x = damp(rig.spineThorax.rotation.x, 0.06, 18);
    rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, 0.16 - weightSway * 0.5);
    rig.spineThorax.rotation.z = bio.spineRollSpring.update(safeDt, 0);

    rig.neck.rotation.y = damp(rig.neck.rotation.y, (-0.16 + _lookAngles.yaw) * 0.4, 16);
    rig.head.rotation.x = bio.headPitchSpring.update(safeDt, -0.05 + _lookAngles.pitch * 0.65);
    rig.head.rotation.y = bio.headYawSpring.update(safeDt, -0.18 + _lookAngles.yaw * 0.6);
    rig.head.rotation.z = damp(rig.head.rotation.z, 0, 16);

    if (input.archetype === 'bruiser') {
      _handTargetR.set(-0.20, 0.14 + breath * 0.01, 0.28);
      _handTargetL.set(0.20, 0.16 - breath * 0.01, 0.30);
      applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.25, -0.1, 0, 18, safeDt, 0.35);
      applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.25, -0.1, 0, 18, safeDt, 0.35);
    } else if (input.archetype === 'merc') {
      _handTargetR.set(-0.18, 0.08 + breath * 0.01, 0.22);
      _handTargetL.set(0.10, 0.10 - breath * 0.01, 0.36);
      applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.22, -0.14, 0, 18, safeDt, 0.24);
      applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.22, -0.08, 0, 18, safeDt, 0.22);
    } else {
      _handTargetR.set(-0.22, -0.02 + breath * 0.012, 0.26);
      _handTargetL.set(0.24, 0.04 - breath * 0.008, 0.18);
      applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.22, -0.32, 0, 18, safeDt, 0.16);
      applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.20, 0.06, 0, 18, safeDt, 0.16);
    }

    _footTargetR.set(-0.15, -springHipsY + 0.08, 0.18);
    _footTargetL.set(0.16, -springHipsY + 0.08, -0.18);
    applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, 0, 18, safeDt);
    applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, 0.04, 18, safeDt);
  } else {
    // NATURAL RELAXED IDLE STANCE (Straight relaxed arms at sides, breathing, weight shift, grounded legs)
    const weightShift = Math.sin(bio.idleShiftPhase);
    const springHipsY = bio.hipsYSpring.update(safeDt, 0.935 + Math.max(0, breath) * 0.007);

    rig.hips.position.y = springHipsY;
    rig.hips.position.x = bio.hipsXSpring.update(safeDt, weightShift * 0.024);
    rig.hips.rotation.x = damp(rig.hips.rotation.x, 0.01, 12);
    rig.hips.rotation.y = damp(rig.hips.rotation.y, -weightShift * 0.04, 12);
    rig.hips.rotation.z = damp(rig.hips.rotation.z, weightShift * 0.03, 12);

    rig.spineLumbar.rotation.x = bio.spinePitchSpring.update(safeDt, 0.06 + breath * 0.02);
    rig.spineLumbar.rotation.y = damp(rig.spineLumbar.rotation.y, 0, 14);
    rig.spineLumbar.rotation.z = damp(rig.spineLumbar.rotation.z, -weightShift * 0.02, 12);

    rig.spineThorax.rotation.x = damp(rig.spineThorax.rotation.x, 0.03 + breath * 0.014, 12);
    rig.spineThorax.rotation.y = bio.spineYawSpring.update(safeDt, weightShift * 0.03);
    rig.spineThorax.rotation.z = bio.spineRollSpring.update(safeDt, -weightShift * 0.015);

    const idleScanYaw = Math.sin(animTime * 0.5 + bio.breathPhase) * 0.08;
    const lookYaw = input.alertState === 'SUSPICIOUS' ? _lookAngles.yaw : idleScanYaw;
    rig.neck.rotation.y = damp(rig.neck.rotation.y, lookYaw * 0.35, 10);
    rig.head.rotation.x = bio.headPitchSpring.update(safeDt, -breath * 0.022 + _lookAngles.pitch * 0.65);
    rig.head.rotation.y = bio.headYawSpring.update(safeDt, lookYaw * 0.65);
    rig.head.rotation.z = damp(rig.head.rotation.z, 0, 14);

    // Straight relaxed hanging arms matching main character idle
    const shoulderBreathY = breath * 0.010;
    _handTargetR.set(-0.295, -0.282 + shoulderBreathY, 0.015);
    applyEnemyArmIK(rig, true, _handTargetR, _elbowPoleR, 0.04, -0.04, 0, 14, safeDt, 0.015);

    _handTargetL.set(0.295, -0.282 + shoulderBreathY, 0.015);
    applyEnemyArmIK(rig, false, _handTargetL, _elbowPoleL, -0.04, -0.04, 0, 14, safeDt, 0.015);

    const rKneeRelax = Math.max(0, weightShift) * 0.03;
    const lKneeRelax = Math.max(0, -weightShift) * 0.03;
    _footTargetR.set(-0.135, -springHipsY + 0.08, 0.04 + rKneeRelax);
    _footTargetL.set(0.135, -springHipsY + 0.08, -0.02 + lKneeRelax);
    applyEnemyLegIK(rig, true, _footTargetR, _kneePoleR, 0, 16, safeDt);
    applyEnemyLegIK(rig, false, _footTargetL, _kneePoleL, 0, 16, safeDt);
  }
}
