import * as THREE from 'three';
import type { BuildingData, CityBlockMapData, RoadSpec } from './CityGenerator';

interface SidewalkLoop {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  floorY: number;
  isParkRing?: boolean;
  cx?: number;
  cz?: number;
  radius?: number;
}

interface PedestrianAgent {
  kind: 'walker' | 'crosswalk' | 'rider';
  riderKind?: 'bike' | 'scooter' | 'board';
  riderSlot: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  loopIdx: number;
  loopDir: 1 | -1; // 1 = CCW around block, -1 = CW
  ringAngle: number;
  speed: number;
  baseSpeed: number;
  walkPhase: number;
  wheelPhase: number;
  strideAmp: number;
  leanPitch: number;
  state: 'WALK' | 'PAUSE' | 'FLEE';
  pauseTimer: number;
  fleeTimer: number;
  fleeAwayX: number;
  fleeAwayZ: number;
  heightScale: number;
  hasBag: boolean;
  avoidOffset: number;
  // Crosswalk fields
  crossAxis?: 'x' | 'z';
  crossStartX?: number;
  crossStartZ?: number;
  crossEndX?: number;
  crossEndZ?: number;
  crossProgress?: number;
  crossDir?: 1 | -1;
}

const COAT_PALETTE = [
  0x1e293b, // charcoal navy
  0x475569, // slate grey
  0x7c2d12, // rust autumn coat
  0x854d0e, // camel / mustard trench
  0x3f6212, // olive parka
  0x7f1d1d, // burgundy knit
  0x1d4ed8, // cobalt jacket
  0x9a8f7d, // beige trench
  0x27272a, // black leather
  0x334155, // denim jacket
];

const PANTS_PALETTE = [
  0x111827,
  0x1e293b,
  0x334155,
  0x3f362c,
  0x4b5563,
  0x292524,
];

const SKIN_PALETTE = [
  0xf1c27d,
  0xe0ac69,
  0xc68642,
  0x8d5524,
  0xffdbac,
];

const HAIR_PALETTE = [
  0x171717,
  0x3b2314,
  0x5c3a21,
  0x9ca3af,
  0xb45309,
  0x1e3a8a, // navy beanie
  0x7f1d1d, // burgundy cap
];

const BAG_PALETTE = [
  0x3b2314,
  0x18181b,
  0x52525b,
  0x78350f,
];

const VEHICLE_ACCENT_PALETTE = [
  0xef4444,
  0x06b6d4,
  0xf97316,
  0x22c55e,
  0xeab308,
  0xe2e8f0,
];

// Zero-GC scratch objects shared across update frames
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class PedestriansManager {
  public group = new THREE.Group();
  private agents: PedestrianAgent[] = [];
  private loops: SidewalkLoop[] = [];
  private buildings: BuildingData[];
  private riderCount = 0;

  private torsoInst!: THREE.InstancedMesh;
  private headInst!: THREE.InstancedMesh;
  private hairInst!: THREE.InstancedMesh;
  private leftArmInst!: THREE.InstancedMesh;
  private rightArmInst!: THREE.InstancedMesh;
  private leftLegInst!: THREE.InstancedMesh;
  private rightLegInst!: THREE.InstancedMesh;
  private bagInst!: THREE.InstancedMesh;

  private bikeFrameInst!: THREE.InstancedMesh;
  private scooterStemInst!: THREE.InstancedMesh;
  private deckInst!: THREE.InstancedMesh;
  private frontWheelInst!: THREE.InstancedMesh;
  private rearWheelInst!: THREE.InstancedMesh;

  private disposableGeoms: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor(
    cityBlocks: CityBlockMapData[],
    buildings: BuildingData[],
    _obstacles: THREE.Box3[],
    roadLinesX: RoadSpec[] = [],
    roadLinesZ: RoadSpec[] = []
  ) {
    this.buildings = buildings;
    this.buildSidewalkLoops(cityBlocks);
    this.spawnAgents(roadLinesX, roadLinesZ);
    this.createInstancedMeshes();
    this.syncMeshes(0.016);
  }

  private buildSidewalkLoops(cityBlocks: CityBlockMapData[]) {
    for (const blk of cityBlocks) {
      if (blk.w < 20 || blk.d < 20) continue;

      if (blk.kind === 'park') {
        const halfW = blk.w * 0.5 - 0.55;
        const halfD = blk.d * 0.5 - 0.55;
        this.loops.push({
          minX: blk.cx - halfW,
          maxX: blk.cx + halfW,
          minZ: blk.cz - halfD,
          maxZ: blk.cz + halfD,
          floorY: 0.42,
        });

        // Inner circular walkway inside autumn grove parks (excluding central shrine pavilion & basketball court)
        const isShrinePark = blk.xIdx === 1 && blk.zIdx === 1;
        const isBballPark = blk.xIdx === 4 && blk.zIdx === 3;
        if (!isShrinePark && !isBballPark) {
          const ringR = Math.min(blk.w, blk.d) * 0.2 + 1.5;
          this.loops.push({
            minX: blk.cx - ringR,
            maxX: blk.cx + ringR,
            minZ: blk.cz - ringR,
            maxZ: blk.cz + ringR,
            floorY: 0.56,
            isParkRing: true,
            cx: blk.cx,
            cz: blk.cz,
            radius: ringR,
          });
        }
      } else {
        // Urban / Market / Plaza outer sidewalk corridor (1.1m inside curb, 2.5m clear of buildings)
        const padX = Math.min(0.25, blk.w * 0.02);
        const padZ = Math.min(0.25, blk.d * 0.02);
        this.loops.push({
          minX: blk.minX - padX,
          maxX: blk.maxX + padX,
          minZ: blk.minZ - padZ,
          maxZ: blk.maxZ + padZ,
          floorY: 0.22,
        });
      }
    }
  }

  private isInsideBuilding(x: number, z: number, margin = 0.72): boolean {
    for (let i = 0; i < this.buildings.length; i++) {
      const b = this.buildings[i];
      if (b.box.min.y > 2.2) continue;
      if (
        x >= b.box.min.x - margin &&
        x <= b.box.max.x + margin &&
        z >= b.box.min.z - margin &&
        z <= b.box.max.z + margin
      ) {
        return true;
      }
    }
    return false;
  }

  private sampleLoopEdgePoint(loop: SidewalkLoop, tNormalized: number): { x: number; z: number; yaw: number } {
    if (loop.isParkRing && loop.cx !== undefined && loop.cz !== undefined && loop.radius !== undefined) {
      const ang = tNormalized * Math.PI * 2;
      return {
        x: loop.cx + Math.cos(ang) * loop.radius,
        z: loop.cz + Math.sin(ang) * loop.radius,
        yaw: -ang,
      };
    }
    const w = loop.maxX - loop.minX;
    const d = loop.maxZ - loop.minZ;
    const perim = 2 * (w + d);
    const dist = (((tNormalized % 1) + 1) % 1) * perim;
    if (dist < w) {
      return { x: loop.minX + dist, z: loop.minZ, yaw: Math.PI / 2 };
    } else if (dist < w + d) {
      return { x: loop.maxX, z: loop.minZ + (dist - w), yaw: 0 };
    } else if (dist < 2 * w + d) {
      return { x: loop.maxX - (dist - w - d), z: loop.maxZ, yaw: -Math.PI / 2 };
    } else {
      return { x: loop.minX, z: loop.maxZ - (dist - 2 * w - d), yaw: Math.PI };
    }
  }

  private spawnAgents(roadLinesX: RoadSpec[], roadLinesZ: RoadSpec[]) {
    if (this.loops.length === 0) return;

    // 1. Standard sidewalk & park pedestrians
    const targetWalkers = 96;
    let attempts = 0;
    while (this.agents.length < targetWalkers && attempts < targetWalkers * 6) {
      const loopIdx = attempts % this.loops.length;
      const loop = this.loops[loopIdx];
      const t = Math.random();
      const pt = this.sampleLoopEdgePoint(loop, t);
      attempts++;

      if (this.isInsideBuilding(pt.x, pt.z, 0.8)) continue;

      const loopDir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      const baseSpeed = 1.15 + Math.random() * 0.65;
      this.agents.push({
        kind: 'walker',
        riderSlot: -1,
        x: pt.x,
        y: loop.floorY,
        z: pt.z,
        yaw: loopDir === 1 ? pt.yaw : pt.yaw + Math.PI,
        loopIdx,
        loopDir,
        ringAngle: t * Math.PI * 2,
        speed: baseSpeed,
        baseSpeed,
        walkPhase: Math.random() * Math.PI * 2,
        wheelPhase: 0,
        strideAmp: 0.45,
        leanPitch: 0,
        state: Math.random() < 0.08 ? 'PAUSE' : 'WALK',
        pauseTimer: Math.random() * 1.4,
        fleeTimer: 0,
        fleeAwayX: 0,
        fleeAwayZ: 0,
        heightScale: 0.94 + Math.random() * 0.13,
        hasBag: Math.random() < 0.45,
        avoidOffset: 0,
      });
    }

    // 2. Crosswalk Zebra Pedestrians synced to traffic light phases
    if (roadLinesX.length > 0 && roadLinesZ.length > 0) {
      let cwCount = 0;
      for (let xi = 0; xi < roadLinesX.length && cwCount < 24; xi++) {
        const rx = roadLinesX[xi];
        for (let zi = 0; zi < roadLinesZ.length && cwCount < 24; zi++) {
          const rz = roadLinesZ[zi];
          if ((xi + zi) % 2 !== 0 && cwCount > 12) continue;

          // Zebra crossing across X-road (walking along X)
          const walkAlongX = cwCount % 2 === 0;
          if (walkAlongX) {
            const side = (xi + zi) % 2 === 0 ? 1 : -1;
            const cwZ = rz.coord + side * (rz.width * 0.5 + 1.8);
            const sx = rx.coord - (rx.width * 0.5 - 0.7);
            const ex = rx.coord + (rx.width * 0.5 - 0.7);
            const p = Math.random() < 0.5 ? 0.01 : 0.99;
            const dir: 1 | -1 = p < 0.5 ? 1 : -1;
            const curX = THREE.MathUtils.lerp(sx, ex, p);
            this.agents.push({
              kind: 'crosswalk',
              riderSlot: -1,
              x: curX,
              y: 0.04,
              z: cwZ,
              yaw: dir === 1 ? Math.PI / 2 : -Math.PI / 2,
              loopIdx: 0,
              loopDir: dir,
              ringAngle: 0,
              speed: 0,
              baseSpeed: 1.65 + Math.random() * 0.45,
              walkPhase: Math.random() * Math.PI * 2,
              wheelPhase: 0,
              strideAmp: 0,
              leanPitch: 0,
              state: 'PAUSE',
              pauseTimer: Math.random() * 1.2,
              fleeTimer: 0,
              fleeAwayX: 0,
              fleeAwayZ: 0,
              heightScale: 0.94 + Math.random() * 0.12,
              hasBag: Math.random() < 0.4,
              avoidOffset: 0,
              crossAxis: 'x',
              crossStartX: sx,
              crossStartZ: cwZ,
              crossEndX: ex,
              crossEndZ: cwZ,
              crossProgress: p,
              crossDir: dir,
            });
          } else {
            const side = (xi + zi) % 2 === 0 ? -1 : 1;
            const cwX = rx.coord + side * (rx.width * 0.5 + 1.8);
            const sz = rz.coord - (rz.width * 0.5 - 0.7);
            const ez = rz.coord + (rz.width * 0.5 - 0.7);
            const p = Math.random() < 0.5 ? 0.01 : 0.99;
            const dir: 1 | -1 = p < 0.5 ? 1 : -1;
            const curZ = THREE.MathUtils.lerp(sz, ez, p);
            this.agents.push({
              kind: 'crosswalk',
              riderSlot: -1,
              x: cwX,
              y: 0.04,
              z: curZ,
              yaw: dir === 1 ? 0 : Math.PI,
              loopIdx: 0,
              loopDir: dir,
              ringAngle: 0,
              speed: 0,
              baseSpeed: 1.65 + Math.random() * 0.45,
              walkPhase: Math.random() * Math.PI * 2,
              wheelPhase: 0,
              strideAmp: 0,
              leanPitch: 0,
              state: 'PAUSE',
              pauseTimer: Math.random() * 1.2,
              fleeTimer: 0,
              fleeAwayX: 0,
              fleeAwayZ: 0,
              heightScale: 0.94 + Math.random() * 0.12,
              hasBag: Math.random() < 0.4,
              avoidOffset: 0,
              crossAxis: 'z',
              crossStartX: cwX,
              crossStartZ: sz,
              crossEndX: cwX,
              crossEndZ: ez,
              crossProgress: p,
              crossDir: dir,
            });
          }
          cwCount++;
        }
      }
    }

    // 3. Micro-Mobility Sidewalk Riders (Cyclists, E-Scooters, Skateboarders)
    const urbanLoopIndices = this.loops
      .map((l, idx) => (!l.isParkRing && l.floorY < 0.35 ? idx : -1))
      .filter((idx) => idx >= 0);

    if (urbanLoopIndices.length > 0) {
      const targetRiders = 18;
      let riderAttempts = 0;
      const kinds: ('bike' | 'scooter' | 'board')[] = ['bike', 'scooter', 'board'];
      while (this.riderCount < targetRiders && riderAttempts < targetRiders * 6) {
        const loopIdx = urbanLoopIndices[riderAttempts % urbanLoopIndices.length];
        const loop = this.loops[loopIdx];
        const t = Math.random();
        const pt = this.sampleLoopEdgePoint(loop, t);
        riderAttempts++;

        if (this.isInsideBuilding(pt.x, pt.z, 0.9)) continue;

        const rKind = kinds[this.riderCount % kinds.length];
        const loopDir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
        const baseSpeed =
          rKind === 'bike'
            ? 4.4 + Math.random() * 0.9
            : rKind === 'scooter'
            ? 3.8 + Math.random() * 0.7
            : 3.4 + Math.random() * 0.7;

        this.agents.push({
          kind: 'rider',
          riderKind: rKind,
          riderSlot: this.riderCount,
          x: pt.x,
          y: loop.floorY,
          z: pt.z,
          yaw: loopDir === 1 ? pt.yaw : pt.yaw + Math.PI,
          loopIdx,
          loopDir,
          ringAngle: t * Math.PI * 2,
          speed: baseSpeed,
          baseSpeed,
          walkPhase: Math.random() * Math.PI * 2,
          wheelPhase: Math.random() * Math.PI * 2,
          strideAmp: 0,
          leanPitch: rKind === 'bike' ? 0.22 : 0.08,
          state: 'WALK',
          pauseTimer: 0,
          fleeTimer: 0,
          fleeAwayX: 0,
          fleeAwayZ: 0,
          heightScale: 0.95 + Math.random() * 0.1,
          hasBag: rKind === 'bike' && Math.random() < 0.5,
          avoidOffset: 0,
        });
        this.riderCount++;
      }
    }
  }

  private createInstancedMeshes() {
    const count = Math.max(1, this.agents.length);
    const rCount = Math.max(1, this.riderCount);

    // Human character geometries with clean pivots
    const torsoGeom = new THREE.BoxGeometry(0.38, 0.56, 0.22);
    const headGeom = new THREE.SphereGeometry(0.135, 10, 8);
    const hairGeom = new THREE.SphereGeometry(0.146, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const armGeom = new THREE.BoxGeometry(0.105, 0.52, 0.115);
    armGeom.translate(0, -0.24, 0);
    const legGeom = new THREE.BoxGeometry(0.135, 0.78, 0.155);
    legGeom.translate(0, -0.39, 0);
    const bagGeom = new THREE.BoxGeometry(0.13, 0.26, 0.24);

    // Micro-mobility vehicle geometries
    const bikeFrameGeom = new THREE.BoxGeometry(0.08, 0.42, 1.05);
    const scooterStemGeom = new THREE.BoxGeometry(0.36, 0.88, 0.08);
    const deckGeom = new THREE.BoxGeometry(0.24, 0.05, 0.82);
    const wheelGeom = new THREE.TorusGeometry(0.26, 0.045, 6, 12);
    wheelGeom.rotateY(Math.PI / 2);

    this.disposableGeoms.push(
      torsoGeom,
      headGeom,
      hairGeom,
      armGeom,
      legGeom,
      bagGeom,
      bikeFrameGeom,
      scooterStemGeom,
      deckGeom,
      wheelGeom
    );

    const makeMat = (roughness: number, metalness = 0.05) => {
      const m = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness,
        metalness,
      });
      this.disposableMats.push(m);
      return m;
    };

    this.torsoInst = new THREE.InstancedMesh(torsoGeom, makeMat(0.82), count);
    this.headInst = new THREE.InstancedMesh(headGeom, makeMat(0.68), count);
    this.hairInst = new THREE.InstancedMesh(hairGeom, makeMat(0.86), count);
    this.leftArmInst = new THREE.InstancedMesh(armGeom, makeMat(0.82), count);
    this.rightArmInst = new THREE.InstancedMesh(armGeom, makeMat(0.82), count);
    this.leftLegInst = new THREE.InstancedMesh(legGeom, makeMat(0.88), count);
    this.rightLegInst = new THREE.InstancedMesh(legGeom, makeMat(0.88), count);
    this.bagInst = new THREE.InstancedMesh(bagGeom, makeMat(0.72), count);

    this.bikeFrameInst = new THREE.InstancedMesh(bikeFrameGeom, makeMat(0.35, 0.7), rCount);
    this.scooterStemInst = new THREE.InstancedMesh(scooterStemGeom, makeMat(0.35, 0.75), rCount);
    this.deckInst = new THREE.InstancedMesh(deckGeom, makeMat(0.65, 0.2), rCount);
    this.frontWheelInst = new THREE.InstancedMesh(wheelGeom, makeMat(0.85, 0.1), rCount);
    this.rearWheelInst = new THREE.InstancedMesh(wheelGeom, makeMat(0.85, 0.1), rCount);

    const allInst = [
      this.torsoInst,
      this.headInst,
      this.hairInst,
      this.leftArmInst,
      this.rightArmInst,
      this.leftLegInst,
      this.rightLegInst,
      this.bagInst,
      this.bikeFrameInst,
      this.scooterStemInst,
      this.deckInst,
      this.frontWheelInst,
      this.rearWheelInst,
    ];

    for (const inst of allInst) {
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      inst.frustumCulled = false;
      inst.castShadow = true;
      inst.receiveShadow = true;
      this.group.add(inst);
    }

    // Assign varied clothing, skin, hair, bag, and bike/scooter frame colors
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const coatHex = COAT_PALETTE[(i * 7 + Math.floor(Math.random() * 5)) % COAT_PALETTE.length];
      const pantsHex = PANTS_PALETTE[(i * 5 + Math.floor(Math.random() * 3)) % PANTS_PALETTE.length];
      const skinHex = SKIN_PALETTE[(i * 3 + Math.floor(Math.random() * 4)) % SKIN_PALETTE.length];
      const hairHex = HAIR_PALETTE[(i * 11 + Math.floor(Math.random() * 5)) % HAIR_PALETTE.length];
      const bagHex = BAG_PALETTE[i % BAG_PALETTE.length];

      _color.setHex(coatHex);
      this.torsoInst.setColorAt(i, _color);
      this.leftArmInst.setColorAt(i, _color);
      this.rightArmInst.setColorAt(i, _color);

      _color.setHex(pantsHex);
      this.leftLegInst.setColorAt(i, _color);
      this.rightLegInst.setColorAt(i, _color);

      _color.setHex(skinHex);
      this.headInst.setColorAt(i, _color);

      _color.setHex(hairHex);
      this.hairInst.setColorAt(i, _color);

      _color.setHex(bagHex);
      this.bagInst.setColorAt(i, _color);

      if (a.kind === 'rider' && a.riderSlot >= 0) {
        const vehHex = VEHICLE_ACCENT_PALETTE[a.riderSlot % VEHICLE_ACCENT_PALETTE.length];
        _color.setHex(vehHex);
        this.bikeFrameInst.setColorAt(a.riderSlot, _color);
        this.scooterStemInst.setColorAt(a.riderSlot, _color);
        this.deckInst.setColorAt(a.riderSlot, _color);
        _color.setHex(0x111827);
        this.frontWheelInst.setColorAt(a.riderSlot, _color);
        this.rearWheelInst.setColorAt(a.riderSlot, _color);
      }
    }

    for (const inst of allInst) {
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Triggers startle / flee response for pedestrians & riders near a loud landing, jump impulse, or gunshot.
   */
  public notifyThreat(pos: THREE.Vector3, radius: number, duration = 3.8) {
    const rSq = radius * radius;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (Math.abs(pos.y - a.y) > 8.5) continue;
      const dx = a.x - pos.x;
      const dz = a.z - pos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq <= rSq) {
        const dist = Math.max(0.1, Math.sqrt(distSq));
        a.state = 'FLEE';
        a.fleeTimer = Math.max(a.fleeTimer, duration * (0.85 + Math.random() * 0.3));
        a.fleeAwayX = dx / dist;
        a.fleeAwayZ = dz / dist;
        a.pauseTimer = 0;
      }
    }
  }

  private getRectTangent(loop: SidewalkLoop, x: number, z: number, dir: 1 | -1): { tx: number; tz: number } {
    const dMinZ = Math.abs(z - loop.minZ);
    const dMaxX = Math.abs(x - loop.maxX);
    const dMaxZ = Math.abs(z - loop.maxZ);
    const dMinX = Math.abs(x - loop.minX);
    const m = Math.min(dMinZ, dMaxX, dMaxZ, dMinX);

    let tx = 1;
    let tz = 0;
    if (m === dMinZ) {
      if (dir === 1 && x >= loop.maxX - 0.15) {
        tx = 0;
        tz = 1;
      } else if (dir === -1 && x <= loop.minX + 0.15) {
        tx = 0;
        tz = 1;
      } else {
        tx = dir;
        tz = 0;
      }
    } else if (m === dMaxX) {
      if (dir === 1 && z >= loop.maxZ - 0.15) {
        tx = -1;
        tz = 0;
      } else if (dir === -1 && z <= loop.minZ + 0.15) {
        tx = -1;
        tz = 0;
      } else {
        tx = 0;
        tz = dir;
      }
    } else if (m === dMaxZ) {
      if (dir === 1 && x <= loop.minX + 0.15) {
        tx = 0;
        tz = -1;
      } else if (dir === -1 && x >= loop.maxX - 0.15) {
        tx = 0;
        tz = -1;
      } else {
        tx = -dir;
        tz = 0;
      }
    } else {
      if (dir === 1 && z <= loop.minZ + 0.15) {
        tx = 1;
        tz = 0;
      } else if (dir === -1 && z >= loop.maxZ - 0.15) {
        tx = 1;
        tz = 0;
      } else {
        tx = 0;
        tz = -dir;
      }
    }
    return { tx, tz };
  }

  public update(
    dt: number,
    playerPos?: THREE.Vector3,
    playerSpeed = 0,
    zTrafficPhase: 'green' | 'yellow' | 'red' = 'green',
    xTrafficPhase: 'green' | 'yellow' | 'red' = 'red'
  ) {
    if (this.agents.length === 0) return;
    const delta = Math.min(dt, 0.05);
    const hasPlayer = !!playerPos && playerPos.y < 5.0;
    const px = playerPos ? playerPos.x : 0;
    const pz = playerPos ? playerPos.z : 0;

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];

      // 1. Proximity reactions to hero
      let avoidTargetOffset = 0;
      if (hasPlayer) {
        const dx = a.x - px;
        const dz = a.z - pz;
        const distSq = dx * dx + dz * dz;
        if (distSq < 12.25 && playerSpeed > 8.5) {
          const dist = Math.max(0.1, Math.sqrt(distSq));
          a.state = 'FLEE';
          a.fleeTimer = Math.max(a.fleeTimer, 3.0);
          a.fleeAwayX = dx / dist;
          a.fleeAwayZ = dz / dist;
        } else if (a.state !== 'FLEE' && distSq < 25.0 && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const push = (5.0 - dist) / 5.0;
          const forwardX = Math.sin(a.yaw);
          const forwardZ = Math.cos(a.yaw);
          const cross = forwardX * dz - forwardZ * dx;
          avoidTargetOffset = (cross >= 0 ? 1 : -1) * push * (a.kind === 'rider' ? 1.45 : 1.15);
          if (a.state === 'PAUSE' && dist < 2.5 && a.kind !== 'crosswalk') {
            a.state = 'WALK';
          }
        }
      }
      a.avoidOffset = THREE.MathUtils.damp(a.avoidOffset, avoidTargetOffset, 6, delta);

      // 2. Crosswalk Zebra Pedestrians synced with intersection signal
      if (a.kind === 'crosswalk' && a.crossStartX !== undefined && a.crossEndX !== undefined && a.crossStartZ !== undefined && a.crossEndZ !== undefined) {
        const crossLen = Math.max(6, Math.hypot(a.crossEndX - a.crossStartX, a.crossEndZ - a.crossStartZ));
        const signalSafe = a.crossAxis === 'x' ? zTrafficPhase === 'red' : xTrafficPhase === 'red';
        const p = a.crossProgress ?? 0;
        const dir = a.crossDir ?? 1;
        const atStartCurb = p <= 0.02 && dir === 1;
        const atEndCurb = p >= 0.98 && dir === -1;
        const midCrosswalk = p > 0.02 && p < 0.98;

        let desiredSpeed = 0;
        if (a.state === 'FLEE') {
          a.fleeTimer -= delta;
          desiredSpeed = 3.8;
          if (a.fleeTimer <= 0) a.state = 'WALK';
        } else if (midCrosswalk) {
          a.state = 'WALK';
          desiredSpeed = signalSafe ? a.baseSpeed : a.baseSpeed * 1.45; // hurry across if yellow/red switches!
        } else if (signalSafe && (atStartCurb || atEndCurb)) {
          if (a.pauseTimer > 0) {
            a.pauseTimer -= delta;
            a.state = 'PAUSE';
            desiredSpeed = 0;
          } else {
            a.state = 'WALK';
            desiredSpeed = a.baseSpeed;
          }
        } else {
          a.state = 'PAUSE';
          desiredSpeed = 0;
        }

        a.speed = THREE.MathUtils.damp(a.speed, desiredSpeed, 8, delta);
        const nextP = p + ((a.speed * dir) / crossLen) * delta;
        if (nextP >= 1) {
          a.crossProgress = 1;
          a.crossDir = -1;
          a.state = 'PAUSE';
          a.pauseTimer = 1.2 + Math.random() * 1.8;
          a.speed = 0;
        } else if (nextP <= 0) {
          a.crossProgress = 0;
          a.crossDir = 1;
          a.state = 'PAUSE';
          a.pauseTimer = 1.2 + Math.random() * 1.8;
          a.speed = 0;
        } else {
          a.crossProgress = nextP;
        }

        const clampedP = a.crossProgress;
        const baseX = THREE.MathUtils.lerp(a.crossStartX, a.crossEndX, clampedP);
        const baseZ = THREE.MathUtils.lerp(a.crossStartZ, a.crossEndZ, clampedP);
        if (a.crossAxis === 'x') {
          a.x = baseX;
          a.z = a.crossStartZ + a.avoidOffset * 0.65;
          a.yaw = (a.crossDir ?? 1) === 1 ? Math.PI / 2 : -Math.PI / 2;
        } else {
          a.x = a.crossStartX + a.avoidOffset * 0.65;
          a.z = baseZ;
          a.yaw = (a.crossDir ?? 1) === 1 ? 0 : Math.PI;
        }

        const strideFreq = a.state === 'FLEE' ? 11.5 : 5.8;
        if (a.speed > 0.1) {
          a.walkPhase += delta * strideFreq * (a.speed / Math.max(0.8, a.baseSpeed));
        }
        const targetAmp = a.speed < 0.15 ? 0 : a.state === 'FLEE' ? 0.78 : 0.46;
        a.strideAmp = THREE.MathUtils.damp(a.strideAmp, targetAmp, 9, delta);
        a.leanPitch = THREE.MathUtils.damp(a.leanPitch, a.state === 'FLEE' ? 0.2 : a.speed > 0.2 ? 0.04 : 0, 9, delta);
        continue;
      }

      // 3. State machine & target velocity for sidewalk walkers & riders
      const loop = this.loops[a.loopIdx];
      let desiredSpeed = a.baseSpeed;
      if (a.state === 'FLEE') {
        a.fleeTimer -= delta;
        desiredSpeed = a.kind === 'rider' ? a.baseSpeed * 1.45 : 3.8 + (i % 5) * 0.22;
        if (a.fleeTimer <= 0) {
          a.state = 'WALK';
        }
      } else if (a.state === 'PAUSE') {
        a.pauseTimer -= delta;
        desiredSpeed = 0;
        if (a.pauseTimer <= 0) {
          a.state = 'WALK';
        }
      } else if (a.kind === 'walker' && Math.random() < delta * 0.025) {
        a.state = 'PAUSE';
        a.pauseTimer = 0.9 + Math.random() * 1.5;
      }

      a.speed = THREE.MathUtils.damp(a.speed, desiredSpeed, 8, delta);

      // 4. Path advancement along sidewalk or park walkway loop
      let moveDirX = 0;
      let moveDirZ = 0;

      if (loop.isParkRing && loop.cx !== undefined && loop.cz !== undefined && loop.radius !== undefined) {
        if (a.state === 'FLEE') {
          const tanX = -Math.sin(a.ringAngle);
          const tanZ = Math.cos(a.ringAngle);
          if (tanX * a.fleeAwayX + tanZ * a.fleeAwayZ < -0.15) {
            a.loopDir = -1;
          } else if (tanX * a.fleeAwayX + tanZ * a.fleeAwayZ > 0.15) {
            a.loopDir = 1;
          }
        }
        const angularVel = (a.speed * a.loopDir) / Math.max(4, loop.radius);
        a.ringAngle += angularVel * delta;
        const rEff = THREE.MathUtils.clamp(loop.radius + a.avoidOffset * 0.65, loop.radius - 1.2, loop.radius + 1.2);
        a.x = loop.cx + Math.cos(a.ringAngle) * rEff;
        a.z = loop.cz + Math.sin(a.ringAngle) * rEff;
        moveDirX = -Math.sin(a.ringAngle) * a.loopDir;
        moveDirZ = Math.cos(a.ringAngle) * a.loopDir;
      } else {
        if (a.state === 'FLEE') {
          const tanPos = this.getRectTangent(loop, a.x, a.z, 1);
          const dot = tanPos.tx * a.fleeAwayX + tanPos.tz * a.fleeAwayZ;
          a.loopDir = dot >= 0 ? 1 : -1;
        }
        const { tx, tz } = this.getRectTangent(loop, a.x, a.z, a.loopDir);
        moveDirX = tx;
        moveDirZ = tz;

        const nextX = a.x + tx * a.speed * delta;
        const nextZ = a.z + tz * a.speed * delta;
        const perpX = -tz;
        const perpZ = tx;
        const clampedX = THREE.MathUtils.clamp(nextX + perpX * a.avoidOffset * delta * 3.5, loop.minX - 0.55, loop.maxX + 0.55);
        const clampedZ = THREE.MathUtils.clamp(nextZ + perpZ * a.avoidOffset * delta * 3.5, loop.minZ - 0.55, loop.maxZ + 0.55);

        if (!this.isInsideBuilding(clampedX, clampedZ, 0.55)) {
          a.x = clampedX;
          a.z = clampedZ;
        } else {
          a.x = THREE.MathUtils.clamp(nextX, loop.minX, loop.maxX);
          a.z = THREE.MathUtils.clamp(nextZ, loop.minZ, loop.maxZ);
        }
      }

      if (a.speed > 0.15 && (moveDirX !== 0 || moveDirZ !== 0)) {
        const targetYaw = Math.atan2(moveDirX, moveDirZ);
        let diff = targetYaw - a.yaw;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        a.yaw += diff * Math.min(1, delta * 10);
      }

      // 5. Articulated stride / wheel spin & lean
      if (a.kind === 'rider') {
        a.wheelPhase += delta * a.speed * 3.8;
        a.walkPhase += delta * a.speed * 1.9;
        a.strideAmp = a.riderKind === 'bike' ? 0.28 : 0.05;
        const targetLean = a.riderKind === 'bike' ? 0.22 : a.riderKind === 'scooter' ? 0.1 : 0.06;
        a.leanPitch = THREE.MathUtils.damp(a.leanPitch, targetLean, 9, delta);
      } else {
        const strideFreq = a.state === 'FLEE' ? 11.5 : 5.4;
        if (a.speed > 0.1) {
          a.walkPhase += delta * strideFreq * (a.speed / Math.max(0.8, a.baseSpeed));
        }
        const targetAmp = a.speed < 0.15 ? 0 : a.state === 'FLEE' ? 0.78 : 0.44;
        a.strideAmp = THREE.MathUtils.damp(a.strideAmp, targetAmp, 9, delta);
        const targetLean = a.state === 'FLEE' ? 0.2 : a.speed > 0.2 ? 0.04 : 0;
        a.leanPitch = THREE.MathUtils.damp(a.leanPitch, targetLean, 9, delta);
      }
    }

    this.syncMeshes(delta);
  }

  private syncMeshes(_delta: number) {
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const sc = a.heightScale;
      const sinP = Math.sin(a.walkPhase);
      const isRider = a.kind === 'rider';
      const rideLift = !isRider ? 0 : a.riderKind === 'bike' ? 0.34 : 0.13;
      const stride = isRider ? (a.riderKind === 'bike' ? sinP * 0.26 : 0.04) : sinP * a.strideAmp;
      const armSwing = isRider
        ? a.riderKind === 'board'
          ? 0.25
          : -0.92
        : stride * 0.95;
      const bob = isRider ? 0 : Math.abs(Math.cos(a.walkPhase)) * 0.032 * (a.strideAmp / 0.45);

      const cosY = Math.cos(a.yaw);
      const sinY = Math.sin(a.yaw);

      const baseY = a.y + rideLift;
      const hipY = baseY + 0.78 * sc + bob;
      const torsoCenterY = baseY + 1.07 * sc + bob;
      const shoulderY = baseY + 1.32 * sc + bob;
      const headY = baseY + 1.50 * sc + bob;

      // Torso
      _dummy.position.set(a.x, torsoCenterY, a.z);
      _dummy.rotation.set(a.leanPitch, a.yaw, 0);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      this.torsoInst.setMatrixAt(i, _dummy.matrix);

      // Head + Hair/Cap
      const headForward = Math.sin(a.leanPitch) * 0.24 * sc;
      _dummy.position.set(a.x + sinY * headForward, headY, a.z + cosY * headForward);
      _dummy.rotation.set(a.leanPitch * 0.4, a.yaw, 0);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      this.headInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(a.x + sinY * headForward, headY + 0.015 * sc, a.z + cosY * headForward);
      _dummy.updateMatrix();
      this.hairInst.setMatrixAt(i, _dummy.matrix);

      // Left & Right Legs
      const hipHalf = 0.105 * sc;
      _dummy.position.set(a.x + cosY * hipHalf, hipY, a.z - sinY * hipHalf);
      _dummy.rotation.set(stride, a.yaw, 0, 'YXZ');
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      this.leftLegInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(a.x - cosY * hipHalf, hipY, a.z + sinY * hipHalf);
      _dummy.rotation.set(-stride, a.yaw, 0, 'YXZ');
      _dummy.updateMatrix();
      this.rightLegInst.setMatrixAt(i, _dummy.matrix);

      // Left & Right Arms
      const shoulderHalf = 0.245 * sc;
      const shoulderForward = Math.sin(a.leanPitch) * 0.16 * sc;
      _dummy.position.set(
        a.x + cosY * shoulderHalf + sinY * shoulderForward,
        shoulderY,
        a.z - sinY * shoulderHalf + cosY * shoulderForward
      );
      _dummy.rotation.set(isRider ? armSwing : -armSwing + a.leanPitch * 0.5, a.yaw, isRider && a.riderKind === 'board' ? 0.35 : 0.05, 'YXZ');
      _dummy.updateMatrix();
      this.leftArmInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(
        a.x - cosY * shoulderHalf + sinY * shoulderForward,
        shoulderY,
        a.z + sinY * shoulderHalf + cosY * shoulderForward
      );
      _dummy.rotation.set(isRider ? armSwing : armSwing + a.leanPitch * 0.5, a.yaw, isRider && a.riderKind === 'board' ? -0.35 : -0.05, 'YXZ');
      _dummy.updateMatrix();
      this.rightArmInst.setMatrixAt(i, _dummy.matrix);

      // Optional messenger bag
      if (a.hasBag) {
        _dummy.position.set(
          a.x - cosY * 0.21 * sc - sinY * 0.02,
          baseY + 0.92 * sc + bob,
          a.z + sinY * 0.21 * sc - cosY * 0.02
        );
        _dummy.rotation.set(a.leanPitch * 0.7, a.yaw, 0);
        _dummy.scale.set(sc, sc, sc);
      } else {
        _dummy.position.set(0, -999, 0);
        _dummy.scale.set(0, 0, 0);
      }
      _dummy.updateMatrix();
      this.bagInst.setMatrixAt(i, _dummy.matrix);

      // Micro-mobility vehicle instances (wheels, frame, stem, deck)
      if (isRider && a.riderSlot >= 0) {
        const slot = a.riderSlot;
        const rk = a.riderKind ?? 'bike';

        if (rk === 'bike') {
          _dummy.position.set(a.x, a.y + 0.48, a.z);
          _dummy.rotation.set(0, a.yaw, 0);
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          this.bikeFrameInst.setMatrixAt(slot, _dummy.matrix);

          _dummy.position.set(0, -999, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          this.scooterStemInst.setMatrixAt(slot, _dummy.matrix);
          this.deckInst.setMatrixAt(slot, _dummy.matrix);

          // Front & rear bicycle wheels
          _dummy.position.set(a.x + sinY * 0.52, a.y + 0.29, a.z + cosY * 0.52);
          _dummy.rotation.set(a.wheelPhase, a.yaw, 0, 'YXZ');
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          this.frontWheelInst.setMatrixAt(slot, _dummy.matrix);

          _dummy.position.set(a.x - sinY * 0.52, a.y + 0.29, a.z - cosY * 0.52);
          _dummy.updateMatrix();
          this.rearWheelInst.setMatrixAt(slot, _dummy.matrix);
        } else if (rk === 'scooter') {
          _dummy.position.set(a.x, a.y + 0.11, a.z);
          _dummy.rotation.set(0, a.yaw, 0);
          _dummy.scale.set(0.9, 1, 1.05);
          _dummy.updateMatrix();
          this.deckInst.setMatrixAt(slot, _dummy.matrix);

          _dummy.position.set(a.x + sinY * 0.36, a.y + 0.56, a.z + cosY * 0.36);
          _dummy.rotation.set(-0.12, a.yaw, 0, 'YXZ');
          _dummy.scale.set(1, 1, 1);
          _dummy.updateMatrix();
          this.scooterStemInst.setMatrixAt(slot, _dummy.matrix);

          _dummy.position.set(0, -999, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          this.bikeFrameInst.setMatrixAt(slot, _dummy.matrix);

          // Compact scooter wheels
          _dummy.position.set(a.x + sinY * 0.38, a.y + 0.1, a.z + cosY * 0.38);
          _dummy.rotation.set(a.wheelPhase * 1.8, a.yaw, 0, 'YXZ');
          _dummy.scale.set(0.38, 0.38, 0.7);
          _dummy.updateMatrix();
          this.frontWheelInst.setMatrixAt(slot, _dummy.matrix);

          _dummy.position.set(a.x - sinY * 0.38, a.y + 0.1, a.z - cosY * 0.38);
          _dummy.updateMatrix();
          this.rearWheelInst.setMatrixAt(slot, _dummy.matrix);
        } else {
          // Skateboard
          _dummy.position.set(a.x, a.y + 0.09, a.z);
          _dummy.rotation.set(0, a.yaw, 0);
          _dummy.scale.set(1.05, 1, 0.96);
          _dummy.updateMatrix();
          this.deckInst.setMatrixAt(slot, _dummy.matrix);

          _dummy.position.set(0, -999, 0);
          _dummy.scale.set(0, 0, 0);
          _dummy.updateMatrix();
          this.bikeFrameInst.setMatrixAt(slot, _dummy.matrix);
          this.scooterStemInst.setMatrixAt(slot, _dummy.matrix);

          _dummy.position.set(a.x + sinY * 0.28, a.y + 0.05, a.z + cosY * 0.28);
          _dummy.rotation.set(a.wheelPhase * 2.2, a.yaw, 0, 'YXZ');
          _dummy.scale.set(0.2, 0.2, 0.9);
          _dummy.updateMatrix();
          this.frontWheelInst.setMatrixAt(slot, _dummy.matrix);

          _dummy.position.set(a.x - sinY * 0.28, a.y + 0.05, a.z - cosY * 0.28);
          _dummy.updateMatrix();
          this.rearWheelInst.setMatrixAt(slot, _dummy.matrix);
        }
      }
    }

    this.torsoInst.instanceMatrix.needsUpdate = true;
    this.headInst.instanceMatrix.needsUpdate = true;
    this.hairInst.instanceMatrix.needsUpdate = true;
    this.leftArmInst.instanceMatrix.needsUpdate = true;
    this.rightArmInst.instanceMatrix.needsUpdate = true;
    this.leftLegInst.instanceMatrix.needsUpdate = true;
    this.rightLegInst.instanceMatrix.needsUpdate = true;
    this.bagInst.instanceMatrix.needsUpdate = true;

    if (this.riderCount > 0) {
      this.bikeFrameInst.instanceMatrix.needsUpdate = true;
      this.scooterStemInst.instanceMatrix.needsUpdate = true;
      this.deckInst.instanceMatrix.needsUpdate = true;
      this.frontWheelInst.instanceMatrix.needsUpdate = true;
      this.rearWheelInst.instanceMatrix.needsUpdate = true;
    }
  }

  public dispose() {
    this.disposableGeoms.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
