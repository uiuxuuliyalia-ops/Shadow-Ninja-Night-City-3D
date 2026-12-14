import * as THREE from 'three';
import type { AncientEastMaterialSet } from './AncientEastMaterials';
import type { BuildingData } from './CityGenerator';
import type { InspectSoundKind, WorldInspectPrompt } from './WorldTypes';
import { setUvRect } from './AncientEastMeshUtils';
import { soundEngine } from './SoundEngine';

interface InspectHotspot extends WorldInspectPrompt {
  pos: THREE.Vector3;
  radius: number;
  maxVerticalDelta: number;
  beaconRing?: THREE.Mesh;
  onInspect?: () => void;
}

type RoofBuilderFn = (
  w: number,
  d: number,
  y: number,
  opts?: {
    hasGoldFinials?: boolean;
    hasCornerBells?: boolean;
    hasFrontGable?: boolean;
    ridgeTrim?: THREE.Material;
  }
) => THREE.Group;

type AddBuildingFn = (
  cx: number,
  baseY: number,
  cz: number,
  w: number,
  h: number,
  d: number,
  roofY: number,
  isBridge?: boolean
) => void;

type KomainuFn = (x: number, y: number, z: number, rotY: number, scale?: number) => THREE.Group;
type ChestFn = (x: number, y: number, z: number, rotY: number, tier: 'common' | 'iron' | 'epic') => THREE.Group;
type ToroFn = (x: number, y: number, z: number) => THREE.Group;

export class AncientEastPhase5Builder {
  public group = new THREE.Group();

  private hotspots: InspectHotspot[] = [];
  private disposableGeoms: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  // Animated elements
  private chronoCrystal: THREE.Mesh | null = null;
  private chronoRingOuter: THREE.Mesh | null = null;
  private chronoRingInner: THREE.Mesh | null = null;
  private chronoShards: { mesh: THREE.Mesh; angle: number; baseY: number; rad: number }[] = [];
  private eastSampan: THREE.Group | null = null;
  private harborBuoys: { group: THREE.Group; phase: number }[] = [];
  private swayingTags: { mesh: THREE.Mesh; phase: number; amp: number }[] = [];

  // Interactive reaction states
  private rotatingWallPivot: THREE.Group | null = null;
  private rotatingWallTargetYaw = 0;
  private rotatingWallToggled = false;
  private himitsuLid: THREE.Mesh | null = null;
  private himitsuToggled = false;
  private sluiceLeverArm: THREE.Group | null = null;
  private sluiceToggled = false;
  private alarmBellGroup: THREE.Group | null = null;
  private alarmBellSwing = 0;
  private trapdoorLid: THREE.Group | null = null;
  private trapdoorOpen = false;
  private riftPulseTimer = 0;

  // Spatial audio & nightingale plank cooldown
  private nightingaleCooldown = 0;
  private windChimeTimer = 2.5;
  private activeZoneAmbient = false;

  constructor(
    private mats: AncientEastMaterialSet,
    private buildings: BuildingData[],
    private obstacles: THREE.Box3[],
    private addBuildingBox: AddBuildingFn,
    private buildRoof: RoofBuilderFn,
    private buildKomainu: KomainuFn,
    private buildChest: ChestFn,
    private buildToro: ToroFn
  ) {
    this.buildTempleRiftAndScrollSanctuary();
    this.buildSouthHarborPierAndFishMarket();
    this.buildFortressGalleriesAndRooftopParkour();
    this.buildManorAndArtisanInteriors();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeoms.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private registerHotspot(spec: {
    id: string;
    conceptId: number;
    titleKey: string;
    descKey: string;
    soundKind: InspectSoundKind;
    x: number;
    y: number;
    z: number;
    radius?: number;
    maxVerticalDelta?: number;
    markerY?: number;
    onInspect?: () => void;
  }) {
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.28, 0.42, 18));
    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.46,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(spec.x, spec.markerY ?? spec.y + 0.06, spec.z);
    this.group.add(ring);

    this.hotspots.push({
      id: spec.id,
      conceptId: spec.conceptId,
      titleKey: spec.titleKey,
      descKey: spec.descKey,
      soundKind: spec.soundKind,
      pos: new THREE.Vector3(spec.x, spec.y, spec.z),
      radius: spec.radius ?? 2.85,
      maxVerticalDelta: spec.maxVerticalDelta ?? 2.0,
      beaconRing: ring,
      onInspect: spec.onInspect,
    });
  }

  // ---------------------------------------------------------------------------
  // 1. TEMPLE COMPLEX, CHI MYSTICISM & CHRONO-RIFT PEDESTAL (#105, #59–#74, #36, #93, #104)
  // ---------------------------------------------------------------------------
  private buildTempleRiftAndScrollSanctuary() {
    // A. STONE CHRONO-RIFT PEDESTAL (#105) AT (-49, 0, -64.5)
    const rift = new THREE.Group();
    const step1 = new THREE.Mesh(new THREE.CylinderGeometry(3.25, 3.55, 0.28, 8), this.mats.mossyStone);
    step1.position.y = 0.14;
    step1.receiveShadow = true;
    const step2 = new THREE.Mesh(new THREE.CylinderGeometry(2.35, 2.6, 0.28, 8), this.mats.axialStone);
    step2.position.y = 0.42;
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.32, 1.35, 8), this.mats.ishigaki);
    plinth.position.y = 1.22;
    plinth.castShadow = true;
    const bronzeCap = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.05, 0.18, 8), this.mats.goldBronze);
    bronzeCap.position.y = 1.96;

    const runeDisc = new THREE.Mesh(new THREE.RingGeometry(1.5, 2.15, 24), this.mats.chiWaterGlow);
    runeDisc.rotation.x = -Math.PI / 2;
    runeDisc.position.y = 0.58;

    const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.72, 0), this.mats.chiCrystal);
    crystal.position.y = 3.25;
    this.chronoCrystal = crystal;

    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(1.38, 0.055, 8, 28), this.mats.goldBronze);
    ringOuter.position.y = 3.25;
    this.chronoRingOuter = ringOuter;

    const ringInner = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.045, 8, 24), this.mats.chiCrystal);
    ringInner.position.y = 3.25;
    this.chronoRingInner = ringInner;

    const riftCone = new THREE.Mesh(
      new THREE.CylinderGeometry(2.45, 1.05, 13.5, 18, 1, true),
      this.mats.chiLightCone
    );
    riftCone.position.y = 7.2;

    const riftPool = new THREE.Mesh(new THREE.CircleGeometry(4.2, 20), this.mats.lightPoolChi);
    riftPool.rotation.x = -Math.PI / 2;
    riftPool.position.y = 0.04;

    rift.add(step1, step2, plinth, bronzeCap, runeDisc, crystal, ringOuter, ringInner, riftCone, riftPool);

    // 4 floating temporal stone/jade shards orbiting the pedestal
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), this.mats.chiCrystal);
      shard.position.set(Math.cos(ang) * 1.65, 2.75 + (i % 2) * 0.45, Math.sin(ang) * 1.65);
      rift.add(shard);
      this.chronoShards.push({ mesh: shard, angle: ang, baseY: 2.75 + (i % 2) * 0.45, rad: 1.65 });
    }

    rift.position.set(-49, 0, -64.5);
    this.group.add(rift);
    this.obstacles.push(
      new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(-49, 1.1, -64.5), new THREE.Vector3(2.3, 2.2, 2.3))
    );
    this.registerHotspot({
      id: 'chrono_rift',
      conceptId: 105,
      titleKey: 'inspectChronoRiftTitle',
      descKey: 'inspectChronoRiftDesc',
      soundKind: 'rift',
      x: -49,
      y: 0.28,
      z: -61.8,
      radius: 3.1,
      markerY: 0.3,
      onInspect: () => {
        this.riftPulseTimer = 1.6;
      },
    });

    // Pair of Komainu Stone Guardians (#36) flanking the Chrono-Rift avenue
    this.group.add(this.buildKomainu(-45.8, 0, -60.2, -0.25, 0.92));
    this.group.add(this.buildKomainu(-52.2, 0, -60.2, 0.25, 0.92));

    // B. ELEMENTAL SCROLLS, ZODIAC TALISMANS & KUJI-IN ALTAR (#59–#74) AT (-44.5, 0, -56.0)
    const sanctum = new THREE.Group();
    const dais = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.22, 1.5), this.mats.axialStone);
    dais.position.y = 0.11;
    const altarTable = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.78, 1.05), this.mats.crimsonLacquer);
    altarTable.position.y = 0.61;
    const clothRunner = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.04, 0.85), this.mats.norenIndigo);
    clothRunner.position.y = 1.02;
    sanctum.add(dais, altarTable, clothRunner);

    // 4 Elemental Scrolls (#59–#64) resting on bronze racks
    const scrollMats = [
      this.mats.crimsonLacquer,
      this.mats.potionEmerald,
      this.mats.chiCrystal,
      this.mats.goldBronze,
    ];
    for (let i = 0; i < 4; i++) {
      const sx = -0.78 + i * 0.38;
      const scrollRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 8), scrollMats[i]);
      scrollRoll.rotation.x = Math.PI / 2;
      scrollRoll.position.set(sx, 1.1, -0.1);
      const endCapF = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.05, 8), this.mats.goldBronze);
      endCapF.rotation.x = Math.PI / 2;
      endCapF.position.set(sx, 1.1, 0.12);
      sanctum.add(scrollRoll, endCapF);
    }

    // Octagonal Jade Zodiac Talismans (#65–#71) & Kuji-in Prayer Beads (#72)
    for (let j = 0; j < 2; j++) {
      const talisman = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.06, 8), this.mats.chiCrystal);
      talisman.rotation.x = Math.PI / 2 - 0.3;
      talisman.position.set(0.62 + j * 0.34, 1.18, 0.12);
      sanctum.add(talisman);
    }
    const kujiBeads = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.032, 6, 14), this.mats.lacquerBlack);
    kujiBeads.rotation.x = Math.PI / 2;
    kujiBeads.position.set(0.78, 1.06, -0.22);
    sanctum.add(kujiBeads);

    // Bamboo Ofuda Seal Arch (#74) framing the rear of the altar
    for (const bx of [-1.15, 1.15]) {
      const bPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.35, 6), this.mats.bamboo);
      bPost.position.set(bx, 1.28, -0.48);
      sanctum.add(bPost);
    }
    const bTop = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.55, 6), this.mats.bamboo);
    bTop.rotation.z = Math.PI / 2;
    bTop.position.set(0, 2.38, -0.48);
    sanctum.add(bTop);
    for (const ox of [-0.72, -0.24, 0.24, 0.72]) {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.54), this.mats.parchment);
      strip.position.set(ox, 2.04, -0.46);
      sanctum.add(strip);
      this.swayingTags.push({ mesh: strip, phase: ox * 3.1, amp: 0.12 });
    }

    sanctum.position.set(-44.5, 0, -56.0);
    sanctum.rotation.y = -0.32;
    this.group.add(sanctum);
    this.registerHotspot({
      id: 'chi_scrolls_ofuda',
      conceptId: 74,
      titleKey: 'inspectChiScrollsTitle',
      descKey: 'inspectChiScrollsDesc',
      soundKind: 'scroll',
      x: -44.2,
      y: 0,
      z: -54.5,
      radius: 2.7,
    });

    // C. HIDDEN LACQUERED SCROLL COFFER BEHIND DRAGON PAGODA (#93) AT (0, 1.0, -58.0)
    const rearCoffer = this.buildChest(0, 1.0, -58.0, Math.PI, 'epic');
    this.group.add(rearCoffer);
    for (const lx of [-1.45, 1.45]) {
      const miniToro = this.buildToro(lx, 0, -59.5);
      miniToro.scale.setScalar(0.75);
      this.group.add(miniToro);
    }
    this.registerHotspot({
      id: 'pagoda_scroll_coffer',
      conceptId: 93,
      titleKey: 'inspectPagodaCofferTitle',
      descKey: 'inspectPagodaCofferDesc',
      soundKind: 'gong',
      x: 0,
      y: 1.0,
      z: -58.6,
      radius: 2.8,
      markerY: 1.05,
    });

    // D. SHŌRŌ TEMPLE BELL WIND CHIMES (FURIN) & INSPECT POINT (-18, 0, -43.0)
    for (const fx of [-2.15, 2.15]) {
      const bellCap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), this.mats.copperAlembic);
      bellCap.position.set(-18 + fx, 4.7, -43.5);
      const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.48), this.mats.shidePaper);
      tag.position.set(-18 + fx, 4.35, -43.5);
      this.group.add(bellCap, tag);
      this.swayingTags.push({ mesh: tag, phase: fx * 1.7, amp: 0.18 });
    }
    this.registerHotspot({
      id: 'shoro_bell_inspection',
      conceptId: 39,
      titleKey: 'inspectShoroBellTitle',
      descKey: 'inspectShoroBellDesc',
      soundKind: 'gong',
      x: -18,
      y: 0,
      z: -42.5,
      radius: 2.75,
    });

    // E. STRATEGIST WAR TABLE CLAN ENHANCEMENTS (#104) AT (20, 0, -39)
    const warProps = new THREE.Group();
    for (const [cx, cz, isChi] of [
      [-0.65, -0.35, true],
      [0.15, 0.35, false],
      [0.72, -0.25, false],
      [-0.25, 0.22, true],
    ] as [number, number, boolean][]) {
      const token = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.1, 0.16, 6),
        isChi ? this.mats.chiCrystal : this.mats.goldBronze
      );
      token.position.set(cx, 1.12, cz);
      warProps.add(token);
    }
    const candleBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.16, 8), this.mats.goldBronze);
    candleBase.position.set(-1.1, 1.12, 0.52);
    const candleFlame = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.18, 6), this.mats.amberFlame);
    candleFlame.position.set(-1.1, 1.28, 0.52);
    const scrollHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.72, 8), this.mats.crimsonLacquer);
    scrollHolder.position.set(1.25, 1.38, -0.45);
    warProps.add(candleBase, candleFlame, scrollHolder);
    warProps.position.set(20, 0, -39);
    this.group.add(warProps);
    this.registerHotspot({
      id: 'war_table_strategist',
      conceptId: 104,
      titleKey: 'inspectWarTableTitle',
      descKey: 'inspectWarTableDesc',
      soundKind: 'scroll',
      x: 20,
      y: 0,
      z: -36.2,
      radius: 2.8,
    });
  }

  // ---------------------------------------------------------------------------
  // 2. SOUTH HARBOR PIER & FISH MARKET ACROSS THE BRIDGE (#23–#26, #37, #91, #98, #99, #102)
  // ---------------------------------------------------------------------------
  private buildSouthHarborPierAndFishMarket() {
    // A. CANAL SLUICE GATEHOUSE & LEVER MECHANISM (#102) AT (-9.5, 0, 42.6)
    const sluice = new THREE.Group();
    const sBase = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 1.8), this.mats.ishigaki);
    sBase.position.y = 0.175;
    for (const px of [-0.95, 0.95]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.2, 0.34), this.mats.cedar);
      post.position.set(px, 1.25, 0);
      sluice.add(post);
    }
    const header = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 0.42), this.mats.cedar);
    header.position.y = 2.32;
    const ironWheel = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 6, 12), this.mats.forgedIron);
    ironWheel.position.set(0, 1.45, 0.25);
    const leverPivot = new THREE.Group();
    const leverStick = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 1.35, 6), this.mats.cedar);
    leverStick.position.y = 0.65;
    const leverKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), this.mats.goldBronze);
    leverKnob.position.y = 1.32;
    leverPivot.add(leverStick, leverKnob);
    leverPivot.position.set(0.65, 0.38, 0.65);
    leverPivot.rotation.x = 0.38;
    this.sluiceLeverArm = leverPivot;
    sluice.add(sBase, header, ironWheel, leverPivot);
    sluice.position.set(-9.5, 0, 42.6);
    this.group.add(sluice);
    this.obstacles.push(
      new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(-9.5, 1.1, 42.6), new THREE.Vector3(2.4, 2.2, 1.6))
    );
    this.registerHotspot({
      id: 'south_sluice_lever',
      conceptId: 102,
      titleKey: 'inspectSluiceLeverTitle',
      descKey: 'inspectSluiceLeverDesc',
      soundKind: 'mechanism',
      x: -9.5,
      y: 0,
      z: 44.4,
      radius: 2.75,
      onInspect: () => {
        this.sluiceToggled = !this.sluiceToggled;
        if (this.sluiceLeverArm) {
          this.sluiceLeverArm.rotation.x = this.sluiceToggled ? -0.45 : 0.38;
        }
      },
    });

    // B. WEST COVERED FISH & SEAFOOD MARKET STALLS (#26, #37) AT (-18.5, 0, 50.5) & (-18.5, 0, 58.5)
    const fishMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7dd3fc, metalness: 0.45, roughness: 0.35 })
    );
    const fishFinMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.3, roughness: 0.45 })
    );

    const buildMarketStall = (
      x: number,
      z: number,
      rotY: number,
      isFishStall: boolean,
      bannerColor: THREE.Material
    ) => {
      const stall = new THREE.Group();
      for (const px of [-2.2, 2.2]) {
        for (const pz of [-1.25, 1.25]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 3.05, 6), this.mats.cedar);
          post.position.set(px, 1.52, pz);
          stall.add(post);
        }
      }
      const counter = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.92, 1.35), this.mats.cedar);
      counter.position.set(0, 0.46, 0.42);
      const awning = new THREE.Mesh(new THREE.BoxGeometry(5.0, 0.18, 3.2), bannerColor);
      awning.position.set(0, 3.05, 0);
      awning.rotation.x = 0.14;
      const topThatch = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.22, 3.0), this.mats.hay);
      topThatch.position.set(0, 3.22, 0);
      topThatch.rotation.x = 0.14;
      const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.48, 8), this.mats.amberFlame);
      lan.position.set(1.85, 2.55, 1.15);
      stall.add(counter, awning, topThatch, lan);

      if (isFishStall) {
        // Sloped wooden ice/fish display trays + silver fish models + hanging dried fish rack (#37)
        const tray = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.12, 0.95), this.mats.cedar);
        tray.position.set(0, 0.98, 0.45);
        tray.rotation.x = 0.12;
        stall.add(tray);
        for (let f = 0; f < 5; f++) {
          const fx = -1.25 + f * 0.62;
          const fish = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), f % 2 === 0 ? fishMat : fishFinMat);
          fish.scale.set(0.65, 0.55, 2.1);
          fish.position.set(fx, 1.08, 0.46);
          fish.rotation.y = (f % 2 === 0 ? 1 : -1) * 0.22;
          stall.add(fish);
        }
        // Hanging dried fish rack beam under canopy eaves (#37)
        const rackBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 3.6, 5), this.mats.bamboo);
        rackBar.rotation.z = Math.PI / 2;
        rackBar.position.set(0, 2.65, 1.28);
        stall.add(rackBar);
        for (let df = -1.3; df <= 1.31; df += 0.52) {
          const dryFish = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.44, 5), this.mats.hay);
          dryFish.position.set(df, 2.38, 1.28);
          stall.add(dryFish);
        }
      } else {
        // Rolled colorful silk bolts, rice sacks & ceramic spice jars
        for (let r = 0; r < 3; r++) {
          const bolt = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.14, 0.92, 8),
            r % 2 === 0 ? this.mats.crimsonLacquer : this.mats.norenIndigo
          );
          bolt.rotation.z = Math.PI / 2;
          bolt.position.set(-1.1 + r * 1.0, 1.06, 0.45);
          stall.add(bolt);
        }
        const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.52, 8), this.mats.ceramicClay);
        jar.position.set(1.45, 1.18, 0.42);
        stall.add(jar);
      }

      stall.position.set(x, 0, z);
      stall.rotation.y = rotY;
      this.group.add(stall);
      this.addBuildingBox(x, 0, z, 4.4, 3.25, 3.0, 3.25);
    };

    buildMarketStall(-18.5, 50.5, Math.PI / 2, true, this.mats.norenIndigo);
    buildMarketStall(-18.5, 58.5, Math.PI / 2, true, this.mats.clanBanner);
    buildMarketStall(17.5, 54.0, -Math.PI / 2, false, this.mats.clanBanner);
    buildMarketStall(17.5, 61.5, -Math.PI / 2, false, this.mats.norenIndigo);

    this.registerHotspot({
      id: 'fish_market_stalls',
      conceptId: 37,
      titleKey: 'inspectFishMarketTitle',
      descKey: 'inspectFishMarketDesc',
      soundKind: 'harbor_bell',
      x: -15.4,
      y: 0,
      z: 51.0,
      radius: 2.9,
    });

    // C. NEW EAST MOSSY SMUGGLERS' PIER (#25), CRANE (#24) & MOORED SAMPAN (#23)
    // Pier surface spans x ∈ [11.5..19.5], z ∈ [33.5..43.2], deck top y = 0.525
    const eastPier = new THREE.Group();
    const eDeck = new THREE.Mesh(new THREE.BoxGeometry(8.0, 0.25, 9.7), this.mats.cedar);
    eDeck.position.set(0, 0.4, 0);
    eDeck.receiveShadow = true;
    eastPier.add(eDeck);
    for (const px of [-3.6, 0, 3.6]) {
      for (const pz of [-4.4, 0, 4.4]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 2.3, 8), this.mats.moss);
        piling.position.set(px, -0.45, pz);
        eastPier.add(piling);
      }
    }
    const pierLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.46, 8), this.mats.amberFlame);
    pierLantern.position.set(-3.4, 1.75, -4.3);
    const pierPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.5, 6), this.mats.cedar);
    pierPost.position.set(-3.4, 1.1, -4.3);
    eastPier.add(pierLantern, pierPost);
    eastPier.position.set(15.5, 0, 38.35);
    this.group.add(eastPier);

    // Harbor Timber Jib Crane (#24) on East Pier (18.2, 0.525, 41.2)
    const crane = new THREE.Group();
    const cMast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 5.2, 8), this.mats.cedar);
    cMast.position.y = 2.6;
    const cBoom = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 4.4), this.mats.cedar);
    cBoom.position.set(0, 4.6, -1.7);
    cBoom.rotation.x = 0.28;
    const cRope = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 5), this.mats.shimenawaRope);
    cRope.position.set(0, 3.85, -3.5);
    const cCrate = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.95, 1.05), this.mats.burlap);
    cCrate.position.set(0, 2.45, -3.5);
    crane.add(cMast, cBoom, cRope, cCrate);
    crane.position.set(18.2, 0.525, 41.2);
    this.group.add(crane);

    // Moored Cargo Sampan (#23) at (14.6, -0.45, 31.4)
    const sampan = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.48, 6.2), this.mats.cedar);
    const canopy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 0.95, 2.4, 10, 1, true, 0, Math.PI),
      this.mats.burlap
    );
    canopy.rotation.set(0, Math.PI / 2, Math.PI / 2);
    canopy.position.set(0, 0.45, 0.2);
    const bowLamp = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), this.mats.amberFlame);
    bowLamp.position.set(0, 0.85, 2.75);
    const cargoSack = new THREE.Mesh(new THREE.DodecahedronGeometry(0.42, 0), this.mats.burlap);
    cargoSack.position.set(0.2, 0.45, -1.6);
    sampan.add(hull, canopy, bowLamp, cargoSack);
    sampan.position.set(14.6, -0.45, 31.4);
    sampan.rotation.y = 0.22;
    this.eastSampan = sampan;
    this.group.add(sampan);

    // D. SMUGGLERS' TRAPDOOR HATCH, FIREWORKS CRATES (#98), AMPHORAS (#99) & CHEST (#91) AT (18.8, 0, 46.0)
    const smugglerDock = new THREE.Group();
    const timberPad = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.14, 3.8), this.mats.cedar);
    timberPad.position.y = 0.07;
    const hatchGroup = new THREE.Group();
    const hatchDoor = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 1.55), this.mats.lacquerBlack);
    hatchDoor.position.set(0, 0.06, 0.77);
    const hatchRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 5, 10), this.mats.forgedIron);
    hatchRing.rotation.x = Math.PI / 2;
    hatchRing.position.set(0, 0.14, 1.3);
    hatchGroup.add(hatchDoor, hatchRing);
    hatchGroup.position.set(-0.6, 0.12, -0.78);
    this.trapdoorLid = hatchGroup;

    // Secret Chi chalk symbol beside trapdoor
    const hatchGlow = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.45, 6), this.mats.chiWaterGlow);
    hatchGlow.rotation.x = -Math.PI / 2;
    hatchGlow.position.set(-0.6, 0.15, 0.98);

    // Fireworks Crates (#98) with red paper rockets protruding
    const fwCrate = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 0.95), this.mats.cedar);
    fwCrate.position.set(1.25, 0.56, -0.45);
    for (let rk = 0; rk < 4; rk++) {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.55, 6), this.mats.crimsonLacquer);
      tube.position.set(1.0 + rk * 0.16, 1.05, -0.45);
      tube.rotation.z = (rk - 1.5) * 0.14;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 6), this.mats.goldBronze);
      cone.position.set(1.0 + rk * 0.16 - Math.sin((rk - 1.5) * 0.14) * 0.3, 1.36, -0.45);
      smugglerDock.add(tube, cone);
    }
    // Group of oil amphoras (#99)
    for (const [ax, az] of [
      [-1.75, -1.05],
      [-1.35, -1.25],
      [1.45, 0.85],
    ]) {
      const amp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.78, 8), this.mats.ceramicClay);
      amp.position.set(ax, 0.52, az);
      smugglerDock.add(amp);
    }
    smugglerDock.add(timberPad, hatchGroup, hatchGlow, fwCrate, this.buildChest(1.15, 0.14, 0.95, -0.5, 'common'));
    smugglerDock.position.set(18.8, 0, 46.0);
    this.group.add(smugglerDock);

    this.registerHotspot({
      id: 'smugglers_hatch',
      conceptId: 98,
      titleKey: 'inspectSmugglersHatchTitle',
      descKey: 'inspectSmugglersHatchDesc',
      soundKind: 'mechanism',
      x: 18.2,
      y: 0,
      z: 47.4,
      radius: 2.9,
      onInspect: () => {
        this.trapdoorOpen = !this.trapdoorOpen;
        if (this.trapdoorLid) {
          this.trapdoorLid.rotation.x = this.trapdoorOpen ? -0.95 : 0;
        }
      },
    });

    // E. CANAL FLOATING LANTERN BUOYS (#29) & QUAY STONE BOLLARDS
    const buoyCoords: [number, number][] = [
      [-26, 26.5],
      [-8, 35.5],
      [8.5, 27.5],
      [25, 34.5],
    ];
    buoyCoords.forEach(([bx, bz], idx) => {
      const buoy = new THREE.Group();
      const raft = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.72, 0.18, 8), this.mats.cedar);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.35, 6), this.mats.cedar);
      pole.position.y = 0.72;
      const glow = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.44, 8), this.mats.amberFlame);
      glow.position.y = 1.42;
      buoy.add(raft, pole, glow);
      buoy.position.set(bx, -0.42, bz);
      this.group.add(buoy);
      this.harborBuoys.push({ group: buoy, phase: idx * 1.4 });
    });

    // Quay mooring bollards along south embankment z = 42.3
    for (const qx of [-27, -11, 10.5, 22.5]) {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.72, 8), this.mats.ishigaki);
      bollard.position.set(qx, 0.36, 42.3);
      this.group.add(bollard);
    }
  }

  // ---------------------------------------------------------------------------
  // 3. FORTRESS DEFENDER GALLERIES, STAIRS, PARKOUR BRIDGES & ROOFTOP ROUTES (#7, #12, #15, #18, #34, #38, #39)
  // ---------------------------------------------------------------------------
  private buildFortressGalleriesAndRooftopParkour() {
    // A. TWO CLIMBABLE DEFENDER STAIRCASES UP TO THE FORTRESS WALL (-24 & +24, z = -65..-74)
    const stairXs = [-24, 24];
    for (const sx of stairXs) {
      const stepsCount = 10;
      const startZ = -65.0;
      const endZ = -74.0;
      for (let i = 0; i < stepsCount; i++) {
        const u = (i + 0.5) / stepsCount;
        const sy = u * 7.4;
        const sz = THREE.MathUtils.lerp(startZ, endZ, u);
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.34, 1.05), this.mats.cedar);
        stepMesh.position.set(sx, sy - 0.17, sz);
        this.group.add(stepMesh);
        this.addBuildingBox(sx, sy - 0.34, sz, 3.2, 0.34, 1.05, sy, true);
      }
      // Side stringer beams & posts
      for (const side of [-1.55, 1.55]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 11.4), this.mats.cedar);
        rail.position.set(sx + side, 4.1, -69.5);
        rail.rotation.x = Math.atan2(7.4, 9.0);
        const support = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 6.8, 6), this.mats.cedar);
        support.position.set(sx + side, 3.4, -73.0);
        this.group.add(rail, support);
      }
    }

    // Wooden arrow quiver barrels & archer shields along wall catwalk (y = 7.52, z = -75.0)
    for (const ax of [-32, -16, 16, 32]) {
      const shield = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.15, 0.14), this.mats.cedar);
      shield.position.set(ax, 8.1, -74.8);
      const quiver = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.16, 0.72, 7), this.mats.burlap);
      quiver.position.set(ax + 1.15, 7.88, -75.3);
      this.group.add(shield, quiver);
    }

    // B. ALARM BELL STAND (#39) ON FORTRESS WALL GALLERY AT (-42, 7.52, -74.8)
    const bellStand = new THREE.Group();
    for (const bx of [-0.75, 0.75]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.35, 0.16), this.mats.cedar);
      post.position.set(bx, 1.17, 0);
      bellStand.add(post);
    }
    const cross = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.18, 0.22), this.mats.cedar);
    cross.position.y = 2.3;
    const bellPivot = new THREE.Group();
    const alarmBell = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 0.65, 10), this.mats.goldBronze);
    alarmBell.position.y = -0.35;
    bellPivot.add(alarmBell);
    bellPivot.position.set(0, 2.22, 0);
    this.alarmBellGroup = bellPivot;
    bellStand.add(cross, bellPivot);
    bellStand.position.set(-42, 7.52, -74.8);
    this.group.add(bellStand);
    this.registerHotspot({
      id: 'fortress_alarm_bell',
      conceptId: 39,
      titleKey: 'inspectAlarmBellTitle',
      descKey: 'inspectAlarmBellDesc',
      soundKind: 'gong',
      x: -42,
      y: 7.52,
      z: -75.6,
      radius: 2.9,
      markerY: 7.58,
      onInspect: () => {
        this.alarmBellSwing = 2.6;
      },
    });

    // C. TWO OVERHEAD COVERED TIMBER PARKOUR BRIDGES (#15) (walk-under + run-on-top!)
    const bridgeSpecs: [number, number, number, number, number][] = [
      // [x, deckY, z, w, d]
      [30.5, 5.4, -13.5, 3.2, 11.4], // East House (28,-24) -> Manor Yasiki (34,-2)
      [-23.5, 5.1, -34.0, 3.2, 12.6], // Tavern (-28,-22) -> Bell Pavilion (-18,-46)
    ];
    for (const [bx, by, bz, bw, bd] of bridgeSpecs) {
      const ob = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.28, bd), this.mats.cedar);
      deck.position.y = by;
      const gallery = new THREE.Mesh(new THREE.BoxGeometry(bw - 0.3, 2.1, bd - 0.4), this.mats.shoji);
      gallery.position.y = by + 1.15;
      for (let pz = -bd * 0.4; pz <= bd * 0.4 + 0.1; pz += bd * 0.4) {
        for (const px of [-bw * 0.44, bw * 0.44]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.3, 0.2), this.mats.cedar);
          post.position.set(px, by + 1.15, pz);
          ob.add(post);
        }
      }
      const roof = this.buildRoof(bw + 0.9, bd + 0.6, by + 2.25, { ridgeTrim: this.mats.cedar });
      ob.add(deck, gallery, roof);
      ob.position.set(bx, 0, bz);
      this.group.add(ob);
      this.addBuildingBox(bx, by - 0.1, bz, bw + 0.4, 3.4, bd, by + 3.25, true);
    }

    // D. THREE NEW BAMBOO SCAFFOLDINGS (#12) (walkable top platforms for parkour)
    const scaffs: { x: number; z: number; w: number; h: number; d: number }[] = [
      { x: 25.2, z: -3.5, w: 3.2, h: 5.5, d: 6.2 }, // West flank of Noble Manor Yasiki
      { x: 37.5, z: -72.0, w: 6.4, h: 7.5, d: 2.5 }, // East Fortress Wall climb
      { x: -25.8, z: 56.5, w: 3.0, h: 5.4, d: 6.4 }, // South Harbor Market rooftop access
    ];
    for (const sc of scaffs) {
      const sg = new THREE.Group();
      for (const px of [-sc.w * 0.42, sc.w * 0.42]) {
        for (const pz of [-sc.d * 0.42, 0, sc.d * 0.42]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, sc.h + 0.6, 7), this.mats.bamboo);
          pole.position.set(px, (sc.h + 0.6) / 2, pz);
          const knot = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 4, 8), this.mats.shimenawaRope);
          knot.rotation.x = Math.PI / 2;
          knot.position.set(px, sc.h - 0.08, pz);
          sg.add(pole, knot);
        }
      }
      for (let k = -sc.d * 0.35; k <= sc.d * 0.36; k += 0.65) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(sc.w, 0.16, 0.46), this.mats.cedar);
        plank.position.set(0, sc.h, k);
        sg.add(plank);
      }
      sg.position.set(sc.x, 0, sc.z);
      this.group.add(sg);
      this.addBuildingBox(sc.x, sc.h - 0.4, sc.z, sc.w, 0.6, sc.d, sc.h, true);
    }

    // E. THREE NEW OVERHEAD CLOTHESLINE TIGHTROPES (#34) (walkable narrow catwalk ropes!)
    const clotheslines: { x: number; y: number; z: number; len: number; alongX: boolean }[] = [
      { x: 0, y: 6.2, z: 56.0, len: 30.0, alongX: true }, // Across South Fish/Spice Market Avenue
      { x: 29.0, y: 6.6, z: -13.5, len: 10.0, alongX: true }, // East alley rope
      { x: -26.0, y: 5.8, z: -6.0, len: 12.0, alongX: false }, // Tavern to Forge/West House alley
    ];
    for (const cl of clotheslines) {
      const span = new THREE.Group();
      const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, cl.len, 6), this.mats.shimenawaRope);
      rope.rotation.z = cl.alongX ? Math.PI / 2 : 0;
      rope.rotation.x = cl.alongX ? 0 : Math.PI / 2;
      rope.position.y = cl.y;
      span.add(rope);
      const sheetCount = Math.max(3, Math.floor(cl.len / 3.6));
      for (let i = 0; i < sheetCount; i++) {
        const offset = -cl.len * 0.38 + (i / Math.max(1, sheetCount - 1)) * cl.len * 0.76;
        const sheet = new THREE.Mesh(
          new THREE.PlaneGeometry(1.15, 1.55),
          i % 2 === 0 ? this.mats.norenIndigo : this.mats.shidePaper
        );
        if (cl.alongX) {
          sheet.position.set(offset, cl.y - 0.85, 0);
        } else {
          sheet.rotation.y = Math.PI / 2;
          sheet.position.set(0, cl.y - 0.85, offset);
        }
        span.add(sheet);
        this.swayingTags.push({ mesh: sheet, phase: i * 1.1 + cl.x * 0.1, amp: 0.08 });
      }
      span.position.set(cl.x, 0, cl.z);
      this.group.add(span);
      this.addBuildingBox(
        cl.x,
        cl.y - 0.35,
        cl.z,
        cl.alongX ? cl.len : 1.1,
        0.5,
        cl.alongX ? 1.1 : cl.len,
        cl.y,
        true
      );
    }

    // F. CLAN SILK BANNERS (#38) & ROOFTOP PIGEON LOFT SCROLLS (#18)
    for (const [bx, by, bz] of [
      [-15.5, 4.6, 46.5],
      [15.5, 4.6, 46.5],
      [34, 12.6, 4.2],
      [-28, 10.6, -16.8],
    ]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.6, 6), this.mats.bamboo);
      pole.position.set(bx, by + 1.8, bz);
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 2.4), this.mats.clanBanner);
      banner.position.set(bx, by + 2.1, bz + 0.12);
      this.group.add(pole, banner);
      this.swayingTags.push({ mesh: banner, phase: bx * 0.4, amp: 0.07 });
    }

    // Extra Scout Pigeon Loft cipher tube stand & lantern atop Artisan House (28, 0, -24, roofY = 9.5)
    const loftTubeRack = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.45, 0.45), this.mats.crimsonLacquer);
    loftTubeRack.position.set(29.8, 9.72, -25.4);
    const loftLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.4, 8), this.mats.amberFlame);
    loftLantern.position.set(30.6, 10.6, -24.5);
    this.group.add(loftTubeRack, loftLantern);
    this.registerHotspot({
      id: 'rooftop_pigeon_loft',
      conceptId: 18,
      titleKey: 'inspectPigeonLoftTitle',
      descKey: 'inspectPigeonLoftDesc',
      soundKind: 'scroll',
      x: 30.2,
      y: 9.5,
      z: -24.6,
      radius: 3.1,
      maxVerticalDelta: 2.3,
      markerY: 9.56,
    });
  }

  // ---------------------------------------------------------------------------
  // 4. OPEN NOBLE MANOR YASIKI INTERIOR (#3, #13, #14, #94, #101) & ARTISAN VERANDAS (#1)
  // ---------------------------------------------------------------------------
  private buildManorAndArtisanInteriors() {
    // A. NOBLE MANOR YASIKI (34, 0, -2) OPEN GROUND-FLOOR VERANDA & SHINOBI SECRETS (y = 0.95)
    // Walkable stepped stone/cedar approach from front (+Z, z = 4.0..5.6)
    this.obstacles.push(
      new THREE.Box3(new THREE.Vector3(31.8, 0, 4.7), new THREE.Vector3(36.2, 0.36, 5.65)),
      new THREE.Box3(new THREE.Vector3(32.0, 0, 3.95), new THREE.Vector3(36.0, 0.68, 4.75)),
      // Main walkable veranda & interior tatami floor (topY = 0.95)
      new THREE.Box3(new THREE.Vector3(27.0, 0, -8.0), new THREE.Vector3(41.0, 0.95, 4.0)),
      // Rear, West, and East ground-floor structural walls (y = 0.95..5.2)
      new THREE.Box3(new THREE.Vector3(27.0, 0.95, -8.0), new THREE.Vector3(41.0, 5.2, -7.2)),
      new THREE.Box3(new THREE.Vector3(27.0, 0.95, -7.2), new THREE.Vector3(27.8, 5.2, 4.0)),
      new THREE.Box3(new THREE.Vector3(40.2, 0.95, -7.2), new THREE.Vector3(41.0, 5.2, 4.0))
    );

    const manorInterior = new THREE.Group();
    // Tatami interior floor mats + gold/pine mural along back wall + hanging kakemono scroll
    const tatami = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.08, 9.6), this.mats.tatamiMat);
    tatami.position.set(0, 0.99, -0.6);
    tatami.receiveShadow = true;

    const backMuralGeo = this.trackGeo(setUvRect(new THREE.PlaneGeometry(5.6, 3.2), 0.5, 0, 1, 0.5));
    const backMural = new THREE.Mesh(backMuralGeo, this.mats.fusumaMuralAtlas);
    backMural.position.set(0, 2.85, -5.18);
    const leftMuralGeo = this.trackGeo(setUvRect(new THREE.PlaneGeometry(4.4, 3.0), 0, 0.5, 0.5, 1));
    const leftMural = new THREE.Mesh(leftMuralGeo, this.mats.fusumaMuralAtlas);
    leftMural.rotation.y = Math.PI / 2;
    leftMural.position.set(-6.12, 2.8, -0.8);
    const manorScroll = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.1), this.mats.kakemonoScroll);
    manorScroll.position.set(-3.8, 3.1, -5.15);

    // Warm interior ceiling lanterns
    for (const lx of [-3.4, 3.4]) {
      const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.6, 10), this.mats.amberFlame);
      lan.position.set(lx, 4.35, 0.6);
      manorInterior.add(lan);
    }

    // Samurai Weapon Rack (#96) on West Veranda
    const wRack = new THREE.Group();
    for (const rx of [-0.65, 0.65]) {
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.35, 0.25), this.mats.lacquerBlack);
      up.position.set(rx, 0.67, 0);
      wRack.add(up);
    }
    const katana = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.05, 0.08), this.mats.chiCrystal);
    katana.position.set(0, 0.92, 0.08);
    const boStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.75, 6), this.mats.cedar);
    boStaff.rotation.z = Math.PI / 2;
    boStaff.position.set(0, 0.55, 0.08);
    wRack.add(katana, boStaff);
    wRack.position.set(-4.2, 1.03, 2.4);
    wRack.rotation.y = 0.2;

    // 1. NIGHTINGALE FLOOR PLANK ("UGUISUBARI") (#14) AT (34, 1.03, 1.5)
    const plank = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.05, 0.85), this.mats.cedar);
    plank.position.set(0, 1.03, 3.5);
    const bracketL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, 0.9), this.mats.goldBronze);
    bracketL.position.set(-1.95, 1.04, 3.5);
    const bracketR = bracketL.clone();
    bracketR.position.x = 1.95;

    // 2. FLOORBOARD SECRET STASH (#101) WITH GLOWING CHI EYE MARK AT (31.2, 1.03, -4.6)
    const stashBoard = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.95), this.mats.lacquerBlack);
    stashBoard.position.set(-2.8, 1.03, -2.6);
    const stashRune = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.27, 6), this.mats.chiWaterGlow);
    stashRune.rotation.x = -Math.PI / 2;
    stashRune.position.set(-2.8, 1.07, -2.6);

    // 3. HIMITSU-BAKO PUZZLE BOX (#94) ON LACQUER TABLE + VAULT CHEST (#92) AT (36.5, 1.03, -5.0)
    const lowTable = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.42, 0.95), this.mats.lacquerBlack);
    lowTable.position.set(2.4, 1.24, -3.1);
    const puzzleBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.24, 0.34), this.mats.goldBronze);
    puzzleBox.position.set(2.25, 1.56, -3.1);
    const puzzleLid = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.36), this.mats.crimsonLacquer);
    puzzleLid.position.set(2.25, 1.7, -3.1);
    this.himitsuLid = puzzleLid;
    const potionRuby = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.26, 7), this.mats.potionRuby);
    potionRuby.position.set(2.8, 1.58, -3.05);
    const vaultChest = this.buildChest(3.9, 1.03, -3.4, -0.35, 'iron');

    // 4. ROTATING SECRET WALL DON-DEN-GAESHI (#13) AT (39.2, 1.03, -2.0)
    const rotatingPivot = new THREE.Group();
    const rotPanel = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 2.3), this.mats.cedar);
    rotPanel.position.y = 1.65;
    const rotMuralGeo = this.trackGeo(setUvRect(new THREE.PlaneGeometry(2.0, 2.7), 0.5, 0.5, 1, 1));
    const rotMuralFront = new THREE.Mesh(rotMuralGeo, this.mats.fusumaMuralAtlas);
    rotMuralFront.rotation.y = -Math.PI / 2;
    rotMuralFront.position.set(-0.14, 1.65, 0);
    const rotMuralBack = new THREE.Mesh(rotMuralGeo, this.mats.fusumaMuralAtlas);
    rotMuralBack.rotation.y = Math.PI / 2;
    rotMuralBack.position.set(0.14, 1.65, 0);
    const rotAxisPin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.45, 6), this.mats.goldBronze);
    rotAxisPin.position.y = 1.7;
    rotatingPivot.add(rotPanel, rotMuralFront, rotMuralBack, rotAxisPin);
    rotatingPivot.position.set(5.2, 1.03, 0);
    this.rotatingWallPivot = rotatingPivot;

    manorInterior.add(
      tatami,
      backMural,
      leftMural,
      manorScroll,
      wRack,
      plank,
      bracketL,
      bracketR,
      stashBoard,
      stashRune,
      lowTable,
      puzzleBox,
      puzzleLid,
      potionRuby,
      vaultChest,
      rotatingPivot
    );
    manorInterior.position.set(34, 0, -2);
    this.group.add(manorInterior);

    // Register all 4 Manor secret inspection hotspots (y = 0.95 floor level)
    this.registerHotspot({
      id: 'manor_nightingale_floor',
      conceptId: 14,
      titleKey: 'inspectNightingaleTitle',
      descKey: 'inspectNightingaleDesc',
      soundKind: 'wood_creak',
      x: 34,
      y: 0.95,
      z: 1.5,
      radius: 2.6,
      markerY: 1.08,
    });
    this.registerHotspot({
      id: 'manor_floorboard_stash',
      conceptId: 101,
      titleKey: 'inspectFloorboardStashTitle',
      descKey: 'inspectFloorboardStashDesc',
      soundKind: 'scroll',
      x: 31.2,
      y: 0.95,
      z: -4.6,
      radius: 2.5,
      markerY: 1.08,
    });
    this.registerHotspot({
      id: 'manor_himitsu_bako',
      conceptId: 94,
      titleKey: 'inspectHimitsuBakoTitle',
      descKey: 'inspectHimitsuBakoDesc',
      soundKind: 'mechanism',
      x: 36.2,
      y: 0.95,
      z: -4.4,
      radius: 2.5,
      markerY: 1.08,
      onInspect: () => {
        this.himitsuToggled = !this.himitsuToggled;
        if (this.himitsuLid) {
          this.himitsuLid.position.x = this.himitsuToggled ? 2.42 : 2.25;
        }
      },
    });
    this.registerHotspot({
      id: 'manor_rotating_wall',
      conceptId: 13,
      titleKey: 'inspectRotatingWallTitle',
      descKey: 'inspectRotatingWallDesc',
      soundKind: 'mechanism',
      x: 38.4,
      y: 0.95,
      z: -2.0,
      radius: 2.6,
      markerY: 1.08,
      onInspect: () => {
        this.rotatingWallToggled = !this.rotatingWallToggled;
        this.rotatingWallTargetYaw = this.rotatingWallToggled ? Math.PI * 0.72 : 0;
      },
    });

    // B. OPEN ENGAWA PORCH VERANDAS FOR ARTISAN HOUSES (#1) AT (28, 0, -24) AND (-32, 0, 4)
    const porchSpecs: [number, number, number, number][] = [
      [28, -24 + 6.2, 0, 7.6], // East Artisan House front veranda
      [-32 + 6.2, 4, Math.PI / 2, 7.4], // West Artisan House facing east courtyard
    ];
    for (const [px, pz, rotY, pw] of porchSpecs) {
      const porch = new THREE.Group();
      const deck = new THREE.Mesh(new THREE.BoxGeometry(pw, 0.24, 2.4), this.mats.cedar);
      deck.position.y = 0.78;
      const step = new THREE.Mesh(new THREE.BoxGeometry(pw * 0.65, 0.34, 0.9), this.mats.axialStone);
      step.position.set(0, 0.17, 1.55);
      for (const sx of [-pw * 0.44, pw * 0.44]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.7, 6), this.mats.cedar);
        post.position.set(sx, 2.1, 0.95);
        porch.add(post);
      }
      const railL = new THREE.Mesh(new THREE.BoxGeometry(pw * 0.28, 0.12, 0.14), this.mats.crimsonLacquer);
      railL.position.set(-pw * 0.32, 1.55, 1.05);
      const railR = railL.clone();
      railR.position.x = pw * 0.32;
      const eave = new THREE.Mesh(new THREE.BoxGeometry(pw + 0.6, 0.18, 2.8), this.mats.roofTile);
      eave.position.set(0, 3.5, 0.1);
      eave.rotation.x = 0.18;
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.36, 0.6), this.mats.cedar);
      bench.position.set(-pw * 0.26, 1.08, 0.2);
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.56, 8), this.mats.ceramicClay);
      jar.position.set(pw * 0.28, 1.18, 0.25);
      const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 8), this.mats.paperLanternWarm);
      lan.position.set(pw * 0.38, 2.9, 1.02);
      porch.add(deck, step, railL, railR, eave, bench, jar, lan);
      porch.position.set(px, 0, pz);
      porch.rotation.y = rotY;
      this.group.add(porch);
    }
  }

  public getInspectPrompt(playerPos: THREE.Vector3): WorldInspectPrompt | null {
    let best: InspectHotspot | null = null;
    let bestDistSq = Infinity;
    for (const hs of this.hotspots) {
      if (Math.abs(playerPos.y - hs.pos.y) > hs.maxVerticalDelta) continue;
      const dx = playerPos.x - hs.pos.x;
      const dz = playerPos.z - hs.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= hs.radius * hs.radius && dSq < bestDistSq) {
        bestDistSq = dSq;
        best = hs;
      }
    }
    if (!best) return null;
    return {
      id: best.id,
      conceptId: best.conceptId,
      titleKey: best.titleKey,
      descKey: best.descKey,
      soundKind: best.soundKind,
    };
  }

  public triggerInspect(playerPos: THREE.Vector3): WorldInspectPrompt | null {
    let best: InspectHotspot | null = null;
    let bestDistSq = Infinity;
    for (const hs of this.hotspots) {
      if (Math.abs(playerPos.y - hs.pos.y) > hs.maxVerticalDelta) continue;
      const dx = playerPos.x - hs.pos.x;
      const dz = playerPos.z - hs.pos.z;
      const dSq = dx * dx + dz * dz;
      if (dSq <= hs.radius * hs.radius && dSq < bestDistSq) {
        bestDistSq = dSq;
        best = hs;
      }
    }
    if (!best) return null;
    best.onInspect?.();
    return {
      id: best.id,
      conceptId: best.conceptId,
      titleKey: best.titleKey,
      descKey: best.descKey,
      soundKind: best.soundKind,
    };
  }

  public update(dt: number, t: number, playerPos: THREE.Vector3, playerSpeed: number) {
    // 1. Chrono-Rift Pedestal rings & temporal shards
    if (this.riftPulseTimer > 0) this.riftPulseTimer = Math.max(0, this.riftPulseTimer - dt);
    const riftSpeedBoost = 1 + this.riftPulseTimer * 2.4;
    if (this.chronoCrystal) {
      this.chronoCrystal.position.y = 3.25 + Math.sin(t * 2.2) * 0.16;
      this.chronoCrystal.rotation.y += dt * 1.4 * riftSpeedBoost;
    }
    if (this.chronoRingOuter) {
      this.chronoRingOuter.rotation.x = Math.sin(t * 0.7) * 0.45 + 0.5;
      this.chronoRingOuter.rotation.y += dt * 0.85 * riftSpeedBoost;
    }
    if (this.chronoRingInner) {
      this.chronoRingInner.rotation.z += dt * 1.35 * riftSpeedBoost;
      this.chronoRingInner.rotation.x = Math.cos(t * 0.9) * 0.55;
    }
    for (const sh of this.chronoShards) {
      const a = sh.angle + t * 0.95;
      sh.mesh.position.set(
        Math.cos(a) * sh.rad,
        sh.baseY + Math.sin(t * 2.5 + sh.angle) * 0.22,
        Math.sin(a) * sh.rad
      );
      sh.mesh.rotation.y += dt * 1.8;
    }

    // 2. East Sampan & Harbor Buoys bobbing
    if (this.eastSampan) {
      this.eastSampan.position.y = -0.45 + Math.sin(t * 1.45 + 0.9) * 0.14;
      this.eastSampan.rotation.z = Math.sin(t * 1.15 + 0.9) * 0.035;
    }
    for (const hb of this.harborBuoys) {
      hb.group.position.y = -0.42 + Math.sin(t * 1.8 + hb.phase) * 0.09;
      hb.group.rotation.z = Math.sin(t * 1.4 + hb.phase) * 0.06;
    }

    // 3. Swaying Ofuda strips, Furin tags, Clothesline sheets & Banners
    for (const st of this.swayingTags) {
      st.mesh.rotation.x = Math.sin(t * 2.2 + st.phase) * st.amp;
    }

    // 4. Interactive Don-den-gaeshi Wall & Alarm Bell Swing damping
    if (this.rotatingWallPivot) {
      this.rotatingWallPivot.rotation.y = THREE.MathUtils.damp(
        this.rotatingWallPivot.rotation.y,
        this.rotatingWallTargetYaw,
        7,
        dt
      );
    }
    if (this.alarmBellGroup) {
      if (this.alarmBellSwing > 0.01) {
        this.alarmBellSwing = Math.max(0, this.alarmBellSwing - dt * 0.85);
        this.alarmBellGroup.rotation.x = Math.sin(t * 11.0) * 0.35 * (this.alarmBellSwing / 2.6);
      } else {
        this.alarmBellGroup.rotation.x = Math.sin(t * 1.6) * 0.04;
      }
    }

    // 5. Gentle pulse on nearby inspect rings
    for (const hs of this.hotspots) {
      if (!hs.beaconRing) continue;
      const dx = playerPos.x - hs.pos.x;
      const dz = playerPos.z - hs.pos.z;
      const near = dx * dx + dz * dz < 81 && Math.abs(playerPos.y - hs.pos.y) <= hs.maxVerticalDelta + 1.2;
      hs.beaconRing.visible = near;
      if (near) {
        const s = 0.92 + Math.sin(t * 3.6 + hs.conceptId) * 0.14;
        hs.beaconRing.scale.set(s, s, 1);
      }
    }

    // 6. Nightingale Floor ("Uguisubari") #14 step trigger inside Noble Manor Yasiki
    if (this.nightingaleCooldown > 0) this.nightingaleCooldown -= dt;
    const onNightingalePlank =
      playerPos.x >= 31.6 &&
      playerPos.x <= 36.4 &&
      playerPos.z >= 0.6 &&
      playerPos.z <= 2.4 &&
      playerPos.y >= 0.65 &&
      playerPos.y <= 1.55;
    if (onNightingalePlank && playerSpeed > 1.35 && this.nightingaleCooldown <= 0) {
      this.nightingaleCooldown = 1.45;
      soundEngine.playAncientInspect('wood_creak');
    }

    // 7. Spatialized Zone Ambience (Chrono-Rift, Temple Furin Wind Chimes, Water & Piers)
    const dRift = Math.hypot(playerPos.x + 49, playerPos.z + 60);
    const riftStrength = Math.max(0, Math.min(1, 1 - dRift / 24));

    const dTemple = Math.hypot(playerPos.x + 12, playerPos.z + 46);
    const templeStrength = Math.max(0, Math.min(1, 1 - dTemple / 28));

    const dCanal = Math.abs(playerPos.z - 31);
    const dMill = Math.hypot(playerPos.x - 46, playerPos.z - 22);
    const waterStrength = Math.max(
      Math.max(0, Math.min(1, 1 - dCanal / 22)),
      Math.max(0, Math.min(1, 1 - dMill / 24))
    );

    this.activeZoneAmbient = true;
    soundEngine.updateAncientAmbience(true, riftStrength, templeStrength, waterStrength);

    if (templeStrength > 0.35) {
      this.windChimeTimer -= dt;
      if (this.windChimeTimer <= 0) {
        this.windChimeTimer = 5.5 + Math.random() * 4.5;
        soundEngine.playAncientWindChime(templeStrength * 0.75);
      }
    }
  }

  public dispose() {
    if (this.activeZoneAmbient) {
      soundEngine.updateAncientAmbience(false, 0, 0, 0);
      this.activeZoneAmbient = false;
    }
    this.disposableGeoms.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
