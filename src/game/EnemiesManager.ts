/**
 * EnemiesManager: Combat system with 3 distinct player attack types:
 * 1. Martial arts 4-hit melee combo (LMB)
 * 2. Rapid-fire Web Pellets (F)
 * 3. Wide Web Cocoon Net blast (RMB)
 */

import * as THREE from 'three';
import { soundEngine } from './SoundEngine';

export interface BanditRig {
  spine: THREE.Group;
  head: THREE.Group;
  leftUpperArm: THREE.Group;
  leftForearm: THREE.Group;
  rightUpperArm: THREE.Group;
  rightForearm: THREE.Group;
  weapon: THREE.Group;
  leftThigh: THREE.Group;
  leftShin: THREE.Group;
  rightThigh: THREE.Group;
  rightShin: THREE.Group;
  walkPhase: number;
}

export type BanditArchetype = 'bruiser' | 'punk' | 'ninja' | 'merc';

export interface EnemyProjectile {
  mesh: THREE.Mesh | THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  type: 'bullet' | 'shuriken';
  life: number;
  damage: number;
}

export interface Bandit {
  id: number;
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  health: number;
  maxHealth: number;
  state:
    | 'PATROL'
    | 'CHASE'
    | 'ATTACK_PREP'
    | 'ATTACK'
    | 'WEB_WRAPPED'
    | 'KNOCKED_OUT'
    | 'BLINDED'
    | 'STUNNED'
    | 'AIRBORNE_JUGGLE'
    | 'FALLING_OFF_ROOF';
  blindTimer?: number;
  juggleTimer?: number;
  webTimer: number;
  attackTimer: number;
  patrolAngle: number;
  spawnPoint: THREE.Vector3;
  healthBarMesh: THREE.Mesh;
  cocoonMesh: THREE.Mesh;
  archetype: BanditArchetype;
  rig: BanditRig;
  flinchTimer: number;
  hitCooldown: number;
  isAirborne: boolean;
  stumbleTimer: number;
  shootCooldown: number;
  aimTimer: number;
  dodgeCooldown: number;
  dodgeTimer: number;
  dodgeDir: THREE.Vector3;
  flankAngleOffset: number;
  blockCooldown?: number;
  flankDashTimer?: number;
  flankDashCooldown?: number;
  flankDashDir?: THREE.Vector3;
  laserLine?: THREE.Line;
  dangerIndicator: THREE.Mesh;
  awarenessBarMesh?: THREE.Mesh;
  roofBounds?: { minX: number; maxX: number; minZ: number; maxZ: number };
  ringSlotAngle?: number;
  knockoutTimer?: number;
  hitReactionType?: 'slash_h' | 'slash_v' | 'thrust' | 'heavy';
  hitDirection?: THREE.Vector3;
  awareness: number;
  alertState: 'UNAWARE' | 'SUSPICIOUS' | 'ALERT';
  fallTimer?: number;
  fallTriggeredKO?: boolean;
  attackComboPhase?: number;
}

export interface HitSpark {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
  maxLife: number;
  baseScale: number;
}

export interface SlashFlash {
  mesh: THREE.Mesh;
  life: number;
  maxLife: number;
}

export interface WebPellet {
  mesh: THREE.Mesh | THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  life: number;
}

export interface SmokeCloud {
  group: THREE.Group;
  position: THREE.Vector3;
  radius: number;
  life: number;
  maxLife: number;
}

export class EnemiesManager {
  public group: THREE.Group;
  public bandits: Bandit[] = [];
  public sparks: HitSpark[] = [];
  public slashFlashes: SlashFlash[] = [];
  public popups: any[] = [];
  public pellets: WebPellet[] = [];
  public enemyProjectiles: EnemyProjectile[] = [];
  public smokeClouds: SmokeCloud[] = [];

  // Tactical Ring & Dual Attack Token Arbiter (Up to 2 attackers simultaneously)
  public attackTokenIds: number[] = [];
  public get attackTokenBanditId(): number | null {
    return this.attackTokenIds[0] ?? null;
  }
  public attackTokenCooldown = 0;
  private animTime = 0;

  // Katana Parry System
  public isParrying = false;
  public parryTimer = 0;
  public parryDuration = 0.38;
  public parryCooldown = 0;

  private nextId = 1;

  // Shared geometries & materials for procedural 3D combat sparks (No white canvas squares!)
  private sparkGeom = new THREE.SphereGeometry(0.065, 4, 4);
  private sparkGoldMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.95 });
  private sparkCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.95 });
  private sparkWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1.0 });
  private sparkOrangeMat = new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.95 });
  private slashGeom = new THREE.RingGeometry(0.4, 1.25, 16, 1, 0, Math.PI * 0.85);

  constructor() {
    this.group = new THREE.Group();
  }

  public triggerParry(): boolean {
    if (this.parryCooldown > 0) return false;
    this.isParrying = true;
    this.parryTimer = this.parryDuration;
    this.parryCooldown = 0.65;
    soundEngine.playDodgeWhoosh();
    return true;
  }

  public spawnHitSparks(pos: THREE.Vector3, dir?: THREE.Vector3, isBlock = false, isHeavy = false) {
    const count = isHeavy ? 22 : isBlock ? 16 : 10;
    const baseDir = dir ? dir.clone().normalize() : new THREE.Vector3(0, 0.5, 0);

    for (let i = 0; i < count; i++) {
      const mat = isBlock
        ? (i % 2 === 0 ? this.sparkWhiteMat : this.sparkGoldMat)
        : (i % 3 === 0 ? this.sparkCyanMat : i % 3 === 1 ? this.sparkGoldMat : this.sparkOrangeMat);

      const mesh = new THREE.Mesh(this.sparkGeom, mat);
      const spawnPos = pos.clone().add(new THREE.Vector3(
        (Math.random() - 0.5) * 0.3,
        0.75 + (Math.random() - 0.5) * 0.4,
        (Math.random() - 0.5) * 0.3
      ));
      mesh.position.copy(spawnPos);
      const baseScale = 0.6 + Math.random() * 0.9;
      mesh.scale.setScalar(baseScale);
      this.group.add(mesh);

      const vel = new THREE.Vector3(
        (Math.random() - 0.5) * 2,
        Math.random() * 1.5 + 0.4,
        (Math.random() - 0.5) * 2
      );
      if (dir && !isBlock) {
        vel.addScaledVector(baseDir, 2.5);
      }
      vel.normalize().multiplyScalar(isHeavy ? 14 + Math.random() * 8 : isBlock ? 11 + Math.random() * 6 : 8 + Math.random() * 6);

      const life = 0.22 + Math.random() * 0.18;
      this.sparks.push({
        mesh,
        velocity: vel,
        life,
        maxLife: life,
        baseScale,
      });
    }

    if (isHeavy) {
      const slashMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const slashMesh = new THREE.Mesh(this.slashGeom, slashMat);
      slashMesh.position.copy(pos).add(new THREE.Vector3(0, 0.95, 0));
      slashMesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      this.group.add(slashMesh);
      this.slashFlashes.push({
        mesh: slashMesh,
        life: 0.15,
        maxLife: 0.15,
      });
    }
  }

  // Backward-compatible method redirecting directly to 3D procedural sparks (no text planes!)
  public spawnComicPopup(pos: THREE.Vector3, word = '') {
    const isBlock = word === 'BLOCK!' || word === 'PARRY!' || word === 'CLANG!' || word === 'DEFLECT!';
    const isHeavy = word === 'CYCLONE!' || word === 'UPPERCUT!' || word === 'EXECUTE!' || word === 'GUILLOTINE!' || word === 'SPIRAL-BLADE!';
    this.spawnHitSparks(pos, undefined, isBlock, isHeavy);
  }

  public spawnBandit(
    x: number,
    y: number,
    z: number,
    bounds?: { minX: number; maxX: number; minZ: number; maxZ: number }
  ): Bandit {
    const banditGroup = new THREE.Group();
    banditGroup.position.set(x, y, z);

    // Pick 1 of 4 Marvel Rogues Gallery Archetypes
    const archetypes: BanditArchetype[] = ['bruiser', 'punk', 'ninja', 'merc'];
    const archetype = archetypes[Math.floor(Math.random() * archetypes.length)];

    let maxHealth = 100;
    let vestColor = 0x334155;
    let pantsColor = 0x1e293b;
    let skinColor = 0xd97706;
    let scaleVal = 1.0;

    if (archetype === 'bruiser') {
      maxHealth = 180;
      vestColor = 0x18181b; // Heavy biker leather
      pantsColor = 0x27272a;
      skinColor = 0xf59e0b;
      scaleVal = 1.18; // Massive imposing frame
    } else if (archetype === 'punk') {
      maxHealth = 120;
      vestColor = 0x7c2d12; // Rust denim jacket
      pantsColor = 0x0f172a;
      skinColor = 0xfbbf24;
      scaleVal = 0.98;
    } else if (archetype === 'ninja') {
      maxHealth = 130;
      vestColor = 0x0f172a; // Midnight stealth gi
      pantsColor = 0x020617;
      skinColor = 0x1e293b; // Ninja cowl
      scaleVal = 0.95;
    } else {
      // merc (Tactical Sable/Roxxon contractor)
      maxHealth = 160;
      vestColor = 0x334155; // High-tech tactical Kevlar
      pantsColor = 0x1e293b;
      skinColor = 0xf59e0b;
      scaleVal = 1.05;
    }

    const vestMat = new THREE.MeshStandardMaterial({ color: vestColor, roughness: 0.65, metalness: 0.2 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.45 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.85 });

    // Hips Root
    const hips = new THREE.Group();
    hips.position.y = 0.88 * scaleVal;
    banditGroup.add(hips);

    // Spine & Torso
    const spine = new THREE.Group();
    hips.add(spine);

    const chestW = archetype === 'bruiser' ? 0.62 : 0.50;
    const torsoMesh = new THREE.Mesh(new THREE.BoxGeometry(chestW, 0.65, 0.34), vestMat);
    torsoMesh.position.y = 0.32;
    torsoMesh.castShadow = true;
    spine.add(torsoMesh);

    // Merc tactical chest plate or Bruiser belt buckle
    if (archetype === 'merc') {
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.45, 0.08), metalMat);
      plate.position.set(0, 0.35, 0.16);
      spine.add(plate);
    } else if (archetype === 'bruiser') {
      const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 10), metalMat);
      belt.position.y = 0.02;
      spine.add(belt);
    }

    // Anatomical Neck connecting into torso
    const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 0.14, 8), skinMat);
    neckMesh.position.y = 0.58;
    spine.add(neckMesh);

    // Head Group & Sculpted Cranium
    const head = new THREE.Group();
    head.position.y = 0.70;
    spine.add(head);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.165, 12, 12), skinMat);
    headMesh.scale.set(0.92, 1.08, 1.0);
    headMesh.castShadow = true;
    head.add(headMesh);

    // Sculpted superhero comic chin & jawline
    const chinMesh = new THREE.Mesh(new THREE.ConeGeometry(0.10, 0.13, 6), skinMat);
    chinMesh.rotation.x = Math.PI;
    chinMesh.position.set(0, -0.07, 0.05);
    head.add(chinMesh);

    // 3D FACIAL FEATURES: Eyes with white sclera, dark irises, and angry furrowed brows
    const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.1 });
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
    const browMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

    for (const side of [-1, 1]) {
      // White eye sphere
      const eyeWhite = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), eyeWhiteMat);
      eyeWhite.position.set(side * 0.065, 0.02, 0.145);
      head.add(eyeWhite);

      // Dark pupil / iris staring aggressively forward
      const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 6), pupilMat);
      pupil.position.set(side * 0.065, 0.02, 0.168);
      head.add(pupil);

      // Furrowed thick angry eyebrow angled down to center
      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.022, 0.04), browMat);
      brow.position.set(side * 0.065, 0.055, 0.155);
      brow.rotation.z = side * -0.25;
      head.add(brow);

      // 3D Ear on left and right side of head
      const ear = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.065, 0.04), skinMat);
      ear.position.set(side * 0.165, 0.01, 0);
      head.add(ear);
    }

    // 3D SCULPTED NOSE with bridge and nostril base
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.075, 4), skinMat);
    nose.rotation.x = -Math.PI / 2.3;
    nose.position.set(0, -0.01, 0.18);
    head.add(nose);

    // 3D SCULPTED MOUTH: Snarling grimace showing white clenched teeth line
    const mouthCavity = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.032, 0.02),
      new THREE.MeshBasicMaterial({ color: 0x450a0a })
    );
    mouthCavity.position.set(0, -0.07, 0.152);
    head.add(mouthCavity);

    const teeth = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.015, 0.022),
      new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    );
    teeth.position.set(0, -0.065, 0.156);
    head.add(teeth);

    // Archetype-specific headgear & face accessories
    if (archetype === 'bruiser') {
      // Shaved head with flat leather biker cap & heavy jaw stubble
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.08, 10), vestMat);
      cap.position.y = 0.15;
      head.add(cap);
    } else if (archetype === 'punk') {
      // Neon Magenta punk mohawk & red bandana
      const mohawk = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 0.18, 0.34),
        new THREE.MeshStandardMaterial({ color: 0xec4899, emissive: 0xbe185d, emissiveIntensity: 0.5 })
      );
      mohawk.position.set(0, 0.18, 0);
      head.add(mohawk);
      const bandana = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 0.22), new THREE.MeshStandardMaterial({ color: 0xef4444 }));
      bandana.position.set(0, -0.08, 0.05);
      head.add(bandana);
    } else if (archetype === 'ninja') {
      // Ninja assassin cowl with glowing crimson ocular visor
      const cowl = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 10), vestMat);
      head.add(cowl);
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 0.05, 0.04),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      visor.position.set(0, 0.02, 0.18);
      head.add(visor);
    } else {
      // Merc ballistic combat helmet with night-vision monocle
      const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), metalMat);
      helmet.position.y = 0.04;
      head.add(helmet);
      const optic = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.04, 0.12, 8),
        new THREE.MeshBasicMaterial({ color: 0x06b6d4 })
      );
      optic.rotation.x = Math.PI / 2;
      optic.position.set(0.08, 0.05, 0.22);
      head.add(optic);
    }

    // Left Arm Hierarchy with Shoulder & Elbow Cap
    const leftUpperArm = new THREE.Group();
    leftUpperArm.position.set(chestW * 0.55 + 0.04, 0.55, 0);
    spine.add(leftUpperArm);
    const lDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 8), vestMat);
    leftUpperArm.add(lDeltoid);
    const lBicep = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.26, 8), skinMat);
    lBicep.position.y = -0.13;
    leftUpperArm.add(lBicep);

    const lElbow = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), vestMat);
    lElbow.position.set(0, -0.26, -0.015);
    leftUpperArm.add(lElbow);

    const leftForearm = new THREE.Group();
    leftForearm.position.y = -0.26;
    leftUpperArm.add(leftForearm);
    const lForearmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.24, 8), skinMat);
    lForearmMesh.position.y = -0.12;
    leftForearm.add(lForearmMesh);

    // Fist with individual thumb and knuckles
    const lFist = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), metalMat);
    lFist.position.y = -0.25;
    leftForearm.add(lFist);
    const lThumb = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.015, 0.06, 6), skinMat);
    lThumb.position.set(0.045, -0.24, 0.02);
    lThumb.rotation.z = 0.55;
    leftForearm.add(lThumb);

    // Right Arm Hierarchy & Weapon
    const rightUpperArm = new THREE.Group();
    rightUpperArm.position.set(-(chestW * 0.55 + 0.04), 0.55, 0);
    spine.add(rightUpperArm);
    const rDeltoid = new THREE.Mesh(new THREE.SphereGeometry(0.088, 8, 8), vestMat);
    rightUpperArm.add(rDeltoid);
    const rBicep = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.26, 8), skinMat);
    rBicep.position.y = -0.13;
    rightUpperArm.add(rBicep);

    const rElbow = new THREE.Mesh(new THREE.SphereGeometry(0.065, 6, 6), vestMat);
    rElbow.position.set(0, -0.26, -0.015);
    rightUpperArm.add(rElbow);

    const rightForearm = new THREE.Group();
    rightForearm.position.y = -0.26;
    rightUpperArm.add(rightForearm);
    const rForearmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.24, 8), skinMat);
    rForearmMesh.position.y = -0.12;
    rightForearm.add(rForearmMesh);

    // Right Hand & Weapon
    const weapon = new THREE.Group();
    weapon.position.y = -0.24;
    rightForearm.add(weapon);

    const rFist = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), metalMat);
    weapon.add(rFist);

    // Glowing red danger indicator on weapon tip for telegraphed combat windups
    const dangerIndicator = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0 })
    );
    dangerIndicator.position.set(0, 0.45, 0.1);
    weapon.add(dangerIndicator);

    if (archetype === 'bruiser') {
      // Heavy spiked knuckle dusters
      const knuckle = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.12), metalMat);
      weapon.add(knuckle);
    } else if (archetype === 'punk') {
      // Spiked baseball bat
      const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.07, 0.85, 8), new THREE.MeshStandardMaterial({ color: 0x92400e }));
      bat.rotation.x = Math.PI / 3;
      bat.position.set(0, 0.15, 0.25);
      weapon.add(bat);
    } else if (archetype === 'ninja') {
      // Ninja Ninjato Katana
      const swordHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.22, 6), metalMat);
      weapon.add(swordHilt);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.75, 0.05), metalMat);
      blade.position.y = 0.42;
      weapon.add(blade);
    } else {
      // Merc Tactical Carbine Assault Rifle with underbarrel red laser sight
      const rifle = new THREE.Group();
      const rifleBody = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.65), metalMat);
      rifleBody.position.set(0, 0.05, 0.15);
      rifle.add(rifleBody);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.35, 8), metalMat);
      barrel.rotation.x = Math.PI / 2;
      barrel.position.set(0, 0.08, 0.55);
      rifle.add(barrel);
      const mag = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.18, 0.10), metalMat);
      mag.position.set(0, -0.09, 0.18);
      mag.rotation.x = -0.2;
      rifle.add(mag);
      rifle.rotation.x = Math.PI / 3.5;
      weapon.add(rifle);
    }

    // Legs Rigging with Sculpted Knee Pads & Boots
    const legW = chestW * 0.28;
    const leftThigh = new THREE.Group();
    leftThigh.position.set(legW, 0, 0);
    hips.add(leftThigh);
    const lThighMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.38, 8), pantsMat);
    lThighMesh.position.y = -0.19;
    lThighMesh.castShadow = true;
    leftThigh.add(lThighMesh);

    const lKneePad = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 8), vestMat);
    lKneePad.position.set(0, -0.38, 0.035);
    leftThigh.add(lKneePad);

    const leftShin = new THREE.Group();
    leftShin.position.y = -0.38;
    leftThigh.add(leftShin);
    const lShinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.36, 8), pantsMat);
    lShinMesh.position.y = -0.18;
    lShinMesh.castShadow = true;
    leftShin.add(lShinMesh);
    const lBoot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.22), bootMat);
    lBoot.position.set(0, -0.34, 0.04);
    leftShin.add(lBoot);
    const lSole = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, 0.24), new THREE.MeshBasicMaterial({ color: 0x09090b }));
    lSole.position.set(0, -0.40, 0.04);
    leftShin.add(lSole);

    const rightThigh = new THREE.Group();
    rightThigh.position.set(-legW, 0, 0);
    hips.add(rightThigh);
    const rThighMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 0.38, 8), pantsMat);
    rThighMesh.position.y = -0.19;
    rThighMesh.castShadow = true;
    rightThigh.add(rThighMesh);

    const rKneePad = new THREE.Mesh(new THREE.SphereGeometry(0.082, 8, 8), vestMat);
    rKneePad.position.set(0, -0.38, 0.035);
    rightThigh.add(rKneePad);

    const rightShin = new THREE.Group();
    rightShin.position.y = -0.38;
    rightThigh.add(rightShin);
    const rShinMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.36, 8), pantsMat);
    rShinMesh.position.y = -0.18;
    rShinMesh.castShadow = true;
    rightShin.add(rShinMesh);
    const rBoot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 0.22), bootMat);
    rBoot.position.set(0, -0.34, 0.04);
    rightShin.add(rBoot);
    const rSole = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.03, 0.24), new THREE.MeshBasicMaterial({ color: 0x09090b }));
    rSole.position.set(0, -0.40, 0.04);
    rightShin.add(rSole);

    // Health Bar Billboard over head
    const hbCanvas = document.createElement('canvas');
    hbCanvas.width = 128;
    hbCanvas.height = 16;
    const hbCtx = hbCanvas.getContext('2d')!;
    hbCtx.fillStyle = '#dc2626';
    hbCtx.fillRect(0, 0, 128, 16);
    const hbTex = new THREE.CanvasTexture(hbCanvas);

    const healthBarMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.16),
      new THREE.MeshBasicMaterial({ map: hbTex, side: THREE.DoubleSide, transparent: true, depthWrite: false })
    );
    healthBarMesh.position.set(0, 1.95 * scaleVal, 0);
    banditGroup.add(healthBarMesh);

    // Titanium Wire Snare / Stun Bola Binding Mesh
    const cocoonMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      metalness: 0.85,
      wireframe: true,
      transparent: true,
      opacity: 0.9,
    });
    const cocoonMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.52 * scaleVal, 0.52 * scaleVal, 1.95 * scaleVal, 12), cocoonMat);
    cocoonMesh.position.set(0, 0.95 * scaleVal, 0);
    cocoonMesh.visible = false;
    banditGroup.add(cocoonMesh);

    // Merc Red Laser Sight Line
    let laserLine: THREE.Line | undefined;
    if (archetype === 'merc') {
      const laserGeom = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 25),
      ]);
      const laserMat = new THREE.LineBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0,
      });
      laserLine = new THREE.Line(laserGeom, laserMat);
      laserLine.visible = false;
      this.group.add(laserLine);
    }

    this.group.add(banditGroup);

    const rig: BanditRig = {
      spine,
      head,
      leftUpperArm,
      leftForearm,
      rightUpperArm,
      rightForearm,
      weapon,
      leftThigh,
      leftShin,
      rightThigh,
      rightShin,
      walkPhase: Math.random() * Math.PI * 2,
    };

    // Diegetic Stealth Awareness Diamond (Hidden when UNAWARE, Amber when SUSPICIOUS, Red flash when ALERT)
    const awarenessBarMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.14, 0),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0 })
    );
    awarenessBarMesh.position.set(0, 2.28 * scaleVal, 0);
    awarenessBarMesh.visible = false;
    banditGroup.add(awarenessBarMesh);

    const bandit: Bandit = {
      id: this.nextId++,
      mesh: banditGroup,
      position: new THREE.Vector3(x, y, z),
      velocity: new THREE.Vector3(),
      health: maxHealth,
      maxHealth,
      state: 'PATROL',
      webTimer: 0,
      attackTimer: 0,
      patrolAngle: Math.random() * Math.PI * 2,
      spawnPoint: new THREE.Vector3(x, y, z),
      healthBarMesh,
      cocoonMesh,
      archetype,
      rig,
      flinchTimer: 0,
      hitCooldown: 0,
      isAirborne: false,
      stumbleTimer: 0,
      shootCooldown: 1.5 + Math.random() * 2,
      aimTimer: 0,
      dodgeCooldown: 1.0 + Math.random() * 2,
      dodgeTimer: 0,
      dodgeDir: new THREE.Vector3(),
      flankAngleOffset: (Math.random() - 0.5) * 1.2,
      blockCooldown: 0,
      flankDashTimer: 0,
      flankDashCooldown: 2.0 + Math.random() * 3.0,
      flankDashDir: new THREE.Vector3(),
      laserLine,
      dangerIndicator,
      awarenessBarMesh,
      roofBounds: bounds || { minX: x - 14, maxX: x + 14, minZ: z - 14, maxZ: z + 14 },
      awareness: 0,
      alertState: 'UNAWARE',
      attackComboPhase: 0,
    };
    this.bandits.push(bandit);
    return bandit;
  }

  /**
   * Shinobi Kaginawa Grapple-Yank:
   * Fires steel grapple line to enemy's chest, staggering and yanking them
   * directly across the rooftop towards the Shadow Ninja for combo setups!
   */
  public pullBanditTowardsPlayer(
    playerPos: THREE.Vector3,
    lookDir: THREE.Vector3
  ): { targetBandit: Bandit; startPos: THREE.Vector3 } | null {
    const target = this.findTargetEnemy(playerPos, lookDir, 32, 0.45);
    if (!target) return null;

    const startPos = target.position.clone();
    target.state = 'WEB_WRAPPED';
    target.webTimer = 1.35; // Brief wire snare stun
    target.cocoonMesh.visible = true;

    // Pull impulse towards Shadow Ninja
    const toPlayer = playerPos.clone().sub(target.position);
    const horizDist = Math.sqrt(toPlayer.x * toPlayer.x + toPlayer.z * toPlayer.z);
    toPlayer.normalize();

    // Stumble velocity pulled right in front of the shinobi
    const pullSpeed = Math.min(22, Math.max(12, horizDist * 1.6));
    target.velocity.set(toPlayer.x * pullSpeed, 3.8, toPlayer.z * pullSpeed);
    target.flinchTimer = 0.8;
    target.health = Math.max(0, target.health - 15);

    soundEngine.playWebShoot();
    soundEngine.playPunch(2);
    this.spawnComicPopup(target.position, 'GRAPPLE-YANK!');
    this.updateBanditHealthBar(target);

    return { targetBandit: target, startPos };
  }

  // --- TARGET ACQUISITION FOR WEB-STRIKE (RMB) ---
  public findBestTargetForWebStrike(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    maxDist = 38
  ): Bandit | null {
    let bestBandit: Bandit | null = null;
    let bestScore = -999;
    const normLook = lookDir.clone().normalize();

    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT') continue;
      const toBandit = b.position.clone().add(new THREE.Vector3(0, 1.2, 0)).sub(origin);
      const dist = toBandit.length();
      if (dist > maxDist || dist < 1.2) continue;

      toBandit.normalize();
      const dot = normLook.dot(toBandit);
      // Within forward 70-degree cone
      if (dot > 0.35) {
        const score = dot * 2.2 - dist / maxDist;
        if (score > bestScore) {
          bestScore = score;
          bestBandit = b;
        }
      }
    }
    return bestBandit;
  }

  // --- ATTACK: 3 COMBO SERIES x 5 STRIKES (15 UNIQUE STRIKES) WITH ACTIVE ENEMY RESISTANCE ---
  public performComboStrike(
    playerPos: THREE.Vector3,
    playerAngle: number,
    seriesIndex: number,
    strikeIndex: number
  ): { hitCount: number; defeatedCount: number; blockedCount: number; launchedBandit: Bandit | null } {
    let hitCount = 0;
    let defeatedCount = 0;
    let blockedCount = 0;
    let launchedBandit: Bandit | null = null;

    const series = seriesIndex % 3;
    const step = strikeIndex % 5;

    // Series configurations:
    // Series 0: Katana Master
    // Series 1: Wushu Mixed Martial Arts
    // Series 2: Acrobatic Aerial Spins
    const configSeries = [
      {
        damages: [65, 80, 70, 75, 95],
        words: ['IAI-SLASH!', 'CLEAVE!', 'KESAGIRI!', 'TSUKI!', 'CYCLONE!'],
        ranges: [4.2, 4.6, 4.3, 4.8, 4.6],
        cones: [150, 95, 110, 60, 360],
        isBlade: true,
      },
      {
        damages: [42, 52, 48, 58, 88],
        words: ['PALM!', 'TIGER-KNEE!', 'SWEEP!', 'BACKFIST!', 'UPPERCUT!'],
        ranges: [3.9, 4.2, 4.3, 4.0, 4.4],
        cones: [100, 85, 180, 120, 90],
        isBlade: false,
      },
      {
        damages: [50, 62, 68, 58, 98],
        words: ['AXE-KICK!', 'TORNADO!', 'SOMERSAULT!', 'HELICOPTER!', 'SPIRAL-BLADE!'],
        ranges: [4.2, 4.5, 4.4, 4.6, 5.0],
        cones: [90, 160, 100, 360, 360],
        isBlade: step === 4,
      },
    ];

    const currentConfig = configSeries[series];
    const damage = currentConfig.damages[step];
    const word = currentConfig.words[step];
    const hitRadius = currentConfig.ranges[step];
    const coneAngle = currentConfig.cones[step];
    const isBlade = currentConfig.isBlade || (series === 2 && step === 4);

    const playerFwd = new THREE.Vector3(Math.sin(playerAngle), 0, Math.cos(playerAngle)).normalize();
    const playerRight = new THREE.Vector3(-playerFwd.z, 0, playerFwd.x);

    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT' || b.state === 'FALLING_OFF_ROOF') continue;
      const dist = playerPos.distanceTo(b.position);
      if (dist > hitRadius) continue;

      const rawKnock = b.position.clone().sub(playerPos);
      const horizDist = Math.max(0.1, Math.sqrt(rawKnock.x * rawKnock.x + rawKnock.z * rawKnock.z));
      const pushDir = new THREE.Vector3(rawKnock.x / horizDist, 0, rawKnock.z / horizDist);

      // Check angular cone
      if (coneAngle < 360) {
        const dot = playerFwd.dot(pushDir);
        const minDot = Math.cos((coneAngle * 0.5 * Math.PI) / 180);
        if (dot < minDot) continue;
      }

      if (b.hitCooldown > 0) continue;
      b.hitCooldown = 0.20;
      b.awareness = 1;
      b.alertState = 'ALERT';
      this.alertNearbyBandits(b.position, 22);

      hitCount++;
      const massMult = b.archetype === 'bruiser' ? 0.75 : b.archetype === 'punk' ? 1.15 : 1.0;

      // --- ACTIVE ENEMY RESISTANCE: PARRIES & BLOCKS ---
      // Bandits facing player have a 30-42% chance to block incoming frontal attacks
      const toPlayer = playerPos.clone().sub(b.position).setY(0).normalize();
      const banditFacing = new THREE.Vector3(Math.sin(b.mesh.rotation.y), 0, Math.cos(b.mesh.rotation.y));
      const isFacingPlayer = banditFacing.dot(toPlayer) > -0.2;
      const canBlock =
        isFacingPlayer &&
        b.state !== 'WEB_WRAPPED' &&
        b.state !== 'BLINDED' &&
        b.state !== 'STUNNED' &&
        (!b.blockCooldown || b.blockCooldown <= 0);

      const blockChance = b.archetype === 'ninja' ? 0.42 : b.archetype === 'merc' ? 0.38 : 0.30;
      const didBlock = canBlock && Math.random() < blockChance && step < 3; // Tsuki piercing thrust & 5th finisher break guard!

      if (didBlock) {
        blockedCount++;
        b.blockCooldown = 1.8;
        b.flinchTimer = 0.25;
        // Absorbs 70% of damage
        const blockedDamage = Math.floor(damage * 0.30);
        b.health -= Math.max(8, blockedDamage);
        b.velocity.set(pushDir.x * 3.5 * massMult, 0, pushDir.z * 3.5 * massMult);
        soundEngine.playKatanaParry();
        this.spawnComicPopup(b.position, 'BLOCK!');

        // Trigger a counter-flank tactical reposition
        b.flankDashTimer = 0.25;
        const flankSign = Math.random() < 0.5 ? 1 : -1;
        b.flankDashDir = new THREE.Vector3(-toPlayer.z * flankSign, 0, toPlayer.x * flankSign).normalize();
      } else {
        // Full unblocked strike
        const maxDamagePerHit = Math.floor(b.maxHealth * 0.45);
        b.health -= Math.min(damage, maxDamagePerHit);
        b.flinchTimer = step === 4 ? 0.85 : step === 3 ? 0.72 : 0.55;
        b.hitReactionType = step === 0 ? 'slash_h' : step === 1 ? 'slash_v' : step === 2 ? 'slash_h' : step === 3 ? 'thrust' : 'heavy';
        b.hitDirection = pushDir.clone();

        // Apply physical knockback impulse
        if (series === 0) {
          // Katana Series
          if (step === 0) {
            b.velocity.set((pushDir.x * 11 + playerRight.x * 4) * massMult, 0.8, (pushDir.z * 11 + playerRight.z * 4) * massMult);
          } else if (step === 1) {
            b.velocity.set(pushDir.x * 12 * massMult, -3.5, pushDir.z * 12 * massMult);
          } else if (step === 2) {
            b.velocity.set((pushDir.x * 12 - playerRight.x * 4) * massMult, 1.4, (pushDir.z * 12 - playerRight.z * 4) * massMult);
          } else if (step === 3) {
            // 4th STRIKE (Morote-Tsuki): Pure horizontal piercing thrust with heavy linear knockback!
            b.velocity.set(pushDir.x * 17.5 * massMult, 0.6, pushDir.z * 17.5 * massMult);
            this.spawnHitSparks(b.position, pushDir, true, true);
          } else {
            // 5th STRIKE (360 Cyclone Finisher)
            b.velocity.set(pushDir.x * 16.5 * massMult, 2.8, pushDir.z * 16.5 * massMult);
            this.spawnHitSparks(b.position, pushDir, true, true);
          }
        } else if (series === 1) {
          // Wushu Series
          if (step === 4) {
            // Rising Dragon Uppercut
            b.velocity.set(pushDir.x * 12 * massMult, 8.5, pushDir.z * 12 * massMult);
          } else if (step === 2) {
            // Low Snake Sweep
            b.velocity.set(pushDir.x * 10 * massMult, 0.2, pushDir.z * 10 * massMult);
          } else {
            b.velocity.set(pushDir.x * (8 + step * 2) * massMult, 1.2, pushDir.z * (8 + step * 2) * massMult);
          }
        } else {
          // Acrobatic Series
          if (step === 0) {
            // Axe Kick
            b.velocity.set(pushDir.x * 10 * massMult, -4.5, pushDir.z * 10 * massMult);
          } else if (step === 4) {
            // Corkscrew Spiral Blade
            b.velocity.set(pushDir.x * 18 * massMult, 4.0, pushDir.z * 18 * massMult);
          } else {
            b.velocity.set(pushDir.x * 13 * massMult, 2.5, pushDir.z * 13 * massMult);
          }
        }

        if (isBlade) {
          soundEngine.playSwordSlash();
          if (step === 3) soundEngine.playPunch(2);
        } else {
          soundEngine.playPunch(step === 4 ? 3 : 2);
        }
        this.spawnComicPopup(b.position, step === 3 ? 'IMPALE!' : word);
      }

      if (b.health <= 0) {
        b.health = 0;
        b.state = 'KNOCKED_OUT';
        b.knockoutTimer = 0;
        defeatedCount++;
        soundEngine.playDefeat();
        b.healthBarMesh.visible = false;
        if (b.laserLine) b.laserLine.visible = false;
        if (b.dangerIndicator) (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
      }
      this.updateBanditHealthBar(b);
    }
    return { hitCount, defeatedCount, blockedCount, launchedBandit };
  }

  // --- BACKWARD-COMPATIBLE WRAPPERS ---
  public performKatanaSlash(
    playerPos: THREE.Vector3,
    playerAngle: number,
    stanceIndex: number
  ): { hitCount: number; defeatedCount: number } {
    const res = this.performComboStrike(playerPos, playerAngle, 0, stanceIndex % 5);
    return { hitCount: res.hitCount, defeatedCount: res.defeatedCount };
  }

  public performMeleeCombo(
    playerPos: THREE.Vector3,
    playerAngle: number,
    comboIndex: number,
    isAirStrike = false
  ): { hitCount: number; defeatedCount: number } {
    if (isAirStrike) {
      return this.performFinisher(playerPos, playerAngle, 0);
    }
    const res = this.performComboStrike(playerPos, playerAngle, 1, comboIndex % 5);
    return { hitCount: res.hitCount, defeatedCount: res.defeatedCount };
  }

  // --- ATTACK: 2 FINISHER EXECUTIONS ---
  public performFinisher(
    playerPos: THREE.Vector3,
    playerAngle: number,
    finisherIndex: number
  ): { hitCount: number; defeatedCount: number } {
    let hitCount = 0;
    let defeatedCount = 0;

    const variant = finisherIndex % 2;
    const damages = [95, 115];
    const words = ['GUILLOTINE!', 'EXECUTE!'];
    const damage = damages[variant];
    const word = words[variant];
    const hitRadius = 5.2;

    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT') continue;
      const dist = playerPos.distanceTo(b.position);
      if (dist < hitRadius) {
        if (b.hitCooldown > 0) continue;
        b.hitCooldown = 0.35;

        hitCount++;
        b.health -= damage;
        b.flinchTimer = 0.85;

        const rawKnock = b.position.clone().sub(playerPos);
        const horizDist = Math.max(0.1, Math.sqrt(rawKnock.x * rawKnock.x + rawKnock.z * rawKnock.z));
        const pushDir = new THREE.Vector3(rawKnock.x / horizDist, 0, rawKnock.z / horizDist);

        if (variant === 0) {
          b.velocity.set(pushDir.x * 14, -8, pushDir.z * 14);
        } else {
          b.velocity.set(pushDir.x * 16, 2, pushDir.z * 16);
        }

        soundEngine.playSwordSlash();
        soundEngine.playPunch(3);
        this.spawnComicPopup(b.position, word);

        if (b.health <= 0) {
          b.health = 0;
          b.state = 'KNOCKED_OUT';
          b.knockoutTimer = 0;
          defeatedCount++;
          soundEngine.playDefeat();
          b.healthBarMesh.visible = false;
          if (b.laserLine) b.laserLine.visible = false;
          if (b.dangerIndicator) (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
        }
        this.updateBanditHealthBar(b);
      }
    }
    return { hitCount, defeatedCount };
  }

  // --- MARVEL'S SPIDER-MAN AERIAL COMBAT & AIR JUGGLE SYSTEM ---
  public performAirComboStrike(
    playerPos: THREE.Vector3,
    playerAngle: number,
    airStep: number
  ): { hitCount: number; defeatedCount: number; isAirSlam: boolean; hitBandit: Bandit | null } {
    let hitCount = 0;
    let defeatedCount = 0;
    const isAirSlam = airStep === 2;
    let hitBandit: Bandit | null = null;

    // Find nearest airborne bandit within 6.5m or highest living bandit nearby
    let bestTarget: Bandit | null = null;
    let bestScore = 999;

    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT') continue;
      const dist = playerPos.distanceTo(b.position);
      if (dist < 6.8) {
        const isAir = b.state === 'AIRBORNE_JUGGLE' || b.position.y > b.spawnPoint.y + 0.6;
        const score = dist - (isAir ? 12 : 0);
        if (score < bestScore) {
          bestScore = score;
          bestTarget = b;
        }
      }
    }

    if (bestTarget) {
      hitCount++;
      hitBandit = bestTarget;
      bestTarget.hitCooldown = 0.15;

      if (airStep === 0) {
        // [AIR STRIKE 1]: Mid-Air 360 Cyclone Cleave
        bestTarget.state = 'AIRBORNE_JUGGLE';
        bestTarget.juggleTimer = 1.6;
        bestTarget.velocity.y = Math.max(bestTarget.velocity.y, 2.5);
        bestTarget.health -= 55;
        bestTarget.flinchTimer = 0.8;
        soundEngine.playSwordSlash();
        this.spawnComicPopup(bestTarget.position, 'AIR SLASH!');
        this.spawnHitSparks(bestTarget.position, undefined, true, true);
      } else if (airStep === 1) {
        // [AIR STRIKE 2]: Web Yank Juggle & Rising Slash
        bestTarget.state = 'AIRBORNE_JUGGLE';
        bestTarget.juggleTimer = 1.6;
        bestTarget.velocity.y = Math.max(bestTarget.velocity.y, 4.0);
        bestTarget.health -= 65;
        bestTarget.flinchTimer = 0.8;
        soundEngine.playSwordSlash();
        soundEngine.playWebShoot();
        this.spawnComicPopup(bestTarget.position, 'WEB YANK!');
        this.spawnHitSparks(bestTarget.position, undefined, true, true);
      } else {
        // [AIR STRIKE 3 - FINISHER SLAM]: Guillotine Plunge to Rooftop
        bestTarget.state = 'AIRBORNE_JUGGLE';
        bestTarget.velocity.set(0, -38.0, 0);
        bestTarget.health -= 110;
        bestTarget.flinchTimer = 1.4;
        soundEngine.playAirSlam();
        this.spawnComicPopup(bestTarget.position, '💥 AIR SLAM!');
        this.spawnHitSparks(bestTarget.position, new THREE.Vector3(0, -1, 0), true, true);
      }

      if (bestTarget.health <= 0) {
        bestTarget.health = 0;
        defeatedCount++;
      }
      this.updateBanditHealthBar(bestTarget);
    }

    return { hitCount, defeatedCount, isAirSlam, hitBandit };
  }

  /**
   * Radial shockwave from Air Slam knocking back nearby ground enemies.
   */
  public triggerAirSlamRadialImpact(center: THREE.Vector3, radius = 6.5, sourceBanditId = -1) {
    for (const b of this.bandits) {
      if (b.id === sourceBanditId || b.state === 'KNOCKED_OUT') continue;
      const dist = b.position.distanceTo(center);
      if (dist < radius) {
        const push = b.position.clone().sub(center).setY(0);
        const len = Math.max(0.1, push.length());
        push.divideScalar(len);
        b.velocity.addScaledVector(push, 11.0 * (1 - dist / radius));
        b.flinchTimer = 0.95;
        b.health = Math.max(0, b.health - 30);
        this.updateBanditHealthBar(b);
        this.spawnHitSparks(b.position, push, false, false);

        if (b.health <= 0) {
          b.state = 'KNOCKED_OUT';
          b.knockoutTimer = 0;
          soundEngine.playDefeat();
          b.healthBarMesh.visible = false;
          if (b.laserLine) b.laserLine.visible = false;
          if (b.dangerIndicator) (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
        }
      }
    }
  }

  /**
   * Check if any bandit is currently in the danger attack windup window (0.18s to 0.60s)
   * or a sniper aiming laser with aimTimer > 0.65s.
   */
  public checkPerfectDodgeWindow(playerPos: THREE.Vector3): Bandit | null {
    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT' || b.state === 'FALLING_OFF_ROOF') continue;
      const dist = b.position.distanceTo(playerPos);
      if (dist < 6.8) {
        if (
          b.state === 'ATTACK_PREP' &&
          ((b.attackTimer >= 0.18 && b.attackTimer <= 0.62) ||
            (b.attackComboPhase === 1 && b.attackTimer >= 0.72 && b.attackTimer <= 1.02))
        ) {
          return b;
        }
        if (b.archetype === 'merc' && b.aimTimer > 0.65) {
          return b;
        }
      }
    }
    return null;
  }

  /**
   * Execute Marvel's Spider-Man Perfect Dodge Counter:
   * Staggers attacker, blinds them with web blast in face, clears danger cue.
   */
  public triggerPerfectDodgeCounter(bandit: Bandit, playerPos: THREE.Vector3): { counteredBandit: Bandit } {
    this.attackTokenIds = this.attackTokenIds.filter((id) => id !== bandit.id);
    this.attackTokenCooldown = 0.95;

    bandit.state = 'BLINDED';
    bandit.blindTimer = 3.2;
    bandit.cocoonMesh.visible = true;
    bandit.attackTimer = 0;
    bandit.attackComboPhase = 0;
    bandit.flinchTimer = 1.5;
    bandit.health = Math.max(0, bandit.health - 25);
    this.updateBanditHealthBar(bandit);

    if (bandit.dangerIndicator) {
      (bandit.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
    }
    if (bandit.laserLine) {
      bandit.laserLine.visible = false;
    }

    const push = bandit.position.clone().sub(playerPos).setY(0).normalize();
    bandit.velocity.addScaledVector(push, 5.5);

    soundEngine.playPerfectDodge();
    soundEngine.playWebShoot();
    this.spawnComicPopup(bandit.position.clone().add(new THREE.Vector3(0, 1.2, 0)), '⚡ PERFECT DODGE!');
    this.spawnHitSparks(bandit.position, push, false, true);

    return { counteredBandit: bandit };
  }

  /**
   * Shinobi Stealth Takedown Acquisition:
   * Detects nearby UNAWARE / SUSPICIOUS enemies or enemies approached from behind / above.
   */
  public findStealthTakedownTarget(playerPos: THREE.Vector3, lookDir: THREE.Vector3): Bandit | null {
    let bestTarget: Bandit | null = null;
    let bestDist = 4.9;
    const flatLook = new THREE.Vector3(lookDir.x, 0, lookDir.z).normalize();

    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT' || b.state === 'FALLING_OFF_ROOF') continue;
      const dx = b.position.x - playerPos.x;
      const dz = b.position.z - playerPos.z;
      const horizDist = Math.hypot(dx, dz);
      const heightDiff = playerPos.y - b.position.y;

      if (horizDist > bestDist || Math.abs(heightDiff) > 4.8) continue;

      const toEnemy = new THREE.Vector3(dx, 0, dz).normalize();
      if (flatLook.dot(toEnemy) < 0.25 && horizDist > 2.2) continue;

      const banditFwd = new THREE.Vector3(Math.sin(b.mesh.rotation.y), 0, Math.cos(b.mesh.rotation.y));
      const toPlayer = toEnemy.clone().negate();
      const isBehind = banditFwd.dot(toPlayer) < 0.15;
      const isAbove = heightDiff > 2.1;

      if (b.alertState !== 'ALERT' || isBehind || isAbove || b.state === 'BLINDED') {
        bestDist = horizDist;
        bestTarget = b;
      }
    }
    return bestTarget;
  }

  /**
   * Executes an instant silent Shinobi Takedown without alerting distant enemies.
   */
  public performStealthTakedown(target: Bandit): { defeatedCount: number } {
    if (target.state === 'KNOCKED_OUT' || target.state === 'FALLING_OFF_ROOF') {
      return { defeatedCount: 0 };
    }
    target.health = 0;
    target.state = 'KNOCKED_OUT';
    target.knockoutTimer = 0;
    target.attackTimer = 0;
    target.healthBarMesh.visible = false;
    if (target.awarenessBarMesh) target.awarenessBarMesh.visible = false;
    if (target.laserLine) target.laserLine.visible = false;
    if (target.dangerIndicator) (target.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
    this.attackTokenIds = this.attackTokenIds.filter((id) => id !== target.id);

    soundEngine.playStealthAssassinate();
    this.spawnHitSparks(target.position, undefined, false, true);
    this.updateBanditHealthBar(target);
    return { defeatedCount: 1 };
  }

  public alertNearbyBandits(origin: THREE.Vector3, radius = 22) {
    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT' || b.state === 'FALLING_OFF_ROOF') continue;
      if (b.position.distanceTo(origin) <= radius && Math.abs(b.position.y - origin.y) < 6) {
        b.awareness = 1.0;
        b.alertState = 'ALERT';
      }
    }
  }

  // --- ATTACK 2: RAPID METALLIC SHURIKENS (F KEY) ---
  public shootWebPellet(origin: THREE.Vector3, direction: THREE.Vector3) {
    // 3D 4-point metallic Ninja Shuriken
    const shurikenGroup = new THREE.Group();
    const shurikenMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.95,
      roughness: 0.15,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
    });
    const bladeGeom = new THREE.BoxGeometry(0.52, 0.025, 0.12);
    const blade1 = new THREE.Mesh(bladeGeom, shurikenMat);
    const blade2 = new THREE.Mesh(bladeGeom, shurikenMat);
    blade2.rotation.y = Math.PI / 2;
    shurikenGroup.add(blade1);
    shurikenGroup.add(blade2);

    const centerRing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.035, 10),
      new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.2 })
    );
    shurikenGroup.add(centerRing);

    shurikenGroup.position.copy(origin);
    this.group.add(shurikenGroup);

    this.pellets.push({
      mesh: shurikenGroup,
      position: origin.clone(),
      velocity: direction.clone().normalize().multiplyScalar(72), // High velocity
      life: 2.0,
    });

    soundEngine.playShuriken();
    this.spawnComicPopup(origin.clone().add(direction.clone().multiplyScalar(1.5)), 'SHING!');
  }

  // --- ATTACK 2B: TRIPLE FAN METALLIC SHURIKENS (Q KEY) ---
  public shootShurikens(origin: THREE.Vector3, direction: THREE.Vector3) {
    const offsets = [-0.08, 0, 0.08];
    offsets.forEach((angOffset) => {
      const spreadDir = direction.clone();
      const rotY = Math.atan2(spreadDir.x, spreadDir.z) + angOffset;
      spreadDir.x = Math.sin(rotY);
      spreadDir.z = Math.cos(rotY);
      spreadDir.normalize();

      const shurikenGroup = new THREE.Group();
      const shurikenMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        metalness: 0.95,
        roughness: 0.15,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.45,
      });
      const bladeGeom = new THREE.BoxGeometry(0.52, 0.025, 0.12);
      const blade1 = new THREE.Mesh(bladeGeom, shurikenMat);
      const blade2 = new THREE.Mesh(bladeGeom, shurikenMat);
      blade2.rotation.y = Math.PI / 2;
      shurikenGroup.add(blade1);
      shurikenGroup.add(blade2);

      const centerRing = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.035, 10),
        new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.9, roughness: 0.2 })
      );
      shurikenGroup.add(centerRing);

      shurikenGroup.position.copy(origin);
      this.group.add(shurikenGroup);

      this.pellets.push({
        mesh: shurikenGroup,
        position: origin.clone(),
        velocity: spreadDir.multiplyScalar(75),
        life: 2.2,
      });
    });

    soundEngine.playShuriken();
    this.spawnComicPopup(origin.clone().add(direction.clone().multiplyScalar(1.5)), 'SHING!');
  }

  // --- SMOKE BOMB: VOLUMETRIC CLOUD & BLIND STATUS (R KEY) ---
  public throwSmokeBomb(origin: THREE.Vector3, direction: THREE.Vector3) {
    const bombGroup = new THREE.Group();
    const smokeMat = new THREE.MeshStandardMaterial({
      color: 0x475569,
      transparent: true,
      opacity: 0.65,
      roughness: 0.9,
    });

    const puffGeom = new THREE.SphereGeometry(1.6, 8, 8);
    for (let p = 0; p < 14; p++) {
      const puff = new THREE.Mesh(puffGeom, smokeMat.clone());
      const pAngle = (p * Math.PI * 2) / 14;
      const rad = 1.0 + Math.random() * 1.8;
      puff.position.set(Math.cos(pAngle) * rad, 0.4 + Math.random() * 1.8, Math.sin(pAngle) * rad);
      bombGroup.add(puff);
    }

    const groundTarget = origin.clone().add(direction.clone().multiplyScalar(4.0));
    bombGroup.position.copy(groundTarget);
    this.group.add(bombGroup);

    this.smokeClouds.push({
      group: bombGroup,
      position: groundTarget,
      radius: 12.0,
      life: 5.5,
      maxLife: 5.5,
    });

    // Blind all active enemies in 12m radius
    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT') continue;
      if (b.position.distanceTo(groundTarget) <= 12.0) {
        b.state = 'BLINDED';
        b.blindTimer = 5.0;
        this.spawnComicPopup(b.position, 'SMOKE!');
      }
    }

    soundEngine.playSmokeBomb();
    this.spawnComicPopup(groundTarget, 'SMOKE!');
  }

  // --- ATTACK 3: STUN BOLA NET / WIRE SNARE (RMB / RIGHT CLICK) ---
  public shootWebCocoonNet(
    origin: THREE.Vector3,
    direction: THREE.Vector3
  ): { trappedCount: number } {
    let trappedCount = 0;
    const normDir = direction.clone().normalize();

    // Trap enemies in front 70-degree cone up to 18 meters
    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT') continue;
      const toBandit = b.position.clone().sub(origin);
      const dist = toBandit.length();

      if (dist < 18) {
        toBandit.normalize();
        const dot = normDir.dot(toBandit);

        // Within 70-degree cone
        if (dot > 0.45) {
          if (b.hitCooldown > 0) continue;
          b.hitCooldown = 0.25;

          trappedCount++;
          b.state = 'WEB_WRAPPED';
          b.webTimer = 5.0; // 5 full seconds immobilized
          b.cocoonMesh.visible = true;
          const maxDmg = Math.floor(b.maxHealth * 0.28);
          b.health -= Math.min(30, maxDmg);
          soundEngine.playWebWrap();
          this.spawnComicPopup(b.position, 'BOLA-LOCK!');

          if (b.health <= 0) {
            b.health = 0;
            b.state = 'KNOCKED_OUT';
            b.knockoutTimer = 0;
            soundEngine.playDefeat();
            b.healthBarMesh.visible = false;
            if (b.laserLine) b.laserLine.visible = false;
            if (b.dangerIndicator) (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
          }
          this.updateBanditHealthBar(b);
        }
      }
    }
    soundEngine.playWebShoot();
    return { trappedCount };
  }

  /**
   * Find the best bandit target in front of the player for Web-Strike or aiming.
   */
  public findTargetEnemy(
    playerPos: THREE.Vector3,
    lookDir: THREE.Vector3,
    maxDist = 45,
    minDot = 0.55
  ): Bandit | null {
    let bestBandit: Bandit | null = null;
    let bestScore = -Infinity;
    const normLook = lookDir.clone().normalize();

    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT' || b.state === 'WEB_WRAPPED') continue;
      const toBandit = b.position.clone().sub(playerPos);
      const dist = toBandit.length();
      if (dist > maxDist || dist < 1.2) continue;

      toBandit.normalize();
      const dot = normLook.dot(toBandit);
      if (dot < minDot) continue;

      // Score prioritizing crosshair alignment and closeness
      const score = dot * 3.0 - (dist / maxDist);
      if (score > bestScore) {
        bestScore = score;
        bestBandit = b;
      }
    }
    return bestBandit;
  }

  /**
   * Automatic Magnetic Combat Targeting:
   * Finds the closest active bandit in the forward arc for soft-lock snapping & step-in dash.
   */
  public findNearestTarget(
    playerPos: THREE.Vector3,
    aimAngle: number,
    maxDist = 8.5
  ): { bandit: Bandit; distance: number; angle: number; direction: THREE.Vector3 } | null {
    let bestTarget: Bandit | null = null;
    let closestDist = maxDist;
    const bestDir = new THREE.Vector3();
    let bestAngle = aimAngle;

    const aimDir = new THREE.Vector3(Math.sin(aimAngle), 0, Math.cos(aimAngle));

    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT' || b.state === 'FALLING_OFF_ROOF') continue;
      const toB = b.position.clone().sub(playerPos);
      toB.y = 0;
      const dist = toB.length();
      if (dist < 0.4 || dist > maxDist) continue;

      const normToB = toB.clone().normalize();
      const dot = aimDir.dot(normToB);
      // Soft-lock within forward 140° cone (dot > 0.15) or proximity radius (< 3.2m)
      if (dot > 0.15 || dist < 3.2) {
        if (dist < closestDist) {
          closestDist = dist;
          bestTarget = b;
          bestDir.copy(normToB);
          bestAngle = Math.atan2(normToB.x, normToB.z);
        }
      }
    }

    if (!bestTarget) return null;
    return {
      bandit: bestTarget,
      distance: closestDist,
      angle: bestAngle,
      direction: bestDir,
    };
  }

  public hitBanditAtPosition(
    targetPos: THREE.Vector3,
    radius = 4.5,
    damage = 50
  ): { hitCount: number; defeatedCount: number } {
    let hitCount = 0;
    let defeatedCount = 0;

    for (const b of this.bandits) {
      if (b.state === 'KNOCKED_OUT') continue;
      if (b.position.distanceTo(targetPos) <= radius) {
        if (b.hitCooldown > 0) continue;
        b.hitCooldown = 0.22;

        hitCount++;
        const maxDmg = Math.floor(b.maxHealth * 0.35);
        b.health -= Math.min(damage, maxDmg);
        const massMult = b.archetype === 'bruiser' ? 0.75 : 1.0;
        const rawKnock = b.position.clone().sub(targetPos);
        const horizDist = Math.max(0.1, Math.sqrt(rawKnock.x * rawKnock.x + rawKnock.z * rawKnock.z));
        b.velocity.set((rawKnock.x / horizDist) * 8.5 * massMult, 0.8, (rawKnock.z / horizDist) * 8.5 * massMult);
        soundEngine.playPunch(1);
        this.spawnComicPopup(b.position, 'STRIKE!');

        if (b.health <= 0) {
          b.health = 0;
          b.state = 'KNOCKED_OUT';
          b.knockoutTimer = 0;
          defeatedCount++;
          soundEngine.playDefeat();
          b.healthBarMesh.visible = false;
          if (b.laserLine) b.laserLine.visible = false;
          if (b.dangerIndicator) (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
        }
        this.updateBanditHealthBar(b);
      }
    }
    return { hitCount, defeatedCount };
  }

  private updateBanditHealthBar(b: Bandit) {
    const canvas = (b.healthBarMesh.material as THREE.MeshBasicMaterial).map?.image as
      | HTMLCanvasElement
      | undefined;
    const ctx = canvas?.getContext?.('2d');
    if (ctx) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 0, 128, 16);
      ctx.fillStyle = b.health > 40 ? '#10b981' : '#ef4444';
      ctx.fillRect(0, 0, (b.health / b.maxHealth) * 128, 16);
      (b.healthBarMesh.material as THREE.MeshBasicMaterial).map!.needsUpdate = true;
    }
  }

  public spawnEnemyBullet(origin: THREE.Vector3, direction: THREE.Vector3) {
    const geom = new THREE.CylinderGeometry(0.04, 0.04, 0.65, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
    mesh.position.copy(origin);
    this.group.add(mesh);

    this.enemyProjectiles.push({
      mesh,
      position: origin.clone(),
      velocity: direction.clone().normalize().multiplyScalar(58),
      type: 'bullet',
      life: 1.8,
      damage: 18,
    });
  }

  public spawnEnemyShuriken(origin: THREE.Vector3, direction: THREE.Vector3) {
    const group = new THREE.Group();
    const bladeMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.2 });
    for (let a = 0; a < 4; a++) {
      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 4), bladeMat);
      blade.rotation.z = (a * Math.PI) / 2;
      blade.position.set(Math.cos((a * Math.PI) / 2) * 0.16, Math.sin((a * Math.PI) / 2) * 0.16, 0);
      group.add(blade);
    }
    const center = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 8), bladeMat);
    center.rotation.x = Math.PI / 2;
    group.add(center);

    group.position.copy(origin);
    this.group.add(group);

    this.enemyProjectiles.push({
      mesh: group,
      position: origin.clone(),
      velocity: direction.clone().normalize().multiplyScalar(28),
      type: 'shuriken',
      life: 2.2,
      damage: 15,
    });
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    camera: THREE.Camera,
    onSpiderSense: (active: boolean) => void,
    onPlayerDamage: (dmg: number) => void,
    obstacles: THREE.Box3[] = [],
    isPlayerStealth = false,
    onOffRoofKO?: (b: Bandit) => void
  ) {
    let dangerImminent = false;
    this.animTime += dt;

    if (this.attackTokenCooldown > 0) {
      this.attackTokenCooldown -= dt;
    }

    // Prune invalid / stunned / falling attack token holders
    const prevCount = this.attackTokenIds.length;
    this.attackTokenIds = this.attackTokenIds.filter((tid) => {
      const holder = this.bandits.find((b) => b.id === tid);
      return (
        !!holder &&
        holder.state !== 'KNOCKED_OUT' &&
        holder.state !== 'FALLING_OFF_ROOF' &&
        holder.state !== 'STUNNED' &&
        holder.state !== 'BLINDED' &&
        holder.state !== 'WEB_WRAPPED' &&
        holder.alertState === 'ALERT' &&
        holder.flinchTimer <= 0.05 &&
        holder.position.distanceTo(playerPos) <= 18
      );
    });
    if (this.attackTokenIds.length < prevCount) {
      this.attackTokenCooldown = 0.35;
    }

    // Distribute active alerted melee combatants into an encircling tactical ring around the player
    const activeMeleeNearPlayer = this.bandits.filter(
      (b) =>
        b.state !== 'KNOCKED_OUT' &&
        b.state !== 'FALLING_OFF_ROOF' &&
        b.alertState === 'ALERT' &&
        b.position.distanceTo(playerPos) < 24 &&
        b.archetype !== 'merc'
    );
    const ringCount = Math.max(1, activeMeleeNearPlayer.length);
    activeMeleeNearPlayer.forEach((b, idx) => {
      const targetSlot = (idx * Math.PI * 2) / ringCount;
      b.ringSlotAngle = THREE.MathUtils.damp(b.ringSlotAngle ?? targetSlot, targetSlot, 5, dt);
    });

    // Grant up to 2 simultaneous melee attack tokens when >= 3 alerted melee foes engage
    const maxTokens = activeMeleeNearPlayer.length >= 3 ? 2 : 1;
    if (this.attackTokenIds.length < maxTokens && this.attackTokenCooldown <= 0 && activeMeleeNearPlayer.length > 0) {
      const candidates = activeMeleeNearPlayer
        .filter(
          (b) =>
            !this.attackTokenIds.includes(b.id) &&
            b.state !== 'STUNNED' &&
            b.state !== 'BLINDED' &&
            b.state !== 'WEB_WRAPPED' &&
            b.flinchTimer <= 0
        )
        .sort((a, b) => a.position.distanceTo(playerPos) - b.position.distanceTo(playerPos));

      for (const candidate of candidates) {
        if (this.attackTokenIds.length >= maxTokens) break;
        this.attackTokenIds.push(candidate.id);
        // Stagger 2nd attacker start offset so simultaneous strikes don't synchronize artificially
        candidate.attackTimer = this.attackTokenIds.length === 2 ? -0.24 : 0;
        candidate.attackComboPhase = 0;
      }
    }

    // Update Parry Timers
    if (this.parryTimer > 0) {
      this.parryTimer -= dt;
      if (this.parryTimer <= 0) {
        this.isParrying = false;
      }
    }
    if (this.parryCooldown > 0) {
      this.parryCooldown -= dt;
    }

    // UPDATE SMOKE CLOUDS
    for (let s = this.smokeClouds.length - 1; s >= 0; s--) {
      const sc = this.smokeClouds[s];
      sc.life -= dt;
      const progress = Math.max(0, sc.life / sc.maxLife);
      const currentScale = 1.0 + (1.0 - progress) * 1.5;
      sc.group.scale.set(currentScale, currentScale * 0.75, currentScale);
      sc.group.rotation.y += dt * 0.15;

      sc.group.children.forEach((child) => {
        if ('material' in child) {
          const m = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
          m.opacity = progress * 0.55;
        }
      });

      // Continuous blind to any enemy remaining in smoke
      for (const b of this.bandits) {
        if (b.state === 'KNOCKED_OUT') continue;
        if (b.position.distanceTo(sc.position) <= sc.radius && b.state !== 'BLINDED') {
          b.state = 'BLINDED';
          b.blindTimer = Math.max(2.5, sc.life);
        }
      }

      if (sc.life <= 0) {
        this.group.remove(sc.group);
        this.smokeClouds.splice(s, 1);
      }
    }

    // UPDATE ENEMY PROJECTILES (Bullet tracers & Spinning shurikens)
    for (let i = this.enemyProjectiles.length - 1; i >= 0; i--) {
      const ep = this.enemyProjectiles[i];
      ep.life -= dt;
      ep.position.addScaledVector(ep.velocity, dt);
      ep.mesh.position.copy(ep.position);

      if (ep.type === 'shuriken') {
        ep.mesh.rotation.y += dt * 25;
      }

      const distToPlayer = ep.position.distanceTo(playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)));
      if (distToPlayer < 1.35) {
        // KATANA PROJECTILE DEFLECT
        if (this.isParrying) {
          ep.velocity.negate().multiplyScalar(1.6);
          soundEngine.playKatanaParry();
          this.spawnComicPopup(ep.position, 'DEFLECT!');
          ep.life = 1.0;
          continue;
        }
        onPlayerDamage(ep.damage);
        soundEngine.playPunch(0);
        this.spawnComicPopup(ep.position, ep.type === 'shuriken' ? 'SLASH!' : 'BANG!');
        ep.life = 0;
      }

      if (ep.life <= 0) {
        this.group.remove(ep.mesh);
        this.enemyProjectiles.splice(i, 1);
      }
    }

    // UPDATE SHURIKENS
    for (let i = this.pellets.length - 1; i >= 0; i--) {
      const p = this.pellets[i];
      p.life -= dt;
      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);
      p.mesh.rotation.y += dt * 35; // Rapid spin in flight
      p.mesh.rotation.z += dt * 15;

      for (const b of this.bandits) {
        if (b.state === 'KNOCKED_OUT' || b.state === 'FALLING_OFF_ROOF') continue;
        if (p.position.distanceTo(b.position.clone().add(new THREE.Vector3(0, 1, 0))) < 1.3) {
          // Ninja 60% chance to dodge web pellets
          if (b.archetype === 'ninja' && b.dodgeCooldown <= 0 && b.state !== 'WEB_WRAPPED' && Math.random() < 0.60) {
            b.dodgeCooldown = 3.0;
            b.dodgeTimer = 0.40;
            const toP = playerPos.clone().sub(b.position).setY(0).normalize();
            b.dodgeDir.set(-toP.z, 0, toP.x).multiplyScalar(Math.random() < 0.5 ? 1 : -1);
            soundEngine.playDodgeWhoosh();
            this.spawnComicPopup(b.position, 'EVADE!');
            p.life = 0;
            break;
          }

          if (b.hitCooldown > 0) continue;
          b.hitCooldown = 0.18;
          this.alertNearbyBandits(b.position, 18);

          const maxDmg = Math.floor(b.maxHealth * 0.25);
          b.health -= Math.min(25, maxDmg);
          const pelDir = p.velocity.clone().normalize();
          b.velocity.set(pelDir.x * 6.5, 0, pelDir.z * 6.5); // Stagger backwards strictly horizontally
          soundEngine.playPunch(2);
          this.spawnComicPopup(b.position, 'CRACK!');

          if (b.health <= 0) {
            b.health = 0;
            b.state = 'KNOCKED_OUT';
            b.knockoutTimer = 0;
            soundEngine.playDefeat();
            b.healthBarMesh.visible = false;
            if (b.laserLine) b.laserLine.visible = false;
            if (b.dangerIndicator) (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
          }
          this.updateBanditHealthBar(b);
          p.life = 0;
          break;
        }
      }

      if (p.life <= 0) {
        this.group.remove(p.mesh);
        if ('geometry' in p.mesh) {
          (p.mesh as THREE.Mesh).geometry.dispose();
        }
        this.pellets.splice(i, 1);
      }
    }

    // Pairwise enemy-to-enemy separation (prevents enemies stacking into one mesh)
    for (let i = 0; i < this.bandits.length; i++) {
      const a = this.bandits[i];
      if (a.state === 'KNOCKED_OUT' || a.state === 'FALLING_OFF_ROOF') continue;
      for (let j = i + 1; j < this.bandits.length; j++) {
        const b = this.bandits[j];
        if (b.state === 'KNOCKED_OUT' || b.state === 'FALLING_OFF_ROOF') continue;
        if (Math.abs(a.position.y - b.position.y) > 1.8) continue;
        const dx = b.position.x - a.position.x;
        const dz = b.position.z - a.position.z;
        const distSq = dx * dx + dz * dz;
        const minSep = 1.05;
        if (distSq > 0.0001 && distSq < minSep * minSep) {
          const d = Math.sqrt(distSq);
          const overlap = (minSep - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.position.x -= nx * overlap;
          a.position.z -= nz * overlap;
          b.position.x += nx * overlap;
          b.position.z += nz * overlap;
        }
      }
    }

    // UPDATE BANDITS AI & ARTICULATED SKELETON
    for (const b of this.bandits) {
      if (b.state === 'FALLING_OFF_ROOF') {
        b.healthBarMesh.visible = false;
        if (b.awarenessBarMesh) b.awarenessBarMesh.visible = false;
        if (b.laserLine) b.laserLine.visible = false;
        if (b.dangerIndicator) (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;

        b.fallTimer = (b.fallTimer || 0) + dt;
        b.velocity.y -= 28.0 * dt;
        b.position.addScaledVector(b.velocity, dt);
        b.mesh.rotation.x += dt * 4.2;
        b.mesh.rotation.z += dt * 2.4;

        const r = b.rig;
        if (r) {
          r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, -2.5, 10, dt);
          r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, -2.5, 10, dt);
          r.leftThigh.rotation.x = Math.sin(b.fallTimer * 14) * 0.7;
          r.rightThigh.rotation.x = -Math.sin(b.fallTimer * 14) * 0.7;
        }

        if (!b.fallTriggeredKO && (b.spawnPoint.y - b.position.y > 12.0 || b.position.y <= 0.25)) {
          b.fallTriggeredKO = true;
          b.health = 0;
          soundEngine.playDefeat();
          onOffRoofKO?.(b);
        }

        if (b.position.y <= 0.25) {
          b.position.y = 0.25;
          b.velocity.set(0, 0, 0);
          b.state = 'KNOCKED_OUT';
          b.knockoutTimer = 0;
        }
        b.mesh.position.copy(b.position);
        continue;
      }

      if (b.state === 'KNOCKED_OUT') {
        b.healthBarMesh.visible = false;
        if (b.awarenessBarMesh) b.awarenessBarMesh.visible = false;
        if (b.laserLine) b.laserLine.visible = false;
        if (b.dangerIndicator) (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
        b.knockoutTimer = (b.knockoutTimer || 0) + dt;

        // Progressive anatomical joint collapse under gravity (knees, hips, spine, head, arms)
        const r = b.rig;
        if (r) {
          r.leftThigh.rotation.x = THREE.MathUtils.damp(r.leftThigh.rotation.x, -1.25, 6, dt);
          r.leftShin.rotation.x = THREE.MathUtils.damp(r.leftShin.rotation.x, 1.65, 6, dt);
          r.rightThigh.rotation.x = THREE.MathUtils.damp(r.rightThigh.rotation.x, 0.45, 6, dt);
          r.rightShin.rotation.x = THREE.MathUtils.damp(r.rightShin.rotation.x, 0.95, 6, dt);

          r.spine.rotation.x = THREE.MathUtils.damp(r.spine.rotation.x, -0.65, 5, dt);
          r.spine.rotation.z = THREE.MathUtils.damp(r.spine.rotation.z, 0.35, 5, dt);
          r.head.rotation.x = THREE.MathUtils.damp(r.head.rotation.x, -0.55, 7, dt);

          r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, 0.45, 5, dt);
          r.leftUpperArm.rotation.z = THREE.MathUtils.damp(r.leftUpperArm.rotation.z, 0.75, 5, dt);
          r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, -0.35, 5, dt);
          r.rightUpperArm.rotation.z = THREE.MathUtils.damp(r.rightUpperArm.rotation.z, -0.75, 5, dt);
          r.leftForearm.rotation.x = THREE.MathUtils.damp(r.leftForearm.rotation.x, -0.15, 5, dt);
          r.rightForearm.rotation.x = THREE.MathUtils.damp(r.rightForearm.rotation.x, -0.15, 5, dt);
        }

        // Integrate residual knockback momentum while collapsing to rooftop floor
        b.position.x += b.velocity.x * dt;
        b.position.z += b.velocity.z * dt;
        const koDrag = Math.max(0, 1 - 6.5 * dt);
        b.velocity.x *= koDrag;
        b.velocity.z *= koDrag;
        if (b.roofBounds && !b.fallTriggeredKO) {
          b.position.x = THREE.MathUtils.clamp(b.position.x, b.roofBounds.minX, b.roofBounds.maxX);
          b.position.z = THREE.MathUtils.clamp(b.position.z, b.roofBounds.minZ, b.roofBounds.maxZ);
        }

        // Smooth sink to ground level (collapsing onto floor or street)
        const targetY = b.fallTriggeredKO ? 0.25 : b.spawnPoint.y + 0.18;
        b.position.y = THREE.MathUtils.damp(b.position.y, targetY, 6, dt);
        b.mesh.rotation.x = THREE.MathUtils.damp(b.mesh.rotation.x, 0.65, 4.5, dt);
        b.mesh.position.copy(b.position);
        continue;
      }
      b.healthBarMesh.quaternion.copy(camera.quaternion);

      if (b.hitCooldown > 0) b.hitCooldown -= dt;
      if (b.dodgeCooldown > 0) b.dodgeCooldown -= dt;
      if (b.shootCooldown > 0) b.shootCooldown -= dt;
      if (b.blockCooldown && b.blockCooldown > 0) b.blockCooldown -= dt;
      if (b.flankDashCooldown && b.flankDashCooldown > 0) b.flankDashCooldown -= dt;

      const r = b.rig;

      // ACTIVE FLANK DASH (Tactical swift repositioning around player's flank)
      if (b.flankDashTimer && b.flankDashTimer > 0 && b.flankDashDir) {
        b.flankDashTimer -= dt;
        b.position.addScaledVector(b.flankDashDir, 10.5 * dt);
        b.mesh.rotation.y = Math.atan2(b.flankDashDir.x, b.flankDashDir.z);
        if (r) {
          r.spine.rotation.x = 0.45;
          r.leftUpperArm.rotation.x = -1.2;
          r.rightUpperArm.rotation.x = -1.2;
          r.leftThigh.rotation.x = -0.6;
          r.rightThigh.rotation.x = 0.6;
        }
        b.mesh.position.copy(b.position);
        continue;
      }

      // DODGE ROLL EXECUTION (Cartwheels & Combat Rolls)
      if (b.dodgeTimer > 0) {
        b.dodgeTimer -= dt;
        b.position.addScaledVector(b.dodgeDir, 8.5 * dt);
        b.mesh.rotation.y = Math.atan2(b.dodgeDir.x, b.dodgeDir.z);
        if (r) {
          r.spine.rotation.x = 1.1;
          r.leftUpperArm.rotation.x = -1.9;
          r.rightUpperArm.rotation.x = -1.9;
          r.leftThigh.rotation.x = -0.9;
          r.rightThigh.rotation.x = 0.9;
        }
        b.mesh.position.copy(b.position);
        continue;
      }

      if (b.state === 'WEB_WRAPPED') {
        b.webTimer -= dt;
        b.mesh.rotation.y += Math.sin(b.webTimer * 20) * 0.04;
        if (r) {
          // Shivering struggles inside the sticky web cocoon
          r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, 0.2, 10, dt);
          r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, 0.2, 10, dt);
          r.leftForearm.rotation.x = THREE.MathUtils.damp(r.leftForearm.rotation.x, -1.4, 10, dt);
          r.rightForearm.rotation.x = THREE.MathUtils.damp(r.rightForearm.rotation.x, -1.4, 10, dt);
        }
        if (b.laserLine) b.laserLine.visible = false;
        if (b.webTimer <= 0) {
          b.state = 'CHASE';
          b.cocoonMesh.visible = false;
        }
        continue;
      }

      if (b.state === 'BLINDED') {
        if (b.laserLine) b.laserLine.visible = false;
        b.blindTimer = (b.blindTimer || 0) - dt;
        if (r) {
          // Shielding eyes from dense smoke
          r.spine.rotation.x = THREE.MathUtils.damp(r.spine.rotation.x, 0.45, 12, dt);
          r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, -1.8, 12, dt);
          r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, -1.2, 12, dt);
        }
        if (b.blindTimer <= 0) {
          b.state = 'CHASE';
        }
        b.mesh.position.copy(b.position);
        continue;
      }

      if (b.state === 'STUNNED') {
        if (b.laserLine) b.laserLine.visible = false;
        b.stumbleTimer -= dt;
        if (r) {
          // Broken posture stagger from katana deflection
          r.spine.rotation.x = THREE.MathUtils.damp(r.spine.rotation.x, -0.4, 15, dt);
          r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, 0.6, 15, dt);
          r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, 0.6, 15, dt);
        }
        if (b.stumbleTimer <= 0) {
          b.state = 'CHASE';
        }
        b.mesh.position.copy(b.position);
        continue;
      }

      // AIRBORNE JUGGLE (Marvel's Spider-Man Aerial Float & Fall)
      if (b.state === 'AIRBORNE_JUGGLE') {
        if (b.laserLine) b.laserLine.visible = false;
        if (b.dangerIndicator) (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
        b.juggleTimer = (b.juggleTimer || 0) - dt;

        // Low gravity float allows aerial juggling combos
        const airGrav = b.velocity.y < -15.0 ? -38.0 : -14.0;
        b.velocity.y += airGrav * dt;
        b.position.x += b.velocity.x * dt;
        b.position.y += b.velocity.y * dt;
        b.position.z += b.velocity.z * dt;
        b.velocity.x *= 1.0 - 2.5 * dt;
        b.velocity.z *= 1.0 - 2.5 * dt;

        if (r) {
          // Mid-air flailing helpless reaction
          r.spine.rotation.x = THREE.MathUtils.damp(r.spine.rotation.x, -0.65, 15, dt);
          r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, -2.4, 15, dt);
          r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, -2.4, 15, dt);
          r.leftForearm.rotation.x = THREE.MathUtils.damp(r.leftForearm.rotation.x, -0.8, 15, dt);
          r.rightForearm.rotation.x = THREE.MathUtils.damp(r.rightForearm.rotation.x, -0.8, 15, dt);
          r.leftThigh.rotation.x = THREE.MathUtils.damp(r.leftThigh.rotation.x, -1.2, 15, dt);
          r.rightThigh.rotation.x = THREE.MathUtils.damp(r.rightThigh.rotation.x, 0.8, 15, dt);
        }

        const floorY = b.spawnPoint.y + 0.2;
        if (b.position.y <= floorY) {
          b.position.y = floorY;
          const wasSlammed = b.velocity.y < -15.0;
          b.velocity.set(0, 0, 0);
          b.isAirborne = false;

          if (wasSlammed) {
            // Explosive radial ground impact from Air Slam
            this.spawnHitSparks(b.position, new THREE.Vector3(0, 1, 0), true, true);
            this.triggerAirSlamRadialImpact(b.position, 6.5, b.id);
            if (b.health <= 0) {
              b.state = 'KNOCKED_OUT';
              b.knockoutTimer = 0;
              soundEngine.playDefeat();
              b.healthBarMesh.visible = false;
              if (b.laserLine) b.laserLine.visible = false;
              if (b.dangerIndicator) (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
            } else {
              b.state = 'STUNNED';
              b.stumbleTimer = 2.4;
              b.flinchTimer = 2.4;
            }
          } else {
            b.state = b.health <= 0 ? 'KNOCKED_OUT' : 'CHASE';
            if (b.state === 'KNOCKED_OUT') b.knockoutTimer = 0;
          }
        }
        b.mesh.position.copy(b.position);
        continue;
      }

      // BANDIT FLINCH & DIRECTIONAL IMPACT REACTION FROM PLAYER STRIKES
      const isFlinching = b.flinchTimer > 0;
      if (isFlinching) {
        b.flinchTimer -= dt;
        b.attackTimer = 0; // Hitstun interrupts enemy attack windup!
        if (b.dangerIndicator) (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
        if (r) {
          if (b.hitReactionType === 'slash_h') {
            // Horizontal cut: torso spins and twists in slash direction
            r.spine.rotation.y = THREE.MathUtils.damp(r.spine.rotation.y, 0.55, 25, dt);
            r.spine.rotation.z = THREE.MathUtils.damp(r.spine.rotation.z, 0.30, 25, dt);
            r.head.rotation.y = THREE.MathUtils.damp(r.head.rotation.y, 0.70, 25, dt);
            r.head.rotation.x = THREE.MathUtils.damp(r.head.rotation.x, -0.35, 25, dt);
            r.leftUpperArm.rotation.z = THREE.MathUtils.damp(r.leftUpperArm.rotation.z, 0.65, 25, dt);
            r.rightUpperArm.rotation.z = THREE.MathUtils.damp(r.rightUpperArm.rotation.z, -0.85, 25, dt);
          } else if (b.hitReactionType === 'slash_v') {
            // Overhead cleave: downward compression of spine, head ducks down
            r.spine.rotation.x = THREE.MathUtils.damp(r.spine.rotation.x, 0.55, 25, dt);
            r.head.rotation.x = THREE.MathUtils.damp(r.head.rotation.x, 0.65, 25, dt);
            r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, -0.45, 25, dt);
            r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, -0.45, 25, dt);
          } else if (b.hitReactionType === 'thrust') {
            // Thrust impact: torso snaps straight back, head snaps back
            r.spine.rotation.x = THREE.MathUtils.damp(r.spine.rotation.x, -0.65, 25, dt);
            r.head.rotation.x = THREE.MathUtils.damp(r.head.rotation.x, -0.80, 25, dt);
            r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, -1.4, 25, dt);
            r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, -1.4, 25, dt);
          } else {
            // Heavy impact / finisher
            r.head.rotation.x = THREE.MathUtils.damp(r.head.rotation.x, -0.75, 25, dt);
            r.spine.rotation.x = THREE.MathUtils.damp(r.spine.rotation.x, -0.55, 25, dt);
            r.spine.rotation.z = THREE.MathUtils.damp(r.spine.rotation.z, 0.35, 25, dt);
            r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, -1.3, 25, dt);
            r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, -1.3, 25, dt);
          }
        }
      }

      const distToPlayer = b.position.distanceTo(playerPos);

      // Update Stealth Vision Cone & Awareness State Machine (UNAWARE -> SUSPICIOUS -> ALERT)
      if (b.alertState !== 'ALERT') {
        const toPlayerFlat = new THREE.Vector3(playerPos.x - b.position.x, 0, playerPos.z - b.position.z);
        const horizDist = Math.max(0.01, toPlayerFlat.length());
        toPlayerFlat.divideScalar(horizDist);
        const banditFwd = new THREE.Vector3(Math.sin(b.mesh.rotation.y), 0, Math.cos(b.mesh.rotation.y));
        const visionDot = banditFwd.dot(toPlayerFlat);
        const vertDiff = Math.abs(playerPos.y - b.position.y);

        const maxVisionDist = isPlayerStealth ? 13.5 : 22.0;
        const ambientSenseDist = isPlayerStealth ? 2.4 : 5.4;
        const inFrontCone = visionDot > 0.35 && horizDist < maxVisionDist && vertDiff < 4.5;
        const heardClose = horizDist < ambientSenseDist && vertDiff < 3.5;

        if (inFrontCone || heardClose) {
          const fillRate = heardClose ? 2.8 : isPlayerStealth ? 0.85 : 1.55;
          b.awareness = Math.min(1.0, b.awareness + dt * fillRate);
        } else {
          b.awareness = Math.max(0, b.awareness - dt * 0.35);
        }

        if (b.awareness >= 1.0) {
          b.alertState = 'ALERT';
        } else if (b.awareness >= 0.30) {
          b.alertState = 'SUSPICIOUS';
        } else {
          b.alertState = 'UNAWARE';
        }
      }

      if (b.awarenessBarMesh) {
        if (b.alertState === 'SUSPICIOUS') {
          b.awarenessBarMesh.visible = true;
          b.awarenessBarMesh.rotation.y += dt * 4;
          const mat = b.awarenessBarMesh.material as THREE.MeshBasicMaterial;
          mat.color.setHex(0xf59e0b);
          mat.opacity = 0.85;
        } else if (b.alertState === 'ALERT' && distToPlayer > 22) {
          b.awarenessBarMesh.visible = false;
        } else if (b.alertState === 'ALERT' && b.state === 'PATROL') {
          b.awarenessBarMesh.visible = true;
          (b.awarenessBarMesh.material as THREE.MeshBasicMaterial).color.setHex(0xef4444);
          (b.awarenessBarMesh.material as THREE.MeshBasicMaterial).opacity = 0.85;
        } else {
          b.awarenessBarMesh.visible = false;
        }
      }

      if (isFlinching) {
        if (b.laserLine) b.laserLine.visible = false;
      } else if (b.alertState === 'ALERT' && distToPlayer < 28) {
        const toPlayer = playerPos.clone().sub(b.position);
        toPlayer.y = 0;
        const targetAngle = Math.atan2(toPlayer.x, toPlayer.z);
        b.mesh.rotation.y = targetAngle;

        // --- MERCENARY TACTICAL SNIPER / RIFLE AI ---
        if (b.archetype === 'merc') {
          if (distToPlayer > 5.5 && distToPlayer < 28) {
            // Aim laser sight at player
            if (b.laserLine) {
              b.laserLine.visible = true;
              const gunMuzzle = b.position.clone().add(new THREE.Vector3(0, 1.25, 0));
              const chestTarget = playerPos.clone().add(new THREE.Vector3(0, 0.95, 0));
              b.laserLine.geometry.setFromPoints([gunMuzzle, chestTarget]);
              (b.laserLine.material as THREE.LineBasicMaterial).opacity = Math.min(1.0, b.aimTimer / 0.7);
            }

            b.aimTimer += dt;
            if (b.aimTimer > 0.65) {
              dangerImminent = true;
            }

            if (b.aimTimer >= 1.25 && b.shootCooldown <= 0) {
              this.spawnEnemyBullet(b.position.clone().add(new THREE.Vector3(0, 1.25, 0)), playerPos.clone().add(new THREE.Vector3(0, 0.95, 0)).sub(b.position));
              soundEngine.playGunshot();
              this.spawnComicPopup(b.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 'BANG!');
              b.aimTimer = 0;
              b.shootCooldown = 2.4 + Math.random() * 1.2;
            }
          } else {
            if (b.laserLine) b.laserLine.visible = false;
            b.aimTimer = 0;
          }

          if (distToPlayer < 3.6 && b.dodgeCooldown <= 0) {
            b.dodgeCooldown = 3.8;
            b.dodgeTimer = 0.42;
            b.dodgeDir.copy(toPlayer).negate().normalize();
            soundEngine.playDodgeWhoosh();
            this.spawnComicPopup(b.position, 'ROLL!');
          }
        } else if (b.laserLine) {
          b.laserLine.visible = false;
        }

        // --- NINJA SHURIKEN & ACROBATIC EVASION AI ---
        if (b.archetype === 'ninja') {
          if (distToPlayer > 5.5 && distToPlayer < 22 && b.shootCooldown <= 0) {
            b.shootCooldown = 2.6 + Math.random() * 1.5;
            this.spawnEnemyShuriken(b.position.clone().add(new THREE.Vector3(0, 1.2, 0)), playerPos.clone().add(new THREE.Vector3(0, 0.9, 0)).sub(b.position));
            soundEngine.playShuriken();
            this.spawnComicPopup(b.position.clone().add(new THREE.Vector3(0, 1.4, 0)), 'SHING!');
          }

          if (distToPlayer < 3.8 && b.dodgeCooldown <= 0 && Math.random() < 0.45) {
            b.dodgeCooldown = 3.4;
            b.dodgeTimer = 0.40;
            const side = Math.random() < 0.5 ? 1 : -1;
            b.dodgeDir.set(-toPlayer.z * side, 0, toPlayer.x * side).normalize();
            soundEngine.playDodgeWhoosh();
            this.spawnComicPopup(b.position, 'EVADE!');
          }
        }

        const hasAttackToken = this.attackTokenIds.includes(b.id);

        if (hasAttackToken) {
          // TOKEN HOLDER: Lunges aggressively from the ring to strike the player!
          if (distToPlayer > 2.05) {
            b.state = 'CHASE';
            toPlayer.normalize();
            b.position.addScaledVector(toPlayer, (b.archetype === 'ninja' ? 7.2 : 6.2) * dt);

            if (r) {
              r.walkPhase = (r.walkPhase + dt * 13) % (Math.PI * 2);
              const swing = Math.sin(r.walkPhase) * 0.75;
              r.rightThigh.rotation.x = swing;
              r.leftThigh.rotation.x = -swing;
              r.rightShin.rotation.x = Math.max(0, -swing);
              r.leftShin.rotation.x = Math.max(0, swing);
              r.rightUpperArm.rotation.x = -swing * 0.8;
              r.leftUpperArm.rotation.x = swing * 0.8;
              r.spine.rotation.x = 0.26;
            }
          } else {
            b.state = 'ATTACK_PREP';
            b.attackTimer += dt;

            const isSecondHit = b.attackComboPhase === 1;
            const windupEnd = isSecondHit ? 0.95 : 0.58;
            const swingEnd = isSecondHit ? 1.14 : 0.76;

            if (b.attackTimer < windupEnd) {
              const showCue = (!isSecondHit && b.attackTimer > 0.22) || (isSecondHit && b.attackTimer > 0.74);
              dangerImminent = showCue;
              if (b.dangerIndicator) {
                const pulse = Math.sin(b.attackTimer * 16) * 0.4 + 0.6;
                (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = showCue ? pulse : 0;
                b.dangerIndicator.scale.setScalar(1.0 + Math.sin(b.attackTimer * 14) * 0.4);
              }
              if (r) {
                r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, isSecondHit ? -1.8 : -2.4, 18, dt);
                r.rightUpperArm.rotation.z = THREE.MathUtils.damp(r.rightUpperArm.rotation.z, isSecondHit ? -0.55 : 0.45, 18, dt);
                r.rightForearm.rotation.x = THREE.MathUtils.damp(r.rightForearm.rotation.x, -1.25, 18, dt);
                r.spine.rotation.x = THREE.MathUtils.damp(r.spine.rotation.x, -0.32, 18, dt);
                r.spine.rotation.y = THREE.MathUtils.damp(r.spine.rotation.y, isSecondHit ? -0.5 : 0.45, 18, dt);
                r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, 0.70, 18, dt);
                r.rightThigh.rotation.x = THREE.MathUtils.damp(r.rightThigh.rotation.x, -0.48, 18, dt);
                r.leftThigh.rotation.x = THREE.MathUtils.damp(r.leftThigh.rotation.x, 0.48, 18, dt);
              }
            } else {
              if (b.dangerIndicator) {
                (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
              }
              if (r) {
                r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, 1.25, 42, dt);
                r.rightUpperArm.rotation.z = THREE.MathUtils.damp(r.rightUpperArm.rotation.z, -0.22, 42, dt);
                r.rightForearm.rotation.x = THREE.MathUtils.damp(r.rightForearm.rotation.x, 0.15, 42, dt);
                r.spine.rotation.x = THREE.MathUtils.damp(r.spine.rotation.x, 0.45, 42, dt);
                r.spine.rotation.y = THREE.MathUtils.damp(r.spine.rotation.y, isSecondHit ? 0.45 : -0.38, 42, dt);
              }

              if (b.attackTimer >= swingEnd) {
                if (this.isParrying) {
                  b.attackTimer = 0;
                  b.attackComboPhase = 0;
                  this.attackTokenIds = this.attackTokenIds.filter((id) => id !== b.id);
                  this.attackTokenCooldown = 0.65;
                  b.state = 'STUNNED';
                  b.stumbleTimer = 2.6;
                  b.flinchTimer = 2.6;
                  const pushBack = b.position.clone().sub(playerPos).setY(0).normalize();
                  b.velocity.addScaledVector(pushBack, 8.5);
                  soundEngine.playKatanaParry();
                  this.spawnHitSparks(b.position, pushBack, true, true);
                  continue;
                }

                const dmgVal = b.archetype === 'bruiser' ? 24 : isSecondHit ? 14 : 16;
                onPlayerDamage(dmgVal);
                soundEngine.playPunch(0);
                this.spawnHitSparks(playerPos, undefined, false, false);

                // 2-Hit Enemy Combo Chain for Ninja & Punk!
                const canChainSecond = !isSecondHit && (b.archetype === 'ninja' || b.archetype === 'punk') && distToPlayer < 3.1 && Math.random() < 0.55;
                if (canChainSecond) {
                  b.attackComboPhase = 1;
                } else {
                  b.attackTimer = 0;
                  b.attackComboPhase = 0;
                  this.attackTokenIds = this.attackTokenIds.filter((id) => id !== b.id);
                  this.attackTokenCooldown = 0.48;
                }
              }
            }
          }
        } else {
          // NON-TOKEN HOLDER: Tactically encircles the player in a coordinated ring!
          b.state = 'CHASE';
          const ringRad = 3.9 + (b.id % 3) * 0.45;
          const orbitAngle = (b.ringSlotAngle ?? 0) + this.animTime * 0.22;
          const targetRingX = playerPos.x + Math.sin(orbitAngle) * ringRad;
          const targetRingZ = playerPos.z + Math.cos(orbitAngle) * ringRad;
          const toSlot = new THREE.Vector3(targetRingX - b.position.x, 0, targetRingZ - b.position.z);
          const distToSlot = toSlot.length();

          if (distToSlot > 0.35) {
            toSlot.normalize();
            b.position.addScaledVector(toSlot, Math.min(5.2, distToSlot * 3.8) * dt);
          }

          if (b.dangerIndicator) {
            (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
          }

          if (r) {
            r.walkPhase = (r.walkPhase + dt * 7.5) % (Math.PI * 2);
            const swing = Math.sin(r.walkPhase) * 0.4;
            r.rightThigh.rotation.x = swing;
            r.leftThigh.rotation.x = -swing;
            r.rightShin.rotation.x = Math.max(0, -swing);
            r.leftShin.rotation.x = Math.max(0, swing);

            r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, -1.15, 14, dt);
            r.rightUpperArm.rotation.z = THREE.MathUtils.damp(r.rightUpperArm.rotation.z, -0.30, 14, dt);
            r.rightForearm.rotation.x = THREE.MathUtils.damp(r.rightForearm.rotation.x, -1.25, 14, dt);

            r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, -1.15, 14, dt);
            r.leftUpperArm.rotation.z = THREE.MathUtils.damp(r.leftUpperArm.rotation.z, 0.30, 14, dt);
            r.leftForearm.rotation.x = THREE.MathUtils.damp(r.leftForearm.rotation.x, -1.25, 14, dt);
            r.spine.rotation.x = 0.16;
          }
        }
      } else {
        if (b.laserLine) b.laserLine.visible = false;
        b.state = 'PATROL';
        b.patrolAngle += (b.alertState === 'SUSPICIOUS' ? 0.12 : 0.45) * dt;
        const pRad = Math.min(4.8, (b.roofBounds ? Math.min(b.roofBounds.maxX - b.roofBounds.minX, b.roofBounds.maxZ - b.roofBounds.minZ) * 0.25 : 4.5));
        const targetPX = b.spawnPoint.x + Math.cos(b.patrolAngle) * pRad;
        const targetPZ = b.spawnPoint.z + Math.sin(b.patrolAngle) * pRad;
        b.position.x = THREE.MathUtils.damp(b.position.x, targetPX, 4, dt);
        b.position.z = THREE.MathUtils.damp(b.position.z, targetPZ, 4, dt);
        b.mesh.rotation.y = b.patrolAngle + Math.PI / 2;

        if (r) {
          r.walkPhase = (r.walkPhase + dt * 4.5) % (Math.PI * 2);
          const swing = Math.sin(r.walkPhase) * 0.4;
          r.rightThigh.rotation.x = swing;
          r.leftThigh.rotation.x = -swing;
          r.rightUpperArm.rotation.x = -swing * 0.5;
          r.leftUpperArm.rotation.x = swing * 0.5;
          r.spine.rotation.x = 0.05;
        }
      }

      // 1. Airborne check & Real Gravity (Pull bandits down to roof!)
      if (b.position.y > b.spawnPoint.y + 0.05 || b.velocity.y > 0.3) {
        b.isAirborne = true;
        b.velocity.y += -28.0 * dt;
        if (r) {
          r.spine.rotation.x = THREE.MathUtils.damp(r.spine.rotation.x, -0.4, 15, dt);
          r.leftUpperArm.rotation.x = THREE.MathUtils.damp(r.leftUpperArm.rotation.x, -2.1, 15, dt);
          r.rightUpperArm.rotation.x = THREE.MathUtils.damp(r.rightUpperArm.rotation.x, -2.1, 15, dt);
          r.leftThigh.rotation.x = THREE.MathUtils.damp(r.leftThigh.rotation.x, -0.8, 15, dt);
          r.rightThigh.rotation.x = THREE.MathUtils.damp(r.rightThigh.rotation.x, 0.4, 15, dt);
        }
      }

      // 2. Integrate velocity & apply framerate-independent air/ground drag
      b.position.addScaledVector(b.velocity, dt);
      const dragRate = b.isAirborne ? 2.4 : 8.2;
      const friction = Math.max(0, 1 - dragRate * dt);
      b.velocity.x *= friction;
      b.velocity.z *= friction;

      // 2B. Solid Rooftop Obstacle Push-Out (Doghouses, HVACs, Water Towers, Pillars)
      const bRad = 0.48;
      for (const obs of obstacles) {
        if (b.position.y < obs.max.y - 0.1 && b.position.y + 1.8 > obs.min.y + 0.05) {
          if (
            b.position.x > obs.min.x - bRad &&
            b.position.x < obs.max.x + bRad &&
            b.position.z > obs.min.z - bRad &&
            b.position.z < obs.max.z + bRad
          ) {
            const dLeft = Math.abs(b.position.x - (obs.min.x - bRad));
            const dRight = Math.abs(obs.max.x + bRad - b.position.x);
            const dBack = Math.abs(b.position.z - (obs.min.z - bRad));
            const dFront = Math.abs(obs.max.z + bRad - b.position.z);
            const minD = Math.min(dLeft, dRight, dBack, dFront);
            if (minD === dLeft) b.position.x = obs.min.x - bRad;
            else if (minD === dRight) b.position.x = obs.max.x + bRad;
            else if (minD === dBack) b.position.z = obs.min.z - bRad;
            else b.position.z = obs.max.z + bRad;
          }
        }
      }

      // 3. Rooftop floor collision & touchdown impact
      if (b.position.y <= b.spawnPoint.y) {
        if (b.isAirborne) {
          b.isAirborne = false;
          b.stumbleTimer = 0.32;
          soundEngine.playPunch(0);
        }
        b.position.y = b.spawnPoint.y;
        b.velocity.y = 0;
      }

      // Stumble recovery animation upon landing
      if (b.stumbleTimer > 0) {
        b.stumbleTimer -= dt;
        if (r) {
          r.spine.rotation.x = THREE.MathUtils.damp(r.spine.rotation.x, 0.35, 18, dt);
          r.rightShin.rotation.x = THREE.MathUtils.damp(r.rightShin.rotation.x, 0.75, 18, dt);
          r.leftShin.rotation.x = THREE.MathUtils.damp(r.leftShin.rotation.x, 0.75, 18, dt);
        }
      }

      // 4. Rooftop Perimeter Check: Lethal Edge Knockoff on heavy blows vs. Parapet THUD Rebound!
      if (b.roofBounds) {
        const { minX, maxX, minZ, maxZ } = b.roofBounds;
        const hitEdge = b.position.x < minX || b.position.x > maxX || b.position.z < minZ || b.position.z > maxZ;
        if (hitEdge) {
          const horizSpeed = Math.hypot(b.velocity.x, b.velocity.z);
          const canKnockOff =
            b.spawnPoint.y >= 8.0 &&
            (horizSpeed > 8.5 || b.hitReactionType === 'thrust' || b.hitReactionType === 'heavy' || b.isAirborne);

          if (canKnockOff) {
            b.state = 'FALLING_OFF_ROOF';
            b.fallTimer = 0;
            b.fallTriggeredKO = false;
            // Push cleanly past parapet rim into freefall
            if (b.position.x < minX) b.position.x = minX - 1.1;
            else if (b.position.x > maxX) b.position.x = maxX + 1.1;
            if (b.position.z < minZ) b.position.z = minZ - 1.1;
            else if (b.position.z > maxZ) b.position.z = maxZ + 1.1;
            b.velocity.y = Math.max(b.velocity.y, 4.2);
            soundEngine.playDodgeWhoosh();
            this.spawnHitSparks(b.position, undefined, false, true);
            b.mesh.position.copy(b.position);
            continue;
          }

          if (b.position.x < minX) {
            b.position.x = minX;
            if (b.velocity.x < 0) {
              b.velocity.x = -b.velocity.x * 0.4;
              this.spawnComicPopup(b.position, 'THUD!');
            }
          } else if (b.position.x > maxX) {
            b.position.x = maxX;
            if (b.velocity.x > 0) {
              b.velocity.x = -b.velocity.x * 0.4;
              this.spawnComicPopup(b.position, 'THUD!');
            }
          }
          if (b.position.z < minZ) {
            b.position.z = minZ;
            if (b.velocity.z < 0) {
              b.velocity.z = -b.velocity.z * 0.4;
              this.spawnComicPopup(b.position, 'THUD!');
            }
          } else if (b.position.z > maxZ) {
            b.position.z = maxZ;
            if (b.velocity.z > 0) {
              b.velocity.z = -b.velocity.z * 0.4;
              this.spawnComicPopup(b.position, 'THUD!');
            }
          }
        }
      }

      b.healthBarMesh.quaternion.copy(camera.quaternion);
      if (b.state !== 'ATTACK_PREP' && b.dangerIndicator) {
        (b.dangerIndicator.material as THREE.MeshBasicMaterial).opacity = 0;
      }

      b.mesh.position.copy(b.position);
    }

    onSpiderSense(dangerImminent);
    if (dangerImminent && Math.random() < 0.08) {
      soundEngine.playSpiderSense();
    }

    // UPDATE PROCEDURAL 3D HIT SPARKS (Clean, fast, no billboard text artifacts)
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.life -= dt;
      sp.velocity.y -= 24 * dt;
      sp.mesh.position.addScaledVector(sp.velocity, dt);
      const ratio = Math.max(0, sp.life / sp.maxLife);
      const currentScale = sp.baseScale * ratio;
      sp.mesh.scale.set(currentScale, currentScale, currentScale);

      if (sp.life <= 0) {
        this.group.remove(sp.mesh);
        this.sparks.splice(i, 1);
      }
    }

    // UPDATE SLASH FLASHES
    for (let i = this.slashFlashes.length - 1; i >= 0; i--) {
      const sf = this.slashFlashes[i];
      sf.life -= dt;
      const ratio = Math.max(0, sf.life / sf.maxLife);
      const expand = 1.0 + (1.0 - ratio) * 1.8;
      sf.mesh.scale.set(expand, expand, expand);
      if ('opacity' in (sf.mesh.material as any)) {
        (sf.mesh.material as any).opacity = ratio * 0.9;
      }
      if (sf.life <= 0) {
        this.group.remove(sf.mesh);
        this.slashFlashes.splice(i, 1);
      }
    }
  }
}
