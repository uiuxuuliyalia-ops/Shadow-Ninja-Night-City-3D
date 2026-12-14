import * as THREE from 'three';
import type { AncientEastMaterialSet } from './AncientEastMaterials';
import type { BuildingData } from './CityGenerator';
import type { InspectSoundKind, WorldInspectPrompt } from './WorldTypes';
import { setUvRect } from './AncientEastMeshUtils';
import { soundEngine } from './SoundEngine';

interface Phase6Hotspot extends WorldInspectPrompt {
  pos: THREE.Vector3;
  radius: number;
  maxVerticalDelta: number;
  beaconRing?: THREE.Mesh;
  onInspect?: () => void;
}

interface ForgeSpark {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface ReactiveBambooStalk {
  pivot: THREE.Group;
  worldX: number;
  worldZ: number;
  tiltX: number;
  tiltZ: number;
  phase: number;
}

interface MistRibbon {
  mesh: THREE.Mesh;
  baseX: number;
  baseZ: number;
  ampX: number;
  speed: number;
  phase: number;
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

type ChestFn = (x: number, y: number, z: number, rotY: number, tier: 'common' | 'iron' | 'epic') => THREE.Group;
type ToroFn = (x: number, y: number, z: number) => THREE.Group;

export class AncientEastPhase6Builder {
  public group = new THREE.Group();

  private hotspots: Phase6Hotspot[] = [];
  private disposableGeoms: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  // Interactive reaction props
  private cellarHatchPivot: THREE.Group | null = null;
  private cellarHatchOpen = false;
  private cellarGlowPlane: THREE.Mesh | null = null;

  private shipBellPivot: THREE.Group | null = null;
  private shipBellSwing = 0;

  private dummyPivot: THREE.Group | null = null;
  private dummySwing = 0;

  private forgeSparks: ForgeSpark[] = [];
  private forgeHearthBurst = 0;
  private forgeGlowDome: THREE.Mesh | null = null;

  private cryptRing: THREE.Mesh | null = null;
  private cryptBurst = 0;

  private kakehiArmPivot: THREE.Group | null = null;
  private kakehiTimer = 0;
  private kakehiManualTip = 0;

  // Passive world life & atmospheric layers
  private reactiveBamboo: ReactiveBambooStalk[] = [];
  private bambooRustleCooldown = 0;
  private swayingCloths: { mesh: THREE.Mesh; phase: number; amp: number }[] = [];
  private mistRibbons: MistRibbon[] = [];

  private fireflyPoints: THREE.Points | null = null;
  private fireflyBasePos: Float32Array = new Float32Array(0);
  private fireflyPhases: Float32Array = new Float32Array(0);

  constructor(
    private mats: AncientEastMaterialSet,
    private _buildings: BuildingData[],
    private obstacles: THREE.Box3[],
    private addBuildingBox: AddBuildingFn,
    private buildRoof: RoofBuilderFn,
    private buildChest: ChestFn,
    private buildToro: ToroFn
  ) {
    void this._buildings;
    this.buildTavernInteriorAndArtisanWorkshops();
    this.buildBoardableJunkDecksAndGangplanks();
    this.buildForgeDojoAndWellCrypt();
    this.buildEasternGorgeTrailAndWaterfallTea();
    this.buildCinematicLanternsMistAndFireflies();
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
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.28, 0.44, 18));
    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfde047,
        transparent: true,
        opacity: 0.44,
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
  // 1. WALKABLE «DRUNKEN CRANE» TEA-TAVERN (-28, 0, -22) & ARTISAN WORKSHOPS (#1, #2, #27, #59, #99)
  // ---------------------------------------------------------------------------
  private buildTavernInteriorAndArtisanWorkshops() {
    // A. TAVERN FLOOR, STONE STEPS, PERIMETER WALL COLLIDERS & SECRET BACKROOM
    // Tavern house (-28, -22) upper collider starts at y = 5.2 (isOpenVeranda: true)
    // Front entrance stone steps (+Z side: z = -17.1..-15.5) with <= 0.28m rise per step
    this.obstacles.push(
      new THREE.Box3(new THREE.Vector3(-30.0, 0, -16.1), new THREE.Vector3(-26.0, 0.28, -15.4)),
      new THREE.Box3(new THREE.Vector3(-29.8, 0, -16.65), new THREE.Vector3(-26.2, 0.56, -16.0)),
      new THREE.Box3(new THREE.Vector3(-29.6, 0, -17.25), new THREE.Vector3(-26.4, 0.84, -16.55)),
      // Main raised Tatami interior floor (topY = 1.09)
      new THREE.Box3(new THREE.Vector3(-34.6, 0, -27.2), new THREE.Vector3(-21.4, 1.09, -17.0)),
      // Rear, West, East, and flanking front ground walls (y = 1.09..5.2)
      new THREE.Box3(new THREE.Vector3(-34.5, 1.09, -27.1), new THREE.Vector3(-21.5, 5.2, -26.2)),
      new THREE.Box3(new THREE.Vector3(-34.5, 1.09, -26.5), new THREE.Vector3(-33.3, 5.2, -17.1)),
      new THREE.Box3(new THREE.Vector3(-22.7, 1.09, -26.5), new THREE.Vector3(-21.5, 5.2, -17.1)),
      new THREE.Box3(new THREE.Vector3(-34.5, 1.09, -17.6), new THREE.Vector3(-31.3, 5.2, -16.9)),
      new THREE.Box3(new THREE.Vector3(-24.7, 1.09, -17.6), new THREE.Vector3(-21.5, 5.2, -16.9)),
      // Tavern keeper wooden bar counter (x = -33.2..-29.8, leaving doorway open east of x = -29.8)
      new THREE.Box3(new THREE.Vector3(-33.2, 1.09, -23.9), new THREE.Vector3(-29.8, 2.15, -23.1)),
      // Central Irori hearth low curb
      new THREE.Box3(new THREE.Vector3(-28.75, 1.09, -23.15), new THREE.Vector3(-27.25, 1.32, -21.65))
    );

    const tavernBack = new THREE.Group();
    // Wooden bar counter + sake amphoras (#99) + stacked cups
    const barCounter = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.02, 0.78), this.mats.cedar);
    barCounter.position.set(-3.5, 1.6, -1.5);
    const barTop = new THREE.Mesh(new THREE.BoxGeometry(3.55, 0.1, 0.92), this.mats.lacquerBlack);
    barTop.position.set(-3.5, 2.12, -1.5);
    tavernBack.add(barCounter, barTop);

    for (const [ax, az] of [
      [-4.6, -2.55],
      [-4.1, -2.85],
      [-2.8, -1.5],
    ]) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.25, 0.62, 8), this.mats.ceramicClay);
      jar.position.set(ax, ax < -3.5 ? 1.4 : 2.46, az);
      tavernBack.add(jar);
    }

    // Partition screen & hanging indigo curtain separating backroom
    const screenWall = new THREE.Mesh(new THREE.BoxGeometry(1.7, 3.3, 0.16), this.mats.shoji);
    screenWall.position.set(0.4, 2.75, -1.5);
    const curtainTop = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.14, 0.14), this.mats.cedar);
    curtainTop.position.set(-0.9, 3.85, -1.5);
    tavernBack.add(screenWall, curtainTop);
    for (const nx of [-1.45, -0.9, -0.35]) {
      const drape = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 1.1), this.mats.norenIndigo);
      drape.position.set(nx, 3.25, -1.5);
      tavernBack.add(drape);
      this.swayingCloths.push({ mesh: drape, phase: nx * 2.2, amp: 0.08 });
    }

    // Secret Shinobi Dispatch Scroll Table in Backroom (-31.8, 1.09, -25.6)
    const desk = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.68, 0.85), this.mats.lacquerBlack);
    desk.position.set(-3.8, 1.43, -3.55);
    const cipherScroll = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.44, 8), this.mats.crimsonLacquer);
    cipherScroll.rotation.z = Math.PI / 2;
    cipherScroll.position.set(-3.9, 1.82, -3.55);
    const backLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.45, 8), this.mats.paperLanternWarm);
    backLamp.position.set(-3.2, 2.15, -3.65);
    tavernBack.add(desk, cipherScroll, backLamp);

    // Interactive Secret Wine Cellar Trapdoor Hatch (-31.3, 1.1, -25.1 -> local -3.3, 1.1, -3.1)
    const hatchFrame = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.08, 1.65), this.mats.forgedIron);
    hatchFrame.position.set(-2.3, 1.11, -3.2);
    const hatchGlowMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const cellarGlow = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(1.3, 1.3)), hatchGlowMat);
    cellarGlow.rotation.x = -Math.PI / 2;
    cellarGlow.position.set(-2.3, 1.12, -3.2);
    this.cellarGlowPlane = cellarGlow;

    const hatchPivot = new THREE.Group();
    const lid = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.09, 1.38), this.mats.cedar);
    lid.position.set(0, 0.045, 0.69);
    const pullRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 5, 10), this.mats.goldBronze);
    pullRing.rotation.x = Math.PI / 2;
    pullRing.position.set(0, 0.11, 1.15);
    hatchPivot.add(lid, pullRing);
    hatchPivot.position.set(-2.3, 1.12, -3.89);
    this.cellarHatchPivot = hatchPivot;

    tavernBack.add(hatchFrame, cellarGlow, hatchPivot);
    tavernBack.position.set(-28, 0, -22);
    this.group.add(tavernBack);

    this.registerHotspot({
      id: 'tavern_cellar_hatch',
      conceptId: 2,
      titleKey: 'inspectTavernCellarTitle',
      descKey: 'inspectTavernCellarDesc',
      soundKind: 'wood_creak',
      x: -30.3,
      y: 1.09,
      z: -24.8,
      radius: 2.5,
      markerY: 1.14,
      onInspect: () => {
        this.cellarHatchOpen = !this.cellarHatchOpen;
      },
    });

    // B. OPEN ARTISAN DYER & MASKMAKER VERANDA (-25.5, 0, 4.0) NEXT TO WEST HOUSE (-32, 0, 4)
    const workshop = new THREE.Group();
    const wDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 7.6), this.mats.cedar);
    wDeck.position.set(0, 0.14, 0);
    wDeck.receiveShadow = true;
    workshop.add(wDeck);
    this.obstacles.push(
      new THREE.Box3(new THREE.Vector3(-27.6, 0, 0.2), new THREE.Vector3(-23.4, 0.28, 7.8))
    );

    for (const wz of [-3.4, 3.4]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.4, 7), this.mats.cedar);
      post.position.set(1.75, 1.9, wz);
      workshop.add(post);
    }
    const wCanopy = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.18, 8.2), this.mats.roofTile);
    wCanopy.position.set(0.1, 3.62, 0);
    wCanopy.rotation.z = -0.14;
    workshop.add(wCanopy);
    this.addBuildingBox(-25.5, 3.4, 4.0, 4.4, 0.6, 8.0, 3.85, true);

    // Warm Shoji alcove glow along west house facade + Indigo Dye Vat + Pottery Bench + Masks
    const shojiWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.7, 5.8), this.mats.shoji);
    shojiWall.position.set(-1.95, 1.75, 0);
    const dyeVat = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.48, 0.85, 12), this.mats.norenIndigo);
    dyeVat.position.set(0.25, 0.7, -2.0);
    const dyePole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.45, 5), this.mats.bamboo);
    dyePole.position.set(0.25, 1.24, -2.0);
    dyePole.rotation.z = 0.28;
    const workBench = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 2.5), this.mats.cedar);
    workBench.position.set(-0.55, 0.67, 1.35);
    const maskColors = [this.mats.crimsonLacquer, this.mats.shidePaper, this.mats.goldBronze];
    for (let m = 0; m < 3; m++) {
      const mask = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.08, 8), maskColors[m]);
      mask.rotation.z = Math.PI / 2;
      mask.position.set(-0.55, 1.16, 0.6 + m * 0.72);
      workshop.add(mask);
    }
    const shopLantern = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.46, 8), this.mats.amberFlame);
    shopLantern.position.set(1.5, 2.9, 0.2);

    workshop.add(shojiWall, dyeVat, dyePole, workBench, shopLantern);
    workshop.position.set(-25.5, 0, 4.0);
    this.group.add(workshop);

    this.registerHotspot({
      id: 'artisan_workshop_craft',
      conceptId: 27,
      titleKey: 'inspectArtisanCraftTitle',
      descKey: 'inspectArtisanCraftDesc',
      soundKind: 'scroll',
      x: -24.4,
      y: 0.28,
      z: 5.2,
      radius: 2.75,
      markerY: 0.34,
    });

    // C. SOUTH HARBOR CARPENTER PORCH ALCOVE (-27.0, 0, 62.0) WITH GLOWING SHOJI
    const carpPorch = new THREE.Group();
    const cDeck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 7.2), this.mats.cedar);
    cDeck.position.y = 0.14;
    const cShoji = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.6, 5.2), this.mats.shoji);
    cShoji.position.set(-1.1, 1.65, 0);
    const cRoof = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.16, 7.8), this.mats.roofTile);
    cRoof.position.set(0.1, 3.25, 0);
    cRoof.rotation.z = -0.15;
    const cLan = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.44, 8), this.mats.amberFlame);
    cLan.position.set(1.1, 2.65, 2.1);
    const cBench = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.76, 2.2), this.mats.cedar);
    cBench.position.set(-0.2, 0.66, -1.2);
    const cOar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.8, 6), this.mats.cedar);
    cOar.rotation.x = Math.PI / 2 - 0.18;
    cOar.position.set(0.6, 1.02, 1.4);
    carpPorch.add(cDeck, cShoji, cRoof, cLan, cBench, cOar);
    carpPorch.position.set(-26.8, 0, 62.0);
    this.group.add(carpPorch);
    this.obstacles.push(
      new THREE.Box3(new THREE.Vector3(-28.2, 0, 58.4), new THREE.Vector3(-25.4, 0.28, 65.6))
    );
  }

  // ---------------------------------------------------------------------------
  // 2. BOARDABLE MERCHANT JUNK DECKS, TIMBER GANGPLANKS & SHIP BELLS (#22, #25, #39, #91, #92, #95)
  // ---------------------------------------------------------------------------
  private buildBoardableJunkDecksAndGangplanks() {
    // A. WEST JUNK SHIP (-26, -0.35, 31) DECK COLLIDERS + WEST PIER GANGPLANK
    // Walkable Main Deck (roofY = 1.32) and Sterncastle Roof (roofY = 4.55)
    this.addBuildingBox(-26.0, 0.85, 31.0, 12.0, 0.48, 4.3, 1.32, true);
    this.addBuildingBox(-29.2, 3.85, 31.38, 4.6, 0.7, 4.2, 4.55, true);

    // Timber Boarding Gangplank from West Pier (-22.0, 0.525, 34.0) onto West Junk Deck (-23.6, 1.32, 31.6)
    const plankSteps = 6;
    const buildGangplank = (
      x0: number,
      y0: number,
      z0: number,
      x1: number,
      y1: number,
      z1: number,
      width: number
    ) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const dz = z1 - z0;
      const horizLen = Math.hypot(dx, dz);
      const totalLen = Math.hypot(horizLen, dy);
      const yaw = Math.atan2(dx, dz);
      const pitch = Math.atan2(dy, horizLen);

      const ramp = new THREE.Group();
      const deckMesh = new THREE.Mesh(new THREE.BoxGeometry(width, 0.16, totalLen + 0.3), this.mats.cedar);
      deckMesh.rotation.x = -pitch;
      ramp.add(deckMesh);

      // Anti-slip cross cleats + rope stanchions & handrails
      const cleats = Math.max(5, Math.floor(totalLen / 0.65));
      for (let i = 0; i <= cleats; i++) {
        const u = i / cleats;
        const zOff = (u - 0.5) * horizLen;
        const yOff = (u - 0.5) * dy;
        const cleat = new THREE.Mesh(new THREE.BoxGeometry(width - 0.12, 0.06, 0.1), this.mats.lacquerBlack);
        cleat.position.set(0, yOff + 0.1, zOff);
        ramp.add(cleat);
      }
      for (const side of [-width * 0.46, width * 0.46]) {
        for (const endU of [-0.46, 0.46]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.05, 6), this.mats.cedar);
          post.position.set(side, endU * dy + 0.52, endU * horizLen);
          ramp.add(post);
        }
        const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, totalLen, 5), this.mats.shimenawaRope);
        rope.rotation.x = Math.PI / 2 - pitch;
        rope.position.set(side, 0.96, 0);
        ramp.add(rope);
      }
      const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.36, 8), this.mats.amberFlame);
      lantern.position.set(width * 0.46, -0.5 * dy + 1.15, -0.46 * horizLen);
      ramp.add(lantern);

      ramp.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 0.05, (z0 + z1) * 0.5);
      ramp.rotation.y = yaw;
      this.group.add(ramp);

      for (let s = 0; s < plankSteps; s++) {
        const u = (s + 0.5) / plankSteps;
        const sx = THREE.MathUtils.lerp(x0, x1, u);
        const sy = THREE.MathUtils.lerp(y0, y1, u);
        const sz = THREE.MathUtils.lerp(z0, z1, u);
        this.addBuildingBox(sx, sy - 0.35, sz, width + 0.35, 0.36, 1.15, sy, true);
      }
    };

    buildGangplank(-22.0, 0.525, 34.0, -23.5, 1.32, 31.8, 2.1);

    // West Junk Hold Hatch, Stashes (#91, #95), Helm & Interactive Ship Bell (#39)
    const wProps = new THREE.Group();
    const holdGrate = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.65), this.mats.cedar);
    holdGrate.position.set(-24.8, 1.35, 30.9);
    const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.12, 6, 12), this.mats.shimenawaRope);
    ropeCoil.rotation.x = Math.PI / 2;
    ropeCoil.position.set(-22.3, 1.4, 30.2);
    const powderKeg = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, 0.84, 10), this.mats.crimsonLacquer);
    powderKeg.position.set(-22.6, 1.72, 31.7);
    wProps.add(holdGrate, ropeCoil, powderKeg, this.buildChest(-25.6, 1.32, 31.65, 0.12, 'common'));

    // Ship Helm Wheel + Pivoting Brass Bell Gallows on West Junk Stern Deck
    const helmPost = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.92, 0.28), this.mats.cedar);
    helmPost.position.set(-27.1, 1.76, 31.1);
    const helmWheel = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.05, 6, 12), this.mats.goldBronze);
    helmWheel.rotation.y = Math.PI / 2;
    helmWheel.position.set(-26.85, 2.02, 31.1);
    wProps.add(helmPost, helmWheel);

    const bellFrame = new THREE.Group();
    for (const bz of [-0.36, 0.36]) {
      const bp = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.45, 0.1), this.mats.cedar);
      bp.position.set(0, 0.72, bz);
      bellFrame.add(bp);
    }
    const bellTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.92), this.mats.cedar);
    bellTop.position.y = 1.45;
    const bellPivot = new THREE.Group();
    const brassBell = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.42, 10), this.mats.goldBronze);
    brassBell.position.y = -0.22;
    bellPivot.add(brassBell);
    bellPivot.position.set(0, 1.38, 0);
    this.shipBellPivot = bellPivot;
    bellFrame.add(bellTop, bellPivot);
    bellFrame.position.set(-28.4, 1.32, 29.8);
    wProps.add(bellFrame);
    this.group.add(wProps);

    this.registerHotspot({
      id: 'west_junk_ship_bell',
      conceptId: 22,
      titleKey: 'inspectWestJunkBellTitle',
      descKey: 'inspectWestJunkBellDesc',
      soundKind: 'harbor_bell',
      x: -28.0,
      y: 1.32,
      z: 30.2,
      radius: 2.8,
      markerY: 1.42,
      onInspect: () => {
        this.shipBellSwing = 2.6;
      },
    });

    // B. EAST JUNK SHIP (32, -0.35, 30) DECK COLLIDERS + NORTH JETTY & GANGPLANK
    this.addBuildingBox(32.0, 0.85, 30.0, 12.0, 0.48, 4.3, 1.32, true);
    this.addBuildingBox(35.15, 3.85, 30.48, 4.6, 0.7, 4.2, 4.55, true);

    // East Northbank Mooring Jetty connecting coping (z = 19.5) to East Junk gangplank (z = 25.5)
    const eastJetty = new THREE.Group();
    const jettyDeck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.26, 6.4), this.mats.cedar);
    jettyDeck.position.y = 0.42;
    jettyDeck.receiveShadow = true;
    eastJetty.add(jettyDeck);
    for (const jx of [-1.45, 1.45]) {
      for (const jz of [-2.4, 0, 2.4]) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 2.2, 7), this.mats.moss);
        pile.position.set(jx, -0.5, jz);
        eastJetty.add(pile);
      }
    }
    const jettyLan = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 8), this.mats.amberFlame);
    jettyLan.position.set(-1.35, 1.75, 2.6);
    const jettyPost = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.45, 6), this.mats.cedar);
    jettyPost.position.set(-1.35, 1.05, 2.6);
    eastJetty.add(jettyLan, jettyPost);
    eastJetty.position.set(29.8, 0, 22.4);
    this.group.add(eastJetty);
    this.addBuildingBox(29.8, 0.05, 22.4, 3.4, 0.52, 6.4, 0.55, true);

    buildGangplank(29.8, 0.55, 25.2, 30.5, 1.32, 28.4, 2.1);

    // East Junk Open Hold Hatch, Iron Smuggling Chest (#92) & Cargo
    const eProps = new THREE.Group();
    const eHatch = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 1.8), this.mats.lacquerBlack);
    eHatch.position.set(30.6, 1.35, 29.9);
    const eScroll = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.45, 8), this.mats.chiCrystal);
    eScroll.rotation.z = Math.PI / 2;
    eScroll.position.set(30.8, 1.48, 29.7);
    const eCrate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.78, 0.92), this.mats.burlap);
    eCrate.position.set(28.5, 1.71, 30.4);
    eProps.add(eHatch, eScroll, eCrate, this.buildChest(32.1, 1.32, 30.6, Math.PI - 0.15, 'iron'));
    this.group.add(eProps);

    this.registerHotspot({
      id: 'east_junk_hold_stash',
      conceptId: 92,
      titleKey: 'inspectEastJunkHoldTitle',
      descKey: 'inspectEastJunkHoldDesc',
      soundKind: 'scroll',
      x: 31.2,
      y: 1.32,
      z: 29.9,
      radius: 2.9,
      markerY: 1.42,
    });
  }

  // ---------------------------------------------------------------------------
  // 3. OPEN SHINOBI FORGE (#16, #41–#58), WING CHUN DOJO (#103, #33) & WELL CRYPT (#28, #86)
  // ---------------------------------------------------------------------------
  private buildForgeDojoAndWellCrypt() {
    // A. WALKABLE SHINOBI FORGE (-18, 0, -4) WITH ANVIL SPARKS & MASTER WEAPON RACK
    // (Outer roof collider is lifted to y = 3.8..5.4 in AncientEastWorld.ts)
    this.obstacles.push(
      new THREE.Box3(new THREE.Vector3(-21.8, 0, -7.2), new THREE.Vector3(-14.2, 0.24, -0.8)), // raised floor
      new THREE.Box3(new THREE.Vector3(-20.8, 0.24, -4.9), new THREE.Vector3(-18.6, 3.6, -3.1)), // stone hearth
      new THREE.Box3(new THREE.Vector3(-17.95, 0.24, -4.15), new THREE.Vector3(-16.85, 1.25, -3.25)), // anvil stump
      new THREE.Box3(new THREE.Vector3(-16.7, 0.24, -5.25), new THREE.Vector3(-15.55, 0.92, -4.15)) // quench vat
    );

    // Master Shinobi Arsenal Rack inside Forge (#41–#58)
    const arsenal = new THREE.Group();
    const rackBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.75, 2.35), this.mats.cedar);
    rackBack.position.y = 0.88;
    const rackBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 2.45), this.mats.lacquerBlack);
    rackBase.position.y = 0.07;
    arsenal.add(rackBack, rackBase);

    // Twin glowing Katanas (#41) + Kusarigama chain sickle (#45) + Dragon 6-point Shurikens (#48)
    for (let k = 0; k < 2; k++) {
      const kat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 1.35), this.mats.chiCrystal);
      kat.position.set(-0.12, 1.15 + k * 0.26, 0);
      arsenal.add(kat);
    }
    const saiL = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.42, 4), this.mats.forgedIron);
    saiL.position.set(-0.12, 0.72, -0.78);
    const saiR = saiL.clone();
    saiR.position.z = 0.78;
    const kusariRing = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 5, 10), this.mats.forgedIron);
    kusariRing.rotation.y = Math.PI / 2;
    kusariRing.position.set(-0.12, 0.68, 0);
    const dragonStar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 6), this.mats.goldBronze);
    dragonStar.rotation.z = Math.PI / 2;
    dragonStar.position.set(-0.12, 1.55, -0.65);
    arsenal.add(saiL, saiR, kusariRing, dragonStar);

    arsenal.position.set(-15.1, 0.24, -3.3);
    this.group.add(arsenal);

    // Forge Hearth Glow Flash Dome + 28 Reusable Spark Meshes
    const flashMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const flashDome = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.95, 10, 8)), flashMat);
    flashDome.position.set(-19.65, 1.15, -3.4);
    this.forgeGlowDome = flashDome;
    this.group.add(flashDome);

    const sparkGeo = this.trackGeo(new THREE.BoxGeometry(0.055, 0.055, 0.11));
    const sparkMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.95,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(sparkGeo, sparkMat);
      m.visible = false;
      this.group.add(m);
      this.forgeSparks.push({
        mesh: m,
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 0.75,
      });
    }

    this.registerHotspot({
      id: 'forge_anvil_strike',
      conceptId: 16,
      titleKey: 'inspectForgeAnvilTitle',
      descKey: 'inspectForgeAnvilDesc',
      soundKind: 'anvil_forge',
      x: -17.35,
      y: 0.24,
      z: -2.4,
      radius: 2.8,
      markerY: 0.3,
      onInspect: () => {
        this.forgeHearthBurst = 1.4;
        for (let i = 0; i < this.forgeSparks.length; i++) {
          const sp = this.forgeSparks[i];
          const ang = (i / this.forgeSparks.length) * Math.PI * 2 + Math.random() * 0.4;
          const spd = 2.0 + Math.random() * 3.4;
          sp.mesh.position.set(-17.4, 1.34, -3.7);
          sp.vel.set(Math.cos(ang) * spd, 2.2 + Math.random() * 2.8, Math.sin(ang) * spd);
          sp.life = 0.55 + Math.random() * 0.45;
          sp.maxLife = sp.life;
          sp.mesh.visible = true;
        }
      },
    });

    // B. WING CHUN DOJO COURTYARD (-11.5, 0, -25.5) WITH DUMMIES (#103) & REACTIVE BAMBOO (#33)
    const dojoDeck = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 3.8), this.mats.tatamiMat);
    dojoDeck.position.set(-11.5, 0.07, -25.2);
    dojoDeck.receiveShadow = true;
    this.group.add(dojoDeck);
    this.obstacles.push(
      new THREE.Box3(new THREE.Vector3(-14.1, 0, -27.1), new THREE.Vector3(-8.9, 0.14, -23.3))
    );

    const buildDummy = (dx: number, dz: number, rotY: number, isInteractive: boolean) => {
      const base = new THREE.Group();
      const crossFoot = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.95), this.mats.cedar);
      crossFoot.position.y = 0.05;
      base.add(crossFoot);

      const pivot = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 1.65, 10), this.mats.cedar);
      post.position.y = 0.85;
      const headBand = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.16, 10), this.mats.crimsonLacquer);
      headBand.position.y = 1.48;
      pivot.add(post, headBand);

      for (const [ay, rx, rz] of [
        [1.18, -0.22, 0.35],
        [1.15, 0.22, 0.35],
        [0.88, 0.0, 0.38],
      ]) {
        const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.62, 6), this.mats.cedar);
        arm.rotation.x = Math.PI / 2 - 0.12;
        arm.rotation.z = rx * -0.9;
        arm.position.set(rx * 0.55, ay, rz);
        pivot.add(arm);
      }
      pivot.position.y = 0.1;
      if (isInteractive) this.dummyPivot = pivot;
      base.add(pivot);
      base.position.set(dx, 0.14, dz);
      base.rotation.y = rotY;
      this.group.add(base);
    };

    buildDummy(-11.4, -25.2, 0.12, true);
    buildDummy(-13.3, -25.4, -0.18, false);

    // Bo Staff & Bokken Dojo Rack (#46)
    const boRack = new THREE.Group();
    for (const bx of [-0.55, 0.55]) {
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.26), this.mats.cedar);
      up.position.set(bx, 0.62, 0);
      boRack.add(up);
    }
    for (let s = 0; s < 3; s++) {
      const staff = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.75, 6), this.mats.bamboo);
      staff.rotation.z = Math.PI / 2;
      staff.position.set(0, 0.35 + s * 0.34, 0.08);
      boRack.add(staff);
    }
    boRack.position.set(-10.0, 0.14, -23.7);
    this.group.add(boRack);

    this.registerHotspot({
      id: 'dojo_training_dummy',
      conceptId: 103,
      titleKey: 'inspectDojoDummyTitle',
      descKey: 'inspectDojoDummyDesc',
      soundKind: 'dummy_strike',
      x: -11.4,
      y: 0.14,
      z: -24.1,
      radius: 2.55,
      markerY: 0.2,
      onInspect: () => {
        this.dummySwing = 2.0;
      },
    });

    // Reactive Swaying Bamboo Clumps (#33) at Dojo & Gorge
    const bambooClusters: [number, number, number][] = [
      [-9.3, -25.6, 10],
      [53.0, 22.0, 10],
      [58.5, 39.2, 8],
    ];
    for (const [gx, gz, count] of bambooClusters) {
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + gx * 0.13;
        const rad = 0.35 + (i % 3) * 0.52;
        const sx = gx + Math.cos(ang) * rad;
        const sz = gz + Math.sin(ang) * rad;
        const h = 4.6 + (i % 4) * 0.9;

        const pivot = new THREE.Group();
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, h, 6), this.mats.bamboo);
        stalk.position.y = h * 0.5;
        const leafA = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.44), this.mats.bambooLeaf);
        leafA.position.set(0.32, h * 0.82, 0);
        leafA.rotation.set(0.25, ang, 0.4);
        const leafB = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.4), this.mats.bambooLeaf);
        leafB.position.set(-0.28, h * 0.94, 0.1);
        leafB.rotation.set(-0.22, ang + 1.5, -0.35);
        pivot.add(stalk, leafA, leafB);
        pivot.position.set(sx, 0, sz);
        this.group.add(pivot);

        this.reactiveBamboo.push({
          pivot,
          worldX: sx,
          worldZ: sz,
          tiltX: 0,
          tiltZ: 0,
          phase: i * 0.9 + gx * 0.2,
        });
      }
    }

    // C. SECRET WELL SUBTERRANEAN CRYPT RIM (-54, 0, -48) (#28, #73, #86)
    const crypt = new THREE.Group();
    const apron = new THREE.Mesh(new THREE.CylinderGeometry(4.8, 5.1, 0.24, 8), this.mats.mossyStone);
    apron.position.y = 0.12;
    apron.receiveShadow = true;
    const runePortal = new THREE.Mesh(new THREE.RingGeometry(2.05, 2.75, 24), this.mats.chiWaterGlow);
    runePortal.rotation.x = -Math.PI / 2;
    runePortal.position.y = 0.26;
    this.cryptRing = runePortal;

    // 4 Carved Chi Rune Steles flanking the well shaft
    for (const [sx, sz, rot] of [
      [-3.1, -2.5, 0.7],
      [3.1, -2.5, -0.7],
      [-3.1, 2.5, 2.4],
      [3.1, 2.5, -2.4],
    ]) {
      const stele = new THREE.Mesh(new THREE.BoxGeometry(0.55, 2.1, 0.32), this.mats.ishigaki);
      stele.position.set(sx, 1.15, sz);
      stele.rotation.y = rot;
      const sigil = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), this.mats.chiCrystal);
      sigil.position.set(sx, 2.38, sz);
      const oilLamp = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.24, 8), this.mats.amberFlame);
      oilLamp.position.set(sx * 0.78, 0.36, sz * 0.78);
      crypt.add(stele, sigil, oilLamp);
    }

    // Descending stone staircase rim & crescent iron hatch (+Z approach)
    for (let st = 0; st < 3; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.18, 0.65), this.mats.axialStone);
      step.position.set(0, 0.09 + (2 - st) * 0.08, 3.0 + st * 0.68);
      crypt.add(step);
    }
    const ironGrate = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.12, 1.45), this.mats.forgedIron);
    ironGrate.position.set(1.9, 0.26, 2.0);
    const crescentDisc = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.46, 12, 1, 0, Math.PI * 1.4), this.mats.goldBronze);
    crescentDisc.rotation.x = -Math.PI / 2;
    crescentDisc.position.set(1.9, 0.34, 2.0);
    crypt.add(apron, runePortal, ironGrate, crescentDisc);
    crypt.position.set(-54, 0, -48);
    this.group.add(crypt);
    this.obstacles.push(
      new THREE.Box3(new THREE.Vector3(-58.2, 0, -52.2), new THREE.Vector3(-49.8, 0.24, -43.8))
    );

    this.registerHotspot({
      id: 'secret_well_crypt',
      conceptId: 28,
      titleKey: 'inspectWellCryptTitle',
      descKey: 'inspectWellCryptDesc',
      soundKind: 'well_echo',
      x: -54,
      y: 0.24,
      z: -44.2,
      radius: 3.1,
      markerY: 0.3,
      onInspect: () => {
        this.cryptBurst = 1.8;
      },
    });
  }

  // ---------------------------------------------------------------------------
  // 4. EASTERN GORGE TRAIL, BAMBOO FOOTBRIDGE, WATERFALL TEA PAVILION & JIZO SHRINE
  // ---------------------------------------------------------------------------
  private buildEasternGorgeTrailAndWaterfallTea() {
    // A. CARVED TRAILHEAD SIGNPOST NEAR WATERWHEEL MILL (49.6, 0, 18.6) (#35)
    const sign = new THREE.Group();
    const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.4, 6), this.mats.cedar);
    sPost.position.y = 1.2;
    const sArm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.24, 0.08), this.mats.cedar);
    sArm.position.set(0.32, 1.95, 0);
    const sLan = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.36, 8), this.mats.amberFlame);
    sLan.position.set(-0.22, 1.72, 0.18);
    sign.add(sPost, sArm, sLan);
    sign.position.set(49.8, 0, 18.6);
    this.group.add(sign);

    // B. MOSSY STONE STAIRS (#11) RISING FROM WATERWHEEL MILL (x=51..58.2) TO WATERFALL TERRACE (y=1.35)
    const stairCount = 6;
    for (let i = 0; i < stairCount; i++) {
      const u = (i + 0.5) / stairCount;
      const sx = THREE.MathUtils.lerp(51.2, 58.0, u);
      const sy = THREE.MathUtils.lerp(0.22, 1.35, u);
      const sz = 19.0;
      const stMesh = new THREE.Mesh(new THREE.BoxGeometry(1.3, sy, 3.6), this.mats.mossyStone);
      stMesh.position.set(sx, sy * 0.5, sz);
      stMesh.receiveShadow = true;
      this.group.add(stMesh);
      this.addBuildingBox(sx, sy - 0.35, sz, 1.3, 0.4, 3.6, sy, true);
    }

    // Waterfall Terrace Stone Foundation (x: 58.2..67.6, z: 14.8..23.2, roofY = 1.35)
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(9.4, 1.9, 8.4), this.mats.ishigaki);
    terrace.position.set(62.9, 0.4, 19.0);
    terrace.receiveShadow = true;
    const terraceTop = new THREE.Mesh(new THREE.BoxGeometry(9.2, 0.12, 8.2), this.mats.mossyStone);
    terraceTop.position.set(62.9, 1.31, 19.0);
    terraceTop.receiveShadow = true;
    this.group.add(terrace, terraceTop);
    this.addBuildingBox(62.9, 0.9, 19.0, 9.4, 0.5, 8.4, 1.35, true);

    // C. OPEN CEDAR WATERFALL TEA PAVILION (63.4, 1.35, 18.8)
    const teaHouse = new THREE.Group();
    const tTatami = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.1, 4.0), this.mats.tatamiMat);
    tTatami.position.y = 0.05;
    for (const tx of [-2.0, 2.0]) {
      for (const tz of [-1.8, 1.8]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 3.1, 8), this.mats.cedar);
        post.position.set(tx, 1.55, tz);
        teaHouse.add(post);
      }
    }
    const teaRoof = this.buildRoof(5.6, 5.2, 3.1, { ridgeTrim: this.mats.goldBronze });
    const lowTable = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.36, 1.0), this.mats.lacquerBlack);
    lowTable.position.set(0.2, 0.24, 0);
    const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), this.mats.potionEmerald);
    teapot.scale.set(1, 0.78, 1);
    teapot.position.set(0.1, 0.52, -0.1);
    const hScroll = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 8), this.mats.goldBronze);
    hScroll.rotation.z = Math.PI / 2;
    hScroll.position.set(0.55, 0.47, 0.18);
    const hangingLan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.5, 8), this.mats.paperLanternWarm);
    hangingLan.position.set(-1.6, 2.35, 1.4);
    const eastLan = hangingLan.clone();
    eastLan.position.set(1.6, 2.35, 1.4);
    teaHouse.add(tTatami, teaRoof, lowTable, teapot, hScroll, hangingLan, eastLan);
    teaHouse.position.set(63.4, 1.35, 18.8);
    this.group.add(teaHouse);
    this.addBuildingBox(63.4, 4.3, 18.8, 5.4, 1.6, 5.0, 5.9, false);

    // Interactive Bamboo Shishi-Odoshi Kakehi Water Fountain (60.2, 1.35, 21.8)
    const kakehi = new THREE.Group();
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.48, 0.45, 10), this.mats.ishigaki);
    basin.position.y = 0.22;
    const basinWater = new THREE.Mesh(new THREE.CircleGeometry(0.46, 10), this.mats.water);
    basinWater.rotation.x = -Math.PI / 2;
    basinWater.position.y = 0.46;
    for (const kx of [-0.18, 0.18]) {
      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.85, 6), this.mats.bamboo);
      stand.position.set(kx, 0.42, -0.45);
      kakehi.add(stand);
    }
    const armPivot = new THREE.Group();
    const bambooArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.95, 7), this.mats.bamboo);
    bambooArm.rotation.x = Math.PI / 2;
    armPivot.add(bambooArm);
    armPivot.position.set(0, 0.68, -0.45);
    this.kakehiArmPivot = armPivot;
    const strikeStone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 0), this.mats.mossyStone);
    strikeStone.position.set(0, 0.16, -0.82);
    kakehi.add(basin, basinWater, armPivot, strikeStone);
    kakehi.position.set(60.2, 1.35, 21.8);
    this.group.add(kakehi);

    this.registerHotspot({
      id: 'waterfall_tea_pavilion',
      conceptId: 102,
      titleKey: 'inspectWaterfallTeaTitle',
      descKey: 'inspectWaterfallTeaDesc',
      soundKind: 'kakehi',
      x: 61.6,
      y: 1.35,
      z: 20.6,
      radius: 2.9,
      markerY: 1.41,
      onInspect: () => {
        this.kakehiManualTip = 1.0;
      },
    });

    // D. SWAYING BAMBOO & CEDAR GORGE FOOTBRIDGE ACROSS CANAL (x = 56.2, z = 20.2..41.8, y = 0.5..1.15)
    const spanPts = 10;
    const gorgeBridge = new THREE.Group();
    for (let i = 0; i < spanPts; i++) {
      const u = (i + 0.5) / spanPts;
      const bz = THREE.MathUtils.lerp(20.4, 41.6, u);
      const arch = Math.sin(u * Math.PI) * 0.72;
      const by = 0.42 + arch;
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.16, 2.05), this.mats.bamboo);
      plank.position.set(0, by - 0.08, bz - 31.0);
      plank.receiveShadow = true;
      gorgeBridge.add(plank);
      this.addBuildingBox(56.2, by - 0.42, bz, 2.65, 0.45, 2.15, by, true);

      if (i % 2 === 0 || i === spanPts - 1) {
        for (const side of [-1.24, 1.24]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 1.15, 6), this.mats.cedar);
          post.position.set(side, by + 0.5, bz - 31.0);
          gorgeBridge.add(post);
        }
      }
    }
    for (const side of [-1.24, 1.24]) {
      const ropeRail = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 21.6, 5), this.mats.shimenawaRope);
      ropeRail.rotation.x = Math.PI / 2;
      ropeRail.position.set(side, 1.62, 0);
      gorgeBridge.add(ropeRail);
    }
    for (const endZ of [-9.8, 9.8]) {
      const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 8), this.mats.amberFlame);
      lan.position.set(-1.24, 1.85, endZ);
      gorgeBridge.add(lan);
    }
    gorgeBridge.position.set(56.2, 0, 31.0);
    this.group.add(gorgeBridge);

    // E. SOUTH GORGE STAIRS, JIZO TRAVELERS' SHRINE & HIDDEN CLIFFSIDE CHEST (#17, #74, #92)
    for (let s = 0; s < 4; s++) {
      const u = (s + 0.5) / 4;
      const sx = THREE.MathUtils.lerp(57.2, 60.2, u);
      const sy = THREE.MathUtils.lerp(0.28, 1.15, u);
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.9, sy, 3.2), this.mats.mossyStone);
      st.position.set(sx, sy * 0.5, 42.8);
      this.group.add(st);
      this.addBuildingBox(sx, sy - 0.35, 42.8, 0.9, 0.4, 3.2, sy, true);
    }

    const shrineTerrace = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.7, 6.8), this.mats.ishigaki);
    shrineTerrace.position.set(63.4, 0.3, 43.2);
    shrineTerrace.receiveShadow = true;
    const shrineFloor = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.12, 6.6), this.mats.mossyStone);
    shrineFloor.position.set(63.4, 1.11, 43.2);
    this.group.add(shrineTerrace, shrineFloor);
    this.addBuildingBox(63.4, 0.75, 43.2, 7.2, 0.45, 6.8, 1.15, true);

    const jizoShrine = new THREE.Group();
    for (const jx of [-1.45, 1.45]) {
      const jp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 2.35, 6), this.mats.cedar);
      jp.position.set(jx, 1.17, 0);
      jizoShrine.add(jp);
    }
    const jRope = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.0, 7), this.mats.shimenawaRope);
    jRope.rotation.z = Math.PI / 2;
    jRope.position.set(0, 1.9, 0);
    const jRoof = this.buildRoof(3.6, 2.2, 2.3, { ridgeTrim: this.mats.cedar });
    jizoShrine.add(jRope, jRoof);
    for (const ox of [-0.85, 0, 0.85]) {
      const shide = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.45), this.mats.shidePaper);
      shide.position.set(ox, 1.62, 0.08);
      jizoShrine.add(shide);
      this.swayingCloths.push({ mesh: shide, phase: ox * 2.5, amp: 0.14 });
    }
    // 3 Stone Jizo Statues wearing red lacquer cloth bibs
    for (const [jx, sc] of [
      [-0.78, 0.92],
      [0, 1.05],
      [0.78, 0.9],
    ]) {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.18 * sc, 0.24 * sc, 0.56 * sc, 8), this.mats.mossyStone);
      body.position.set(jx, 0.28 * sc, -0.35);
      const bib = new THREE.Mesh(new THREE.ConeGeometry(0.22 * sc, 0.24 * sc, 8), this.mats.crimsonLacquer);
      bib.position.set(jx, 0.45 * sc, -0.33);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.16 * sc, 8, 8), this.mats.mossyStone);
      head.position.set(jx, 0.68 * sc, -0.35);
      jizoShrine.add(body, bib, head);
    }
    jizoShrine.position.set(62.2, 1.15, 42.4);
    this.group.add(jizoShrine);

    // Mossy Boulder & Hidden Cliffside Rare Chest (#92) at (65.2, 1.15, 44.6)
    const hideRock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 0), this.mats.mossyStone);
    hideRock.scale.set(1.2, 0.95, 1.0);
    hideRock.position.set(64.5, 1.65, 42.4);
    this.group.add(hideRock);
    this.group.add(this.buildChest(65.3, 1.15, 44.8, -0.65, 'iron'));
    const cliffToro = this.buildToro(60.5, 1.15, 44.6);
    cliffToro.scale.setScalar(0.82);
    this.group.add(cliffToro);

    this.registerHotspot({
      id: 'mountain_shrine_stash',
      conceptId: 92,
      titleKey: 'inspectMountainShrineTitle',
      descKey: 'inspectMountainShrineDesc',
      soundKind: 'scroll',
      x: 64.2,
      y: 1.15,
      z: 44.1,
      radius: 2.9,
      markerY: 1.21,
    });
  }

  // ---------------------------------------------------------------------------
  // 5. CINEMATIC LANTERN POOLS, MULTI-LAYER WATER MIST & FIREFLY SWARMS
  // ---------------------------------------------------------------------------
  private buildCinematicLanternsMistAndFireflies() {
    // A. INSTANCED AMBER LIGHT POOLS ACROSS ALL NEW STAGES & STAIRS
    const amberPools: [number, number, number, number][] = [
      [-28.0, 1.11, -22.2, 7.6], // Drunken Crane Tavern interior hearth
      [-31.2, 1.11, -25.1, 4.6], // Tavern secret backroom lantern
      [-24.8, 0.38, 4.4, 6.2], // Artisan workshop open porch
      [-26.5, 0.38, 62.2, 5.8], // South carpenter veranda
      [-17.8, 0.26, -4.0, 7.2], // Shinobi Forge warm floor reflection
      [-11.5, 0.16, -25.2, 5.4], // Dojo sparring deck
      [-22.2, 0.62, 33.4, 4.8], // West Junk boarding gangplank
      [-26.2, 1.35, 31.0, 6.2], // West Junk deck lantern pool
      [29.8, 0.58, 22.8, 5.0], // East Junk mooring jetty
      [31.8, 1.35, 30.0, 6.2], // East Junk cargo deck pool
      [54.5, 0.85, 19.0, 5.0], // Gorge mossy stairs pool
      [63.2, 1.39, 18.8, 7.2], // Waterfall Tea Pavilion golden tatami glow
      [56.2, 1.16, 31.0, 5.2], // Gorge bamboo bridge center
      [62.2, 1.18, 43.2, 6.4], // South Jizo Shrine terrace pool
    ];
    const poolInst = new THREE.InstancedMesh(
      this.trackGeo(new THREE.PlaneGeometry(1, 1)),
      this.mats.lightPoolAmber,
      amberPools.length
    );
    const dummy = new THREE.Object3D();
    amberPools.forEach(([px, py, pz, sc], idx) => {
      dummy.position.set(px, py, pz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(sc, sc, 1);
      dummy.updateMatrix();
      poolInst.setMatrixAt(idx, dummy.matrix);
    });
    poolInst.instanceMatrix.needsUpdate = true;
    poolInst.computeBoundingSphere();
    this.group.add(poolInst);

    // Volumetric warm light cones along Gorge Trailhead, Waterfall Tea Pavilion & Junk Boarding Points
    const coneSpecs: [number, number, number][] = [
      [49.8, 1.35, 18.6],
      [63.4, 2.75, 20.2],
      [29.0, 1.35, 25.0],
      [-21.2, 1.35, 34.0],
      [-25.5, 1.9, 4.2],
    ];
    for (const [cx, cy, cz] of coneSpecs) {
      const cone = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.32, 1.65, 2.65, 10, 1, true)),
        this.mats.warmLightCone
      );
      cone.position.set(cx, cy, cz);
      this.group.add(cone);
    }

    // Extra Gorge Stone Toro Lanterns along Mountain Stairs
    for (const [lx, ly, lz] of [
      [52.6, 0.42, 16.8],
      [58.6, 1.35, 16.4],
      [66.2, 1.35, 21.8],
    ]) {
      const toro = this.buildToro(lx, ly, lz);
      toro.scale.setScalar(0.82);
      this.group.add(toro);
    }

    // B. MULTI-LAYERED CANAL, WELL CRYPT & WATERFALL MIST RIBBONS
    const mistSpecs: [number, number, number, number, number, number][] = [
      [-26, -0.1, 29.0, 22, 11, 2.8], // Around West Junk hull
      [32, -0.1, 31.5, 22, 11, 2.8], // Around East Junk hull
      [4, -0.12, 30.8, 28, 12, 3.2], // Mid-canal drift
      [56, 0.05, 31.0, 20, 14, 2.5], // Gorge stream under bamboo bridge
      [70.5, 1.15, 31.0, 14, 15, 1.8], // Dense plunge-pool waterfall mist bank
      [69.0, 2.4, 31.0, 12, 12, 1.4], // Upper waterfall spray halo
      [-54, 0.35, -48.0, 11, 11, 1.5], // Secret Well Crypt drifting veil
    ];
    mistSpecs.forEach(([mx, my, mz, mw, md, ampX], i) => {
      const plane = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(mw, md)), this.mats.mistSheet);
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(mx, my, mz);
      this.group.add(plane);
      this.mistRibbons.push({
        mesh: plane,
        baseX: mx,
        baseZ: mz,
        ampX,
        speed: 0.28 + (i % 3) * 0.07,
        phase: i * 1.15,
      });
    });

    // C. GOLDEN-EMERALD FIREFLY SWARMS (ZERO-ALLOCATION DRIFT OVER GORGE, CANAL, WELL & DOJO)
    const count = 96;
    const pos = new Float32Array(count * 3);
    this.fireflyBasePos = new Float32Array(count * 3);
    this.fireflyPhases = new Float32Array(count);

    const anchors: [number, number, number, number][] = [
      [63.2, 2.4, 20.0, 6.0], // Waterfall Tea Pavilion
      [67.5, 2.0, 31.0, 7.5], // Gorge Waterfall mist edge
      [56.2, 2.0, 31.0, 5.5], // Bamboo Gorge Bridge
      [62.2, 2.1, 43.2, 5.0], // South Jizo Shrine
      [-54.0, 1.6, -48.0, 5.5], // Secret Well Crypt
      [-11.0, 1.6, -25.5, 4.5], // Dojo Bamboo Grove
      [-23.5, 1.2, 34.5, 5.5], // West Junk & Willow bank
      [30.5, 1.2, 24.5, 5.5], // East Junk Mooring
    ];

    for (let i = 0; i < count; i++) {
      const a = anchors[i % anchors.length];
      const ang = (i * 2.39996) % (Math.PI * 2);
      const r = 0.8 + ((i * 17) % 100) * 0.01 * a[3];
      const fx = a[0] + Math.cos(ang) * r;
      const fy = a[1] + ((i % 5) - 2) * 0.42;
      const fz = a[2] + Math.sin(ang) * r;
      pos[i * 3] = fx;
      pos[i * 3 + 1] = fy;
      pos[i * 3 + 2] = fz;
      this.fireflyBasePos[i * 3] = fx;
      this.fireflyBasePos[i * 3 + 1] = fy;
      this.fireflyBasePos[i * 3 + 2] = fz;
      this.fireflyPhases[i] = i * 0.77;
    }

    const ffGeo = this.trackGeo(new THREE.BufferGeometry());
    ffGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const ffMat = this.trackMat(
      new THREE.PointsMaterial({
        color: 0xbef264,
        size: 0.27,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.fireflyPoints = new THREE.Points(ffGeo, ffMat);
    this.group.add(this.fireflyPoints);
  }

  public getInspectPrompt(playerPos: THREE.Vector3): WorldInspectPrompt | null {
    let best: Phase6Hotspot | null = null;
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
    let best: Phase6Hotspot | null = null;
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
    // 1. Tavern Wine Cellar Hatch Lid & Inner Glow
    if (this.cellarHatchPivot) {
      const targetRot = this.cellarHatchOpen ? -0.88 : 0;
      this.cellarHatchPivot.rotation.x = THREE.MathUtils.damp(this.cellarHatchPivot.rotation.x, targetRot, 7, dt);
    }
    if (this.cellarGlowPlane) {
      const m = this.cellarGlowPlane.material as THREE.MeshBasicMaterial;
      m.opacity = this.cellarHatchOpen ? 0.55 + Math.sin(t * 3.2) * 0.1 : 0.14;
    }

    // 2. West Junk Brass Ship Bell Swing
    if (this.shipBellPivot) {
      if (this.shipBellSwing > 0.01) {
        this.shipBellSwing = Math.max(0, this.shipBellSwing - dt * 0.85);
        this.shipBellPivot.rotation.z = Math.sin(t * 10.5) * 0.42 * (this.shipBellSwing / 2.6);
      } else {
        this.shipBellPivot.rotation.z = Math.sin(t * 1.4) * 0.04;
      }
    }

    // 3. Dojo Wing Chun Dummy Swing
    if (this.dummyPivot) {
      if (this.dummySwing > 0.01) {
        this.dummySwing = Math.max(0, this.dummySwing - dt * 1.25);
        const s = this.dummySwing / 2.0;
        this.dummyPivot.rotation.z = Math.sin(t * 19.0) * 0.14 * s;
        this.dummyPivot.rotation.x = Math.cos(t * 15.0) * 0.11 * s;
      } else {
        this.dummyPivot.rotation.z = THREE.MathUtils.damp(this.dummyPivot.rotation.z, 0, 8, dt);
        this.dummyPivot.rotation.x = THREE.MathUtils.damp(this.dummyPivot.rotation.x, 0, 8, dt);
      }
    }

    // 4. Forge Anvil Sparks & Hearth Flash
    if (this.forgeHearthBurst > 0) {
      this.forgeHearthBurst = Math.max(0, this.forgeHearthBurst - dt * 1.1);
    }
    if (this.forgeGlowDome) {
      const fm = this.forgeGlowDome.material as THREE.MeshBasicMaterial;
      fm.opacity = 0.2 + Math.sin(t * 7.2) * 0.05 + this.forgeHearthBurst * 0.35;
      const sc = 0.95 + this.forgeHearthBurst * 0.45;
      this.forgeGlowDome.scale.setScalar(sc);
    }
    for (const sp of this.forgeSparks) {
      if (sp.life <= 0) continue;
      sp.life -= dt;
      if (sp.life <= 0) {
        sp.mesh.visible = false;
        continue;
      }
      sp.vel.y -= 9.5 * dt;
      sp.mesh.position.addScaledVector(sp.vel, dt);
      if (sp.mesh.position.y < 0.26) {
        sp.mesh.position.y = 0.26;
        sp.vel.y *= -0.35;
        sp.vel.x *= 0.72;
        sp.vel.z *= 0.72;
      }
      const sScale = Math.max(0.15, sp.life / sp.maxLife);
      sp.mesh.scale.setScalar(sScale);
    }

    // 5. Secret Well Crypt Vortex Ring
    if (this.cryptBurst > 0) {
      this.cryptBurst = Math.max(0, this.cryptBurst - dt);
    }
    if (this.cryptRing) {
      this.cryptRing.rotation.z += dt * (0.45 + this.cryptBurst * 2.2);
      const pulse = 1 + Math.sin(t * 2.4) * 0.05 + this.cryptBurst * 0.14;
      this.cryptRing.scale.set(pulse, pulse, 1);
    }

    // 6. Waterfall Tea Pavilion Bamboo Shishi-Odoshi Kakehi
    if (this.kakehiArmPivot) {
      this.kakehiTimer = (this.kakehiTimer + dt) % 6.5;
      if (this.kakehiManualTip > 0) {
        this.kakehiManualTip = Math.max(0, this.kakehiManualTip - dt * 1.4);
      }
      const autoTip = this.kakehiTimer > 5.4 && this.kakehiTimer < 6.0 ? Math.sin(((this.kakehiTimer - 5.4) / 0.6) * Math.PI) : 0;
      const tipStrength = Math.max(autoTip, Math.sin(this.kakehiManualTip * Math.PI));
      this.kakehiArmPivot.rotation.x = -0.22 + tipStrength * 0.75;
    }

    // 7. Passive Proximity-Reactive Bamboo Stalks (#33)
    if (this.bambooRustleCooldown > 0) {
      this.bambooRustleCooldown -= dt;
    }
    let brushedBamboo = false;
    for (const bs of this.reactiveBamboo) {
      const dx = bs.worldX - playerPos.x;
      const dz = bs.worldZ - playerPos.z;
      const distSq = dx * dx + dz * dz;
      let targetTiltX = Math.sin(t * 1.9 + bs.phase) * 0.04;
      let targetTiltZ = Math.cos(t * 1.6 + bs.phase) * 0.04;

      if (distSq < 2.89 && playerPos.y < 4.5) {
        const dist = Math.max(0.25, Math.sqrt(distSq));
        const push = (1 - dist / 1.7) * 0.36;
        targetTiltZ += -(dx / dist) * push;
        targetTiltX += (dz / dist) * push;
        if (playerSpeed > 1.6) brushedBamboo = true;
      }

      bs.tiltX = THREE.MathUtils.damp(bs.tiltX, targetTiltX, 9, dt);
      bs.tiltZ = THREE.MathUtils.damp(bs.tiltZ, targetTiltZ, 9, dt);
      bs.pivot.rotation.set(bs.tiltX, 0, bs.tiltZ);
    }
    if (brushedBamboo && this.bambooRustleCooldown <= 0) {
      this.bambooRustleCooldown = 1.25;
      soundEngine.playBambooRustle();
    }

    // 8. Swaying Jizo Shrine Shide & Tavern Curtains
    for (const sc of this.swayingCloths) {
      sc.mesh.rotation.x = Math.sin(t * 2.1 + sc.phase) * sc.amp;
    }

    // 9. Multi-Layered Drifting Mist Ribbons
    for (const m of this.mistRibbons) {
      m.mesh.position.x = m.baseX + Math.sin(t * m.speed + m.phase) * m.ampX;
      m.mesh.position.z = m.baseZ + Math.cos(t * m.speed * 0.7 + m.phase) * 0.75;
    }

    // 10. Drifting Golden-Emerald Firefly Swarms
    if (this.fireflyPoints) {
      const attr = this.fireflyPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < this.fireflyPhases.length; i++) {
        const idx = i * 3;
        const ph = this.fireflyPhases[i];
        arr[idx] = this.fireflyBasePos[idx] + Math.sin(t * 0.9 + ph) * 1.35;
        arr[idx + 1] = this.fireflyBasePos[idx + 1] + Math.sin(t * 1.45 + ph * 1.7) * 0.58;
        arr[idx + 2] = this.fireflyBasePos[idx + 2] + Math.cos(t * 0.85 + ph * 1.3) * 1.35;
      }
      attr.needsUpdate = true;
      const ffMat = this.fireflyPoints.material as THREE.PointsMaterial;
      ffMat.opacity = 0.65 + Math.sin(t * 2.6) * 0.25;
    }

    // 11. Nearby Inspect Marker Pulse
    for (const hs of this.hotspots) {
      if (!hs.beaconRing) continue;
      const dx = playerPos.x - hs.pos.x;
      const dz = playerPos.z - hs.pos.z;
      const near = dx * dx + dz * dz < 81 && Math.abs(playerPos.y - hs.pos.y) <= hs.maxVerticalDelta + 1.2;
      hs.beaconRing.visible = near;
      if (near) {
        const s = 0.92 + Math.sin(t * 3.8 + hs.conceptId) * 0.14;
        hs.beaconRing.scale.set(s, s, 1);
      }
    }
  }

  public dispose() {
    this.disposableGeoms.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
