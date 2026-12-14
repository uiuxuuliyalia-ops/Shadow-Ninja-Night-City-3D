import * as THREE from 'three';
import type { BuildingData, CityBlockMapData, RoadSpec, SteamVent, TrafficVehicle } from './CityGenerator';
import type { PlayableWorld, WorldCollisionResult, WorldInspectPrompt } from './WorldTypes';
import { createAncientEastMaterials, type AncientEastMaterialSet } from './AncientEastMaterials';
import { AncientEastLivingDetails } from './AncientEastLivingDetails';
import { AncientEastPhase5Builder } from './AncientEastPhase5Builder';
import { AncientEastPhase6Builder } from './AncientEastPhase6Builder';
import { AncientEastPhase7TownBuilder } from './AncientEastPhase7TownBuilder';
import { AncientEastPhase7CrowdBuilder } from './AncientEastPhase7CrowdBuilder';
import {
  AncientEastPhase8MetropolisBuilder,
  METROPOLIS_AVENUE_X,
  METROPOLIS_AVENUE_Z,
  METROPOLIS_CANAL_BRIDGE_XS,
  WARHORSE_STABLE_POINTS,
} from './AncientEastPhase8MetropolisBuilder';
import { AncientEastPhase8TrafficBuilder } from './AncientEastPhase8TrafficBuilder';
import {
  applyWorldBoxUvs,
  createFortressGateLeafGeo,
  createKumimonoClusterGeo,
  createRanmaLatticeGeo,
  setUvRect,
} from './AncientEastMeshUtils';

interface BobbingBoat {
  group: THREE.Group;
  baseY: number;
  phase: number;
  amp?: number;
}

interface SwayingCloth {
  mesh: THREE.Mesh;
  baseRotX: number;
  phase: number;
  amp: number;
}

interface KoiFishActor {
  root: THREE.Group;
  tail: THREE.Mesh;
  cx: number;
  cz: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
}

interface BirdActor {
  root: THREE.Group;
  leftWing: THREE.Mesh;
  rightWing: THREE.Mesh;
  cx: number;
  cy: number;
  cz: number;
  rx: number;
  rz: number;
  speed: number;
  phase: number;
}

interface DriftingMist {
  mesh: THREE.Mesh;
  baseX: number;
  phase: number;
  speed: number;
  ampX: number;
}

interface ExpandingRipple {
  mesh: THREE.Mesh;
  phase: number;
  baseScale: number;
}

export class AncientEastWorld implements PlayableWorld {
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
  public citySize = 360;

  private mats: AncientEastMaterialSet;
  private localMatsToDispose: THREE.Material[] = [];
  private boats: BobbingBoat[] = [];
  private swayingCloths: SwayingCloth[] = [];
  private koiList: KoiFishActor[] = [];
  private birdList: BirdActor[] = [];
  private mistList: DriftingMist[] = [];
  private rippleList: ExpandingRipple[] = [];
  private warmLights: THREE.PointLight[] = [];
  private chiLight: THREE.PointLight | null = null;
  private chiCrystalMesh: THREE.Mesh | null = null;
  private livingDetails!: AncientEastLivingDetails;
  private phase5!: AncientEastPhase5Builder;
  private phase6!: AncientEastPhase6Builder;
  private phase7Town!: AncientEastPhase7TownBuilder;
  private phase7Crowd!: AncientEastPhase7CrowdBuilder;
  private phase8Metropolis!: AncientEastPhase8MetropolisBuilder;
  private phase8Traffic!: AncientEastPhase8TrafficBuilder;

  private petalPoints!: THREE.Points;
  private petalBasePositions!: Float32Array;
  private emberPoints!: THREE.Points;
  private emberBasePositions!: Float32Array;
  private chiWispPoints!: THREE.Points;
  private chiWispBasePositions!: Float32Array;

  private coins: { basePos: THREE.Vector3; collected: boolean; phase: number }[] = [];
  private coinMesh!: THREE.InstancedMesh;
  private coinDummy = new THREE.Object3D();

  // Instanced batch collectors for 60 FPS micro-detail density
  private curbMatrices: THREE.Matrix4[] = [];
  private boulderMatrices: THREE.Matrix4[] = [];
  private boulderColors: number[] = [];
  private barrelMatrices: THREE.Matrix4[] = [];
  private redBarrelMatrices: THREE.Matrix4[] = [];
  private crateMatrices: THREE.Matrix4[] = [];
  private amphoraMatrices: THREE.Matrix4[] = [];
  private bambooMatrices: THREE.Matrix4[] = [];
  private bambooColors: number[] = [];
  private bambooLeafMatrices: THREE.Matrix4[] = [];
  private reedMatrices: THREE.Matrix4[] = [];
  private puddleMatrices: THREE.Matrix4[] = [];
  private roofRibMatrices: THREE.Matrix4[] = [];
  private nokimaruMatrices: THREE.Matrix4[] = [];
  private lotusLeafMatrices: THREE.Matrix4[] = [];
  private lotusBloomMatrices: THREE.Matrix4[] = [];
  private groundPetalMatrices: THREE.Matrix4[] = [];
  private instDummy = new THREE.Object3D();

  // Shared curved roof unit geometry (normalized 1x1 footprint, height 1) & merged micro-architecture
  private curvedRoofUnitGeo: THREE.BufferGeometry;
  private kumimonoClusterGeo: THREE.BufferGeometry;
  private fortressGateLeafGeo: THREE.BufferGeometry;
  private localGeosToDispose: THREE.BufferGeometry[] = [];

  // Scratch vectors for Zero-GC queries
  private readonly _ray = new THREE.Ray();
  private readonly _hitPoint = new THREE.Vector3();
  private readonly _normLook = new THREE.Vector3();
  private readonly _rightVec = new THREE.Vector3();
  private readonly _upVec = new THREE.Vector3(0, 1, 0);
  private readonly _toB = new THREE.Vector3();

  constructor(maxAnisotropy = 4) {
    const aniso = Math.min(8, Math.max(1, maxAnisotropy));
    this.cityGroup = new THREE.Group();
    this.mats = createAncientEastMaterials(aniso);
    this.curvedRoofUnitGeo = this.createCurvedPagodaRoofGeometry(10);
    this.kumimonoClusterGeo = createKumimonoClusterGeo();
    this.fortressGateLeafGeo = createFortressGateLeafGeo(0.48, 7.0, 2.6);

    this.buildTerrainWalkwaysAndRiver();
    this.buildCourtyardArchitecture();
    this.buildCanalBridgePiersAndBoats();
    this.buildPropsMarketAndCraft();
    this.buildOrganicFlora();
    this.livingDetails = new AncientEastLivingDetails(
      this.mats,
      this.buildings,
      this.obstacles,
      this.buildEasternRoof.bind(this)
    );
    this.cityGroup.add(this.livingDetails.group);
    this.phase5 = new AncientEastPhase5Builder(
      this.mats,
      this.buildings,
      this.obstacles,
      this.addBuildingBox.bind(this),
      this.buildEasternRoof.bind(this),
      this.buildKomainuLion.bind(this),
      this.buildChest.bind(this),
      this.buildStoneToroLantern.bind(this)
    );
    this.cityGroup.add(this.phase5.group);
    this.phase6 = new AncientEastPhase6Builder(
      this.mats,
      this.buildings,
      this.obstacles,
      this.addBuildingBox.bind(this),
      this.buildEasternRoof.bind(this),
      this.buildChest.bind(this),
      this.buildStoneToroLantern.bind(this)
    );
    this.cityGroup.add(this.phase6.group);
    this.phase7Town = new AncientEastPhase7TownBuilder(
      this.mats,
      this.buildings,
      this.obstacles,
      this.addBuildingBox.bind(this),
      this.buildEasternRoof.bind(this),
      this.buildChest.bind(this),
      this.buildStoneToroLantern.bind(this)
    );
    this.cityGroup.add(this.phase7Town.group);
    this.phase7Crowd = new AncientEastPhase7CrowdBuilder(this.mats);
    this.cityGroup.add(this.phase7Crowd.group);
    this.phase8Metropolis = new AncientEastPhase8MetropolisBuilder(
      this.mats,
      this.buildings,
      this.obstacles,
      this.addBuildingBox.bind(this),
      this.buildEasternRoof.bind(this),
      this.buildChest.bind(this)
    );
    this.cityGroup.add(this.phase8Metropolis.group);
    this.phase8Traffic = new AncientEastPhase8TrafficBuilder(
      this.mats,
      this.getTrafficRoadSurfaceY.bind(this)
    );
    this.cityGroup.add(this.phase8Traffic.group);
    this.vehicles.push(...this.phase8Traffic.vehicles);
    this.buildWildlifeAndAtmosphericVFX();
    this.flushInstancedDetails();
    this.buildSakuraPetalsAndParticles();
    this.buildAncientCoins();
    this.buildMinimapLayout();
  }

  private pushInst(
    target: THREE.Matrix4[],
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
    this.instDummy.position.set(x, y, z);
    this.instDummy.rotation.set(rx, ry, rz);
    this.instDummy.scale.set(sx, sy, sz);
    this.instDummy.updateMatrix();
    target.push(this.instDummy.matrix.clone());
  }

  private addBuildingBox(
    cx: number,
    baseY: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    roofY: number,
    isBridge = false
  ) {
    this.buildings.push({
      box: new THREE.Box3(
        new THREE.Vector3(cx - w / 2, baseY, cz - d / 2),
        new THREE.Vector3(cx + w / 2, roofY, cz + d / 2)
      ),
      center: new THREE.Vector3(cx, baseY + h / 2, cz),
      width: w,
      height: h,
      depth: d,
      roofY,
      type: 'brick',
      isBridge,
    });
  }

  // ---------------------------------------------------------------------------
  // PARAMETRIC CONCAVE EASTERN ROOF GEOMETRY (Sori curvature + corner sweep)
  // ---------------------------------------------------------------------------
  private createCurvedPagodaRoofGeometry(seg = 10): THREE.BufferGeometry {
    const verts: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    const grid = seg + 1;
    for (let iz = 0; iz <= seg; iz++) {
      const vz = iz / seg - 0.5; // -0.5..0.5
      for (let ix = 0; ix <= seg; ix++) {
        const vx = ix / seg - 0.5; // -0.5..0.5
        const ax = Math.abs(vx) * 2; // 0..1
        const az = Math.abs(vz) * 2; // 0..1
        const radial = Math.max(ax, az);

        // Concave parabolic pagoda slope + graceful upward corner sori flare
        const slopeH = Math.pow(Math.max(0, 1 - radial), 1.48);
        const cornerFactor = Math.pow(ax * az, 1.8);
        const y = slopeH + cornerFactor * 0.24;

        // Subtle outward corner flare
        const flare = 1 + cornerFactor * 0.14;
        verts.push(vx * flare, y, vz * flare);
        uvs.push((ix / seg) * 2.5, (iz / seg) * 2.5);
      }
    }

    for (let iz = 0; iz < seg; iz++) {
      for (let ix = 0; ix < seg; ix++) {
        const a = iz * grid + ix;
        const b = a + 1;
        const c = (iz + 1) * grid + ix;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  // ---------------------------------------------------------------------------
  // 1. COURTYARD COBBLESTONE, AXIAL AVENUE, ZEN GARDEN, CANAL & MOUNTAINS
  // ---------------------------------------------------------------------------
  private buildTerrainWalkwaysAndRiver() {
    const northGround = new THREE.Mesh(new THREE.BoxGeometry(390, 2, 230), this.mats.groundCobble);
    northGround.position.set(0, -1, -95);
    northGround.receiveShadow = true;
    this.cityGroup.add(northGround);

    const southGround = new THREE.Mesh(new THREE.BoxGeometry(390, 2, 166), this.mats.groundCobble);
    southGround.position.set(0, -1, 125);
    southGround.receiveShadow = true;
    this.cityGroup.add(southGround);

    const northAvenueGeo = applyWorldBoxUvs(new THREE.BoxGeometry(7.2, 0.1, 66), 7.2, 0.1, 66, 3.6);
    const northAvenue = new THREE.Mesh(northAvenueGeo, this.mats.axialStone);
    northAvenue.position.set(0, 0.04, -13);
    northAvenue.receiveShadow = true;
    this.cityGroup.add(northAvenue);

    const southAvenueGeo = applyWorldBoxUvs(new THREE.BoxGeometry(7.2, 0.1, 44), 7.2, 0.1, 44, 3.6);
    const southAvenue = new THREE.Mesh(southAvenueGeo, this.mats.axialStone);
    southAvenue.position.set(0, 0.04, 65);
    southAvenue.receiveShadow = true;
    this.cityGroup.add(southAvenue);

    for (let z = -34; z <= 18; z += 3.2) {
      this.pushInst(this.curbMatrices, -3.85, 0.09, z, 0, 0, 0, 0.45, 0.18, 2.75);
      this.pushInst(this.curbMatrices, 3.85, 0.09, z, 0, 0, 0, 0.45, 0.18, 2.75);
    }
    for (let z = 44; z <= 84; z += 3.2) {
      this.pushInst(this.curbMatrices, -3.85, 0.09, z, 0, 0, 0, 0.45, 0.18, 2.75);
      this.pushInst(this.curbMatrices, 3.85, 0.09, z, 0, 0, 0, 0.45, 0.18, 2.75);
    }

    const crossPathGeo = applyWorldBoxUvs(new THREE.BoxGeometry(42, 0.08, 3.6), 42, 0.08, 3.6, 3.6);
    const crossPath = new THREE.Mesh(crossPathGeo, this.mats.axialStone);
    crossPath.position.set(-1, 0.03, -14);
    crossPath.receiveShadow = true;
    this.cityGroup.add(crossPath);

    // Rainwater puddles
    const puddleSpots: [number, number, number, number][] = [
      [-5.8, -6, 1.8, 1.3],
      [6.4, 2, 2.2, 1.5],
      [-11.5, -18, 1.7, 1.1],
      [9.5, -24, 1.9, 1.4],
      [-21, 9, 2.4, 1.6],
      [15, 6, 1.8, 1.2],
      [-8, 55, 2.1, 1.5],
      [9, 60, 1.9, 1.3],
      [-22, 54, 1.6, 1.1],
    ];
    for (const [px, pz, sx, sz] of puddleSpots) {
      this.pushInst(this.puddleMatrices, px, 0.025, pz, -Math.PI / 2, 0, px * 0.4, sx, sz, 1);
    }

    // Zen Rock Garden + Bamboo Kakehi Water Spout & Stone Tsukubai Basin
    const zenGroup = new THREE.Group();
    const zenBorder = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.24, 10.6), this.mats.cedar);
    zenBorder.position.y = 0.12;
    const zenSand = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.28, 9.8), this.mats.zenGravel);
    zenSand.position.y = 0.15;
    zenSand.receiveShadow = true;
    zenGroup.add(zenBorder, zenSand);

    for (const sideZ of [-5.2, 5.2]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 11.4, 6), this.mats.bamboo);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0, 0.48, sideZ);
      zenGroup.add(rail);
      for (let px = -5.4; px <= 5.4; px += 2.7) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.62, 6), this.mats.bamboo);
        post.position.set(px, 0.31, sideZ);
        zenGroup.add(post);
      }
    }
    for (const [rx, rz, sc] of [
      [-2.6, -1.8, 1.1],
      [2.2, 1.6, 0.95],
      [-0.2, 2.2, 0.72],
    ]) {
      const mossPad = new THREE.Mesh(new THREE.CylinderGeometry(sc * 1.15, sc * 1.35, 0.14, 9), this.mats.moss);
      mossPad.position.set(rx, 0.3, rz);
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(sc * 0.78, 0), this.mats.ishigaki);
      rock.scale.set(1.1, 1.35, 0.9);
      rock.position.set(rx, 0.68 * sc, rz);
      rock.rotation.set(0.2, rx, 0.15);
      zenGroup.add(mossPad, rock);
    }

    // Bamboo Kakehi Water Spout & Stone Tsukubai Basin at Zen Garden corner
    const tsukubai = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.62, 0.65, 12), this.mats.ishigaki);
    tsukubai.position.set(-4.3, 0.48, 3.7);
    const tsukWater = new THREE.Mesh(new THREE.CircleGeometry(0.58, 12), this.mats.water);
    tsukWater.rotation.x = -Math.PI / 2;
    tsukWater.position.set(-4.3, 0.82, 3.7);
    const kPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.35, 8), this.mats.bamboo);
    kPost.position.set(-5.0, 0.85, 3.7);
    const kSpout = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.95, 8), this.mats.bamboo);
    kSpout.rotation.z = Math.PI / 2 - 0.18;
    kSpout.position.set(-4.62, 1.25, 3.7);
    const waterStream = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.45, 6), this.mats.chiWaterGlow);
    waterStream.position.set(-4.22, 1.02, 3.7);
    zenGroup.add(tsukubai, tsukWater, kPost, kSpout, waterStream);

    zenGroup.position.set(16, 0, -28);
    this.cityGroup.add(zenGroup);

    // Stone Retaining Canal Embankments
    for (const [bx, bw] of [
      [-104, 184],
      [104, 184],
    ]) {
      const northBank = new THREE.Mesh(new THREE.BoxGeometry(bw, 2.8, 2.2), this.mats.ishigaki);
      northBank.position.set(bx, -0.95, 19.6);
      this.cityGroup.add(northBank);

      const southBank = new THREE.Mesh(new THREE.BoxGeometry(bw, 2.8, 2.2), this.mats.ishigaki);
      southBank.position.set(bx, -0.95, 42.4);
      this.cityGroup.add(southBank);

      const northCoping = new THREE.Mesh(
        applyWorldBoxUvs(new THREE.BoxGeometry(bw, 0.24, 1.1), bw, 0.24, 1.1, 3.6),
        this.mats.axialStone
      );
      northCoping.position.set(bx, 0.14, 19.5);
      this.cityGroup.add(northCoping);
      const southCoping = new THREE.Mesh(
        applyWorldBoxUvs(new THREE.BoxGeometry(bw, 0.24, 1.1), bw, 0.24, 1.1, 3.6),
        this.mats.axialStone
      );
      southCoping.position.set(bx, 0.14, 42.5);
      this.cityGroup.add(southCoping);
    }

    // Mossy Waterfront Stone Stairs descending to canal at North (-9.5, 20.6) & East (+12, 20.6) & South (+11, 41.4)
    for (const [sx, sz, dir] of [
      [-9.5, 20.4, 1],
      [12.0, 20.4, 1],
      [11.0, 41.6, -1],
    ]) {
      for (let st = 0; st < 4; st++) {
        const stair = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 0.65), this.mats.axialStone);
        stair.position.set(sx, 0.05 - st * 0.22, sz + dir * st * 0.52);
        const stairMoss = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.3), this.mats.moss);
        stairMoss.position.set(sx + (st % 2 === 0 ? -0.7 : 0.7), 0.2 - st * 0.22, sz + dir * st * 0.52);
        this.cityGroup.add(stair, stairMoss);
      }
      const ironRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 10), this.mats.forgedIron);
      ironRing.position.set(sx + 1.35, -0.1, sz + dir * 0.6);
      this.cityGroup.add(ironRing);
    }

    // Moonlit Jade River Canal (subdivided PlaneGeometry so GLSL vertex waves flow cleanly)
    const riverBed = new THREE.Mesh(
      new THREE.PlaneGeometry(396, 34),
      new THREE.MeshStandardMaterial({ color: 0x041219, roughness: 0.95 })
    );
    riverBed.rotation.x = -Math.PI / 2;
    riverBed.position.set(0, -2.15, 31);
    this.cityGroup.add(riverBed);

    const riverSurface = new THREE.Mesh(new THREE.PlaneGeometry(396, 24.5, 96, 12), this.mats.water);
    riverSurface.rotation.x = -Math.PI / 2;
    riverSurface.position.set(0, -0.45, 31);
    riverSurface.receiveShadow = true;
    this.cityGroup.add(riverSurface);

    // Riverbank Mossy Boulders & Coastal Reeds (clear of central & outer avenue bridges)
    const rockColors = [0x334155, 0x475569, 0x2b3648, 0x3b483d];
    for (let x = -175; x <= 175; x += 7.5) {
      if (
        Math.abs(x) < 13 ||
        Math.abs(x + 86) < 9 ||
        Math.abs(x - 88) < 9 ||
        Math.abs(x + 132) < 8 ||
        Math.abs(x - 134) < 8
      ) {
        continue;
      }
      for (const zBank of [20.2, 41.8]) {
        if ((Math.abs(Math.round(x)) + Math.round(zBank)) % 2 === 0) {
          const sc = 0.65 + Math.abs(Math.sin(x * 0.7)) * 0.75;
          this.pushInst(this.boulderMatrices, x, -0.25, zBank, x * 0.2, zBank * 0.3, 0.1, sc * 1.3, sc * 0.85, sc);
          this.boulderColors.push(rockColors[Math.abs(Math.round(x)) % rockColors.length]);
        }
        for (let r = 0; r < 4; r++) {
          const rx = x + (r - 1.5) * 0.65;
          const rz = zBank + (zBank < 31 ? 1.15 : -1.15) + (r % 2) * 0.35;
          const rh = 0.9 + ((r * 3 + Math.abs(Math.round(x))) % 4) * 0.25;
          this.pushInst(this.reedMatrices, rx, -0.4 + rh * 0.45, rz, (r - 1.5) * 0.08, r * 0.9, 0.06, 1, rh, 1);
        }
      }
    }

    // Layered Mist-Wrapped Mountain Ridge Silhouettes behind outer metropolis horizon
    const farPeakMat = new THREE.MeshStandardMaterial({ color: 0x0e1524, roughness: 0.96, metalness: 0.03 });
    const midFoothillMat = new THREE.MeshStandardMaterial({ color: 0x16222c, roughness: 0.95, metalness: 0.02 });
    this.localMatsToDispose.push(farPeakMat, midFoothillMat);

    const peakCount = 32;
    for (let i = 0; i < peakCount; i++) {
      const ang = (i / peakCount) * Math.PI * 2;
      const dist = 205 + (i % 3) * 16;
      const h = 44 + (i % 5) * 16;
      const r = 28 + (i % 4) * 7;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), farPeakMat);
      peak.position.set(Math.cos(ang) * dist, h / 2 - 2.2, Math.sin(ang) * dist);
      peak.rotation.y = ang * 0.7;
      this.cityGroup.add(peak);

      const hill = new THREE.Mesh(new THREE.ConeGeometry(r * 0.74, h * 0.48, 6), midFoothillMat);
      hill.position.set(Math.cos(ang + 0.08) * (dist - 18), h * 0.22 - 1.5, Math.sin(ang + 0.08) * (dist - 18));
      hill.rotation.y = ang;
      this.cityGroup.add(hill);
    }
  }

  // ---------------------------------------------------------------------------
  // 2. CURVED CONCAVE EASTERN ROOF BUILDER (SORI, TOKYO BRACKETS, NOKIMARU, SHACHIHOKO)
  // ---------------------------------------------------------------------------
  private buildEasternRoof(
    w: number,
    d: number,
    y: number,
    opts: {
      hasGoldFinials?: boolean;
      hasCornerBells?: boolean;
      hasFrontGable?: boolean;
      ridgeTrim?: THREE.Material;
    } = {}
  ): THREE.Group {
    const g = new THREE.Group();
    const trimMat = opts.ridgeTrim ?? this.mats.cedar;
    const roofH = Math.min(3.4, Math.max(1.85, Math.min(w, d) * 0.22));

    // 1. Dark cedar soffit board, visible perimeter rafters (taruki) & stepped Tokyo corbel brackets
    const soffit = new THREE.Mesh(new THREE.BoxGeometry(w - 0.55, 0.22, d - 0.55), this.mats.cedar);
    soffit.position.y = 0.06;
    g.add(soffit);

    const rafterStep = Math.max(1.35, Math.min(w, d) / 7);
    for (let rx = -w * 0.42; rx <= w * 0.42 + 0.05; rx += rafterStep) {
      const rZ = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.14, d + 0.42), this.mats.cedar);
      rZ.position.set(rx, -0.04, 0);
      g.add(rZ);
    }
    for (let rz = -d * 0.42; rz <= d * 0.42 + 0.05; rz += rafterStep) {
      const rX = new THREE.Mesh(new THREE.BoxGeometry(w + 0.42, 0.14, 0.13), this.mats.cedar);
      rX.position.set(0, -0.04, rz);
      g.add(rX);
    }

    // Multi-stepped vertex-colored Kumimono corbel bracket clusters at the 4 corners (+ center eaves on wide spans)
    const bracketSpots: [number, number][] = [
      [-w * 0.38, -d * 0.38],
      [w * 0.38, -d * 0.38],
      [-w * 0.38, d * 0.38],
      [w * 0.38, d * 0.38],
    ];
    if (w >= 9.0) {
      bracketSpots.push([0, d * 0.38], [0, -d * 0.38]);
    }
    for (const [sx, sz] of bracketSpots) {
      const kumimono = new THREE.Mesh(this.kumimonoClusterGeo, this.mats.vertexArchitecture);
      kumimono.position.set(sx, -0.04, sz);
      g.add(kumimono);
    }

    // 2. Concave Parametric Curved Pagoda Roof Shell
    const curvedRoof = new THREE.Mesh(this.curvedRoofUnitGeo, this.mats.roofTile);
    curvedRoof.scale.set(w * 1.04, roofH, d * 1.04);
    curvedRoof.position.y = 0.14;
    curvedRoof.castShadow = true;
    curvedRoof.receiveShadow = true;
    g.add(curvedRoof);

    // 3. Diagonal hip ridge beams + upturned corner wing tips + hanging copper wind bells
    const corners: [number, number][] = [
      [-w * 0.54, -d * 0.54],
      [w * 0.54, -d * 0.54],
      [-w * 0.54, d * 0.54],
      [w * 0.54, d * 0.54],
    ];
    for (const [cx, cz] of corners) {
      const tip = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.46), trimMat);
      tip.position.set(cx, 0.14 + roofH * 0.24, cz);
      tip.rotation.set(cz > 0 ? -0.42 : 0.42, Math.PI / 4, cx > 0 ? 0.42 : -0.42);
      g.add(tip);

      if (opts.hasCornerBells) {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.48, 4), this.mats.forgedIron);
        cord.position.set(cx * 0.95, 0.05, cz * 0.95);
        const bell = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 8), this.mats.copperAlembic);
        bell.position.set(cx * 0.95, -0.26, cz * 0.95);
        g.add(cord, bell);
      }
    }

    // 4. Ornate top ridge beam + Onigawara ridge caps + Shachihoko finials
    const ridgeLen = Math.max(2.0, Math.abs(w - d) + Math.min(w, d) * 0.24);
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(ridgeLen, 0.36, 0.44), trimMat);
    ridge.position.y = 0.14 + roofH + 0.08;
    g.add(ridge);

    for (const ox of [-ridgeLen * 0.48, ridgeLen * 0.48]) {
      const onigawara = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.56), this.mats.forgedIron);
      onigawara.position.set(ox, 0.14 + roofH + 0.16, 0);
      g.add(onigawara);
    }

    if (opts.hasGoldFinials) {
      for (const sx of [-ridgeLen * 0.44, ridgeLen * 0.44]) {
        const shachi = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.88, 6), this.mats.goldBronze);
        shachi.position.set(sx, 0.14 + roofH + 0.62, 0);
        shachi.rotation.z = sx < 0 ? 0.28 : -0.28;
        g.add(shachi);
      }
    }

    // 5. Optional Karahafu curved entrance gable hood on the +Z front eaves
    if (opts.hasFrontGable) {
      const gableArch = new THREE.Mesh(
        new THREE.CylinderGeometry(1.35, 1.35, 2.4, 12, 1, false, 0, Math.PI),
        this.mats.roofTile
      );
      gableArch.rotation.set(0, Math.PI / 2, Math.PI / 2);
      gableArch.position.set(0, 0.32, d * 0.42);
      const gableFace = new THREE.Mesh(new THREE.CircleGeometry(1.25, 12, 0, Math.PI), this.mats.cedar);
      gableFace.position.set(0, 0.32, d * 0.42 + 1.18);
      const gableCrest = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), this.mats.goldBronze);
      gableCrest.position.set(0, 1.1, d * 0.42 + 1.2);
      g.add(gableArch, gableFace, gableCrest);
    }

    g.position.y = y;
    return g;
  }

  private addRoofTileRibsAndCaps(cx: number, yBase: number, cz: number, w: number, d: number) {
    const roofH = Math.min(3.4, Math.max(1.85, Math.min(w, d) * 0.22));
    const ribCount = Math.max(3, Math.floor(w / 2.2));
    const slopeLen = d * 0.44;
    for (let i = -ribCount; i <= ribCount; i++) {
      if (i === 0) continue;
      const rx = cx + (i / (ribCount + 0.5)) * (w * 0.44);
      this.pushInst(this.roofRibMatrices, rx, yBase + roofH * 0.46, cz + d * 0.26, 0.42, 0, 0, 1, 1, slopeLen);
      this.pushInst(this.roofRibMatrices, rx, yBase + roofH * 0.46, cz - d * 0.26, -0.42, 0, 0, 1, 1, slopeLen);
      // Round nokimaru bronze/slate eave-end tile medallions along lower front & back eaves
      this.pushInst(this.nokimaruMatrices, rx, yBase + 0.14, cz + d * 0.5, Math.PI / 2, 0, 0, 1, 1, 1);
      this.pushInst(this.nokimaruMatrices, rx, yBase + 0.14, cz - d * 0.5, Math.PI / 2, 0, 0, 1, 1, 1);
    }
  }

  private buildKomainuLion(x: number, y: number, z: number, rotY: number, scale = 1): THREE.Group {
    const lion = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.75, 1.35), this.mats.ishigaki);
    ped.position.y = 0.375;
    const pedCap = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 1.5), this.mats.axialStone);
    pedCap.position.y = 0.82;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.72, 0.95), this.mats.axialStone);
    body.position.set(0, 1.24, -0.05);
    body.rotation.x = -0.22;
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 8), this.mats.axialStone);
    chest.position.set(0, 1.48, 0.28);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.5, 0.54), this.mats.axialStone);
    head.position.set(0, 1.85, 0.38);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.24), this.mats.axialStone);
    snout.position.set(0, 1.76, 0.68);
    const mane = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 0), this.mats.ishigaki);
    mane.position.set(0, 1.86, 0.14);
    lion.add(ped, pedCap, body, chest, head, snout, mane);
    lion.position.set(x, y, z);
    lion.rotation.y = rotY;
    lion.scale.setScalar(scale);
    return lion;
  }

  private buildIronBrazier(x: number, y: number, z: number, scale = 1): THREE.Group {
    const brazier = new THREE.Group();
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.68, 0.18, 10), this.mats.ishigaki);
    baseRing.position.y = 0.09;
    for (let i = 0; i < 3; i++) {
      const ang = (i * Math.PI * 2) / 3;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.95, 6), this.mats.forgedIron);
      leg.position.set(Math.cos(ang) * 0.36, 0.56, Math.sin(ang) * 0.36);
      leg.rotation.set(-Math.sin(ang) * 0.18, 0, Math.cos(ang) * 0.18);
      brazier.add(leg);
    }
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.42, 0.46, 12), this.mats.forgedIron);
    bowl.position.y = 1.12;
    const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.07, 6, 14), this.mats.forgedIron);
    bowlRim.rotation.x = Math.PI / 2;
    bowlRim.position.y = 1.35;
    const coals = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 6), this.mats.emberCore);
    coals.scale.set(1, 0.45, 1);
    coals.position.y = 1.32;
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.85, 7), this.mats.amberFlame);
    flame.position.y = 1.68;
    brazier.add(baseRing, bowl, bowlRim, coals, flame);
    brazier.position.set(x, y, z);
    brazier.scale.setScalar(scale);
    return brazier;
  }

  private buildStoneToroLantern(x: number, y: number, z: number): THREE.Group {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.58, 0.25, 6), this.mats.ishigaki);
    base.position.y = 0.125;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.25, 8), this.mats.axialStone);
    shaft.position.y = 0.85;
    const plat = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.32, 0.22, 6), this.mats.ishigaki);
    plat.position.y = 1.56;
    const fireCore = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), this.mats.amberFlame);
    fireCore.position.y = 1.88;
    for (const cx of [-0.22, 0.22]) {
      for (const cz of [-0.22, 0.22]) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.08), this.mats.axialStone);
        mullion.position.set(cx, 1.88, cz);
        g.add(mullion);
      }
    }
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.7, 0.48, 6), this.mats.ishigaki);
    cap.position.y = 2.34;
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), this.mats.goldBronze);
    finial.position.y = 2.62;
    g.add(base, shaft, plat, fireCore, cap, finial);
    g.position.set(x, y, z);
    return g;
  }

  private buildChest(x: number, y: number, z: number, rotY: number, tier: 'common' | 'iron' | 'epic'): THREE.Group {
    const g = new THREE.Group();
    const bodyMat =
      tier === 'epic' ? this.mats.crimsonLacquer : tier === 'iron' ? this.mats.cedar : this.mats.burlap;
    const trimMat =
      tier === 'epic' ? this.mats.goldBronze : this.mats.forgedIron;

    const body = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.62, 0.78), bodyMat);
    body.position.y = 0.31;
    const lid = new THREE.Mesh(
      new THREE.CylinderGeometry(0.39, 0.39, 1.16, 10, 1, false, 0, Math.PI),
      bodyMat
    );
    lid.rotation.z = Math.PI / 2;
    lid.position.y = 0.62;
    g.add(body, lid);

    for (const sx of [-0.42, 0, 0.42]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.66, 0.82), trimMat);
      strap.position.set(sx, 0.34, 0);
      g.add(strap);
    }
    const lock = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.1), trimMat);
    lock.position.set(0, 0.56, 0.42);
    g.add(lock);
    if (tier === 'epic') {
      const seal = new THREE.Mesh(new THREE.OctahedronGeometry(0.12, 0), this.mats.chiCrystal);
      seal.position.set(0, 0.56, 0.48);
      g.add(seal);
    }
    g.position.set(x, y, z);
    g.rotation.y = rotY;
    return g;
  }

  // ---------------------------------------------------------------------------
  // 3. COURTYARD ARCHITECTURE (PAGODA, TAVERN, SKYBRIDGE, HOUSES, FORGE, GATE, TORII)
  // ---------------------------------------------------------------------------
  private buildCourtyardArchitecture() {
    // 1. 4-TIER MASTER DRAGON PAGODA (0, 0, -48)
    const pagoda = new THREE.Group();
    const plinthLower = new THREE.Mesh(new THREE.BoxGeometry(22.4, 1.0, 22.4), this.mats.ishigaki);
    plinthLower.position.y = 0.5;
    plinthLower.receiveShadow = true;
    const plinthUpper = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.9, 19.6), this.mats.axialStone);
    plinthUpper.position.y = 1.45;
    plinthUpper.receiveShadow = true;
    pagoda.add(plinthLower, plinthUpper);

    for (let st = 0; st < 5; st++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.36, 1.1), this.mats.axialStone);
      step.position.set(0, 0.18 + (4 - st) * 0.36, 9.9 + st * 0.85);
      pagoda.add(step);
    }
    for (const sx of [-3.65, 3.65]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.72, 4.4), this.mats.ishigaki);
      rail.position.set(sx, 1.15, 11.4);
      rail.rotation.x = 0.35;
      pagoda.add(rail);
    }

    const tierWidths = [15.0, 12.2, 9.4, 6.8];
    let curY = 1.9;
    for (let t = 0; t < 4; t++) {
      const tw = tierWidths[t];
      const th = 5.4 - t * 0.45;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(tw + 2.4, 0.26, tw + 2.4), this.mats.cedar);
      deck.position.y = curY + 0.13;
      pagoda.add(deck);
      for (const side of [-1, 1]) {
        const railZ = new THREE.Mesh(new THREE.BoxGeometry(tw + 2.3, 0.12, 0.14), this.mats.crimsonLacquer);
        railZ.position.set(0, curY + 0.82, side * (tw * 0.5 + 1.05));
        const railX = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, tw + 2.3), this.mats.crimsonLacquer);
        railX.position.set(side * (tw * 0.5 + 1.05), curY + 0.82, 0);
        pagoda.add(railZ, railX);
        for (let b = -tw * 0.45; b <= tw * 0.45 + 0.1; b += tw * 0.3) {
          const postZ = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.7, 0.14), this.mats.cedar);
          postZ.position.set(b, curY + 0.5, side * (tw * 0.5 + 1.05));
          const postX = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.7, 0.14), this.mats.cedar);
          postX.position.set(side * (tw * 0.5 + 1.05), curY + 0.5, b);
          pagoda.add(postZ, postX);
        }
      }

      const body = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), this.mats.cedar);
      body.position.y = curY + th / 2;
      body.castShadow = true;
      const winX = new THREE.Mesh(new THREE.BoxGeometry(tw + 0.14, th * 0.54, tw * 0.68), this.mats.shoji);
      winX.position.y = curY + th * 0.52;
      const winZ = new THREE.Mesh(new THREE.BoxGeometry(tw * 0.68, th * 0.54, tw + 0.14), this.mats.shoji);
      winZ.position.y = curY + th * 0.52;
      pagoda.add(body, winX, winZ);

      for (const px of [-tw / 2 + 0.25, tw / 2 - 0.25]) {
        for (const pz of [-tw / 2 + 0.25, tw / 2 - 0.25]) {
          const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, th, 8), this.mats.crimsonLacquer);
          col.position.set(px, curY + th / 2, pz);
          const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.42, 0.85), this.mats.goldBronze);
          bracket.position.set(px * 1.04, curY + th - 0.22, pz * 1.04);
          pagoda.add(col, bracket);
        }
      }

      const eave = this.buildEasternRoof(tw + 3.6, tw + 3.6, curY + th - 0.08, {
        hasCornerBells: true,
        hasGoldFinials: t === 3,
        hasFrontGable: t === 0,
        ridgeTrim: this.mats.goldBronze,
      });
      pagoda.add(eave);
      this.addRoofTileRibsAndCaps(0, curY + th - 0.08, -48, tw + 3.0, tw + 3.0);
      curY += th + 1.35;
    }

    // Lacquered Scroll Chest resting on Pagoda plinth terrace
    pagoda.add(this.buildChest(6.5, 1.9, 7.6, -0.3, 'epic'));

    // Ornate 7-ring Sōrin Bronze Spire
    const spireBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.7, 2.2), this.mats.goldBronze);
    spireBase.position.y = curY + 0.65;
    const spirePole = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.3, 5.8, 10), this.mats.goldBronze);
    spirePole.position.y = curY + 3.45;
    pagoda.add(spireBase, spirePole);
    for (let ring = 0; ring < 7; ring++) {
      const rMesh = new THREE.Mesh(new THREE.TorusGeometry(0.48 - ring * 0.035, 0.06, 6, 12), this.mats.goldBronze);
      rMesh.rotation.x = Math.PI / 2;
      rMesh.position.y = curY + 1.6 + ring * 0.48;
      pagoda.add(rMesh);
    }
    const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.38, 0), this.mats.chiCrystal);
    jewel.position.y = curY + 6.5;
    pagoda.add(jewel);

    pagoda.position.set(0, 0, -48);
    this.cityGroup.add(pagoda);
    this.addBuildingBox(0, 0, -48, 17, 25, 17, 25);

    this.cityGroup.add(this.buildKomainuLion(-4.8, 0, -34.2, 0.15, 1.05));
    this.cityGroup.add(this.buildKomainuLion(4.8, 0, -34.2, -0.15, 1.05));
    this.cityGroup.add(this.buildIronBrazier(-7.2, 0, -35.8, 1.05));
    this.cityGroup.add(this.buildIronBrazier(7.2, 0, -35.8, 1.05));

    // 2. MULTI-PART EASTERN HOUSES, TAVERN, MANOR & PIGEON LOFT
    const buildHouse = (
      x: number,
      z: number,
      w: number,
      h: number,
      d: number,
      rotY = 0,
      opts: {
        hasBalcony?: boolean;
        isTavern?: boolean;
        isManor?: boolean;
        hasPigeonLoft?: boolean;
        isOpenVeranda?: boolean;
      } = {}
    ) => {
      const g = new THREE.Group();

      const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, 0.95, d + 0.5), this.mats.ishigaki);
      base.position.y = 0.475;
      base.receiveShadow = true;
      const step1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 1.3), this.mats.axialStone);
      step1.position.set(0, 0.175, d / 2 + 0.65);
      const step2 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.35, 0.8), this.mats.axialStone);
      step2.position.set(0, 0.52, d / 2 + 0.42);
      g.add(base, step1, step2);

      const wallMat = opts.isTavern ? this.mats.cedar : this.mats.plaster;
      const isOpenTavern = Boolean(opts.isTavern && x === -28);
      const isOpenHall = isOpenTavern || Boolean(opts.isOpenVeranda);

      if (isOpenHall) {
        const groundH = h * 0.44;
        const upperH = h * 0.56;
        const upperWalls = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, upperH, d - 0.5), wallMat);
        upperWalls.position.y = 0.95 + groundH + upperH / 2;
        upperWalls.castShadow = true;
        upperWalls.receiveShadow = true;

        const rearGroundWall = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, groundH, 0.35), wallMat);
        rearGroundWall.position.set(0, 0.95 + groundH / 2, -d / 2 + 0.42);
        const leftGroundWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, groundH, d - 0.5), wallMat);
        leftGroundWall.position.set(-w / 2 + 0.48, 0.95 + groundH / 2, 0);
        const rightGroundWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, groundH, d - 0.5), wallMat);
        rightGroundWall.position.set(w / 2 - 0.48, 0.95 + groundH / 2, 0);

        for (const px of [-(w / 2 - 1.0), w / 2 - 1.0]) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(1.5, groundH, 0.35), wallMat);
          pier.position.set(px, 0.95 + groundH / 2, d / 2 - 0.32);
          g.add(pier);
        }
        g.add(upperWalls, rearGroundWall, leftGroundWall, rightGroundWall);
      } else {
        const walls = new THREE.Mesh(new THREE.BoxGeometry(w - 0.5, h, d - 0.5), wallMat);
        walls.position.y = 0.95 + h / 2;
        walls.castShadow = true;
        walls.receiveShadow = true;
        g.add(walls);
      }

      for (const by of [0.95 + h * 0.48, 0.95 + h - 0.25]) {
        const belt = new THREE.Mesh(new THREE.BoxGeometry(w - 0.24, 0.28, d - 0.24), this.mats.cedar);
        belt.position.y = by;
        g.add(belt);
      }

      // Shoji lattice windows + carved Ranma transom strips + hinged Amado shutters
      if (isOpenHall) {
        for (const sx of [-(w / 2 - 0.24), w / 2 - 0.24]) {
          const sideLowerWin = new THREE.Mesh(new THREE.BoxGeometry(0.16, h * 0.34, d * 0.56), this.mats.shoji);
          sideLowerWin.position.set(sx, 0.95 + h * 0.24, 0);
          g.add(sideLowerWin);
        }
      } else {
        const lowerWin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.36, h * 0.34, d * 0.56), this.mats.shoji);
        lowerWin.position.y = 0.95 + h * 0.24;
        g.add(lowerWin);
      }
      const upperWin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.36, h * 0.32, d * 0.6), this.mats.shoji);
      upperWin.position.y = 0.95 + h * 0.72;
      const frontWin = new THREE.Mesh(new THREE.BoxGeometry(w * 0.58, h * 0.32, d - 0.36), this.mats.shoji);
      frontWin.position.y = 0.95 + h * 0.72;
      g.add(upperWin, frontWin);

      // Folded wooden Amado shutters flanking upper front window
      for (const sx of [-w * 0.33, w * 0.33]) {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.62, h * 0.34, 0.14), this.mats.cedar);
        shutter.position.set(sx, 0.95 + h * 0.72, d / 2 - 0.16);
        g.add(shutter);
      }

      for (const px of [-w / 2 + 0.28, 0, w / 2 - 0.28]) {
        for (const pz of [-d / 2 + 0.28, d / 2 - 0.28]) {
          if (px === 0 && pz > 0) continue;
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.36, h, 0.36), this.mats.cedar);
          post.position.set(px, 0.95 + h / 2, pz);
          g.add(post);
        }
      }

      // Rainwater Kusari-doi drainage chains descending from front roof corners into stone basins
      for (const cx of [-w * 0.48, w * 0.48]) {
        const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, h + 0.4, 5), this.mats.copperAlembic);
        chain.position.set(cx, 0.95 + h * 0.5, d / 2 + 0.45);
        const splashBasin = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.25, 8), this.mats.ishigaki);
        splashBasin.position.set(cx, 0.125, d / 2 + 0.45);
        g.add(chain, splashBasin);
      }

      // Front entrance canopy, partially ajar sliding door recess & interior vestibule warmth
      const porchRoof = this.buildEasternRoof(4.8, 2.4, 3.65, { ridgeTrim: this.mats.cedar });
      porchRoof.position.set(0, 3.65, d / 2 + 0.85);
      g.add(porchRoof);
      for (const px of [-2.0, 2.0]) {
        const pPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.8, 7), this.mats.cedar);
        pPost.position.set(px, 2.1, d / 2 + 1.7);
        g.add(pPost);
      }

      if (isOpenHall) {
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(w - 3.6, 0.24, 0.28), this.mats.cedar);
        lintel.position.set(0, 3.9, d / 2 - 0.24);
        g.add(lintel);
        for (const sx of [-w * 0.31, w * 0.31]) {
          const openShoji = new THREE.Mesh(new THREE.BoxGeometry(1.55, 2.8, 0.14), this.mats.shoji);
          openShoji.position.set(sx, 2.35, d / 2 - 0.24);
          g.add(openShoji);
        }
      } else {
        const vestibule = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.4, 0.4), this.mats.shoji);
        vestibule.position.set(0, 2.15, d / 2 - 0.25);
        const ajarLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.3, 0.12), this.mats.cedar);
        ajarLeaf.position.set(-0.78, 2.15, d / 2 - 0.06);
        g.add(vestibule, ajarLeaf);
      }

      // Wall-mounted forged iron torches flanking main facade
      for (const fx of [-w * 0.26, w * 0.26]) {
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.55), this.mats.forgedIron);
        bracket.position.set(fx, 2.6, d / 2 - 0.02);
        const cup = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.28, 6), this.mats.forgedIron);
        cup.rotation.x = Math.PI;
        cup.position.set(fx, 2.7, d / 2 + 0.25);
        const fire = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.35, 6), this.mats.amberFlame);
        fire.position.set(fx, 2.95, d / 2 + 0.25);
        g.add(bracket, cup, fire);
      }

      // Carved timber Ranma transom lattice screen above front porch entrance
      const ranmaGeo = createRanmaLatticeGeo(Math.min(4.2, w * 0.36), 0.55);
      this.localGeosToDispose.push(ranmaGeo);
      const ranma = new THREE.Mesh(ranmaGeo, this.mats.vertexArchitecture);
      ranma.position.set(0, 3.22, d / 2 - 0.14);
      g.add(ranma);

      if (opts.isTavern) {
        for (const nx of [-0.95, 0, 0.95]) {
          const noren = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.15), this.mats.norenIndigo);
          noren.position.set(nx, 2.95, d / 2 + 1.55);
          g.add(noren);
          this.swayingCloths.push({ mesh: noren, baseRotX: 0, phase: nx * 1.4 + x, amp: 0.07 });
        }

        for (const lx of [-w * 0.34, w * 0.34]) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 0.9), this.mats.forgedIron);
          arm.position.set(lx, 3.85, d / 2 + 0.4);
          const lanBody = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.72, 10), this.mats.redLantern);
          lanBody.position.set(lx, 3.35, d / 2 + 0.78);
          const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.1, 10), this.mats.forgedIron);
          capTop.position.set(lx, 3.74, d / 2 + 0.78);
          const capBot = capTop.clone();
          capBot.position.y = 2.96;
          g.add(arm, lanBody, capTop, capBot);
        }

        const signPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 1.3), this.mats.cedar);
        signPost.position.set(-w * 0.38, 4.4, d / 2 + 0.55);
        const signGeo = setUvRect(new THREE.BoxGeometry(1.18, 1.58, 0.14), 0, 0.5, 0.5, 1);
        this.localGeosToDispose.push(signGeo);
        const signBoard = new THREE.Mesh(signGeo, this.mats.kambanSignAtlas);
        signBoard.position.set(-w * 0.38, 3.55, d / 2 + 1.05);
        g.add(signPost, signBoard);
      }

      if (opts.hasBalcony) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(w + 1.6, 0.26, 2.3), this.mats.cedar);
        deck.position.set(0, 0.95 + h * 0.52, d / 2 + 0.95);
        const topRail = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, 0.12, 0.14), this.mats.crimsonLacquer);
        topRail.position.set(0, 0.95 + h * 0.52 + 0.76, d / 2 + 1.98);
        g.add(deck, topRail);
        for (let bx = -w * 0.5; bx <= w * 0.5 + 0.05; bx += w * 0.25) {
          const bal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.12), this.mats.cedar);
          bal.position.set(bx, 0.95 + h * 0.52 + 0.42, d / 2 + 1.98);
          g.add(bal);
        }
      }

      const roof = this.buildEasternRoof(w + 2.8, d + 2.8, 0.95 + h - 0.08, {
        hasGoldFinials: Boolean(opts.isManor || opts.isTavern),
        hasCornerBells: Boolean(opts.isManor),
        hasFrontGable: Boolean(opts.isTavern || opts.isManor),
        ridgeTrim: opts.isManor ? this.mats.goldBronze : this.mats.cedar,
      });
      g.add(roof);
      if (Math.abs(Math.cos(rotY)) > 0.7) {
        this.addRoofTileRibsAndCaps(x, 0.95 + h - 0.08, z, w + 2.2, d + 2.2);
      }

      // Rooftop Scout Pigeon Loft
      if (opts.hasPigeonLoft) {
        const loft = new THREE.Group();
        const loftBox = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.8), this.mats.cedar);
        loftBox.position.y = 0.7;
        const loftMesh = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.85, 1.86), this.mats.netRope);
        loftMesh.position.y = 0.78;
        const loftRoof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 0.85, 4), this.mats.roofTile);
        loftRoof.rotation.y = Math.PI / 4;
        loftRoof.position.y = 1.75;
        for (const px of [-0.6, 0.1, 0.65]) {
          const pigeon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), this.mats.shidePaper);
          pigeon.scale.set(1, 0.85, 1.45);
          pigeon.position.set(px, 1.45, 0.7);
          loft.add(pigeon);
        }
        loft.add(loftBox, loftMesh, loftRoof);
        loft.position.set(w * 0.24, 0.95 + h + 0.4, -d * 0.18);
        g.add(loft);
      }

      if (opts.isManor) {
        for (const side of [-1, 1]) {
          const wallSide = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.8, d + 6), this.mats.plaster);
          wallSide.position.set(side * (w / 2 + 3.2), 1.4, 0);
          const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, d + 6.4), this.mats.roofTile);
          cap.position.set(side * (w / 2 + 3.2), 2.95, 0);
          g.add(wallSide, cap);
        }
        g.add(this.buildChest(-w * 0.36, 0.95, d / 2 - 1.25, 0.35, 'iron'));
      }

      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      this.cityGroup.add(g);

      const bw = Math.abs(Math.cos(rotY)) > 0.7 ? w : d;
      const bd = Math.abs(Math.cos(rotY)) > 0.7 ? d : w;
      if (opts.isOpenVeranda) {
        // Upper story solid collider from y=5.2..roofY so player can walk inside open ground veranda
        this.addBuildingBox(x, 5.2, z, bw, h - 2.9, bd, h + 2.3);
      } else {
        this.addBuildingBox(x, 0, z, bw, h + 2.3, bd, h + 2.3);
      }
    };

    buildHouse(-28, -22, 13, 8.5, 10, 0, { hasBalcony: true, isTavern: true, isOpenVeranda: true });
    buildHouse(28, -24, 11, 7.2, 10, 0, { hasPigeonLoft: true });
    buildHouse(-32, 4, 10, 6.8, 12, Math.PI / 2);
    buildHouse(34, -2, 14, 10.5, 12, 0, { hasBalcony: true, isManor: true, isOpenVeranda: true });
    buildHouse(-34, 62, 12, 7.5, 10, 0, { isTavern: true });
    buildHouse(30, 66, 11, 8.0, 10, 0, { hasBalcony: true });

    // OVERHEAD COVERED WOODEN SKYBRIDGE spanning between Drunken Crane Tavern & Artisan House 2
    const skyBridge = new THREE.Group();
    const sbDeck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.32, 16.0), this.mats.cedar);
    sbDeck.position.y = 5.2;
    const sbGallery = new THREE.Mesh(new THREE.BoxGeometry(3.1, 2.2, 15.6), this.mats.shoji);
    sbGallery.position.y = 6.4;
    for (let pz = -7; pz <= 7; pz += 3.5) {
      for (const px of [-1.55, 1.55]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.4, 0.22), this.mats.cedar);
        post.position.set(px, 6.4, pz);
        skyBridge.add(post);
      }
      if (Math.abs(pz) < 5) {
        const underLan = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.52, 8), this.mats.redLantern);
        underLan.position.set(0, 4.7, pz);
        skyBridge.add(underLan);
      }
    }
    const sbRoof = this.buildEasternRoof(4.2, 16.4, 7.55, { ridgeTrim: this.mats.cedar });
    skyBridge.add(sbDeck, sbGallery, sbRoof);
    skyBridge.position.set(-29, 0, -9);
    this.cityGroup.add(skyBridge);
    this.addBuildingBox(-29, 5.1, -9, 3.6, 3.6, 16.0, 8.8, true);

    // 3. SHINOBI FORGE SHED (-18, 0, -4)
    const forge = new THREE.Group();
    const forgeFloor = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.24, 6.4), this.mats.axialStone);
    forgeFloor.position.y = 0.12;
    forge.add(forgeFloor);
    for (const fx of [-3.1, 3.1]) {
      for (const fz of [-2.5, 2.5]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.3, 8), this.mats.cedar);
        post.position.set(fx, 2.15, fz);
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.5), this.mats.ishigaki);
        shoe.position.set(fx, 0.28, fz);
        forge.add(post, shoe);
      }
    }
    const forgeRoof = this.buildEasternRoof(8.2, 7.0, 4.1, { ridgeTrim: this.mats.cedar });
    const hearth = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.85, 1.6), this.mats.ishigaki);
    hearth.position.set(-1.7, 1.05, 0);
    const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.65, 2.8, 6), this.mats.forgedIron);
    chimney.position.set(-1.7, 3.25, 0);
    const embers = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), this.mats.emberCore);
    embers.scale.set(1, 0.55, 1);
    embers.position.set(-1.65, 1.08, 0.62);
    const bellows = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.8), this.mats.cedar);
    bellows.position.set(-1.7, 0.95, -1.15);
    bellows.rotation.x = -0.18;
    const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.72, 10), this.mats.sakuraTrunk);
    stump.position.set(0.6, 0.48, 0.3);
    const anvilBase = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.26, 0.42), this.mats.forgedIron);
    anvilBase.position.set(0.6, 0.96, 0.3);
    const anvilTop = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.22, 0.38), this.mats.forgedIron);
    anvilTop.position.set(0.6, 1.18, 0.3);
    const quenchVat = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.52, 0.75, 12), this.mats.cedar);
    quenchVat.position.set(1.85, 0.5, -0.7);
    const quenchWater = new THREE.Mesh(new THREE.CircleGeometry(0.48, 12), this.mats.water);
    quenchWater.rotation.x = -Math.PI / 2;
    quenchWater.position.set(1.85, 0.89, -0.7);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.08), this.mats.chiCrystal);
    blade.position.set(0.6, 1.32, 0.3);
    blade.rotation.y = 0.4;
    const forgeSignGeo = setUvRect(new THREE.BoxGeometry(1.05, 1.35, 0.12), 0.5, 0.5, 1, 1);
    this.localGeosToDispose.push(forgeSignGeo);
    const forgeSign = new THREE.Mesh(forgeSignGeo, this.mats.kambanSignAtlas);
    forgeSign.position.set(3.2, 3.25, 2.75);
    forge.add(
      forgeRoof,
      forgeSign,
      hearth,
      chimney,
      embers,
      bellows,
      stump,
      anvilBase,
      anvilTop,
      quenchVat,
      quenchWater,
      blade,
      this.buildChest(2.2, 0.24, 1.8, -0.4, 'common')
    );
    forge.position.set(-18, 0, -4);
    this.cityGroup.add(forge);
    // Upper canopy box at y = 3.8..5.4 so player walks freely inside Shinobi Forge around hearth & anvil
    this.addBuildingBox(-18, 3.8, -4, 7.6, 1.6, 6.4, 5.4);

    // 4. FORTRESS WALLS, GATE ARCH, HANGING PRISON CAGE & WATCHTOWER
    for (const wx of [-48, -24, 24, 48]) {
      const wallGroup = new THREE.Group();
      const wall = new THREE.Mesh(new THREE.BoxGeometry(20, 7.4, 4.2), this.mats.ishigaki);
      wall.position.y = 3.7;
      wall.castShadow = true;
      wallGroup.add(wall);
      for (let mx = -8.2; mx <= 8.2; mx += 3.25) {
        const merlon = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.25, 0.75), this.mats.ishigaki);
        merlon.position.set(mx, 8.02, 1.72);
        wallGroup.add(merlon);
      }
      const catwalk = new THREE.Mesh(new THREE.BoxGeometry(19.6, 0.25, 2.4), this.mats.cedar);
      catwalk.position.set(0, 7.52, -0.6);
      wallGroup.add(catwalk);
      const banner = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 3.6), this.mats.clanBanner);
      banner.position.set(wx > 0 ? -4.5 : 4.5, 5.2, 2.18);
      wallGroup.add(banner);
      this.swayingCloths.push({ mesh: banner, baseRotX: 0, phase: wx * 0.1, amp: 0.05 });

      wallGroup.position.set(wx, 0, -76);
      this.cityGroup.add(wallGroup);
      this.addBuildingBox(wx, 0, -76, 20, 7.5, 4.2, 7.5);
    }

    const gateGroup = new THREE.Group();
    for (const gx of [-5.4, 5.4]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(3.4, 9.2, 4.8), this.mats.ishigaki);
      pillar.position.set(gx, 4.6, 0);
      pillar.castShadow = true;
      gateGroup.add(pillar);
      const leaf = new THREE.Mesh(this.fortressGateLeafGeo, this.mats.vertexArchitecture);
      leaf.position.set(gx > 0 ? 3.55 : -3.55, 3.5, -1.1);
      gateGroup.add(leaf);
    }
    const gBeam = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.1, 5.1), this.mats.cedar);
    gBeam.position.set(0, 9.2, 0);
    const gGallery = new THREE.Mesh(new THREE.BoxGeometry(11.8, 2.2, 4.2), this.mats.shoji);
    gGallery.position.set(0, 10.6, 0);
    const gateRanmaGeo = createRanmaLatticeGeo(7.6, 0.85);
    this.localGeosToDispose.push(gateRanmaGeo);
    const gateRanma = new THREE.Mesh(gateRanmaGeo, this.mats.vertexArchitecture);
    gateRanma.position.set(0, 8.75, 2.62);
    const gRoof = this.buildEasternRoof(17.2, 7.0, 11.4, {
      hasGoldFinials: true,
      hasFrontGable: true,
      ridgeTrim: this.mats.goldBronze,
    });
    gateGroup.add(gBeam, gGallery, gateRanma, gRoof);
    gateGroup.position.set(0, 0, -76);
    this.cityGroup.add(gateGroup);
    this.addBuildingBox(0, 0, -76, 15, 11.8, 5.2, 11.8, true);

    // Hanging Iron Prison Cage beside Fortress Gate (-10.2, 0, -71)
    const cageGroup = new THREE.Group();
    const jibPost = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.8, 8), this.mats.cedar);
    jibPost.position.y = 2.9;
    const jibArm = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.2, 0.2), this.mats.cedar);
    jibArm.position.set(0.9, 5.65, 0);
    const cageChain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.4, 6), this.mats.forgedIron);
    cageChain.position.set(1.75, 4.9, 0);
    const cageFloor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.12, 1.3), this.mats.forgedIron);
    cageFloor.position.set(1.75, 2.7, 0);
    const cageRoof = cageFloor.clone();
    cageRoof.position.y = 4.2;
    const cageStraw = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, 0.16, 8), this.mats.hay);
    cageStraw.position.set(1.75, 2.82, 0);
    cageGroup.add(jibPost, jibArm, cageChain, cageFloor, cageRoof, cageStraw);
    for (const bx of [-0.55, 0, 0.55]) {
      for (const bz of [-0.55, 0.55]) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 5), this.mats.forgedIron);
        bar.position.set(1.75 + bx, 3.45, bz);
        cageGroup.add(bar);
      }
    }
    cageGroup.position.set(-10.2, 0, -71);
    this.cityGroup.add(cageGroup);

    // Watchtower Gate at (56, 0, -68)
    const watch = new THREE.Group();
    const wBase = new THREE.Mesh(new THREE.BoxGeometry(9.2, 13.0, 9.2), this.mats.ishigaki);
    wBase.position.y = 6.5;
    const wBelt = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.35, 10.2), this.mats.cedar);
    wBelt.position.y = 13.1;
    const wTop = new THREE.Mesh(new THREE.BoxGeometry(7.6, 4.6, 7.6), this.mats.cedar);
    wTop.position.y = 15.3;
    const wWin = new THREE.Mesh(new THREE.BoxGeometry(7.8, 2.3, 5.2), this.mats.shoji);
    wWin.position.y = 15.3;
    const wBell = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 1.0, 10), this.mats.goldBronze);
    wBell.position.set(0, 15.4, 4.25);
    const wRoof = this.buildEasternRoof(11.0, 11.0, 17.6, {
      hasGoldFinials: true,
      hasCornerBells: true,
      ridgeTrim: this.mats.goldBronze,
    });
    watch.add(wBase, wBelt, wTop, wWin, wBell, wRoof, this.buildChest(-3.4, 0, 5.3, 0.1, 'common'));
    watch.position.set(56, 0, -68);
    this.cityGroup.add(watch);
    this.addBuildingBox(56, 0, -68, 9, 19.2, 9, 19.2);

    // 5. RITUAL TORII GATE, ROOFED SECRET EMERALD WELL & CHI ALTAR
    const torii = new THREE.Group();
    for (const tx of [-3.2, 3.2]) {
      const shoe = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.85, 10), this.mats.forgedIron);
      shoe.position.set(tx, 0.42, 0);
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 7.2, 12), this.mats.crimsonLacquer);
      pillar.position.set(tx, 3.8, 0);
      torii.add(shoe, pillar);
    }
    const tKasagi = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.68, 0.92), this.mats.crimsonLacquer);
    tKasagi.position.y = 7.35;
    const tRoofCap = new THREE.Mesh(new THREE.BoxGeometry(10.2, 0.25, 1.08), this.mats.forgedIron);
    tRoofCap.position.y = 7.75;
    const tNuki = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.42, 0.52), this.mats.crimsonLacquer);
    tNuki.position.y = 5.75;
    const tPlaque = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.35, 0.3), this.mats.goldBronze);
    tPlaque.position.y = 6.55;
    const shimenawa = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 5.9, 8), this.mats.shimenawaRope);
    shimenawa.rotation.z = Math.PI / 2;
    shimenawa.position.y = 5.35;
    torii.add(tKasagi, tRoofCap, tNuki, tPlaque, shimenawa);
    for (const sx of [-1.8, 0, 1.8]) {
      const shide = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.62), this.mats.shidePaper);
      shide.position.set(sx, 4.92, 0.14);
      shide.rotation.z = sx === 0 ? 0.08 : -0.1;
      torii.add(shide);
      this.swayingCloths.push({ mesh: shide, baseRotX: 0, phase: sx * 1.1, amp: 0.14 });
    }
    torii.position.set(-44, 0, -48);
    torii.rotation.y = Math.PI / 2;
    this.cityGroup.add(torii);

    const well = new THREE.Group();
    const wellBase = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.95, 0.22, 16), this.mats.axialStone);
    wellBase.position.y = 0.11;
    const wellRim = new THREE.Mesh(new THREE.CylinderGeometry(1.52, 1.68, 1.25, 14, 1, true), this.mats.ishigaki);
    wellRim.position.y = 0.72;
    const wellCoping = new THREE.Mesh(new THREE.TorusGeometry(1.52, 0.18, 8, 16), this.mats.axialStone);
    wellCoping.rotation.x = Math.PI / 2;
    wellCoping.position.y = 1.35;
    const wellGlow = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, 0.2, 14), this.mats.chiWaterGlow);
    wellGlow.position.y = 0.45;
    for (const wx of [-1.35, 1.35]) {
      const wPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.3, 7), this.mats.cedar);
      wPost.position.set(wx, 2.1, 0);
      well.add(wPost);
    }
    const windlass = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.7, 8), this.mats.cedar);
    windlass.rotation.z = Math.PI / 2;
    windlass.position.y = 2.45;
    const bucket = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 8), this.mats.cedar);
    bucket.position.set(0.45, 1.55, 0.95);
    const wellRoof = this.buildEasternRoof(3.6, 2.8, 3.1, { ridgeTrim: this.mats.cedar });
    well.add(wellBase, wellRim, wellCoping, wellGlow, windlass, bucket, wellRoof);
    well.position.set(-54, 0, -48);
    this.cityGroup.add(well);
    this.obstacles.push(
      new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(-54, 0.7, -48), new THREE.Vector3(3.2, 1.4, 3.2))
    );

    const shrine = new THREE.Group();
    const sStep = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 3.4), this.mats.axialStone);
    sStep.position.y = 0.175;
    const sPed = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.1, 2.1), this.mats.ishigaki);
    sPed.position.y = 0.9;
    const sRope = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.1, 6, 12), this.mats.shimenawaRope);
    sRope.rotation.x = Math.PI / 2;
    sRope.position.y = 1.15;
    const sGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), this.mats.chiCrystal);
    sGem.position.y = 2.35;
    this.chiCrystalMesh = sGem;
    // Ofuda paper talismans hanging off shrine stone base
    for (const ox of [-0.6, 0, 0.6]) {
      const ofuda = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.52), this.mats.parchment);
      ofuda.position.set(ox, 1.05, 1.08);
      shrine.add(ofuda);
      this.swayingCloths.push({ mesh: ofuda, baseRotX: 0, phase: ox * 2.1, amp: 0.1 });
    }
    // Volumetric Chi beam shaft rising from the altar crystal
    const chiCone = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 0.85, 11.5, 16, 1, true), this.mats.chiLightCone);
    chiCone.position.y = 6.2;
    shrine.add(sStep, sPed, sRope, sGem, chiCone, this.buildChest(-1.85, 0, 1.1, 0.45, 'epic'));
    shrine.position.set(-49, 0, -56);
    this.cityGroup.add(shrine);

    // 6. STRATEGIST WAR TABLE PAVILION (20, 0, -39)
    const pav = new THREE.Group();
    for (const px of [-2.4, 2.4]) {
      for (const pz of [-1.8, 1.8]) {
        const pPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 3.6, 8), this.mats.crimsonLacquer);
        pPost.position.set(px, 1.8, pz);
        pav.add(pPost);
      }
    }
    const pavFloor = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.22, 4.6), this.mats.axialStone);
    pavFloor.position.y = 0.11;
    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.92, 1.8), this.mats.cedar);
    tableBase.position.y = 0.56;
    const mapTop = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 1.55), this.mats.mapParchment);
    mapTop.rotation.x = -Math.PI / 2;
    mapTop.position.y = 1.04;
    const mapPiece1 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 4), this.mats.chiCrystal);
    mapPiece1.position.set(-0.3, 1.16, -0.2);
    const mapPiece2 = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.24, 4), this.mats.crimsonLacquer);
    mapPiece2.position.set(0.45, 1.16, 0.25);
    const pavRoof = this.buildEasternRoof(6.2, 5.0, 3.55, { ridgeTrim: this.mats.goldBronze });
    pav.add(pavFloor, tableBase, mapTop, mapPiece1, mapPiece2, pavRoof);
    pav.position.set(20, 0, -39);
    this.cityGroup.add(pav);

    // 7. LASHED BAMBOO SCAFFOLDING & OVERHEAD CLOTHESLINE
    const scaffSpots = [
      { x: -16, z: -26, w: 6.5, h: 6.2, d: 2.4 },
      { x: 16, z: -26, w: 6.5, h: 6.2, d: 2.4 },
      { x: -18, z: 8, w: 8.0, h: 4.5, d: 2.2 },
    ];
    for (const sc of scaffSpots) {
      const sg = new THREE.Group();
      for (const bx of [-sc.w / 2 + 0.3, 0, sc.w / 2 - 0.3]) {
        for (const bz of [-sc.d / 2 + 0.25, sc.d / 2 - 0.25]) {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, sc.h + 0.8, 8), this.mats.bamboo);
          pole.position.set(bx, (sc.h + 0.8) / 2, bz);
          const knot = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 4, 8), this.mats.shimenawaRope);
          knot.rotation.x = Math.PI / 2;
          knot.position.set(bx, sc.h - 0.1, bz);
          sg.add(pole, knot);
        }
      }
      const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, Math.hypot(sc.w, sc.h) * 0.9, 6), this.mats.bamboo);
      brace.position.set(0, sc.h * 0.48, sc.d * 0.38);
      brace.rotation.z = Math.atan2(sc.w, sc.h);
      sg.add(brace);

      for (let pz = -sc.d * 0.36; pz <= sc.d * 0.36 + 0.05; pz += 0.55) {
        const plank = new THREE.Mesh(new THREE.BoxGeometry(sc.w, 0.16, 0.42), this.mats.cedar);
        plank.position.set(0, sc.h, pz);
        sg.add(plank);
      }
      sg.position.set(sc.x, 0, sc.z);
      this.cityGroup.add(sg);
      this.addBuildingBox(sc.x, sc.h - 0.5, sc.z, sc.w, 0.6, sc.d, sc.h, true);
    }

    const lineSpan = new THREE.Group();
    const ropeLine = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 14, 6), this.mats.shimenawaRope);
    ropeLine.rotation.z = Math.PI / 2;
    ropeLine.position.y = 6.4;
    lineSpan.add(ropeLine);
    for (let cx = -4.8; cx <= 4.8; cx += 2.4) {
      const cloth = new THREE.Mesh(
        new THREE.PlaneGeometry(1.15, 1.55),
        Math.round(cx) % 2 === 0 ? this.mats.norenIndigo : this.mats.shidePaper
      );
      cloth.position.set(cx, 5.55, 0);
      lineSpan.add(cloth);
      this.swayingCloths.push({ mesh: cloth, baseRotX: 0, phase: cx * 0.7, amp: 0.08 });
    }
    lineSpan.position.set(-22, 0, -13);
    lineSpan.rotation.y = 0.35;
    this.cityGroup.add(lineSpan);

    // 6 Carved Stone Tōrō Lanterns placed at key Zen Garden, Torii & Courtyard intersections
    for (const [tx, tz] of [
      [10.2, -23],
      [21.8, -23],
      [-39, -44],
      [-39, -52],
      [-7.2, 16.5],
      [7.2, 16.5],
    ]) {
      this.cityGroup.add(this.buildStoneToroLantern(tx, 0, tz));
    }
  }

  // ---------------------------------------------------------------------------
  // 4. TRUE ARCHED STONE BRIDGE, TIMBER PIER, CRANE, NETS, JUNKS & SAMPANS
  // ---------------------------------------------------------------------------
  private buildCanalBridgePiersAndBoats() {
    const bridge = new THREE.Group();
    const segCount = 13;
    const totalLen = 28.0;
    const segLen = totalLen / segCount;

    for (let i = 0; i < segCount; i++) {
      const t = (i / (segCount - 1)) * 2 - 1;
      const z = t * (totalLen * 0.48);
      const archLift = (1 - t * t) * 1.15;
      const deckY = 1.25 + archLift;
      const slopeTilt = -t * 0.14;

      const slab = new THREE.Mesh(
        applyWorldBoxUvs(new THREE.BoxGeometry(8.5, 0.55, segLen + 0.18), 8.5, 0.55, segLen + 0.18, 3.2),
        this.mats.axialStone
      );
      slab.position.set(0, deckY, z);
      slab.rotation.x = slopeTilt;
      slab.receiveShadow = true;
      bridge.add(slab);

      for (const rx of [-3.95, 3.95]) {
        const curb = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, segLen + 0.12), this.mats.ishigaki);
        curb.position.set(rx, deckY + 0.58, z);
        curb.rotation.x = slopeTilt;
        bridge.add(curb);

        if (i % 3 === 0) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.35, 0.66), this.mats.axialStone);
          post.position.set(rx, deckY + 0.85, z);
          bridge.add(post);
          if (i === 0 || i === 6 || i === 12) {
            const lanternCap = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.46), this.mats.amberFlame);
            lanternCap.position.set(rx, deckY + 1.66, z);
            const roofTop = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.36, 4), this.mats.ishigaki);
            roofTop.rotation.y = Math.PI / 4;
            roofTop.position.set(rx, deckY + 2.04, z);
            bridge.add(lanternCap, roofTop);
          }
        }
      }
    }

    for (const px of [-3.4, 3.4]) {
      const archRib = new THREE.Mesh(
        new THREE.TorusGeometry(9.8, 0.52, 6, 18, Math.PI),
        this.mats.ishigaki
      );
      archRib.rotation.y = Math.PI / 2;
      archRib.scale.set(1.25, 0.25, 1);
      archRib.position.set(px, 0.05, 0);
      bridge.add(archRib);
    }
    for (const pz of [-9.5, 9.5]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(8.2, 2.2, 2.2), this.mats.ishigaki);
      pier.position.set(0, -0.6, pz);
      bridge.add(pier);
    }

    // Stepped Stone Approach Ramps & Sloped Balustrades at North (-17.6..-13.44) & South (+13.44..+17.6)
    const stepCount = 6;
    for (const dir of [-1, 1]) {
      for (let s = 0; s < stepCount; s++) {
        const u = (s + 1) / stepCount;
        const stepTop = u * 1.525;
        const zLocal = dir * (17.6 - (s + 0.5) * (4.16 / stepCount));
        const step = new THREE.Mesh(
          applyWorldBoxUvs(new THREE.BoxGeometry(8.4, stepTop + 0.25, 0.86), 8.4, stepTop + 0.25, 0.86, 3.2),
          this.mats.axialStone
        );
        step.position.set(0, (stepTop - 0.25) * 0.5, zLocal);
        step.receiveShadow = true;
        bridge.add(step);
      }
      for (const rx of [-3.95, 3.95]) {
        const rampRail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.9, 4.5), this.mats.ishigaki);
        rampRail.position.set(rx, 1.05, dir * 15.5);
        rampRail.rotation.x = dir * 0.34;
        bridge.add(rampRail);
        const endPost = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.3, 0.76), this.mats.axialStone);
        endPost.position.set(rx, 0.65, dir * 17.75);
        const endLan = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.42), this.mats.amberFlame);
        endLan.position.set(rx, 1.5, dir * 17.75);
        const endCap = new THREE.Mesh(new THREE.ConeGeometry(0.52, 0.32, 4), this.mats.ishigaki);
        endCap.rotation.y = Math.PI / 4;
        endCap.position.set(rx, 1.86, dir * 17.75);
        bridge.add(endPost, endLan, endCap);
      }
    }

    bridge.add(this.buildKomainuLion(-4.8, 0.05, -18.4, Math.PI, 0.85));
    bridge.add(this.buildKomainuLion(4.8, 0.05, -18.4, Math.PI, 0.85));
    bridge.add(this.buildKomainuLion(-4.8, 0.05, 18.4, 0, 0.85));
    bridge.add(this.buildKomainuLion(4.8, 0.05, 18.4, 0, 0.85));

    bridge.position.set(0, 0, 31);
    this.cityGroup.add(bridge);

    // 2. MOSSY TIMBER HARBOR PIER, WOODEN CRANE, FISHING NET RACK & IRON CHEST
    const pier = new THREE.Group();
    const deckPlanks = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.35, 11.5), this.mats.cedar);
    deckPlanks.position.set(0, 0.35, -4.5);
    deckPlanks.receiveShadow = true;
    pier.add(deckPlanks);
    for (const px of [-4.6, 0, 4.6]) {
      for (const pz of [-1.5, -5.5, -9.5]) {
        const piling = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 3.2, 8), this.mats.sakuraTrunk);
        piling.position.set(px, -0.35, pz);
        const bollardTop = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.28, 8), this.mats.shimenawaRope);
        bollardTop.position.set(px, 0.95, pz);
        pier.add(piling, bollardTop);
      }
    }
    const craneBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.4, 4.8, 8), this.mats.cedar);
    craneBase.position.set(3.2, 2.6, -7.2);
    const craneBoom = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 6.2), this.mats.cedar);
    craneBoom.position.set(3.2, 4.85, -8.5);
    craneBoom.rotation.x = 0.28;
    const craneRope = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.8, 5), this.mats.shimenawaRope);
    craneRope.position.set(3.2, 4.1, -11.0);
    const hangingCrate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.1), this.mats.cedar);
    hangingCrate.position.set(3.2, 2.4, -11.0);
    pier.add(craneBase, craneBoom, craneRope, hangingCrate);

    // Coiled mooring rope + Iron-bound treasure chest + Fishing Net Drying Rack
    const ropeCoil = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 6, 12), this.mats.shimenawaRope);
    ropeCoil.rotation.x = Math.PI / 2;
    ropeCoil.position.set(-3.2, 0.65, -8.8);
    pier.add(ropeCoil, this.buildChest(-2.2, 0.52, -3.5, 0.25, 'iron'));

    // Fishing Net Rack with Wicker Fish Baskets
    const netRack = new THREE.Group();
    for (const nx of [-1.4, 1.4]) {
      const poleL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.3, 6), this.mats.bamboo);
      poleL.position.set(nx, 1.1, -0.3);
      poleL.rotation.x = 0.25;
      const poleR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.3, 6), this.mats.bamboo);
      poleR.position.set(nx, 1.1, 0.3);
      poleR.rotation.x = -0.25;
      netRack.add(poleL, poleR);
    }
    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6), this.mats.bamboo);
    crossBar.rotation.z = Math.PI / 2;
    crossBar.position.y = 2.08;
    const netPanel = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 1.9), this.mats.netRope);
    netPanel.position.set(0, 1.15, 0.12);
    netPanel.rotation.x = -0.15;
    const basket1 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.24, 0.5, 10), this.mats.burlap);
    basket1.position.set(-0.9, 0.25, 0.7);
    const basket2 = basket1.clone();
    basket2.position.set(0.7, 0.25, 0.6);
    netRack.add(crossBar, netPanel, basket1, basket2);
    netRack.position.set(-7.5, 0, 1.2);
    netRack.rotation.y = 0.35;
    pier.add(netRack);

    const pierSignPost = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.75, 6), this.mats.cedar);
    pierSignPost.position.set(4.5, 1.38, 0.6);
    const pierSignGeo = setUvRect(new THREE.BoxGeometry(0.95, 1.25, 0.12), 0.5, 0, 1, 0.5);
    this.localGeosToDispose.push(pierSignGeo);
    const pierSign = new THREE.Mesh(pierSignGeo, this.mats.kambanSignAtlas);
    pierSign.position.set(4.5, 2.15, 0.72);
    pier.add(pierSignPost, pierSign);

    pier.position.set(-18, 0, 43);
    this.cityGroup.add(pier);

    // 3. THREE-MASTED MERCHANT JUNK SHIPS (Detailed Hulls, Dragon Prow, Rudder, Anchor, Rigging)
    const buildJunk = (x: number, z: number, rotY: number) => {
      const g = new THREE.Group();
      const hull = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.0, 4.4), this.mats.cedar);
      hull.position.y = 0.55;
      const prow = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.9, 3.3), this.mats.cedar);
      prow.position.set(6.5, 0.98, 0);
      prow.rotation.z = 0.3;
      const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 2.8, 6), this.mats.cedar);
      bowsprit.rotation.z = -Math.PI / 2 + 0.35;
      bowsprit.position.set(8.2, 1.85, 0);
      const dragonProw = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.95, 6), this.mats.goldBronze);
      dragonProw.rotation.z = -Math.PI / 3;
      dragonProw.position.set(8.0, 2.05, 0);
      const rudder = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.8, 0.16), this.mats.cedar);
      rudder.position.set(-6.4, 0.15, 0);
      const anchor = new THREE.Mesh(new THREE.TorusGeometry(0.35, 0.06, 6, 8, Math.PI * 1.4), this.mats.forgedIron);
      anchor.position.set(6.4, 0.85, 2.15);

      const sternCastle = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.1, 3.8), this.mats.cedar);
      sternCastle.position.set(-3.2, 2.45, 0);
      const sternWin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.0, 2.4), this.mats.shoji);
      sternWin.position.set(-5.22, 2.45, 0);
      const cabinRoof = this.buildEasternRoof(4.6, 4.2, 3.4, { ridgeTrim: this.mats.goldBronze });
      cabinRoof.position.x = -3.2;
      g.add(hull, prow, bowsprit, dragonProw, rudder, anchor, sternCastle, sternWin, cabinRoof);

      for (const gz of [-2.05, 2.05]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(12.0, 0.35, 0.16), this.mats.crimsonLacquer);
        rail.position.set(0, 1.72, gz);
        g.add(rail);
      }

      for (const [mx, mh, sw, sh] of [
        [0.4, 8.8, 4.6, 5.4],
        [4.2, 6.5, 3.2, 4.0],
        [-3.2, 5.9, 2.6, 3.2],
      ]) {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, mh, 8), this.mats.cedar);
        mast.position.set(mx, mh * 0.5 + 1.0, 0);
        const sail = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), this.mats.sailCloth);
        sail.position.set(mx, mh * 0.58 + 1.0, 0.2);
        sail.rotation.y = 0.14;
        g.add(mast, sail);
        // Shroud ropes angled down to gunwales
        for (const gz of [-1.95, 1.95]) {
          const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, mh * 0.85, 4), this.mats.shimenawaRope);
          shroud.position.set(mx, mh * 0.45 + 1.0, gz * 0.52);
          shroud.rotation.x = gz > 0 ? -0.25 : 0.25;
          g.add(shroud);
        }
        for (let b = -sh * 0.38; b <= sh * 0.38 + 0.05; b += sh * 0.22) {
          const batten = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, sw + 0.2, 6), this.mats.bamboo);
          batten.rotation.z = Math.PI / 2;
          batten.position.set(mx, mh * 0.58 + 1.0 + b, 0.24);
          g.add(batten);
        }
      }

      const deckBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.95, 10), this.mats.cedar);
      deckBarrel.position.set(2.2, 2.0, 0.8);
      const bowLantern = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), this.mats.redLantern);
      bowLantern.position.set(7.4, 2.35, 0);
      g.add(deckBarrel, bowLantern);

      // Animated water ripple ring around junk hull
      const hullRip = new THREE.Mesh(new THREE.PlaneGeometry(14, 7), this.mats.waterRipple);
      hullRip.rotation.x = -Math.PI / 2;
      hullRip.position.set(x, -0.42, z);
      hullRip.rotation.z = rotY;
      this.cityGroup.add(hullRip);
      this.rippleList.push({ mesh: hullRip, phase: x * 0.3, baseScale: 1 });

      g.position.set(x, -0.35, z);
      g.rotation.y = rotY;
      this.cityGroup.add(g);
      this.boats.push({ group: g, baseY: -0.35, phase: x * 0.2, amp: 0.045 });
    };

    buildJunk(-26, 31, 0.12);
    buildJunk(32, 30, Math.PI - 0.15);

    // 4. ROWING SAMPAN BOATS
    for (const [sx, sz, rotY, ph] of [
      [14, 34, 0.18, 1.7],
      [-11, 27.5, -0.14, 3.1],
    ]) {
      const sampan = new THREE.Group();
      const sHull = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.72, 1.65), this.mats.cedar);
      sHull.position.y = 0.2;
      const sProw = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 1.15), this.mats.cedar);
      sProw.position.set(2.65, 0.4, 0);
      sProw.rotation.z = 0.35;
      const sCanopy = new THREE.Mesh(
        new THREE.CylinderGeometry(0.84, 0.84, 1.9, 10, 1, false, 0, Math.PI),
        this.mats.sailCloth
      );
      sCanopy.rotation.z = Math.PI / 2;
      sCanopy.position.set(-0.3, 0.62, 0);
      const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 3.4, 6), this.mats.cedar);
      oar.rotation.z = Math.PI / 2.2;
      oar.position.set(-0.8, 0.68, 0.72);
      const sLantern = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), this.mats.amberFlame);
      sLantern.position.set(-2.2, 0.95, 0);
      sampan.add(sHull, sProw, sCanopy, oar, sLantern);
      sampan.position.set(sx, -0.35, sz);
      sampan.rotation.y = rotY;
      this.cityGroup.add(sampan);
      this.boats.push({ group: sampan, baseY: -0.35, phase: ph });
    }
  }

  // ---------------------------------------------------------------------------
  // 5. PALANQUIN, HERBALIST STALL, WARHORSE, HAY WAGON, SIGNPOST, BENCHES, LANTERNS
  // ---------------------------------------------------------------------------
  private buildPropsMarketAndCraft() {
    // 1. LACQUERED NOBLE PALANQUIN (KAGO) beside Manor Yasiki (23, 0, -5)
    const kago = new THREE.Group();
    for (const pz of [-0.68, 0.68]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 5.4, 6), this.mats.bamboo);
      pole.rotation.z = Math.PI / 2;
      pole.position.set(0, 1.92, pz);
      kago.add(pole);
    }
    const cabinFloor = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 1.3), this.mats.lacquerBlack);
    cabinFloor.position.y = 0.42;
    const cabinBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.45, 1.28), this.mats.lacquerBlack);
    cabinBack.position.set(-0.78, 1.15, 0);
    for (const sx of [-0.75, 0.75]) {
      for (const sz of [-0.58, 0.58]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.45, 6), this.mats.goldBronze);
        col.position.set(sx, 1.15, sz);
        kago.add(col);
      }
    }
    const curtainL = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.15), this.mats.clanBanner);
    curtainL.position.set(0.35, 1.25, 0.64);
    const curtainR = curtainL.clone();
    curtainR.position.z = -0.64;
    const kagoRoof = this.buildEasternRoof(2.2, 1.7, 1.88, { ridgeTrim: this.mats.goldBronze });
    kago.add(cabinFloor, cabinBack, curtainL, curtainR, kagoRoof);
    kago.position.set(23, 0, -5);
    kago.rotation.y = 0.28;
    this.cityGroup.add(kago);

    // 2. SPOKED HAY WAGON CART (13, 0, -10) with axle, baskets & hay tufts
    const wagon = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.22, 2.0), this.mats.cedar);
    chassis.position.y = 0.65;
    for (const sz of [-0.95, 0.95]) {
      const sideRail = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.62, 0.14), this.mats.cedar);
      sideRail.position.set(0, 1.05, sz);
      wagon.add(sideRail);
    }
    const backGate = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.62, 1.95), this.mats.cedar);
    backGate.position.set(-1.85, 1.05, 0);
    for (const ax of [-1.25, 1.25]) {
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.35, 6), this.mats.forgedIron);
      axle.rotation.x = Math.PI / 2;
      axle.position.set(ax, 0.62, 0);
      wagon.add(axle);
    }
    for (const hz of [-0.55, 0.55]) {
      const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.12), this.mats.cedar);
      shaft.position.set(2.6, 0.68, hz);
      wagon.add(shaft);
    }
    for (const wx of [-1.25, 1.25]) {
      for (const wz of [-1.14, 1.14]) {
        const wGroup = new THREE.Group();
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.07, 6, 16), this.mats.forgedIron);
        const woodRim = new THREE.Mesh(new THREE.TorusGeometry(0.51, 0.06, 6, 16), this.mats.cedar);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.24, 8), this.mats.forgedIron);
        hub.rotation.x = Math.PI / 2;
        wGroup.add(rim, woodRim, hub);
        for (let sp = 0; sp < 6; sp++) {
          const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.98, 5), this.mats.cedar);
          spoke.rotation.z = (sp * Math.PI) / 6;
          wGroup.add(spoke);
        }
        wGroup.position.set(wx, 0.62, wz);
        wagon.add(wGroup);
      }
    }
    const hayBase = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.85, 1.75), this.mats.hay);
    hayBase.position.set(-0.1, 1.32, 0);
    const hayMound = new THREE.Mesh(new THREE.DodecahedronGeometry(0.95, 1), this.mats.hay);
    hayMound.scale.set(1.65, 0.72, 0.85);
    hayMound.position.set(-0.2, 1.72, 0);
    const sack1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45, 1), this.mats.burlap);
    sack1.scale.set(1.2, 0.75, 0.9);
    sack1.position.set(1.35, 1.15, 0.35);
    wagon.add(chassis, backGate, hayBase, hayMound, sack1);
    wagon.position.set(13, 0, -10);
    this.cityGroup.add(wagon);
    this.obstacles.push(
      new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(13, 1.1, -10), new THREE.Vector3(3.8, 2.2, 2.4))
    );

    // 3. ARMORED SAMURAI WARHORSE (17.5, 0, -11) WITH MUSCULAR ANATOMY, BRIDLE, STIRRUPS & BARDING
    const horse = new THREE.Group();
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.48, 1.85, 10), this.mats.horseHide);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 1.32, 0);
    const chestSphere = new THREE.Mesh(new THREE.SphereGeometry(0.46, 10, 8), this.mats.horseHide);
    chestSphere.position.set(0, 1.36, 0.72);
    const haunch = new THREE.Mesh(new THREE.SphereGeometry(0.48, 10, 8), this.mats.horseHide);
    haunch.position.set(0, 1.34, -0.72);
    const barding = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.78, 1.48), this.mats.horseBarding);
    barding.position.set(0, 1.32, 0.05);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.28, 0.76), this.mats.lacquerBlack);
    saddle.position.set(0, 1.78, -0.05);
    // Bronze stirrups on saddle straps
    for (const sx of [-0.46, 0.46]) {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.58, 0.08), this.mats.cedar);
      strap.position.set(sx, 1.38, 0.08);
      const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.025, 4, 8), this.mats.goldBronze);
      stirrup.rotation.y = Math.PI / 2;
      stirrup.position.set(sx, 1.08, 0.08);
      horse.add(strap, stirrup);
    }
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.36, 1.1, 8), this.mats.horseHide);
    neck.position.set(0, 1.82, 0.92);
    neck.rotation.x = 0.52;
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.88, 0.22), this.mats.forgedIron);
    mane.position.set(0, 1.92, 0.72);
    mane.rotation.x = 0.52;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.36, 0.78), this.mats.horseHide);
    head.position.set(0, 2.24, 1.34);
    head.rotation.x = 0.38;
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.34, 8), this.mats.horseHide);
    muzzle.rotation.x = Math.PI / 2 + 0.38;
    muzzle.position.set(0, 2.08, 1.66);
    for (const ex of [-0.11, 0.11]) {
      const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.18, 4), this.mats.horseHide);
      ear.position.set(ex, 2.48, 1.15);
      horse.add(ear);
    }
    const chanfron = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.52), this.mats.goldBronze);
    chanfron.position.set(0, 2.38, 1.38);
    chanfron.rotation.x = 0.38;
    const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 0.98, 6), this.mats.forgedIron);
    tail.position.set(0, 1.15, -1.08);
    tail.rotation.x = 0.38;
    for (const lx of [-0.26, 0.26]) {
      for (const lz of [-0.68, 0.68]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.08, 1.08, 6), this.mats.horseHide);
        leg.position.set(lx, 0.58, lz);
        const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 6), this.mats.forgedIron);
        hoof.position.set(lx, 0.08, lz);
        horse.add(leg, hoof);
      }
    }
    const sPole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 1.9, 5), this.mats.bamboo);
    sPole.position.set(0, 2.55, -0.58);
    const sFlag = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 1.15), this.mats.clanBanner);
    sFlag.position.set(0, 2.85, -0.82);
    horse.add(
      torso,
      chestSphere,
      haunch,
      barding,
      saddle,
      neck,
      mane,
      head,
      muzzle,
      chanfron,
      tail,
      sPole,
      sFlag
    );
    horse.position.set(17.5, 0, -11);
    horse.rotation.y = -0.6;
    this.cityGroup.add(horse);

    // 4. WING CHUN DUMMY, CONTRACT BOARD, CROSSROADS SIGNPOST, BENCHES & WEAPON RACKS
    const dummy = new THREE.Group();
    const dBase = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 1.3), this.mats.cedar);
    dBase.position.y = 0.08;
    const dPost = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.21, 1.95, 10), this.mats.cedar);
    dPost.position.y = 1.05;
    const dBand = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.35, 10), this.mats.shimenawaRope);
    dBand.position.y = 1.2;
    const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.72, 6), this.mats.cedar);
    arm1.rotation.set(0.15, 0, Math.PI / 2 - 0.15);
    arm1.position.set(-0.28, 1.56, 0.28);
    const arm2 = arm1.clone();
    arm2.rotation.z = -(Math.PI / 2 - 0.15);
    arm2.position.set(0.28, 1.48, 0.28);
    const kneePeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.55), this.mats.cedar);
    kneePeg.position.set(0, 0.78, 0.25);
    dummy.add(dBase, dPost, dBand, arm1, arm2, kneePeg);
    dummy.position.set(-14, 0, -24);
    this.cityGroup.add(dummy);

    // Crossroads Wooden Signpost near North Bridge Approach (5.2, 0, 14)
    const sign = new THREE.Group();
    const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 3.1, 8), this.mats.cedar);
    sPost.position.y = 1.55;
    const sCap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.25, 4), this.mats.roofTile);
    sCap.rotation.y = Math.PI / 4;
    sCap.position.y = 3.2;
    const arrow1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.28, 0.08), this.mats.parchment);
    arrow1.position.set(0.5, 2.55, 0);
    arrow1.rotation.y = 0.25;
    const arrow2 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.26, 0.08), this.mats.cedar);
    arrow2.position.set(-0.4, 2.15, 0);
    arrow2.rotation.y = -0.4;
    sign.add(sPost, sCap, arrow1, arrow2);
    sign.position.set(5.2, 0, 14);
    this.cityGroup.add(sign);

    // Carved Wooden Courtyard Benches along Axial Avenue
    for (const [bx, bz, rot] of [
      [-6.2, -23, Math.PI / 2],
      [6.2, -23, -Math.PI / 2],
    ]) {
      const bench = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 0.65), this.mats.cedar);
      seat.position.y = 0.52;
      for (const lx of [-0.85, 0.85]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.52, 0.58), this.mats.cedar);
        leg.position.set(lx, 0.26, 0);
        bench.add(leg);
      }
      bench.position.set(bx, 0, bz);
      bench.rotation.y = rot;
      this.cityGroup.add(bench);
    }

    const board = new THREE.Group();
    for (const bx of [-1.25, 1.25]) {
      const bPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.55, 0.18), this.mats.cedar);
      bPost.position.set(bx, 1.27, 0);
      board.add(bPost);
    }
    const bPanel = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.45, 0.14), this.mats.cedar);
    bPanel.position.y = 1.65;
    const bRoof = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.18, 0.95), this.mats.roofTile);
    bRoof.position.y = 2.58;
    const edictGeo = setUvRect(new THREE.PlaneGeometry(2.2, 1.25), 0.5, 0, 1, 0.5);
    this.localGeosToDispose.push(edictGeo);
    const edictSheet = new THREE.Mesh(edictGeo, this.mats.fusumaMuralAtlas);
    edictSheet.position.set(0, 1.65, 0.08);
    board.add(bPanel, bRoof, edictSheet);
    board.position.set(-18, 0, -16);
    board.rotation.y = 0.4;
    this.cityGroup.add(board);

    for (const [wx, wz, rot] of [
      [-13.5, -6, 0.35],
      [-21, -22, 0],
    ]) {
      const rack = new THREE.Group();
      for (const rx of [-0.95, 0.95]) {
        const upright = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.75, 0.42), this.mats.cedar);
        upright.position.set(rx, 0.88, 0);
        rack.add(upright);
      }
      const barTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.1, 0.12), this.mats.cedar);
      barTop.position.set(0, 1.45, 0);
      const barBot = barTop.clone();
      barBot.position.y = 0.45;
      rack.add(barTop, barBot);
      for (const sx of [-0.55, 0, 0.55]) {
        const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.2, 6), this.mats.cedar);
        spear.position.set(sx, 1.15, 0.08);
        spear.rotation.x = -0.14;
        const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.28, 4), this.mats.forgedIron);
        tip.position.set(sx, 2.28, -0.08);
        rack.add(spear, tip);
      }
      rack.position.set(wx, 0, wz);
      rack.rotation.y = rot;
      this.cityGroup.add(rack);
    }

    // 5. MARKET SPICE STALLS & DEDICATED HERBALIST / ALCHEMY STALL (Copper Alembic + Potion Flasks)
    const spiceColors = [0xd97706, 0xb91c1c, 0x15803d, 0xfacc15];
    const stallSpecs: [number, number, number, boolean][] = [
      [-12, 54, 0.22, false],
      [12, 56, -0.25, false],
      [11, -19, -0.35, true], // Herbalist & Alchemy Stall
    ];
    stallSpecs.forEach(([sx, sz, rot, isHerbalist], sIdx) => {
      const stall = new THREE.Group();
      for (const px of [-1.85, 1.85]) {
        for (const pz of [-1.15, 1.15]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.85, 6), this.mats.cedar);
          post.position.set(px, 1.42, pz);
          stall.add(post);
        }
      }
      const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.9, 1.2), this.mats.cedar);
      counter.position.set(0, 0.45, 0.4);
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(4.3, 0.12, 2.9),
        sIdx % 2 === 0 ? this.mats.norenIndigo : this.mats.clanBanner
      );
      canopy.position.set(0, 2.85, 0);
      canopy.rotation.x = 0.18;
      stall.add(counter, canopy);

      if (isHerbalist) {
        // Copper Alembic Still + Glowing Ruby/Emerald Alchemy Potions + Hanging Herb Bundles
        const alembicPot = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), this.mats.copperAlembic);
        alembicPot.position.set(-1.15, 1.15, 0.4);
        const alembicNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.48, 8), this.mats.copperAlembic);
        alembicNeck.position.set(-1.15, 1.56, 0.4);
        const alembicPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6), this.mats.copperAlembic);
        alembicPipe.rotation.z = -1.1;
        alembicPipe.position.set(-0.78, 1.65, 0.4);
        stall.add(alembicPot, alembicNeck, alembicPipe);

        for (let p = 0; p < 4; p++) {
          const flask = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.14, 0.34, 8),
            p % 2 === 0 ? this.mats.potionRuby : this.mats.potionEmerald
          );
          flask.position.set(-0.2 + p * 0.42, 1.07, 0.45);
          stall.add(flask);
        }
        // Hanging dried herb bundles under front canopy beam + Herbalist Kamban plaque
        for (const hx of [-1.2, -0.4, 0.4, 1.2]) {
          const herb = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.46, 6), this.mats.moss);
          herb.position.set(hx, 2.45, 1.1);
          stall.add(herb);
        }
        const herbSignGeo = setUvRect(new THREE.BoxGeometry(0.88, 1.15, 0.1), 0, 0, 0.5, 0.5);
        this.localGeosToDispose.push(herbSignGeo);
        const herbSign = new THREE.Mesh(herbSignGeo, this.mats.kambanSignAtlas);
        herbSign.position.set(-1.95, 2.15, 1.18);
        stall.add(herbSign);
      } else {
        for (let b = 0; b < 4; b++) {
          const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.22, 8), this.mats.ceramicClay);
          bowl.position.set(-1.2 + b * 0.8, 1.0, 0.45);
          const spiceMat = new THREE.MeshStandardMaterial({
            color: spiceColors[(b + sIdx) % spiceColors.length],
            roughness: 0.92,
          });
          this.localMatsToDispose.push(spiceMat);
          const spice = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 8), spiceMat);
          spice.position.set(-1.2 + b * 0.8, 1.16, 0.45);
          stall.add(bowl, spice);
        }
      }

      stall.position.set(sx, 0, sz);
      stall.rotation.y = rot;
      this.cityGroup.add(stall);
      this.obstacles.push(
        new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(sx, 1.2, sz), new THREE.Vector3(3.8, 2.4, 2.4))
      );
    });

    // 6. CARVED LANTERN POSTS + VOLUMETRIC AMBER LIGHT CONES
    const lanternSpots: [number, number][] = [
      [-8.5, -12],
      [8.5, -12],
      [-8.5, -34],
      [8.5, -34],
      [-12, 12],
      [12, 12],
      [-9.5, 52],
      [9.5, 52],
      [-21, 44],
    ];
    for (const [lx, lz] of lanternSpots) {
      const lp = new THREE.Group();
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.35, 0.65), this.mats.ishigaki);
      plinth.position.y = 0.175;
      const lPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 3.85, 8), this.mats.cedar);
      lPost.position.y = 1.95;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.12), this.mats.cedar);
      arm.position.set(lx < 0 ? 0.38 : -0.38, 3.72, 0);
      const lX = lx < 0 ? 0.72 : -0.72;
      const lBox = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.68, 0.54), this.mats.amberFlame);
      lBox.position.set(lX, 3.22, 0);
      const lCap = new THREE.Mesh(new THREE.ConeGeometry(0.68, 0.42, 4), this.mats.roofTile);
      lCap.rotation.y = Math.PI / 4;
      lCap.position.set(lX, 3.75, 0);
      // Soft additive volumetric amber cone beneath street lantern
      const lightCone = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 1.75, 3.1, 12, 1, true),
        this.mats.warmLightCone
      );
      lightCone.position.set(lX, 1.55, 0);
      lp.add(plinth, lPost, arm, lBox, lCap, lightCone);
      lp.position.set(lx, 0, lz);
      this.cityGroup.add(lp);
    }

    // 7. INSTANCED CLUTTER: CRATES, BARRELS, POWDER KEGS & OIL AMPHORAS
    const crateSpots: [number, number, number][] = [
      [-21, -17, 0.2],
      [-21.9, -17.5, 0.6],
      [-21.4, -17.2, 0.1],
      [-15.5, 41, 0.3],
      [23, 62, -0.4],
      [-27, 58, 0.15],
    ];
    crateSpots.forEach(([cx, cz, rot], i) => {
      this.pushInst(this.crateMatrices, cx, i === 2 ? 1.35 : 0.48, cz, 0, rot, 0, 0.95, 0.95, 0.95);
    });

    const barrelSpots: [number, number, boolean][] = [
      [-22.8, -19.5, false],
      [-23.7, -19.2, false],
      [-23.2, -20.3, false],
      [-14.5, -8.5, true],
      [-15.4, -8.2, false],
      [25.5, -20.5, false],
      [-27.5, 59.5, true],
      [-28.4, 59.1, false],
      [-19.5, 42.2, false],
    ];
    for (const [bx, bz, isRed] of barrelSpots) {
      this.pushInst(isRed ? this.redBarrelMatrices : this.barrelMatrices, bx, 0.52, bz, 0, bx * 0.5, 0, 1, 1, 1);
    }

    const amphoraSpots: [number, number][] = [
      [-24.2, -16.2],
      [-24.8, -16.6],
      [24.2, -18.8],
      [-29.2, 57.5],
      [25.2, 61.5],
    ];
    for (const [ax, az] of amphoraSpots) {
      this.pushInst(this.amphoraMatrices, ax, 0.44, az, 0, ax, 0, 1, 1, 1);
    }
  }

  // ---------------------------------------------------------------------------
  // 6. ORGANIC GNARLED SAKURA TREES, WILLOWS, BAMBOO LEAF SPRAYS & LOTUS PADS
  // ---------------------------------------------------------------------------
  private buildOrganicFlora() {
    const sakuraSpots: [number, number, number, boolean][] = [
      [-14, -36, 1.22, false],
      [15, -38, 1.15, false],
      [-24, 10, 1.12, true],
      [26, 12, 1.2, true],
      [-22, 48, 1.16, true],
      [22, 49, 1.08, false],
      [-46, -24, 1.2, false],
      [48, -32, 1.25, false],
      [42, 14, 1.15, true],
    ];

    sakuraSpots.forEach(([sx, sz, sc, isWillow], idx) => {
      const tree = new THREE.Group();

      for (let r = 0; r < 4; r++) {
        const ang = (r * Math.PI) / 2 + idx * 0.4;
        const root = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.24, 1.15, 6), this.mats.sakuraTrunk);
        root.position.set(Math.cos(ang) * 0.48, 0.28, Math.sin(ang) * 0.48);
        root.rotation.set(Math.sin(ang) * 0.55, 0, -Math.cos(ang) * 0.55);
        tree.add(root);
      }

      const lowerTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.56, 2.5, 8), this.mats.sakuraTrunk);
      lowerTrunk.position.set(0, 1.2, 0);
      lowerTrunk.rotation.z = idx % 2 === 0 ? 0.12 : -0.12;
      const upperTrunk = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.38, 2.2, 8), this.mats.sakuraTrunk);
      upperTrunk.position.set(idx % 2 === 0 ? -0.22 : 0.22, 3.25, 0.1);
      upperTrunk.rotation.z = idx % 2 === 0 ? -0.16 : 0.16;
      tree.add(lowerTrunk, upperTrunk);

      const canopyMat = isWillow ? this.mats.willowFoliage : this.mats.sakuraBlossom;
      const branchAngles = [0.2, 2.25, 4.35];
      branchAngles.forEach((bAng, bIdx) => {
        const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.2, 2.3, 6), this.mats.sakuraTrunk);
        branch.position.set(Math.cos(bAng) * 0.85, 4.45 + bIdx * 0.18, Math.sin(bAng) * 0.85);
        branch.rotation.set(Math.sin(bAng) * 0.62, 0, -Math.cos(bAng) * 0.62);
        tree.add(branch);

        const cloudX = Math.cos(bAng) * 1.65;
        const cloudZ = Math.sin(bAng) * 1.65;
        const cloud = new THREE.Mesh(new THREE.DodecahedronGeometry(1.75 + (bIdx % 2) * 0.3, 1), canopyMat);
        cloud.scale.set(1.25, 0.78, 1.25);
        cloud.position.set(cloudX, 5.15 + bIdx * 0.2, cloudZ);
        tree.add(cloud);

        if (isWillow) {
          for (let v = 0; v < 4; v++) {
            const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.11, 3.1, 5), canopyMat);
            vine.position.set(cloudX + (v - 1.5) * 0.5, 3.55, cloudZ + (v % 2) * 0.45);
            tree.add(vine);
          }
        }
      });

      const crownTop = new THREE.Mesh(new THREE.DodecahedronGeometry(2.15, 1), canopyMat);
      crownTop.scale.set(1.3, 0.82, 1.3);
      crownTop.position.set(0, 5.75, 0);
      tree.add(crownTop);

      tree.position.set(sx, 0, sz);
      tree.scale.setScalar(sc);
      this.cityGroup.add(tree);

      // Fallen blossom petal ring on wet flagstones under cherry trees
      if (!isWillow) {
        for (let p = 0; p < 12; p++) {
          const pAng = p * 0.52 + idx;
          const pRad = 1.4 + (p % 3) * 1.1;
          this.pushInst(
            this.groundPetalMatrices,
            sx + Math.cos(pAng) * pRad,
            0.032,
            sz + Math.sin(pAng) * pRad,
            -Math.PI / 2,
            0,
            pAng,
            0.42 + (p % 2) * 0.22,
            0.35,
            1
          );
        }
      }
    });

    // Dense Segmented Bamboo Groves + Feathery Upper Leaf Sprays
    const bambooGroves: [number, number][] = [
      [-40, -32],
      [40, -40],
      [-38, 12],
      [42, 48],
      [-44, 68],
    ];
    const bambooPalette = [0x4d7c0f, 0x65a30d, 0x3f6212, 0x84cc16];
    bambooGroves.forEach(([gx, gz], gIdx) => {
      for (let i = 0; i < 16; i++) {
        const ang = i * 1.9 + gIdx;
        const rad = 0.6 + (i % 5) * 0.78;
        const bx = gx + Math.cos(ang) * rad;
        const bz = gz + Math.sin(ang) * rad;
        const bh = 5.4 + (i % 4) * 1.4;
        const leanX = Math.sin(ang) * 0.05;
        const leanZ = Math.cos(ang) * 0.05;
        this.pushInst(this.bambooMatrices, bx, bh * 0.5, bz, leanX, ang, leanZ, 1, bh, 1);
        this.bambooColors.push(bambooPalette[i % bambooPalette.length]);

        // 2 Feathery leaf fans near top of each culm
        this.pushInst(this.bambooLeafMatrices, bx, bh * 0.84, bz, 0.35, ang, 0.2, 1.1, 0.9, 1.1);
        this.pushInst(this.bambooLeafMatrices, bx, bh * 0.95, bz, -0.3, ang + 1.4, -0.25, 0.95, 0.85, 0.95);
      }
    });

    // Floating Water Lily Pads & Glowing Lotus Blossoms along the Canal
    const lotusClusters: [number, number][] = [
      [-16, 23.5],
      [-14.5, 24.4],
      [-17.2, 24.8],
      [16, 24.2],
      [17.8, 25.3],
      [19.1, 23.8],
      [21, 38.2],
      [22.6, 37.4],
      [-12, 38.8],
      [-13.5, 39.6],
    ];
    lotusClusters.forEach(([lx, lz], idx) => {
      this.pushInst(
        this.lotusLeafMatrices,
        lx,
        -0.42,
        lz,
        -Math.PI / 2,
        0,
        idx * 0.8,
        0.52 + (idx % 3) * 0.14,
        0.52 + (idx % 3) * 0.14,
        1
      );
      if (idx % 2 === 0) {
        this.pushInst(this.lotusBloomMatrices, lx, -0.34, lz, 0, idx * 0.5, 0, 1, 1, 1);
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 7. LIVING WILDLIFE (KOI FISH, NIGHT BIRDS), POINT LIGHTS & DRIFTING MIST
  // ---------------------------------------------------------------------------
  private buildWildlifeAndAtmosphericVFX() {
    // 1. 10 Animated Koi Fish gliding under the canal surface
    const koiMats = [this.mats.koiOrange, this.mats.koiGold, this.mats.koiWhite];
    for (let i = 0; i < 10; i++) {
      const koiRoot = new THREE.Group();
      const kMat = koiMats[i % koiMats.length];
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), kMat);
      body.scale.set(0.7, 0.65, 2.3);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 4), kMat);
      tail.rotation.x = Math.PI / 2;
      tail.scale.set(0.25, 1, 1);
      tail.position.z = -0.44;
      koiRoot.add(body, tail);

      const cx = i < 5 ? -10 + i * 1.4 : 11 + (i - 5) * 2.2;
      const cz = 31 + ((i % 3) - 1) * 3.8;
      koiRoot.position.set(cx, -0.58, cz);
      this.cityGroup.add(koiRoot);
      this.koiList.push({
        root: koiRoot,
        tail,
        cx,
        cz,
        rx: 2.6 + (i % 3) * 1.1,
        rz: 2.0 + (i % 2) * 0.9,
        speed: 0.42 + (i % 4) * 0.08,
        phase: i * 0.72,
      });
    }

    // 2. 10 Animated Night Ravens / Messenger Pigeons circling Dragon Pagoda & Watchtower
    for (let i = 0; i < 10; i++) {
      const birdRoot = new THREE.Group();
      const body = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.42, 5), this.mats.ravenFeather);
      body.rotation.x = Math.PI / 2;
      const leftWing = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.24), this.mats.ravenFeather);
      leftWing.rotation.x = -Math.PI / 2;
      leftWing.position.x = -0.26;
      const rightWing = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.24), this.mats.ravenFeather);
      rightWing.rotation.x = -Math.PI / 2;
      rightWing.position.x = 0.26;
      birdRoot.add(body, leftWing, rightWing);

      const aroundPagoda = i < 7;
      const cx = aroundPagoda ? 0 : 56;
      const cz = aroundPagoda ? -48 : -68;
      const cy = (aroundPagoda ? 26 : 21) + (i % 4) * 2.1;
      birdRoot.position.set(cx, cy, cz);
      this.cityGroup.add(birdRoot);
      this.birdList.push({
        root: birdRoot,
        leftWing,
        rightWing,
        cx,
        cy,
        cz,
        rx: (aroundPagoda ? 14 : 9) + (i % 3) * 3.5,
        rz: (aroundPagoda ? 12 : 8) + (i % 2) * 3.0,
        speed: 0.48 + (i % 3) * 0.11,
        phase: i * 0.85,
      });
    }

    // 3. Drifting River & Courtyard Ground Mist Planes
    const mistCoords: [number, number, number, number][] = [
      [-42, 0.18, 28, 22],
      [-18, 0.2, 31, 20],
      [8, 0.22, 30, 22],
      [34, 0.18, 32, 24],
      [-52, 0.25, -48, 18],
      [16, 0.22, -28, 16],
      [-26, 0.22, -14, 18],
      [26, 0.2, -16, 18],
      [-12, 0.2, 54, 18],
      [16, 0.2, 56, 18],
    ];
    mistCoords.forEach(([mx, my, mz, size], idx) => {
      const mPlane = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 0.72), this.mats.mistSheet);
      mPlane.rotation.x = -Math.PI / 2;
      mPlane.position.set(mx, my, mz);
      this.cityGroup.add(mPlane);
      this.mistList.push({
        mesh: mPlane,
        baseX: mx,
        phase: idx * 0.85,
        speed: 0.18 + (idx % 3) * 0.06,
        ampX: 3.5 + (idx % 3) * 1.4,
      });
    });

    // 4. 6 Curated Non-Shadow PointLights for Cinematic Nocturnal Contrast (60 FPS)
    const warmSpots: [number, number, number, number, number][] = [
      [0, 5.2, -34, 2.8, 26], // Pagoda steps & Komainu lions
      [-28, 3.6, -19, 3.0, 24], // Drunken Crane Tavern interior & porch
      [-18, 2.8, -3.5, 3.2, 18], // Shinobi Forge hearth
      [0, 5.0, 31, 2.4, 24], // Arched Stone Bridge crest
      [-10, 4.0, 54, 2.2, 20], // South Harbor Market
    ];
    for (const [lx, ly, lz, inten, dist] of warmSpots) {
      const pl = new THREE.PointLight(0xff9f1c, inten, dist, 1.8);
      pl.position.set(lx, ly, lz);
      this.cityGroup.add(pl);
      this.warmLights.push(pl);
    }
    this.chiLight = new THREE.PointLight(0x00e5ff, 3.4, 24, 1.7);
    this.chiLight.position.set(-50, 3.4, -52);
    this.cityGroup.add(this.chiLight);
  }

  // ---------------------------------------------------------------------------
  // 8. FLUSH ALL INSTANCED MICRO-DETAILS (60 FPS BATCHING)
  // ---------------------------------------------------------------------------
  private flushInstancedDetails() {
    if (this.curbMatrices.length > 0) {
      const curbInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.mats.axialStone, this.curbMatrices.length);
      this.curbMatrices.forEach((m, i) => curbInst.setMatrixAt(i, m));
      curbInst.instanceMatrix.needsUpdate = true;
      curbInst.receiveShadow = true;
      curbInst.computeBoundingSphere();
      this.cityGroup.add(curbInst);
    }

    if (this.puddleMatrices.length > 0) {
      const pudInst = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16), this.mats.puddle, this.puddleMatrices.length);
      this.puddleMatrices.forEach((m, i) => pudInst.setMatrixAt(i, m));
      pudInst.instanceMatrix.needsUpdate = true;
      pudInst.computeBoundingSphere();
      this.cityGroup.add(pudInst);
    }

    if (this.boulderMatrices.length > 0) {
      const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.06 });
      this.localMatsToDispose.push(rockMat);
      const rockInst = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.95, 0), rockMat, this.boulderMatrices.length);
      const c = new THREE.Color();
      this.boulderMatrices.forEach((m, i) => {
        rockInst.setMatrixAt(i, m);
        c.setHex(this.boulderColors[i] ?? 0x334155);
        rockInst.setColorAt(i, c);
      });
      rockInst.instanceMatrix.needsUpdate = true;
      if (rockInst.instanceColor) rockInst.instanceColor.needsUpdate = true;
      rockInst.computeBoundingSphere();
      this.cityGroup.add(rockInst);
    }

    if (this.reedMatrices.length > 0) {
      const reedInst = new THREE.InstancedMesh(new THREE.ConeGeometry(0.055, 1.0, 4), this.mats.reed, this.reedMatrices.length);
      this.reedMatrices.forEach((m, i) => reedInst.setMatrixAt(i, m));
      reedInst.instanceMatrix.needsUpdate = true;
      reedInst.computeBoundingSphere();
      this.cityGroup.add(reedInst);
    }

    if (this.bambooMatrices.length > 0) {
      const bambooInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.085, 0.115, 1.0, 6),
        this.mats.bamboo,
        this.bambooMatrices.length
      );
      const c = new THREE.Color();
      this.bambooMatrices.forEach((m, i) => {
        bambooInst.setMatrixAt(i, m);
        c.setHex(this.bambooColors[i] ?? 0x65a30d);
        bambooInst.setColorAt(i, c);
      });
      bambooInst.instanceMatrix.needsUpdate = true;
      if (bambooInst.instanceColor) bambooInst.instanceColor.needsUpdate = true;
      bambooInst.computeBoundingSphere();
      this.cityGroup.add(bambooInst);
    }

    if (this.bambooLeafMatrices.length > 0) {
      const leafInst = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(1.15, 0.48),
        this.mats.bambooLeaf,
        this.bambooLeafMatrices.length
      );
      this.bambooLeafMatrices.forEach((m, i) => leafInst.setMatrixAt(i, m));
      leafInst.instanceMatrix.needsUpdate = true;
      leafInst.computeBoundingSphere();
      this.cityGroup.add(leafInst);
    }

    if (this.lotusLeafMatrices.length > 0) {
      const padInst = new THREE.InstancedMesh(
        new THREE.CircleGeometry(1, 10, 0, Math.PI * 1.82),
        this.mats.lotusLeaf,
        this.lotusLeafMatrices.length
      );
      this.lotusLeafMatrices.forEach((m, i) => padInst.setMatrixAt(i, m));
      padInst.instanceMatrix.needsUpdate = true;
      padInst.computeBoundingSphere();
      this.cityGroup.add(padInst);
    }

    if (this.lotusBloomMatrices.length > 0) {
      const bloomInst = new THREE.InstancedMesh(
        new THREE.ConeGeometry(0.18, 0.22, 6),
        this.mats.lotusPetal,
        this.lotusBloomMatrices.length
      );
      this.lotusBloomMatrices.forEach((m, i) => bloomInst.setMatrixAt(i, m));
      bloomInst.instanceMatrix.needsUpdate = true;
      bloomInst.computeBoundingSphere();
      this.cityGroup.add(bloomInst);
    }

    if (this.groundPetalMatrices.length > 0) {
      const gpInst = new THREE.InstancedMesh(
        new THREE.CircleGeometry(0.5, 6),
        this.mats.sakuraBlossom,
        this.groundPetalMatrices.length
      );
      this.groundPetalMatrices.forEach((m, i) => gpInst.setMatrixAt(i, m));
      gpInst.instanceMatrix.needsUpdate = true;
      gpInst.computeBoundingSphere();
      this.cityGroup.add(gpInst);
    }

    if (this.barrelMatrices.length > 0) {
      const barInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.42, 0.38, 1.02, 10),
        this.mats.cedar,
        this.barrelMatrices.length
      );
      this.barrelMatrices.forEach((m, i) => barInst.setMatrixAt(i, m));
      barInst.instanceMatrix.needsUpdate = true;
      barInst.castShadow = true;
      barInst.computeBoundingSphere();
      this.cityGroup.add(barInst);
    }

    if (this.redBarrelMatrices.length > 0) {
      const rBarInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.42, 0.38, 1.02, 10),
        this.mats.crimsonLacquer,
        this.redBarrelMatrices.length
      );
      this.redBarrelMatrices.forEach((m, i) => rBarInst.setMatrixAt(i, m));
      rBarInst.instanceMatrix.needsUpdate = true;
      rBarInst.castShadow = true;
      rBarInst.computeBoundingSphere();
      this.cityGroup.add(rBarInst);
    }

    if (this.crateMatrices.length > 0) {
      const crInst = new THREE.InstancedMesh(new THREE.BoxGeometry(1.0, 1.0, 1.0), this.mats.cedar, this.crateMatrices.length);
      this.crateMatrices.forEach((m, i) => crInst.setMatrixAt(i, m));
      crInst.instanceMatrix.needsUpdate = true;
      crInst.castShadow = true;
      crInst.computeBoundingSphere();
      this.cityGroup.add(crInst);
    }

    if (this.amphoraMatrices.length > 0) {
      const amInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.22, 0.34, 0.88, 10),
        this.mats.ceramicClay,
        this.amphoraMatrices.length
      );
      this.amphoraMatrices.forEach((m, i) => amInst.setMatrixAt(i, m));
      amInst.instanceMatrix.needsUpdate = true;
      amInst.computeBoundingSphere();
      this.cityGroup.add(amInst);
    }

    if (this.roofRibMatrices.length > 0) {
      const ribInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.11, 0.11, 1),
        this.mats.roofTile,
        this.roofRibMatrices.length
      );
      this.roofRibMatrices.forEach((m, i) => ribInst.setMatrixAt(i, m));
      ribInst.instanceMatrix.needsUpdate = true;
      ribInst.computeBoundingSphere();
      this.cityGroup.add(ribInst);
    }

    if (this.nokimaruMatrices.length > 0) {
      const capInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.13, 0.13, 0.08, 8),
        this.mats.goldBronze,
        this.nokimaruMatrices.length
      );
      this.nokimaruMatrices.forEach((m, i) => capInst.setMatrixAt(i, m));
      capInst.instanceMatrix.needsUpdate = true;
      capInst.computeBoundingSphere();
      this.cityGroup.add(capInst);
    }
  }

  private buildSakuraPetalsAndParticles() {
    // 1. Drifting Sakura Petals
    const count = 280;
    const pos = new Float32Array(count * 3);
    this.petalBasePositions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const x = (Math.random() - 0.5) * 140;
      const y = 2 + Math.random() * 24;
      const z = (Math.random() - 0.5) * 140;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      this.petalBasePositions[i * 3] = x;
      this.petalBasePositions[i * 3 + 1] = y;
      this.petalBasePositions[i * 3 + 2] = z;
    }
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ color: 0xf9a8d4, size: 0.34, transparent: true, opacity: 0.82 });
    this.petalPoints = new THREE.Points(geom, mat);
    this.cityGroup.add(this.petalPoints);

    // 2. Rising Forge Embers & Warm Courtyard Fireflies
    const emberCount = 90;
    const ePos = new Float32Array(emberCount * 3);
    this.emberBasePositions = new Float32Array(emberCount * 3);
    const emberSources: [number, number, number][] = [
      [-19.7, 1.4, -4], // Forge hearth
      [-7.2, 1.6, -35.8], // Pagoda brazier L
      [7.2, 1.6, -35.8], // Pagoda brazier R
      [-28, 3.2, -16], // Tavern lanterns
    ];
    for (let i = 0; i < emberCount; i++) {
      const src = emberSources[i % emberSources.length];
      const x = src[0] + (Math.random() - 0.5) * 3.5;
      const y = src[1] + Math.random() * 6.5;
      const z = src[2] + (Math.random() - 0.5) * 3.5;
      ePos[i * 3] = x;
      ePos[i * 3 + 1] = y;
      ePos[i * 3 + 2] = z;
      this.emberBasePositions[i * 3] = src[0];
      this.emberBasePositions[i * 3 + 1] = src[1];
      this.emberBasePositions[i * 3 + 2] = src[2];
    }
    const eGeom = new THREE.BufferGeometry();
    eGeom.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
    const eMat = new THREE.PointsMaterial({
      color: 0xffb703,
      size: 0.24,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.emberPoints = new THREE.Points(eGeom, eMat);
    this.cityGroup.add(this.emberPoints);

    // 3. Rising Emerald-Cyan Chi Wisps around Secret Well & Chi Shrine
    const wispCount = 48;
    const wPos = new Float32Array(wispCount * 3);
    this.chiWispBasePositions = new Float32Array(wispCount * 3);
    for (let i = 0; i < wispCount; i++) {
      const aroundWell = i % 2 === 0;
      const cx = aroundWell ? -54 : -49;
      const cz = aroundWell ? -48 : -56;
      const x = cx + (Math.random() - 0.5) * 4.2;
      const y = 0.8 + Math.random() * 7.5;
      const z = cz + (Math.random() - 0.5) * 4.2;
      wPos[i * 3] = x;
      wPos[i * 3 + 1] = y;
      wPos[i * 3 + 2] = z;
      this.chiWispBasePositions[i * 3] = cx;
      this.chiWispBasePositions[i * 3 + 1] = 0.8;
      this.chiWispBasePositions[i * 3 + 2] = cz;
    }
    const wGeom = new THREE.BufferGeometry();
    wGeom.setAttribute('position', new THREE.BufferAttribute(wPos, 3));
    const wMat = new THREE.PointsMaterial({
      color: 0x00e5ff,
      size: 0.28,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.chiWispPoints = new THREE.Points(wGeom, wMat);
    this.cityGroup.add(this.chiWispPoints);
  }

  private buildAncientCoins() {
    const spots: [number, number, number][] = [
      [0, 1.2, -10],
      [0, 1.2, -20],
      [0, 1.2, -30],
      [0, 3.5, 24],
      [0, 3.5, 31],
      [0, 3.5, 38],
      [0, 1.2, 52],
      [-16, 7.2, -26],
      [16, 7.2, -26],
      [-18, 5.5, 8],
      [0, 26.2, -48],
      [56, 20.5, -68],
      [-28, 12.0, -22],
      [28, 10.6, -24],
      [34, 14.0, -2],
      [-34, 10.8, 62],
      [30, 11.4, 66],
      [-44, 1.2, -48],
      [-51, 1.2, -52],
      [-18, 6.6, -4],
    ];
    this.coins = spots.map(([x, y, z], idx) => ({
      basePos: new THREE.Vector3(x, y, z),
      collected: false,
      phase: idx * 0.55,
    }));

    const geom = new THREE.CylinderGeometry(0.45, 0.45, 0.1, 14);
    geom.rotateX(Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.8,
      metalness: 0.9,
      roughness: 0.16,
    });
    this.coinMesh = new THREE.InstancedMesh(geom, mat, this.coins.length);
    this.coinMesh.frustumCulled = false;
    this.cityGroup.add(this.coinMesh);
  }

  private buildMinimapLayout() {
    this.roadLinesX = METROPOLIS_AVENUE_X;
    this.roadLinesZ = METROPOLIS_AVENUE_Z;
    this.cityBlocks = this.phase8Metropolis.cityBlocks;
  }

  private getTrafficRoadSurfaceY(x: number, z: number): number {
    // Upper-deck viaduct traffic spans z = -116 and z = 118
    const viaductY = this.phase8Metropolis.getViaductSurfaceY(x, z);
    if (viaductY !== null && viaductY > 1.2 && Math.abs(x) <= 78) {
      return viaductY;
    }
    const outerBridgeY = this.phase8Metropolis.getCanalBridgeSurfaceY(x, z);
    if (outerBridgeY !== null) {
      return outerBridgeY;
    }
    return 0;
  }

  public getSpawnPoint(): THREE.Vector3 {
    return new THREE.Vector3(0, 0.5, 4);
  }

  public findBestShadowTraversalAnchor(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    maxDistance = 120
  ): { point: THREE.Vector3; distance: number; normal: THREE.Vector3; side: 'left' | 'right' } | null {
    this._rightVec.crossVectors(lookDir, this._upVec).normalize();
    let best: { point: THREE.Vector3; distance: number; normal: THREE.Vector3; side: 'left' | 'right' } | null = null;
    let bestScore = -Infinity;

    for (const b of this.buildings) {
      if (b.roofY < 4.5) continue;
      this._toB.set(b.center.x - origin.x, b.roofY - origin.y, b.center.z - origin.z);
      const dist = this._toB.length();
      if (dist < 6 || dist > maxDistance) continue;
      const sideDot = this._toB.dot(this._rightVec);
      this._toB.multiplyScalar(1 / dist);
      const dot = this._toB.dot(lookDir);
      if (dot > 0.22 && dot > bestScore) {
        bestScore = dot;
        best = {
          point: new THREE.Vector3(b.center.x, b.roofY, b.center.z),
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
    maxDistance = 110
  ): { point: THREE.Vector3; distance: number; normal: THREE.Vector3; isRoof: boolean; roofY: number } | null {
    this._normLook.copy(lookDir).normalize();
    this._ray.set(origin, this._normLook);
    let closest: { point: THREE.Vector3; distance: number; normal: THREE.Vector3; isRoof: boolean; roofY: number } | null =
      null;
    let minD = maxDistance;
    for (const b of this.buildings) {
      const hit = this._ray.intersectBox(b.box, this._hitPoint);
      if (hit) {
        const d = origin.distanceTo(hit);
        if (d > 2 && d < minD) {
          minD = d;
          closest = {
            point: new THREE.Vector3(hit.x, b.roofY, hit.z),
            distance: d,
            normal: new THREE.Vector3(0, 1, 0),
            isRoof: true,
            roofY: b.roofY,
          };
        }
      }
    }
    return closest;
  }

  private getBridgeArchSurfaceY(z: number): number | null {
    if (z >= 13.4 && z < 17.56) {
      return ((z - 13.4) / 4.16) * 1.525;
    }
    if (z >= 17.56 && z <= 44.44) {
      const t = (z - 31.0) / 13.44;
      return 1.525 + Math.max(0, 1 - t * t) * 1.15;
    }
    if (z > 44.44 && z <= 48.6) {
      return ((48.6 - z) / 4.16) * 1.525;
    }
    return null;
  }

  private getBridgeWalkY(x: number, z: number): number | null {
    if (Math.abs(x) > 3.72) return null;
    return this.getBridgeArchSurfaceY(z);
  }

  private getPierWalkY(x: number, z: number): number | null {
    // West Harbor Pier
    if (x >= -23.25 && x <= -12.75 && z >= 32.75 && z <= 44.25) {
      return 0.525;
    }
    // East Smugglers' Pier (Phase 5)
    if (x >= 11.5 && x <= 19.5 && z >= 33.5 && z <= 43.2) {
      return 0.525;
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

    const bridgeArchY = this.getBridgeArchSurfaceY(result.pos.z);
    const centralBridgeY = bridgeArchY !== null && Math.abs(result.pos.x) <= 3.72 ? bridgeArchY : null;
    const outerBridgeY = this.phase8Metropolis.getCanalBridgeSurfaceY(result.pos.x, result.pos.z);
    const bridgeY = centralBridgeY ?? outerBridgeY;
    const viaductY = this.phase8Metropolis.getViaductSurfaceY(result.pos.x, result.pos.z);
    const pierY = this.getPierWalkY(result.pos.x, result.pos.z);
    const sidewalkY = this.phase8Metropolis.getSidewalkFloorY(result.pos.x, result.pos.z);

    const inRiverGap = result.pos.z > 20.5 && result.pos.z < 41.5;
    const floorLevel = inRiverGap ? -0.55 : sidewalkY;

    const isRisingJump = result.pos.y > prevPos.y + 0.025;

    if (
      viaductY !== null &&
      prevPos.y >= viaductY - 1.45 &&
      result.pos.y <= viaductY + 0.28 &&
      (!isRisingJump || result.pos.y < viaductY)
    ) {
      result.pos.y = viaductY;
      result.isGrounded = true;
      result.roofY = viaductY;
    } else if (
      bridgeY !== null &&
      prevPos.y >= bridgeY - 1.35 &&
      result.pos.y <= bridgeY + 0.24 &&
      (!isRisingJump || result.pos.y < bridgeY)
    ) {
      result.pos.y = bridgeY;
      result.isGrounded = true;
      result.roofY = bridgeY;
    } else if (pierY !== null && prevPos.y >= pierY - 0.85 && result.pos.y <= pierY + 0.14 && (!isRisingJump || result.pos.y < pierY)) {
      result.pos.y = pierY;
      result.isGrounded = true;
      result.roofY = pierY;
    } else if (result.pos.y <= floorLevel) {
      result.pos.y = floorLevel;
      result.isGrounded = true;
    }

    // Central Moon Bridge Parapet Curbs (keep sprinting players safely on deck; jumpable above +0.82m)
    if (bridgeArchY !== null && result.pos.z >= 14.0 && result.pos.z <= 48.0) {
      const curbTop = bridgeArchY + 0.82;
      if (result.pos.y >= bridgeArchY - 0.35 && result.pos.y < curbTop) {
        const innerMaxX = 3.62 - radius;
        const outerMinX = 4.28 + radius;
        if (Math.abs(prevPos.x) <= 3.72 && Math.abs(result.pos.x) > innerMaxX) {
          const sgn = result.pos.x >= 0 ? 1 : -1;
          result.pos.x = sgn * innerMaxX;
          result.wallNormal = new THREE.Vector3(-sgn, 0, 0);
        } else if (Math.abs(prevPos.x) >= 4.25 && Math.abs(result.pos.x) < outerMinX) {
          const sgn = prevPos.x >= 0 ? 1 : -1;
          result.pos.x = sgn * outerMinX;
          result.wallNormal = new THREE.Vector3(sgn, 0, 0);
        }
      }
    }

    // Outer Avenue Canal Bridges Parapet Curbs ([-132, -86, 88, 134])
    if (outerBridgeY !== null && result.pos.z >= 14.5 && result.pos.z <= 47.5 && result.pos.y < outerBridgeY + 0.85) {
      for (const bx of METROPOLIS_CANAL_BRIDGE_XS) {
        const halfW = Math.abs(bx) < 100 ? 6.45 : 5.65;
        if (Math.abs(prevPos.x - bx) <= halfW && Math.abs(result.pos.x - bx) > halfW - radius - 0.35) {
          const sgn = result.pos.x - bx >= 0 ? 1 : -1;
          result.pos.x = bx + sgn * (halfW - radius - 0.35);
          result.wallNormal = new THREE.Vector3(-sgn, 0, 0);
        }
      }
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

      if (!b.isBridge && result.pos.y < roofY - 0.08 && result.pos.y + height > b.box.min.y + 0.05) {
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
            if (m === dL) result.pos.x = obs.min.x - radius;
            else if (m === dR) result.pos.x = obs.max.x + radius;
            else if (m === dB) result.pos.z = obs.min.z - radius;
            else result.pos.z = obs.max.z + radius;
          }
        }
      }
    }

    return result;
  }

  public sampleSurfaceHeight(worldX: number, worldZ: number, refY: number): number {
    const viaductY = this.phase8Metropolis.getViaductSurfaceY(worldX, worldZ);
    if (viaductY !== null && Math.abs(viaductY - refY) <= 1.35) {
      return viaductY;
    }
    const bridgeY =
      this.getBridgeWalkY(worldX, worldZ) ?? this.phase8Metropolis.getCanalBridgeSurfaceY(worldX, worldZ);
    if (bridgeY !== null && Math.abs(bridgeY - refY) <= 1.25) {
      return bridgeY;
    }
    const pierY = this.getPierWalkY(worldX, worldZ);
    if (pierY !== null && Math.abs(pierY - refY) <= 0.9) {
      return pierY;
    }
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
    return refY < 0.8 ? this.phase8Metropolis.getSidewalkFloorY(worldX, worldZ) : refY;
  }

  public update(dt: number, playerPos: THREE.Vector3, playerSpeed: number, _nightFactor: number) {
    const t = performance.now() * 0.001;
    this.mats.updateShaders(t);
    this.livingDetails.update(dt, t);
    this.phase5.update(dt, t, playerPos, playerSpeed);
    this.phase6.update(dt, t, playerPos, playerSpeed);
    this.phase7Town.update(dt, t);
    this.phase7Crowd.update(dt, t, playerPos, playerSpeed, this.phase7Town.performerPulseTimer > 0);
    this.phase8Metropolis.update(dt, t);
    this.phase8Traffic.update(dt, t, playerPos);

    for (const b of this.boats) {
      const amp = b.amp ?? 0.16;
      b.group.position.y = b.baseY + Math.sin(t * 1.4 + b.phase) * amp;
      b.group.rotation.z = Math.sin(t * 1.1 + b.phase) * (amp < 0.08 ? 0.012 : 0.032);
    }

    for (const sw of this.swayingCloths) {
      sw.mesh.rotation.x = sw.baseRotX + Math.sin(t * 2.1 + sw.phase) * sw.amp;
    }

    if (this.chiCrystalMesh) {
      this.chiCrystalMesh.position.y = 2.35 + Math.sin(t * 2.4) * 0.18;
      this.chiCrystalMesh.rotation.y += dt * 1.15;
    }

    // Animated Koi Fish swimming on elliptical splines beneath canal surface
    for (const k of this.koiList) {
      const ang = t * k.speed + k.phase;
      const nx = k.cx + Math.cos(ang) * k.rx;
      const nz = k.cz + Math.sin(ang) * k.rz;
      const dx = -Math.sin(ang) * k.rx;
      const dz = Math.cos(ang) * k.rz;
      k.root.position.set(nx, -0.58 + Math.sin(ang * 2.0) * 0.03, nz);
      k.root.rotation.y = Math.atan2(dx, dz);
      k.tail.rotation.y = Math.sin(t * 8.5 + k.phase) * 0.42;
    }

    // Animated Night Ravens / Pigeons soaring over Dragon Pagoda & Watchtower
    for (const b of this.birdList) {
      const ang = t * b.speed + b.phase;
      const nx = b.cx + Math.cos(ang) * b.rx;
      const nz = b.cz + Math.sin(ang) * b.rz;
      const dx = -Math.sin(ang) * b.rx;
      const dz = Math.cos(ang) * b.rz;
      b.root.position.set(nx, b.cy + Math.sin(t * 1.8 + b.phase) * 0.85, nz);
      b.root.rotation.y = Math.atan2(dx, dz);
      const flap = Math.sin(t * 7.5 + b.phase) * 0.48;
      b.leftWing.rotation.z = flap;
      b.rightWing.rotation.z = -flap;
    }

    // Drifting Canal & Courtyard Mist
    for (const m of this.mistList) {
      m.mesh.position.x = m.baseX + Math.sin(t * m.speed + m.phase) * m.ampX;
    }

    // Expanding Water Ripples
    for (const r of this.rippleList) {
      const pulse = 0.96 + Math.sin(t * 1.6 + r.phase) * 0.06;
      r.mesh.scale.setScalar(r.baseScale * pulse);
    }

    // Subtle flicker on lantern materials & PointLights (Zero-GC)
    const flicker = Math.sin(t * 7.2) * 0.24 + Math.cos(t * 11.4) * 0.1;
    this.mats.amberFlame.emissiveIntensity = 1.75 + flicker;
    this.mats.redLantern.emissiveIntensity = 1.52 + flicker * 0.8;
    for (let i = 0; i < this.warmLights.length; i++) {
      this.warmLights[i].intensity = 2.4 + Math.sin(t * 6.5 + i * 1.7) * 0.35;
    }
    if (this.chiLight) {
      this.chiLight.intensity = 3.2 + Math.sin(t * 2.8) * 0.55;
    }

    // Drifting Sakura Petals
    const posAttr = this.petalPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    for (let i = 0; i < arr.length; i += 3) {
      arr[i] += Math.sin(t + i) * 0.45 * dt;
      arr[i + 1] -= 1.55 * dt;
      if (arr[i + 1] < 0.2) {
        arr[i] = this.petalBasePositions[i];
        arr[i + 1] = 24;
        arr[i + 2] = this.petalBasePositions[i + 2];
      }
    }
    posAttr.needsUpdate = true;

    // Rising Forge Embers & Fireflies
    const eAttr = this.emberPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const eArr = eAttr.array as Float32Array;
    for (let i = 0; i < eArr.length; i += 3) {
      eArr[i] += Math.sin(t * 2.2 + i) * 0.35 * dt;
      eArr[i + 1] += 1.25 * dt;
      if (eArr[i + 1] > this.emberBasePositions[i + 1] + 6.8) {
        eArr[i] = this.emberBasePositions[i] + Math.sin(t + i) * 1.2;
        eArr[i + 1] = this.emberBasePositions[i + 1];
        eArr[i + 2] = this.emberBasePositions[i + 2] + Math.cos(t + i) * 1.2;
      }
    }
    eAttr.needsUpdate = true;

    // Rising Emerald Chi Wisps
    const wAttr = this.chiWispPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
    const wArr = wAttr.array as Float32Array;
    for (let i = 0; i < wArr.length; i += 3) {
      wArr[i] += Math.cos(t * 1.7 + i) * 0.4 * dt;
      wArr[i + 1] += 0.95 * dt;
      if (wArr[i + 1] > 8.5) {
        wArr[i] = this.chiWispBasePositions[i] + Math.sin(i * 1.3 + t) * 1.8;
        wArr[i + 1] = this.chiWispBasePositions[i + 1];
        wArr[i + 2] = this.chiWispBasePositions[i + 2] + Math.cos(i * 1.7 + t) * 1.8;
      }
    }
    wAttr.needsUpdate = true;
  }

  public updateCoins(dt: number, playerPos: THREE.Vector3): number {
    let picked = 0;
    const t = performance.now() * 0.003;
    for (let i = 0; i < this.coins.length; i++) {
      const c = this.coins[i];
      if (!c.collected && c.basePos.distanceTo(playerPos) < 2.2) {
        c.collected = true;
        picked++;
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

  public notifyPedestrianThreat(pos: THREE.Vector3, radius = 14, duration = 3.6) {
    this.phase7Crowd.notifyThreat(pos, radius, duration);
  }

  public getHorseStablePoints(): { pos: THREE.Vector3; yaw: number }[] {
    return WARHORSE_STABLE_POINTS.map((p) => ({
      pos: new THREE.Vector3(p.x, 0, p.z),
      yaw: p.yaw,
    }));
  }

  public getInspectPrompt(playerPos: THREE.Vector3): WorldInspectPrompt | null {
    return (
      this.phase8Metropolis.getInspectPrompt(playerPos) ??
      this.phase7Town.getInspectPrompt(playerPos) ??
      this.phase6.getInspectPrompt(playerPos) ??
      this.phase5.getInspectPrompt(playerPos)
    );
  }

  public triggerInspect(playerPos: THREE.Vector3): WorldInspectPrompt | null {
    return (
      this.phase8Metropolis.triggerInspect(playerPos) ??
      this.phase7Town.triggerInspect(playerPos) ??
      this.phase6.triggerInspect(playerPos) ??
      this.phase5.triggerInspect(playerPos)
    );
  }

  public dispose() {
    this.curvedRoofUnitGeo.dispose();
    this.kumimonoClusterGeo.dispose();
    this.fortressGateLeafGeo.dispose();
    this.localGeosToDispose.forEach((g) => g.dispose());
    this.livingDetails.dispose();
    this.phase5.dispose();
    this.phase6.dispose();
    this.phase7Town.dispose();
    this.phase7Crowd.dispose();
    this.phase8Metropolis.dispose();
    this.phase8Traffic.dispose();
    this.mats.dispose();
    this.localMatsToDispose.forEach((m) => m.dispose());
    this.cityGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) m?.dispose();
      }
    });
  }
}
