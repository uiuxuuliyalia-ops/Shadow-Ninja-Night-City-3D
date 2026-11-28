import * as THREE from 'three';
import type { BuildingData, CityBlockMapData } from './CityGenerator';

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

// Zero-GC scratch objects shared across update frames
const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

export class PedestriansManager {
  public group = new THREE.Group();
  private agents: PedestrianAgent[] = [];
  private loops: SidewalkLoop[] = [];
  private buildings: BuildingData[];

  private torsoInst!: THREE.InstancedMesh;
  private headInst!: THREE.InstancedMesh;
  private hairInst!: THREE.InstancedMesh;
  private leftArmInst!: THREE.InstancedMesh;
  private rightArmInst!: THREE.InstancedMesh;
  private leftLegInst!: THREE.InstancedMesh;
  private rightLegInst!: THREE.InstancedMesh;
  private bagInst!: THREE.InstancedMesh;

  private disposableGeoms: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor(
    cityBlocks: CityBlockMapData[],
    buildings: BuildingData[],
    _obstacles: THREE.Box3[]
  ) {
    this.buildings = buildings;
    this.buildSidewalkLoops(cityBlocks);
    this.spawnAgents();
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

        // Inner circular walkway inside autumn grove parks (excluding central shrine pavilion)
        const isShrinePark = blk.xIdx === 1 && blk.zIdx === 1;
        if (!isShrinePark) {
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
    const dist = ((tNormalized % 1) + 1) % 1 * perim;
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

  private spawnAgents() {
    if (this.loops.length === 0) return;

    const targetCount = 104;
    let attempts = 0;
    while (this.agents.length < targetCount && attempts < targetCount * 6) {
      const loopIdx = attempts % this.loops.length;
      const loop = this.loops[loopIdx];
      const t = Math.random();
      const pt = this.sampleLoopEdgePoint(loop, t);
      attempts++;

      if (this.isInsideBuilding(pt.x, pt.z, 0.8)) continue;

      const loopDir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      const baseSpeed = 1.15 + Math.random() * 0.65;
      this.agents.push({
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
  }

  private createInstancedMeshes() {
    const count = Math.max(1, this.agents.length);

    // Geometries with clean pivots for zero-drift ground & joint articulation
    const torsoGeom = new THREE.BoxGeometry(0.38, 0.56, 0.22);
    const headGeom = new THREE.SphereGeometry(0.135, 10, 8);
    const hairGeom = new THREE.SphereGeometry(0.146, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);
    const armGeom = new THREE.BoxGeometry(0.105, 0.52, 0.115);
    armGeom.translate(0, -0.24, 0); // shoulder pivot at top
    const legGeom = new THREE.BoxGeometry(0.135, 0.78, 0.155);
    legGeom.translate(0, -0.39, 0); // hip pivot at top, sole at y = -0.78
    const bagGeom = new THREE.BoxGeometry(0.13, 0.26, 0.24);

    this.disposableGeoms.push(torsoGeom, headGeom, hairGeom, armGeom, legGeom, bagGeom);

    const makeMat = (roughness: number) => {
      const m = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness,
        metalness: 0.05,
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

    const allInst = [
      this.torsoInst,
      this.headInst,
      this.hairInst,
      this.leftArmInst,
      this.rightArmInst,
      this.leftLegInst,
      this.rightLegInst,
      this.bagInst,
    ];

    for (const inst of allInst) {
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      inst.frustumCulled = false;
      inst.castShadow = true;
      inst.receiveShadow = true;
      this.group.add(inst);
    }

    // Assign varied urban clothing, skin, hair, and bag colors
    for (let i = 0; i < this.agents.length; i++) {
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
    }

    for (const inst of allInst) {
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    }
  }

  /**
   * Triggers startle / flee response for pedestrians near a loud landing, jump impulse, or gunshot.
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
    // Distances to each edge of the rectangular sidewalk loop
    const dMinZ = Math.abs(z - loop.minZ);
    const dMaxX = Math.abs(x - loop.maxX);
    const dMaxZ = Math.abs(z - loop.maxZ);
    const dMinX = Math.abs(x - loop.minX);
    const m = Math.min(dMinZ, dMaxX, dMaxZ, dMinX);

    let tx = 1;
    let tz = 0;
    if (m === dMinZ) {
      // Top edge: +X when dir=1, if past corner wrap to +Z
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

  public update(dt: number, playerPos?: THREE.Vector3, playerSpeed = 0) {
    if (this.agents.length === 0) return;
    const delta = Math.min(dt, 0.05);
    const hasPlayer = !!playerPos && playerPos.y < 5.0;
    const px = playerPos ? playerPos.x : 0;
    const pz = playerPos ? playerPos.z : 0;

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const loop = this.loops[a.loopIdx];

      // 1. Proximity reactions to hero
      let avoidTargetOffset = 0;
      if (hasPlayer) {
        const dx = a.x - px;
        const dz = a.z - pz;
        const distSq = dx * dx + dz * dz;
        if (distSq < 12.25 && playerSpeed > 8.5) {
          // Hero sprinting right next to pedestrian -> startle flee!
          const dist = Math.max(0.1, Math.sqrt(distSq));
          a.state = 'FLEE';
          a.fleeTimer = Math.max(a.fleeTimer, 3.0);
          a.fleeAwayX = dx / dist;
          a.fleeAwayZ = dz / dist;
        } else if (a.state !== 'FLEE' && distSq < 20.25 && distSq > 0.01) {
          // Hero near sidewalk -> smoothly step aside to walk around hero
          const dist = Math.sqrt(distSq);
          const push = (4.5 - dist) / 4.5;
          const forwardX = Math.sin(a.yaw);
          const forwardZ = Math.cos(a.yaw);
          // Cross product sign tells which side of hero keeps widest margin
          const cross = forwardX * dz - forwardZ * dx;
          avoidTargetOffset = (cross >= 0 ? 1 : -1) * push * 1.15;
          if (a.state === 'PAUSE' && dist < 2.5) {
            a.state = 'WALK';
          }
        }
      }
      a.avoidOffset = THREE.MathUtils.damp(a.avoidOffset, avoidTargetOffset, 6, delta);

      // 2. State machine & target velocity
      let desiredSpeed = a.baseSpeed;
      if (a.state === 'FLEE') {
        a.fleeTimer -= delta;
        desiredSpeed = 3.8 + (i % 5) * 0.22;
        if (a.fleeTimer <= 0) {
          a.state = 'WALK';
        }
      } else if (a.state === 'PAUSE') {
        a.pauseTimer -= delta;
        desiredSpeed = 0;
        if (a.pauseTimer <= 0) {
          a.state = 'WALK';
        }
      } else if (Math.random() < delta * 0.025) {
        a.state = 'PAUSE';
        a.pauseTimer = 0.9 + Math.random() * 1.5;
      }

      a.speed = THREE.MathUtils.damp(a.speed, desiredSpeed, 8, delta);

      // 3. Path advancement along sidewalk or park walkway loop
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
        // Choose sidewalk loop direction away from threat if fleeing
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
        // Clamp cleanly onto sidewalk corridor and push outward away from building walls if avoiding hero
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

      // Smoothly rotate pedestrian facing toward velocity vector
      if (a.speed > 0.15 && (moveDirX !== 0 || moveDirZ !== 0)) {
        const targetYaw = Math.atan2(moveDirX, moveDirZ);
        let diff = targetYaw - a.yaw;
        while (diff < -Math.PI) diff += Math.PI * 2;
        while (diff > Math.PI) diff -= Math.PI * 2;
        a.yaw += diff * Math.min(1, delta * 10);
      }

      // 4. Articulated stride phase & lean
      const strideFreq = a.state === 'FLEE' ? 11.5 : 5.4;
      if (a.speed > 0.1) {
        a.walkPhase += delta * strideFreq * (a.speed / Math.max(0.8, a.baseSpeed));
      }
      const targetAmp = a.speed < 0.15 ? 0 : a.state === 'FLEE' ? 0.78 : 0.44;
      a.strideAmp = THREE.MathUtils.damp(a.strideAmp, targetAmp, 9, delta);
      const targetLean = a.state === 'FLEE' ? 0.2 : a.speed > 0.2 ? 0.04 : 0;
      a.leanPitch = THREE.MathUtils.damp(a.leanPitch, targetLean, 9, delta);
    }

    this.syncMeshes(delta);
  }

  private syncMeshes(_delta: number) {
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const sc = a.heightScale;
      const sinP = Math.sin(a.walkPhase);
      const stride = sinP * a.strideAmp;
      const armSwing = stride * 0.95;
      const bob = Math.abs(Math.cos(a.walkPhase)) * 0.032 * (a.strideAmp / 0.45);

      const cosY = Math.cos(a.yaw);
      const sinY = Math.sin(a.yaw);

      // Hip / ground basis (sole sits cleanly at a.y)
      const hipY = a.y + 0.78 * sc + bob;
      const torsoCenterY = a.y + 1.07 * sc + bob;
      const shoulderY = a.y + 1.32 * sc + bob;
      const headY = a.y + 1.50 * sc + bob;

      // Torso
      _dummy.position.set(a.x, torsoCenterY, a.z);
      _dummy.rotation.set(a.leanPitch, a.yaw, 0);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      this.torsoInst.setMatrixAt(i, _dummy.matrix);

      // Head + Hair/Cap (tilted subtly with torso lean)
      const headForward = Math.sin(a.leanPitch) * 0.24 * sc;
      _dummy.position.set(a.x + sinY * headForward, headY, a.z + cosY * headForward);
      _dummy.rotation.set(a.leanPitch * 0.4, a.yaw, 0);
      _dummy.scale.set(sc, sc, sc);
      _dummy.updateMatrix();
      this.headInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(a.x + sinY * headForward, headY + 0.015 * sc, a.z + cosY * headForward);
      _dummy.updateMatrix();
      this.hairInst.setMatrixAt(i, _dummy.matrix);

      // Left & Right Legs (hip pivot at hipY)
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

      // Left & Right Arms (counter-phase swing from shoulderY)
      const shoulderHalf = 0.245 * sc;
      const shoulderForward = Math.sin(a.leanPitch) * 0.16 * sc;
      _dummy.position.set(
        a.x + cosY * shoulderHalf + sinY * shoulderForward,
        shoulderY,
        a.z - sinY * shoulderHalf + cosY * shoulderForward
      );
      _dummy.rotation.set(-armSwing + a.leanPitch * 0.5, a.yaw, 0.05, 'YXZ');
      _dummy.updateMatrix();
      this.leftArmInst.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(
        a.x - cosY * shoulderHalf + sinY * shoulderForward,
        shoulderY,
        a.z + sinY * shoulderHalf + cosY * shoulderForward
      );
      _dummy.rotation.set(armSwing + a.leanPitch * 0.5, a.yaw, -0.05, 'YXZ');
      _dummy.updateMatrix();
      this.rightArmInst.setMatrixAt(i, _dummy.matrix);

      // Optional messenger bag / satchel slung on right hip
      if (a.hasBag) {
        _dummy.position.set(
          a.x - cosY * 0.21 * sc - sinY * 0.02,
          a.y + 0.92 * sc + bob,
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
    }

    this.torsoInst.instanceMatrix.needsUpdate = true;
    this.headInst.instanceMatrix.needsUpdate = true;
    this.hairInst.instanceMatrix.needsUpdate = true;
    this.leftArmInst.instanceMatrix.needsUpdate = true;
    this.rightArmInst.instanceMatrix.needsUpdate = true;
    this.leftLegInst.instanceMatrix.needsUpdate = true;
    this.rightLegInst.instanceMatrix.needsUpdate = true;
    this.bagInst.instanceMatrix.needsUpdate = true;
  }

  public dispose() {
    this.disposableGeoms.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
