import * as THREE from 'three';
import type { AncientEastMaterialSet } from './AncientEastMaterials';
import type { BuildingData } from './CityGenerator';
import type { InspectSoundKind, WorldInspectPrompt } from './WorldTypes';
import { createRanmaLatticeGeo, setUvRect } from './AncientEastMeshUtils';

interface TownHotspot extends WorldInspectPrompt {
  pos: THREE.Vector3;
  radius: number;
  maxVerticalDelta: number;
  beaconRing: THREE.Mesh;
  onInspect?: () => void;
}

interface SteamPuff {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  baseZ: number;
  rise: number;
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

type FacadeStyle = 'plaster' | 'cedar' | 'charred' | 'warm_cream';
type ShopKind = 'bathhouse' | 'noodles' | 'bakery' | 'silk' | 'tea' | 'pottery' | 'apothecary';
type StairSide = 'south' | 'north' | 'east' | 'west';

interface MachiyaSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  rotY: number;
  style?: FacadeStyle;
  isOpenShop?: boolean;
  shopKind?: ShopKind;
  hasBalcony?: boolean;
  hasLoftStair?: StairSide;
  isEnterableLoft?: boolean;
  hasSecretAttic?: boolean;
  thatched?: boolean;
}

export class AncientEastPhase7TownBuilder {
  public group = new THREE.Group();
  public performerPulseTimer = 0;

  private hotspots: TownHotspot[] = [];
  private disposableGeoms: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  private charredPineMat: THREE.MeshStandardMaterial;
  private warmCreamMat: THREE.MeshStandardMaterial;
  private thatchMat: THREE.MeshStandardMaterial;
  private lanternPoolMatrices: THREE.Matrix4[] = [];
  private instDummy = new THREE.Object3D();

  private swayingCloths: { mesh: THREE.Mesh; baseRotX: number; phase: number; amp: number }[] = [];
  private hangingGarlands: { group: THREE.Group; phase: number }[] = [];
  private steamPuffs: SteamPuff[] = [];
  private atticStashGlow: THREE.Mesh | null = null;
  private atticBurst = 0;
  private bathBurst = 0;
  private noodleBurst = 0;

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

    this.charredPineMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x261f1b, roughness: 0.88, metalness: 0.04 })
    );
    this.warmCreamMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc8bba4, roughness: 0.9, metalness: 0.02 })
    );
    this.thatchMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x7c6336, roughness: 0.96, metalness: 0.01 })
    );

    this.buildUrbanPavingAndCourtyards();
    this.buildTownQuartersHouses();
    this.buildRooftopParkourAndAlleyGarlands();
    this.buildInteractiveCityHotspots();
    this.finalizeInstancedLightPools();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeoms.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private pushPool(x: number, y: number, z: number, sx: number, sz: number) {
    this.instDummy.position.set(x, y, z);
    this.instDummy.rotation.set(-Math.PI / 2, 0, 0);
    this.instDummy.scale.set(sx, sz, 1);
    this.instDummy.updateMatrix();
    this.lanternPoolMatrices.push(this.instDummy.matrix.clone());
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
        color: 0xfbbf24,
        transparent: true,
        opacity: 0.45,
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
      radius: spec.radius ?? 2.9,
      maxVerticalDelta: spec.maxVerticalDelta ?? 2.1,
      beaconRing: ring,
      onInspect: spec.onInspect,
    });
  }

  // Transform a local bounding box centered around building origin into world Box3
  private pushRotatedObstacle(
    bx: number,
    bz: number,
    rotY: number,
    minLX: number,
    maxLX: number,
    minY: number,
    maxY: number,
    minLZ: number,
    maxLZ: number
  ) {
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const corners: [number, number][] = [
      [minLX, minLZ],
      [maxLX, minLZ],
      [maxLX, maxLZ],
      [minLX, maxLZ],
    ];
    let minWX = Infinity;
    let maxWX = -Infinity;
    let minWZ = Infinity;
    let maxWZ = -Infinity;
    for (const [lx, lz] of corners) {
      const wx = bx + lx * c + lz * s;
      const wz = bz - lx * s + lz * c;
      if (wx < minWX) minWX = wx;
      if (wx > maxWX) maxWX = wx;
      if (wz < minWZ) minWZ = wz;
      if (wz > maxWZ) maxWZ = wz;
    }
    this.obstacles.push(new THREE.Box3(new THREE.Vector3(minWX, minY, minWZ), new THREE.Vector3(maxWX, maxY, maxWZ)));
  }

  // ---------------------------------------------------------------------------
  // 1. SIDE STREET COBBLESTONE LANES & COURTYARD DETAILS (#28, #31, #40)
  // ---------------------------------------------------------------------------
  private buildUrbanPavingAndCourtyards() {
    // Stone lane ribbons connecting main avenues into the new NW, NE, SW, SE districts
    const laneSpecs: [number, number, number, number][] = [
      [-46, -14, 48, 3.6], // West cross street into NW Lantern Lane
      [44, -14, 48, 3.6],  // East cross street into NE Merchant Alley
      [-63, -6, 3.8, 38],  // NW Lantern Alley north-south strip
      [61.5, -24, 3.8, 48], // NE Merchant Alley north-south strip
      [-42, 62, 3.6, 30],  // SW Harbor Alley strip
      [39.5, 65, 3.6, 28], // SE Canal Alley strip
      [0, 62, 54, 3.6],    // South Market cross street
    ];
    for (const [lx, lz, lw, ld] of laneSpecs) {
      const strip = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(lw, 0.06, ld)), this.mats.axialStone);
      strip.position.set(lx, 0.02, lz);
      strip.receiveShadow = true;
      this.group.add(strip);
    }

    // Courtyard Small Stone Wells (#28) in NW (-49.2, 0.5) & SW (-56.5, 65.5)
    for (const [wx, wz] of [
      [-49.2, 0.5],
      [-56.5, 65.5],
    ]) {
      const well = new THREE.Group();
      const rim = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.95, 1.05, 0.78, 12)), this.mats.ishigaki);
      rim.position.y = 0.39;
      const water = new THREE.Mesh(this.trackGeo(new THREE.CircleGeometry(0.72, 12)), this.mats.water);
      water.rotation.x = -Math.PI / 2;
      water.position.y = 0.52;
      const capBeam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.1, 0.14, 0.14)), this.mats.cedar);
      capBeam.position.y = 2.05;
      for (const px of [-0.88, 0.88]) {
        const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.07, 0.09, 2.0, 6)), this.mats.cedar);
        post.position.set(px, 1.0, 0);
        well.add(post);
      }
      const bucket = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.22, 0.18, 0.28, 8)), this.mats.cedar);
      bucket.position.set(0.28, 1.15, 0);
      well.add(rim, water, capBeam, bucket);
      well.position.set(wx, 0, wz);
      this.group.add(well);
      this.obstacles.push(new THREE.Box3(new THREE.Vector3(wx - 1.0, 0, wz - 1.0), new THREE.Vector3(wx + 1.0, 1.2, wz + 1.0)));
    }

    // Courtyard Wooden Benches (#40) & Stone Tōrō Lanterns
    for (const [bx, bz, rot] of [
      [-48.5, -2.5, 0.4],
      [-54.5, 62.5, 0],
      [45.5, -36, -0.5],
      [44.5, 69.5, 0.3],
      [-6.5, 64, 0.1],
    ]) {
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.1, 0.1, 0.56)), this.mats.cedar);
      seat.position.y = 0.48;
      for (const lx of [-0.78, 0.78]) {
        const leg = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.12, 0.48, 0.5)), this.mats.cedar);
        leg.position.set(lx, 0.24, 0);
        bench.add(leg);
      }
      bench.position.set(bx, 0, bz);
      bench.rotation.y = rot;
      this.group.add(bench);
    }

    for (const [tx, tz] of [
      [-63, -24],
      [-63, 13],
      [61.5, -52],
      [61.5, 2],
      [-42, 48],
      [39.5, 51],
    ]) {
      this.group.add(this.buildToro(tx, 0, tz));
      this.pushPool(tx, 0.04, tz, 3.8, 3.8);
    }

    // Compact Courtyard Cherry Blossom Trees (#31)
    for (const [sx, sz, sc] of [
      [-50.5, 67.5, 0.78],
      [44.5, -40, 0.75],
      [58.5, 76, 0.8],
    ]) {
      const mini = new THREE.Group();
      const trunk = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.2, 0.32, 2.2, 7)), this.mats.sakuraTrunk);
      trunk.position.y = 1.1;
      trunk.rotation.z = 0.14;
      const crown1 = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(1.45, 1)), this.mats.sakuraBlossom);
      crown1.scale.set(1.25, 0.75, 1.25);
      crown1.position.set(-0.2, 2.65, 0);
      const crown2 = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(1.1, 1)), this.mats.sakuraBlossom);
      crown2.scale.set(1.2, 0.72, 1.2);
      crown2.position.set(0.6, 2.35, 0.4);
      mini.add(trunk, crown1, crown2);
      mini.position.set(sx, 0, sz);
      mini.scale.setScalar(sc);
      this.group.add(mini);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. PROCEDURAL MACHIYA TOWNHOUSES, SHOPS, SENTŌ BATHHOUSE & ROOF LOFTS
  // ---------------------------------------------------------------------------
  private buildTownQuartersHouses() {
    const specs: MachiyaSpec[] = [
      // --- Quarter 1: North-West Lantern Lane & Sentō Bathhouse ---
      { x: -56, z: -8, w: 11.5, h: 6.8, d: 9.8, rotY: Math.PI / 2, style: 'cedar', isOpenShop: true, shopKind: 'bathhouse', hasLoftStair: 'south' },
      { x: -56, z: 7, w: 9.4, h: 6.0, d: 8.6, rotY: Math.PI / 2, style: 'warm_cream', isOpenShop: true, shopKind: 'bakery' },
      { x: -70, z: -18, w: 9.0, h: 7.4, d: 10.2, rotY: Math.PI / 2, style: 'plaster', hasLoftStair: 'east', isEnterableLoft: true },
      { x: -70, z: -5.5, w: 8.8, h: 6.4, d: 9.6, rotY: Math.PI / 2, style: 'charred', hasBalcony: true },
      { x: -70, z: 7.5, w: 9.2, h: 6.9, d: 9.4, rotY: Math.PI / 2, style: 'warm_cream', hasBalcony: true },
      { x: -45.5, z: 10.5, w: 8.2, h: 5.4, d: 7.4, rotY: 0, style: 'cedar', thatched: true },

      // --- Quarter 2: North-East Merchant Row, Night Noodle Stall & Secret Attic ---
      { x: 54, z: -8, w: 10.0, h: 5.9, d: 8.6, rotY: -Math.PI / 2, style: 'cedar', isOpenShop: true, shopKind: 'noodles' },
      { x: 54, z: -21, w: 9.6, h: 7.2, d: 8.8, rotY: -Math.PI / 2, style: 'plaster', isOpenShop: true, shopKind: 'silk', hasBalcony: true },
      { x: 55, z: -48, w: 9.2, h: 6.8, d: 8.8, rotY: -Math.PI / 2, style: 'warm_cream', hasBalcony: true },
      { x: 69, z: -42, w: 9.2, h: 8.0, d: 10.0, rotY: -Math.PI / 2, style: 'charred', hasLoftStair: 'west', isEnterableLoft: true },
      { x: 69, z: -24, w: 9.0, h: 6.8, d: 10.2, rotY: -Math.PI / 2, style: 'plaster', hasBalcony: true },
      { x: 69, z: -6, w: 9.4, h: 7.8, d: 10.2, rotY: -Math.PI / 2, style: 'cedar', hasLoftStair: 'west', isEnterableLoft: true, hasSecretAttic: true },

      // --- Quarter 3: Central Avenue Flanking Shopfronts ---
      { x: -11.5, z: 8.5, w: 7.2, h: 5.6, d: 7.4, rotY: Math.PI / 2, style: 'warm_cream', isOpenShop: true, shopKind: 'tea' },
      { x: 11.5, z: 7.5, w: 7.4, h: 5.8, d: 7.4, rotY: -Math.PI / 2, style: 'charred', isOpenShop: true, shopKind: 'pottery' },
      { x: -16.5, z: -52, w: 8.0, h: 6.4, d: 7.8, rotY: Math.PI / 2, style: 'charred', hasBalcony: true },
      { x: 16.5, z: -52, w: 8.0, h: 6.6, d: 7.8, rotY: -Math.PI / 2, style: 'warm_cream', hasBalcony: true },

      // --- Quarter 4: South Harbor Residential District & Market Streets ---
      { x: -14, z: 72, w: 8.6, h: 6.2, d: 7.4, rotY: Math.PI, style: 'plaster', isOpenShop: true, shopKind: 'apothecary' },
      { x: 14, z: 72, w: 8.6, h: 6.0, d: 7.4, rotY: Math.PI, style: 'warm_cream', isOpenShop: true, shopKind: 'silk' },
      { x: -50, z: 56, w: 9.2, h: 7.2, d: 9.2, rotY: Math.PI / 2, style: 'cedar', hasBalcony: true },
      { x: -64, z: 58, w: 8.4, h: 5.5, d: 8.0, rotY: 0, style: 'charred', thatched: true },
      { x: -62, z: 74, w: 9.6, h: 7.0, d: 8.6, rotY: 0, style: 'plaster', hasLoftStair: 'north', isEnterableLoft: true },
      { x: 48, z: 62, w: 9.0, h: 7.2, d: 9.4, rotY: -Math.PI / 2, style: 'warm_cream', hasBalcony: true },
      { x: 50, z: 77, w: 9.4, h: 6.6, d: 8.2, rotY: Math.PI, style: 'charred', hasBalcony: true },
      { x: 64, z: 66, w: 8.6, h: 5.8, d: 8.6, rotY: -Math.PI / 2, style: 'cedar', thatched: true },
      { x: -15, z: 84, w: 8.8, h: 6.6, d: 7.6, rotY: Math.PI / 2, style: 'cedar', hasBalcony: true },
      { x: 15, z: 84, w: 8.8, h: 6.6, d: 7.6, rotY: -Math.PI / 2, style: 'plaster', hasBalcony: true },
    ];

    specs.forEach((spec, idx) => this.createMachiyaBuilding(spec, idx));
  }

  private createMachiyaBuilding(spec: MachiyaSpec, idx: number) {
    const { x, z, w, h, d, rotY } = spec;
    const g = new THREE.Group();

    const wallMat =
      spec.style === 'charred'
        ? this.charredPineMat
        : spec.style === 'warm_cream'
          ? this.warmCreamMat
          : spec.style === 'cedar'
            ? this.mats.cedar
            : this.mats.plaster;

    // Low walkable stone plinth (0.26m <= 0.30m step-up threshold!)
    const basePlinth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 0.35, 0.26, d + 0.35)), this.mats.ishigaki);
    basePlinth.position.y = 0.13;
    basePlinth.receiveShadow = true;
    g.add(basePlinth);

    const lowerH = h * 0.48;
    const upperH = h * 0.52;
    const upperY = 0.26 + lowerH;
    const isWalkableLower = Boolean(spec.isOpenShop);

    if (isWalkableLower) {
      // Open front veranda shop hall (walkable inside at y = 0.26)
      const rearWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w - 0.35, lowerH, 0.32)), wallMat);
      rearWall.position.set(0, 0.26 + lowerH / 2, -d / 2 + 0.24);
      const leftWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, lowerH, d - 0.35)), wallMat);
      leftWall.position.set(-w / 2 + 0.24, 0.26 + lowerH / 2, 0);
      const rightWall = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.36, lowerH, d - 0.35)), wallMat);
      rightWall.position.set(w / 2 - 0.24, 0.26 + lowerH / 2, 0);
      const verandaFloor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w - 0.6, 0.08, d - 0.5)), this.mats.tatamiMat);
      verandaFloor.position.set(0, 0.27, 0);
      const interiorBackShoji = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w * 0.62, lowerH * 0.68, 0.14)), this.mats.shoji);
      interiorBackShoji.position.set(0, 0.26 + lowerH * 0.44, -d / 2 + 0.46);
      g.add(rearWall, leftWall, rightWall, verandaFloor, interiorBackShoji);

      // Walkable lower colliders (walls only so player steps straight into shop/bathhouse)
      this.pushRotatedObstacle(x, z, rotY, -w / 2, w / 2, 0, 0.26, -d / 2, d / 2);
      this.pushRotatedObstacle(x, z, rotY, -w / 2, w / 2, 0.26, upperY, -d / 2, -d / 2 + 0.5);
      this.pushRotatedObstacle(x, z, rotY, -w / 2, -w / 2 + 0.52, 0.26, upperY, -d / 2, d / 2);
      this.pushRotatedObstacle(x, z, rotY, w / 2 - 0.52, w / 2, 0.26, upperY, -d / 2, d / 2);

      // Shop / Bathhouse interior furniture & props
      this.populateShopInterior(g, spec, x, z, rotY);
    } else {
      const lowerBox = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w - 0.3, lowerH, d - 0.3)), wallMat);
      lowerBox.position.y = 0.26 + lowerH / 2;
      lowerBox.castShadow = true;
      lowerBox.receiveShadow = true;
      g.add(lowerBox);
    }

    // Upper story (solid box unless enterable upper loft!)
    if (spec.isEnterableLoft) {
      const loftFloor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w - 0.35, 0.24, d - 0.35)), this.mats.cedar);
      loftFloor.position.y = upperY;
      const loftBack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w - 0.35, upperH, 0.3)), wallMat);
      loftBack.position.set(0, upperY + upperH / 2, -d / 2 + 0.24);
      const loftL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, upperH, d - 0.35)), wallMat);
      loftL.position.set(-w / 2 + 0.24, upperY + upperH / 2, 0);
      const loftR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, upperH, d - 0.35)), wallMat);
      loftR.position.set(w / 2 - 0.24, upperY + upperH / 2, 0);
      const loftShoji = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w * 0.5, upperH * 0.68, 0.14)), this.mats.shoji);
      loftShoji.position.set(-w * 0.16, upperY + upperH * 0.45, d / 2 - 0.24);
      const loftDeck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 0.4, 0.2, 1.9)), this.mats.cedar);
      loftDeck.position.set(0, upperY, d / 2 + 0.8);
      const rail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 0.3, 0.1, 0.12)), this.mats.crimsonLacquer);
      rail.position.set(0, upperY + 0.72, d / 2 + 1.68);
      const loftChest = this.buildChest(w * 0.22, upperY + 0.12, -d * 0.2, 0.2, 'common');
      const loftLamp = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.16, 0.16, 0.4, 8)), this.mats.paperLanternWarm);
      loftLamp.position.set(-w * 0.22, upperY + 0.9, -d * 0.22);
      g.add(loftFloor, loftBack, loftL, loftR, loftShoji, loftDeck, rail, loftChest, loftLamp);

      // Colliders: solid lower floor + open upper loft walls + walkable loft deck (isBridge)
      this.pushRotatedObstacle(x, z, rotY, -w / 2, w / 2, 0, upperY, -d / 2, d / 2);
      this.pushRotatedObstacle(x, z, rotY, -w / 2, w / 2, upperY, upperY + upperH, -d / 2, -d / 2 + 0.45);
      this.pushRotatedObstacle(x, z, rotY, -w / 2, -w / 2 + 0.45, upperY, upperY + upperH, -d / 2, d / 2);
      this.pushRotatedObstacle(x, z, rotY, w / 2 - 0.45, w / 2, upperY, upperY + upperH, -d / 2, d / 2);

      const bw = Math.abs(Math.cos(rotY)) > 0.7 ? w : d + 1.9;
      const bd = Math.abs(Math.cos(rotY)) > 0.7 ? d + 1.9 : w;
      this.addBuildingBox(x, upperY - 0.3, z, bw, 0.4, bd, upperY + 0.12, true);
    } else {
      const upperBox = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w - 0.32, upperH, d - 0.32)), wallMat);
      upperBox.position.y = upperY + upperH / 2;
      upperBox.castShadow = true;
      upperBox.receiveShadow = true;
      g.add(upperBox);
    }

    // Timber belt & corner posts + kōshi lattice windows + shoji glow
    const belt = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w - 0.12, 0.24, d - 0.12)), this.mats.cedar);
    belt.position.y = upperY;
    const upperWin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w - 0.24, upperH * 0.34, d * 0.56)), this.mats.shoji);
    upperWin.position.y = upperY + upperH * 0.52;
    const frontWin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w * 0.56, upperH * 0.34, d - 0.22)), this.mats.shoji);
    frontWin.position.y = upperY + upperH * 0.52;
    g.add(belt, upperWin, frontWin);

    for (const px of [-w / 2 + 0.22, w / 2 - 0.22]) {
      for (const pz of [-d / 2 + 0.22, d / 2 - 0.22]) {
        const post = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.28, h, 0.28)), this.mats.cedar);
        post.position.set(px, 0.26 + h / 2, pz);
        g.add(post);
      }
    }

    // Lower front kōshi wooden slats & glowing shoji for non-open shops + noren curtains
    if (!isWalkableLower) {
      const lowFrontShoji = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w * 0.52, lowerH * 0.42, d - 0.22)), this.mats.shoji);
      lowFrontShoji.position.y = 0.26 + lowerH * 0.48;
      g.add(lowFrontShoji);
    }

    // Overhanging entrance eaves + swaying noren + hanging red chōchin lanterns
    const eaves = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(w * 0.82, 0.16, 1.55)),
      spec.thatched ? this.thatchMat : this.mats.roofTile
    );
    eaves.position.set(0, 2.92, d / 2 + 0.65);
    eaves.rotation.x = 0.22;
    g.add(eaves);

    const ranmaGeo = createRanmaLatticeGeo(Math.min(3.6, w * 0.35), 0.44);
    this.trackGeo(ranmaGeo);
    const ranma = new THREE.Mesh(ranmaGeo, this.mats.vertexArchitecture);
    ranma.position.set(0, 2.65, d / 2 - 0.1);
    g.add(ranma);

    for (const nx of [-0.85, 0, 0.85]) {
      const noren = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(0.76, 0.85)),
        idx % 2 === 0 ? this.mats.norenIndigo : this.mats.clanBanner
      );
      noren.position.set(nx, 2.38, d / 2 + 1.15);
      g.add(noren);
      this.swayingCloths.push({ mesh: noren, baseRotX: 0, phase: nx * 1.3 + idx, amp: 0.065 });
    }

    for (const lx of [-w * 0.34, w * 0.34]) {
      const lan = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.22, 0.22, 0.56, 8)),
        idx % 3 === 0 ? this.mats.paperLanternWarm : this.mats.redLantern
      );
      lan.position.set(lx, 2.55, d / 2 + 1.05);
      g.add(lan);
    }

    if (spec.hasBalcony && !spec.isEnterableLoft) {
      const balDeck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 0.8, 0.2, 1.7)), this.mats.cedar);
      balDeck.position.set(0, upperY + 0.05, d / 2 + 0.72);
      const balRail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 0.7, 0.1, 0.12)), this.mats.crimsonLacquer);
      balRail.position.set(0, upperY + 0.76, d / 2 + 1.5);
      g.add(balDeck, balRail);
    }

    // Curved Pagoda Roof (or steep thatched peasant gable)
    const roofY = 0.26 + h - 0.08;
    const roof = this.buildRoof(w + 2.2, d + 2.2, roofY, {
      hasGoldFinials: idx % 4 === 0,
      hasFrontGable: Boolean(spec.isOpenShop || spec.hasSecretAttic),
      ridgeTrim: spec.thatched ? this.thatchMat : this.mats.cedar,
    });
    g.add(roof);

    // Optional Secret Roof Attic Dormer (69, -6) accessible via roof/loft stairs!
    if (spec.hasSecretAttic) {
      const attic = new THREE.Group();
      const atticFloor = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.2, 0.16, 4.4)), this.mats.tatamiMat);
      atticFloor.position.y = 0.08;
      const dormerBack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(4.0, 2.1, 0.24)), this.mats.cedar);
      dormerBack.position.set(0, 1.05, -2.0);
      const dormerL = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 2.1, 4.2)), this.mats.cedar);
      dormerL.position.set(-1.9, 1.05, 0);
      const dormerR = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.24, 2.1, 4.2)), this.mats.cedar);
      dormerR.position.set(1.9, 1.05, 0);
      const dormerShoji = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.2, 1.4, 0.12)), this.mats.shoji);
      dormerShoji.position.set(0, 1.0, -1.84);
      const atticChest = this.buildChest(0.85, 0.16, -0.75, -0.35, 'epic');
      const atticMapTable = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.3, 0.55, 0.9)), this.mats.lacquerBlack);
      atticMapTable.position.set(-0.7, 0.42, -0.5);
      const atticRoof = this.buildRoof(4.8, 5.0, 2.08, { ridgeTrim: this.mats.goldBronze });
      attic.add(atticFloor, dormerBack, dormerL, dormerR, dormerShoji, atticChest, atticMapTable, atticRoof);
      attic.position.set(0, roofY + 0.35, 0);
      g.add(attic);

      const glowOrb = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.36, 10, 8)), this.mats.chiWaterGlow);
      glowOrb.position.set(-0.7, roofY + 1.25, -0.5);
      this.atticStashGlow = glowOrb;
      g.add(glowOrb);
    }

    // Exterior Wooden Staircase up to Upper Loft (and Secret Attic roof platform)
    if (spec.hasLoftStair) {
      this.buildExteriorLoftStaircase(g, spec, upperY, roofY);
    }

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.group.add(g);

    // Main collision volume
    const bw = Math.abs(Math.cos(rotY)) > 0.7 ? w : d;
    const bd = Math.abs(Math.cos(rotY)) > 0.7 ? d : w;
    if (isWalkableLower) {
      // Upper story solid collider starts above ground veranda (y = upperY..roofY + 2.0)
      this.addBuildingBox(x, upperY, z, bw, upperH + 2.0, bd, roofY + 2.0);
    } else if (spec.isEnterableLoft) {
      // Walkable rooftop terrace aligned with upper staircase landing (y = roofY + 0.45)
      this.addBuildingBox(x, roofY - 0.1, z, bw, 0.55, bd, roofY + 0.45, true);
    } else {
      this.addBuildingBox(x, 0, z, bw, roofY + 2.0, bd, roofY + 2.0);
    }

    // Add warm amber lantern pool onto street in front of entrance (+Z local rotated to world)
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const poolX = x + (d / 2 + 2.2) * s;
    const poolZ = z + (d / 2 + 2.2) * c;
    this.pushPool(poolX, 0.045, poolZ, 4.4, 4.4);
  }

  private populateShopInterior(g: THREE.Group, spec: MachiyaSpec, wx: number, wz: number, rotY: number) {
    const { w, d, shopKind } = spec;

    if (shopKind === 'bathhouse') {
      // Sentō Bathhouse: Stone soaking tub with hot turquoise-blue water, wooden buckets & cedar partition
      const tubRim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.2, 0.62, 3.8)), this.mats.axialStone);
      tubRim.position.set(-1.1, 0.56, -1.6);
      const hotWater = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(4.5, 3.1)), this.mats.chiWaterGlow);
      hotWater.rotation.x = -Math.PI / 2;
      hotWater.position.set(-1.1, 0.89, -1.6);
      const divider = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.18, 2.4, 4.2)), this.mats.cedar);
      divider.position.set(2.4, 1.46, -0.8);
      const towelShelf = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.4, 1.35, 0.55)), this.mats.cedar);
      towelShelf.position.set(3.8, 0.94, -3.2);
      g.add(tubRim, hotWater, divider, towelShelf);

      for (const [bx, bz] of [
        [-2.4, 1.2],
        [0.4, 1.4],
        [1.2, 0.9],
      ]) {
        const bucket = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.22, 0.2, 0.24, 9)), this.mats.cedar);
        bucket.position.set(bx, 0.38, bz);
        g.add(bucket);
      }

      this.pushRotatedObstacle(wx, wz, rotY, -3.7, 1.5, 0.26, 0.88, -3.5, 0.3);

      // Steam wisps rising over bath water
      const c = Math.cos(rotY);
      const s = Math.sin(rotY);
      for (let i = 0; i < 4; i++) {
        const lx = -1.6 + i * 0.9;
        const lz = -1.6 + ((i % 2) - 0.5) * 1.0;
        const sx = wx + lx * c + lz * s;
        const sz = wz - lx * s + lz * c;
        const puff = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(1.7, 1.7)), this.mats.incenseSmoke);
        puff.position.set(sx, 1.35, sz);
        this.group.add(puff);
        this.steamPuffs.push({ mesh: puff, baseX: sx, baseY: 1.15, baseZ: sz, rise: 2.3, phase: i * 0.65 });
      }
      return;
    }

    if (shopKind === 'noodles') {
      // Night Ramen Noodle Shop: long cedar counter, 4 round stools, steaming copper cauldron, stacked bowls
      const counter = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(5.8, 0.94, 0.86)), this.mats.cedar);
      counter.position.set(0, 0.73, 0.45);
      const top = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(6.0, 0.08, 0.96)), this.mats.lacquerBlack);
      top.position.set(0, 1.22, 0.45);
      const cauldron = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.45, 0.38, 0.58, 12)), this.mats.copperAlembic);
      cauldron.position.set(-1.65, 1.52, 0.45);
      const stove = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.36, 0.34, 8)), this.mats.emberCore);
      stove.position.set(-1.65, 0.92, 0.45);
      g.add(counter, top, cauldron, stove);

      for (let i = 0; i < 4; i++) {
        const sx = -2.0 + i * 1.32;
        const stool = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.22, 0.52, 8)), this.mats.cedar);
        stool.position.set(sx, 0.52, 1.75);
        const bowl = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.16, 0.09, 0.14, 9)), this.mats.ceramicClay);
        bowl.position.set(sx + 0.15, 1.32, 0.52);
        g.add(stool, bowl);
      }
      // Ramen banner flag
      const signGeo = setUvRect(new THREE.BoxGeometry(0.85, 1.18, 0.1), 0, 0.5, 0.5, 1);
      this.trackGeo(signGeo);
      const sign = new THREE.Mesh(signGeo, this.mats.kambanSignAtlas);
      sign.position.set(-w * 0.38, 2.25, d / 2 + 0.25);
      g.add(sign);

      this.pushRotatedObstacle(wx, wz, rotY, -3.0, 3.0, 0.26, 1.26, 0.0, 0.95);

      const c = Math.cos(rotY);
      const s = Math.sin(rotY);
      const sx = wx + -1.65 * c + 0.45 * s;
      const sz = wz - -1.65 * s + 0.45 * c;
      const puff = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(1.1, 1.1)), this.mats.incenseSmoke);
      puff.position.set(sx, 1.85, sz);
      this.group.add(puff);
      this.steamPuffs.push({ mesh: puff, baseX: sx, baseY: 1.75, baseZ: sz, rise: 1.9, phase: 0.4 });
      return;
    }

    // General walkable verandas (bakery, silk, tea, pottery, apothecary)
    const counter = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w * 0.58, 0.88, 0.8)), this.mats.cedar);
    counter.position.set(0, 0.7, 0.4);
    g.add(counter);
    this.pushRotatedObstacle(wx, wz, rotY, -w * 0.29, w * 0.29, 0.26, 1.16, 0.0, 0.82);

    if (shopKind === 'bakery') {
      for (const bx of [-1.4, -0.4, 0.6, 1.5]) {
        const basket = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.3, 0.28, 0.24, 10)), this.mats.bamboo);
        basket.position.set(bx, 1.26, 0.4);
        g.add(basket);
      }
    } else if (shopKind === 'silk') {
      for (const [bx, mat] of [
        [-1.3, this.mats.norenIndigo],
        [-0.3, this.mats.clanBanner],
        [0.7, this.mats.npcRobeMonk],
        [1.6, this.mats.norenIndigo],
      ] as const) {
        const bolt = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.92, 8)), mat);
        bolt.rotation.z = Math.PI / 2;
        bolt.position.set(bx, 1.28, 0.4);
        g.add(bolt);
      }
    } else if (shopKind === 'pottery' || shopKind === 'apothecary') {
      for (let i = 0; i < 4; i++) {
        const item = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.11, 0.18, 0.36, 8)),
          shopKind === 'apothecary' ? (i % 2 === 0 ? this.mats.potionEmerald : this.mats.potionRuby) : this.mats.ceramicClay
        );
        item.position.set(-1.35 + i * 0.9, 1.32, 0.4);
        g.add(item);
      }
    } else {
      // Tea & Fan Shop
      const kettle = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.24, 8, 8)), this.mats.forgedIron);
      kettle.position.set(-0.9, 1.28, 0.4);
      const teaBox = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.65, 0.38, 0.45)), this.mats.crimsonLacquer);
      teaBox.position.set(0.75, 1.32, 0.4);
      g.add(kettle, teaBox);
    }
  }

  private buildExteriorLoftStaircase(g: THREE.Group, spec: MachiyaSpec, upperY: number, roofY: number) {
    // Walkable exterior timber steps along the +Z front side rising to upperY loft deck, plus short ladder to roof!
    const { x, z, w, d, rotY } = spec;
    const stairGroup = new THREE.Group();
    const stepCount = 12;
    const runZ = d / 2 + 1.25;
    const startX = -w * 0.42;
    const endX = w * 0.25;
    for (let i = 0; i < stepCount; i++) {
      const frac = (i + 1) / stepCount;
      const sx = startX + (endX - startX) * frac;
      const sy = frac * upperY;
      const plank = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.72, 0.18, 1.15)), this.mats.cedar);
      plank.position.set(sx, sy - 0.09, runZ);
      stairGroup.add(plank);

      const c = Math.cos(rotY);
      const s = Math.sin(rotY);
      const wx = x + sx * c + runZ * s;
      const wz = z - sx * s + runZ * c;
      this.addBuildingBox(wx, sy - 0.3, wz, 1.15, 0.34, 1.15, sy, true);
    }

    // If secret attic or enterable loft, also add upper dormer steps from upperY loft deck up onto roofY!
    if (spec.hasSecretAttic || spec.isEnterableLoft) {
      const topSteps = 8;
      for (let j = 0; j < topSteps; j++) {
        const frac = (j + 1) / topSteps;
        const sx = w * 0.34;
        const sy = upperY + frac * (roofY + 0.55 - upperY);
        const sz = d / 2 + 0.5 - frac * 2.2;
        const step = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.1, 0.16, 0.62)), this.mats.cedar);
        step.position.set(sx, sy - 0.08, sz);
        stairGroup.add(step);

        const c = Math.cos(rotY);
        const s = Math.sin(rotY);
        const wx = x + sx * c + sz * s;
        const wz = z - sx * s + sz * c;
        this.addBuildingBox(wx, sy - 0.3, wz, 1.15, 0.34, 0.85, sy, true);
      }
    }

    g.add(stairGroup);
  }

  // ---------------------------------------------------------------------------
  // 3. ROOFTOP PARKOUR CATWALKS (#15), LAUNDRY ROPES (#34) & ALLEY LANTERNS
  // ---------------------------------------------------------------------------
  private buildRooftopParkourAndAlleyGarlands() {
    // Covered / open timber bridges linking opposite rooftops
    const bridges: [number, number, number, number, number, number][] = [
      // [x, y, z, w, d, rotY]
      [-63, 6.2, 7.5, 5.8, 2.2, 0],     // Over NW Lantern Alley to Bakery roof
      [-56, 6.2, -0.5, 2.4, 5.8, 0],    // Between Bathhouse & Bakery
      [-70, 6.6, -11.5, 2.4, 5.2, 0],   // Between NW Machiya A & B
      [61.5, 7.0, -45, 5.8, 2.2, 0],    // Over NE Alley North (Scroll shop <-> Townhouse 1)
      [61.5, 6.1, -7, 5.8, 2.2, 0],     // Over NE Alley South (Noodle <-> Secret Attic Watchhouse)
      [-42, 6.6, 59, 6.8, 2.2, 0],      // Over SW Harbor Alley
      [0, 6.7, 84, 21.5, 2.3, 0],       // High parkour skybridge over South Boulevard!
    ];
    for (const [bx, by, bz, bw, bd] of bridges) {
      const bridge = new THREE.Group();
      const deck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(bw, 0.24, bd)), this.mats.cedar);
      bridge.add(deck);
      for (const side of [-bd * 0.45, bd * 0.45]) {
        const rail = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(bw, 0.1, 0.1)), this.mats.crimsonLacquer);
        rail.position.set(0, 0.65, side);
        bridge.add(rail);
      }
      bridge.position.set(bx, by, bz);
      this.group.add(bridge);
      this.addBuildingBox(bx, by - 0.3, bz, bw, 0.38, bd, by + 0.14, true);
    }

    // Tightrope Laundry Clotheslines (#34) spanning across tight alleys
    const lines: [number, number, number, number, boolean][] = [
      [-63, 5.6, -10, 6.4, false],
      [61.5, 5.8, -23, 6.2, false],
      [-42, 5.4, 65, 6.6, false],
      [39.5, 5.8, 64, 7.2, false],
      [0, 5.2, 72, 18.5, false],
    ];
    for (const [lx, ly, lz, span] of lines) {
      const grp = new THREE.Group();
      const rope = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.035, 0.035, span, 6)), this.mats.netRope);
      rope.rotation.z = Math.PI / 2;
      grp.add(rope);
      const count = Math.floor(span / 1.5);
      for (let i = 0; i < count; i++) {
        const ox = -span * 0.36 + (i / Math.max(1, count - 1)) * (span * 0.72);
        const cloth = new THREE.Mesh(
          this.trackGeo(new THREE.PlaneGeometry(0.75, 1.05)),
          i % 3 === 0 ? this.mats.norenIndigo : i % 3 === 1 ? this.mats.shidePaper : this.mats.clanBanner
        );
        cloth.position.set(ox, -0.58, 0);
        grp.add(cloth);
        this.swayingCloths.push({ mesh: cloth, baseRotX: 0, phase: lx + i * 1.1, amp: 0.12 });
      }
      grp.position.set(lx, ly, lz);
      this.group.add(grp);
      this.addBuildingBox(lx, ly - 0.25, lz, span, 0.35, 0.8, ly + 0.1, true);
    }

    // Hanging Street Chōchin Lantern Strands illuminating narrow alleys
    const garlands: [number, number, number, number][] = [
      [-63, 4.4, -15, 7.0],
      [-63, 4.4, -1, 7.0],
      [-63, 4.4, 11, 7.0],
      [61.5, 4.5, -36, 7.0],
      [61.5, 4.5, -16, 7.0],
      [61.5, 4.5, -2, 7.0],
      [-42, 4.4, 54, 7.0],
      [39.5, 4.4, 62, 7.6],
    ];
    garlands.forEach(([gx, gy, gz, span], idx) => {
      const str = new THREE.Group();
      const wire = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.018, 0.018, span, 5)), this.mats.forgedIron);
      wire.rotation.z = Math.PI / 2;
      str.add(wire);
      for (let k = -1; k <= 1; k++) {
        const lan = new THREE.Mesh(
          this.trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.48, 8)),
          k === 0 ? this.mats.paperLanternWarm : this.mats.redLantern
        );
        lan.position.set(k * (span * 0.28), -0.35 - (k === 0 ? 0.12 : 0), 0);
        str.add(lan);
      }
      str.position.set(gx, gy, gz);
      this.group.add(str);
      this.hangingGarlands.push({ group: str, phase: idx * 0.9 });
      this.pushPool(gx, 0.04, gz, 5.6, 5.2);
    });
  }

  // ---------------------------------------------------------------------------
  // 4. INTERACTIVE HOTSPOTS ([G]) & STREET PERFORMER STAGE PROPS
  // ---------------------------------------------------------------------------
  private buildInteractiveCityHotspots() {
    // Street Performer Stage Rug & Lantern Brazier at Market Plaza (-7.5, 0, 58)
    const stage = new THREE.Group();
    const rug = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(3.6, 0.05, 3.2)), this.mats.clanBanner);
    rug.position.y = 0.03;
    const coinBowl = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.22, 0.2, 10)), this.mats.goldBronze);
    coinBowl.position.set(1.15, 0.14, 0.9);
    const taikoStand = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.42, 0.42, 0.65, 10)), this.mats.crimsonLacquer);
    taikoStand.rotation.z = Math.PI / 2;
    taikoStand.position.set(-1.1, 0.55, -0.7);
    stage.add(rug, coinBowl, taikoStand);
    stage.position.set(-7.5, 0, 58.0);
    this.group.add(stage);
    this.pushPool(-7.5, 0.045, 58.0, 5.2, 5.2);

    // 1. Sentō Bathhouse (-52.2, 0.26, -8.0)
    this.registerHotspot({
      id: 'sento_bathhouse',
      conceptId: 2,
      titleKey: 'inspectSentoBathTitle',
      descKey: 'inspectSentoBathDesc',
      soundKind: 'bath_steam',
      x: -52.2,
      y: 0.26,
      z: -8.0,
      radius: 3.4,
      onInspect: () => {
        this.bathBurst = 1.6;
      },
    });

    // 2. East Alley Night Noodle Shop (50.6, 0.26, -8.0)
    this.registerHotspot({
      id: 'night_noodle_shop',
      conceptId: 26,
      titleKey: 'inspectNoodleShopTitle',
      descKey: 'inspectNoodleShopDesc',
      soundKind: 'noodle_sizzle',
      x: 50.6,
      y: 0.26,
      z: -8.0,
      radius: 3.3,
      onInspect: () => {
        this.noodleBurst = 1.6;
      },
    });

    // 3. Secret Rooftop Attic Stash (69, 8.2, -6) -> above Watchhouse loft/roof
    this.registerHotspot({
      id: 'secret_roof_attic',
      conceptId: 101,
      titleKey: 'inspectRoofAtticTitle',
      descKey: 'inspectRoofAtticDesc',
      soundKind: 'scroll',
      x: 69.0,
      y: 8.3,
      z: -6.0,
      radius: 3.4,
      maxVerticalDelta: 2.8,
      markerY: 8.6,
      onInspect: () => {
        this.atticBurst = 1.8;
      },
    });

    // 4. Street Performer & Biwa Plaza (-7.5, 0, 58.0)
    this.registerHotspot({
      id: 'street_performer_plaza',
      conceptId: 103,
      titleKey: 'inspectPerformerPlazaTitle',
      descKey: 'inspectPerformerPlazaDesc',
      soundKind: 'biwa_pluck',
      x: -7.5,
      y: 0.05,
      z: 58.0,
      radius: 3.4,
      onInspect: () => {
        this.performerPulseTimer = 4.0;
      },
    });
  }

  private finalizeInstancedLightPools() {
    if (this.lanternPoolMatrices.length === 0) return;
    const geo = this.trackGeo(new THREE.PlaneGeometry(1, 1));
    const inst = new THREE.InstancedMesh(geo, this.mats.lightPoolAmber, this.lanternPoolMatrices.length);
    for (let i = 0; i < this.lanternPoolMatrices.length; i++) {
      inst.setMatrixAt(i, this.lanternPoolMatrices[i]);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    this.group.add(inst);
  }

  public getInspectPrompt(playerPos: THREE.Vector3): WorldInspectPrompt | null {
    let best: TownHotspot | null = null;
    let bestDist = Infinity;
    for (const h of this.hotspots) {
      const dy = Math.abs(playerPos.y - h.pos.y);
      if (dy > h.maxVerticalDelta) continue;
      const dist = Math.hypot(playerPos.x - h.pos.x, playerPos.z - h.pos.z);
      if (dist <= h.radius && dist < bestDist) {
        best = h;
        bestDist = dist;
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
    let best: TownHotspot | null = null;
    let bestDist = Infinity;
    for (const h of this.hotspots) {
      const dy = Math.abs(playerPos.y - h.pos.y);
      if (dy > h.maxVerticalDelta) continue;
      const dist = Math.hypot(playerPos.x - h.pos.x, playerPos.z - h.pos.z);
      if (dist <= h.radius && dist < bestDist) {
        best = h;
        bestDist = dist;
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

  public update(dt: number, t: number) {
    if (this.performerPulseTimer > 0) this.performerPulseTimer = Math.max(0, this.performerPulseTimer - dt);
    if (this.atticBurst > 0) this.atticBurst = Math.max(0, this.atticBurst - dt);
    if (this.bathBurst > 0) this.bathBurst = Math.max(0, this.bathBurst - dt);
    if (this.noodleBurst > 0) this.noodleBurst = Math.max(0, this.noodleBurst - dt);

    for (const sw of this.swayingCloths) {
      sw.mesh.rotation.x = sw.baseRotX + Math.sin(t * 2.1 + sw.phase) * sw.amp;
    }

    for (const g of this.hangingGarlands) {
      g.group.rotation.x = Math.sin(t * 1.9 + g.phase) * 0.08;
    }

    for (const p of this.steamPuffs) {
      const boost = this.bathBurst > 0 || this.noodleBurst > 0 ? 1.55 : 1.0;
      const prog = (t * 0.36 * boost + p.phase) % 1;
      p.mesh.position.set(
        p.baseX + Math.sin(t * 1.4 + p.phase) * 0.28 * prog,
        p.baseY + prog * p.rise,
        p.baseZ + Math.cos(t * 1.1 + p.phase) * 0.22 * prog
      );
      const sc = (0.65 + prog * 1.25) * (boost > 1 ? 1.22 : 1.0);
      p.mesh.scale.set(sc, sc, 1);
      p.mesh.rotation.y = t * 0.4 + p.phase;
    }

    if (this.atticStashGlow) {
      const s = this.atticBurst > 0 ? 1.45 + Math.sin(t * 10) * 0.2 : 0.85 + Math.sin(t * 2.5) * 0.15;
      this.atticStashGlow.scale.setScalar(s);
    }

    for (let i = 0; i < this.hotspots.length; i++) {
      const pulse = 0.88 + Math.sin(t * 3.1 + i * 1.4) * 0.16;
      this.hotspots[i].beaconRing.scale.setScalar(pulse);
    }
  }

  public dispose() {
    this.disposableGeoms.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
