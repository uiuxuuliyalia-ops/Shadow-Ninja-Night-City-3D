export type LabPoseId =
  | 'a_pose'
  | 'idle'
  | 'chudan_guard'
  | 'jodan_high'
  | 'slash_strike'
  | 'boxing_guard';

export type LabPropType = 'none' | 'katana' | 'staff' | 'handlebar';

export type LabGaitMode = 'stand' | 'walk' | 'run';

export type LabActionId =
  | 'none'
  | 'elbow_test'
  | 'jab_cross'
  | 'hook_elbow'
  | 'wizard_cast'
  | 'katana_combo';

export type LabArmSide = 'right' | 'left';

export interface ArmJointControlState {
  /** Forward shoulder lift in degrees (-75..175; + lifts arm toward +Z / overhead) */
  shoulderForwardDeg: number;
  /** Lateral shoulder abduction in degrees (-20..145; + lifts arm outward away from torso) */
  shoulderAbductDeg: number;
  /** Axial humerus twist in degrees (-105..105; + twists inward across chest) */
  shoulderTwistDeg: number;
  /** Pure 1-axis elbow hinge flexion in degrees (4..138; bends forearm toward +Z) */
  elbowBendDeg: number;
  /** Forearm / wrist pronation-supination roll in degrees (-110..110) */
  wristRollDeg: number;
  /** Wrist flexion/extension pitch in degrees (-75..75) */
  wristPitchDeg: number;
  /** Wrist radial/ulnar yaw in degrees (-45..45) */
  wristYawDeg: number;
  /** Finger curl factor (0 = open palm, 1 = tight fist around grip) */
  gripCurl: number;
}

export interface LabRigControlState {
  poseId: LabPoseId;
  propType: LabPropType;
  gaitMode: LabGaitMode;
  gaitSpeed: number; // 0.4..1.6 multiplier
  actionId: LabActionId;
  actionTriggerSeq: number; // increments to restart one-shot strike cleanly
  rightArm: ArmJointControlState;
  leftArm: ArmJointControlState;
  /** Torso yaw twist in degrees (-55..55; + rotates chest left) */
  spineTwistDeg: number;
  /** Torso forward lean in degrees (-25..45; + leans chest forward) */
  spineLeanDeg: number;
  /** Whether local bone axis & joint sphere gizmos are visible */
  showBoneAxes: boolean;
  /** When enabled, runs Neon-Drive Two-Bone IK solver from wrist offset target */
  useIKReachPreview: boolean;
  /** Optional IK wrist offset delta (meters) in shoulder-relative space */
  ikOffsetX: number;
  ikOffsetY: number;
  ikOffsetZ: number;
}

export interface LabPosePresetMeta {
  id: LabPoseId;
  labelRu: string;
  labelEn: string;
  labelZh: string;
  defaultProp: LabPropType;
  rightArm: ArmJointControlState;
  leftArm: ArmJointControlState;
  spineTwistDeg: number;
  spineLeanDeg: number;
}
