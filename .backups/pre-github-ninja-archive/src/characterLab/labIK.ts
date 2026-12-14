/**
 * Zero-GC Analytical Two-Bone IK & Second-Order Spring Damping
 * derived from Neon-Drive clean -Y bone hierarchy (+Z front, +X = left, -X = right).
 */
import * as THREE from 'three';

const _dir = new THREE.Vector3();
const _uDir = new THREE.Vector3();
const _poleOrtho = new THREE.Vector3();
const _boneDir = new THREE.Vector3();
const _yAxis = new THREE.Vector3();
const _zAxis = new THREE.Vector3();
const _xAxis = new THREE.Vector3();
const _rotMat = new THREE.Matrix4();
const _xLocalAxis = new THREE.Vector3(1, 0, 0);
const _fallbackPole = new THREE.Vector3(0, 0, -1);
const _fallbackPoleAlt = new THREE.Vector3(1, 0, 0);

/**
 * Second-order spring-damper (t3ssel8r / Neon-Drive formulation) for smooth elbow & wrist motion.
 */
export class LabSecondOrderSpring {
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
 * Solves analytical Two-Bone IK in parent-aligned local space.
 * Bones at identity extend straight down along local -Y with front along +Z.
 */
export function solveNeonDriveTwoBoneIK(
  rootPos: THREE.Vector3,
  targetPos: THREE.Vector3,
  poleDir: THREE.Vector3,
  l1: number,
  l2: number,
  hingeSign: number,
  minBendRad: number,
  maxBendRad: number,
  outUpperQuat: THREE.Quaternion,
  outLowerQuat: THREE.Quaternion
): number {
  _dir.subVectors(targetPos, rootPos);
  let dist = _dir.length();
  if (dist < 1e-4) {
    _uDir.set(0, -1, 0);
    dist = 1e-4;
  } else {
    _uDir.copy(_dir).divideScalar(dist);
  }

  const minDist = Math.max(
    Math.abs(l1 - l2) + 0.03,
    Math.sqrt(Math.max(0.001, l1 * l1 + l2 * l2 - 2 * l1 * l2 * Math.cos(Math.PI - maxBendRad)))
  );
  const maxDist = Math.min(
    l1 + l2 - 0.005,
    Math.sqrt(Math.max(0.001, l1 * l1 + l2 * l2 - 2 * l1 * l2 * Math.cos(Math.PI - minBendRad)))
  );
  dist = THREE.MathUtils.clamp(dist, minDist, Math.max(minDist + 0.002, maxDist));

  const cosAlpha = THREE.MathUtils.clamp(
    (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist),
    -0.9999,
    0.9999
  );
  const alpha = Math.acos(cosAlpha);

  const cosGamma = THREE.MathUtils.clamp(
    (l1 * l1 + l2 * l2 - dist * dist) / (2 * l1 * l2),
    -0.9999,
    0.9999
  );
  const interiorAngle = Math.acos(cosGamma);
  const bendAngle = THREE.MathUtils.clamp(Math.PI - interiorAngle, minBendRad, maxBendRad);

  const poleDot = poleDir.dot(_uDir);
  _poleOrtho.copy(poleDir).addScaledVector(_uDir, -poleDot);
  if (_poleOrtho.lengthSq() < 1e-5) {
    _poleOrtho.copy(_fallbackPole);
    _poleOrtho.addScaledVector(_uDir, -_poleOrtho.dot(_uDir));
    if (_poleOrtho.lengthSq() < 1e-5) {
      _poleOrtho.copy(_fallbackPoleAlt);
      _poleOrtho.addScaledVector(_uDir, -_poleOrtho.dot(_uDir));
    }
  }
  _poleOrtho.normalize();

  _boneDir
    .copy(_uDir)
    .multiplyScalar(Math.cos(alpha))
    .addScaledVector(_poleOrtho, Math.sin(alpha))
    .normalize();

  _yAxis.copy(_boneDir).negate();
  if (hingeSign >= 0) {
    _xAxis.crossVectors(_yAxis, _poleOrtho);
    if (_xAxis.lengthSq() < 1e-5) _xAxis.set(1, 0, 0);
    _xAxis.normalize();
    _zAxis.crossVectors(_xAxis, _yAxis).normalize();
  } else {
    _zAxis.copy(_poleOrtho).negate();
    _xAxis.crossVectors(_yAxis, _zAxis);
    if (_xAxis.lengthSq() < 1e-5) _xAxis.set(1, 0, 0);
    _xAxis.normalize();
    _zAxis.crossVectors(_xAxis, _yAxis).normalize();
  }

  _rotMat.makeBasis(_xAxis, _yAxis, _zAxis);
  outUpperQuat.setFromRotationMatrix(_rotMat);

  outLowerQuat.setFromAxisAngle(_xLocalAxis, hingeSign * bendAngle);
  return bendAngle;
}

/** Cyber-Cats overlapping smooth strike bell window */
export function pulseWindow(t: number, start: number, end: number): number {
  if (t <= start || t >= end) return 0;
  const u = (t - start) / Math.max(0.0001, end - start);
  return Math.pow(Math.sin(u * Math.PI), 0.72);
}
