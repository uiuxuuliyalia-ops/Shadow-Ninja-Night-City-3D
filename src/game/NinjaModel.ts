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

export type SuitType = 'shadow' | 'ronin' | 'ghost' | 'oni' | 'neon';

export interface NinjaRig {
  group: THREE.Group;
  hips: THREE.Group;
  spineLumbar: THREE.Group;
  spineThorax: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  // Scarf bones for dynamic wind simulation
  scarfRoot: THREE.Group;
  scarfMid: THREE.Group;
  scarfTip: THREE.Group;
  // Katana Scabbard & Hand Weapon
  scabbardGroup: THREE.Group;
  scabbardHilt: THREE.Group;
  katanaHandGroup: THREE.Group;
  katanaPivotGroup: THREE.Group;
  bladeTipNode: THREE.Object3D;
  bladeBaseNode: THREE.Object3D;
  bladeTrailMesh: THREE.Mesh;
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
  rightWristWebNode: THREE.Object3D;
  leftWristWebNode: THREE.Object3D;
  spiderSenseAlertMesh: THREE.Group; // Ninja Instinct Sensory Radar
  visorMesh: THREE.Mesh;
  primaryMeshes: THREE.Mesh[];
  secondaryMeshes: THREE.Mesh[];
  accentMeshes: THREE.Mesh[];
  metallicMeshes: THREE.Mesh[];
  scarfMeshes: THREE.Mesh[];
  backDecalMesh: THREE.Mesh;
}

export class NinjaCharacter {
  public mesh: THREE.Group;
  public rig: NinjaRig;
  public currentSuit: SuitType = 'shadow';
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

  // Air Combos & Juggles (Marvel's Spider-Man Aerial Combat System)
  public airJuggleStep = 0; // 0: Air Spin Slash, 1: Web-Yank Juggle, 2: Ground Plunge Slam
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

  // Textures cache for suits
  private suitTextures: Record<SuitType, THREE.CanvasTexture>;

  constructor() {
    this.suitTextures = {
      shadow: this.createSuitTexture('shadow'),
      ronin: this.createSuitTexture('ronin'),
      ghost: this.createSuitTexture('ghost'),
      oni: this.createSuitTexture('oni'),
      neon: this.createSuitTexture('neon'),
    };
    this.mesh = new THREE.Group();
    this.rig = this.buildAnatomicalCharacterMesh();
    this.mesh.add(this.rig.group);
    this.setSuit('shadow');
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

  public setSuit(suit: SuitType) {
    this.currentSuit = suit;
    const tex = this.suitTextures[suit];

    let primaryCol = 0x0f172a;
    let secondaryCol = 0x1e293b;
    let accentCol = 0xdc2626;
    let visorCol = 0xef4444;
    let scarfCol = 0xdc2626;
    let crestColStr = '#dc2626';
    let roughness = 0.4;
    let metalness = 0.2;

    if (suit === 'ronin') {
      primaryCol = 0x334155;
      secondaryCol = 0x1e293b;
      accentCol = 0xeab308;
      visorCol = 0x06b6d4;
      scarfCol = 0x0284c7;
      crestColStr = '#eab308';
      roughness = 0.25;
      metalness = 0.75;
    } else if (suit === 'ghost') {
      primaryCol = 0xf8fafc;
      secondaryCol = 0x64748b;
      accentCol = 0x38bdf8;
      visorCol = 0x38bdf8;
      scarfCol = 0x0284c7;
      crestColStr = '#38bdf8';
      roughness = 0.2;
      metalness = 0.3;
    } else if (suit === 'oni') {
      primaryCol = 0x7f1d1d;
      secondaryCol = 0x18181b;
      accentCol = 0xf59e0b;
      visorCol = 0xf97316;
      scarfCol = 0xb91c1c;
      crestColStr = '#f59e0b';
      roughness = 0.3;
      metalness = 0.45;
    } else if (suit === 'neon') {
      primaryCol = 0x1e1b4b;
      secondaryCol = 0x312e81;
      accentCol = 0x10b981;
      visorCol = 0x10b981;
      scarfCol = 0xa855f7;
      crestColStr = '#10b981';
      roughness = 0.35;
      metalness = 0.5;
    }

    this.rig.primaryMeshes.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
      mat.map = tex;
      mat.color.setHex(primaryCol);
      mat.roughness = roughness;
      mat.metalness = metalness;
      mat.needsUpdate = true;
    });

    this.rig.secondaryMeshes.forEach((m) => {
      const mat = m.material as THREE.MeshStandardMaterial;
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
      mat.needsUpdate = true;
    });

    const visorMat = this.rig.visorMesh.material as THREE.MeshStandardMaterial;
    visorMat.color.setHex(visorCol);
    visorMat.emissive.setHex(visorCol);
    visorMat.emissiveIntensity = 1.6;
    visorMat.needsUpdate = true;

    (this.rig.backDecalMesh.material as THREE.MeshBasicMaterial).map =
      this.createBackCrestTexture(crestColStr);
    (this.rig.backDecalMesh.material as THREE.MeshBasicMaterial).needsUpdate = true;
  }

  /**
   * Anatomical bone construction:
   * Rigged with natural athletic human proportions, broad deltoids,
   * anatomical elbow hinge, patella kneecaps, and authentic shinobi equipment.
   * STRICT NOTE: isRight ? -1 : 1 ensures +X is Left and -X is Right,
   * matching Three.js standard mirror coordinates perfectly with ZERO crossing.
   */
  private buildAnatomicalCharacterMesh(): NinjaRig {
    const primaryMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.4,
      metalness: 0.2,
      map: this.suitTextures.shadow,
    });
    const secondaryMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.45,
      metalness: 0.25,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.3,
      metalness: 0.35,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.9,
      roughness: 0.15,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.95,
      roughness: 0.2,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 1.6,
      roughness: 0.1,
      metalness: 0.9,
    });
    const scarfMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.6,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });

    const primaryMeshes: THREE.Mesh[] = [];
    const secondaryMeshes: THREE.Mesh[] = [];
    const accentMeshes: THREE.Mesh[] = [];
    const metallicMeshes: THREE.Mesh[] = [];
    const scarfMeshes: THREE.Mesh[] = [];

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

    // Shinobi sash & belt buckle
    const beltBuckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.04),
      goldMat
    );
    beltBuckle.position.set(0, 0, 0.17);
    hips.add(beltBuckle);
    metallicMeshes.push(beltBuckle);

    // Hip shuriken pouch on waist
    const pouch = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.1, 0.05),
      accentMat
    );
    pouch.position.set(0.19, 0, 0); // on left hip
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

    // Armored pectoral ninja plates
    const leftPlate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.04), secondaryMat);
    leftPlate.position.set(0.065, 0.17, 0.14);
    leftPlate.rotation.y = 0.15;
    spineThorax.add(leftPlate);
    secondaryMeshes.push(leftPlate);

    const rightPlate = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.04), secondaryMat);
    rightPlate.position.set(-0.065, 0.17, 0.14);
    rightPlate.rotation.y = -0.15;
    spineThorax.add(rightPlate);
    secondaryMeshes.push(rightPlate);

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

    // HEAD
    const head = new THREE.Group();
    head.position.y = 0.14;
    neck.add(head);

    const headMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.165, 16, 14),
      primaryMat
    );
    headMesh.scale.set(0.9, 1.12, 1.05);
    headMesh.position.y = 0.08;
    headMesh.castShadow = true;
    head.add(headMesh);
    primaryMeshes.push(headMesh);

    // Lower shinobi half-face mask & sculpted jawline
    const faceMask = new THREE.Mesh(
      new THREE.ConeGeometry(0.12, 0.15, 8),
      secondaryMat
    );
    faceMask.rotation.x = Math.PI;
    faceMask.position.set(0, 0.01, 0.04);
    head.add(faceMask);
    secondaryMeshes.push(faceMask);

    // Forehead hitai-ate metal protector plate
    const foreheadPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.048, 0.02),
      metalMat
    );
    foreheadPlate.position.set(0, 0.16, 0.15);
    head.add(foreheadPlate);
    metallicMeshes.push(foreheadPlate);

    const crestPebble = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.022, 6),
      goldMat
    );
    crestPebble.rotation.x = Math.PI / 2;
    crestPebble.position.set(0, 0.16, 0.16);
    head.add(crestPebble);
    metallicMeshes.push(crestPebble);

    // GLOWING TACTICAL CYBER-OPTICS VISOR
    const visorGeom = new THREE.BoxGeometry(0.2, 0.038, 0.035);
    const visorMesh = new THREE.Mesh(visorGeom, visorMat);
    visorMesh.position.set(0, 0.11, 0.155);
    head.add(visorMesh);

    // NINJA INSTINCT / SENSORY RADAR AURA
    const spiderSenseAlertMesh = new THREE.Group();
    spiderSenseAlertMesh.position.y = 0.38;
    spiderSenseAlertMesh.visible = false;
    for (let r = 0; r < 3; r++) {
      const ringGeom = new THREE.TorusGeometry(0.24 + r * 0.12, 0.015, 6, 24);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.85 - r * 0.2,
      });
      const ring = new THREE.Mesh(ringGeom, ringMat);
      ring.rotation.x = Math.PI / 2;
      spiderSenseAlertMesh.add(ring);
    }
    head.add(spiderSenseAlertMesh);

    // --- ARMS RIGGING (With Deltoids, Olecranon Elbow Caps & Grapple Gauntlets) ---
    // sign: isRight -> -1 (-X is RIGHT side of body), isRight: false -> 1 (+X is LEFT side of body)
    const buildArm = (isRight: boolean) => {
      const sign = isRight ? -1 : 1;

      // Clavicle
      const clavicle = new THREE.Group();
      clavicle.position.set(sign * 0.14, 0.24, 0);
      spineThorax.add(clavicle);

      // Deltoid Shoulder Pad
      const shoulderMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.092, 10, 10),
        secondaryMat
      );
      shoulderMesh.position.set(sign * 0.14, 0, 0);
      shoulderMesh.scale.set(1.15, 0.95, 1.18);
      clavicle.add(shoulderMesh);
      secondaryMeshes.push(shoulderMesh);

      // Upper Arm
      const upperArm = new THREE.Group();
      upperArm.position.set(sign * 0.14, 0, 0);
      clavicle.add(upperArm);

      const bicepMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.065, 0.055, 0.26, 8),
        primaryMat
      );
      bicepMesh.position.y = -0.13;
      bicepMesh.castShadow = true;
      upperArm.add(bicepMesh);
      primaryMeshes.push(bicepMesh);

      // Olecranon Elbow Joint Cap (sharp athletic joint articulation at rear)
      const elbowCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.055, 8, 8),
        secondaryMat
      );
      elbowCap.scale.set(0.9, 0.9, 1.2);
      elbowCap.position.set(0, -0.26, -0.025);
      upperArm.add(elbowCap);
      secondaryMeshes.push(elbowCap);

      // Forearm (Hinges at elbow: y = -0.26)
      const forearm = new THREE.Group();
      forearm.position.set(0, -0.26, 0);
      upperArm.add(forearm);

      const armMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.046, 0.26, 8),
        secondaryMat
      );
      armMesh.position.y = -0.13;
      armMesh.castShadow = true;
      forearm.add(armMesh);
      secondaryMeshes.push(armMesh);

      // Forearm extensor bulge
      const forearmBulge = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 6, 6),
        primaryMat
      );
      forearmBulge.position.set(sign * 0.02, -0.08, -0.01);
      forearm.add(forearmBulge);
      primaryMeshes.push(forearmBulge);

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

      // Wrist & Hand
      const hand = new THREE.Group();
      hand.position.set(0, -0.26, 0);
      forearm.add(hand);

      const palmMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.07, 0.04),
        primaryMat
      );
      palmMesh.position.y = -0.035;
      hand.add(palmMesh);
      primaryMeshes.push(palmMesh);

      // Thumb
      const thumb = new THREE.Mesh(
        new THREE.CylinderGeometry(0.012, 0.01, 0.05, 6),
        secondaryMat
      );
      thumb.position.set(sign * 0.035, -0.04, 0.015);
      thumb.rotation.z = sign * 0.55;
      hand.add(thumb);
      secondaryMeshes.push(thumb);

      // Knuckles
      const curledKnuckles = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.03, 0.035),
        secondaryMat
      );
      curledKnuckles.position.set(0, -0.065, 0.015);
      hand.add(curledKnuckles);
      secondaryMeshes.push(curledKnuckles);

      // Grapple Cable Emitter Node on inside wrist
      const wristWebNode = new THREE.Object3D();
      wristWebNode.position.set(0, -0.05, 0.04);
      hand.add(wristWebNode);

      let katanaHandGroup: THREE.Group | undefined;
      let katanaPivotGroup: THREE.Group | undefined;
      let bladeBaseNode: THREE.Object3D | undefined;
      let bladeTipNode: THREE.Object3D | undefined;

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
        // In katanaHandGroup (rotation.x = -PI/2):
        // Local -Z transforms to Hand +Y (UPWARDS in fist / Ha-o-ue)
        // Local +Z transforms to Hand -Y (DOWNWARDS / Mune spine)
        const bladeMat = new THREE.MeshStandardMaterial({
          color: 0xf1f5f9,
          metalness: 0.98,
          roughness: 0.08,
          emissive: 0x38bdf8,
          emissiveIntensity: 0.35,
        });

        // Main blade steel core
        const bladeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.78, 0.036), bladeMat);
        bladeMesh.position.set(0, 0.44, 0);
        katanaPivotGroup.add(bladeMesh);
        metallicMeshes.push(bladeMesh);

        // Hamon / Razor edge bevel (offset to -Z so the sharp cutting face is keen and clearly on TOP)
        const edgeBevelMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          metalness: 0.99,
          roughness: 0.04,
          emissive: 0x7dd3fc,
          emissiveIntensity: 0.55,
        });
        const edgeBevelMesh = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.77, 0.014), edgeBevelMat);
        edgeBevelMesh.position.set(0, 0.44, -0.016); // Sharp cutting edge facing UPWARDS (-Z)
        katanaPivotGroup.add(edgeBevelMesh);
        metallicMeshes.push(edgeBevelMesh);

        // Spine ridge (Mune) along bottom (+Z)
        const spineRidgeMat = new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          metalness: 0.85,
          roughness: 0.35,
        });
        const spineRidgeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.76, 0.012), spineRidgeMat);
        spineRidgeMesh.position.set(0, 0.43, 0.016); // Spine ridge facing DOWNWARDS (+Z)
        katanaPivotGroup.add(spineRidgeMesh);
        metallicMeshes.push(spineRidgeMesh);

        // Kissaki (Tapered blade tip point angled toward edge)
        const tipMesh = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.06, 4), bladeMat);
        tipMesh.rotation.y = Math.PI / 4;
        tipMesh.position.set(0, 0.84, -0.006);
        katanaPivotGroup.add(tipMesh);
        metallicMeshes.push(tipMesh);

        bladeBaseNode = new THREE.Object3D();
        bladeBaseNode.position.set(0, 0.06, -0.016); // Trail emits from sharp cutting edge!
        katanaPivotGroup.add(bladeBaseNode);

        bladeTipNode = new THREE.Object3D();
        bladeTipNode.position.set(0, 0.86, -0.016); // Trail emits from sharp cutting tip!
        katanaPivotGroup.add(bladeTipNode);

        hand.add(katanaHandGroup);
        katanaHandGroup.visible = false;
      }

      return { clavicle, upperArm, forearm, hand, wristWebNode, katanaHandGroup, katanaPivotGroup, bladeBaseNode, bladeTipNode };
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

      // Upper Thigh
      const thighMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.068, 0.38, 8),
        primaryMat
      );
      thighMesh.position.y = -0.19;
      thighMesh.castShadow = true;
      thigh.add(thighMesh);
      primaryMeshes.push(thighMesh);

      // Sculpted Patella Knee Cap (Faces FORWARD on +Z with tendon crest)
      const kneeCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.062, 8, 8),
        secondaryMat
      );
      kneeCap.scale.set(0.95, 1.2, 0.95);
      kneeCap.position.set(0, -0.38, 0.035);
      thigh.add(kneeCap);
      secondaryMeshes.push(kneeCap);

      // Shin (Hinges backward at knee: y = -0.38)
      const shin = new THREE.Group();
      shin.position.set(0, -0.38, 0);
      thigh.add(shin);

      const shinMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.052, 0.38, 8),
        secondaryMat
      );
      shinMesh.position.y = -0.19;
      shinMesh.castShadow = true;
      shin.add(shinMesh);
      secondaryMeshes.push(shinMesh);

      // Calf muscle bulge at rear
      const calfBulge = new THREE.Mesh(
        new THREE.SphereGeometry(0.066, 8, 8),
        secondaryMat
      );
      calfBulge.scale.set(1.0, 1.35, 1.1);
      calfBulge.position.set(0, -0.15, -0.035);
      shin.add(calfBulge);
      secondaryMeshes.push(calfBulge);

      // Kyahan Strapping Wraps on Shin
      for (const y of [-0.1, -0.2, -0.3]) {
        const wrap = new THREE.Mesh(
          new THREE.TorusGeometry(0.062, 0.008, 4, 10),
          accentMat
        );
        wrap.rotation.x = Math.PI / 2;
        wrap.position.y = y;
        shin.add(wrap);
        accentMeshes.push(wrap);
      }

      // Foot (Traditional split-toe ninja Tabi boot)
      const foot = new THREE.Group();
      foot.position.set(0, -0.38, 0.02);
      shin.add(foot);

      // Foot Instep
      const footInstep = new THREE.Mesh(
        new THREE.BoxGeometry(0.085, 0.062, 0.14),
        secondaryMat
      );
      footInstep.position.set(0, -0.031, 0.02);
      foot.add(footInstep);
      secondaryMeshes.push(footInstep);

      // Heel Cup
      const heelCup = new THREE.Mesh(
        new THREE.SphereGeometry(0.044, 8, 8),
        secondaryMat
      );
      heelCup.position.set(0, -0.025, -0.06);
      foot.add(heelCup);
      secondaryMeshes.push(heelCup);

      // Split-Toe Ninja Tabi Box
      const toeBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.088, 0.035, 0.07),
        secondaryMat
      );
      toeBox.position.set(0, -0.046, 0.10);
      foot.add(toeBox);
      secondaryMeshes.push(toeBox);

      // Outsole Plate
      const soleMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.092, 0.016, 0.22),
        metalMat
      );
      soleMesh.position.set(0, -0.065, 0.02);
      foot.add(soleMesh);
      metallicMeshes.push(soleMesh);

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
      scarfRoot,
      scarfMid,
      scarfTip,
      scabbardGroup,
      scabbardHilt,
      katanaHandGroup: rightArmData.katanaHandGroup!,
      katanaPivotGroup: rightArmData.katanaPivotGroup!,
      bladeTipNode: rightArmData.bladeTipNode!,
      bladeBaseNode: rightArmData.bladeBaseNode!,
      bladeTrailMesh,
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
      rightWristWebNode: rightArmData.wristWebNode,
      leftWristWebNode: leftArmData.wristWebNode,
      spiderSenseAlertMesh,
      visorMesh,
      primaryMeshes,
      secondaryMeshes,
      accentMeshes,
      metallicMeshes,
      scarfMeshes,
      backDecalMesh,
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

  public triggerWebPellet() {
    this.triggerShurikenPose(0);
  }

  public triggerWebCocoonBlast() {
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
    this.setSpiderSense(true);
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

  public setSpiderSense(active: boolean) {
    this.rig.spiderSenseAlertMesh.visible = active;
  }

  /**
   * Main animation update:
   * Natural limb kinematics without limb crossing, speed-synchronized strides,
   * wind scarf simulation, parkour banking, and combat stances.
   */
  public update(
    dt: number,
    state: 'GROUND' | 'AIR' | 'SWINGING' | 'WALL_RUN' | 'WALL_STICK' | 'ZIP_TO_WALL' | 'WEB_STRIKE' | 'VAULTING',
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
    accelForwardLean = 0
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

    if (r.spiderSenseAlertMesh.visible) {
      r.spiderSenseAlertMesh.rotation.z = Math.sin(this.animTime * 30) * 0.15;
    }

    // Dynamic wind scarf physics simulation (reacts to air velocity & acrobatic maneuvers)
    const scarfWindSpeed = Math.max(3, speed * 0.15);
    const scarfFlutter1 = Math.sin(this.animTime * (16 + scarfWindSpeed)) * (0.15 + speed * 0.01);
    const scarfFlutter2 = Math.cos(this.animTime * (18 + scarfWindSpeed)) * (0.2 + speed * 0.015);
    const scarfBackPull = isDiving ? 0.95 : isSwinging ? 0.75 : isSprinting ? 0.6 : 0.2;

    r.scarfRoot.rotation.x = damp(r.scarfRoot.rotation.x, -scarfBackPull);
    r.scarfMid.rotation.x = damp(r.scarfMid.rotation.x, -scarfBackPull * 0.7 + scarfFlutter1);
    r.scarfMid.rotation.z = damp(r.scarfMid.rotation.z, scarfFlutter1 * 0.5);
    r.scarfTip.rotation.x = damp(r.scarfTip.rotation.x, -scarfBackPull * 0.5 + scarfFlutter2);
    r.scarfTip.rotation.z = damp(r.scarfTip.rotation.z, scarfFlutter2 * 0.6);

    // Apply dynamic parkour torso banking into turns (strictly zeroed when grounded & idle)
    const effectiveBankAngle = (state === 'GROUND' && speed < 0.2) ? 0 : bankAngle;
    r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, effectiveBankAngle, (state === 'GROUND' && speed < 0.2) ? 25 : 14);

    // --- PARKOUR LANDING ROLL POSE ---
    if (isLandingRolling) {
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

    // --- MARVEL'S SPIDER-MAN ATHLETIC SKID-TURN POSE ---
    if (isSkidTurning) {
      const sign = skidTurnSign;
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

      // Low hand grazing pavement for stabilization (Spider-Man iconic touch)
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

    // --- SUPERHERO 3-POINT NINJA LANDING POSE ---
    if (superheroLandingTimer > 0) {
      r.hips.position.y = damp(r.hips.position.y, 0.48, 30);
      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.65, 30);
      r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.3, 30);
      r.head.rotation.x = damp(r.head.rotation.x, -0.65, 30);

      // Left leg tucked under body
      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.35, 30);
      r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.25, 30);
      r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.45, 30);

      // Right leg swept backward
      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.45, 30);
      r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.4, 30);
      r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.65, 30);

      // Right fist planted on rooftop stone
      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.9, 30);
      r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.2, 30);
      r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.4, 30);

      // Left arm swept backward for balance
      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.8, 30);
      r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.4, 30);
      r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.5, 30);
      return;
    }

    // --- ACROBATIC DODGE / EVASION FLIP & PERFECT DODGE ---
    if (this.dodgeTimer > 0) {
      const p = 1.0 - this.dodgeTimer / this.dodgeDuration;
      const flipPhase = p * Math.PI * 2;

      if (this.isPerfectDodging) {
        // Spider-Man Signature Perfect Dodge: Back-handspring firing twin web bursts into enemy's face
        r.hips.position.y = damp(r.hips.position.y, 1.48 + Math.sin(p * Math.PI) * 0.45, 45);
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, -Math.sin(flipPhase) * 1.5, 45);
        r.head.rotation.x = damp(r.head.rotation.x, 0.55, 45);

        // Twin arms extended forward firing web shooters
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.65, 55);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.15, 55);
        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.65, 55);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.15, 55);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, 0.05, 55);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, 0.05, 55);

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

    // --- SWINGING STATE (GRAPPLE HOOK CABLE SWING) ---
    if (state === 'SWINGING') {
      const isRightArm = activeAnchorSide === 'right';
      const anchorSign = isRightArm ? -1 : 1; // Right side is -X, left side is +X

      const swingArmUpper = isRightArm ? r.rightUpperArm : r.leftUpperArm;
      const swingArmFore = isRightArm ? r.rightForearm : r.leftForearm;
      const freeArmUpper = isRightArm ? r.leftUpperArm : r.rightUpperArm;
      const freeArmFore = isRightArm ? r.leftForearm : r.rightForearm;

      // Cable gripping arm raised high
      swingArmUpper.rotation.x = damp(swingArmUpper.rotation.x, -2.55, 20);
      swingArmUpper.rotation.z = damp(swingArmUpper.rotation.z, anchorSign * 0.35, 20);
      swingArmFore.rotation.x = damp(swingArmFore.rotation.x, -0.35, 20);

      // Trailing arm trailing back
      freeArmUpper.rotation.x = damp(freeArmUpper.rotation.x, 0.75, 18);
      freeArmUpper.rotation.z = damp(freeArmUpper.rotation.z, -anchorSign * 0.65, 18);
      freeArmFore.rotation.x = damp(freeArmFore.rotation.x, -0.75, 18);

      // Tucked shinobi legs trailing in swing arc
      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.45, 18);
      r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.15, 18);
      r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.85, 18);

      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -0.25, 18);
      r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.15, 18);
      r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.25, 18);

      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.25, 18);
      r.head.rotation.x = damp(r.head.rotation.x, -0.35, 18);
      r.hips.position.y = damp(r.hips.position.y, 0.95, 18);
    } else if (state === 'WALL_RUN') {
      // Wall-run stride
      this.wallStridePhase = (this.wallStridePhase + dt * 18.0) % (Math.PI * 2);
      const legStep = Math.sin(this.wallStridePhase);

      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.42, 20);
      r.head.rotation.x = damp(r.head.rotation.x, -0.35, 20);

      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, legStep * 1.1, 25);
      r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.05, 25);
      r.rightShin.rotation.x = damp(r.rightShin.rotation.x, Math.max(0.2, legStep * 1.2), 25);

      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -legStep * 1.1, 25);
      r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.05, 25);
      r.leftShin.rotation.x = damp(r.leftShin.rotation.x, Math.max(0.2, -legStep * 1.2), 25);

      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -legStep * 0.9, 25);
      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, legStep * 0.9, 25);
    } else if (state === 'WALL_STICK') {
      // 4-point wall perch
      r.hips.position.y = damp(r.hips.position.y, 0.75, 25);
      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.35, 25);
      r.head.rotation.x = damp(r.head.rotation.x, -0.45, 25);

      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.8, 25);
      r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.65, 25);
      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.8, 25);
      r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.65, 25);

      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.35, 25);
      r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.55, 25);
      r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.45, 25);

      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.35, 25);
      r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.55, 25);
      r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.45, 25);
    } else if (state === 'ZIP_TO_WALL' || state === 'WEB_STRIKE') {
      // Grapple Point-Zip / Harpoon Strike
      r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.58, 30);
      r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.15, 30);
      r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.1, 30);

      r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -1.58, 30);
      r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.15, 30);
      r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.1, 30);

      r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.45, 30);
      r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.45, 30);
      r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.35, 30);
    } else if (state === 'AIR') {
      if (isDiving) {
        // High-altitude Swan-dive
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.45, 22);
        r.head.rotation.x = damp(r.head.rotation.x, -0.65, 22);

        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, 0.85, 22);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.45, 22);
        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.85, 22);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.45, 22);

        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.25, 22);
        r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.1, 22);
        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.25, 22);
        r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.1, 22);
      } else if (isAirTricking) {
        // Acrobatic Ninja Air-Trick corkscrew
        r.spineThorax.rotation.y = (this.animTime * 14) % (Math.PI * 2);
        r.rightUpperArm.rotation.z = -1.2;
        r.leftUpperArm.rotation.z = 1.2;
        r.rightThigh.rotation.x = -0.8;
        r.leftThigh.rotation.x = 0.8;
      } else {
        // Free fall / air leap
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.15, 14);
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.8, 14);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.2, 14);
        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -0.8, 14);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.2, 14);
        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.4, 14);
        r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.1, 14);
        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.3, 14);
        r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.1, 14);
      }
    } else {
      // GROUND STATE
      // Crouch is strictly restricted to out-of-combat stealth/exploration only
      if (isCrouching && !isInCombat && this.comboTimer <= 0 && this.airJuggleTimer <= 0 && this.finisherTimer <= 0) {
        // Deep athletic 3-point ninja perch crouch (wide, stable base, ZERO crossing)
        r.hips.position.y = damp(r.hips.position.y, 0.42, 25);
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.72, 25);
        r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.28, 25);
        r.head.rotation.x = damp(r.head.rotation.x, -0.65, 25);

        // Right hand down touching ground
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.85, 25);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.25, 25);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.22, 25);

        // Left arm raised back for balance
        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.75, 25);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.35, 25);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.65, 25);

        // Squat legs spaced naturally apart
        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -1.45, 25);
        r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.38, 25);
        r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 1.55, 25);
        r.rightFoot.rotation.x = damp(r.rightFoot.rotation.x, 0.35, 25);

        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, -1.45, 25);
        r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.38, 25);
        r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 1.55, 25);
        r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.35, 25);
      } else if (speed > 0.4) {
        // ATHLETIC SPEED-SYNCHRONIZED STRIDE (Zero wobble, strict contralateral arm-leg sync)
        const speedNorm = THREE.MathUtils.clamp((speed - 0.4) / 24.0, 0, 1);
        const sprintBlend = isSprinting ? Math.max(0.58, speedNorm) : speedNorm * 0.68;
        const strideFreq = Math.max(6.2, Math.min(20.5, speed * 0.66 + 4.8));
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

        // 1. STABILIZED PELVIS (Minimal natural hip drop, zero pendulum rocking)
        const pelvicYaw = -strideCos * (0.045 + sprintBlend * 0.045);
        const pelvicRoll = strideCos * (0.012 + sprintBlend * 0.010);
        r.hips.rotation.x = damp(r.hips.rotation.x, 0.04 + sprintBlend * 0.05, 18);
        r.hips.rotation.y = damp(r.hips.rotation.y, pelvicYaw, 20);
        r.hips.rotation.z = damp(r.hips.rotation.z, pelvicRoll, 24);

        // 2. COUNTER-BALANCED SPINE & LEVEL GAZE (Keeps head & shoulders composed)
        const thoraxCounterYaw = -pelvicYaw * 1.45;
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.08 + sprintBlend * 0.16 + accelForwardLean, 16);
        r.spineLumbar.rotation.y = damp(r.spineLumbar.rotation.y, 0, 20);
        r.spineLumbar.rotation.z = damp(r.spineLumbar.rotation.z, -pelvicRoll * 0.85, 24);

        r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.04 + sprintBlend * 0.06, 18);
        r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, thoraxCounterYaw, 20);
        r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, effectiveBankAngle, 18);

        r.head.rotation.x = damp(r.head.rotation.x, -(0.10 + sprintBlend * 0.17), 18);
        r.head.rotation.y = damp(r.head.rotation.y, -thoraxCounterYaw * 0.75, 20);
        r.head.rotation.z = damp(r.head.rotation.z, -effectiveBankAngle * 0.5, 20);

        // 3. CONTRALATERAL ARM DRIVE (Synced to Math.cos(stridePhase), exact 180 deg opposite to thighs!)
        const armSwingAmp = 0.38 + sprintBlend * 0.58;
        const armSwing = strideCos * armSwingAmp; // + when right leg is forward (-cos), driving right arm back!
        const clavicleLead = strideCos * (0.08 + sprintBlend * 0.10);

        r.rightClavicle.rotation.x = damp(r.rightClavicle.rotation.x, 0, 18);
        r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, -clavicleLead, 18);
        r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, 0, 18);

        r.leftClavicle.rotation.x = damp(r.leftClavicle.rotation.x, 0, 18);
        r.leftClavicle.rotation.y = damp(r.leftClavicle.rotation.y, clavicleLead, 18);
        r.leftClavicle.rotation.z = damp(r.leftClavicle.rotation.z, 0, 18);

        if (isInCombat && !isSprinting) {
          // Combat-ready run: katana carried diagonally clear of torso while sprinting/moving smoothly
          r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, 0.24 + armSwing * 0.28, 18);
          r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, 0.12, 18);
          r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.24, 18);
          r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.72, 18);
          r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.06, 18);
          r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.22, 18);
          r.rightHand.rotation.y = damp(r.rightHand.rotation.y, -0.05, 18);
          r.rightHand.rotation.z = damp(r.rightHand.rotation.z, 0, 18);
        } else {
          // Athletic sprint/jog arm pump with crisp elbow flexion on forward drive
          const baseElbowFlex = -0.52 - sprintBlend * 0.48;
          const rFwd = Math.max(0, -armSwing);
          r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, armSwing, 20);
          r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, 0, 18);
          r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.14 - rFwd * 0.06, 20);
          r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, baseElbowFlex - rFwd * 0.42, 20);
          r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0, 18);
          r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.16, 18);
          r.rightHand.rotation.y = damp(r.rightHand.rotation.y, 0, 18);
          r.rightHand.rotation.z = damp(r.rightHand.rotation.z, 0, 18);
        }
        r.katanaPivotGroup.rotation.y = damp(r.katanaPivotGroup.rotation.y, 0, 18);

        const lFwd = Math.max(0, armSwing);
        const baseLeftFlex = -0.52 - sprintBlend * 0.48;
        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, -armSwing, 20);
        r.leftUpperArm.rotation.y = damp(r.leftUpperArm.rotation.y, 0, 18);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.14 + lFwd * 0.06, 20);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, baseLeftFlex - lFwd * 0.42, 20);
        r.leftForearm.rotation.y = damp(r.leftForearm.rotation.y, 0, 18);
        r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0, 18);
        r.leftHand.rotation.y = damp(r.leftHand.rotation.y, 0, 18);
        r.leftHand.rotation.z = damp(r.leftHand.rotation.z, 0, 18);

        // 4. ATHLETIC LEG STRIDE (Clean sagittal tracking, high knee drive, ankle push-off)
        const swingAmp = 0.46 + sprintBlend * 0.64;
        const calcLeg = (phase: number) => {
          const cosP = Math.cos(phase);
          const sinP = Math.sin(phase);
          const thighX = -cosP * swingAmp;

          // Knee bends dynamically during swing-through (sinP < 0) and absorbs lightly on heel strike
          const kneeSwing = sinP < 0
            ? 0.16 + (0.65 + sprintBlend * 0.85) * Math.pow(-sinP, 1.2)
            : 0.16 + (0.14 + sprintBlend * 0.16) * Math.pow(sinP, 0.85);

          const footX = cosP > 0
            ? -cosP * (0.18 + sprintBlend * 0.16)
            : -cosP * (0.28 + sprintBlend * 0.28);

          return { thighX, shinX: kneeSwing, footX };
        };

        const legR = calcLeg(pRight);
        const legL = calcLeg(pLeft);

        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, legR.thighX, 22);
        r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.04, 22);
        r.rightShin.rotation.x = damp(r.rightShin.rotation.x, legR.shinX, 22);
        r.rightFoot.rotation.x = damp(r.rightFoot.rotation.x, legR.footX, 22);

        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, legL.thighX, 22);
        r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.04, 22);
        r.leftShin.rotation.x = damp(r.leftShin.rotation.x, legL.shinX, 22);
        r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, legL.footX, 22);

        // 5. VERTICAL CENTER OF GRAVITY SPRING (Subtle, grounded, zero hopping)
        const bouncePhase = this.stridePhase * 2;
        const hipBounce = -Math.cos(bouncePhase) * (0.018 + sprintBlend * 0.032);
        r.hips.position.y = damp(r.hips.position.y, 0.95 - sprintBlend * 0.03 + hipBounce, 24);
      } else if (isInCombat) {
        // FLUID GEDAN-NO-KAMAE COMBAT READY STANCE WITH ORGANIC BREATHING WEIGHT SHIFT
        this.prevFootstepSide = null;
        const combatBreath = Math.sin(this.animTime * 2.6) * 0.014;
        const weightSway = Math.sin(this.animTime * 1.7) * 0.018;
        const recoverDamp = this.combatRecoverTimer > 0 ? 18 : 22;

        r.hips.position.y = damp(r.hips.position.y, 0.93 + combatBreath, recoverDamp);
        r.hips.rotation.x = damp(r.hips.rotation.x, 0.02, recoverDamp);
        r.hips.rotation.y = damp(r.hips.rotation.y, 0.14 + weightSway, recoverDamp);
        r.hips.rotation.z = damp(r.hips.rotation.z, 0, recoverDamp);

        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.10 + combatBreath, recoverDamp);
        r.spineLumbar.rotation.y = damp(r.spineLumbar.rotation.y, 0, recoverDamp);
        r.spineLumbar.rotation.z = damp(r.spineLumbar.rotation.z, 0, recoverDamp);

        r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.06, recoverDamp);
        r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, 0.16 - weightSway * 0.6, recoverDamp);
        r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, 0, recoverDamp);

        r.head.rotation.x = damp(r.head.rotation.x, -0.06, recoverDamp);
        r.head.rotation.y = damp(r.head.rotation.y, -0.22, recoverDamp);
        r.head.rotation.z = damp(r.head.rotation.z, 0, recoverDamp);

        r.rightClavicle.rotation.x = damp(r.rightClavicle.rotation.x, 0, recoverDamp);
        r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, 0.08, recoverDamp);
        r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, -0.04, recoverDamp);
        r.leftClavicle.rotation.x = damp(r.leftClavicle.rotation.x, 0, recoverDamp);
        r.leftClavicle.rotation.y = damp(r.leftClavicle.rotation.y, -0.08, recoverDamp);
        r.leftClavicle.rotation.z = damp(r.leftClavicle.rotation.z, 0.04, recoverDamp);

        // Relaxed athletic Gedan guard with living breath float
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.34 + combatBreath * 1.4, recoverDamp);
        r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, 0.06, recoverDamp);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.18, recoverDamp);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.24, recoverDamp);
        r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.05, recoverDamp);

        r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.36, recoverDamp);
        r.rightHand.rotation.y = damp(r.rightHand.rotation.y, -0.05, recoverDamp);
        r.rightHand.rotation.z = damp(r.rightHand.rotation.z, 0, recoverDamp);
        r.katanaPivotGroup.rotation.y = damp(r.katanaPivotGroup.rotation.y, 0, recoverDamp);

        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.12 - combatBreath, recoverDamp);
        r.leftUpperArm.rotation.y = damp(r.leftUpperArm.rotation.y, 0, recoverDamp);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.22, recoverDamp);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.68, recoverDamp);
        r.leftForearm.rotation.y = damp(r.leftForearm.rotation.y, 0, recoverDamp);
        r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0.10, recoverDamp);
        r.leftHand.rotation.y = damp(r.leftHand.rotation.y, 0, recoverDamp);
        r.leftHand.rotation.z = damp(r.leftHand.rotation.z, 0, recoverDamp);

        // Grounded staggered fencing footwork
        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.18, recoverDamp);
        r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.06, recoverDamp);
        r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.26, recoverDamp);
        r.rightFoot.rotation.x = damp(r.rightFoot.rotation.x, 0.0, recoverDamp);

        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.16, recoverDamp);
        r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.06, recoverDamp);
        r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.22, recoverDamp);
        r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.08, recoverDamp);
      } else {
        // --- NATURAL IDLE STANCE (STRICTLY VERTICAL, ZERO SIDEWAYS TILT) ---
        // Smooth organic release from combat guard into relaxed standing posture
        this.prevFootstepSide = null;
        const breath = Math.sin(this.animTime * 2.5) * 0.03;
        r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.10 + breath, 12);
        r.spineLumbar.rotation.y = damp(r.spineLumbar.rotation.y, 0, 14);
        r.spineLumbar.rotation.z = damp(r.spineLumbar.rotation.z, 0, 14); // Zero lumbar tilt!

        r.spineThorax.rotation.x = damp(r.spineThorax.rotation.x, 0.06, 12);
        r.spineThorax.rotation.y = damp(r.spineThorax.rotation.y, 0, 14);
        r.spineThorax.rotation.z = damp(r.spineThorax.rotation.z, 0, 14); // Zero thorax tilt!

        r.hips.rotation.x = damp(r.hips.rotation.x, 0, 14);
        r.hips.rotation.y = damp(r.hips.rotation.y, 0, 14);
        r.hips.rotation.z = damp(r.hips.rotation.z, 0, 14); // Zero pelvic roll!

        r.head.rotation.x = damp(r.head.rotation.x, -breath, 12);
        r.head.rotation.y = damp(r.head.rotation.y, 0, 14);
        r.head.rotation.z = damp(r.head.rotation.z, 0, 14);

        // Arms hanging naturally with slight outward clearance from torso
        r.rightClavicle.rotation.x = damp(r.rightClavicle.rotation.x, 0, 14);
        r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, 0, 14);
        r.rightClavicle.rotation.z = damp(r.rightClavicle.rotation.z, 0, 14);
        r.leftClavicle.rotation.x = damp(r.leftClavicle.rotation.x, 0, 14);
        r.leftClavicle.rotation.y = damp(r.leftClavicle.rotation.y, 0, 14);
        r.leftClavicle.rotation.z = damp(r.leftClavicle.rotation.z, 0, 14);

        // In natural standing posture: relaxed athletic stance
        r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -0.10, 14);
        r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, 0.04, 14);
        r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, -0.14, 14);
        r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, -0.18, 14);
        r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.02, 14);
        r.rightHand.rotation.x = damp(r.rightHand.rotation.x, -0.16, 14);
        r.rightHand.rotation.y = damp(r.rightHand.rotation.y, 0, 14);
        r.rightHand.rotation.z = damp(r.rightHand.rotation.z, 0, 14);
        r.katanaPivotGroup.rotation.y = damp(r.katanaPivotGroup.rotation.y, 0, 14);

        r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.06, 14);
        r.leftUpperArm.rotation.y = damp(r.leftUpperArm.rotation.y, 0, 14);
        r.leftUpperArm.rotation.z = damp(r.leftUpperArm.rotation.z, 0.14, 14);
        r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -0.14, 14);
        r.leftForearm.rotation.y = damp(r.leftForearm.rotation.y, 0, 14);
        r.leftHand.rotation.x = damp(r.leftHand.rotation.x, 0, 14);
        r.leftHand.rotation.y = damp(r.leftHand.rotation.y, 0, 14);
        r.leftHand.rotation.z = damp(r.leftHand.rotation.z, 0, 14);

        // Legs symmetrically straight and grounded, shoulder-width apart
        r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, 0.04, 14);
        r.rightThigh.rotation.z = damp(r.rightThigh.rotation.z, -0.05, 14);
        r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.08, 14);
        r.rightFoot.rotation.x = damp(r.rightFoot.rotation.x, 0.0, 14);

        r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.04, 14);
        r.leftThigh.rotation.z = damp(r.leftThigh.rotation.z, 0.05, 14);
        r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.08, 14);
        r.leftFoot.rotation.x = damp(r.leftFoot.rotation.x, 0.0, 14);

        // Calibrated baseline: boot sole sits flush on rooftop surface
        r.hips.position.y = damp(r.hips.position.y, 0.96 + Math.max(0, breath * 0.03), 14);
      }
    }

    // --- ANATOMICAL MARTIAL ARTS RIGGING: 15 STRIKES + 2 FINISHERS ---

    // --- MARVEL'S SPIDER-MAN AIR JUGGLE COMBAT POSES (BIOMECHANICAL ARTICULATION) ---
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
        // [AIR STRIKE 2]: Upward Rising Diagonal Slash & Web Yank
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
            // ФАЗА 2: УДАР — МАКСИМАЛЬНЫЙ ВЫНОС РУКИ ВПЕРЕД С ВЫПРЯМЛЕНИЕМ ПЛЕЧА И ЛОКТЯ НА 180°
            const p = (t - 0.36) / 0.32;
            const torsoAngle = -0.78 + p * 1.95;
            r.hips.position.y = damp(r.hips.position.y, 0.95, 50); // Без приседаний!
            r.hips.rotation.y = torsoAngle * 0.55;
            r.spineLumbar.rotation.x = damp(r.spineLumbar.rotation.x, 0.16, 50);
            r.spineThorax.rotation.y = torsoAngle;
            r.head.rotation.y = -torsoAngle * 0.30;

            // Выдвижение ключицы и плеча вперед для предельной длины поражения (+15см клинкового охвата)
            r.rightClavicle.rotation.y = damp(r.rightClavicle.rotation.y, -0.55, 75);
            r.leftClavicle.rotation.y = damp(r.leftClavicle.rotation.y, 0.42, 60);

            // Полное выпрямление руки в плечевом и локтевом суставах на 180° (0.00 рад)
            r.rightUpperArm.rotation.x = -1.57; // Параллельно земле вперед
            r.rightUpperArm.rotation.y = -0.25 + p * 1.65; // Мощный горизонтальный рез
            r.rightUpperArm.rotation.z = 0.00;
            r.rightForearm.rotation.x = 0.00; // АБСОЛЮТНО ПРЯМОЙ ЛОКОТЬ (180°)! НИКАКОГО СГИБА!
            r.rightForearm.rotation.y = 0.00;
            r.rightHand.rotation.x = 0.00;
            r.rightHand.rotation.y = 0.15;
            r.rightHand.rotation.z = 0.00;

            r.leftUpperArm.rotation.x = damp(r.leftUpperArm.rotation.x, 0.65, 45);
            r.leftForearm.rotation.x = damp(r.leftForearm.rotation.x, -1.15, 45);

            r.rightThigh.rotation.x = damp(r.rightThigh.rotation.x, -0.32, 45);
            r.rightShin.rotation.x = damp(r.rightShin.rotation.x, 0.38, 45);
            r.leftThigh.rotation.x = damp(r.leftThigh.rotation.x, 0.25, 45);
            r.leftShin.rotation.x = damp(r.leftShin.rotation.x, 0.18, 45);
          } else if (t < 0.68) {
            // ФАЗА 2: УДАР — ПЛАВНО-ВЗРЫВНОЙ ВЫНОС РУКИ ВПЕРЕД НА 180° С ПЕРЕНОСОМ ВЕСА В НОГАХ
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

            // Полное выпрямление руки в плечевом и локтевом суставах на 180° (0.00 рад) без жёсткого щелчка
            r.rightUpperArm.rotation.x = damp(r.rightUpperArm.rotation.x, -1.57, 70);
            r.rightUpperArm.rotation.y = damp(r.rightUpperArm.rotation.y, -0.25 + p * 1.65, 70);
            r.rightUpperArm.rotation.z = damp(r.rightUpperArm.rotation.z, 0.00, 70);
            r.rightForearm.rotation.x = damp(r.rightForearm.rotation.x, 0.00, 80); // 180° прямой локоть
            r.rightForearm.rotation.y = damp(r.rightForearm.rotation.y, 0.00, 70);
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

    // --- KATANA BLADE VISIBILITY & NEON RIBBON TRAIL UPDATE ---
    const isSwingingBlade =
      (this.comboTimer > 0 && (this.comboSeries === 0 || (this.comboSeries === 2 && this.comboStep === 4))) ||
      this.katanaTimer > 0 ||
      this.finisherTimer > 0 ||
      isParrying;
    const isDoingUnarmed = this.comboTimer > 0 && this.comboSeries === 1;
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

    const trailMat = r.bladeTrailMesh.material as THREE.MeshBasicMaterial;
    if (isSwingingBlade) {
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

  public getRightWristPosition(outVec: THREE.Vector3) {
    this.rig.rightWristWebNode.getWorldPosition(outVec);
  }

  public getLeftWristPosition(outVec: THREE.Vector3) {
    this.rig.leftWristWebNode.getWorldPosition(outVec);
  }
}

// Backward-compatible alias for seamless drop-in
export { NinjaCharacter as SpidermanCharacter };
