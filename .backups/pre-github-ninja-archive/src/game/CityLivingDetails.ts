import * as THREE from 'three';
import type { BuildingData, CityBlockMapData, RoadSpec } from './CityGenerator';

export interface RoadworkZone {
  xMin: number;
  xMax: number;
  zMin: number;
  zMax: number;
}

interface AnimatedBusker {
  armPivot: THREE.Group;
  torsoGroup: THREE.Group;
  phase: number;
  isViolin: boolean;
}

interface AnimatedWaitingGroup {
  people: { head: THREE.Mesh; body: THREE.Group; phase: number; baseY: number }[];
}

interface AnimatedPatrolHeli {
  group: THREE.Group;
  mainRotor: THREE.Group;
  tailRotor: THREE.Group;
  searchCone: THREE.Mesh;
  strobeMesh: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radiusX: number;
  radiusZ: number;
  altitude: number;
  speed: number;
  phase: number;
}

interface AnimatedSkyDrone {
  group: THREE.Group;
  rotors: THREE.Mesh[];
  scanCone: THREE.Mesh;
  centerX: number;
  centerZ: number;
  radius: number;
  altitude: number;
  speed: number;
  phase: number;
}

interface AnimatedBballScene {
  ball: THREE.Mesh;
  playerA: { root: THREE.Group; rightArm: THREE.Mesh; leftArm: THREE.Mesh; baseX: number; baseZ: number };
  playerB: { root: THREE.Group; rightArm: THREE.Mesh; leftArm: THREE.Mesh; baseX: number; baseZ: number };
  centerX: number;
  centerZ: number;
  floorY: number;
  phase: number;
}

interface StreetSteam {
  mesh: THREE.Mesh;
  baseY: number;
  phase: number;
}

export class CityLivingDetails {
  public group = new THREE.Group();
  public roadworkZones: RoadworkZone[] = [];

  private lampPoolsInst: THREE.InstancedMesh | null = null;
  private lampPoolsMat: THREE.MeshBasicMaterial | null = null;
  private lampConesInst: THREE.InstancedMesh | null = null;
  private lampConesMat: THREE.MeshBasicMaterial | null = null;
  private beaconMaterials: THREE.MeshBasicMaterial[] = [];
  private nightGlowMaterials: { mat: THREE.MeshBasicMaterial; dayOpacity: number; nightOpacity: number }[] = [];
  private nightEmissiveMats: { mat: THREE.MeshStandardMaterial; dayEmissive: number; nightEmissive: number }[] = [];

  private buskers: AnimatedBusker[] = [];
  private waitingGroups: AnimatedWaitingGroup[] = [];
  private patrollers: AnimatedPatrolHeli[] = [];
  private skyDrones: AnimatedSkyDrone[] = [];
  private bballScene: AnimatedBballScene | null = null;
  private streetSteams: StreetSteam[] = [];

  private disposableGeoms: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];
  private disposableTexs: THREE.Texture[] = [];

  private beaconTimer = 0;

  constructor(
    roadLinesX: RoadSpec[],
    roadLinesZ: RoadSpec[],
    cityBlocks: CityBlockMapData[],
    buildings: BuildingData[],
    obstacles: THREE.Box3[],
    lampPositions: { x: number; z: number }[],
    maxAnisotropy: number
  ) {
    this.buildLamppostLightPools(lampPositions, maxAnisotropy);
    this.buildManholesAndStreetSteam(roadLinesX, roadLinesZ, maxAnisotropy);
    this.buildRoadSigns(roadLinesX, roadLinesZ, cityBlocks, maxAnisotropy);
    this.buildParkedCars(roadLinesX, roadLinesZ, obstacles);
    this.buildRoadworks(roadLinesX, roadLinesZ, obstacles);
    this.buildBusStops(roadLinesX, roadLinesZ, cityBlocks, buildings, obstacles, maxAnisotropy);
    this.buildMetroEntrances(cityBlocks, buildings, obstacles, maxAnisotropy);
    this.buildOutdoorCafesAndKiosks(cityBlocks, buildings, obstacles, maxAnisotropy);
    this.buildStreetMusicians(cityBlocks, buildings);
    this.buildParkBasketballCourt(cityBlocks, obstacles, maxAnisotropy);
    this.buildAerialPatrols();
  }

  private trackGeom<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeoms.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private trackTex<T extends THREE.Texture>(t: T): T {
    this.disposableTexs.push(t);
    return t;
  }

  private isSpotClear(
    x: number,
    z: number,
    halfW: number,
    halfD: number,
    buildings: BuildingData[],
    obstacles: THREE.Box3[]
  ): boolean {
    const minX = x - halfW;
    const maxX = x + halfW;
    const minZ = z - halfD;
    const maxZ = z + halfD;
    for (let i = 0; i < buildings.length; i++) {
      const b = buildings[i];
      if (b.box.min.y > 3.5) continue;
      if (maxX >= b.box.min.x - 0.6 && minX <= b.box.max.x + 0.6 && maxZ >= b.box.min.z - 0.6 && minZ <= b.box.max.z + 0.6) {
        return false;
      }
    }
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i];
      if (o.min.y > 3.0 || o.max.y < 0.35) continue;
      if (maxX >= o.min.x - 0.3 && minX <= o.max.x + 0.3 && maxZ >= o.min.z - 0.3 && minZ <= o.max.z + 0.3) {
        return false;
      }
    }
    return true;
  }

  private isNearCrossRoad(coord: number, crossRoads: RoadSpec[], margin = 10): boolean {
    for (const cr of crossRoads) {
      if (Math.abs(coord - cr.coord) < cr.width * 0.5 + margin) return true;
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // 1. PROCEDURAL WET GLOSSY ASPHALT ROUGHNESS MAP + HEADLIGHT / LAMP GLOW MAPS
  // ---------------------------------------------------------------------------
  public static createWetAsphaltRoughnessMap(maxAnisotropy: number): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Base damp rough asphalt (0.86 roughness -> gray ~219)
    ctx.fillStyle = '#dcdcdc';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle aggregate micro-variation
    for (let i = 0; i < 4200; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const v = 185 + Math.floor(Math.random() * 55);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x, y, 2, 2);
    }

    // Glossy tar-sealed crack veins (hold thin rainwater film)
    ctx.strokeStyle = 'rgba(42, 42, 42, 0.55)';
    ctx.lineWidth = 2;
    for (let k = 0; k < 14; k++) {
      let sx = Math.random() * 512;
      let sy = Math.random() * 512;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      for (let s = 0; s < 5; s++) {
        sx += (Math.random() - 0.5) * 48;
        sy += (Math.random() - 0.5) * 48;
        ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // Organic glossy rain puddles (low roughness -> dark mirror pixels 12..48)
    for (let p = 0; p < 22; p++) {
      const px = Math.random() * 512;
      const py = Math.random() * 512;
      const rx = 20 + Math.random() * 50;
      const ry = 14 + Math.random() * 36;
      const grad = ctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
      grad.addColorStop(0, 'rgba(12, 12, 12, 0.95)');
      grad.addColorStop(0.58, 'rgba(34, 34, 34, 0.78)');
      grad.addColorStop(0.86, 'rgba(72, 72, 72, 0.42)');
      grad.addColorStop(1, 'rgba(215, 215, 215, 0)');
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, ry / rx);
      ctx.translate(-px, -py);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px, py, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Subtle glossy tire-wear tracks & gutter damp sheen
    ctx.fillStyle = 'rgba(64, 64, 64, 0.22)';
    ctx.fillRect(88, 0, 26, 512);
    ctx.fillRect(196, 0, 26, 512);
    ctx.fillRect(306, 0, 26, 512);
    ctx.fillRect(412, 0, 26, 512);
    ctx.fillStyle = 'rgba(38, 38, 38, 0.28)';
    ctx.fillRect(0, 0, 14, 512);
    ctx.fillRect(498, 0, 14, 512);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 22);
    tex.anisotropy = maxAnisotropy;
    return tex;
  }

  public static createRadialLightPoolTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
    grad.addColorStop(0, innerRgba);
    grad.addColorStop(0.38, midRgba);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public static createHeadlightBeamTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createLinearGradient(128, 256, 128, 0);
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.85)');
    grad.addColorStop(0.42, 'rgba(253, 224, 71, 0.36)');
    grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(96, 256);
    ctx.lineTo(160, 256);
    ctx.lineTo(250, 0);
    ctx.lineTo(6, 0);
    ctx.closePath();
    ctx.fill();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildLamppostLightPools(lampPositions: { x: number; z: number }[], maxAnisotropy: number) {
    if (lampPositions.length === 0) return;
    const poolTex = this.trackTex(
      CityLivingDetails.createRadialLightPoolTexture('rgba(254, 240, 138, 0.95)', 'rgba(251, 191, 36, 0.38)')
    );
    poolTex.anisotropy = maxAnisotropy;
    const poolGeom = this.trackGeom(new THREE.PlaneGeometry(11.5, 11.5));
    poolGeom.rotateX(-Math.PI / 2);

    this.lampPoolsMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: poolTex,
        transparent: true,
        opacity: 0.34,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    this.lampPoolsInst = new THREE.InstancedMesh(poolGeom, this.lampPoolsMat, lampPositions.length);
    const coneGeom = this.trackGeom(new THREE.ConeGeometry(3.35, 6.2, 12, 1, true));
    this.lampConesMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.055,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.lampConesInst = new THREE.InstancedMesh(coneGeom, this.lampConesMat, lampPositions.length);

    const dummy = new THREE.Object3D();
    lampPositions.forEach((p, idx) => {
      dummy.position.set(p.x, 0.035, p.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      this.lampPoolsInst!.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, 3.65, p.z);
      dummy.updateMatrix();
      this.lampConesInst!.setMatrixAt(idx, dummy.matrix);
    });
    this.lampPoolsInst.instanceMatrix.needsUpdate = true;
    this.lampPoolsInst.computeBoundingSphere();
    this.group.add(this.lampPoolsInst);

    this.lampConesInst.instanceMatrix.needsUpdate = true;
    this.lampConesInst.computeBoundingSphere();
    this.group.add(this.lampConesInst);
  }

  // ---------------------------------------------------------------------------
  // 2. MANHOLE COVERS & STREET-LEVEL SEWER STEAM VENTS
  // ---------------------------------------------------------------------------
  private buildManholesAndStreetSteam(roadLinesX: RoadSpec[], roadLinesZ: RoadSpec[], maxAnisotropy: number) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#27272a';
    ctx.beginPath();
    ctx.arc(64, 64, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#52525b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 64, 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#18181b';
    ctx.lineWidth = 3;
    for (let r = 18; r <= 44; r += 13) {
      ctx.beginPath();
      ctx.arc(64, 64, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(64 + Math.cos(ang) * 14, 64 + Math.sin(ang) * 14);
      ctx.lineTo(64 + Math.cos(ang) * 48, 64 + Math.sin(ang) * 48);
      ctx.stroke();
    }

    const manholeTex = this.trackTex(new THREE.CanvasTexture(canvas));
    manholeTex.colorSpace = THREE.SRGBColorSpace;
    manholeTex.anisotropy = maxAnisotropy;

    const positions: { x: number; z: number; steam: boolean }[] = [];
    for (const rx of roadLinesX) {
      for (let z = -175; z <= 175; z += 44) {
        if (this.isNearCrossRoad(z, roadLinesZ, 8)) continue;
        const laneOff = rx.hasMedian ? 6.8 : 3.2;
        const side = (Math.abs(Math.round(z)) % 2 === 0 ? 1 : -1) * laneOff;
        positions.push({ x: rx.coord + side, z, steam: positions.length % 5 === 0 });
      }
    }
    for (const rz of roadLinesZ) {
      for (let x = -175; x <= 175; x += 48) {
        if (this.isNearCrossRoad(x, roadLinesX, 8)) continue;
        const laneOff = rz.hasMedian ? 6.8 : 3.2;
        const side = (Math.abs(Math.round(x)) % 2 === 0 ? 1 : -1) * laneOff;
        positions.push({ x, z: rz.coord + side, steam: positions.length % 5 === 0 });
      }
    }

    if (positions.length === 0) return;

    const discGeom = this.trackGeom(new THREE.CylinderGeometry(0.62, 0.62, 0.03, 14));
    const discMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: manholeTex,
        roughness: 0.45,
        metalness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    const manholeInst = new THREE.InstancedMesh(discGeom, discMat, positions.length);
    const dummy = new THREE.Object3D();
    const steamMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe2e8f0,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      })
    );
    const steamGeom = this.trackGeom(new THREE.SphereGeometry(0.65, 7, 7));

    positions.forEach((p, idx) => {
      dummy.position.set(p.x, 0.018, p.z);
      dummy.rotation.set(0, idx * 0.4, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      manholeInst.setMatrixAt(idx, dummy.matrix);

      if (p.steam && this.streetSteams.length < 10) {
        const sm = new THREE.Mesh(steamGeom, steamMat.clone());
        this.disposableMats.push(sm.material);
        sm.position.set(p.x, 0.4, p.z);
        this.group.add(sm);
        this.streetSteams.push({ mesh: sm, baseY: 0.35, phase: Math.random() * Math.PI * 2 });
      }
    });

    manholeInst.instanceMatrix.needsUpdate = true;
    manholeInst.computeBoundingSphere();
    this.group.add(manholeInst);

    // Roadside gutter storm drain grates along avenues & boulevards
    const drainCanvas = document.createElement('canvas');
    drainCanvas.width = 64;
    drainCanvas.height = 128;
    const dctx = drainCanvas.getContext('2d')!;
    dctx.fillStyle = '#27272a';
    dctx.fillRect(0, 0, 64, 128);
    dctx.fillStyle = '#09090b';
    for (let y = 10; y < 118; y += 14) {
      dctx.fillRect(8, y, 48, 7);
    }
    const drainTex = this.trackTex(new THREE.CanvasTexture(drainCanvas));
    drainTex.colorSpace = THREE.SRGBColorSpace;
    drainTex.anisotropy = maxAnisotropy;

    const drainMatrices: THREE.Matrix4[] = [];
    for (const rx of roadLinesX) {
      if (rx.tier === 'street') continue;
      const curbX = rx.width * 0.5 - 0.55;
      for (let z = -168; z <= 168; z += 44) {
        if (this.isNearCrossRoad(z, roadLinesZ, 9)) continue;
        const side = Math.abs(Math.round(z)) % 2 === 0 ? 1 : -1;
        dummy.position.set(rx.coord + side * curbX, 0.015, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        drainMatrices.push(dummy.matrix.clone());
      }
    }
    for (const rz of roadLinesZ) {
      if (rz.tier === 'street') continue;
      const curbZ = rz.width * 0.5 - 0.55;
      for (let x = -168; x <= 168; x += 44) {
        if (this.isNearCrossRoad(x, roadLinesX, 9)) continue;
        const side = Math.abs(Math.round(x)) % 2 === 0 ? 1 : -1;
        dummy.position.set(x, 0.015, rz.coord + side * curbZ);
        dummy.rotation.set(0, Math.PI / 2, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        drainMatrices.push(dummy.matrix.clone());
      }
    }

    if (drainMatrices.length > 0) {
      const drainGeom = this.trackGeom(new THREE.BoxGeometry(0.54, 0.024, 1.08));
      const drainMat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: drainTex,
          roughness: 0.42,
          metalness: 0.85,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        })
      );
      const drainInst = new THREE.InstancedMesh(drainGeom, drainMat, drainMatrices.length);
      drainMatrices.forEach((m, i) => drainInst.setMatrixAt(i, m));
      drainInst.instanceMatrix.needsUpdate = true;
      drainInst.computeBoundingSphere();
      this.group.add(drainInst);
    }
  }

  // ---------------------------------------------------------------------------
  // 3. ROAD SIGNS AT CORNERS & APPROACHES (INSTANCED)
  // ---------------------------------------------------------------------------
  private buildRoadSigns(
    roadLinesX: RoadSpec[],
    roadLinesZ: RoadSpec[],
    cityBlocks: CityBlockMapData[],
    maxAnisotropy: number
  ) {
    const makeSignTex = (kind: 'stop' | 'crosswalk' | 'speed') => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      if (kind === 'stop') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 8;
        ctx.strokeRect(8, 8, 112, 112);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 34px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('STOP', 64, 66);
      } else if (kind === 'crosswalk') {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = '#111827';
        ctx.lineWidth = 8;
        ctx.strokeRect(8, 8, 112, 112);
        ctx.fillStyle = '#111827';
        ctx.beginPath();
        ctx.arc(64, 34, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(57, 46, 14, 30);
        ctx.lineWidth = 9;
        ctx.beginPath();
        ctx.moveTo(60, 74);
        ctx.lineTo(44, 104);
        ctx.moveTo(68, 74);
        ctx.lineTo(84, 104);
        ctx.stroke();
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, 128, 128);
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.arc(64, 64, 52, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 46px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('50', 64, 66);
      }
      const tex = this.trackTex(new THREE.CanvasTexture(c));
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAnisotropy;
      return tex;
    };

    const signPlacements: { x: number; z: number; rotY: number; kind: 'stop' | 'crosswalk' | 'speed' }[] = [];
    for (const blk of cityBlocks) {
      if (blk.w < 24 || blk.d < 24) continue;
      signPlacements.push(
        { x: blk.minX + 0.6, z: blk.minZ + 6.5, rotY: Math.PI, kind: 'stop' },
        { x: blk.maxX - 0.6, z: blk.maxZ - 6.5, rotY: 0, kind: 'crosswalk' },
        { x: blk.minX + 7.2, z: blk.maxZ - 0.6, rotY: Math.PI / 2, kind: 'speed' }
      );
    }

    // Keep unused references clean
    void roadLinesX;
    void roadLinesZ;

    if (signPlacements.length === 0) return;

    const postGeom = this.trackGeom(new THREE.CylinderGeometry(0.055, 0.065, 3.1, 6));
    const postMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.8, roughness: 0.3 }));
    const postInst = new THREE.InstancedMesh(postGeom, postMat, signPlacements.length);

    const stopList = signPlacements.filter((s) => s.kind === 'stop');
    const cwList = signPlacements.filter((s) => s.kind === 'crosswalk');
    const spList = signPlacements.filter((s) => s.kind === 'speed');

    const dummy = new THREE.Object3D();
    signPlacements.forEach((s, idx) => {
      dummy.position.set(s.x, 1.55, s.z);
      dummy.rotation.set(0, s.rotY, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      postInst.setMatrixAt(idx, dummy.matrix);
    });
    postInst.instanceMatrix.needsUpdate = true;
    postInst.computeBoundingSphere();
    this.group.add(postInst);

    const plateGeom = this.trackGeom(new THREE.BoxGeometry(0.68, 0.68, 0.05));
    const addPlates = (list: typeof signPlacements, kind: 'stop' | 'crosswalk' | 'speed', tiltZ = 0) => {
      if (list.length === 0) return;
      const mat = this.trackMat(
        new THREE.MeshStandardMaterial({
          map: makeSignTex(kind),
          roughness: 0.35,
          metalness: 0.15,
        })
      );
      const inst = new THREE.InstancedMesh(plateGeom, mat, list.length);
      list.forEach((s, i) => {
        dummy.position.set(s.x, 2.85, s.z);
        dummy.rotation.set(0, s.rotY, tiltZ);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      this.group.add(inst);
    };

    addPlates(stopList, 'stop', 0);
    addPlates(cwList, 'crosswalk', Math.PI / 4);
    addPlates(spList, 'speed', 0);
  }

  // ---------------------------------------------------------------------------
  // 4. PARKED CARS ALONG CURBSIDES
  // ---------------------------------------------------------------------------
  private buildParkedCars(roadLinesX: RoadSpec[], roadLinesZ: RoadSpec[], obstacles: THREE.Box3[]) {
    const paintPalette = [0x1e293b, 0x334155, 0x991b1b, 0x1d4ed8, 0x78350f, 0x475569, 0x0f766e, 0xd97706];
    const glassMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x090d16, roughness: 0.12, metalness: 0.85 }));
    const tireMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 }));
    const rimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.8 }));
    const tailMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x991b1b }));
    const shadowMat = this.trackMat(
      new THREE.MeshBasicMaterial({ color: 0x03050a, transparent: true, opacity: 0.65, depthWrite: false })
    );

    const paintMats = paintPalette.map((hex) =>
      this.trackMat(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.26, metalness: 0.45 }))
    );

    const chassisGeom = this.trackGeom(new THREE.BoxGeometry(1.9, 0.72, 4.4));
    const cabinGeom = this.trackGeom(new THREE.BoxGeometry(1.66, 0.56, 2.2));
    const wheelGeom = this.trackGeom(new THREE.CylinderGeometry(0.32, 0.32, 0.24, 10));
    wheelGeom.rotateZ(Math.PI / 2);
    const rimGeom = this.trackGeom(new THREE.CylinderGeometry(0.18, 0.18, 0.26, 8));
    rimGeom.rotateZ(Math.PI / 2);
    const shadowGeom = this.trackGeom(new THREE.PlaneGeometry(2.3, 4.8));
    shadowGeom.rotateX(-Math.PI / 2);

    let count = 0;
    const spawnParked = (x: number, z: number, rotY: number, colorIdx: number) => {
      const car = new THREE.Group();
      car.position.set(x, 0, z);
      car.rotation.y = rotY;

      const mat = paintMats[colorIdx % paintMats.length];
      const chassis = new THREE.Mesh(chassisGeom, mat);
      chassis.position.y = 0.58;
      chassis.castShadow = true;
      car.add(chassis);

      const cabin = new THREE.Mesh(cabinGeom, glassMat);
      cabin.position.set(0, 1.15, -0.15);
      car.add(cabin);

      const roofCap = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(1.56, 0.08, 1.95)), mat);
      roofCap.position.set(0, 1.44, -0.15);
      car.add(roofCap);

      const tl = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(1.6, 0.12, 0.05)), tailMat);
      tl.position.set(0, 0.65, -2.21);
      car.add(tl);

      for (const [wx, wz] of [[-0.92, 1.35], [0.92, 1.35], [-0.92, -1.35], [0.92, -1.35]]) {
        const w = new THREE.Mesh(wheelGeom, tireMat);
        w.position.set(wx, 0.32, wz);
        car.add(w);
        const r = new THREE.Mesh(rimGeom, rimMat);
        r.position.set(wx, 0.32, wz);
        car.add(r);
      }

      const sh = new THREE.Mesh(shadowGeom, shadowMat);
      sh.position.y = 0.02;
      car.add(sh);

      this.group.add(car);

      const isZAligned = Math.abs(Math.sin(rotY)) < 0.5;
      const hw = isZAligned ? 1.0 : 2.25;
      const hd = isZAligned ? 2.25 : 1.0;
      obstacles.push(new THREE.Box3(new THREE.Vector3(x - hw, 0, z - hd), new THREE.Vector3(x + hw, 1.48, z + hd)));
      count++;
    };

    // Place parked cars along wide boulevards & avenues away from intersections
    for (const rx of roadLinesX) {
      if (rx.tier === 'street') continue;
      const curbOffset = rx.tier === 'boulevard' ? 16.45 : 9.95;
      for (let z = -170; z <= 170; z += 29) {
        if (this.isNearCrossRoad(z, roadLinesZ, 12)) continue;
        if ((Math.abs(Math.round(z)) + Math.abs(rx.coord)) % 3 === 0) continue;
        const side = ((Math.round(z) + rx.coord) & 1) === 0 ? 1 : -1;
        spawnParked(rx.coord + side * curbOffset, z, side === 1 ? 0 : Math.PI, count);
      }
    }

    for (const rz of roadLinesZ) {
      if (rz.tier === 'street') continue;
      const curbOffset = rz.tier === 'boulevard' ? 16.45 : 9.95;
      for (let x = -168; x <= 168; x += 33) {
        if (this.isNearCrossRoad(x, roadLinesX, 12)) continue;
        if ((Math.abs(Math.round(x)) + Math.abs(rz.coord)) % 3 !== 0) continue;
        const side = ((Math.round(x) + rz.coord) & 1) === 0 ? 1 : -1;
        spawnParked(x, rz.coord + side * curbOffset, side === 1 ? -Math.PI / 2 : Math.PI / 2, count);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 5. ROADWORK CONSTRUCTION ZONES (CONES, BARRIERS, ASPHALT PATCH, FLASHERS)
  // ---------------------------------------------------------------------------
  private buildRoadworks(roadLinesX: RoadSpec[], roadLinesZ: RoadSpec[], obstacles: THREE.Box3[]) {
    const coneOrangeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }));
    const coneWhiteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 }));
    const barrierRedMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 }));
    const barrierWhiteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 }));
    const patchMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x090b10,
        roughness: 0.92,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );

    const sites: { x: number; z: number; alongZ: boolean }[] = [
      { x: roadLinesX[1].coord + 16.2, z: -28, alongZ: true },
      { x: roadLinesX[3].coord - 16.2, z: 52, alongZ: true },
      { x: 52, z: roadLinesZ[2].coord + 16.2, alongZ: false },
    ];

    const coneGeom = this.trackGeom(new THREE.ConeGeometry(0.24, 0.72, 8));
    const coneBandGeom = this.trackGeom(new THREE.CylinderGeometry(0.13, 0.18, 0.18, 8));
    const coneBaseGeom = this.trackGeom(new THREE.BoxGeometry(0.52, 0.06, 0.52));

    for (const s of sites) {
      const rwGroup = new THREE.Group();
      rwGroup.position.set(s.x, 0, s.z);
      if (!s.alongZ) rwGroup.rotation.y = Math.PI / 2;

      // Fresh dark asphalt repair patch
      const patch = new THREE.Mesh(this.trackGeom(new THREE.PlaneGeometry(2.6, 11.5)), patchMat);
      patch.rotation.x = -Math.PI / 2;
      patch.position.y = 0.024;
      rwGroup.add(patch);

      // Front & rear Jersey safety barriers
      for (const bz of [-5.2, 5.2]) {
        const bar = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(2.3, 0.9, 0.55)), bz < 0 ? barrierRedMat : barrierWhiteMat);
        bar.position.set(0, 0.45, bz);
        bar.castShadow = true;
        rwGroup.add(bar);

        const stripe = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(1.1, 0.92, 0.57)), bz < 0 ? barrierWhiteMat : barrierRedMat);
        stripe.position.set(0, 0.45, bz);
        rwGroup.add(stripe);

        const beaconMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
        this.beaconMaterials.push(beaconMat);
        const beacon = new THREE.Mesh(this.trackGeom(new THREE.SphereGeometry(0.14, 8, 8)), beaconMat);
        beacon.position.set(0.85, 1.02, bz);
        rwGroup.add(beacon);
      }

      // Line of 8 traffic cones tapering around the repair patch
      for (let i = 0; i < 8; i++) {
        const cz = -4.2 + i * 1.2;
        const cx = i === 0 || i === 7 ? -0.9 : -1.25;
        const base = new THREE.Mesh(coneBaseGeom, coneOrangeMat);
        base.position.set(cx, 0.03, cz);
        rwGroup.add(base);
        const cone = new THREE.Mesh(coneGeom, coneOrangeMat);
        cone.position.set(cx, 0.39, cz);
        rwGroup.add(cone);
        const band = new THREE.Mesh(coneBandGeom, coneWhiteMat);
        band.position.set(cx, 0.44, cz);
        rwGroup.add(band);
      }

      this.group.add(rwGroup);

      const hw = s.alongZ ? 1.5 : 6.0;
      const hd = s.alongZ ? 6.0 : 1.5;
      obstacles.push(new THREE.Box3(new THREE.Vector3(s.x - hw, 0, s.z - hd), new THREE.Vector3(s.x + hw, 1.0, s.z + hd)));
      this.roadworkZones.push({ xMin: s.x - hw - 0.8, xMax: s.x + hw + 0.8, zMin: s.z - hd - 0.8, zMax: s.z + hd + 0.8 });
    }
  }

  // ---------------------------------------------------------------------------
  // 6. BUS STOPS WITH WAITING PASSENGERS & ROUTE BEACONS
  // ---------------------------------------------------------------------------
  private buildBusStops(
    roadLinesX: RoadSpec[],
    roadLinesZ: RoadSpec[],
    cityBlocks: CityBlockMapData[],
    buildings: BuildingData[],
    obstacles: THREE.Box3[],
    maxAnisotropy: number
  ) {
    const steelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.28 }));
    const glassMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x7dd3fc,
        roughness: 0.1,
        metalness: 0.25,
        transparent: true,
        opacity: 0.34,
      })
    );
    const benchMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 }));

    const boardCanvas = document.createElement('canvas');
    boardCanvas.width = 256;
    boardCanvas.height = 128;
    const bctx = boardCanvas.getContext('2d')!;
    bctx.fillStyle = '#090d16';
    bctx.fillRect(0, 0, 256, 128);
    bctx.strokeStyle = '#06b6d4';
    bctx.lineWidth = 5;
    bctx.strokeRect(6, 6, 244, 116);
    bctx.fillStyle = '#22d3ee';
    bctx.font = 'bold 28px monospace';
    bctx.fillText('BUS · M14', 22, 48);
    bctx.fillStyle = '#facc15';
    bctx.font = 'bold 22px monospace';
    bctx.fillText('NEXT: 2 MIN', 22, 92);
    const boardTex = this.trackTex(new THREE.CanvasTexture(boardCanvas));
    boardTex.colorSpace = THREE.SRGBColorSpace;
    boardTex.anisotropy = maxAnisotropy;
    const boardMat = this.trackMat(
      new THREE.MeshBasicMaterial({ map: boardTex, transparent: true, opacity: 0.92 })
    );
    this.nightGlowMaterials.push({ mat: boardMat, dayOpacity: 0.65, nightOpacity: 1.0 });

    const beaconMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 }));
    this.nightGlowMaterials.push({ mat: beaconMat, dayOpacity: 0.45, nightOpacity: 1.0 });

    void roadLinesX;
    void roadLinesZ;

    let placed = 0;
    for (const blk of cityBlocks) {
      if (blk.kind === 'park' || blk.w < 30 || blk.d < 30) continue;
      if (placed >= 8) break;

      const sideRight = placed % 2 === 0;
      const sx = sideRight ? blk.maxX - 0.55 : blk.minX + 0.55;
      const sz = blk.cz - 8.5;
      const rotY = sideRight ? -Math.PI / 2 : Math.PI / 2;

      if (!this.isSpotClear(sx, sz, 1.4, 3.2, buildings, obstacles)) continue;

      const stop = new THREE.Group();
      stop.position.set(sx, 0.22, sz);
      stop.rotation.y = rotY;

      // Steel shelter frame & canopy
      const backGlass = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(3.8, 2.35, 0.08)), glassMat);
      backGlass.position.set(0, 1.22, -0.58);
      stop.add(backGlass);

      for (const px of [-1.85, 0, 1.85]) {
        const post = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.1, 2.55, 0.1)), steelMat);
        post.position.set(px, 1.27, -0.58);
        stop.add(post);
      }

      const roof = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(4.2, 0.14, 1.65)), steelMat);
      roof.position.set(0, 2.58, 0.05);
      roof.castShadow = true;
      stop.add(roof);

      const adBox = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.28, 2.3, 1.25)), steelMat);
      adBox.position.set(-1.95, 1.2, 0.05);
      stop.add(adBox);

      const board = new THREE.Mesh(this.trackGeom(new THREE.PlaneGeometry(1.12, 0.56)), boardMat);
      board.position.set(0, 2.15, -0.52);
      stop.add(board);

      const beacon = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.45, 0.3, 0.45)), beaconMat);
      beacon.position.set(1.9, 2.8, 0.55);
      stop.add(beacon);

      const bench = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(2.4, 0.1, 0.48)), benchMat);
      bench.position.set(0.25, 0.46, -0.24);
      stop.add(bench);

      // 2 waiting passengers checking time / shifting weight
      const wg: AnimatedWaitingGroup = { people: [] };
      const coatColors = [0x1e3a8a, 0x7c2d12, 0x334155, 0x854d0e];
      for (let p = 0; p < 2; p++) {
        const px = -0.7 + p * 1.45;
        const pz = p === 0 ? 0.35 : -0.18;
        const person = this.createCompactCitizen(coatColors[(placed + p) % coatColors.length], 0xf1c27d, p === 1);
        person.body.position.set(px, 0, pz);
        stop.add(person.body);
        wg.people.push({ head: person.head, body: person.body, phase: placed + p * 1.9, baseY: 0 });
      }
      this.waitingGroups.push(wg);

      this.group.add(stop);
      obstacles.push(
        new THREE.Box3(new THREE.Vector3(sx - 1.1, 0.22, sz - 2.2), new THREE.Vector3(sx + 1.1, 2.85, sz + 2.2))
      );
      placed++;
    }
  }

  private createCompactCitizen(coatHex: number, skinHex: number, seated = false) {
    const body = new THREE.Group();
    const coatMat = this.trackMat(new THREE.MeshStandardMaterial({ color: coatHex, roughness: 0.82 }));
    const pantsMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88 }));
    const skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.68 }));
    const hairMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x171717, roughness: 0.85 }));

    const torso = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.36, 0.54, 0.2)), coatMat);
    torso.position.y = seated ? 0.72 : 1.05;
    body.add(torso);

    const legs = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(0.32, seated ? 0.44 : 0.76, seated ? 0.4 : 0.18)),
      pantsMat
    );
    legs.position.set(0, seated ? 0.3 : 0.38, seated ? 0.12 : 0);
    body.add(legs);

    const head = new THREE.Mesh(this.trackGeom(new THREE.SphereGeometry(0.13, 8, 8)), skinMat);
    head.position.y = seated ? 1.14 : 1.48;
    body.add(head);

    const hair = new THREE.Mesh(
      this.trackGeom(new THREE.SphereGeometry(0.14, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58)),
      hairMat
    );
    hair.position.y = 0.015;
    head.add(hair);

    return { body, head };
  }

  // ---------------------------------------------------------------------------
  // 7. METRO ENTRANCE PAVILIONS WITH GLOWING 'M' SIGNAGE
  // ---------------------------------------------------------------------------
  private buildMetroEntrances(
    cityBlocks: CityBlockMapData[],
    buildings: BuildingData[],
    obstacles: THREE.Box3[],
    maxAnisotropy: number
  ) {
    const graniteMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 }));
    const stairMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }));
    const railMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.2 }));
    const darkAbyssMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x02040a }));

    const mCanvas = document.createElement('canvas');
    mCanvas.width = 128;
    mCanvas.height = 128;
    const ctx = mCanvas.getContext('2d')!;
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 128, 128);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 112, 112);
    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 74px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M', 64, 68);
    const mTex = this.trackTex(new THREE.CanvasTexture(mCanvas));
    mTex.colorSpace = THREE.SRGBColorSpace;
    mTex.anisotropy = maxAnisotropy;
    const mSignMat = this.trackMat(new THREE.MeshBasicMaterial({ map: mTex, transparent: true, opacity: 0.95 }));
    this.nightGlowMaterials.push({ mat: mSignMat, dayOpacity: 0.72, nightOpacity: 1.0 });

    const candidates = cityBlocks.filter((b) => b.kind === 'plaza' || (b.kind === 'urban' && b.w >= 34 && b.d >= 34));
    let count = 0;

    for (const blk of candidates) {
      if (count >= 4) break;
      const mx = blk.kind === 'plaza' ? blk.minX + 4.5 : blk.maxX - 2.6;
      const mz = blk.kind === 'plaza' ? blk.cz + 14.0 : blk.minZ + 6.5;

      if (!this.isSpotClear(mx, mz, 2.4, 3.6, buildings, obstacles)) continue;

      const metro = new THREE.Group();
      metro.position.set(mx, 0.22, mz);

      // Granite side parapet walls & descending steps
      const leftWall = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.32, 1.05, 5.6)), graniteMat);
      leftWall.position.set(-1.55, 0.52, 0);
      leftWall.castShadow = true;
      metro.add(leftWall);

      const rightWall = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.32, 1.05, 5.6)), graniteMat);
      rightWall.position.set(1.55, 0.52, 0);
      rightWall.castShadow = true;
      metro.add(rightWall);

      const backWall = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(3.4, 1.05, 0.35)), graniteMat);
      backWall.position.set(0, 0.52, -2.75);
      metro.add(backWall);

      const stairwellVoid = new THREE.Mesh(this.trackGeom(new THREE.PlaneGeometry(2.8, 5.2)), darkAbyssMat);
      stairwellVoid.rotation.x = -Math.PI / 2;
      stairwellVoid.position.set(0, 0.03, 0);
      metro.add(stairwellVoid);

      for (let s = 0; s < 4; s++) {
        const step = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(2.7, 0.14, 0.65)), stairMat);
        step.position.set(0, 0.08 - s * 0.06, 2.0 - s * 0.75);
        metro.add(step);
      }

      // Canopy arch + glowing 'M' pylon
      for (const sx of [-1.55, 1.55]) {
        const col = new THREE.Mesh(this.trackGeom(new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8)), railMat);
        col.position.set(sx, 2.1, -1.6);
        metro.add(col);
      }
      const canopy = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(3.5, 0.16, 3.2)), graniteMat);
      canopy.position.set(0, 3.35, -1.3);
      canopy.castShadow = true;
      metro.add(canopy);

      const pylon = new THREE.Mesh(this.trackGeom(new THREE.CylinderGeometry(0.07, 0.09, 4.2, 8)), railMat);
      pylon.position.set(1.55, 2.1, 2.55);
      metro.add(pylon);

      const signBox = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(1.15, 1.15, 0.22)), mSignMat);
      signBox.position.set(1.55, 4.2, 2.55);
      metro.add(signBox);

      this.group.add(metro);
      obstacles.push(
        new THREE.Box3(new THREE.Vector3(mx - 1.85, 0.22, mz - 2.95), new THREE.Vector3(mx + 1.85, 3.55, mz + 2.95))
      );
      count++;
    }
  }

  // ---------------------------------------------------------------------------
  // 8. SIDEWALK CAFES, HOTDOG STANDS & DRINK VENDING BANKS
  // ---------------------------------------------------------------------------
  private buildOutdoorCafesAndKiosks(
    cityBlocks: CityBlockMapData[],
    buildings: BuildingData[],
    obstacles: THREE.Box3[],
    maxAnisotropy: number
  ) {
    const woodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.78 }));
    const ironMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.4 }));
    const umbrellaRed = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.72 }));
    const umbrellaCream = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 }));
    const steelMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.82, roughness: 0.24 }));
    const bulbMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.9 }));
    this.nightGlowMaterials.push({ mat: bulbMat, dayOpacity: 0.35, nightOpacity: 1.0 });

    // Outdoor Cafes on Market & Plaza blocks
    let cafes = 0;
    for (const blk of cityBlocks) {
      if (blk.kind !== 'market' && blk.kind !== 'plaza') continue;
      if (cafes >= 4) break;
      const cx = blk.kind === 'plaza' ? blk.maxX - 5.2 : blk.cx;
      const cz = blk.kind === 'plaza' ? blk.cz - 13.5 : blk.maxZ - 1.45;
      if (!this.isSpotClear(cx, cz, 3.6, 2.2, buildings, obstacles)) continue;

      const cafe = new THREE.Group();
      cafe.position.set(cx, 0.22, cz);

      for (let t = -1; t <= 1; t += 2) {
        const tx = t * 1.4;
        const tableTop = new THREE.Mesh(this.trackGeom(new THREE.CylinderGeometry(0.62, 0.62, 0.07, 12)), woodMat);
        tableTop.position.set(tx, 0.74, 0);
        cafe.add(tableTop);
        const leg = new THREE.Mesh(this.trackGeom(new THREE.CylinderGeometry(0.05, 0.18, 0.72, 8)), ironMat);
        leg.position.set(tx, 0.36, 0);
        cafe.add(leg);
        const pole = new THREE.Mesh(this.trackGeom(new THREE.CylinderGeometry(0.035, 0.035, 2.35, 6)), ironMat);
        pole.position.set(tx, 1.2, 0);
        cafe.add(pole);
        const umbrella = new THREE.Mesh(
          this.trackGeom(new THREE.ConeGeometry(1.15, 0.42, 8)),
          t < 0 ? umbrellaRed : umbrellaCream
        );
        umbrella.position.set(tx, 2.35, 0);
        umbrella.castShadow = true;
        cafe.add(umbrella);
        const lantern = new THREE.Mesh(this.trackGeom(new THREE.SphereGeometry(0.08, 6, 6)), bulbMat);
        lantern.position.set(tx, 0.84, 0);
        cafe.add(lantern);

        const patron = this.createCompactCitizen(t < 0 ? 0x1d4ed8 : 0x7f1d1d, 0xe0ac69, true);
        patron.body.position.set(tx + (t < 0 ? -0.58 : 0.58), 0, 0.1);
        patron.body.rotation.y = t < 0 ? Math.PI / 2 : -Math.PI / 2;
        cafe.add(patron.body);
      }

      this.group.add(cafe);
      obstacles.push(new THREE.Box3(new THREE.Vector3(cx - 2.8, 0.22, cz - 1.3), new THREE.Vector3(cx + 2.8, 2.5, cz + 1.3)));
      cafes++;
    }

    // Hotdog Carts
    let carts = 0;
    for (const blk of cityBlocks) {
      if (blk.kind === 'park' || blk.w < 28 || blk.d < 28) continue;
      if (carts >= 4) break;
      const hx = blk.minX + 1.6;
      const hz = blk.cz + 7.5;
      if (!this.isSpotClear(hx, hz, 1.3, 1.5, buildings, obstacles)) continue;

      const cart = new THREE.Group();
      cart.position.set(hx, 0.22, hz);
      const body = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(1.1, 0.95, 1.85)), steelMat);
      body.position.y = 0.62;
      body.castShadow = true;
      cart.add(body);
      const trim = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(1.14, 0.24, 1.88)), umbrellaRed);
      trim.position.y = 0.85;
      cart.add(trim);
      const pole = new THREE.Mesh(this.trackGeom(new THREE.CylinderGeometry(0.035, 0.035, 2.2, 6)), ironMat);
      pole.position.set(0, 1.5, 0);
      cart.add(pole);
      const umb = new THREE.Mesh(this.trackGeom(new THREE.ConeGeometry(1.25, 0.45, 8)), umbrellaRed);
      umb.position.set(0, 2.55, 0);
      cart.add(umb);
      const vendor = this.createCompactCitizen(0xf8fafc, 0xc68642, false);
      vendor.body.position.set(-0.85, 0, 0);
      vendor.body.rotation.y = Math.PI / 2;
      cart.add(vendor.body);

      this.group.add(cart);
      obstacles.push(new THREE.Box3(new THREE.Vector3(hx - 0.9, 0.22, hz - 1.1), new THREE.Vector3(hx + 0.9, 2.7, hz + 1.1)));
      carts++;
    }

    // Drink Vending Machine Banks
    const makeVendTex = (bg: string, accent: string) => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 256;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 128, 256);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(14, 22, 100, 130);
      for (let r = 0; r < 4; r++) {
        for (let col = 0; col < 4; col++) {
          ctx.fillStyle = (r + col) % 2 === 0 ? accent : '#fef08a';
          ctx.fillRect(22 + col * 22, 32 + r * 28, 14, 20);
        }
      }
      ctx.fillStyle = '#020617';
      ctx.fillRect(18, 178, 92, 34);
      const t = this.trackTex(new THREE.CanvasTexture(c));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = maxAnisotropy;
      return t;
    };

    const vendCyanMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: makeVendTex('#0284c7', '#22d3ee'),
        emissive: 0x0891b2,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      })
    );
    const vendRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        map: makeVendTex('#b91c1c', '#fb7185'),
        emissive: 0xbe123c,
        emissiveIntensity: 0.65,
        roughness: 0.25,
      })
    );
    this.nightEmissiveMats.push(
      { mat: vendCyanMat, dayEmissive: 0.25, nightEmissive: 0.95 },
      { mat: vendRedMat, dayEmissive: 0.25, nightEmissive: 0.95 }
    );

    const vendGeom = this.trackGeom(new THREE.BoxGeometry(0.95, 1.92, 0.72));
    let vends = 0;
    for (const blk of cityBlocks) {
      if (blk.kind === 'park' || blk.w < 30) continue;
      if (vends >= 6) break;
      const vx = blk.cx + 5.5;
      const vz = blk.minZ + 1.25;
      if (!this.isSpotClear(vx, vz, 1.4, 0.9, buildings, obstacles)) continue;

      const bank = new THREE.Group();
      bank.position.set(vx, 0.22, vz);
      const m1 = new THREE.Mesh(vendGeom, vendCyanMat);
      m1.position.set(-0.52, 0.96, 0);
      bank.add(m1);
      const m2 = new THREE.Mesh(vendGeom, vendRedMat);
      m2.position.set(0.52, 0.96, 0);
      bank.add(m2);

      this.group.add(bank);
      obstacles.push(new THREE.Box3(new THREE.Vector3(vx - 1.1, 0.22, vz - 0.5), new THREE.Vector3(vx + 1.1, 2.2, vz + 0.5)));
      vends++;
    }
  }

  // ---------------------------------------------------------------------------
  // 9. STREET MUSICIANS (VIOLIN & ACOUSTIC GUITAR BUSKERS)
  // ---------------------------------------------------------------------------
  private buildStreetMusicians(cityBlocks: CityBlockMapData[], buildings: BuildingData[]) {
    const woodMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.6 }));
    const caseMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 }));
    const velvetMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.9 }));

    let count = 0;
    for (const blk of cityBlocks) {
      if (count >= 4) break;
      if (blk.kind !== 'plaza' && blk.kind !== 'market' && blk.kind !== 'park') continue;
      const bx = blk.kind === 'park' ? blk.cx - blk.w * 0.34 : blk.cx - 5.0;
      const bz = blk.kind === 'park' ? blk.cz + blk.d * 0.34 : blk.maxZ - 1.5;
      const floorY = blk.kind === 'park' ? 0.44 : 0.22;

      if (blk.kind !== 'park' && !this.isSpotClear(bx, bz, 1.0, 1.0, buildings, [])) continue;

      const buskerRoot = new THREE.Group();
      buskerRoot.position.set(bx, floorY, bz);
      buskerRoot.rotation.y = Math.PI * 0.15;

      const torsoGroup = new THREE.Group();
      const actor = this.createCompactCitizen(count % 2 === 0 ? 0x7c2d12 : 0x312e81, 0xf1c27d, false);
      torsoGroup.add(actor.body);
      buskerRoot.add(torsoGroup);

      const isViolin = count % 2 === 0;
      const instr = new THREE.Mesh(
        this.trackGeom(new THREE.BoxGeometry(isViolin ? 0.18 : 0.34, isViolin ? 0.42 : 0.65, 0.08)),
        woodMat
      );
      instr.position.set(-0.14, 1.18, 0.2);
      instr.rotation.set(isViolin ? 1.15 : 0.35, 0.2, isViolin ? -0.4 : 0.7);
      torsoGroup.add(instr);

      const armPivot = new THREE.Group();
      armPivot.position.set(0.22, 1.24, 0.08);
      const bow = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.04, 0.04, isViolin ? 0.58 : 0.32)), woodMat);
      bow.position.set(-0.16, -0.08, 0.24);
      armPivot.add(bow);
      torsoGroup.add(armPivot);

      // Open instrument case on the ground
      const openCase = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.55, 0.08, 0.32)), caseMat);
      openCase.position.set(0, 0.04, 0.65);
      buskerRoot.add(openCase);
      const velvet = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.48, 0.09, 0.26)), velvetMat);
      velvet.position.set(0, 0.045, 0.65);
      buskerRoot.add(velvet);

      this.group.add(buskerRoot);
      this.buskers.push({ armPivot, torsoGroup, phase: count * 1.3, isViolin });
      count++;
    }
  }

  // ---------------------------------------------------------------------------
  // 10. LIVELY BASKETBALL COURT IN NEIGHBORHOOD AUTUMN PARK (xi===4, zi===3)
  // ---------------------------------------------------------------------------
  private buildParkBasketballCourt(
    cityBlocks: CityBlockMapData[],
    obstacles: THREE.Box3[],
    maxAnisotropy: number
  ) {
    const targetPark = cityBlocks.find((b) => b.kind === 'park' && b.xIdx === 4 && b.zIdx === 3);
    if (!targetPark) return;

    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    // Painted dark teal court + terracotta keys
    ctx.fillStyle = '#0f3d3e';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 8;
    ctx.strokeRect(20, 20, 472, 472);
    ctx.beginPath();
    ctx.moveTo(20, 256);
    ctx.lineTo(492, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 256, 62, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#9a3412';
    ctx.fillRect(176, 20, 160, 110);
    ctx.strokeRect(176, 20, 160, 110);
    ctx.fillRect(176, 382, 160, 110);
    ctx.strokeRect(176, 382, 160, 110);

    const courtTex = this.trackTex(new THREE.CanvasTexture(c));
    courtTex.colorSpace = THREE.SRGBColorSpace;
    courtTex.anisotropy = maxAnisotropy;

    const courtW = 14.5;
    const courtD = 23.0;
    const floorY = 0.58;
    const courtMesh = new THREE.Mesh(
      this.trackGeom(new THREE.BoxGeometry(courtW, 0.08, courtD)),
      this.trackMat(new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.78 }))
    );
    courtMesh.position.set(targetPark.cx, floorY, targetPark.cz);
    courtMesh.receiveShadow = true;
    this.group.add(courtMesh);

    const poleMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.25 }));
    const boardMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.1, transparent: true, opacity: 0.65 })
    );
    const rimMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.35, metalness: 0.4 }));

    for (const side of [-1, 1]) {
      const hz = targetPark.cz + side * (courtD * 0.5 - 0.5);
      const pole = new THREE.Mesh(this.trackGeom(new THREE.CylinderGeometry(0.11, 0.14, 3.6, 8)), poleMat);
      pole.position.set(targetPark.cx, floorY + 1.8, hz);
      pole.castShadow = true;
      this.group.add(pole);

      const board = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(1.8, 1.1, 0.08)), boardMat);
      board.position.set(targetPark.cx, floorY + 3.25, hz - side * 0.45);
      this.group.add(board);

      const rim = new THREE.Mesh(this.trackGeom(new THREE.TorusGeometry(0.26, 0.035, 8, 16)), rimMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(targetPark.cx, floorY + 3.0, hz - side * 0.75);
      this.group.add(rim);

      obstacles.push(
        new THREE.Box3(
          new THREE.Vector3(targetPark.cx - 0.35, floorY, hz - 0.35),
          new THREE.Vector3(targetPark.cx + 0.35, floorY + 3.7, hz + 0.35)
        )
      );
    }

    const buildPlayer = (jerseyHex: number, px: number, pz: number) => {
      const root = new THREE.Group();
      root.position.set(px, floorY + 0.04, pz);
      const jerseyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: jerseyHex, roughness: 0.75 }));
      const skinMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xc68642, roughness: 0.68 }));
      const shortMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }));

      const torso = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.38, 0.56, 0.22)), jerseyMat);
      torso.position.y = 1.08;
      root.add(torso);
      const legs = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.34, 0.78, 0.2)), shortMat);
      legs.position.y = 0.39;
      root.add(legs);
      const head = new THREE.Mesh(this.trackGeom(new THREE.SphereGeometry(0.14, 8, 8)), skinMat);
      head.position.y = 1.52;
      root.add(head);

      const armGeom = this.trackGeom(new THREE.BoxGeometry(0.1, 0.48, 0.1));
      const rightArm = new THREE.Mesh(armGeom, skinMat);
      rightArm.position.set(-0.26, 1.15, 0.14);
      root.add(rightArm);
      const leftArm = new THREE.Mesh(armGeom, skinMat);
      leftArm.position.set(0.26, 1.15, 0.14);
      root.add(leftArm);

      this.group.add(root);
      return { root, rightArm, leftArm, baseX: px, baseZ: pz };
    };

    const playerA = buildPlayer(0x2563eb, targetPark.cx - 2.2, targetPark.cz - 3.6);
    const playerB = buildPlayer(0xdc2626, targetPark.cx + 2.2, targetPark.cz + 3.6);

    const ball = new THREE.Mesh(
      this.trackGeom(new THREE.SphereGeometry(0.16, 12, 10)),
      this.trackMat(new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55 }))
    );
    ball.position.set(targetPark.cx, floorY + 1.2, targetPark.cz);
    ball.castShadow = true;
    this.group.add(ball);

    this.bballScene = {
      ball,
      playerA,
      playerB,
      centerX: targetPark.cx,
      centerZ: targetPark.cz,
      floorY: floorY + 0.04,
      phase: 0,
    };
  }

  // ---------------------------------------------------------------------------
  // 11. PATROLLING AERIAL HELICOPTERS & SKY SECURITY DRONES WITH SEARCHLIGHTS
  // ---------------------------------------------------------------------------
  private buildAerialPatrols() {
    const fuselageMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.72 }));
    const accentStripeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.3, metalness: 0.5 }));
    const canopyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.08, metalness: 0.9 }));
    const rotorMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.6 }));
    const coneTex = this.trackTex(
      CityLivingDetails.createRadialLightPoolTexture('rgba(224, 242, 254, 0.55)', 'rgba(56, 189, 248, 0.16)')
    );
    void coneTex;

    const searchConeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xe0f2fe,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.nightGlowMaterials.push({ mat: searchConeMat, dayOpacity: 0.02, nightOpacity: 0.16 });

    const heliRoutes = [
      { cx: 0, cz: 0, rx: 115, rz: 95, alt: 88, spd: 0.22, ph: 0 },
      { cx: -35, cz: 30, rx: 130, rz: 120, alt: 102, spd: -0.18, ph: 2.1 },
      { cx: 45, cz: -40, rx: 95, rz: 115, alt: 76, spd: 0.26, ph: 4.2 },
    ];

    for (const r of heliRoutes) {
      const hg = new THREE.Group();
      const body = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(1.75, 1.45, 4.6)), fuselageMat);
      hg.add(body);

      const canopy = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(1.55, 1.05, 1.85)), canopyMat);
      canopy.position.set(0, 0.08, 1.75);
      canopy.rotation.x = 0.25;
      hg.add(canopy);

      const stripe = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(1.82, 0.25, 3.6)), accentStripeMat);
      stripe.position.set(0, -0.1, 0);
      hg.add(stripe);

      const tail = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.45, 0.52, 4.6)), fuselageMat);
      tail.position.set(0, 0.25, -4.1);
      hg.add(tail);

      const fin = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.14, 1.25, 0.8)), accentStripeMat);
      fin.position.set(0, 0.72, -6.1);
      hg.add(fin);

      for (const sx of [-0.9, 0.9]) {
        const skid = new THREE.Mesh(this.trackGeom(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 6)), rotorMat);
        skid.rotation.x = Math.PI / 2;
        skid.position.set(sx, -1.05, 0.2);
        hg.add(skid);
      }

      const mainRotor = new THREE.Group();
      mainRotor.position.set(0, 1.12, 0);
      const blade1 = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(9.6, 0.06, 0.26)), rotorMat);
      const blade2 = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.26, 0.06, 9.6)), rotorMat);
      mainRotor.add(blade1, blade2);
      hg.add(mainRotor);

      const tailRotor = new THREE.Group();
      tailRotor.position.set(0.3, 0.45, -6.1);
      const tBlade = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.05, 1.45, 0.14)), rotorMat);
      tailRotor.add(tBlade);
      hg.add(tailRotor);

      const strobeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      this.beaconMaterials.push(strobeMat);
      const strobeMesh = new THREE.Mesh(this.trackGeom(new THREE.SphereGeometry(0.22, 6, 6)), strobeMat);
      strobeMesh.position.set(0, 1.45, -6.1);
      hg.add(strobeMesh);

      const searchCone = new THREE.Mesh(this.trackGeom(new THREE.ConeGeometry(9.5, 42, 14, 1, true)), searchConeMat);
      searchCone.position.set(0, -21.5, 4.2);
      searchCone.rotation.x = -0.18;
      hg.add(searchCone);

      this.group.add(hg);
      this.patrollers.push({
        group: hg,
        mainRotor,
        tailRotor,
        searchCone,
        strobeMesh,
        centerX: r.cx,
        centerZ: r.cz,
        radiusX: r.rx,
        radiusZ: r.rz,
        altitude: r.alt,
        speed: r.spd,
        phase: r.ph,
      });
    }

    // 4 Sky Security Drones patrolling lower rooftop canyons
    const droneBodyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.75, roughness: 0.3 }));
    const droneEyeMat = this.trackMat(new THREE.MeshBasicMaterial({ color: 0x22d3ee }));
    const droneConeMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.1,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    this.nightGlowMaterials.push({ mat: droneConeMat, dayOpacity: 0.02, nightOpacity: 0.14 });

    const droneRoutes = [
      { cx: -66, cz: 10, rad: 44, alt: 46, spd: 0.45, ph: 0.4 },
      { cx: 90, cz: 10, rad: 48, alt: 54, spd: -0.42, ph: 1.7 },
      { cx: 12, cz: -72, rad: 38, alt: 42, spd: 0.52, ph: 3.1 },
      { cx: 12, cz: 92, rad: 40, alt: 58, spd: -0.48, ph: 4.8 },
    ];

    for (const d of droneRoutes) {
      const dg = new THREE.Group();
      const core = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(1.1, 0.38, 1.3)), droneBodyMat);
      dg.add(core);
      const eye = new THREE.Mesh(this.trackGeom(new THREE.SphereGeometry(0.18, 6, 6)), droneEyeMat);
      eye.position.set(0, -0.05, 0.68);
      dg.add(eye);

      const rotors: THREE.Mesh[] = [];
      const rotorG = this.trackGeom(new THREE.BoxGeometry(0.95, 0.04, 0.1));
      for (const [ax, az] of [[-0.85, 0.75], [0.85, 0.75], [-0.85, -0.75], [0.85, -0.75]]) {
        const arm = new THREE.Mesh(this.trackGeom(new THREE.BoxGeometry(0.65, 0.08, 0.1)), droneBodyMat);
        arm.position.set(ax * 0.55, 0.08, az * 0.55);
        arm.rotation.y = Math.atan2(ax, az);
        dg.add(arm);

        const rMesh = new THREE.Mesh(rotorG, rotorMat);
        rMesh.position.set(ax, 0.16, az);
        dg.add(rMesh);
        rotors.push(rMesh);
      }

      const scanCone = new THREE.Mesh(this.trackGeom(new THREE.ConeGeometry(4.2, 22, 10, 1, true)), droneConeMat);
      scanCone.position.set(0, -11.2, 2.5);
      scanCone.rotation.x = -0.22;
      dg.add(scanCone);

      this.group.add(dg);
      this.skyDrones.push({
        group: dg,
        rotors,
        scanCone,
        centerX: d.cx,
        centerZ: d.cz,
        radius: d.rad,
        altitude: d.alt,
        speed: d.spd,
        phase: d.ph,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // PER-FRAME ANIMATION TICK
  // ---------------------------------------------------------------------------
  public update(dt: number, nightFactor: number) {
    const delta = Math.min(dt, 0.05);
    const nf = THREE.MathUtils.clamp(nightFactor, 0, 1);

    // 1. Scale lamppost pools, volumetric cones & neon/glow elements by time of day
    if (this.lampPoolsMat) {
      this.lampPoolsMat.opacity = 0.07 + nf * 0.36;
    }
    if (this.lampConesMat) {
      this.lampConesMat.opacity = 0.006 + nf * 0.058;
    }
    for (const entry of this.nightGlowMaterials) {
      entry.mat.opacity = THREE.MathUtils.lerp(entry.dayOpacity, entry.nightOpacity, nf);
    }
    for (const entry of this.nightEmissiveMats) {
      entry.mat.emissiveIntensity = THREE.MathUtils.lerp(entry.dayEmissive, entry.nightEmissive, nf);
    }

    // 2. Blink roadwork & helicopter anti-collision beacons
    this.beaconTimer += delta * 4.5;
    const beaconOn = Math.sin(this.beaconTimer) > 0;
    for (let i = 0; i < this.beaconMaterials.length; i++) {
      const m = this.beaconMaterials[i];
      const on = i % 2 === 0 ? beaconOn : !beaconOn;
      m.color.setHex(on ? 0xfbbf24 : 0x451a03);
    }

    // 3. Street-level manhole steam plumes
    for (const s of this.streetSteams) {
      s.phase += delta * 1.9;
      const p = (((s.phase % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2);
      s.mesh.position.y = s.baseY + p * 3.4;
      const sc = 0.55 + p * 1.45;
      s.mesh.scale.set(sc, sc * 1.15, sc);
      (s.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.28 * (1 - p));
    }

    // 4. Street buskers bow/strum animation
    for (const b of this.buskers) {
      b.phase += delta * (b.isViolin ? 5.2 : 7.0);
      b.armPivot.rotation.x = Math.sin(b.phase) * (b.isViolin ? 0.35 : 0.42);
      b.armPivot.rotation.z = Math.cos(b.phase * 0.5) * 0.22;
      b.torsoGroup.rotation.z = Math.sin(b.phase * 0.35) * 0.05;
    }

    // 5. Idle bus stop waiting passengers
    for (const wg of this.waitingGroups) {
      for (const p of wg.people) {
        p.phase += delta * 1.6;
        p.head.rotation.y = Math.sin(p.phase) * 0.38;
        p.body.position.y = p.baseY + Math.abs(Math.sin(p.phase * 0.7)) * 0.025;
      }
    }

    // 6. Park basketball players & bouncing ball arc
    if (this.bballScene) {
      const bb = this.bballScene;
      bb.phase += delta * 2.4;
      const passT = (Math.sin(bb.phase) + 1) * 0.5;
      const bx = THREE.MathUtils.lerp(bb.playerA.baseX, bb.playerB.baseX, passT);
      const bz = THREE.MathUtils.lerp(bb.playerA.baseZ, bb.playerB.baseZ, passT);
      const arc = Math.sin(passT * Math.PI) * 2.1;
      const bounce = Math.abs(Math.sin(bb.phase * 3.0)) * 0.45;
      bb.ball.position.set(bx, bb.floorY + 0.95 + arc + bounce * (1 - Math.sin(passT * Math.PI)), bz);
      bb.ball.rotation.x += delta * 8;
      bb.ball.rotation.z += delta * 5;

      const lookAB = Math.atan2(bb.playerB.baseX - bb.playerA.baseX, bb.playerB.baseZ - bb.playerA.baseZ);
      bb.playerA.root.rotation.y = lookAB;
      bb.playerB.root.rotation.y = lookAB + Math.PI;
      bb.playerA.root.position.y = bb.floorY + Math.max(0, Math.sin(bb.phase * 2.0)) * 0.25;
      bb.playerB.root.position.y = bb.floorY + Math.max(0, Math.sin(bb.phase * 2.0 + Math.PI)) * 0.25;
      bb.playerA.rightArm.rotation.x = -0.6 - Math.sin(bb.phase) * 0.7;
      bb.playerB.rightArm.rotation.x = -0.6 + Math.sin(bb.phase) * 0.7;
    }

    // 7. Patrolling helicopters & searchlight sweep
    for (const h of this.patrollers) {
      h.phase += delta * h.speed;
      const nx = h.centerX + Math.cos(h.phase) * h.radiusX;
      const nz = h.centerZ + Math.sin(h.phase) * h.radiusZ;
      const vx = -Math.sin(h.phase) * h.radiusX * h.speed;
      const vz = Math.cos(h.phase) * h.radiusZ * h.speed;
      h.group.position.set(nx, h.altitude + Math.sin(h.phase * 2.0) * 2.2, nz);
      h.group.rotation.y = Math.atan2(vx, vz);
      h.group.rotation.x = 0.08;
      h.mainRotor.rotation.y += delta * 28.0;
      h.tailRotor.rotation.x += delta * 34.0;
      h.searchCone.rotation.z = Math.sin(h.phase * 2.8) * 0.25;
    }

    // 8. Patrolling sky security drones
    for (const d of this.skyDrones) {
      d.phase += delta * d.speed;
      const nx = d.centerX + Math.cos(d.phase) * d.radius;
      const nz = d.centerZ + Math.sin(d.phase) * d.radius;
      const vx = -Math.sin(d.phase) * d.radius * d.speed;
      const vz = Math.cos(d.phase) * d.radius * d.speed;
      d.group.position.set(nx, d.altitude + Math.sin(d.phase * 3.0) * 1.4, nz);
      d.group.rotation.y = Math.atan2(vx, vz);
      d.group.rotation.x = 0.12;
      for (const r of d.rotors) {
        r.rotation.y += delta * 38.0;
      }
      d.scanCone.rotation.z = Math.sin(d.phase * 3.5) * 0.3;
    }
  }

  public dispose() {
    this.disposableGeoms.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
    this.disposableTexs.forEach((t) => t.dispose());
  }
}
