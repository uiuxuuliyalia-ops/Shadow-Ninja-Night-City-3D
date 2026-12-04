import * as THREE from 'three';
import type { BuildingData, CityBlockMapData, RoadSpec, SteamVent, TrafficVehicle } from './CityGenerator';
import type { PlayableWorld, WorldCollisionResult } from './WorldTypes';

export interface Ch0InteractableState {
  id: string;
  kind: 'propane' | 'jammer' | 'crate' | 'medkit' | 'hvac' | 'beacon' | 'gargoyle';
  position: THREE.Vector3;
  radius: number;
  destroyed: boolean;
  consumed: boolean;
  hp: number;
  maxHp: number;
  mesh: THREE.Group;
  cooldown: number;
}

export interface KagemaruProjectile {
  mesh: THREE.Group;
  position: THREE.Vector3;
  velocity: THREE.Vector3;
  kind: 'dart' | 'wave';
  parried: boolean;
  active: boolean;
  life: number;
}

export interface Ch0FrameEvents {
  thunderTriggered: boolean;
  lightningFlash: number;
  explodedCount: number;
  jammerDestroyedCount: number;
  lootedCrateCount: number;
  healedFromCabinet: boolean;
  hvacLaunched: boolean;
  kagemaruDamageDealtToPlayer: number;
  kagemaruParriedReturn: boolean;
  kagemaruDefeatedNow: boolean;
}

const HELIPAD_Y = 170;

export class Chapter0SpireScene implements PlayableWorld {
  public cityGroup: THREE.Group;
  public buildings: BuildingData[] = [];
  public obstacles: THREE.Box3[] = [];
  public vehicles: TrafficVehicle[] = [];
  public steams: SteamVent[] = [];
  public fans: THREE.Mesh[] = [];
  public beacons: THREE.Mesh[] = [];
  public roadLinesX: RoadSpec[] = [];
  public roadLinesZ: RoadSpec[] = [];
  public cityBlocks: CityBlockMapData[] = [];
  public citySize = 260;

  // Atmospheric & cinematic handles
  public neonHaloRing!: THREE.Mesh;
  public vortexGroup!: THREE.Group;
  public chopperGroup!: THREE.Group;
  public chopperMainRotor!: THREE.Group;
  public chopperTailRotor!: THREE.Mesh;
  public chopperBeam!: THREE.Mesh;
  public hvacBlades!: THREE.Group;
  public floatingTaxi!: THREE.Group;
  public floatingSuv!: THREE.Group;
  public chronoCompassGroup!: THREE.Group;
  public roosterTalismanGroup!: THREE.Group;
  public gargoylePos = new THREE.Vector3(-21.5, HELIPAD_Y + 1.5, 5.5);
  public beaconPos = new THREE.Vector3(0, HELIPAD_Y + 0.5, -14.5);

  // Lightning state
  private lightningTimer = 4.2;
  public lightningFlash = 0;

  // Sparks & explosion rings
  private explosionRings: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number; active: boolean }[] = [];
  private wallSparkPool: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; active: boolean }[] = [];

  // Interactive 32-object registry
  public interactables: Ch0InteractableState[] = [];
  public jammersAlive = 2;

  // Iron-Shogun Kagemaru Boss state
  public kagemaruGroup!: THREE.Group;
  private kagemaruLeftArm!: THREE.Group;
  private kagemaruRightArm!: THREE.Group;
  private kagemaruKatana!: THREE.Group;
  private kagemaruShieldDome!: THREE.Mesh;
  private kagemaruVisorMat!: THREE.MeshStandardMaterial;
  public kagemaruPos = new THREE.Vector3(0, HELIPAD_Y, -13.5);
  public kagemaruYaw = 0;
  public kagemaruHp = 520;
  public kagemaruMaxHp = 520;
  public kagemaruShield = 180;
  public kagemaruMaxShield = 180;
  public kagemaruStaggerTimer = 0;
  public kagemaruAttackTimer = 1.8;
  public kagemaruTelegraphTimer = 0;
  public kagemaruSwingAnim = 0;
  public kagemaruDashVel = new THREE.Vector3();
  public kagemaruDefeated = false;
  public kagemaruVisible = true;

  // Projectiles (Bullet Time parryable barrage + duel darts/waves)
  public projectiles: KagemaruProjectile[] = [];

  // Coins atop spire corners
  private coins: { basePos: THREE.Vector3; collected: boolean; phase: number }[] = [];
  private coinMesh!: THREE.InstancedMesh;
  private coinDummy = new THREE.Object3D();

  // Procedural CanvasTextures
  private texturesToDispose: THREE.Texture[] = [];
  private maxAnisotropy: number;

  constructor(maxAnisotropy = 4) {
    this.maxAnisotropy = Math.min(8, Math.max(1, maxAnisotropy));
    this.cityGroup = new THREE.Group();

    this.buildSpireTowerAndSkyline();
    this.buildChronoVortexAndChopper();
    this.buildAll32StoryObjects();
    this.buildIronShogunKagemaru();
    this.buildEffectsPools();
    this.buildSpireCoins();
    this.buildMinimapStubBlocks();
  }

  private createHelipadTexture(): THREE.CanvasTexture {
    const cvs = document.createElement('canvas');
    cvs.width = 512;
    cvs.height = 512;
    const ctx = cvs.getContext('2d')!;
    ctx.fillStyle = '#0e1422';
    ctx.fillRect(0, 0, 512, 512);

    // Wet concrete tile grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }

    // Outer helipad circle & caution ticks
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(256, 256, 200, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.setLineDash([24, 16]);
    ctx.beginPath();
    ctx.arc(256, 256, 178, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Stylized "H" + Crimson Dragon ring emblem
    ctx.fillStyle = 'rgba(0, 229, 255, 0.85)';
    ctx.fillRect(194, 170, 28, 172);
    ctx.fillRect(290, 170, 28, 172);
    ctx.fillRect(194, 242, 124, 28);

    const tex = new THREE.CanvasTexture(cvs);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    this.texturesToDispose.push(tex);
    return tex;
  }

  private createBillboardTexture(): THREE.CanvasTexture {
    const cvs = document.createElement('canvas');
    cvs.width = 512;
    cvs.height = 256;
    const ctx = cvs.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 512, 256);
    grad.addColorStop(0, '#090d1a');
    grad.addColorStop(1, '#220918');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);

    ctx.strokeStyle = '#ff2a6d';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 492, 236);

    ctx.fillStyle = '#00e5ff';
    ctx.font = 'bold 54px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KUROGANE CORP', 256, 118);

    ctx.fillStyle = '#ff2a6d';
    ctx.font = 'bold 28px monospace';
    ctx.fillText('SECTOR 01 // SHOGUN SPIRE', 256, 172);

    const tex = new THREE.CanvasTexture(cvs);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    this.texturesToDispose.push(tex);
    return tex;
  }

  private createFacadeTexture(): THREE.CanvasTexture {
    const cvs = document.createElement('canvas');
    cvs.width = 256;
    cvs.height = 512;
    const ctx = cvs.getContext('2d')!;
    ctx.fillStyle = '#09101f';
    ctx.fillRect(0, 0, 256, 512);

    for (let y = 8; y < 504; y += 22) {
      for (let x = 8; x < 248; x += 26) {
        const lit = Math.random() > 0.55;
        ctx.fillStyle = lit ? (Math.random() > 0.25 ? '#0ea5e9' : '#fbbf24') : '#162238';
        ctx.fillRect(x, y, 18, 13);
      }
    }
    const tex = new THREE.CanvasTexture(cvs);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 8);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = this.maxAnisotropy;
    this.texturesToDispose.push(tex);
    return tex;
  }

  private buildSpireTowerAndSkyline() {
    // 1. shogun_spire_ring_top + 2. glass_skyscraper_module
    const facadeTex = this.createFacadeTexture();
    const helipadTex = this.createHelipadTexture();

    const towerMat = new THREE.MeshStandardMaterial({
      map: facadeTex,
      roughness: 0.18,
      metalness: 0.85,
      emissive: 0x05182d,
      emissiveIntensity: 0.45,
    });
    const shaftMesh = new THREE.Mesh(new THREE.BoxGeometry(44, HELIPAD_Y, 44), towerMat);
    shaftMesh.position.set(0, HELIPAD_Y / 2, 0);
    shaftMesh.receiveShadow = true;
    this.cityGroup.add(shaftMesh);

    // Corner illuminated vertical fins on glass_skyscraper_module
    const finMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.9,
      metalness: 0.9,
      roughness: 0.2,
    });
    const finOffsets = [
      [-22.2, -22.2],
      [22.2, -22.2],
      [-22.2, 22.2],
      [22.2, 22.2],
    ];
    for (const [fx, fz] of finOffsets) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.65, HELIPAD_Y, 0.65), finMat);
      fin.position.set(fx, HELIPAD_Y / 2, fz);
      this.cityGroup.add(fin);
    }

    // Main rooftop deck & landing ring (shogun_spire_ring_top)
    const deckGroup = new THREE.Group();
    const slabMat = new THREE.MeshStandardMaterial({
      map: helipadTex,
      roughness: 0.42,
      metalness: 0.3,
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(46, 1.4, 46), slabMat);
    slab.position.set(0, HELIPAD_Y - 0.7, 0);
    slab.receiveShadow = true;
    deckGroup.add(slab);

    // Outer rotating neon cyan spire halo ring around rooftop
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 2.1,
      roughness: 0.2,
      metalness: 0.8,
    });
    this.neonHaloRing = new THREE.Mesh(new THREE.TorusGeometry(26.5, 0.42, 10, 48), haloMat);
    this.neonHaloRing.rotation.x = Math.PI / 2;
    this.neonHaloRing.position.set(0, HELIPAD_Y - 2.6, 0);
    deckGroup.add(this.neonHaloRing);

    // Lower backup safety ring (used in Fall & Grapple visual beat)
    const lowerRing = new THREE.Mesh(
      new THREE.TorusGeometry(25.5, 0.38, 8, 40),
      new THREE.MeshStandardMaterial({
        color: 0x10b981,
        emissive: 0x10b981,
        emissiveIntensity: 1.4,
        roughness: 0.3,
        metalness: 0.7,
      })
    );
    lowerRing.rotation.x = Math.PI / 2;
    lowerRing.position.set(0, HELIPAD_Y - 14, 0);
    deckGroup.add(lowerRing);

    // Corner guard railings (with west slide gap at z in [1, 10] so hero can fall there cleanly)
    const railMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.85, roughness: 0.3 });
    const railConfigs = [
      { x: 0, z: -22.6, w: 44, d: 0.45 },
      { x: 0, z: 22.6, w: 44, d: 0.45 },
      { x: 22.6, z: 0, w: 0.45, d: 44 },
      { x: -22.6, z: -12, w: 0.45, d: 21 },
      { x: -22.6, z: 16.5, w: 0.45, d: 11 },
    ];
    for (const rc of railConfigs) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(rc.w, 1.05, rc.d), railMat);
      rail.position.set(rc.x, HELIPAD_Y + 0.52, rc.z);
      deckGroup.add(rail);
    }

    this.cityGroup.add(deckGroup);

    // Register main Shogun Spire building box for Physics & Zip/Grapple
    const spireBox = new THREE.Box3(
      new THREE.Vector3(-23, 0, -23),
      new THREE.Vector3(23, HELIPAD_Y, 23)
    );
    this.buildings.push({
      box: spireBox,
      center: new THREE.Vector3(0, HELIPAD_Y / 2, 0),
      width: 46,
      height: HELIPAD_Y,
      depth: 46,
      roofY: HELIPAD_Y,
      type: 'tower',
      district: 'shogun_plaza',
    });

    // 11. skybridge_glass_tunnel (20m below ring, connecting to West Neighbor Tower)
    const bridgeGroup = new THREE.Group();
    const bridgeGlass = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.4,
      transparent: true,
      opacity: 0.42,
      roughness: 0.1,
      metalness: 0.3,
    });
    const bridgeFloor = new THREE.Mesh(
      new THREE.BoxGeometry(28, 1.2, 7.5),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 })
    );
    bridgeFloor.position.set(-37, HELIPAD_Y - 20, 0);
    bridgeGroup.add(bridgeFloor);

    const bridgeRoof = new THREE.Mesh(new THREE.BoxGeometry(28, 3.8, 7.2), bridgeGlass);
    bridgeRoof.position.set(-37, HELIPAD_Y - 17.5, 0);
    bridgeGroup.add(bridgeRoof);
    this.cityGroup.add(bridgeGroup);

    this.buildings.push({
      box: new THREE.Box3(
        new THREE.Vector3(-51, HELIPAD_Y - 21, -3.8),
        new THREE.Vector3(-23, HELIPAD_Y - 19.4, 3.8)
      ),
      center: new THREE.Vector3(-37, HELIPAD_Y - 20, 0),
      width: 28,
      height: 1.6,
      depth: 7.6,
      roofY: HELIPAD_Y - 19.4,
      type: 'glass',
      isBridge: true,
    });

    // Neighbor tower + distant skyline ring for vertigo & 28. modern_streetlight_pool + 7. elevated_subway_car
    const neighborPositions = [
      { x: -66, z: 0, w: 30, d: 30, h: 158 },
      { x: 68, z: -26, w: 32, d: 32, h: 145 },
      { x: -58, z: -72, w: 34, d: 28, h: 138 },
      { x: 56, z: 68, w: 28, d: 34, h: 132 },
      { x: -64, z: 66, w: 26, d: 26, h: 124 },
      { x: 4, z: -84, w: 36, d: 26, h: 152 },
      { x: 6, z: 84, w: 34, d: 26, h: 128 },
      { x: 96, z: 22, w: 28, d: 32, h: 118 },
      { x: -102, z: -36, w: 30, d: 30, h: 142 },
    ];
    for (const np of neighborPositions) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(np.w, np.h, np.d), towerMat);
      m.position.set(np.x, np.h / 2, np.z);
      this.cityGroup.add(m);
      this.buildings.push({
        box: new THREE.Box3(
          new THREE.Vector3(np.x - np.w / 2, 0, np.z - np.d / 2),
          new THREE.Vector3(np.x + np.w / 2, np.h, np.z + np.d / 2)
        ),
        center: new THREE.Vector3(np.x, np.h / 2, np.z),
        width: np.w,
        height: np.h,
        depth: np.d,
        roofY: np.h,
        type: 'glass',
      });
    }

    // Ground street canyon plane + 28. modern_streetlight_pool far below at y = 0
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(420, 420),
      new THREE.MeshStandardMaterial({ color: 0x050811, roughness: 0.85, metalness: 0.1 })
    );
    ground.rotation.x = -Math.PI / 2;
    this.cityGroup.add(ground);

    const lampInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1.4, 0.4, 1.4),
      new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
      64
    );
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 64; i++) {
      const ringAngle = (i / 64) * Math.PI * 2;
      const dist = 42 + (i % 4) * 26;
      dummy.position.set(Math.cos(ringAngle) * dist, 1.5, Math.sin(ringAngle) * dist);
      dummy.updateMatrix();
      lampInst.setMatrixAt(i, dummy.matrix);
    }
    lampInst.instanceMatrix.needsUpdate = true;
    lampInst.computeBoundingSphere();
    this.cityGroup.add(lampInst);

    // 7. elevated_subway_car passing far below along an elevated viaduct (y = 26)
    const viaduct = new THREE.Mesh(
      new THREE.BoxGeometry(220, 2.2, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.5 })
    );
    viaduct.position.set(0, 26, 48);
    this.cityGroup.add(viaduct);

    const subwayGroup = new THREE.Group();
    const carBody = new THREE.Mesh(
      new THREE.BoxGeometry(18, 3.4, 3.2),
      new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.75, roughness: 0.25 })
    );
    const carWin = new THREE.Mesh(
      new THREE.BoxGeometry(16.2, 1.1, 3.32),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    carWin.position.y = 0.4;
    subwayGroup.add(carBody, carWin);
    subwayGroup.position.set(-18, 28.8, 48);
    this.cityGroup.add(subwayGroup);
  }

  private buildChronoVortexAndChopper() {
    // Overhead emerald-violet Chrono-Vortex
    this.vortexGroup = new THREE.Group();
    this.vortexGroup.position.set(0, HELIPAD_Y + 46, -12);

    const ringSpecs = [
      { r: 28, tube: 0.85, col: 0x10b981, rotX: 0.12 },
      { r: 20, tube: 0.72, col: 0x8b5cf6, rotX: -0.18 },
      { r: 12, tube: 0.55, col: 0x00e5ff, rotX: 0.08 },
    ];
    for (const rs of ringSpecs) {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(rs.r, rs.tube, 10, 42),
        new THREE.MeshBasicMaterial({ color: rs.col, transparent: true, opacity: 0.72 })
      );
      m.rotation.x = Math.PI / 2 + rs.rotX;
      this.vortexGroup.add(m);
    }
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(5.5, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.65 })
    );
    this.vortexGroup.add(core);
    this.cityGroup.add(this.vortexGroup);

    // 6. yellow_nyc_taxi suspended upside-down inside vortex
    this.floatingTaxi = new THREE.Group();
    const taxiPaint = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32, metalness: 0.45 });
    const cabTrim = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.5 });
    const taxiGlass = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.1, metalness: 0.8 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.05, 1.95), taxiPaint);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 1.78), taxiPaint);
    cabin.position.set(-0.2, 0.82, 0);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.25, 0.9),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xfacc15, emissiveIntensity: 1.5 })
    );
    sign.position.set(-0.2, 1.28, 0);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.48, 1.65), taxiGlass);
    wind.position.set(-0.2, 0.8, 0);
    this.floatingTaxi.add(hull, cabin, sign, wind);
    for (const wx of [-1.35, 1.35]) {
      for (const wz of [-0.98, 0.98]) {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 12), cabTrim);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, -0.35, wz);
        this.floatingTaxi.add(w);
      }
    }
    this.floatingTaxi.position.set(7, HELIPAD_Y + 34, -14);
    this.floatingTaxi.rotation.set(Math.PI * 0.92, 0.4, 0.35);
    this.cityGroup.add(this.floatingTaxi);

    // 5. police_searchlight_chopper hovering off east wing
    this.chopperGroup = new THREE.Group();
    this.chopperGroup.position.set(36, HELIPAD_Y + 14, -14);
    this.chopperGroup.rotation.y = -Math.PI * 0.65;

    const fuseMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.7 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const cockpitMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12, metalness: 0.9 });

    const fuselage = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.1, 6.2), fuseMat);
    const whiteBand = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.55, 4.2), stripeMat);
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1.3, 12, 10), cockpitMat);
    cockpit.scale.set(0.95, 0.8, 1.35);
    cockpit.position.set(0, -0.1, 2.5);
    const tailBoom = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.65, 5.2), fuseMat);
    tailBoom.position.set(0, 0.35, -5.2);
    const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.6, 0.9), stripeMat);
    tailFin.position.set(0, 0.95, -7.4);

    // Skids
    for (const sx of [-1.05, 1.05]) {
      const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 5.2, 8), stripeMat);
      skid.rotation.x = Math.PI / 2;
      skid.position.set(sx, -1.55, 0.3);
      this.chopperGroup.add(skid);
    }

    // Rotors
    this.chopperMainRotor = new THREE.Group();
    this.chopperMainRotor.position.set(0, 1.4, 0);
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.08, 0.42), fuseMat);
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 10.5), fuseMat);
    this.chopperMainRotor.add(b1, b2);

    this.chopperTailRotor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.0, 0.25), stripeMat);
    this.chopperTailRotor.position.set(0.36, 0.95, -7.4);

    // Sweeping searchlight cone
    this.chopperBeam = new THREE.Mesh(
      new THREE.ConeGeometry(8.5, 36, 16, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.chopperBeam.position.set(0, -17.5, 4.2);
    this.chopperBeam.rotation.x = 0.25;

    const beaconRed = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2a6d }));
    beaconRed.position.set(0, 1.45, -2.5);
    const beaconBlue = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), new THREE.MeshBasicMaterial({ color: 0x00e5ff }));
    beaconBlue.position.set(0, -1.1, 2.8);

    this.chopperGroup.add(
      fuselage,
      whiteBand,
      cockpit,
      tailBoom,
      tailFin,
      this.chopperMainRotor,
      this.chopperTailRotor,
      this.chopperBeam,
      beaconRed,
      beaconBlue
    );
    this.cityGroup.add(this.chopperGroup);
  }

  private buildAll32StoryObjects() {
    const steelDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.28 });
    const steelLight = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.22 });
    const emeraldGlow = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });
    const cyanGlow = new THREE.MeshStandardMaterial({
      color: 0x00e5ff,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    });
    const crimsonGlow = new THREE.MeshStandardMaterial({
      color: 0xff2a6d,
      emissive: 0xff2a6d,
      emissiveIntensity: 1.9,
      roughness: 0.2,
    });

    // 3. gothic_cathedral_gargoyle (West Balcony Grapple Target!)
    const gargoyleGroup = new THREE.Group();
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.08 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 2.2), stoneMat);
    plinth.position.y = 0.7;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.25, 1.2), stoneMat);
    torso.position.set(0, 1.85, 0.1);
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.52, 0), stoneMat);
    head.position.set(0, 2.55, 0.42);
    const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.95, 0.18), stoneMat);
    wingL.position.set(-0.95, 2.25, -0.35);
    wingL.rotation.set(0.25, 0.35, 0.42);
    const wingR = wingL.clone();
    wingR.position.x = 0.95;
    wingR.rotation.set(0.25, -0.35, -0.42);
    const gargEyeL = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), cyanGlow);
    gargEyeL.position.set(-0.18, 2.62, 0.82);
    const gargEyeR = gargEyeL.clone();
    gargEyeR.position.x = 0.18;
    const grappleHalo = new THREE.Mesh(
      new THREE.TorusGeometry(0.95, 0.07, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b })
    );
    grappleHalo.position.set(0, 2.2, 0.2);
    gargoyleGroup.add(plinth, torso, head, wingL, wingR, gargEyeL, gargEyeR, grappleHalo);
    gargoyleGroup.position.set(-21.5, HELIPAD_Y, 5.5);
    gargoyleGroup.rotation.y = Math.PI * 0.45;
    this.cityGroup.add(gargoyleGroup);
    this.interactables.push({
      id: 'gothic_cathedral_gargoyle',
      kind: 'gargoyle',
      position: gargoyleGroup.position.clone().add(new THREE.Vector3(0, 2.0, 0)),
      radius: 1.8,
      destroyed: false,
      consumed: false,
      hp: 999,
      maxHp: 999,
      mesh: gargoyleGroup,
      cooldown: 0,
    });

    // 4. rooftop_chrono_beacon + 17. chest_core_dragon_heart + 32. chrono_rift_compass
    const beaconObj = new THREE.Group();
    const bBase = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.85, 0.7, 8), steelDark);
    bBase.position.y = 0.35;
    const bPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.65, 2.4, 8), steelLight);
    bPillar.position.y = 1.75;
    const bOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 1), emeraldGlow);
    bOrb.position.y = 3.35;
    const bRing = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.08, 8, 28), new THREE.MeshBasicMaterial({ color: 0x8b5cf6 }));
    bRing.position.y = 3.35;
    beaconObj.add(bBase, bPillar, bOrb, bRing);
    beaconObj.position.set(0, HELIPAD_Y, -14.5);
    this.cityGroup.add(beaconObj);
    this.obstacles.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(0, HELIPAD_Y + 1.5, -14.5), new THREE.Vector3(2.8, 3.0, 2.8)));
    this.interactables.push({
      id: 'rooftop_chrono_beacon',
      kind: 'beacon',
      position: beaconObj.position.clone(),
      radius: 2.4,
      destroyed: false,
      consumed: false,
      hp: 999,
      maxHp: 999,
      mesh: beaconObj,
      cooldown: 0,
    });

    // 17. chest_core_dragon_heart + 32. chrono_rift_compass beside pedestal
    const dragonHeart = new THREE.Group();
    const dhFrame = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), steelDark);
    const dhCell = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), emeraldGlow);
    dragonHeart.add(dhFrame, dhCell);
    dragonHeart.position.set(-2.3, HELIPAD_Y + 0.45, -13.6);
    this.cityGroup.add(dragonHeart);

    this.chronoCompassGroup = new THREE.Group();
    const cRim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.05, 8, 20), new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.9, roughness: 0.2 }));
    const cNeedle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.05), emeraldGlow);
    this.chronoCompassGroup.add(cRim, cNeedle);
    this.chronoCompassGroup.position.set(2.3, HELIPAD_Y + 0.55, -13.6);
    this.cityGroup.add(this.chronoCompassGroup);

    // 8. neon_billboard_frame (Kurogane Corp West Edge)
    const billGroup = new THREE.Group();
    const billBoard = new THREE.Mesh(
      new THREE.BoxGeometry(10.5, 5.2, 0.45),
      new THREE.MeshStandardMaterial({ map: this.createBillboardTexture(), emissive: 0x1e1b4b, emissiveIntensity: 0.55, roughness: 0.3 })
    );
    billBoard.position.y = 4.2;
    const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 6.8, 8), steelDark);
    poleL.position.set(-4.2, 3.4, -0.35);
    const poleR = poleL.clone();
    poleR.position.x = 4.2;
    billGroup.add(billBoard, poleL, poleR);
    billGroup.position.set(-18.5, HELIPAD_Y, -10.5);
    billGroup.rotation.y = Math.PI * 0.42;
    this.cityGroup.add(billGroup);
    this.obstacles.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(-18.5, HELIPAD_Y + 2.5, -10.5), new THREE.Vector3(3.2, 5.5, 9.0)));

    // 9. satellite_relay_tower (Snapped relay mast on left flank)
    const satGroup = new THREE.Group();
    const satBase = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.75, 3.2, 8), steelDark);
    satBase.position.y = 1.6;
    const snappedTop = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 3.8, 8), steelLight);
    snappedTop.position.set(0.9, 3.5, 0);
    snappedTop.rotation.z = -0.68;
    const dish = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.55, 14, 1, true), steelLight);
    dish.position.set(1.6, 4.3, 0.3);
    dish.rotation.z = -0.9;
    satGroup.add(satBase, snappedTop, dish);
    satGroup.position.set(-16.5, HELIPAD_Y, 15.5);
    this.cityGroup.add(satGroup);

    // 10. rooftop_hvac_fan (Updraft booster at (14, 170, 12))
    const hvacGroup = new THREE.Group();
    const hvacBox = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.5, 3.8), steelDark);
    hvacBox.position.y = 0.75;
    const fanShroud = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.45, 16, 1, true), steelLight);
    fanShroud.position.y = 1.65;
    this.hvacBlades = new THREE.Group();
    this.hvacBlades.position.y = 1.6;
    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.08, 0.34), steelLight);
      blade.rotation.y = (i * Math.PI) / 4;
      this.hvacBlades.add(blade);
    }
    const updraftRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 8, 24), cyanGlow);
    updraftRing.rotation.x = Math.PI / 2;
    updraftRing.position.y = 1.92;
    hvacGroup.add(hvacBox, fanShroud, this.hvacBlades, updraftRing);
    hvacGroup.position.set(14.5, HELIPAD_Y, 12.5);
    this.cityGroup.add(hvacGroup);
    this.obstacles.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(14.5, HELIPAD_Y + 0.8, 12.5), new THREE.Vector3(3.8, 1.6, 3.8)));
    this.interactables.push({
      id: 'rooftop_hvac_fan',
      kind: 'hvac',
      position: hvacGroup.position.clone().add(new THREE.Vector3(0, 1.5, 0)),
      radius: 2.3,
      destroyed: false,
      consumed: false,
      hp: 999,
      maxHp: 999,
      mesh: hvacGroup,
      cooldown: 0,
    });

    // 18. talisman_rooster_flight_core + 19. nano_stim_bullet_time + 13. motorized_kaginawa_launcher + 14. retractable_carbide_claws
    this.roosterTalismanGroup = new THREE.Group();
    const talBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.14, 8),
      new THREE.MeshStandardMaterial({ color: 0xd97706, emissive: 0x10b981, emissiveIntensity: 1.4, metalness: 0.7, roughness: 0.25 })
    );
    talBody.rotation.x = Math.PI / 2;
    this.roosterTalismanGroup.add(talBody);
    this.roosterTalismanGroup.position.set(-16.5, HELIPAD_Y + 1.25, 5.5);
    this.cityGroup.add(this.roosterTalismanGroup);

    const stimGroup = new THREE.Group();
    const stimVial = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.65, 10), cyanGlow);
    stimVial.position.y = 0.42;
    const stimCap = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.14, 10), steelDark);
    stimCap.position.y = 0.78;
    stimGroup.add(stimVial, stimCap);
    stimGroup.position.set(-15.2, HELIPAD_Y, 6.2);
    this.cityGroup.add(stimGroup);

    // 12. cyber_star_katanas + 13. motorized_kaginawa_launcher + 14. retractable_carbide_claws + 15. latex_armor_upgrade + 16. visor_spectrum_lens + 31. magnetic_emp_shuriken
    const gearRack = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 0.8), steelDark);
    stand.position.y = 0.45;
    const armorPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.45, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.85 })
    );
    armorPlate.position.set(-0.55, 1.05, 0);
    const visorLens = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.18, 0.12), cyanGlow);
    visorLens.position.set(0.2, 1.02, 0.15);
    const spareKatana = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 0.08), steelLight);
    spareKatana.position.set(0.75, 1.15, 0);
    spareKatana.rotation.z = 0.25;
    const empShuriken = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), cyanGlow);
    empShuriken.scale.set(1.2, 0.25, 1.2);
    empShuriken.position.set(-0.1, 0.98, -0.15);
    gearRack.add(stand, armorPlate, visorLens, spareKatana, empShuriken);
    gearRack.position.set(-9.5, HELIPAD_Y, 17.5);
    this.cityGroup.add(gearRack);

    // 20. pressurized_propane_tank (x3 Destructible Cryo-Propane Canisters!)
    const propaneCoords: [number, number][] = [
      [-8.5, -8.5],
      [9.5, -7.5],
      [0, -2.5],
    ];
    const tankMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.65 });
    const tankStripe = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 0.9 });
    propaneCoords.forEach(([tx, tz], idx) => {
      const tg = new THREE.Group();
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 1.65, 12), tankMat);
      cyl.position.y = 0.85;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.51, 0.51, 0.28, 12), tankStripe);
      band.position.y = 1.15;
      const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.25, 8), steelLight);
      valve.position.y = 1.78;
      tg.add(cyl, band, valve);
      tg.position.set(tx, HELIPAD_Y, tz);
      this.cityGroup.add(tg);
      this.interactables.push({
        id: `pressurized_propane_tank_${idx}`,
        kind: 'propane',
        position: tg.position.clone().add(new THREE.Vector3(0, 0.9, 0)),
        radius: 1.65,
        destroyed: false,
        consumed: false,
        hp: 25,
        maxHp: 25,
        mesh: tg,
        cooldown: 0,
      });
    });

    // 21. high_tech_scroll_vault (Opened Scroll VII sarcophagus behind Kagemaru)
    const vaultGroup = new THREE.Group();
    const vBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.1, 1.8), steelDark);
    vBase.position.y = 0.55;
    const vGlass = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 1.2, 1.3),
      new THREE.MeshStandardMaterial({ color: 0x10b981, transparent: true, opacity: 0.35, roughness: 0.1 })
    );
    vGlass.position.set(0, 1.45, -0.35);
    vGlass.rotation.x = -0.38;
    const vCore = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.9), emeraldGlow);
    vCore.position.y = 1.12;
    vaultGroup.add(vBase, vGlass, vCore);
    vaultGroup.position.set(0, HELIPAD_Y, -20.5);
    this.cityGroup.add(vaultGroup);
    this.obstacles.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(0, HELIPAD_Y + 0.8, -20.5), new THREE.Vector3(3.2, 1.8, 1.8)));

    // 22. stealth_jammer_pylon (x2 Destructible HUD Jammer Tripods!)
    const jammerCoords: [number, number][] = [
      [-12.5, -13.5],
      [12.5, -13.5],
    ];
    jammerCoords.forEach(([jx, jz], idx) => {
      const jg = new THREE.Group();
      for (let l = 0; l < 3; l++) {
        const ang = (l * Math.PI * 2) / 3;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.6, 6), steelDark);
        leg.position.set(Math.cos(ang) * 0.45, 0.72, Math.sin(ang) * 0.45);
        leg.rotation.z = Math.cos(ang) * 0.45;
        leg.rotation.x = -Math.sin(ang) * 0.45;
        jg.add(leg);
      }
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 2.2, 8), steelLight);
      mast.position.y = 1.8;
      const emitter = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), crimsonGlow);
      emitter.position.y = 3.05;
      jg.add(mast, emitter);
      jg.position.set(jx, HELIPAD_Y, jz);
      this.cityGroup.add(jg);
      this.interactables.push({
        id: `stealth_jammer_pylon_${idx}`,
        kind: 'jammer',
        position: jg.position.clone().add(new THREE.Vector3(0, 1.4, 0)),
        radius: 1.75,
        destroyed: false,
        consumed: false,
        hp: 40,
        maxHp: 40,
        mesh: jg,
        cooldown: 0,
      });
    });

    // 23. holo_planning_table (Shattered glass table with 3D mini spire projection)
    const tableGroup = new THREE.Group();
    const tLegs = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.85, 1.7), steelDark);
    tLegs.position.y = 0.42;
    const tGlass = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.12, 2.0),
      new THREE.MeshStandardMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.48, roughness: 0.1 })
    );
    tGlass.position.y = 0.92;
    const miniSpire = new THREE.Mesh(
      new THREE.ConeGeometry(0.35, 1.15, 6),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, wireframe: true })
    );
    miniSpire.position.y = 1.55;
    tableGroup.add(tLegs, tGlass, miniSpire);
    tableGroup.position.set(9.5, HELIPAD_Y, -17.5);
    tableGroup.rotation.y = -0.35;
    this.cityGroup.add(tableGroup);

    // 24. kurogane_weapon_crate (x2 Lootable Equipment Crates!)
    const crateCoords: [number, number][] = [
      [-13.5, 3.5],
      [15.0, -3.5],
    ];
    const goldAccent = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.25 });
    crateCoords.forEach(([cx, cz], idx) => {
      const cg = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.05, 1.3), steelDark);
      box.position.y = 0.52;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.2, 1.36), goldAccent);
      trim.position.y = 0.95;
      cg.add(box, trim);
      cg.position.set(cx, HELIPAD_Y, cz);
      this.cityGroup.add(cg);
      this.interactables.push({
        id: `kurogane_weapon_crate_${idx}`,
        kind: 'crate',
        position: cg.position.clone().add(new THREE.Vector3(0, 0.6, 0)),
        radius: 1.85,
        destroyed: false,
        consumed: false,
        hp: 20,
        maxHp: 20,
        mesh: cg,
        cooldown: 0,
      });
    });

    // 25. armored_syndicate_suv (Levitating in Chrono distortion over NE corner)
    this.floatingSuv = new THREE.Group();
    const suvMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.35, metalness: 0.85 });
    const suvBody = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.45, 2.3), suvMat);
    const suvCabin = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.95, 2.1), suvMat);
    suvCabin.position.set(-0.3, 1.1, 0);
    const suvLights = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.25, 1.9), crimsonGlow);
    suvLights.position.set(2.6, 0.1, 0);
    this.floatingSuv.add(suvBody, suvCabin, suvLights);
    this.floatingSuv.position.set(21, HELIPAD_Y + 8.5, -21);
    this.floatingSuv.rotation.set(0.28, -0.55, -0.22);
    this.cityGroup.add(this.floatingSuv);

    // 26. cyber_ninja_superbike (Toppled glowing superbike near SE stairwell)
    const bikeGroup = new THREE.Group();
    const bikeMat = new THREE.MeshStandardMaterial({ color: 0x9f1239, metalness: 0.8, roughness: 0.22 });
    const bikeFrame = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.65, 0.65), bikeMat);
    bikeFrame.position.y = 0.55;
    const wheelF = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.12, 8, 16), steelDark);
    wheelF.position.set(0.85, 0.38, 0);
    const wheelB = wheelF.clone();
    wheelB.position.x = -0.85;
    const headlight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), cyanGlow);
    headlight.position.set(1.15, 0.72, 0);
    bikeGroup.add(bikeFrame, wheelF, wheelB, headlight);
    bikeGroup.position.set(16.5, HELIPAD_Y + 0.35, 17.5);
    bikeGroup.rotation.set(0.65, -0.8, 0.15);
    this.cityGroup.add(bikeGroup);

    // 27. rooftop_secret_dojo (VIII-century cedar pagoda corner frozen into NW roof edge!)
    const dojoShard = new THREE.Group();
    const cedarMat = new THREE.MeshStandardMaterial({ color: 0x3b2316, roughness: 0.78 });
    const tileMat = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.5, metalness: 0.2 });
    const beam1 = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.4, 0.45), cedarMat);
    beam1.position.y = 1.2;
    const eave = new THREE.Mesh(new THREE.ConeGeometry(3.2, 1.3, 4), tileMat);
    eave.rotation.y = Math.PI / 4;
    eave.position.y = 2.85;
    const lantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.52, 8),
      new THREE.MeshStandardMaterial({ color: 0xffb703, emissive: 0xffb703, emissiveIntensity: 1.8 })
    );
    lantern.position.set(1.3, 1.9, 0.65);
    dojoShard.add(beam1, eave, lantern);
    dojoShard.position.set(-10.5, HELIPAD_Y, -21.5);
    dojoShard.rotation.set(0.12, 0.24, -0.14);
    this.cityGroup.add(dojoShard);
    this.obstacles.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(-10.5, HELIPAD_Y + 1.4, -21.5), new THREE.Vector3(3.8, 2.8, 2.4)));

    // 29. glowing_server_rack (Sparking telemetry rack)
    const rackGroup = new THREE.Group();
    const rackCab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.6, 1.1), steelDark);
    rackCab.position.y = 1.3;
    const rackLed = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.08), cyanGlow);
    rackLed.position.set(0, 1.35, 0.56);
    rackGroup.add(rackCab, rackLed);
    rackGroup.position.set(-18.5, HELIPAD_Y, -18.5);
    this.cityGroup.add(rackGroup);
    this.obstacles.push(new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(-18.5, HELIPAD_Y + 1.3, -18.5), new THREE.Vector3(1.5, 2.6, 1.2)));

    // 30. wall_first_aid_cabinet (Heals +45 HP & +25 Armor!)
    const medGroup = new THREE.Group();
    const medBox = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 1.35, 0.55),
      new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35 })
    );
    medBox.position.y = 1.15;
    const crossH = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.6), emeraldGlow);
    crossH.position.y = 1.15;
    const crossV = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.55, 0.6), emeraldGlow);
    crossV.position.y = 1.15;
    const medPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.2, 8), steelDark);
    medPost.position.y = 0.6;
    medGroup.add(medPost, medBox, crossH, crossV);
    medGroup.position.set(18.5, HELIPAD_Y, 4.5);
    medGroup.rotation.y = -Math.PI / 2;
    this.cityGroup.add(medGroup);
    this.interactables.push({
      id: 'wall_first_aid_cabinet',
      kind: 'medkit',
      position: medGroup.position.clone().add(new THREE.Vector3(0, 1.0, 0)),
      radius: 2.0,
      destroyed: false,
      consumed: false,
      hp: 999,
      maxHp: 999,
      mesh: medGroup,
      cooldown: 0,
    });
  }

  private buildIronShogunKagemaru() {
    this.kagemaruGroup = new THREE.Group();
    this.kagemaruGroup.position.copy(this.kagemaruPos);

    const armorDark = new THREE.MeshStandardMaterial({ color: 0x0b0f19, metalness: 0.88, roughness: 0.24 });
    const crimsonTrim = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xff2a6d,
      emissiveIntensity: 0.85,
      metalness: 0.75,
      roughness: 0.28,
    });
    const goldHorn = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.92, roughness: 0.18 });
    this.kagemaruVisorMat = new THREE.MeshStandardMaterial({
      color: 0xff2a6d,
      emissive: 0xff2a6d,
      emissiveIntensity: 2.4,
      roughness: 0.1,
    });

    // Articulated Iron-Shogun torso, shoulder pauldrons, kabuto helmet & glowing odachi
    const legL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.96, 0.34), armorDark);
    legL.position.set(-0.24, 0.48, 0);
    const legR = legL.clone();
    legR.position.x = 0.24;

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.96, 0.52), armorDark);
    torso.position.y = 1.42;
    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crimsonTrim);
    chestCore.position.set(0, 1.48, 0.26);

    const pauldronL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.35, 0.58), crimsonTrim);
    pauldronL.position.set(-0.62, 1.82, 0);
    pauldronL.rotation.z = 0.28;
    const pauldronR = pauldronL.clone();
    pauldronR.position.x = 0.62;
    pauldronR.rotation.z = -0.28;

    const helmet = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.42, 8), armorDark);
    helmet.position.y = 2.12;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.18), this.kagemaruVisorMat);
    visor.position.set(0, 2.1, 0.26);

    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.58, 5), goldHorn);
    hornL.position.set(-0.24, 2.45, 0.18);
    hornL.rotation.z = 0.42;
    const hornR = hornL.clone();
    hornR.position.x = 0.24;
    hornR.rotation.z = -0.42;

    this.kagemaruLeftArm = new THREE.Group();
    this.kagemaruLeftArm.position.set(-0.56, 1.72, 0);
    const armMeshL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.26), armorDark);
    armMeshL.position.y = -0.34;
    this.kagemaruLeftArm.add(armMeshL);

    this.kagemaruRightArm = new THREE.Group();
    this.kagemaruRightArm.position.set(0.56, 1.72, 0);
    const armMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.78, 0.26), armorDark);
    armMeshR.position.y = -0.34;
    this.kagemaruRightArm.add(armMeshR);

    this.kagemaruKatana = new THREE.Group();
    this.kagemaruKatana.position.set(0, -0.7, 0.18);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.38, 8), goldHorn);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.95, 0.14), this.kagemaruVisorMat);
    blade.position.y = 1.05;
    blade.rotation.x = 0.72;
    this.kagemaruKatana.add(hilt, blade);
    this.kagemaruRightArm.add(this.kagemaruKatana);

    // Translucent Crimson Energy Shield Dome
    this.kagemaruShieldDome = new THREE.Mesh(
      new THREE.SphereGeometry(1.65, 18, 14),
      new THREE.MeshBasicMaterial({
        color: 0xff2a6d,
        transparent: true,
        opacity: 0.22,
        wireframe: true,
      })
    );
    this.kagemaruShieldDome.position.y = 1.35;

    this.kagemaruGroup.add(
      legL,
      legR,
      torso,
      chestCore,
      pauldronL,
      pauldronR,
      helmet,
      visor,
      hornL,
      hornR,
      this.kagemaruLeftArm,
      this.kagemaruRightArm,
      this.kagemaruShieldDome
    );
    this.kagemaruGroup.scale.setScalar(1.18);
    this.cityGroup.add(this.kagemaruGroup);
  }

  private buildEffectsPools() {
    const ringGeom = new THREE.RingGeometry(0.8, 1.8, 24);
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(ringGeom, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      this.cityGroup.add(mesh);
      this.explosionRings.push({ mesh, mat, life: 0, active: false });
    }

    const sparkGeom = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    for (let i = 0; i < 24; i++) {
      const mesh = new THREE.Mesh(sparkGeom, sparkMat);
      mesh.visible = false;
      this.cityGroup.add(mesh);
      this.wallSparkPool.push({ mesh, vel: new THREE.Vector3(), life: 0, active: false });
    }
  }

  private buildSpireCoins() {
    const coords: [number, number][] = [
      [-15, -14],
      [15, -14],
      [-15, 14],
      [15, 14],
      [0, 16],
      [-8, -2],
      [8, -2],
      [0, -18],
    ];
    this.coins = coords.map(([x, z], idx) => ({
      basePos: new THREE.Vector3(x, HELIPAD_Y + 1.15, z),
      collected: false,
      phase: idx * 0.7,
    }));
    const geom = new THREE.CylinderGeometry(0.45, 0.45, 0.1, 14);
    geom.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      metalness: 0.9,
      roughness: 0.18,
    });
    this.coinMesh = new THREE.InstancedMesh(geom, mat, this.coins.length);
    this.coinMesh.frustumCulled = false;
    this.cityGroup.add(this.coinMesh);
  }

  private buildMinimapStubBlocks() {
    this.cityBlocks = [
      {
        xIdx: 0,
        zIdx: 0,
        minX: -23,
        maxX: 23,
        minZ: -23,
        maxZ: 23,
        cx: 0,
        cz: 0,
        w: 46,
        d: 46,
        kind: 'plaza',
      },
    ];
  }

  public spawnWallSlideSparks(pos: THREE.Vector3) {
    let spawned = 0;
    for (const sp of this.wallSparkPool) {
      if (sp.active) continue;
      sp.active = true;
      sp.life = 0.45 + Math.random() * 0.25;
      sp.mesh.position.set(pos.x, pos.y + 0.6, pos.z);
      sp.vel.set(-3 - Math.random() * 4, 2 + Math.random() * 5, (Math.random() - 0.5) * 4);
      sp.mesh.visible = true;
      spawned++;
      if (spawned >= 3) break;
    }
  }

  public spawnBarrageForBulletTime() {
    this.clearProjectiles();
    const spawnOffsets: { ox: number; oz: number; kind: 'dart' | 'wave' }[] = [
      { ox: -3.2, oz: -6.5, kind: 'dart' },
      { ox: 3.2, oz: -6.5, kind: 'dart' },
      { ox: 0, oz: -7.2, kind: 'wave' },
      { ox: -1.8, oz: -8.5, kind: 'wave' },
      { ox: 1.8, oz: -8.5, kind: 'wave' },
    ];
    for (const s of spawnOffsets) {
      const origin = new THREE.Vector3(this.kagemaruPos.x + s.ox, HELIPAD_Y + 1.45, this.kagemaruPos.z + s.oz);
      this.spawnProjectile(origin, new THREE.Vector3(-s.ox * 0.15, -0.05, 1).normalize().multiplyScalar(19), s.kind);
    }
  }

  private spawnProjectile(origin: THREE.Vector3, velocity: THREE.Vector3, kind: 'dart' | 'wave') {
    const group = new THREE.Group();
    if (kind === 'dart') {
      const dart = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.85, 6),
        new THREE.MeshBasicMaterial({ color: 0xff2a6d })
      );
      dart.rotation.x = Math.PI / 2;
      group.add(dart);
    } else {
      const crescent = new THREE.Mesh(
        new THREE.TorusGeometry(1.15, 0.12, 6, 16, Math.PI),
        new THREE.MeshBasicMaterial({ color: 0xff2a6d })
      );
      crescent.rotation.x = Math.PI / 2;
      group.add(crescent);
    }
    group.position.copy(origin);
    this.cityGroup.add(group);
    this.projectiles.push({
      mesh: group,
      position: origin.clone(),
      velocity,
      kind,
      parried: false,
      active: true,
      life: 4.5,
    });
  }

  public clearProjectiles() {
    for (const p of this.projectiles) {
      this.cityGroup.remove(p.mesh);
    }
    this.projectiles = [];
  }

  public tryParryProjectiles(playerPos: THREE.Vector3): number {
    let parriedCount = 0;
    for (const p of this.projectiles) {
      if (!p.active || p.parried) continue;
      if (p.position.distanceTo(playerPos) <= 13.5) {
        p.parried = true;
        parriedCount++;
        const toKagemaru = this.kagemaruPos.clone().add(new THREE.Vector3(0, 1.4, 0)).sub(p.position).normalize();
        p.velocity.copy(toKagemaru).multiplyScalar(32);
        p.mesh.traverse((c) => {
          if (c instanceof THREE.Mesh && c.material instanceof THREE.MeshBasicMaterial) {
            c.material.color.setHex(0x00e5ff);
          }
        });
      }
    }
    return parriedCount;
  }

  private triggerExplosionRing(pos: THREE.Vector3, colorHex: number) {
    for (const er of this.explosionRings) {
      if (er.active) continue;
      er.active = true;
      er.life = 0.55;
      er.mesh.position.set(pos.x, HELIPAD_Y + 0.15, pos.z);
      er.mesh.scale.setScalar(1.0);
      er.mat.color.setHex(colorHex);
      er.mat.opacity = 0.9;
      er.mesh.visible = true;
      break;
    }
  }

  public strikeAtPosition(
    pos: THREE.Vector3,
    radius: number,
    damage: number,
    events: Ch0FrameEvents
  ): boolean {
    let hitAnything = false;

    // 1. Check destructible propane tanks & jammer pylons
    for (const item of this.interactables) {
      if (item.destroyed || item.consumed) continue;
      if (item.position.distanceTo(pos) <= radius + item.radius) {
        if (item.kind === 'propane') {
          item.hp -= damage;
          hitAnything = true;
          if (item.hp <= 0) {
            item.destroyed = true;
            item.mesh.visible = false;
            events.explodedCount++;
            this.triggerExplosionRing(item.position, 0x38bdf8);
            if (!this.kagemaruDefeated && this.kagemaruPos.distanceTo(item.position) <= 11.5) {
              this.damageKagemaru(95, true);
              this.kagemaruStaggerTimer = Math.max(this.kagemaruStaggerTimer, 2.4);
            }
          }
        } else if (item.kind === 'jammer') {
          item.hp -= damage;
          hitAnything = true;
          if (item.hp <= 0) {
            item.destroyed = true;
            item.mesh.visible = false;
            this.jammersAlive = Math.max(0, this.jammersAlive - 1);
            events.jammerDestroyedCount++;
            this.triggerExplosionRing(item.position, 0xff2a6d);
          }
        } else if (item.kind === 'crate') {
          item.consumed = true;
          item.mesh.visible = false;
          events.lootedCrateCount++;
          hitAnything = true;
        } else if (item.kind === 'medkit') {
          item.consumed = true;
          item.mesh.visible = false;
          events.healedFromCabinet = true;
          hitAnything = true;
        }
      }
    }

    // 2. Check Iron-Shogun Kagemaru
    if (!this.kagemaruDefeated && this.kagemaruVisible) {
      if (this.kagemaruPos.distanceTo(pos) <= radius + 1.85) {
        const jammerPenalty = this.jammersAlive > 0 ? 0.65 : 1.0;
        this.damageKagemaru(Math.round(damage * jammerPenalty), false);
        hitAnything = true;
        if (this.kagemaruHp <= 0 && !this.kagemaruDefeated) {
          this.kagemaruDefeated = true;
          events.kagemaruDefeatedNow = true;
        }
      }
    }

    return hitAnything;
  }

  public damageKagemaru(amount: number, stripShield: boolean) {
    if (this.kagemaruDefeated) return;
    if (this.kagemaruShield > 0) {
      const mult = stripShield ? 1.85 : 1.0;
      const absorbed = Math.min(this.kagemaruShield, amount * mult);
      this.kagemaruShield = Math.max(0, this.kagemaruShield - absorbed);
      const overflow = Math.max(0, amount - absorbed / mult);
      this.kagemaruHp = Math.max(0, this.kagemaruHp - overflow);
      if (this.kagemaruShield <= 0) {
        this.kagemaruStaggerTimer = Math.max(this.kagemaruStaggerTimer, 2.0);
        this.triggerExplosionRing(this.kagemaruPos, 0xff2a6d);
      }
    } else {
      const bonus = this.kagemaruStaggerTimer > 0 ? 1.35 : 1.0;
      this.kagemaruHp = Math.max(0, this.kagemaruHp - amount * bonus);
    }
  }

  public updateChapter0(
    dt: number,
    rawDt: number,
    playerPos: THREE.Vector3,
    combatActive: boolean
  ): Ch0FrameEvents {
    const events: Ch0FrameEvents = {
      thunderTriggered: false,
      lightningFlash: 0,
      explodedCount: 0,
      jammerDestroyedCount: 0,
      lootedCrateCount: 0,
      healedFromCabinet: false,
      hvacLaunched: false,
      kagemaruDamageDealtToPlayer: 0,
      kagemaruParriedReturn: false,
      kagemaruDefeatedNow: false,
    };

    // Storm lightning cycle
    this.lightningTimer -= rawDt;
    if (this.lightningTimer <= 0) {
      this.lightningTimer = 5.5 + Math.random() * 5.0;
      this.lightningFlash = 1.0;
      events.thunderTriggered = true;
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - rawDt * 2.8);
    events.lightningFlash = this.lightningFlash;

    // Ambient spire animations
    const t = performance.now() * 0.001;
    this.neonHaloRing.rotation.z += dt * 0.45;
    this.vortexGroup.rotation.y += dt * 0.7;
    this.vortexGroup.children.forEach((c, i) => {
      c.rotation.z += dt * (0.4 + i * 0.35);
    });
    this.floatingTaxi.position.y = HELIPAD_Y + 34 + Math.sin(t * 1.4) * 1.1;
    this.floatingTaxi.rotation.y += dt * 0.25;
    this.floatingSuv.position.y = HELIPAD_Y + 8.5 + Math.cos(t * 1.1) * 0.85;
    this.chronoCompassGroup.rotation.y += dt * 9.5;
    this.roosterTalismanGroup.rotation.y += dt * 2.2;
    this.roosterTalismanGroup.position.y = HELIPAD_Y + 1.25 + Math.sin(t * 2.8) * 0.14;

    this.chopperMainRotor.rotation.y += dt * 24;
    this.chopperTailRotor.rotation.x += dt * 28;
    this.chopperGroup.position.y = HELIPAD_Y + 14 + Math.sin(t * 1.8) * 0.75;
    this.chopperBeam.rotation.z = Math.sin(t * 0.9) * 0.25;
    this.hvacBlades.rotation.y += dt * 16;

    // Proximity interactables (HVAC updraft, loot crates, medkit cabinet)
    for (const item of this.interactables) {
      if (item.cooldown > 0) item.cooldown = Math.max(0, item.cooldown - dt);
      if (item.destroyed || item.consumed) continue;
      const d = item.position.distanceTo(playerPos);
      if (item.kind === 'hvac' && d <= 2.4 && item.cooldown <= 0) {
        item.cooldown = 1.4;
        events.hvacLaunched = true;
      } else if (item.kind === 'crate' && d <= 2.35) {
        item.consumed = true;
        item.mesh.visible = false;
        events.lootedCrateCount++;
      } else if (item.kind === 'medkit' && d <= 2.35) {
        item.consumed = true;
        item.mesh.visible = false;
        events.healedFromCabinet = true;
      }
    }

    // Update projectiles (Bullet Time barrage + duel attacks)
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.active) continue;
      p.life -= dt;
      p.position.addScaledVector(p.velocity, dt);
      p.mesh.position.copy(p.position);
      if (p.kind === 'wave') {
        p.mesh.rotation.y += dt * 6;
      }

      if (p.parried && !this.kagemaruDefeated) {
        if (p.position.distanceTo(this.kagemaruPos.clone().add(new THREE.Vector3(0, 1.4, 0))) <= 2.1) {
          this.damageKagemaru(42, true);
          events.kagemaruParriedReturn = true;
          p.active = false;
          this.cityGroup.remove(p.mesh);
          this.projectiles.splice(i, 1);
          if (this.kagemaruHp <= 0 && !this.kagemaruDefeated) {
            this.kagemaruDefeated = true;
            events.kagemaruDefeatedNow = true;
          }
          continue;
        }
      } else if (!p.parried) {
        if (p.position.distanceTo(playerPos.clone().add(new THREE.Vector3(0, 1.0, 0))) <= 1.35) {
          events.kagemaruDamageDealtToPlayer += p.kind === 'wave' ? 14 : 9;
          p.active = false;
          this.cityGroup.remove(p.mesh);
          this.projectiles.splice(i, 1);
          continue;
        }
      }

      if (p.life <= 0) {
        this.cityGroup.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }

    // Update Iron-Shogun Kagemaru duel AI
    this.kagemaruGroup.visible = this.kagemaruVisible && !this.kagemaruDefeated;
    this.kagemaruShieldDome.visible = this.kagemaruShield > 0 && !this.kagemaruDefeated;
    this.kagemaruShieldDome.rotation.y += dt * 1.8;

    if (combatActive && !this.kagemaruDefeated && this.kagemaruVisible) {
      const toPlayer = playerPos.clone().sub(this.kagemaruPos);
      toPlayer.y = 0;
      const dist = toPlayer.length();
      if (dist > 0.05) {
        const targetYaw = Math.atan2(toPlayer.x, toPlayer.z);
        this.kagemaruYaw = targetYaw;
        this.kagemaruGroup.rotation.y = targetYaw;
      }

      if (this.kagemaruStaggerTimer > 0) {
        this.kagemaruStaggerTimer -= dt;
        this.kagemaruVisorMat.emissive.setHex(0xf59e0b);
        this.kagemaruLeftArm.rotation.x = -0.35;
        this.kagemaruRightArm.rotation.x = 0.25;
      } else {
        this.kagemaruVisorMat.emissive.setHex(0xff2a6d);

        // Move toward hero smoothly along helipad bounds
        if (dist > 3.1) {
          toPlayer.normalize();
          this.kagemaruPos.addScaledVector(toPlayer, dt * 6.8);
        }
        this.kagemaruPos.addScaledVector(this.kagemaruDashVel, dt);
        this.kagemaruDashVel.multiplyScalar(Math.max(0, 1 - 6 * dt));
        this.kagemaruPos.x = THREE.MathUtils.clamp(this.kagemaruPos.x, -19, 19);
        this.kagemaruPos.z = THREE.MathUtils.clamp(this.kagemaruPos.z, -19, 19);
        this.kagemaruPos.y = HELIPAD_Y;

        this.kagemaruAttackTimer -= dt;
        if (this.kagemaruTelegraphTimer > 0) {
          this.kagemaruTelegraphTimer -= dt;
          this.kagemaruRightArm.rotation.x = -2.2;
          if (this.kagemaruTelegraphTimer <= 0) {
            this.kagemaruSwingAnim = 0.35;
            if (dist <= 4.4) {
              events.kagemaruDamageDealtToPlayer += 18;
            } else {
              const dir = playerPos.clone().add(new THREE.Vector3(0, 1.1, 0)).sub(this.kagemaruPos.clone().add(new THREE.Vector3(0, 1.4, 0))).normalize();
              this.spawnProjectile(
                this.kagemaruPos.clone().add(new THREE.Vector3(0, 1.45, 0)),
                dir.multiplyScalar(23),
                dist > 9 ? 'wave' : 'dart'
              );
            }
          }
        } else if (this.kagemaruAttackTimer <= 0) {
          this.kagemaruTelegraphTimer = 0.65;
          this.kagemaruAttackTimer = 2.2 + Math.random() * 0.9;
          if (dist <= 5.5 && toPlayer.lengthSq() > 0.01) {
            this.kagemaruDashVel.copy(toPlayer.normalize().multiplyScalar(14));
          }
        } else if (this.kagemaruSwingAnim > 0) {
          this.kagemaruSwingAnim -= dt;
          this.kagemaruRightArm.rotation.x = 1.25;
        } else {
          this.kagemaruRightArm.rotation.x = -0.4 + Math.sin(t * 4) * 0.12;
          this.kagemaruLeftArm.rotation.x = -0.25 - Math.sin(t * 4) * 0.1;
        }
      }
      this.kagemaruGroup.position.copy(this.kagemaruPos);
    }

    // Update explosion rings & wall slide sparks
    for (const er of this.explosionRings) {
      if (!er.active) continue;
      er.life -= rawDt;
      if (er.life <= 0) {
        er.active = false;
        er.mesh.visible = false;
      } else {
        const p = 1 - er.life / 0.55;
        er.mesh.scale.setScalar(1 + p * 7.5);
        er.mat.opacity = (1 - p) * 0.9;
      }
    }
    for (const sp of this.wallSparkPool) {
      if (!sp.active) continue;
      sp.life -= rawDt;
      if (sp.life <= 0) {
        sp.active = false;
        sp.mesh.visible = false;
      } else {
        sp.mesh.position.addScaledVector(sp.vel, rawDt);
        sp.vel.y -= 18 * rawDt;
      }
    }

    return events;
  }

  public resetForReplay() {
    this.kagemaruHp = this.kagemaruMaxHp;
    this.kagemaruShield = this.kagemaruMaxShield;
    this.kagemaruStaggerTimer = 0;
    this.kagemaruAttackTimer = 1.8;
    this.kagemaruTelegraphTimer = 0;
    this.kagemaruDefeated = false;
    this.kagemaruVisible = true;
    this.kagemaruPos.set(0, HELIPAD_Y, -13.5);
    this.kagemaruGroup.position.copy(this.kagemaruPos);
    this.jammersAlive = 2;
    this.clearProjectiles();
    for (const item of this.interactables) {
      item.destroyed = false;
      item.consumed = false;
      item.hp = item.maxHp;
      item.mesh.visible = true;
    }
    this.respawnCoins();
  }

  public getSpawnPoint(): THREE.Vector3 {
    return new THREE.Vector3(0, HELIPAD_Y, 13.5);
  }

  public findBestShadowTraversalAnchor(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    maxDistance = 140
  ): { point: THREE.Vector3; distance: number; normal: THREE.Vector3; side: 'left' | 'right' } | null {
    const anchors = [
      this.gargoylePos.clone().add(new THREE.Vector3(0, 2.2, 0)),
      new THREE.Vector3(-18.5, HELIPAD_Y + 6.5, -10.5),
      new THREE.Vector3(21, HELIPAD_Y + 9.0, -21),
      new THREE.Vector3(34, HELIPAD_Y + 13.0, -14),
    ];
    let best: { point: THREE.Vector3; distance: number; normal: THREE.Vector3; side: 'left' | 'right' } | null = null;
    let bestScore = -Infinity;
    const rightVec = new THREE.Vector3().crossVectors(lookDir, new THREE.Vector3(0, 1, 0)).normalize();
    for (const a of anchors) {
      const toA = a.clone().sub(origin);
      const dist = toA.length();
      if (dist < 4 || dist > maxDistance) continue;
      const dot = toA.clone().normalize().dot(lookDir);
      if (dot > 0.1 && dot > bestScore) {
        bestScore = dot;
        const sideDot = toA.dot(rightVec);
        best = {
          point: a,
          distance: dist,
          normal: new THREE.Vector3(0, 1, 0),
          side: sideDot >= 0 ? 'right' : 'left',
        };
      }
    }
    return best;
  }

  public findZipTarget(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    maxDistance = 140
  ): { point: THREE.Vector3; distance: number; normal: THREE.Vector3; isRoof: boolean; roofY: number } | null {
    // Prioritize gargoyle anchor when player is below helipad or looking near west balcony
    const gargAnchor = this.gargoylePos.clone().add(new THREE.Vector3(2.8, 0.4, 0));
    const toGarg = gargAnchor.clone().sub(origin);
    const gargDist = toGarg.length();
    if (origin.y < HELIPAD_Y - 1.5 && gargDist <= maxDistance) {
      return {
        point: new THREE.Vector3(-17.5, HELIPAD_Y, 5.5),
        distance: gargDist,
        normal: new THREE.Vector3(0, 1, 0),
        isRoof: true,
        roofY: HELIPAD_Y,
      };
    }

    const ray = new THREE.Ray(origin, lookDir.clone().normalize());
    const hitPoint = new THREE.Vector3();
    for (const b of this.buildings) {
      const hit = ray.intersectBox(b.box, hitPoint);
      if (hit) {
        const dist = origin.distanceTo(hit);
        if (dist > 2 && dist < maxDistance) {
          return {
            point: new THREE.Vector3(hit.x, b.roofY, hit.z),
            distance: dist,
            normal: new THREE.Vector3(0, 1, 0),
            isRoof: true,
            roofY: b.roofY,
          };
        }
      }
    }
    return null;
  }

  public resolveCollision(
    pos: THREE.Vector3,
    prevPos: THREE.Vector3 = pos,
    radius = 0.65,
    height = 1.8
  ): WorldCollisionResult {
    const result: WorldCollisionResult = {
      pos: pos.clone(),
      wallNormal: null,
      isGrounded: false,
      roofY: null,
      vaultCandidate: null,
    };

    if (result.pos.y <= 0) {
      result.pos.y = 0;
      result.isGrounded = true;
    }

    for (const b of this.buildings) {
      const minX = b.box.min.x;
      const maxX = b.box.max.x;
      const minZ = b.box.min.z;
      const maxZ = b.box.max.z;
      const roofY = b.roofY;

      const onRoof =
        result.pos.x >= minX - 0.35 &&
        result.pos.x <= maxX + 0.35 &&
        result.pos.z >= minZ - 0.35 &&
        result.pos.z <= maxZ + 0.35;

      if (onRoof && prevPos.y >= roofY - 1.1 && result.pos.y <= roofY + 0.16) {
        result.pos.y = roofY;
        result.isGrounded = true;
        result.roofY = roofY;
      }

      if (result.pos.y < roofY - 0.1 && result.pos.y + height > b.box.min.y + 0.05) {
        const insideX = result.pos.x > minX - radius && result.pos.x < maxX + radius;
        const insideZ = result.pos.z > minZ - radius && result.pos.z < maxZ + radius;
        if (insideX && insideZ) {
          const dL = Math.abs(result.pos.x - (minX - radius));
          const dR = Math.abs(maxX + radius - result.pos.x);
          const dB = Math.abs(result.pos.z - (minZ - radius));
          const dF = Math.abs(maxZ + radius - result.pos.z);
          const m = Math.min(dL, dR, dB, dF);
          if (m === dL) {
            result.pos.x = minX - radius;
            result.wallNormal = new THREE.Vector3(-1, 0, 0);
          } else if (m === dR) {
            result.pos.x = maxX + radius;
            result.wallNormal = new THREE.Vector3(1, 0, 0);
          } else if (m === dB) {
            result.pos.z = minZ - radius;
            result.wallNormal = new THREE.Vector3(0, 0, -1);
          } else {
            result.pos.z = maxZ + radius;
            result.wallNormal = new THREE.Vector3(0, 0, 1);
          }
          result.roofY = roofY;
        }
      }
    }

    for (const obs of this.obstacles) {
      if (result.pos.y + height > obs.min.y && result.pos.y < obs.max.y) {
        const insideX = result.pos.x > obs.min.x - radius && result.pos.x < obs.max.x + radius;
        const insideZ = result.pos.z > obs.min.z - radius && result.pos.z < obs.max.z + radius;
        if (insideX && insideZ) {
          const topY = obs.max.y;
          if (prevPos.y >= topY - 0.3 && result.pos.y <= topY + 0.15) {
            result.pos.y = topY;
            result.isGrounded = true;
            result.roofY = topY;
          } else {
            const dL = Math.abs(result.pos.x - (obs.min.x - radius));
            const dR = Math.abs(obs.max.x + radius - result.pos.x);
            const dB = Math.abs(result.pos.z - (obs.min.z - radius));
            const dF = Math.abs(obs.max.z + radius - result.pos.z);
            const m = Math.min(dL, dR, dB, dF);
            if (m === dL) {
              result.pos.x = obs.min.x - radius;
              result.wallNormal = new THREE.Vector3(-1, 0, 0);
            } else if (m === dR) {
              result.pos.x = obs.max.x + radius;
              result.wallNormal = new THREE.Vector3(1, 0, 0);
            } else if (m === dB) {
              result.pos.z = obs.min.z - radius;
              result.wallNormal = new THREE.Vector3(0, 0, -1);
            } else {
              result.pos.z = obs.max.z + radius;
              result.wallNormal = new THREE.Vector3(0, 0, 1);
            }
          }
        }
      }
    }

    return result;
  }

  public sampleSurfaceHeight(worldX: number, worldZ: number, refY: number): number {
    for (const b of this.buildings) {
      if (
        worldX >= b.box.min.x - 0.1 &&
        worldX <= b.box.max.x + 0.1 &&
        worldZ >= b.box.min.z - 0.1 &&
        worldZ <= b.box.max.z + 0.1 &&
        Math.abs(b.roofY - refY) <= 1.2
      ) {
        return b.roofY;
      }
    }
    return refY;
  }

  public update(_dt: number, _playerPos: THREE.Vector3, _playerSpeed: number, _nightFactor: number) {
    // Main animated props are ticked inside updateChapter0() so Bullet Time / cutscene pauses sync cleanly
  }

  public updateCoins(dt: number, playerPos: THREE.Vector3): number {
    let picked = 0;
    const t = performance.now() * 0.003;
    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      if (!c.collected) {
        if (c.basePos.distanceTo(playerPos) < 2.2) {
          c.collected = true;
          picked++;
        }
      }
      if (c.collected) {
        this.coinDummy.scale.setScalar(0.0001);
      } else {
        this.coinDummy.position.set(c.basePos.x, c.basePos.y + Math.sin(t + c.phase) * 0.18, c.basePos.z);
        this.coinDummy.rotation.set(0, (this.coinDummy.rotation.y || c.phase) + dt * 2.5, 0);
        this.coinDummy.scale.setScalar(1);
      }
      this.coinDummy.updateMatrix();
      this.coinMesh.setMatrixAt(i, this.coinDummy.matrix);
    }
    this.coinMesh.instanceMatrix.needsUpdate = true;
    return picked;
  }

  public respawnCoins() {
    for (const c of this.coins) c.collected = false;
  }

  public notifyPedestrianThreat(_pos: THREE.Vector3, _radius?: number, _duration?: number) {
    // No pedestrians atop Shogun Spire during storm combat
  }

  public dispose() {
    this.texturesToDispose.forEach((tex) => tex.dispose());
    this.cityGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m?.dispose();
      }
    });
  }
}
