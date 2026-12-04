/**
 * ShadowPhysics: Momentum, kaginawa grapple pendulum physics, wall-running parkour,
 * auto-vaulting, wall-perching, point-zip to buildings, and shadow ninja landings.
 */

import * as THREE from 'three';
import type { PlayableWorld } from './WorldTypes';
import { soundEngine } from './SoundEngine';

export type ShadowState = 'GROUND' | 'AIR' | 'SWINGING' | 'WALL_RUN' | 'WALL_STICK' | 'ZIP_TO_WALL' | 'SHADOW_STRIKE' | 'VAULTING';

export interface ShadowTraversalAnchor {
  point: THREE.Vector3;
  ropeLength: number;
  targetRopeLength: number;
  initialDistance: number;
  side: 'left' | 'right';
}

export interface ZipTarget {
  point: THREE.Vector3;
  normal: THREE.Vector3;
  isRoof: boolean;
  roofY: number;
}

export class ShadowPhysics {
  public position: THREE.Vector3;
  public prevPosition: THREE.Vector3;
  public velocity: THREE.Vector3;
  public state: ShadowState = 'GROUND';
  public facingAngle = Math.PI; // In radians (faces forward away from camera)
  public activeAnchor: ShadowTraversalAnchor | null = null;
  public activeAnchorSide: 'left' | 'right' = 'right';
  public wallNormal: THREE.Vector3 | null = null;
  public wallRunTimer = 0;
  public isSprinting = false;
  public isWalking = false;
  public isMounted = false;
  public superheroLandingTimer = 0;
  public bankAngle = 0;
  public swingTime = 0;

  // Grapple Point-Zip / Point Perch variables
  public zipTarget: ZipTarget | null = null;
  public zipStartPos: THREE.Vector3 = new THREE.Vector3();
  public zipTimer = 0;
  public zipDuration = 0;
  public onZipComplete?: () => void;

  // Shadow-Strike Combat Attack variables (Signature Kaginawa Lunge)
  public shadowTraversalStrikeTarget: THREE.Vector3 | null = null;
  public shadowTraversalStrikeStartPos: THREE.Vector3 = new THREE.Vector3();
  public shadowTraversalStrikeTimer = 0;
  public shadowTraversalStrikeDuration = 0;
  public onShadowTraversalStrikeHit?: () => void;

  // Traversal Acrobatics & Point Launch
  public isPointLaunching = false;
  public pointLaunchTimer = 0;
  public isDiving = false;
  public isAirTricking = false;
  public airTrickRotation = 0;
  public isCrouching = false;
  public isAcrobaticLeap = false;
  public acrobaticLeapTimer = 0;

  // Parkour Physics: Slide, Wall Bounce, and Dynamic Landing Roll
  public isSliding = false;
  public slideTimer = 0;
  public slideDuration = 0.72;
  public slideCooldown = 0;

  public isWallBouncing = false;
  public wallBounceTimer = 0;
  public wallBounceDuration = 0.38;
  public wallBounceCooldown = 0;

  public isLandingRolling = false;
  public landingRollTimer = 0;
  public landingRollDuration = 0.55;

  // Rooftop Auto-Vault & Mantle Parkour
  public isVaulting = false;
  public vaultTimer = 0;
  public vaultDuration = 0.28;
  public vaultCooldown = 0;
  public vaultStartPos = new THREE.Vector3();
  public vaultTargetPos = new THREE.Vector3();
  public vaultPeakHeight = 0.65;
  public vaultSavedSpeed = 16;
  public vaultForwardDir = new THREE.Vector3(0, 0, 1);
  public onVaultStart?: () => void;
  public onLanding?: (impactSpeed: number, type: 'soft' | 'roll' | 'heavy') => void;
  public onSlideStart?: (pos: THREE.Vector3) => void;

  // Shadow Combat Dodge System
  public isDodging = false;
  public dodgeTimer = 0;
  public dodgeDuration = 0.35;
  public dodgeDir = new THREE.Vector3();
  public isPerfectDodge = false;

  // Shadow Aerial Combat & Juggle Physics
  public isAirJuggling = false;
  public airJuggleTimer = 0;

  // Athletic Skid-Turn & Biomechanical Acceleration Dynamics
  public isSkidTurning = false;
  public skidTurnTimer = 0;
  public skidTurnDuration = 0.32;
  public skidTurnCooldown = 0;
  public skidTurnSign = 1;
  public accelForwardLean = 0;
  private prevHorizVel = new THREE.Vector2();
  private prevMoveDir = new THREE.Vector3();

  // Skill Upgrade Multiplier (shinobiAgility)
  public speedMultiplier = 1.0;

  // World Containment Limits (configurable per world/mission mode)
  public maxSkyAltitude = 120.0;
  public minFloorY = 0.0;
  public mapBoundsHalf = 202.0;

  // Constants & tuning for realistic GTA/Spider-Man locomotion inertia
  private gravity = -24.0;
  private groundFriction = 9.5;
  private airDrag = 0.32;
  private walkSpeed = 2.4;
  private normalSpeed = 4.2;
  private sprintSpeed = 12.6;
  private jumpForce = 15.5;
  private swingPumpForce = 38.0;
  private wallRunSpeed = 24.0;
  private wallClimbSpeed = 8.5;

  constructor(initialPos = new THREE.Vector3(0, 0, 0)) {
    this.position = initialPos.clone();
    this.prevPosition = initialPos.clone();
    this.velocity = new THREE.Vector3();
  }

  public mountHorse(pos?: THREE.Vector3, yaw?: number) {
    this.isMounted = true;
    this.isCrouching = false;
    this.isSliding = false;
    this.isDodging = false;
    this.isWallBouncing = false;
    this.isVaulting = false;
    this.isDiving = false;
    this.isAirTricking = false;
    this.isPointLaunching = false;
    this.isSkidTurning = false;
    this.activeAnchor = null;
    this.zipTarget = null;
    this.wallNormal = null;
    if (pos) {
      this.position.copy(pos);
      this.prevPosition.copy(pos);
    }
    if (yaw !== undefined) {
      this.facingAngle = yaw;
    }
    this.state = 'GROUND';
  }

  public dismountHorse(stepSide = false) {
    if (!this.isMounted) return;
    this.isMounted = false;
    this.bankAngle = 0;
    if (stepSide) {
      this.position.x -= Math.cos(this.facingAngle) * 1.15;
      this.position.z += Math.sin(this.facingAngle) * 1.15;
      this.prevPosition.copy(this.position);
    }
    this.velocity.multiplyScalar(0.35);
    if (this.state !== 'AIR') {
      this.state = 'GROUND';
    }
  }

  /**
   * Fire kaginawa cable and attach for pendulum swinging.
   * Uses smart conical search to automatically find
   * the best skyscraper anchor to the left or right of player direction.
   */
  public attachShadowTraversal(origin: THREE.Vector3, lookDir: THREE.Vector3, city: PlayableWorld): boolean {
    const swingDir = lookDir.clone();
    swingDir.y = Math.max(swingDir.y, 0.15);
    swingDir.normalize();

    const hit = city.findBestShadowTraversalAnchor(origin, swingDir, 140);
    if (hit) {
      this.activeAnchorSide = hit.side;
      const initialDist = origin.distanceTo(hit.point);
      // Optimal pendulum radius between 22m and 52m
      const targetRope = Math.max(22, Math.min(initialDist * 0.92, 50));
      this.activeAnchor = {
        point: hit.point.clone(),
        ropeLength: initialDist,
        targetRopeLength: targetRope,
        initialDistance: initialDist,
        side: hit.side,
      };
      this.state = 'SWINGING';
      this.swingTime = 0;

      // Smooth forward acceleration impulse - never a jarring teleport
      const horizSpeed = Math.sqrt(this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z);
      if (horizSpeed < 14) {
        const kickDir = new THREE.Vector3(lookDir.x, 0, lookDir.z).normalize();
        this.velocity.addScaledVector(kickDir, Math.max(0, 16 - horizSpeed));
      }

      soundEngine.playShadowTraversalShoot();
      soundEngine.playShadowTraversalAttach();
      return true;
    }
    return false;
  }

  /**
   * Release current kaginawa swing (Space or releasing swing key).
   * Catapults the hero forward and upward in a graceful acrobatic arc.
   */
  public releaseShadowTraversal(jumpBoost = false) {
    if (this.state === 'SWINGING') {
      this.state = 'AIR';
      this.activeAnchor = null;
      if (jumpBoost) {
        if (this.velocity.y > 0) {
          // Apex release: smooth preservation of kinetic momentum into forward upward arc
          this.velocity.y = Math.min(22.0, this.velocity.y * 0.95 + 4.0);
          this.velocity.x *= 1.15;
          this.velocity.z *= 1.15;
        } else {
          // Bottom release: forward kinetic slingshot
          this.velocity.y = Math.min(14.0, Math.max(this.velocity.y + 4.0, 7.0));
          this.velocity.x *= 1.25;
          this.velocity.z *= 1.25;
        }
        // Speed clamp to keep forward speed athletic, smooth and responsive
        const hSpd = Math.sqrt(this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z);
        if (hSpd > 42) {
          const s = 42 / hSpd;
          this.velocity.x *= s;
          this.velocity.z *= s;
        }
        this.isAirTricking = true;
        soundEngine.playJump();
      }
    }
  }

  /**
   * Start Point-Zip / Grapple-Zip to a targeted building wall, ledge or roof (RMB click).
   */
  public startZipToTarget(target: ZipTarget, onComplete?: () => void) {
    this.state = 'ZIP_TO_WALL';
    this.zipStartPos.copy(this.position);
    this.zipTarget = {
      point: target.point.clone(),
      normal: target.normal.clone(),
      isRoof: target.isRoof,
      roofY: target.roofY,
    };
    this.onZipComplete = onComplete;
    const dist = this.position.distanceTo(target.point);
    this.zipDuration = Math.max(0.18, Math.min(0.55, dist / 65));
    this.zipTimer = 0;
    this.activeAnchor = null;
    this.velocity.set(0, 0, 0);

    soundEngine.playShadowTraversalShoot();
    soundEngine.playJump();
  }

  /**
   * Start Shadow-Strike Combat Attack (Signature Kaginawa Lunge)
   * Shoots twin grapple lines to enemy and rockets into them for a flying missile dropkick!
   */
  public startShadowTraversalStrike(targetPos: THREE.Vector3, onHit?: () => void) {
    this.state = 'SHADOW_STRIKE';
    this.shadowTraversalStrikeStartPos.copy(this.position);
    this.shadowTraversalStrikeTarget = targetPos.clone();
    this.onShadowTraversalStrikeHit = onHit;
    const dist = this.position.distanceTo(targetPos);
    this.shadowTraversalStrikeDuration = Math.max(0.12, Math.min(0.38, dist / 55));
    this.shadowTraversalStrikeTimer = 0;
    this.activeAnchor = null;
    this.velocity.set(0, 0, 0);

    soundEngine.playShadowTraversalShoot();
  }

  /**
   * Acrobatic Combat Dodge & Perfect Dodge:
   * Evasive slip / roll / back-handspring that swiftly evades attacks.
   */
  public triggerDodge(dodgeVector: THREE.Vector3, isPerfect = false) {
    this.isDodging = true;
    this.isPerfectDodge = isPerfect;
    this.dodgeDuration = isPerfect ? 0.42 : 0.35;
    this.dodgeTimer = this.dodgeDuration;
    const dir = dodgeVector.lengthSq() > 0.01 ? dodgeVector.clone().normalize() : new THREE.Vector3(0, 0, -1);
    this.dodgeDir.copy(dir);
    const speed = isPerfect ? 26.0 : 22.0;
    this.velocity.set(dir.x * speed, 0, dir.z * speed);
    this.facingAngle = Math.atan2(dir.x, dir.z);
    soundEngine.playJump();
  }

  /**
   * Shadow Aerial Juggle float physics.
   * Holds character in mid-air momentarily to execute air combo strikes.
   */
  public triggerAirJugglePhysics(duration = 0.35) {
    this.isAirJuggling = true;
    this.airJuggleTimer = duration;
    this.state = 'AIR';
    this.velocity.y = Math.max(1.5, Math.min(4.0, this.velocity.y * 0.2 + 2.0));
    this.velocity.x *= 0.3;
    this.velocity.z *= 0.3;
  }

  /**
   * Ninja Parkour Slide under obstacles with low friction.
   */
  public triggerSlide(): boolean {
    if (this.state !== 'GROUND' || this.isSliding || this.slideCooldown > 0) return false;
    const horizSpeed = Math.sqrt(this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z);
    if (horizSpeed < 4.5) return false;

    this.isSliding = true;
    this.slideTimer = this.slideDuration;
    this.slideCooldown = 0.95;

    // Direct slide along current velocity
    const boostDir = new THREE.Vector3(this.velocity.x, 0, this.velocity.z).normalize();
    this.velocity.addScaledVector(boostDir, 4.0);
    soundEngine.playSlide();
    this.onSlideStart?.(this.position);
    return true;
  }

  /**
   * Ninja Wall Bounce: Explosive acrobatic kick-off from vertical facade.
   */
  public triggerWallBounce(_city: PlayableWorld): boolean {
    if (this.wallBounceCooldown > 0) return false;
    const canBounce = this.state === 'WALL_RUN' || this.state === 'WALL_STICK' || (this.wallNormal !== null);
    if (!canBounce || !this.wallNormal) return false;

    this.isWallBouncing = true;
    this.wallBounceTimer = this.wallBounceDuration;
    this.wallBounceCooldown = 0.55;

    // Push off wall along normal with vertical lift
    const bounceNormal = this.wallNormal.clone().normalize();
    this.velocity.x = bounceNormal.x * 18.5;
    this.velocity.z = bounceNormal.z * 18.5;
    this.velocity.y = 15.0;

    this.facingAngle = Math.atan2(bounceNormal.x, bounceNormal.z);
    this.state = 'AIR';
    this.wallNormal = null;
    soundEngine.playWallBounce();
    return true;
  }

  /**
   * Main physics step.
   */
  public update(
    dt: number,
    input: {
      forward: number;
      strafe: number;
      jump: boolean;
      sprint: boolean;
      walk?: boolean;
      shadowSwing: boolean;
      crouch?: boolean;
      isInCombat?: boolean;
      isAttacking?: boolean;
    },
    camYaw: number,
    city: PlayableWorld
  ) {
    const delta = Math.min(dt, 0.05);
    this.isWalking = !input.sprint && !!input.walk;
    this.isSprinting = input.sprint;
    // Crouch is strictly allowed ONLY out of combat & unmounted when deliberately holding crouch key
    this.isCrouching =
      !this.isMounted &&
      !!input.crouch &&
      this.state === 'GROUND' &&
      !input.isInCombat &&
      !input.isAttacking &&
      !this.isDodging &&
      !this.isSkidTurning;

    if (this.isDodging) {
      this.dodgeTimer -= delta;
      if (this.dodgeTimer <= 0) {
        this.isDodging = false;
        this.velocity.x *= 0.35;
        this.velocity.z *= 0.35;
      }
    }

    if (this.slideCooldown > 0) this.slideCooldown -= delta;
    if (this.wallBounceCooldown > 0) this.wallBounceCooldown -= delta;
    if (this.vaultCooldown > 0) this.vaultCooldown -= delta;
    if (this.wallBounceTimer > 0) {
      this.wallBounceTimer -= delta;
      if (this.wallBounceTimer <= 0) this.isWallBouncing = false;
    }
    if (this.landingRollTimer > 0) {
      this.landingRollTimer -= delta;
      if (this.landingRollTimer <= 0) this.isLandingRolling = false;
    }

    const maxSpeed = this.isMounted
      ? (input.sprint ? 38.0 : this.isWalking ? 11.5 : 21.5) * this.speedMultiplier
      : this.isCrouching
        ? 4.6 * this.speedMultiplier
        : (input.sprint ? this.sprintSpeed : this.isWalking ? this.walkSpeed : this.normalSpeed) * this.speedMultiplier;

    if (this.superheroLandingTimer > 0) {
      this.superheroLandingTimer -= delta;
    }

    // Movement direction in world space based on camera yaw
    const forwardVec = new THREE.Vector3(-Math.sin(camYaw), 0, -Math.cos(camYaw));
    const rightVec = new THREE.Vector3(Math.cos(camYaw), 0, -Math.sin(camYaw));

    const moveDir = new THREE.Vector3()
      .addScaledVector(forwardVec, input.forward)
      .addScaledVector(rightVec, input.strafe);

    if (moveDir.lengthSq() > 0.001) {
      moveDir.normalize();
      if (this.state !== 'WALL_STICK' && (!input.isAttacking || this.isMounted)) {
        const targetFacing = Math.atan2(moveDir.x, moveDir.z);
        if (this.state === 'GROUND' || this.isMounted) {
          let diff = targetFacing - this.facingAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turnRate = this.isMounted ? 8.5 : 11.5;
          this.facingAngle += diff * (1 - Math.exp(-turnRate * delta));
        } else {
          this.facingAngle = targetFacing;
        }
      }
    }

    // Biomechanical forward lean calculation based on smooth linear acceleration (zero on grounded foot locomotion for GTA V upright poise)
    const currentHorizVel = new THREE.Vector2(this.velocity.x, this.velocity.z);
    const horizAccel = currentHorizVel.clone().sub(this.prevHorizVel).divideScalar(Math.max(0.001, delta));
    this.prevHorizVel.copy(currentHorizVel);

    const facingFwd = new THREE.Vector2(Math.sin(this.facingAngle), Math.cos(this.facingAngle));
    const forwardAccel = horizAccel.dot(facingFwd);
    const targetLean =
      this.state === 'GROUND' && !this.isMounted
        ? 0
        : THREE.MathUtils.clamp(forwardAccel * 0.008, -0.06, 0.11);
    this.accelForwardLean = THREE.MathUtils.damp(this.accelForwardLean, targetLean, 9, delta);

    // Keep ground turning smooth and planted without abrupt velocity-cutting skid turns
    this.isSkidTurning = false;
    this.skidTurnTimer = 0;

    const currentHorizSpeed = currentHorizVel.length();

    if (moveDir.lengthSq() > 0.05) {
      this.prevMoveDir.copy(moveDir);
    }

    // Dynamic banking into turns: aerodynamic bank in air/swinging/gallop, strictly zero lateral roll on ground foot locomotion
    const maxGroundBank = this.isMounted
      ? 0.22 * Math.min(1, currentHorizSpeed / 24.0)
      : this.state === 'GROUND'
        ? 0
        : 0.34;
    const targetBank = input.isAttacking ? 0 : -input.strafe * maxGroundBank;
    this.bankAngle = THREE.MathUtils.damp(this.bankAngle, targetBank, 12, delta);

    // STATE-SPECIFIC PHYSICS EXECUTION
    switch (this.state) {
      case 'GROUND': {
        this.isDiving = false;
        this.isAirTricking = false;
        this.isPointLaunching = false;
        this.isAcrobaticLeap = false;
        if (this.isSkidTurning) {
          // Controlled friction deceleration while planting foot and pivoting
          this.velocity.x *= 1 - 6.5 * delta;
          this.velocity.z *= 1 - 6.5 * delta;
          this.velocity.y = 0;
          break;
        }

        if (this.isDodging) {
          // Maintain swift acrobatic evasive speed
          const dodgeMult = Math.max(0.4, this.dodgeTimer / this.dodgeDuration);
          this.velocity.x = this.dodgeDir.x * 22.0 * dodgeMult;
          this.velocity.z = this.dodgeDir.z * 22.0 * dodgeMult;
          this.velocity.y = 0;
          break;
        }

        // Parkour Crouch Slide execution
        if (this.isSliding) {
          this.slideTimer -= delta;
          // Low friction glide preserving kinetic momentum
          this.velocity.x *= 1 - 1.25 * delta;
          this.velocity.z *= 1 - 1.25 * delta;

          if (input.jump) {
            // Slide kick spring launch
            this.isSliding = false;
            this.velocity.y = this.jumpForce * 1.35;
            this.state = 'AIR';
            soundEngine.playJump();
            break;
          }
          if (this.slideTimer <= 0) {
            this.isSliding = false;
          }
          break;
        }

        // Progressive organic acceleration & deceleration with physical inertia
        const currentHorizSpeed = Math.sqrt(this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z);
        if (this.isMounted) {
          if (moveDir.lengthSq() > 0.01) {
            const horseHeading = new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
            const targetVel = horseHeading.multiplyScalar(maxSpeed);
            this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVel.x, 5.8, delta);
            this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVel.z, 5.8, delta);
          } else {
            this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, 5.2, delta);
            this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, 5.2, delta);
          }

          if (input.jump) {
            this.velocity.y = 16.2;
            const jumpFwd = new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
            this.velocity.addScaledVector(jumpFwd, input.sprint ? 5.5 : 3.0);
            soundEngine.playJump();
            this.state = 'AIR';
          } else {
            this.velocity.y = -2;
          }
          break;
        }

        if (input.isAttacking) {
          // Subtle fencing footwork without overriding sword lunge momentum or orientation
          if (moveDir.lengthSq() > 0.01) {
            const footworkVel = moveDir.clone().multiplyScalar(maxSpeed * 0.35);
            this.velocity.x = THREE.MathUtils.damp(this.velocity.x, footworkVel.x, 4.5, delta);
            this.velocity.z = THREE.MathUtils.damp(this.velocity.z, footworkVel.z, 4.5, delta);
          } else {
            this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, this.groundFriction * 0.85, delta);
            this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, this.groundFriction * 0.85, delta);
          }
        } else if (moveDir.lengthSq() > 0.01) {
          const targetVel = moveDir.clone().multiplyScalar(maxSpeed);
          const accelRate = this.isWalking ? 8.5 : input.sprint ? 10.5 : 9.5;
          this.velocity.x = THREE.MathUtils.damp(this.velocity.x, targetVel.x, accelRate, delta);
          this.velocity.z = THREE.MathUtils.damp(this.velocity.z, targetVel.z, accelRate, delta);
        } else {
          // Smooth planted deceleration without abrupt snap
          this.velocity.x = THREE.MathUtils.damp(this.velocity.x, 0, this.groundFriction * 1.1, delta);
          this.velocity.z = THREE.MathUtils.damp(this.velocity.z, 0, this.groundFriction * 1.1, delta);
        }

        // Jump: Acrobatic superhero leap with forward arc and tuck
        if (input.jump) {
          this.isAcrobaticLeap = true;
          this.acrobaticLeapTimer = 0.75;
          if (this.isCrouching) {
            this.velocity.y = this.jumpForce * 1.48;
            this.isPointLaunching = true;
            this.pointLaunchTimer = 0.45;
            soundEngine.playPointLaunch();
          } else {
            this.velocity.y = this.jumpForce * (input.sprint ? 1.28 : 1.12);
            // Forward momentum impulse for a graceful forward arc
            const leapBoost = input.sprint ? 8.5 : 5.5;
            if (moveDir.lengthSq() > 0.01) {
              this.velocity.x += moveDir.x * leapBoost;
              this.velocity.z += moveDir.z * leapBoost;
            } else {
              this.velocity.x += forwardVec.x * 4.5;
              this.velocity.z += forwardVec.z * 4.5;
            }
            soundEngine.playJump();
          }
          this.state = 'AIR';
        } else {
          this.velocity.y = -2; // Ground clamp
        }

        // Grapple swing latch from ground edge
        if (input.shadowSwing && !this.activeAnchor) {
          const attached = this.attachShadowTraversal(this.position, forwardVec, city);
          if (attached) {
            this.velocity.y = 10;
          }
        }
        break;
      }

      case 'AIR': {
        // Forward dive pitch during falling is disabled per posture setting; normal jumps stay vertical
        this.isDiving = false;
        // Tricking is only enabled for deliberate Point Launch acrobatics, NOT standard Space jump!
        this.isAirTricking = !this.isMounted && this.isPointLaunching;

        if (this.pointLaunchTimer > 0) {
          this.pointLaunchTimer -= delta;
          if (this.pointLaunchTimer <= 0) this.isPointLaunching = false;
        }

        if (this.acrobaticLeapTimer > 0) {
          this.acrobaticLeapTimer -= delta;
          if (this.acrobaticLeapTimer <= 0) this.isAcrobaticLeap = false;
        }

        if (this.isAirTricking) {
          this.airTrickRotation += delta * 12;
        } else {
          this.airTrickRotation = 0;
        }

        // Gravity & Air drag (streamlined in dive, held gently in air juggle combos)
        if (this.airJuggleTimer > 0) {
          this.airJuggleTimer -= delta;
          if (this.airJuggleTimer <= 0) this.isAirJuggling = false;
          // Hold gentle float altitude during mid-air combo strikes
          this.velocity.y = Math.max(-1.5, Math.min(2.5, this.velocity.y * (1 - 4.5 * delta)));
          this.velocity.x *= 1 - 4.5 * delta;
          this.velocity.z *= 1 - 4.5 * delta;
        } else {
          const currentAirDrag = this.isDiving ? 0.16 : this.airDrag;
          this.velocity.y += this.gravity * delta;
          this.velocity.x *= 1 - currentAirDrag * delta;
          this.velocity.z *= 1 - currentAirDrag * delta;
        }

        // Air steering control
        if (moveDir.lengthSq() > 0.01) {
          this.velocity.addScaledVector(moveDir, (this.isMounted ? 18 : this.isDiving ? 36 : 28) * delta);
        }

        // Plunge dive acceleration when holding sprint in mid-air (unmounted only)
        if (!this.isMounted && input.sprint && this.velocity.y < 0) {
          this.velocity.y += this.gravity * 0.45 * delta;
        }

        // Grapple swing latch if E is held or pressed (unmounted only)
        if (!this.isMounted && input.shadowSwing && !this.activeAnchor) {
          this.attachShadowTraversal(this.position, forwardVec, city);
        }
        break;
      }

      case 'SWINGING': {
        if (!this.activeAnchor) {
          this.state = 'AIR';
          break;
        }

        this.swingTime += delta;

        // Space or releasing swing button releases swing with catapult launch
        if (input.jump || !input.shadowSwing) {
          this.releaseShadowTraversal(true);
          break;
        }

        // Vector from anchor to player
        const toPlayer = this.position.clone().sub(this.activeAnchor.point);
        const currentDist = toPlayer.length();

        // Smoothly reel in cable towards optimal swinging length
        this.activeAnchor.ropeLength = THREE.MathUtils.damp(
          this.activeAnchor.ropeLength,
          this.activeAnchor.targetRopeLength,
          3.5,
          delta
        );

        // Apply natural downward gravitational pull
        this.velocity.y += this.gravity * delta;

        // REALISTIC PENDULUM TENSION & CENTRIPETAL CONSTRAINT
        if (currentDist >= this.activeAnchor.ropeLength * 0.96) {
          const normal = toPlayer.clone().normalize(); // Radial unit vector from anchor to player
          const radialVel = this.velocity.dot(normal);

          // 1. Cable tension constraint: eliminate outward radial velocity
          if (radialVel > 0) {
            this.velocity.sub(normal.clone().multiplyScalar(radialVel));
          }

          // 2. Centripetal acceleration: a_c = v^2 / r directed inward along -normal
          const tangentialVelSq = this.velocity.lengthSq();
          const centripetalAcc = Math.min(65.0, tangentialVelSq / Math.max(10.0, this.activeAnchor.ropeLength));
          this.velocity.addScaledVector(normal, -centripetalAcc * delta);

          // 3. Gravity tension balancing: cancel downward gravity component along rope normal
          if (normal.y < 0) {
            const gravNormalCancel = -this.gravity * normal.y * normal.y;
            this.velocity.y += gravNormalCancel * delta;
          }

          // 4. Heavy momentum pumping along trajectory tangent
          if (input.forward > 0) {
            const tangDir = this.velocity.clone().normalize();
            if (tangDir.lengthSq() > 0.1) {
              this.velocity.addScaledVector(tangDir, 22.0 * this.speedMultiplier * delta);
            } else {
              this.velocity.addScaledVector(forwardVec, 16.0 * this.speedMultiplier * delta);
            }
          }

          // 5. Lateral steering: holding A or D gently curves the pendulum orbit
          if (input.strafe !== 0) {
            this.velocity.addScaledVector(rightVec, input.strafe * 18.0 * delta);
          }

          // 6. Smooth geometric position correction (prevents cable stretching without harsh snaps)
          const excessDist = currentDist - this.activeAnchor.ropeLength;
          if (excessDist > 0.15) {
            const correctedPos = this.activeAnchor.point.clone().addScaledVector(normal, this.activeAnchor.ropeLength);
            this.position.lerp(correctedPos, Math.min(1.0, 14.0 * delta));
          }
        }

        // Update facing direction along horizontal velocity (unless locked during attack)
        if (!input.isAttacking && this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z > 1) {
          this.facingAngle = Math.atan2(this.velocity.x, this.velocity.z);
        }
        break;
      }

      case 'ZIP_TO_WALL': {
        if (!this.zipTarget) {
          this.state = 'AIR';
          break;
        }

        // Shadow Point Launch: pressing Jump before or during arrival catapults forward skyward
        if (input.jump) {
          this.onZipComplete = undefined;
          const launchDir = this.zipTarget.point.clone().sub(this.zipStartPos).normalize();
          this.velocity.copy(launchDir).multiplyScalar(36);
          this.velocity.y = 16;
          this.state = 'AIR';
          this.zipTarget = null;
          this.isPointLaunching = true;
          this.pointLaunchTimer = 0.55;
          this.isAirTricking = true;
          soundEngine.playPointLaunch();
          break;
        }

        this.zipTimer += delta;
        const progress = Math.min(1, this.zipTimer / this.zipDuration);

        // Smooth cubic ease-out acceleration into soft touchdown
        const ease = 1 - Math.pow(1 - progress, 3);
        this.position.lerpVectors(this.zipStartPos, this.zipTarget.point, ease);

        // Organic parabolic arc lift in mid-air
        const dist = this.zipStartPos.distanceTo(this.zipTarget.point);
        const arcLift = Math.sin(progress * Math.PI) * Math.min(4.5, dist * 0.08);
        this.position.y += arcLift;

        // Face towards destination during zip
        const toDest = this.zipTarget.point.clone().sub(this.zipStartPos);
        if (toDest.x * toDest.x + toDest.z * toDest.z > 0.5) {
          this.facingAngle = Math.atan2(toDest.x, toDest.z);
        }

        if (progress >= 1) {
          // Arrived cleanly at target building!
          soundEngine.playShadowTraversalAttach();
          if (this.zipTarget.isRoof) {
            // Firmly and cleanly land ON TOP of the roof — zero clipping
            this.position.set(this.zipTarget.point.x, this.zipTarget.roofY, this.zipTarget.point.z);
            this.prevPosition.copy(this.position);
            this.velocity.set(0, 0, 0);
            this.state = 'GROUND';
            this.isDiving = false;
            this.isAirTricking = false;
            this.isPointLaunching = false;
            this.isAcrobaticLeap = false;
            this.superheroLandingTimer = 0.32;
            soundEngine.playHeavyLanding(0.85);
            this.onLanding?.(16, 'heavy');
          } else {
            // Perch cleanly on wall in wall-stick pose
            this.position.copy(this.zipTarget.point).addScaledVector(this.zipTarget.normal, 0.55);
            this.prevPosition.copy(this.position);
            this.velocity.set(0, 0, 0);
            this.wallNormal = this.zipTarget.normal.clone();
            this.state = 'WALL_STICK';
            this.isDiving = false;
            this.isAirTricking = false;
            this.isPointLaunching = false;
            this.isAcrobaticLeap = false;
            this.facingAngle = Math.atan2(-this.zipTarget.normal.x, -this.zipTarget.normal.z);
          }
          if (this.onZipComplete) {
            this.onZipComplete();
            this.onZipComplete = undefined;
          }
          this.zipTarget = null;
        }
        soundEngine.updateSpeedWind(46);
        return; // Skip standard physics integration while zipping
      }

      case 'SHADOW_STRIKE': {
        if (!this.shadowTraversalStrikeTarget) {
          this.state = 'AIR';
          break;
        }

        this.shadowTraversalStrikeTimer += delta;
        const progress = Math.min(1, this.shadowTraversalStrikeTimer / this.shadowTraversalStrikeDuration);
        const ease = Math.sin((progress * Math.PI) / 2);
        this.position.lerpVectors(this.shadowTraversalStrikeStartPos, this.shadowTraversalStrikeTarget, ease);

        const toDest = this.shadowTraversalStrikeTarget.clone().sub(this.shadowTraversalStrikeStartPos);
        if (toDest.x * toDest.x + toDest.z * toDest.z > 0.5) {
          this.facingAngle = Math.atan2(toDest.x, toDest.z);
        }

        if (progress >= 1) {
          if (this.onShadowTraversalStrikeHit) {
            this.onShadowTraversalStrikeHit();
          }
          this.state = 'GROUND';
          this.velocity.set(toDest.x, 0, toDest.z).normalize().multiplyScalar(9);
          this.superheroLandingTimer = 0.24;
          this.shadowTraversalStrikeTarget = null;
        }
        return;
      }

      case 'VAULTING': {
        this.vaultTimer += delta;
        const p = Math.min(1, this.vaultTimer / Math.max(0.05, this.vaultDuration));
        const easeHoriz = 1 - Math.pow(1 - p, 2);
        this.position.x = THREE.MathUtils.lerp(this.vaultStartPos.x, this.vaultTargetPos.x, easeHoriz);
        this.position.z = THREE.MathUtils.lerp(this.vaultStartPos.z, this.vaultTargetPos.z, easeHoriz);
        this.position.y = THREE.MathUtils.lerp(this.vaultStartPos.y, this.vaultTargetPos.y, p) + Math.sin(p * Math.PI) * this.vaultPeakHeight;
        this.prevPosition.copy(this.position);

        if (this.vaultForwardDir.lengthSq() > 0.01) {
          this.facingAngle = Math.atan2(this.vaultForwardDir.x, this.vaultForwardDir.z);
        }

        if (p >= 1) {
          this.position.copy(this.vaultTargetPos);
          this.prevPosition.copy(this.position);
          const preservedSpeed = Math.max(this.vaultSavedSpeed * 0.92, input.sprint ? 20.0 : 12.5);
          this.velocity.set(this.vaultForwardDir.x * preservedSpeed, 0, this.vaultForwardDir.z * preservedSpeed);
          this.isVaulting = false;
          this.state = 'GROUND';
          this.vaultCooldown = 0.28;
        }
        soundEngine.updateSpeedWind(this.vaultSavedSpeed);
        return;
      }

      case 'WALL_STICK': {
        // Clinging cleanly to vertical skyscraper wall face
        this.velocity.set(0, 0, 0);

        if (this.wallNormal) {
          this.facingAngle = Math.atan2(-this.wallNormal.x, -this.wallNormal.z);

          // Wall climbing / crawling up & down
          if (input.forward > 0) {
            if (input.sprint) {
              this.state = 'WALL_RUN';
              this.wallRunTimer = 0;
            } else {
              this.position.y += this.wallClimbSpeed * delta;
            }
          } else if (input.forward < 0) {
            this.position.y -= this.wallClimbSpeed * delta;
          }

          // Lateral crawling along wall face
          if (input.strafe !== 0) {
            const wallTangent = new THREE.Vector3(-this.wallNormal.z, 0, this.wallNormal.x);
            this.position.addScaledVector(wallTangent, input.strafe * this.wallClimbSpeed * delta);
          }

          // Wall bounce explosive kick-off with Space
          if (input.jump) {
            const bounced = this.triggerWallBounce(city);
            if (bounced) break;
            this.state = 'AIR';
            this.velocity.copy(this.wallNormal).multiplyScalar(20);
            this.velocity.y = 16;
            soundEngine.playJump();
            break;
          }
        } else {
          this.state = 'AIR';
        }
        break;
      }

      case 'WALL_RUN': {
        // High-speed athletic vertical wall sprint
        this.wallRunTimer += delta;
        const runMultiplier = (input.sprint || this.wallRunTimer < 1.0 ? 1.35 : 1.0) * this.speedMultiplier;
        this.velocity.y = Math.max(this.wallRunSpeed * runMultiplier, 18.0, this.velocity.y * (1 - 0.3 * delta));

        // Lateral wall movement & strong inward adhesion (keeps curved cylindrical towers glued cleanly)
        if (this.wallNormal) {
          this.velocity.x = -this.wallNormal.x * 6.5;
          this.velocity.z = -this.wallNormal.z * 6.5;

          const wallTangent = new THREE.Vector3(-this.wallNormal.z, 0, this.wallNormal.x);
          this.velocity.addScaledVector(wallTangent, input.strafe * 14);
          this.facingAngle = Math.atan2(-this.wallNormal.x, -this.wallNormal.z);
        }

        // Leap or bounce off wall with Space
        if (input.jump && this.wallNormal) {
          const bounced = this.triggerWallBounce(city);
          if (bounced) break;
          this.state = 'AIR';
          this.velocity.copy(this.wallNormal).multiplyScalar(22);
          this.velocity.y = 19;
          soundEngine.playJump();
          break;
        }

        // Transition to stick if user pulls back, or air if running out of stamina
        if (input.forward < 0) {
          this.state = 'WALL_STICK';
        } else if (input.forward === 0 && this.wallRunTimer > 2.0) {
          this.state = 'WALL_STICK';
        } else if (this.wallRunTimer > 8.0) {
          this.state = 'AIR';
        }
        break;
      }
    }

    // MULTI-SUBSTEPPING INTEGRATION & CONTINUOUS SWEPT COLLISION
    // Eliminates all tunneling through skyscraper walls and rooftops at high speeds (up to 45m/s)
    const subSteps = 3;
    const subDelta = delta / subSteps;
    let finalCol = {
      pos: this.position.clone(),
      wallNormal: null as THREE.Vector3 | null,
      isGrounded: false,
      roofY: null as number | null,
      vaultCandidate: null as { targetPos: THREE.Vector3; height: number; pushDir: THREE.Vector3 } | null,
    };

    const colRadius = this.isMounted ? 0.85 : 0.65;
    const colHeight = this.isMounted ? 2.3 : 1.8;

    for (let s = 0; s < subSteps; s++) {
      this.prevPosition.copy(this.position);
      this.position.addScaledVector(this.velocity, subDelta);
      const subCol = city.resolveCollision(this.position, this.prevPosition, colRadius, colHeight);
      this.position.copy(subCol.pos);
      if (subCol.isGrounded) finalCol.isGrounded = true;
      finalCol.wallNormal = subCol.wallNormal;
      if (subCol.roofY !== null) finalCol.roofY = subCol.roofY;
      if (subCol.vaultCandidate) finalCol.vaultCandidate = subCol.vaultCandidate;
    }
    const col = finalCol;

    // Trigger automatic Shinobi Rooftop Vault if running/jumping into a climbable obstacle or roof ledge (foot only)
    if (
      !this.isMounted &&
      col.vaultCandidate &&
      this.vaultCooldown <= 0 &&
      !input.isAttacking &&
      !this.isDodging &&
      !this.isSliding &&
      (this.state === 'GROUND' || this.state === 'AIR' || this.state === 'WALL_RUN')
    ) {
      const horizVelDir = currentHorizSpeed > 1.0
        ? new THREE.Vector3(this.velocity.x, 0, this.velocity.z).normalize()
        : new THREE.Vector3(Math.sin(this.facingAngle), 0, Math.cos(this.facingAngle));
      const alignMove = moveDir.lengthSq() > 0.05 ? moveDir.dot(col.vaultCandidate.pushDir) : 0;
      const alignVel = horizVelDir.dot(col.vaultCandidate.pushDir);

      const shouldAutoVault =
        this.state === 'WALL_RUN'
          ? input.forward >= 0
          : (input.forward > 0 || currentHorizSpeed > 5.0) && (alignMove > 0.15 || alignVel > 0.15);

      if (shouldAutoVault) {
        this.isVaulting = true;
        this.state = 'VAULTING';
        this.vaultTimer = 0;
        this.vaultDuration = THREE.MathUtils.clamp(0.24 + col.vaultCandidate.height * 0.04, 0.25, 0.36);
        this.vaultStartPos.copy(this.position);
        this.vaultTargetPos.copy(col.vaultCandidate.targetPos);
        this.vaultPeakHeight = Math.min(0.85, 0.32 + col.vaultCandidate.height * 0.18);
        this.vaultSavedSpeed = Math.max(currentHorizSpeed, input.sprint ? 22.0 : 14.0);
        this.vaultForwardDir.copy(col.vaultCandidate.pushDir).normalize();
        this.facingAngle = Math.atan2(this.vaultForwardDir.x, this.vaultForwardDir.z);
        this.wallNormal = null;
        soundEngine.playVault();
        this.onVaultStart?.();
        return;
      }
    }

    if (col.isGrounded) {
      if (this.state === 'AIR') {
        const dropSpeed = -this.velocity.y;
        // Normal ground jumps (dropSpeed ~14-20 m/s) always land softly upright on feet;
        // landing roll / heavy crouch only trigger after high rooftop drops (>12.5m, dropSpeed >= 24.5).
        if (dropSpeed >= 24.5) {
          if (!this.isMounted && (input.forward > 0 || input.sprint)) {
            // Dynamic Parkour Landing Roll: converts high-altitude vertical drop into forward kinetic momentum
            this.isLandingRolling = true;
            this.landingRollTimer = this.landingRollDuration;
            this.superheroLandingTimer = 0;
            const forwardBoost = Math.min(16.0, Math.abs(this.velocity.y) * 0.42);
            this.velocity.x += Math.sin(this.facingAngle) * forwardBoost;
            this.velocity.z += Math.cos(this.facingAngle) * forwardBoost;
            soundEngine.playLandingRoll();
            this.onLanding?.(dropSpeed, 'roll');
          } else {
            if (!this.isMounted) this.superheroLandingTimer = 0.34;
            soundEngine.playHeavyLanding(Math.min(1.5, dropSpeed / 18));
            this.onLanding?.(dropSpeed, 'heavy');
          }
        } else if (dropSpeed >= 6.0) {
          soundEngine.playFootstep(false, true);
          this.onLanding?.(dropSpeed, 'soft');
        }
      }
      if (!col.wallNormal || this.isMounted) {
        this.state = 'GROUND';
        this.activeAnchor = null;
        this.isDiving = false;
        this.isAirTricking = false;
        this.isPointLaunching = false;
        this.isAcrobaticLeap = false;
        this.velocity.y = Math.max(0, this.velocity.y);
      }
    }

    if (col.wallNormal) {
      this.wallNormal = col.wallNormal.clone();
      const wallHeightAbove = (col.roofY ?? this.position.y + 50) - this.position.y;

      if (this.isMounted) {
        // Warhorse smoothly glances off masonry walls without latching into wall-run
        const dot = this.velocity.dot(col.wallNormal);
        if (dot < 0) {
          this.velocity.sub(col.wallNormal.clone().multiplyScalar(dot));
        }
      } else if (this.state === 'SWINGING') {
        // AUTOMATIC WALL-RUN FROM KAGINAWA SWING:
        // Convert kinetic swinging momentum directly into vertical wall run
        const horizSpeed = Math.sqrt(this.velocity.x * this.velocity.x + this.velocity.z * this.velocity.z);
        this.state = 'WALL_RUN';
        this.wallRunTimer = 0;
        this.activeAnchor = null;
        this.velocity.y = Math.max(22.0, horizSpeed * 1.15 + Math.max(0, this.velocity.y));
        this.facingAngle = Math.atan2(-col.wallNormal.x, -col.wallNormal.z);
        soundEngine.playShadowTraversalAttach();
        soundEngine.playFootstep(true, true);
      } else if (this.state === 'GROUND' || (col.isGrounded && this.state !== 'WALL_RUN' && this.state !== 'WALL_STICK')) {
        // Slide cleanly against wall while running/walking on street, podium roof, or terrace
        const dot = this.velocity.dot(col.wallNormal);
        if (dot < 0) {
          this.velocity.sub(col.wallNormal.clone().multiplyScalar(dot));
        }

        const pushingIntoWall = moveDir.lengthSq() > 0.05 && moveDir.dot(col.wallNormal) < -0.22;
        const wantsWallRun =
          wallHeightAbove > 2.2 &&
          ((pushingIntoWall && (input.sprint || (input.forward > 0 && currentHorizSpeed > 6.5))) ||
            (input.jump && (pushingIntoWall || input.forward > 0)));

        if (wantsWallRun) {
          this.state = 'WALL_RUN';
          this.wallRunTimer = 0;
          this.activeAnchor = null;
          this.velocity.y = Math.max(this.wallRunSpeed, 18.0);
          this.facingAngle = Math.atan2(-col.wallNormal.x, -col.wallNormal.z);
          soundEngine.playShadowTraversalAttach();
          soundEngine.playFootstep(true, true);
        } else if (col.isGrounded) {
          this.state = 'GROUND';
          this.activeAnchor = null;
          this.velocity.y = Math.max(0, this.velocity.y);
        }
      } else if (this.state === 'AIR') {
        // Approaching wall in mid-air: smoothly latch into wall-run if moving forward or swinging into wall
        const incomingDot = this.velocity.dot(col.wallNormal);
        if (input.forward > 0 || input.sprint || incomingDot < -2) {
          this.state = 'WALL_RUN';
          this.wallRunTimer = 0;
          this.velocity.y = Math.max(18, Math.abs(incomingDot) * 1.05 + Math.max(0, this.velocity.y));
        } else {
          this.state = 'WALL_STICK';
        }
        soundEngine.playShadowTraversalAttach();
      }
    } else {
      if (this.state === 'GROUND' && !col.isGrounded) {
        // Curb & stair step-down adhesion probe: snap smoothly to walkable surface within 0.38m below
        // instead of popping into AIR/dive pitch on sidewalks, bridge arches, or stone steps.
        let snappedStepDown = false;
        if (!input.jump && !this.isVaulting && !this.isSliding && !this.isDodging) {
          const stepProbePos = this.position.clone();
          stepProbePos.y -= 0.38;
          const stepCol = city.resolveCollision(stepProbePos, this.position, colRadius, colHeight);
          const dropDist = this.position.y - stepCol.pos.y;
          if (stepCol.isGrounded && dropDist >= -0.05 && dropDist <= 0.42 && (!stepCol.wallNormal || this.isMounted)) {
            this.position.y = stepCol.pos.y;
            this.prevPosition.y = stepCol.pos.y;
            this.velocity.y = 0;
            snappedStepDown = true;
          }
        }
        if (!snappedStepDown) {
          this.state = 'AIR';
        }
      }
      if ((this.state === 'WALL_RUN' || this.state === 'WALL_STICK') && !col.wallNormal) {
        // Vaulted over roof ledge onto the rooftop!
        if (col.roofY !== null && this.position.y >= col.roofY - 2.4) {
          this.position.y = col.roofY;
          if (this.wallNormal) {
            // Step cleanly inward onto the roof floor with forward parkour hop
            this.position.addScaledVector(this.wallNormal, -1.7);
            this.velocity.set(-this.wallNormal.x * 9.5, 3.8, -this.wallNormal.z * 9.5);
          }
          this.prevPosition.copy(this.position);
          this.state = 'GROUND';
          this.superheroLandingTimer = 0.22;
          soundEngine.playJump();
        } else if (this.state === 'WALL_RUN' && this.wallNormal) {
          // Curved cylinder / lateral strafe adhesion probe: re-acquire wall within 0.9m inward
          const probePos = this.position.clone().addScaledVector(this.wallNormal, -0.9);
          const probeCol = city.resolveCollision(probePos, this.position, 0.65, 1.8);
          if (probeCol.wallNormal) {
            this.position.copy(probeCol.pos);
            this.wallNormal = probeCol.wallNormal.clone();
            this.facingAngle = Math.atan2(-this.wallNormal.x, -this.wallNormal.z);
          } else if (probeCol.roofY !== null && this.position.y >= probeCol.roofY - 2.4) {
            this.position.y = probeCol.roofY;
            this.position.addScaledVector(this.wallNormal, -1.7);
            this.velocity.set(-this.wallNormal.x * 9.5, 3.8, -this.wallNormal.z * 9.5);
            this.prevPosition.copy(this.position);
            this.state = 'GROUND';
            this.superheroLandingTimer = 0.22;
            soundEngine.playJump();
          } else {
            this.state = 'AIR';
          }
        } else {
          this.state = 'AIR';
        }
      }
    }

    // --- WORLD BOUNDARY CONTAINMENT & SAFETY FLOOR ---
    // 1. Safety Floor: ensure player never falls through the asphalt ground
    if (this.position.y < this.minFloorY) {
      this.position.y = this.minFloorY;
      if (this.state !== 'WALL_RUN') {
        this.velocity.y = 0;
      }
      if (this.state === 'AIR') {
        this.state = 'GROUND';
        this.isDiving = false;
        this.isAirTricking = false;
        this.isPointLaunching = false;
        this.isAcrobaticLeap = false;
      }
    }

    // 2. High-Altitude Soft Ceiling: prevent flying into outer space over buildings
    const maxSkyAltitude = this.maxSkyAltitude;
    if (this.position.y > maxSkyAltitude) {
      if (this.velocity.y > 0) {
        this.velocity.y = THREE.MathUtils.damp(this.velocity.y, -3.0, 5.0, delta);
      }
      this.velocity.y += this.gravity * 0.65 * delta;
    }

    // 3. Map Boundaries: keep hero within world arena
    const boundHard = this.mapBoundsHalf;
    const boundWarning = Math.max(20.0, boundHard - 17.0);

    // X-axis boundary containment
    if (Math.abs(this.position.x) > boundWarning) {
      const signX = Math.sign(this.position.x);
      const excessX = Math.abs(this.position.x) - boundWarning;
      // Inward aerodynamic drag pushing back into the city
      this.velocity.x -= signX * (25.0 + excessX * 3.0) * delta;

      if (Math.abs(this.position.x) >= boundHard) {
        this.position.x = signX * boundHard;
        this.velocity.x = -signX * Math.max(10.0, Math.abs(this.velocity.x) * 0.5);
        if (this.state === 'SWINGING') {
          this.releaseShadowTraversal(false);
        }
      }
    }

    // Z-axis boundary containment
    if (Math.abs(this.position.z) > boundWarning) {
      const signZ = Math.sign(this.position.z);
      const excessZ = Math.abs(this.position.z) - boundWarning;
      // Inward aerodynamic drag pushing back into the city
      this.velocity.z -= signZ * (25.0 + excessZ * 3.0) * delta;

      if (Math.abs(this.position.z) >= boundHard) {
        this.position.z = signZ * boundHard;
        this.velocity.z = -signZ * Math.max(10.0, Math.abs(this.velocity.z) * 0.5);
        if (this.state === 'SWINGING') {
          this.releaseShadowTraversal(false);
        }
      }
    }

    // Dynamic wind audio update
    soundEngine.updateSpeedWind(this.velocity.length());
  }
}
