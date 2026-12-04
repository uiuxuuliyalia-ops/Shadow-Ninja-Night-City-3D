import * as THREE from 'three';
import type { AncientEastMaterialSet } from './AncientEastMaterials';
import type { BuildingData, CityBlockMapData, RoadSpec } from './CityGenerator';
import type { InspectSoundKind, WorldInspectPrompt } from './WorldTypes';
import { applyWorldBoxUvs, setUvRect } from './AncientEastMeshUtils';

interface MetropolisHotspot extends WorldInspectPrompt {
  pos: THREE.Vector3;
  radius: number;
  maxVerticalDelta: number;
  beaconRing: THREE.Mesh;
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

export const METROPOLIS_AVENUE_X: RoadSpec[] = [
  { coord: -132, width: 11.2, lanesPerDir: 1, tier: 'avenue', hasMedian: true },
  { coord: -86, width: 13.0, lanesPerDir: 2, tier: 'boulevard', hasMedian: true },
  { coord: 0, width: 10.0, lanesPerDir: 1, tier: 'boulevard', hasMedian: false },
  { coord: 88, width: 13.0, lanesPerDir: 2, tier: 'boulevard', hasMedian: true },
  { coord: 134, width: 11.2, lanesPerDir: 1, tier: 'avenue', hasMedian: true },
];

export const METROPOLIS_AVENUE_Z: RoadSpec[] = [
  { coord: -136, width: 12.0, lanesPerDir: 1, tier: 'avenue', hasMedian: true },
  { coord: -96, width: 13.0, lanesPerDir: 2, tier: 'boulevard', hasMedian: true },
  { coord: -14, width: 10.6, lanesPerDir: 1, tier: 'street', hasMedian: false },
  { coord: 62, width: 10.6, lanesPerDir: 1, tier: 'street', hasMedian: false },
  { coord: 98, width: 13.0, lanesPerDir: 2, tier: 'boulevard', hasMedian: true },
  { coord: 138, width: 12.0, lanesPerDir: 1, tier: 'avenue', hasMedian: true },
];

export const METROPOLIS_CANAL_BRIDGE_XS = [-132, -86, 88, 134];
export const METROPOLIS_VIADUCT_ZS = [-116, 118];

export const WARHORSE_STABLE_POINTS: { x: number; z: number; yaw: number }[] = [
  { x: 6.5, z: -10.5, yaw: -0.45 },
  { x: -80.5, z: 12.0, yaw: Math.PI },
  { x: 82.5, z: 92.0, yaw: -Math.PI / 2 },
];

export class AncientEastPhase8MetropolisBuilder {
  public group = new THREE.Group();
  public cityBlocks: CityBlockMapData[] = [];

  private hotspots: MetropolisHotspot[] = [];
  private disposableGeoms: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  private charredTimberMat: THREE.MeshStandardMaterial;
  private warmPlasterMat: THREE.MeshStandardMaterial;
  private darkPlasterMat: THREE.MeshStandardMaterial;

  // Instanced batches for crisp 60 FPS night-drive avenue density
  private lampPostMatrices: THREE.Matrix4[] = [];
  private lampArmMatrices: THREE.Matrix4[] = [];
  private lampLanternMatrices: THREE.Matrix4[] = [];
  private sidewalkSlabs: THREE.Matrix4[] = [];
  private curbStones: THREE.Matrix4[] = [];
  private amberStreakMatrices: THREE.Matrix4[] = [];
  private redStreakMatrices: THREE.Matrix4[] = [];
  private crosswalkPaverMatrices: THREE.Matrix4[] = [];
  private bannerMatrices: THREE.Matrix4[] = [];
  private dummy = new THREE.Object3D();

  constructor(
    private mats: AncientEastMaterialSet,
    private _buildings: BuildingData[],
    private obstacles: THREE.Box3[],
    private addBuildingBox: AddBuildingFn,
    private buildRoof: RoofBuilderFn,
    private buildChest: ChestFn
  ) {
    void this._buildings;

    this.charredTimberMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x221b17, roughness: 0.88, metalness: 0.04 })
    );
    this.warmPlasterMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xc2b59b, roughness: 0.9, metalness: 0.02 })
    );
    this.darkPlasterMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3b4252, roughness: 0.86, metalness: 0.05 })
    );

    this.buildAvenueGridAndSidewalks();
    this.buildOuterCanalBridges();
    this.buildElevatedStoneViaducts();
    this.buildDistrictGateArches();
    this.buildContinuousOuterUrbanBlocks();
    this.buildWarhorseCourierStables();
    this.buildInteractiveLandmarks();
    this.buildMetropolisBlocksMetadata();
    this.flushInstancedProps();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeoms.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private pushM(
    arr: THREE.Matrix4[],
    x: number,
    y: number,
    z: number,
    rx = 0,
    ry = 0,
    rz = 0,
    sx = 1,
    sy = 1,
    sz = 1
  ) {
    this.dummy.position.set(x, y, z);
    this.dummy.rotation.set(rx, ry, rz);
    this.dummy.scale.set(sx, sy, sz);
    this.dummy.updateMatrix();
    arr.push(this.dummy.matrix.clone());
  }

  private addRoadSlab(cx: number, cz: number, w: number, d: number, y = 0.038) {
    const geo = this.trackGeo(applyWorldBoxUvs(new THREE.BoxGeometry(w, 0.08, d), w, 0.08, d, 4.2));
    const mesh = new THREE.Mesh(geo, this.mats.wetAvenueSlate);
    mesh.position.set(cx, y, cz);
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  private addSidewalkStrip(cx: number, cz: number, w: number, d: number) {
    this.pushM(this.sidewalkSlabs, cx, 0.11, cz, 0, 0, 0, w, 0.22, d);
  }

  // ---------------------------------------------------------------------------
  // 1. REAL-CITY WET-SLATE AVENUE GRID, RAISED GRANITE SIDEWALKS & STREETLAMPS
  // ---------------------------------------------------------------------------
  private buildAvenueGridAndSidewalks() {
    // North-South full boulevards (splitting cleanly at river canal z = 19.5..42.5 where bridges span)
    const nsBoulevards: { x: number; w: number; crossRiver: boolean }[] = [
      { x: -132, w: 11.2, crossRiver: true },
      { x: -86, w: 13.0, crossRiver: true },
      { x: 0, w: 10.0, crossRiver: false }, // Outer extensions north (-156..-76) and south (86..156)
      { x: 88, w: 13.0, crossRiver: true },
      { x: 134, w: 11.2, crossRiver: true },
    ];

    for (const b of nsBoulevards) {
      if (b.crossRiver) {
        // North half (-156 .. 19.6)
        this.addRoadSlab(b.x, -68.2, b.w, 175.6);
        // South half (42.4 .. 156)
        this.addRoadSlab(b.x, 99.2, b.w, 113.6);
        // Raised granite sidewalks along both edges
        for (const side of [-1, 1]) {
          const sx = b.x + side * (b.w / 2 + 1.25);
          this.addSidewalkStrip(sx, -68.2, 2.5, 175.6);
          this.addSidewalkStrip(sx, 99.2, 2.5, 113.6);
        }
      } else {
        // Central boulevard outer sections north of fortress wall & south of market
        this.addRoadSlab(b.x, -116, b.w, 80);
        this.addRoadSlab(b.x, 121, b.w, 70);
        for (const side of [-1, 1]) {
          const sx = b.x + side * (b.w / 2 + 1.25);
          this.addSidewalkStrip(sx, -116, 2.5, 80);
          this.addSidewalkStrip(sx, 121, 2.5, 70);
        }
      }

      // Symmetrical Streetlamp Columns (#29) & Longitudinal Wet-Road Light Streaks every 14m
      const startZ = -148;
      const endZ = 148;
      for (let z = startZ; z <= endZ; z += 14) {
        if (z > 13 && z < 49) continue; // Handled on bridges
        if (!b.crossRiver && z > -78 && z < 86) continue; // Core axial road already lit
        if (Math.abs(z + 96) < 7 || Math.abs(z - 98) < 7 || Math.abs(z + 136) < 7 || Math.abs(z - 138) < 7) continue;

        for (const side of [-1, 1]) {
          const lx = b.x + side * (b.w / 2 + 0.65);
          this.pushStreetlamp(lx, 0.22, z, side === -1 ? 0 : Math.PI);
          // Elongated wet-slate reflection streak extending along lane direction
          const streakX = b.x + side * (b.w * 0.28);
          this.pushM(this.amberStreakMatrices, streakX, 0.082, z, -Math.PI / 2, 0, 0, 2.2, 6.2, 1);
        }
      }
    }

    // East-West continuous boulevards
    const ewFullBoulevards: { z: number; w: number }[] = [
      { z: -136, w: 12.0 },
      { z: -96, w: 13.0 },
      { z: 98, w: 13.0 },
      { z: 138, w: 12.0 },
    ];
    for (const ew of ewFullBoulevards) {
      this.addRoadSlab(0, ew.z, 316, ew.w, 0.036);
      for (const side of [-1, 1]) {
        const sz = ew.z + side * (ew.w / 2 + 1.25);
        this.addSidewalkStrip(0, sz, 316, 2.5);
      }
      for (let x = -148; x <= 148; x += 14) {
        if (Math.abs(x) < 7 || Math.abs(x + 86) < 8 || Math.abs(x - 88) < 8 || Math.abs(x + 132) < 7 || Math.abs(x - 134) < 7) continue;
        for (const side of [-1, 1]) {
          const lz = ew.z + side * (ew.w / 2 + 0.65);
          this.pushStreetlamp(x, 0.22, lz, side === -1 ? Math.PI / 2 : -Math.PI / 2);
          const streakZ = ew.z + side * (ew.w * 0.28);
          this.pushM(this.amberStreakMatrices, x, 0.082, streakZ, -Math.PI / 2, 0, Math.PI / 2, 2.2, 6.2, 1);
        }
      }
    }

    // Outer Wing Connectors along z = -14 and z = +62 (linking outer N-S boulevards into midtown lanes)
    for (const wz of [-14, 62]) {
      for (const [cx, span] of [
        [-117.5, 81],
        [118.5, 79],
      ]) {
        this.addRoadSlab(cx, wz, span, 10.6, 0.037);
        for (const side of [-1, 1]) {
          this.addSidewalkStrip(cx, wz + side * 6.55, span, 2.5);
        }
        for (let x = cx - span * 0.42; x <= cx + span * 0.42; x += 14) {
          if (Math.abs(x + 86) < 8 || Math.abs(x - 88) < 8 || Math.abs(x + 132) < 7 || Math.abs(x - 134) < 7) continue;
          for (const side of [-1, 1]) {
            this.pushStreetlamp(x, 0.22, wz + side * 5.95, side === -1 ? Math.PI / 2 : -Math.PI / 2);
            this.pushM(this.redStreakMatrices, x, 0.082, wz + side * 3.1, -Math.PI / 2, 0, Math.PI / 2, 2.0, 5.4, 1);
          }
        }
      }
    }

    // Flagstone Pedestrian Crosswalks & Beveled Curb Markers at Major Boulevard Intersections
    const crossXs = [-132, -86, 0, 88, 134];
    const crossZs = [-136, -96, 98, 138];
    for (const ix of crossXs) {
      for (const iz of crossZs) {
        for (let st = -4.2; st <= 4.2; st += 1.4) {
          this.pushM(this.crosswalkPaverMatrices, ix + st, 0.084, iz - 6.8, 0, 0, 0, 0.72, 0.025, 2.1);
          this.pushM(this.crosswalkPaverMatrices, ix + st, 0.084, iz + 6.8, 0, 0, 0, 0.72, 0.025, 2.1);
          this.pushM(this.crosswalkPaverMatrices, ix - 6.8, 0.084, iz + st, 0, 0, 0, 2.1, 0.025, 0.72);
          this.pushM(this.crosswalkPaverMatrices, ix + 6.8, 0.084, iz + st, 0, 0, 0, 2.1, 0.025, 0.72);
        }
        this.pushM(this.redStreakMatrices, ix, 0.083, iz, -Math.PI / 2, 0, 0, 5.2, 5.2, 1);
      }
    }
  }

  private pushStreetlamp(x: number, y: number, z: number, armDirRotY: number) {
    // Tall cedar + forged iron pole, cantilevered arm, warm amber hanging lantern
    this.pushM(this.lampPostMatrices, x, y + 2.55, z, 0, armDirRotY, 0, 1, 1, 1);
    const dirX = Math.sin(armDirRotY);
    const dirZ = Math.cos(armDirRotY);
    this.pushM(this.lampArmMatrices, x + dirX * 0.52, y + 4.95, z + dirZ * 0.52, 0, armDirRotY, 0, 1, 1, 1);
    this.pushM(this.lampLanternMatrices, x + dirX * 0.96, y + 4.42, z + dirZ * 0.96, 0, armDirRotY, 0, 1, 1, 1);
  }

  // ---------------------------------------------------------------------------
  // 2. FOUR WIDE ARCHED STONE CANAL BRIDGES FOR AVENUE TRAFFIC & RIDING
  // ---------------------------------------------------------------------------
  private buildOuterCanalBridges() {
    for (const bx of METROPOLIS_CANAL_BRIDGE_XS) {
      const bw = Math.abs(bx) < 100 ? 12.6 : 11.0;
      const g = new THREE.Group();

      // North & South inclined approach slabs (z = 14.0..18.5 and 43.5..48.0) + arched span (18.5..43.5)
      const segs = 14;
      const zStart = 14.0;
      const zEnd = 48.0;
      const dz = (zEnd - zStart) / segs;

      for (let i = 0; i < segs; i++) {
        const z0 = zStart + i * dz;
        const z1 = z0 + dz;
        const zMid = (z0 + z1) * 0.5;
        const y0 = this.getCanalBridgeSurfaceY(bx, z0) ?? 0;
        const y1 = this.getCanalBridgeSurfaceY(bx, z1) ?? 0;
        const yMid = (y0 + y1) * 0.5;
        const pitch = Math.atan2(y1 - y0, dz);
        const segLen = Math.hypot(dz, y1 - y0) + 0.12;

        const deck = new THREE.Mesh(
          this.trackGeo(applyWorldBoxUvs(new THREE.BoxGeometry(bw, 0.55, segLen), bw, 0.55, segLen, 4)),
          this.mats.wetAvenueSlate
        );
        deck.position.set(0, yMid - 0.24, zMid);
        deck.rotation.x = -pitch;
        deck.receiveShadow = true;
        g.add(deck);

        // Raised granite stone side curbs/parapets along bridge edges
        for (const side of [-1, 1]) {
          const curb = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(0.65, 0.78, segLen)),
            this.mats.ishigaki
          );
          curb.position.set(side * (bw / 2 + 0.25), yMid + 0.36, zMid);
          curb.rotation.x = -pitch;
          g.add(curb);
        }

        // Bridge lantern posts every 3rd segment
        if (i === 3 || i === 7 || i === 11) {
          for (const side of [-1, 1]) {
            const post = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 2.3, 0.32)), this.mats.cedar);
            post.position.set(side * (bw / 2 + 0.25), yMid + 1.5, zMid);
            const lamp = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.46, 0.58, 0.46)), this.mats.paperLanternWarm);
            lamp.position.set(side * (bw / 2 + 0.25), yMid + 2.8, zMid);
            g.add(post, lamp);
          }
        }
      }

      // Riverbank stone support piers in water
      for (const pz of [22.5, 39.5]) {
        for (const side of [-1, 1]) {
          const pier = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.4, 4.4, 2.4)), this.mats.ishigaki);
          pier.position.set(side * (bw / 2 - 0.4), -0.4, pz);
          g.add(pier);
        }
      }

      g.position.set(bx, 0, 0);
      this.group.add(g);
    }
  }

  // ---------------------------------------------------------------------------
  // 3. ELEVATED MULTI-ARCH STONE VIADUCTS & DRIVEABLE OVERPASSES (y = 6.4m)
  // ---------------------------------------------------------------------------
  private buildElevatedStoneViaducts() {
    const deckY = 6.4;
    const deckWidth = 10.2;

    for (const vz of METROPOLIS_VIADUCT_ZS) {
      const g = new THREE.Group();

      // Main Elevated Level Span: x = -58 .. +60 at y = 6.4m
      const spanW = 118;
      const mainDeck = new THREE.Mesh(
        this.trackGeo(applyWorldBoxUvs(new THREE.BoxGeometry(spanW, 0.85, deckWidth), spanW, 0.85, deckWidth, 4.5)),
        this.mats.wetAvenueSlate
      );
      mainDeck.position.set(1, deckY - 0.42, vz);
      mainDeck.castShadow = true;
      mainDeck.receiveShadow = true;
      g.add(mainDeck);

      // Register upper viaduct deck as bridge floor for shadow grapple / rooftop jumping
      this.addBuildingBox(1, deckY - 0.85, vz, spanW, 0.85, deckWidth, deckY, true);

      // Stone Arched Support Piers straddling x = 0 avenue cleanly
      for (const px of [-54, -36, -18, 18, 36, 54]) {
        for (const sz of [-deckWidth * 0.42, deckWidth * 0.42]) {
          const leg = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.2, deckY - 0.4, 1.5)), this.mats.ishigaki);
          leg.position.set(px, (deckY - 0.4) * 0.5, vz + sz);
          leg.castShadow = true;
          g.add(leg);
        }
        const crossArch = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(2.4, 1.15, deckWidth + 0.4)),
          this.mats.ishigaki
        );
        crossArch.position.set(px, deckY - 1.1, vz);
        g.add(crossArch);
      }

      // Twin Stone Portal Pylons straddling the x = 0 Central Boulevard underneath!
      for (const px of [-9.5, 11.5]) {
        for (const sz of [-deckWidth * 0.44, deckWidth * 0.44]) {
          const pylon = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.3, deckY + 2.4, 1.7)), this.mats.crimsonLacquer);
          pylon.position.set(px, (deckY + 2.4) * 0.5, vz + sz);
          const cap = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.9, 0.45, 2.3)), this.mats.goldBronze);
          cap.position.set(px, deckY + 2.65, vz + sz);
          g.add(pylon, cap);
        }
      }

      // Upper Parapets, Streetlamps & Illuminated Clan Banners along the viaduct
      for (const side of [-1, 1]) {
        const parapet = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(spanW, 0.78, 0.55)),
          this.mats.ishigaki
        );
        parapet.position.set(1, deckY + 0.39, vz + side * (deckWidth / 2 - 0.25));
        g.add(parapet);
        // Parapet wall obstacle so high-speed gallop glides along curb
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(-58, deckY, vz + side * (deckWidth / 2 - 0.25) - 0.3),
            new THREE.Vector3(60, deckY + 0.78, vz + side * (deckWidth / 2 - 0.25) + 0.3)
          )
        );
      }

      for (let lx = -52; lx <= 54; lx += 18) {
        for (const side of [-1, 1]) {
          this.pushStreetlamp(lx, deckY, vz + side * (deckWidth / 2 - 0.4), side === -1 ? Math.PI / 2 : -Math.PI / 2);
          this.pushM(this.amberStreakMatrices, lx, deckY + 0.04, vz + side * 2.4, -Math.PI / 2, 0, Math.PI / 2, 2.0, 5.2, 1);
        }
        // Hanging vertical illuminated banner on viaduct outer skirt
        this.pushM(this.bannerMatrices, lx, deckY - 1.9, vz + deckWidth * 0.54, 0, 0, 0, 1.1, 2.6, 0.14);
        this.pushM(this.bannerMatrices, lx, deckY - 1.9, vz - deckWidth * 0.54, 0, Math.PI, 0, 1.1, 2.6, 0.14);
      }

      // West Ramp (-80..-58 -> 0..6.4m) & East Ramp (+60..+82 -> 6.4..0m)
      const ramps: [number, number, number, number][] = [
        [-80, -58, 0, deckY],
        [60, 82, deckY, 0],
      ];
      for (const [x0, x1, y0, y1] of ramps) {
        const lenX = x1 - x0;
        const midX = (x0 + x1) * 0.5;
        const midY = (y0 + y1) * 0.5;
        const slopeAngle = Math.atan2(y1 - y0, lenX);
        const hyp = Math.hypot(lenX, y1 - y0) + 0.4;

        const rampDeck = new THREE.Mesh(
          this.trackGeo(applyWorldBoxUvs(new THREE.BoxGeometry(hyp, 0.72, deckWidth), hyp, 0.72, deckWidth, 4.5)),
          this.mats.wetAvenueSlate
        );
        rampDeck.position.set(midX, midY - 0.34, vz);
        rampDeck.rotation.z = slopeAngle;
        rampDeck.receiveShadow = true;
        g.add(rampDeck);

        // Masonry underfill wedge supports at upper half
        const pillarX = y1 > y0 ? x1 - 4 : x0 + 4;
        const supportH = deckY * 0.72;
        const support = new THREE.Mesh(
          this.trackGeo(new THREE.BoxGeometry(3.2, supportH, deckWidth - 1.2)),
          this.mats.ishigaki
        );
        support.position.set(pillarX, supportH * 0.5, vz);
        g.add(support);

        for (const side of [-1, 1]) {
          const rampWall = new THREE.Mesh(
            this.trackGeo(new THREE.BoxGeometry(hyp, 0.72, 0.5)),
            this.mats.ishigaki
          );
          rampWall.position.set(midX, midY + 0.34, vz + side * (deckWidth / 2 - 0.25));
          rampWall.rotation.z = slopeAngle;
          g.add(rampWall);
        }
      }

      this.group.add(g);
    }
  }

  // ---------------------------------------------------------------------------
  // 4. MONUMENTAL DISTRICT GATE ARCHES (#6 / #17) AT MAJOR INTERSECTIONS
  // ---------------------------------------------------------------------------
  private buildDistrictGateArches() {
    const arches: { x: number; z: number; rotY: number; span: number; labelColor: number }[] = [
      { x: 0, z: -96, rotY: 0, span: 13.8, labelColor: 0xf59e0b },
      { x: 0, z: 98, rotY: 0, span: 13.8, labelColor: 0xef4444 },
      { x: -86, z: -14, rotY: 0, span: 14.4, labelColor: 0x10b981 },
      { x: 88, z: -14, rotY: 0, span: 14.4, labelColor: 0xf59e0b },
      { x: -86, z: 98, rotY: Math.PI / 2, span: 14.4, labelColor: 0x38bdf8 },
      { x: 88, z: 98, rotY: Math.PI / 2, span: 14.4, labelColor: 0xf59e0b },
      { x: -86, z: -96, rotY: Math.PI / 2, span: 14.4, labelColor: 0xef4444 },
      { x: 88, z: -96, rotY: Math.PI / 2, span: 14.4, labelColor: 0x10b981 },
    ];

    for (const a of arches) {
      const arch = new THREE.Group();
      const half = a.span * 0.5;
      for (const sx of [-half, half]) {
        const plinth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.5, 1.3, 1.5)), this.mats.ishigaki);
        plinth.position.set(sx, 0.65, 0);
        const col = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.42, 0.52, 8.8, 10)), this.mats.crimsonLacquer);
        col.position.set(sx, 5.1, 0);
        col.castShadow = true;
        const lan = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.32, 0.28, 0.72, 10)), this.mats.redLantern);
        lan.position.set(sx, 7.3, 0.78);
        arch.add(plinth, col, lan);
      }

      const lowerTie = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(a.span + 2.2, 0.65, 0.75)), this.mats.cedar);
      lowerTie.position.set(0, 7.8, 0);
      const upperBeam = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(a.span + 4.4, 0.95, 1.25)), this.mats.crimsonLacquer);
      upperBeam.position.set(0, 9.65, 0);
      const ridge = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(a.span + 4.8, 0.42, 1.55)), this.mats.roofTile);
      ridge.position.set(0, 10.3, 0);
      const plaque = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(2.6, 1.55, 0.28)),
        this.mats.goldBronze
      );
      plaque.position.set(0, 8.8, 0.25);

      const glowPlaque = new THREE.Mesh(
        this.trackGeo(new THREE.PlaneGeometry(2.2, 1.15)),
        this.trackMat(new THREE.MeshBasicMaterial({ color: a.labelColor }))
      );
      glowPlaque.position.set(0, 8.8, 0.42);

      // Hanging streetlamps under crossbeam
      for (const lx of [-3.4, 3.4]) {
        const hang = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.24, 0.24, 0.62, 8)), this.mats.paperLanternWarm);
        hang.position.set(lx, 7.05, 0);
        arch.add(hang);
      }

      arch.add(lowerTie, upperBeam, ridge, plaque, glowPlaque);
      arch.position.set(a.x, 0, a.z);
      arch.rotation.y = a.rotY;
      this.group.add(arch);

      // Roof collider across arch beam for rooftop parkour / zip targets
      const rw = Math.abs(Math.cos(a.rotY)) > 0.7 ? a.span : 2.0;
      const rd = Math.abs(Math.cos(a.rotY)) > 0.7 ? 2.0 : a.span;
      this.addBuildingBox(a.x, 8.0, a.z, rw, 2.5, rd, 10.5, true);
    }
  }

  // ---------------------------------------------------------------------------
  // 5. CONTINUOUS 2–4 STORY OUTER URBAN BLOCKS TOWARD MOUNTAINS
  // ---------------------------------------------------------------------------
  private buildContinuousOuterUrbanBlocks() {
    interface BlockFootprint {
      cx: number;
      cz: number;
      w: number;
      d: number;
      floors: number;
      rotY: number;
      style: 0 | 1 | 2;
    }

    const slots: BlockFootprint[] = [];

    // Helper to stamp a dense row of continuous multi-story machiya/guild houses flush along block perimeters
    const addBlockBuildings = (minX: number, maxX: number, minZ: number, maxZ: number, faceDir: 'n' | 's' | 'e' | 'w') => {
      const spanX = maxX - minX;
      const spanZ = maxZ - minZ;
      const alongX = spanX >= spanZ;
      const count = Math.max(1, Math.floor((alongX ? spanX : spanZ) / 14.2));
      const rotMap = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 };
      const rotY = rotMap[faceDir];

      for (let i = 0; i < count; i++) {
        const seed = Math.abs(Math.round(minX * 3 + minZ * 5 + i * 17));
        const floors = 2 + (seed % 3); // 2 to 4 stories!
        if (alongX) {
          const step = spanX / count;
          const cx = minX + step * (i + 0.5);
          const cz = (minZ + maxZ) * 0.5;
          slots.push({
            cx,
            cz,
            w: Math.min(13.6, step - 1.1),
            d: Math.min(12.2, spanZ - 1.2),
            floors,
            rotY,
            style: (seed % 3) as 0 | 1 | 2,
          });
        } else {
          const step = spanZ / count;
          const cx = (minX + maxX) * 0.5;
          const cz = minZ + step * (i + 0.5);
          slots.push({
            cx,
            cz,
            w: Math.min(12.2, spanX - 1.2),
            d: Math.min(13.6, step - 1.1),
            floors,
            rotY,
            style: (seed % 3) as 0 | 1 | 2,
          });
        }
      }
    };

    // West Outer Corridor blocks (between x = -124 .. -96)
    addBlockBuildings(-124, -96, -128, -104, 'e');
    addBlockBuildings(-124, -96, -86, -24, 'e');
    addBlockBuildings(-124, -96, -4, 16, 'e');
    addBlockBuildings(-124, -96, 46, 88, 'e');
    addBlockBuildings(-124, -96, 107, 130, 'e');

    // Far-West Mountain-Edge Urban Blocks (x = -156 .. -140)
    addBlockBuildings(-156, -140, -128, -104, 'e');
    addBlockBuildings(-156, -140, -86, -24, 'e');
    addBlockBuildings(-156, -140, -4, 16, 'e');
    addBlockBuildings(-156, -140, 46, 88, 'e');
    addBlockBuildings(-156, -140, 107, 130, 'e');

    // East Outer Corridor blocks (x = 98 .. 126)
    addBlockBuildings(98, 126, -128, -104, 'w');
    addBlockBuildings(98, 126, -86, -24, 'w');
    addBlockBuildings(98, 126, -4, 16, 'w');
    addBlockBuildings(98, 126, 46, 88, 'w');
    addBlockBuildings(98, 126, 107, 130, 'w');

    // Far-East Mountain-Edge Urban Blocks (x = 142 .. 158)
    addBlockBuildings(142, 158, -128, -104, 'w');
    addBlockBuildings(142, 158, -86, -24, 'w');
    addBlockBuildings(142, 158, -4, 16, 'w');
    addBlockBuildings(142, 158, 46, 88, 'w');
    addBlockBuildings(142, 158, 107, 130, 'w');

    // Far North Skyline Row (z = -158 .. -145)
    addBlockBuildings(-76, -12, -158, -145, 's');
    addBlockBuildings(12, 76, -158, -145, 's');
    addBlockBuildings(-124, -96, -158, -145, 's');
    addBlockBuildings(98, 126, -158, -145, 's');

    // North-Central Framing Blocks beside North Viaduct ramps (z = -128..-104, between x=-74..-12 and 12..74, staying clear of viaduct strip z=-122..-110)
    addBlockBuildings(-74, -14, -129, -123, 's');
    addBlockBuildings(14, 74, -129, -123, 's');

    // North-Mid Belt between Fortress Wall (z=-76) and North Boulevard (z=-96): z = -88..-81
    addBlockBuildings(-72, -12, -88, -80, 'n');
    addBlockBuildings(12, 72, -88, -80, 'n');

    // South Horizon Blocks (z = 147 .. 160)
    addBlockBuildings(-76, -12, 147, 160, 'n');
    addBlockBuildings(12, 76, 147, 160, 'n');
    addBlockBuildings(-124, -96, 147, 160, 'n');
    addBlockBuildings(98, 126, 147, 160, 'n');

    // South Inner Framing Blocks between South Viaduct & Boulevards (clear of viaduct deck z=112..124)
    addBlockBuildings(-74, -14, 125, 131, 'n');
    addBlockBuildings(14, 74, 125, 131, 'n');

    slots.forEach((slot) => this.buildMultiStoryMetropolisHouse(slot));
  }

  private buildMultiStoryMetropolisHouse(slot: {
    cx: number;
    cz: number;
    w: number;
    d: number;
    floors: number;
    rotY: number;
    style: 0 | 1 | 2;
  }) {
    const { cx, cz, w, d, floors, rotY, style } = slot;
    const g = new THREE.Group();
    const wallMat = style === 0 ? this.charredTimberMat : style === 1 ? this.warmPlasterMat : this.darkPlasterMat;

    // 1. Matte Ishigaki Foundation Plinth
    const plinth = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 0.35, 0.3, d + 0.35)), this.mats.ishigaki);
    plinth.position.y = 0.15;
    plinth.receiveShadow = true;
    g.add(plinth);

    const floorH = 3.2;
    const totalH = floors * floorH;

    // 2. Ground Shopfront & Cantilevered Eaves + Glowing Shoji Facades
    const lowerBody = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w, floorH, d)), wallMat);
    lowerBody.position.y = 0.3 + floorH * 0.5;
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    g.add(lowerBody);

    const shojiGround = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(w * 0.78, floorH * 0.62, d + 0.08)),
      this.mats.shoji
    );
    shojiGround.position.y = 0.3 + floorH * 0.45;
    g.add(shojiGround);

    const eave = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(w + 1.5, 0.24, d + 1.5)), this.mats.roofTile);
    eave.position.y = 0.3 + floorH;
    g.add(eave);

    // 3. Upper Stories (2nd..4th floor stacked with setback ledges & glowing shoji ribbon windows)
    for (let f = 1; f < floors; f++) {
      const shrink = f * 0.38;
      const fw = Math.max(4.5, w - shrink);
      const fd = Math.max(4.2, d - shrink);
      const fy = 0.3 + f * floorH;

      const body = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(fw, floorH, fd)), wallMat);
      body.position.y = fy + floorH * 0.5;
      body.castShadow = true;
      g.add(body);

      const win = new THREE.Mesh(
        this.trackGeo(new THREE.BoxGeometry(fw * 0.72, floorH * 0.5, fd + 0.08)),
        this.mats.shoji
      );
      win.position.y = fy + floorH * 0.52;
      g.add(win);

      if (f < floors - 1) {
        const beltRoof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(fw + 1.4, 0.22, fd + 1.4)), this.mats.roofTile);
        beltRoof.position.y = fy + floorH;
        g.add(beltRoof);
      }
    }

    // 4. Concave Curved Roof Crown + Corner Finials
    const topW = Math.max(5.5, w - (floors - 1) * 0.38) + 2.2;
    const topD = Math.max(5.2, d - (floors - 1) * 0.38) + 2.2;
    const roofBaseY = 0.3 + totalH - 0.05;
    const roof = this.buildRoof(topW, topD, roofBaseY, {
      hasGoldFinials: floors >= 4,
      ridgeTrim: floors >= 3 ? this.mats.goldBronze : this.mats.cedar,
    });
    g.add(roof);

    // 5. Projecting Illuminated Vertical Kamban Shop Banner (#38) facing avenue!
    const c = Math.cos(rotY);
    const s = Math.sin(rotY);
    const localBZ = d / 2 + 0.65;
    const localBX = w * 0.34;
    const worldBX = cx + localBX * c + localBZ * s;
    const worldBZ = cz - localBX * s + localBZ * c;
    this.pushM(this.bannerMatrices, worldBX, 3.6 + (floors >= 3 ? 1.4 : 0), worldBZ, 0, rotY, 0, 0.95, 2.5, 0.14);

    // Sidewalk lantern glow decal beside entrance
    const poolX = cx + 0 * c + (d / 2 + 1.4) * s;
    const poolZ = cz - 0 * s + (d / 2 + 1.4) * c;
    this.pushM(this.amberStreakMatrices, poolX, 0.23, poolZ, -Math.PI / 2, rotY, 0, 2.6, 3.2, 1);

    g.position.set(cx, 0, cz);
    g.rotation.y = rotY;
    this.group.add(g);

    const bw = Math.abs(Math.cos(rotY)) > 0.7 ? w : d;
    const bd = Math.abs(Math.cos(rotY)) > 0.7 ? d : w;
    this.addBuildingBox(cx, 0, cz, bw, totalH + 1.6, bd, roofBaseY + 1.4, false);
  }

  // ---------------------------------------------------------------------------
  // 6. WARHORSE COURIER STABLES (#19) & INTERACTIVE LANDMARKS
  // ---------------------------------------------------------------------------
  private buildWarhorseCourierStables() {
    for (const st of WARHORSE_STABLE_POINTS) {
      const stable = new THREE.Group();
      const post = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 1.45, 8)), this.mats.cedar);
      post.position.set(1.4, 0.72, 0.8);
      const rail = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6)), this.mats.cedar);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0.4, 1.2, 0.8);
      const trough = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.5, 0.48, 0.68)), this.mats.cedar);
      trough.position.set(-1.35, 0.24, 0.7);
      const troughWater = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(1.3, 0.5)), this.mats.water);
      troughWater.rotation.x = -Math.PI / 2;
      troughWater.position.set(-1.35, 0.49, 0.7);
      const hay = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(0.55, 1)), this.mats.hay);
      hay.scale.set(1.2, 0.75, 1);
      hay.position.set(-1.35, 0.4, -0.45);
      const lantern = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.18, 0.16, 0.46, 8)),
        this.mats.paperLanternWarm
      );
      lantern.position.set(1.4, 1.68, 0.8);

      stable.add(post, rail, trough, troughWater, hay, lantern);
      stable.position.set(st.x, 0, st.z);
      stable.rotation.y = st.yaw;
      this.group.add(stable);
    }

    // Treasure chests atop viaduct overpasses (#91 / #92)
    this.group.add(this.buildChest(22, 6.4, 118, Math.PI, 'iron'));
    this.group.add(this.buildChest(-22, 6.4, -116, 0, 'common'));

    // Roadside Park Benches (#40) & Bamboo Street Trees (#31) along Grand Boulevards
    for (const [bx, bz] of [
      [-92.5, -48],
      [-92.5, 62],
      [94.5, -48],
      [94.5, 62],
      [-48, 105],
      [48, 105],
    ]) {
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.2, 0.12, 0.58)), this.mats.cedar);
      seat.position.y = 0.48;
      for (const lx of [-0.82, 0.82]) {
        const leg = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.12, 0.48, 0.5)), this.mats.cedar);
        leg.position.set(lx, 0.24, 0);
        bench.add(leg);
      }
      bench.position.set(bx, 0.22, bz);
      this.group.add(bench);
    }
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
  }) {
    const ringGeo = this.trackGeo(new THREE.RingGeometry(0.32, 0.5, 20));
    const ringMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: 0.5,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(spec.x, spec.y + 0.08, spec.z);
    this.group.add(ring);

    this.hotspots.push({
      id: spec.id,
      conceptId: spec.conceptId,
      titleKey: spec.titleKey,
      descKey: spec.descKey,
      soundKind: spec.soundKind,
      pos: new THREE.Vector3(spec.x, spec.y, spec.z),
      radius: spec.radius ?? 3.6,
      maxVerticalDelta: 2.5,
      beaconRing: ring,
    });
  }

  private buildInteractiveLandmarks() {
    this.registerHotspot({
      id: 'courier_warhorse_stable',
      conceptId: 19,
      titleKey: 'inspectWarhorseStableTitle',
      descKey: 'inspectWarhorseStableDesc',
      soundKind: 'horse_neigh',
      x: 6.5,
      y: 0,
      z: -10.5,
      radius: 4.2,
    });
    this.registerHotspot({
      id: 'grand_avenue_gate_arch',
      conceptId: 6,
      titleKey: 'inspectAvenueGateTitle',
      descKey: 'inspectAvenueGateDesc',
      soundKind: 'gong',
      x: 0,
      y: 0,
      z: 96,
      radius: 4.2,
    });
    this.registerHotspot({
      id: 'stone_viaduct_overlook',
      conceptId: 8,
      titleKey: 'inspectStoneViaductTitle',
      descKey: 'inspectStoneViaductDesc',
      soundKind: 'viaduct_wind',
      x: 0,
      y: 6.4,
      z: 118,
      radius: 4.4,
    });
  }

  // ---------------------------------------------------------------------------
  // 7. BLOCK METADATA FOR TACTICAL MINIMAP & STREAMLINED GPU INSTANCES
  // ---------------------------------------------------------------------------
  private buildMetropolisBlocksMetadata() {
    const pushBlk = (xIdx: number, zIdx: number, minX: number, maxX: number, minZ: number, maxZ: number, kind: CityBlockMapData['kind']) => {
      this.cityBlocks.push({
        xIdx,
        zIdx,
        minX,
        maxX,
        minZ,
        maxZ,
        cx: (minX + maxX) * 0.5,
        cz: (minZ + maxZ) * 0.5,
        w: maxX - minX,
        d: maxZ - minZ,
        kind,
      });
    };

    const xRanges: [number, number][] = [
      [-158, -139],
      [-125, -94],
      [-78, -6],
      [6, 80],
      [96, 127],
      [141, 158],
    ];
    const zRanges: [number, number][] = [
      [-158, -143],
      [-129, -103],
      [-89, 19],
      [43, 91],
      [105, 131],
      [145, 158],
    ];

    xRanges.forEach(([x0, x1], xi) => {
      zRanges.forEach(([z0, z1], zi) => {
        const isCore = xi >= 2 && xi <= 3 && zi >= 2 && zi <= 3;
        pushBlk(xi, zi, x0, x1, z0, z1, isCore ? (zi === 2 ? 'plaza' : 'market') : 'urban');
      });
    });
  }

  private flushInstancedProps() {
    const flushBatch = (matrices: THREE.Matrix4[], geo: THREE.BufferGeometry, mat: THREE.Material) => {
      if (matrices.length === 0) return;
      this.trackGeo(geo);
      const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
      for (let i = 0; i < matrices.length; i++) {
        inst.setMatrixAt(i, matrices[i]);
      }
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.group.add(inst);
    };

    flushBatch(this.sidewalkSlabs, new THREE.BoxGeometry(1, 1, 1), this.mats.graniteSidewalk);
    flushBatch(this.curbStones, new THREE.BoxGeometry(1, 1, 1), this.mats.ishigaki);
    flushBatch(this.crosswalkPaverMatrices, new THREE.BoxGeometry(1, 1, 1), this.mats.axialStone);

    flushBatch(this.lampPostMatrices, new THREE.CylinderGeometry(0.085, 0.11, 5.1, 7), this.mats.forgedIron);
    flushBatch(this.lampArmMatrices, new THREE.BoxGeometry(0.1, 0.1, 1.05), this.mats.cedar);
    flushBatch(this.lampLanternMatrices, new THREE.CylinderGeometry(0.22, 0.18, 0.56, 8), this.mats.paperLanternWarm);

    flushBatch(this.amberStreakMatrices, new THREE.PlaneGeometry(1, 1), this.mats.roadReflectionStreakAmber);
    flushBatch(this.redStreakMatrices, new THREE.PlaneGeometry(1, 1), this.mats.roadReflectionStreakRed);

    const bannerGeo = setUvRect(new THREE.BoxGeometry(1, 1, 1), 0, 0, 1, 1);
    flushBatch(this.bannerMatrices, bannerGeo, this.mats.litShopBanner);
  }

  // ---------------------------------------------------------------------------
  // 8. EXACT CONTINUOUS SURFACE HEIGHT SAMPLER (VIADUCT RAMPS + CANAL BRIDGES)
  // ---------------------------------------------------------------------------
  public getCanalBridgeSurfaceY(x: number, z: number): number | null {
    for (const bx of METROPOLIS_CANAL_BRIDGE_XS) {
      const halfW = Math.abs(bx) < 100 ? 6.45 : 5.65;
      if (Math.abs(x - bx) > halfW) continue;
      if (z >= 14.0 && z < 18.5) {
        return ((z - 14.0) / 4.5) * 1.45;
      }
      if (z >= 18.5 && z <= 43.5) {
        const t = (z - 31.0) / 12.5;
        return 1.45 + Math.max(0, 1 - t * t) * 1.15;
      }
      if (z > 43.5 && z <= 48.0) {
        return ((48.0 - z) / 4.5) * 1.45;
      }
    }
    return null;
  }

  public getViaductSurfaceY(x: number, z: number): number | null {
    for (const vz of METROPOLIS_VIADUCT_ZS) {
      if (Math.abs(z - vz) > 5.25) continue;
      if (x >= -58 && x <= 60) {
        return 6.4;
      }
      if (x >= -80 && x < -58) {
        return ((x + 80) / 22.0) * 6.4;
      }
      if (x > 60 && x <= 82) {
        return ((82 - x) / 22.0) * 6.4;
      }
    }
    return null;
  }

  public getSidewalkFloorY(x: number, z: number): number {
    for (const ax of METROPOLIS_AVENUE_X) {
      const halfRoad = ax.width * 0.5;
      const dx = Math.abs(x - ax.coord);
      if (dx > halfRoad && dx <= halfRoad + 2.55) {
        if (Math.abs(ax.coord) < 5 && z > -78 && z < 86) continue;
        if (z > 13.8 && z < 48.2) continue;
        return 0.22;
      }
    }
    for (const az of METROPOLIS_AVENUE_Z) {
      const halfRoad = az.width * 0.5;
      const dz = Math.abs(z - az.coord);
      if (dz > halfRoad && dz <= halfRoad + 2.55) {
        if ((az.coord === -14 || az.coord === 62) && Math.abs(x) < 77) continue;
        return 0.22;
      }
    }
    return 0;
  }

  public getInspectPrompt(playerPos: THREE.Vector3): WorldInspectPrompt | null {
    for (const h of this.hotspots) {
      const dy = Math.abs(playerPos.y - h.pos.y);
      if (dy <= h.maxVerticalDelta && playerPos.distanceTo(h.pos) <= h.radius) {
        return h;
      }
    }
    return null;
  }

  public triggerInspect(playerPos: THREE.Vector3): WorldInspectPrompt | null {
    return this.getInspectPrompt(playerPos);
  }

  public update(_dt: number, t: number) {
    for (let i = 0; i < this.hotspots.length; i++) {
      const ring = this.hotspots[i].beaconRing;
      ring.scale.setScalar(1 + Math.sin(t * 3.1 + i * 1.4) * 0.14);
    }
  }

  public dispose() {
    this.disposableGeoms.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
