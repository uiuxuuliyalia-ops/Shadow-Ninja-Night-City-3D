/**
 * NinjaModel: Advanced anatomical skeletal rig for Shadow Ninja.
 * 100% Original IP: "Shadow Ninja: Night City"
 * Features:
 * - Natural human joint kinematics (forearms flex forward, knees bend backward).
 * - Exact anatomical bone positioning with proper right/left signs (zero crossed limbs).
 * - Sculpted deltoid shoulder pads, olecranon elbow joint articulation, patella kneecaps.
 * - Shinobi stealth cowl, metallic hitai-ate protector plate, and glowing cyber-tactical visor.
 * - Dynamic wind-fluttering ninja scarf responding smoothly to speed and acrobatics.
 * - Traditional Ninjato / Katana back scabbard with wrapped hilt and gold tsuba.
 * - Forearm grapple gauntlets with titanium winches and harpoon nozzles.
 * - 5 Custom Original Suits:
 *   1. 'shadow' - Тень Шиноби (Obsidian Stealth with Crimson Cord)
 *   2. 'ronin'  - Кибер-Ронин (Gunmetal Heavy Plate with Gold Trims)
 *   3. 'ghost'  - Белый Призрак (Arctic Ceramic White Nano-Weave)
 *   4. 'oni'    - Демон Они (Demonic Lacquer Crimson & Horned Crest)
 *   5. 'neon'   - Неоновый Агент (Cyberpunk Ultraviolet with Emerald Optics)
 */

import * as THREE from 'three';
import { soundEngine } from './SoundEngine';
import { EnemyWeaponType } from '../types/pgf';
import {
  SecondOrderSpring,
  SecondOrderSpringVec3,
  solveTwoBoneIK,
  computeStrideFootTarget,
  computeHeadLookAngles,
} from './BiomechanicsIK';
import type { HeroLabArmMode } from './HeroArmKinematics';

export type SuitType = 'shadow' | 'ronin' | 'ghost' | 'oni' | 'neon';
export type OutfitMode = 'latex' | 'street_hoodie';

export interface NinjaBiomechanicsContext {
  worldPos?: THREE.Vector3;
  facingAngle?: number;
  leftFootGroundOffset?: number;
  rightFootGroundOffset?: number;
  lookTargetWorld?: THREE.Vector3 | null;
  grappleAnchorWorld?: THREE.Vector3 | null;
  verticalVelocity?: number;
  yawVelocity?: number;
  isWalking?: boolean;
  aimPitch?: number;
  isDead?: boolean;
}

export interface NinjaRig {
  group: THREE.Group;
  hips: THREE.Group;
  spineLumbar: THREE.Group;
  spineThorax: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  // Facial animation handles (Living Eyes & Articulated Brows)
  browL: THREE.Group;
  browR: THREE.Group;
  eyeLensL: THREE.Mesh;
  eyeLensR: THREE.Mesh;
  // Scarf bones for dynamic wind simulation
  scarfRoot: THREE.Group;
  scarfMid: THREE.Group;
  scarfTip: THREE.Group;
  // Open Jacket tail flaps (street_hoodie mode)
  jacketTailL: THREE.Group;
  jacketTailR: THREE.Group;
  // Katana Scabbard & Hand Weapon
  scabbardGroup: THREE.Group;
  scabbardHilt: THREE.Group;
  katanaHandGroup: THREE.Group;
  katanaPivotGroup: THREE.Group;
  batHandGroup: THREE.Group;
  ninjatoHandGroup: THREE.Group;
  rifleHandGroup: THREE.Group;
  rifleMuzzleNode: THREE.Object3D;
  knuckleHandGroup: THREE.Group;
  leftKnuckleGroup: THREE.Group;
  bladeTipNode: THREE.Object3D;
  bladeBaseNode: THREE.Object3D;
  bladeTrailMesh: THREE.Mesh;
  bladeMat?: THREE.MeshStandardMaterial;
  bladeEdgeMat?: THREE.MeshStandardMaterial;
  // Arms
  leftClavicle: THREE.Group;
  leftUpperArm: THREE.Group;
  leftForearm: THREE.Group;
  leftHand: THREE.Group;
  rightClavicle: THREE.Group;
  rightUpperArm: THREE.Group;
  rightForearm: THREE.Group;
  rightHand: THREE.Group;
  // Legs
  leftThigh: THREE.Group;
  leftShin: THREE.Group;
  leftFoot: THREE.Group;
  rightThigh: THREE.Group;
  rightShin: THREE.Group;
  rightFoot: THREE.Group;
  // Grapple & Sensor Nodes
  rightWristAnchorNode: THREE.Object3D;
  leftWristAnchorNode: THREE.Object3D;
  shadowSenseAlertMesh: THREE.Group; // Ninja Instinct Sensory Radar
  visorMesh: THREE.Mesh;
  primaryMeshes: THREE.Mesh[];
  secondaryMeshes: THREE.Mesh[];
  accentMeshes: THREE.Mesh[];
  metallicMeshes: THREE.Mesh[];
  scarfMeshes: THREE.Mesh[];
  backDecalMesh: THREE.Mesh;
  // Modular Outfit visibility & material handles
  latexOnlyNodes: THREE.Object3D[];
  hoodieOnlyNodes: THREE.Object3D[];
  hoodieMat: THREE.MeshStandardMaterial;
  jacketMat: THREE.MeshStandardMaterial;
  cargoMat: THREE.MeshStandardMaterial;
  gloveMat: THREE.MeshStandardMaterial;
  bootMat: THREE.MeshStandardMaterial;
}

export class ClassicNinjaCharacter {
  public mesh: THREE.Group;
  public rig: NinjaRig;
  public currentSuit: SuitType = 'shadow';
  public currentOutfit: OutfitMode = 'latex';
  private animTime = 0;

  // Procedural Leg Locomotion & Footsteps
  private stridePhase = 0;
  private wallStridePhase = 0;
  private prevFootstepSide: 'left' | 'right' | null = null;
  private combatRecoverTimer = 0;
  private prevComboActive = false;

  // Attack, Stance & Finisher Animation timers (15 Unique Multi-Series Poses)
  public comboSeries = 0; // 0: Katana Master, 1: Wushu Mixed, 2: Acrobatic Spins
  public comboStep = 0;   // 0..4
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
  private activeTrophyWeapon: EnemyWeaponType | null = null;
  public rifleFireTimer = 0;

  public setActiveTrophyWeapon(weapon: EnemyWeaponType | null) {
    this.activeTrophyWeapon = weapon;
  }

  public getActiveTrophyWeapon(): EnemyWeaponType | null {
    return this.activeTrophyWeapon;
  }

  public triggerRifleShot() {
    this.rifleFireTimer = 0.24;
    this.comboTimer = 0;
    this.meleeTimer = 0;
    this.katanaTimer = 0;
  }

  public getRifleMuzzlePosition(outVec: THREE.Vector3) {
    if (this.activeTrophyWeapon === 'rifle') {
      this.rig.rifleMuzzleNode.getWorldPosition(outVec);
    } else {
      this.rig.rightWristAnchorNode.getWorldPosition(outVec);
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
    // 180 ms window at the end of the follow-through arc for seamless combo chaining
    return this.comboTimer <= 0.18;
  }

  // Air Combos & Juggles (Shadow Clan Aerial Combat System)
  public airJuggleStep = 0; // 0: Air Spin Slash, 1: Grapple-Yank Juggle, 2: Ground Plunge Slam
  public airJuggleTimer = 0;
  public airJuggleDuration = 0.32;
  public isPerfectDodging = false;

  // Katana Blade Neon Ribbon Trail History & Scratch Buffers
  private trailHistory: { base: THREE.Vector3; tip: THREE.Vector3 }[] = [];
  private readonly MAX_TRAIL_SEGMENTS = 18;
  private trailFadeTimer = 0;
  private readonly TRAIL_FADE_DURATION = 0.14;
  private _trailBase = new THREE.Vector3();
  private _trailTip = new THREE.Vector3();

  // Biomechanical Second-Order Spring Physics (Real Human Weight & Follow-Through)
  private hipsYSpring = new SecondOrderSpring(4.8, 0.62, 0.6, 0.95);
  private hipsXSpring = new SecondOrderSpring(3.4, 0.78, 0.4, 0);
  private spinePitchSpring = new SecondOrderSpring(4.2, 0.66, 0.75, 0.08);
  private spineRollSpring = new SecondOrderSpring(4.4, 0.72, 0.7, 0);
  private spineYawSpring = new SecondOrderSpring(5.0, 0.74, 0.8, 0);
  private headYawSpring = new SecondOrderSpring(3.8, 0.84, 0.35, 0);
  private headPitchSpring = new SecondOrderSpring(3.8, 0.84, 0.35, 0);
  private leftFootOffsetSpring = new SecondOrderSpring(8.5, 0.85, 0.9, 0);
  private rightFootOffsetSpring = new SecondOrderSpring(8.5, 0.85, 0.9, 0);
  private scarfPitchSpring1 = new SecondOrderSpring(4.5, 0.45, 0.5, -0.2);
  private scarfPitchSpring2 = new SecondOrderSpring(5.2, 0.40, 0.3, -0.15);
  private scarfPitchSpring3 = new SecondOrderSpring(5.8, 0.36, 0.2, -0.1);
  private scarfRollSpring = new SecondOrderSpring(4.8, 0.42, 0.4, 0);
  private jacketTailSpringL = new SecondOrderSpring(5.4, 0.48, 0.4, 0.08);
  private jacketTailSpringR = new SecondOrderSpring(5.4, 0.48, 0.4, 0.08);
  private browFurrow = 0.08;
  private eyeSquint = 1.0;
  private leftHandSpring = new SecondOrderSpringVec3(6.8, 0.78, 0.8, new THREE.Vector3(0.22, -0.18, 0.06));
  private rightHandSpring = new SecondOrderSpringVec3(6.8, 0.78, 0.8, new THREE.Vector3(-0.22, -0.18, 0.06));

  // Pre-allocated Zero-GC IK & Math Scratch Buffers
  private _hipRootL = new THREE.Vector3(0.12, -0.10, 0);
  private _hipRootR = new THREE.Vector3(-0.12, -0.10, 0);
  private _footTargetL = new THREE.Vector3();
  private _footTargetR = new THREE.Vector3();
  private _kneePoleL = new THREE.Vector3(0.14, 0.05, 1.0);
  private _kneePoleR = new THREE.Vector3(-0.14, 0.05, 1.0);
  private _shoulderRootL = new THREE.Vector3(0.28, 0.24, 0);
  private _shoulderRootR = new THREE.Vector3(-0.28, 0.24, 0);
  private _handTargetL = new THREE.Vector3();
  private _handTargetR = new THREE.Vector3();
  private _elbowPoleL = new THREE.Vector3(0.32, -0.15, -0.95);
  private _elbowPoleR = new THREE.Vector3(-0.32, -0.15, -0.95);
  private _upperQuatL = new THREE.Quaternion();
  private _lowerQuatL = new THREE.Quaternion();
  private _upperQuatR = new THREE.Quaternion();
  private _lowerQuatR = new THREE.Quaternion();
  private _armUpperQuatL = new THREE.Quaternion();
  private _armLowerQuatL = new THREE.Quaternion();
  private _armUpperQuatR = new THREE.Quaternion();
  private _armLowerQuatR = new THREE.Quaternion();
  private _twistQuat = new THREE.Quaternion();
  private _legCombinedQuat = new THREE.Quaternion();
  private _shinForward = new THREE.Vector3();
  private _yDown = new THREE.Vector3(0, -1, 0);
  private _grappleLocal = new THREE.Vector3();
  private _lookAngles = { yaw: 0, pitch: 0 };
  private idleShiftPhase = 0;
  private labArmMode: HeroLabArmMode = {
    flexExtendTest: false,
    flexTargetDeg: 68,
    deepCombatSwing: false,
  };

  public setLabArmMode(mode: Partial<HeroLabArmMode>): void {
    Object.assign(this.labArmMode, mode);
  }

  public getElbowAnglesDeg(): { right: number; left: number } {
    return {
      right: Math.round(THREE.MathUtils.radToDeg(Math.abs(this.rig.rightForearm.rotation.x))),
      left: Math.round(THREE.MathUtils.radToDeg(Math.abs(this.rig.leftForearm.rotation.x))),
    };
  }

  // Textures cache for suits & procedural PBR surface micro-detail
  private suitTextures: Record<SuitType, THREE.CanvasTexture>;
  private kevlarBumpMap: THREE.CanvasTexture;
  private kevlarRoughMap: THREE.CanvasTexture;
  private textileBumpMap: THREE.CanvasTexture;
  private textileRoughMap: THREE.CanvasTexture;
  private leatherBumpMap: THREE.CanvasTexture;
  private leatherRoughMap: THREE.CanvasTexture;

  constructor() {
    this.suitTextures = {
      shadow: this.createSuitTexture('shadow'),
      ronin: this.createSuitTexture('ronin'),
      ghost: this.createSuitTexture('ghost'),
      oni: this.createSuitTexture('oni'),
      neon: this.createSuitTexture('neon'),
    };
    const kevlar = this.createSurfaceDataMaps('kevlar');
    this.kevlarBumpMap = kevlar.bumpMap;
    this.kevlarRoughMap = kevlar.roughnessMap;
    const textile = this.createSurfaceDataMaps('textile');
    this.textileBumpMap = textile.bumpMap;
    this.textileRoughMap = textile.roughnessMap;
    const leather = this.createSurfaceDataMaps('leather');
    this.leatherBumpMap = leather.bumpMap;
    this.leatherRoughMap = leather.roughnessMap;

    this.mesh = new THREE.Group();
    this.rig = this.buildAnatomicalCharacterMesh();
    this.mesh.add(this.rig.group);
    this.setSuit('shadow');
    this.setOutfit('latex');
  }

  private createSurfaceDataMaps(kind: 'kevlar' | 'textile' | 'leather'): {
    bumpMap: THREE.CanvasTexture;
    roughnessMap: THREE.CanvasTexture;
  } {
    const size = 256;
    const bCan = document.createElement('canvas');
    bCan.width = size;
    bCan.height = size;
    const bCtx = bCan.getContext('2d')!;

    const rCan = document.createElement('canvas');
    rCan.width = size;
    rCan.height = size;
    const rCtx = rCan.getContext('2d')!;

    if (kind === 'kevlar') {
      bCtx.fillStyle = '#808080';
      bCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#686868';
      rCtx.fillRect(0, 0, size, size);
      const step = 16;
      for (let y = 0; y < size; y += step) {
        const off = ((y / step) % 2) * (step * 0.5);
        for (let x = -step; x < size + step; x += step) {
          bCtx.fillStyle = '#c8c8c8';
          bCtx.fillRect(x + off + 2, y + 2, step - 4, step - 4);
          bCtx.fillStyle = '#484848';
          bCtx.fillRect(x + off + 4, y + 4, step - 8, 2);
          rCtx.fillStyle = (x + y) % 32 === 0 ? '#404040' : '#5e5e5e';
          rCtx.fillRect(x + off + 2, y + 2, step - 4, step - 4);
        }
      }
    } else if (kind === 'textile') {
      bCtx.fillStyle = '#828282';
      bCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#dcdcdc';
      rCtx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 4) {
        for (let x = 0; x < size; x += 4) {
          const weave = ((x + y) % 8 === 0);
          bCtx.fillStyle = weave ? '#a6a6a6' : '#6e6e6e';
          bCtx.fillRect(x, y, 3, 3);
          rCtx.fillStyle = weave ? '#e6e6e6' : '#c8c8c8';
          rCtx.fillRect(x, y, 3, 3);
        }
      }
    } else {
      bCtx.fillStyle = '#888888';
      bCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#707070';
      rCtx.fillRect(0, 0, size, size);
      for (let i = 0; i < 1800; i++) {
        const x = ((i * 73) % size);
        const y = ((i * 139) % size);
        const shade = (i % 3 === 0) ? '#9e9e9e' : '#747474';
        bCtx.fillStyle = shade;
        bCtx.fillRect(x, y, 3, 2);
        rCtx.fillStyle = (i % 4 === 0) ? '#505050' : '#7c7c7c';
        rCtx.fillRect(x, y, 4, 3);
      }
    }

    const bumpMap = new THREE.CanvasTexture(bCan);
    bumpMap.colorSpace = THREE.NoColorSpace;
    bumpMap.wrapS = THREE.RepeatWrapping;
    bumpMap.wrapT = THREE.RepeatWrapping;
    bumpMap.repeat.set(4, 4);

    const roughnessMap = new THREE.CanvasTexture(rCan);
    roughnessMap.colorSpace = THREE.NoColorSpace;
    roughnessMap.wrapS = THREE.RepeatWrapping;
    roughnessMap.wrapT = THREE.RepeatWrapping;
    roughnessMap.repeat.set(4, 4);

    return { bumpMap, roughnessMap };
  }

  private createSuitTexture(suit: SuitType): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    if (suit === 'shadow') {
      // Obsidian stealth base with subtle carbon weave
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, 512, 512);

      // Carbon weave microtexture
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      for (let y = 0; y < 512; y += 8) {
        for (let x = 0; x < 512; x += 8) {
          if ((x + y) % 16 === 0) ctx.fillRect(x, y, 4, 4);
        }
      }

      // Crimson ninja sash & stealth accent lines
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(120, 0);
      ctx.lineTo(256, 512);
      ctx.moveTo(392, 0);
      ctx.lineTo(256, 512);
      ctx.stroke();
    } else if (suit === 'ronin') {
      // Gunmetal cyber-armor plating
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, 512, 512);

      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 6;
      for (let y = 32; y < 512; y += 64) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }

      ctx.strokeStyle = '#eab308';
      ctx.lineWidth = 3;
      ctx.strokeRect(180, 180, 152, 152);
    } else if (suit === 'ghost') {
      // Arctic ceramic white with slate joints
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, 512, 512);

      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(0, 0, 120, 512);
      ctx.fillRect(392, 0, 120, 512);

      ctx.fillStyle = 'rgba(148, 163, 184, 0.25)';
      for (let y = 0; y < 512; y += 12) {
        for (let x = 0; x < 512; x += 12) {
          if ((x + y) % 24 === 0) ctx.fillRect(x, y, 5, 5);
        }
      }
    } else if (suit === 'oni') {
      // Demonic crimson lacquer & black scales
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(0, 0, 512, 512);

      ctx.fillStyle = '#18181b';
      ctx.fillRect(0, 0, 140, 512);
      ctx.fillRect(372, 0, 140, 512);

      ctx.strokeStyle = '#450a0a';
      ctx.lineWidth = 3;
      for (let y = 16; y < 512; y += 32) {
        ctx.beginPath();
        for (let x = 0; x < 512; x += 32) {
          ctx.arc(x + 16, y, 14, 0, Math.PI);
        }
        ctx.stroke();
      }
    } else {
      // 'neon' - Cyberpunk ultraviolet with neon emerald grid
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(0, 0, 512, 512);

      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 3;
      for (let y = 20; y < 512; y += 48) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(512, y);
        ctx.stroke();
      }
      for (let x = 20; x < 512; x += 48) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 512);
        ctx.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createBackCrestTexture(color: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    ctx.clearRect(0, 0, 256, 256);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 7;

    const cx = 128;
    const cy = 128;

    ctx.beginPath();
    ctx.arc(cx, cy, 95, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const x1 = cx + Math.cos(angle) * 78;
      const y1 = cy + Math.sin(angle) * 78;
      const x2 = cx + Math.cos(angle + 0.35) * 26;
      const y2 = cy + Math.sin(angle + 0.35) * 26;
      if (i === 0) ctx.moveTo(x1, y1);
      else ctx.lineTo(x1, y1);
      ctx.lineTo(x2, y2);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public setOutfit(outfit: OutfitMode) {
    this.currentOutfit = outfit;
    const isLatex = outfit === 'latex';

    this.rig.latexOnlyNodes.forEach((n) => {
      n.visible = isLatex;
    });
    this.rig.hoodieOnlyNodes.forEach((n) => {
      n.visible = !isLatex;
    });

    // Offset dynamic scarf collar slightly outward so it drapes cleanly outside raised jacket collar
    this.rig.scarfRoot.position.set(0, isLatex ? 0.04 : 0.02, isLatex ? -0.12 : -0.165);
    this.rig.backDecalMesh.visible = isLatex;
    this.setSuit(this.currentSuit);
  }

  public setSuit(suit: SuitType) {
    this.currentSuit = suit;
    const tex = this.suitTextures[suit];
    const isLatex = this.currentOutfit === 'latex';

    let primaryCol = 0x0f172a;
    let secondaryCol = 0x1e293b;
    let accentCol = 0xdc2626;
    let visorCol = 0xef4444;
    let scarfCol = 0xdc2626;
    let crestColStr = '#dc2626';
    let roughness = isLatex ? 0.34 : 0.42;
    let metalness = isLatex ? 0.24 : 0.16;

    let hoodieCol = 0x1e2430;
    let jacketCol = 0x0b0e14;
    let cargoCol = 0x18202c;

    if (suit === 'ronin') {
      primaryCol = 0x334155;
      secondaryCol = 0x1e293b;
      accentCol = 0xeab308;
      visorCol = 0x06b6d4;
      scarfCol = 0x0284c7;
      crestColStr = '#eab308';
      roughness = 0.28;
      metalness = 0.72;
      hoodieCol = 0x334155;
      jacketCol = 0x111827;
      cargoCol = 0x262e3d;
    } else if (suit === 'ghost') {
      primaryCol = 0xf8fafc;
      secondaryCol = 0x64748b;
      accentCol = 0x38bdf8;
      visorCol = 0x38bdf8;
      scarfCol = 0x0284c7;
      crestColStr = '#38bdf8';
      roughness = 0.24;
      metalness = 0.28;
      hoodieCol = 0xdce5f0;
      jacketCol = 0x334155;
      cargoCol = 0x475569;
    } else if (suit === 'oni') {
      primaryCol = 0x7f1d1d;
      secondaryCol = 0x18181b;
      accentCol = 0xf59e0b;
      visorCol = 0xf97316;
      scarfCol = 0xb91c1c;
      crestColStr = '#f59e0b';
      roughness = 0.30;
      metalness = 0.45;
      hoodieCol = 0x5c1919;
      jacketCol = 0x141216;
      cargoCol = 0x1f1a1c;
    } else if (suit === 'neon') {
      primaryCol = 0x1e1b4b;
      secondaryCol = 0x312e81;
      accentCol = 0x10b981;
      visorCol = 0x10b981;
      scarfCol = 0xa855f7;
      crestColStr = '#10b981';
      roughness = 0.35;
      metalness = 0.5;
      hoodieCol = 0x241d4b;
      jacketCol = 0x0c1020;
      cargoCol = 0x171a2e;
    }

    this.rig.primaryMeshes.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.map = tex;
      mat.bumpMap = this.kevlarBumpMap;
      mat.bumpScale = isLatex ? 0.014 : 0.008;
      mat.roughnessMap = this.kevlarRoughMap;
      mat.color.setHex(primaryCol);
      mat.roughness = roughness;
      mat.metalness = metalness;
      mat.needsUpdate = true;
    });

    this.rig.secondaryMeshes.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.bumpMap = this.kevlarBumpMap;
      mat.bumpScale = 0.01;
      mat.color.setHex(secondaryCol);
      mat.roughness = roughness;
      mat.metalness = metalness;
      mat.needsUpdate = true;
    });

    this.rig.accentMeshes.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.color.setHex(accentCol);
      mat.needsUpdate = true;
    });

    this.rig.scarfMeshes.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.color.setHex(scarfCol);
      mat.bumpMap = this.textileBumpMap;
      mat.bumpScale = 0.01;
      mat.needsUpdate = true;
    });

    this.rig.hoodieMat.color.setHex(hoodieCol);
    this.rig.hoodieMat.needsUpdate = true;
    this.rig.jacketMat.color.setHex(jacketCol);
    this.rig.jacketMat.needsUpdate = true;
    this.rig.cargoMat.color.setHex(cargoCol);
    this.rig.cargoMat.needsUpdate = true;

    const visorMat = this.rig.visorMesh.material as THREE.MeshStandardMaterial;
    visorMat.color.setHex(visorCol);
    visorMat.emissive.setHex(visorCol);
    visorMat.emissiveIntensity = 1.75;
    visorMat.needsUpdate = true;

    (this.rig.backDecalMesh.material as THREE.MeshBasicMaterial).map =
      this.createBackCrestTexture(crestColStr);
    (this.rig.backDecalMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
  }

  /**
   * Anatomical bone construction:
   * Rigged with natural athletic human proportions, broad deltoids,
   * anatomical elbow hinge, patella kneecaps, sculpted facial anatomy,
   * and modular Tactical Latex vs. Street Hoodie + Open Leather Jacket layers.
   * STRICT NOTE: isRight ? -1 : 1 ensures +X is Left and -X is Right,
   * matching Three.js standard mirror coordinates perfectly with ZERO crossing.
   */
  private buildAnatomicalCharacterMesh(): NinjaRig {
    const primaryMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.34,
      metalness: 0.24,
      map: this.suitTextures.shadow,
      bumpMap: this.kevlarBumpMap,
      bumpScale: 0.014,
      roughnessMap: this.kevlarRoughMap,
    });
    const secondaryMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.42,
      metalness: 0.26,
      bumpMap: this.kevlarBumpMap,
      bumpScale: 0.01,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.32,
      metalness: 0.35,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.9,
      roughness: 0.16,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.95,
      roughness: 0.2,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.75,
      roughness: 0.08,
      metalness: 0.85,
    });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.72,
      metalness: 0.06,
      bumpMap: this.textileBumpMap,
      bumpScale: 0.01,
      side: THREE.DoubleSide,
    });

    // Hero 2.0 Contrasting PBR Apparel Materials
    const hoodieMat = new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.9,
      metalness: 0.04,
      bumpMap: this.textileBumpMap,
      bumpScale: 0.018,
      roughnessMap: this.textileRoughMap,
    });
    const jacketMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e14,
      roughness: 0.36,
      metalness: 0.18,
      bumpMap: this.leatherBumpMap,
      bumpScale: 0.014,
      roughnessMap: this.leatherRoughMap,
      side: THREE.DoubleSide,
    });
    const cargoMat = new THREE.MeshStandardMaterial({
      color: 0x18202c,
      roughness: 0.88,
      metalness: 0.05,
      bumpMap: this.textileBumpMap,
      bumpScale: 0.016,
      roughnessMap: this.textileRoughMap,
    });
    const gloveMat = new THREE.MeshStandardMaterial({
      color: 0x111318,
      roughness: 0.45,
      metalness: 0.22,
      bumpMap: this.leatherBumpMap,
      bumpScale: 0.012,
    });
    const bootMat = new THREE.MeshStandardMaterial({
      color: 0x14161b,
      roughness: 0.54,
      metalness: 0.15,
      bumpMap: this.leatherBumpMap,
      bumpScale: 0.014,
    });
    const socketMat = new THREE.MeshStandardMaterial({
      color: 0x05070b,
      roughness: 0.92,
      metalness: 0.04,
    });
    const pupilMat = new THREE.MeshStandardMaterial({
      color: 0x020408,
      roughness: 0.08,
      metalness: 0.9,
    });

    const primaryMeshes: THREE.Mesh[] = [];
    const secondaryMeshes: THREE.Mesh[] = [];
    const accentMeshes: THREE.Mesh[] = [];
    const metallicMeshes: THREE.Mesh[] = [];
    const scarfMeshes: THREE.Mesh[] = [];
    const latexOnlyNodes: THREE.Object3D[] = [];
    const hoodieOnlyNodes: THREE.Object3D[] = [];

    const group = new THREE.Group();

    // PELVIS / HIPS
    const hips = new THREE.Group();
    hips.position.y = 0.95;
    group.add(hips);

    const pelvisMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.16, 0.22, 10),
      secondaryMat
    );
    pelvisMesh.rotation.y = Math.PI;
    pelvisMesh.castShadow = true;
    hips.add(pelvisMesh);
    secondaryMeshes.push(pelvisMesh);
    latexOnlyNodes.push(pelvisMesh);

    // Street Cargo Waistband + Dual Hinged Spring-Driven Open Jacket Tails (street_hoodie mode)
    const cargoPelvisMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.20, 0.19, 0.24, 10),
      cargoMat
    );
    cargoPelvisMesh.castShadow = true;
    hips.add(cargoPelvisMesh);
    hoodieOnlyNodes.push(cargoPelvisMesh);

    const cargoBelt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.206, 0.206, 0.055, 12),
      bootMat
    );
    cargoBelt.position.y = 0.08;
    hips.add(cargoBelt);
    hoodieOnlyNodes.push(cargoBelt);

    const cargoBeltBuckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.085, 0.062, 0.045),
      metalMat
    );
    cargoBeltBuckle.position.set(0, 0.08, 0.195);
    hips.add(cargoBeltBuckle);
    metallicMeshes.push(cargoBeltBuckle);
    hoodieOnlyNodes.push(cargoBeltBuckle);

    const jacketTailL = new THREE.Group();
    jacketTailL.position.set(0.115, 0.09, -0.15);
    hips.add(jacketTailL);
    hoodieOnlyNodes.push(jacketTailL);

    const tailMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.025), jacketMat);
    tailMeshL.position.set(0, -0.13, 0);
    tailMeshL.rotation.y = -0.18;
    tailMeshL.castShadow = true;
    jacketTailL.add(tailMeshL);

    const tailTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.025, 0.03), accentMat);
    tailTrimL.position.set(0, -0.25, 0);
    tailTrimL.rotation.y = -0.18;
    jacketTailL.add(tailTrimL);
    accentMeshes.push(tailTrimL);

    const jacketTailR = new THREE.Group();
    jacketTailR.position.set(-0.115, 0.09, -0.15);
    hips.add(jacketTailR);
    hoodieOnlyNodes.push(jacketTailR);

    const tailMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.26, 0.025), jacketMat);
    tailMeshR.position.set(0, -0.13, 0);
    tailMeshR.rotation.y = 0.18;
    tailMeshR.castShadow = true;
    jacketTailR.add(tailMeshR);

    const tailTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.205, 0.025, 0.03), accentMat);
    tailTrimR.position.set(0, -0.25, 0);
    tailTrimR.rotation.y = 0.18;
    jacketTailR.add(tailTrimR);
    accentMeshes.push(tailTrimR);

    // Tactical Latex Utility Belt + Buckle + Side Ammo/Smoke Canisters (latex mode)
    const beltStrap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.188, 0.188, 0.055, 12),
      gloveMat
    );
    beltStrap.position.y = 0.06;
    hips.add(beltStrap);
    latexOnlyNodes.push(beltStrap);

    const beltBuckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.088, 0.075, 0.045),
      goldMat
    );
    beltBuckle.position.set(0, 0.06, 0.18);
    hips.add(beltBuckle);
    metallicMeshes.push(beltBuckle);
    latexOnlyNodes.push(beltBuckle);

    for (const sideSign of [-1, 1]) {
      const canister = new THREE.Mesh(
        new THREE.CylinderGeometry(0.024, 0.024, 0.095, 8),
        metalMat
      );
      canister.position.set(sideSign * 0.185, 0.04, 0.055);
      hips.add(canister);
      metallicMeshes.push(canister);
      latexOnlyNodes.push(canister);
    }

    // Hip shuriken pouch on waist
    const pouch = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.105, 0.055),
      accentMat
    );
    pouch.position.set(0.195, 0.02, -0.02);
    hips.add(pouch);
    accentMeshes.push(pouch);

    // SPINE: LUMBAR SEGMENT (Lower Back & Athletic Obliques)
    const spineLumbar = new THREE.Group();
    spineLumbar.position.y = 0.11;
    hips.add(spineLumbar);

    const abdomenMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.17, 0.22, 10),
      primaryMat
    );
    abdomenMesh.position.y = 0.11;
    abdomenMesh.rotation.y = Math.PI;
    abdomenMesh.castShadow = true;
    spineLumbar.add(abdomenMesh);
    primaryMeshes.push(abdomenMesh);
    latexOnlyNodes.push(abdomenMesh);

    // Abdominal six-pack kevlar segments (latex mode)
    for (let row = 0; row < 2; row++) {
      for (const s of [-1, 1]) {
        const abSeg = new THREE.Mesh(
          new THREE.BoxGeometry(0.062, 0.065, 0.032),
          secondaryMat
        );
        abSeg.position.set(s * 0.042, 0.075 + row * 0.08, 0.165);
        abSeg.rotation.y = s * 0.16;
        spineLumbar.add(abSeg);
        secondaryMeshes.push(abSeg);
        latexOnlyNodes.push(abSeg);
      }
    }

    // Street Hoodie Lower Abdomen + Kangaroo Pocket (street_hoodie mode)
    const hoodieAbdomen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.23, 0.215, 0.24, 12),
      hoodieMat
    );
    hoodieAbdomen.position.y = 0.11;
    hoodieAbdomen.castShadow = true;
    spineLumbar.add(hoodieAbdomen);
    hoodieOnlyNodes.push(hoodieAbdomen);

    const kangarooPocket = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.13, 0.045),
      hoodieMat
    );
    kangarooPocket.position.set(0, 0.09, 0.20);
    spineLumbar.add(kangarooPocket);
    hoodieOnlyNodes.push(kangarooPocket);

    const hoodieHem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.218, 0.224, 0.045, 12),
      hoodieMat
    );
    hoodieHem.position.y = 0.01;
    spineLumbar.add(hoodieHem);
    hoodieOnlyNodes.push(hoodieHem);

    // Open Leather Jacket Lower Flaps on Lumbar
    for (const s of [-1, 1]) {
      const lowerFlap = new THREE.Mesh(
        new THREE.BoxGeometry(0.145, 0.23, 0.035),
        jacketMat
      );
      lowerFlap.position.set(s * 0.145, 0.11, 0.135);
      lowerFlap.rotation.y = s * 0.35;
      spineLumbar.add(lowerFlap);
      hoodieOnlyNodes.push(lowerFlap);

      const zipStrip = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, 0.22, 0.04),
        metalMat
      );
      zipStrip.position.set(s * 0.095, 0.11, 0.19);
      spineLumbar.add(zipStrip);
      metallicMeshes.push(zipStrip);
      hoodieOnlyNodes.push(zipStrip);
    }

    const jacketBackLower = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.23, 0.06),
      jacketMat
    );
    jacketBackLower.position.set(0, 0.11, -0.185);
    spineLumbar.add(jacketBackLower);
    hoodieOnlyNodes.push(jacketBackLower);

    // SPINE: THORAX SEGMENT (Chest & Broad Shoulders)
    const spineThorax = new THREE.Group();
    spineThorax.position.y = 0.22;
    spineLumbar.add(spineThorax);

    const chestMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.2, 0.3, 12),
      primaryMat
    );
    chestMesh.position.y = 0.15;
    chestMesh.rotation.y = Math.PI;
    chestMesh.castShadow = true;
    spineThorax.add(chestMesh);
    primaryMeshes.push(chestMesh);
    latexOnlyNodes.push(chestMesh);

    // Armored pectoral ninja plates (latex mode)
    const leftPlate = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.125, 0.042), secondaryMat);
    leftPlate.position.set(0.068, 0.17, 0.145);
    leftPlate.rotation.y = 0.15;
    spineThorax.add(leftPlate);
    secondaryMeshes.push(leftPlate);
    latexOnlyNodes.push(leftPlate);

    const rightPlate = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.125, 0.042), secondaryMat);
    rightPlate.position.set(-0.068, 0.17, 0.145);
    rightPlate.rotation.y = -0.15;
    spineThorax.add(rightPlate);
    secondaryMeshes.push(rightPlate);
    latexOnlyNodes.push(rightPlate);

    // Street Hoodie Upper Chest + Compression Tee Collar + Hanging Drawstrings + Open Leather Jacket
    const hoodieChest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.285, 0.235, 0.31, 12),
      hoodieMat
    );
    hoodieChest.position.y = 0.15;
    hoodieChest.castShadow = true;
    spineThorax.add(hoodieChest);
    hoodieOnlyNodes.push(hoodieChest);

    const innerTeeCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.125, 0.07, 10),
      gloveMat
    );
    innerTeeCollar.position.set(0, 0.295, 0.03);
    spineThorax.add(innerTeeCollar);
    hoodieOnlyNodes.push(innerTeeCollar);

    for (const s of [-1, 1]) {
      // Hanging hoodie collar drawstring + metallic aglet tip
      const stringCord = new THREE.Mesh(
        new THREE.CylinderGeometry(0.008, 0.008, 0.15, 6),
        accentMat
      );
      stringCord.position.set(s * 0.048, 0.21, 0.245);
      stringCord.rotation.z = s * 0.08;
      spineThorax.add(stringCord);
      accentMeshes.push(stringCord);
      hoodieOnlyNodes.push(stringCord);

      const aglet = new THREE.Mesh(
        new THREE.CylinderGeometry(0.010, 0.010, 0.025, 6),
        metalMat
      );
      aglet.position.set(s * 0.054, 0.135, 0.248);
      spineThorax.add(aglet);
      metallicMeshes.push(aglet);
      hoodieOnlyNodes.push(aglet);

      // Open Leather Jacket Chest Side + Folded Lapel + Zipper Track + Stand-up Collar
      const jacketSide = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.30, 0.26),
        jacketMat
      );
      jacketSide.position.set(s * 0.175, 0.15, 0.01);
      jacketSide.rotation.y = s * 0.16;
      jacketSide.castShadow = true;
      spineThorax.add(jacketSide);
      hoodieOnlyNodes.push(jacketSide);

      const jacketLapel = new THREE.Mesh(
        new THREE.BoxGeometry(0.075, 0.16, 0.028),
        jacketMat
      );
      jacketLapel.position.set(s * 0.135, 0.23, 0.195);
      jacketLapel.rotation.set(-0.18, s * 0.35, -s * 0.28);
      spineThorax.add(jacketLapel);
      hoodieOnlyNodes.push(jacketLapel);

      const chestZip = new THREE.Mesh(
        new THREE.BoxGeometry(0.016, 0.28, 0.025),
        metalMat
      );
      chestZip.position.set(s * 0.098, 0.15, 0.22);
      spineThorax.add(chestZip);
      metallicMeshes.push(chestZip);
      hoodieOnlyNodes.push(chestZip);

      const jacketCollarSide = new THREE.Mesh(
        new THREE.BoxGeometry(0.032, 0.095, 0.18),
        jacketMat
      );
      jacketCollarSide.position.set(s * 0.125, 0.32, -0.02);
      jacketCollarSide.rotation.z = -s * 0.14;
      spineThorax.add(jacketCollarSide);
      hoodieOnlyNodes.push(jacketCollarSide);
    }

    const jacketBackUpper = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.31, 0.075),
      jacketMat
    );
    jacketBackUpper.position.set(0, 0.15, -0.195);
    jacketBackUpper.castShadow = true;
    spineThorax.add(jacketBackUpper);
    hoodieOnlyNodes.push(jacketBackUpper);

    const jacketCollarBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.095, 0.035),
      jacketMat
    );
    jacketCollarBack.position.set(0, 0.32, -0.135);
    jacketCollarBack.rotation.x = -0.16;
    spineThorax.add(jacketCollarBack);
    hoodieOnlyNodes.push(jacketCollarBack);

    // BACK CLAN CREST DECAL
    const backDecalGeom = new THREE.PlaneGeometry(0.24, 0.24);
    const backDecalMat = new THREE.MeshBasicMaterial({
      map: this.createBackCrestTexture('#dc2626'),
      transparent: true,
      side: THREE.DoubleSide,
    });
    const backDecalMesh = new THREE.Mesh(backDecalGeom, backDecalMat);
    backDecalMesh.position.set(0, 0.15, -0.14);
    backDecalMesh.rotation.y = Math.PI;
    spineThorax.add(backDecalMesh);

    // KATANA / NINJATO BACK SCABBARD (Diagonally strapped across ninja shoulder blade)
    const scabbardGroup = new THREE.Group();
    scabbardGroup.position.set(0.03, 0.16, -0.18);
    scabbardGroup.rotation.z = 0.65;
    scabbardGroup.rotation.y = -0.1;
    spineThorax.add(scabbardGroup);

    const sayaMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.04, 0.75, 0.025),
      secondaryMat
    );
    sayaMesh.position.y = -0.1;
    scabbardGroup.add(sayaMesh);
    secondaryMeshes.push(sayaMesh);

    const kojiriMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.042, 0.05, 0.027),
      goldMat
    );
    kojiriMesh.position.y = -0.48;
    scabbardGroup.add(kojiriMesh);
    metallicMeshes.push(kojiriMesh);

    // Detachable / unholsterable hilt
    const scabbardHilt = new THREE.Group();
    scabbardGroup.add(scabbardHilt);

    const tsubaMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.015, 12),
      goldMat
    );
    tsubaMesh.rotation.x = Math.PI / 2;
    tsubaMesh.position.y = 0.28;
    scabbardHilt.add(tsubaMesh);
    metallicMeshes.push(tsubaMesh);

    const tsukaMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, 0.24, 8),
      accentMat
    );
    tsukaMesh.position.y = 0.41;
    scabbardHilt.add(tsukaMesh);
    accentMeshes.push(tsukaMesh);

    const pommelMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.024, 8, 8),
      goldMat
    );
    pommelMesh.position.y = 0.54;
    scabbardHilt.add(pommelMesh);
    metallicMeshes.push(pommelMesh);

    // NECK & HEAD
    const neck = new THREE.Group();
    neck.position.y = 0.3;
    spineThorax.add(neck);

    const trapezius = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.17, 0.14, 10),
      secondaryMat
    );
    trapezius.position.y = 0.04;
    neck.add(trapezius);
    secondaryMeshes.push(trapezius);

    const neckMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.082, 0.088, 0.12, 8),
      secondaryMat
    );
    neckMesh.position.y = 0.08;
    neck.add(neckMesh);
    secondaryMeshes.push(neckMesh);

    // DYNAMIC FLOWING NINJA SCARF (Attached at base of neck)
    const scarfRoot = new THREE.Group();
    scarfRoot.position.set(0, 0.04, -0.12);
    neck.add(scarfRoot);

    const scarfNode1 = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.22, 0.015),
      scarfMat
    );
    scarfNode1.position.y = -0.11;
    scarfRoot.add(scarfNode1);
    scarfMeshes.push(scarfNode1);

    const scarfMid = new THREE.Group();
    scarfMid.position.y = -0.22;
    scarfRoot.add(scarfMid);

    const scarfNode2 = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.26, 0.015),
      scarfMat
    );
    scarfNode2.position.y = -0.13;
    scarfMid.add(scarfNode2);
    scarfMeshes.push(scarfNode2);

    const scarfTip = new THREE.Group();
    scarfTip.position.y = -0.26;
    scarfMid.add(scarfTip);

    const scarfNode3 = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.28, 0.015),
      scarfMat
    );
    scarfNode3.position.y = -0.14;
    scarfTip.add(scarfNode3);
    scarfMeshes.push(scarfNode3);

    // HEAD (Hero 2.0: Sculpted Brow, Cheekbones, Nose Bridge, Jawline, Living Almond Eyes & Articulated Brows + Half-Mask)
    const head = new THREE.Group();
    head.position.y = 0.14;
    neck.add(head);

    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.162, 18, 16),
      primaryMat
    );
    headMesh.scale.set(0.90, 1.12, 1.04);
    headMesh.position.y = 0.082;
    headMesh.castShadow = true;
    head.add(headMesh);
    primaryMeshes.push(headMesh);

    // Sculpted Facial Planes: Brow Ridge, Cheekbones, Nose Bridge & Chin
    const browRidge = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.028, 0.055),
      secondaryMat
    );
    browRidge.position.set(0, 0.132, 0.138);
    browRidge.rotation.x = 0.18;
    head.add(browRidge);
    secondaryMeshes.push(browRidge);

    const noseBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.032, 0.068, 0.042),
      primaryMat
    );
    noseBridge.position.set(0, 0.082, 0.162);
    noseBridge.rotation.x = -0.22;
    head.add(noseBridge);
    primaryMeshes.push(noseBridge);

    const noseTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.018, 8, 8),
      primaryMat
    );
    noseTip.position.set(0, 0.056, 0.175);
    head.add(noseTip);
    primaryMeshes.push(noseTip);

    for (const s of [-1, 1]) {
      const cheekbone = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, 0.035, 0.045),
        secondaryMat
      );
      cheekbone.position.set(s * 0.072, 0.068, 0.132);
      cheekbone.rotation.set(0.1, -s * 0.42, 0);
      head.add(cheekbone);
      secondaryMeshes.push(cheekbone);

      const jawline = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.045, 0.095),
        secondaryMat
      );
      jawline.position.set(s * 0.064, 0.008, 0.078);
      jawline.rotation.set(0.28, -s * 0.35, -s * 0.18);
      head.add(jawline);
      secondaryMeshes.push(jawline);
    }

    // Lower Vented Shinobi Tactical Half-Mask / Respirator + Chin Guard
    const faceMask = new THREE.Mesh(
      new THREE.ConeGeometry(0.118, 0.145, 8),
      secondaryMat
    );
    faceMask.rotation.x = Math.PI;
    faceMask.position.set(0, 0.008, 0.048);
    head.add(faceMask);
    secondaryMeshes.push(faceMask);

    const respiratorCenter = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.072, 0.042),
      gloveMat
    );
    respiratorCenter.position.set(0, 0.022, 0.152);
    respiratorCenter.rotation.x = 0.25;
    head.add(respiratorCenter);

    for (let g = -1; g <= 1; g++) {
      const ventSlit = new THREE.Mesh(
        new THREE.BoxGeometry(0.008, 0.048, 0.014),
        metalMat
      );
      ventSlit.position.set(g * 0.018, 0.022, 0.172);
      ventSlit.rotation.x = 0.25;
      head.add(ventSlit);
      metallicMeshes.push(ventSlit);
    }

    for (const s of [-1, 1]) {
      const sideFilter = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.020, 0.028, 8),
        metalMat
      );
      sideFilter.rotation.set(0, 0, Math.PI / 2);
      sideFilter.rotation.y = s * 0.45;
      sideFilter.position.set(s * 0.068, 0.015, 0.132);
      head.add(sideFilter);
      metallicMeshes.push(sideFilter);
    }

    // Forehead hitai-ate metal protector plate & headband wrap
    const headband = new THREE.Mesh(
      new THREE.CylinderGeometry(0.156, 0.156, 0.046, 16),
      accentMat
    );
    headband.scale.set(0.92, 1, 1.06);
    headband.position.set(0, 0.16, 0.004);
    head.add(headband);
    accentMeshes.push(headband);

    const foreheadPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.155, 0.046, 0.022),
      metalMat
    );
    foreheadPlate.position.set(0, 0.16, 0.152);
    head.add(foreheadPlate);
    metallicMeshes.push(foreheadPlate);

    const crestPebble = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.022, 6),
      goldMat
    );
    crestPebble.rotation.x = Math.PI / 2;
    crestPebble.position.set(0, 0.16, 0.162);
    head.add(crestPebble);
    metallicMeshes.push(crestPebble);

    // LIVING SCULPTED ALMOND EYES + DARK EYE SOCKETS + PUPIL CATCHLIGHTS + ARTICULATED BROWS
    const makeEyeSide = (isRight: boolean) => {
      const sign = isRight ? -1 : 1;
      const socket = new THREE.Mesh(
        new THREE.BoxGeometry(0.072, 0.036, 0.024),
        socketMat
      );
      socket.position.set(sign * 0.056, 0.106, 0.148);
      socket.rotation.set(0.06, sign * 0.24, -sign * 0.14);
      head.add(socket);

      const lens = new THREE.Mesh(
        new THREE.BoxGeometry(0.054, 0.022, 0.018),
        visorMat
      );
      lens.position.set(sign * 0.057, 0.106, 0.156);
      lens.rotation.set(0.06, sign * 0.24, -sign * 0.16);
      head.add(lens);

      const pupil = new THREE.Mesh(
        new THREE.SphereGeometry(0.0075, 6, 6),
        pupilMat
      );
      pupil.position.set(0, 0, 0.008);
      lens.add(pupil);

      const browGroup = new THREE.Group();
      browGroup.position.set(sign * 0.056, 0.125, 0.156);
      browGroup.rotation.y = sign * 0.22;
      head.add(browGroup);

      const browBar = new THREE.Mesh(
        new THREE.BoxGeometry(0.068, 0.014, 0.020),
        gloveMat
      );
      browGroup.add(browBar);

      return { lens, browGroup };
    };
    const leftEye = makeEyeSide(false);
    const rightEye = makeEyeSide(true);

    // Keep subtle bridge handle as visorMesh so suit material updates affect both eyes + bridge seamlessly
    const visorGeom = new THREE.BoxGeometry(0.04, 0.008, 0.012);
    const visorMesh = new THREE.Mesh(visorGeom, visorMat);
    visorMesh.position.set(0, 0.105, 0.16);
    visorMesh.visible = false;
    head.add(visorMesh);

    // RAISED POINTED SHADOW COWL HOOD SHELL (street_hoodie mode)
    const hoodGroup = new THREE.Group();
    head.add(hoodGroup);
    hoodieOnlyNodes.push(hoodGroup);

    const hoodCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.186, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.72),
      hoodieMat
    );
    hoodCrown.scale.set(0.98, 1.15, 1.16);
    hoodCrown.position.set(0, 0.088, -0.025);
    hoodCrown.rotation.x = -0.18;
    hoodCrown.castShadow = true;
    hoodGroup.add(hoodCrown);

    // Pointed shadow cowl peak over forehead
    const hoodBeak = new THREE.Mesh(
      new THREE.ConeGeometry(0.075, 0.12, 4),
      hoodieMat
    );
    hoodBeak.rotation.x = Math.PI * 0.56;
    hoodBeak.rotation.y = Math.PI * 0.25;
    hoodBeak.position.set(0, 0.205, 0.115);
    hoodGroup.add(hoodBeak);

    for (const s of [-1, 1]) {
      const hoodCheekFlap = new THREE.Mesh(
        new THREE.BoxGeometry(0.042, 0.22, 0.16),
        hoodieMat
      );
      hoodCheekFlap.position.set(s * 0.152, 0.04, 0.02);
      hoodCheekFlap.rotation.z = s * 0.12;
      hoodGroup.add(hoodCheekFlap);
    }

    const hoodBackDrape = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.18, 0.075),
      hoodieMat
    );
    hoodBackDrape.position.set(0, 0.01, -0.155);
    hoodBackDrape.rotation.x = 0.24;
    hoodGroup.add(hoodBackDrape);

    // NINJA INSTINCT / SENSORY RADAR AURA
    const shadowSenseAlertMesh = new THREE.Group();
    shadowSenseAlertMesh.position.y = 0.38;
    shadowSenseAlertMesh.visible = false;
    for (let r = 0; r < 3; r++) {
      const ringGeom = new THREE.TorusGeometry(0.24 + r * 0.12, 0.015, 6, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.85 - r * 0.2,
      });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      ring.rotation.x = Math.PI / 2;
      shadowSenseAlertMesh.add(ring);
    }
    head.add(shadowSenseAlertMesh);

    // --- ARMS RIGGING (With Deltoids, Olecranon Elbow Caps & Grapple Gauntlets) ---
    // sign: isRight -> -1 (-X is RIGHT side of body), isRight: false -> 1 (+X is LEFT side of body)
    const buildArm = (isRight: boolean) => {
      const sign = isRight ? -1 : 1;

      // Clavicle
      const clavicle = new THREE.Group();
      clavicle.position.set(sign * 0.14, 0.24, 0);
      spineThorax.add(clavicle);

      // Deltoid Shoulder Pad (latex mode)
      const shoulderMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.092, 10, 10),
        secondaryMat
      );
      shoulderMesh.position.set(sign * 0.14, 0, 0);
      shoulderMesh.scale.set(1.15, 0.95, 1.18);
      clavicle.add(shoulderMesh);
      secondaryMeshes.push(shoulderMesh);
      latexOnlyNodes.push(shoulderMesh);

      // Leather Jacket Shoulder Epaulet & Cap (street_hoodie mode)
      const jacketShoulder = new THREE.Mesh(
        new THREE.SphereGeometry(0.104, 10, 10),
        jacketMat
      );
      jacketShoulder.position.set(sign * 0.14, 0.005, 0);
      jacketShoulder.scale.set(1.16, 0.92, 1.2);
      jacketShoulder.castShadow = true;
      clavicle.add(jacketShoulder);
      hoodieOnlyNodes.push(jacketShoulder);

      // Upper Arm
      const upperArm = new THREE.Group();
      upperArm.position.set(sign * 0.14, 0, 0);
      clavicle.add(upperArm);

      // Seamless Glenohumeral Shoulder Socket Sphere
      const shoulderSocket = new THREE.Mesh(
        new THREE.SphereGeometry(0.068, 10, 8),
        primaryMat
      );
      upperArm.add(shoulderSocket);
      primaryMeshes.push(shoulderSocket);
      latexOnlyNodes.push(shoulderSocket);

      const bicepMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.055, 0.26, 8),
        primaryMat
      );
      bicepMesh.position.y = -0.13;
      bicepMesh.castShadow = true;
      upperArm.add(bicepMesh);
      primaryMeshes.push(bicepMesh);
      latexOnlyNodes.push(bicepMesh);

      // Jacket Upper Sleeve (street_hoodie mode)
      const jacketUpperSleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.082, 0.072, 0.26, 10),
        jacketMat
      );
      jacketUpperSleeve.position.y = -0.13;
      jacketUpperSleeve.castShadow = true;
      upperArm.add(jacketUpperSleeve);
      hoodieOnlyNodes.push(jacketUpperSleeve);

      // Olecranon Elbow Joint Cap (sharp athletic joint articulation at rear)
      const elbowCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        secondaryMat
      );
      elbowCap.scale.set(0.9, 0.9, 1.2);
      elbowCap.position.set(0, -0.26, -0.025);
      upperArm.add(elbowCap);
      secondaryMeshes.push(elbowCap);
      latexOnlyNodes.push(elbowCap);

      // Forearm (Hinges at elbow: y = -0.26)
      const forearm = new THREE.Group();
      forearm.position.set(0, -0.26, 0);
      upperArm.add(forearm);

      // Seamless Elbow Trochlea Joint Sphere
      const elbowPivotSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.054, 10, 8),
        secondaryMat
      );
      forearm.add(elbowPivotSphere);
      secondaryMeshes.push(elbowPivotSphere);
      latexOnlyNodes.push(elbowPivotSphere);

      const armMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.046, 0.26, 8),
        secondaryMat
      );
      armMesh.position.y = -0.13;
      armMesh.castShadow = true;
      forearm.add(armMesh);
      secondaryMeshes.push(armMesh);
      latexOnlyNodes.push(armMesh);

      // Rolled Jacket Cuff + Exposed Hoodie Forearm Sleeve (street_hoodie mode)
      const jacketRolledCuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.075, 0.072, 0.075, 10),
        jacketMat
      );
      jacketRolledCuff.position.y = -0.04;
      forearm.add(jacketRolledCuff);
      hoodieOnlyNodes.push(jacketRolledCuff);

      const hoodieForearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.064, 0.054, 0.22, 10),
        hoodieMat
      );
      hoodieForearm.position.y = -0.14;
      hoodieForearm.castShadow = true;
      forearm.add(hoodieForearm);
      hoodieOnlyNodes.push(hoodieForearm);

      // Forearm extensor bulge (latex)
      const forearmBulge = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 6, 6),
        primaryMat
      );
      forearmBulge.position.set(sign * 0.02, -0.08, -0.01);
      forearm.add(forearmBulge);
      primaryMeshes.push(forearmBulge);
      latexOnlyNodes.push(forearmBulge);

      // Wrist Grapple Gauntlet (Metallic winch & cartridge)
      const gauntletMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.054, 0.05, 0.12, 8),
        metalMat
      );
      gauntletMesh.position.y = -0.20;
      forearm.add(gauntletMesh);
      metallicMeshes.push(gauntletMesh);

      // Grapple hook mini-barrel nozzle
      const nozzle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.04, 6),
        goldMat
      );
      nozzle.position.set(sign * 0.02, -0.24, 0.038);
      forearm.add(nozzle);
      metallicMeshes.push(nozzle);

      // Wrist & Hand (Shared Fingerless Tactical Glove Silhouette)
      const hand = new THREE.Group();
      hand.position.set(0, -0.26, 0);
      forearm.add(hand);

      const wristSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.040, 8, 8),
        gloveMat
      );
      hand.add(wristSphere);

      const palmMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.066, 0.072, 0.042),
        gloveMat
      );
      palmMesh.position.y = -0.035;
      hand.add(palmMesh);

      // Armored Knuckle Guard Plate
      const knucklePlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.064, 0.024, 0.022),
        metalMat
      );
      knucklePlate.position.set(0, -0.056, 0.018);
      hand.add(knucklePlate);
      metallicMeshes.push(knucklePlate);

      // Thumb
      const thumb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.01, 0.05, 6),
        gloveMat
      );
      thumb.position.set(sign * 0.035, -0.04, 0.015);
      thumb.rotation.z = sign * 0.55;
      hand.add(thumb);

      // Knuckles
      const curledKnuckles = new THREE.Mesh(
        new THREE.BoxGeometry(0.052, 0.03, 0.036),
        gloveMat
      );
      curledKnuckles.position.set(0, -0.068, 0.014);
      hand.add(curledKnuckles);

      // Grapple Cable Emitter Node on inside wrist
      const wristAnchorNode = new THREE.Object3D();
      wristAnchorNode.position.set(0, -0.05, 0.04);
      hand.add(wristAnchorNode);

      let katanaHandGroup: THREE.Group | undefined;
      let katanaPivotGroup: THREE.Group | undefined;
      let batHandGroup: THREE.Group | undefined;
      let ninjatoHandGroup: THREE.Group | undefined;
      let rifleHandGroup: THREE.Group | undefined;
      let rifleMuzzleNode: THREE.Object3D | undefined;
      let knuckleHandGroup: THREE.Group | undefined;
      let leftKnuckleGroup: THREE.Group | undefined;
      let bladeBaseNode: THREE.Object3D | undefined;
      let bladeTipNode: THREE.Object3D | undefined;
      let bladeMatRef: THREE.MeshStandardMaterial | undefined;
      let edgeBevelMatRef: THREE.MeshStandardMaterial | undefined;

      if (isRight) {
        katanaHandGroup = new THREE.Group();
        katanaHandGroup.position.set(0, -0.06, 0.02);
        katanaHandGroup.rotation.x = Math.PI / 2;

        // Dedicated axial pivot node for 360° martial wrist twirls (moulinet & chiburi spins)
        katanaPivotGroup = new THREE.Group();
        katanaHandGroup.add(katanaPivotGroup);

        // Tsuka (Wrapped Hilt)
        const handTsuka = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.24, 8), accentMat);
        handTsuka.position.y = -0.09;
        katanaPivotGroup.add(handTsuka);
        accentMeshes.push(handTsuka);

        // Menuki (Golden dragon hilt ornament under wrap)
        const menukiMesh = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.04, 0.024), goldMat);
        menukiMesh.position.set(0, -0.08, 0.008);
        katanaPivotGroup.add(menukiMesh);
        metallicMeshes.push(menukiMesh);

        // Kashira (Golden Pommel Cap)
        const handPommel = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.018, 0.025, 8), goldMat);
        handPommel.position.y = -0.21;
        katanaPivotGroup.add(handPommel);
        metallicMeshes.push(handPommel);

        // Tsuba (Handguard with authentic oval profile)
        const handTsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.012, 12), goldMat);
        handTsuba.scale.set(1.0, 1.0, 1.25);
        handTsuba.position.y = 0.03;
        katanaPivotGroup.add(handTsuba);
        metallicMeshes.push(handTsuba);

        // Habaki (Brass blade collar)
        const habakiMesh = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.035, 0.034), goldMat);
        habakiMesh.position.set(0, 0.052, 0);
        katanaPivotGroup.add(habakiMesh);
        metallicMeshes.push(habakiMesh);

        // AUTHENTIC KATANA BLADE (SHINOGI-ZUKURI WITH EDGE-UP ORIENTATION)
        const bladeMat = new THREE.MeshStandardMaterial({
          color: 0xf1f5f9,
          metalness: 0.98,
          roughness: 0.08,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.35,
        });
        bladeMatRef = bladeMat;

        const bladeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.78, 0.036), bladeMat);
        bladeMesh.position.set(0, 0.44, 0);
        katanaPivotGroup.add(bladeMesh);
        metallicMeshes.push(bladeMesh);

        const edgeBevelMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          metalness: 0.99,
          roughness: 0.04,
          emissive: 0x7dd3fc,
          emissiveIntensity: 0.55,
        });
        edgeBevelMatRef = edgeBevelMat;
        const edgeBevelMesh = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.77, 0.014), edgeBevelMat);
        edgeBevelMesh.position.set(0, 0.44, -0.016);
        katanaPivotGroup.add(edgeBevelMesh);
        metallicMeshes.push(edgeBevelMesh);

        const spineRidgeMat = new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          metalness: 0.85,
          roughness: 0.35,
        });
        const spineRidgeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.76, 0.012), spineRidgeMat);
        spineRidgeMesh.position.set(0, 0.43, 0.016);
        katanaPivotGroup.add(spineRidgeMesh);
        metallicMeshes.push(spineRidgeMesh);

        const tipMesh = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.06, 4), bladeMat);
        tipMesh.rotation.y = Math.PI / 4;
        tipMesh.position.set(0, 0.84, -0.006);
        katanaPivotGroup.add(tipMesh);
        metallicMeshes.push(tipMesh);

        bladeBaseNode = new THREE.Object3D();
        bladeBaseNode.position.set(0, 0.06, -0.016);
        katanaPivotGroup.add(bladeBaseNode);

        bladeTipNode = new THREE.Object3D();
        bladeTipNode.position.set(0, 0.86, -0.016);
        katanaPivotGroup.add(bladeTipNode);

        hand.add(katanaHandGroup);
        katanaHandGroup.visible = false;

        // --- CAPTURED ENEMY TROPHY WEAPON 1: WOODEN BAT ('bat') ---
        batHandGroup = new THREE.Group();
        batHandGroup.position.set(0, -0.05, 0.02);
        const batWoodMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72, metalness: 0.08 });
        const batGripMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 });
        const batBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.064, 0.82, 8), batWoodMat);
        batBarrel.rotation.x = Math.PI / 2.2;
        batBarrel.position.set(0, 0.04, 0.34);
        batHandGroup.add(batBarrel);
        const batTape = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.16, 8), batGripMat);
        batTape.rotation.x = Math.PI / 2.2;
        batTape.position.set(0, 0.01, 0.04);
        batHandGroup.add(batTape);
        hand.add(batHandGroup);
        batHandGroup.visible = false;

        // --- CAPTURED ENEMY TROPHY WEAPON 2: NINJA NINJATO ('ninjato') ---
        ninjatoHandGroup = new THREE.Group();
        ninjatoHandGroup.position.set(0, -0.05, 0.02);
        ninjatoHandGroup.rotation.x = Math.PI / 2;
        const ninjatoDarkMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.9, roughness: 0.2, emissive: 0x0ea5e9, emissiveIntensity: 0.25 });
        const ninjatoHilt = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, 0.22, 6), accentMat);
        ninjatoHandGroup.add(ninjatoHilt);
        const ninjatoTsuba = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.012, 0.068), ninjatoDarkMat);
        ninjatoTsuba.position.y = 0.08;
        ninjatoHandGroup.add(ninjatoTsuba);
        const ninjatoBlade = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.76, 0.044), ninjatoDarkMat);
        ninjatoBlade.position.y = 0.45;
        ninjatoHandGroup.add(ninjatoBlade);
        hand.add(ninjatoHandGroup);
        ninjatoHandGroup.visible = false;

        // --- CAPTURED ENEMY TROPHY WEAPON 3: TACTICAL RIFLE ('rifle') ---
        // Rotated +PI/2 on X so barrel (+Z local) extends straight out along arm (-Y) when arm is raised horizontally (-PI/2)
        rifleHandGroup = new THREE.Group();
        rifleHandGroup.position.set(0, -0.04, 0.03);
        const rifleGunMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 });
        const rifleBody = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.62), rifleGunMat);
        rifleBody.position.set(0, 0.04, 0.16);
        rifleHandGroup.add(rifleBody);
        const rifleBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.36, 8), rifleGunMat);
        rifleBarrel.rotation.x = Math.PI / 2;
        rifleBarrel.position.set(0, 0.07, 0.54);
        rifleHandGroup.add(rifleBarrel);
        const rifleMag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.17, 0.095), rifleGunMat);
        rifleMag.position.set(0, -0.09, 0.18);
        rifleMag.rotation.x = -0.2;
        rifleHandGroup.add(rifleMag);
        rifleMuzzleNode = new THREE.Object3D();
        rifleMuzzleNode.position.set(0, 0.07, 0.74);
        rifleHandGroup.add(rifleMuzzleNode);
        rifleHandGroup.rotation.x = Math.PI / 2;
        hand.add(rifleHandGroup);
        rifleHandGroup.visible = false;

        // --- CAPTURED ENEMY TROPHY WEAPON 4: IRON KNUCKLES ('knuckle') ---
        knuckleHandGroup = new THREE.Group();
        knuckleHandGroup.position.set(0, -0.05, 0.02);
        const knuckleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.25 });
        const rightKnuckleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.115, 0.115), knuckleMat);
        rightKnuckleMesh.position.y = -0.01;
        knuckleHandGroup.add(rightKnuckleMesh);
        hand.add(knuckleHandGroup);
        knuckleHandGroup.visible = false;
      } else {
        leftKnuckleGroup = new THREE.Group();
        leftKnuckleGroup.position.set(0, -0.05, 0.02);
        const knuckleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.92, roughness: 0.25 });
        const leftKnuckleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.11), knuckleMat);
        leftKnuckleMesh.position.y = -0.01;
        leftKnuckleGroup.add(leftKnuckleMesh);
        hand.add(leftKnuckleGroup);
        leftKnuckleGroup.visible = false;
      }

      return {
        clavicle,
        upperArm,
        forearm,
        hand,
        wristAnchorNode,
        katanaHandGroup,
        katanaPivotGroup,
        batHandGroup,
        ninjatoHandGroup,
        rifleHandGroup,
        rifleMuzzleNode,
        knuckleHandGroup,
        leftKnuckleGroup,
        bladeBaseNode,
        bladeTipNode,
        bladeMatRef,
        edgeBevelMatRef,
      };
    };

    const leftArmData = buildArm(false); // isRight = false -> sign = 1 (+X Left Arm)
    const rightArmData = buildArm(true);  // isRight = true  -> sign = -1 (-X Right Arm)

    // --- LEGS RIGGING (With Sculpted Patella Kneecap, Calf Muscles & Tabi Boots) ---
    // sign: isRight -> -1 (-X is RIGHT Leg), isRight: false -> 1 (+X is LEFT Leg)
    const buildLeg = (isRight: boolean) => {
      const sign = isRight ? -1 : 1;

      const thigh = new THREE.Group();
      thigh.position.set(sign * 0.12, -0.1, 0);
      hips.add(thigh);

      // Seamless Hip Ball Joint Sphere
      const hipJointSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.084, 10, 8),
        primaryMat
      );
      thigh.add(hipJointSphere);
      primaryMeshes.push(hipJointSphere);
      latexOnlyNodes.push(hipJointSphere);

      // Upper Thigh (Latex)
      const thighMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.068, 0.38, 8),
        primaryMat
      );
      thighMesh.position.y = -0.19;
      thighMesh.castShadow = true;
      thigh.add(thighMesh);
      primaryMeshes.push(thighMesh);
      latexOnlyNodes.push(thighMesh);

      // Dual Tactical Thigh Holsters & Straps (latex mode)
      const thighStrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.084, 0.082, 0.036, 10),
        gloveMat
      );
      thighStrap.position.y = -0.16;
      thigh.add(thighStrap);
      latexOnlyNodes.push(thighStrap);

      const thighHolster = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.12, 0.068),
        gloveMat
      );
      thighHolster.position.set(sign * 0.086, -0.17, 0.01);
      thighHolster.rotation.z = sign * 0.06;
      thigh.add(thighHolster);
      latexOnlyNodes.push(thighHolster);

      const holsterClip = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.04, 0.022),
        metalMat
      );
      holsterClip.position.set(sign * 0.105, -0.15, 0.02);
      thigh.add(holsterClip);
      metallicMeshes.push(holsterClip);
      latexOnlyNodes.push(holsterClip);

      // Baggy Cargo Pants Thigh + Outer Pocket Flap (street_hoodie mode)
      const cargoThigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.112, 0.094, 0.38, 10),
        cargoMat
      );
      cargoThigh.position.y = -0.19;
      cargoThigh.castShadow = true;
      thigh.add(cargoThigh);
      hoodieOnlyNodes.push(cargoThigh);

      const cargoPocket = new THREE.Mesh(
        new THREE.BoxGeometry(0.048, 0.14, 0.095),
        cargoMat
      );
      cargoPocket.position.set(sign * 0.102, -0.21, 0);
      thigh.add(cargoPocket);
      hoodieOnlyNodes.push(cargoPocket);

      const cargoPocketFlap = new THREE.Mesh(
        new THREE.BoxGeometry(0.052, 0.032, 0.098),
        bootMat
      );
      cargoPocketFlap.position.set(sign * 0.104, -0.145, 0);
      thigh.add(cargoPocketFlap);
      hoodieOnlyNodes.push(cargoPocketFlap);

      // Sculpted Strapped Tactical Knee Pad (shared across outfits with armor plate)
      const kneeCap = new THREE.Mesh(
        new THREE.BoxGeometry(0.092, 0.105, 0.052),
        gloveMat
      );
      kneeCap.position.set(0, -0.37, 0.066);
      thigh.add(kneeCap);

      const kneeArmorPlate = new THREE.Mesh(
        new THREE.BoxGeometry(0.072, 0.075, 0.022),
        metalMat
      );
      kneeArmorPlate.position.set(0, -0.37, 0.088);
      thigh.add(kneeArmorPlate);
      metallicMeshes.push(kneeArmorPlate);

      // Shin (Hinges backward at knee: y = -0.38)
      const shin = new THREE.Group();
      shin.position.set(0, -0.38, 0);
      thigh.add(shin);

      // Seamless Knee Pivot Joint Sphere
      const kneePivotSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 10, 8),
        secondaryMat
      );
      shin.add(kneePivotSphere);
      secondaryMeshes.push(kneePivotSphere);
      latexOnlyNodes.push(kneePivotSphere);

      const shinMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.052, 0.38, 8),
        secondaryMat
      );
      shinMesh.position.y = -0.19;
      shinMesh.castShadow = true;
      shin.add(shinMesh);
      secondaryMeshes.push(shinMesh);
      latexOnlyNodes.push(shinMesh);

      // Calf muscle bulge at rear (latex)
      const calfBulge = new THREE.Mesh(
        new THREE.SphereGeometry(0.066, 8, 8),
        secondaryMat
      );
      calfBulge.scale.set(1.0, 1.35, 1.1);
      calfBulge.position.set(0, -0.15, -0.035);
      shin.add(calfBulge);
      secondaryMeshes.push(calfBulge);
      latexOnlyNodes.push(calfBulge);

      // Kyahan Strapping Wraps on Shin (latex)
      for (const y of [-0.1, -0.2, -0.3]) {
        const wrap = new THREE.Mesh(
          new THREE.TorusGeometry(0.062, 0.008, 4, 10),
          accentMat
        );
        wrap.rotation.x = Math.PI / 2;
        wrap.position.y = y;
        shin.add(wrap);
        accentMeshes.push(wrap);
        latexOnlyNodes.push(wrap);
      }

      // Baggy Cargo Lower Leg (tucked into boot cuff) + Combat Boot Cuff (street_hoodie)
      const cargoShin = new THREE.Mesh(
        new THREE.CylinderGeometry(0.096, 0.078, 0.25, 10),
        cargoMat
      );
      cargoShin.position.y = -0.125;
      cargoShin.castShadow = true;
      shin.add(cargoShin);
      hoodieOnlyNodes.push(cargoShin);

      const bootShaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.074, 0.064, 0.17, 10),
        bootMat
      );
      bootShaft.position.y = -0.30;
      bootShaft.castShadow = true;
      shin.add(bootShaft);
      hoodieOnlyNodes.push(bootShaft);

      const bootAnkleStrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.077, 0.077, 0.026, 10),
        metalMat
      );
      bootAnkleStrap.position.y = -0.26;
      shin.add(bootAnkleStrap);
      metallicMeshes.push(bootAnkleStrap);
      hoodieOnlyNodes.push(bootAnkleStrap);

      // Foot (5-Part Combat Boot / Split-Toe Shinobi Tabi)
      const foot = new THREE.Group();
      foot.position.set(0, -0.38, 0.02);
      shin.add(foot);

      const ankleSphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.046, 8, 8),
        bootMat
      );
      foot.add(ankleSphere);

      const footInstep = new THREE.Mesh(
        new THREE.BoxGeometry(0.092, 0.068, 0.15),
        bootMat
      );
      footInstep.position.set(0, -0.031, 0.02);
      foot.add(footInstep);

      // Laced Tongue & Eyelets on Instep (street_hoodie)
      const bootLaces = new THREE.Mesh(
        new THREE.BoxGeometry(0.052, 0.022, 0.085),
        accentMat
      );
      bootLaces.position.set(0, 0.002, 0.048);
      bootLaces.rotation.x = 0.25;
      foot.add(bootLaces);
      accentMeshes.push(bootLaces);
      hoodieOnlyNodes.push(bootLaces);

      // Heel Cup
      const heelCup = new THREE.Mesh(
        new THREE.SphereGeometry(0.046, 8, 8),
        bootMat
      );
      heelCup.position.set(0, -0.025, -0.06);
      foot.add(heelCup);

      // Split-Toe Ninja Tabi / Reinforced Combat Toe Cap
      const toeBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.094, 0.042, 0.076),
        bootMat
      );
      toeBox.position.set(0, -0.044, 0.102);
      foot.add(toeBox);

      // Heavy Lug-Soled Outsole Plate
      const soleMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.098, 0.022, 0.235),
        gloveMat
      );
      soleMesh.position.set(0, -0.068, 0.02);
      foot.add(soleMesh);

      return { thigh, shin, foot };
    };

    const leftLegData = buildLeg(false);  // isRight = false -> sign = 1 (+X Left Leg)
    const rightLegData = buildLeg(true);   // isRight = true  -> sign = -1 (-X Right Leg)

    // Katana Blade Neon Ribbon Trail Mesh
    const maxTrailSegments = this.MAX_TRAIL_SEGMENTS;
    const trailGeom = new THREE.BufferGeometry();
    const trailPositions = new Float32Array(maxTrailSegments * 2 * 3);
    const trailIndices: number[] = [];
    for (let i = 0; i < maxTrailSegments - 1; i++) {
      const p1 = i * 2;
      const p2 = i * 2 + 1;
      const p3 = (i + 1) * 2;
      const p4 = (i + 1) * 2 + 1;
      trailIndices.push(p1, p2, p3);
      trailIndices.push(p2, p4, p3);
    }
    trailGeom.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
    trailGeom.setIndex(trailIndices);

    const trailMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const bladeTrailMesh = new THREE.Mesh(trailGeom, trailMat);
    bladeTrailMesh.frustumCulled = false;
    bladeTrailMesh.visible = false;
    group.add(bladeTrailMesh);

    return {
      group,
      hips,
      spineLumbar,
      spineThorax,
      neck,
      head,
      browL: leftEye.browGroup,
      browR: rightEye.browGroup,
      eyeLensL: leftEye.lens,
      eyeLensR: rightEye.lens,
      scarfRoot,
      scarfMid,
      scarfTip,
      jacketTailL,
      jacketTailR,
      scabbardGroup,
      scabbardHilt,
      katanaHandGroup: rightArmData.katanaHandGroup!,
      katanaPivotGroup: rightArmData.katanaPivotGroup!,
      batHandGroup: rightArmData.batHandGroup!,
      ninjatoHandGroup: rightArmData.ninjatoHandGroup!,
      rifleHandGroup: rightArmData.rifleHandGroup!,
      rifleMuzzleNode: rightArmData.rifleMuzzleNode!,
      knuckleHandGroup: rightArmData.knuckleHandGroup!,
      leftKnuckleGroup: leftArmData.leftKnuckleGroup!,
      bladeTipNode: rightArmData.bladeTipNode!,
      bladeBaseNode: rightArmData.bladeBaseNode!,
      bladeTrailMesh,
      bladeMat: rightArmData.bladeMatRef,
      bladeEdgeMat: rightArmData.edgeBevelMatRef,
      leftClavicle: leftArmData.clavicle,
      leftUpperArm: leftArmData.upperArm,
      leftForearm: leftArmData.forearm,
      leftHand: leftArmData.hand,
      rightClavicle: rightArmData.clavicle,
      rightUpperArm: rightArmData.upperArm,
      rightForearm: rightArmData.forearm,
      rightHand: rightArmData.hand,
      leftThigh: leftLegData.thigh,
      leftShin: leftLegData.shin,
      leftFoot: leftLegData.foot,
      rightThigh: rightLegData.thigh,
      rightShin: rightLegData.shin,
      rightFoot: rightLegData.foot,
      rightWristAnchorNode: rightArmData.wristAnchorNode,
      leftWristAnchorNode: leftArmData.wristAnchorNode,
      shadowSenseAlertMesh,
      visorMesh,
      primaryMeshes,
      secondaryMeshes,
      accentMeshes,
      metallicMeshes,
      scarfMeshes,
      backDecalMesh,
      latexOnlyNodes,
      hoodieOnlyNodes,
      hoodieMat,
      jacketMat,
      cargoMat,
      gloveMat,
      bootMat,
    };
  }

  // --- ATTACK TRIGGER METHODS (15 UNIQUE MULTI-SERIES POSES) ---
  // Trigger any strike from the 3 combo series (Series 0: Katana, Series 1: Wushu, Series 2: Acrobatic)
  public triggerComboSeriesStrike(series: number, strike: number, duration?: number) {
    this.comboSeries = series % 3;
    this.comboStep = strike % 5;
    const dur = duration ?? (this.comboStep === 4 ? 0.56 : 0.48);
    this.comboTimer = dur;
    this.comboDuration = dur;
    this.meleeTimer = 0;
    this.finisherTimer = 0;
    // Katana blade active for Katana series and Acrobatic finisher
    this.katanaTimer = (this.comboSeries === 0 || (this.comboSeries === 2 && this.comboStep === 4)) ? dur : 0;
    this.katanaStanceIndex = this.comboStep % 3;
  }

  // Backward-compatible 5 Combo Martial Arts Strikes (0..4)
  public triggerMeleeCombo(comboStep: number) {
    this.triggerComboSeriesStrike(1, comboStep, 0.28);
  }

  // Backward-compatible 3 Katana Slashes & Stances (0: Iaijutsu, 1: Jodan Cleave, 2: 360 Whirlwind Blade)
  public triggerKatanaStance(stanceIndex: number) {
    this.triggerComboSeriesStrike(0, stanceIndex, 0.28);
  }

  // 2 Shuriken Throw Stances (0: Airborne Backflip Fan, 1: Low Slanted Whip)
  public triggerShurikenPose(variant = 0) {
    this.shurikenVariant = variant % 2;
    this.shurikenTimer = 0.35;
  }

  // 2 Finishers (0: Aerial Guillotine Stomp, 1: Blade Thrust & Sheath)
  public triggerFinisher(variant = 0) {
    this.finisherIndex = variant % 2;
    this.finisherTimer = 0.55;
    this.comboTimer = 0;
    this.meleeTimer = 0;
    this.katanaTimer = 0;
  }

  public triggerAerialSlam() {
    this.triggerFinisher(0);
  }

  public triggerShadowTraversalPellet() {
    this.triggerShurikenPose(0);
  }

  public triggerShadowTraversalSnareBlast() {
    this.bolaTimer = 0.45;
  }

  public triggerDodge(direction: 'left' | 'right' | 'back' | 'forward' = 'left') {
    this.dodgeDuration = 0.35;
    this.dodgeTimer = 0.35;
    this.dodgeDirection = direction;
    this.isPerfectDodging = false;
  }

  public triggerPerfectDodge(direction: 'left' | 'right' | 'back' | 'forward' = 'back') {
    this.dodgeDuration = 0.42;
    this.dodgeTimer = 0.42;
    this.dodgeDirection = direction;
    this.isPerfectDodging = true;
    this.setShadowSense(true);
  }

  public triggerAirJuggleStrike(step: number, duration = 0.32) {
    this.airJuggleStep = step % 3;
    this.airJuggleTimer = duration;
    this.airJuggleDuration = duration;
    this.comboTimer = 0;
    this.meleeTimer = 0;
    this.finisherTimer = 0;
    this.katanaTimer = duration; // Katana drawn for aerial slashes
  }

  public setShadowSense(active: boolean) {
    this.rig.shadowSenseAlertMesh.visible = active;
  }

  /**
   * Injects physical downward landing momentum into pelvis and lumbar springs
   * so jumps and rooftop drops visibly compress the knees and spine with real weight.
   */
  public notifyLandingImpact(impactSpeed: number) {
    const clamped = THREE.MathUtils.clamp(impactSpeed, 2, 26);
    this.hipsYSpring.impulse(-clamped * 0.16);
    this.spinePitchSpring.impulse(clamped * 0.08);
  }

  private _invClavQuat = new THREE.Quaternion();
  private _clavLocalTarget = new THREE.Vector3();
  private _clavLocalPole = new THREE.Vector3();
  private _clavLocalRoot = new THREE.Vector3();
  private _shinRight = new THREE.Vector3();
  private _xRightAxis = new THREE.Vector3(1, 0, 0);
  private _footTargetEuler = new THREE.Euler();
  private _footTargetQuat = new THREE.Quaternion();
  private _handTargetEuler = new THREE.Euler();
  private _handTargetQuat = new THREE.Quaternion();

  /**
   * Solves anatomical Two-Bone Leg IK in hips-local space and keeps the Tabi boot sole
   * flush with the surface + natural heel-to-toe rocker pitch.
   */
  private applyLegIK(
    isRight: boolean,
    targetInHips: THREE.Vector3,
    poleInHips: THREE.Vector3,
    footPitch: number,
    blendSpeed: number,
    dt: number
  ) {
    const r = this.rig;
    const thigh = isRight ? r.rightThigh : r.leftThigh;
    const shin = isRight ? r.rightShin : r.leftShin;
    const foot = isRight ? r.rightFoot : r.leftFoot;
    const rootPos = isRight ? this._hipRootR : this._hipRootL;
    const upperQ = isRight ? this._upperQuatR : this._upperQuatL;
    const lowerQ = isRight ? this._lowerQuatR : this._lowerQuatL;

    solveTwoBoneIK(
      rootPos,
      targetInHips,
      poleInHips,
      0.38,
      0.38,
      1,
      0.06,
      2.32,
      upperQ,
      lowerQ
    );

    const alpha = 1 - Math.exp(-blendSpeed * dt);
    thigh.quaternion.slerp(upperQ, alpha);
    shin.quaternion.slerp(lowerQ, alpha);

    // Compensate combined thigh+shin orientation so boot sole stays level + footPitch rocker
    this._legCombinedQuat.multiplyQuaternions(thigh.quaternion, shin.quaternion);
    this._shinForward.copy(this._yDown).applyQuaternion(this._legCombinedQuat);
    this._shinRight.copy(this._xRightAxis).applyQuaternion(this._legCombinedQuat);

    const shinSagittalPitch = Math.atan2(-this._shinForward.z, -this._shinForward.y);
    const shinLateralRoll = Math.atan2(this._shinRight.y, this._shinRight.x);

    this._footTargetEuler.set(-shinSagittalPitch + footPitch, 0, -shinLateralRoll);
    this._footTargetQuat.setFromEuler(this._footTargetEuler);
    foot.quaternion.slerp(this._footTargetQuat, alpha);
  }

  /**
   * Solves anatomical Two-Bone Arm IK in spineThorax-local space with Scapulohumeral
   * clavicle rhythm (raising/reaching automatically elevates & protracts the shoulder)
   * and natural forearm pronation/supination twist.
   */
  private applyArmIK(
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
    const r = this.rig;
    const sign = isRight ? -1 : 1;
    const clav = isRight ? r.rightClavicle : r.leftClavicle;
    const upperArm = isRight ? r.rightUpperArm : r.leftUpperArm;
    const forearm = isRight ? r.rightForearm : r.leftForearm;
    const hand = isRight ? r.rightHand : r.leftHand;
    const upperQ = isRight ? this._armUpperQuatR : this._armUpperQuatL;
    const lowerQ = isRight ? this._armLowerQuatR : this._armLowerQuatL;

    // Scapulohumeral Rhythm: clavicle tracks arm elevation & forward reach
    const dy = targetInThorax.y - 0.24;
    const dz = targetInThorax.z;
    const clavElev = THREE.MathUtils.clamp(dy * 0.48, -0.02, 0.34);
    const clavProtract = THREE.MathUtils.clamp(dz * 0.45, -0.22, 0.34);
    const alpha = 1 - Math.exp(-blendSpeed * dt);

    clav.rotation.x = THREE.MathUtils.damp(clav.rotation.x, 0, blendSpeed, dt);
    clav.rotation.y = THREE.MathUtils.damp(clav.rotation.y, -sign * clavProtract, blendSpeed, dt);
    clav.rotation.z = THREE.MathUtils.damp(clav.rotation.z, sign * clavElev, blendSpeed, dt);

    // Transform target & pole into clavicle-local frame so IK remains millimeter-accurate
    this._invClavQuat.copy(clav.quaternion).invert();
    this._clavLocalTarget
      .copy(targetInThorax)
      .sub(clav.position)
      .applyQuaternion(this._invClavQuat);
    this._clavLocalPole.copy(poleInThorax).applyQuaternion(this._invClavQuat);
    this._clavLocalRoot.set(sign * 0.14, 0, 0);

    solveTwoBoneIK(
      this._clavLocalRoot,
      this._clavLocalTarget,
      this._clavLocalPole,
      0.26,
      0.26,
      -1,
      minBendRad,
      2.28,
      upperQ,
      lowerQ
    );

    if (Math.abs(pronationTwist) > 0.001) {
      this._twistQuat.setFromAxisAngle(this._yDown, pronationTwist);
      lowerQ.multiply(this._twistQuat);
    }

    upperArm.quaternion.slerp(upperQ, alpha);
    forearm.quaternion.slerp(lowerQ, alpha);

    this._handTargetEuler.set(wristPitch, 0, wristRoll);
    this._handTargetQuat.setFromEuler(this._handTargetEuler);
    hand.quaternion.slerp(this._handTargetQuat, alpha);
  }

  /**
   * Smoothly damps off-axis / quaternion-driven IK residuals (hip sway, thigh yaw, foot roll,
   * clavicle tilt, forearm pronation, neck yaw) whenever transitioning to non-IK keyframe poses.
   */
  private dampSecondaryAxes(dt: number, speedVal = 24) {
    const r = this.rig;
    const d = (curr: number) => THREE.MathUtils.damp(curr, 0, speedVal, dt);
    r.hips.position.x = this.hipsXSpring.update(dt, 0);
    r.hips.rotation.x = d(r.hips.rotation.x);
    r.hips.rotation.y = d(r.hips.rotation.y);
    r.hips.rotation.z = d(r.hips.rotation.z);
    r.spineLumbar.rotation.y = d(r.spineLumbar.rotation.y);
    r.spineLumbar.rotation.z = d(r.spineLumbar.rotation.z);
    r.spineThorax.rotation.y = d(r.spineThorax.rotation.y);
    r.neck.rotation.y = d(r.neck.rotation.y);
    r.head.rotation.y = d(r.head.rotation.y);
    r.head.rotation.z = d(r.head.rotation.z);
    r.rightClavicle.rotation.set(d(r.rightClavicle.rotation.x), d(r.rightClavicle.rotation.y), d(r.rightClavicle.rotation.z));
    r.leftClavicle.rotation.set(d(r.leftClavicle.rotation.x), d(r.leftClavicle.rotation.y), d(r.leftClavicle.rotation.z));
    r.rightUpperArm.rotation.y = d(r.rightUpperArm.rotation.y);
    r.leftUpperArm.rotation.y = d(r.leftUpperArm.rotation.y);
    r.rightForearm.rotation.y = d(r.rightForearm.rotation.y);
    r.rightForearm.rotation.z = d(r.rightForearm.rotation.z);
    r.leftForearm.rotation.y = d(r.leftForearm.rotation.y);
    r.leftForearm.rotation.z = d(r.leftForearm.rotation.z);
    r.rightHand.rotation.set(d(r.rightHand.rotation.x), d(r.rightHand.rotation.y), d(r.rightHand.rotation.z));
    r.leftHand.rotation.set(d(r.leftHand.rotation.x), d(r.leftHand.rotation.y), d(r.leftHand.rotation.z));
    r.rightThigh.rotation.y = d(r.rightThigh.rotation.y);
    r.leftThigh.rotation.y = d(r.leftThigh.rotation.y);
    r.rightShin.rotation.y = d(r.rightShin.rotation.y);
    r.rightShin.rotation.z = d(r.rightShin.rotation.z);
    r.leftShin.rotation.y = d(r.leftShin.rotation.y);
    r.leftShin.rotation.z = d(r.leftShin.rotation.z);
    r.rightFoot.rotation.set(d(r.rightFoot.rotation.x), d(r.rightFoot.rotation.y), d(r.rightFoot.rotation.z));
    r.leftFoot.rotation.set(d(r.leftFoot.rotation.x), d(r.leftFoot.rotation.y), d(r.leftFoot.rotation.z));
  }

  /**
   * Main animation update:
   * Analytical Two-Bone IK, Second-Order Spring dynamics, surface foot grounding,
   * scapulohumeral clavicle coupling, gaze tracking, and combat stances.
   */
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
    this.animTime += dt;
    if (this.comboTimer > 0) this.comboTimer -= dt;
    if (this.meleeTimer > 0) this.meleeTimer -= dt;
    if (this.katanaTimer > 0) this.katanaTimer -= dt;
    if (this.shurikenTimer > 0) this.shurikenTimer -= dt;
    if (this.finisherTimer > 0) this.finisherTimer -= dt;
    if (this.bolaTimer > 0) this.bolaTimer -= dt;
    if (this.dodgeTimer > 0) this.dodgeTimer -= dt;
    if (this.airJuggleTimer > 0) this.airJuggleTimer -= dt;
    if (this.rifleFireTimer > 0) this.rifleFireTimer = Math.max(0, this.rifleFireTimer - dt);

    const comboActiveNow = this.comboTimer > 0 || this.airJuggleTimer > 0 || this.finisherTimer > 0;
    if (this.prevComboActive && !comboActiveNow) {
      this.combatRecoverTimer = 0.28;
    }
    this.prevComboActive = comboActiveNow;
    if (this.combatRecoverTimer > 0) {
      this.combatRecoverTimer = Math.max(0, this.combatRecoverTimer - dt);
    }

    const r = this.rig;
    const damp = (curr: number, target: number, speedVal = 14) =>
      THREE.MathUtils.damp(curr, target, speedVal, dt);

    if (r.shadowSenseAlertMesh.visible) {
      r.shadowSenseAlertMesh.rotation.z = Math.sin(this.animTime * 30) * 0.15;
    }

    // Second-Order Spring Wind Scarf Physics (Physical inertia + flutter whip)
    const scarfWindSpeed = Math.max(3, speed * 0.15);
    const scarfFlutter1 = Math.sin(this.animTime * (15 + scarfWindSpeed)) * (0.14 + speed * 0.011);
    const scarfFlutter2 = Math.cos(this.animTime * (18 + scarfWindSpeed)) * (0.20 + speed * 0.016);
    const scarfBackPull = isDiving ? 0.95 : isSwinging ? 0.78 : isSprinting ? 0.62 : 0.22;
    const yawVel = bioContext?.yawVelocity ?? 0;
    const scarfLateralWhip = THREE.MathUtils.clamp(-yawVel * 0.06, -0.45, 0.45);

    r.scarfRoot.rotation.x = this.scarfPitchSpring1.update(dt, -scarfBackPull);
    r.scarfMid.rotation.x = this.scarfPitchSpring2.update(dt, -scarfBackPull * 0.72 + scarfFlutter1);
    r.scarfMid.rotation.z = this.scarfRollSpring.update(dt, scarfFlutter1 * 0.55 + scarfLateralWhip);
    r.scarfTip.rotation.x = this.scarfPitchSpring3.update(dt, -scarfBackPull * 0.52 + scarfFlutter2);
    r.scarfTip.rotation.z = r.scarfMid.rotation.z * 0.85 + scarfFlutter2 * 0.35;

    // Living Eyebrow Furrow & Eye Lens Squint (combat, parrying, sprinting, high-speed traversal)
    const isFierce = isInCombat || comboActiveNow || isParrying || this.rifleFireTimer > 0;
    const targetFurrow = isFierce ? 0.28 : isSprinting || isDiving || isSwinging ? 0.18 : 0.06;
    const targetSquint = isFierce ? 0.72 : isSprinting || isDiving || isSwinging ? 0.84 : 1.0;
    this.browFurrow = damp(this.browFurrow, targetFurrow, 14);
    this.eyeSquint = damp(this.eyeSquint, targetSquint, 14);

    r.browL.rotation.z = -this.browFurrow;
    r.browR.rotation.z = this.browFurrow;
    r.browL.position.y = 0.125 - (this.browFurrow - 0.06) * 0.025;
    r.browR.position.y = 0.125 - (this.browFurrow - 0.06) * 0.025;
    r.eyeLensL.scale.y = this.eyeSquint;
    r.eyeLensR.scale.y = this.eyeSquint;

    // Spring-Animated Open Jacket Tails (street_hoodie mode)
    if (this.currentOutfit === 'street_hoodie') {
      const tailLift = isDiving ? 0.72 : isSwinging ? 0.52 : isSprinting ? 0.36 : 0.08 + Math.sin(this.animTime * 2.2) * 0.02;
      const tailFlutter = Math.sin(this.animTime * (12 + speed * 0.4)) * (0.04 + speed * 0.008);
      r.jacketTailL.rotation.x = this.jacketTailSpringL.update(dt, tailLift + tailFlutter);
      r.jacketTailR.rotation.x = this.jacketTailSpringR.update(dt, tailLift - tailFlutter);
      r.jacketTailL.rotation.z = damp(r.jacketTailL.rotation.z, Math.max(0, -bankAngle * 0.45) + 0.04, 12);
      r.jacketTailR.rotation.z = damp(r.jacketTailR.rotation.z, Math.min(0, -bankAngle * 0.45) - 0.04, 12);
    }

    // Gaze look-at angles (smoothed via second-order head springs)
    if (bioContext?.worldPos && bioContext?.facingAngle !== undefined) {
      computeHeadLookAngles(
        bioContext.worldPos,
        bioContext.facingAngle,
        bioContext.lookTargetWorld,
        this._lookAngles
      );
    } else {
      this._lookAngles.yaw = 0;
      this._lookAngles.pitch = 0;
    }

    // Smooth ground foot offset probes (for ledges, parapets, rooftop obstacles)
    const rawLeftOff = THREE.MathUtils.clamp(bioContext?.leftFootGroundOffset ?? 0, -0.34, 0.34);
    const rawRightOff = THREE.MathUtils.clamp(bioContext?.rightFootGroundOffset ?? 0, -0.34, 0.34);
    const leftFootGroundDelta = this.leftFootOffsetSpring.update(dt, state === 'GROUND' ? rawLeftOff : 0);
    const rightFootGroundDelta = this.rightFootOffsetSpring.update(dt, state === 'GROUND' ? rawRightOff : 0);

    // Apply dynamic parkour torso banking into turns (strictly zeroed when grounded & idle)
    const effectiveBankAngle = (state === 'GROUND' && speed < 0.2) ? 0 : bankAngle;
    r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, effectiveBankAngle, (state === 'GROUND' && speed < 0.2) ? 25 : 14);

    // --- MOUNTED SAMURAI WARHORSE CAVALRY POSE ---
    if (isMounted) {
      this.dampSecondaryAxes(dt, 24);
      const gallopRatio = THREE.MathUtils.clamp(speed / 36, 0, 1);
      const rideFreq = speed > 18.5 ? 13.5 : speed > 0.6 ? 4.5 + speed * 0.45 : 1.8;
      const saddleBob =
        state === 'AIR'
          ? 0.04
          : speed > 0.6
            ? Math.sin(this.animTime * rideFreq) * (0.028 + gallopRatio * 0.025)
            : Math.sin(this.animTime * 1.4) * 0.01;

      r.hips.position.y = damp(r.hips.position.y, 1.88 + saddleBob, 24);
      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.14 + gallopRatio * 0.28, 18);
      r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.08 + gallopRatio * 0.14, 18);
      r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, bankAngle * 0.55, 16);
      r.head.rotation.x = damp(r.head.rotation.x, -0.16 - gallopRatio * 0.1 + this._lookAngles.pitch * 0.45, 16);
      r.head.rotation.y = damp(r.head.rotation.y, this._lookAngles.yaw * 0.65, 16);

      // Seated thighs straddling saddle with boots resting in bronze stirrups
      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.88, 22);
      r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.34, 22);
      r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.08, 22);
      r.rightFoot.rotation.x = damp(r.rightFoot.rotation.x, -0.18, 22);

      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -0.88, 22);
      r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.34, 22);
      r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.08, 22);
      r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, -0.18, 22);

      // Hands gripping leather reins (right hand frees for mounted slash if swinging weapon)
      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -0.82 - gallopRatio * 0.12, 20);
      r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.16, 20);
      r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.62, 20);

      if (this.comboTimer <= 0 && this.katanaTimer <= 0 && this.shurikenTimer <= 0) {
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.78 - gallopRatio * 0.12, 20);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.16, 20);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.58, 20);
      }
      return;
    }

    // --- PARKOUR LANDING ROLL POSE ---
    if (isLandingRolling) {
      this.dampSecondaryAxes(dt, 30);
      r.hips.position.y = damp(r.hips.position.y, 0.45, 30);
      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 1.45, 25);
      r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.7, 25);
      r.head.rotation.x = damp(r.head.rotation.x, 0.8, 25);
      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.6, 30);
      r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.8, 30);
      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.6, 30);
      r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.8, 30);
      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.2, 25);
      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.2, 25);
      return;
    }

    // --- SHINOBI ONE-HANDED PARKOUR VAULT POSE ---
    if (state === 'VAULTING') {
      this.dampSecondaryAxes(dt, 32);
      r.hips.position.y = damp(r.hips.position.y, 1.08, 32);
      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.48, 30);
      r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, -0.35, 30);
      r.head.rotation.x = damp(r.head.rotation.x, -0.32, 30);
      // Left palm plants down on obstacle edge; right arm balances back
      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.18, 34);
      r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.22, 34);
      r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.15, 34);
      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, 0.78, 30);
      r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.35, 30);
      r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.45, 30);
      // Tucked legs sweeping cleanly over obstacle
      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.35, 34);
      r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.22, 34);
      r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.65, 34);
      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.05, 34);
      r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.25, 34);
      r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.42, 34);
      return;
    }

    // --- PARKOUR CROUCH SLIDE POSE ---
    if (isSliding) {
      this.dampSecondaryAxes(dt, 28);
      r.hips.position.y = damp(r.hips.position.y, 0.38, 25);
      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, -0.4, 25);
      r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.25, 25);
      // Lead right leg extended forward
      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.45, 25);
      r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.2, 25);
      r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.2, 25);
      // Trailing left leg tucked under body
      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -0.3, 25);
      r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.45, 25);
      r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.6, 25);
      // Arms bracing low on asphalt for balance
      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.4, 25);
      r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.65, 25);
      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.6, 25);
      r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.45, 25);
      return;
    }

    // --- PARKOUR WALL BOUNCE POSE ---
    if (isWallBouncing) {
      this.dampSecondaryAxes(dt, 30);
      r.hips.position.y = damp(r.hips.position.y, 1.15, 30);
      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, -0.45, 30);
      r.head.rotation.x = damp(r.head.rotation.x, -0.3, 30);
      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.9, 30);
      r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.1, 30);
      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -0.7, 30);
      r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.9, 30);
      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.4, 30);
      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.4, 30);
      return;
    }

    // --- SHADOW ATHLETIC SKID-TURN POSE ---
    if (isSkidTurning) {
      const sign = skidTurnSign;
      this.dampSecondaryAxes(dt, 32);
      r.hips.position.y = damp(r.hips.position.y, 0.46, 32);
      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.65, 30);
      r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, sign * 0.42, 30);
      r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, sign * 0.55, 30);
      r.head.rotation.x = damp(r.head.rotation.x, -0.45, 30);
      r.head.rotation.y = damp(r.head.rotation.y, sign * 0.45, 30);

      // Outside lead leg braced against the concrete with deep angle
      const leadThigh = sign > 0 ? r.rightThigh : r.leftThigh;
      const leadShin = sign > 0 ? r.rightShin : r.leftShin;
      const leadFoot = sign > 0 ? r.rightFoot : r.leftFoot;
      const trailThigh = sign > 0 ? r.leftThigh : r.rightThigh;
      const trailShin = sign > 0 ? r.leftShin : r.rightShin;
      const trailFoot = sign > 0 ? r.leftFoot : r.rightFoot;

      leadThigh.rotation.x = damp(leadThigh.rotation.x, -1.35, 32);
      leadThigh.rotation.z = damp(leadThigh.rotation.z, -sign * 0.45, 32);
      leadShin.rotation.x = damp(leadShin.rotation.x, 1.55, 32);
      leadFoot.rotation.x = damp(leadFoot.rotation.x, 0.35, 32);

      trailThigh.rotation.x = damp(trailThigh.rotation.x, 0.45, 32);
      trailThigh.rotation.z = damp(trailThigh.rotation.z, sign * 0.35, 32);
      trailShin.rotation.x = damp(trailShin.rotation.x, 0.75, 32);
      trailFoot.rotation.x = damp(trailFoot.rotation.x, -0.25, 32);

      // Low hand grazing pavement for stabilization
      const lowArmUpper = sign > 0 ? r.rightUpperArm : r.leftUpperArm;
      const lowArmFore = sign > 0 ? r.rightForearm : r.leftForearm;
      const highArmUpper = sign > 0 ? r.leftUpperArm : r.rightUpperArm;
      const highArmFore = sign > 0 ? r.leftForearm : r.rightForearm;

      lowArmUpper.rotation.x = damp(lowArmUpper.rotation.x, -0.85, 30);
      lowArmUpper.rotation.z = damp(lowArmUpper.rotation.z, -sign * 0.35, 30);
      lowArmFore.rotation.x = damp(lowArmFore.rotation.x, -0.45, 30);

      highArmUpper.rotation.x = damp(highArmUpper.rotation.x, 0.75, 30);
      highArmUpper.rotation.z = damp(highArmUpper.rotation.z, sign * 0.45, 30);
      highArmFore.rotation.x = damp(highArmFore.rotation.x, -0.65, 30);
      return;
    }

    // --- KATANA PARRY DEFENSIVE GUARD POSE ---
    if (isParrying) {
      this.dampSecondaryAxes(dt, 28);
      this.syncWeaponVisibility(true, false, true, state);
      r.hips.position.y = damp(r.hips.position.y, 0.92, 25);
      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.18, 25);
      r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, 0.32, 25);
      r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, -0.15, 25);
      r.leftClavicle.rotation.y = damp(r.leftClavicle.rotation.y, 0.15, 25);
      // Katana defensive angled cross-guard held across chest
      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.35, 30);
      r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.28, 30);
      r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.85, 30);
      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.15, 30);
      r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.28, 30);
      r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.90, 30);
      // Grounded defensive stance
      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.32, 25);
      r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.45, 25);
      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.22, 25);
      r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.28, 25);
      return;
    }

    // --- SUPERHERO 3-POINT NINJA LANDING POSE (With Ground-Planted Arm IK & Leg IK) ---
    if (superheroLandingTimer > 0) {
      const lowOff = Math.min(leftFootGroundDelta, rightFootGroundDelta);
      const targetHipsY = 0.46 + lowOff * 0.45;
      const springHipsY = this.hipsYSpring.update(dt, targetHipsY);
      r.hips.position.y = springHipsY;
      r.hips.position.x = this.hipsXSpring.update(dt, 0.04);
      r.spineLumbar.rotation.x = this.spinePitchSpring.update(dt, 0.68);
      r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.28, 28);
      r.spineThorax.rotation.y = this.spineYawSpring.update(dt, -0.24);
      r.head.rotation.x = damp(r.head.rotation.x, -0.62, 28);
      r.head.rotation.y = damp(r.head.rotation.y, 0.18, 28);

      // Left leg tucked forward with boot flush on surface
      this._footTargetL.set(0.16, -springHipsY + 0.08 + leftFootGroundDelta, 0.28);
      this._kneePoleL.set(0.24, 0.15, 1.0);
      this.applyLegIK(false, this._footTargetL, this._kneePoleL, 0.04, 28, dt);

      // Right leg braced back on ball of foot
      this._footTargetR.set(-0.20, -springHipsY + 0.12 + rightFootGroundDelta, -0.34);
      this._kneePoleR.set(-0.26, 0.05, 1.0);
      this.applyLegIK(true, this._footTargetR, this._kneePoleR, 0.35, 28, dt);

      // Right palm/fist planted cleanly onto rooftop surface via Arm Two-Bone IK
      this._handTargetR.set(-0.22, -springHipsY + 0.04 + rightFootGroundDelta, 0.28);
      this._elbowPoleR.set(-0.35, 0.45, -0.85);
      this.applyArmIK(true, this._handTargetR, this._elbowPoleR, 0.15, -0.35, 0, 32, dt);

      // Left arm swept backward for dynamic counterweight
      this._handTargetL.set(0.28, 0.14, -0.32);
      this._elbowPoleL.set(0.35, 0.25, -0.85);
      this.applyArmIK(false, this._handTargetL, this._elbowPoleL, -0.1, 0.12, 0, 26, dt);
      return;
    }

    // --- ACROBATIC DODGE / EVASION FLIP & PERFECT DODGE ---
    if (this.dodgeTimer > 0) {
      this.dampSecondaryAxes(dt, 40);
      const p = 1.0 - this.dodgeTimer / this.dodgeDuration;
      const flipPhase = p * Math.PI * 2;

      if (this.isPerfectDodging) {
        // Shadow Signature Perfect Dodge: Back-handspring firing twin bola bursts into enemy's face
        r.hips.position.y = damp(r.hips.position.y, 1.48 + Math.sin(p * Math.PI) * 0.45, 45);
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, -Math.sin(flipPhase) * 1.5, 45);
        r.head.rotation.x = damp(r.head.rotation.x, 0.55, 45);

        // Twin arms extended forward firing gauntlet launchers
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.65, 55);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.15, 55);
        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.65, 55);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.15, 55);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.08, 55);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.08, 55);

        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.35, 45);
        r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.55, 45);
        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.35, 45);
        r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.55, 45);
      } else if (this.dodgeDirection === 'back') {
        r.hips.position.y = damp(r.hips.position.y, 1.35 + Math.sin(p * Math.PI) * 0.4, 35);
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, -Math.sin(flipPhase) * 1.4, 35);
        r.head.rotation.x = damp(r.head.rotation.x, 0.5, 35);
        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.2, 35);
        r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.4, 35);
        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.2, 35);
        r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.4, 35);
      } else {
        const sideSign = this.dodgeDirection === 'right' ? 1 : -1;
        r.hips.position.y = damp(r.hips.position.y, 1.25 + Math.sin(p * Math.PI) * 0.35, 35);
        r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, -sideSign * Math.sin(flipPhase) * 1.5, 35);
        r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -sideSign * 0.6, 35);
        r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, -sideSign * 0.6, 35);
      }
      return;
    }

    // --- SWINGING STATE (GRAPPLE HOOK CABLE SWING WITH ARM IK) ---
    if (state === 'SWINGING') {
      const isRightArm = activeAnchorSide === 'right';
      const anchorSign = isRightArm ? -1 : 1; // Right side is -X, left side is +X

      r.hips.position.y = this.hipsYSpring.update(dt, 0.95);
      r.hips.position.x = this.hipsXSpring.update(dt, 0);
      r.spineLumbar.rotation.x = this.spinePitchSpring.update(dt, 0.24);
      r.spineThorax.rotation.y = this.spineYawSpring.update(dt, -anchorSign * 0.16);
      r.head.rotation.x = this.headPitchSpring.update(dt, -0.32);
      r.head.rotation.y = this.headYawSpring.update(dt, this._lookAngles.yaw * 0.5);

      // Compute exact grapple direction in spineThorax space if anchor provided
      if (bioContext?.grappleAnchorWorld) {
        this._grappleLocal.copy(bioContext.grappleAnchorWorld);
        r.spineThorax.worldToLocal(this._grappleLocal);
        const gLen = Math.max(0.01, this._grappleLocal.length());
        this._grappleLocal.multiplyScalar(0.50 / gLen);
        this._grappleLocal.x = THREE.MathUtils.clamp(this._grappleLocal.x, -0.32, 0.32) + anchorSign * 0.12;
        this._grappleLocal.y = Math.max(0.45, this._grappleLocal.y + 0.24);
      } else {
        this._grappleLocal.set(anchorSign * 0.18, 0.72, 0.20);
      }

      if (isRightArm) {
        this._elbowPoleR.set(-0.22, 0.20, -0.85);
        this.applyArmIK(true, this._grappleLocal, this._elbowPoleR, 0.15, -0.15, 0, 22, dt);
        this._handTargetL.set(0.32, 0.04, -0.34);
        this._elbowPoleL.set(0.38, 0.15, -0.85);
        this.applyArmIK(false, this._handTargetL, this._elbowPoleL, -0.1, 0, 0, 18, dt);
      } else {
        this._elbowPoleL.set(0.22, 0.20, -0.85);
        this.applyArmIK(false, this._grappleLocal, this._elbowPoleL, -0.15, -0.15, 0, 22, dt);
        this._handTargetR.set(-0.32, 0.04, -0.34);
        this._elbowPoleR.set(-0.38, 0.15, -0.85);
        this.applyArmIK(true, this._handTargetR, this._elbowPoleR, 0.1, 0, 0, 18, dt);
      }

      // Dynamic tucked shinobi legs trailing naturally in pendulum swing arc via Leg IK
      const swingSpeedPull = THREE.MathUtils.clamp(speed / 35, 0, 1);
      this._footTargetR.set(-0.14, -0.68, -0.28 - swingSpeedPull * 0.18);
      this._kneePoleR.set(-0.18, -0.05, 1.0);
      this.applyLegIK(true, this._footTargetR, this._kneePoleR, 0.42, 16, dt);

      this._footTargetL.set(0.15, -0.56, 0.12 - swingSpeedPull * 0.14);
      this._kneePoleL.set(0.18, 0.08, 1.0);
      this.applyLegIK(false, this._footTargetL, this._kneePoleL, 0.36, 16, dt);
    } else if (state === 'WALL_RUN') {
      // Wall-run stride with Two-Bone IK knees & contralateral arms
      this.wallStridePhase = (this.wallStridePhase + dt * 18.0) % (Math.PI * 2);
      const legStep = Math.sin(this.wallStridePhase);

      r.hips.position.y = this.hipsYSpring.update(dt, 0.92);
      r.hips.position.x = this.hipsXSpring.update(dt, 0);
      r.hips.rotation.set(damp(r.hips.rotation.x, 0.04, 18), damp(r.hips.rotation.y, 0, 18), damp(r.hips.rotation.z, 0, 18));
      r.spineLumbar.rotation.x = this.spinePitchSpring.update(dt, 0.42);
      r.spineThorax.rotation.y = this.spineYawSpring.update(dt, -legStep * 0.14);
      r.neck.rotation.y = damp(r.neck.rotation.y, this._lookAngles.yaw * 0.35, 14);
      r.head.rotation.x = this.headPitchSpring.update(dt, -0.35 + this._lookAngles.pitch * 0.4);
      r.head.rotation.y = this.headYawSpring.update(dt, this._lookAngles.yaw * 0.55);

      const wallR = computeStrideFootTarget(-1, this.wallStridePhase, 0.85, 0.85, 0.90, 0, this._footTargetR);
      const wallL = computeStrideFootTarget(1, (this.wallStridePhase + Math.PI) % (Math.PI * 2), 0.85, 0.85, 0.90, 0, this._footTargetL);
      this._kneePoleR.set(-0.14, 0.06, 1.0);
      this._kneePoleL.set(0.14, 0.06, 1.0);
      this.applyLegIK(true, this._footTargetR, this._kneePoleR, wallR, 24, dt);
      this.applyLegIK(false, this._footTargetL, this._kneePoleL, wallL, 24, dt);

      this._handTargetR.set(-0.24, 0.10 + Math.max(0, -legStep) * 0.24, -legStep * 0.28);
      this._handTargetL.set(0.24, 0.10 + Math.max(0, legStep) * 0.24, legStep * 0.28);
      this._elbowPoleR.set(-0.34, -0.18, -0.92);
      this._elbowPoleL.set(0.34, -0.18, -0.92);
      this.applyArmIK(true, this._handTargetR, this._elbowPoleR, 0, 0, 0, 22, dt);
      this.applyArmIK(false, this._handTargetL, this._elbowPoleL, 0, 0, 0, 22, dt);
    } else if (state === 'WALL_STICK') {
      // 4-point shadow wall perch: all 4 hands & feet pinned cleanly to vertical facade via Two-Bone IK
      r.hips.position.y = this.hipsYSpring.update(dt, 0.78);
      r.hips.position.x = this.hipsXSpring.update(dt, 0);
      r.hips.rotation.set(damp(r.hips.rotation.x, 0, 18), damp(r.hips.rotation.y, 0, 18), damp(r.hips.rotation.z, 0, 18));
      r.spineLumbar.rotation.x = this.spinePitchSpring.update(dt, 0.34);
      r.spineThorax.rotation.y = this.spineYawSpring.update(dt, 0);
      r.neck.rotation.y = damp(r.neck.rotation.y, this._lookAngles.yaw * 0.35, 14);
      r.head.rotation.x = this.headPitchSpring.update(dt, -0.46 + this._lookAngles.pitch * 0.45);
      r.head.rotation.y = this.headYawSpring.update(dt, this._lookAngles.yaw * 0.6);

      this._handTargetR.set(-0.34, 0.46, 0.30);
      this._elbowPoleR.set(-0.55, 0.25, -0.75);
      this.applyArmIK(true, this._handTargetR, this._elbowPoleR, -0.15, -0.45, 0, 24, dt);

      this._handTargetL.set(0.34, 0.46, 0.30);
      this._elbowPoleL.set(0.55, 0.25, -0.75);
      this.applyArmIK(false, this._handTargetL, this._elbowPoleL, 0.15, -0.45, 0, 24, dt);

      this._footTargetR.set(-0.26, -0.32, 0.32);
      this._kneePoleR.set(-0.55, 0.35, 0.75);
      this.applyLegIK(true, this._footTargetR, this._kneePoleR, -0.45, 24, dt);

      this._footTargetL.set(0.26, -0.32, 0.32);
      this._kneePoleL.set(0.55, 0.35, 0.75);
      this.applyLegIK(false, this._footTargetL, this._kneePoleL, -0.45, 24, dt);
    } else if (state === 'ZIP_TO_WALL' || state === 'SHADOW_STRIKE') {
      // Grapple Point-Zip / Harpoon Strike
      this.dampSecondaryAxes(dt, 28);
      r.hips.position.y = this.hipsYSpring.update(dt, 0.95);
      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.58, 30);
      r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.15, 30);
      r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.1, 30);

      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.58, 30);
      r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.15, 30);
      r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.1, 30);

      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.45, 30);
      r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.25, 30);
      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.45, 30);
      r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.25, 30);
      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.35, 30);
    } else if (state === 'AIR') {
      this.dampSecondaryAxes(dt, 18);
      r.hips.position.y = this.hipsYSpring.update(dt, 0.95);
      if (isDiving) {
        // High-altitude Swan-dive
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.45, 22);
        r.head.rotation.x = damp(r.head.rotation.x, -0.65, 22);

        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, 0.85, 22);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.45, 22);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.15, 22);
        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.85, 22);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.45, 22);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.15, 22);

        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.25, 22);
        r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.1, 22);
        r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.15, 22);
        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.25, 22);
        r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.1, 22);
        r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.15, 22);
      } else if (isAirTricking) {
        // Acrobatic Ninja Air-Trick corkscrew
        r.spineThorax.rotation.y = (this.animTime * 14) % (Math.PI * 2);
        r.rightUpperArm.rotation.z = -1.2;
        r.leftUpperArm.rotation.z = 1.2;
        r.rightThigh.rotation.x = -0.8;
        r.rightShin.rotation.x = 1.1;
        r.leftThigh.rotation.x = 0.8;
        r.leftShin.rotation.x = 1.1;
      } else {
        // Free fall / athletic air leap (knee & elbow tension responds to vertical velocity)
        const riseT = THREE.MathUtils.clamp((bioContext?.verticalVelocity ?? 0) / 14, -1, 1);
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.16 - riseT * 0.06, 14);
        r.head.rotation.x = damp(r.head.rotation.x, -0.12 - riseT * 0.08, 14);
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.78, 14);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.24, 14);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.48, 14);
        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -0.78, 14);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.24, 14);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.48, 14);
        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.55 - riseT * 0.18, 14);
        r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.1, 14);
        r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.85, 14);
        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.26, 14);
        r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.1, 14);
        r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.45, 14);
      }
    } else {
      // GROUND STATE
      // Crouch is strictly restricted to out-of-combat stealth/exploration only
      if (isCrouching && !isInCombat && this.comboTimer <= 0 && this.airJuggleTimer <= 0 && this.finisherTimer <= 0) {
        // Deep athletic 3-point ninja perch crouch with surface-grounded Leg IK + Hand IK
        const lowOff = Math.min(leftFootGroundDelta, rightFootGroundDelta);
        const targetHipsY = 0.43 + lowOff * 0.45;
        const springHipsY = this.hipsYSpring.update(dt, targetHipsY);
        const crouchSway = Math.sin(this.animTime * 2.1) * 0.012;

        r.hips.position.y = springHipsY;
        r.hips.position.x = this.hipsXSpring.update(dt, 0.02);
        r.spineLumbar.rotation.x = this.spinePitchSpring.update(dt, 0.68 + crouchSway);
        r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.26, 22);
        r.spineThorax.rotation.y = this.spineYawSpring.update(dt, -0.18);
        r.head.rotation.x = this.headPitchSpring.update(dt, -0.60 + this._lookAngles.pitch * 0.6);
        r.head.rotation.y = this.headYawSpring.update(dt, this._lookAngles.yaw * 0.65);

        // Both boots planted onto rooftop / parapet edge via Two-Bone IK
        this._footTargetR.set(-0.22, -springHipsY + 0.08 + rightFootGroundDelta, -0.05);
        this._kneePoleR.set(-0.34, 0.12, 1.0);
        this.applyLegIK(true, this._footTargetR, this._kneePoleR, 0.08, 22, dt);

        this._footTargetL.set(0.22, -springHipsY + 0.08 + leftFootGroundDelta, 0.08);
        this._kneePoleL.set(0.34, 0.12, 1.0);
        this.applyLegIK(false, this._footTargetL, this._kneePoleL, 0.04, 22, dt);

        // Right palm resting lightly on rooftop stone via Arm Two-Bone IK
        this._handTargetR.set(-0.22, -springHipsY + 0.04 + rightFootGroundDelta, 0.26);
        this._elbowPoleR.set(-0.35, 0.45, -0.85);
        this.applyArmIK(true, this._handTargetR, this._elbowPoleR, 0.12, -0.32, 0, 24, dt);

        // Left arm poised backward for balance
        this._handTargetL.set(0.28, 0.12, -0.28);
        this._elbowPoleL.set(0.38, 0.25, -0.85);
        this.applyArmIK(false, this._handTargetL, this._elbowPoleL, -0.1, 0.1, 0, 22, dt);
      } else if (speed > 0.4) {
        // ATHLETIC SPEED-SYNCHRONIZED GAIT (Two-Bone IK Legs + Heel-to-Toe Rocker + Arm IK + Spring CoG)
        const speedNorm = THREE.MathUtils.clamp((speed - 0.4) / 24.0, 0, 1);
        const sprintBlend = isSprinting ? Math.max(0.58, speedNorm) : speedNorm * 0.68;
        const strideFreq = Math.max(6.0, Math.min(20.0, speed * 0.65 + 4.7));
        this.stridePhase = (this.stridePhase + dt * strideFreq) % (Math.PI * 2);

        const stepNorm = this.stridePhase / (Math.PI * 2);
        if (stepNorm < 0.25 && this.prevFootstepSide !== 'right') {
          this.prevFootstepSide = 'right';
          soundEngine.playFootstep(false, isSprinting);
        } else if (stepNorm >= 0.5 && stepNorm < 0.75 && this.prevFootstepSide !== 'left') {
          this.prevFootstepSide = 'left';
          soundEngine.playFootstep(false, isSprinting);
        }

        const pRight = this.stridePhase;
        const pLeft = (this.stridePhase + Math.PI) % (Math.PI * 2);
        const strideCos = Math.cos(this.stridePhase);

        // 1. SECOND-ORDER SPRING PELVIS (Natural landing squash + double-frequency stride compression)
        const bouncePhase = this.stridePhase * 2;
        const hipBounce = -Math.cos(bouncePhase) * (0.022 + sprintBlend * 0.036);
        const lowGroundDrop = Math.min(0, Math.min(leftFootGroundDelta, rightFootGroundDelta) * 0.55);
        const targetHipsY = 0.94 - sprintBlend * 0.045 + hipBounce + lowGroundDrop;
        const springHipsY = this.hipsYSpring.update(dt, targetHipsY);

        const pelvicYaw = -strideCos * (0.055 + sprintBlend * 0.05);
        const pelvicRoll = strideCos * (0.018 + sprintBlend * 0.014);
        r.hips.position.y = springHipsY;
        r.hips.position.x = this.hipsXSpring.update(dt, -strideCos * 0.014);
        r.hips.rotation.x = damp(r.hips.rotation.x, 0.04 + sprintBlend * 0.05, 18);
        r.hips.rotation.y = damp(r.hips.rotation.y, pelvicYaw, 20);
        r.hips.rotation.z = damp(r.hips.rotation.z, pelvicRoll, 24);

        // 2. COUNTER-BALANCED SPINE & SECOND-ORDER ACCELERATION INERTIA
        const thoraxCounterYaw = -pelvicYaw * 1.45;
        const targetLumbarPitch = 0.08 + sprintBlend * 0.17 + accelForwardLean;
        r.spineLumbar.rotation.x = this.spinePitchSpring.update(dt, targetLumbarPitch);
        r.spineLumbar.rotation.y = damp(r.spineLumbar.rotation.y, 0, 20);
        r.spineLumbar.rotation.z = damp(r.spineLumbar.rotation.z, -pelvicRoll * 0.85, 24);

        r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.04 + sprintBlend * 0.06, 18);
        r.spineThorax.rotation.y = this.spineYawSpring.update(dt, thoraxCounterYaw);
        r.spineThorax.rotation.z = this.spineRollSpring.update(dt, effectiveBankAngle);

        // Stabilized level gaze + look-ahead turn glance
        const turnGlance = THREE.MathUtils.clamp((bioContext?.yawVelocity ?? 0) * 0.08, -0.25, 0.25);
        r.neck.rotation.y = damp(r.neck.rotation.y, (this._lookAngles.yaw + turnGlance) * 0.35, 14);
        r.head.rotation.x = this.headPitchSpring.update(dt, -(0.10 + sprintBlend * 0.17) + this._lookAngles.pitch * 0.45);
        r.head.rotation.y = this.headYawSpring.update(dt, -thoraxCounterYaw * 0.72 + (this._lookAngles.yaw + turnGlance) * 0.65);
        r.head.rotation.z = damp(r.head.rotation.z, -effectiveBankAngle * 0.5, 20);

        // 3. CONTRALATERAL ARM DRIVE VIA TWO-BONE IK + SCAPULOHUMERAL CLAVICLES
        // Arms hang relaxed during slow walks and progressively bend/pump during running & sprinting
        const armBendBlend = isSprinting ? Math.max(0.65, speedNorm) : THREE.MathUtils.clamp((speed - 3.5) / 11.0, 0, 1);
        const armMinBend = THREE.MathUtils.lerp(0.02, 0.18, armBendBlend);
        const armReachFwd = 0.14 + armBendBlend * (0.10 + sprintBlend * 0.20);
        const armReachBack = -0.12 - armBendBlend * (0.10 + sprintBlend * 0.16);
        const rArmPhase = strideCos; // + when right leg is forward (-cos), driving right arm back!
        const lArmPhase = -strideCos;

        const rFwdBlend = THREE.MathUtils.clamp(-rArmPhase, 0, 1);
        const lFwdBlend = THREE.MathUtils.clamp(-lArmPhase, 0, 1);

        if (isInCombat && !isSprinting) {
          // Combat-ready jog: katana carried poised clear of torso while left arm balances naturally
          this._handTargetR.set(-0.24, 0.02 + Math.sin(this.stridePhase) * 0.03, 0.24 - rArmPhase * 0.06);
          this._elbowPoleR.set(-0.34, -0.18, -0.92);
          this.applyArmIK(true, this._handTargetR, this._elbowPoleR, 0.22, -0.24, 0, 20, dt, 0.14);
        } else {
          // Smoothly transitions from straight walking arm swing to curved athletic sprint arm pump
          const rZ = THREE.MathUtils.lerp(armReachBack, armReachFwd, 0.5 - rArmPhase * 0.5);
          const rWalkY = -0.26 + rFwdBlend * 0.04;
          const rRunY = -0.12 + rFwdBlend * 0.22 + (1 - rFwdBlend) * 0.04;
          const rY = THREE.MathUtils.lerp(rWalkY, rRunY, armBendBlend);
          const rX = THREE.MathUtils.lerp(-0.285, -0.21 + rFwdBlend * 0.06, armBendBlend);
          this._handTargetR.set(rX, rY, rZ);
          this._elbowPoleR.set(-0.32, -0.22, -0.92);
          const rCurledHand = this.rightHandSpring.update(dt, this._handTargetR);
          this.applyArmIK(true, rCurledHand, this._elbowPoleR, rFwdBlend * 0.28 * armBendBlend, -0.14 * armBendBlend, 0, 24, dt, armMinBend);
        }
        r.katanaPivotGroup.rotation.y = damp(r.katanaPivotGroup.rotation.y, 0, 18);

        const lZ = THREE.MathUtils.lerp(armReachBack, armReachFwd, 0.5 - lArmPhase * 0.5);
        const lWalkY = -0.26 + lFwdBlend * 0.04;
        const lRunY = -0.12 + lFwdBlend * 0.22 + (1 - lFwdBlend) * 0.04;
        const lY = THREE.MathUtils.lerp(lWalkY, lRunY, armBendBlend);
        const lX = THREE.MathUtils.lerp(0.285, 0.21 - lFwdBlend * 0.06, armBendBlend);
        this._handTargetL.set(lX, lY, lZ);
        this._elbowPoleL.set(0.32, -0.22, -0.92);
        const lCurledHand = this.leftHandSpring.update(dt, this._handTargetL);
        this.applyArmIK(false, lCurledHand, this._elbowPoleL, -lFwdBlend * 0.28 * armBendBlend, -0.08 * armBendBlend, 0, 24, dt, armMinBend);

        // 4. ATHLETIC LEG STRIDE VIA ANALYTICAL TWO-BONE IK + HEEL-TOE FOOT ROCKER
        const footPitchR = computeStrideFootTarget(
          -1,
          pRight,
          speedNorm,
          sprintBlend,
          springHipsY,
          rightFootGroundDelta,
          this._footTargetR
        );
        const footPitchL = computeStrideFootTarget(
          1,
          pLeft,
          speedNorm,
          sprintBlend,
          springHipsY,
          leftFootGroundDelta,
          this._footTargetL
        );

        this._kneePoleR.set(-0.08, 0.04, 1.0);
        this._kneePoleL.set(0.08, 0.04, 1.0);
        this.applyLegIK(true, this._footTargetR, this._kneePoleR, footPitchR, 26, dt);
        this.applyLegIK(false, this._footTargetL, this._kneePoleL, footPitchL, 26, dt);
      } else if (isInCombat) {
        // FLUID GEDAN-NO-KAMAE COMBAT READY STANCE WITH IK GROUNDING & LIVING WEIGHT SHIFT
        this.prevFootstepSide = null;
        const combatBreath = Math.sin(this.animTime * 2.5) * 0.015;
        const weightSway = Math.sin(this.animTime * 1.45) * 0.022;
        const recoverSpeed = this.combatRecoverTimer > 0 ? 16 : 22;
        const lowGroundDrop = Math.min(0, Math.min(leftFootGroundDelta, rightFootGroundDelta) * 0.58);
        const springHipsY = this.hipsYSpring.update(dt, 0.90 + combatBreath + lowGroundDrop);

        r.hips.position.y = springHipsY;
        r.hips.position.x = this.hipsXSpring.update(dt, weightSway * 0.65);
        r.hips.rotation.x = damp(r.hips.rotation.x, 0.02, recoverSpeed);
        r.hips.rotation.y = damp(r.hips.rotation.y, 0.16 + weightSway * 0.5, recoverSpeed);
        r.hips.rotation.z = damp(r.hips.rotation.z, weightSway * 0.45, recoverSpeed);

        r.spineLumbar.rotation.x = this.spinePitchSpring.update(dt, 0.10 + combatBreath);
        r.spineLumbar.rotation.y = damp(r.spineLumbar.rotation.y, 0, recoverSpeed);
        r.spineLumbar.rotation.z = damp(r.spineLumbar.rotation.z, -weightSway * 0.35, recoverSpeed);

        r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.06, recoverSpeed);
        r.spineThorax.rotation.y = this.spineYawSpring.update(dt, 0.18 - weightSway * 0.6);
        r.spineThorax.rotation.z = this.spineRollSpring.update(dt, 0);

        r.neck.rotation.y = damp(r.neck.rotation.y, (-0.18 + this._lookAngles.yaw) * 0.4, recoverSpeed);
        r.head.rotation.x = this.headPitchSpring.update(dt, -0.06 + this._lookAngles.pitch * 0.65);
        r.head.rotation.y = this.headYawSpring.update(dt, -0.22 + this._lookAngles.yaw * 0.6);
        r.head.rotation.z = damp(r.head.rotation.z, 0, recoverSpeed);

        // Relaxed Gedan-no-Kamae katana guard via Arm Two-Bone IK + pronation
        this._handTargetR.set(-0.22, -0.04 + combatBreath * 0.8, 0.26);
        this._elbowPoleR.set(-0.34, -0.22, -0.88);
        this.applyArmIK(true, this._handTargetR, this._elbowPoleR, 0.25, -0.34, 0, recoverSpeed, dt);
        r.katanaPivotGroup.rotation.y = damp(r.katanaPivotGroup.rotation.y, 0, recoverSpeed);

        this._handTargetL.set(0.24, 0.04 - combatBreath * 0.5, 0.18);
        this._elbowPoleL.set(0.36, -0.22, -0.88);
        this.applyArmIK(false, this._handTargetL, this._elbowPoleL, -0.22, 0.08, 0, recoverSpeed, dt);

        // Grounded staggered fencing footwork locked accurately onto rooftop/parapet surface
        this._footTargetR.set(-0.15, -springHipsY + 0.08 + rightFootGroundDelta, 0.18);
        this._kneePoleR.set(-0.18, 0.04, 1.0);
        this.applyLegIK(true, this._footTargetR, this._kneePoleR, 0, recoverSpeed, dt);

        this._footTargetL.set(0.16, -springHipsY + 0.08 + leftFootGroundDelta, -0.18);
        this._kneePoleL.set(0.18, 0.04, 1.0);
        this.applyLegIK(false, this._footTargetL, this._kneePoleL, 0.04, recoverSpeed, dt);
      } else {
        // --- LIVING NATURAL IDLE STANCE (Asymmetric Weight Shift, Breathing, Gaze, Grounded Leg IK) ---
        this.prevFootstepSide = null;
        this.idleShiftPhase += dt * 0.72;
        const breath = Math.sin(this.animTime * 2.15);
        const weightShift = Math.sin(this.idleShiftPhase); // Smoothly shifts weight between left and right leg
        const microLookYaw = Math.sin(this.animTime * 0.55) * 0.07;

        // Lower pelvis automatically when one foot rests lower than the other (ledge / curb adaptation)
        const lowGroundDrop = Math.min(0, Math.min(leftFootGroundDelta, rightFootGroundDelta) * 0.60);
        const springHipsY = this.hipsYSpring.update(dt, 0.935 + Math.max(0, breath) * 0.008 + lowGroundDrop);

        r.hips.position.y = springHipsY;
        r.hips.position.x = this.hipsXSpring.update(dt, weightShift * 0.026);
        r.hips.rotation.x = damp(r.hips.rotation.x, 0.01, 12);
        r.hips.rotation.y = damp(r.hips.rotation.y, -weightShift * 0.04, 12);
        r.hips.rotation.z = damp(r.hips.rotation.z, weightShift * 0.032, 12);

        // Counter-tilted ribcage & living breath expansion
        r.spineLumbar.rotation.x = this.spinePitchSpring.update(dt, 0.07 + breath * 0.022);
        r.spineLumbar.rotation.y = damp(r.spineLumbar.rotation.y, 0, 14);
        r.spineLumbar.rotation.z = damp(r.spineLumbar.rotation.z, -weightShift * 0.022, 12);

        r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.04 + breath * 0.015, 12);
        r.spineThorax.rotation.y = this.spineYawSpring.update(dt, weightShift * 0.03);
        r.spineThorax.rotation.z = this.spineRollSpring.update(dt, -weightShift * 0.015);

        // Natural gaze tracking (camera / threat + subtle idle awareness scan)
        const totalLookYaw = this._lookAngles.yaw + (Math.abs(this._lookAngles.yaw) < 0.05 ? microLookYaw : 0);
        r.neck.rotation.y = damp(r.neck.rotation.y, totalLookYaw * 0.35, 10);
        r.head.rotation.x = this.headPitchSpring.update(dt, -breath * 0.025 + this._lookAngles.pitch * 0.72);
        r.head.rotation.y = this.headYawSpring.update(dt, totalLookYaw * 0.65);
        r.head.rotation.z = damp(r.head.rotation.z, 0, 14);

        // Straight, relaxed hanging arms at rest via full-extension Arm IK + subtle breath float
        const shoulderBreathY = breath * 0.010;
        this._handTargetR.set(-0.295, -0.282 + shoulderBreathY, 0.015);
        this._elbowPoleR.set(-0.32, -0.15, -0.95);
        this.applyArmIK(true, this._handTargetR, this._elbowPoleR, 0.04, -0.04, 0, 14, dt, 0.015);
        r.katanaPivotGroup.rotation.y = damp(r.katanaPivotGroup.rotation.y, 0, 14);

        this._handTargetL.set(0.295, -0.282 + shoulderBreathY, 0.015);
        this._elbowPoleL.set(0.32, -0.15, -0.95);
        this.applyArmIK(false, this._handTargetL, this._elbowPoleL, -0.04, -0.04, 0, 14, dt, 0.015);

        // Both boots grounded cleanly on uneven rooftops/parapets via Two-Bone Leg IK
        const rKneeRelax = Math.max(0, weightShift) * 0.03; // Unloaded leg bends slightly at knee
        const lKneeRelax = Math.max(0, -weightShift) * 0.03;
        this._footTargetR.set(-0.135, -springHipsY + 0.08 + rightFootGroundDelta, 0.04 + rKneeRelax);
        this._kneePoleR.set(-0.16, 0.05, 1.0);
        this.applyLegIK(true, this._footTargetR, this._kneePoleR, 0, 16, dt);

        this._footTargetL.set(0.135, -springHipsY + 0.08 + leftFootGroundDelta, -0.02 + lKneeRelax);
        this._kneePoleL.set(0.16, 0.05, 1.0);
        this.applyLegIK(false, this._footTargetL, this._kneePoleL, 0, 16, dt);
      }
    }

    // --- ANATOMICAL MARTIAL ARTS RIGGING: 15 STRIKES + 2 FINISHERS ---
    if (this.airJuggleTimer > 0 || this.finisherTimer > 0 || this.comboTimer > 0) {
      this.dampSecondaryAxes(dt, 45);
    }

    // --- SHADOW AIR JUGGLE COMBAT POSES (BIOMECHANICAL ARTICULATION) ---
    if (this.airJuggleTimer > 0) {
      const t = 1.0 - Math.max(0, this.airJuggleTimer / this.airJuggleDuration);
      if (this.airJuggleStep === 0) {
        // [AIR STRIKE 1]: Aerial 360 Spin Cleave / Flying Roundhouse
        r.hips.position.y = damp(r.hips.position.y, 1.35, 45);
        r.spineThorax.rotation.y = t * Math.PI * 2;
        r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, 0.45, 45);

        // Clavicle extension
        r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, -0.25, 55);
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.55, 55);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -1.25, 55);
        // Anatomical elbow: never hyperextend to positive values, micro-flexion buffer at -0.26 rad
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.26, 55);
        r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.35, 55);
        // Wrist Tenouchi cutting lock
        r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.20, 55);
        r.rightHand.rotation.y = damp(r.rightHand.rotation.y, 0.25, 55);
        r.rightHand.rotation.z = damp(r.rightHand.rotation.z, -0.15, 55);

        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.65, 40);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.55, 40);
        r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0, 40);

        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.45, 45);
        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.85, 45);
      } else if (this.airJuggleStep === 1) {
        // [AIR STRIKE 2]: Upward Rising Diagonal Slash & Grapple Yank
        r.hips.position.y = damp(r.hips.position.y, 1.45, 45);
        r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, -0.65, 50);

        r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, -0.35, 60);
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -2.45, 60);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.25, 60);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.32, 60);
        r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.22, 60);
        r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.35, 60);
        r.rightHand.rotation.z = damp(r.rightHand.rotation.z, -0.20, 60);

        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.55, 55);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.85, 55);
        r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0.25, 55);

        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.45, 40);
        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.25, 40);
      } else {
        // [AIR STRIKE 3 - FINISHER SLAM]: Aerial Guillotine Dive Slam
        r.hips.position.y = damp(r.hips.position.y, 0.45, 60);
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 1.15, 60);
        r.head.rotation.x = damp(r.head.rotation.x, -0.75, 60);

        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.25, 60);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.15, 60);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -1.95, 60);
        r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.45, 60);

        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.25, 60);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.15, 60);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.95, 60);
        r.leftHand.rotation.x = damp(r.leftHand.rotation.x, -0.45, 60);

        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.85, 60);
        r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.95, 60);
        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.85, 60);
        r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.95, 60);
      }
    }
    // 1 & 2: FINISHER POSES (ANATOMICAL SHOCK-DAMPED STRIKES)
    else if (this.finisherTimer > 0) {
      if (this.finisherIndex === 0) {
        // [POSE 11]: Aerial Guillotine Stomp (Dual-hand reverse blade plunge with tucked knees)
        r.hips.position.y = damp(r.hips.position.y, 0.44, 45);
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.85, 45);
        r.head.rotation.x = damp(r.head.rotation.x, -0.70, 45);

        // Clavicle depression pulling shoulders down into the plunge
        r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, -0.22, 45);
        r.leftClavicle.rotation.z = damp(r.leftClavicle.rotation.z, 0.22, 45);

        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.90, 48);
        r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.95, 48);
        r.rightFoot.rotation.x = damp(r.rightFoot.rotation.x, 0.45, 48);
        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.90, 48);
        r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.95, 48);
        r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.45, 48);

        // Two-handed Katana plunge drive straight down into enemy with shock-absorbing wrists
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.15, 45);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.18, 45);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -1.85, 45);
        r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.45, 45);
        r.rightHand.rotation.y = damp(r.rightHand.rotation.y, 0.15, 45);

        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.15, 45);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.18, 45);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.85, 45);
        r.leftHand.rotation.x = damp(r.leftHand.rotation.x, -0.45, 45);
        r.leftHand.rotation.y = damp(r.leftHand.rotation.y, -0.15, 45);
      } else {
        // [POSE 12]: Execute Blade Thrust & Sheath (Deadly precise piercing lunge with Iaido posture)
        r.hips.position.y = damp(r.hips.position.y, 0.65, 40);
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.45, 40);
        r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, -0.52, 40);
        r.head.rotation.y = damp(r.head.rotation.y, 0.40, 40);

        // Clavicle forward extension for maximum piercing reach
        r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, -0.35, 45);
        r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, -0.15, 45);
        r.leftClavicle.rotation.y = damp(r.leftClavicle.rotation.y, 0.25, 40);

        // Katana held forward in pinpoint piercing alignment - elbow shock-absorbed at -0.22 (NO hyperextension!)
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.57, 50);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.02, 50);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.22, 50);
        r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.08, 50);
        r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.05, 50);
        r.rightHand.rotation.y = damp(r.rightHand.rotation.y, 0.10, 50);
        r.rightHand.rotation.z = damp(r.rightHand.rotation.z, -0.05, 50);

        // Left arm stabilizing at hip in classic Iaido scabbard brace
        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.75, 40);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.45, 40);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.35, 40);
        r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0.20, 40);

        // Deep rooted zenkutsu lunge stance
        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.35, 40);
        r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.45, 40);
        r.rightFoot.rotation.x = damp(r.rightFoot.rotation.x, 0.0, 40);

        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.85, 40);
        r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.25, 40);
        r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.45, 40); // Rear heel raised
      }
    }
    // --- 15 UNIQUE POSES ACROSS 3 COMBO SERIES ---
    // Series 0: Katana Master (5 Strikes)
    // Series 1: Wushu Mixed Martial Arts (5 Strikes)
    // Series 2: Acrobatic Aerial Spins (5 Strikes)
    else if (this.comboTimer > 0) {
      const dur = Math.max(0.01, this.comboDuration);
      const t = Math.min(1.0, Math.max(0, 1.0 - this.comboTimer / dur));
      // Snappy martial arts damping speed for razor-sharp posture changes
      const damp = (curr: number, target: number, speedVal = 40) =>
        THREE.MathUtils.damp(curr, target, Math.max(speedVal * 1.75, 78), dt);


      if (this.comboSeries === 0) {
        // =========================================================================
        // SERIES 0: KATANA MASTER - ACCENTED WINDUP PAUSE & 180° STRAIGHT ELBOW CUTS
        // =========================================================================
        // Locked cutting alignment: cutting edge strictly UPWARD (Ha-o-ue)
        r.katanaPivotGroup.rotation.y = damp(r.katanaPivotGroup.rotation.y, 0, 50);

        if (this.comboStep === 0) {
          // [STRIKE 0.1]: Iaijutsu Quick-Draw (Замах у бедра -> Максимальный вынос руки вперед 180° -> Широкая инерционная дуга вверх в замах Дзёдан)
          if (t < 0.36) {
            // ФАЗА 1: АКЦЕНТИРОВАННЫЙ ЗАМАХ (Windup Chamber у левого бедра)
            r.hips.position.y = damp(r.hips.position.y, 0.95, 50); // Строго вертикальный уровень, никаких приседаний!
            r.hips.rotation.y = damp(r.hips.rotation.y, -0.48, 50);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.10, 50);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, -0.78, 50);
            r.head.rotation.y = damp(r.head.rotation.y, 0.45, 50);

            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, 0.35, 50);
            r.leftClavicle.rotation.y = damp(r.leftClavicle.rotation.y, -0.25, 50);

            // Рука глубоко взведена назад у левого бедра, локоть согнут (-1.80 рад)
            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.70, 55);
            r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, -0.88, 55);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, 0.18, 55);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -1.80, 60); // Выраженный сгиб в локтевом суставе при замахе!
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.35, 55);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.15, 55);

            // Левая рука придерживает устье ножен
            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.25, 45);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.35, 45);

            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.15, 40);
            r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.25, 40);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.12, 40);
            r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.15, 40);
          } else if (t < 0.68) {
            // ФАЗА 2: УДАР — ПЛАВНО-ВЗРЫВНОЙ ВЫНОС РУКИ ВПЕРЕД С ЕСТЕСТВЕННЫМ ЛОКТЕМ И ПЕРЕНОСОМ ВЕСА В НОГАХ
            const rawP = (t - 0.36) / 0.32;
            const p = THREE.MathUtils.smoothstep(rawP, 0, 1);
            const torsoAngle = -0.78 + p * 1.92;
            r.hips.position.y = damp(r.hips.position.y, 0.92, 42);
            r.hips.rotation.y = damp(r.hips.rotation.y, torsoAngle * 0.55, 55);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.16, 45);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, torsoAngle, 58);
            r.head.rotation.y = damp(r.head.rotation.y, -torsoAngle * 0.35, 50);

            // Выдвижение ключицы и плеча вперед для предельной длины поражения
            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, -0.55, 65);
            r.leftClavicle.rotation.y = damp(r.leftClavicle.rotation.y, 0.42, 55);

            // Живой сгиб-амортизация локтя (-0.08 рад вместо жёсткой блокировки)
            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.57, 70);
            r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, -0.25 + p * 1.65, 70);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, 0.00, 70);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.08, 80);
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.08, 70);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.00, 70);
            r.rightHand.rotation.y = damp(r.rightHand.rotation.y, 0.15, 70);
            r.rightHand.rotation.z = damp(r.rightHand.rotation.z, 0.00, 70);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.55, 45);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.05, 45);

            // Динамический шаг с переносом веса вперёд
            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.42, 42);
            r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.52, 42);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.34, 42);
            r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.20, 42);
            r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.28, 42);
          } else {
            // ФАЗА 3: НЕПРЕРЫВНАЯ ИНЕРЦИОННАЯ ДУГА (РАЗМАХ) -> ПЛАВНО ВЗВОДИТСЯ ВВЕРХ В ЗАМАХ ДЗЁДАН УДАРА 2!
            const arcP = THREE.MathUtils.smoothstep((t - 0.68) / 0.32, 0, 1);
            r.hips.position.y = damp(r.hips.position.y, 0.94, 42);
            r.hips.rotation.y = damp(r.hips.rotation.y, 0.12 - arcP * 0.16, 42);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.06, 42);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, 0.35 - arcP * 0.25, 42);

            // Клинок по широкой дуге взмывает вправо-вверх, готовя руки к верхнему замаху Дзёдан
            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, -0.15, 42);
            r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, -0.25 * arcP, 42);
            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.57 - arcP * 1.05, 48);
            r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, 0.45 * (1 - arcP), 42);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, 0.12 * arcP, 42);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.95 * arcP, 48);
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.10, 42);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.20 * arcP, 42);

            // Левая рука поднимается на траекторию встречи рукояти для двуручного хвата
            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.20 * arcP, 42);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.15 * arcP, 42);

            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.16, 36);
            r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.24, 36);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.12, 36);
            r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.05, 36);
          }
        } else if (this.comboStep === 1) {
          // [STRIKE 0.2]: Two-Handed Jodan Cleave (Верхний замах -> Сокрушительный прямой вынос 180° -> Дуговой замах у уха ХАССО к удару 3)
          if (t < 0.36) {
            // ФАЗА 1: ВЫСОКИЙ ДВУРУЧНЫЙ ЗАМАХ (Jodan Chamber над головой)
            r.hips.position.y = damp(r.hips.position.y, 0.96, 48);
            r.hips.rotation.x = damp(r.hips.rotation.x, -0.06, 48);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, -0.18, 48);
            r.head.rotation.x = damp(r.head.rotation.x, 0.22, 48);

            r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, -0.35, 52);
            r.leftClavicle.rotation.z = damp(r.leftClavicle.rotation.z, 0.35, 52);

            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -2.85, 55);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, 0.08, 55);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -1.75, 55);
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.12, 55);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.30, 55);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -2.80, 55);
            r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, -0.12, 55);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.75, 55);

            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.22, 42);
            r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.28, 42);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.16, 42);
            r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.20, 42);
          } else if (t < 0.68) {
            // ФАЗА 2: СОКРУШИТЕЛЬНЫЙ РАССЕКАЮЩИЙ УДАР — ОБА ЛОКТЯ ПОЛНОСТЬЮ ВЫПРЯМЛЕНЫ НА 180° С ВЫНОСОМ ПЛЕЧ
            const p = THREE.MathUtils.smoothstep((t - 0.36) / 0.32, 0, 1);
            const cleaveArmX = -2.85 + p * 1.85;

            r.hips.position.y = damp(r.hips.position.y, 0.90, 48);
            r.hips.rotation.x = damp(r.hips.rotation.x, 0.10, 48);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.22, 48);

            r.rightClavicle.rotation.x = damp(r.rightClavicle.rotation.x, 0.22, 55);
            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, -0.35, 55);
            r.leftClavicle.rotation.x = damp(r.leftClavicle.rotation.x, 0.22, 55);
            r.leftClavicle.rotation.y = damp(r.leftClavicle.rotation.y, 0.35, 55);

            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, cleaveArmX, 72);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, 0.00, 70);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, 0.00, 80); // 180° прямой локоть
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.05, 70);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.12, 70);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, cleaveArmX - 0.04, 72);
            r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.00, 70);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, 0.00, 80);
            r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0.12, 70);

            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.44, 46);
            r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.56, 46);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.32, 46);
            r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.22, 46);
            r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.26, 46);
          } else {
            // ФАЗА 3: НЕПРЕРЫВНАЯ ДУГА — КЛИНОК ПОСЛЕ УДАРА ВНИЗ ЗАГИБАЕТСЯ ВПРАВО-ВВЕРХ В ЗАМАХ ХАССО (У ПРАВОГО УХА)
            const arcP = THREE.MathUtils.smoothstep((t - 0.68) / 0.32, 0, 1);
            r.hips.position.y = damp(r.hips.position.y, 0.94, 42);
            r.hips.rotation.y = damp(r.hips.rotation.y, arcP * 0.38, 42);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.15 * (1 - arcP), 42);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, arcP * 0.65, 42);

            r.rightClavicle.rotation.x = damp(r.rightClavicle.rotation.x, 0, 42);
            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, arcP * 0.25, 42);
            r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, arcP * 0.15, 42);
            r.leftClavicle.rotation.x = damp(r.leftClavicle.rotation.x, 0, 42);
            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.00 - arcP * 0.25, 48);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -arcP * 0.55, 48);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -arcP * 1.65, 52);
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, arcP * 0.35, 42);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -arcP * 0.20, 42);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.00 * arcP, 42);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.35 * arcP, 42);

            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.15 * arcP, 36);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -0.15 * arcP, 36);
            r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.05, 36);
          }
        } else if (this.comboStep === 2) {
          // [STRIKE 0.3]: Kesagiri 45° Diagonal Slice (Замах у правого уха -> Диагональный срез 180° -> Заворот за левый бок к ребрам ЦУКИ)
          if (t < 0.36) {
            r.hips.position.y = damp(r.hips.position.y, 0.94, 48);
            r.hips.rotation.y = damp(r.hips.rotation.y, 0.42, 48);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.14, 48);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, 0.78, 48);

            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, 0.30, 48);
            r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, 0.20, 48);

            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.30, 52);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.70, 52);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -1.85, 55);
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.42, 48);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.25, 48);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.18, 44);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.48, 44);
            r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0.20, 44);

            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -0.24, 38);
            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.24, 38);
          } else if (t < 0.68) {
            const p = THREE.MathUtils.smoothstep((t - 0.36) / 0.32, 0, 1);

            r.hips.position.y = damp(r.hips.position.y, 0.91, 48);
            r.hips.rotation.y = damp(r.hips.rotation.y, 0.42 - p * 0.98, 60);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.18, 48);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, 0.78 - p * 1.68, 60);

            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, -0.52, 65);
            r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, -0.38, 60);

            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.65, 72);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, 0.25, 72);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, 0.00, 80); // 180° прямой локоть
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.20, 70);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.00, 70);
            r.rightHand.rotation.y = damp(r.rightHand.rotation.y, 0.15, 70);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.45, 70);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, 0.00, 80);

            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.38, 46);
            r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.46, 46);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.28, 46);
            r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.22, 46);
          } else {
            const arcP = THREE.MathUtils.smoothstep((t - 0.68) / 0.32, 0, 1);
            r.hips.position.y = damp(r.hips.position.y, 0.94, 42);
            r.hips.rotation.y = damp(r.hips.rotation.y, -0.56 + arcP * 0.70, 42);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.15, 42);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, -0.90 + arcP * 1.15, 42);

            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, -0.52 + arcP * 0.82, 46);
            r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, 0, 42);
            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.65 + arcP * 1.18, 48);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.10 * arcP, 42);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -arcP * 1.88, 52);
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.05, 42);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.15 * arcP, 42);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.45 + arcP * 0.90, 48);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -arcP * 1.88, 52);
            r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0.15 * arcP, 42);

            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.14, 36);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.14, 36);
            r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.05, 36);
          }
        } else if (this.comboStep === 3) {
          // [STRIKE 0.4]: Morote-Tsuki Centerline Piercing Thrust (Взвод у ребер -> Поршневой выпад 180° с выносом плеч -> Широкий размах к Вихрю 360°)
          if (t < 0.36) {
            r.hips.position.y = damp(r.hips.position.y, 0.94, 48);
            r.hips.rotation.y = damp(r.hips.rotation.y, 0.15, 48);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.14, 48);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, 0.25, 48);

            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, 0.35, 48);
            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.45, 52);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.12, 52);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -1.92, 55);
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.05, 52);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.15, 52);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -0.55, 48);
            r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.18, 48);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.92, 55);
            r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0.15, 48);

            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.18, 40);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.24, 40);
          } else if (t < 0.68) {
            r.hips.position.y = damp(r.hips.position.y, 0.89, 50);
            r.hips.rotation.y = damp(r.hips.rotation.y, -0.14, 60);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.20, 50);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, -0.20, 60);

            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, -0.58, 75);
            r.leftClavicle.rotation.y = damp(r.leftClavicle.rotation.y, -0.40, 68);

            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.57, 75);
            r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, 0.00, 75);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.02, 75);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, 0.00, 82); // 180° прямой локоть
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.05, 75);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.00, 75);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.52, 75);
            r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.02, 75);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, 0.00, 82);

            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.46, 50);
            r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.56, 50);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.36, 50);
            r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.16, 50);
            r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.34, 50);
          } else {
            const arcP = THREE.MathUtils.smoothstep((t - 0.68) / 0.32, 0, 1);
            r.hips.position.y = damp(r.hips.position.y, 0.94, 42);
            r.hips.rotation.y = damp(r.hips.rotation.y, -0.14 - arcP * 0.45, 42);
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.10, 42);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, -0.20 - arcP * 0.50, 42);

            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, arcP * 0.25, 42);
            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.57 + arcP * 0.25, 42);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -arcP * 0.60, 42);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -arcP * 1.70, 52);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.52 + arcP * 0.30, 42);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -arcP * 1.60, 52);

            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.18, 36);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.16, 36);
            r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.06, 36);
          }
        } else {
          // [STRIKE 0.5]: 360° Senpuken Cyclone Blade Finisher (Торсионный замах -> 360° Вихрь с прямыми 180° руками -> Плавная спираль в боевую стойку)
          if (t < 0.24) {
            r.hips.position.y = damp(r.hips.position.y, 0.94, 48);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, -0.70, 52);
            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.35, 52);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.65, 52);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -1.80, 55);
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.35, 48);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.25, 52);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.70, 55);
          } else if (t < 0.78) {
            const spinP = THREE.MathUtils.smoothstep((t - 0.24) / 0.54, 0, 1);
            const spinAngle = spinP * Math.PI * 2;
            r.hips.position.y = damp(r.hips.position.y, 0.94, 44);
            r.hips.rotation.x = damp(r.hips.rotation.x, 0, 44);
            r.hips.rotation.z = damp(r.hips.rotation.z, 0, 44);
            r.spineLumbar.rotation.z = damp(r.spineLumbar.rotation.z, 0, 44);
            r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, 0, 44);
            r.spineThorax.rotation.y = spinAngle;
            r.hips.rotation.y = spinAngle * 0.95;

            r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, -0.35, 55);
            r.leftClavicle.rotation.z = damp(r.leftClavicle.rotation.z, 0.35, 55);

            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.57, 72);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -1.35, 72);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, 0.00, 80); // 180° прямой локоть
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.25, 70);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.57, 72);
            r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 1.35, 72);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, 0.00, 80);

            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.10, 70);
            r.rightHand.rotation.y = damp(r.rightHand.rotation.y, 0.20, 70);
            r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0.10, 70);
            r.leftHand.rotation.y = damp(r.leftHand.rotation.y, -0.20, 70);

            r.rightThigh.rotation.x = Math.sin(spinAngle) * 0.25;
            r.leftThigh.rotation.x = -Math.sin(spinAngle) * 0.25;
          } else {
            // ФАЗА 3: ИНЕРЦИОННОЕ ТОРМОЖЕНИЕ ПО СПИРАЛИ В БОЕВУЮ СТОЙКУ ГЭДАН
            r.hips.rotation.x = damp(r.hips.rotation.x, 0, 35);
            r.hips.rotation.y = damp(r.hips.rotation.y, 0, 35);
            r.hips.rotation.z = damp(r.hips.rotation.z, 0, 35);
            r.spineLumbar.rotation.z = damp(r.spineLumbar.rotation.z, 0, 35);
            r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, 0, 35);
            r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, 0, 35);
            r.hips.position.y = damp(r.hips.position.y, 0.95, 35);

            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.36, 40);
            r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, 0.08, 40);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.18, 40);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.20, 40);
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.06, 40);
            r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.38, 40);
            r.rightHand.rotation.y = damp(r.rightHand.rotation.y, -0.06, 40);
            r.rightHand.rotation.z = damp(r.rightHand.rotation.z, 0, 40);
            r.katanaPivotGroup.rotation.y = damp(r.katanaPivotGroup.rotation.y, 0, 40);

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.18, 40);
            r.leftUpperArm.rotation.y = damp(r.leftUpperArm.rotation.y, 0, 40);
            r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.22, 40);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.65, 40);
            r.leftForearm.rotation.y = damp(r.leftForearm.rotation.y, 0, 40);
            r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0.12, 40);
            r.leftHand.rotation.y = damp(r.leftHand.rotation.y, 0, 40);
            r.leftHand.rotation.z = damp(r.leftHand.rotation.z, 0, 40);
          }
        }
      } else if (this.comboSeries === 1) {
        // ==========================================
        // SERIES 1: WUSHU MIXED MARTIAL ARTS (5 STRIKES)
        // ==========================================
        if (this.comboStep === 0) {
          // [STRIKE 1.1]: Dragon Palm Strike (Lead explosive palm strike with chambered right fist)
          r.hips.position.y = damp(r.hips.position.y, 0.92, 45);
          r.hips.rotation.y = damp(r.hips.rotation.y, 0.48, 50);
          r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.22, 45);
          r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, 0.72, 50);

          r.leftClavicle.rotation.y = damp(r.leftClavicle.rotation.y, 0.38, 50);
          r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, 0.35, 50);

          // Left palm drive forward: elbow shock absorbed at -0.24 (NO hyperextension!), wrist dorsiflexed
          r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.68, 55);
          r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.05, 55);
          r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.24, 55);
          r.leftForearm.rotation.y = damp(r.leftForearm.rotation.y, 0.25, 55);
          r.leftHand.rotation.x = damp(r.leftHand.rotation.x, -0.45, 55); // Open palm heel drive

          // Right fist chambered tightly at waist in classic kung fu horse stance
          r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, 0.55, 45);
          r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.25, 45);
          r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -1.65, 45);
          r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.20, 45);

          r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -0.45, 45);
          r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.55, 45);
          r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.35, 45);
          r.rightFoot.rotation.x = damp(r.rightFoot.rotation.x, 0.52, 50);
        } else if (this.comboStep === 1) {
          // [STRIKE 1.2]: Flying Tiger Knee (Leaping knee drive with dual forearm shield)
          r.hips.position.y = damp(r.hips.position.y, 1.38, 48);
          r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.48, 48);

          r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -2.15, 55);
          r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.85, 55);
          r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.75, 40);

          // Forearms crossed in front protecting chest and head
          r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.45, 45);
          r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -1.65, 45);
          r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.45, 45);
          r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.65, 45);
        } else if (this.comboStep === 2) {
          // [STRIKE 1.3]: Crescent High Sweep Kick (Torso torque spin strike)
          r.hips.position.y = damp(r.hips.position.y, 0.88, 50);
          r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.85, 50);
          r.spineThorax.rotation.y = (this.animTime * 18) % (Math.PI * 2);

          r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.10, 45);
          r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -1.55, 50);
          r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.60, 45);
          r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.75, 45);

          // Hands bracing on ground
          r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.55, 40);
          r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -0.55, 40);
        } else if (this.comboStep === 3) {
          // [STRIKE 1.4]: Spinning Backfist (Full torso torque snap strike with whip elbow)
          r.hips.position.y = damp(r.hips.position.y, 0.92, 45);
          r.hips.rotation.y = damp(r.hips.rotation.y, 1.85, 55);
          r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, 2.35, 55);

          r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, -0.45, 55);
          r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.57, 55);
          r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.95, 55);
          // Elbow whip-lock at -0.28 rad (never hyperextend!)
          r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.28, 55);
          r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.35, 55);
          r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.30, 55); // Backfist knuckle lock

          // Left guard up by chin
          r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -0.85, 40);
          r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.65, 40);

          r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.42, 40);
          r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.42, 40);
          r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.48, 50);
        } else {
          // [STRIKE 1.5]: Rising Dragon Uppercut (Explosive vertical jump uppercut - Finisher)
          r.hips.position.y = damp(r.hips.position.y, 1.68, 50);
          r.hips.rotation.y = damp(r.hips.rotation.y, -0.65, 50);
          r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, -1.05, 50);

          r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, -0.45, 60);
          r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -3.05, 65);
          r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.10, 65);
          r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.20, 65);

          r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.65, 40);
          r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.55, 40);
          r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.65, 40);
          r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.55, 40);
          r.rightFoot.rotation.x = damp(r.rightFoot.rotation.x, 0.65, 55);
        }
      } else {
        // ==========================================
        // SERIES 2: ACROBATIC AERIAL SPINS (5 STRIKES)
        // ==========================================
        if (this.comboStep === 0) {
          // [STRIKE 2.1]: Cartwheel Axe Kick (Downward axe kick with lateral tilt)
          r.hips.position.y = damp(r.hips.position.y, 1.48, 45);
          r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, 0.88, 48);

          r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -2.55, 55);
          r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.15, 55);
          r.rightFoot.rotation.x = damp(r.rightFoot.rotation.x, 0.65, 55);

          r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.55, 40);
          r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.95, 40);

          r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 1.55, 48);
          r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -1.55, 48);
        } else if (this.comboStep === 1) {
          // [STRIKE 2.2]: 540° Tornado Crescent Kick (Double jump spin kick)
          const spinP = t * Math.PI * 3.0; // 540 degrees
          r.hips.position.y = damp(r.hips.position.y, 1.55, 48);
          r.spineThorax.rotation.y = spinP;
          r.hips.rotation.y = spinP;
          r.rightThigh.rotation.x = Math.sin(spinP) * 1.6;
          r.leftThigh.rotation.x = -Math.sin(spinP) * 1.6;
          r.rightUpperArm.rotation.x = -1.2;
          r.leftUpperArm.rotation.x = -1.2;
        } else if (this.comboStep === 2) {
          // [STRIKE 2.3]: Somersault Heel Drop (Forward flip heel drop)
          r.hips.position.y = damp(r.hips.position.y, 0.88, 48);
          r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.85, 48);
          r.head.rotation.x = damp(r.head.rotation.x, -0.55, 48);

          r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.45, 55);
          r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.35, 55);
          r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.45, 55);
          r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.35, 55);

          r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.45, 48);
          r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.45, 48);
        } else if (this.comboStep === 3) {
          // [STRIKE 2.4]: Helicopter Windmill Sweep (Ground 360° leg windmill)
          r.hips.position.y = damp(r.hips.position.y, 0.38, 48);
          const spinP = (this.animTime * 22) % (Math.PI * 2);
          r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.88, 48);
          r.spineThorax.rotation.y = spinP;

          r.rightThigh.rotation.z = -1.65;
          r.leftThigh.rotation.z = 1.65;
          r.rightUpperArm.rotation.x = 0.85;
          r.leftUpperArm.rotation.x = 0.85;
        } else {
          // [STRIKE 2.5]: Corkscrew Spiral Blade Drop (Finisher with Katana drill plunge)
          r.hips.position.y = damp(r.hips.position.y, 0.89, 50);
          r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.55, 50);
          r.spineThorax.rotation.y = (this.animTime * 26) % (Math.PI * 2);

          r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, -0.35, 60);
          r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.95, 60);
          r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, 0.15, 60);
          r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.28, 60);
          r.rightHand.rotation.x = damp(r.rightHand.rotation.x, 0.45, 60);

          r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.65, 45);
          r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.95, 50);
          r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.55, 50);
        }
      }
    }
    // 6 & 7: SHURIKEN THROW POSES
    else if (this.shurikenTimer > 0) {
      if (this.shurikenVariant === 0) {
        // [POSE 9]: Airborne Backflip Fan Throw (Inverted backflip arch releasing 3-star fan)
        r.hips.position.y = damp(r.hips.position.y, 1.45, 35);
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, -0.85, 35);
        r.head.rotation.x = damp(r.head.rotation.x, 0.65, 35);
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.45, 40);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -1.35, 40);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.28, 40);
        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.45, 40);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 1.35, 40);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.28, 40);
        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.85, 30);
        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.85, 30);
      } else {
        // [POSE 10]: Low Slanted Side-Lunge Whip Throw
        r.hips.position.y = damp(r.hips.position.y, 0.58, 35);
        r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, -0.35, 35);
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.75, 45);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.25, 45);
        r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.75, 45);
        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.85, 35);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.65, 35);
        r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.85, 35);
        r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.85, 35);
      }
    }

    // --- STUN BOLA THROW OVERRIDE (RMB) ---
    if (this.bolaTimer > 0) {
      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.5, 35);
      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.5, 35);
      r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.2, 30);
    }

    // --- RIFLE HORIZONTAL EXTENDED-ARM VECTOR AIM OVERRIDE ---
    if (
      this.activeTrophyWeapon === 'rifle' &&
      state === 'GROUND' &&
      this.shurikenTimer <= 0 &&
      this.bolaTimer <= 0 &&
      this.finisherTimer <= 0 &&
      this.dodgeTimer <= 0 &&
      !isSliding &&
      !isParrying
    ) {
      let aimPitch = 0;
      let aimYaw = 0;
      if (bioContext?.worldPos && bioContext?.facingAngle !== undefined && bioContext?.lookTargetWorld) {
        const fAng = bioContext.facingAngle;
        const shoulderX = bioContext.worldPos.x - Math.cos(fAng) * 0.28;
        const shoulderY = bioContext.worldPos.y + 1.38;
        const shoulderZ = bioContext.worldPos.z + Math.sin(fAng) * 0.28;
        const dx = bioContext.lookTargetWorld.x - shoulderX;
        const dy = bioContext.lookTargetWorld.y - shoulderY;
        const dz = bioContext.lookTargetWorld.z - shoulderZ;
        const localZ = dx * Math.sin(fAng) + dz * Math.cos(fAng);
        const localX = dx * Math.cos(fAng) - dz * Math.sin(fAng);
        const horizDist = Math.max(0.25, Math.hypot(localX, localZ));
        aimPitch = THREE.MathUtils.clamp(Math.atan2(dy, horizDist), -1.1, 1.1);
        aimYaw = THREE.MathUtils.clamp(Math.atan2(localX, Math.max(0.2, localZ)), -0.95, 0.95);
      }

      const recoil = this.rifleFireTimer > 0 ? Math.sin((this.rifleFireTimer / 0.24) * Math.PI) * 0.22 : 0;
      const spinePitch = r.spineLumbar.rotation.x + r.spineThorax.rotation.x;
      const torsoYaw = r.hips.rotation.y + r.spineLumbar.rotation.y + r.spineThorax.rotation.y;

      r.rightClavicle.rotation.set(
        damp(r.rightClavicle.rotation.x, 0, 48),
        damp(r.rightClavicle.rotation.y, 0.04, 48),
        damp(r.rightClavicle.rotation.z, 0, 48)
      );
      r.rightUpperArm.rotation.x = damp(
        r.rightUpperArm.rotation.x,
        -Math.PI / 2 - aimPitch - spinePitch - recoil,
        55
      );
      r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, 0, 55);
      r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, aimYaw - torsoYaw * 0.85, 55);
      r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.04 + recoil * 0.25, 55);
      r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0, 55);
      r.rightForearm.rotation.z = damp(r.rightForearm.rotation.z, 0, 55);
      r.rightHand.rotation.set(
        damp(r.rightHand.rotation.x, 0, 55),
        damp(r.rightHand.rotation.y, 0, 55),
        damp(r.rightHand.rotation.z, 0, 55)
      );

      // Left arm stays relaxed in balanced ready counter-posture
      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.24, 34);
      r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.22, 34);
      r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.52, 34);
    }

    if (
      this.labArmMode.flexExtendTest &&
      this.activeTrophyWeapon === null &&
      this.comboTimer <= 0 &&
      this.finisherTimer <= 0 &&
      this.airJuggleTimer <= 0 &&
      this.shurikenTimer <= 0 &&
      this.bolaTimer <= 0 &&
      this.dodgeTimer <= 0 &&
      !isSliding &&
      !isSwinging
    ) {
      r.rightClavicle.rotation.set(0, 0.08, -0.08);
      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.66, 36);
      r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, 0.24, 36);
      r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.24, 36);
      r.rightForearm.rotation.x = damp(
        r.rightForearm.rotation.x,
        -THREE.MathUtils.degToRad(THREE.MathUtils.clamp(this.labArmMode.flexTargetDeg, 6, 134)),
        44
      );
      r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.14, 36);
      r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.18, 36);
    }

    // --- WEAPON VISIBILITY & NEON RIBBON TRAIL UPDATE ---
    const isSwingingBlade =
      (this.comboTimer > 0 && (this.comboSeries === 0 || (this.comboSeries === 2 && this.comboStep === 4))) ||
      this.katanaTimer > 0 ||
      this.finisherTimer > 0 ||
      isParrying;
    const isDoingUnarmed = this.comboTimer > 0 && this.comboSeries === 1;
    this.syncWeaponVisibility(isSwingingBlade, isDoingUnarmed, isInCombat, state);

    const w = this.activeTrophyWeapon;
    const trailMat = r.bladeTrailMesh.material as THREE.MeshBasicMaterial;
    if (r.bladeMat) {
      r.bladeMat.emissive.setHex(0x38bdf8);
      r.bladeMat.emissiveIntensity = 0.35;
    }
    if (r.bladeEdgeMat) {
      r.bladeEdgeMat.emissive.setHex(0x7dd3fc);
      r.bladeEdgeMat.emissiveIntensity = 0.55;
    }
    trailMat.color.setHex(w === 'ninjato' ? 0x38bdf8 : 0xe0f2fe);

    if (isSwingingBlade && (w === null || w === 'ninjato')) {
      this.trailFadeTimer = this.TRAIL_FADE_DURATION;
      trailMat.opacity = 0.92;

      r.bladeBaseNode.getWorldPosition(this._trailBase);
      r.bladeTipNode.getWorldPosition(this._trailTip);
      r.group.worldToLocal(this._trailBase);
      r.group.worldToLocal(this._trailTip);

      if (this.trailHistory.length >= this.MAX_TRAIL_SEGMENTS) {
        const recycled = this.trailHistory.pop()!;
        recycled.base.copy(this._trailBase);
        recycled.tip.copy(this._trailTip);
        this.trailHistory.unshift(recycled);
      } else {
        this.trailHistory.unshift({
          base: this._trailBase.clone(),
          tip: this._trailTip.clone(),
        });
      }

      if (this.trailHistory.length >= 2) {
        r.bladeTrailMesh.visible = true;
        const posAttr = r.bladeTrailMesh.geometry.attributes.position as THREE.BufferAttribute;
        const posArr = posAttr.array as Float32Array;

        for (let i = 0; i < this.MAX_TRAIL_SEGMENTS; i++) {
          const pt = this.trailHistory[Math.min(i, this.trailHistory.length - 1)];
          const idx = i * 6;
          posArr[idx] = pt.base.x;
          posArr[idx + 1] = pt.base.y;
          posArr[idx + 2] = pt.base.z;
          posArr[idx + 3] = pt.tip.x;
          posArr[idx + 4] = pt.tip.y;
          posArr[idx + 5] = pt.tip.z;
        }
        posAttr.needsUpdate = true;
      }
    } else if (this.trailFadeTimer > 0 && this.trailHistory.length >= 2) {
      this.trailFadeTimer = Math.max(0, this.trailFadeTimer - dt);
      const fadeRatio = this.trailFadeTimer / this.TRAIL_FADE_DURATION;
      trailMat.opacity = 0.92 * fadeRatio;
      r.bladeTrailMesh.visible = fadeRatio > 0.03;
      if (!r.bladeTrailMesh.visible) {
        this.trailHistory.length = 0;
      }
    } else {
      r.bladeTrailMesh.visible = false;
      this.trailHistory.length = 0;
    }
  }

  private syncWeaponVisibility(
    isSwingingBlade: boolean,
    isDoingUnarmed: boolean,
    isInCombat: boolean,
    state: string
  ) {
    const r = this.rig;
    const w = this.activeTrophyWeapon;

    r.batHandGroup.visible = false;
    r.ninjatoHandGroup.visible = false;
    r.rifleHandGroup.visible = false;
    r.knuckleHandGroup.visible = false;
    r.leftKnuckleGroup.visible = false;

    if (w !== null) {
      r.katanaHandGroup.visible = false;
      r.scabbardHilt.visible = true;
      if (w === 'bat') r.batHandGroup.visible = true;
      else if (w === 'ninjato') r.ninjatoHandGroup.visible = true;
      else if (w === 'rifle') r.rifleHandGroup.visible = true;
      else if (w === 'knuckle') {
        r.knuckleHandGroup.visible = true;
        r.leftKnuckleGroup.visible = true;
      }
      return;
    }

    const shouldHoldKatana =
      !isDoingUnarmed &&
      (isSwingingBlade || (isInCombat && (state === 'GROUND' || state === 'WALL_RUN')));

    if (shouldHoldKatana) {
      r.katanaHandGroup.visible = true;
      r.scabbardHilt.visible = false;
    } else {
      r.katanaHandGroup.visible = false;
      r.scabbardHilt.visible = true;
    }
  }

  public getRightWristPosition(outVec: THREE.Vector3) {
    this.rig.rightWristAnchorNode.getWorldPosition(outVec);
  }

  public getLeftWristPosition(outVec: THREE.Vector3) {
    this.rig.leftWristAnchorNode.getWorldPosition(outVec);
  }

  public dispose() {
    Object.values(this.suitTextures).forEach((t) => t.dispose());
    this.kevlarBumpMap.dispose();
    this.kevlarRoughMap.dispose();
    this.textileBumpMap.dispose();
    this.textileRoughMap.dispose();
    this.leatherBumpMap.dispose();
    this.leatherRoughMap.dispose();
    this.mesh.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const m = node as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => mat?.dispose());
      }
    });
  }
}
