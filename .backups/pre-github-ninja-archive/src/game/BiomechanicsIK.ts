/**
 * BiomechanicsIK: Zero-GC Analytical Two-Bone IK & Second-Order Spring Physics
 * for natural human joint kinematics (hips, spine, clavicles, elbows, wrists, knees, ankles).
 */

import * as THREE from 'three';

// Module-scope scratch math buffers (Zero-GC in animation loop)
const _dir = new THREE.Vector3();
const _uDir = new THREE.Vector3();
const _poleOrtho = new THREE.Vector3();
const _boneDir = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _xAxis = new THREE.Vector3();
const _rotMat = new THREE.Matrix4();
const _xWorldAxis = new THREE.Vector3(1, 0, 0);
const _fallbackPole = new THREE.Vector3(0, 0, 1);
const _fallbackPoleAlt = new THREE.Vector3(1, 0, 0);

/**
 * Second-order spring-damper dynamics (t3ssel8r formulation).
 * Models mass, stiffness, damping, and anticipation/overshoot with
 * unconditional substepping stability.
 */
export class SecondOrderSpring {
  public y: number;
  public yd = 0;
  private xp: number;
  private k1 = 0;
  private k2 = 0;
  private k3 = 0;
  private tCrit = 0.01;

  constructor(f: number, z: number, r: number, initial = 0) {
    this.xp = initial;
    this.y = initial;
    this.tune(f, z, r);
  }

  public tune(f: number, z: number, r: number) {
    const safeF = Math.max(0.25, f);
    const piF = Math.PI * safeF;
    const twoPiF = 2 * piF;
    this.k1 = z / piF;
    this.k2 = 1 / (twoPiF * twoPiF);
    this.k3 = (r * z) / twoPiF;
    this.tCrit = 0.8 * (Math.sqrt(4 * this.k2 + this.k1 * this.k1) - this.k1);
  }

  public reset(value: number) {
    this.xp = value;
    this.y = value;
    this.yd = 0;
  }

  public impulse(deltaVelocity: number) {
    this.yd += deltaVelocity;
  }

  public update(dt: number, target: number): number {
    if (dt <= 0.00001) return this.y;
    const safeDt = Math.min(dt, 0.06);
    const xd = (target - this.xp) / safeDt;
    this.xp = target;

    const steps = Math.max(1, Math.ceil(safeDt / Math.max(0.001, this.tCrit)));
    const h = safeDt / steps;
    for (let i = 0; i < steps; i++) {
      this.y += h * this.yd;
      const ydd = (target + this.k3 * xd - this.y - this.k1 * this.yd) / this.k2;
      this.yd += h * ydd;
    }
    return this.y;
  }
}

/**
 * 3D Vector second-order spring-damper for foot targets, hand targets, and center-of-mass lag.
 */
export class SecondOrderSpringVec3 {
  public readonly y = new THREE.Vector3();
  public readonly yd = new THREE.Vector3();
  private readonly xp = new THREE.Vector3();
  private k1 = 0;
  private k2 = 0;
  private k3 = 0;
  private tCrit = 0.01;

  constructor(f: number, z: number, r: number, initial?: THREE.Vector3) {
    if (initial) {
      this.xp.copy(initial);
      this.y.copy(initial);
    }
    this.tune(f, z, r);
  }

  public tune(f: number, z: number, r: number) {
    const safeF = Math.max(0.25, f);
    const piF = Math.PI * safeF;
    const twoPiF = 2 * piF;
    this.k1 = z / piF;
    this.k2 = 1 / (twoPiF * twoPiF);
    this.k3 = (r * z) / twoPiF;
    this.tCrit = 0.8 * (Math.sqrt(4 * this.k2 + this.k1 * this.k1) - this.k1);
  }

  public reset(v: THREE.Vector3) {
    this.xp.copy(v);
    this.y.copy(v);
    this.yd.set(0, 0, 0);
  }

  public update(dt: number, target: THREE.Vector3): THREE.Vector3 {
    if (dt <= 0.00001) return this.y;
    const safeDt = Math.min(dt, 0.06);
    const invDt = 1 / safeDt;
    const xdx = (target.x - this.xp.x) * invDt;
    const xdy = (target.y - this.xp.y) * invDt;
    const xdz = (target.z - this.xp.z) * invDt;
    this.xp.copy(target);

    const steps = Math.max(1, Math.ceil(safeDt / Math.max(0.001, this.tCrit)));
    const h = safeDt / steps;
    for (let i = 0; i < steps; i++) {
      this.y.x += h * this.yd.x;
      this.y.y += h * this.yd.y;
      this.y.z += h * this.yd.z;

      const yddx = (target.x + this.k3 * xdx - this.y.x - this.k1 * this.yd.x) / this.k2;
      const yddy = (target.y + this.k3 * xdy - this.y.y - this.k1 * this.yd.y) / this.k2;
      const yddz = (target.z + this.k3 * xdz - this.y.z - this.k1 * this.yd.z) / this.k2;

      this.yd.x += h * yddx;
      this.yd.y += h * yddy;
      this.yd.z += h * yddz;
    }
    return this.y;
  }
}

/**
 * Analytical Two-Bone IK Solver (Law of Cosines + Pole Vector Orientation).
 * Assumes bones at identity extend straight down along local -Y with front along +Z.
 *
 * @param rootPos   Joint root position (hip or shoulder) in parent-aligned local space
 * @param targetPos Desired end-effector position (ankle or wrist) in the same space
 * @param poleDir   Desired knee (+Z) or elbow (-Z) bend direction vector
 * @param l1        Upper bone length (thigh = 0.38, upperArm = 0.26)
 * @param l2        Lower bone length (shin = 0.38, forearm = 0.26)
 * @param hingeSign +1 for human knees (shin bends toward -Z around +X, patella faces +Z);
 *                  -1 for human elbows (forearm bends toward +Z around +X, olecranon faces -Z)
 * @param minBendRad Minimum interior hinge bend (prevents unnatural snap-lock hyperextension)
 * @param maxBendRad Maximum physiological hinge bend
 * @param outUpperQuat Output local quaternion for thigh / upperArm
 * @param outLowerQuat Output local quaternion for shin / forearm
 */
export function solveTwoBoneIK(
  rootPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  poleDir: THREE.Vector3,
  l1: number,
  l2: number,
  hingeSign: 1 | -1,
  minBendRad: number,
  maxBendRad: number,
  outUpperQuat: THREE.Quaternion,
  outLowerQuat: THREE.Quaternion
): void {
  _dir.subVectors(targetPos, rootPos);
  let dist = _dir.length();
  if (dist < 1e-4) {
    _uDir.set(0, -1, 0);
    dist = 1e-4;
  } else {
    _uDir.copy(_dir).multiplyScalar(1 / dist);
  }

  // Enforce distance bounds derived from minBendRad and maxBendRad
  const maxExtCos = Math.cos(Math.PI - Math.max(0.01, minBendRad));
  const maxDist = Math.sqrt(Math.max(1e-4, l1 * l1 + l2 * l2 - 2 * l1 * l2 * maxExtCos));
  const minExtCos = Math.cos(Math.PI - Math.min(Math.PI - 0.08, maxBendRad));
  const minDist = Math.max(
    Math.abs(l1 - l2) + 0.03,
    Math.sqrt(Math.max(1e-4, l1 * l1 + l2 * l2 - 2 * l1 * l2 * minExtCos))
  );

  dist = THREE.MathUtils.clamp(dist, minDist, maxDist);

  // Law of cosines for root offset angle (alpha) and interior joint angle (beta)
  const cosAlpha = THREE.MathUtils.clamp(
    (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist),
    -1,
    1
  );
  const alpha = Math.acos(cosAlpha);

  const cosBeta = THREE.MathUtils.clamp(
    (l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2),
    -1,
    1
  );
  const beta = Math.acos(cosBeta);
  const bendAngle = THREE.MathUtils.clamp(Math.PI - beta, minBendRad, maxBendRad);

  // Project pole direction perpendicular to root->target ray
  const poleDot = poleDir.dot(_uDir);
  _poleOrtho.copy(poleDir).addScaledVector(_uDir, -poleDot);
  if (_poleOrtho.lengthSq() < 1e-5) {
    const fb = Math.abs(_uDir.z) < 0.9 ? _fallbackPole : _fallbackPoleAlt;
    _poleOrtho.copy(fb).addScaledVector(_uDir, -fb.dot(_uDir));
  }
  _poleOrtho.normalize();

  // Upper bone direction tilts from uDir toward poleOrtho by alpha
  _boneDir
    .copy(_uDir)
    .multiplyScalar(Math.cos(alpha))
    .addScaledVector(_poleOrtho, Math.sin(alpha))
    .normalize();

  // Construct orthonormal basis for upper bone (local -Y = _boneDir -> local +Y = -_boneDir)
  _yAxis.copy(_boneDir).negate();

  // For knees (hingeSign=+1), local +Z points toward poleOrtho (patella forward).
  // For elbows (hingeSign=-1), local +Z points opposite poleOrtho (inner elbow crease forward).
  const zDot = _poleOrtho.dot(_boneDir);
  _zAxis.copy(_poleOrtho).addScaledVector(_boneDir, -zDot);
  if (_zAxis.lengthSq() < 1e-6) {
    _zAxis.copy(_fallbackPole).addScaledVector(_boneDir, -_fallbackPole.dot(_boneDir));
  }
  _zAxis.normalize();
  if (hingeSign === -1) {
    _zAxis.negate();
  }

  _xAxis.crossVectors(_yAxis, _zAxis).normalize();
  _zAxis.crossVectors(_xAxis, _yAxis).normalize();

  _rotMat.makeBasis(_xAxis, _yAxis, _zAxis);
  outUpperQuat.setFromRotationMatrix(_rotMat);
  outLowerQuat.setFromAxisAngle(_xWorldAxis, hingeSign * bendAngle);
}

/**
 * Computes anatomical foot target in hips-local space + heel-to-toe rocker pitch
 * for natural human walking, jogging, and sprinting strides.
 */
export function computeStrideFootTarget(
  sideSign: number, // +1 left (+X), -1 right (-X)
  phase: number,
  speedNorm: number,
  sprintBlend: number,
  hipsHeight: number,
  groundDelta: number, // local surface height relative to physics.position.y
  outTarget: THREE.Vector3
): number {
  const sinP = Math.sin(phase);
  const cosP = Math.cos(phase);

  // Stride length & ground clearance scale organically with speed
  const strideRadiusZ = 0.20 + speedNorm * 0.22 + sprintBlend * 0.16;
  const footLiftY = 0.05 + speedNorm * 0.09 + sprintBlend * 0.14;

  // Z travel: cosP < 0 = swinging forward (+Z), cosP > 0 = pushing back (-Z)
  // Using smooth non-linear stance/swing asymmetry so foot pushes backward steadily while on ground
  let targetZ = -cosP * strideRadiusZ;
  let targetY = -hipsHeight + 0.08 + groundDelta;
  let footPitch = 0;

  if (sinP < 0) {
    // SWING PHASE: knee drives forward, foot clears roof/asphalt cleanly
    const swingT = -sinP; // 0 -> 1 -> 0
    const clearance = Math.pow(swingT, 0.85) * footLiftY;
    targetY += clearance;

    // Ankle dorsiflexion in mid-swing -> prepares heel strike at end of swing
    if (cosP < 0) {
      // Reaching forward for heel strike: toes tilt slightly upward
      footPitch = -0.26 * (-cosP) * (0.65 + sprintBlend * 0.35);
    } else {
      // Pushing off into swing: toes trail downward naturally
      footPitch = 0.38 * cosP * (0.65 + sprintBlend * 0.35);
    }
  } else {
    // STANCE PHASE: foot planted firmly, rolling Heel -> Flat -> Toe Push-off
    if (cosP < -0.15) {
      // Early heel strike compression
      footPitch = -0.18 * ((-cosP - 0.15) / 0.85);
    } else if (cosP > 0.2) {
      // Terminal stance heel-rise & toe push-off
      const pushT = (cosP - 0.2) / 0.8;
      footPitch = 0.42 * pushT * (0.55 + sprintBlend * 0.45);
      targetY += 0.03 * pushT;
    } else {
      // Midstance flat plant
      footPitch = 0;
    }
  }

  // Natural narrow athletic gait width (slight inward track at sprint speed)
  const stanceWidthX = sideSign * (0.115 - sprintBlend * 0.02);
  outTarget.set(stanceWidthX, targetY, targetZ);
  return footPitch;
}

/**
 * Computes head look-at yaw & pitch relative to character's world position & facingAngle.
 */
export function computeHeadLookAngles(
  charWorldPos: THREE.Vector3,
  charFacingAngle: number,
  lookTargetWorld: THREE.Vector3 | null | undefined,
  outAngles: { yaw: number; pitch: number }
): void {
  if (!lookTargetWorld) {
    outAngles.yaw = 0;
    outAngles.pitch = 0;
    return;
  }
  const dx = lookTargetWorld.x - charWorldPos.x;
  const dz = lookTargetWorld.z - charWorldPos.z;
  const horizDist = Math.hypot(dx, dz);
  if (horizDist < 0.25) {
    outAngles.yaw = 0;
    outAngles.pitch = 0;
    return;
  }

  const worldYaw = Math.atan2(dx, dz);
  let relYaw = worldYaw - charFacingAngle;
  while (relYaw > Math.PI) relYaw -= Math.PI * 2;
  while (relYaw < -Math.PI) relYaw += Math.PI * 2;

  const dy = lookTargetWorld.y - (charWorldPos.y + 1.55);
  const relPitch = -Math.atan2(dy, horizDist);

  // If target is behind character (>115 deg), softly turn gaze back toward front
  if (Math.abs(relYaw) > 2.0) {
    outAngles.yaw = THREE.MathUtils.clamp(Math.sign(relYaw) * 0.25, -0.58, 0.58);
    outAngles.pitch = THREE.MathUtils.clamp(relPitch * 0.35, -0.32, 0.32);
    return;
  }

  outAngles.yaw = THREE.MathUtils.clamp(relYaw, -0.58, 0.58);
  outAngles.pitch = THREE.MathUtils.clamp(relPitch, -0.34, 0.34);
}
