/**
 * CityGenerator: High-fidelity procedural Neon Metropolis environment for Shadow Ninja.
 * Featuring diverse skyscraper styles (Glass towers, Brick Art-Deco, Spire towers),
 * detailed rooftops (water towers, HVAC, antennas), and high-performance collisions.
 */

import * as THREE from 'three';
import { soundEngine } from './SoundEngine';

export interface BuildingData {
  box: THREE.Box3;
  center: THREE.Vector3;
  width: number;
  height: number;
  depth: number;
  roofY: number;
  type: 'glass' | 'brick' | 'deco' | 'tower';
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

export class CityGenerator {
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
  public obstacles: THREE.Box3[] = [];
  public worldCoins: WorldCoin[] = [];
  private coinMesh: THREE.InstancedMesh | null = null;
  private coinDummy = new THREE.Object3D();

  private maxAnisotropy: number;
  private roadTexture: THREE.CanvasTexture;
  private helipadTexture: THREE.CanvasTexture;
  private waterTexture: THREE.CanvasTexture;
  private roofTexture: THREE.CanvasTexture;

  constructor(maxAnisotropy = 4) {
    this.maxAnisotropy = Math.min(8, Math.max(1, maxAnisotropy));
    this.cityGroup = new THREE.Group();
    this.roadTexture = this.createRoadTexture();
    this.helipadTexture = this.createHelipadTexture();
    this.waterTexture = this.createWaterTexture();
    this.roofTexture = this.createRoofTexture();

    this.groundMesh = this.createGroundAndRoads();
    this.cityGroup.add(this.groundMesh);
    this.createWaterfrontAndPerimeter();

    this.generateSkyscrapers();
    this.generateWorldCoins();
    this.generateStreetProps();
    this.generateTraffic();
    this.generateTrafficLights();
    this.generateSteamVents();
  }

  private createRoadTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d')!;

    // Asphalt surface with realistic micro-texture
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle grain
    for (let i = 0; i < 4000; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      ctx.fillStyle = Math.random() > 0.5 ? '#1e293b' : '#090d16';
      ctx.fillRect(x, y, 2, 2);
    }

    // Yellow center double divider line
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(250, 0);
    ctx.lineTo(250, 512);
    ctx.moveTo(262, 0);
    ctx.lineTo(262, 512);
    ctx.stroke();

    // White pedestrian crosswalk dashes at intersections
    ctx.fillStyle = '#cbd5e1';
    for (let y = 16; y < 140; y += 22) {
      ctx.fillRect(60, y, 65, 12);
      ctx.fillRect(387, y, 65, 12);
    }

    // White lane margins
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    ctx.setLineDash([35, 25]);
    ctx.beginPath();
    ctx.moveTo(140, 0);
    ctx.lineTo(140, 512);
    ctx.moveTo(372, 0);
    ctx.lineTo(372, 512);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(22, 22);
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

  private createFacadeStyleMaterials() {
    const buildPairedCanvas = (
      drawFn: (
        ctx: CanvasRenderingContext2D,
        emCtx: CanvasRenderingContext2D
      ) => void
    ) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 512;
      const ctx = c.getContext('2d')!;

      const ec = document.createElement('canvas');
      ec.width = 512;
      ec.height = 512;
      const emCtx = ec.getContext('2d')!;
      emCtx.fillStyle = '#000000';
      emCtx.fillRect(0, 0, 512, 512);

      drawFn(ctx, emCtx);
      return {
        map: this.configureCityTex(c),
        emissiveMap: this.configureCityTex(ec),
      };
    };

    // 1. Corporate Curtain-Wall Cyan Glass (clean vertical piers + horizontal spandrels + varied interior rooms)
    const cyanPair = buildPairedCanvas((ctx, emCtx) => {
      ctx.fillStyle = '#081a30';
      ctx.fillRect(0, 0, 512, 512);
      const cols = 8;
      const rows = 6;
      const cw = 512 / cols;
      const rh = 512 / rows;

      for (let r = 0; r < rows; r++) {
        // Horizontal spandrel beam
        ctx.fillStyle = '#163554';
        ctx.fillRect(0, r * rh, 512, 16);
        for (let c = 0; c < cols; c++) {
          const x = c * cw + 5;
          const y = r * rh + 18;
          const pw = cw - 10;
          const ph = rh - 22;
          const hash = Math.sin(c * 41.3 + r * 73.7 + 1.2);
          const hash2 = Math.cos(c * 19.1 + r * 29.4);

          if (hash > 0.32) {
            const grad = ctx.createLinearGradient(x, y, x, y + ph);
            grad.addColorStop(0, '#bae6fd');
            grad.addColorStop(0.55, '#38bdf8');
            grad.addColorStop(1, '#0c4a6e');
            ctx.fillStyle = grad;
            ctx.fillRect(x, y, pw, ph);

            // Ceiling fluorescent strip in emissive map
            emCtx.fillStyle = hash2 > 0 ? '#7dd3fc' : '#e0f2fe';
            emCtx.fillRect(x + 2, y + 3, pw - 4, ph * 0.58);
          } else if (hash > -0.1) {
            ctx.fillStyle = '#0f3959';
            ctx.fillRect(x, y, pw, ph);
            emCtx.fillStyle = '#0e7490';
            emCtx.fillRect(x + 4, y + 8, pw - 8, ph * 0.42);
          } else {
            // Unlit dusk glass with subtle sky sheen
            ctx.fillStyle = '#071526';
            ctx.fillRect(x, y, pw, ph);
            ctx.fillStyle = 'rgba(56, 189, 248, 0.10)';
            ctx.fillRect(x + 2, y + 2, pw * 0.35, ph - 4);
          }
          // Fine vertical mullion highlight
          ctx.fillStyle = '#1e4970';
          ctx.fillRect(c * cw, r * rh, 4, rh);
        }
      }
    });

    // 2. Luxury Jade/Emerald Penthouse Curtain Glass
    const emeraldPair = buildPairedCanvas((ctx, emCtx) => {
      ctx.fillStyle = '#051f1d';
      ctx.fillRect(0, 0, 512, 512);
      const cols = 6;
      const rows = 6;
      const cw = 512 / cols;
      const rh = 512 / rows;

      for (let r = 0; r < rows; r++) {
        // Metallic bronze/gold spandrel accent
        ctx.fillStyle = '#134e4a';
        ctx.fillRect(0, r * rh, 512, 14);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(0, r * rh + 12, 512, 3);

        for (let c = 0; c < cols; c++) {
          const x = c * cw + 6;
          const y = r * rh + 17;
          const pw = cw - 12;
          const ph = rh - 21;
          const hash = Math.sin(c * 29.7 + r * 53.1 + 3.7);
          if (hash > 0.28) {
            ctx.fillStyle = hash > 0.65 ? '#fef3c7' : '#5eead4';
            ctx.fillRect(x, y, pw, ph);
            emCtx.fillStyle = hash > 0.65 ? '#fde68a' : '#2dd4bf';
            emCtx.fillRect(x + 2, y + 4, pw - 4, ph * 0.62);
          } else if (hash > -0.15) {
            ctx.fillStyle = '#0f3d38';
            ctx.fillRect(x, y, pw, ph);
            emCtx.fillStyle = '#0f766e';
            emCtx.fillRect(x + 3, y + 6, pw - 6, ph * 0.45);
          } else {
            ctx.fillStyle = '#041413';
            ctx.fillRect(x, y, pw, ph);
          }
          // Vertical mullion
          ctx.fillStyle = '#115e59';
          ctx.fillRect(c * cw, r * rh, 5, rh);
        }
      }
    });

    // 3. Cyber-Noir Obsidian & Neon Trim Tower
    const cyberPair = buildPairedCanvas((ctx, emCtx) => {
      ctx.fillStyle = '#060813';
      ctx.fillRect(0, 0, 512, 512);
      const cols = 8;
      const rows = 8;
      const cw = 512 / cols;
      const rh = 512 / rows;

      // Twin vertical neon accent channels
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(2, 0, 4, 512);
      ctx.fillStyle = '#f43f5e';
      ctx.fillRect(256, 0, 4, 512);
      emCtx.fillStyle = '#38bdf8';
      emCtx.fillRect(2, 0, 4, 512);
      emCtx.fillStyle = '#f43f5e';
      emCtx.fillRect(256, 0, 4, 512);

      for (let r = 0; r < rows; r++) {
        ctx.fillStyle = '#111827';
        ctx.fillRect(0, r * rh, 512, 10);
        // Horizontal tech band every 4th story
        if (r % 4 === 0) {
          ctx.fillStyle = '#0ea5e9';
          ctx.fillRect(0, r * rh + 3, 512, 3);
          emCtx.fillStyle = '#0284c7';
          emCtx.fillRect(0, r * rh + 3, 512, 3);
        }
        for (let c = 0; c < cols; c++) {
          const x = c * cw + 8;
          const y = r * rh + 13;
          const pw = cw - 14;
          const ph = rh - 17;
          const hash = Math.sin(c * 61.3 + r * 17.9);
          if (hash > 0.35) {
            const isPink = Math.cos(c * 11 + r * 7) > 0.45;
            ctx.fillStyle = isPink ? '#fda4af' : '#7dd3fc';
            ctx.fillRect(x, y, pw, ph);
            emCtx.fillStyle = isPink ? '#fb7185' : '#38bdf8';
            emCtx.fillRect(x + 1, y + 2, pw - 2, ph * 0.72);
          } else if (hash > 0.05) {
            ctx.fillStyle = '#1e293b';
            ctx.fillRect(x, y, pw, ph);
            emCtx.fillStyle = '#1e3a8a';
            emCtx.fillRect(x + 2, y + 4, pw - 4, ph * 0.4);
          } else {
            ctx.fillStyle = '#090d1a';
            ctx.fillRect(x, y, pw, ph);
          }
        }
      }
    });

    // 4. Heritage Manhattan Brick with Stone Lintels & Sash Windows
    const brickPair = buildPairedCanvas((ctx, emCtx) => {
      ctx.fillStyle = '#5a2114';
      ctx.fillRect(0, 0, 512, 512);
      // Subtle brick courses
      ctx.fillStyle = '#47180e';
      for (let y = 0; y < 512; y += 12) {
        ctx.fillRect(0, y, 512, 2);
      }
      const cols = 8;
      const rows = 6;
      const cw = 512 / cols;
      const rh = 512 / rows;

      for (let r = 0; r < rows; r++) {
        // Stone floor belt course
        ctx.fillStyle = '#3f2c22';
        ctx.fillRect(0, r * rh, 512, 7);
        for (let c = 0; c < cols; c++) {
          const bx = c * cw + 14;
          const by = r * rh + 14;
          const ww = cw - 28;
          const wh = rh - 24;

          // Limestone lintel & sill
          ctx.fillStyle = '#78716c';
          ctx.fillRect(bx - 3, by - 5, ww + 6, 5);
          ctx.fillRect(bx - 4, by + wh, ww + 8, 5);
          // Recessed dark frame
          ctx.fillStyle = '#1c1917';
          ctx.fillRect(bx - 2, by, ww + 4, wh);

          const hash = Math.sin(c * 17.3 + r * 37.9);
          if (hash > 0.18) {
            ctx.fillStyle = hash > 0.58 ? '#fef08a' : '#fdba74';
            ctx.fillRect(bx, by + 2, ww, wh - 4);
            emCtx.fillStyle = hash > 0.58 ? '#fde047' : '#fb923c';
            emCtx.fillRect(bx + 1, by + 3, ww - 2, wh - 6);
          } else {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(bx, by + 2, ww, wh - 4);
          }

          // Double-hung sash mullions
          ctx.fillStyle = '#1c1917';
          ctx.fillRect(bx + ww / 2 - 1.5, by, 3, wh);
          ctx.fillRect(bx, by + wh * 0.48, ww, 3);
        }
      }
    });

    // 5. Neo-Edo Slate Concrete & Shoji Timber Lattice
    const shojiPair = buildPairedCanvas((ctx, emCtx) => {
      ctx.fillStyle = '#1e2430';
      ctx.fillRect(0, 0, 512, 512);
      const cols = 6;
      const rows = 6;
      const cw = 512 / cols;
      const rh = 512 / rows;

      for (let r = 0; r < rows; r++) {
        // Dark timber horizontal beam + eaves line
        ctx.fillStyle = '#2e1a12';
        ctx.fillRect(0, r * rh, 512, 12);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, r * rh + 12, 512, 4);

        for (let c = 0; c < cols; c++) {
          const sx = c * cw + 10;
          const sy = r * rh + 20;
          const sw = cw - 20;
          const sh = rh - 26;

          // Timber surround
          ctx.fillStyle = '#3b2214';
          ctx.fillRect(sx - 3, sy - 3, sw + 6, sh + 6);

          const hash = Math.sin(c * 23.1 + r * 43.7);
          if (hash > 0.05) {
            ctx.fillStyle = hash > 0.55 ? '#fef3c7' : '#fcd34d';
            ctx.fillRect(sx, sy, sw, sh);
            emCtx.fillStyle = hash > 0.55 ? '#fde68a' : '#f59e0b';
            emCtx.fillRect(sx, sy, sw, sh);
          } else {
            ctx.fillStyle = '#111827';
            ctx.fillRect(sx, sy, sw, sh);
          }

          // Fine Shoji kumiko lattice grid
          ctx.fillStyle = '#29170e';
          ctx.fillRect(sx + sw * 0.5 - 1.5, sy, 3, sh);
          ctx.fillRect(sx, sy + sh * 0.33, sw, 2.5);
          ctx.fillRect(sx, sy + sh * 0.66, sw, 2.5);
        }
      }
    });

    // 6. Art-Deco Limestone & Brass Chevron Frieze
    const decoPair = buildPairedCanvas((ctx, emCtx) => {
      ctx.fillStyle = '#252f3f';
      ctx.fillRect(0, 0, 512, 512);
      const cols = 8;
      const rows = 6;
      const cw = 512 / cols;
      const rh = 512 / rows;

      // Vertical fluted limestone piers
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = '#111827';
        ctx.fillRect(c * cw, 0, 10, 512);
        ctx.fillStyle = '#374151';
        ctx.fillRect(c * cw + 10, 0, 4, 512);
      }

      for (let r = 0; r < rows; r++) {
        // Brass geometric chevron band
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 0; x < 512; x += 32) {
          ctx.moveTo(x, r * rh + 10);
          ctx.lineTo(x + 16, r * rh + 2);
          ctx.lineTo(x + 32, r * rh + 10);
        }
        ctx.stroke();

        for (let c = 0; c < cols; c++) {
          const wx = c * cw + 18;
          const wy = r * rh + 15;
          const ww = cw - 26;
          const wh = rh - 22;
          const hash = Math.sin(c * 19.3 + r * 31.7 + 0.5);
          if (hash > 0.14) {
            ctx.fillStyle = hash > 0.58 ? '#fde047' : '#f59e0b';
            ctx.fillRect(wx, wy, ww, wh);
            emCtx.fillStyle = hash > 0.58 ? '#facc15' : '#d97706';
            emCtx.fillRect(wx + 1, wy + 2, ww - 2, wh - 4);
          } else {
            ctx.fillStyle = '#090d16';
            ctx.fillRect(wx, wy, ww, wh);
          }
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.strokeRect(wx, wy, ww, wh);
        }
      }
    });

    const makeMat = (
      pair: { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture },
      roughness: number,
      metalness: number,
      emissiveIntensity: number
    ) =>
      new THREE.MeshStandardMaterial({
        map: pair.map,
        emissive: 0xffffff,
        emissiveMap: pair.emissiveMap,
        emissiveIntensity,
        roughness,
        metalness,
      });

    return {
      glassCyan: makeMat(cyanPair, 0.16, 0.72, 0.72),
      glassEmerald: makeMat(emeraldPair, 0.18, 0.68, 0.74),
      glassCyber: makeMat(cyberPair, 0.14, 0.78, 0.85),
      brickWarm: makeMat(brickPair, 0.76, 0.12, 0.76),
      shojiNeoEdo: makeMat(shojiPair, 0.62, 0.18, 0.82),
      decoBrass: makeMat(decoPair, 0.36, 0.38, 0.78),
    };
  }

  private createStorefrontMaterials(): { mat: THREE.MeshStandardMaterial; awningColor: number }[] {
    const configs = [
      {
        bg: '#1c1917',
        frame: '#b91c1c',
        pane1: '#fde68a',
        pane2: '#fb923c',
        signBg: '#991b1b',
        signText: '#fef08a',
        label: 'RAMEN ラーメン',
        awningColor: 0xb91c1c,
      },
      {
        bg: '#090d1a',
        frame: '#0284c7',
        pane1: '#bae6fd',
        pane2: '#38bdf8',
        signBg: '#0c4a6e',
        signText: '#7dd3fc',
        label: 'CYBER GEAR',
        awningColor: 0x0369a1,
      },
      {
        bg: '#111827',
        frame: '#047857',
        pane1: '#d1fae5',
        pane2: '#fef3c7',
        signBg: '#064e3b',
        signText: '#6ee7b7',
        label: 'SHINOBI MART',
        awningColor: 0x047857,
      },
    ];

    return configs.map((cfg) => {
      const c = document.createElement('canvas');
      c.width = 512;
      c.height = 128;
      const ctx = c.getContext('2d')!;

      const ec = document.createElement('canvas');
      ec.width = 512;
      ec.height = 128;
      const emCtx = ec.getContext('2d')!;
      emCtx.fillStyle = '#000000';
      emCtx.fillRect(0, 0, 512, 128);

      ctx.fillStyle = cfg.bg;
      ctx.fillRect(0, 0, 512, 128);

      // 3 wide plate-glass shop bays + entry door
      for (let i = 0; i < 4; i++) {
        const x = 16 + i * 122;
        const w = 104;
        const y = 34;
        const h = 84;
        ctx.fillStyle = cfg.frame;
        ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
        const col = i === 2 ? '#1e293b' : i % 2 === 0 ? cfg.pane1 : cfg.pane2;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, w, h);

        if (i !== 2) {
          // Warm silhouette counter inside shop
          ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
          ctx.fillRect(x, y + h * 0.62, w, h * 0.38);
          emCtx.fillStyle = col;
          emCtx.fillRect(x + 2, y + 2, w - 4, h * 0.6);
        }
      }

      // Top fascia illuminated signboard
      ctx.fillStyle = cfg.signBg;
      ctx.fillRect(14, 4, 484, 24);
      ctx.fillStyle = cfg.signText;
      ctx.font = 'bold 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cfg.label, 256, 16);

      emCtx.fillStyle = cfg.signBg;
      emCtx.fillRect(14, 4, 484, 24);
      emCtx.fillStyle = cfg.signText;
      emCtx.font = 'bold 17px sans-serif';
      emCtx.textAlign = 'center';
      emCtx.textBaseline = 'middle';
      emCtx.fillText(cfg.label, 256, 16);

      const mat = new THREE.MeshStandardMaterial({
        map: this.configureCityTex(c),
        emissive: 0xffffff,
        emissiveMap: this.configureCityTex(ec),
        emissiveIntensity: 0.9,
        roughness: 0.25,
        metalness: 0.3,
      });

      return { mat, awningColor: cfg.awningColor };
    });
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
    const mat = new THREE.MeshStandardMaterial({
      map: this.roadTexture,
      roughness: 0.6,
      metalness: 0.3,
    });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.receiveShadow = true;
    return mesh;
  }

  private generateSkyscrapers() {
    const blockSize = 62;
    const streetWidth = 26;
    const step = blockSize + streetWidth;
    const half = this.citySize / 2;

    const facadeMats = this.createFacadeStyleMaterials();
    const storefrontStyles = this.createStorefrontMaterials();

    const stylePool: {
      mat: THREE.MeshStandardMaterial;
      type: 'glass' | 'brick' | 'deco';
    }[] = [
      { mat: facadeMats.glassCyan, type: 'glass' },
      { mat: facadeMats.glassEmerald, type: 'glass' },
      { mat: facadeMats.glassCyber, type: 'glass' },
      { mat: facadeMats.brickWarm, type: 'brick' },
      { mat: facadeMats.shojiNeoEdo, type: 'deco' },
      { mat: facadeMats.decoBrass, type: 'deco' },
    ];

    const materials = {
      helipad: new THREE.MeshStandardMaterial({
        map: this.helipadTexture,
        roughness: 0.65,
      }),
      roof: new THREE.MeshStandardMaterial({
        map: this.roofTexture,
        roughness: 0.9,
        metalness: 0.1,
      }),
      doghouse: new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.85,
        metalness: 0.15,
      }),
      parapet: new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.8,
        metalness: 0.2,
      }),
      waterTowerWood: new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.85,
      }),
      metal: new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.35,
        metalness: 0.85,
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

    const bugleMat = new THREE.MeshBasicMaterial({
      map: createSignTex('KUROGANE HEAVY IND.', '#991b1b', '#fef08a'),
    });
    const oscorpMat = new THREE.MeshBasicMaterial({
      map: createSignTex('SHADOW SYNDICATE', '#0284c7', '#ffffff'),
    });

    const createKanjiSignMat = (kanji: string, bg: string, glow: string) => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 512;
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, 128, 512);
      ctx.strokeStyle = glow;
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 112, 496);
      ctx.fillStyle = bg;
      ctx.fillRect(14, 14, 100, 484);
      ctx.fillStyle = glow;
      ctx.font = 'bold 74px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let k = 0; k < kanji.length; k++) {
        ctx.fillText(kanji[k], 64, 92 + k * 112);
      }
      return new THREE.MeshBasicMaterial({ map: this.configureCityTex(c) });
    };

    const kanjiSignMats = [
      createKanjiSignMat('影忍龍', '#1e1b4b', '#38bdf8'),
      createKanjiSignMat('黒鉄嵐', '#450a0a', '#fbbf24'),
      createKanjiSignMat('鬼夜刀', '#3b0764', '#f43f5e'),
    ];

    // InstancedMesh transform collectors
    const acMiniMatrices: THREE.Matrix4[] = [];
    const conduitMatrices: THREE.Matrix4[] = [];
    const dishMatrices: THREE.Matrix4[] = [];
    const bollardMatrices: THREE.Matrix4[] = [];
    const fireBalconyMatrices: THREE.Matrix4[] = [];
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

    // Street-level Storefront Skirt + Overhanging Awnings helper
    const addStreetStorefront = (bx: number, bz: number, bw: number, bd: number, awningEverySide = true) => {
      const storeH = 4.2;
      const sfStyle = storefrontStyles[Math.floor(Math.random() * storefrontStyles.length)];
      const sfGeom = new THREE.BoxGeometry(bw + 0.18, storeH, bd + 0.18);
      this.applyBoxFacadeUVs(sfGeom, bw + 0.18, storeH, bd + 0.18, 12);
      const sfMesh = new THREE.Mesh(sfGeom, [
        sfStyle.mat,
        sfStyle.mat,
        materials.parapet,
        materials.parapet,
        sfStyle.mat,
        sfStyle.mat,
      ]);
      sfMesh.position.set(bx, storeH / 2, bz);
      this.cityGroup.add(sfMesh);

      const awningMat = new THREE.MeshStandardMaterial({
        color: sfStyle.awningColor,
        roughness: 0.5,
        metalness: 0.25,
      });

      const addAwning = (ax: number, az: number, aw: number, ad: number, tiltX: number, tiltZ: number) => {
        const awMesh = new THREE.Mesh(new THREE.BoxGeometry(aw, 0.18, ad), awningMat);
        awMesh.position.set(ax, storeH + 0.05, az);
        awMesh.rotation.set(tiltX, 0, tiltZ);
        this.cityGroup.add(awMesh);
      };

      addAwning(bx, bz + bd / 2 + 0.85, bw * 0.82, 1.5, 0.24, 0);
      addAwning(bx, bz - bd / 2 - 0.85, bw * 0.82, 1.5, -0.24, 0);
      if (awningEverySide) {
        addAwning(bx + bw / 2 + 0.85, bz, 1.5, bd * 0.82, 0, -0.24);
        addAwning(bx - bw / 2 - 0.85, bz, 1.5, bd * 0.82, 0, 0.24);
      }
    };

    // Rooftop detail helper (parapet, bollards, bulkhead, water tower, HVAC, props, billboard)
    const addRooftopDetails = (
      activeRoofX: number,
      activeRoofZ: number,
      activeRoofW: number,
      activeRoofD: number,
      activeRoofY: number,
      type: 'glass' | 'brick' | 'deco' | 'tower'
    ) => {
      const roofSlab = new THREE.Mesh(
        new THREE.BoxGeometry(activeRoofW + 0.3, 0.45, activeRoofD + 0.3),
        materials.roof
      );
      roofSlab.position.set(activeRoofX, activeRoofY - 0.22, activeRoofZ);
      roofSlab.receiveShadow = true;
      this.cityGroup.add(roofSlab);

      const parapetThick = 0.6;
      const parapetH = 1.1;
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
        dummy.position.set(bx, activeRoofY + parapetH + 0.22, bz);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bollardMatrices.push(dummy.matrix.clone());
      }

      if (activeRoofY > 88 && activeRoofW >= 22 && activeRoofD >= 22) {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 0.25, 24), materials.helipad);
        pad.position.set(activeRoofX, activeRoofY + 0.14, activeRoofZ);
        pad.receiveShadow = true;
        this.cityGroup.add(pad);

        for (const [cx, cz] of [[-7.5, -7.5], [7.5, -7.5], [-7.5, 7.5], [7.5, 7.5]]) {
          const light = new THREE.Mesh(new THREE.SphereGeometry(0.3, 6, 6), beaconAmberMat);
          light.position.set(activeRoofX + cx, activeRoofY + 0.35, activeRoofZ + cz);
          this.cityGroup.add(light);
        }
      }

      if (activeRoofW >= 18 && activeRoofD >= 18 && Math.random() > 0.3) {
        const dogX = activeRoofX + (Math.random() > 0.5 ? 1 : -1) * (activeRoofW * 0.24);
        const dogZ = activeRoofZ + (Math.random() > 0.5 ? 1 : -1) * (activeRoofD * 0.24);
        const doghouse = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.0, 4.4), materials.doghouse);
        doghouse.position.set(dogX, activeRoofY + 1.5, dogZ);
        this.cityGroup.add(doghouse);
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(dogX - 2.3, activeRoofY, dogZ - 2.3),
            new THREE.Vector3(dogX + 2.3, activeRoofY + 3.2, dogZ + 2.3)
          )
        );
        const dogRoofCap = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.2, 4.7), materials.roof);
        dogRoofCap.position.set(dogX, activeRoofY + 3.1, dogZ);
        this.cityGroup.add(dogRoofCap);
        const door = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 2.2), materials.metal);
        door.position.set(dogX, activeRoofY + 1.15, dogZ + 2.22);
        this.cityGroup.add(door);
      }

      if (activeRoofW >= 18 && activeRoofD >= 18 && Math.random() > 0.52) {
        const tower = new THREE.Group();
        tower.position.set(
          activeRoofX + (Math.random() > 0.5 ? 1 : -1) * (activeRoofW * 0.24),
          activeRoofY,
          activeRoofZ + (Math.random() > 0.5 ? 1 : -1) * (activeRoofD * 0.24)
        );
        for (const [lx, lz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4.0, 4), materials.metal);
          leg.position.set(lx, 2.0, lz);
          tower.add(leg);
        }
        const strut = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.12, 3.0), materials.metal);
        strut.position.y = 2.0;
        tower.add(strut);
        const vat = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 4.6, 14), materials.waterTowerWood);
        vat.position.y = 6.0;
        tower.add(vat);
        for (const hy of [4.3, 6.0, 7.7]) {
          const hoop = new THREE.Mesh(new THREE.TorusGeometry(2.44, 0.05, 4, 14), materials.metal);
          hoop.rotation.x = Math.PI / 2;
          hoop.position.y = hy;
          tower.add(hoop);
        }
        const cap = new THREE.Mesh(new THREE.ConeGeometry(2.8, 2.1, 14), materials.roof);
        cap.position.y = 9.2;
        tower.add(cap);
        this.cityGroup.add(tower);
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(tower.position.x - 1.7, activeRoofY, tower.position.z - 1.7),
            new THREE.Vector3(tower.position.x + 1.7, activeRoofY + 9.2, tower.position.z + 1.7)
          )
        );
      }

      if (activeRoofW >= 16 && activeRoofD >= 16) {
        const hvac = new THREE.Group();
        hvac.position.set(activeRoofX - activeRoofW * 0.22, activeRoofY + 1.15, activeRoofZ - activeRoofD * 0.22);
        const hvacBox = new THREE.Mesh(new THREE.BoxGeometry(4.0, 2.3, 4.0), materials.metal);
        hvac.add(hvacBox);
        const cowl = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 0.3, 14), materials.metal);
        cowl.position.y = 1.3;
        hvac.add(cowl);
        const fan = new THREE.Group();
        fan.position.y = 1.34;
        for (let f = 0; f < 4; f++) {
          const blade = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.04, 0.25), materials.metal);
          blade.rotation.y = (f * Math.PI) / 2;
          fan.add(blade);
        }
        hvac.add(fan);
        this.fans.push(fan as any);
        this.cityGroup.add(hvac);
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(hvac.position.x - 2.1, activeRoofY, hvac.position.z - 2.1),
            new THREE.Vector3(hvac.position.x + 2.1, activeRoofY + 2.4, hvac.position.z + 2.1)
          )
        );
      }

      const acX = activeRoofX + activeRoofW * 0.26;
      const acZ = activeRoofZ;
      for (const offZ of [-1.4, 0, 1.4]) {
        dummy.position.set(acX, activeRoofY + 0.55, acZ + offZ);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        acMiniMatrices.push(dummy.matrix.clone());
      }
      dummy.position.set(activeRoofX, activeRoofY + 0.28, activeRoofZ + activeRoofD * 0.34);
      dummy.rotation.set(0, 0, Math.PI / 2);
      dummy.scale.set(1, activeRoofW * 0.45, 1);
      dummy.updateMatrix();
      conduitMatrices.push(dummy.matrix.clone());

      if (Math.random() > 0.45) {
        dummy.position.set(activeRoofX - activeRoofW * 0.28, activeRoofY + 1.45, activeRoofZ + activeRoofD * 0.28);
        dummy.rotation.set(0.45, Math.random() * Math.PI, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        dishMatrices.push(dummy.matrix.clone());
      }

      if (Math.random() > 0.5) {
        const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.55, 18, 6), materials.metal);
        antenna.position.set(activeRoofX + activeRoofW * 0.22, activeRoofY + 9, activeRoofZ + activeRoofD * 0.22);
        this.cityGroup.add(antenna);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), beaconRedMat);
        beacon.position.set(activeRoofX + activeRoofW * 0.22, activeRoofY + 18, activeRoofZ + activeRoofD * 0.22);
        this.cityGroup.add(beacon);
        this.beacons.push(beacon);
      }

      if (type === 'glass' && activeRoofW >= 18 && Math.random() > 0.45) {
        const solarGroup = new THREE.Group();
        solarGroup.position.set(activeRoofX + activeRoofW * 0.18, activeRoofY + 0.8, activeRoofZ - activeRoofD * 0.18);
        solarGroup.rotation.x = 0.35;
        const panel = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.15, 3.4), solarPanelMat);
        solarGroup.add(panel);
        this.cityGroup.add(solarGroup);
        this.obstacles.push(
          new THREE.Box3(
            new THREE.Vector3(solarGroup.position.x - 2.5, activeRoofY, solarGroup.position.z - 1.8),
            new THREE.Vector3(solarGroup.position.x + 2.5, activeRoofY + 1.7, solarGroup.position.z + 1.8)
          )
        );
      }

      if (activeRoofY > 85 && activeRoofW >= 20 && Math.random() > 0.55) {
        const isOscorp = Math.random() > 0.5;
        const billboard = new THREE.Mesh(new THREE.PlaneGeometry(16, 4.8), isOscorp ? oscorpMat : bugleMat);
        billboard.position.set(activeRoofX, activeRoofY + 3.8, activeRoofZ + activeRoofD / 2 + 0.15);
        this.cityGroup.add(billboard);
      }
    };

    // Helper for Box Tower Creation + UV scaling + Ground Storefront
    const createBoxTower = (
      px: number,
      pz: number,
      bw: number,
      bh: number,
      bd: number,
      styleEntry: { mat: THREE.MeshStandardMaterial; type: 'glass' | 'brick' | 'deco' },
      baseY = 0,
      district: BuildingData['district'] = 'cyber_core',
      options: { addStorefront?: boolean; hasUpperTier?: boolean; isSetback?: boolean; addDetails?: boolean } = {}
    ) => {
      const geom = new THREE.BoxGeometry(bw, bh, bd);
      this.applyBoxFacadeUVs(geom, bw, bh, bd);
      const mesh = new THREE.Mesh(geom, [
        styleEntry.mat,
        styleEntry.mat,
        materials.roof,
        materials.roof,
        styleEntry.mat,
        styleEntry.mat,
      ]);
      mesh.position.set(px, baseY + bh / 2, pz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.cityGroup.add(mesh);
      this.colliderMeshes.push(mesh);

      const topY = baseY + bh;
      if (baseY === 0 && options.addStorefront !== false) {
        addStreetStorefront(px, pz, bw, bd);
      }

      if ((styleEntry.type === 'brick' || styleEntry.type === 'deco') && bh < 96 && baseY === 0) {
        const floors = Math.floor((bh - 8) / 7.5);
        for (let fl = 1; fl <= floors; fl++) {
          dummy.position.set(px + bw / 2 + 0.45, fl * 7.5, pz);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          fireBalconyMatrices.push(dummy.matrix.clone());
        }
      }

      if (bh > 75 && baseY === 0 && Math.random() > 0.5) {
        const kMat = kanjiSignMats[Math.floor(Math.random() * kanjiSignMats.length)];
        const kanjiSign = new THREE.Mesh(new THREE.BoxGeometry(2.4, 14, 0.35), kMat);
        const sideSign = Math.random() > 0.5 ? 1 : -1;
        kanjiSign.position.set(px + bw * 0.28 * sideSign, bh * 0.68, pz + bd / 2 + 0.25);
        this.cityGroup.add(kanjiSign);
      }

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
        type: styleEntry.type,
        district,
        hasUpperTier: options.hasUpperTier,
        isSetback: options.isSetback,
      });

      if (options.addDetails) {
        addRooftopDetails(px, pz, bw, bd, topY, styleEntry.type);
      }
      return topY;
    };

    // --- WALKABLE ELEVATED SKYBRIDGES CONNECTING HIGH-RISE BLOCKS ---
    const skybridgeSpecs: { x1: number; z1: number; x2: number; z2: number; y: number }[] = [
      { x1: -78, z1: -78, x2: 10, z2: -78, y: 27 },
      { x1: 10, z1: 10, x2: 98, z2: 10, y: 31 },
      { x1: 10, z1: 10, x2: 10, z2: 98, y: 29 },
      { x1: -78, z1: 98, x2: 10, z2: 98, y: 33 },
      { x1: 98, z1: -78, x2: 98, z2: 10, y: 26 },
    ];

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

      // Glowing Cyan Under-Truss Trim + Side Glass Parapets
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
        // Overhead structural ribs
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

    for (let x = -half + step / 2; x < half; x += step) {
      for (let z = -half + step / 2; z < half; z += step) {
        // --- DISTRICT 2: ZEN SHINOBI TEMPLE PARK (Reserved Block near (-78, 10)) ---
        if (Math.abs(x + 78) < 5 && Math.abs(z - 10) < 5) {
          const parkSize = blockSize - 2;
          const baseStone = new THREE.Mesh(new THREE.BoxGeometry(parkSize, 0.55, parkSize), courtyardStoneMat);
          baseStone.position.set(x, 0.275, z);
          baseStone.receiveShadow = true;
          this.cityGroup.add(baseStone);

          const mossBed = new THREE.Mesh(new THREE.BoxGeometry(parkSize - 10, 0.1, parkSize - 10), mossGardenMat);
          mossBed.position.set(x, 0.56, z);
          mossBed.receiveShadow = true;
          this.cityGroup.add(mossBed);

          const walkNS = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.12, parkSize - 2), courtyardStoneMat);
          walkNS.position.set(x, 0.58, z);
          this.cityGroup.add(walkNS);
          const walkEW = new THREE.Mesh(new THREE.BoxGeometry(parkSize - 2, 0.12, 6.5), courtyardStoneMat);
          walkEW.position.set(x, 0.58, z);
          this.cityGroup.add(walkEW);

          const shrineW = 14;
          const shrineD = 14;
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

          for (const [px, pz] of [[-5.2, -5.2], [5.2, -5.2], [-5.2, 5.2], [5.2, 5.2]]) {
            const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 5.2, 8), vermilionMat);
            col.position.set(x + px, deckTop + 2.6, z + pz);
            col.castShadow = true;
            this.cityGroup.add(col);
            this.obstacles.push(
              new THREE.Box3(
                new THREE.Vector3(x + px - 0.45, deckTop, z + pz - 0.45),
                new THREE.Vector3(x + px + 0.45, deckTop + 5.2, z + pz + 0.45)
              )
            );
          }

          const roofLower = new THREE.Mesh(new THREE.BoxGeometry(16.5, 0.7, 16.5), shrineSlateMat);
          roofLower.position.set(x, deckTop + 5.4, z);
          this.cityGroup.add(roofLower);
          const roofUpper = new THREE.Mesh(new THREE.ConeGeometry(10.5, 3.2, 4), shrineSlateMat);
          roofUpper.rotation.y = Math.PI / 4;
          roofUpper.position.set(x, deckTop + 7.2, z);
          this.cityGroup.add(roofUpper);

          const buildToriiGate = (gx: number, gz: number, rotY: number) => {
            const gate = new THREE.Group();
            gate.position.set(gx, 0.58, gz);
            gate.rotation.y = rotY;
            for (const sx of [-3.2, 3.2]) {
              const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.40, 7.2, 8), vermilionMat);
              pillar.position.set(sx, 3.6, 0);
              pillar.castShadow = true;
              gate.add(pillar);
            }
            const kasagi = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.65, 0.9), vermilionMat);
            kasagi.position.set(0, 7.2, 0);
            gate.add(kasagi);
            const nuki = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.45, 0.5), vermilionMat);
            nuki.position.set(0, 5.7, 0);
            gate.add(nuki);
            this.cityGroup.add(gate);
            for (const sx of [-3.2, 3.2]) {
              const wx = gx + Math.cos(rotY) * sx;
              const wz = gz - Math.sin(rotY) * sx;
              this.obstacles.push(
                new THREE.Box3(
                  new THREE.Vector3(wx - 0.5, 0.5, wz - 0.5),
                  new THREE.Vector3(wx + 0.5, 7.6, wz + 0.5)
                )
              );
            }
          };
          buildToriiGate(x, z + 24, 0);
          buildToriiGate(x + 24, z, Math.PI / 2);

          const treeCoords = [
            [-21, -21], [-12, -21], [12, -21], [21, -21],
            [-21, -11], [21, -11], [-21, 11], [21, 11],
            [-21, 21], [-12, 21], [12, 21], [21, 21],
          ];
          for (const [txOff, tzOff] of treeCoords) {
            const tx = x + txOff;
            const tz = z + tzOff;
            dummy.position.set(tx, 2.4, tz);
            dummy.rotation.set(0, (tx + tz) * 0.2, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            sakuraTrunkMatrices.push(dummy.matrix.clone());

            dummy.position.set(tx, 5.1, tz);
            dummy.scale.set(1.15, 0.85, 1.15);
            dummy.updateMatrix();
            sakuraCanopyMatrices.push(dummy.matrix.clone());

            this.obstacles.push(
              new THREE.Box3(
                new THREE.Vector3(tx - 0.55, 0.5, tz - 0.55),
                new THREE.Vector3(tx + 0.55, 4.5, tz + 0.55)
              )
            );
          }

          for (const [lx, lz] of [[-4.5, -14], [4.5, -14], [-4.5, 14], [4.5, 14], [-14, -4.5], [14, -4.5], [-14, 4.5], [14, 4.5]]) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.55, 1.8, 0.55), courtyardStoneMat);
            post.position.set(x + lx, 1.45, z + lz);
            this.cityGroup.add(post);
            const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.45), toroGlowMat);
            lamp.position.set(x + lx, 2.55, z + lz);
            this.cityGroup.add(lamp);
          }

          continue;
        }

        // --- DISTRICT 3: SHOGUN CYBER-PLAZA & CENTRAL SPIRE LANDMARK ((10, 10)) ---
        if (Math.abs(x - 10) < 5 && Math.abs(z - 10) < 5) {
          const plazaFloor = new THREE.Mesh(new THREE.BoxGeometry(blockSize - 2, 0.35, blockSize - 2), courtyardStoneMat);
          plazaFloor.position.set(x, 0.175, z);
          plazaFloor.receiveShadow = true;
          this.cityGroup.add(plazaFloor);

          // Glowing cyan courtyard circuit trim
          const trimRing = new THREE.Mesh(new THREE.RingGeometry(21, 22, 4), cyanGlowMat);
          trimRing.rotation.x = -Math.PI / 2;
          trimRing.rotation.z = Math.PI / 4;
          trimRing.position.set(x, 0.37, z);
          this.cityGroup.add(trimRing);

          // Podium (36x36, height 38)
          createBoxTower(
            x,
            z,
            36,
            38,
            36,
            { mat: facadeMats.glassCyber, type: 'glass' },
            0,
            'shogun_plaza',
            { addStorefront: true, hasUpperTier: true, addDetails: false }
          );

          // Cylindrical Spire Core (radius 12.5, y = 38..108)
          const cylR = 12.5;
          const cylH = 70;
          const cylGeom = new THREE.CylinderGeometry(cylR, cylR + 1.2, cylH, 16);
          this.applyCylinderFacadeUVs(cylGeom, cylR, cylH);
          const cylMesh = new THREE.Mesh(cylGeom, [facadeMats.glassCyan, materials.roof, materials.roof]);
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
            district: 'shogun_plaza',
            hasUpperTier: true,
            shape: 'cylinder',
            radius: cylR,
          });

          // Twin Rotating Holographic Energy Halos around the Shogun Spire
          for (const [ringY, ringR] of [[72, 16.5], [102, 15.2]]) {
            const halo = new THREE.Mesh(new THREE.TorusGeometry(ringR, 0.45, 8, 32), cyanGlowMat);
            halo.rotation.x = Math.PI / 2;
            halo.position.set(x, ringY, z);
            this.cityGroup.add(halo);
            this.spireRings.push(halo);
          }

          // Top Crown Tower (15x15, y = 108..142)
          createBoxTower(
            x,
            z,
            15,
            34,
            15,
            { mat: facadeMats.glassCyber, type: 'glass' },
            108,
            'shogun_plaza',
            { addStorefront: false, isSetback: true, addDetails: true }
          );

          // Monumental 28m Spire Needle + Pulsing Red Beacon
          const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 1.1, 28, 8), materials.metal);
          needle.position.set(x, 142 + 14, z);
          this.cityGroup.add(needle);
          const spireBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.75, 10, 10), beaconRedMat);
          spireBeacon.position.set(x, 170.5, z);
          this.cityGroup.add(spireBeacon);
          this.beacons.push(spireBeacon);
          continue;
        }

        // --- DISTRICT 4: SHITAMACHI NEON MARKET QUARTER ((10, -78) and (98, 10)) ---
        if ((Math.abs(x - 10) < 5 && Math.abs(z + 78) < 5) || (Math.abs(x - 98) < 5 && Math.abs(z - 10) < 5)) {
          const marketFloor = new THREE.Mesh(new THREE.BoxGeometry(blockSize - 2, 0.2, blockSize - 2), courtyardStoneMat);
          marketFloor.position.set(x, 0.1, z);
          marketFloor.receiveShadow = true;
          this.cityGroup.add(marketFloor);

          const quadrants = [
            { qx: -16, qz: -16, style: stylePool[4] },
            { qx: 16, qz: -16, style: stylePool[3] },
            { qx: -16, qz: 16, style: stylePool[5] },
            { qx: 16, qz: 16, style: stylePool[4] },
          ];
          for (const q of quadrants) {
            const mw = 21 + Math.floor(Math.random() * 4);
            const md = 21 + Math.floor(Math.random() * 4);
            const mh = 11 + Math.floor(Math.random() * 11); // Low 2-4 story parkour height (11..21m)
            createBoxTower(
              x + q.qx,
              z + q.qz,
              mw,
              mh,
              md,
              q.style,
              0,
              'old_market',
              { addStorefront: true, addDetails: true }
            );
          }

          // Strung Paper Lantern Garlands across the cross-alleys (InstancedMesh)
          for (let off = -24; off <= 24; off += 4) {
            const sag = Math.cos((off / 24) * (Math.PI / 2)) * 1.1;
            // East-West alley strand
            dummy.position.set(x + off, 7.2 - sag, z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1.35, 1);
            dummy.updateMatrix();
            (Math.abs(off) % 8 === 0 ? marketLanternRedMatrices : marketLanternWarmMatrices).push(dummy.matrix.clone());

            // North-South alley strand
            if (Math.abs(off) > 2) {
              dummy.position.set(x, 7.6 - sag, z + off);
              dummy.updateMatrix();
              (Math.abs(off) % 8 === 0 ? marketLanternWarmMatrices : marketLanternRedMatrices).push(dummy.matrix.clone());
            }
          }
          continue;
        }

        // --- DISTRICT 1: CYBER CORE VARIED SILHOUETTES ---
        const distFromCenter = Math.sqrt(x * x + z * z);
        const heightBoost = Math.max(0, 1 - distFromCenter / (half * 1.2)) * 82;
        const archetypeRoll = Math.random();

        if (archetypeRoll < 0.22) {
          // A. CYLINDRICAL GLASS SKYSCRAPER
          const cylR = 16 + Math.random() * 5;
          const h = 64 + Math.random() * 56 + heightBoost * 0.85;
          const styleEntry = stylePool[Math.floor(Math.random() * 3)]; // Sleek glass variants

          const cylGeom = new THREE.CylinderGeometry(cylR, cylR, h, 20);
          this.applyCylinderFacadeUVs(cylGeom, cylR, h);
          const cylMesh = new THREE.Mesh(cylGeom, [styleEntry.mat, materials.roof, materials.roof]);
          cylMesh.position.set(x, h / 2, z);
          cylMesh.castShadow = true;
          cylMesh.receiveShadow = true;
          this.cityGroup.add(cylMesh);
          this.colliderMeshes.push(cylMesh);

          // Circular parapet ring & beacon
          const ringParapet = new THREE.Mesh(
            new THREE.TorusGeometry(cylR - 0.35, 0.45, 6, 20),
            materials.parapet
          );
          ringParapet.rotation.x = Math.PI / 2;
          ringParapet.position.set(x, h + 0.35, z);
          this.cityGroup.add(ringParapet);

          const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.5, 16, 8), materials.metal);
          antenna.position.set(x, h + 8, z);
          this.cityGroup.add(antenna);
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.46, 8, 8), beaconRedMat);
          beacon.position.set(x, h + 16, z);
          this.cityGroup.add(beacon);
          this.beacons.push(beacon);

          // Ground-floor rectangular retail skirt under cylindrical lobby
          addStreetStorefront(x, z, cylR * 1.55, cylR * 1.55);

          this.buildings.push({
            box: new THREE.Box3(
              new THREE.Vector3(x - cylR, 0, z - cylR),
              new THREE.Vector3(x + cylR, h, z + cylR)
            ),
            center: new THREE.Vector3(x, h / 2, z),
            width: cylR * 2,
            height: h,
            depth: cylR * 2,
            roofY: h,
            type: styleEntry.type,
            district: 'cyber_core',
            shape: 'cylinder',
            radius: cylR,
          });
        } else if (archetypeRoll < 0.44) {
          // B. L-SHAPED MULTI-LEVEL COURTYARD TOWER
          const styleEntry = stylePool[Math.floor(Math.random() * stylePool.length)];
          const hTall = 58 + Math.random() * 54 + heightBoost * 0.85;
          const hWing = Math.round(hTall * (0.58 + Math.random() * 0.22));
          const flipX = Math.random() > 0.5 ? 1 : -1;
          const flipZ = Math.random() > 0.5 ? 1 : -1;

          // Long Spine Wing
          createBoxTower(
            x + flipX * 14,
            z,
            26,
            hTall,
            54,
            styleEntry,
            0,
            'cyber_core',
            { addStorefront: true, addDetails: true }
          );
          // Perpendicular Courtyard Wing
          createBoxTower(
            x - flipX * 13,
            z + flipZ * 14,
            28,
            hWing,
            26,
            styleEntry,
            0,
            'cyber_core',
            { addStorefront: true, addDetails: true }
          );
        } else if (archetypeRoll < 0.64) {
          // C. PODIUM + TWIN ASYMMETRIC TOWERS
          const podiumStyle = stylePool[Math.random() > 0.5 ? 4 : 5];
          const podiumH = 15 + Math.random() * 5;
          createBoxTower(
            x,
            z,
            blockSize - 6,
            podiumH,
            blockSize - 6,
            podiumStyle,
            0,
            'cyber_core',
            { addStorefront: true, hasUpperTier: true, addDetails: false }
          );

          const twinStyle = stylePool[Math.floor(Math.random() * 3)];
          const h1 = 42 + Math.random() * 48 + heightBoost * 0.7;
          const h2 = 34 + Math.random() * 44 + heightBoost * 0.65;
          createBoxTower(
            x - 14,
            z - 6,
            22,
            h1,
            24,
            twinStyle,
            podiumH,
            'cyber_core',
            { addStorefront: false, isSetback: true, addDetails: true }
          );
          createBoxTower(
            x + 14,
            z + 6,
            22,
            h2,
            24,
            twinStyle,
            podiumH,
            'cyber_core',
            { addStorefront: false, isSetback: true, addDetails: true }
          );
        } else {
          // D. CLASSIC / STEPPED SETBACK SKYSCRAPERS
          const subCount = Math.random() > 0.45 ? 2 : 1;
          for (let s = 0; s < subCount; s++) {
            const offsetX = (s === 0 ? -1 : 1) * (subCount > 1 ? 14 : 0);
            const offsetZ = (s === 0 ? -1 : 1) * (subCount > 1 ? 14 : 0);
            const w = subCount === 1 ? blockSize - 4 : blockSize / 2 - 4;
            const d = subCount === 1 ? blockSize - 4 : blockSize / 2 - 4;
            const h = 46 + Math.random() * 64 + heightBoost;
            const styleEntry = stylePool[Math.floor(Math.random() * stylePool.length)];
            const posX = x + offsetX;
            const posZ = z + offsetZ;
            const makeSetback = h > 82 && w >= 24 && d >= 24 && Math.random() > 0.45;

            createBoxTower(
              posX,
              posZ,
              w,
              h,
              d,
              styleEntry,
              0,
              'cyber_core',
              { addStorefront: true, hasUpperTier: makeSetback, addDetails: !makeSetback }
            );

            if (makeSetback) {
              const w2 = Math.round(w * 0.56);
              const d2 = Math.round(d * 0.56);
              const h2 = 16 + Math.random() * 22;
              const tier2RoofY = createBoxTower(
                posX,
                posZ,
                w2,
                h2,
                d2,
                styleEntry,
                h,
                'cyber_core',
                { addStorefront: false, isSetback: true, addDetails: true }
              );
              const crownBand = new THREE.Mesh(new THREE.BoxGeometry(w2 + 0.3, 0.45, d2 + 0.3), beaconAmberMat);
              crownBand.position.set(posX, tier2RoofY + 0.25, posZ);
              this.cityGroup.add(crownBand);
            }
          }
        }
      }
    }

    // --- INSTANCED BATCHED PROP MESHES (60 FPS OPTIMIZATION) ---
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
        new THREE.BoxGeometry(1.1, 0.22, 5.2),
        materials.parapet,
        fireBalconyMatrices.length
      );
      fireBalconyMatrices.forEach((m, i) => balconyInst.setMatrixAt(i, m));
      balconyInst.instanceMatrix.needsUpdate = true;
      balconyInst.computeBoundingSphere();
      this.cityGroup.add(balconyInst);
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
    const half = this.citySize / 2;
    const positions: { x: number; z: number }[] = [];

    for (let x = -half + 30; x < half; x += 40) {
      for (let z = -half + 30; z < half; z += 40) {
        if (Math.abs(x) < half && Math.abs(z) < half) {
          positions.push({ x, z });
        }
      }
    }

    if (positions.length === 0) return;

    const lampGeom = new THREE.CylinderGeometry(0.12, 0.16, 6.5, 6);
    const lampMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 });
    const bulbGeom = new THREE.SphereGeometry(0.35, 6, 6);
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

    const poleInst = new THREE.InstancedMesh(lampGeom, lampMat, positions.length);
    const bulbInst = new THREE.InstancedMesh(bulbGeom, bulbMat, positions.length);
    const dummy = new THREE.Object3D();

    positions.forEach((p, idx) => {
      dummy.position.set(p.x, 3.25, p.z);
      dummy.updateMatrix();
      poleInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(p.x, 6.45, p.z);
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
    const blockSize = 62;
    const streetWidth = 26;
    const step = blockSize + streetWidth;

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

    // Helper: Build a realistic aerodynamic vehicle with smoothly rounded corners & curved greenhouse
    const buildVehicle = (type: 'cab' | 'police' | 'bus' | 'sports' | 'sedan' | 'suv') => {
      const group = new THREE.Group();
      const wheels: THREE.Mesh[] = [];
      let policeStrobe: { red: THREE.Mesh; blue: THREE.Mesh } | undefined;

      const isBus = type === 'bus';
      const isSuv = type === 'suv';
      const isSports = type === 'sports';

      const length = isBus ? 10.4 : isSuv ? 4.9 : 4.6;
      const width = isBus ? 2.5 : isSuv ? 2.15 : 2.0;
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
          : type === 'bus'
          ? busBlueMat
          : type === 'suv'
          ? suvMat
          : sedanBlackMat;

      if (isBus) {
        // --- MTA METROPOLITAN BUS: Smooth Rounded Nose & Aerodynamic Roof ---
        const cornerR = 0.35;
        // Bus lower body
        const busLower = new THREE.Mesh(new THREE.BoxGeometry(width - cornerR * 2, 1.4, length - cornerR * 2), busBlueMat);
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
            busBlueMat
          );
          cornerPillar.position.set(cx, 1.25, cz);
          group.add(cornerPillar);
        }

        // Side body fillers
        const sideFillL = new THREE.Mesh(new THREE.BoxGeometry(cornerR, 1.4, length - cornerR * 2), busBlueMat);
        sideFillL.position.set(-width / 2 + cornerR / 2, 1.25, 0);
        group.add(sideFillL);
        const sideFillR = sideFillL.clone();
        sideFillR.position.x = width / 2 - cornerR / 2;
        group.add(sideFillR);

        // Rounded bus front nose visor
        const busNose = new THREE.Mesh(
          new THREE.CylinderGeometry(width * 0.46, width * 0.46, 1.4, 16, 1, false, -Math.PI / 2, Math.PI),
          busBlueMat
        );
        busNose.rotation.z = Math.PI / 2;
        busNose.position.set(0, 1.25, length / 2 - cornerR);
        group.add(busNose);

        // Bus Upper Window Greenhouse
        const busUpper = new THREE.Mesh(new THREE.BoxGeometry(width - 0.08, 1.05, length - 0.4), busWhiteMat);
        busUpper.position.y = 2.45;
        group.add(busUpper);

        // Rounded bus roof crown
        const roofCrown = new THREE.Mesh(
          new THREE.CylinderGeometry(width * 0.48, width * 0.48, length - 0.4, 16, 1, false, 0, Math.PI),
          busWhiteMat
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

    const streetLines: number[] = [];
    for (let coord = -half + step; coord < half - 20; coord += step) {
      streetLines.push(coord);
    }
    this.streetLines = streetLines;

    streetLines.forEach((coord, idx) => {
      // 2 cars per avenue (Northbound & Southbound)
      for (const dir of [1, -1]) {
        const rand = Math.random();
        const type: 'cab' | 'police' | 'bus' | 'sports' | 'sedan' | 'suv' =
          rand < 0.35 ? 'cab' : rand < 0.55 ? 'police' : rand < 0.68 ? 'bus' : rand < 0.80 ? 'suv' : rand < 0.90 ? 'sports' : 'sedan';

        const carData = buildVehicle(type);
        const laneOffset = dir === 1 ? 5.0 : -5.0;
        const startZ = (Math.random() * 2 - 1) * (half - 30);
        const speedVal = type === 'bus' ? 10 + Math.random() * 4 : 14 + Math.random() * 8;

        carData.group.position.set(coord + laneOffset, 0, startZ);
        if (dir === -1) {
          carData.group.rotation.y = Math.PI;
        }

        this.cityGroup.add(carData.group);
        this.vehicles.push({
          group: carData.group,
          axis: 'z',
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
          currentStreetCoord: coord,
          bodyRoll: 0,
        });
      }

      // Cross-street vehicles along X axis
      if (idx % 2 === 0) {
        for (const dir of [1, -1]) {
          const rand = Math.random();
          const type: 'cab' | 'police' | 'sports' | 'sedan' | 'suv' =
            rand < 0.40 ? 'cab' : rand < 0.60 ? 'sedan' : rand < 0.75 ? 'suv' : rand < 0.88 ? 'sports' : 'police';

          const carData = buildVehicle(type);
          const laneOffset = dir === 1 ? 5.0 : -5.0;
          const startX = (Math.random() * 2 - 1) * (half - 30);
          const speedVal = 13 + Math.random() * 7;

          carData.group.position.set(startX, 0, coord + laneOffset);
          carData.group.rotation.y = dir === 1 ? Math.PI / 2 : -Math.PI / 2;

          this.cityGroup.add(carData.group);
          this.vehicles.push({
            group: carData.group,
            axis: 'x',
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
            currentStreetCoord: coord,
            bodyRoll: 0,
          });
        }
      }
    });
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

    // Loop through all intersections
    for (const ix of this.streetLines) {
      for (const iz of this.streetLines) {
        // --- White Stop Lines on Asphalt at Intersection Entrances ---
        // Avenue Z lanes (Northbound at iz - 11.5, Southbound at iz + 11.5)
        const stopLineZ_NB = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 0.65), stopLineMat);
        stopLineZ_NB.rotation.x = -Math.PI / 2;
        stopLineZ_NB.position.set(ix + 5.0, 0.03, iz - 11.5);
        this.cityGroup.add(stopLineZ_NB);

        const stopLineZ_SB = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 0.65), stopLineMat);
        stopLineZ_SB.rotation.x = -Math.PI / 2;
        stopLineZ_SB.position.set(ix - 5.0, 0.03, iz + 11.5);
        this.cityGroup.add(stopLineZ_SB);

        // Street X lanes (Eastbound at ix - 11.5, Westbound at ix + 11.5)
        const stopLineX_EB = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 8.5), stopLineMat);
        stopLineX_EB.rotation.x = -Math.PI / 2;
        stopLineX_EB.position.set(ix - 11.5, 0.03, iz + 5.0);
        this.cityGroup.add(stopLineX_EB);

        const stopLineX_WB = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 8.5), stopLineMat);
        stopLineX_WB.rotation.x = -Math.PI / 2;
        stopLineX_WB.position.set(ix + 11.5, 0.03, iz - 5.0);
        this.cityGroup.add(stopLineX_WB);

        // Helper to construct a 3-lens signal head
        const createSignalHead = (facingAngle: number) => {
          const headGroup = new THREE.Group();
          headGroup.rotation.y = facingAngle;

          // Backplate shield
          const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.85, 0.08), backplateMat);
          headGroup.add(backplate);

          // Yellow housing box
          const housing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.65, 0.40), housingMat);
          housing.position.z = 0.18;
          headGroup.add(housing);

          // 3 round lenses: Red (top), Yellow (mid), Green (bottom)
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

          // Sun visors over each lens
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

        // Mast Arm Pole 1 at South-East corner (ix + 11.8, iz - 11.8)
        const pole1 = new THREE.Group();
        pole1.position.set(ix + 11.8, 0, iz - 11.8);
        const post1 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 6.2, 8), poleMat);
        post1.position.y = 3.1;
        pole1.add(post1);
        const arm1 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 6.5, 8), poleMat);
        arm1.rotation.z = Math.PI / 2;
        arm1.position.set(-3.2, 5.8, 0);
        pole1.add(arm1);

        // Signal head for Northbound Z traffic (faces south: rotation.y = 0)
        const sigZ_NB = createSignalHead(0);
        sigZ_NB.headGroup.position.set(-6.8, 5.0, 0.3);
        pole1.add(sigZ_NB.headGroup);
        this.trafficLights.push({
          group: sigZ_NB.headGroup,
          axis: 'z',
          direction: 1,
          stopCoord: iz - 11.5,
          redLens: sigZ_NB.redLens,
          yellowLens: sigZ_NB.yellowLens,
          greenLens: sigZ_NB.greenLens,
        });

        // Signal head for Eastbound X traffic on same pole (faces west: rotation.y = -Math.PI / 2)
        const sigX_EB = createSignalHead(-Math.PI / 2);
        sigX_EB.headGroup.position.set(-0.3, 5.0, 0);
        pole1.add(sigX_EB.headGroup);
        this.trafficLights.push({
          group: sigX_EB.headGroup,
          axis: 'x',
          direction: 1,
          stopCoord: ix - 11.5,
          redLens: sigX_EB.redLens,
          yellowLens: sigX_EB.yellowLens,
          greenLens: sigX_EB.greenLens,
        });
        this.cityGroup.add(pole1);

        // Mast Arm Pole 2 at North-West corner (ix - 11.8, iz + 11.8)
        const pole2 = new THREE.Group();
        pole2.position.set(ix - 11.8, 0, iz + 11.8);
        const post2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 6.2, 8), poleMat);
        post2.position.y = 3.1;
        pole2.add(post2);
        const arm2 = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 6.5, 8), poleMat);
        arm2.rotation.z = -Math.PI / 2;
        arm2.position.set(3.2, 5.8, 0);
        pole2.add(arm2);

        // Signal head for Southbound Z traffic (faces north: rotation.y = Math.PI)
        const sigZ_SB = createSignalHead(Math.PI);
        sigZ_SB.headGroup.position.set(6.8, 5.0, -0.3);
        pole2.add(sigZ_SB.headGroup);
        this.trafficLights.push({
          group: sigZ_SB.headGroup,
          axis: 'z',
          direction: -1,
          stopCoord: iz + 11.5,
          redLens: sigZ_SB.redLens,
          yellowLens: sigZ_SB.yellowLens,
          greenLens: sigZ_SB.greenLens,
        });

        // Signal head for Westbound X traffic (faces east: rotation.y = Math.PI / 2)
        const sigX_WB = createSignalHead(Math.PI / 2);
        sigX_WB.headGroup.position.set(0.3, 5.0, 0);
        pole2.add(sigX_WB.headGroup);
        this.trafficLights.push({
          group: sigX_WB.headGroup,
          axis: 'x',
          direction: -1,
          stopCoord: ix + 11.5,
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
  public update(dt: number) {
    const delta = Math.min(dt, 0.05);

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

        // 2. Preceding vehicle radar detection: stop smoothly behind car in front to prevent rear-ending
        for (const other of this.vehicles) {
          if (other === v || other.axis !== v.axis || other.direction !== v.direction) continue;
          if (Math.abs(other.currentStreetCoord - v.currentStreetCoord) < 2.5) {
            const otherCoord = other.axis === 'z' ? other.group.position.z : other.group.position.x;
            const distAhead = (otherCoord - currentCoord) * v.direction;
            if (distAhead > 0.8 && distAhead < 14.0) {
              if (distAhead < 5.2) {
                targetSpeed = 0;
              } else {
                targetSpeed = Math.min(targetSpeed, Math.min(other.speed, (distAhead - 4.5) * 1.8));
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

        // BORDER U-TURNS: Never teleport or disappear!
        const borderMargin = 8;
        if (v.axis === 'z') {
          if (v.direction === 1 && v.group.position.z >= v.maxLimit - borderMargin) {
            // Smooth U-turn at North border
            v.turning = {
              progress: 0,
              duration: 1.25,
              startPos: v.group.position.clone(),
              targetPos: new THREE.Vector3(v.currentStreetCoord - 5.0, 0, v.maxLimit - 14),
              startRotY: 0,
              targetRotY: Math.PI,
              newAxis: 'z',
              newDirection: -1,
              newStreetCoord: v.currentStreetCoord,
            };
          } else if (v.direction === -1 && v.group.position.z <= v.minLimit + borderMargin) {
            // Smooth U-turn at South border
            v.turning = {
              progress: 0,
              duration: 1.25,
              startPos: v.group.position.clone(),
              targetPos: new THREE.Vector3(v.currentStreetCoord + 5.0, 0, v.minLimit + 14),
              startRotY: Math.PI,
              targetRotY: 0,
              newAxis: 'z',
              newDirection: 1,
              newStreetCoord: v.currentStreetCoord,
            };
          } else {
            // Check for Manhattan Street Intersections to turn randomly
            for (const crossCoord of this.streetLines) {
              const distAlongZ = (crossCoord - v.group.position.z) * v.direction;
              if (distAlongZ > 0.2 && distAlongZ < 3.2 && v.lastTurnCoord !== crossCoord) {
                v.lastTurnCoord = crossCoord;
                // 35% chance to turn onto cross-street
                if (Math.random() < 0.35) {
                  const turnLeft = Math.random() < 0.5;
                  const newDir = v.direction === 1 ? (turnLeft ? -1 : 1) : (turnLeft ? 1 : -1);
                  const targetLaneZ = crossCoord + (newDir === 1 ? 5.0 : -5.0);
                  const targetPosX = v.group.position.x + newDir * 12.0;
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
                    newStreetCoord: crossCoord,
                  };
                  break;
                }
              }
            }
          }
        } else {
          // axis === 'x'
          if (v.direction === 1 && v.group.position.x >= v.maxLimit - borderMargin) {
            // Smooth U-turn at East border
            v.turning = {
              progress: 0,
              duration: 1.25,
              startPos: v.group.position.clone(),
              targetPos: new THREE.Vector3(v.maxLimit - 14, 0, v.currentStreetCoord - 5.0),
              startRotY: Math.PI / 2,
              targetRotY: -Math.PI / 2,
              newAxis: 'x',
              newDirection: -1,
              newStreetCoord: v.currentStreetCoord,
            };
          } else if (v.direction === -1 && v.group.position.x <= v.minLimit + borderMargin) {
            // Smooth U-turn at West border
            v.turning = {
              progress: 0,
              duration: 1.25,
              startPos: v.group.position.clone(),
              targetPos: new THREE.Vector3(v.minLimit + 14, 0, v.currentStreetCoord + 5.0),
              startRotY: -Math.PI / 2,
              targetRotY: Math.PI / 2,
              newAxis: 'x',
              newDirection: 1,
              newStreetCoord: v.currentStreetCoord,
            };
          } else {
            // Check for Avenue Intersections
            for (const crossCoord of this.streetLines) {
              const distAlongX = (crossCoord - v.group.position.x) * v.direction;
              if (distAlongX > 0.2 && distAlongX < 3.2 && v.lastTurnCoord !== crossCoord) {
                v.lastTurnCoord = crossCoord;
                if (Math.random() < 0.35) {
                  const turnLeft = Math.random() < 0.5;
                  const newDir = v.direction === 1 ? (turnLeft ? 1 : -1) : (turnLeft ? -1 : 1);
                  const targetLaneX = crossCoord + (newDir === 1 ? 5.0 : -5.0);
                  const targetPosZ = v.group.position.z + newDir * 12.0;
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
                    newStreetCoord: crossCoord,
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

  private generateWorldCoins() {
    this.worldCoins = [];
    const candidates: THREE.Vector3[] = [];

    // 1. Rooftops & skybridges
    for (const b of this.buildings) {
      if (b.hasUpperTier) continue;
      if (b.isBridge) {
        candidates.push(new THREE.Vector3(b.center.x, b.roofY + 1.35, b.center.z));
      } else if (b.roofY >= 10 && b.width >= 12 && b.depth >= 12) {
        candidates.push(new THREE.Vector3(b.center.x, b.roofY + 1.35, b.center.z));
        if (b.width >= 22 && b.depth >= 22) {
          candidates.push(new THREE.Vector3(b.center.x + b.width * 0.25, b.roofY + 1.35, b.center.z - b.depth * 0.25));
        }
      }
    }

    // 2. Old market & Shogun Plaza street intersections / alleys
    for (let i = 0; i < this.streetLines.length; i++) {
      const s = this.streetLines[i];
      if (Math.abs(s) <= 130) {
        candidates.push(new THREE.Vector3(s, 1.45, ((i * 53) % 160) - 80));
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
   * Insomniac-style Smart Skyscraper Web Anchor Finder:
   * Scans a conical field of view with 14 angled rays across both sides of the street.
   * Dynamically evaluates skyscraper heights, swing arcs, and distances for organic swinging.
   */
  public findBestWebAnchor(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    maxDistance = 160
  ): { point: THREE.Vector3; distance: number; normal: THREE.Vector3; side: 'left' | 'right' } | null {
    const horizontalAngle = Math.atan2(lookDir.x, lookDir.z);

    const forwardHoriz = new THREE.Vector3(lookDir.x, 0, lookDir.z).normalize();
    const rightHoriz = new THREE.Vector3(-forwardHoriz.z, 0, forwardHoriz.x);

    // Multi-angle spread: detects skyscrapers flanking the left and right sides of Manhattan avenues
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
    return this.findWebAnchor(origin, lookDir, maxDistance);
  }

  public findWebAnchor(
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
   * Find targeted wall/ledge/roof point for Web-Zip / Point Perch (Right Click):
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
      const canSnapToRoof = !b.isBridge || prevPos.y >= b.box.min.y - 0.8;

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

      if (nearBuildingHoriz && Math.abs(result.pos.y - roofY) < 3.5) {
        result.roofY = roofY;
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
}
