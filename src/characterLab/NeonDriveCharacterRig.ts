/**
 * NeonDriveCharacterRig: Clean procedural articulated 3D character built from scratch
 * on a pure THREE.Group bone hierarchy (zero SkinnedMesh, zero AnimationMixer).
 *
 * Integrates proven biomechanics from:
 * - Neon-Drive: analytical zero-twist Two-Bone IK, Second-Order Spring elbow smoothing,
 *   and inverse handlebar grip-to-shoulder locking.
 * - Cyber-Cats: boxing guard/jab/cross/hook/elbow flexion-extension pulse waves + level-foot gait.
 * - Wizard-War: closed pocket fist grip for staff/blade with clamped wrist deflection.
 */
import * as THREE from 'three';
import { LabSecondOrderSpring, pulseWindow, solveNeonDriveTwoBoneIK } from './labIK';
import { ArmJointControlState, LabActionId, LabRigControlState } from './labTypes';

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export interface ArticulatedHand {
  handGroup: THREE.Group;
  fingerProxGroups: THREE.Group[];
  fingerDistGroups: THREE.Group[];
  thumbBaseGroup: THREE.Group;
  thumbTipGroup: THREE.Group;
}

export interface LabTelemetryReadout {
  rightElbowActualDeg: number;
  leftElbowActualDeg: number;
}

export class NeonDriveCharacterRig {
  public readonly root = new THREE.Group();
  public readonly pelvis = new THREE.Group();
  public readonly spineLower = new THREE.Group();
  public readonly spineThorax = new THREE.Group();
  public readonly neck = new THREE.Group();
  public readonly head = new THREE.Group();

  public readonly rightClavicle = new THREE.Group();
  public readonly rightUpperArm = new THREE.Group();
  public readonly rightForearm = new THREE.Group();
  public readonly rightHandRig: ArticulatedHand;

  public readonly leftClavicle = new THREE.Group();
  public readonly leftUpperArm = new THREE.Group();
  public readonly leftForearm = new THREE.Group();
  public readonly leftHandRig: ArticulatedHand;

  public readonly rightThigh = new THREE.Group();
  public readonly rightShin = new THREE.Group();
  public readonly rightFoot = new THREE.Group();

  public readonly leftThigh = new THREE.Group();
  public readonly leftShin = new THREE.Group();
  public readonly leftFoot = new THREE.Group();

  // Props
  public readonly katanaGroup = new THREE.Group();
  public readonly staffGroup = new THREE.Group();
  public readonly handlebarMount = new THREE.Group();
  private readonly handlebarSteerGroup = new THREE.Group();
  private readonly rightGripAnchor = new THREE.Object3D();
  private readonly leftGripAnchor = new THREE.Object3D();
  private readonly rightBrakeLever = new THREE.Group();
  private readonly leftClutchLever = new THREE.Group();

  public readonly ikTargetMarker: THREE.Mesh;
  private readonly axisHelpers: THREE.Object3D[] = [];
  private readonly jointRings: THREE.Mesh[] = [];

  private readonly upperArmLen = 0.28;
  private readonly forearmLen = 0.26;
  private readonly thighLen = 0.40;
  private readonly shinLen = 0.40;

  private elapsed = 0;
  private gaitPhase = 0;
  private actionElapsed = 0;
  private lastTriggerSeq = -1;
  private lastActionId: LabActionId = 'none';

  // Second-order springs for organic elbow flex/extend testing
  private readonly elbowTestSpringR = new LabSecondOrderSpring(3.2, 0.72, 0.25, 38);
  private readonly elbowTestSpringL = new LabSecondOrderSpring(3.2, 0.72, 0.25, 32);

  // Live smoothed state (Zero-GC update)
  private readonly curRight: ArmJointControlState;
  private readonly curLeft: ArmJointControlState;
  private readonly effRight: ArmJointControlState;
  private readonly effLeft: ArmJointControlState;
  private curSpineTwistDeg = 0;
  private curSpineLeanDeg = 0;

  // Scratch math objects (Zero-GC)
  private readonly _qAbduct = new THREE.Quaternion();
  private readonly _qForward = new THREE.Quaternion();
  private readonly _qTwist = new THREE.Quaternion();
  private readonly _qWrist = new THREE.Quaternion();
  private readonly _qWorldHand = new THREE.Quaternion();
  private readonly _qParentWorld = new THREE.Quaternion();
  private readonly _eulerWrist = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly _axisX = new THREE.Vector3(1, 0, 0);
  private readonly _axisY = new THREE.Vector3(0, 1, 0);
  private readonly _axisZ = new THREE.Vector3(0, 0, 1);

  private readonly _ikShoulderRoot = new THREE.Vector3(0, 0, 0);
  private readonly _ikTargetPos = new THREE.Vector3();
  private readonly _ikPoleDir = new THREE.Vector3();
  private readonly _ikOutUpper = new THREE.Quaternion();
  private readonly _ikOutLower = new THREE.Quaternion();
  private readonly _worldGripPos = new THREE.Vector3();
  private readonly _gripQuat = new THREE.Quaternion();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly matSuitDark: THREE.MeshStandardMaterial;
  private readonly matArmorSlate: THREE.MeshStandardMaterial;
  private readonly matJointTitanium: THREE.MeshStandardMaterial;
  private readonly matAccentCyan: THREE.MeshStandardMaterial;
  private readonly matAccentAmber: THREE.MeshStandardMaterial;
  private readonly matGloveGrip: THREE.MeshStandardMaterial;
  private readonly matSteelBlade: THREE.MeshStandardMaterial;
  private readonly matStaffWood: THREE.MeshStandardMaterial;
  private readonly matMotoRubber: THREE.MeshStandardMaterial;

  constructor(initialState: LabRigControlState) {
    this.curRight = { ...initialState.rightArm };
    this.curLeft = { ...initialState.leftArm };
    this.effRight = { ...initialState.rightArm };
    this.effLeft = { ...initialState.leftArm };
    this.curSpineTwistDeg = initialState.spineTwistDeg;
    this.curSpineLeanDeg = initialState.spineLeanDeg;
    this.lastTriggerSeq = initialState.actionTriggerSeq;
    this.lastActionId = initialState.actionId;

    this.matSuitDark = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x161c28, roughness: 0.62, metalness: 0.16 })
    );
    this.matArmorSlate = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x263144, roughness: 0.36, metalness: 0.58 })
    );
    this.matJointTitanium = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x4b5b73, roughness: 0.28, metalness: 0.82 })
    );
    this.matAccentCyan = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x22d3ee,
        emissive: 0x0891b2,
        emissiveIntensity: 1.35,
        roughness: 0.25,
        metalness: 0.4,
      })
    );
    this.matAccentAmber = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.45,
        roughness: 0.3,
        metalness: 0.72,
      })
    );
    this.matGloveGrip = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x10141c, roughness: 0.78, metalness: 0.08 })
    );
    this.matSteelBlade = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xdbe6f2, roughness: 0.16, metalness: 0.94 })
    );
    this.matStaffWood = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3b2619, roughness: 0.58, metalness: 0.18 })
    );
    this.matMotoRubber = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1b1f27, roughness: 0.9, metalness: 0.05 })
    );

    this.pelvis.position.set(0, 0.86, 0);
    this.root.add(this.pelvis);

    this.buildPelvisMesh();
    this.buildTorsoAndHead();

    this.rightClavicle.position.set(-0.052, 0.215, 0);
    this.spineThorax.add(this.rightClavicle);
    this.rightHandRig = this.buildArmChain(-1, this.rightClavicle, this.rightUpperArm, this.rightForearm);

    this.leftClavicle.position.set(0.052, 0.215, 0);
    this.spineThorax.add(this.leftClavicle);
    this.leftHandRig = this.buildArmChain(1, this.leftClavicle, this.leftUpperArm, this.leftForearm);

    // Attach Katana & Wizard Staff inside rightHand
    this.buildKatanaMesh();
    this.rightHandRig.handGroup.add(this.katanaGroup);

    this.buildStaffMesh();
    this.rightHandRig.handGroup.add(this.staffGroup);

    // Attach Neon-Drive Moto Handlebar rig on character root (front cockpit stand)
    this.buildHandlebarRig();
    this.root.add(this.handlebarMount);

    // Legs
    this.rightThigh.position.set(-0.098, -0.02, 0);
    this.pelvis.add(this.rightThigh);
    this.buildLegChain(this.rightThigh, this.rightShin, this.rightFoot);

    this.leftThigh.position.set(0.098, -0.02, 0);
    this.pelvis.add(this.leftThigh);
    this.buildLegChain(this.leftThigh, this.leftShin, this.leftFoot);

    // IK target marker
    const markerGeo = this.trackGeo(new THREE.OctahedronGeometry(0.032, 0));
    const markerMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        emissive: 0xd97706,
        emissiveIntensity: 1.5,
        roughness: 0.2,
        metalness: 0.5,
      })
    );
    this.ikTargetMarker = new THREE.Mesh(markerGeo, markerMat);
    this.ikTargetMarker.visible = false;
    this.rightClavicle.add(this.ikTargetMarker);

    this.applyRigStateImmediate(initialState);
    this.update(0.016, initialState);
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geometries.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.materials.push(m);
    return m;
  }

  private addAxisGizmo(parent: THREE.Object3D, size: number, ringRadius = 0) {
    const ax = new THREE.AxesHelper(size);
    ax.visible = false;
    parent.add(ax);
    this.axisHelpers.push(ax);

    if (ringRadius > 0) {
      const ringGeo = this.trackGeo(new THREE.TorusGeometry(ringRadius, 0.0045, 8, 28));
      const ringMat = this.trackMat(
        new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.85 })
      );
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.y = Math.PI * 0.5;
      ring.visible = false;
      parent.add(ring);
      this.jointRings.push(ring);
    }
  }

  private buildPelvisMesh() {
    const hipCore = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.132, 0.118, 0.14, 14)),
      this.matSuitDark
    );
    hipCore.castShadow = true;
    hipCore.receiveShadow = true;
    this.pelvis.add(hipCore);

    const belt = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.28, 0.05, 0.19)),
      this.matArmorSlate
    );
    belt.position.set(0, 0.045, 0);
    belt.castShadow = true;
    this.pelvis.add(belt);

    const buckle = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.072, 0.044, 0.024)),
      this.matJointTitanium
    );
    buckle.position.set(0, 0.045, 0.098);
    this.pelvis.add(buckle);

    const buckleCore = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.026, 0.016, 0.028)),
      this.matAccentCyan
    );
    buckleCore.position.set(0, 0.045, 0.099);
    this.pelvis.add(buckleCore);

    for (const s of [-1, 1]) {
      const pouch = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.042, 0.075, 0.11)),
        this.matArmorSlate
      );
      pouch.position.set(s * 0.148, 0.01, 0);
      pouch.castShadow = true;
      this.pelvis.add(pouch);
    }
    this.addAxisGizmo(this.pelvis, 0.18);
  }

  private buildTorsoAndHead() {
    this.spineLower.position.set(0, 0.09, 0);
    this.pelvis.add(this.spineLower);

    const abdomen = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.125, 0.112, 0.17, 14)),
      this.matSuitDark
    );
    abdomen.position.set(0, 0.08, 0);
    abdomen.castShadow = true;
    this.spineLower.add(abdomen);

    for (let i = 0; i < 2; i++) {
      const rib = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.16, 0.036, 0.155)),
        this.matArmorSlate
      );
      rib.position.set(0, 0.045 + i * 0.055, 0.01);
      rib.castShadow = true;
      this.spineLower.add(rib);
    }

    this.spineThorax.position.set(0, 0.16, 0);
    this.spineLower.add(this.spineThorax);

    const chestBlock = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.168, 0.128, 0.25, 14)),
      this.matSuitDark
    );
    chestBlock.scale.set(1.06, 1, 0.72);
    chestBlock.position.set(0, 0.125, 0);
    chestBlock.castShadow = true;
    this.spineThorax.add(chestBlock);

    for (const s of [-1, 1]) {
      const pec = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.128, 0.135, 0.068)),
        this.matArmorSlate
      );
      pec.position.set(s * 0.072, 0.15, 0.082);
      pec.rotation.y = s * -0.18;
      pec.rotation.x = -0.08;
      pec.castShadow = true;
      this.spineThorax.add(pec);
    }

    const sternumLine = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.018, 0.14, 0.02)),
      this.matAccentCyan
    );
    sternumLine.position.set(0, 0.15, 0.115);
    this.spineThorax.add(sternumLine);

    const dorsalSpine = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.052, 0.21, 0.04)),
      this.matJointTitanium
    );
    dorsalSpine.position.set(0, 0.13, -0.105);
    this.spineThorax.add(dorsalSpine);

    const collar = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.088, 0.022, 10, 20)),
      this.matArmorSlate
    );
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0, 0.245, 0.005);
    this.spineThorax.add(collar);

    this.neck.position.set(0, 0.26, 0);
    this.spineThorax.add(this.neck);

    const neckCyl = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.046, 0.054, 0.085, 12)),
      this.matSuitDark
    );
    neckCyl.position.set(0, 0.035, 0);
    this.neck.add(neckCyl);

    this.head.position.set(0, 0.08, 0);
    this.neck.add(this.head);

    const cranium = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.108, 18, 16)),
      this.matSuitDark
    );
    cranium.scale.set(0.92, 1.08, 1.02);
    cranium.position.set(0, 0.095, 0);
    cranium.castShadow = true;
    this.head.add(cranium);

    const jawMask = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.13, 0.08, 0.115)),
      this.matArmorSlate
    );
    jawMask.position.set(0, 0.05, 0.052);
    jawMask.castShadow = true;
    this.head.add(jawMask);

    const browBand = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.106, 0.106, 0.036, 18)),
      this.matJointTitanium
    );
    browBand.position.set(0, 0.135, 0.008);
    this.head.add(browBand);

    const visor = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.145, 0.026, 0.052)),
      this.matAccentCyan
    );
    visor.position.set(0, 0.108, 0.088);
    this.head.add(visor);

    this.addAxisGizmo(this.spineThorax, 0.16);
  }

  private buildArmChain(
    sideSign: -1 | 1,
    clavicle: THREE.Group,
    upperArm: THREE.Group,
    forearm: THREE.Group
  ): ArticulatedHand {
    const clavLen = 0.125;
    const clavBar = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.026, 0.032, clavLen, 10)),
      this.matArmorSlate
    );
    clavBar.rotation.z = sideSign * (Math.PI * 0.5);
    clavBar.position.set(sideSign * clavLen * 0.5, 0, 0);
    clavBar.castShadow = true;
    clavicle.add(clavBar);

    upperArm.position.set(sideSign * clavLen, -0.01, 0);
    clavicle.add(upperArm);

    const shoulderJoint = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.056, 14, 12)),
      this.matJointTitanium
    );
    shoulderJoint.castShadow = true;
    upperArm.add(shoulderJoint);

    const deltoidCap = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.084, 0.095, 0.106)),
      this.matArmorSlate
    );
    deltoidCap.position.set(sideSign * 0.022, -0.02, 0);
    deltoidCap.rotation.z = sideSign * -0.18;
    deltoidCap.castShadow = true;
    upperArm.add(deltoidCap);

    const bicep = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.048, 0.039, this.upperArmLen - 0.04, 12)),
      this.matSuitDark
    );
    bicep.position.set(0, -this.upperArmLen * 0.5, 0);
    bicep.castShadow = true;
    upperArm.add(bicep);

    const bicepPlate = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.068, 0.13, 0.072)),
      this.matArmorSlate
    );
    bicepPlate.position.set(sideSign * 0.012, -this.upperArmLen * 0.48, 0);
    bicepPlate.castShadow = true;
    upperArm.add(bicepPlate);

    this.addAxisGizmo(upperArm, 0.13);

    forearm.position.set(0, -this.upperArmLen, 0);
    upperArm.add(forearm);

    const elbowDrum = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.038, 0.038, 0.074, 14)),
      this.matJointTitanium
    );
    elbowDrum.rotation.z = Math.PI * 0.5;
    elbowDrum.castShadow = true;
    forearm.add(elbowDrum);

    const elbowCap = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.054, 0.056, 0.034)),
      this.matArmorSlate
    );
    elbowCap.position.set(0, -0.012, -0.036);
    forearm.add(elbowCap);

    const forearmTube = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.040, 0.030, this.forearmLen - 0.03, 12)),
      this.matSuitDark
    );
    forearmTube.position.set(0, -this.forearmLen * 0.5, 0);
    forearmTube.castShadow = true;
    forearm.add(forearmTube);

    const bracer = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.052, 0.165, 0.068)),
      this.matArmorSlate
    );
    bracer.position.set(sideSign * 0.016, -this.forearmLen * 0.52, 0);
    bracer.castShadow = true;
    forearm.add(bracer);

    const bracerLed = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.012, 0.115, 0.012)),
      this.matAccentCyan
    );
    bracerLed.position.set(sideSign * 0.042, -this.forearmLen * 0.52, 0.014);
    forearm.add(bracerLed);

    this.addAxisGizmo(forearm, 0.13, 0.056);

    const handGroup = new THREE.Group();
    handGroup.position.set(0, -this.forearmLen, 0);
    forearm.add(handGroup);

    const wristBall = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.027, 10, 10)),
      this.matJointTitanium
    );
    handGroup.add(wristBall);

    const palm = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.026, 0.074, 0.074)),
      this.matGloveGrip
    );
    palm.position.set(0, -0.040, 0);
    palm.castShadow = true;
    handGroup.add(palm);

    const knucklePlate = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.014, 0.024, 0.076)),
      this.matArmorSlate
    );
    knucklePlate.position.set(sideSign * 0.014, -0.068, 0);
    handGroup.add(knucklePlate);

    const fingerZOffsets = [0.027, 0.009, -0.009, -0.027];
    const fingerLengths = [0.036, 0.040, 0.037, 0.031];
    const fingerProxGroups: THREE.Group[] = [];
    const fingerDistGroups: THREE.Group[] = [];

    for (let i = 0; i < 4; i++) {
      const len1 = fingerLengths[i];
      const len2 = len1 * 0.85;
      const proxGroup = new THREE.Group();
      proxGroup.position.set(0, -0.076, fingerZOffsets[i]);
      handGroup.add(proxGroup);

      const proxMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.016, len1, 0.014)),
        this.matGloveGrip
      );
      proxMesh.position.set(0, -len1 * 0.5, 0);
      proxMesh.castShadow = true;
      proxGroup.add(proxMesh);

      const distGroup = new THREE.Group();
      distGroup.position.set(0, -len1, 0);
      proxGroup.add(distGroup);

      const distMesh = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.014, len2, 0.013)),
        this.matGloveGrip
      );
      distMesh.position.set(0, -len2 * 0.5, 0);
      distMesh.castShadow = true;
      distGroup.add(distMesh);

      fingerProxGroups.push(proxGroup);
      fingerDistGroups.push(distGroup);
    }

    const thumbBaseGroup = new THREE.Group();
    thumbBaseGroup.position.set(sideSign * -0.010, -0.028, 0.036);
    handGroup.add(thumbBaseGroup);

    const thumbProx = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.017, 0.032, 0.017)),
      this.matGloveGrip
    );
    thumbProx.position.set(0, -0.016, 0);
    thumbBaseGroup.add(thumbProx);

    const thumbTipGroup = new THREE.Group();
    thumbTipGroup.position.set(0, -0.032, 0);
    thumbBaseGroup.add(thumbTipGroup);

    const thumbDist = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.015, 0.026, 0.015)),
      this.matGloveGrip
    );
    thumbDist.position.set(0, -0.013, 0);
    thumbTipGroup.add(thumbDist);

    this.addAxisGizmo(handGroup, 0.09);

    return {
      handGroup,
      fingerProxGroups,
      fingerDistGroups,
      thumbBaseGroup,
      thumbTipGroup,
    };
  }

  private buildKatanaMesh() {
    this.katanaGroup.position.set(-0.023, -0.058, 0.002);
    this.katanaGroup.rotation.set(0.24, 0, 0);

    const tsuka = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.014, 0.015, 0.24, 10)),
      this.matSuitDark
    );
    tsuka.rotation.x = Math.PI * 0.5;
    tsuka.position.set(0, 0, -0.055);
    tsuka.castShadow = true;
    this.katanaGroup.add(tsuka);

    const kashira = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.016, 0.015, 0.018, 10)),
      this.matAccentAmber
    );
    kashira.rotation.x = Math.PI * 0.5;
    kashira.position.set(0, 0, -0.178);
    this.katanaGroup.add(kashira);

    const tsuba = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.010, 16)),
      this.matAccentAmber
    );
    tsuba.rotation.x = Math.PI * 0.5;
    tsuba.position.set(0, 0, 0.068);
    tsuba.castShadow = true;
    this.katanaGroup.add(tsuba);

    const habaki = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.012, 0.026, 0.024)),
      this.matAccentAmber
    );
    habaki.position.set(0, 0, 0.084);
    this.katanaGroup.add(habaki);

    const bladeBase = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.005, 0.025, 0.42)),
      this.matSteelBlade
    );
    bladeBase.position.set(0, -0.002, 0.305);
    bladeBase.castShadow = true;
    this.katanaGroup.add(bladeBase);

    const bladeUpper = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.0045, 0.022, 0.36)),
      this.matSteelBlade
    );
    bladeUpper.position.set(0, 0.006, 0.69);
    bladeUpper.rotation.x = -0.035;
    bladeUpper.castShadow = true;
    this.katanaGroup.add(bladeUpper);

    const bladeEdgeLine = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.0055, 0.004, 0.76)),
      this.matAccentCyan
    );
    bladeEdgeLine.position.set(0, -0.011, 0.475);
    this.katanaGroup.add(bladeEdgeLine);
  }

  /** Wizard-War Legendary style staff mounted cleanly inside right fist pocket */
  private buildStaffMesh() {
    this.staffGroup.position.set(-0.024, -0.058, 0.002);
    this.staffGroup.rotation.set(0.08, 0, 0);

    const shaft = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.015, 0.016, 1.66, 12)),
      this.matStaffWood
    );
    shaft.rotation.x = Math.PI * 0.5;
    shaft.position.set(0, 0, 0.14);
    shaft.castShadow = true;
    this.staffGroup.add(shaft);

    // Grip collars framing the fist so fingers nest flush between them
    for (const zOff of [-0.055, 0.058]) {
      const collar = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.021, 0.021, 0.016, 12)),
        this.matAccentAmber
      );
      collar.rotation.x = Math.PI * 0.5;
      collar.position.set(0, 0, zOff);
      this.staffGroup.add(collar);
    }

    // Bottom ferrule spike
    const ferrule = new THREE.Mesh(
      this.trackGeo(new THREE.ConeGeometry(0.018, 0.08, 10)),
      this.matJointTitanium
    );
    ferrule.rotation.x = -Math.PI * 0.5;
    ferrule.position.set(0, 0, -0.71);
    this.staffGroup.add(ferrule);

    // Arcane crown & glowing cyan core at top (+Z)
    const headCollar = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.028, 0.020, 0.055, 12)),
      this.matAccentAmber
    );
    headCollar.rotation.x = Math.PI * 0.5;
    headCollar.position.set(0, 0, 0.98);
    this.staffGroup.add(headCollar);

    const crystal = new THREE.Mesh(
      this.trackGeo(new THREE.OctahedronGeometry(0.048, 0)),
      this.matAccentCyan
    );
    crystal.scale.set(0.85, 0.85, 1.45);
    crystal.position.set(0, 0, 1.07);
    this.staffGroup.add(crystal);

    const haloRing = new THREE.Mesh(
      this.trackGeo(new THREE.TorusGeometry(0.068, 0.007, 8, 22)),
      this.matAccentAmber
    );
    haloRing.position.set(0, 0, 1.07);
    this.staffGroup.add(haloRing);
  }

  /** Neon-Drive Night Moto Race clip-on handlebar rig for inverse grip-to-shoulder IK */
  private buildHandlebarRig() {
    this.handlebarMount.position.set(0, 0, 0);

    // Subtle studio steering column support stand
    const standPost = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.032, 0.046, 0.98, 12)),
      this.matArmorSlate
    );
    standPost.position.set(0, 0.49, 0.46);
    standPost.rotation.x = -0.18;
    standPost.castShadow = true;
    this.handlebarMount.add(standPost);

    const basePlate = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.16, 0.18, 0.035, 18)),
      this.matJointTitanium
    );
    basePlate.position.set(0, 0.018, 0.55);
    basePlate.receiveShadow = true;
    this.handlebarMount.add(basePlate);

    // Steering triple-clamp head
    this.handlebarSteerGroup.position.set(0, 1.03, 0.37);
    this.handlebarMount.add(this.handlebarSteerGroup);

    const tripleClamp = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.21, 0.034, 0.075)),
      this.matJointTitanium
    );
    tripleClamp.castShadow = true;
    this.handlebarSteerGroup.add(tripleClamp);

    // Neon digital moto dash bar
    const dashHousing = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.16, 0.062, 0.04)),
      this.matSuitDark
    );
    dashHousing.position.set(0, 0.045, 0.045);
    dashHousing.rotation.x = -0.45;
    this.handlebarSteerGroup.add(dashHousing);

    const dashScreen = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.135, 0.042, 0.01)),
      this.matAccentCyan
    );
    dashScreen.position.set(0, 0.048, 0.025);
    dashScreen.rotation.x = -0.45;
    this.handlebarSteerGroup.add(dashScreen);

    // Twin clip-on bars + rubber grips + levers + wrist IK anchors!
    for (const s of [-1, 1] as const) {
      const clipGroup = new THREE.Group();
      clipGroup.position.set(s * 0.105, -0.004, 0);
      clipGroup.rotation.set(0, s * -0.16, s * -0.10);
      this.handlebarSteerGroup.add(clipGroup);

      const barShaft = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.19, 10)),
        this.matJointTitanium
      );
      barShaft.rotation.z = Math.PI * 0.5;
      barShaft.position.set(s * 0.095, 0, 0);
      clipGroup.add(barShaft);

      const grip = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.125, 12)),
        this.matMotoRubber
      );
      grip.rotation.z = Math.PI * 0.5;
      grip.position.set(s * 0.125, 0, 0);
      grip.castShadow = true;
      clipGroup.add(grip);

      const barEnd = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.019, 0.019, 0.016, 10)),
        this.matAccentAmber
      );
      barEnd.rotation.z = Math.PI * 0.5;
      barEnd.position.set(s * 0.192, 0, 0);
      clipGroup.add(barEnd);

      // Brake / clutch lever ahead of grip
      const leverPivot = s < 0 ? this.rightBrakeLever : this.leftClutchLever;
      leverPivot.position.set(s * 0.068, -0.002, 0.024);
      clipGroup.add(leverPivot);

      const leverBar = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(0.11, 0.012, 0.010)),
        this.matJointTitanium
      );
      leverBar.position.set(s * 0.055, 0, 0.014);
      leverBar.rotation.y = s * -0.16;
      leverPivot.add(leverBar);

      // Exact wrist socket anchor behind & slightly above grip cylinder
      const wristAnchor = s < 0 ? this.rightGripAnchor : this.leftGripAnchor;
      wristAnchor.position.set(s * 0.125, 0.028, -0.048);
      clipGroup.add(wristAnchor);
    }
  }

  private buildLegChain(thigh: THREE.Group, shin: THREE.Group, foot: THREE.Group) {
    const hipBall = new THREE.Mesh(
      this.trackGeo(new THREE.SphereGeometry(0.056, 12, 10)),
      this.matJointTitanium
    );
    thigh.add(hipBall);

    const thighMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.068, 0.050, this.thighLen - 0.03, 12)),
      this.matSuitDark
    );
    thighMesh.position.set(0, -this.thighLen * 0.5, 0);
    thighMesh.castShadow = true;
    thigh.add(thighMesh);

    const thighGuard = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.082, 0.21, 0.095)),
      this.matArmorSlate
    );
    thighGuard.position.set(0, -this.thighLen * 0.46, 0.012);
    thighGuard.castShadow = true;
    thigh.add(thighGuard);

    shin.position.set(0, -this.thighLen, 0);
    thigh.add(shin);

    const kneePad = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.072, 0.082, 0.056)),
      this.matJointTitanium
    );
    kneePad.position.set(0, 0.005, 0.038);
    kneePad.castShadow = true;
    shin.add(kneePad);

    const shinMesh = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.052, 0.036, this.shinLen - 0.03, 12)),
      this.matSuitDark
    );
    shinMesh.position.set(0, -this.shinLen * 0.5, 0);
    shinMesh.castShadow = true;
    shin.add(shinMesh);

    const greave = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.068, 0.24, 0.075)),
      this.matArmorSlate
    );
    greave.position.set(0, -this.shinLen * 0.54, 0.016);
    greave.castShadow = true;
    shin.add(greave);

    foot.position.set(0, -this.shinLen, 0);
    shin.add(foot);

    const boot = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.082, 0.062, 0.195)),
      this.matGloveGrip
    );
    boot.position.set(0, -0.028, 0.042);
    boot.castShadow = true;
    foot.add(boot);

    const toeCap = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(0.076, 0.044, 0.062)),
      this.matArmorSlate
    );
    toeCap.position.set(0, -0.036, 0.125);
    foot.add(toeCap);
  }

  public setAxesVisible(visible: boolean) {
    for (const ax of this.axisHelpers) ax.visible = visible;
    for (const ring of this.jointRings) ring.visible = visible;
  }

  public applyRigStateImmediate(state: LabRigControlState) {
    Object.assign(this.curRight, state.rightArm);
    Object.assign(this.curLeft, state.leftArm);
    this.curSpineTwistDeg = state.spineTwistDeg;
    this.curSpineLeanDeg = state.spineLeanDeg;
  }

  private dampArm(cur: ArmJointControlState, target: ArmJointControlState, dt: number) {
    const lambda = 16;
    cur.shoulderForwardDeg = THREE.MathUtils.damp(cur.shoulderForwardDeg, target.shoulderForwardDeg, lambda, dt);
    cur.shoulderAbductDeg = THREE.MathUtils.damp(cur.shoulderAbductDeg, target.shoulderAbductDeg, lambda, dt);
    cur.shoulderTwistDeg = THREE.MathUtils.damp(cur.shoulderTwistDeg, target.shoulderTwistDeg, lambda, dt);
    cur.elbowBendDeg = THREE.MathUtils.damp(cur.elbowBendDeg, target.elbowBendDeg, lambda, dt);
    cur.wristRollDeg = THREE.MathUtils.damp(cur.wristRollDeg, target.wristRollDeg, lambda, dt);
    cur.wristPitchDeg = THREE.MathUtils.damp(cur.wristPitchDeg, target.wristPitchDeg, lambda, dt);
    cur.wristYawDeg = THREE.MathUtils.damp(cur.wristYawDeg, target.wristYawDeg, lambda, dt);
    cur.gripCurl = THREE.MathUtils.damp(cur.gripCurl, target.gripCurl, 18, dt);
  }

  private copyArm(dst: ArmJointControlState, src: ArmJointControlState) {
    dst.shoulderForwardDeg = src.shoulderForwardDeg;
    dst.shoulderAbductDeg = src.shoulderAbductDeg;
    dst.shoulderTwistDeg = src.shoulderTwistDeg;
    dst.elbowBendDeg = src.elbowBendDeg;
    dst.wristRollDeg = src.wristRollDeg;
    dst.wristPitchDeg = src.wristPitchDeg;
    dst.wristYawDeg = src.wristYawDeg;
    dst.gripCurl = src.gripCurl;
  }

  private applyHandGrip(
    handRig: ArticulatedHand,
    sideSign: -1 | 1,
    gripCurl: number,
    leverReachPull = 0,
    isHandlebar = false
  ) {
    const palmInwardSign = -sideSign;
    const proxAngle = THREE.MathUtils.lerp(0.14, 1.42, gripCurl);
    const distAngle = THREE.MathUtils.lerp(0.22, 1.50, gripCurl);

    for (let i = 0; i < 4; i++) {
      if (isHandlebar && i < 2) {
        // Neon-Drive index & middle fingers reach onto brake/clutch lever
        const leverCurl = THREE.MathUtils.lerp(0.55, 1.15, leverReachPull);
        handRig.fingerProxGroups[i].rotation.set(0, 0, palmInwardSign * leverCurl);
        handRig.fingerDistGroups[i].rotation.set(0, 0, palmInwardSign * (leverCurl * 0.85));
      } else {
        const stagger = 1 + i * 0.04;
        handRig.fingerProxGroups[i].rotation.set(0, 0, palmInwardSign * proxAngle * stagger);
        handRig.fingerDistGroups[i].rotation.set(0, 0, palmInwardSign * distAngle * stagger);
      }
    }

    handRig.thumbBaseGroup.rotation.set(
      THREE.MathUtils.lerp(-0.18, -0.62, gripCurl),
      0,
      palmInwardSign * THREE.MathUtils.lerp(0.22, 0.88, gripCurl)
    );
    handRig.thumbTipGroup.rotation.set(
      THREE.MathUtils.lerp(-0.10, -0.48, gripCurl),
      0,
      palmInwardSign * THREE.MathUtils.lerp(0.15, 0.76, gripCurl)
    );
  }

  private applyArmDirect(
    sideSign: -1 | 1,
    clavicle: THREE.Group,
    upperArm: THREE.Group,
    forearm: THREE.Group,
    handRig: ArticulatedHand,
    arm: ArmJointControlState
  ) {
    const forwardRad = arm.shoulderForwardDeg * DEG2RAD;
    const abductRad = THREE.MathUtils.clamp(arm.shoulderAbductDeg, -25, 150) * DEG2RAD;
    const twistRad = arm.shoulderTwistDeg * DEG2RAD;
    const elbowRad = THREE.MathUtils.clamp(arm.elbowBendDeg, 4, 140) * DEG2RAD;

    const elevFactor = Math.max(0, forwardRad - 0.5) * 0.16 + Math.max(0, abductRad - 0.35) * 0.22;
    clavicle.rotation.set(
      0,
      sideSign * Math.max(0, forwardRad) * 0.08,
      sideSign * Math.min(0.32, elevFactor)
    );

    this._qAbduct.setFromAxisAngle(this._axisZ, sideSign * abductRad);
    this._qForward.setFromAxisAngle(this._axisX, -forwardRad);
    this._qTwist.setFromAxisAngle(this._axisY, sideSign * twistRad);
    upperArm.quaternion.copy(this._qAbduct).multiply(this._qForward).multiply(this._qTwist);

    // Pure 1-axis elbow hinge around +X
    forearm.quaternion.setFromAxisAngle(this._axisX, -elbowRad);

    this._eulerWrist.set(
      arm.wristPitchDeg * DEG2RAD,
      sideSign * arm.wristRollDeg * DEG2RAD,
      sideSign * arm.wristYawDeg * DEG2RAD,
      'YXZ'
    );
    this._qWrist.setFromEuler(this._eulerWrist);
    handRig.handGroup.quaternion.copy(this._qWrist);

    this.applyHandGrip(handRig, sideSign, arm.gripCurl);
  }

  /**
   * Advances gait, props, Cyber-Cats/Wizard-War/Neon-Drive action envelopes,
   * and inverse handlebar Two-Bone IK.
   */
  public update(dt: number, state: LabRigControlState): LabTelemetryReadout {
    const safeDt = Math.min(dt, 0.05);
    this.elapsed += safeDt;

    if (state.actionId !== this.lastActionId || state.actionTriggerSeq !== this.lastTriggerSeq) {
      this.lastActionId = state.actionId;
      this.lastTriggerSeq = state.actionTriggerSeq;
      this.actionElapsed = 0;
    } else if (state.actionId !== 'none') {
      this.actionElapsed += safeDt;
    }

    // Visibility of props
    this.katanaGroup.visible = state.propType === 'katana';
    this.staffGroup.visible = state.propType === 'staff';
    this.handlebarMount.visible = state.propType === 'handlebar';
    this.setAxesVisible(state.showBoneAxes);

    // Base smoothed controls
    this.dampArm(this.curRight, state.rightArm, safeDt);
    this.dampArm(this.curLeft, state.leftArm, safeDt);
    this.curSpineTwistDeg = THREE.MathUtils.damp(this.curSpineTwistDeg, state.spineTwistDeg, 14, safeDt);
    this.curSpineLeanDeg = THREE.MathUtils.damp(this.curSpineLeanDeg, state.spineLeanDeg, 14, safeDt);

    this.copyArm(this.effRight, this.curRight);
    this.copyArm(this.effLeft, this.curLeft);

    // Force tight fist automatically when holding a weapon/prop (Wizard-War / Neon-Drive tight pocket)
    if (state.propType === 'katana' || state.propType === 'staff') {
      this.effRight.gripCurl = Math.max(this.effRight.gripCurl, 0.96);
    }

    const breath = state.poseId === 'a_pose' ? 0 : Math.sin(this.elapsed * 2.1);

    // =========================================================================
    // LAYER 1: ORTHOGONAL GAIT (STAND / WALK / RUN) — Pelvis, Legs, Spine, Swing
    // =========================================================================
    let spineTwistExtra = 0;
    let spineLeanExtra = 0;
    const isHandlebar = state.propType === 'handlebar';

    if (isHandlebar) {
      // Athletic Neon-Drive moto rider crouch gripping clip-on handlebars
      const steerCycle = Math.sin(this.elapsed * 1.45);
      const throttleCycle = Math.max(0, Math.sin(this.elapsed * 2.2));
      this.handlebarSteerGroup.rotation.set(0, steerCycle * 0.14, 0);
      this.rightBrakeLever.rotation.x = -throttleCycle * 0.25;
      this.leftClutchLever.rotation.x = 0;

      this.pelvis.position.set(0, 0.80, -0.02);
      this.pelvis.rotation.set(0.08, steerCycle * 0.04, steerCycle * -0.04);
      spineLeanExtra = 20;
      spineTwistExtra = steerCycle * 4;

      // Planted slightly crouched rider knees
      this.rightThigh.rotation.set(-0.32, 0.08, -0.10);
      this.rightShin.rotation.set(0.46, 0, 0);
      this.rightFoot.rotation.set(-0.14, 0, 0);
      this.leftThigh.rotation.set(-0.32, -0.08, 0.10);
      this.leftShin.rotation.set(0.46, 0, 0);
      this.leftFoot.rotation.set(-0.14, 0, 0);
    } else if (state.gaitMode === 'walk') {
      this.gaitPhase += safeDt * 4.6 * state.gaitSpeed;
      const s = Math.sin(this.gaitPhase);
      const c = Math.cos(this.gaitPhase);
      const bob = Math.abs(c) * 0.028;

      this.pelvis.position.set(0, 0.852 + bob, 0);
      this.pelvis.rotation.set(0.04, s * 0.12, c * 0.03);
      spineLeanExtra = 4;
      spineTwistExtra = -s * 9;

      // Cyber-Cats / BiomechanicsIK leg stride + level foot compensation
      const rHip = s * 0.46;
      const rKnee = Math.max(0.08, -s * 0.48 + 0.30 + Math.max(0, c) * 0.36);
      this.rightThigh.rotation.set(-rHip, 0, -0.02);
      this.rightShin.rotation.set(rKnee, 0, 0);
      this.rightFoot.rotation.set((rHip - rKnee) * 0.65, 0, 0);

      const lHip = -s * 0.46;
      const lKnee = Math.max(0.08, s * 0.48 + 0.30 + Math.max(0, -c) * 0.36);
      this.leftThigh.rotation.set(-lHip, 0, 0.02);
      this.leftShin.rotation.set(lKnee, 0, 0);
      this.leftFoot.rotation.set((lHip - lKnee) * 0.65, 0, 0);

      // Natural walk pendulum arm swing + relaxed elbow flexion (never rigid sticks)
      const swingDeg = 26 * Math.min(1.25, state.gaitSpeed);
      this.effRight.shoulderForwardDeg = 8 - s * swingDeg;
      this.effRight.elbowBendDeg = 22 + Math.max(0, -s) * 24;
      this.effLeft.shoulderForwardDeg = 8 + s * swingDeg;
      this.effLeft.elbowBendDeg = 22 + Math.max(0, s) * 24;
    } else if (state.gaitMode === 'run') {
      this.gaitPhase += safeDt * 7.8 * state.gaitSpeed;
      const s = Math.sin(this.gaitPhase);
      const c = Math.cos(this.gaitPhase);
      const bob = Math.abs(c) * 0.056;

      this.pelvis.position.set(0, 0.815 + bob, 0);
      this.pelvis.rotation.set(0.08, s * 0.19, c * 0.045);
      spineLeanExtra = 14;
      spineTwistExtra = -s * 14;

      const rHip = s * 0.78;
      const rKnee = Math.max(0.12, -s * 0.72 + 0.56 + Math.max(0, c) * 0.66);
      this.rightThigh.rotation.set(-rHip, 0, -0.03);
      this.rightShin.rotation.set(rKnee, 0, 0);
      this.rightFoot.rotation.set((rHip - rKnee) * 0.62, 0, 0);

      const lHip = -s * 0.78;
      const lKnee = Math.max(0.12, s * 0.72 + 0.56 + Math.max(0, -c) * 0.66);
      this.leftThigh.rotation.set(-lHip, 0, 0.03);
      this.leftShin.rotation.set(lKnee, 0, 0);
      this.leftFoot.rotation.set((lHip - lKnee) * 0.62, 0, 0);

      // Neon-Drive runner arms: forced minBendRad keeps elbows pumping crisply at 74..108 deg!
      const swingDeg = 46 * Math.min(1.3, 0.75 + state.gaitSpeed * 0.35);
      this.effRight.shoulderForwardDeg = 14 - s * swingDeg;
      this.effRight.shoulderAbductDeg = 12;
      this.effRight.shoulderTwistDeg = 18;
      this.effRight.elbowBendDeg = 76 + Math.max(0, -s) * 32;
      this.effRight.gripCurl = Math.max(this.effRight.gripCurl, 0.9);

      this.effLeft.shoulderForwardDeg = 14 + s * swingDeg;
      this.effLeft.shoulderAbductDeg = 12;
      this.effLeft.shoulderTwistDeg = 18;
      this.effLeft.elbowBendDeg = 76 + Math.max(0, s) * 32;
      this.effLeft.gripCurl = Math.max(this.effLeft.gripCurl, 0.9);
    } else if (state.poseId === 'a_pose') {
      this.pelvis.position.set(0, 0.86, 0);
      this.pelvis.rotation.set(0, 0, 0);
      this.rightThigh.rotation.set(0, 0, -0.06);
      this.rightShin.rotation.set(0.05, 0, 0);
      this.rightFoot.rotation.set(-0.05, 0, 0);
      this.leftThigh.rotation.set(0, 0, 0.06);
      this.leftShin.rotation.set(0.05, 0, 0);
      this.leftFoot.rotation.set(-0.05, 0, 0);
    } else {
      // Staggered combat / guard stance
      const combatDepth = state.poseId === 'chudan_guard' || state.poseId === 'boxing_guard' ? 0.04 : 0.015;
      this.pelvis.position.set(0, 0.85 - combatDepth + breath * 0.005, 0);
      this.pelvis.rotation.set(0.03, -0.14, 0);

      this.rightThigh.rotation.set(0.24, 0.06, -0.07);
      this.rightShin.rotation.set(0.32, 0, 0);
      this.rightFoot.rotation.set(-0.46, 0, 0);

      this.leftThigh.rotation.set(-0.26, -0.04, 0.07);
      this.leftShin.rotation.set(0.26, 0, 0);
      this.leftFoot.rotation.set(-0.04, 0, 0);
    }

    // =========================================================================
    // LAYER 2: ACTION CYCLES (Cyber-Cats, Wizard-War, Neon-Drive Elbow Test)
    // Works both stationary AND on the move (walk/run) without stopping legs!
    // =========================================================================
    if (!isHandlebar && state.actionId !== 'none') {
      if (state.actionId === 'elbow_test') {
        // Continuous Neon-Drive SecondOrderSpring flexion <-> extension test (5°..135°)
        const rawWave = 0.5 - 0.5 * Math.cos(this.actionElapsed * 2.6);
        const targetDeg = THREE.MathUtils.lerp(6, 134, rawWave);
        const springDegR = this.elbowTestSpringR.update(safeDt, targetDeg);
        const springDegL = this.elbowTestSpringL.update(safeDt, 140 - targetDeg);

        this.effRight.shoulderForwardDeg = 38;
        this.effRight.shoulderAbductDeg = 14;
        this.effRight.shoulderTwistDeg = 14;
        this.effRight.elbowBendDeg = springDegR;

        this.effLeft.shoulderForwardDeg = 38;
        this.effLeft.shoulderAbductDeg = 14;
        this.effLeft.shoulderTwistDeg = 14;
        this.effLeft.elbowBendDeg = springDegL;
      } else if (state.actionId === 'jab_cross') {
        // Cyber-Cats 2-beat Jab (Left) -> Cross (Right) with pronation + torso snap
        const dur = 1.15;
        const p = Math.min(1, this.actionElapsed / dur);
        const jab = pulseWindow(p, 0.04, 0.46);
        const cross = pulseWindow(p, 0.42, 0.92);
        const guardMask = p < 0.96 ? 1 : 0;

        if (guardMask > 0) {
          // Left Jab: snaps from 96° guard straight out to 4° + horizontal pronation
          this.effLeft.shoulderForwardDeg = THREE.MathUtils.lerp(46, 86, jab);
          this.effLeft.shoulderAbductDeg = THREE.MathUtils.lerp(12, 4, jab);
          this.effLeft.shoulderTwistDeg = THREE.MathUtils.lerp(22, 6, jab);
          this.effLeft.elbowBendDeg = THREE.MathUtils.lerp(96, 4, jab);
          this.effLeft.wristRollDeg = THREE.MathUtils.lerp(76, 8, jab);
          this.effLeft.gripCurl = 1.0;

          // Right Cross: drives from 110° cheek guard straight out to 4°
          this.effRight.shoulderForwardDeg = THREE.MathUtils.lerp(38, 88, cross);
          this.effRight.shoulderAbductDeg = THREE.MathUtils.lerp(14, 2, cross);
          this.effRight.shoulderTwistDeg = THREE.MathUtils.lerp(28, 6, cross);
          this.effRight.elbowBendDeg = THREE.MathUtils.lerp(110, 4, cross);
          this.effRight.wristRollDeg = THREE.MathUtils.lerp(78, 8, cross);
          this.effRight.gripCurl = 1.0;

          spineTwistExtra += -jab * 24 + cross * 32;
          spineLeanExtra += (jab + cross) * 8;
        }
      } else if (state.actionId === 'hook_elbow') {
        // Cyber-Cats Left Hook (rigid ~84° elbow) -> Right Tight Elbow Strike (~135° bend)
        const dur = 1.2;
        const p = Math.min(1, this.actionElapsed / dur);
        const hook = pulseWindow(p, 0.04, 0.48);
        const elbowStrike = pulseWindow(p, 0.44, 0.94);

        if (p < 0.96) {
          this.effLeft.shoulderForwardDeg = THREE.MathUtils.lerp(42, 72, hook);
          this.effLeft.shoulderAbductDeg = THREE.MathUtils.lerp(14, 72, hook);
          this.effLeft.shoulderTwistDeg = THREE.MathUtils.lerp(24, 62, hook);
          this.effLeft.elbowBendDeg = THREE.MathUtils.lerp(98, 84, hook);
          this.effLeft.wristRollDeg = THREE.MathUtils.lerp(72, 12, hook);
          this.effLeft.gripCurl = 1.0;

          this.effRight.shoulderForwardDeg = THREE.MathUtils.lerp(36, 78, elbowStrike);
          this.effRight.shoulderAbductDeg = THREE.MathUtils.lerp(14, 76, elbowStrike);
          this.effRight.shoulderTwistDeg = THREE.MathUtils.lerp(26, 72, elbowStrike);
          this.effRight.elbowBendDeg = THREE.MathUtils.lerp(105, 135, elbowStrike);
          this.effRight.wristRollDeg = 76;
          this.effRight.gripCurl = 1.0;

          spineTwistExtra += -hook * 28 + elbowStrike * 38;
          spineLeanExtra += (hook + elbowStrike) * 7;
        }
      } else if (state.actionId === 'wizard_cast') {
        // Wizard-War: high windup (-0.96 elbow) -> crisp cast extension (-0.18 elbow), clamped wrist ±14°
        const dur = 1.1;
        const p = Math.min(1, this.actionElapsed / dur);
        const windup = pulseWindow(p, 0.0, 0.44);
        const cast = pulseWindow(p, 0.36, 0.90);

        if (p < 0.96) {
          this.effRight.shoulderForwardDeg =
            38 + windup * 78 + cast * 24;
          this.effRight.shoulderAbductDeg = 14 + windup * 16 - cast * 6;
          this.effRight.shoulderTwistDeg = 16 + cast * 22;
          this.effRight.elbowBendDeg = THREE.MathUtils.clamp(
            42 + windup * 54 - cast * 32,
            14,
            115
          );
          // Wizard-War rule: wrist stays tightly clamped within ±14 deg!
          this.effRight.wristPitchDeg = THREE.MathUtils.clamp(-windup * 12 + cast * 14, -14, 14);
          this.effRight.wristRollDeg = 6;
          this.effRight.gripCurl = 1.0;

          this.effLeft.shoulderForwardDeg = 16 - cast * 32;
          this.effLeft.shoulderAbductDeg = 18 + cast * 18;
          this.effLeft.elbowBendDeg = 46;
          spineTwistExtra += windup * 18 - cast * 26;
          spineLeanExtra += cast * 12 - windup * 6;
        }
      } else if (state.actionId === 'katana_combo') {
        // Shadow Ninja Chudan -> Jodan Windup -> Diagonal Kesa Cleave
        const dur = 1.25;
        const p = Math.min(1, this.actionElapsed / dur);
        const windup = pulseWindow(p, 0.02, 0.44);
        const slash = pulseWindow(p, 0.38, 0.92);

        if (p < 0.96) {
          this.effRight.shoulderForwardDeg = 46 + windup * 82 + slash * 22;
          this.effRight.shoulderAbductDeg = 10 + windup * 18 - slash * 16;
          this.effRight.shoulderTwistDeg = 24 - windup * 8 + slash * 32;
          this.effRight.elbowBendDeg = THREE.MathUtils.clamp(
            68 + windup * 26 - slash * 48,
            18,
            106
          );
          this.effRight.wristPitchDeg = 14 - windup * 26 + slash * 18;
          this.effRight.wristRollDeg = -8 + slash * 32;
          this.effRight.gripCurl = 1.0;

          this.effLeft.shoulderForwardDeg = 22 + windup * 16 - slash * 48;
          this.effLeft.shoulderAbductDeg = 18 + slash * 16;
          this.effLeft.elbowBendDeg = 62 - slash * 14;
          spineTwistExtra += windup * 22 - slash * 34;
          spineLeanExtra += slash * 14 - windup * 4;
        }
      }
    }

    // Apply Spine & Head
    const totalSpineTwistDeg = state.gaitMode === 'stand' && !isHandlebar
      ? this.curSpineTwistDeg + spineTwistExtra
      : spineTwistExtra;
    const totalSpineLeanDeg = (state.gaitMode === 'stand' && !isHandlebar
      ? this.curSpineLeanDeg
      : 0) + spineLeanExtra + breath * 1.1;

    const spineTwistRad = totalSpineTwistDeg * DEG2RAD;
    const spineLeanRad = totalSpineLeanDeg * DEG2RAD;

    this.spineLower.rotation.set(spineLeanRad * 0.45, spineTwistRad * 0.45, 0);
    this.spineThorax.rotation.set(spineLeanRad * 0.55, spineTwistRad * 0.55, 0);
    this.neck.rotation.set(-spineLeanRad * 0.35, -spineTwistRad * 0.35, 0);
    this.head.rotation.set(-spineLeanRad * 0.35 + breath * 0.015, -spineTwistRad * 0.4, 0);

    // =========================================================================
    // LAYER 3: ARMS — Handlebar Inverse IK vs IK Reach Preview vs Direct Joint
    // =========================================================================
    let rightElbowActualDeg = this.effRight.elbowBendDeg;
    let leftElbowActualDeg = this.effLeft.elbowBendDeg;

    if (isHandlebar) {
      this.ikTargetMarker.visible = false;
      this.root.updateMatrixWorld(true);

      const solveArmToGrip = (
        sideSign: -1 | 1,
        clavicle: THREE.Group,
        upperArm: THREE.Group,
        forearm: THREE.Group,
        handRig: ArticulatedHand,
        anchor: THREE.Object3D,
        throttleRoll: number,
        leverPull: number
      ): number => {
        clavicle.rotation.set(0.08, sideSign * 0.06, sideSign * -0.05);
        clavicle.updateMatrixWorld(true);

        anchor.getWorldPosition(this._worldGripPos);
        clavicle.worldToLocal(this._worldGripPos);

        this._ikShoulderRoot.set(sideSign * 0.125, -0.01, 0);
        this._ikPoleDir.set(sideSign * 0.38, -0.36, -0.84).normalize();

        const bendRad = solveNeonDriveTwoBoneIK(
          this._ikShoulderRoot,
          this._worldGripPos,
          this._ikPoleDir,
          this.upperArmLen,
          this.forearmLen,
          -1,
          10 * DEG2RAD,
          135 * DEG2RAD,
          this._ikOutUpper,
          this._ikOutLower
        );
        upperArm.quaternion.copy(this._ikOutUpper);
        forearm.quaternion.copy(this._ikOutLower);
        forearm.updateMatrixWorld(true);

        // Lock hand orientation flush around handlebar grip & apply throttle twist!
        anchor.getWorldQuaternion(this._qWorldHand);
        forearm.getWorldQuaternion(this._qParentWorld);
        this._qWorldHand.premultiply(this._qParentWorld.invert());
        // Local grip alignment: rotate palm to wrap handlebar from above
        this._eulerWrist.set(-1.35 + throttleRoll, sideSign * 1.45, sideSign * 0.12, 'YXZ');
        this._gripQuat.setFromEuler(this._eulerWrist);
        handRig.handGroup.quaternion.copy(this._qWorldHand).multiply(this._gripQuat);

        this.applyHandGrip(handRig, sideSign, 1.0, leverPull, true);
        return bendRad * RAD2DEG;
      };

      const leverPull = Math.max(0, Math.sin(this.elapsed * 2.2));
      rightElbowActualDeg = solveArmToGrip(
        -1,
        this.rightClavicle,
        this.rightUpperArm,
        this.rightForearm,
        this.rightHandRig,
        this.rightGripAnchor,
        -leverPull * 0.24,
        leverPull
      );
      leftElbowActualDeg = solveArmToGrip(
        1,
        this.leftClavicle,
        this.leftUpperArm,
        this.leftForearm,
        this.leftHandRig,
        this.leftGripAnchor,
        0,
        0.15
      );
    } else {
      this.applyArmDirect(
        1,
        this.leftClavicle,
        this.leftUpperArm,
        this.leftForearm,
        this.leftHandRig,
        this.effLeft
      );

      if (state.useIKReachPreview) {
        this.rightClavicle.rotation.set(0, -0.08, -0.06);
        this._ikTargetPos.set(-0.125 + state.ikOffsetX, state.ikOffsetY, state.ikOffsetZ);
        this.ikTargetMarker.visible = true;
        this.ikTargetMarker.position.copy(this._ikTargetPos);

        this._ikShoulderRoot.set(-0.125, -0.01, 0);
        this._ikPoleDir.set(-0.28, -0.15, -0.92).normalize();

        const solvedBendRad = solveNeonDriveTwoBoneIK(
          this._ikShoulderRoot,
          this._ikTargetPos,
          this._ikPoleDir,
          this.upperArmLen,
          this.forearmLen,
          -1,
          5 * DEG2RAD,
          138 * DEG2RAD,
          this._ikOutUpper,
          this._ikOutLower
        );
        this.rightUpperArm.quaternion.copy(this._ikOutUpper);
        this.rightForearm.quaternion.copy(this._ikOutLower);

        this._eulerWrist.set(
          this.effRight.wristPitchDeg * DEG2RAD,
          -this.effRight.wristRollDeg * DEG2RAD,
          -this.effRight.wristYawDeg * DEG2RAD,
          'YXZ'
        );
        this.rightHandRig.handGroup.quaternion.setFromEuler(this._eulerWrist);
        this.applyHandGrip(this.rightHandRig, -1, this.effRight.gripCurl);
        rightElbowActualDeg = solvedBendRad * RAD2DEG;
      } else {
        this.ikTargetMarker.visible = false;
        this.applyArmDirect(
          -1,
          this.rightClavicle,
          this.rightUpperArm,
          this.rightForearm,
          this.rightHandRig,
          this.effRight
        );
      }
    }

    return { rightElbowActualDeg, leftElbowActualDeg };
  }

  public dispose() {
    for (const g of this.geometries) g.dispose();
    for (const m of this.materials) m.dispose();
  }
}
