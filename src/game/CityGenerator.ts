/**
 * CityGenerator: High-fidelity procedural Neon Metropolis environment for Shadow Ninja.
 * Featuring diverse skyscraper styles (Glass towers, Brick Art-Deco, Spire towers),
 * detailed rooftops (water towers, HVAC, antennas), and high-performance collisions.
 */

import * as THREE from 'three';
import { soundEngine } from './SoundEngine';
import {
  ARCHETYPE_SPECS,
  BuildingArchetypeId,
  BuildingArchetypeSpec,
  CityArchitectureAssets,
  createCityArchitectureAssets,
  MaterialFamily,
  RoofStyle,
  WindowPattern,
} from './CityArchitecture';
import { PedestriansManager } from './PedestriansManager';
import { CityLivingDetails } from './CityLivingDetails';
import type { PlayableWorld } from './WorldTypes';

export interface BuildingData {
  box: THREE.Box3;
  center: THREE.Vector3;
  width: number;
  height: number;
  depth: number;
  roofY: number;
  type: 'glass' | 'brick' | 'deco' | 'tower';
  archetypeId?: BuildingArchetypeId;
  district?: 'cyber_core' | 'zen_park' | 'harbor_pier' | 'old_market' | 'shogun_plaza';
  hasUpperTier?: boolean;
  isSetback?: boolean;
  shape?: 'box' | 'cylinder';
  radius?: number;
  isBridge?: boolean;
}

export interface VehicleTurn {
  progress: number;
  duration: number;
  startPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  startRotY: number;
  targetRotY: number;
  newAxis: 'x' | 'z';
  newDirection: number;
  newStreetCoord: number;
}

export interface RoadSpec {
  coord: number;
  width: number;
  lanesPerDir: number;
  tier: 'boulevard' | 'avenue' | 'street';
  hasMedian: boolean;
}

export interface CityBlockMapData {
  xIdx: number;
  zIdx: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  cx: number;
  cz: number;
  w: number;
  d: number;
  kind: 'urban' | 'park' | 'plaza' | 'market';
}

export interface TrafficVehicle {
  group: THREE.Group;
  axis: 'x' | 'z';
  direction: number; // 1 or -1
  speed: number;
  baseSpeed: number;
  minLimit: number;
  maxLimit: number;
  length: number;
  width: number;
  height: number;
  wheels?: THREE.Mesh[];
  frontSteerPivots?: THREE.Group[];
  policeStrobe?: { red: THREE.Mesh; blue: THREE.Mesh };
  currentStreetCoord: number;
  laneOffset: number;
  laneIndex: number;
  turning?: VehicleTurn;
  lastTurnCoord?: number;
  bodyRoll: number;
}

export interface SteamVent {
  mesh: THREE.Mesh;
  baseY: number;
  phase: number;
}

export interface TrafficLight {
  group: THREE.Group;
  axis: 'x' | 'z';
  direction: number; // 1 or -1
  stopCoord: number; // world coordinate where cars must stop
  redLens: THREE.Mesh;
  yellowLens: THREE.Mesh;
  greenLens: THREE.Mesh;
}

export interface WorldCoin {
  basePos: THREE.Vector3;
  pos: THREE.Vector3;
  phase: number;
  collected: boolean;
  scale: number;
}

export class CityGenerator implements PlayableWorld {
  public cityGroup: THREE.Group;
  public buildings: BuildingData[] = [];
  public colliderMeshes: THREE.Mesh[] = [];
  public groundMesh: THREE.Mesh;
  public beacons: THREE.Mesh[] = [];
  public spireRings: THREE.Mesh[] = [];
  public vehicles: TrafficVehicle[] = [];
  public trafficLights: TrafficLight[] = [];
  public trafficTimer = 0;
  public zTrafficPhase: 'green' | 'yellow' | 'red' = 'green';
  public xTrafficPhase: 'green' | 'yellow' | 'red' = 'red';
  public steams: SteamVent[] = [];
  public fans: THREE.Mesh[] = [];
  public waterMesh: THREE.Mesh | null = null;
  public citySize = 420;
  public streetLines: number[] = [];
  public roadLinesX: RoadSpec[] = [];
  public roadLinesZ: RoadSpec[] = [];
  public cityBlocks: CityBlockMapData[] = [];
  public obstacles: THREE.Box3[] = [];
  public worldCoins: WorldCoin[] = [];
  private coinMesh: THREE.InstancedMesh | null = null;
  private coinDummy = new THREE.Object3D();

  private maxAnisotropy: number;
  private roadTexture: THREE.CanvasTexture;
  private roadBumpTexture: THREE.CanvasTexture;
  private helipadTexture: THREE.CanvasTexture;
  private waterTexture: THREE.CanvasTexture;
  private roofTexture: THREE.CanvasTexture;
  private archAssets: CityArchitectureAssets;
  private lampPositions: { x: number; z: number }[] = [];
  private groundRoadMat!: THREE.MeshStandardMaterial;
  private headlightBeamMat!: THREE.MeshBasicMaterial;
  public pedestrians: PedestriansManager;
  public livingDetails: CityLivingDetails;

  constructor(maxAnisotropy = 4) {
    this.maxAnisotropy = Math.min(8, Math.max(1, maxAnisotropy));
    this.cityGroup = new THREE.Group();
    this.initRoadNetworkAndBlocks();
    this.roadTexture = this.createRoadTexture();
    this.roadBumpTexture = this.createRoadBumpTexture();
    this.helipadTexture = this.createHelipadTexture();
    this.waterTexture = this.createWaterTexture();
    this.roofTexture = this.createRoofTexture();
    this.archAssets = createCityArchitectureAssets(this.maxAnisotropy);

    this.groundMesh = this.createGroundAndRoads();
    this.cityGroup.add(this.groundMesh);
    this.createRoadSurfaceMarkings();
    this.createWaterfrontAndPerimeter();

    this.generateSkyscrapers();
    this.generateWorldCoins();
    this.generateStreetProps();
    this.generateTraffic();
    this.generateTrafficLights();
    this.generateSteamVents();

    this.livingDetails = new CityLivingDetails(
      this.roadLinesX,
      this.roadLinesZ,
      this.cityBlocks,
      this.buildings,
      this.obstacles,
      this.lampPositions,
      this.maxAnisotropy
    );
    this.cityGroup.add(this.livingDetails.group);

    this.pedestrians = new PedestriansManager(
      this.cityBlocks,
      this.buildings,
      this.obstacles,
      this.roadLinesX,
      this.roadLinesZ
    );
    this.cityGroup.add(this.pedestrians.group);
  }

  public notifyPedestrianThreat(pos: THREE.Vector3, radius: number, duration = 3.8) {
    this.pedestrians?.notifyThreat(pos, radius, duration);
  }

  private initRoadNetworkAndBlocks() {
    this.roadLinesX = [
      { coord: -140, width: 15, lanesPerDir: 1, tier: 'street', hasMedian: false },
      { coord: -66, width: 38, lanesPerDir: 3, tier: 'boulevard', hasMedian: true },
      { coord: 12, width: 24, lanesPerDir: 2, tier: 'avenue', hasMedian: false },
      { coord: 90, width: 38, lanesPerDir: 3, tier: 'boulevard', hasMedian: true },
      { coord: 154, width: 15, lanesPerDir: 1, tier: 'street', hasMedian: false },
    ];
    this.roadLinesZ = [
      { coord: -142, width: 15, lanesPerDir: 1, tier: 'street', hasMedian: false },
      { coord: -72, width: 24, lanesPerDir: 2, tier: 'avenue', hasMedian: false },
      { coord: 10, width: 38, lanesPerDir: 3, tier: 'boulevard', hasMedian: true },
      { coord: 92, width: 24, lanesPerDir: 2, tier: 'avenue', hasMedian: false },
      { coord: 156, width: 15, lanesPerDir: 1, tier: 'street', hasMedian: false },
    ];
    this.streetLines = this.roadLinesX.map((r) => r.coord);

    const buildIntervals = (roads: RoadSpec[], minEdge: number, maxEdge: number) => {
      const spans: { min: number; max: number }[] = [];
      let cur = minEdge;
      for (const r of roads) {
        const rMin = r.coord - r.width / 2;
        if (rMin - cur >= 18) spans.push({ min: cur, max: rMin });
        cur = r.coord + r.width / 2;
      }
      if (maxEdge - cur >= 18) spans.push({ min: cur, max: maxEdge });
      return spans;
    };

    const xSpans = buildIntervals(this.roadLinesX, -203, 203);
    const zSpans = buildIntervals(this.roadLinesZ, -203, 203);

    this.cityBlocks = [];
    for (let xi = 0; xi < xSpans.length; xi++) {
      for (let zi = 0; zi < zSpans.length; zi++) {
        const xs = xSpans[xi];
        const zs = zSpans[zi];
        let kind: CityBlockMapData['kind'] = 'urban';
        if ((xi === 1 && zi === 2) || (xi === 1 && zi === 1) || (xi === 4 && zi === 3)) {
          kind = 'park';
        } else if (xi === 3 && zi === 3) {
          kind = 'plaza';
        } else if ((xi === 2 && zi === 1) || (xi === 4 && zi === 2)) {
          kind = 'market';
        }
        this.cityBlocks.push({
          xIdx: xi,
          zIdx: zi,
          minX: xs.min,
          maxX: xs.max,
          minZ: zs.min,
          maxZ: zs.max,
          cx: (xs.min + xs.max) * 0.5,
          cz: (zs.min + zs.max) * 0.5,
          w: xs.max - xs.min,
          d: zs.max - zs.min,
          kind,
        });
      }
    }
  }

  private getLaneOffsets(road: RoadSpec): number[] {
    if (road.lanesPerDir >= 3) return [4.5, 9.1, 13.6];
    if (road.lanesPerDir === 2) return [3.2, 7.6];
    return [3.2];
  }

  private createRoadTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Dark weathered Manhattan asphalt aggregate + oil stains (lane lines are placed per-road!)
    ctx.fillStyle = '#141820';
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 6500; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      ctx.fillStyle = i % 3 === 0 ? '#1d232e' : i % 3 === 1 ? '#0e1218' : '#232934';
      ctx.fillRect(x, y, 2, 2);
    }

    // Subtle asphalt repair patches & worn oil stains
    for (let p = 0; p < 7; p++) {
      const px = Math.random() * 420;
      const py = Math.random() * 420;
      const pw = 24 + Math.random() * 68;
      const ph = 18 + Math.random() * 52;
      ctx.fillStyle = p % 2 === 0 ? 'rgba(10, 12, 18, 0.58)' : 'rgba(30, 36, 46, 0.32)';
      ctx.fillRect(px, py, pw, ph);
      ctx.strokeStyle = 'rgba(6, 8, 12, 0.72)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px, py, pw, ph);
    }

    // Subtle asphalt tar crack seams & dark oil spots
    ctx.strokeStyle = 'rgba(8, 10, 14, 0.62)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 14; k++) {
      let sx = Math.random() * 512;
      let sy = Math.random() * 512;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      for (let s = 0; s < 6; s++) {
        sx += (Math.random() - 0.5) * 44;
        sy += (Math.random() - 0.5) * 44;
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(28, 28);
    tex.anisotropy = this.maxAnisotropy;
    return tex;
  }

  private createRoadBumpTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#828282';
    ctx.fillRect(0, 0, 512, 512);

    // Coarse asphalt aggregate pebble relief
    for (let i = 0; i < 6000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = i % 2 === 0 ? 156 : 102;
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Recessed tar seams & repair edges
    ctx.strokeStyle = '#383838';
    ctx.lineWidth = 2;
    for (let k = 0; k < 12; k++) {
      let sx = Math.random() * 512;
      let sy = Math.random() * 512;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      for (let s = 0; s < 5; s++) {
        sx += (Math.random() - 0.5) * 46;
        sy += (Math.random() - 0.5) * 46;
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(28, 28);
    tex.anisotropy = this.maxAnisotropy;
    return tex;
  }

  private configureCityTex(canvas: HTMLCanvasElement): THREE.CanvasTexture {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.maxAnisotropy;
    tex.needsUpdate = true;
    return tex;
  }

  private applyBoxFacadeUVs(
    geom: THREE.BoxGeometry,
    w: number,
    h: number,
    d: number,
    tileMeters = 18
  ) {
    const uv = geom.attributes.uv as THREE.BufferAttribute;
    const uX = Math.max(1, Math.round(d / tileMeters));
    const uZ = Math.max(1, Math.round(w / tileMeters));
    const vH = Math.max(1, Math.round(h / tileMeters));

    // Faces: 0:+X (d x h), 1:-X (d x h), 2:+Y, 3:-Y, 4:+Z (w x h), 5:-Z (w x h)
    for (let face = 0; face < 6; face++) {
      if (face === 2 || face === 3) continue;
      const uScale = face === 0 || face === 1 ? uX : uZ;
      const start = face * 4;
      for (let k = 0; k < 4; k++) {
        const idx = start + k;
        uv.setXY(idx, uv.getX(idx) * uScale, uv.getY(idx) * vH);
      }
    }
    uv.needsUpdate = true;
  }

  private applyCylinderFacadeUVs(
    geom: THREE.CylinderGeometry,
    radius: number,
    h: number,
    tileMeters = 18
  ) {
    const uv = geom.attributes.uv as THREE.BufferAttribute;
    const normal = geom.attributes.normal as THREE.BufferAttribute;
    const circum = Math.PI * 2 * radius;
    const uScale = Math.max(2, Math.round(circum / tileMeters));
    const vScale = Math.max(2, Math.round(h / tileMeters));

    for (let i = 0; i < uv.count; i++) {
      if (Math.abs(normal.getY(i)) < 0.5) {
        uv.setXY(i, uv.getX(i) * uScale, uv.getY(i) * vScale);
      }
    }
    uv.needsUpdate = true;
  }


  private createHelipadTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Non-slip dark asphalt roof deck
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 256, 256);

    // Yellow safety perimeter ring
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 105, 0, Math.PI * 2);
    ctx.stroke();

    // Red outer corner hazard stripes
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(10, 10, 30, 8);
    ctx.fillRect(216, 10, 30, 8);
    ctx.fillRect(10, 238, 30, 8);
    ctx.fillRect(216, 238, 30, 8);

    // Bold White "H" Landing Mark
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 100px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('H', 128, 130);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createWaterTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, 0, 512, 512);

    // Glistening ripples
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    for (let y = 10; y < 512; y += 24) {
      ctx.beginPath();
      for (let x = 0; x <= 512; x += 32) {
        const dy = Math.sin((x + y) * 0.05) * 6;
        if (x === 0) ctx.moveTo(x, y + dy);
        else ctx.lineTo(x, y + dy);
      }
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(16, 16);
    return tex;
  }

  private createWaterfrontAndPerimeter() {
    // Hudson & East River surrounding water plane
    const waterGeom = new THREE.PlaneGeometry(800, 800);
    const waterMat = new THREE.MeshStandardMaterial({
      map: this.waterTexture,
      roughness: 0.1,
      metalness: 0.8,
      color: 0x0284c7,
    });
    this.waterMesh = new THREE.Mesh(waterGeom, waterMat);
    this.waterMesh.rotation.x = -Math.PI / 2;
    this.waterMesh.position.y = -0.55;
    this.cityGroup.add(this.waterMesh);

    // Perimeter Manhattan Seawalls (Granite bulkheads with safety railings)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.8 });
    const railingMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.9, roughness: 0.3 });
    const limit = 206;
    const wallThick = 2.4;
    const wallHeight = 1.6;

    const createSeawallSegment = (x: number, z: number, w: number, d: number) => {
      const stone = new THREE.Mesh(new THREE.BoxGeometry(w, wallHeight, d), wallMat);
      stone.position.set(x, wallHeight / 2 - 0.2, z);
      this.cityGroup.add(stone);

      const rail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), railingMat);
      rail.position.set(x, wallHeight + 0.4, z);
      this.cityGroup.add(rail);
    };

    // North, South, East, West seawalls
    createSeawallSegment(0, -limit, limit * 2, wallThick);
    createSeawallSegment(0, limit, limit * 2, wallThick);
    createSeawallSegment(-limit, 0, wallThick, limit * 2);
    createSeawallSegment(limit, 0, wallThick, limit * 2);

    // --- SHINOBI HARBOR PIERS DISTRICT (4 Timber Cargo Piers with Instanced Pilings & Containers) ---
    const woodPierMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88, metalness: 0.08 });
    const containerRedMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.55, metalness: 0.35 });
    const containerTealMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.5, metalness: 0.4 });
    const containerDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.5 });
    const pilingMat = new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.92 });
    const beaconGlowMat = new THREE.MeshBasicMaterial({ color: 0x2dd4bf });

    const pierSpecs = [
      { cx: -85, cz: -limit - 23, w: 18, d: 46, isNS: true },
      { cx: 95, cz: -limit - 23, w: 18, d: 46, isNS: true },
      { cx: -limit - 23, cz: -85, w: 46, d: 18, isNS: false },
      { cx: -limit - 23, cz: 95, w: 46, d: 18, isNS: false },
    ];

    const pilingMatrices: THREE.Matrix4[] = [];
    const harborBeaconMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    for (let pi = 0; pi < pierSpecs.length; pi++) {
      const p = pierSpecs[pi];
      const deckH = 1.8;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(p.w, deckH, p.d), woodPierMat);
      deck.position.set(p.cx, deckH / 2 - 0.15, p.cz);
      deck.receiveShadow = true;
      this.cityGroup.add(deck);
      this.colliderMeshes.push(deck);

      const roofY = deckH - 0.15;
      this.buildings.push({
        box: new THREE.Box3(
          new THREE.Vector3(p.cx - p.w / 2, 0, p.cz - p.d / 2),
          new THREE.Vector3(p.cx + p.w / 2, roofY, p.cz + p.d / 2)
        ),
        center: new THREE.Vector3(p.cx, roofY / 2, p.cz),
        width: p.w,
        height: roofY,
        depth: p.d,
        roofY,
        type: 'deco',
        district: 'harbor_pier',
      });

      // Collect piling & beacon transforms for InstancedMesh
      const stepAlong = 10;
      const halfSpan = (p.isNS ? p.d : p.w) * 0.44;
      const sideOffset = (p.isNS ? p.w : p.d) * 0.45;
      for (let off = -halfSpan; off <= halfSpan + 0.1; off += stepAlong) {
        for (const s of [-1, 1]) {
          const px = p.isNS ? p.cx + s * sideOffset : p.cx + off;
          const pz = p.isNS ? p.cz + off : p.cz + s * sideOffset;
          dummy.position.set(px, 0.3, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          pilingMatrices.push(dummy.matrix.clone());

          if (Math.abs(off) > halfSpan - 1.5) {
            dummy.position.set(px, roofY + 1.05, pz);
            dummy.updateMatrix();
            harborBeaconMatrices.push(dummy.matrix.clone());
          }
        }
      }

      // Vaultable Kurogane Cargo Shipping Containers on Pier
      const containerOffsets = p.isNS ? [-10, 12] : [-12, 10];
      containerOffsets.forEach((cOff, ci) => {
        const cw = p.isNS ? 3.2 : 7.8;
        const cd = p.isNS ? 7.8 : 3.2;
        const ch = 2.65;
        const cx = p.cx + (p.isNS ? (ci % 2 === 0 ? -3.4 : 3.4) : cOff);
        const cz = p.cz + (p.isNS ? cOff : (ci % 2 === 0 ? -3.4 : 3.4));
        const cMat = (pi + ci) % 3 === 0 ? containerRedMat : (pi + ci) % 3 === 1 ? containerTealMat : containerDarkMat;
        const cont = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), cMat);
        cont.position.set(cx, roofY + ch / 2, cz);
        cont.castShadow = true;
        cont.receiveShadow = true;
        this.cityGroup.add(cont);
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(cx - cw / 2, roofY, cz - cd / 2),
            new THREE.Vector3(cx + cw / 2, roofY + ch, cz + cd / 2)
          )
        );
      });
    }

    if (pilingMatrices.length > 0) {
      const pilingMesh = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.28, 0.32, 3.6, 8),
        pilingMat,
        pilingMatrices.length
      );
      pilingMatrices.forEach((m, idx) => pilingMesh.setMatrixAt(idx, m));
      pilingMesh.instanceMatrix.needsUpdate = true;
      pilingMesh.computeBoundingSphere();
      this.cityGroup.add(pilingMesh);
    }

    if (harborBeaconMatrices.length > 0) {
      const beaconInst = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.26, 8, 8),
        beaconGlowMat,
        harborBeaconMatrices.length
      );
      harborBeaconMatrices.forEach((m, idx) => beaconInst.setMatrixAt(idx, m));
      beaconInst.instanceMatrix.needsUpdate = true;
      beaconInst.computeBoundingSphere();
      this.cityGroup.add(beaconInst);
    }
  }

  private createRoofTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Non-reflective dark slate rooftop base
    ctx.fillStyle = '#1e2433';
    ctx.fillRect(0, 0, 512, 512);

    // Fine gravel speckles
    for (let i = 0; i < 5000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.5 ? '#334155' : '#0f172a';
      ctx.fillRect(x, y, 2, 2);
    }

    // Tar waterproofing expansion grid seams
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 4;
    for (let y = 0; y < 512; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }
    for (let x = 0; x < 512; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 512);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 4);
    return tex;
  }

  private createGroundAndRoads(): THREE.Mesh {
    const geom = new THREE.PlaneGeometry(this.citySize * 1.6, this.citySize * 1.6);
    this.groundRoadMat = new THREE.MeshStandardMaterial({
      map: this.roadTexture,
      bumpMap: this.roadBumpTexture,
      bumpScale: 0.038,
      roughnessMap: CityLivingDetails.createWetAsphaltRoughnessMap(this.maxAnisotropy),
      roughness: 0.85,
      metalness: 0.24,
      envMapIntensity: 1.45,
    });
    const mesh = new THREE.Mesh(geom, this.groundRoadMat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    return mesh;
  }

  private createRoadSurfaceMarkings() {
    const whitePaintMatrices: THREE.Matrix4[] = [];
    const yellowPaintMatrices: THREE.Matrix4[] = [];
    const medianMatrices: THREE.Matrix4[] = [];
    const medianCapMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const addRect = (target: THREE.Matrix4[], x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      target.push(dummy.matrix.clone());
    };

    const isInsideCrossRoad = (coord: number, crossRoads: RoadSpec[], pad = 0.5) => {
      for (const cr of crossRoads) {
        if (Math.abs(coord - cr.coord) < cr.width * 0.5 + pad) return true;
      }
      return false;
    };

    // Build longitudinal segments between intersections for clean medians, yellow centerlines, and dashed lanes
    const buildSegments = (crossRoads: RoadSpec[], minE: number, maxE: number) => {
      const segs: { start: number; end: number }[] = [];
      let cur = minE;
      for (const cr of crossRoads) {
        const end = cr.coord - cr.width * 0.5 - 1.2;
        if (end - cur > 4) segs.push({ start: cur, end });
        cur = cr.coord + cr.width * 0.5 + 1.2;
      }
      if (maxE - cur > 4) segs.push({ start: cur, end: maxE });
      return segs;
    };

    const zSegs = buildSegments(this.roadLinesZ, -202, 202);
    const xSegs = buildSegments(this.roadLinesX, -202, 202);

    // 1. North-South Roads (along Z, positioned at road.coord along X)
    for (const r of this.roadLinesX) {
      for (const seg of zSegs) {
        const segLen = seg.end - seg.start;
        const midZ = (seg.start + seg.end) * 0.5;
        if (r.hasMedian) {
          addRect(medianMatrices, r.coord, 0.09, midZ, 2.5, 0.18, segLen);
          addRect(medianCapMatrices, r.coord, 0.2, midZ, 2.2, 0.06, segLen - 0.6);
          addRect(yellowPaintMatrices, r.coord - 1.45, 0.02, midZ, 0.16, 0.02, segLen);
          addRect(yellowPaintMatrices, r.coord + 1.45, 0.02, midZ, 0.16, 0.02, segLen);
        } else {
          addRect(yellowPaintMatrices, r.coord - 0.16, 0.02, midZ, 0.14, 0.02, segLen);
          addRect(yellowPaintMatrices, r.coord + 0.16, 0.02, midZ, 0.14, 0.02, segLen);
        }

        // Dashed lane dividers for 4-lane (2/dir) and 6-lane (3/dir)
        const offsets = this.getLaneOffsets(r);
        for (let i = 0; i < offsets.length - 1; i++) {
          const dividerOffset = (offsets[i] + offsets[i + 1]) * 0.5;
          for (let dz = seg.start + 3; dz < seg.end - 3; dz += 7.5) {
            addRect(whitePaintMatrices, r.coord + dividerOffset, 0.02, dz, 0.18, 0.02, 3.2);
            addRect(whitePaintMatrices, r.coord - dividerOffset, 0.02, dz, 0.18, 0.02, 3.2);
          }
        }
      }

      // Crosswalks before each cross-road intersection
      for (const cr of this.roadLinesZ) {
        for (const side of [-1, 1]) {
          const cwZ = cr.coord + side * (cr.width * 0.5 + 1.8);
          for (let lx = -r.width * 0.43; lx <= r.width * 0.43; lx += 1.65) {
            if (r.hasMedian && Math.abs(lx) < 1.65) continue;
            addRect(whitePaintMatrices, r.coord + lx, 0.022, cwZ, 0.72, 0.02, 2.8);
          }
        }
      }
    }

    // 2. East-West Roads (along X, positioned at road.coord along Z)
    for (const r of this.roadLinesZ) {
      for (const seg of xSegs) {
        const segLen = seg.end - seg.start;
        const midX = (seg.start + seg.end) * 0.5;
        if (r.hasMedian) {
          addRect(medianMatrices, midX, 0.09, r.coord, segLen, 0.18, 2.5);
          addRect(medianCapMatrices, midX, 0.2, r.coord, segLen - 0.6, 0.06, 2.2);
          addRect(yellowPaintMatrices, midX, 0.02, r.coord - 1.45, segLen, 0.02, 0.16);
          addRect(yellowPaintMatrices, midX, 0.02, r.coord + 1.45, segLen, 0.02, 0.16);
        } else {
          addRect(yellowPaintMatrices, midX, 0.02, r.coord - 0.16, segLen, 0.02, 0.14);
          addRect(yellowPaintMatrices, midX, 0.02, r.coord + 0.16, segLen, 0.02, 0.14);
        }

        const offsets = this.getLaneOffsets(r);
        for (let i = 0; i < offsets.length - 1; i++) {
          const dividerOffset = (offsets[i] + offsets[i + 1]) * 0.5;
          for (let dx = seg.start + 3; dx < seg.end - 3; dx += 7.5) {
            if (isInsideCrossRoad(dx, this.roadLinesX, 0.5)) continue;
            addRect(whitePaintMatrices, dx, 0.02, r.coord + dividerOffset, 3.2, 0.02, 0.18);
            addRect(whitePaintMatrices, dx, 0.02, r.coord - dividerOffset, 3.2, 0.02, 0.18);
          }
        }
      }

      for (const cr of this.roadLinesX) {
        for (const side of [-1, 1]) {
          const cwX = cr.coord + side * (cr.width * 0.5 + 1.8);
          for (let lz = -r.width * 0.43; lz <= r.width * 0.43; lz += 1.65) {
            if (r.hasMedian && Math.abs(lz) < 1.65) continue;
            addRect(whitePaintMatrices, cwX, 0.022, r.coord + lz, 2.8, 0.02, 0.72);
          }
        }
      }
    }

    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    if (whitePaintMatrices.length > 0) {
      const whiteInst = new THREE.InstancedMesh(
        unitBox,
        new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.72 }),
        whitePaintMatrices.length
      );
      whitePaintMatrices.forEach((m, i) => whiteInst.setMatrixAt(i, m));
      whiteInst.instanceMatrix.needsUpdate = true;
      whiteInst.receiveShadow = true;
      this.cityGroup.add(whiteInst);
    }

    if (yellowPaintMatrices.length > 0) {
      const yellowInst = new THREE.InstancedMesh(
        unitBox,
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 }),
        yellowPaintMatrices.length
      );
      yellowPaintMatrices.forEach((m, i) => yellowInst.setMatrixAt(i, m));
      yellowInst.instanceMatrix.needsUpdate = true;
      yellowInst.receiveShadow = true;
      this.cityGroup.add(yellowInst);
    }

    if (medianMatrices.length > 0) {
      const medInst = new THREE.InstancedMesh(
        unitBox,
        new THREE.MeshStandardMaterial({ color: 0x4b515a, roughness: 0.92 }),
        medianMatrices.length
      );
      medianMatrices.forEach((m, i) => medInst.setMatrixAt(i, m));
      medInst.instanceMatrix.needsUpdate = true;
      medInst.receiveShadow = true;
      this.cityGroup.add(medInst);
    }

    if (medianCapMatrices.length > 0) {
      const capInst = new THREE.InstancedMesh(
        unitBox,
        new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.95 }),
        medianCapMatrices.length
      );
      medianCapMatrices.forEach((m, i) => capInst.setMatrixAt(i, m));
      capInst.instanceMatrix.needsUpdate = true;
      capInst.receiveShadow = true;
      this.cityGroup.add(capInst);
    }
  }

  private generateSkyscrapers() {
    const blockSize = 62;
    const streetWidth = 26;
    const step = blockSize + streetWidth;
    const half = this.citySize / 2;

    const { archetypes, facadeMaterials, blankWallMaterials, storefrontStyles, roofMaterials } =
      this.archAssets;

    const materials = {
      helipad: new THREE.MeshStandardMaterial({
        map: this.helipadTexture,
        roughness: 0.65,
      }),
      roof: roofMaterials.tarGravel,
      concreteDeck: roofMaterials.concreteDeck,
      slateRoof: roofMaterials.slateTile,
      copperRoof: roofMaterials.copperPatina,
      clayRoof: roofMaterials.terracottaClay,
      corrugatedRoof: roofMaterials.corrugatedRoof,
      sidewalk: new THREE.MeshStandardMaterial({
        color: 0x6b7075,
        roughness: 0.92,
        metalness: 0.04,
      }),
      curbTrim: new THREE.MeshStandardMaterial({
        color: 0x4b4f54,
        roughness: 0.95,
      }),
      doghouse: new THREE.MeshStandardMaterial({
        color: 0x3f434a,
        roughness: 0.85,
        metalness: 0.15,
      }),
      chimneyBrick: new THREE.MeshStandardMaterial({
        color: 0x6b2f24,
        roughness: 0.9,
        metalness: 0.05,
      }),
      parapet: new THREE.MeshStandardMaterial({
        color: 0x2d323a,
        roughness: 0.85,
        metalness: 0.15,
      }),
      waterTowerWood: new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.85,
      }),
      metal: new THREE.MeshStandardMaterial({
        color: 0x8d96a0,
        roughness: 0.38,
        metalness: 0.82,
      }),
      darkIron: new THREE.MeshStandardMaterial({
        color: 0x181c22,
        roughness: 0.55,
        metalness: 0.72,
      }),
      steelBridge: new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.42,
        metalness: 0.78,
      }),
      bridgeGlass: new THREE.MeshStandardMaterial({
        color: 0x0c4a6e,
        emissive: 0x0284c7,
        emissiveIntensity: 0.35,
        roughness: 0.18,
        metalness: 0.65,
        transparent: true,
        opacity: 0.72,
      }),
    };

    const createSignTex = (text: string, bgColor: string, textColor: string) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, 512, 128);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.strokeRect(6, 6, 500, 116);
      ctx.fillStyle = textColor;
      ctx.font = 'bold 48px Tektur, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, 256, 64);
      return this.configureCityTex(c);
    };

    const cityNewsMat = new THREE.MeshBasicMaterial({
      map: createSignTex('KUROGANE HEAVY IND.', '#991b1b', '#fef08a'),
    });
    const corporateTowerMat = new THREE.MeshBasicMaterial({
      map: createSignTex('GENTEK BIO-SYSTEMS', '#0369a1', '#ffffff'),
    });

    // InstancedMesh transform collectors
    const acMiniMatrices: THREE.Matrix4[] = [];
    const wallACMatrices: THREE.Matrix4[] = [];
    const conduitMatrices: THREE.Matrix4[] = [];
    const dishMatrices: THREE.Matrix4[] = [];
    const bollardMatrices: THREE.Matrix4[] = [];
    const plinthMatrices: THREE.Matrix4[] = [];
    const drainpipeMatrices: THREE.Matrix4[] = [];
    const curbMatrices: THREE.Matrix4[] = [];
    const alleyTrashMatrices: THREE.Matrix4[] = [];
    const alleyPalletMatrices: THREE.Matrix4[] = [];
    const alleyPuddleMatrices: THREE.Matrix4[] = [];
    const corniceInstances: { matrix: THREE.Matrix4; color: number }[] = [];
    const fireBalconyMatrices: THREE.Matrix4[] = [];
    const fireRailMatrices: THREE.Matrix4[] = [];
    const fireLadderMatrices: THREE.Matrix4[] = [];
    const sakuraTrunkMatrices: THREE.Matrix4[] = [];
    const sakuraCanopyMatrices: THREE.Matrix4[] = [];
    const marketLanternWarmMatrices: THREE.Matrix4[] = [];
    const marketLanternRedMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();

    const vermilionMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45, metalness: 0.15 });
    const shrineSlateMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75, metalness: 0.2 });
    const shrineWoodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    const courtyardStoneMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.9 });
    const mossGardenMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.95 });
    const toroGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const solarPanelMat = new THREE.MeshStandardMaterial({ color: 0x0f2744, metalness: 0.85, roughness: 0.15 });
    const beaconRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const beaconAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const cyanGlowMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });

    // Street-level Storefront Skirt + Granite Kickplate + Overhanging Awnings helper
    const addStreetStorefront = (bx: number, bz: number, bw: number, bd: number, awningEverySide = true) => {
      const storeH = 4.2;
      const baseBottom = 0.22;
      const sfStyle = storefrontStyles[Math.floor(Math.random() * storefrontStyles.length)];
      const sfGeom = new THREE.BoxGeometry(bw + 0.16, storeH, bd + 0.16);
      this.applyBoxFacadeUVs(sfGeom, bw + 0.16, storeH, bd + 0.16, 12);
      const sfMesh = new THREE.Mesh(sfGeom, [
        sfStyle.mat,
        sfStyle.mat,
        materials.parapet,
        materials.parapet,
        sfStyle.mat,
        sfStyle.mat,
      ]);
      sfMesh.position.set(bx, baseBottom + storeH / 2, bz);
      this.cityGroup.add(sfMesh);

      // Grounded stone kickplate & fascia cornice trim
      dummy.position.set(bx, baseBottom + 0.22, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(bw + 0.34, 0.72, bd + 0.34);
      dummy.updateMatrix();
      plinthMatrices.push(dummy.matrix.clone());

      dummy.position.set(bx, baseBottom + storeH + 0.12, bz);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(bw + 0.44, 0.42, bd + 0.44);
      dummy.updateMatrix();
      plinthMatrices.push(dummy.matrix.clone());

      if (!sfStyle.hasCanopy) return;
      const awningMat = new THREE.MeshStandardMaterial({
        color: sfStyle.awningColor,
        roughness: 0.55,
        metalness: 0.2,
      });

      const addAwning = (ax: number, az: number, aw: number, ad: number, tiltX: number, tiltZ: number) => {
        const awMesh = new THREE.Mesh(new THREE.BoxGeometry(aw, 0.16, ad), awningMat);
        awMesh.position.set(ax, baseBottom + storeH + 0.04, az);
        awMesh.rotation.set(tiltX, 0, tiltZ);
        this.cityGroup.add(awMesh);
      };

      addAwning(bx, bz + bd / 2 + 0.78, bw * 0.76, 1.35, 0.24, 0);
      addAwning(bx, bz - bd / 2 - 0.78, bw * 0.76, 1.35, -0.24, 0);
      if (awningEverySide) {
        addAwning(bx + bw / 2 + 0.78, bz, 1.35, bd * 0.76, 0, -0.24);
        addAwning(bx - bw / 2 - 0.78, bz, 1.35, bd * 0.76, 0, 0.24);
      }
    };

    // Helper: Add protruding perimeter parapet + corner bollards
    const addFlatParapet = (
      activeRoofX: number,
      activeRoofZ: number,
      activeRoofW: number,
      activeRoofD: number,
      activeRoofY: number,
      roofSurfaceMat: THREE.MeshStandardMaterial,
      parapetH = 1.05
    ) => {
      const roofSlab = new THREE.Mesh(
        new THREE.BoxGeometry(activeRoofW + 0.25, 0.42, activeRoofD + 0.25),
        roofSurfaceMat
      );
      roofSlab.position.set(activeRoofX, activeRoofY - 0.2, activeRoofZ);
      roofSlab.receiveShadow = true;
      this.cityGroup.add(roofSlab);

      const parapetThick = 0.55;
      const nsGeom = new THREE.BoxGeometry(activeRoofW, parapetH, parapetThick);
      const pNorth = new THREE.Mesh(nsGeom, materials.parapet);
      pNorth.position.set(activeRoofX, activeRoofY + parapetH / 2, activeRoofZ - activeRoofD / 2 + parapetThick / 2);
      this.cityGroup.add(pNorth);

      const pSouth = new THREE.Mesh(nsGeom, materials.parapet);
      pSouth.position.set(activeRoofX, activeRoofY + parapetH / 2, activeRoofZ + activeRoofD / 2 - parapetThick / 2);
      this.cityGroup.add(pSouth);

      const ewGeom = new THREE.BoxGeometry(parapetThick, parapetH, Math.max(1, activeRoofD - parapetThick * 2));
      const pWest = new THREE.Mesh(ewGeom, materials.parapet);
      pWest.position.set(activeRoofX - activeRoofW / 2 + parapetThick / 2, activeRoofY + parapetH / 2, activeRoofZ);
      this.cityGroup.add(pWest);

      const pEast = new THREE.Mesh(ewGeom, materials.parapet);
      pEast.position.set(activeRoofX + activeRoofW / 2 - parapetThick / 2, activeRoofY + parapetH / 2, activeRoofZ);
      this.cityGroup.add(pEast);

      for (const [bx, bz] of [
        [activeRoofX - activeRoofW / 2 + 0.45, activeRoofZ - activeRoofD / 2 + 0.45],
        [activeRoofX + activeRoofW / 2 - 0.45, activeRoofZ - activeRoofD / 2 + 0.45],
        [activeRoofX - activeRoofW / 2 + 0.45, activeRoofZ + activeRoofD / 2 - 0.45],
        [activeRoofX + activeRoofW / 2 - 0.45, activeRoofZ + activeRoofD / 2 - 0.45],
      ]) {
        dummy.position.set(bx, activeRoofY + parapetH + 0.2, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bollardMatrices.push(dummy.matrix.clone());
      }
    };

    const addWaterTower = (wx: number, wy: number, wz: number) => {
      const tower = new THREE.Group();
      tower.position.set(wx, wy, wz);
      for (const [lx, lz] of [[-1.35, -1.35], [1.35, -1.35], [-1.35, 1.35], [1.35, 1.35]]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 3.8, 4), materials.darkIron);
        leg.position.set(lx, 1.9, lz);
        tower.add(leg);
      }
      const strut = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.12, 2.9), materials.darkIron);
      strut.position.y = 1.9;
      tower.add(strut);
      const vat = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 4.4, 14), materials.waterTowerWood);
      vat.position.y = 5.8;
      tower.add(vat);
      for (const hy of [4.2, 5.8, 7.4]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(2.34, 0.05, 4, 14), materials.darkIron);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.y = hy;
        tower.add(hoop);
      }
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.7, 2.0, 14), materials.slateRoof);
      cap.position.y = 8.9;
      tower.add(cap);
      this.cityGroup.add(tower);
      this.obstacles.push(
        new THREE.Box3(
          new THREE.Vector3(wx - 1.7, wy, wz - 1.7),
          new THREE.Vector3(wx + 1.7, wy + 8.9, wz + 1.7)
        )
      );
    };

    const addBulkhead = (bx: number, by: number, bz: number, bw = 4.2, bh = 3.0, bd = 4.2) => {
      const doghouse = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), materials.doghouse);
      doghouse.position.set(bx, by + bh / 2, bz);
      this.cityGroup.add(doghouse);
      this.obstacles.push(
        new THREE.Box3(
          new THREE.Vector3(bx - bw / 2 - 0.1, by, bz - bd / 2 - 0.1),
          new THREE.Vector3(bx + bw / 2 + 0.1, by + bh + 0.2, bz + bd / 2 + 0.1)
        )
      );
      const cap = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.35, 0.22, bd + 0.35), materials.parapet);
      cap.position.set(bx, by + bh + 0.11, bz);
      this.cityGroup.add(cap);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(1.4, Math.min(2.1, bh - 0.4)), materials.metal);
      door.position.set(bx, by + 1.1, bz + bd / 2 + 0.03);
      this.cityGroup.add(door);
    };

    const addHvacFanUnit = (hx: number, hy: number, hz: number) => {
      const hvac = new THREE.Group();
      hvac.position.set(hx, hy + 1.15, hz);
      const hvacBox = new THREE.Mesh(new THREE.BoxGeometry(3.8, 2.3, 3.8), materials.metal);
      hvac.add(hvacBox);
      const cowl = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.3, 14), materials.darkIron);
      cowl.position.y = 1.3;
      hvac.add(cowl);
      const fan = new THREE.Group();
      fan.position.y = 1.34;
      for (let f = 0; f < 4; f++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.04, 0.24), materials.metal);
        blade.rotation.y = (f * Math.PI) / 2;
        fan.add(blade);
      }
      hvac.add(fan);
      this.fans.push(fan as any);
      this.cityGroup.add(hvac);
      this.obstacles.push(
        new THREE.Box3(
          new THREE.Vector3(hx - 2.0, hy, hz - 2.0),
          new THREE.Vector3(hx + 2.0, hy + 2.4, hz + 2.0)
        )
      );
    };

    // Rooftop detail builder supporting 18 distinct architectural roof styles
    const addRooftopDetails = (
      activeRoofX: number,
      activeRoofZ: number,
      activeRoofW: number,
      activeRoofD: number,
      activeRoofY: number,
      spec: BuildingArchetypeSpec
    ): { walkableUpperRoof?: boolean } => {
      const style: RoofStyle = spec.roofStyle;
      const minDim = Math.min(activeRoofW, activeRoofD);

      if (style === 'mansard') {
        // Sloped French slate mansard crown with flat walkable upper deck & dormer caps
        const crownH = 2.8;
        const mansard = new THREE.Mesh(
          new THREE.CylinderGeometry(0.56, 0.74, crownH, 4),
          materials.slateRoof
        );
        mansard.rotation.y = Math.PI / 4;
        mansard.scale.set(activeRoofW, 1, activeRoofD);
        mansard.position.set(activeRoofX, activeRoofY + crownH / 2, activeRoofZ);
        mansard.castShadow = true;
        mansard.receiveShadow = true;
        this.cityGroup.add(mansard);

        const deckW = activeRoofW * 0.74;
        const deckD = activeRoofD * 0.74;
        const deckCap = new THREE.Mesh(new THREE.BoxGeometry(deckW, 0.25, deckD), materials.roof);
        deckCap.position.set(activeRoofX, activeRoofY + crownH - 0.1, activeRoofZ);
        this.cityGroup.add(deckCap);

        // Projecting dormer window caps on front & back slopes
        const dormerCount = Math.max(2, Math.floor(activeRoofW / 6));
        for (let d = 0; d < dormerCount; d++) {
          const dx = activeRoofX - activeRoofW * 0.32 + (d / Math.max(1, dormerCount - 1)) * activeRoofW * 0.64;
          for (const side of [-1, 1]) {
            const dormer = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 1.2), materials.doghouse);
            dormer.position.set(dx, activeRoofY + 1.2, activeRoofZ + side * (activeRoofD * 0.44));
            this.cityGroup.add(dormer);
          }
        }

        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(activeRoofX - deckW / 2, activeRoofY, activeRoofZ - deckD / 2),
            new THREE.Vector3(activeRoofX + deckW / 2, activeRoofY + crownH, activeRoofZ + deckD / 2)
          )
        );
        return {};
      }

      if (style === 'pitched_gable' || style === 'pitched_truss') {
        addFlatParapet(activeRoofX, activeRoofZ, activeRoofW, activeRoofD, activeRoofY, materials.slateRoof, 0.7);
        const ridgeH = Math.min(4.8, minDim * 0.22);
        const isAlongZ = activeRoofD >= activeRoofW;
        const spanW = isAlongZ ? activeRoofW * 0.78 : activeRoofD * 0.78;
        const spanL = isAlongZ ? activeRoofD * 0.82 : activeRoofW * 0.82;
        const gableGeom = new THREE.CylinderGeometry(spanW * 0.56, spanW * 0.56, spanL, 3);
        const gable = new THREE.Mesh(
          gableGeom,
          style === 'pitched_truss' ? materials.corrugatedRoof : materials.slateRoof
        );
        if (isAlongZ) {
          gable.rotation.x = Math.PI / 2;
        } else {
          gable.rotation.z = Math.PI / 2;
        }
        gable.scale.set(1, 1, ridgeH / (spanW * 0.56));
        gable.position.set(activeRoofX, activeRoofY + ridgeH * 0.35, activeRoofZ);
        gable.castShadow = true;
        this.cityGroup.add(gable);

        // Stepped walkable ridge Box3 colliders (prevents clipping inside gable slope)
        const boxW = isAlongZ ? spanW * 0.82 : spanL;
        const boxD = isAlongZ ? spanL : spanW * 0.82;
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(activeRoofX - boxW / 2, activeRoofY, activeRoofZ - boxD / 2),
            new THREE.Vector3(activeRoofX + boxW / 2, activeRoofY + ridgeH * 0.72, activeRoofZ + boxD / 2)
          )
        );
        if (style === 'pitched_truss') {
          const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.8, 4.5, 10), materials.darkIron);
          stack.position.set(activeRoofX + activeRoofW * 0.25, activeRoofY + 2.25, activeRoofZ);
          this.cityGroup.add(stack);
        }
        return {};
      }

      if (style === 'sawtooth') {
        addFlatParapet(activeRoofX, activeRoofZ, activeRoofW, activeRoofD, activeRoofY, materials.corrugatedRoof, 0.8);
        const bays = 3;
        const bayD = (activeRoofD * 0.76) / bays;
        const bayW = activeRoofW * 0.78;
        for (let i = 0; i < bays; i++) {
          const bz = activeRoofZ - activeRoofD * 0.38 + (i + 0.5) * bayD;
          const tooth = new THREE.Mesh(new THREE.BoxGeometry(bayW, 2.2, bayD * 0.85), materials.corrugatedRoof);
          tooth.rotation.x = 0.28;
          tooth.position.set(activeRoofX, activeRoofY + 1.25, bz);
          this.cityGroup.add(tooth);
          this.obstacles.push(
            new THREE.Box3(
              new THREE.Vector3(activeRoofX - bayW / 2, activeRoofY, bz - bayD * 0.42),
              new THREE.Vector3(activeRoofX + bayW / 2, activeRoofY + 2.35, bz + bayD * 0.42)
            )
          );
        }
        if (minDim >= 18) {
          addWaterTower(activeRoofX + activeRoofW * 0.32, activeRoofY, activeRoofZ - activeRoofD * 0.32);
        }
        return {};
      }

      if (style === 'barrel_vault') {
        addFlatParapet(activeRoofX, activeRoofZ, activeRoofW, activeRoofD, activeRoofY, materials.concreteDeck, 0.75);
        const isAlongZ = activeRoofD >= activeRoofW;
        const spanW = isAlongZ ? activeRoofW * 0.74 : activeRoofD * 0.74;
        const spanL = isAlongZ ? activeRoofD * 0.82 : activeRoofW * 0.82;
        const vault = new THREE.Mesh(
          new THREE.CylinderGeometry(spanW / 2, spanW / 2, spanL, 14, 1, false, 0, Math.PI),
          materials.corrugatedRoof
        );
        if (isAlongZ) {
          vault.rotation.x = Math.PI / 2;
          vault.rotation.z = -Math.PI / 2;
        } else {
          vault.rotation.z = Math.PI / 2;
        }
        vault.scale.set(1, 1, 0.48);
        vault.position.set(activeRoofX, activeRoofY, activeRoofZ);
        this.cityGroup.add(vault);
        const vaultH = (spanW / 2) * 0.48;
        const bw = isAlongZ ? spanW * 0.84 : spanL;
        const bd = isAlongZ ? spanL : spanW * 0.84;
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(activeRoofX - bw / 2, activeRoofY, activeRoofZ - bd / 2),
            new THREE.Vector3(activeRoofX + bw / 2, activeRoofY + vaultH, activeRoofZ + bd / 2)
          )
        );
        return {};
      }

      if (style === 'dome_cupola') {
        addFlatParapet(activeRoofX, activeRoofZ, activeRoofW, activeRoofD, activeRoofY, materials.concreteDeck, 1.15);
        const drumR = Math.min(7.2, minDim * 0.28);
        const drumH = 2.8;
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(drumR, drumR + 0.4, drumH, 8), materials.doghouse);
        drum.position.set(activeRoofX, activeRoofY + drumH / 2, activeRoofZ);
        this.cityGroup.add(drum);
        const dome = new THREE.Mesh(
          new THREE.SphereGeometry(drumR * 0.94, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          materials.copperRoof
        );
        dome.position.set(activeRoofX, activeRoofY + drumH, activeRoofZ);
        this.cityGroup.add(dome);
        const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.1, 2.0, 8), materials.metal);
        lantern.position.set(activeRoofX, activeRoofY + drumH + drumR * 0.94 + 0.8, activeRoofZ);
        this.cityGroup.add(lantern);
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(activeRoofX - drumR, activeRoofY, activeRoofZ - drumR),
            new THREE.Vector3(activeRoofX + drumR, activeRoofY + drumH + drumR * 0.72, activeRoofZ + drumR)
          )
        );
        return {};
      }

      if (style === 'hipped_overhang' || style === 'pyramid_crown') {
        const capH = style === 'pyramid_crown' ? 5.2 : 3.4;
        const capMat = style === 'pyramid_crown' ? materials.copperRoof : materials.clayRoof;
        const overhangScale = style === 'hipped_overhang' ? 1.08 : 0.92;
        const pyr = new THREE.Mesh(new THREE.ConeGeometry(0.72, capH, 4), capMat);
        pyr.rotation.y = Math.PI / 4;
        pyr.scale.set(activeRoofW * overhangScale, 1, activeRoofD * overhangScale);
        pyr.position.set(activeRoofX, activeRoofY + capH / 2, activeRoofZ);
        pyr.castShadow = true;
        this.cityGroup.add(pyr);

        const colW = activeRoofW * 0.64;
        const colD = activeRoofD * 0.64;
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(activeRoofX - colW / 2, activeRoofY, activeRoofZ - colD / 2),
            new THREE.Vector3(activeRoofX + colW / 2, activeRoofY + capH * 0.68, activeRoofZ + colD / 2)
          )
        );
        if (style === 'pyramid_crown') {
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 8), beaconRedMat);
          beacon.position.set(activeRoofX, activeRoofY + capH + 0.4, activeRoofZ);
          this.cityGroup.add(beacon);
          this.beacons.push(beacon);
        }
        return {};
      }

      if (style === 'pagoda_eaves') {
        addFlatParapet(activeRoofX, activeRoofZ, activeRoofW, activeRoofD, activeRoofY, materials.slateRoof, 0.75);
        const eave1 = new THREE.Mesh(new THREE.BoxGeometry(activeRoofW + 2.2, 0.4, activeRoofD + 2.2), materials.slateRoof);
        eave1.position.set(activeRoofX, activeRoofY - 0.1, activeRoofZ);
        this.cityGroup.add(eave1);
        const capH = 2.4;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(0.65, capH, 4), materials.slateRoof);
        cap.rotation.y = Math.PI / 4;
        cap.scale.set(activeRoofW * 0.76, 1, activeRoofD * 0.76);
        cap.position.set(activeRoofX, activeRoofY + capH / 2, activeRoofZ);
        this.cityGroup.add(cap);
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(activeRoofX - activeRoofW * 0.3, activeRoofY, activeRoofZ - activeRoofD * 0.3),
            new THREE.Vector3(activeRoofX + activeRoofW * 0.3, activeRoofY + capH * 0.7, activeRoofZ + activeRoofD * 0.3)
          )
        );
        return {};
      }

      // Walkable flat / terraced roofs (with rich, archetype-specific equipment)
      const deckMat =
        style === 'flat_mechanical' || style === 'flat_tankhouse' || style === 'helipad' || style === 'flat_aerials'
          ? materials.concreteDeck
          : materials.roof;
      addFlatParapet(activeRoofX, activeRoofZ, activeRoofW, activeRoofD, activeRoofY, deckMat, 1.05);

      if (style === 'helipad' || style === 'terrace_spire') {
        if (minDim >= 20) {
          const pad = new THREE.Mesh(new THREE.CylinderGeometry(8.0, 8.0, 0.24, 24), materials.helipad);
          pad.position.set(activeRoofX, activeRoofY + 0.13, activeRoofZ);
          pad.receiveShadow = true;
          this.cityGroup.add(pad);
        }
        if (style === 'terrace_spire') {
          // Perimeter moss planter beds & timber pergola edge
          for (const side of [-1, 1]) {
            const planter = new THREE.Mesh(new THREE.BoxGeometry(activeRoofW * 0.65, 0.65, 2.2), mossGardenMat);
            planter.position.set(activeRoofX, activeRoofY + 0.32, activeRoofZ + side * (activeRoofD * 0.38));
            this.cityGroup.add(planter);
          }
          const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.65, 22, 8), materials.metal);
          antenna.position.set(activeRoofX + activeRoofW * 0.28, activeRoofY + 11, activeRoofZ + activeRoofD * 0.28);
          this.cityGroup.add(antenna);
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.52, 8, 8), beaconRedMat);
          beacon.position.set(activeRoofX + activeRoofW * 0.28, activeRoofY + 22, activeRoofZ + activeRoofD * 0.28);
          this.cityGroup.add(beacon);
          this.beacons.push(beacon);
        } else if (minDim >= 18) {
          addBulkhead(activeRoofX - activeRoofW * 0.3, activeRoofY, activeRoofZ - activeRoofD * 0.3, 4.0, 2.8, 4.0);
        }
        return {};
      }

      if (style === 'deco_crown') {
        addBulkhead(activeRoofX, activeRoofY, activeRoofZ, 5.4, 3.6, 5.4);
        const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.7, 20, 8), materials.metal);
        needle.position.set(activeRoofX, activeRoofY + 13.5, activeRoofZ);
        this.cityGroup.add(needle);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 8), beaconAmberMat);
        beacon.position.set(activeRoofX, activeRoofY + 23.6, activeRoofZ);
        this.cityGroup.add(beacon);
        this.beacons.push(beacon);
        return {};
      }

      if (style === 'flat_watertower' && minDim >= 16) {
        addBulkhead(activeRoofX - activeRoofW * 0.24, activeRoofY, activeRoofZ + activeRoofD * 0.24, 4.2, 2.9, 4.2);
        addWaterTower(activeRoofX + activeRoofW * 0.24, activeRoofY, activeRoofZ - activeRoofD * 0.24);
      } else if (style === 'flat_chimney') {
        for (const [cxOff, czOff] of [[-0.28, -0.25], [0.28, 0.24]]) {
          const chX = activeRoofX + activeRoofW * cxOff;
          const chZ = activeRoofZ + activeRoofD * czOff;
          const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.6, 3.2, 1.6), materials.chimneyBrick);
          chimney.position.set(chX, activeRoofY + 1.6, chZ);
          this.cityGroup.add(chimney);
          const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.7, 8), materials.parapet);
          flue.position.set(chX, activeRoofY + 3.45, chZ);
          this.cityGroup.add(flue);
          this.obstacles.push(
            new THREE.Box3(
              new THREE.Vector3(chX - 0.9, activeRoofY, chZ - 0.9),
              new THREE.Vector3(chX + 0.9, activeRoofY + 3.5, chZ + 0.9)
            )
          );
        }
      } else if (style === 'flat_mechanical' && minDim >= 16) {
        addBulkhead(activeRoofX + activeRoofW * 0.2, activeRoofY, activeRoofZ + activeRoofD * 0.2, 6.2, 3.6, 5.2);
        addHvacFanUnit(activeRoofX - activeRoofW * 0.24, activeRoofY, activeRoofZ - activeRoofD * 0.22);
      } else if (style === 'flat_tankhouse' && minDim >= 16) {
        addBulkhead(activeRoofX - activeRoofW * 0.22, activeRoofY, activeRoofZ - activeRoofD * 0.22, 5.8, 3.8, 4.8);
        const solarGroup = new THREE.Group();
        solarGroup.position.set(activeRoofX + activeRoofW * 0.22, activeRoofY + 0.8, activeRoofZ + activeRoofD * 0.18);
        solarGroup.rotation.x = 0.35;
        solarGroup.add(new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.15, 3.2), solarPanelMat));
        this.cityGroup.add(solarGroup);
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(solarGroup.position.x - 2.4, activeRoofY, solarGroup.position.z - 1.7),
            new THREE.Vector3(solarGroup.position.x + 2.4, activeRoofY + 1.6, solarGroup.position.z + 1.7)
          )
        );
      } else if (style === 'flat_aerials') {
        addBulkhead(activeRoofX - activeRoofW * 0.22, activeRoofY, activeRoofZ, 3.8, 2.8, 3.8);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.22, 10, 6), materials.metal);
        mast.position.set(activeRoofX + activeRoofW * 0.24, activeRoofY + 5, activeRoofZ - activeRoofD * 0.2);
        this.cityGroup.add(mast);
        const crossBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.1), materials.metal);
        crossBar.position.set(activeRoofX + activeRoofW * 0.24, activeRoofY + 8.5, activeRoofZ - activeRoofD * 0.2);
        this.cityGroup.add(crossBar);
      } else if (minDim >= 16) {
        addHvacFanUnit(activeRoofX - activeRoofW * 0.22, activeRoofY, activeRoofZ - activeRoofD * 0.22);
        addBulkhead(activeRoofX + activeRoofW * 0.22, activeRoofY, activeRoofZ + activeRoofD * 0.22, 4.0, 2.8, 4.0);
      }

      // Common lightweight instanced rooftop pipes, mini AC, dishes
      if (minDim >= 15) {
        const acX = activeRoofX + activeRoofW * 0.26;
        for (const offZ of [-1.4, 0, 1.4]) {
          dummy.position.set(acX, activeRoofY + 0.55, activeRoofZ + offZ);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          acMiniMatrices.push(dummy.matrix.clone());
        }
        dummy.position.set(activeRoofX, activeRoofY + 0.28, activeRoofZ + activeRoofD * 0.34);
        dummy.rotation.set(0, 0, Math.PI / 2);
        dummy.scale.set(1, activeRoofW * 0.42, 1);
        dummy.updateMatrix();
        conduitMatrices.push(dummy.matrix.clone());
      }

      if (Math.random() > 0.55) {
        dummy.position.set(activeRoofX - activeRoofW * 0.26, activeRoofY + 1.45, activeRoofZ + activeRoofD * 0.26);
        dummy.rotation.set(0.45, Math.random() * Math.PI, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        dishMatrices.push(dummy.matrix.clone());
      }

      if (activeRoofY > 75 && Math.random() > 0.55) {
        const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.45, 16, 6), materials.metal);
        antenna.position.set(activeRoofX + activeRoofW * 0.2, activeRoofY + 8, activeRoofZ + activeRoofD * 0.2);
        this.cityGroup.add(antenna);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 8), beaconRedMat);
        beacon.position.set(activeRoofX + activeRoofW * 0.2, activeRoofY + 16, activeRoofZ + activeRoofD * 0.2);
        this.cityGroup.add(beacon);
        this.beacons.push(beacon);
      }

      if (activeRoofY > 82 && activeRoofW >= 20 && Math.random() > 0.65) {
        const isCorporateTower = Math.random() > 0.5;
        const billboard = new THREE.Mesh(new THREE.PlaneGeometry(15, 4.4), isCorporateTower ? corporateTowerMat : cityNewsMat);
        billboard.position.set(activeRoofX, activeRoofY + 3.6, activeRoofZ + activeRoofD / 2 + 0.15);
        this.cityGroup.add(billboard);
      }

      return {};
    };

    // Helper for Box Building Creation + Archetype Materials + Blank Walls + Belt Cornices + Fire Escapes
    const createBoxTower = (
      px: number,
      pz: number,
      bw: number,
      bh: number,
      bd: number,
      archetypeId: BuildingArchetypeId,
      baseY = 0,
      district: BuildingData['district'] = 'cyber_core',
      options: {
        addStorefront?: boolean;
        hasUpperTier?: boolean;
        isSetback?: boolean;
        addDetails?: boolean;
        blankSides?: ('px' | 'nx' | 'pz' | 'nz')[];
      } = {}
    ) => {
      const spec = archetypes[archetypeId];
      const mainMat = facadeMaterials[archetypeId];
      const blankMat = spec.blankWallStyle ? blankWallMaterials[spec.blankWallStyle] : mainMat;
      const blankSet = new Set(options.blankSides ?? []);

      const geom = new THREE.BoxGeometry(bw, bh, bd);
      const scaleVar = 0.9 + (Math.abs(Math.round(px * 7 + pz * 13)) % 9) * 0.025;
      this.applyBoxFacadeUVs(geom, bw, bh, bd, spec.tileMeters * scaleVar);
      // Faces: 0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z, 5:-Z
      const mesh = new THREE.Mesh(geom, [
        blankSet.has('px') ? blankMat : mainMat,
        blankSet.has('nx') ? blankMat : mainMat,
        materials.roof,
        materials.roof,
        blankSet.has('pz') ? blankMat : mainMat,
        blankSet.has('nz') ? blankMat : mainMat,
      ]);
      mesh.position.set(px, baseY + bh / 2, pz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.cityGroup.add(mesh);
      this.colliderMeshes.push(mesh);

      const topY = baseY + bh;
      if (baseY === 0 && options.addStorefront !== false && spec.hasStorefront) {
        addStreetStorefront(px, pz, bw, bd, !blankSet.has('px') && !blankSet.has('nx'));
      } else if (baseY === 0) {
        // Ground-contact damp masonry plinth grounding buildings without retail skirts
        dummy.position.set(px, 0.22 + 0.3, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(bw + 0.3, 1.0, bd + 0.3);
        dummy.updateMatrix();
        plinthMatrices.push(dummy.matrix.clone());
      }

      // Exterior vertical rainwater drainpipes on mid-rise masonry & tenement facades
      if (baseY === 0 && bh >= 12 && bh <= 68 && bw >= 12 && bd >= 12) {
        const pipeH = bh - 0.55;
        if (!blankSet.has('pz')) {
          dummy.position.set(px + bw * 0.44, pipeH * 0.5 + 0.22, pz + bd * 0.5 + 0.14);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, pipeH, 1);
          dummy.updateMatrix();
          drainpipeMatrices.push(dummy.matrix.clone());
        }
        if (!blankSet.has('nz')) {
          dummy.position.set(px - bw * 0.44, pipeH * 0.5 + 0.22, pz - bd * 0.5 - 0.14);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, pipeH, 1);
          dummy.updateMatrix();
          drainpipeMatrices.push(dummy.matrix.clone());
        }
      }

      // Protruding horizontal stone / concrete belt cornices (1 draw call via InstancedMesh!)
      if (spec.hasBeltCornices && bh >= 14) {
        const intervalM = Math.max(10, spec.corniceIntervalFloors * 4.2);
        for (let cy = baseY + 4.8; cy < topY - 3.5; cy += intervalM) {
          dummy.position.set(px, cy, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(bw + 0.68, 1, bd + 0.68);
          dummy.updateMatrix();
          corniceInstances.push({ matrix: dummy.matrix.clone(), color: spec.corniceColor });
        }
        // Top eaves / crown cornice
        dummy.position.set(px, topY - 0.22, pz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(bw + 0.85, 1.15, bd + 0.85);
        dummy.updateMatrix();
        corniceInstances.push({ matrix: dummy.matrix.clone(), color: spec.corniceColor });
      }

      // Exterior Iron Fire Escapes (Balconies + Rails + Diagonal Ladders)
      if (spec.hasFireEscape && bh >= 14 && bh <= 74 && baseY === 0 && bd >= 14 && bw >= 14) {
        const useZFace = !blankSet.has('pz');
        const storyStep = 5.4;
        const maxFloorY = topY - 2.8;
        let stepIdx = 0;
        for (let fy = 6.2; fy <= maxFloorY; fy += storyStep) {
          if (useZFace) {
            const bz = pz + bd / 2 + 0.62;
            const bx = px + (bw > 24 ? (stepIdx % 2 === 0 ? -3.5 : -2.5) : 0);
            dummy.position.set(bx, fy, bz);
            dummy.rotation.set(0, Math.PI / 2, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            fireBalconyMatrices.push(dummy.matrix.clone());

            dummy.position.set(bx, fy + 0.55, bz + 0.52);
            dummy.rotation.set(0, Math.PI / 2, 0);
            dummy.updateMatrix();
            fireRailMatrices.push(dummy.matrix.clone());

            if (fy + storyStep <= maxFloorY) {
              dummy.position.set(bx + (stepIdx % 2 === 0 ? 0.9 : -0.9), fy + storyStep * 0.5, bz + 0.15);
              dummy.rotation.set(0, 0, stepIdx % 2 === 0 ? -0.45 : 0.45);
              dummy.updateMatrix();
              fireLadderMatrices.push(dummy.matrix.clone());
            }
          } else if (!blankSet.has('px')) {
            const bx = px + bw / 2 + 0.62;
            dummy.position.set(bx, fy, pz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            fireBalconyMatrices.push(dummy.matrix.clone());

            dummy.position.set(bx + 0.52, fy + 0.55, pz);
            dummy.rotation.set(0, 0, 0);
            dummy.updateMatrix();
            fireRailMatrices.push(dummy.matrix.clone());

            if (fy + storyStep <= maxFloorY) {
              dummy.position.set(bx + 0.15, fy + storyStep * 0.5, pz + (stepIdx % 2 === 0 ? 0.9 : -0.9));
              dummy.rotation.set(stepIdx % 2 === 0 ? 0.45 : -0.45, 0, 0);
              dummy.updateMatrix();
              fireLadderMatrices.push(dummy.matrix.clone());
            }
          }
          stepIdx++;
        }
      }

      // Window-mounted residential AC boxes
      if (spec.hasWallACUnits && bh >= 14 && bh <= 72 && baseY === 0) {
        const floors = Math.floor((bh - 7) / 5.5);
        for (let f = 1; f <= Math.min(floors, 8); f++) {
          if ((f + Math.round(px)) % 2 === 0 && !blankSet.has('pz')) {
            dummy.position.set(px + (f % 3 - 1) * Math.min(5.2, bw * 0.25), baseY + 4.8 + f * 5.2, pz + bd / 2 + 0.28);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            wallACMatrices.push(dummy.matrix.clone());
          }
        }
      }

      const isSlopedNonFlatRoof =
        options.addDetails &&
        (spec.roofStyle === 'pitched_gable' ||
          spec.roofStyle === 'pitched_truss' ||
          spec.roofStyle === 'sawtooth' ||
          spec.roofStyle === 'barrel_vault' ||
          spec.roofStyle === 'dome_cupola' ||
          spec.roofStyle === 'hipped_overhang' ||
          spec.roofStyle === 'pyramid_crown' ||
          spec.roofStyle === 'pagoda_eaves' ||
          spec.roofStyle === 'mansard');

      this.buildings.push({
        box: new THREE.Box3(
          new THREE.Vector3(px - bw / 2, baseY, pz - bd / 2),
          new THREE.Vector3(px + bw / 2, topY, pz + bd / 2)
        ),
        center: new THREE.Vector3(px, baseY + bh / 2, pz),
        width: bw,
        height: bh,
        depth: bd,
        roofY: topY,
        type: spec.legacyType,
        archetypeId,
        district,
        hasUpperTier: options.hasUpperTier || isSlopedNonFlatRoof,
        isSetback: options.isSetback,
      });

      if (options.addDetails) {
        addRooftopDetails(px, pz, bw, bd, topY, spec);
      }
      return topY;
    };

    // Helper: Walkable Ground-Floor Archway Building (leftPier + rightPier + upperSpan >= 6.4m clear passage)
    const createArchwayBuilding = (
      px: number,
      pz: number,
      bw: number,
      bh: number,
      bd: number,
      archetypeId: BuildingArchetypeId,
      passageAlongZ = true
    ) => {
      const archClearH = 6.4;
      const totalH = Math.max(18, bh);
      const upperH = totalH - archClearH;

      if (passageAlongZ) {
        const gapW = Math.min(10.5, bw * 0.34);
        const pierW = (bw - gapW) * 0.5;
        createBoxTower(px - gapW * 0.5 - pierW * 0.5, pz, pierW, archClearH, bd, archetypeId, 0, 'cyber_core', {
          addStorefront: true,
          hasUpperTier: true,
          addDetails: false,
        });
        createBoxTower(px + gapW * 0.5 + pierW * 0.5, pz, pierW, archClearH, bd, archetypeId, 0, 'cyber_core', {
          addStorefront: true,
          hasUpperTier: true,
          addDetails: false,
        });
      } else {
        const gapD = Math.min(10.5, bd * 0.34);
        const pierD = (bd - gapD) * 0.5;
        createBoxTower(px, pz - gapD * 0.5 - pierD * 0.5, bw, archClearH, pierD, archetypeId, 0, 'cyber_core', {
          addStorefront: true,
          hasUpperTier: true,
          addDetails: false,
        });
        createBoxTower(px, pz + gapD * 0.5 + pierD * 0.5, bw, archClearH, pierD, archetypeId, 0, 'cyber_core', {
          addStorefront: true,
          hasUpperTier: true,
          addDetails: false,
        });
      }

      // Upper spanned masonry volume above archway ceiling
      createBoxTower(px, pz, bw, upperH, bd, archetypeId, archClearH, 'cyber_core', {
        addStorefront: false,
        hasUpperTier: false,
        addDetails: true,
      });

      // Dark stone lintel beam under the arch ceiling for crisp depth
      const archUnderside = new THREE.Mesh(
        new THREE.BoxGeometry(bw - 0.2, 0.45, bd - 0.2),
        materials.parapet
      );
      archUnderside.position.set(px, archClearH + 0.18, pz);
      this.cityGroup.add(archUnderside);
    };

    // --- WALKABLE ELEVATED SKYBRIDGES CONNECTING ADJACENT DOWNTOWN BLOCKS ---
    const blockByGrid = (xi: number, zi: number) =>
      this.cityBlocks.find((blk) => blk.xIdx === xi && blk.zIdx === zi);
    const skybridgePairs: { a: [number, number]; b: [number, number]; y: number }[] = [
      { a: [2, 2], b: [3, 2], y: 27 },
      { a: [2, 3], b: [3, 3], y: 31 },
      { a: [3, 2], b: [3, 3], y: 29 },
      { a: [2, 3], b: [2, 4], y: 33 },
      { a: [3, 3], b: [4, 3], y: 26 },
    ];
    const skybridgeSpecs: { x1: number; z1: number; x2: number; z2: number; y: number }[] = [];
    for (const pair of skybridgePairs) {
      const ba = blockByGrid(pair.a[0], pair.a[1]);
      const bb = blockByGrid(pair.b[0], pair.b[1]);
      if (ba && bb && ba.kind !== 'park' && bb.kind !== 'park') {
        skybridgeSpecs.push({ x1: ba.cx, z1: ba.cz, x2: bb.cx, z2: bb.cz, y: pair.y });
      }
    }

    for (const br of skybridgeSpecs) {
      const isAlongX = Math.abs(br.x2 - br.x1) > Math.abs(br.z2 - br.z1);
      const midX = (br.x1 + br.x2) / 2;
      const midZ = (br.z1 + br.z2) / 2;
      const spanLen = 40;
      const deckW = 6.2;
      const deckThick = 1.4;
      const w = isAlongX ? spanLen : deckW;
      const d = isAlongX ? deckW : spanLen;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(w, deckThick, d), materials.steelBridge);
      deck.position.set(midX, br.y - deckThick / 2, midZ);
      deck.castShadow = true;
      deck.receiveShadow = true;
      this.cityGroup.add(deck);
      this.colliderMeshes.push(deck);

      const railH = 1.15;
      if (isAlongX) {
        for (const s of [-1, 1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(spanLen, railH, 0.22), materials.bridgeGlass);
          rail.position.set(midX, br.y + railH / 2, midZ + s * (deckW / 2 - 0.15));
          this.cityGroup.add(rail);
          const trim = new THREE.Mesh(new THREE.BoxGeometry(spanLen, 0.16, 0.26), cyanGlowMat);
          trim.position.set(midX, br.y - deckThick + 0.08, midZ + s * (deckW / 2 - 0.15));
          this.cityGroup.add(trim);
        }
        for (let off = -14; off <= 14; off += 7) {
          const arch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.4, deckW + 0.4), materials.metal);
          arch.position.set(midX + off, br.y + 1.7, midZ);
          this.cityGroup.add(arch);
        }
      } else {
        for (const s of [-1, 1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.22, railH, spanLen), materials.bridgeGlass);
          rail.position.set(midX + s * (deckW / 2 - 0.15), br.y + railH / 2, midZ);
          this.cityGroup.add(rail);
          const trim = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, spanLen), cyanGlowMat);
          trim.position.set(midX + s * (deckW / 2 - 0.15), br.y - deckThick + 0.08, midZ);
          this.cityGroup.add(trim);
        }
        for (let off = -14; off <= 14; off += 7) {
          const arch = new THREE.Mesh(new THREE.BoxGeometry(deckW + 0.4, 3.4, 0.45), materials.metal);
          arch.position.set(midX, br.y + 1.7, midZ + off);
          this.cityGroup.add(arch);
        }
      }

      this.buildings.push({
        box: new THREE.Box3(
          new THREE.Vector3(midX - w / 2, br.y - deckThick, midZ - d / 2),
          new THREE.Vector3(midX + w / 2, br.y, midZ + d / 2)
        ),
        center: new THREE.Vector3(midX, br.y - deckThick / 2, midZ),
        width: w,
        height: deckThick,
        depth: d,
        roofY: br.y,
        type: 'glass',
        district: 'cyber_core',
        isBridge: true,
      });
    }

    // Guaranteed pool containing all 34 distinct archetypes + spatial anti-repetition registry
    const allArchetypeIds = Object.keys(ARCHETYPE_SPECS) as BuildingArchetypeId[];
    const pendingAllArchetypes: BuildingArchetypeId[] = [...allArchetypeIds];
    const placedFacades: {
      x: number;
      z: number;
      id: BuildingArchetypeId;
      material: MaterialFamily;
      window: WindowPattern;
      roof: RoofStyle;
      height: number;
    }[] = [];

    const industrialZonePool: BuildingArchetypeId[] = [
      'brick_warehouse',
      'cold_storage_factory',
      'freight_terminal',
      'charcoal_corrugated_hangar',
      'clinker_purple_brewery',
      'rust_steel_loft',
      'cast_iron_loft',
      'panel_housing_block',
      'soho_fire_escape_loft',
      'red_brick_tenement',
    ];
    const residentialBeltPool: BuildingArchetypeId[] = [
      'prewar_limestone',
      'red_brick_tenement',
      'brownstone_rowhouse',
      'copper_mansard_hotel',
      'ochre_stucco_apartments',
      'buff_roman_brick_block',
      'sage_stucco_courtyard',
      'burgundy_shuttered_townhouse',
      'ceramic_tile_highrise',
      'terracotta_midrise',
      'panel_housing_block',
      'soho_fire_escape_loft',
      'cast_iron_loft',
      'beaux_arts_civic',
      'gothic_stone_loft',
      'asymmetric_stairwell_tower',
      'slate_modern_condo',
    ];
    const downtownCorePool: BuildingArchetypeId[] = [
      'art_deco_spire',
      'emerald_glaze_deco',
      'blue_curtain_diagrid',
      'midcentury_ribbon',
      'granite_postmodern',
      'brutalist_concrete',
      'precast_waffle',
      'landmark_obsidian_tower',
      'cream_travertine_gallery',
      'asymmetric_stairwell_tower',
      'slate_modern_condo',
      'hospital_annex',
      'prewar_limestone',
      'beaux_arts_civic',
      'gothic_stone_loft',
    ];

    const scoreCandidate = (id: BuildingArchetypeId, wx: number, wz: number, inPreferred: boolean): number => {
      const spec = archetypes[id];
      let score = inPreferred ? 40 : 0;
      if (pendingAllArchetypes.includes(id)) score += 65;

      for (let i = 0; i < placedFacades.length; i++) {
        const p = placedFacades[i];
        const dist = Math.hypot(wx - p.x, wz - p.z);
        if (dist > 78) continue;
        const isImmediate = dist < 44;
        if (p.id === id) {
          score -= isImmediate ? 1400 : 800;
        }
        if (p.window === spec.windowPattern) {
          score -= isImmediate ? 260 : 120;
        }
        if (p.material === spec.materialFamily) {
          score -= isImmediate ? 210 : 95;
        }
        if (p.roof === spec.roofStyle) {
          score -= isImmediate ? 55 : 20;
        }
      }

      return score + Math.random() * 18;
    };

    const pickArchetype = (preferredPool: BuildingArchetypeId[], wx: number, wz: number): BuildingArchetypeId => {
      const candidateSet = new Set<BuildingArchetypeId>([...preferredPool, ...allArchetypeIds]);
      let bestId = preferredPool[0];
      let bestScore = -Infinity;

      for (const id of candidateSet) {
        const s = scoreCandidate(id, wx, wz, preferredPool.includes(id));
        if (s > bestScore) {
          bestScore = s;
          bestId = id;
        }
      }

      const pendingIdx = pendingAllArchetypes.indexOf(bestId);
      if (pendingIdx !== -1) {
        pendingAllArchetypes.splice(pendingIdx, 1);
      }
      return bestId;
    };

    const pickHeight = (id: BuildingArchetypeId, boost = 0, wx = 0, wz = 0) => {
      const s = archetypes[id];
      let h = Math.round(s.minHeight + Math.random() * (s.maxHeight - s.minHeight) + boost * 0.25);
      // Enforce clear height variation between touching / nearby buildings
      for (let i = 0; i < placedFacades.length; i++) {
        const p = placedFacades[i];
        if (Math.hypot(wx - p.x, wz - p.z) < 42 && Math.abs(h - p.height) < 5.5) {
          const delta = 6 + Math.floor(Math.random() * 7);
          h = h >= p.height ? Math.min(s.maxHeight + 8, p.height + delta) : Math.max(s.minHeight, p.height - delta);
        }
      }
      return h;
    };

    const registerPlacedFacade = (id: BuildingArchetypeId, wx: number, wz: number, height: number) => {
      const spec = archetypes[id];
      placedFacades.push({
        x: wx,
        z: wz,
        id,
        material: spec.materialFamily,
        window: spec.windowPattern,
        roof: spec.roofStyle,
        height,
      });
    };

    // --- CITY BLOCK GENERATION OVER ASYMMETRIC ROAD-BOUNDED BLOCKS ---
    const autumnTrunkMatrices: THREE.Matrix4[] = [];
    const autumnCanopyMatrices: THREE.Matrix4[] = [];
    const autumnCanopyColors: number[] = [];
    const dumpsterMatrices: THREE.Matrix4[] = [];
    const benchMatrices: THREE.Matrix4[] = [];

    const parkLawnMat = new THREE.MeshStandardMaterial({ color: 0x3b4426, roughness: 0.96 });
    const parkSoilMat = new THREE.MeshStandardMaterial({ color: 0x453523, roughness: 0.98 });
    const parkPathMat = new THREE.MeshStandardMaterial({ color: 0x575b62, roughness: 0.9 });
    const rockCliffMat = new THREE.MeshStandardMaterial({ color: 0x4a4d52, roughness: 0.94, metalness: 0.04 });
    const autumnLeafPalette = [0xc2410c, 0xd97706, 0x991b1b, 0xb45309, 0x65a30d, 0xea580c];

    for (const blk of this.cityBlocks) {
      const x = blk.cx;
      const z = blk.cz;
      const bw = blk.w;
      const bd = blk.d;

      // --- AUTUMN PARKS (Rock cliffs, winding paths, amber/crimson autumn foliage & Shrine Sanctuary) ---
      if (blk.kind === 'park') {
        const isShrinePark = blk.xIdx === 1 && blk.zIdx === 1;
        const parkW = bw + 1.4;
        const parkD = bd + 1.4;

        // Raised perimeter stone curbing
        const baseStone = new THREE.Mesh(new THREE.BoxGeometry(parkW, 0.42, parkD), parkPathMat);
        baseStone.position.set(x, 0.21, z);
        baseStone.receiveShadow = true;
        this.cityGroup.add(baseStone);

        // Earthy autumn turf + fallen leaf mulch patches
        const turf = new THREE.Mesh(new THREE.BoxGeometry(parkW - 3.6, 0.14, parkD - 3.6), parkLawnMat);
        turf.position.set(x, 0.48, z);
        turf.receiveShadow = true;
        this.cityGroup.add(turf);

        const mulchPatch = new THREE.Mesh(
          new THREE.BoxGeometry((parkW - 8) * 0.55, 0.04, (parkD - 8) * 0.55),
          parkSoilMat
        );
        mulchPatch.position.set(x + bw * 0.12, 0.56, z - bd * 0.1);
        mulchPatch.receiveShadow = true;
        this.cityGroup.add(mulchPatch);

        if (isShrinePark) {
          // Shrine Pavilion inside Autumn Maple Woods
          const walkNS = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.16, parkD - 1.5), courtyardStoneMat);
          walkNS.position.set(x, 0.52, z);
          this.cityGroup.add(walkNS);
          const walkEW = new THREE.Mesh(new THREE.BoxGeometry(parkW - 1.5, 0.16, 5.8), courtyardStoneMat);
          walkEW.position.set(x, 0.52, z);
          this.cityGroup.add(walkEW);

          const shrineW = 13;
          const shrineD = 13;
          const deckTop = 1.6;
          const shrineDeck = new THREE.Mesh(new THREE.BoxGeometry(shrineW, 1.1, shrineD), shrineWoodMat);
          shrineDeck.position.set(x, deckTop - 0.55, z);
          shrineDeck.receiveShadow = true;
          this.cityGroup.add(shrineDeck);
          this.buildings.push({
            box: new THREE.Box3(
              new THREE.Vector3(x - shrineW / 2, 0, z - shrineD / 2),
              new THREE.Vector3(x + shrineW / 2, deckTop, z + shrineD / 2)
            ),
            center: new THREE.Vector3(x, deckTop / 2, z),
            width: shrineW,
            height: deckTop,
            depth: shrineD,
            roofY: deckTop,
            type: 'deco',
            district: 'zen_park',
          });

          for (const [px, pz] of [[-4.8, -4.8], [4.8, -4.8], [-4.8, 4.8], [4.8, 4.8]]) {
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.0, 8), vermilionMat);
            col.position.set(x + px, deckTop + 2.5, z + pz);
            col.castShadow = true;
            this.cityGroup.add(col);
            this.obstacles.push(
              new THREE.Box3(
                new THREE.Vector3(x + px - 0.45, deckTop, z + pz - 0.45),
                new THREE.Vector3(x + px + 0.45, deckTop + 5.0, z + pz + 0.45)
              )
            );
          }

          const roofLower = new THREE.Mesh(new THREE.BoxGeometry(15.5, 0.65, 15.5), shrineSlateMat);
          roofLower.position.set(x, deckTop + 5.2, z);
          this.cityGroup.add(roofLower);
          const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(9.8, 3.0, 4), shrineSlateMat);
          roofUpper.rotation.y = Math.PI / 4;
          roofUpper.position.set(x, deckTop + 7.0, z);
          this.cityGroup.add(roofUpper);

          // Autumn & Sakura mixed shrine trees
          const treeOffsets = [
            [-17, -17], [-9, -18], [9, -18], [17, -17],
            [-17, 17], [-9, 18], [9, 18], [17, 17],
            [-18, -8], [18, -8], [-18, 8], [18, 8],
          ];
          treeOffsets.forEach(([txOff, tzOff], idx) => {
            const tx = x + txOff;
            const tz = z + tzOff;
            dummy.position.set(tx, 2.3, tz);
            dummy.rotation.set(0, idx * 0.8, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            if (idx % 3 === 0) {
              sakuraTrunkMatrices.push(dummy.matrix.clone());
              dummy.position.set(tx, 4.9, tz);
              dummy.scale.set(1.15, 0.88, 1.15);
              dummy.updateMatrix();
              sakuraCanopyMatrices.push(dummy.matrix.clone());
            } else {
              autumnTrunkMatrices.push(dummy.matrix.clone());
              dummy.position.set(tx, 5.1, tz);
              dummy.scale.set(1.3, 1.0, 1.3);
              dummy.updateMatrix();
              autumnCanopyMatrices.push(dummy.matrix.clone());
              autumnCanopyColors.push(autumnLeafPalette[idx % autumnLeafPalette.length]);
            }
            this.obstacles.push(
              new THREE.Box3(
                new THREE.Vector3(tx - 0.5, 0.4, tz - 0.5),
                new THREE.Vector3(tx + 0.5, 4.2, tz + 0.5)
              )
            );
          });
        } else {
          const hasBballCourt = blk.xIdx === 4 && blk.zIdx === 3;

          // Prototype-style Central Park Autumn Grove (or reserve center for Basketball Court on park (4,3))
          if (!hasBballCourt) {
            const pathW = 4.6;
            const diagSteps = 6;
            for (let s = 0; s < diagSteps; s++) {
              const t = (s / (diagSteps - 1)) * 2 - 1;
              const px = x + t * (parkW * 0.34);
              const pz = z + Math.sin(t * 1.4) * (parkD * 0.22);
              const seg = new THREE.Mesh(new THREE.BoxGeometry(parkW * 0.24, 0.14, pathW), parkPathMat);
              seg.position.set(px, 0.52, pz);
              seg.rotation.y = -Math.cos(t * 1.4) * 0.48;
              seg.receiveShadow = true;
              this.cityGroup.add(seg);
            }
            const ringPath = new THREE.Mesh(
              new THREE.RingGeometry(Math.min(parkW, parkD) * 0.2, Math.min(parkW, parkD) * 0.2 + 3.4, 24),
              parkPathMat
            );
            ringPath.rotation.x = -Math.PI / 2;
            ringPath.position.set(x, 0.56, z);
            this.cityGroup.add(ringPath);
          }

          // Sculpted rock retaining cliff mounds (keep clear of basketball court when present)
          const rockPositions = [
            { rx: x - parkW * 0.27, rz: z - parkD * 0.26, rw: 7.5, rh: 3.4, rd: 6.2 },
            { rx: x + parkW * 0.26, rz: z + parkD * 0.25, rw: 6.8, rh: 2.9, rd: 6.4 },
            { rx: x + parkW * 0.25, rz: z - parkD * 0.28, rw: 5.2, rh: 2.2, rd: 4.8 },
          ];
          for (const rp of rockPositions) {
            if (hasBballCourt && Math.abs(rp.rx - x) < 11.5 && Math.abs(rp.rz - z) < 15.5) continue;
            const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), rockCliffMat);
            rock.scale.set(rp.rw * 0.55, rp.rh * 0.55, rp.rd * 0.55);
            rock.position.set(rp.rx, 0.45 + rp.rh * 0.28, rp.rz);
            rock.rotation.set(0.18, rp.rx * 0.1, 0.12);
            rock.castShadow = true;
            rock.receiveShadow = true;
            this.cityGroup.add(rock);
            this.obstacles.push(
              new THREE.Box3(
                new THREE.Vector3(rp.rx - rp.rw * 0.36, 0.4, rp.rz - rp.rd * 0.36),
                new THREE.Vector3(rp.rx + rp.rw * 0.36, 0.45 + rp.rh * 0.65, rp.rz + rp.rd * 0.36)
              )
            );
          }

          // Dense autumn foliage trees (orange / amber / crimson / gold)
          const halfX = Math.max(8, parkW * 0.42);
          const halfZ = Math.max(8, parkD * 0.42);
          let treeIdx = 0;
          for (let txOff = -halfX; txOff <= halfX; txOff += 8.5) {
            for (let tzOff = -halfZ; tzOff <= halfZ; tzOff += 8.5) {
              // Keep central ring or basketball court open
              if (hasBballCourt) {
                if (Math.abs(txOff) < 9.5 && Math.abs(tzOff) < 13.5) continue;
              } else if (Math.hypot(txOff, tzOff) < 5.5) {
                continue;
              }
              const jx = ((Math.sin((txOff + x) * 1.7) + 1) * 0.5 - 0.5) * 3.0;
              const jz = ((Math.cos((tzOff + z) * 1.3) + 1) * 0.5 - 0.5) * 3.0;
              const tx = x + txOff + jx;
              const tz = z + tzOff + jz;
              if (hasBballCourt && Math.abs(tx - x) < 9.2 && Math.abs(tz - z) < 13.2) continue;
              const sc = 0.85 + ((treeIdx * 37) % 10) * 0.05;

              dummy.position.set(tx, 2.2 * sc, tz);
              dummy.rotation.set(0, treeIdx * 0.7, 0);
              dummy.scale.set(sc, sc, sc);
              dummy.updateMatrix();
              autumnTrunkMatrices.push(dummy.matrix.clone());

              dummy.position.set(tx, 4.9 * sc, tz);
              dummy.scale.set(1.38 * sc, 1.08 * sc, 1.38 * sc);
              dummy.updateMatrix();
              autumnCanopyMatrices.push(dummy.matrix.clone());
              autumnCanopyColors.push(autumnLeafPalette[treeIdx % autumnLeafPalette.length]);

              // Secondary sub-crown for rich overlapping canopy volume
              dummy.position.set(tx + (treeIdx % 2 === 0 ? 1.1 : -1.1), 4.2 * sc, tz + 0.8);
              dummy.scale.set(0.95 * sc, 0.82 * sc, 0.95 * sc);
              dummy.updateMatrix();
              autumnCanopyMatrices.push(dummy.matrix.clone());
              autumnCanopyColors.push(autumnLeafPalette[(treeIdx + 2) % autumnLeafPalette.length]);

              this.obstacles.push(
                new THREE.Box3(
                  new THREE.Vector3(tx - 0.45, 0.4, tz - 0.45),
                  new THREE.Vector3(tx + 0.45, 3.8 * sc, tz + 0.45)
                )
              );
              treeIdx++;
            }
          }

          // Park benches along the center ring (or court perimeter)
          for (let b = 0; b < 4; b++) {
            const ang = (b * Math.PI) / 2 + (hasBballCourt ? 0 : 0.4);
            const bRad = hasBballCourt ? Math.min(parkW, parkD) * 0.36 : Math.min(parkW, parkD) * 0.2 + 1.8;
            dummy.position.set(x + Math.cos(ang) * bRad, 0.85, z + Math.sin(ang) * bRad);
            dummy.rotation.set(0, -ang, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            benchMatrices.push(dummy.matrix.clone());
          }
        }
        continue;
      }

      // Raised Concrete Sidewalk Plinth fitted cleanly to variable block dimensions
      const swW = bw + 2.2;
      const swD = bd + 2.2;
      const sidewalkMesh = new THREE.Mesh(new THREE.BoxGeometry(swW, 0.22, swD), materials.sidewalk);
      sidewalkMesh.position.set(x, 0.11, z);
      sidewalkMesh.receiveShadow = true;
      this.cityGroup.add(sidewalkMesh);
      this.obstacles.push(
        new THREE.Box3(
          new THREE.Vector3(x - swW / 2, 0, z - swD / 2),
          new THREE.Vector3(x + swW / 2, 0.22, z + swD / 2)
        )
      );

      // Raised granite curb borders along sidewalk edges (instanced)
      for (const sideZ of [-1, 1]) {
        dummy.position.set(x, 0.13, z + sideZ * (swD * 0.5 - 0.18));
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(swW, 0.26, 0.36);
        dummy.updateMatrix();
        curbMatrices.push(dummy.matrix.clone());
      }
      for (const sideX of [-1, 1]) {
        dummy.position.set(x + sideX * (swW * 0.5 - 0.18), 0.13, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(0.36, 0.26, Math.max(2, swD - 0.72));
        dummy.updateMatrix();
        curbMatrices.push(dummy.matrix.clone());
      }

      // --- DISTRICT 3: SHOGUN CYBER-PLAZA & CENTRAL SPIRE LANDMARK ---
      if (blk.kind === 'plaza') {
        const trimRing = new THREE.Mesh(new THREE.RingGeometry(19, 20, 4), cyanGlowMat);
        trimRing.rotation.x = -Math.PI / 2;
        trimRing.rotation.z = Math.PI / 4;
        trimRing.position.set(x, 0.24, z);
        this.cityGroup.add(trimRing);

        const baseW = Math.min(34, bw - 8);
        const baseD = Math.min(34, bd - 8);
        createBoxTower(
          x,
          z,
          baseW,
          38,
          baseD,
          'landmark_obsidian_tower',
          0,
          'shogun_plaza',
          { addStorefront: true, hasUpperTier: true, addDetails: false }
        );

        const cylR = 11.5;
        const cylH = 70;
        const cylGeom = new THREE.CylinderGeometry(cylR, cylR + 1.2, cylH, 16);
        this.applyCylinderFacadeUVs(cylGeom, cylR, cylH, 20);
        const cylMesh = new THREE.Mesh(cylGeom, [
          facadeMaterials.art_deco_spire,
          materials.roof,
          materials.roof,
        ]);
        cylMesh.position.set(x, 38 + cylH / 2, z);
        cylMesh.castShadow = true;
        cylMesh.receiveShadow = true;
        this.cityGroup.add(cylMesh);
        this.colliderMeshes.push(cylMesh);

        this.buildings.push({
          box: new THREE.Box3(
            new THREE.Vector3(x - cylR, 38, z - cylR),
            new THREE.Vector3(x + cylR, 108, z + cylR)
          ),
          center: new THREE.Vector3(x, 38 + cylH / 2, z),
          width: cylR * 2,
          height: cylH,
          depth: cylR * 2,
          roofY: 108,
          type: 'tower',
          archetypeId: 'art_deco_spire',
          district: 'shogun_plaza',
          hasUpperTier: true,
          shape: 'cylinder',
          radius: cylR,
        });

        for (const [ringY, ringR] of [[72, 15.5], [102, 14.2]]) {
          const halo = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.45, 8, 32), cyanGlowMat);
          halo.rotation.x = Math.PI / 2;
          halo.position.set(x, ringY, z);
          this.cityGroup.add(halo);
          this.spireRings.push(halo);
        }

        createBoxTower(
          x,
          z,
          15,
          34,
          15,
          'landmark_obsidian_tower',
          108,
          'shogun_plaza',
          { addStorefront: false, isSetback: true, addDetails: true }
        );

        const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.1, 28, 8), materials.metal);
        needle.position.set(x, 142 + 14, z);
        this.cityGroup.add(needle);
        const spireBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 10), beaconRedMat);
        spireBeacon.position.set(x, 170.5, z);
        this.cityGroup.add(spireBeacon);
        this.beacons.push(spireBeacon);
        continue;
      }

      // --- DISTRICT 4: SHITAMACHI MARKET QUARTER ---
      if (blk.kind === 'market') {
        const marketStyles: BuildingArchetypeId[] = [
          'neo_tokyo_mixed',
          'terracotta_midrise',
          'red_brick_tenement',
          'soho_fire_escape_loft',
          'ochre_stucco_apartments',
          'burgundy_shuttered_townhouse',
          'sage_stucco_courtyard',
          'clinker_purple_brewery',
        ];
        const qOffX = Math.max(9.5, bw * 0.25);
        const qOffZ = Math.max(9.5, bd * 0.25);
        const maxQW = Math.max(12, Math.floor((bw - 10) * 0.46));
        const maxQD = Math.max(12, Math.floor((bd - 10) * 0.46));
        const quadCoords = [
          { qx: -qOffX, qz: -qOffZ },
          { qx: qOffX, qz: -qOffZ },
          { qx: -qOffX, qz: qOffZ },
          { qx: qOffX, qz: qOffZ },
        ];
        for (const q of quadCoords) {
          const qWorldX = x + q.qx;
          const qWorldZ = z + q.qz;
          const qId = pickArchetype(marketStyles, qWorldX, qWorldZ);
          const mw = Math.max(12, maxQW - Math.floor(Math.random() * 2));
          const md = Math.max(12, maxQD - Math.floor(Math.random() * 2));
          const mh = 14 + Math.floor(Math.random() * 12);
          registerPlacedFacade(qId, qWorldX, qWorldZ, mh);
          createBoxTower(
            qWorldX,
            qWorldZ,
            mw,
            mh,
            md,
            qId,
            0,
            'old_market',
            { addStorefront: true, addDetails: true }
          );
        }

        const lanternSpan = Math.min(20, Math.floor(Math.min(bw, bd) * 0.4));
        for (let off = -lanternSpan; off <= lanternSpan; off += 4) {
          const sag = Math.cos((off / Math.max(8, lanternSpan)) * (Math.PI / 2)) * 1.1;
          dummy.position.set(x + off, 7.2 - sag, z);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1.35, 1);
          dummy.updateMatrix();
          (Math.abs(off) % 8 === 0 ? marketLanternRedMatrices : marketLanternWarmMatrices).push(dummy.matrix.clone());

          if (Math.abs(off) > 2) {
            dummy.position.set(x, 7.6 - sag, z + off);
            dummy.updateMatrix();
            (Math.abs(off) % 8 === 0 ? marketLanternWarmMatrices : marketLanternRedMatrices).push(dummy.matrix.clone());
          }
        }
        continue;
      }

      // --- URBAN BLOCKS (Variable width/depth, inner alleys, ground-floor archways, rowhouses, setbacks) ---
      const distFromCenter = Math.hypot(x, z);
      const heightBoost = Math.max(0, 1 - distFromCenter / (half * 1.15)) * 42;
      const isIndustrialEdge = Math.abs(x) >= 145 || Math.abs(z) >= 145;
      const isDowntown = distFromCenter < 118;

      const zonePool = isIndustrialEdge
        ? industrialZonePool
        : isDowntown
        ? downtownCorePool
        : residentialBeltPool;

      const usableW = Math.max(24, bw - 5.0);
      const usableD = Math.max(24, bd - 5.0);
      const layoutRoll = Math.random();

      if (usableW >= 32 && layoutRoll < 0.22) {
        // 1. PROTOTYPE DARK-BRICK INNER ALLEY BLOCK (Walkable 6.5m alley splitting two distinct tenements!)
        const alleyW = 6.5;
        const wingW = Math.max(13, (usableW - alleyW) * 0.5);
        const wingOffset = alleyW * 0.5 + wingW * 0.5;
        const alleyPoolLeft: BuildingArchetypeId[] = [
          'red_brick_tenement',
          'brick_warehouse',
          'soho_fire_escape_loft',
          'brownstone_rowhouse',
          'clinker_purple_brewery',
          'burgundy_shuttered_townhouse',
        ];
        const alleyPoolRight: BuildingArchetypeId[] = [
          'copper_mansard_hotel',
          'ochre_stucco_apartments',
          'panel_housing_block',
          'cast_iron_loft',
          'buff_roman_brick_block',
          'rust_steel_loft',
        ];
        const lx = x - wingOffset;
        const rx = x + wingOffset;
        const idL = pickArchetype(alleyPoolLeft, lx, z);
        const hL = pickHeight(idL, heightBoost * 0.35, lx, z);
        registerPlacedFacade(idL, lx, z, hL);

        const idR = pickArchetype(alleyPoolRight, rx, z);
        const hR = pickHeight(idR, heightBoost * 0.35, rx, z);
        registerPlacedFacade(idR, rx, z, hR);

        createBoxTower(lx, z, wingW, hL, usableD, idL, 0, 'cyber_core', {
          addStorefront: true,
          addDetails: true,
          blankSides: ['nz'],
        });
        createBoxTower(rx, z, wingW, hR, usableD, idR, 0, 'cyber_core', {
          addStorefront: true,
          addDetails: true,
          blankSides: ['pz'],
        });

        for (const dz of [-usableD * 0.26, usableD * 0.24]) {
          const side = dz < 0 ? -1 : 1;
          const dx = x + side * (alleyW * 0.5 - 1.15);
          dummy.position.set(dx, 0.92, z + dz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          dumpsterMatrices.push(dummy.matrix.clone());
          this.obstacles.push(
            new THREE.Box3(
              new THREE.Vector3(dx - 0.85, 0.2, z + dz - 1.25),
              new THREE.Vector3(dx + 0.85, 1.65, z + dz + 1.25)
            )
          );

          // Glossy wet garbage bag clusters & wooden pallet stacks tucked beside dumpster
          for (let bi = 0; bi < 3; bi++) {
            dummy.position.set(
              dx - side * 0.95 + (bi - 1) * 0.42,
              0.45,
              z + dz + (dz < 0 ? 1.55 : -1.55) + (bi % 2) * 0.28
            );
            dummy.rotation.set(0.1 * bi, bi * 1.1, 0);
            dummy.scale.set(0.95 + (bi % 2) * 0.25, 0.82, 0.95);
            dummy.updateMatrix();
            alleyTrashMatrices.push(dummy.matrix.clone());
          }

          dummy.position.set(dx - side * 0.2, 0.34, z + dz + (dz < 0 ? -1.75 : 1.75));
          dummy.rotation.set(0, 0.14 * side, 0);
          dummy.scale.set(1.3, 0.24, 1.3);
          dummy.updateMatrix();
          alleyPalletMatrices.push(dummy.matrix.clone());

          // Mirror-sheen rain puddle on dark alley ground
          dummy.position.set(x - side * 0.45, 0.232, z + dz * 0.42);
          dummy.rotation.set(-Math.PI / 2, 0, dz * 0.15);
          dummy.scale.set(2.2, 3.1, 1);
          dummy.updateMatrix();
          alleyPuddleMatrices.push(dummy.matrix.clone());
        }
      } else if (usableW >= 32 && usableD >= 30 && layoutRoll < 0.38) {
        // 2. WALKABLE GROUND-FLOOR MASONRY ARCHWAY BUILDING
        const archId = pickArchetype(
          [
            'prewar_limestone',
            'beaux_arts_civic',
            'gothic_stone_loft',
            'red_brick_tenement',
            'brick_warehouse',
            'cream_travertine_gallery',
            'art_deco_spire',
            'copper_mansard_hotel',
          ],
          x,
          z
        );
        const archH = Math.max(22, pickHeight(archId, heightBoost * 0.55, x, z));
        registerPlacedFacade(archId, x, z, archH);
        createArchwayBuilding(x, z, usableW * 0.92, archH, usableD * 0.86, archId, usableW >= usableD);
      } else if (!isDowntown && usableW >= 34 && usableD >= 34 && layoutRoll < 0.56) {
        // 3. PROTOTYPE ROWHOUSE / TENEMENT STRIP + BACK BUILDING (Every neighbor guaranteed different!)
        const rowCount = 3;
        const lotW = Math.max(10, (usableW - 3) / rowCount);
        const lotD = Math.max(15, usableD * 0.45);
        const rowPool: BuildingArchetypeId[] = [
          'brownstone_rowhouse',
          'red_brick_tenement',
          'soho_fire_escape_loft',
          'cast_iron_loft',
          'ochre_stucco_apartments',
          'burgundy_shuttered_townhouse',
          'copper_mansard_hotel',
          'sage_stucco_courtyard',
          'buff_roman_brick_block',
        ];
        for (let r = 0; r < rowCount; r++) {
          const rx = x + (r - 1) * (lotW + 1.1);
          const rz = z - usableD * 0.25;
          const rowId = pickArchetype(rowPool, rx, rz);
          const h1 = pickHeight(rowId, 0, rx, rz);
          registerPlacedFacade(rowId, rx, rz, h1);
          const blankSides: ('px' | 'nx')[] =
            r === 0 ? ['px'] : r === rowCount - 1 ? ['nx'] : ['px', 'nx'];
          createBoxTower(rx, rz, lotW, h1, lotD, rowId, 0, 'cyber_core', {
            addStorefront: true,
            addDetails: true,
            blankSides,
          });
        }
        const bz = z + usableD * 0.26;
        const backId = pickArchetype(zonePool, x, bz);
        const backH = pickHeight(backId, heightBoost * 0.4, x, bz);
        registerPlacedFacade(backId, x, bz, backH);
        createBoxTower(x, bz, usableW * 0.94, backH, usableD * 0.42, backId, 0, 'cyber_core', {
          addStorefront: true,
          addDetails: true,
          blankSides: ['nz'],
        });
      } else if (isIndustrialEdge && usableW >= 32 && layoutRoll < 0.78) {
        // 4. INDUSTRIAL WAREHOUSE / TERMINAL COMPOUND
        const ax = x - usableW * 0.25;
        const bx = x + usableW * 0.25;
        const idA = pickArchetype(industrialZonePool, ax, z);
        const hA = pickHeight(idA, 0, ax, z);
        registerPlacedFacade(idA, ax, z, hA);

        const idB = pickArchetype(industrialZonePool, bx, z + 3);
        const hB = pickHeight(idB, 0, bx, z + 3);
        registerPlacedFacade(idB, bx, z + 3, hB);

        const wA = Math.max(14, usableW * 0.46);
        const wB = Math.max(14, usableW * 0.44);
        createBoxTower(ax, z, wA, hA, usableD * 0.92, idA, 0, 'harbor_pier', {
          addStorefront: true,
          addDetails: true,
          blankSides: ['px'],
        });
        createBoxTower(bx, z + 3, wB, hB, usableD * 0.72, idB, 0, 'harbor_pier', {
          addStorefront: true,
          addDetails: true,
          blankSides: ['nx'],
        });
      } else if (isDowntown && usableW >= 36 && usableD >= 36 && layoutRoll < 0.65) {
        // 5. CYLINDRICAL / CHAMFERED TOWER ON RETAIL PODIUM
        const podiumId = pickArchetype(
          ['prewar_limestone', 'granite_postmodern', 'art_deco_spire', 'cream_travertine_gallery', 'emerald_glaze_deco'],
          x,
          z
        );
        const podiumH = 14 + Math.random() * 6;
        createBoxTower(x, z, usableW * 0.9, podiumH, usableD * 0.9, podiumId, 0, 'cyber_core', {
          addStorefront: true,
          hasUpperTier: true,
          addDetails: false,
        });

        const cylId = pickArchetype(
          ['midcentury_ribbon', 'granite_postmodern', 'landmark_obsidian_tower', 'blue_curtain_diagrid', 'emerald_glaze_deco'],
          x,
          z
        );
        const cylR = Math.min(16, Math.min(usableW, usableD) * 0.34);
        const cylH = pickHeight(cylId, heightBoost * 0.7, x, z);
        registerPlacedFacade(cylId, x, z, podiumH + cylH);
        const cylGeom = new THREE.CylinderGeometry(cylR, cylR, cylH, 20);
        this.applyCylinderFacadeUVs(cylGeom, cylR, cylH, archetypes[cylId].tileMeters);
        const cylMesh = new THREE.Mesh(cylGeom, [facadeMaterials[cylId], materials.roof, materials.roof]);
        cylMesh.position.set(x, podiumH + cylH / 2, z);
        cylMesh.castShadow = true;
        cylMesh.receiveShadow = true;
        this.cityGroup.add(cylMesh);
        this.colliderMeshes.push(cylMesh);

        const topY = podiumH + cylH;
        const ringParapet = new THREE.Mesh(
          new THREE.TorusGeometry(cylR - 0.35, 0.45, 6, 20),
          materials.parapet
        );
        ringParapet.rotation.x = Math.PI / 2;
        ringParapet.position.set(x, topY + 0.35, z);
        this.cityGroup.add(ringParapet);

        const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.5, 16, 8), materials.metal);
        antenna.position.set(x, topY + 8, z);
        this.cityGroup.add(antenna);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 8), beaconRedMat);
        beacon.position.set(x, topY + 16, z);
        this.cityGroup.add(beacon);
        this.beacons.push(beacon);

        this.buildings.push({
          box: new THREE.Box3(
            new THREE.Vector3(x - cylR, podiumH, z - cylR),
            new THREE.Vector3(x + cylR, topY, z + cylR)
          ),
          center: new THREE.Vector3(x, podiumH + cylH / 2, z),
          width: cylR * 2,
          height: cylH,
          depth: cylR * 2,
          roofY: topY,
          type: archetypes[cylId].legacyType,
          archetypeId: cylId,
          district: 'cyber_core',
          shape: 'cylinder',
          radius: cylR,
        });
      } else if (usableW >= 34 && usableD >= 34 && layoutRoll < 0.8) {
        // 6. L-SHAPED COURTYARD BLOCK
        const flipX = Math.random() > 0.5 ? 1 : -1;
        const flipZ = Math.random() > 0.5 ? 1 : -1;
        const mainX = x + flipX * usableW * 0.24;
        const wingX = x - flipX * usableW * 0.24;
        const wingZ = z + flipZ * usableD * 0.24;

        const mainId = pickArchetype(zonePool, mainX, z);
        const hTall = pickHeight(mainId, heightBoost * 0.75, mainX, z);
        registerPlacedFacade(mainId, mainX, z, hTall);

        const wingId = pickArchetype(zonePool, wingX, wingZ);
        const hWing = Math.max(16, Math.round(hTall * (0.55 + Math.random() * 0.25)));
        registerPlacedFacade(wingId, wingX, wingZ, hWing);

        createBoxTower(mainX, z, usableW * 0.46, hTall, usableD * 0.92, mainId, 0, 'cyber_core', {
          addStorefront: true,
          addDetails: true,
          blankSides: [flipX > 0 ? 'nx' : 'px'],
        });
        createBoxTower(wingX, wingZ, usableW * 0.48, hWing, usableD * 0.44, wingId, 0, 'cyber_core', {
          addStorefront: true,
          addDetails: true,
        });
      } else {
        // 7. MULTI-STEPPED SETBACK BUILDING OR ASYMMETRIC TWIN BLOCK LOTS
        const subCount = usableW >= 36 && Math.random() > 0.48 ? 2 : 1;
        for (let s = 0; s < subCount; s++) {
          const offsetX = subCount > 1 ? (s === 0 ? -usableW * 0.26 : usableW * 0.26) : 0;
          const offsetZ = subCount > 1 ? (s === 0 ? -usableD * 0.14 : usableD * 0.14) : 0;
          const w = subCount === 1 ? usableW : Math.max(15, usableW * 0.46);
          const d = subCount === 1 ? usableD : Math.max(16, usableD * 0.62);
          const posX = x + offsetX;
          const posZ = z + offsetZ;
          const id = pickArchetype(zonePool, posX, posZ);
          const h = pickHeight(id, heightBoost, posX, posZ);
          registerPlacedFacade(id, posX, posZ, h);
          const makeSetback = h > 54 && w >= 22 && d >= 22 && Math.random() > 0.35;

          createBoxTower(posX, posZ, w, h, d, id, 0, 'cyber_core', {
            addStorefront: true,
            hasUpperTier: makeSetback,
            addDetails: !makeSetback,
            blankSides: subCount > 1 ? [s === 0 ? 'px' : 'nx'] : undefined,
          });

          if (makeSetback) {
            const w2 = Math.round(w * 0.62);
            const d2 = Math.round(d * 0.62);
            const h2 = 16 + Math.random() * 24;
            const makeThirdTier = h > 85 && w2 >= 18 && Math.random() > 0.5;
            createBoxTower(posX, posZ, w2, h2, d2, id, h, 'cyber_core', {
              addStorefront: false,
              hasUpperTier: makeThirdTier,
              isSetback: true,
              addDetails: !makeThirdTier,
            });
            if (makeThirdTier) {
              const w3 = Math.round(w2 * 0.6);
              const d3 = Math.round(d2 * 0.6);
              const h3 = 12 + Math.random() * 14;
              createBoxTower(posX, posZ, w3, h3, d3, id, h + h2, 'cyber_core', {
                addStorefront: false,
                isSetback: true,
                addDetails: true,
              });
            }
          }
        }
      }
    }

    if (autumnTrunkMatrices.length > 0) {
      const aTrunkInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.26, 0.42, 3.8, 7),
        new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.92 }),
        autumnTrunkMatrices.length
      );
      autumnTrunkMatrices.forEach((m, i) => aTrunkInst.setMatrixAt(i, m));
      aTrunkInst.instanceMatrix.needsUpdate = true;
      aTrunkInst.computeBoundingSphere();
      this.cityGroup.add(aTrunkInst);

      const aCanopyInst = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(2.4, 1),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0.02 }),
        autumnCanopyMatrices.length
      );
      const col = new THREE.Color();
      autumnCanopyMatrices.forEach((m, i) => {
        aCanopyInst.setMatrixAt(i, m);
        col.setHex(autumnCanopyColors[i] ?? 0xc2410c);
        aCanopyInst.setColorAt(i, col);
      });
      aCanopyInst.instanceMatrix.needsUpdate = true;
      if (aCanopyInst.instanceColor) aCanopyInst.instanceColor.needsUpdate = true;
      aCanopyInst.castShadow = true;
      aCanopyInst.computeBoundingSphere();
      this.cityGroup.add(aCanopyInst);
    }

    if (dumpsterMatrices.length > 0) {
      const dumpInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.6, 1.4, 2.4),
        new THREE.MeshStandardMaterial({ color: 0x1f3a2e, roughness: 0.75, metalness: 0.35 }),
        dumpsterMatrices.length
      );
      dumpsterMatrices.forEach((m, i) => dumpInst.setMatrixAt(i, m));
      dumpInst.instanceMatrix.needsUpdate = true;
      dumpInst.computeBoundingSphere();
      this.cityGroup.add(dumpInst);
    }

    if (alleyTrashMatrices.length > 0) {
      const trashInst = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(0.38, 1),
        new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.24, metalness: 0.18 }),
        alleyTrashMatrices.length
      );
      alleyTrashMatrices.forEach((m, i) => trashInst.setMatrixAt(i, m));
      trashInst.instanceMatrix.needsUpdate = true;
      trashInst.computeBoundingSphere();
      this.cityGroup.add(trashInst);
    }

    if (alleyPalletMatrices.length > 0) {
      const palletInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.0, 1.0, 1.0),
        new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.92 }),
        alleyPalletMatrices.length
      );
      alleyPalletMatrices.forEach((m, i) => palletInst.setMatrixAt(i, m));
      palletInst.instanceMatrix.needsUpdate = true;
      palletInst.computeBoundingSphere();
      this.cityGroup.add(palletInst);
    }

    if (alleyPuddleMatrices.length > 0) {
      const puddleInst = new THREE.InstancedMesh(
        new THREE.CircleGeometry(1.0, 14),
        new THREE.MeshStandardMaterial({
          color: 0x0b1220,
          roughness: 0.06,
          metalness: 0.72,
          envMapIntensity: 2.0,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
        alleyPuddleMatrices.length
      );
      alleyPuddleMatrices.forEach((m, i) => puddleInst.setMatrixAt(i, m));
      puddleInst.instanceMatrix.needsUpdate = true;
      puddleInst.computeBoundingSphere();
      this.cityGroup.add(puddleInst);
    }

    if (curbMatrices.length > 0) {
      const curbInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.0, 1.0, 1.0),
        materials.curbTrim,
        curbMatrices.length
      );
      curbMatrices.forEach((m, i) => curbInst.setMatrixAt(i, m));
      curbInst.instanceMatrix.needsUpdate = true;
      curbInst.receiveShadow = true;
      curbInst.computeBoundingSphere();
      this.cityGroup.add(curbInst);
    }

    if (plinthMatrices.length > 0) {
      const plinthInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.0, 0.6, 1.0),
        materials.curbTrim,
        plinthMatrices.length
      );
      plinthMatrices.forEach((m, i) => plinthInst.setMatrixAt(i, m));
      plinthInst.instanceMatrix.needsUpdate = true;
      plinthInst.receiveShadow = true;
      plinthInst.computeBoundingSphere();
      this.cityGroup.add(plinthInst);
    }

    if (drainpipeMatrices.length > 0) {
      const drainpipeInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.11, 0.11, 1.0, 6),
        materials.darkIron,
        drainpipeMatrices.length
      );
      drainpipeMatrices.forEach((m, i) => drainpipeInst.setMatrixAt(i, m));
      drainpipeInst.instanceMatrix.needsUpdate = true;
      drainpipeInst.computeBoundingSphere();
      this.cityGroup.add(drainpipeInst);
    }

    if (benchMatrices.length > 0) {
      const benchInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(2.2, 0.55, 0.72),
        new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88 }),
        benchMatrices.length
      );
      benchMatrices.forEach((m, i) => benchInst.setMatrixAt(i, m));
      benchInst.instanceMatrix.needsUpdate = true;
      benchInst.computeBoundingSphere();
      this.cityGroup.add(benchInst);
    }

    // --- INSTANCED BATCHED PROP & FACADE RELIEF MESHES (60 FPS OPTIMIZATION) ---
    if (corniceInstances.length > 0) {
      const corniceInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 0.38, 1),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.12 }),
        corniceInstances.length
      );
      const col = new THREE.Color();
      corniceInstances.forEach((entry, i) => {
        corniceInst.setMatrixAt(i, entry.matrix);
        col.setHex(entry.color);
        corniceInst.setColorAt(i, col);
      });
      corniceInst.instanceMatrix.needsUpdate = true;
      if (corniceInst.instanceColor) corniceInst.instanceColor.needsUpdate = true;
      corniceInst.computeBoundingSphere();
      this.cityGroup.add(corniceInst);
    }

    if (bollardMatrices.length > 0) {
      const bollardInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.45, 0.45, 0.45),
        materials.metal,
        bollardMatrices.length
      );
      bollardMatrices.forEach((m, i) => bollardInst.setMatrixAt(i, m));
      bollardInst.instanceMatrix.needsUpdate = true;
      bollardInst.computeBoundingSphere();
      this.cityGroup.add(bollardInst);
    }

    if (acMiniMatrices.length > 0) {
      const acInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.15, 1.1, 1.15),
        materials.doghouse,
        acMiniMatrices.length
      );
      acMiniMatrices.forEach((m, i) => acInst.setMatrixAt(i, m));
      acInst.instanceMatrix.needsUpdate = true;
      acInst.computeBoundingSphere();
      this.cityGroup.add(acInst);
    }

    if (wallACMatrices.length > 0) {
      const wallAcInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.95, 0.55, 0.65),
        materials.metal,
        wallACMatrices.length
      );
      wallACMatrices.forEach((m, i) => wallAcInst.setMatrixAt(i, m));
      wallAcInst.instanceMatrix.needsUpdate = true;
      wallAcInst.computeBoundingSphere();
      this.cityGroup.add(wallAcInst);
    }

    if (conduitMatrices.length > 0) {
      const pipeInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.24, 0.24, 1.0, 8),
        materials.metal,
        conduitMatrices.length
      );
      conduitMatrices.forEach((m, i) => pipeInst.setMatrixAt(i, m));
      pipeInst.instanceMatrix.needsUpdate = true;
      pipeInst.computeBoundingSphere();
      this.cityGroup.add(pipeInst);
    }

    if (dishMatrices.length > 0) {
      const dishInst = new THREE.InstancedMesh(
        new THREE.ConeGeometry(1.15, 0.65, 12, 1, true),
        materials.metal,
        dishMatrices.length
      );
      dishMatrices.forEach((m, i) => dishInst.setMatrixAt(i, m));
      dishInst.instanceMatrix.needsUpdate = true;
      dishInst.computeBoundingSphere();
      this.cityGroup.add(dishInst);
    }

    if (fireBalconyMatrices.length > 0) {
      const balconyInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1.25, 0.2, 5.4),
        materials.darkIron,
        fireBalconyMatrices.length
      );
      fireBalconyMatrices.forEach((m, i) => balconyInst.setMatrixAt(i, m));
      balconyInst.instanceMatrix.needsUpdate = true;
      balconyInst.computeBoundingSphere();
      this.cityGroup.add(balconyInst);
    }

    if (fireRailMatrices.length > 0) {
      const railInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.08, 0.85, 5.4),
        materials.darkIron,
        fireRailMatrices.length
      );
      fireRailMatrices.forEach((m, i) => railInst.setMatrixAt(i, m));
      railInst.instanceMatrix.needsUpdate = true;
      railInst.computeBoundingSphere();
      this.cityGroup.add(railInst);
    }

    if (fireLadderMatrices.length > 0) {
      const ladderInst = new THREE.InstancedMesh(
        new THREE.BoxGeometry(0.14, 5.8, 0.52),
        materials.darkIron,
        fireLadderMatrices.length
      );
      fireLadderMatrices.forEach((m, i) => ladderInst.setMatrixAt(i, m));
      ladderInst.instanceMatrix.needsUpdate = true;
      ladderInst.computeBoundingSphere();
      this.cityGroup.add(ladderInst);
    }

    if (marketLanternWarmMatrices.length > 0) {
      const lanternWarmInst = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.42, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfef08a }),
        marketLanternWarmMatrices.length
      );
      marketLanternWarmMatrices.forEach((m, i) => lanternWarmInst.setMatrixAt(i, m));
      lanternWarmInst.instanceMatrix.needsUpdate = true;
      lanternWarmInst.computeBoundingSphere();
      this.cityGroup.add(lanternWarmInst);
    }

    if (marketLanternRedMatrices.length > 0) {
      const lanternRedInst = new THREE.InstancedMesh(
        new THREE.SphereGeometry(0.44, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xf43f5e }),
        marketLanternRedMatrices.length
      );
      marketLanternRedMatrices.forEach((m, i) => lanternRedInst.setMatrixAt(i, m));
      lanternRedInst.instanceMatrix.needsUpdate = true;
      lanternRedInst.computeBoundingSphere();
      this.cityGroup.add(lanternRedInst);
    }

    if (sakuraTrunkMatrices.length > 0) {
      const trunkInst = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.28, 0.42, 3.8, 7),
        new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.9 }),
        sakuraTrunkMatrices.length
      );
      sakuraTrunkMatrices.forEach((m, i) => trunkInst.setMatrixAt(i, m));
      trunkInst.instanceMatrix.needsUpdate = true;
      trunkInst.computeBoundingSphere();
      this.cityGroup.add(trunkInst);

      const canopyInst = new THREE.InstancedMesh(
        new THREE.DodecahedronGeometry(2.6, 1),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, emissive: 0xbe185d, emissiveIntensity: 0.15, roughness: 0.75 }),
        sakuraCanopyMatrices.length
      );
      sakuraCanopyMatrices.forEach((m, i) => canopyInst.setMatrixAt(i, m));
      canopyInst.instanceMatrix.needsUpdate = true;
      canopyInst.computeBoundingSphere();
      this.cityGroup.add(canopyInst);
    }
  }

  private generateStreetProps() {
    const positions: { x: number; z: number }[] = [];

    for (const blk of this.cityBlocks) {
      if (blk.w < 24 || blk.d < 24) continue;
      // Place corner & mid-block lampposts neatly along sidewalk curbs
      positions.push(
        { x: blk.minX + 1.0, z: blk.minZ + 2.5 },
        { x: blk.maxX - 1.0, z: blk.maxZ - 2.5 },
        { x: blk.minX + 1.0, z: blk.cz },
        { x: blk.maxX - 1.0, z: blk.cz }
      );
    }

    this.lampPositions = positions;
    if (positions.length === 0) return;

    const lampGeom = new THREE.CylinderGeometry(0.11, 0.16, 6.4, 6);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 });
    const bulbGeom = new THREE.SphereGeometry(0.32, 6, 6);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const poleInst = new THREE.InstancedMesh(lampGeom, lampMat, positions.length);
    const bulbInst = new THREE.InstancedMesh(bulbGeom, bulbMat, positions.length);
    const dummy = new THREE.Object3D();

    positions.forEach((p, idx) => {
      dummy.position.set(p.x, 3.2, p.z);
      dummy.updateMatrix();
      poleInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, 6.35, p.z);
      dummy.updateMatrix();
      bulbInst.setMatrixAt(idx, dummy.matrix);
    });

    poleInst.instanceMatrix.needsUpdate = true;
    poleInst.computeBoundingSphere();
    bulbInst.instanceMatrix.needsUpdate = true;
    bulbInst.computeBoundingSphere();

    this.cityGroup.add(poleInst);
    this.cityGroup.add(bulbInst);
  }

  /**
   * Procedural Moving Traffic: High-fidelity NYC Yellow Cabs, NYPD Cruisers,
   * MTA City Buses, and Sports Sedans with rotating 3D wheels, headlights, and strobes.
   */
  private generateTraffic() {
    const half = this.citySize / 2;

    // Shared Vehicle Materials
    const yellowTaxiMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.3 });
    const policeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.2 });
    const policeNavyMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.25, metalness: 0.4 });
    const sportsCrimsonMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.18, metalness: 0.5 });
    const sedanBlackMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.6 });
    const busBlueMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.3 });
    const busWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.3, metalness: 0.2 });
    const darkWindowMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.1, metalness: 0.9 });
    const litBusWindowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.75 });
    const bumperMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8, metalness: 0.3 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.85 });
    const headlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const taillightMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const taxiSignMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const strobeRedMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const strobeBlueMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });

    // High-Fidelity Automotive Fascia Materials
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, metalness: 0.95, roughness: 0.1 });
    const grilleMeshMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85, metalness: 0.4 });
    const headlightHousingMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.35, metalness: 0.7 });
    const headlightLensMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfef08a,
      emissiveIntensity: 0.95,
      roughness: 0.1,
    });
    const drlMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });
    const foglightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const taillightRedMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.8,
      roughness: 0.2,
    });
    const taillightAmberMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const reverseLightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const licensePlateMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.1 });
    const licenseFrameMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.8 });

    const trolleyTealMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.28, metalness: 0.35 });
    const trolleyCreamMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.32, metalness: 0.15 });
    const motoRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.2, metalness: 0.55 });
    const motoCyanMat = new THREE.MeshStandardMaterial({ color: 0x06b6d4, roughness: 0.2, metalness: 0.55 });
    const helmetMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.15, metalness: 0.65 });
    const jacketMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72 });

    this.headlightBeamMat = new THREE.MeshBasicMaterial({
      map: CityLivingDetails.createHeadlightBeamTexture(),
      transparent: true,
      opacity: 0.32,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const beamGeomCar = new THREE.PlaneGeometry(2.8, 9.5);
    beamGeomCar.rotateX(-Math.PI / 2);
    const beamGeomMoto = new THREE.PlaneGeometry(1.75, 7.2);
    beamGeomMoto.rotateX(-Math.PI / 2);

    // Helper: Build a realistic aerodynamic vehicle with smoothly rounded corners & curved greenhouse
    const buildVehicle = (type: 'cab' | 'police' | 'bus' | 'sports' | 'sedan' | 'suv' | 'moto' | 'trolley') => {
      const group = new THREE.Group();
      const wheels: THREE.Mesh[] = [];
      let policeStrobe: { red: THREE.Mesh; blue: THREE.Mesh } | undefined;

      const isMoto = type === 'moto';
      const isTrolley = type === 'trolley';
      const isBus = type === 'bus' || isTrolley;
      const isSuv = type === 'suv';
      const isSports = type === 'sports';

      const length = isTrolley ? 11.2 : isBus ? 10.4 : isMoto ? 2.25 : isSuv ? 4.9 : 4.6;
      const width = isBus ? 2.5 : isMoto ? 0.72 : isSuv ? 2.15 : 2.0;
      const bodyH = isBus ? 2.6 : isSuv ? 1.05 : isSports ? 0.72 : 0.85;

      // Materials selection
      const suvMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.4 });
      let mainMat =
        type === 'cab'
          ? yellowTaxiMat
          : type === 'police'
          ? policeWhiteMat
          : type === 'sports'
          ? sportsCrimsonMat
          : type === 'trolley'
          ? trolleyTealMat
          : type === 'bus'
          ? busBlueMat
          : type === 'suv'
          ? suvMat
          : sedanBlackMat;

      if (isMoto) {
        // --- SPORT MOTORCYCLE WITH MOUNTED HELMETED RIDER ---
        const bikeMat = Math.random() > 0.45 ? motoRedMat : motoCyanMat;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 1.35), bumperMat);
        frame.position.set(0, 0.48, 0);
        group.add(frame);

        const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.92), bikeMat);
        cowl.position.set(0, 0.72, 0.34);
        cowl.rotation.x = 0.22;
        group.add(cowl);

        const tank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.62), bikeMat);
        tank.position.set(0, 0.86, 0.14);
        group.add(tank);

        const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.7), bumperMat);
        seat.position.set(0, 0.78, -0.34);
        group.add(seat);

        const handlebar = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.08), chromeMat);
        handlebar.position.set(0, 0.98, 0.56);
        group.add(handlebar);

        const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), headlightLensMat);
        hl.position.set(0, 0.78, 0.88);
        group.add(hl);

        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.06), taillightRedMat);
        tl.position.set(0, 0.78, -0.82);
        group.add(tl);

        for (const exX of [-0.17, 0.17]) {
          const ex = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.65, 8), chromeMat);
          ex.rotation.x = Math.PI / 2 - 0.12;
          ex.position.set(exX, 0.42, -0.55);
          group.add(ex);
        }

        // Mounted Rider leaning slightly forward gripping bars
        const riderTorso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.22), jacketMat);
        riderTorso.position.set(0, 1.08, -0.14);
        riderTorso.rotation.x = 0.42;
        group.add(riderTorso);

        const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), helmetMat);
        helmet.position.set(0, 1.44, 0.04);
        group.add(helmet);

        const visor = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.12), darkWindowMat);
        visor.position.set(0, 1.44, 0.14);
        group.add(visor);

        for (const side of [-1, 1]) {
          const arm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.52), jacketMat);
          arm.position.set(side * 0.24, 1.12, 0.22);
          arm.rotation.x = 0.25;
          group.add(arm);

          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.16), bumperMat);
          leg.position.set(side * 0.2, 0.56, -0.12);
          group.add(leg);
        }

        const mWheelG = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 12);
        const mRimG = new THREE.CylinderGeometry(0.18, 0.18, 0.16, 8);
        for (const wz of [0.74, -0.74]) {
          const w = new THREE.Mesh(mWheelG, tireMat);
          w.rotation.z = Math.PI / 2;
          w.position.set(0, 0.32, wz);
          group.add(w);
          const r = new THREE.Mesh(mRimG, rimMat);
          w.add(r);
          wheels.push(w);
        }

        const beamMesh = new THREE.Mesh(beamGeomMoto, this.headlightBeamMat);
        beamMesh.position.set(0, 0.045, length / 2 + 3.5);
        group.add(beamMesh);

        return { group, wheels, frontSteerPivots: [], policeStrobe: undefined, length, width, height: 1.55 };
      }

      if (isBus) {
        const lowerMat = isTrolley ? trolleyTealMat : busBlueMat;
        const upperMat = isTrolley ? trolleyCreamMat : busWhiteMat;
        // --- MTA METROPOLITAN BUS / CITY TROLLEYBUS ---
        const cornerR = 0.35;
        // Bus lower body
        const busLower = new THREE.Mesh(new THREE.BoxGeometry(width - cornerR * 2, 1.4, length - cornerR * 2), lowerMat);
        busLower.position.y = 1.25;
        group.add(busLower);

        // 4 Rounded Corner Pillars on Lower Bus Body
        for (const [cx, cz] of [
          [-width / 2 + cornerR, length / 2 - cornerR],
          [width / 2 - cornerR, length / 2 - cornerR],
          [-width / 2 + cornerR, -length / 2 + cornerR],
          [width / 2 - cornerR, -length / 2 + cornerR],
        ]) {
          const cornerPillar = new THREE.Mesh(
            new THREE.CylinderGeometry(cornerR, cornerR, 1.4, 12),
            lowerMat
          );
          cornerPillar.position.set(cx, 1.25, cz);
          group.add(cornerPillar);
        }

        // Side body fillers
        const sideFillL = new THREE.Mesh(new THREE.BoxGeometry(cornerR, 1.4, length - cornerR * 2), lowerMat);
        sideFillL.position.set(-width / 2 + cornerR / 2, 1.25, 0);
        group.add(sideFillL);
        const sideFillR = sideFillL.clone();
        sideFillR.position.x = width / 2 - cornerR / 2;
        group.add(sideFillR);

        // Rounded bus front nose visor
        const busNose = new THREE.Mesh(
          new THREE.CylinderGeometry(width * 0.46, width * 0.46, 1.4, 16, 1, false, -Math.PI / 2, Math.PI),
          lowerMat
        );
        busNose.rotation.z = Math.PI / 2;
        busNose.position.set(0, 1.25, length / 2 - cornerR);
        group.add(busNose);

        // Bus Upper Window Greenhouse
        const busUpper = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, 1.05, length - 0.4), upperMat);
        busUpper.position.y = 2.45;
        group.add(busUpper);

        // Rounded bus roof crown
        const roofCrown = new THREE.Mesh(
          new THREE.CylinderGeometry(width * 0.48, width * 0.48, length - 0.4, 16, 1, false, 0, Math.PI),
          upperMat
        );
        roofCrown.rotation.x = Math.PI / 2;
        roofCrown.position.set(0, 2.92, 0);
        group.add(roofCrown);

        // Panoramic glowing passenger windows
        const winL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, length - 1.4), litBusWindowMat);
        winL.position.set(-width / 2 - 0.02, 2.1, 0);
        group.add(winL);
        const winR = winL.clone();
        winR.position.x = width / 2 + 0.02;
        group.add(winR);

        // Panoramic curved windshield
        const windshield = new THREE.Mesh(
          new THREE.CylinderGeometry(width * 0.47, width * 0.47, 0.85, 16, 1, false, -Math.PI / 2, Math.PI),
          darkWindowMat
        );
        windshield.rotation.z = Math.PI / 2;
        windshield.position.set(0, 2.15, length / 2 - 0.35);
        group.add(windshield);

        // Digital destination display banner
        const destMesh = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.28, 0.12), taxiSignMat);
        destMesh.position.set(0, 2.76, length / 2 - 0.15);
        group.add(destMesh);

        // Roof trolley collector poles & glowing tip contact shoes for city trolleybuses
        if (isTrolley) {
          const baseMount = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 1.4), bumperMat);
          baseMount.position.set(0, 3.4, -0.6);
          group.add(baseMount);
          const contactMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
          for (const px of [-0.36, 0.36]) {
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.045, 3.6, 6), chromeMat);
            pole.rotation.x = -0.78;
            pole.position.set(px, 4.55, -1.9);
            group.add(pole);
            const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), contactMat);
            tip.position.set(px, 5.75, -3.15);
            group.add(tip);
          }
        }
      } else {
        // --- AERODYNAMIC SEDAN / TAXI / POLICE / SPORTS / SUV WITH ROUNDED CORNERS ---
        const cornerR = isSports ? 0.38 : 0.32;
        const halfW = width / 2;
        const halfL = length / 2;

        // 1. Lower Chassis with smooth corner fillets
        const chassis = new THREE.Mesh(
          new THREE.BoxGeometry(width - cornerR * 2, 0.32, length - cornerR * 2),
          bumperMat
        );
        chassis.position.y = 0.40;
        group.add(chassis);

        // 2. Main Car Body with 4 Smooth Vertical Rounded Corner Fillets
        // Central body box
        const mainCore = new THREE.Mesh(
          new THREE.BoxGeometry(width - cornerR * 2, bodyH, length - cornerR * 2),
          mainMat
        );
        mainCore.position.y = 0.74;
        group.add(mainCore);

        // Side body extensions to flush edges
        const sideBoxL = new THREE.Mesh(new THREE.BoxGeometry(cornerR, bodyH, length - cornerR * 2), mainMat);
        sideBoxL.position.set(-halfW + cornerR / 2, 0.74, 0);
        group.add(sideBoxL);
        const sideBoxR = sideBoxL.clone();
        sideBoxR.position.x = halfW - cornerR / 2;
        group.add(sideBoxR);

        // 4 Rounded Corner Pillars (eliminates square corners completely!)
        const cornerGeom = new THREE.CylinderGeometry(cornerR, cornerR, bodyH, 12);
        for (const [cx, cz] of [
          [-halfW + cornerR, halfL - cornerR],
          [halfW - cornerR, halfL - cornerR],
          [-halfW + cornerR, -halfL + cornerR],
          [halfW - cornerR, -halfL + cornerR],
        ]) {
          const cornerMesh = new THREE.Mesh(cornerGeom, mainMat);
          cornerMesh.position.set(cx, 0.74, cz);
          group.add(cornerMesh);
        }

        // 3. AUTHENTIC AUTOMOTIVE HOOD, CABIN & TRUNK SCULPTING (Natural slopes and clean proportions)
        const cabinW = width - 0.34;
        const cabinL = length * (isSuv ? 0.65 : 0.52);
        const cabinH = isSuv ? 0.78 : 0.62;
        const cabinY = 0.74 + bodyH / 2 + cabinH / 2;
        const cabinCenterZ = isSuv ? -0.05 : -0.15;

        const hoodL = length * (isSuv ? 0.32 : isSports ? 0.36 : 0.34);
        const trunkL = length * (isSuv ? 0.14 : isSports ? 0.22 : 0.26);

        // A) Sloping Front Hood (Tapers down gracefully towards front fascia)
        const hoodMesh = new THREE.Mesh(
          new THREE.BoxGeometry(width - 0.22, 0.08, hoodL),
          mainMat
        );
        const hoodAngle = isSuv ? 0.04 : 0.09;
        hoodMesh.rotation.x = hoodAngle;
        hoodMesh.position.set(0, 0.74 + bodyH * 0.42, cabinCenterZ + cabinL / 2 + hoodL / 2 - 0.06);
        group.add(hoodMesh);

        // Central sculpted hood power bulge (cowl crease)
        const hoodBulge = new THREE.Mesh(
          new THREE.BoxGeometry((width - 0.22) * 0.48, 0.035, hoodL * 0.92),
          mainMat
        );
        hoodBulge.rotation.x = hoodAngle;
        hoodBulge.position.set(0, 0.77 + bodyH * 0.42, cabinCenterZ + cabinL / 2 + hoodL / 2 - 0.06);
        group.add(hoodBulge);

        // Front Fascia / Nose Cap between hood and bumper
        const frontNose = new THREE.Mesh(
          new THREE.BoxGeometry(width - 0.16, bodyH * 0.55, 0.24),
          mainMat
        );
        frontNose.position.set(0, 0.62, halfL - 0.12);
        group.add(frontNose);

        // B) Rear Trunk Decklid (Natural backward slope into rear fascia)
        if (!isSuv) {
          const trunkMesh = new THREE.Mesh(
            new THREE.BoxGeometry(width - 0.24, 0.08, trunkL),
            mainMat
          );
          trunkMesh.rotation.x = -0.05;
          trunkMesh.position.set(0, 0.72 + bodyH * 0.38, cabinCenterZ - cabinL / 2 - trunkL / 2 + 0.06);
          group.add(trunkMesh);

          // Integrated ducktail / trailing lip spoiler
          const trunkLip = new THREE.Mesh(
            new THREE.BoxGeometry(width - 0.26, 0.05, 0.14),
            isSports ? sportsCrimsonMat : mainMat
          );
          trunkLip.position.set(0, 0.76 + bodyH * 0.38, -halfL + 0.14);
          group.add(trunkLip);
        }

        // Rear Fascia panel connecting trunk to bumper
        const rearFascia = new THREE.Mesh(
          new THREE.BoxGeometry(width - 0.16, bodyH * 0.55, 0.24),
          mainMat
        );
        rearFascia.position.set(0, 0.62, -halfL + 0.12);
        group.add(rearFascia);

        // C) Sculpted Aerodynamic Front & Rear Bumpers (Curved, seamless, no glitches)
        // Front Bumper: Body-colored curved upper fascia + lower aerodynamic splitter
        const frontBumperUpper = new THREE.Mesh(
          new THREE.BoxGeometry(width - 0.06, 0.28, 0.34),
          mainMat
        );
        frontBumperUpper.position.set(0, 0.44, halfL - 0.10);
        group.add(frontBumperUpper);

        const frontSplitter = new THREE.Mesh(
          new THREE.BoxGeometry(width - 0.02, 0.09, 0.36),
          bumperMat
        );
        frontSplitter.position.set(0, 0.28, halfL - 0.08);
        group.add(frontSplitter);

        // Rear Bumper: Sculpted body-colored fascia + integrated lower diffuser
        const rearBumperUpper = new THREE.Mesh(
          new THREE.BoxGeometry(width - 0.06, 0.28, 0.34),
          mainMat
        );
        rearBumperUpper.position.set(0, 0.44, -halfL + 0.10);
        group.add(rearBumperUpper);

        const rearDiffuser = new THREE.Mesh(
          new THREE.BoxGeometry(width - 0.02, 0.10, 0.36),
          bumperMat
        );
        rearDiffuser.position.set(0, 0.28, -halfL + 0.08);
        group.add(rearDiffuser);

        // Rear Diffuser Aerodynamic Vertical Aero Fins
        for (const finX of [-0.45, -0.15, 0.15, 0.45]) {
          const fin = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.22), bumperMat);
          fin.position.set(finX, 0.28, -halfL - 0.08);
          group.add(fin);
        }

        // 4. Passenger Cabin & Sleek Monolithic Automotive Roof Architecture
        // Dark Tinted Glass Greenhouse
        const greenhouse = new THREE.Mesh(
          new THREE.BoxGeometry(cabinW, cabinH - 0.04, cabinL - 0.06),
          darkWindowMat
        );
        greenhouse.position.set(0, cabinY - 0.02, cabinCenterZ);
        group.add(greenhouse);

        // REALISTIC MONOLITHIC CAR ROOF: Single seamless shell with clean beveled cantrails
        const roofLen = cabinL * 0.98;
        const roofWid = cabinW + 0.08;
        const roofYPos = cabinY + cabinH / 2 + 0.01;

        // 1) Main seamless sheet-metal roof canopy
        const roofPanel = new THREE.Mesh(
          new THREE.BoxGeometry(roofWid, 0.08, roofLen),
          mainMat
        );
        roofPanel.position.set(0, roofYPos, cabinCenterZ);
        group.add(roofPanel);

        // 2) Subtle aerodynamic roof crown - solid contoured center spine (no intersecting cylinders)
        const roofSpine = new THREE.Mesh(
          new THREE.BoxGeometry(roofWid * 0.82, 0.03, roofLen * 0.90),
          mainMat
        );
        roofSpine.position.set(0, roofYPos + 0.045, cabinCenterZ);
        group.add(roofSpine);

        // 3) Embossed Tinted Sunroof with Raised Rubber Gasket Trim (Zero z-fighting)
        const gasketMat = new THREE.MeshStandardMaterial({
          color: 0x09090b,
          roughness: 0.9,
          metalness: 0.1,
        });
        const sunroofGlassMat = new THREE.MeshStandardMaterial({
          color: 0x020617,
          roughness: 0.1,
          metalness: 0.85,
        });

        // Raised rubber gasket frame
        const gasket = new THREE.Mesh(
          new THREE.BoxGeometry(roofWid * 0.58, 0.025, roofLen * 0.44),
          gasketMat
        );
        gasket.position.set(0, roofYPos + 0.065, cabinCenterZ + (isSuv ? 0.08 : 0.04));
        group.add(gasket);

        // Glossy dark sunroof glass panel
        const sunroofGlass = new THREE.Mesh(
          new THREE.BoxGeometry(roofWid * 0.54, 0.026, roofLen * 0.40),
          sunroofGlassMat
        );
        sunroofGlass.position.set(0, roofYPos + 0.072, cabinCenterZ + (isSuv ? 0.08 : 0.04));
        group.add(sunroofGlass);

        // 4) Front Windshield Upper Brow Header & Rear Roof Lip
        const frontBrow = new THREE.Mesh(
          new THREE.BoxGeometry(roofWid, 0.07, 0.12),
          mainMat
        );
        frontBrow.position.set(0, roofYPos - 0.02, cabinCenterZ + roofLen / 2);
        group.add(frontBrow);

        const rearBrow = new THREE.Mesh(
          new THREE.BoxGeometry(roofWid, 0.07, 0.12),
          mainMat
        );
        rearBrow.position.set(0, roofYPos - 0.02, cabinCenterZ - roofLen / 2);
        group.add(rearBrow);

        // A-Pillars (Front Angled Windshield Posts on Left & Right)
        const aPillarGeom = new THREE.BoxGeometry(0.08, 0.08, cabinL * 0.42);
        const aPillarL = new THREE.Mesh(aPillarGeom, mainMat);
        aPillarL.position.set(-cabinW / 2 + 0.02, cabinY, cabinCenterZ + cabinL * 0.34);
        aPillarL.rotation.x = -0.52;
        aPillarL.rotation.y = 0.08;
        group.add(aPillarL);

        const aPillarR = new THREE.Mesh(aPillarGeom, mainMat);
        aPillarR.position.set(cabinW / 2 - 0.02, cabinY, cabinCenterZ + cabinL * 0.34);
        aPillarR.rotation.x = -0.52;
        aPillarR.rotation.y = -0.08;
        group.add(aPillarR);

        // B-Pillars (Center Dividing Vertical Posts between front & rear windows)
        const bPillarGeom = new THREE.BoxGeometry(0.06, cabinH - 0.02, 0.12);
        const bPillarL = new THREE.Mesh(bPillarGeom, bumperMat);
        bPillarL.position.set(-cabinW / 2 - 0.01, cabinY - 0.02, cabinCenterZ - 0.05);
        group.add(bPillarL);

        const bPillarR = new THREE.Mesh(bPillarGeom, bumperMat);
        bPillarR.position.set(cabinW / 2 + 0.01, cabinY - 0.02, cabinCenterZ - 0.05);
        group.add(bPillarR);

        // C-Pillars (Rear Quarter Posts into trunk)
        const cPillarGeom = new THREE.BoxGeometry(0.12, 0.08, cabinL * 0.40);
        const cPillarL = new THREE.Mesh(cPillarGeom, mainMat);
        cPillarL.position.set(-cabinW / 2 + 0.03, cabinY, cabinCenterZ - cabinL * 0.34);
        cPillarL.rotation.x = 0.52;
        cPillarL.rotation.y = -0.08;
        group.add(cPillarL);

        const cPillarR = new THREE.Mesh(cPillarGeom, mainMat);
        cPillarR.position.set(cabinW / 2 - 0.03, cabinY, cabinCenterZ - cabinL * 0.34);
        cPillarR.rotation.x = 0.52;
        cPillarR.rotation.y = 0.08;
        group.add(cPillarR);

        // Raked Aerodynamic Windshield Glass
        const windshield = new THREE.Mesh(
          new THREE.PlaneGeometry(cabinW - 0.08, 0.74),
          darkWindowMat
        );
        windshield.rotation.x = -0.56;
        windshield.position.set(0, cabinY, cabinCenterZ + cabinL / 2 + 0.02);
        group.add(windshield);

        // Sloped Rear Glass Window
        const rearWindow = new THREE.Mesh(
          new THREE.PlaneGeometry(cabinW - 0.08, 0.70),
          darkWindowMat
        );
        rearWindow.rotation.x = 0.56;
        rearWindow.rotation.y = Math.PI;
        rearWindow.position.set(0, cabinY, cabinCenterZ - cabinL / 2 - 0.02);
        group.add(rearWindow);

        // Aerodynamic Side Door Mirrors (Driver & Passenger)
        for (const side of [-1, 1]) {
          const mirror = new THREE.Mesh(
            new THREE.BoxGeometry(0.16, 0.09, 0.14),
            mainMat
          );
          mirror.position.set(side * (halfW + 0.06), 0.74 + bodyH / 2 + 0.12, cabinCenterZ + cabinL * 0.28);
          group.add(mirror);

          // Reflective mirror glass
          const mirrorGlass = new THREE.Mesh(
            new THREE.PlaneGeometry(0.12, 0.07),
            new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.95, roughness: 0.1 })
          );
          mirrorGlass.position.set(side * (halfW + 0.06), 0.74 + bodyH / 2 + 0.12, cabinCenterZ + cabinL * 0.28 - 0.075);
          mirrorGlass.rotation.y = Math.PI;
          group.add(mirrorGlass);
        }

        // Front Radiator Grille with Chrome Trim Surround & Center Badge
        const grilleW = width * (isSuv ? 0.62 : 0.54);
        const grilleH = isSuv ? 0.32 : 0.24;
        const grilleMesh = new THREE.Mesh(new THREE.BoxGeometry(grilleW, grilleH, 0.08), grilleMeshMat);
        grilleMesh.position.set(0, 0.64, halfL + 0.02);
        group.add(grilleMesh);

        // Chrome Grille Surround Trim
        const grilleTrim = new THREE.Mesh(new THREE.BoxGeometry(grilleW + 0.04, grilleH + 0.04, 0.02), chromeMat);
        grilleTrim.position.set(0, 0.64, halfL + 0.01);
        group.add(grilleTrim);

        // Center Hood/Grille Chrome Emblem Badge
        const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 8), chromeMat);
        badge.rotation.x = Math.PI / 2;
        badge.position.set(0, 0.64, halfL + 0.07);
        group.add(badge);

        // Front Fog Lights / Corner Aero Air Dams
        for (const fogX of [-halfW + 0.28, halfW - 0.28]) {
          const fogHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.08), bumperMat);
          fogHousing.position.set(fogX, 0.38, halfL + 0.03);
          group.add(fogHousing);

          const fogLight = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 8), foglightMat);
          fogLight.rotation.x = Math.PI / 2;
          fogLight.position.set(fogX, 0.38, halfL + 0.075);
          group.add(fogLight);
        }

        // Front License Plate
        const plateMountF = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.04), licenseFrameMat);
        plateMountF.position.set(0, 0.38, halfL + 0.08);
        group.add(plateMountF);

        const plateMeshF = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.02), licensePlateMat);
        plateMeshF.position.set(0, 0.38, halfL + 0.10);
        group.add(plateMeshF);

        // Rear Recessed License Plate & Plate Brow
        const plateMountR = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.18, 0.04), licenseFrameMat);
        plateMountR.position.set(0, 0.44, -halfL - 0.06);
        group.add(plateMountR);

        const plateMeshR = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.14, 0.02), licensePlateMat);
        plateMeshR.position.set(0, 0.44, -halfL - 0.08);
        group.add(plateMeshR);

        // Dual Chrome Exhaust Pipes (all cars receive realistic exhausts, sports cars get quad exhausts)
        const exhaustRadius = isSports ? 0.07 : 0.06;
        const exhaustOffsets = isSports ? [-0.52, -0.38, 0.38, 0.52] : [-0.48, 0.48];
        for (const exX of exhaustOffsets) {
          const exPipe = new THREE.Mesh(
            new THREE.CylinderGeometry(exhaustRadius, exhaustRadius, 0.22, 10),
            chromeMat
          );
          exPipe.rotation.x = Math.PI / 2;
          exPipe.position.set(exX, 0.30, -halfL - 0.08);
          group.add(exPipe);
        }

        // SUV Roof Luggage Rails
        if (isSuv) {
          const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8 });
          const railL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, cabinL * 0.85), railMat);
          railL.position.set(-cabinW / 2 + 0.08, cabinY + cabinH / 2 + 0.12, -0.15);
          group.add(railL);
          const railR = railL.clone();
          railR.position.x = cabinW / 2 - 0.08;
          group.add(railR);
        }

        // Taxi Medallion Lightbar on roof with clean pedestal mount
        if (type === 'cab') {
          const mount = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.16), bumperMat);
          mount.position.set(0, cabinY + cabinH / 2 + 0.065, -0.15);
          group.add(mount);

          const sign = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.24, 0.28), taxiSignMat);
          sign.position.set(0, cabinY + cabinH / 2 + 0.20, -0.15);
          group.add(sign);
        }

        // Police Siren Lightbar on roof with elevated aerodynamic crossbar
        if (type === 'police') {
          const barBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 0.18), bumperMat);
          barBase.position.set(0, cabinY + cabinH / 2 + 0.075, -0.15);
          group.add(barBase);

          // Dual mounting feet
          for (const footX of [-0.36, 0.36]) {
            const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 0.14), bumperMat);
            foot.position.set(footX, cabinY + cabinH / 2 + 0.045, -0.15);
            group.add(foot);
          }

          const redStrobe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.18), strobeRedMat);
          redStrobe.position.set(-0.25, cabinY + cabinH / 2 + 0.175, -0.15);
          group.add(redStrobe);

          const blueStrobe = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.15, 0.18), strobeBlueMat);
          blueStrobe.position.set(0.25, cabinY + cabinH / 2 + 0.175, -0.15);
          group.add(blueStrobe);

          policeStrobe = { red: redStrobe, blue: blueStrobe };

          // Police door navy decals
          const doorL = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.52), policeNavyMat);
          doorL.position.set(-halfW - 0.02, 0.75, -0.1);
          doorL.rotation.y = -Math.PI / 2;
          group.add(doorL);

          const doorR = doorL.clone();
          doorR.position.x = halfW + 0.02;
          doorR.rotation.y = Math.PI / 2;
          group.add(doorR);
        }

        // Sports car rear aerodynamic wing with elevated stanchions
        if (isSports) {
          const wing = new THREE.Mesh(new THREE.BoxGeometry(width - 0.04, 0.06, 0.34), sportsCrimsonMat);
          wing.position.set(0, 1.15, -halfL + 0.28);
          group.add(wing);

          // Dual wing mounting stanchions
          for (const stanchionX of [-0.48, 0.48]) {
            const stanchion = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.20, 0.16), bumperMat);
            stanchion.position.set(stanchionX, 1.05, -halfL + 0.28);
            group.add(stanchion);
          }
        }
      }

      // --- HIGH-FIDELITY AUTOMOTIVE LIGHTING CLUSTERS ---
      if (isBus) {
        // BUS FRONT: Twin Rectangular Halogen Headlights with Bezel & Front Plate
        for (const side of [-1, 1]) {
          const busHlBezel = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.26, 0.06), bumperMat);
          busHlBezel.position.set(side * (width / 2 - 0.45), 0.72, length / 2 + 0.02);
          group.add(busHlBezel);

          const busHlLens = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.20, 0.04), headlightLensMat);
          busHlLens.position.set(side * (width / 2 - 0.45), 0.72, length / 2 + 0.045);
          group.add(busHlLens);

          // BUS REAR: Vertical 3-Tier Transit Taillights (Red / Amber / Reverse)
          const busTlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.72, 0.06), bumperMat);
          busTlHousing.position.set(side * (width / 2 - 0.24), 1.15, -length / 2 - 0.02);
          group.add(busTlHousing);

          const redSeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.20, 0.04), taillightRedMat);
          redSeg.position.set(side * (width / 2 - 0.24), 1.36, -length / 2 - 0.04);
          group.add(redSeg);

          const amberSeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 0.04), taillightAmberMat);
          amberSeg.position.set(side * (width / 2 - 0.24), 1.15, -length / 2 - 0.04);
          group.add(amberSeg);

          const whiteSeg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.04), reverseLightMat);
          whiteSeg.position.set(side * (width / 2 - 0.24), 0.96, -length / 2 - 0.04);
          group.add(whiteSeg);
        }

        // Bus Rear Engine Cooling Slats
        const engineGrille = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.55, 0.04), grilleMeshMat);
        engineGrille.position.set(0, 0.65, -length / 2 - 0.02);
        group.add(engineGrille);
      } else {
        // PASSENGER CARS: Modern Twin-Beam Projector Headlights with LED Eyebrows
        for (const side of [-1, 1]) {
          const hlX = side * (width / 2 - 0.34);

          // Dark Housing Cavity
          const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.14), headlightHousingMat);
          hlHousing.position.set(hlX, 0.66, length / 2 - 0.02);
          group.add(hlHousing);

          // Twin Projector Lenses
          for (const projOffset of [-0.10, 0.10]) {
            const lens = new THREE.Mesh(
              new THREE.CylinderGeometry(0.045, 0.045, 0.03, 10),
              headlightLensMat
            );
            lens.rotation.x = Math.PI / 2;
            lens.position.set(hlX + projOffset, 0.65, length / 2 + 0.05);
            group.add(lens);
          }

          // Top White LED DRL Eyebrow Strip
          const drl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.04), drlMat);
          drl.position.set(hlX, 0.73, length / 2 + 0.05);
          group.add(drl);

          // REAR: Sleek Multi-Segment Wrap-Around LED Taillights
          const tlX = side * (width / 2 - 0.34);

          // Dark housing
          const tlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.12), headlightHousingMat);
          tlHousing.position.set(tlX, 0.68, -length / 2 + 0.02);
          group.add(tlHousing);

          // Red Main Lightbar
          const tlMain = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.12, 0.04), taillightRedMat);
          tlMain.position.set(tlX - side * 0.06, 0.68, -length / 2 - 0.045);
          group.add(tlMain);

          // Amber Turn Indicator
          const tlAmber = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.06, 0.04), taillightAmberMat);
          tlAmber.position.set(tlX + side * 0.14, 0.71, -length / 2 - 0.045);
          group.add(tlAmber);

          // White Reverse Light
          const tlWhite = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.05, 0.04), reverseLightMat);
          tlWhite.position.set(tlX + side * 0.14, 0.65, -length / 2 - 0.045);
          group.add(tlWhite);
        }
      }

      // Underbody Ground Shadow quad to anchor car into asphalt
      const shadowMat = new THREE.MeshBasicMaterial({ color: 0x050810, transparent: true, opacity: 0.65 });
      const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(width * 1.08, length * 1.04), shadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.y = 0.04;
      group.add(shadowMesh);

      // Additive Ground Headlight Projection Cone
      const beamMesh = new THREE.Mesh(beamGeomCar, this.headlightBeamMat);
      beamMesh.position.set(0, 0.045, length / 2 + 4.7);
      group.add(beamMesh);

      // Aerodynamic Side Mirrors with reflective glass
      for (const side of [-1, 1]) {
        const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.16), mainMat);
        const mirrorGlass = new THREE.Mesh(
          new THREE.PlaneGeometry(0.20, 0.11),
          new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.1, metalness: 0.9 })
        );
        mirrorGlass.rotation.y = Math.PI;
        mirrorGlass.position.set(0, 0, -0.085);
        mirrorHousing.add(mirrorGlass);
        mirrorHousing.position.set(side * (width / 2 + 0.14), isBus ? 1.8 : 0.88, isBus ? length * 0.44 : length * 0.15);
        mirrorHousing.rotation.y = side * 0.12;
        group.add(mirrorHousing);
      }

      // Roof Shark-Fin Antenna on passenger cars
      if (!isBus) {
        const finAntenna = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), mainMat);
        finAntenna.rotation.x = -0.35;
        finAntenna.position.set(0, isSuv ? 1.9 : 1.55, -length * 0.22);
        group.add(finAntenna);
      }

      // Wheel construction (Rubber tires, chrome rims, calipers & steerable front pivots)
      const wheelGeom = new THREE.CylinderGeometry(0.38, 0.38, 0.22, 14);
      const rimGeom = new THREE.CylinderGeometry(0.22, 0.22, 0.24, 8);
      const caliperGeom = new THREE.BoxGeometry(0.08, 0.12, 0.14);
      const caliperMat = new THREE.MeshStandardMaterial({ color: isSports ? 0xef4444 : 0x475569, roughness: 0.3 });
      const archGeom = new THREE.TorusGeometry(0.44, 0.04, 4, 16, Math.PI);
      const frontSteerPivots: THREE.Group[] = [];

      const addWheel = (x: number, z: number, isFront = false) => {
        const steerPivot = new THREE.Group();
        steerPivot.position.set(x, 0.38, z);
        group.add(steerPivot);

        const wheelGroup = new THREE.Mesh(wheelGeom, tireMat);
        wheelGroup.rotation.z = Math.PI / 2;
        steerPivot.add(wheelGroup);

        const rim = new THREE.Mesh(rimGeom, rimMat);
        wheelGroup.add(rim);

        // Brake Caliper
        const caliper = new THREE.Mesh(caliperGeom, caliperMat);
        caliper.position.set(x > 0 ? -0.06 : 0.06, 0.12, 0);
        steerPivot.add(caliper);

        wheels.push(wheelGroup);
        if (isFront) {
          frontSteerPivots.push(steerPivot);
        }

        // Curved Wheel Arch Flare
        const arch = new THREE.Mesh(archGeom, mainMat);
        arch.position.set(x * 0.96, 0.38, z);
        arch.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2;
        group.add(arch);
      };

      const wheelX = width / 2;
      if (isBus) {
        addWheel(-wheelX, length * 0.36, true);
        addWheel(wheelX, length * 0.36, true);
        addWheel(-wheelX, -length * 0.18, false);
        addWheel(wheelX, -length * 0.18, false);
        addWheel(-wheelX, -length * 0.36, false);
        addWheel(wheelX, -length * 0.36, false);
      } else {
        const wheelZ = length * 0.32;
        addWheel(-wheelX, wheelZ, true);
        addWheel(wheelX, wheelZ, true);
        addWheel(-wheelX, -wheelZ, false);
        addWheel(wheelX, -wheelZ, false);
      }

      const carHeight = isBus ? 3.2 : isSuv ? 1.85 : 1.45;
      return { group, wheels, frontSteerPivots, policeStrobe, length, width, height: carHeight };
    };

    // Spawn multi-lane vehicles proportional to each road's tier (boulevards: 3 lanes/dir, avenues: 2, streets: 1)
    const spawnAlongRoad = (road: RoadSpec, axis: 'x' | 'z') => {
      const lanes = this.getLaneOffsets(road);
      const carsPerLane = road.tier === 'boulevard' ? 2 : road.tier === 'avenue' ? 2 : 1;

      for (const dir of [1, -1]) {
        for (let laneIndex = 0; laneIndex < lanes.length; laneIndex++) {
          const laneMag = lanes[laneIndex];
          const signedLaneOffset = dir === 1 ? laneMag : -laneMag;

          for (let slot = 0; slot < carsPerLane; slot++) {
            const rand = Math.random();
            const type: 'cab' | 'police' | 'bus' | 'sports' | 'sedan' | 'suv' | 'moto' | 'trolley' =
              road.tier === 'boulevard' && laneIndex === lanes.length - 1 && rand < 0.26
                ? 'trolley'
                : laneIndex === lanes.length - 1 && rand < 0.36
                ? 'bus'
                : rand < 0.52
                ? 'moto'
                : rand < 0.66
                ? 'cab'
                : rand < 0.77
                ? 'police'
                : rand < 0.87
                ? 'suv'
                : rand < 0.94
                ? 'sports'
                : 'sedan';

            const carData = buildVehicle(type);
            const span = (half - 24) * 2;
            const alongCoord = -half + 24 + ((slot + Math.random() * 0.72) / carsPerLane) * span;
            const speedVal =
              type === 'bus' || type === 'trolley'
                ? 10 + Math.random() * 3.0
                : type === 'moto'
                ? 16.5 + Math.random() * 6.5
                : 13.5 + Math.random() * 7.5;

            if (axis === 'z') {
              carData.group.position.set(road.coord + signedLaneOffset, 0, alongCoord);
              carData.group.rotation.y = dir === 1 ? 0 : Math.PI;
            } else {
              carData.group.position.set(alongCoord, 0, road.coord + signedLaneOffset);
              carData.group.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;
            }

            this.cityGroup.add(carData.group);
            this.vehicles.push({
              group: carData.group,
              axis,
              direction: dir,
              speed: speedVal,
              baseSpeed: speedVal,
              minLimit: -half + 10,
              maxLimit: half - 10,
              length: carData.length,
              width: carData.width,
              height: carData.height,
              wheels: carData.wheels,
              frontSteerPivots: carData.frontSteerPivots,
              policeStrobe: carData.policeStrobe,
              currentStreetCoord: road.coord,
              laneOffset: laneMag,
              laneIndex,
              bodyRoll: 0,
            });
          }
        }
      }
    };

    for (const r of this.roadLinesX) {
      spawnAlongRoad(r, 'z');
    }
    for (const r of this.roadLinesZ) {
      spawnAlongRoad(r, 'x');
    }
  }

  /**
   * Iconic Manhattan Rooftop & Sewer Steam Vents:
   * Atmospheric rising white vapor puffs.
   */
  private generateSteamVents() {
    const steamMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.35,
    });
    const steamGeom = new THREE.SphereGeometry(1.2, 7, 7);

    // Pick 14 rooftop and street locations for steam plumes
    for (let i = 0; i < Math.min(14, this.buildings.length); i++) {
      const b = this.buildings[(i * 2) % this.buildings.length];
      const steamGroup = new THREE.Group();
      const steamMesh = new THREE.Mesh(steamGeom, steamMat);
      steamMesh.position.set(b.center.x + (Math.random() - 0.5) * 8, b.roofY + 1.2, b.center.z + (Math.random() - 0.5) * 8);
      steamGroup.add(steamMesh);
      this.cityGroup.add(steamGroup);

      this.steams.push({
        mesh: steamMesh,
        baseY: b.roofY + 1.2,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  /**
   * Manhattan 3D Traffic Lights & Stop Lines at Intersections:
   * Cantilever mast arm poles, yellow/black 3-lens signal heads (Red, Yellow, Green),
   * and white stop bars painted on asphalt.
   */
  private generateTrafficLights() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 }); // NYC Yellow traffic housing
    const backplateMat = new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.7 });
    const stopLineMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 });

    // Loop through all variable-width intersections
    for (const rx of this.roadLinesX) {
      for (const rz of this.roadLinesZ) {
        const ix = rx.coord;
        const iz = rz.coord;
        const hx = rx.width * 0.5 + 0.8;
        const hz = rz.width * 0.5 + 0.8;
        const stopW_X = Math.max(5.5, rx.width * 0.42);
        const stopW_Z = Math.max(5.5, rz.width * 0.42);
        const centerOffX = rx.width * 0.25;
        const centerOffZ = rz.width * 0.25;

        const stopLineZ_NB = new THREE.Mesh(new THREE.PlaneGeometry(stopW_X, 0.65), stopLineMat);
        stopLineZ_NB.rotation.x = -Math.PI / 2;
        stopLineZ_NB.position.set(ix + centerOffX, 0.03, iz - hz);
        this.cityGroup.add(stopLineZ_NB);

        const stopLineZ_SB = new THREE.Mesh(new THREE.PlaneGeometry(stopW_X, 0.65), stopLineMat);
        stopLineZ_SB.rotation.x = -Math.PI / 2;
        stopLineZ_SB.position.set(ix - centerOffX, 0.03, iz + hz);
        this.cityGroup.add(stopLineZ_SB);

        const stopLineX_EB = new THREE.Mesh(new THREE.PlaneGeometry(0.65, stopW_Z), stopLineMat);
        stopLineX_EB.rotation.x = -Math.PI / 2;
        stopLineX_EB.position.set(ix - hx, 0.03, iz + centerOffZ);
        this.cityGroup.add(stopLineX_EB);

        const stopLineX_WB = new THREE.Mesh(new THREE.PlaneGeometry(0.65, stopW_Z), stopLineMat);
        stopLineX_WB.rotation.x = -Math.PI / 2;
        stopLineX_WB.position.set(ix + hx, 0.03, iz - centerOffZ);
        this.cityGroup.add(stopLineX_WB);

        const createSignalHead = (facingAngle: number) => {
          const headGroup = new THREE.Group();
          headGroup.rotation.y = facingAngle;

          const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.85, 0.08), backplateMat);
          headGroup.add(backplate);

          const housing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.65, 0.40), housingMat);
          housing.position.z = 0.18;
          headGroup.add(housing);

          const lensGeom = new THREE.CylinderGeometry(0.16, 0.16, 0.12, 14);
          const redLens = new THREE.Mesh(
            lensGeom,
            new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8, roughness: 0.1 })
          );
          redLens.rotation.x = Math.PI / 2;
          redLens.position.set(0, 0.52, 0.38);
          headGroup.add(redLens);

          const yellowLens = new THREE.Mesh(
            lensGeom,
            new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.05, roughness: 0.1 })
          );
          yellowLens.rotation.x = Math.PI / 2;
          yellowLens.position.set(0, 0, 0.38);
          headGroup.add(yellowLens);

          const greenLens = new THREE.Mesh(
            lensGeom,
            new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x10b981, emissiveIntensity: 0.05, roughness: 0.1 })
          );
          greenLens.rotation.x = Math.PI / 2;
          greenLens.position.set(0, -0.52, 0.38);
          headGroup.add(greenLens);

          for (const vy of [0.52, 0, -0.52]) {
            const visor = new THREE.Mesh(
              new THREE.CylinderGeometry(0.19, 0.19, 0.22, 10, 1, true, 0, Math.PI),
              backplateMat
            );
            visor.rotation.z = Math.PI / 2;
            visor.position.set(0, vy + 0.08, 0.42);
            headGroup.add(visor);
          }

          return { headGroup, redLens, yellowLens, greenLens };
        };

        const armLen = Math.min(9.5, Math.max(5.5, rx.width * 0.28));
        const pole1 = new THREE.Group();
        pole1.position.set(ix + hx + 0.3, 0, iz - hz - 0.3);
        const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 6.2, 8), poleMat);
        post1.position.y = 3.1;
        pole1.add(post1);
        const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, armLen, 8), poleMat);
        arm1.rotation.z = Math.PI / 2;
        arm1.position.set(-armLen * 0.5, 5.8, 0);
        pole1.add(arm1);

        const sigZ_NB = createSignalHead(0);
        sigZ_NB.headGroup.position.set(-armLen * 0.9, 5.0, 0.3);
        pole1.add(sigZ_NB.headGroup);
        this.trafficLights.push({
          group: sigZ_NB.headGroup,
          axis: 'z',
          direction: 1,
          stopCoord: iz - hz,
          redLens: sigZ_NB.redLens,
          yellowLens: sigZ_NB.yellowLens,
          greenLens: sigZ_NB.greenLens,
        });

        const sigX_EB = createSignalHead(-Math.PI / 2);
        sigX_EB.headGroup.position.set(-0.3, 5.0, 0);
        pole1.add(sigX_EB.headGroup);
        this.trafficLights.push({
          group: sigX_EB.headGroup,
          axis: 'x',
          direction: 1,
          stopCoord: ix - hx,
          redLens: sigX_EB.redLens,
          yellowLens: sigX_EB.yellowLens,
          greenLens: sigX_EB.greenLens,
        });
        this.cityGroup.add(pole1);

        const pole2 = new THREE.Group();
        pole2.position.set(ix - hx - 0.3, 0, iz + hz + 0.3);
        const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 6.2, 8), poleMat);
        post2.position.y = 3.1;
        pole2.add(post2);
        const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, armLen, 8), poleMat);
        arm2.rotation.z = -Math.PI / 2;
        arm2.position.set(armLen * 0.5, 5.8, 0);
        pole2.add(arm2);

        const sigZ_SB = createSignalHead(Math.PI);
        sigZ_SB.headGroup.position.set(armLen * 0.9, 5.0, -0.3);
        pole2.add(sigZ_SB.headGroup);
        this.trafficLights.push({
          group: sigZ_SB.headGroup,
          axis: 'z',
          direction: -1,
          stopCoord: iz + hz,
          redLens: sigZ_SB.redLens,
          yellowLens: sigZ_SB.yellowLens,
          greenLens: sigZ_SB.greenLens,
        });

        const sigX_WB = createSignalHead(Math.PI / 2);
        sigX_WB.headGroup.position.set(0.3, 5.0, 0);
        pole2.add(sigX_WB.headGroup);
        this.trafficLights.push({
          group: sigX_WB.headGroup,
          axis: 'x',
          direction: -1,
          stopCoord: ix + hx,
          redLens: sigX_WB.redLens,
          yellowLens: sigX_WB.yellowLens,
          greenLens: sigX_WB.greenLens,
        });
        this.cityGroup.add(pole2);
      }
    }
  }

  /**
   * Main City Animation Loop:
   * Drives street traffic with spinning wheels, flashing police strobes,
   * rotating rooftop HVAC exhaust fans, animated river waves, and rising steam vents.
   */
  public update(dt: number, playerPos?: THREE.Vector3, playerSpeed = 0, nightFactor = 0.5) {
    const delta = Math.min(dt, 0.05);
    const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);

    this.livingDetails?.update(delta, nf);
    if (this.headlightBeamMat) {
      this.headlightBeamMat.opacity = 0.04 + nf * 0.44;
    }
    if (this.groundRoadMat) {
      this.groundRoadMat.envMapIntensity = 0.85 + nf * 0.95;
    }

    // 0. Update traffic light cycle (28-second cycle with realistic stop/go transitions)
    this.trafficTimer = (this.trafficTimer + delta) % 28;
    if (this.trafficTimer < 11.5) {
      this.zTrafficPhase = 'green';
      this.xTrafficPhase = 'red';
    } else if (this.trafficTimer < 14.0) {
      this.zTrafficPhase = 'yellow';
      this.xTrafficPhase = 'red';
    } else if (this.trafficTimer < 25.5) {
      this.zTrafficPhase = 'red';
      this.xTrafficPhase = 'green';
    } else {
      this.zTrafficPhase = 'red';
      this.xTrafficPhase = 'yellow';
    }

    this.pedestrians?.update(delta, playerPos, playerSpeed, this.zTrafficPhase, this.xTrafficPhase);

    for (const tl of this.trafficLights) {
      const activePhase = tl.axis === 'z' ? this.zTrafficPhase : this.xTrafficPhase;
      (tl.redLens.material as THREE.MeshStandardMaterial).emissiveIntensity = activePhase === 'red' ? 1.8 : 0.05;
      (tl.yellowLens.material as THREE.MeshStandardMaterial).emissiveIntensity = activePhase === 'yellow' ? 1.8 : 0.05;
      (tl.greenLens.material as THREE.MeshStandardMaterial).emissiveIntensity = activePhase === 'green' ? 1.8 : 0.05;
    }

    // 1. Update traffic vehicles: intersection turns, border U-turns, steering, suspension, wheel spin
    const policeStrobeTime = Date.now() * 0.008;
    const strobeState = Math.sin(policeStrobeTime * 4) > 0;

    for (const v of this.vehicles) {
      if (v.turning) {
        // --- EXECUTING SMOOTH TURN (Intersection 90° turn or Border U-Turn) ---
        v.turning.progress += delta / v.turning.duration;
        const t = Math.min(1.0, v.turning.progress);
        const smoothT = t * t * (3 - 2 * t); // Hermite smoothstep

        v.group.position.lerpVectors(v.turning.startPos, v.turning.targetPos, smoothT);

        // Shortest-path angle interpolation
        let dAngle = v.turning.targetRotY - v.turning.startRotY;
        while (dAngle > Math.PI) dAngle -= Math.PI * 2;
        while (dAngle < -Math.PI) dAngle += Math.PI * 2;
        v.group.rotation.y = v.turning.startRotY + dAngle * smoothT;

        // Front wheel steering articulation during turn
        const steerAngle = Math.sin(t * Math.PI) * 0.45 * Math.sign(dAngle);
        if (v.frontSteerPivots) {
          for (const p of v.frontSteerPivots) {
            p.rotation.y = steerAngle;
          }
        }

        // Realistic dynamic chassis body roll leaning into turn
        const targetRoll = -Math.sign(dAngle) * 0.065 * (v.speed / 14);
        v.bodyRoll = THREE.MathUtils.damp(v.bodyRoll, targetRoll, 10, delta);
        v.group.rotation.z = v.bodyRoll;

        if (t >= 1.0) {
          // Completed turn cleanly
          v.axis = v.turning.newAxis;
          v.direction = v.turning.newDirection;
          v.currentStreetCoord = v.turning.newStreetCoord;
          v.group.position.copy(v.turning.targetPos);
          v.group.rotation.y = v.turning.targetRotY;
          v.group.rotation.z = 0;
          v.bodyRoll = 0;
          if (v.frontSteerPivots) {
            for (const p of v.frontSteerPivots) {
              p.rotation.y = 0;
            }
          }
          v.turning = undefined;
        }
      } else {
        // --- STRAIGHT DRIVING & TRAFFIC LIGHT / VEHICLE QUEUING AI ---
        v.bodyRoll = THREE.MathUtils.damp(v.bodyRoll, 0, 10, delta);
        v.group.rotation.z = v.bodyRoll;
        if (v.frontSteerPivots) {
          for (const p of v.frontSteerPivots) {
            p.rotation.y = 0;
          }
        }

        let targetSpeed = v.baseSpeed;
        const currentCoord = v.axis === 'z' ? v.group.position.z : v.group.position.x;
        const activeSignal = v.axis === 'z' ? this.zTrafficPhase : this.xTrafficPhase;

        // 1. Check traffic light ahead: stop smoothly before white stop line on Red or Yellow
        if (activeSignal !== 'green') {
          for (const tl of this.trafficLights) {
            if (tl.axis === v.axis && tl.direction === v.direction) {
              const distToStop = (tl.stopCoord - currentCoord) * v.direction;
              if (distToStop > 0.5 && distToStop < 22) {
                if (distToStop < 3.5) {
                  targetSpeed = 0;
                } else {
                  targetSpeed = Math.min(targetSpeed, (distToStop - 3.0) * 1.5);
                }
                break;
              }
            }
          }
        }

        // 2. Preceding vehicle radar detection (per-lane using lateral world coordinate!)
        const vLaneWorld = v.axis === 'z' ? v.group.position.x : v.group.position.z;
        for (const other of this.vehicles) {
          if (other === v || other.axis !== v.axis || other.direction !== v.direction) continue;
          const otherLaneWorld = other.axis === 'z' ? other.group.position.x : other.group.position.z;
          if (Math.abs(otherLaneWorld - vLaneWorld) < 2.2) {
            const otherCoord = other.axis === 'z' ? other.group.position.z : other.group.position.x;
            const distAhead = (otherCoord - currentCoord) * v.direction;
            if (distAhead > 0.8 && distAhead < 14.0) {
              if (distAhead < 5.4) {
                targetSpeed = 0;
              } else {
                targetSpeed = Math.min(targetSpeed, Math.min(other.speed, (distAhead - 4.6) * 1.8));
              }
            }
          }
        }

        // 3. Roadwork barrier radar avoidance
        if (this.livingDetails?.roadworkZones) {
          for (const rw of this.livingDetails.roadworkZones) {
            if (v.axis === 'z') {
              if (v.group.position.x + v.width * 0.5 >= rw.xMin && v.group.position.x - v.width * 0.5 <= rw.xMax) {
                const rwEdge = v.direction === 1 ? rw.zMin : rw.zMax;
                const dRw = (rwEdge - currentCoord) * v.direction;
                if (dRw > 0 && dRw < 14) {
                  targetSpeed = Math.min(targetSpeed, dRw < 4 ? 0 : (dRw - 3.5) * 1.4);
                }
              }
            } else {
              if (v.group.position.z + v.width * 0.5 >= rw.zMin && v.group.position.z - v.width * 0.5 <= rw.zMax) {
                const rwEdge = v.direction === 1 ? rw.xMin : rw.xMax;
                const dRw = (rwEdge - currentCoord) * v.direction;
                if (dRw > 0 && dRw < 14) {
                  targetSpeed = Math.min(targetSpeed, dRw < 4 ? 0 : (dRw - 3.5) * 1.4);
                }
              }
            }
          }
        }

        // Smooth acceleration / braking
        if (v.speed > targetSpeed) {
          v.speed = Math.max(targetSpeed, v.speed - delta * 15.0);
        } else if (v.speed < targetSpeed) {
          v.speed = Math.min(targetSpeed, v.speed + delta * 8.5);
        }

        // Drive forward
        if (v.axis === 'z') {
          v.group.position.z += v.direction * v.speed * delta;
        } else {
          v.group.position.x += v.direction * v.speed * delta;
        }

        // Subtle road bump suspension oscillation
        v.group.position.y = Math.sin(Date.now() * 0.01 + v.speed * 3) * 0.012;

        // BORDER U-TURNS & MULTI-TIER INTERSECTION TURNS
        const borderMargin = 8;
        if (v.axis === 'z') {
          if (v.direction === 1 && v.group.position.z >= v.maxLimit - borderMargin) {
            v.turning = {
              progress: 0,
              duration: 1.25,
              startPos: v.group.position.clone(),
              targetPos: new THREE.Vector3(v.currentStreetCoord - v.laneOffset, 0, v.maxLimit - 14),
              startRotY: 0,
              targetRotY: Math.PI,
              newAxis: 'z',
              newDirection: -1,
              newStreetCoord: v.currentStreetCoord,
            };
          } else if (v.direction === -1 && v.group.position.z <= v.minLimit + borderMargin) {
            v.turning = {
              progress: 0,
              duration: 1.25,
              startPos: v.group.position.clone(),
              targetPos: new THREE.Vector3(v.currentStreetCoord + v.laneOffset, 0, v.minLimit + 14),
              startRotY: Math.PI,
              targetRotY: 0,
              newAxis: 'z',
              newDirection: 1,
              newStreetCoord: v.currentStreetCoord,
            };
          } else {
            for (const crossRoad of this.roadLinesZ) {
              const distAlongZ = (crossRoad.coord - v.group.position.z) * v.direction;
              if (distAlongZ > 0.2 && distAlongZ < 3.5 && v.lastTurnCoord !== crossRoad.coord) {
                v.lastTurnCoord = crossRoad.coord;
                if (Math.random() < 0.32) {
                  const turnLeft = Math.random() < 0.5;
                  const newDir = v.direction === 1 ? (turnLeft ? -1 : 1) : (turnLeft ? 1 : -1);
                  const crossLanes = this.getLaneOffsets(crossRoad);
                  const newLaneIdx = Math.min(v.laneIndex, crossLanes.length - 1);
                  const newLaneOff = crossLanes[newLaneIdx];
                  v.laneIndex = newLaneIdx;
                  v.laneOffset = newLaneOff;
                  const targetLaneZ = crossRoad.coord + newDir * newLaneOff;
                  const targetPosX = v.group.position.x + newDir * Math.max(10, crossRoad.width * 0.42);
                  const targetRotY = newDir === 1 ? Math.PI / 2 : -Math.PI / 2;

                  v.turning = {
                    progress: 0,
                    duration: 0.95,
                    startPos: v.group.position.clone(),
                    targetPos: new THREE.Vector3(targetPosX, 0, targetLaneZ),
                    startRotY: v.group.rotation.y,
                    targetRotY,
                    newAxis: 'x',
                    newDirection: newDir,
                    newStreetCoord: crossRoad.coord,
                  };
                  break;
                }
              }
            }
          }
        } else {
          // axis === 'x'
          if (v.direction === 1 && v.group.position.x >= v.maxLimit - borderMargin) {
            v.turning = {
              progress: 0,
              duration: 1.25,
              startPos: v.group.position.clone(),
              targetPos: new THREE.Vector3(v.maxLimit - 14, 0, v.currentStreetCoord - v.laneOffset),
              startRotY: Math.PI / 2,
              targetRotY: -Math.PI / 2,
              newAxis: 'x',
              newDirection: -1,
              newStreetCoord: v.currentStreetCoord,
            };
          } else if (v.direction === -1 && v.group.position.x <= v.minLimit + borderMargin) {
            v.turning = {
              progress: 0,
              duration: 1.25,
              startPos: v.group.position.clone(),
              targetPos: new THREE.Vector3(v.minLimit + 14, 0, v.currentStreetCoord + v.laneOffset),
              startRotY: -Math.PI / 2,
              targetRotY: Math.PI / 2,
              newAxis: 'x',
              newDirection: 1,
              newStreetCoord: v.currentStreetCoord,
            };
          } else {
            for (const crossRoad of this.roadLinesX) {
              const distAlongX = (crossRoad.coord - v.group.position.x) * v.direction;
              if (distAlongX > 0.2 && distAlongX < 3.5 && v.lastTurnCoord !== crossRoad.coord) {
                v.lastTurnCoord = crossRoad.coord;
                if (Math.random() < 0.32) {
                  const turnLeft = Math.random() < 0.5;
                  const newDir = v.direction === 1 ? (turnLeft ? 1 : -1) : (turnLeft ? -1 : 1);
                  const crossLanes = this.getLaneOffsets(crossRoad);
                  const newLaneIdx = Math.min(v.laneIndex, crossLanes.length - 1);
                  const newLaneOff = crossLanes[newLaneIdx];
                  v.laneIndex = newLaneIdx;
                  v.laneOffset = newLaneOff;
                  const targetLaneX = crossRoad.coord + newDir * newLaneOff;
                  const targetPosZ = v.group.position.z + newDir * Math.max(10, crossRoad.width * 0.42);
                  const targetRotY = newDir === 1 ? 0 : Math.PI;

                  v.turning = {
                    progress: 0,
                    duration: 0.95,
                    startPos: v.group.position.clone(),
                    targetPos: new THREE.Vector3(targetLaneX, 0, targetPosZ),
                    startRotY: v.group.rotation.y,
                    targetRotY,
                    newAxis: 'z',
                    newDirection: newDir,
                    newStreetCoord: crossRoad.coord,
                  };
                  break;
                }
              }
            }
          }
        }
      }

      // Rotate wheels based on road velocity
      if (v.wheels) {
        const wheelSpin = (v.speed / 0.38) * v.direction * delta;
        for (const w of v.wheels) {
          w.rotation.x += wheelSpin;
        }
      }

      // Flash emergency police cruiser strobes
      if (v.policeStrobe) {
        v.policeStrobe.red.visible = strobeState;
        v.policeStrobe.blue.visible = !strobeState;
      }
    }

    // 2. Rotate rooftop HVAC fans & Shogun Spire halos
    for (const f of this.fans) {
      f.rotation.y += delta * 12.0;
    }
    for (let i = 0; i < this.spireRings.length; i++) {
      this.spireRings[i].rotation.z += delta * (i % 2 === 0 ? 0.65 : -0.85);
    }

    // 3. Animate river water surface
    if (this.waterTexture) {
      this.waterTexture.offset.y += delta * 0.035;
      this.waterTexture.offset.x += delta * 0.015;
    }

    // 4. Update steam vapor plumes
    for (const s of this.steams) {
      s.phase += delta * 1.8;
      const progress = ((s.phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) / (Math.PI * 2);
      s.mesh.position.y = s.baseY + progress * 4.5;
      const scale = 0.6 + progress * 1.6;
      s.mesh.scale.set(scale, scale * 1.2, scale);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.38 * (1 - progress));
    }

    // 5. Occasional subtle distant Manhattan taxi horn
    if (Math.random() < delta * 0.035) {
      soundEngine.playCabHorn();
    }
  }

  private isCoinSpotClear(x: number, y: number, z: number, checkBuildings = false): boolean {
    const padXZ = 1.05;
    for (const obs of this.obstacles) {
      if (
        x >= obs.min.x - padXZ &&
        x <= obs.max.x + padXZ &&
        z >= obs.min.z - padXZ &&
        z <= obs.max.z + padXZ &&
        y >= obs.min.y - 0.45 &&
        y <= obs.max.y + 0.75
      ) {
        return false;
      }
    }
    if (checkBuildings) {
      for (const b of this.buildings) {
        if (
          x >= b.box.min.x - padXZ &&
          x <= b.box.max.x + padXZ &&
          z >= b.box.min.z - padXZ &&
          z <= b.box.max.z + padXZ &&
          y >= b.box.min.y - 0.5 &&
          y <= b.box.max.y + 0.5
        ) {
          return false;
        }
      }
    }
    return true;
  }

  private generateWorldCoins() {
    this.worldCoins = [];
    const candidates: THREE.Vector3[] = [];

    // 1. Rooftops & skybridges (verified clear of rooftop structures/obstacles)
    for (const b of this.buildings) {
      if (b.hasUpperTier) continue;
      if (b.isBridge) {
        const cy = b.roofY + 1.35;
        if (this.isCoinSpotClear(b.center.x, cy, b.center.z)) {
          candidates.push(new THREE.Vector3(b.center.x, cy, b.center.z));
        }
      } else if (b.roofY >= 10 && b.width >= 12 && b.depth >= 12) {
        const cy = b.roofY + 1.35;
        const primaryOffsets: [number, number][] = [
          [0, 0],
          [0, -b.depth * 0.28],
          [0, b.depth * 0.28],
          [-b.width * 0.28, 0],
          [b.width * 0.28, 0],
        ];
        for (const [ox, oz] of primaryOffsets) {
          const cx = b.center.x + ox;
          const cz = b.center.z + oz;
          if (this.isCoinSpotClear(cx, cy, cz)) {
            candidates.push(new THREE.Vector3(cx, cy, cz));
            break;
          }
        }
        if (b.width >= 22 && b.depth >= 22) {
          const secondaryOffsets: [number, number][] = [
            [b.width * 0.25, -b.depth * 0.25],
            [-b.width * 0.25, b.depth * 0.25],
            [-b.width * 0.25, -b.depth * 0.25],
          ];
          for (const [ox, oz] of secondaryOffsets) {
            const cx = b.center.x + ox;
            const cz = b.center.z + oz;
            if (this.isCoinSpotClear(cx, cy, cz)) {
              candidates.push(new THREE.Vector3(cx, cy, cz));
              break;
            }
          }
        }
      }
    }

    // 2. Old market & Shogun Plaza street intersections / alleys (clear of buildings & props)
    for (let i = 0; i < this.streetLines.length; i++) {
      const s = this.streetLines[i];
      if (Math.abs(s) <= 130) {
        const sz = ((i * 53) % 160) - 80;
        if (this.isCoinSpotClear(s, 1.45, sz, true)) {
          candidates.push(new THREE.Vector3(s, 1.45, sz));
        }
      }
    }

    // Limit to 72 evenly distributed coins for optimal performance
    const step = Math.max(1, Math.floor(candidates.length / 72));
    for (let i = 0; i < candidates.length && this.worldCoins.length < 72; i += step) {
      const base = candidates[i];
      this.worldCoins.push({
        basePos: base.clone(),
        pos: base.clone(),
        phase: Math.random() * Math.PI * 2,
        collected: false,
        scale: 1,
      });
    }

    if (this.worldCoins.length === 0) return;

    const coinGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.12, 16);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.75,
      metalness: 0.88,
      roughness: 0.18,
    });
    const inst = new THREE.InstancedMesh(coinGeo, coinMat, this.worldCoins.length);
    inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    inst.frustumCulled = false;

    for (let i = 0; i < this.worldCoins.length; i++) {
      this.coinDummy.position.copy(this.worldCoins[i].pos);
      this.coinDummy.rotation.set(0, this.worldCoins[i].phase, 0);
      this.coinDummy.scale.setScalar(1);
      this.coinDummy.updateMatrix();
      inst.setMatrixAt(i, this.coinDummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    this.coinMesh = inst;
    this.cityGroup.add(inst);
  }

  public respawnCoins() {
    if (!this.coinMesh) return;
    for (let i = 0; i < this.worldCoins.length; i++) {
      const c = this.worldCoins[i];
      c.collected = false;
      c.scale = 1;
      c.pos.copy(c.basePos);
    }
  }

  public updateCoins(dt: number, playerPos: THREE.Vector3): number {
    if (!this.coinMesh || this.worldCoins.length === 0) return 0;
    const delta = Math.min(dt, 0.05);
    let collectedThisFrame = 0;
    const targetY = playerPos.y + 1.05;

    for (let i = 0; i < this.worldCoins.length; i++) {
      const c = this.worldCoins[i];
      if (c.collected) {
        if (c.scale > 0) {
          c.scale = 0;
          this.coinDummy.position.set(0, -999, 0);
          this.coinDummy.scale.setScalar(0);
          this.coinDummy.updateMatrix();
          this.coinMesh.setMatrixAt(i, this.coinDummy.matrix);
        }
        continue;
      }

      c.phase += delta * 2.6;
      const dx = playerPos.x - c.pos.x;
      const dy = targetY - c.pos.y;
      const dz = playerPos.z - c.pos.z;
      const distSq = dx * dx + dy * dy + dz * dz;

      // Magnet pull within 4.5m, pickup within 1.9m
      if (distSq < 3.61) {
        c.collected = true;
        c.scale = 0;
        collectedThisFrame += 1;
        this.coinDummy.position.set(0, -999, 0);
        this.coinDummy.scale.setScalar(0);
        this.coinDummy.updateMatrix();
        this.coinMesh.setMatrixAt(i, this.coinDummy.matrix);
        continue;
      } else if (distSq < 20.25) {
        const pull = Math.min(1, delta * 9.5);
        c.pos.x += dx * pull;
        c.pos.y += dy * pull;
        c.pos.z += dz * pull;
      } else {
        c.pos.x = c.basePos.x;
        c.pos.z = c.basePos.z;
        c.pos.y = c.basePos.y + Math.sin(c.phase) * 0.28;
      }

      this.coinDummy.position.copy(c.pos);
      this.coinDummy.rotation.set(0, c.phase, 0);
      this.coinDummy.scale.setScalar(1);
      this.coinDummy.updateMatrix();
      this.coinMesh.setMatrixAt(i, this.coinDummy.matrix);
    }

    this.coinMesh.instanceMatrix.needsUpdate = true;
    return collectedThisFrame;
  }

  /**
   * Smart Skyscraper Kaginawa Anchor Finder:
   * Scans a conical field of view with 14 angled rays across both sides of the street.
   * Dynamically evaluates skyscraper heights, swing arcs, and distances for organic swinging.
   */
  public findBestShadowTraversalAnchor(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    maxDistance = 160
  ): { point: THREE.Vector3; distance: number; normal: THREE.Vector3; side: 'left' | 'right' } | null {
    const horizontalAngle = Math.atan2(lookDir.x, lookDir.z);

    const forwardHoriz = new THREE.Vector3(lookDir.x, 0, lookDir.z).normalize();
    const rightHoriz = new THREE.Vector3(-forwardHoriz.z, 0, forwardHoriz.x);

    // Multi-angle spread: detects skyscrapers flanking the left and right sides of city avenues
    const angleOffsets = [
      { h: 0.28, v: 0.32 },
      { h: -0.28, v: 0.32 },
      { h: 0.58, v: 0.36 },
      { h: -0.58, v: 0.36 },
      { h: 0.92, v: 0.26 },
      { h: -0.92, v: 0.26 },
      { h: 1.25, v: 0.22 },
      { h: -1.25, v: 0.22 },
      { h: 0.12, v: 0.45 },
      { h: -0.12, v: 0.45 },
      { h: 0.0, v: 0.25 },
    ];

    let bestHit: { point: THREE.Vector3; distance: number; normal: THREE.Vector3; side: 'left' | 'right'; score: number } | null = null;
    const hitPoint = new THREE.Vector3();

    for (const off of angleOffsets) {
      const yaw = horizontalAngle + off.h;
      const testDir = new THREE.Vector3(
        Math.sin(yaw),
        off.v,
        Math.cos(yaw)
      ).normalize();

      const ray = new THREE.Ray(origin, testDir);

      for (const b of this.buildings) {
        // Must be tall enough to provide an upward pendulum tether
        if (b.roofY < origin.y + 3) continue;

        const hit = ray.intersectBox(b.box, hitPoint);
        if (hit) {
          const dist = origin.distanceTo(hit);
          // Ideal swing tether distance is 10m to 160m
          if (dist >= 10 && dist <= maxDistance && hit.y > origin.y + 2) {
            // Anchor scoring: favors high rooftop anchors and optimal swing radius (~42m)
            const heightBonus = (hit.y - origin.y) * 1.8;
            const distPenalty = -Math.abs(dist - 42) * 0.35;
            const score = heightBonus + distPenalty;

            if (!bestHit || score > bestHit.score) {
              const normal = new THREE.Vector3();
              if (b.shape === 'cylinder' && Math.abs(hit.y - b.box.max.y) > 0.65) {
                normal.set(hit.x - b.center.x, 0, hit.z - b.center.z).normalize();
              } else {
                const epsilon = 0.65;
                if (Math.abs(hit.x - b.box.max.x) < epsilon) normal.set(1, 0, 0);
                else if (Math.abs(hit.x - b.box.min.x) < epsilon) normal.set(-1, 0, 0);
                else if (Math.abs(hit.z - b.box.max.z) < epsilon) normal.set(0, 0, 1);
                else if (Math.abs(hit.z - b.box.min.z) < epsilon) normal.set(0, 0, -1);
                else normal.set(0, 1, 0);
              }

              const toHit = hit.clone().sub(origin);
              const side: 'left' | 'right' = toHit.dot(rightHoriz) >= 0 ? 'right' : 'left';

              bestHit = {
                point: hit.clone(),
                distance: dist,
                normal,
                side,
                score,
              };
            }
          }
        }
      }
    }

    if (bestHit) {
      return {
        point: bestHit.point,
        distance: bestHit.distance,
        normal: bestHit.normal,
        side: bestHit.side,
      };
    }

    // Direct look fallback
    return this.findShadowTraversalAnchor(origin, lookDir, maxDistance);
  }

  public findShadowTraversalAnchor(
    origin: THREE.Vector3,
    direction: THREE.Vector3,
    maxDistance = 150
  ): { point: THREE.Vector3; distance: number; normal: THREE.Vector3; side: 'left' | 'right' } | null {
    let closestHit: { point: THREE.Vector3; distance: number; normal: THREE.Vector3; side: 'left' | 'right' } | null = null;
    let minDistance = maxDistance;
    const ray = new THREE.Ray(origin, direction.clone().normalize());
    const hitPoint = new THREE.Vector3();

    for (const b of this.buildings) {
      if (b.roofY < origin.y - 5) continue;
      const hit = ray.intersectBox(b.box, hitPoint);
      if (hit) {
        const dist = origin.distanceTo(hit);
        if (dist > 3 && dist < minDistance) {
          minDistance = dist;
          const normal = new THREE.Vector3();
          if (b.shape === 'cylinder' && Math.abs(hit.y - b.box.max.y) > 0.55) {
            normal.set(hit.x - b.center.x, 0, hit.z - b.center.z).normalize();
          } else {
            const epsilon = 0.55;
            if (Math.abs(hit.x - b.box.max.x) < epsilon) normal.set(1, 0, 0);
            else if (Math.abs(hit.x - b.box.min.x) < epsilon) normal.set(-1, 0, 0);
            else if (Math.abs(hit.z - b.box.max.z) < epsilon) normal.set(0, 0, 1);
            else if (Math.abs(hit.z - b.box.min.z) < epsilon) normal.set(0, 0, -1);
            else normal.set(0, 1, 0);
          }

          closestHit = {
            point: hit.clone(),
            distance: dist,
            normal,
            side: hit.x > origin.x ? 'right' : 'left',
          };
        }
      }
    }
    return closestHit;
  }

  /**
   * Find targeted wall/ledge/roof point for Grapple Point-Zip / Point Perch (Right Click):
   * Casts high-precision rays with intelligent rooftop ledge snapping.
   */
  public findZipTarget(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    maxDistance = 220
  ): { point: THREE.Vector3; distance: number; normal: THREE.Vector3; isRoof: boolean; roofY: number } | null {
    const normDir = lookDir.clone().normalize();
    const ray = new THREE.Ray(origin, normDir);
    const hitPoint = new THREE.Vector3();
    let closest: { point: THREE.Vector3; distance: number; normal: THREE.Vector3; isRoof: boolean; roofY: number } | null = null;
    let minD = maxDistance;

    for (const b of this.buildings) {
      const hit = ray.intersectBox(b.box, hitPoint);
      if (hit) {
        const dist = origin.distanceTo(hit);
        if (dist > 2 && dist < minD) {
          minD = dist;
          const normal = new THREE.Vector3();
          const epsilon = 0.65;
          let isRoof = false;

          // Check if top face or upper rim of skyscraper
          if (Math.abs(hit.y - b.box.max.y) < epsilon || hit.y >= b.roofY - 1.2) {
            normal.set(0, 1, 0);
            isRoof = true;
            hit.y = b.roofY;
          } else if (b.shape === 'cylinder' && b.radius) {
            normal.set(hit.x - b.center.x, 0, hit.z - b.center.z).normalize();
            hit.x = b.center.x + normal.x * b.radius;
            hit.z = b.center.z + normal.z * b.radius;
          } else if (Math.abs(hit.x - b.box.max.x) < epsilon) {
            normal.set(1, 0, 0);
          } else if (Math.abs(hit.x - b.box.min.x) < epsilon) {
            normal.set(-1, 0, 0);
          } else if (Math.abs(hit.z - b.box.max.z) < epsilon) {
            normal.set(0, 0, 1);
          } else if (Math.abs(hit.z - b.box.min.z) < epsilon) {
            normal.set(0, 0, -1);
          } else {
            normal.set(0, 1, 0);
            isRoof = true;
            hit.y = b.roofY;
          }

          closest = {
            point: hit.clone(),
            distance: dist,
            normal,
            isRoof,
            roofY: b.roofY,
          };
        }
      }
    }

    // Secondary search: if crosshair was aimed near a roof ledge but slightly missed the box
    if (!closest) {
      for (const b of this.buildings) {
        const toBuilding = b.center.clone().sub(origin);
        const dist = toBuilding.length();
        if (dist < minD && dist < 180) {
          const dot = toBuilding.clone().normalize().dot(normDir);
          if (dot > 0.94) {
            minD = dist;
            closest = {
              point: new THREE.Vector3(b.center.x, b.roofY, b.center.z),
              distance: dist,
              normal: new THREE.Vector3(0, 1, 0),
              isRoof: true,
              roofY: b.roofY,
            };
          }
        }
      }
    }

    return closest;
  }

  /**
   * Continuous Swept AABB Collision Resolution:
   * 100% Solid and Impenetrable.
   * Guaranteed:
   * 1. Player NEVER sinks into or falls through rooftops.
   * 2. Player NEVER clips or tunnels into skyscraper exterior walls.
   * 3. Street ground level (y=0) is impenetrable.
   */
  public resolveCollision(
    pos: THREE.Vector3,
    prevPos: THREE.Vector3 = pos,
    radius = 0.65,
    height = 1.8
  ): {
    pos: THREE.Vector3;
    wallNormal: THREE.Vector3 | null;
    isGrounded: boolean;
    roofY: number | null;
    vaultCandidate: { targetPos: THREE.Vector3; height: number; pushDir: THREE.Vector3 } | null;
  } {
    const result = {
      pos: pos.clone(),
      wallNormal: null as THREE.Vector3 | null,
      isGrounded: false,
      roofY: null as number | null,
      vaultCandidate: null as { targetPos: THREE.Vector3; height: number; pushDir: THREE.Vector3 } | null,
    };

    // Street Level (Ground floor: y = 0)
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
      const canSnapToRoof = (b.box.min.y < 1.0 && !b.isBridge) || prevPos.y >= b.box.min.y - 0.8;

      if (b.shape === 'cylinder' && b.radius) {
        const cylR = b.radius;
        const dx = result.pos.x - b.center.x;
        const dz = result.pos.z - b.center.z;
        const horizDist = Math.hypot(dx, dz);

        if (horizDist <= cylR + radius + 0.8 && Math.abs(result.pos.y - roofY) < 3.5) {
          result.roofY = roofY;
        }

        if (canSnapToRoof && horizDist <= cylR + 0.4) {
          const isNearPerimeter = horizDist >= cylR - 0.85;
          const targetFloorY = isNearPerimeter && prevPos.y >= roofY + 0.4 ? roofY + 0.75 : roofY;
          const isMovingUpward = result.pos.y > prevPos.y + 0.04;
          const wasAbove = prevPos.y >= targetFloorY - 0.25;
          const reachedOrPierced = result.pos.y <= targetFloorY + 0.15;
          const fallingThrough = !isMovingUpward && result.pos.y < targetFloorY && prevPos.y >= targetFloorY - 2.8;
          const mantlingOntoRoof = !isMovingUpward && prevPos.y >= targetFloorY - 1.2 && result.pos.y >= targetFloorY - 0.45;
          if ((wasAbove && reachedOrPierced && !isMovingUpward) || fallingThrough || mantlingOntoRoof) {
            result.pos.y = targetFloorY;
            result.isGrounded = true;
            result.roofY = targetFloorY;
          }
        }

        if (result.pos.y < roofY - 0.05 && result.pos.y + height > b.box.min.y + 0.05) {
          if (horizDist < cylR + radius) {
            const nx = horizDist > 0.0001 ? dx / horizDist : 0;
            const nz = horizDist > 0.0001 ? dz / horizDist : 1;
            result.pos.x = b.center.x + nx * (cylR + radius);
            result.pos.z = b.center.z + nz * (cylR + radius);
            result.wallNormal = new THREE.Vector3(nx, 0, nz);
            result.roofY = roofY;

            const ledgeHeightDiff = roofY - result.pos.y;
            if (ledgeHeightDiff >= 0.25 && ledgeHeightDiff <= 2.55) {
              const inward = result.wallNormal.clone().negate();
              result.vaultCandidate = {
                targetPos: new THREE.Vector3(
                  b.center.x + nx * Math.max(0.5, cylR - 1.45),
                  roofY,
                  b.center.z + nz * Math.max(0.5, cylR - 1.45)
                ),
                height: ledgeHeightDiff,
                pushDir: inward,
              };
            }
          }
        }
        continue;
      }

      // Proximity check for roof ledge vaulting
      const nearBuildingHoriz =
        result.pos.x >= minX - radius - 0.8 &&
        result.pos.x <= maxX + radius + 0.8 &&
        result.pos.z >= minZ - radius - 0.8 &&
        result.pos.z <= maxZ + radius + 0.8;

      if (nearBuildingHoriz && result.pos.y >= b.box.min.y - 0.5 && Math.abs(result.pos.y - roofY) < 3.5) {
        result.roofY = roofY;
      }

      // Prevent head-clipping when jumping underneath elevated archway spans / skybridges
      if (b.box.min.y > 2.0 && result.pos.x > minX - radius && result.pos.x < maxX + radius && result.pos.z > minZ - radius && result.pos.z < maxZ + radius) {
        if (prevPos.y + height <= b.box.min.y + 0.2 && result.pos.y + height > b.box.min.y) {
          result.pos.y = b.box.min.y - height;
        }
      }

      // 1. CONTINUOUS SWEPT ROOFTOP RESOLUTION & AUTOMATIC MANTLE
      const onRoofFootprint =
        canSnapToRoof &&
        result.pos.x >= minX - 0.40 &&
        result.pos.x <= maxX + 0.40 &&
        result.pos.z >= minZ - 0.40 &&
        result.pos.z <= maxZ + 0.40;

      if (onRoofFootprint) {
        const isNearPerimeter =
          !b.isBridge &&
          (result.pos.x <= minX + 0.75 ||
            result.pos.x >= maxX - 0.75 ||
            result.pos.z <= minZ + 0.75 ||
            result.pos.z >= maxZ - 0.75);

        const parapetTopY = roofY + 0.85;
        const targetFloorY = isNearPerimeter && prevPos.y >= roofY + 0.4 ? parapetTopY : roofY;

        const isMovingUpward = result.pos.y > prevPos.y + 0.04;
        const wasAbove = prevPos.y >= targetFloorY - 0.25;
        const reachedOrPierced = result.pos.y <= targetFloorY + 0.15;
        const fallingThrough = !isMovingUpward && result.pos.y < targetFloorY && prevPos.y >= targetFloorY - 2.8;
        const mantlingOntoRoof = !isMovingUpward && prevPos.y >= targetFloorY - 1.2 && result.pos.y >= targetFloorY - 0.45;

        if ((wasAbove && reachedOrPierced && !isMovingUpward) || fallingThrough || mantlingOntoRoof) {
          result.pos.y = targetFloorY;
          result.isGrounded = true;
          result.roofY = targetFloorY;
        }
      }

      // 2. SKYSCRAPER EXTERIOR WALL COLLISION RESOLUTION (Impenetrable solid faces)
      if (result.pos.y < roofY - 0.05 && result.pos.y + height > b.box.min.y + 0.05) {
        const insideWallX = result.pos.x > minX - radius && result.pos.x < maxX + radius;
        const insideWallZ = result.pos.z > minZ - radius && result.pos.z < maxZ + radius;

        if (insideWallX && insideWallZ) {
          const dLeft = Math.abs(result.pos.x - (minX - radius));
          const dRight = Math.abs((maxX + radius) - result.pos.x);
          const dBack = Math.abs(result.pos.z - (minZ - radius));
          const dFront = Math.abs((maxZ + radius) - result.pos.z);
          const minD = Math.min(dLeft, dRight, dBack, dFront);

          if (minD === dLeft) {
            result.pos.x = minX - radius;
            result.wallNormal = new THREE.Vector3(-1, 0, 0);
          } else if (minD === dRight) {
            result.pos.x = maxX + radius;
            result.wallNormal = new THREE.Vector3(1, 0, 0);
          } else if (minD === dBack) {
            result.pos.z = minZ - radius;
            result.wallNormal = new THREE.Vector3(0, 0, -1);
          } else {
            result.pos.z = maxZ + radius;
            result.wallNormal = new THREE.Vector3(0, 0, 1);
          }
          result.roofY = roofY;

          const ledgeHeightDiff = roofY - result.pos.y;
          if (ledgeHeightDiff >= 0.25 && ledgeHeightDiff <= 2.55 && result.wallNormal) {
            const inward = result.wallNormal.clone().negate();
            result.vaultCandidate = {
              targetPos: new THREE.Vector3(
                THREE.MathUtils.clamp(result.pos.x + inward.x * 1.45, minX + 0.55, maxX - 0.55),
                roofY,
                THREE.MathUtils.clamp(result.pos.z + inward.z * 1.45, minZ + 0.55, maxZ - 0.55)
              ),
              height: ledgeHeightDiff,
              pushDir: inward,
            };
          }
        }
      }
    }

    // 3. SOLID ROOFTOP OBSTACLES (Stairwell bulkheads, water towers, HVAC units, solar panels)
    for (const obs of this.obstacles) {
      if (result.pos.y + height > obs.min.y && result.pos.y < obs.max.y) {
        const insideX = result.pos.x > obs.min.x - radius && result.pos.x < obs.max.x + radius;
        const insideZ = result.pos.z > obs.min.z - radius && result.pos.z < obs.max.z + radius;
        if (insideX && insideZ) {
          const topY = obs.max.y;
          const wasAboveObs = prevPos.y >= topY - 0.25;
          if (wasAboveObs && result.pos.y <= topY + 0.15) {
            result.pos.y = topY;
            result.isGrounded = true;
            result.roofY = topY;
          } else {
            const dLeft = Math.abs(result.pos.x - (obs.min.x - radius));
            const dRight = Math.abs((obs.max.x + radius) - result.pos.x);
            const dBack = Math.abs(result.pos.z - (obs.min.z - radius));
            const dFront = Math.abs((obs.max.z + radius) - result.pos.z);
            const minD = Math.min(dLeft, dRight, dBack, dFront);

            let obsNormal: THREE.Vector3;
            if (minD === dLeft) {
              result.pos.x = obs.min.x - radius;
              obsNormal = new THREE.Vector3(-1, 0, 0);
            } else if (minD === dRight) {
              result.pos.x = obs.max.x + radius;
              obsNormal = new THREE.Vector3(1, 0, 0);
            } else if (minD === dBack) {
              result.pos.z = obs.min.z - radius;
              obsNormal = new THREE.Vector3(0, 0, -1);
            } else {
              result.pos.z = obs.max.z + radius;
              obsNormal = new THREE.Vector3(0, 0, 1);
            }
            if (!result.wallNormal || topY >= (result.roofY ?? 0)) {
              result.wallNormal = obsNormal;
            }

            // Auto-vault candidate over HVAC / solar panels / low rooftop structures
            const obsHeightDiff = topY - result.pos.y;
            if (!result.vaultCandidate && obsHeightDiff >= 0.30 && obsHeightDiff <= 2.75) {
              const inward = obsNormal.clone().negate();
              result.vaultCandidate = {
                targetPos: new THREE.Vector3(
                  THREE.MathUtils.clamp(result.pos.x + inward.x * 1.25, obs.min.x + 0.35, obs.max.x - 0.35),
                  topY,
                  THREE.MathUtils.clamp(result.pos.z + inward.z * 1.25, obs.min.z + 0.35, obs.max.z - 0.35)
                ),
                height: obsHeightDiff,
                pushDir: inward,
              };
            }
          }
        }
      }
    }

    // 4. SOLID VEHICLE COLLISIONS ON MANHATTAN STREETS (Impenetrable cars)
    if (result.pos.y < 3.5) {
      for (const v of this.vehicles) {
        const dx = result.pos.x - v.group.position.x;
        const dz = result.pos.z - v.group.position.z;
        if (Math.abs(dx) < 8.0 && Math.abs(dz) < 8.0) {
          const angle = -v.group.rotation.y;
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          const localX = cosA * dx - sinA * dz;
          const localZ = sinA * dx + cosA * dz;

          const halfW = v.width / 2 + radius;
          const halfL = v.length / 2 + radius;

          if (Math.abs(localX) < halfW && Math.abs(localZ) < halfL && result.pos.y < v.height) {
            // Check if player lands on top of vehicle (hood / roof)
            if (prevPos.y >= v.height - 0.25 && result.pos.y <= v.height + 0.15) {
              result.pos.y = v.height;
              result.isGrounded = true;
            } else {
              // Push out horizontally along shortest local axis
              const penX = halfW - Math.abs(localX);
              const penZ = halfL - Math.abs(localZ);
              let pushLX = 0;
              let pushLZ = 0;
              if (penX < penZ) {
                pushLX = localX > 0 ? penX : -penX;
              } else {
                pushLZ = localZ > 0 ? penZ : -penZ;
              }
              const worldPushX = Math.cos(v.group.rotation.y) * pushLX - Math.sin(v.group.rotation.y) * pushLZ;
              const worldPushZ = Math.sin(v.group.rotation.y) * pushLX + Math.cos(v.group.rotation.y) * pushLZ;
              result.pos.x += worldPushX;
              result.pos.z += worldPushZ;
            }
          }
        }
      }
    }

    return result;
  }

  /**
   * Fast, Zero-GC surface height probe under a foot world (x, z) near reference height refY.
   * Detects rooftop slabs, perimeter parapets, HVAC/rooftop obstacles, bridges, and car roofs.
   */
  public sampleSurfaceHeight(worldX: number, worldZ: number, refY: number): number {
    let bestY = refY < 0.85 ? refY : -9999;

    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      const roofY = b.roofY;
      if (roofY > refY + 0.85 || roofY < refY - 1.8) continue;

      if (b.shape === 'cylinder' && b.radius) {
        const dx = worldX - b.center.x;
        const dz = worldZ - b.center.z;
        const horizDist = Math.hypot(dx, dz);
        if (horizDist <= b.radius + 0.18) {
          const isNearPerimeter = horizDist >= b.radius - 0.85;
          const parapetY = roofY + 0.75;
          const surfY =
            isNearPerimeter && Math.abs(parapetY - refY) <= 0.65 ? parapetY : roofY;
          if (surfY <= refY + 0.75 && surfY >= refY - 1.25 && surfY > bestY) {
            bestY = surfY;
          }
        }
        continue;
      }

      const minX = b.box.min.x;
      const maxX = b.box.max.x;
      const minZ = b.box.min.z;
      const maxZ = b.box.max.z;
      if (
        worldX >= minX - 0.18 &&
        worldX <= maxX + 0.18 &&
        worldZ >= minZ - 0.18 &&
        worldZ <= maxZ + 0.18
      ) {
        const isNearPerimeter =
          !b.isBridge &&
          (worldX <= minX + 0.75 ||
            worldX >= maxX - 0.75 ||
            worldZ <= minZ + 0.75 ||
            worldZ >= maxZ - 0.75);
        const parapetY = roofY + 0.85;
        const surfY =
          isNearPerimeter && Math.abs(parapetY - refY) <= 0.65 ? parapetY : roofY;
        if (surfY <= refY + 0.75 && surfY >= refY - 1.25 && surfY > bestY) {
          bestY = surfY;
        }
      }
    }

    for (let i = 0; i < this.obstacles.length; i++) {
      const obs = this.obstacles[i];
      const topY = obs.max.y;
      if (topY > refY + 0.75 || topY < refY - 1.25) continue;
      if (
        worldX >= obs.min.x - 0.1 &&
        worldX <= obs.max.x + 0.1 &&
        worldZ >= obs.min.z - 0.1 &&
        worldZ <= obs.max.z + 0.1
      ) {
        if (topY > bestY) bestY = topY;
      }
    }

    if (refY < 3.5) {
      for (let i = 0; i < this.vehicles.length; i++) {
        const v = this.vehicles[i];
        const dx = worldX - v.group.position.x;
        const dz = worldZ - v.group.position.z;
        if (Math.abs(dx) < 6.0 && Math.abs(dz) < 6.0 && v.height <= refY + 0.75 && v.height >= refY - 1.25) {
          const angle = -v.group.rotation.y;
          const cosA = Math.cos(angle);
          const sinA = Math.sin(angle);
          const localX = cosA * dx - sinA * dz;
          const localZ = sinA * dx + cosA * dz;
          if (Math.abs(localX) <= v.width * 0.52 && Math.abs(localZ) <= v.length * 0.52) {
            if (v.height > bestY) bestY = v.height;
          }
        }
      }
    }

    return bestY === -9999 ? refY - 0.28 : bestY;
  }

  public getSpawnPoint(): THREE.Vector3 {
    const ideal = this.buildings.filter(
      (b) =>
        !b.hasUpperTier &&
        !b.isBridge &&
        b.shape !== 'cylinder' &&
        b.roofY >= 35 &&
        b.width >= 20 &&
        b.depth >= 20
    );
    const chosen =
      ideal.length > 0
        ? ideal[Math.floor(ideal.length / 2)]
        : this.buildings.find((b) => !b.isBridge && b.shape !== 'cylinder' && b.roofY >= 12) || this.buildings[0];
    return chosen ? new THREE.Vector3(chosen.center.x, chosen.roofY, chosen.center.z) : new THREE.Vector3(0, 40, 0);
  }

  public dispose() {
    this.roadTexture?.dispose();
    this.roadBumpTexture?.dispose();
    this.helipadTexture?.dispose();
    this.waterTexture?.dispose();
    this.roofTexture?.dispose();
    this.cityGroup.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.Points) {
        obj.geometry?.dispose();
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          m?.dispose();
        }
      }
    });
  }
}
