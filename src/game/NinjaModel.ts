/**
 * NinjaModel: Unified protagonist controller supporting live switching between:
 *  - 'mocap_v2'   : 65-bone skeletal Ninja 2.0 rig with 27 motion-captured clips & bone-socket armor
 *  - 'classic_v1' : Pre-upgrade procedural anatomical IK Ninja rig (instant Restore Point fallback)
 */

import * as THREE from 'three';
import type { EnemyWeaponType } from '../types/pgf';
import {
  ClassicNinjaCharacter,
  type NinjaBiomechanicsContext,
  type NinjaRig,
  type OutfitMode,
  type SuitType,
} from './ClassicNinjaModel';
import { MocapNinjaRig } from './MocapNinjaModel';

export type { NinjaBiomechanicsContext, NinjaRig, OutfitMode, SuitType };
export type HeroVersion = 'mocap_v2' | 'classic_v1';

export class NinjaCharacter {
  public mesh: THREE.Group;
  public rig: NinjaRig;
  public currentSuit: SuitType = 'shadow';
  public currentOutfit: OutfitMode = 'latex';
  public currentHeroVersion: HeroVersion = 'mocap_v2';

  private classic: ClassicNinjaCharacter;
  private mocap: MocapNinjaRig;
  private activeTrophyWeapon: EnemyWeaponType | null = null;

  // Exposed state getters mirrored cleanly for combat loop compatibility
  public comboSeries = 0;
  public comboStep = 0;
  public comboTimer = 0;
  public comboDuration = 0.44;
  public comboIndex = 0;
  public meleeTimer = 0;
  public katanaStanceIndex = 0;
  public katanaTimer = 0;
  public shurikenVariant = 0;
  public shurikenTimer = 0;
  public finisherIndex = 0;
  public finisherTimer = 0;
  public bolaTimer = 0;
  public dodgeTimer = 0;
  public dodgeDuration = 0.35;
  public dodgeDirection: 'left' | 'right' | 'back' | 'forward' = 'left';
  public rifleFireTimer = 0;
  public airJuggleStep = 0;
  public airJuggleTimer = 0;
  public airJuggleDuration = 0.32;
  public isPerfectDodging = false;

  constructor(initialVersion: HeroVersion = 'mocap_v2') {
    this.currentHeroVersion = initialVersion;
    this.mesh = new THREE.Group();

    this.classic = new ClassicNinjaCharacter();
    this.mesh.add(this.classic.mesh);

    this.mocap = new MocapNinjaRig(() => {
      this.syncActiveVisibility();
    });
    this.mocap.group.visible = false;
    this.mesh.add(this.mocap.group);

    this.rig = this.classic.rig;
    this.syncActiveVisibility();
  }

  private isUsingMocap(): boolean {
    return this.currentHeroVersion === 'mocap_v2' && this.mocap.isReady && !this.mocap.loadFailed;
  }

  private syncActiveVisibility() {
    const useMocap = this.isUsingMocap();
    this.mocap.group.visible = useMocap;
    this.classic.mesh.visible = !useMocap;
    this.rig = this.classic.rig;
  }

  public setHeroVersion(version: HeroVersion) {
    this.currentHeroVersion = version;
    this.syncActiveVisibility();
  }

  public getHeroVersion(): HeroVersion {
    return this.currentHeroVersion;
  }

  public isMocapReady(): boolean {
    return this.mocap.isReady;
  }

  public setSuit(suit: SuitType) {
    this.currentSuit = suit;
    this.classic.setSuit(suit);
    this.mocap.setSuit(suit);
  }

  public setOutfit(outfit: OutfitMode) {
    this.currentOutfit = outfit;
    this.classic.setOutfit(outfit);
    this.mocap.setOutfit(outfit);
  }

  public setActiveTrophyWeapon(weapon: EnemyWeaponType | null) {
    this.activeTrophyWeapon = weapon;
    this.classic.setActiveTrophyWeapon(weapon);
    this.mocap.setActiveTrophyWeapon(weapon);
  }

  public getActiveTrophyWeapon(): EnemyWeaponType | null {
    return this.activeTrophyWeapon;
  }

  public triggerRifleShot() {
    this.rifleFireTimer = 0.24;
    this.comboTimer = 0;
    this.meleeTimer = 0;
    this.katanaTimer = 0;
    this.classic.triggerRifleShot();
    this.mocap.triggerRifleShot();
  }

  public getRifleMuzzlePosition(outVec: THREE.Vector3) {
    if (this.isUsingMocap()) {
      this.mocap.getRifleMuzzlePosition(outVec);
    } else {
      this.classic.getRifleMuzzlePosition(outVec);
    }
  }

  public isAttacking(): boolean {
    return this.comboTimer > 0 || this.airJuggleTimer > 0 || this.finisherTimer > 0;
  }

  public getComboProgress(): number {
    if (this.comboTimer <= 0) return 1.0;
    const dur = Math.max(0.01, this.comboDuration);
    return Math.min(1.0, Math.max(0.0, 1.0 - this.comboTimer / dur));
  }

  public isInComboTransitionWindow(): boolean {
    if (this.comboStep === 4 && this.comboSeries === 0) {
      return this.comboTimer <= Math.max(0.14, this.comboDuration * 0.16);
    }
    return this.comboTimer <= Math.max(0.24, this.comboDuration * 0.34);
  }

  public triggerComboSeriesStrike(series: number, strike: number, duration?: number) {
    this.comboSeries = series % 3;
    this.comboStep = strike % 5;
    const dur = duration ?? (this.comboStep === 4 ? 0.86 : 0.72);
    this.comboTimer = dur;
    this.comboDuration = dur;
    this.meleeTimer = 0;
    this.finisherTimer = 0;
    this.katanaTimer = this.comboSeries === 0 || (this.comboSeries === 2 && this.comboStep === 4) ? dur : 0;
    this.katanaStanceIndex = this.comboStep % 3;
    this.classic.triggerComboSeriesStrike(series, strike, duration);
    this.mocap.triggerComboSeriesStrike(series, strike, duration);
  }

  public triggerMeleeCombo(comboStep: number) {
    this.triggerComboSeriesStrike(1, comboStep, 0.28);
  }

  public triggerKatanaStance(stanceIndex: number) {
    this.triggerComboSeriesStrike(0, stanceIndex, 0.76);
    this.mocap.triggerKatanaStance(stanceIndex);
  }

  public triggerKatanaParry(withRiposte = true) {
    if (withRiposte) {
      const dur = 0.82;
      this.comboSeries = 0;
      this.comboStep = 3;
      this.comboTimer = dur;
      this.comboDuration = dur;
      this.meleeTimer = 0;
      this.finisherTimer = 0;
      this.katanaTimer = dur;
    }
    this.classic.triggerKatanaStance(3);
    this.mocap.triggerKatanaParry(withRiposte);
  }

  public triggerShurikenPose(variant = 0) {
    this.shurikenVariant = variant % 2;
    this.shurikenTimer = 0.35;
    this.classic.triggerShurikenPose(variant);
    this.mocap.triggerShurikenPose(variant);
  }

  public triggerFinisher(variant = 0) {
    this.finisherIndex = variant % 2;
    this.finisherTimer = 0.68;
    this.comboTimer = 0;
    this.meleeTimer = 0;
    this.katanaTimer = 0;
    this.classic.triggerFinisher(variant);
    this.mocap.triggerFinisher(variant);
  }

  public triggerAerialSlam() {
    this.triggerFinisher(0);
  }

  public triggerShadowTraversalPellet() {
    this.triggerShurikenPose(0);
    this.mocap.triggerShadowTraversalPellet();
  }

  public triggerShadowTraversalSnareBlast() {
    this.bolaTimer = 0.45;
    this.classic.triggerShadowTraversalSnareBlast();
    this.mocap.triggerShadowTraversalSnareBlast();
  }

  public triggerDodge(direction: 'left' | 'right' | 'back' | 'forward' = 'left') {
    this.dodgeDuration = 0.35;
    this.dodgeTimer = 0.35;
    this.dodgeDirection = direction;
    this.isPerfectDodging = false;
    this.classic.triggerDodge(direction);
    this.mocap.triggerDodge(direction);
  }

  public triggerPerfectDodge(direction: 'left' | 'right' | 'back' | 'forward' = 'back') {
    this.dodgeDuration = 0.42;
    this.dodgeTimer = 0.42;
    this.dodgeDirection = direction;
    this.isPerfectDodging = true;
    this.setShadowSense(true);
    this.classic.triggerPerfectDodge(direction);
    this.mocap.triggerPerfectDodge(direction);
  }

  public triggerAirJuggleStrike(step: number, duration = 0.32) {
    this.airJuggleStep = step % 3;
    this.airJuggleTimer = duration;
    this.airJuggleDuration = duration;
    this.comboTimer = 0;
    this.meleeTimer = 0;
    this.finisherTimer = 0;
    this.katanaTimer = duration;
    this.classic.triggerAirJuggleStrike(step, duration);
    this.mocap.triggerAirJuggleStrike(step, duration);
  }

  public setShadowSense(active: boolean) {
    this.classic.setShadowSense(active);
    this.mocap.setShadowSense(active);
  }

  public notifyLandingImpact(impactSpeed: number) {
    this.classic.notifyLandingImpact(impactSpeed);
    this.mocap.notifyLandingImpact(impactSpeed);
  }

  public triggerHitReaction(isHeadshot = false) {
    this.mocap.triggerHitReaction(isHeadshot);
  }

  public triggerInteract() {
    this.mocap.triggerInteract();
  }

  public update(
    dt: number,
    state: 'GROUND' | 'AIR' | 'SWINGING' | 'WALL_RUN' | 'WALL_STICK' | 'ZIP_TO_WALL' | 'SHADOW_STRIKE' | 'VAULTING',
    speed: number,
    isSprinting: boolean,
    isSwinging: boolean,
    isWallRunning: boolean,
    activeAnchorSide: 'left' | 'right' = 'right',
    bankAngle = 0,
    superheroLandingTimer = 0,
    isDiving = false,
    isAirTricking = false,
    isCrouching = false,
    isInCombat = false,
    isAcrobaticLeap = false,
    isSliding = false,
    isWallBouncing = false,
    isLandingRolling = false,
    isParrying = false,
    isSkidTurning = false,
    skidTurnSign = 1,
    accelForwardLean = 0,
    bioContext?: NinjaBiomechanicsContext,
    isMounted = false
  ) {
    if (this.comboTimer > 0) this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.meleeTimer > 0) this.meleeTimer = Math.max(0, this.meleeTimer - dt);
    if (this.katanaTimer > 0) this.katanaTimer = Math.max(0, this.katanaTimer - dt);
    if (this.shurikenTimer > 0) this.shurikenTimer = Math.max(0, this.shurikenTimer - dt);
    if (this.finisherTimer > 0) this.finisherTimer = Math.max(0, this.finisherTimer - dt);
    if (this.bolaTimer > 0) this.bolaTimer = Math.max(0, this.bolaTimer - dt);
    if (this.dodgeTimer > 0) this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    if (this.airJuggleTimer > 0) this.airJuggleTimer = Math.max(0, this.airJuggleTimer - dt);
    if (this.rifleFireTimer > 0) this.rifleFireTimer = Math.max(0, this.rifleFireTimer - dt);

    if (this.isUsingMocap()) {
      this.mocap.update(
        dt,
        state,
        speed,
        isSprinting,
        isSwinging,
        isWallRunning,
        activeAnchorSide,
        bankAngle,
        superheroLandingTimer,
        isDiving,
        isAirTricking,
        isCrouching,
        isInCombat,
        isAcrobaticLeap,
        isSliding,
        isWallBouncing,
        isLandingRolling,
        isParrying,
        isSkidTurning,
        skidTurnSign,
        accelForwardLean,
        bioContext,
        isMounted
      );
    } else {
      this.classic.update(
        dt,
        state,
        speed,
        isSprinting,
        isSwinging,
        isWallRunning,
        activeAnchorSide,
        bankAngle,
        superheroLandingTimer,
        isDiving,
        isAirTricking,
        isCrouching,
        isInCombat,
        isAcrobaticLeap,
        isSliding,
        isWallBouncing,
        isLandingRolling,
        isParrying,
        isSkidTurning,
        skidTurnSign,
        accelForwardLean,
        bioContext,
        isMounted
      );
    }
  }

  public getRightWristPosition(outVec: THREE.Vector3) {
    if (this.isUsingMocap()) {
      this.mocap.getRightWristPosition(outVec);
    } else {
      this.classic.getRightWristPosition(outVec);
    }
  }

  public getLeftWristPosition(outVec: THREE.Vector3) {
    if (this.isUsingMocap()) {
      this.mocap.getLeftWristPosition(outVec);
    } else {
      this.classic.getLeftWristPosition(outVec);
    }
  }

  public getKatanaRigRefs(): {
    scabbardGroup: THREE.Group | null;
    scabbardHilt: THREE.Group | null;
    katanaHandGroup: THREE.Group | null;
    katanaPivotGroup: THREE.Group | null;
    isClassic: boolean;
  } {
    if (this.isUsingMocap()) {
      const refs = this.mocap.getKatanaRigRefs();
      return { ...refs, isClassic: false };
    }
    return {
      scabbardGroup: this.classic.rig.scabbardGroup ?? null,
      scabbardHilt: this.classic.rig.scabbardHilt ?? null,
      katanaHandGroup: this.classic.rig.katanaHandGroup ?? null,
      katanaPivotGroup: this.classic.rig.katanaPivotGroup ?? null,
      isClassic: true,
    };
  }

  public getRightFingerGrips(): readonly { bone: THREE.Object3D; curledQuat: THREE.Quaternion }[] {
    if (this.isUsingMocap()) {
      return this.mocap.getRightFingerGrips();
    }
    return [];
  }

  public dispose() {
    this.classic.dispose();
    this.mocap.dispose();
  }
}
