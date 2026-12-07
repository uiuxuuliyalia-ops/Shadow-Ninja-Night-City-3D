/**
 * MocapNinjaModel: 65-bone skeletal Shadow Ninja rig (Ninja 2.0) built on top of
 * the meshopt-compressed glTF character skeleton + 27 motion-captured clips,
 * dynamically re-skinned with 1024px tactical fabric/normal/roughness PBR maps,
 * form-fitting stitched balaclava, lifelike blinking eyes, contoured menpo mask,
 * sculpted leather harness straps, buckles, anatomical plates, spring scarf,
 * phase-synced locomotion blending, and post-mixer procedural IK stabilization.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { EnemyWeaponType } from '../types/pgf';
import { SecondOrderSpring, computeHeadLookAngles } from './BiomechanicsIK';
import {
  alignGlTFBladeToHasuji,
  createEmptyKenjutsuPose,
  evaluateKenjutsuHolsterPose,
  evaluateKenjutsuIdlePose,
  evaluateKenjutsuRipostePose,
  evaluateKenjutsuStrikePose,
  solveGlTFDirectJointArm,
  solveGlTFUpperLimbIK,
  type BoneCharRotator,
  type KenjutsuPoseFrame,
  type KenjutsuStance,
} from './KenjutsuKinematics';
import type { NinjaBiomechanicsContext, OutfitMode, SuitType } from './ClassicNinjaModel';

export const DEBUG_KENJUTSU = false;

export interface KenjutsuDebugReport {
  active: boolean;
  kW: number;
  targetReachable: boolean;
  wristError: number;
  elbowBendRad: number;
  elbowPoleDot: number;
  bladeTipDot: number;
  clavicleLiftActive: boolean;
  leftArmIndependent: boolean;
  fingerGripPreserved: boolean;
  normalGaitIntact: boolean;
  noPostStage3Overwrite: boolean;
}

export function setDebugKenjutsu(enabled: boolean): void {
  (globalThis as { __DEBUG_KENJUTSU?: boolean }).__DEBUG_KENJUTSU = enabled;
}

export function isDebugKenjutsuActive(): boolean {
  return DEBUG_KENJUTSU || Boolean((globalThis as { __DEBUG_KENJUTSU?: boolean }).__DEBUG_KENJUTSU);
}

interface LoadedHeroAssets {
  heroScene: THREE.Group;
  clips: THREE.AnimationClip[];
  sourceAlbedoImg: CanvasImageSource | null;
  sourceNormalImg: CanvasImageSource | null;
  sourceOrmImg: CanvasImageSource | null;
}

interface SuitBodyTextureSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

let cachedAssetsPromise: Promise<LoadedHeroAssets> | null = null;
const cachedSuitTextureSets = new Map<string, SuitBodyTextureSet>();
let sharedFabricNormalTex: THREE.CanvasTexture | null = null;
let sharedLeatherNormalTex: THREE.CanvasTexture | null = null;
let sharedKevlarNormalTex: THREE.CanvasTexture | null = null;

function loadHeroAssetsOnce(): Promise<LoadedHeroAssets> {
  if (cachedAssetsPromise) return cachedAssetsPromise;

  cachedAssetsPromise = (async () => {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);

    const [heroGltf, animGltf] = await Promise.all([
      loader.loadAsync('/models/hero.glb'),
      loader.loadAsync('/models/anims.glb'),
    ]);

    const heroScene = heroGltf.scene;
    let sourceAlbedoImg: CanvasImageSource | null = null;
    let sourceNormalImg: CanvasImageSource | null = null;
    let sourceOrmImg: CanvasImageSource | null = null;

    heroScene.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const mesh = node as THREE.Mesh;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat?.map?.image && !sourceAlbedoImg) {
          sourceAlbedoImg = mat.map.image as CanvasImageSource;
        }
        if (mat?.normalMap?.image && !sourceNormalImg) {
          sourceNormalImg = mat.normalMap.image as CanvasImageSource;
        }
        if (mat?.roughnessMap?.image && !sourceOrmImg) {
          sourceOrmImg = mat.roughnessMap.image as CanvasImageSource;
        }
      }
    });

    // Remap clips strictly to valid target skeleton bones & scale pelvis root displacement
    const targetBones = new Set<string>();
    heroScene.traverse((n) => {
      if ((n as THREE.Bone).isBone) targetBones.add(n.name);
    });
    const sourcePelvis = animGltf.scene.getObjectByName('pelvis');
    const targetPelvis = heroScene.getObjectByName('pelvis');
    const pelvisRatio =
      sourcePelvis && targetPelvis && sourcePelvis.position.length() > 1e-6
        ? targetPelvis.position.length() / sourcePelvis.position.length()
        : 1;

    const clips = animGltf.animations.map((srcClip) => {
      const tracks: THREE.KeyframeTrack[] = [];
      for (const track of srcClip.tracks) {
        const dot = track.name.lastIndexOf('.');
        const srcBone = track.name.slice(0, dot);
        const shortBone = srcBone.replace(/_\d+$/, '');
        const bone = targetBones.has(srcBone)
          ? srcBone
          : targetBones.has(shortBone)
            ? shortBone
            : srcBone;
        if (bone === 'root') continue;

        const copy = track.clone();
        copy.name = bone + track.name.slice(dot);
        if (bone === 'pelvis' && track.name.endsWith('.position')) {
          for (let i = 0; i < copy.values.length; i++) {
            copy.values[i] *= pelvisRatio;
          }
        }
        tracks.push(copy);
      }
      return new THREE.AnimationClip(srcClip.name, srcClip.duration, tracks);
    });

    return { heroScene, clips, sourceAlbedoImg, sourceNormalImg, sourceOrmImg };
  })();

  return cachedAssetsPromise;
}

interface SuitPaletteConfig {
  primaryHex: number;
  secondaryHex: number;
  accentHex: number;
  visorHex: number;
  irisHex: number;
  scarfHex: number;
  crestCss: string;
  bodyTintRgb: [number, number, number];
  bodyAccentRgb: [number, number, number];
  metalness: number;
  roughness: number;
}

const SUIT_PALETTES: Record<SuitType, SuitPaletteConfig> = {
  shadow: {
    primaryHex: 0x0f172a,
    secondaryHex: 0x1e293b,
    accentHex: 0xdc2626,
    visorHex: 0xef4444,
    irisHex: 0xb91c1c,
    scarfHex: 0xdc2626,
    crestCss: '#dc2626',
    bodyTintRgb: [20, 25, 38],
    bodyAccentRgb: [196, 38, 48],
    metalness: 0.22,
    roughness: 0.48,
  },
  ronin: {
    primaryHex: 0x334155,
    secondaryHex: 0x1e293b,
    accentHex: 0xeab308,
    visorHex: 0x06b6d4,
    irisHex: 0x0ea5e9,
    scarfHex: 0x0284c7,
    crestCss: '#eab308',
    bodyTintRgb: [36, 44, 58],
    bodyAccentRgb: [224, 174, 24],
    metalness: 0.52,
    roughness: 0.38,
  },
  ghost: {
    primaryHex: 0xe2e8f0,
    secondaryHex: 0x475569,
    accentHex: 0x38bdf8,
    visorHex: 0x38bdf8,
    irisHex: 0x0284c7,
    scarfHex: 0x0284c7,
    crestCss: '#38bdf8',
    bodyTintRgb: [182, 195, 210],
    bodyAccentRgb: [56, 189, 248],
    metalness: 0.24,
    roughness: 0.36,
  },
  oni: {
    primaryHex: 0x7f1d1d,
    secondaryHex: 0x18181b,
    accentHex: 0xf59e0b,
    visorHex: 0xf97316,
    irisHex: 0xd97706,
    scarfHex: 0xb91c1c,
    crestCss: '#f59e0b',
    bodyTintRgb: [62, 19, 24],
    bodyAccentRgb: [245, 158, 11],
    metalness: 0.38,
    roughness: 0.38,
  },
  neon: {
    primaryHex: 0x1e1b4b,
    secondaryHex: 0x312e81,
    accentHex: 0x10b981,
    visorHex: 0x10b981,
    irisHex: 0x059669,
    scarfHex: 0xa855f7,
    crestCss: '#10b981',
    bodyTintRgb: [26, 22, 64],
    bodyAccentRgb: [16, 185, 129],
    metalness: 0.42,
    roughness: 0.4,
  },
};

function buildTileNormalTexture(
  kind: 'fabric' | 'leather' | 'kevlar',
  size = 256,
  repeat = 4
): THREE.CanvasTexture {
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const ctx = cvs.getContext('2d')!;
  const heights = new Float32Array(size * size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0.5;
      if (kind === 'fabric') {
        // Fine 2x2 diagonal twill weave + subtle micro-thread ripstop grid
        const twill = Math.sin(((x + y) / 4) * Math.PI * 2) * 0.18;
        const warp = Math.cos(((x - y) / 4) * Math.PI * 2) * 0.14;
        const ripstop = x % 32 < 2 || y % 32 < 2 ? 0.22 : 0;
        h = 0.5 + twill + warp + ripstop;
      } else if (kind === 'kevlar') {
        // Interlocking carbon-kevlar herringbone cells
        const cellX = (x >> 2) & 3;
        const cellY = (y >> 2) & 3;
        const parity = (cellX + cellY) & 1;
        const micro = parity === 0 ? Math.sin((x % 4) * 1.4) * 0.26 : Math.sin((y % 4) * 1.4) * 0.26;
        h = 0.5 + micro;
      } else {
        // Pebbled oiled tactical leather grain + stitched seam border
        const n1 = Math.sin(x * 0.43 + Math.cos(y * 0.37) * 2.1);
        const n2 = Math.cos(y * 0.51 - Math.sin(x * 0.31) * 1.9);
        const pebble = (n1 * n2) * 0.22;
        const edgeStitch =
          (x === 14 || x === size - 14) && (y % 12 < 6) ? 0.32 : 0;
        h = 0.5 + pebble + edgeStitch;
      }
      heights[y * size + x] = h;
    }
  }

  const img = ctx.createImageData(size, size);
  const d = img.data;
  const strength = kind === 'kevlar' ? 2.4 : kind === 'leather' ? 2.1 : 1.9;
  for (let y = 0; y < size; y++) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x++) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const dx = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dy = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      d[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      d[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      d[i + 2] = Math.round(((1 / len) * 0.5 + 0.5) * 255);
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(cvs);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

function getSharedFabricNormalTex(): THREE.CanvasTexture {
  if (!sharedFabricNormalTex) sharedFabricNormalTex = buildTileNormalTexture('fabric', 256, 4);
  return sharedFabricNormalTex;
}

function getSharedLeatherNormalTex(): THREE.CanvasTexture {
  if (!sharedLeatherNormalTex) sharedLeatherNormalTex = buildTileNormalTexture('leather', 256, 2);
  return sharedLeatherNormalTex;
}

function getSharedKevlarNormalTex(): THREE.CanvasTexture {
  if (!sharedKevlarNormalTex) sharedKevlarNormalTex = buildTileNormalTexture('kevlar', 256, 3);
  return sharedKevlarNormalTex;
}

function getShinobiBodyTextureSet(
  sourceImg: CanvasImageSource | null,
  sourceNormalImg: CanvasImageSource | null,
  sourceOrmImg: CanvasImageSource | null,
  suit: SuitType,
  outfit: OutfitMode
): SuitBodyTextureSet {
  const key = `${suit}_${outfit}`;
  const existing = cachedSuitTextureSets.get(key);
  if (existing) return existing;

  const pal = SUIT_PALETTES[suit];
  const size = 1024;
  const cvs = document.createElement('canvas');
  cvs.width = size;
  cvs.height = size;
  const ctx = cvs.getContext('2d')!;

  ctx.fillStyle = `rgb(${pal.bodyTintRgb[0]}, ${pal.bodyTintRgb[1]}, ${pal.bodyTintRgb[2]})`;
  ctx.fillRect(0, 0, size, size);

  if (sourceImg) {
    try {
      ctx.drawImage(sourceImg, 0, 0, size, size);
      const imgData = ctx.getImageData(0, 0, size, size);
      const d = imgData.data;
      const [tr, tg, tb] = pal.bodyTintRgb;
      const [ar, ag, ab] = pal.bodyAccentRgb;
      const isGhost = suit === 'ghost';
      const isHoodie = outfit === 'street_hoodie';

      for (let idx = 0; idx < d.length; idx += 4) {
        const lum = (0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2]) / 255;
        const px = (idx >> 2) % size;
        const py = ((idx >> 2) / size) | 0;

        // Tactical 2x2 ripstop twill + micro-kevlar diamond pattern + subtle fold shading
        const twill = ((px + py) & 3) === 0 ? 0.91 : (((px - py) & 7) === 0 ? 1.04 : 1.0);
        const ripstop = (px % 48 === 0 || py % 48 === 0) ? 0.87 : 1.0;
        const seamBand = (py % 128 < 2 || px % 256 === 128) ? 1 : 0;

        const baseShade = isGhost ? 0.62 + lum * 0.44 : isHoodie ? 0.40 + lum * 0.62 : 0.34 + lum * 0.68;
        const weave = twill * ripstop;

        let r = tr * baseShade * weave;
        let g = tg * baseShade * weave;
        let b = tb * baseShade * weave;

        // Dashed twin-needle contrast seam stitching
        if (seamBand && ((px + py) % 10 < 5)) {
          r = r * 0.55 + ar * 0.45;
          g = g * 0.55 + ag * 0.45;
          b = b * 0.55 + ab * 0.45;
        }

        d[idx] = Math.min(255, Math.max(0, Math.round(r)));
        d[idx + 1] = Math.min(255, Math.max(0, Math.round(g)));
        d[idx + 2] = Math.min(255, Math.max(0, Math.round(b)));
      }
      ctx.putImageData(imgData, 0, 0);
    } catch {
      // Fallback tint remains active
    }
  }

  // Crisp stitched panel lines + subtle tactical seam piping
  ctx.strokeStyle = `rgba(${pal.bodyAccentRgb[0]}, ${pal.bodyAccentRgb[1]}, ${pal.bodyAccentRgb[2]}, 0.34)`;
  ctx.lineWidth = 2;
  ctx.setLineDash([7, 5]);
  for (let y = 64; y < size; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  const map = new THREE.CanvasTexture(cvs);
  map.colorSpace = THREE.SRGBColorSpace;
  map.flipY = false;

  // Composite 1024px Normal Map: preserve hero_normal garment folds + inject micro-twill & seam bump
  const normCvs = document.createElement('canvas');
  normCvs.width = size;
  normCvs.height = size;
  const normCtx = normCvs.getContext('2d')!;
  normCtx.fillStyle = 'rgb(128, 128, 255)';
  normCtx.fillRect(0, 0, size, size);
  if (sourceNormalImg) {
    try {
      normCtx.drawImage(sourceNormalImg, 0, 0, size, size);
    } catch {
      // Flat neutral tangent base
    }
  }
  const normData = normCtx.getImageData(0, 0, size, size);
  const nd = normData.data;
  for (let idx = 0; idx < nd.length; idx += 4) {
    const px = (idx >> 2) % size;
    const py = ((idx >> 2) / size) | 0;
    const weaveX = Math.sin((px + py) * 0.9) * 12;
    const weaveY = Math.cos((px - py) * 0.9) * 12;
    const seamBump = py % 128 < 2 ? 22 : py % 128 === 3 ? -18 : 0;
    nd[idx] = Math.min(255, Math.max(0, Math.round(nd[idx] + weaveX)));
    nd[idx + 1] = Math.min(255, Math.max(0, Math.round(nd[idx + 1] + weaveY + seamBump)));
  }
  normCtx.putImageData(normData, 0, 0);
  const normalMap = new THREE.CanvasTexture(normCvs);
  normalMap.flipY = false;

  // 512px Roughness Map: keep cloth matte, latex semi-matte, seams crisper
  const rSize = 512;
  const rCvs = document.createElement('canvas');
  rCvs.width = rSize;
  rCvs.height = rSize;
  const rCtx = rCvs.getContext('2d')!;
  const isHoodie = outfit === 'street_hoodie';
  const baseRoughVal = isHoodie ? 212 : 168;
  rCtx.fillStyle = `rgb(${baseRoughVal}, ${baseRoughVal}, ${baseRoughVal})`;
  rCtx.fillRect(0, 0, rSize, rSize);
  if (sourceOrmImg) {
    try {
      rCtx.drawImage(sourceOrmImg, 0, 0, rSize, rSize);
      const rImg = rCtx.getImageData(0, 0, rSize, rSize);
      const rd = rImg.data;
      for (let i = 0; i < rd.length; i += 4) {
        const px = (i >> 2) % rSize;
        const py = ((i >> 2) / rSize) | 0;
        const micro = ((px + py) & 3) === 0 ? 12 : -8;
        const targetG = THREE.MathUtils.clamp(
          Math.round(rd[i + 1] * (isHoodie ? 1.05 : 0.88) + micro),
          95,
          238
        );
        rd[i + 1] = targetG;
      }
      rCtx.putImageData(rImg, 0, 0);
    } catch {
      // fallback already set
    }
  }
  const roughnessMap = new THREE.CanvasTexture(rCvs);
  roughnessMap.flipY = false;

  const set: SuitBodyTextureSet = { map, normalMap, roughnessMap };
  cachedSuitTextureSets.set(key, set);
  return set;
}

function createBackCrestTexture(color: string): THREE.CanvasTexture {
  const cvs = document.createElement('canvas');
  cvs.width = 256;
  cvs.height = 256;
  const ctx = cvs.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 8;

  const cx = 128;
  const cy = 128;
  ctx.beginPath();
  ctx.arc(cx, cy, 94, 0, Math.PI * 2);
  ctx.stroke();

  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const x1 = cx + Math.cos(a) * 76;
    const y1 = cy + Math.sin(a) * 76;
    const x2 = cx + Math.cos(a + 0.36) * 26;
    const y2 = cy + Math.sin(a + 0.36) * 26;
    if (i === 0) ctx.moveTo(x1, y1);
    else ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
  }
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(cx, cy, 18, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(cvs);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContouredPlateGeometry(
  w: number,
  h: number,
  depth: number,
  taperTop = 0.84,
  taperBot = 0.72,
  bevel = 0.005
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = w * 0.5;
  const hh = h * 0.5;
  shape.moveTo(-hw * taperBot, -hh);
  shape.lineTo(hw * taperBot, -hh);
  shape.lineTo(hw, -hh * 0.15);
  shape.lineTo(hw * taperTop, hh);
  shape.lineTo(-hw * taperTop, hh);
  shape.lineTo(-hw, -hh * 0.15);
  shape.closePath();
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: bevel,
    bevelThickness: bevel,
  });
  geom.center();
  return geom;
}

function createMenpoMaskGeometry(): THREE.ExtrudeGeometry {
  // Angular lower-face shinobi respirator mask contour
  const s = new THREE.Shape();
  s.moveTo(0, -0.056); // sharp chin point
  s.lineTo(0.052, -0.036); // right jaw
  s.lineTo(0.072, 0.006); // cheekbone wing
  s.lineTo(0.052, 0.034); // under-eye dip
  s.lineTo(0.016, 0.032);
  s.lineTo(0, 0.044); // nose bridge peak
  s.lineTo(-0.016, 0.032);
  s.lineTo(-0.052, 0.034);
  s.lineTo(-0.072, 0.006);
  s.lineTo(-0.052, -0.036);
  s.closePath();
  const geom = new THREE.ExtrudeGeometry(s, {
    depth: 0.036,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.004,
    bevelThickness: 0.005,
  });
  geom.center();
  return geom;
}


export class MocapNinjaRig {
  public readonly group = new THREE.Group();
  public isReady = false;
  public loadFailed = false;

  private modelPivot = new THREE.Group();
  private modelScene: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private currentActionClipName = '';
  private currentAction: THREE.AnimationAction | null = null;
  private heroBodyMat: THREE.MeshStandardMaterial | null = null;
  private sourceAlbedoImg: CanvasImageSource | null = null;
  private sourceNormalImg: CanvasImageSource | null = null;
  private sourceOrmImg: CanvasImageSource | null = null;

  // Named skeletal bones for upright assist & Kenjutsu combat kinematics
  private bonePelvis: THREE.Object3D | null = null;
  private boneSpine2: THREE.Object3D | null = null;
  private boneSpine3: THREE.Object3D | null = null;
  private boneNeck: THREE.Object3D | null = null;
  private boneHead: THREE.Object3D | null = null;
  private boneClavicleL: THREE.Object3D | null = null;
  private boneUpperArmL: THREE.Object3D | null = null;
  private boneLowerArmL: THREE.Object3D | null = null;
  private boneHandL: THREE.Object3D | null = null;
  private boneClavicleR: THREE.Object3D | null = null;
  private boneUpperArmR: THREE.Object3D | null = null;
  private boneLowerArmR: THREE.Object3D | null = null;
  private boneHandR: THREE.Object3D | null = null;
  private boneThighL: THREE.Object3D | null = null;
  private boneCalfL: THREE.Object3D | null = null;
  private boneFootL: THREE.Object3D | null = null;
  private boneThighR: THREE.Object3D | null = null;
  private boneCalfR: THREE.Object3D | null = null;
  private boneFootR: THREE.Object3D | null = null;
  private rightFingerGrips: { bone: THREE.Object3D; curledQuat: THREE.Quaternion }[] = [];
  private leftFingerGrips: { bone: THREE.Object3D; curledQuat: THREE.Quaternion }[] = [];

  public currentSuit: SuitType = 'shadow';
  public currentOutfit: OutfitMode = 'latex';
  private activeTrophyWeapon: EnemyWeaponType | null = null;

  // Combat, Acrobatics & World Reaction Timers
  public comboSeries = 0;
  public comboStep = 0;
  public comboTimer = 0;
  public comboDuration = 0.44;
  public katanaTimer = 0;
  public shurikenTimer = 0;
  public finisherTimer = 0;
  public bolaTimer = 0;
  public dodgeTimer = 0;
  public airJuggleTimer = 0;
  public rifleFireTimer = 0;
  private jumpStartTimer = 0;
  private landTimer = 0;
  private hitTimer = 0;
  private hitIsHead = false;
  private interactTimer = 0;

  private animTime = 0;
  private wasGrounded = true;
  private sprintBlendWeight = 0;
  private postureStabilizeWeight = 1;
  private combatRecoveryTimer = 0;
  private readonly COMBAT_RECOVERY_DURATION = 0.28;
  private wasStrikeActive = false;
  private lastStrikeSeries = 0;
  private lastStrikeStep = 0;
  private lastStrikeSign = 1;
  private dodgeDirection: 'left' | 'right' | 'back' | 'forward' = 'left';
  private dodgeDuration = 0.36;
  private lookYawSmooth = 0;
  private lookPitchSmooth = 0;
  private blinkTimer = 3.6;
  private blinkProgress = 0;

  // Dynamic Attachment & Facial Handles
  private headSocket: THREE.Object3D | null = null;
  private scarfRoot = new THREE.Group();
  private scarfMid = new THREE.Group();
  private scarfTip = new THREE.Group();
  private jacketTailL = new THREE.Group();
  private jacketTailR = new THREE.Group();
  private browL = new THREE.Group();
  private browR = new THREE.Group();
  private upperLidL = new THREE.Group();
  private upperLidR = new THREE.Group();
  private lowerLidL = new THREE.Group();
  private lowerLidR = new THREE.Group();
  private eyeGroupL = new THREE.Group();
  private eyeGroupR = new THREE.Group();
  private shadowSenseAlertMesh = new THREE.Group();

  private scabbardHilt = new THREE.Group();
  private katanaHandGroup = new THREE.Group();
  private katanaPivotGroup = new THREE.Group();
  private batHandGroup = new THREE.Group();
  private ninjatoHandGroup = new THREE.Group();
  private rifleHandGroup = new THREE.Group();
  private rifleMuzzleNode = new THREE.Object3D();
  private knuckleHandGroup = new THREE.Group();
  private leftKnuckleGroup = new THREE.Group();
  private static readonly KENJUTSU_STANCES: readonly KenjutsuStance[] = [
    'chudan',
    'jodan',
    'gedan',
    'hasso',
    'waki',
  ];
  private kenjutsuStance: KenjutsuStance = 'chudan';
  private kenjutsuStanceTimer = 0;
  private kenjutsuBlendWeight = 0;
  private kenjutsuHolsterTimer = 0;
  private readonly KENJUTSU_HOLSTER_DURATION = 0.55;
  private wasKatanaReady = false;
  private riposteWindowTimer = 0;
  private isCurrentStrikeRiposte = false;
  private wasPivotSpinning = false;
  private kenjutsuPose: KenjutsuPoseFrame = createEmptyKenjutsuPose();

  private bladeBaseNode = new THREE.Object3D();
  private bladeTipNode = new THREE.Object3D();
  private bladeMidNode = new THREE.Object3D();
  private bladeEdgeNode = new THREE.Object3D();
  private leftGripAnchorNode = new THREE.Object3D();
  private leftWristAnchorNode = new THREE.Object3D();
  private rightWristAnchorNode = new THREE.Object3D();
  private bladeTrailMesh!: THREE.Mesh;

  // Theme-sensitive material groups
  private balaclavaMat!: THREE.MeshStandardMaterial;
  private primaryMat!: THREE.MeshStandardMaterial;
  private secondaryMat!: THREE.MeshStandardMaterial;
  private accentMat!: THREE.MeshStandardMaterial;
  private scarfMat!: THREE.MeshStandardMaterial;
  private irisMat!: THREE.MeshStandardMaterial;
  private scleraMat!: THREE.MeshStandardMaterial;
  private hoodieMat!: THREE.MeshStandardMaterial;
  private jacketMat!: THREE.MeshStandardMaterial;
  private metalMat!: THREE.MeshStandardMaterial;
  private goldMat!: THREE.MeshStandardMaterial;
  private leatherMat!: THREE.MeshStandardMaterial;
  private crestMat!: THREE.MeshBasicMaterial;
  private trailMat!: THREE.MeshBasicMaterial;

  private latexOnlyNodes: THREE.Object3D[] = [];
  private hoodieOnlyNodes: THREE.Object3D[] = [];
  private oniHornNodes: THREE.Object3D[] = [];
  private customCrestTexture: THREE.CanvasTexture | null = null;

  // Second-order scarf & jacket spring dynamics
  private scarfPitch1 = new SecondOrderSpring(4.5, 0.45, 0.5, -0.2);
  private scarfPitch2 = new SecondOrderSpring(5.2, 0.4, 0.3, -0.15);
  private scarfPitch3 = new SecondOrderSpring(5.8, 0.36, 0.2, -0.1);
  private scarfRoll = new SecondOrderSpring(4.8, 0.42, 0.4, 0);
  private tailSpringL = new SecondOrderSpring(5.4, 0.48, 0.4, 0.08);
  private tailSpringR = new SecondOrderSpring(5.4, 0.48, 0.4, 0.08);
  private browFurrow = 0.06;
  private eyeSquint = 1.0;

  // Pre-allocated scratch buffers (Zero-GC in hot loop)
  private trailHistory: { base: THREE.Vector3; tip: THREE.Vector3 }[] = [];
  private readonly MAX_TRAIL_SEGMENTS = 18;
  private trailFadeTimer = 0;
  private readonly TRAIL_FADE_DURATION = 0.14;
  private _trailBase = new THREE.Vector3();
  private _trailTip = new THREE.Vector3();
  private _tmpPos = new THREE.Vector3();
  private _tmpQuat = new THREE.Quaternion();
  private _tmpScale = new THREE.Vector3();
  private _charPos = new THREE.Vector3();
  private _lookAngles = { yaw: 0, pitch: 0 };
  private _pivotWorldQuat = new THREE.Quaternion();
  private _pivotWorldQuatInv = new THREE.Quaternion();
  private _boneWQuat = new THREE.Quaternion();
  private _bonePivotQuat = new THREE.Quaternion();
  private _bonePivotQuatInv = new THREE.Quaternion();
  private _localAxis = new THREE.Vector3();
  private _addQuat = new THREE.Quaternion();
  private _boneCharDeltaQuat = new THREE.Quaternion();
  private _kClavStepQuat = new THREE.Quaternion();
  private _uArmDirL = new THREE.Vector3();
  private _uArmDirR = new THREE.Vector3();
  private _fArmDirL = new THREE.Vector3();
  private _fArmDirR = new THREE.Vector3();
  private _pelvisFixQuat = new THREE.Quaternion();
  private _pelvisFixQuatInv = new THREE.Quaternion();
  private _bendAxis = new THREE.Vector3();
  private _torsoPelvisPos = new THREE.Vector3();
  private _torsoChestPos = new THREE.Vector3();
  private _torsoVec = new THREE.Vector3();
  private _skullUp = new THREE.Vector3();
  private _skullAlignQuat = new THREE.Quaternion();
  private _torsoFixQuat = new THREE.Quaternion();
  private _torsoEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly _identityQuat = new THREE.Quaternion();
  private readonly _axisX = new THREE.Vector3(1, 0, 0);
  private readonly _axisY = new THREE.Vector3(0, 1, 0);
  private readonly _axisZ = new THREE.Vector3(0, 0, 1);
  private readonly _negAxisX = new THREE.Vector3(-1, 0, 0);
  private _kChestOrigin = new THREE.Vector3();
  private _kRightTarget = new THREE.Vector3();
  private _kCurBase = new THREE.Vector3();
  private _kCurTip = new THREE.Vector3();
  private _kCurMid = new THREE.Vector3();
  private _kCurEdge = new THREE.Vector3();
  private _kCurTipDir = new THREE.Vector3();
  private _kCurEdgeDir = new THREE.Vector3();
  private _kRotator: BoneCharRotator = {
    pivot: this.modelPivot,
    applyBoneCharQuat: (bone, q) => this.applyBoneCharQuat(bone, q),
  };
  private lastKenjutsuDebugReport: KenjutsuDebugReport | null = null;
  private _dbgShPos = new THREE.Vector3();
  private _dbgElPos = new THREE.Vector3();
  private _dbgWrPos = new THREE.Vector3();
  private _dbgArmU = new THREE.Vector3();
  private _dbgArmF = new THREE.Vector3();
  private _dbgPoleProj = new THREE.Vector3();
  private _dbgWristDir = new THREE.Vector3();
  private _dbgClavPos = new THREE.Vector3();
  private _dbgClavDirPre = new THREE.Vector3();
  private _dbgClavDirPost = new THREE.Vector3();
  private _dbgRightUpperQ = new THREE.Quaternion();
  private _dbgRightLowerQ = new THREE.Quaternion();
  private _dbgRightHandQ = new THREE.Quaternion();
  private _dbgHandPreFinger = new THREE.Vector3();
  private _dbgHandPostFinger = new THREE.Vector3();
  private _dbgPelvisPre = new THREE.Quaternion();
  private _dbgThighLPre = new THREE.Quaternion();
  private _dbgThighRPre = new THREE.Quaternion();

  private onReadyCb?: () => void;

  constructor(onReady?: () => void) {
    this.onReadyCb = onReady;
    this.initMaterials();
    this.initTrailMesh();
    this.group.add(this.modelPivot);

    loadHeroAssetsOnce()
      .then((assets) => {
        this.buildFromAssets(assets);
        this.isReady = true;
        this.applyThemeVisuals();
        this.onReadyCb?.();
      })
      .catch((err) => {
        console.warn('[MocapNinjaRig] Failed to load GLB assets, retaining fallback:', err);
        this.loadFailed = true;
      });
  }

  private initMaterials() {
    const fabricNorm = getSharedFabricNormalTex();
    const leatherNorm = getSharedLeatherNormalTex();
    const kevlarNorm = getSharedKevlarNormalTex();

    this.balaclavaMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.84,
      metalness: 0.06,
      normalMap: fabricNorm,
      normalScale: new THREE.Vector2(0.95, 0.95),
    });
    this.primaryMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.68,
      metalness: 0.14,
      normalMap: fabricNorm,
      normalScale: new THREE.Vector2(0.75, 0.75),
    });
    this.secondaryMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.56,
      metalness: 0.28,
      normalMap: kevlarNorm,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.52,
      metalness: 0.26,
      normalMap: fabricNorm,
      normalScale: new THREE.Vector2(0.65, 0.65),
      side: THREE.DoubleSide,
    });
    this.scarfMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      roughness: 0.8,
      metalness: 0.04,
      normalMap: fabricNorm,
      normalScale: new THREE.Vector2(0.85, 0.85),
      side: THREE.DoubleSide,
    });
    this.scleraMat = new THREE.MeshStandardMaterial({
      color: 0xdce4ee,
      roughness: 0.18,
      metalness: 0.04,
    });
    this.irisMat = new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0xef4444,
      emissiveIntensity: 0.45,
      roughness: 0.12,
      metalness: 0.25,
    });
    this.hoodieMat = new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.86,
      metalness: 0.05,
      normalMap: fabricNorm,
      normalScale: new THREE.Vector2(0.9, 0.9),
      side: THREE.DoubleSide,
    });
    this.jacketMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e14,
      roughness: 0.42,
      metalness: 0.16,
      normalMap: leatherNorm,
      normalScale: new THREE.Vector2(0.8, 0.8),
      side: THREE.DoubleSide,
    });
    this.metalMat = new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      metalness: 0.92,
      roughness: 0.2,
    });
    this.goldMat = new THREE.MeshStandardMaterial({
      color: 0xd97706,
      metalness: 0.94,
      roughness: 0.22,
    });
    this.leatherMat = new THREE.MeshStandardMaterial({
      color: 0x14171f,
      roughness: 0.44,
      metalness: 0.16,
      normalMap: leatherNorm,
      normalScale: new THREE.Vector2(0.85, 0.85),
    });
    this.customCrestTexture = createBackCrestTexture('#dc2626');
    this.crestMat = new THREE.MeshBasicMaterial({
      map: this.customCrestTexture,
      transparent: true,
      side: THREE.DoubleSide,
    });
  }

  private initTrailMesh() {
    const segs = this.MAX_TRAIL_SEGMENTS;
    const geom = new THREE.BufferGeometry();
    const positions = new Float32Array(segs * 2 * 3);
    const indices: number[] = [];
    for (let i = 0; i < segs - 1; i++) {
      const p1 = i * 2;
      const p2 = i * 2 + 1;
      const p3 = (i + 1) * 2;
      const p4 = (i + 1) * 2 + 1;
      indices.push(p1, p2, p3, p2, p4, p3);
    }
    geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geom.setIndex(indices);

    this.trailMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.bladeTrailMesh = new THREE.Mesh(geom, this.trailMat);
    this.bladeTrailMesh.frustumCulled = false;
    this.bladeTrailMesh.visible = false;
    this.group.add(this.bladeTrailMesh);
  }

  /**
   * Creates a normalized 1-meter character-aligned socket attached to any named bone
   * in the 65-bone glTF armature (canceling Armature's 100x scale and bone rotation).
   */
  private createBoneSocket(model: THREE.Object3D, boneName: string): THREE.Group | null {
    const bone = model.getObjectByName(boneName);
    if (!bone) return null;
    bone.matrixWorld.decompose(this._tmpPos, this._tmpQuat, this._tmpScale);
    const socket = new THREE.Group();
    socket.name = `ninja_socket_${boneName}`;
    socket.scale.set(
      1 / Math.max(1e-4, this._tmpScale.x),
      1 / Math.max(1e-4, this._tmpScale.y),
      1 / Math.max(1e-4, this._tmpScale.z)
    );
    socket.quaternion.copy(this._tmpQuat).invert();
    bone.add(socket);
    return socket;
  }

  private buildFromAssets(assets: LoadedHeroAssets) {
    this.sourceAlbedoImg = assets.sourceAlbedoImg;
    this.sourceNormalImg = assets.sourceNormalImg;
    this.sourceOrmImg = assets.sourceOrmImg;

    const cloned = cloneSkinned(assets.heroScene);
    this.modelScene = cloned;

    cloned.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const m = node as THREE.Mesh;
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false;
        if (m.name === 'HeroBody' || !this.heroBodyMat) {
          const orig = m.material as THREE.MeshStandardMaterial;
          const nextMat = orig ? orig.clone() : new THREE.MeshStandardMaterial();
          nextMat.roughness = 0.72;
          nextMat.metalness = 0.14;
          nextMat.normalScale = new THREE.Vector2(1.15, 1.15);
          m.material = nextMat;
          this.heroBodyMat = nextMat;
        }
      }
    });

    // Normalize height to 1.80m, flip +PI on Y so character faces +Z, and flush soles onto y = 0
    const bounds = new THREE.Box3().setFromObject(cloned);
    const srcHeight = Math.max(0.01, bounds.max.y - bounds.min.y);
    const normScale = 1.80 / srcHeight;
    cloned.scale.setScalar(normScale);
    cloned.rotation.y = Math.PI;
    cloned.position.y = -bounds.min.y * normScale + 0.008;

    this.modelPivot.add(cloned);
    this.group.updateMatrixWorld(true);

    // Cache procedural spine, head, shoulder, arm & leg bone handles for upright assist & Kenjutsu kinematics
    this.bonePelvis = cloned.getObjectByName('pelvis') ?? null;
    this.boneSpine2 = cloned.getObjectByName('spine_02') ?? null;
    this.boneSpine3 = cloned.getObjectByName('spine_03') ?? null;
    this.boneNeck = cloned.getObjectByName('neck_01') ?? null;
    this.boneHead = cloned.getObjectByName('Head') ?? null;
    this.boneClavicleL = cloned.getObjectByName('clavicle_l') ?? null;
    this.boneUpperArmL = cloned.getObjectByName('upperarm_l') ?? null;
    this.boneLowerArmL = cloned.getObjectByName('lowerarm_l') ?? null;
    this.boneHandL = cloned.getObjectByName('hand_l') ?? null;
    this.boneClavicleR = cloned.getObjectByName('clavicle_r') ?? null;
    this.boneUpperArmR = cloned.getObjectByName('upperarm_r') ?? null;
    this.boneLowerArmR = cloned.getObjectByName('lowerarm_r') ?? null;
    this.boneHandR = cloned.getObjectByName('hand_r') ?? null;
    this.boneThighL = cloned.getObjectByName('thigh_l') ?? null;
    this.boneCalfL = cloned.getObjectByName('calf_l') ?? null;
    this.boneFootL = cloned.getObjectByName('foot_l') ?? null;
    this.boneThighR = cloned.getObjectByName('thigh_r') ?? null;
    this.boneCalfR = cloned.getObjectByName('calf_r') ?? null;
    this.boneFootR = cloned.getObjectByName('foot_r') ?? null;

    // Precompute curled-fist local quaternions from bind pose for both hands (zero-GC hot loop)
    this.rightFingerGrips = [];
    this.leftFingerGrips = [];
    const registerFingerGrips = (
      side: 'r' | 'l',
      targetList: { bone: THREE.Object3D; curledQuat: THREE.Quaternion }[]
    ) => {
      const curlRot = new THREE.Quaternion();
      const extraRot = new THREE.Quaternion();
      const fingerNames = ['index', 'middle', 'ring', 'pinky'] as const;
      fingerNames.forEach((fName, idx) => {
        const tighten = 1 + idx * 0.05;
        const angles = [1.05 * tighten, 1.18 * tighten, 0.72 * tighten];
        for (let seg = 1; seg <= 3; seg++) {
          const bone = cloned.getObjectByName(`${fName}_0${seg}_${side}`);
          if (!bone) continue;
          curlRot.setFromAxisAngle(this._axisX, angles[seg - 1]);
          targetList.push({
            bone,
            curledQuat: bone.quaternion.clone().multiply(curlRot).normalize(),
          });
        }
      });
      // Thumb wraps across the index knuckle to lock the katana tsuka
      const thumbSign = side === 'r' ? 1 : -1;
      const thumbSpecs: [string, number, number][] = [
        [`thumb_01_${side}`, 0.55, 0.34 * thumbSign],
        [`thumb_02_${side}`, 0.65, 0],
        [`thumb_03_${side}`, 0.52, 0],
      ];
      for (const [bName, xAng, zAng] of thumbSpecs) {
        const bone = cloned.getObjectByName(bName);
        if (!bone) continue;
        const curled = bone.quaternion.clone();
        curlRot.setFromAxisAngle(this._axisX, xAng);
        curled.multiply(curlRot);
        if (Math.abs(zAng) > 1e-4) {
          extraRot.setFromAxisAngle(this._axisZ, zAng);
          curled.multiply(extraRot);
        }
        curled.normalize();
        targetList.push({ bone, curledQuat: curled });
      }
    };
    registerFingerGrips('r', this.rightFingerGrips);
    registerFingerGrips('l', this.leftFingerGrips);

    // Attach anatomical balaclava, realistic eyes, menpo mask, straps, buckles & weapons
    this.attachNinjaGearToSkeleton(cloned);

    // Register AnimationMixer and all 27 clips cleanly (LionCharacter single-clip model)
    this.mixer = new THREE.AnimationMixer(cloned);
    for (const clip of assets.clips) {
      const action = this.mixer.clipAction(clip, cloned);
      this.actions.set(clip.name, action);
    }

    this.playClip('Idle_Loop', true, 1.0, 0.01);
    this.mixer.update(0.016);
  }

  private attachNinjaGearToSkeleton(model: THREE.Object3D) {
    // 1. HEAD: Snug Form-Fitting Stitched Balaclava + Lifelike Eyes + Contoured Menpo Mask
    // Note: HeroBody skull bounds in headSocket are X[-0.10..0.09], Y[-0.06..0.19], Z[-0.072..0.161]
    // so skull midpoint is (0, 0.080, +0.044) with frontal planes at Z = +0.156..+0.162.
    const headSocket = this.createBoneSocket(model, 'Head');
    this.headSocket = headSocket;
    if (headSocket) {
      // Snug tactical knit balaclava hugging cranial dome & jaw without balloon silhouette
      const balaclavaShell = new THREE.Mesh(
        new THREE.SphereGeometry(0.105, 22, 18),
        this.balaclavaMat
      );
      balaclavaShell.scale.set(0.95, 1.13, 1.12);
      balaclavaShell.position.set(0, 0.082, 0.044);
      balaclavaShell.castShadow = true;
      headSocket.add(balaclavaShell);

      // Stitched balaclava seam piping: sagittal crown stitch + lateral temple seams + brow aperture hem
      const crownCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.138, 0.146),
        new THREE.Vector3(0, 0.188, 0.102),
        new THREE.Vector3(0, 0.200, 0.042),
        new THREE.Vector3(0, 0.162, -0.048),
        new THREE.Vector3(0, 0.065, -0.072),
      ]);
      const crownSeam = new THREE.Mesh(
        new THREE.TubeGeometry(crownCurve, 16, 0.0032, 6, false),
        this.accentMat
      );
      headSocket.add(crownSeam);

      for (const s of [-1, 1]) {
        const templeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.045, 0.134, 0.138),
          new THREE.Vector3(s * 0.088, 0.148, 0.068),
          new THREE.Vector3(s * 0.094, 0.096, 0.002),
          new THREE.Vector3(s * 0.072, 0.012, -0.024),
        ]);
        headSocket.add(
          new THREE.Mesh(new THREE.TubeGeometry(templeCurve, 12, 0.0028, 6, false), this.leatherMat)
        );
      }

      // Snug Raised Hood Shell (street_hoodie mode) centered around real skull Z = +0.036
      const hoodShell = new THREE.Group();
      headSocket.add(hoodShell);
      this.hoodieOnlyNodes.push(hoodShell);

      const hoodCrown = new THREE.Mesh(
        new THREE.SphereGeometry(0.122, 18, 16, 0, Math.PI * 2, 0, Math.PI * 0.72),
        this.hoodieMat
      );
      hoodCrown.scale.set(0.98, 1.15, 1.18);
      hoodCrown.position.set(0, 0.088, 0.022);
      hoodCrown.rotation.x = -0.14;
      hoodCrown.castShadow = true;
      hoodShell.add(hoodCrown);

      const hoodRimCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.105, -0.008, 0.092),
        new THREE.Vector3(-0.102, 0.118, 0.124),
        new THREE.Vector3(0, 0.212, 0.146),
        new THREE.Vector3(0.102, 0.118, 0.124),
        new THREE.Vector3(0.105, -0.008, 0.092),
      ]);
      hoodShell.add(
        new THREE.Mesh(new THREE.TubeGeometry(hoodRimCurve, 18, 0.011, 8, false), this.hoodieMat)
      );
      hoodShell.add(
        new THREE.Mesh(new THREE.TubeGeometry(hoodRimCurve, 18, 0.004, 6, false), this.accentMat)
      );

      // Oni Demon Horns (shown on Oni suit)
      for (const s of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.08, 8), this.goldMat);
        horn.position.set(s * 0.064, 0.195, 0.125);
        horn.rotation.set(0.44, 0, -s * 0.36);
        headSocket.add(horn);
        this.oniHornNodes.push(horn);
      }

      // Hitai-Ate Headband wrapping skull cleanly + Contoured Steel Forehead Plate + Fluttering Tails
      const headband = new THREE.Mesh(
        new THREE.TorusGeometry(0.105, 0.014, 8, 24),
        this.accentMat
      );
      headband.rotation.x = Math.PI / 2;
      headband.scale.set(0.96, 1.13, 1.35);
      headband.position.set(0, 0.144, 0.044);
      headSocket.add(headband);

      const foreheadPlate = new THREE.Mesh(
        createContouredPlateGeometry(0.096, 0.032, 0.008, 0.92, 0.88, 0.003),
        this.metalMat
      );
      foreheadPlate.position.set(0, 0.144, 0.158);
      foreheadPlate.rotation.x = -0.14;
      headSocket.add(foreheadPlate);

      const crestStud = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.01, 8), this.goldMat);
      crestStud.rotation.x = Math.PI / 2;
      crestStud.position.set(0, 0.144, 0.163);
      headSocket.add(crestStud);

      for (const s of [-1, 1]) {
        const ribbonCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.014, 0.142, -0.072),
          new THREE.Vector3(s * 0.032, 0.088, -0.112),
          new THREE.Vector3(s * 0.048, 0.015, -0.142),
        ]);
        headSocket.add(
          new THREE.Mesh(new THREE.TubeGeometry(ribbonCurve, 8, 0.007, 6, false), this.accentMat)
        );
      }

      // Sculpted Recessed Eye Aperture + Lifelike Almond Eyes (Sclera, Theme Iris, Pupil, Animated Lids & Brows)
      const apertureMat = new THREE.MeshStandardMaterial({
        color: 0x05070b,
        roughness: 0.94,
        metalness: 0.02,
      });
      const pupilMat = new THREE.MeshStandardMaterial({ color: 0x030406, roughness: 0.08 });
      const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const eyeRecessMask = new THREE.Mesh(
        createContouredPlateGeometry(0.118, 0.034, 0.014, 0.94, 0.94, 0.003),
        apertureMat
      );
      eyeRecessMask.position.set(0, 0.104, 0.151);
      headSocket.add(eyeRecessMask);

      const buildRealisticEye = (isRight: boolean) => {
        const sign = isRight ? -1 : 1;
        const eyePivot = new THREE.Group();
        eyePivot.position.set(sign * 0.034, 0.104, 0.156);
        eyePivot.rotation.y = sign * 0.18;
        headSocket.add(eyePivot);

        // Curved almond sclera eyeball
        const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.014, 14, 12), this.scleraMat);
        sclera.scale.set(1.16, 0.72, 0.62);
        eyePivot.add(sclera);

        // Detailed colored iris ring + dark pupil + subtle corneal catchlight
        const iris = new THREE.Mesh(new THREE.CircleGeometry(0.0072, 16), this.irisMat);
        iris.position.set(0, 0, 0.0086);
        eyePivot.add(iris);

        const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.0036, 12), pupilMat);
        pupil.position.set(0, 0, 0.0091);
        eyePivot.add(pupil);

        const glint = new THREE.Mesh(new THREE.CircleGeometry(0.0014, 8), glintMat);
        glint.position.set(0.0022, 0.0024, 0.0094);
        eyePivot.add(glint);

        // Articulated upper & lower tactical balaclava eyelids for natural blinking & squinting
        const uLid = new THREE.Group();
        uLid.position.set(0, 0, 0);
        const uLidMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.0155, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.48),
          this.balaclavaMat
        );
        uLidMesh.scale.set(1.22, 0.82, 0.68);
        uLid.add(uLidMesh);
        uLid.rotation.x = -0.35;
        eyePivot.add(uLid);

        const lLid = new THREE.Group();
        const lLidMesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.0152, 14, 8, 0, Math.PI * 2, Math.PI * 0.56, Math.PI * 0.44),
          this.balaclavaMat
        );
        lLidMesh.scale.set(1.20, 0.80, 0.66);
        lLid.add(lLidMesh);
        lLid.rotation.x = 0.25;
        eyePivot.add(lLid);

        // Sculpted balaclava brow-ridge fold
        const browGroup = new THREE.Group();
        browGroup.position.set(sign * 0.036, 0.121, 0.161);
        browGroup.rotation.y = sign * 0.18;
        const browFold = new THREE.Mesh(
          createContouredPlateGeometry(0.044, 0.009, 0.008, 0.85, 0.95, 0.0025),
          this.balaclavaMat
        );
        browGroup.add(browFold);
        headSocket.add(browGroup);

        return { eyePivot, uLid, lLid, browGroup };
      };

      const lEye = buildRealisticEye(false);
      const rEye = buildRealisticEye(true);
      this.eyeGroupL = lEye.eyePivot;
      this.eyeGroupR = rEye.eyePivot;
      this.upperLidL = lEye.uLid;
      this.upperLidR = rEye.uLid;
      this.lowerLidL = lEye.lLid;
      this.lowerLidR = rEye.lLid;
      this.browL = lEye.browGroup;
      this.browR = rEye.browGroup;

      // Contoured Lower-Face Menpo Mask + Stitched Side Straps + Respirator Grill
      const menpoShell = new THREE.Mesh(createMenpoMaskGeometry(), this.secondaryMat);
      menpoShell.position.set(0, 0.044, 0.146);
      menpoShell.castShadow = true;
      headSocket.add(menpoShell);

      // Nose-bridge trim & metallic chin rivet
      const noseTrim = new THREE.Mesh(
        createContouredPlateGeometry(0.022, 0.038, 0.006, 0.65, 1.0, 0.002),
        this.metalMat
      );
      noseTrim.position.set(0, 0.072, 0.165);
      noseTrim.rotation.x = -0.22;
      headSocket.add(noseTrim);

      for (let g = -1; g <= 1; g++) {
        const vent = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.028, 0.008), this.metalMat);
        vent.position.set(g * 0.013, 0.036, 0.166);
        vent.rotation.x = 0.24;
        headSocket.add(vent);
      }

      for (const s of [-1, 1]) {
        // Side mask anchor strap wrapping back to jaw/neck
        const maskStrapCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.056, 0.046, 0.142),
          new THREE.Vector3(s * 0.094, 0.048, 0.075),
          new THREE.Vector3(s * 0.076, 0.022, -0.028),
        ]);
        headSocket.add(
          new THREE.Mesh(new THREE.TubeGeometry(maskStrapCurve, 8, 0.005, 6, false), this.leatherMat)
        );
        const filterCan = new THREE.Mesh(
          new THREE.CylinderGeometry(0.015, 0.014, 0.018, 10),
          this.metalMat
        );
        filterCan.rotation.set(0, s * 0.48, Math.PI / 2);
        filterCan.position.set(s * 0.056, 0.036, 0.148);
        headSocket.add(filterCan);
        const rivet = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 8), this.goldMat);
        rivet.rotation.z = Math.PI / 2;
        rivet.position.set(s * 0.072, 0.052, 0.132);
        headSocket.add(rivet);
      }

      // Shadow Sense Tactical Alert Halo
      this.shadowSenseAlertMesh.position.set(0, 0.27, 0.04);
      const senseMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
      });
      for (let i = 0; i < 6; i++) {
        const bolt = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.11, 4), senseMat);
        const angle = (i / 6) * Math.PI * 2;
        bolt.position.set(Math.cos(angle) * 0.18, Math.sin(angle) * 0.18, 0);
        bolt.rotation.z = angle - Math.PI / 2;
        this.shadowSenseAlertMesh.add(bolt);
      }
      this.shadowSenseAlertMesh.visible = false;
      headSocket.add(this.shadowSenseAlertMesh);
    }

    // 2. NECK: Tactical High-Collar & Dynamic Woven Scarf
    const neckSocket = this.createBoneSocket(model, 'neck_01');
    if (neckSocket) {
      const collar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.070, 0.092, 0.078, 14),
        this.secondaryMat
      );
      collar.position.set(0, 0.036, 0.012);
      neckSocket.add(collar);

      const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.073, 0.007, 6, 16), this.accentMat);
      collarRing.rotation.x = Math.PI / 2;
      collarRing.position.set(0, 0.072, 0.012);
      neckSocket.add(collarRing);

      this.scarfRoot.position.set(0, 0.04, -0.078);
      neckSocket.add(this.scarfRoot);

      const scarfSeg1 = new THREE.Mesh(
        createContouredPlateGeometry(0.112, 0.23, 0.008, 1.0, 0.86, 0.002),
        this.scarfMat
      );
      scarfSeg1.position.y = -0.115;
      this.scarfRoot.add(scarfSeg1);

      this.scarfMid.position.y = -0.23;
      this.scarfRoot.add(this.scarfMid);
      const scarfSeg2 = new THREE.Mesh(
        createContouredPlateGeometry(0.094, 0.27, 0.007, 1.0, 0.82, 0.002),
        this.scarfMat
      );
      scarfSeg2.position.y = -0.135;
      this.scarfMid.add(scarfSeg2);

      this.scarfTip.position.y = -0.27;
      this.scarfMid.add(this.scarfTip);
      const scarfSeg3 = new THREE.Mesh(
        createContouredPlateGeometry(0.072, 0.29, 0.006, 1.0, 0.45, 0.002),
        this.scarfMat
      );
      scarfSeg3.position.y = -0.145;
      this.scarfTip.add(scarfSeg3);
    }

    // 3. SPINE THORAX: Anatomical Pectoral Plates, Leather Harness Straps & Buckles, Back Saya
    const thoraxSocket = this.createBoneSocket(model, 'spine_03');
    if (thoraxSocket) {
      // Latex Mode: Contoured Pectoral Plates + Cross-Chest Leather Harness Straps & D-Rings
      for (const s of [-1, 1]) {
        const chestPlate = new THREE.Mesh(
          createContouredPlateGeometry(0.106, 0.132, 0.018, 0.92, 0.78, 0.005),
          this.secondaryMat
        );
        chestPlate.position.set(s * 0.064, 0.014, 0.116);
        chestPlate.rotation.set(-0.08, s * 0.18, 0);
        chestPlate.castShadow = true;
        thoraxSocket.add(chestPlate);
        this.latexOnlyNodes.push(chestPlate);

        const platePiping = new THREE.Mesh(
          createContouredPlateGeometry(0.088, 0.011, 0.008, 1, 1, 0.002),
          this.accentMat
        );
        platePiping.position.set(s * 0.064, 0.056, 0.128);
        platePiping.rotation.y = s * 0.18;
        thoraxSocket.add(platePiping);
        this.latexOnlyNodes.push(platePiping);

        // Cross-chest diagonal leather harness strap wrapping shoulder -> sternum -> side ribs
        const strapCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(s * 0.115, 0.138, -0.045),
          new THREE.Vector3(s * 0.102, 0.118, 0.085),
          new THREE.Vector3(s * 0.025, -0.018, 0.132),
          new THREE.Vector3(-s * 0.118, -0.11, 0.055),
        ]);
        const harnessStrap = new THREE.Mesh(
          new THREE.TubeGeometry(strapCurve, 14, 0.012, 6, false),
          this.leatherMat
        );
        thoraxSocket.add(harnessStrap);
        this.latexOnlyNodes.push(harnessStrap);

        // Metallic shoulder D-ring hardware
        const dRing = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 6, 12), this.metalMat);
        dRing.position.set(s * 0.104, 0.116, 0.095);
        dRing.rotation.y = s * 0.35;
        thoraxSocket.add(dRing);
        this.latexOnlyNodes.push(dRing);
      }

      // Sternum quick-release metallic buckle
      const sternumBuckle = new THREE.Mesh(
        createContouredPlateGeometry(0.044, 0.036, 0.012, 0.9, 0.9, 0.003),
        this.goldMat
      );
      sternumBuckle.position.set(0, -0.018, 0.138);
      thoraxSocket.add(sternumBuckle);
      this.latexOnlyNodes.push(sternumBuckle);

      // Street Hoodie Mode: Raised Leather Haori Collar, Sculpted Lapels & Zipper Hardware
      const backCollar = new THREE.Mesh(
        createContouredPlateGeometry(0.21, 0.092, 0.018, 1.0, 0.88, 0.004),
        this.jacketMat
      );
      backCollar.position.set(0, 0.094, -0.122);
      backCollar.rotation.x = -0.18;
      thoraxSocket.add(backCollar);
      this.hoodieOnlyNodes.push(backCollar);

      for (const s of [-1, 1]) {
        const lapel = new THREE.Mesh(
          createContouredPlateGeometry(0.064, 0.175, 0.016, 0.72, 1.0, 0.004),
          this.jacketMat
        );
        lapel.position.set(s * 0.114, 0.005, 0.118);
        lapel.rotation.set(-0.1, s * 0.28, -s * 0.2);
        thoraxSocket.add(lapel);
        this.hoodieOnlyNodes.push(lapel);

        const zip = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.215, 0.014), this.metalMat);
        zip.position.set(s * 0.082, -0.02, 0.128);
        thoraxSocket.add(zip);
        this.hoodieOnlyNodes.push(zip);
      }

      // Clan Mon Back Crest
      const crest = new THREE.Mesh(new THREE.PlaneGeometry(0.20, 0.20), this.crestMat);
      crest.position.set(0, -0.02, -0.152);
      crest.rotation.y = Math.PI;
      thoraxSocket.add(crest);

      // Diagonal Back Katana Scabbard (Saya) with Sageo cord bands & Unholsterable Hilt
      const scabbardGroup = new THREE.Group();
      scabbardGroup.position.set(0.02, -0.02, -0.158);
      scabbardGroup.rotation.set(-0.04, -0.08, 0.65);
      thoraxSocket.add(scabbardGroup);

      const saya = new THREE.Mesh(
        createContouredPlateGeometry(0.034, 0.72, 0.016, 0.96, 0.88, 0.004),
        this.secondaryMat
      );
      saya.position.y = -0.09;
      scabbardGroup.add(saya);

      for (const ry of [0.18, 0.08, -0.22]) {
        const sageoWrap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.018, 0.024), this.accentMat);
        sageoWrap.position.y = ry;
        scabbardGroup.add(sageoWrap);
      }

      const kojiri = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.042, 0.022), this.goldMat);
      kojiri.position.y = -0.45;
      scabbardGroup.add(kojiri);

      scabbardGroup.add(this.scabbardHilt);
      const tsuba = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 16), this.goldMat);
      tsuba.rotation.x = Math.PI / 2;
      tsuba.position.y = 0.27;
      this.scabbardHilt.add(tsuba);

      const tsuka = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.22, 10), this.accentMat);
      tsuka.position.y = 0.39;
      this.scabbardHilt.add(tsuka);

      const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 8), this.goldMat);
      pommel.position.y = 0.51;
      this.scabbardHilt.add(pommel);
    }

    // 4. UPPER ARMS: Layered 3-Tier Lamellar Shoulder Pauldrons (Sode) + Arm Straps
    for (const isRight of [false, true]) {
      const sign = isRight ? -1 : 1;
      const uArmSocket = this.createBoneSocket(model, isRight ? 'upperarm_r' : 'upperarm_l');
      if (uArmSocket) {
        const upperPlate = new THREE.Mesh(
          createContouredPlateGeometry(0.115, 0.056, 0.02, 0.85, 1.0, 0.005),
          this.secondaryMat
        );
        upperPlate.position.set(sign * 0.042, 0.046, 0);
        upperPlate.rotation.set(0, Math.PI / 2, -sign * 0.28);
        upperPlate.castShadow = true;
        uArmSocket.add(upperPlate);

        const midPlate = new THREE.Mesh(
          createContouredPlateGeometry(0.122, 0.044, 0.018, 0.94, 0.92, 0.004),
          this.secondaryMat
        );
        midPlate.position.set(sign * 0.058, 0.014, 0);
        midPlate.rotation.set(0, Math.PI / 2, -sign * 0.34);
        midPlate.castShadow = true;
        uArmSocket.add(midPlate);

        const rimAccent = new THREE.Mesh(
          createContouredPlateGeometry(0.126, 0.015, 0.02, 1, 1, 0.002),
          this.accentMat
        );
        rimAccent.position.set(sign * 0.068, -0.01, 0);
        rimAccent.rotation.set(0, Math.PI / 2, -sign * 0.34);
        uArmSocket.add(rimAccent);

        const bicepStrap = new THREE.Mesh(
          new THREE.CylinderGeometry(0.058, 0.056, 0.024, 14),
          this.leatherMat
        );
        bicepStrap.rotation.z = Math.PI / 2;
        bicepStrap.position.set(sign * 0.095, 0, 0);
        uArmSocket.add(bicepStrap);

        const bicepBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, 0.014), this.metalMat);
        bicepBuckle.position.set(sign * 0.095, 0, 0.058);
        uArmSocket.add(bicepBuckle);
      }
    }

    // 5. FOREARMS: Contoured Kote Bracers + Leather Buckle Straps
    for (const isRight of [false, true]) {
      const sign = isRight ? -1 : 1;
      const fArmSocket = this.createBoneSocket(model, isRight ? 'lowerarm_r' : 'lowerarm_l');
      if (fArmSocket) {
        const koteSleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(0.053, 0.044, 0.19, 12),
          this.leatherMat
        );
        koteSleeve.rotation.z = Math.PI / 2;
        koteSleeve.position.set(sign * 0.135, 0, 0);
        koteSleeve.castShadow = true;
        fArmSocket.add(koteSleeve);

        const koteGuard = new THREE.Mesh(
          createContouredPlateGeometry(0.062, 0.16, 0.014, 0.85, 0.72, 0.004),
          this.metalMat
        );
        koteGuard.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
        koteGuard.position.set(sign * 0.135, 0.044, 0.008);
        fArmSocket.add(koteGuard);

        for (const ox of [0.08, 0.18]) {
          const strap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.054, 0.054, 0.018, 12),
            this.accentMat
          );
          strap.rotation.z = Math.PI / 2;
          strap.position.set(sign * ox, 0, 0);
          fArmSocket.add(strap);

          const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.022, 0.014), this.goldMat);
          buckle.position.set(sign * ox, 0.006, 0.052);
          fArmSocket.add(buckle);
        }
      }
    }

    // 6. PELVIS: Multi-Wrap Obi Waist Sash, Buckled Leather Belt, Kunai Pouches & Haori Tails
    const pelvisSocket = this.createBoneSocket(model, 'pelvis');
    if (pelvisSocket) {
      const leatherBelt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.172, 0.175, 0.058, 18),
        this.leatherMat
      );
      leatherBelt.scale.set(1.06, 1, 0.88);
      leatherBelt.position.set(0, 0.085, 0.022);
      pelvisSocket.add(leatherBelt);

      const obiRibbon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.176, 0.178, 0.022, 18),
        this.accentMat
      );
      obiRibbon.scale.set(1.06, 1, 0.88);
      obiRibbon.position.set(0, 0.072, 0.022);
      pelvisSocket.add(obiRibbon);

      const beltBuckle = new THREE.Mesh(
        createContouredPlateGeometry(0.076, 0.058, 0.018, 0.92, 0.92, 0.004),
        this.goldMat
      );
      beltBuckle.position.set(0, 0.085, 0.168);
      pelvisSocket.add(beltBuckle);

      const buckleCenter = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.028, 0.022), this.metalMat);
      buckleCenter.position.set(0, 0.085, 0.172);
      pelvisSocket.add(buckleCenter);

      for (const s of [-1, 1]) {
        const canister = new THREE.Mesh(
          new THREE.CylinderGeometry(0.02, 0.02, 0.084, 10),
          this.metalMat
        );
        canister.position.set(s * 0.176, 0.065, 0.052);
        pelvisSocket.add(canister);

        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 10), this.goldMat);
        cap.position.set(s * 0.176, 0.104, 0.052);
        pelvisSocket.add(cap);
      }

      // Utility pouch with flap & snap rivet
      const pouch = new THREE.Mesh(
        createContouredPlateGeometry(0.056, 0.088, 0.042, 0.96, 0.88, 0.005),
        this.leatherMat
      );
      pouch.position.set(0.184, 0.048, -0.02);
      pelvisSocket.add(pouch);

      const pouchSnap = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.01, 8), this.goldMat);
      pouchSnap.rotation.z = Math.PI / 2;
      pouchSnap.position.set(0.208, 0.056, -0.02);
      pelvisSocket.add(pouchSnap);

      // Street Hoodie / Haori Dynamic Jacket Tails
      this.jacketTailL.position.set(0.11, 0.08, -0.142);
      pelvisSocket.add(this.jacketTailL);
      this.hoodieOnlyNodes.push(this.jacketTailL);
      const tMeshL = new THREE.Mesh(
        createContouredPlateGeometry(0.185, 0.275, 0.012, 0.85, 1.0, 0.003),
        this.jacketMat
      );
      tMeshL.position.y = -0.138;
      tMeshL.rotation.y = -0.16;
      this.jacketTailL.add(tMeshL);
      const tTrimL = new THREE.Mesh(new THREE.BoxGeometry(0.188, 0.022, 0.018), this.accentMat);
      tTrimL.position.y = -0.268;
      tTrimL.rotation.y = -0.16;
      this.jacketTailL.add(tTrimL);

      this.jacketTailR.position.set(-0.11, 0.08, -0.142);
      pelvisSocket.add(this.jacketTailR);
      this.hoodieOnlyNodes.push(this.jacketTailR);
      const tMeshR = new THREE.Mesh(
        createContouredPlateGeometry(0.185, 0.275, 0.012, 0.85, 1.0, 0.003),
        this.jacketMat
      );
      tMeshR.position.y = -0.138;
      tMeshR.rotation.y = 0.16;
      this.jacketTailR.add(tMeshR);
      const tTrimR = new THREE.Mesh(new THREE.BoxGeometry(0.188, 0.022, 0.018), this.accentMat);
      tTrimR.position.y = -0.268;
      tTrimR.rotation.y = 0.16;
      this.jacketTailR.add(tTrimR);
    }

    // 7. THIGHS & CALVES: Strapped Kunai Holsters with Buckles, Contoured Kneepads & Suneate Shin Guards
    for (const isRight of [false, true]) {
      const sign = isRight ? -1 : 1;
      const thighSocket = this.createBoneSocket(model, isRight ? 'thigh_r' : 'thigh_l');
      if (thighSocket) {
        for (const sy of [-0.14, -0.21]) {
          const strap = new THREE.Mesh(
            new THREE.CylinderGeometry(0.086, 0.084, 0.024, 14),
            this.leatherMat
          );
          strap.position.y = sy;
          thighSocket.add(strap);
          this.latexOnlyNodes.push(strap);

          const strapBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.014), this.metalMat);
          strapBuckle.position.set(sign * 0.02, sy, 0.085);
          thighSocket.add(strapBuckle);
          this.latexOnlyNodes.push(strapBuckle);
        }

        const holster = new THREE.Mesh(
          createContouredPlateGeometry(0.056, 0.115, 0.036, 1.0, 0.72, 0.004),
          this.leatherMat
        );
        holster.rotation.y = Math.PI / 2;
        holster.position.set(sign * 0.09, -0.175, 0.01);
        thighSocket.add(holster);
        this.latexOnlyNodes.push(holster);

        const clip = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.042, 0.018), this.goldMat);
        clip.position.set(sign * 0.11, -0.15, 0.018);
        thighSocket.add(clip);
        this.latexOnlyNodes.push(clip);
      }

      const calfSocket = this.createBoneSocket(model, isRight ? 'calf_r' : 'calf_l');
      if (calfSocket) {
        const kneePad = new THREE.Mesh(
          createContouredPlateGeometry(0.084, 0.092, 0.028, 0.9, 0.78, 0.005),
          this.leatherMat
        );
        kneePad.position.set(0, -0.01, 0.072);
        calfSocket.add(kneePad);

        const kneePlate = new THREE.Mesh(
          createContouredPlateGeometry(0.064, 0.064, 0.014, 0.88, 0.72, 0.004),
          this.metalMat
        );
        kneePlate.position.set(0, -0.01, 0.086);
        calfSocket.add(kneePlate);

        const suneate = new THREE.Mesh(
          createContouredPlateGeometry(0.068, 0.215, 0.022, 0.94, 0.78, 0.005),
          this.secondaryMat
        );
        suneate.position.set(0, -0.18, 0.066);
        suneate.castShadow = true;
        calfSocket.add(suneate);

        for (const ry of [-0.11, -0.20, -0.29]) {
          const wrap = new THREE.Mesh(
            new THREE.TorusGeometry(0.065, 0.007, 6, 14),
            this.accentMat
          );
          wrap.rotation.x = Math.PI / 2;
          wrap.position.y = ry;
          calfSocket.add(wrap);
          this.latexOnlyNodes.push(wrap);
        }
      }
    }

    // 8. HANDS: Wrist Grapple Emitters, Drawn Katana + Ribbon Trail & Captured Trophy Weapons
    const leftHandSocket = this.createBoneSocket(model, 'hand_l');
    if (leftHandSocket) {
      this.leftWristAnchorNode.position.set(0.04, -0.02, 0.035);
      leftHandSocket.add(this.leftWristAnchorNode);

      const leftKnuckle = new THREE.Mesh(
        createContouredPlateGeometry(0.096, 0.086, 0.086, 0.9, 0.9, 0.006),
        this.metalMat
      );
      leftKnuckle.position.set(0.06, -0.02, 0.01);
      this.leftKnuckleGroup.add(leftKnuckle);
      this.leftKnuckleGroup.visible = false;
      leftHandSocket.add(this.leftKnuckleGroup);
    }

    const rightHandSocket = this.createBoneSocket(model, 'hand_r');
    if (rightHandSocket) {
      this.rightWristAnchorNode.position.set(-0.04, -0.02, 0.035);
      rightHandSocket.add(this.rightWristAnchorNode);

      // Katana aligned along clenched right palm
      this.katanaHandGroup.position.set(-0.075, -0.022, 0.018);
      this.katanaHandGroup.rotation.x = Math.PI / 2;
      this.katanaHandGroup.add(this.katanaPivotGroup);

      const handTsuka = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.017, 0.24, 10),
        this.accentMat
      );
      handTsuka.position.y = -0.09;
      this.katanaPivotGroup.add(handTsuka);

      const handPommel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.019, 0.017, 0.024, 10),
        this.goldMat
      );
      handPommel.position.y = -0.21;
      this.katanaPivotGroup.add(handPommel);

      const handTsuba = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 0.011, 16),
        this.goldMat
      );
      handTsuba.scale.set(1, 1, 1.25);
      handTsuba.position.y = 0.03;
      this.katanaPivotGroup.add(handTsuba);

      const bladeMat = new THREE.MeshStandardMaterial({
        color: 0xf1f5f9,
        metalness: 0.98,
        roughness: 0.08,
        emissive: 0x38bdf8,
        emissiveIntensity: 0.32,
      });
      const bladeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.78, 0.034), bladeMat);
      bladeMesh.position.y = 0.44;
      this.katanaPivotGroup.add(bladeMesh);

      const edgeMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        metalness: 0.99,
        roughness: 0.04,
        emissive: 0x7dd3fc,
        emissiveIntensity: 0.55,
      });
      const edgeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.77, 0.013), edgeMat);
      edgeMesh.position.set(0, 0.44, -0.015);
      this.katanaPivotGroup.add(edgeMesh);

      const tipMesh = new THREE.Mesh(new THREE.ConeGeometry(0.015, 0.06, 4), bladeMat);
      tipMesh.rotation.y = Math.PI / 4;
      tipMesh.position.set(0, 0.84, -0.006);
      this.katanaPivotGroup.add(tipMesh);

      this.bladeBaseNode.position.set(0, 0.06, -0.015);
      this.katanaPivotGroup.add(this.bladeBaseNode);
      this.bladeTipNode.position.set(0, 0.86, -0.015);
      this.katanaPivotGroup.add(this.bladeTipNode);
      this.bladeMidNode.position.set(0, 0.44, 0);
      this.katanaPivotGroup.add(this.bladeMidNode);
      this.bladeEdgeNode.position.set(0, 0.44, -0.06);
      this.katanaPivotGroup.add(this.bladeEdgeNode);
      this.leftGripAnchorNode.position.set(0, -0.155, 0);
      this.katanaPivotGroup.add(this.leftGripAnchorNode);

      this.katanaHandGroup.visible = false;
      rightHandSocket.add(this.katanaHandGroup);

      // Trophy 1: Bat
      this.batHandGroup.position.set(-0.075, -0.022, 0.018);
      const batBarrel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.036, 0.062, 0.8, 10),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.72 })
      );
      batBarrel.rotation.x = Math.PI / 2.2;
      batBarrel.position.set(0, 0.04, 0.34);
      this.batHandGroup.add(batBarrel);
      this.batHandGroup.visible = false;
      rightHandSocket.add(this.batHandGroup);

      // Trophy 2: Ninjato
      this.ninjatoHandGroup.position.set(-0.075, -0.022, 0.018);
      this.ninjatoHandGroup.rotation.x = Math.PI / 2;
      const nMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.9,
        roughness: 0.2,
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.25,
      });
      this.ninjatoHandGroup.add(
        new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.22, 8), this.accentMat)
      );
      const nBlade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.76, 0.044), nMat);
      nBlade.position.y = 0.45;
      this.ninjatoHandGroup.add(nBlade);
      this.ninjatoHandGroup.visible = false;
      rightHandSocket.add(this.ninjatoHandGroup);

      // Trophy 3: Rifle
      this.rifleHandGroup.position.set(-0.075, -0.02, 0.025);
      const gMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.85, roughness: 0.3 });
      const rBody = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.58), gMat);
      rBody.position.set(0, 0.04, 0.16);
      this.rifleHandGroup.add(rBody);
      const rBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 10), gMat);
      rBarrel.rotation.x = Math.PI / 2;
      rBarrel.position.set(0, 0.07, 0.52);
      this.rifleHandGroup.add(rBarrel);
      this.rifleMuzzleNode.position.set(0, 0.07, 0.72);
      this.rifleHandGroup.add(this.rifleMuzzleNode);
      this.rifleHandGroup.visible = false;
      rightHandSocket.add(this.rifleHandGroup);

      // Trophy 4: Right Knuckle
      this.knuckleHandGroup.position.set(-0.075, -0.022, 0.018);
      const rkMesh = new THREE.Mesh(
        createContouredPlateGeometry(0.098, 0.088, 0.088, 0.9, 0.9, 0.006),
        this.metalMat
      );
      this.knuckleHandGroup.add(rkMesh);
      this.knuckleHandGroup.visible = false;
      rightHandSocket.add(this.knuckleHandGroup);
    }
  }

  public setSuit(suit: SuitType) {
    this.currentSuit = suit;
    this.applyThemeVisuals();
  }

  public setOutfit(outfit: OutfitMode) {
    this.currentOutfit = outfit;
    this.applyThemeVisuals();
  }

  private applyThemeVisuals() {
    const pal = SUIT_PALETTES[this.currentSuit];
    const isLatex = this.currentOutfit === 'latex';

    this.balaclavaMat.color.setHex(pal.primaryHex);
    this.balaclavaMat.roughness = 0.84;

    this.primaryMat.color.setHex(pal.primaryHex);
    this.primaryMat.roughness = isLatex ? pal.roughness : 0.64;
    this.primaryMat.metalness = isLatex ? pal.metalness : 0.1;

    this.secondaryMat.color.setHex(pal.secondaryHex);
    this.secondaryMat.roughness = pal.roughness;
    this.secondaryMat.metalness = pal.metalness;

    this.accentMat.color.setHex(pal.accentHex);
    this.scarfMat.color.setHex(pal.scarfHex);

    this.irisMat.color.setHex(pal.irisHex);
    this.irisMat.emissive.setHex(pal.visorHex);
    this.irisMat.emissiveIntensity = 0.48;

    const hoodieCols: Record<SuitType, number> = {
      shadow: 0x1a202c,
      ronin: 0x334155,
      ghost: 0xdce5f0,
      oni: 0x5c1919,
      neon: 0x241d4b,
    };
    this.hoodieMat.color.setHex(hoodieCols[this.currentSuit]);

    this.latexOnlyNodes.forEach((n) => (n.visible = isLatex));
    this.hoodieOnlyNodes.forEach((n) => (n.visible = !isLatex));
    this.oniHornNodes.forEach((n) => (n.visible = this.currentSuit === 'oni'));

    if (this.customCrestTexture) this.customCrestTexture.dispose();
    this.customCrestTexture = createBackCrestTexture(pal.crestCss);
    this.crestMat.map = this.customCrestTexture;
    this.crestMat.needsUpdate = true;

    if (this.heroBodyMat) {
      const texSet = getShinobiBodyTextureSet(
        this.sourceAlbedoImg,
        this.sourceNormalImg,
        this.sourceOrmImg,
        this.currentSuit,
        this.currentOutfit
      );
      this.heroBodyMat.map = texSet.map;
      this.heroBodyMat.normalMap = texSet.normalMap;
      this.heroBodyMat.roughnessMap = texSet.roughnessMap;
      this.heroBodyMat.color.setHex(0xffffff);
      this.heroBodyMat.roughness = isLatex ? 0.68 : 0.84;
      this.heroBodyMat.metalness = isLatex ? 0.16 : 0.06;
      this.heroBodyMat.needsUpdate = true;
    }
  }

  public setActiveTrophyWeapon(weapon: EnemyWeaponType | null) {
    this.activeTrophyWeapon = weapon;
  }

  public setShadowSense(active: boolean) {
    this.shadowSenseAlertMesh.visible = active;
  }

  public notifyLandingImpact(impactSpeed: number) {
    this.landTimer = impactSpeed > 11 ? 0.28 : 0.20;
    this.jumpStartTimer = 0;
  }

  public triggerHitReaction(isHeadshot = false) {
    this.hitTimer = 0.34;
    this.hitIsHead = isHeadshot;
  }

  public triggerInteract() {
    this.interactTimer = 0.65;
  }

  public triggerComboSeriesStrike(series: number, strike: number, duration?: number) {
    this.comboSeries = series % 3;
    this.comboStep = strike % 5;
    const dur = duration ?? (this.comboStep === 4 ? 0.86 : 0.72);
    this.comboTimer = dur;
    this.comboDuration = dur;
    this.finisherTimer = 0;
    this.interactTimer = 0;
    this.combatRecoveryTimer = 0;
    this.kenjutsuHolsterTimer = 0;
    this.lastStrikeSeries = this.comboSeries;
    this.lastStrikeStep = this.comboStep;
    this.lastStrikeSign = this.comboStep % 2 === 0 ? 1 : -1;
    this.katanaTimer =
      this.comboSeries === 0 || (this.comboSeries === 2 && this.comboStep === 4) ? dur : 0;
    this.isCurrentStrikeRiposte = this.comboSeries === 0 && this.riposteWindowTimer > 0;
    if (this.isCurrentStrikeRiposte) {
      this.riposteWindowTimer = 0;
    }
    if (this.comboSeries === 0) {
      // Transition naturally into high Jodan / Hasso readiness after signature strikes
      this.kenjutsuStance =
        this.comboStep === 0 || this.comboStep === 2
          ? 'jodan'
          : this.comboStep === 1 || this.comboStep === 3
            ? 'hasso'
            : 'chudan';
      this.kenjutsuStanceTimer = 3.2;
      if (this.activeTrophyWeapon === null) {
        this.kenjutsuBlendWeight = Math.max(this.kenjutsuBlendWeight, 0.78);
      }
    }
  }

  public triggerKatanaStance(stanceIndex: number) {
    const idx = ((stanceIndex % 5) + 5) % 5;
    this.kenjutsuStance = MocapNinjaRig.KENJUTSU_STANCES[idx];
    this.kenjutsuStanceTimer = 3.5;
    this.kenjutsuHolsterTimer = 0;
    this.interactTimer = 0;
    this.combatRecoveryTimer = 0;
    if (this.activeTrophyWeapon === null) {
      this.kenjutsuBlendWeight = Math.max(this.kenjutsuBlendWeight, 0.78);
    }
  }

  public triggerKatanaParry(withRiposte = true) {
    this.riposteWindowTimer = 0.85;
    this.kenjutsuHolsterTimer = 0;
    this.interactTimer = 0;
    this.combatRecoveryTimer = 0;
    this.kenjutsuStance = 'hasso';
    this.kenjutsuStanceTimer = 2.6;
    if (this.activeTrophyWeapon === null) {
      this.kenjutsuBlendWeight = Math.max(this.kenjutsuBlendWeight, 0.78);
    }
    if (withRiposte) {
      const dur = 0.82;
      this.comboSeries = 0;
      this.comboStep = 3;
      this.comboTimer = dur;
      this.comboDuration = dur;
      this.katanaTimer = dur;
      this.finisherTimer = 0;
      this.lastStrikeSeries = 0;
      this.lastStrikeStep = 3;
      this.lastStrikeSign = 1;
      this.isCurrentStrikeRiposte = true;
      this.riposteWindowTimer = 0;
    }
  }

  public triggerShurikenPose(_variant = 0) {
    this.shurikenTimer = 0.34;
    this.interactTimer = 0;
    this.combatRecoveryTimer = 0;
  }

  public triggerFinisher(_variant = 0) {
    this.finisherTimer = 0.52;
    this.comboTimer = 0;
    this.katanaTimer = 0;
    this.interactTimer = 0;
    this.combatRecoveryTimer = 0;
    this.lastStrikeSeries = 0;
    this.lastStrikeStep = 4;
    this.lastStrikeSign = 1;
  }

  public triggerShadowTraversalPellet() {
    this.shurikenTimer = 0.32;
    this.combatRecoveryTimer = 0;
  }

  public triggerShadowTraversalSnareBlast() {
    this.bolaTimer = 0.42;
    this.combatRecoveryTimer = 0;
  }

  public triggerDodge(direction: 'left' | 'right' | 'back' | 'forward' = 'left') {
    this.dodgeTimer = 0.36;
    this.dodgeDuration = 0.36;
    this.dodgeDirection = direction;
    this.interactTimer = 0;
    this.hitTimer = 0;
    this.combatRecoveryTimer = 0;
  }

  public triggerPerfectDodge(direction: 'left' | 'right' | 'back' | 'forward' = 'back') {
    this.dodgeTimer = 0.42;
    this.dodgeDuration = 0.42;
    this.dodgeDirection = direction;
    this.interactTimer = 0;
    this.hitTimer = 0;
    this.combatRecoveryTimer = 0;
    this.setShadowSense(true);
  }

  public triggerAirJuggleStrike(step: number, duration = 0.32) {
    this.airJuggleTimer = duration;
    this.comboTimer = 0;
    this.katanaTimer = duration;
    this.combatRecoveryTimer = 0;
    this.kenjutsuHolsterTimer = 0;
    this.lastStrikeStep = step % 5;
    this.lastStrikeSign = step % 2 === 0 ? 1 : -1;
    if (this.activeTrophyWeapon === null) {
      this.kenjutsuBlendWeight = Math.max(this.kenjutsuBlendWeight, 0.78);
    }
  }

  public triggerRifleShot() {
    this.rifleFireTimer = 0.24;
    this.comboTimer = 0;
    this.katanaTimer = 0;
  }

  public getRightWristPosition(outVec: THREE.Vector3) {
    if (this.isReady) {
      this.rightWristAnchorNode.getWorldPosition(outVec);
    } else {
      this.group.getWorldPosition(outVec);
      outVec.y += 1.2;
    }
  }

  public getLeftWristPosition(outVec: THREE.Vector3) {
    if (this.isReady) {
      this.leftWristAnchorNode.getWorldPosition(outVec);
    } else {
      this.group.getWorldPosition(outVec);
      outVec.y += 1.2;
    }
  }

  public getRifleMuzzlePosition(outVec: THREE.Vector3) {
    if (this.isReady && this.activeTrophyWeapon === 'rifle') {
      this.rifleMuzzleNode.getWorldPosition(outVec);
    } else {
      this.getRightWristPosition(outVec);
    }
  }

  public getLastKenjutsuDebugReport(): KenjutsuDebugReport | null {
    return this.lastKenjutsuDebugReport;
  }

  /**
   * Clean single-clip state machine modeled after Neon-Moto-Rider-Template (LionCharacter.play):
   * guarantees one clean clip at a time via smooth crossFadeTo without phase-fighting blends.
   */
  private playClip(name: string, loop = true, speed = 1.0, fade = 0.16) {
    const next = this.actions.get(name);
    if (!next) return;

    if (this.currentActionClipName === name && loop) {
      next.enabled = true;
      next.setEffectiveTimeScale(speed);
      next.setEffectiveWeight(1);
      return;
    }

    next.reset();
    next.enabled = true;
    next.setEffectiveTimeScale(speed);
    next.setEffectiveWeight(1);
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
    next.clampWhenFinished = !loop;
    if (this.currentAction && this.currentAction !== next) {
      this.currentAction.crossFadeTo(next, fade, true);
    }
    next.play();
    this.currentAction = next;
    this.currentActionClipName = name;
  }

  /**
   * Applies an exact character-space axis rotation onto any glTF bone cleanly
   * after the AnimationMixer updates, guaranteeing zero axis/roll distortion.
   */
  private applyBoneCharRotation(bone: THREE.Object3D | null, charAxis: THREE.Vector3, angle: number) {
    if (!bone || Math.abs(angle) < 1e-4) return;
    bone.quaternion.normalize();
    bone.getWorldQuaternion(this._boneWQuat);
    this._bonePivotQuat.copy(this._pivotWorldQuatInv).multiply(this._boneWQuat).normalize();
    this._bonePivotQuatInv.copy(this._bonePivotQuat).invert();
    this._localAxis.copy(charAxis).applyQuaternion(this._bonePivotQuatInv).normalize();
    this._addQuat.setFromAxisAngle(this._localAxis, angle);
    bone.quaternion.multiply(this._addQuat).normalize();
  }

  /**
   * Applies an exact character-space quaternion onto any glTF bone cleanly
   * after the AnimationMixer updates (used for multi-axis posture & inverse thigh decoupling).
   */
  private applyBoneCharQuat(bone: THREE.Object3D | null, charQuat: THREE.Quaternion) {
    if (!bone) return;
    bone.quaternion.normalize();
    bone.getWorldQuaternion(this._boneWQuat);
    this._bonePivotQuat.copy(this._pivotWorldQuatInv).multiply(this._boneWQuat).normalize();
    this._bonePivotQuatInv.copy(this._bonePivotQuat).invert();
    this._boneCharDeltaQuat.copy(this._bonePivotQuatInv).multiply(charQuat).multiply(this._bonePivotQuat).normalize();
    bone.quaternion.multiply(this._boneCharDeltaQuat).normalize();
  }

  /**
   * Computes distal bone direction (+Y) in character space (+X left, +Y up, +Z forward)
   * using zero-GC pre-allocated buffers.
   */
  private getBoneCharDir(bone: THREE.Object3D | null, outDir: THREE.Vector3): boolean {
    if (!bone) return false;
    bone.getWorldQuaternion(this._boneWQuat);
    this._bonePivotQuat.copy(this._pivotWorldQuatInv).multiply(this._boneWQuat);
    outDir.set(0, 1, 0).applyQuaternion(this._bonePivotQuat).normalize();
    return true;
  }

  /**
   * Steers an anatomical joint flexion angle (e.g. elbow bend between upperarm & lowerarm)
   * around its true cross-product hinge axis so forearms tuck naturally without twisting sideways.
   */
  private applyJointFlexTarget(
    upperBone: THREE.Object3D | null,
    lowerBone: THREE.Object3D | null,
    upperDir: THREE.Vector3,
    lowerDir: THREE.Vector3,
    fallbackAxis: THREE.Vector3,
    targetAngle: number,
    blendStrength: number
  ) {
    if (!upperBone || !lowerBone || blendStrength <= 1e-4) return;
    if (!this.getBoneCharDir(upperBone, upperDir) || !this.getBoneCharDir(lowerBone, lowerDir)) return;
    const dot = THREE.MathUtils.clamp(upperDir.dot(lowerDir), -1, 1);
    const curBend = Math.acos(dot);
    this._bendAxis.crossVectors(upperDir, lowerDir);
    if (this._bendAxis.lengthSq() < 0.02) {
      this._bendAxis.copy(fallbackAxis);
    } else {
      this._bendAxis.normalize();
    }
    const delta = THREE.MathUtils.clamp((targetAngle - curBend) * blendStrength, -0.95, 0.95);
    if (Math.abs(delta) > 1e-4) {
      this.applyBoneCharRotation(lowerBone, this._bendAxis, delta);
    }
  }

  public update(
    dt: number,
    state: 'GROUND' | 'AIR' | 'SWINGING' | 'WALL_RUN' | 'WALL_STICK' | 'ZIP_TO_WALL' | 'SHADOW_STRIKE' | 'VAULTING',
    speed: number,
    isSprinting: boolean,
    isSwinging: boolean,
    isWallRunning: boolean,
    _activeAnchorSide: 'left' | 'right' = 'right',
    bankAngle = 0,
    superheroLandingTimer = 0,
    isDiving = false,
    isAirTricking = false,
    isCrouching = false,
    isInCombat = false,
    isAcrobaticLeap = false,
    isSliding = false,
    _isWallBouncing = false,
    isLandingRolling = false,
    isParrying = false,
    _isSkidTurning = false,
    _skidTurnSign = 1,
    accelForwardLean = 0,
    bioContext?: NinjaBiomechanicsContext,
    isMounted = false
  ) {
    this.animTime += dt;
    if (this.comboTimer > 0) this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.katanaTimer > 0) this.katanaTimer = Math.max(0, this.katanaTimer - dt);
    if (this.shurikenTimer > 0) this.shurikenTimer = Math.max(0, this.shurikenTimer - dt);
    if (this.finisherTimer > 0) this.finisherTimer = Math.max(0, this.finisherTimer - dt);
    if (this.bolaTimer > 0) this.bolaTimer = Math.max(0, this.bolaTimer - dt);
    if (this.dodgeTimer > 0) this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    if (this.airJuggleTimer > 0) this.airJuggleTimer = Math.max(0, this.airJuggleTimer - dt);
    if (this.rifleFireTimer > 0) this.rifleFireTimer = Math.max(0, this.rifleFireTimer - dt);
    if (this.jumpStartTimer > 0) this.jumpStartTimer = Math.max(0, this.jumpStartTimer - dt);
    if (this.landTimer > 0) this.landTimer = Math.max(0, this.landTimer - dt);
    if (this.hitTimer > 0) this.hitTimer = Math.max(0, this.hitTimer - dt);
    if (this.interactTimer > 0) this.interactTimer = Math.max(0, this.interactTimer - dt);
    if (this.combatRecoveryTimer > 0) this.combatRecoveryTimer = Math.max(0, this.combatRecoveryTimer - dt);
    if (this.riposteWindowTimer > 0) this.riposteWindowTimer = Math.max(0, this.riposteWindowTimer - dt);
    if (isParrying) this.riposteWindowTimer = Math.max(this.riposteWindowTimer, 0.85);
    if (this.kenjutsuStanceTimer > 0) {
      this.kenjutsuStanceTimer = Math.max(0, this.kenjutsuStanceTimer - dt);
      if (this.kenjutsuStanceTimer === 0) {
        this.kenjutsuStance = 'chudan';
      }
    }

    if (!this.isReady || !this.mixer) return;

    const damp = (cur: number, tgt: number, spd = 14) => THREE.MathUtils.damp(cur, tgt, spd, dt);

    // Cancel interact immediately if player starts moving, jumping, or fighting
    if (this.interactTimer > 0 && (speed > 0.6 || state !== 'GROUND' || this.comboTimer > 0)) {
      this.interactTimer = 0;
    }

    // Track takeoff and landing impact edges cleanly
    const groundedNow = state === 'GROUND';
    const vertVel = bioContext?.verticalVelocity ?? 0;
    if (this.wasGrounded && !groundedNow && (isAcrobaticLeap || vertVel > 2.5)) {
      this.jumpStartTimer = 0.28;
    }
    if (!this.wasGrounded && groundedNow) {
      this.landTimer = speed > 6.5 ? 0.20 : 0.28;
      this.jumpStartTimer = 0;
    }
    this.wasGrounded = groundedNow;

    const isDead = !!bioContext?.isDead;
    const strikeActive =
      this.comboTimer > 0 ||
      this.airJuggleTimer > 0 ||
      this.finisherTimer > 0 ||
      this.shurikenTimer > 0 ||
      this.bolaTimer > 0;
    if (this.wasStrikeActive && !strikeActive && !isDead && this.dodgeTimer <= 0) {
      this.combatRecoveryTimer = this.COMBAT_RECOVERY_DURATION;
    }
    this.wasStrikeActive = strikeActive;

    const comboActive = this.comboTimer > 0 || this.airJuggleTimer > 0 || this.finisherTimer > 0;
    const usingRifle = this.activeTrophyWeapon === 'rifle';

    let isSprintClip = false;
    let pelvisBobDelta = 0;

    const isKatanaFencingClip =
      this.activeTrophyWeapon === null &&
      !usingRifle &&
      !(this.comboTimer > 0 && this.comboSeries === 1);

    const baseKatanaLocomotionClip = !groundedNow
      ? 'Jump_Loop'
      : speed < 0.28
        ? 'Idle_Loop'
        : isSprinting
          ? 'Sprint_Loop'
          : 'Walk_Loop';
    const baseKatanaLocomotionRate = !groundedNow
      ? 1.0
      : speed < 0.28
        ? 1.0
        : isSprinting
          ? THREE.MathUtils.clamp(speed / 9.8, 0.94, 1.22)
          : THREE.MathUtils.clamp(speed / 3.4, 0.88, 1.24);

    // 1. Clean Single-Clip State Machine (Preserve Walk_Loop / Sprint_Loop legs even during upper-body combat)
    if (isDead) {
      this.playClip('Death01', false, 1.0, 0.14);
    } else if (isMounted) {
      if (comboActive) {
        this.playClip('Sword_Attack', false, 1.45, 0.08);
      } else if (speed > 1.2) {
        this.playClip('Driving_Loop', true, 1.0 + Math.min(0.65, speed / 42), 0.16);
      } else {
        this.playClip('Sitting_Idle_Loop', true, 1.0, 0.16);
      }
    } else if (this.dodgeTimer > 0 || isLandingRolling) {
      this.playClip('Roll', false, 1.55, 0.08);
    } else if (this.finisherTimer > 0 || this.airJuggleTimer > 0) {
      if (isKatanaFencingClip) {
        if (groundedNow && isSprinting) isSprintClip = true;
        this.playClip(baseKatanaLocomotionClip, true, baseKatanaLocomotionRate, 0.07);
      } else {
        this.playClip('Sword_Attack', false, 1.65, 0.07);
      }
    } else if (this.comboTimer > 0) {
      if (this.comboSeries === 1 || this.activeTrophyWeapon === 'knuckle') {
        this.playClip(this.comboStep % 2 === 0 ? 'Punch_Jab' : 'Punch_Cross', false, 1.48, 0.07);
      } else if (isKatanaFencingClip) {
        if (groundedNow && isSprinting) isSprintClip = true;
        this.playClip(baseKatanaLocomotionClip, true, baseKatanaLocomotionRate, 0.07);
      } else {
        this.playClip('Sword_Attack', false, 1.38 + (this.comboStep === 4 ? 0.30 : 0), 0.07);
      }
    } else if (this.rifleFireTimer > 0) {
      this.playClip('Pistol_Shoot', false, 1.60, 0.05);
    } else if (this.shurikenTimer > 0 || this.bolaTimer > 0) {
      this.playClip('Punch_Jab', false, 1.65, 0.07);
    } else if (this.hitTimer > 0) {
      this.playClip(this.hitIsHead ? 'Hit_Head' : 'Hit_Chest', false, 1.15, 0.06);
    } else if (isParrying) {
      if (isKatanaFencingClip) {
        if (groundedNow && isSprinting) isSprintClip = true;
        this.playClip(baseKatanaLocomotionClip, true, baseKatanaLocomotionRate, 0.10);
      } else {
        this.playClip('Sword_Idle', true, 1.0, 0.10);
      }
    } else if (isWallRunning) {
      isSprintClip = true;
      this.playClip('Sprint_Loop', true, 1.12, 0.14);
    } else if (state === 'AIR' || isSwinging || state === 'ZIP_TO_WALL' || state === 'SHADOW_STRIKE' || state === 'VAULTING') {
      if (this.jumpStartTimer > 0 && !isSwinging) {
        this.playClip('Jump_Start', false, 1.42, 0.06);
      } else {
        this.playClip('Jump_Loop', true, isAirTricking ? 1.25 : 0.98, 0.14);
      }
    } else if ((superheroLandingTimer > 0 && speed < 1.8) || isSliding || isCrouching) {
      const crouchRate = isCrouching && speed > 0.35 ? 1.15 : 1.0;
      this.playClip('Crouch_Idle_Loop', true, crouchRate, 0.12);
    } else if (this.interactTimer > 0) {
      this.playClip('Interact', false, 1.30, 0.1);
    } else if (this.landTimer > 0 && speed < 1.8) {
      this.playClip('Jump_Land', false, 1.35, 0.08);
    } else if (usingRifle && speed < 0.35) {
      const aimPitch = bioContext?.aimPitch ?? 0;
      if (Math.abs(aimPitch) > 0.18) {
        this.playClip(aimPitch < 0 ? 'Pistol_Aim_Up' : 'Pistol_Aim_Down', true, 1.0, 0.14);
      } else {
        this.playClip('Pistol_Aim_Neutral', true, 1.0, 0.14);
      }
    } else if (speed < 0.28) {
      // Pure calm upright template Idle_Loop (Kenjutsu stances layer cleanly over upright Idle_Loop)
      const idleFade = this.combatRecoveryTimer > 0 ? 0.22 : 0.16;
      if (isInCombat && !isKatanaFencingClip) {
        this.playClip('Sword_Idle', true, 1.0, idleFade);
      } else {
        this.playClip('Idle_Loop', true, 1.0, idleFade);
      }
    } else if (!isSprinting) {
      // Normal WASD without Shift -> clean steady template Walk_Loop (zero Jog_Fwd_Loop crouch)
      const walkRate = THREE.MathUtils.clamp(speed / 3.4, 0.88, 1.24);
      this.playClip('Walk_Loop', true, walkRate, 0.16);
    } else {
      // Shift + WASD -> athletic Sprint_Loop
      isSprintClip = true;
      const sprintRate = THREE.MathUtils.clamp(speed / 9.8, 0.94, 1.22);
      this.playClip('Sprint_Loop', true, sprintRate, 0.16);
    }

    this.mixer.update(Math.max(0, Math.min(dt, 0.05)));

    // 2. Post-Mixer Closed-Loop Posture & 0° Head Horizon Stabilization
    const aimPitchVal = bioContext?.aimPitch ?? 0;
    const isRifleUpDownAim = usingRifle && speed < 0.35 && Math.abs(aimPitchVal) > 0.18;
    const safeAirTricking = !groundedNow && isAirTricking;
    const postureExcluded =
      isDead ||
      isMounted ||
      isSliding ||
      isCrouching ||
      isWallRunning ||
      state === 'WALL_STICK' ||
      isLandingRolling ||
      this.dodgeTimer > 0 ||
      safeAirTricking ||
      isRifleUpDownAim;

    this.postureStabilizeWeight = damp(this.postureStabilizeWeight, postureExcluded ? 0 : 1, 18);
    this.sprintBlendWeight = damp(
      this.sprintBlendWeight,
      !postureExcluded && groundedNow && isSprintClip && !strikeActive ? 1 : 0,
      12
    );

    const isKatanaStrike =
      this.activeTrophyWeapon === null &&
      ((this.comboTimer > 0 && (this.comboSeries === 0 || (this.comboSeries === 2 && this.comboStep === 4))) ||
        this.katanaTimer > 0 ||
        this.finisherTimer > 0);
    if (!isKatanaStrike) {
      this.isCurrentStrikeRiposte = false;
    }
    const isUnarmedStrike =
      strikeActive && !isKatanaStrike && (this.comboSeries === 1 || this.activeTrophyWeapon === 'knuckle');
    const isKenjutsuGuardActive =
      this.activeTrophyWeapon === null &&
      !isUnarmedStrike &&
      !usingRifle &&
      (isParrying || (isInCombat && (groundedNow || isWallRunning || state === 'AIR')));

    const isKatanaReadyNow =
      !postureExcluded && !isMounted && !isSwinging && !isWallRunning && (isKatanaStrike || isKenjutsuGuardActive);

    if (isKatanaReadyNow) {
      this.kenjutsuHolsterTimer = 0;
      this.wasKatanaReady = true;
    } else if (this.wasKatanaReady) {
      this.wasKatanaReady = false;
      if (
        !postureExcluded &&
        !isMounted &&
        !isSwinging &&
        !isWallRunning &&
        this.activeTrophyWeapon === null &&
        !isUnarmedStrike
      ) {
        this.kenjutsuHolsterTimer = this.KENJUTSU_HOLSTER_DURATION;
      }
    }

    if (
      postureExcluded ||
      isMounted ||
      isSwinging ||
      isWallRunning ||
      this.activeTrophyWeapon !== null ||
      isUnarmedStrike
    ) {
      this.kenjutsuHolsterTimer = 0;
    } else if (this.kenjutsuHolsterTimer > 0) {
      this.kenjutsuHolsterTimer = Math.max(0, this.kenjutsuHolsterTimer - dt);
    }

    const isHolstering = this.kenjutsuHolsterTimer > 0;
    const useKenjutsuFencing = isKatanaReadyNow || isHolstering;

    if (isKatanaStrike || isParrying) {
      this.kenjutsuBlendWeight = Math.max(this.kenjutsuBlendWeight, 0.78);
    }
    this.kenjutsuBlendWeight = damp(
      this.kenjutsuBlendWeight,
      useKenjutsuFencing ? 1 : 0,
      isKatanaStrike || isParrying ? 56 : isHolstering ? 16 : 16
    );

    if (this.modelScene) {
      this.modelPivot.updateMatrixWorld(true);
      this.modelPivot.getWorldQuaternion(this._pivotWorldQuat);
      this._pivotWorldQuatInv.copy(this._pivotWorldQuat).invert();

      const wPosture = this.postureStabilizeWeight;
      const kW = this.kenjutsuBlendWeight;

      // Evaluate target Kenjutsu pose (Gohon Kamae stance, 5-strike high-arc cascade, Parry-Riposte, OR smooth lowering to hip)
      if (useKenjutsuFencing || kW > 0.005) {
        if (isKatanaStrike) {
          const isFin = this.finisherTimer > 0;
          const isJuggle = this.airJuggleTimer > 0;
          const activeDur = isFin ? 0.52 : isJuggle ? 0.32 : Math.max(0.01, this.comboDuration);
          const activeRem = isFin ? this.finisherTimer : isJuggle ? this.airJuggleTimer : this.comboTimer;
          const tStrike = THREE.MathUtils.clamp(1 - activeRem / activeDur, 0, 1);
          if (this.isCurrentStrikeRiposte && !isFin && !isJuggle) {
            evaluateKenjutsuRipostePose(tStrike, this.kenjutsuPose);
          } else {
            const strikeIdx = isFin
              ? 4
              : isJuggle
                ? this.lastStrikeStep === 0
                  ? 4
                  : this.lastStrikeStep === 1
                    ? 2
                    : 1
                : this.lastStrikeStep;
            evaluateKenjutsuStrikePose(strikeIdx, tStrike, this.kenjutsuPose);
          }
        } else if (isHolstering) {
          const holsterProgress = 1 - this.kenjutsuHolsterTimer / this.KENJUTSU_HOLSTER_DURATION;
          evaluateKenjutsuHolsterPose(holsterProgress, this.kenjutsuPose);
        } else {
          evaluateKenjutsuIdlePose(this.kenjutsuStance, this.animTime, isParrying, this.kenjutsuPose);
        }
      }

      // A) Lower Kinetic Chain: full stance lunge when stationary, OR upper-torso yaw twist when moving (pelvis & legs keep pure Walk_Loop/Sprint_Loop)
      if (kW > 0.005 && !isMounted && !isDead) {
        const kp = this.kenjutsuPose;
        const isStationaryGrounded = groundedNow && this.airJuggleTimer <= 0 && speed < 0.45;
        if (isStationaryGrounded) {
          this.applyBoneCharRotation(this.bonePelvis, this._axisY, kp.hipYaw * kW);
          this.applyBoneCharRotation(this.boneSpine2, this._axisY, kp.spineYaw * 0.55 * kW);
          this.applyBoneCharRotation(this.boneSpine3, this._axisY, kp.spineYaw * 0.45 * kW);

          const leadIsLeft = kp.stanceSide < 0;
          const thighLead = leadIsLeft ? this.boneThighL : this.boneThighR;
          const calfLead = leadIsLeft ? this.boneCalfL : this.boneCalfR;
          const footLead = leadIsLeft ? this.boneFootL : this.boneFootR;
          const thighRear = leadIsLeft ? this.boneThighR : this.boneThighL;
          const calfRear = leadIsLeft ? this.boneCalfR : this.boneCalfL;

          const lunge = kp.lungeAmount;
          const stompBonus = kp.frontFootStomp * 0.10;
          this.applyBoneCharRotation(thighLead, this._axisX, -(0.28 * lunge + stompBonus) * kW);
          this.applyBoneCharRotation(calfLead, this._axisX, (0.42 * lunge + stompBonus * 1.3) * kW);
          this.applyBoneCharRotation(footLead, this._axisX, -(0.14 * lunge + stompBonus * 0.3) * kW);
          this.applyBoneCharRotation(thighRear, this._axisX, 0.22 * lunge * kW);
          this.applyBoneCharRotation(calfRear, this._axisX, 0.16 * lunge * kW);
          pelvisBobDelta += kp.pelvisBob * kW;
        } else {
          // Moving / Running / Air: preserve normal Walk_Loop / Sprint_Loop pelvis & legs; apply torso yaw twist only on spine_02 / spine_03
          this.applyBoneCharRotation(this.boneSpine2, this._axisY, kp.spineYaw * 0.55 * kW);
          this.applyBoneCharRotation(this.boneSpine3, this._axisY, kp.spineYaw * 0.45 * kW);
        }
      }

      if (strikeActive && !isKatanaStrike && !isMounted && !isDead) {
        const isThrow = this.shurikenTimer > 0 || this.bolaTimer > 0;
        const activeDur = isThrow ? 0.34 : Math.max(0.01, this.comboDuration);
        const activeRem = isThrow ? Math.max(this.shurikenTimer, this.bolaTimer) : this.comboTimer;
        const t = THREE.MathUtils.clamp(1 - activeRem / activeDur, 0, 1);

        const wind = t < 0.24 ? Math.sin((t / 0.24) * Math.PI) : 0;
        const impact = Math.sin(Math.PI * THREE.MathUtils.smoothstep(t, 0.14, 0.78));
        const lunge = THREE.MathUtils.smoothstep(t, 0.08, 0.30) * (1 - THREE.MathUtils.smoothstep(t, 0.66, 1.0));
        const sign = this.lastStrikeSign;
        const stepIdx = this.lastStrikeStep;
        const seriesTorqueMult = this.lastStrikeSeries === 1 ? 1.15 : 1.0;

        const hipYaw = (-sign * 0.16 * wind + sign * 0.30 * impact) * seriesTorqueMult;
        const spineYaw = (-sign * 0.12 * wind + sign * 0.24 * impact) * seriesTorqueMult;

        this.applyBoneCharRotation(this.bonePelvis, this._axisY, hipYaw);
        this.applyBoneCharRotation(this.boneSpine2, this._axisY, spineYaw * 0.55);
        this.applyBoneCharRotation(this.boneSpine3, this._axisY, spineYaw * 0.45);

        if (groundedNow && this.airJuggleTimer <= 0) {
          const leadIsLeft = sign > 0;
          const thighLead = leadIsLeft ? this.boneThighL : this.boneThighR;
          const calfLead = leadIsLeft ? this.boneCalfL : this.boneCalfR;
          const footLead = leadIsLeft ? this.boneFootL : this.boneFootR;
          const thighRear = leadIsLeft ? this.boneThighR : this.boneThighL;
          const calfRear = leadIsLeft ? this.boneCalfR : this.boneCalfL;

          const stepStrength = stepIdx === 3 ? 1.2 : 1.0;
          this.applyBoneCharRotation(thighLead, this._axisX, -0.26 * lunge * stepStrength);
          this.applyBoneCharRotation(calfLead, this._axisX, 0.38 * lunge * stepStrength);
          this.applyBoneCharRotation(footLead, this._axisX, -0.12 * lunge * stepStrength);
          this.applyBoneCharRotation(thighRear, this._axisX, 0.18 * lunge * stepStrength);
          this.applyBoneCharRotation(calfRear, this._axisX, 0.14 * lunge * stepStrength);
          pelvisBobDelta -= 0.032 * lunge * stepStrength;
        }

        this.modelPivot.updateMatrixWorld(true);
        if (this.comboSeries === 1 || this.activeTrophyWeapon === 'knuckle') {
          const offUpper = sign > 0 ? this.boneUpperArmR : this.boneUpperArmL;
          const offLower = sign > 0 ? this.boneLowerArmR : this.boneLowerArmL;
          const offUpperDir = sign > 0 ? this._uArmDirR : this._uArmDirL;
          const offLowerDir = sign > 0 ? this._fArmDirR : this._fArmDirL;
          this.applyBoneCharRotation(offUpper, this._axisZ, (sign > 0 ? 0.18 : -0.18) * lunge);
          this.applyBoneCharRotation(offUpper, this._axisX, -0.34 * lunge);
          this.modelPivot.updateMatrixWorld(true);
          this.applyJointFlexTarget(offUpper, offLower, offUpperDir, offLowerDir, this._negAxisX, 1.82, 0.70 * lunge);
        } else {
          const slashPitch =
            stepIdx === 0 ? 0.14 : stepIdx === 1 ? -0.24 : stepIdx === 2 ? 0.04 : stepIdx === 3 ? -0.16 : 0.22;
          const slashRoll =
            stepIdx === 0 ? -0.20 : stepIdx === 1 ? 0.26 : stepIdx === 2 ? 0.32 : stepIdx === 3 ? 0.0 : -0.28;
          this.applyBoneCharRotation(this.boneUpperArmR, this._axisX, slashPitch * impact);
          this.applyBoneCharRotation(this.boneUpperArmR, this._axisY, slashRoll * impact);
        }
      }

      // B) Stage 1: Closed-Loop Torso Upright Alignment (pelvis + exact inverse thighs -> spine_02 -> spine_03)
      //    Note: spine_01 is intentionally NEVER touched because it has zero tracks in anims.glb.
      if (wPosture > 0.005 && this.bonePelvis && this.boneSpine3) {
        const targetTorsoPitch = isSprintClip && groundedNow && !strikeActive ? 0.045 : 0.01;
        const measureSegment = (upperBone: THREE.Object3D) => {
          this.modelPivot.updateMatrixWorld(true);
          this.bonePelvis!.getWorldPosition(this._torsoPelvisPos);
          upperBone.getWorldPosition(this._torsoChestPos);
          this.modelPivot.worldToLocal(this._torsoPelvisPos);
          this.modelPivot.worldToLocal(this._torsoChestPos);
          this._torsoVec.subVectors(this._torsoChestPos, this._torsoPelvisPos);
          const safeY = Math.max(0.08, this._torsoVec.y);
          return {
            pitch: Math.atan2(this._torsoVec.z, safeY),
            roll: Math.atan2(this._torsoVec.x, safeY),
          };
        };

        // 1. Pelvis portion (~52%) + exact inverse thigh decoupling so boots remain locked on clip floor height
        const m0 = measureSegment(this.boneSpine3);
        const needPitch0 = THREE.MathUtils.clamp((targetTorsoPitch - m0.pitch) * wPosture, -0.75, 0.75);
        const needRoll0 = THREE.MathUtils.clamp(m0.roll * wPosture, -0.35, 0.35);
        const pelvPitch = THREE.MathUtils.clamp(needPitch0 * 0.52, -0.36, 0.36);
        const pelvRoll = THREE.MathUtils.clamp(needRoll0 * 0.52, -0.18, 0.18);

        if (Math.abs(pelvPitch) > 1e-4 || Math.abs(pelvRoll) > 1e-4) {
          this._torsoEuler.set(pelvPitch, 0, pelvRoll, 'YXZ');
          this._pelvisFixQuat.setFromEuler(this._torsoEuler);
          this._pelvisFixQuatInv.copy(this._pelvisFixQuat).invert();
          this.applyBoneCharQuat(this.bonePelvis, this._pelvisFixQuat);
          this.modelPivot.updateMatrixWorld(true);
          this.applyBoneCharQuat(this.boneThighL, this._pelvisFixQuatInv);
          this.applyBoneCharQuat(this.boneThighR, this._pelvisFixQuatInv);
        }

        // 2. Spine_02 (lever arm from spine_02 to spine_03 is ~0.5x pelvis->spine_03, so 1.65x closes spine_03-pelvis)
        const m1 = measureSegment(this.boneSpine3);
        const s2Pitch = THREE.MathUtils.clamp((targetTorsoPitch - m1.pitch) * 1.65 * wPosture, -0.45, 0.45);
        const s2Roll = THREE.MathUtils.clamp(m1.roll * 1.65 * wPosture, -0.25, 0.25);
        if (Math.abs(s2Pitch) > 1e-4 || Math.abs(s2Roll) > 1e-4) {
          this._torsoEuler.set(s2Pitch, 0, s2Roll, 'YXZ');
          this._torsoFixQuat.setFromEuler(this._torsoEuler);
          this.applyBoneCharQuat(this.boneSpine2, this._torsoFixQuat);
        }

        // 3. Spine_03 (lever arm spine_03->neck_01 is ~0.35x of pelvis->neck_01, so 2.2x closes upper chest cleanly)
        const upperTargetBone = this.boneNeck ?? this.boneSpine3;
        const m2 = measureSegment(upperTargetBone);
        const s3Pitch = THREE.MathUtils.clamp((targetTorsoPitch - m2.pitch) * 2.2 * wPosture, -0.38, 0.38);
        const s3Roll = THREE.MathUtils.clamp(m2.roll * 2.2 * wPosture, -0.24, 0.24);
        if (Math.abs(s3Pitch) > 1e-4 || Math.abs(s3Roll) > 1e-4) {
          this._torsoEuler.set(s3Pitch, 0, s3Roll, 'YXZ');
          this._torsoFixQuat.setFromEuler(this._torsoEuler);
          this.applyBoneCharQuat(this.boneSpine3, this._torsoFixQuat);
        }

        // Gentle sprint ribcage arm tuck so elbows stay athletic once torso is upright
        if (this.sprintBlendWeight > 0.01 && kW < 0.25) {
          const sW = this.sprintBlendWeight;
          this.modelPivot.updateMatrixWorld(true);
          if (this.getBoneCharDir(this.boneUpperArmL, this._uArmDirL) && this._uArmDirL.x > 0.12) {
            this.applyBoneCharRotation(this.boneUpperArmL, this._axisZ, -Math.min(0.14, (this._uArmDirL.x - 0.12) * 0.45) * sW);
          }
          if (this.getBoneCharDir(this.boneUpperArmR, this._uArmDirR) && this._uArmDirR.x < -0.12) {
            this.applyBoneCharRotation(this.boneUpperArmR, this._axisZ, Math.min(0.14, (-this._uArmDirR.x - 0.12) * 0.45) * sW);
          }
        }
      }

      // C) Subtle Target Head Gaze (yaw-only when horizon lock is active so head never nods up/down)
      const trackGaze =
        bioContext?.lookTargetWorld &&
        !isDead &&
        !isLandingRolling &&
        this.dodgeTimer <= 0 &&
        (usingRifle || isInCombat || strikeActive || isSwinging);
      if (trackGaze && bioContext?.lookTargetWorld) {
        this.group.getWorldPosition(this._charPos);
        computeHeadLookAngles(
          bioContext.worldPos ?? this._charPos,
          bioContext.facingAngle ?? 0,
          bioContext.lookTargetWorld,
          this._lookAngles
        );
        this._lookAngles.yaw = THREE.MathUtils.clamp(this._lookAngles.yaw, -0.45, 0.45);
        this._lookAngles.pitch = postureExcluded
          ? THREE.MathUtils.clamp(this._lookAngles.pitch, -0.18, 0.18)
          : 0;
      } else {
        this._lookAngles.yaw = 0;
        this._lookAngles.pitch = 0;
      }
      this.lookYawSmooth = damp(this.lookYawSmooth, this._lookAngles.yaw, 10);
      this.lookPitchSmooth = damp(this.lookPitchSmooth, this._lookAngles.pitch, 10);

      if (Math.abs(this.lookYawSmooth) > 1e-3 || Math.abs(this.lookPitchSmooth) > 1e-3) {
        this.applyBoneCharRotation(this.boneNeck, this._axisY, this.lookYawSmooth * 0.35);
        this.applyBoneCharRotation(this.boneNeck, this._axisX, this.lookPitchSmooth * 0.30);
        this.applyBoneCharRotation(this.boneHead, this._axisY, this.lookYawSmooth * 0.65);
        this.applyBoneCharRotation(this.boneHead, this._axisX, this.lookPitchSmooth * 0.55);
      }

      // D) Stage 2: Closed-Loop 0.0° Skull Horizon Lock via headSocket (neck_01 -> Head)
      //    Aligns skullUp strictly to character +Y, forcing eyePitch == 0° and headRoll == 0° while preserving yaw.
      if (wPosture > 0.005 && this.headSocket && this.boneHead) {
        const alignSkullStep = (bone: THREE.Object3D | null, fraction: number) => {
          if (!bone || fraction <= 1e-4) return;
          this.modelPivot.updateMatrixWorld(true);
          this.headSocket!.getWorldQuaternion(this._boneWQuat);
          this._bonePivotQuat.copy(this._pivotWorldQuatInv).multiply(this._boneWQuat);
          this._skullUp.set(0, 1, 0).applyQuaternion(this._bonePivotQuat).normalize();
          if (this._skullUp.y > -0.95 && this._skullUp.y < 0.99998) {
            this._skullAlignQuat.setFromUnitVectors(this._skullUp, this._axisY);
            this._tmpQuat.copy(this._identityQuat).slerp(this._skullAlignQuat, fraction);
            this.applyBoneCharQuat(bone, this._tmpQuat);
          }
        };

        alignSkullStep(this.boneNeck, 0.38 * wPosture);
        alignSkullStep(this.boneHead, wPosture);
      }

      const dbgActive = isDebugKenjutsuActive();
      if (dbgActive && this.bonePelvis && this.boneThighL && this.boneThighR) {
        this._dbgPelvisPre.copy(this.bonePelvis.quaternion);
        this._dbgThighLPre.copy(this.boneThighL.quaternion);
        this._dbgThighRPre.copy(this.boneThighR.quaternion);
      }

      // E) Stage 3: Right Clavicle + Two-Bone IK (upperarm_r -> lowerarm_r -> hand_r), Hand-Only Blade Hasuji Alignment,
      //    and Left-Arm Counterweight (strictly AFTER spine/head lock & right arm)
      let stage3SolvedRightArm = false;
      let dbgClavicleOk = true;
      let dbgTargetReachable = true;
      let dbgWristError = 0;
      let dbgElbowBendRad = 0;
      let dbgElbowPoleDot = 1;
      let dbgBladeTipDot = 1;
      let dbgLeftIndependent = true;
      let dbgFingerPreserved = true;

      if (kW > 0.005 && this.boneSpine3 && !isMounted && !isDead) {
        const kp = this.kenjutsuPose;
        stage3SolvedRightArm = true;

        // 1. Apply right clavicle lift & forward protraction in character space
        if (this.boneClavicleR && this.boneUpperArmR) {
          this.modelPivot.updateMatrixWorld(true);
          this.boneClavicleR.getWorldPosition(this._kCurBase);
          this.boneUpperArmR.getWorldPosition(this._kCurTip);
          this.modelPivot.worldToLocal(this._kCurBase);
          this.modelPivot.worldToLocal(this._kCurTip);
          this._kCurTipDir.subVectors(this._kCurTip, this._kCurBase);
          if (dbgActive) {
            this._dbgClavDirPre.copy(this._kCurTipDir).normalize();
          }
          if (this._kCurTipDir.lengthSq() > 1e-5) {
            this._kCurTipDir.normalize();
            this._kCurEdgeDir
              .set(
                -Math.cos(kp.rClavicleLift) * Math.cos(kp.rClavicleFwd),
                Math.sin(kp.rClavicleLift),
                Math.sin(kp.rClavicleFwd)
              )
              .normalize();
            if (this._kCurTipDir.dot(this._kCurEdgeDir) > -0.999) {
              this._tmpQuat.setFromUnitVectors(this._kCurTipDir, this._kCurEdgeDir);
              this._kClavStepQuat.copy(this._identityQuat).slerp(this._tmpQuat, kW);
              this.applyBoneCharQuat(this.boneClavicleR, this._kClavStepQuat);
            }
          }
          if (dbgActive) {
            this.modelPivot.updateMatrixWorld(true);
            this.boneClavicleR.getWorldPosition(this._dbgClavPos);
            this.boneUpperArmR.getWorldPosition(this._dbgShPos);
            this.modelPivot.worldToLocal(this._dbgClavPos);
            this.modelPivot.worldToLocal(this._dbgShPos);
            this._dbgClavDirPost.subVectors(this._dbgShPos, this._dbgClavPos).normalize();
            dbgClavicleOk =
              kW <= 0.9 ||
              (this._dbgClavDirPost.dot(this._kCurEdgeDir) >= this._dbgClavDirPre.dot(this._kCurEdgeDir) - 1e-3 &&
                this._dbgClavDirPost.dot(this._kCurEdgeDir) > 0.95);
          }
        }

        // 2. Read boneSpine3 chest origin in modelPivot space -> target _kRightTarget = _kChestOrigin + kp.rWristOffset
        this.modelPivot.updateMatrixWorld(true);
        this.boneSpine3.getWorldPosition(this._kChestOrigin);
        this.modelPivot.worldToLocal(this._kChestOrigin);
        this._kRightTarget.copy(this._kChestOrigin).add(kp.rWristOffset);

        // 3. Solve Dominant Right Arm via Two-Bone IK (upperarm_r -> lowerarm_r -> hand_r)
        solveGlTFUpperLimbIK(
          this._kRotator,
          this.boneUpperArmR,
          this.boneLowerArmR,
          this.boneHandR,
          this._kRightTarget,
          kp.rElbowPole,
          0.14,
          2.22,
          kW
        );

        // 4. Closed-loop katana blade & cutting edge alignment (hasuji) rotating ONLY hand_r
        this.modelPivot.updateMatrixWorld(true);
        this.bladeBaseNode.getWorldPosition(this._kCurBase);
        this.bladeTipNode.getWorldPosition(this._kCurTip);
        this.bladeMidNode.getWorldPosition(this._kCurMid);
        this.bladeEdgeNode.getWorldPosition(this._kCurEdge);
        this.modelPivot.worldToLocal(this._kCurBase);
        this.modelPivot.worldToLocal(this._kCurTip);
        this.modelPivot.worldToLocal(this._kCurMid);
        this.modelPivot.worldToLocal(this._kCurEdge);

        this._kCurTipDir.subVectors(this._kCurTip, this._kCurBase).normalize();
        this._kCurEdgeDir.subVectors(this._kCurEdge, this._kCurMid).normalize();
        alignGlTFBladeToHasuji(
          this._kRotator,
          this.boneHandR,
          this._kCurTipDir,
          this._kCurEdgeDir,
          kp.bladeTipDir,
          kp.bladeEdgeDir,
          kW
        );

        if (dbgActive && this.boneUpperArmR && this.boneLowerArmR && this.boneHandR) {
          this._dbgRightUpperQ.copy(this.boneUpperArmR.quaternion);
          this._dbgRightLowerQ.copy(this.boneLowerArmR.quaternion);
          this._dbgRightHandQ.copy(this.boneHandR.quaternion);
        }

        // 5. Left Arm: one-handed counterweight strictly AFTER right arm
        solveGlTFDirectJointArm(
          this._kRotator,
          false,
          this.boneClavicleL,
          this.boneUpperArmL,
          this.boneLowerArmL,
          this.boneHandL,
          kp.lArm,
          kW
        );

        if (dbgActive && this.boneUpperArmR && this.boneLowerArmR && this.boneHandR) {
          dbgLeftIndependent =
            this._dbgRightUpperQ.angleTo(this.boneUpperArmR.quaternion) < 1e-4 &&
            this._dbgRightLowerQ.angleTo(this.boneLowerArmR.quaternion) < 1e-4 &&
            this._dbgRightHandQ.angleTo(this.boneHandR.quaternion) < 1e-4;
        }
      }

      if (dbgActive && this.boneHandR) {
        this.modelPivot.updateMatrixWorld(true);
        this.boneHandR.getWorldPosition(this._dbgHandPreFinger);
        this.modelPivot.worldToLocal(this._dbgHandPreFinger);
      }

      // 6. Clench fingers cleanly onto katana tsuka (right hand) and into athletic combat fist (left hand)
      if (!isDead) {
        const rightGripW =
          this.activeTrophyWeapon === 'rifle'
            ? 0.65
            : this.activeTrophyWeapon !== null || isUnarmedStrike
              ? 1.0
              : kW;
        if (rightGripW > 0.01) {
          for (let i = 0; i < this.rightFingerGrips.length; i++) {
            const g = this.rightFingerGrips[i];
            g.bone.quaternion.slerp(g.curledQuat, rightGripW).normalize();
          }
        }
        const leftGripW =
          this.activeTrophyWeapon === 'knuckle' || isUnarmedStrike ? 1.0 : kW * 0.92;
        if (leftGripW > 0.01) {
          for (let i = 0; i < this.leftFingerGrips.length; i++) {
            const g = this.leftFingerGrips[i];
            g.bone.quaternion.slerp(g.curledQuat, leftGripW).normalize();
          }
        }
      }

      // Sync world matrices for weapons, wrist grapple emitters & cape/scarf sockets
      this.modelScene.updateMatrixWorld(true);

      if (dbgActive) {
        const kp = this.kenjutsuPose;
        if (this.boneHandR) {
          this.boneHandR.getWorldPosition(this._dbgHandPostFinger);
          this.modelPivot.worldToLocal(this._dbgHandPostFinger);
          dbgFingerPreserved =
            this._dbgHandPreFinger.distanceTo(this._dbgHandPostFinger) < 1e-4 &&
            (!stage3SolvedRightArm ||
              (this._dbgRightUpperQ.angleTo(this.boneUpperArmR!.quaternion) < 1e-4 &&
                this._dbgRightLowerQ.angleTo(this.boneLowerArmR!.quaternion) < 1e-4 &&
                this._dbgRightHandQ.angleTo(this.boneHandR.quaternion) < 1e-4));
        }

        if (stage3SolvedRightArm && this.boneUpperArmR && this.boneLowerArmR && this.boneHandR) {
          this.boneUpperArmR.getWorldPosition(this._dbgShPos);
          this.boneLowerArmR.getWorldPosition(this._dbgElPos);
          this.boneHandR.getWorldPosition(this._dbgWrPos);
          this.modelPivot.worldToLocal(this._dbgShPos);
          this.modelPivot.worldToLocal(this._dbgElPos);
          this.modelPivot.worldToLocal(this._dbgWrPos);

          const l1 = Math.max(0.05, this._dbgShPos.distanceTo(this._dbgElPos));
          const l2 = Math.max(0.05, this._dbgElPos.distanceTo(this._dbgWrPos));
          const maxExtCos = Math.cos(Math.PI - 0.14);
          const minExtCos = Math.cos(Math.PI - 2.22);
          const maxDist = Math.sqrt(Math.max(1e-4, l1 * l1 + l2 * l2 - 2 * l1 * l2 * maxExtCos));
          const minDist = Math.max(
            Math.abs(l1 - l2) + 0.04,
            Math.sqrt(Math.max(1e-4, l1 * l1 + l2 * l2 - 2 * l1 * l2 * minExtCos))
          );
          const targetDist = this._kRightTarget.distanceTo(this._dbgShPos);
          dbgTargetReachable = targetDist >= minDist - 0.02 && targetDist <= maxDist + 0.02;
          dbgWristError = this._dbgWrPos.distanceTo(this._kRightTarget);

          this._dbgArmU.subVectors(this._dbgElPos, this._dbgShPos).normalize();
          this._dbgArmF.subVectors(this._dbgWrPos, this._dbgElPos).normalize();
          dbgElbowBendRad = Math.acos(THREE.MathUtils.clamp(this._dbgArmU.dot(this._dbgArmF), -1, 1));

          this._dbgWristDir.subVectors(this._dbgWrPos, this._dbgShPos);
          if (this._dbgWristDir.lengthSq() > 1e-6) {
            this._dbgWristDir.normalize();
            this._dbgPoleProj.subVectors(this._dbgElPos, this._dbgShPos);
            const projLen = this._dbgPoleProj.dot(this._dbgWristDir);
            this._dbgPoleProj.addScaledVector(this._dbgWristDir, -projLen);
            if (this._dbgPoleProj.lengthSq() > 1e-6) {
              this._dbgPoleProj.normalize();
              dbgElbowPoleDot = this._dbgPoleProj.dot(
                this._kCurTipDir
                  .copy(kp.rElbowPole)
                  .addScaledVector(this._dbgWristDir, -kp.rElbowPole.dot(this._dbgWristDir))
                  .normalize()
              );
            }
          }

          this.bladeBaseNode.getWorldPosition(this._kCurBase);
          this.bladeTipNode.getWorldPosition(this._kCurTip);
          this.modelPivot.worldToLocal(this._kCurBase);
          this.modelPivot.worldToLocal(this._kCurTip);
          this._kCurTipDir.subVectors(this._kCurTip, this._kCurBase).normalize();
          dbgBladeTipDot = this._kCurTipDir.dot(kp.bladeTipDir);
        }

        const normalGaitIntact =
          kW > 0.005 ||
          !this.bonePelvis ||
          !this.boneThighL ||
          !this.boneThighR ||
          (this._dbgPelvisPre.angleTo(this.bonePelvis.quaternion) < 1e-4 &&
            this._dbgThighLPre.angleTo(this.boneThighL.quaternion) < 1e-4 &&
            this._dbgThighRPre.angleTo(this.boneThighR.quaternion) < 1e-4);

        this.lastKenjutsuDebugReport = {
          active: true,
          kW,
          targetReachable: dbgTargetReachable,
          wristError: dbgWristError,
          elbowBendRad: dbgElbowBendRad,
          elbowPoleDot: dbgElbowPoleDot,
          bladeTipDot: dbgBladeTipDot,
          clavicleLiftActive: dbgClavicleOk,
          leftArmIndependent: dbgLeftIndependent,
          fingerGripPreserved: dbgFingerPreserved,
          normalGaitIntact,
          noPostStage3Overwrite: true,
        };

        if (kW > 0.95 && stage3SolvedRightArm) {
          if (dbgTargetReachable && dbgWristError > 0.06) {
            console.error('[DEBUG_KENJUTSU] Wrist missed reachable target:', dbgWristError);
          }
          if (dbgElbowBendRad < 0.12 || dbgElbowBendRad > 2.25) {
            console.error('[DEBUG_KENJUTSU] Elbow bend out of [0.14..2.22] range:', dbgElbowBendRad);
          }
          if (dbgElbowPoleDot <= 0.15) {
            console.error('[DEBUG_KENJUTSU] Elbow inverted away from rElbowPole:', dbgElbowPoleDot);
          }
          if (dbgBladeTipDot < 0.75) {
            console.error('[DEBUG_KENJUTSU] Blade tip misaligned with kp.bladeTipDir:', dbgBladeTipDot);
          }
          if (!dbgClavicleOk || !dbgLeftIndependent || !dbgFingerPreserved || !normalGaitIntact) {
            console.error('[DEBUG_KENJUTSU] Structural invariant violation:', this.lastKenjutsuDebugReport);
          }
        }
      }
    }

    // 3. Whole-Body Pivot Orientation (Strictly zero pitch, roll, and vertical jitter on ground & normal jumps)
    let tgtPosY = pelvisBobDelta;
    let tgtPitchX = 0;
    let tgtRollZ = state === 'GROUND' || state === 'AIR' ? 0 : -bankAngle * 0.68;
    let tgtSpinY = 0;

    if (isMounted) {
      const gallopRatio = THREE.MathUtils.clamp(speed / 36, 0, 1);
      const bobFreq = speed > 18.5 ? 13.5 : 5.2;
      const saddleBob =
        state === 'AIR' ? 0.04 : speed > 0.6 ? Math.sin(this.animTime * bobFreq) * (0.02 + gallopRatio * 0.02) : 0;
      tgtPosY = 1.32 + saddleBob;
      tgtPitchX = 0.12 + gallopRatio * 0.18;
      tgtRollZ = bankAngle * 0.42;
    } else if (isWallRunning) {
      tgtRollZ = bankAngle;
      tgtPitchX = 0.38;
    } else if (state === 'WALL_STICK') {
      tgtPitchX = 0.15;
    } else if (isSliding) {
      tgtPitchX = -0.78;
      tgtPosY = -0.34;
    } else if (isSwinging) {
      tgtPitchX = 0.34;
    } else if (safeAirTricking) {
      tgtPitchX = Math.sin(this.animTime * 9.0) * 0.42;
    } else if (
      (this.comboTimer > 0 && this.comboSeries === 0 && this.comboStep === 4) ||
      (this.airJuggleTimer > 0 && this.lastStrikeStep === 0)
    ) {
      const spinDur = this.airJuggleTimer > 0 ? 0.32 : Math.max(0.01, this.comboDuration);
      const spinRem = this.airJuggleTimer > 0 ? this.airJuggleTimer : this.comboTimer;
      const t = 1 - spinRem / spinDur;
      if (t >= 0.18 && t <= 0.78) {
        tgtSpinY = THREE.MathUtils.smoothstep((t - 0.18) / 0.60, 0, 1) * Math.PI * 2;
      } else if (t > 0.78) {
        tgtSpinY = Math.PI * 2;
      }
    }

    this.modelPivot.position.y = damp(this.modelPivot.position.y, tgtPosY, 20);
    this.modelPivot.rotation.x = damp(this.modelPivot.rotation.x, tgtPitchX, 16);
    this.modelPivot.rotation.z = damp(this.modelPivot.rotation.z, tgtRollZ, 16);
    if (tgtSpinY !== 0) {
      this.modelPivot.rotation.y = tgtSpinY;
      this.wasPivotSpinning = true;
    } else {
      if (this.wasPivotSpinning) {
        this.modelPivot.rotation.y =
          THREE.MathUtils.euclideanModulo(this.modelPivot.rotation.y + Math.PI, Math.PI * 2) - Math.PI;
        this.wasPivotSpinning = false;
      }
      this.modelPivot.rotation.y = damp(this.modelPivot.rotation.y, 0, 18);
    }

    // 4. Secondary Spring Scarf, Jacket Tails, Natural Eye Blinking & Brow Expression
    const windSpeed = Math.max(3, speed * 0.15);
    const flutter1 = Math.sin(this.animTime * (15 + windSpeed)) * (0.12 + speed * 0.012);
    const flutter2 = Math.cos(this.animTime * (18 + windSpeed)) * (0.18 + speed * 0.017);
    const backPull = isDiving ? 0.95 : isSwinging ? 0.78 : isSprinting ? 0.58 : 0.2;

    this.scarfRoot.rotation.x = this.scarfPitch1.update(dt, -backPull);
    this.scarfMid.rotation.x = this.scarfPitch2.update(dt, -backPull * 0.72 + flutter1);
    this.scarfMid.rotation.z = this.scarfRoll.update(dt, flutter1 * 0.55);
    this.scarfTip.rotation.x = this.scarfPitch3.update(dt, -backPull * 0.52 + flutter2);

    if (this.currentOutfit === 'street_hoodie') {
      const lift = isDiving ? 0.72 : isSwinging ? 0.52 : isSprinting ? 0.34 : 0.08;
      this.jacketTailL.rotation.x = this.tailSpringL.update(dt, lift + flutter1 * 0.25);
      this.jacketTailR.rotation.x = this.tailSpringR.update(dt, lift - flutter1 * 0.25);
    }

    if (this.shadowSenseAlertMesh.visible) {
      this.shadowSenseAlertMesh.rotation.z = Math.sin(this.animTime * 30) * 0.15;
    }

    // Automatic periodic eye blinking + fierce combat brow/eyelid narrowing
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkProgress = 1.0;
      this.blinkTimer = 2.8 + Math.random() * 2.4;
    }
    let blinkClose = 0;
    if (this.blinkProgress > 0) {
      this.blinkProgress = Math.max(0, this.blinkProgress - dt * 7.2);
      blinkClose = Math.sin(this.blinkProgress * Math.PI);
    }

    const isFierce = isInCombat || comboActive || isParrying || this.rifleFireTimer > 0 || this.hitTimer > 0;
    this.browFurrow = damp(this.browFurrow, isFierce ? 0.26 : 0.05, 14);
    this.eyeSquint = damp(this.eyeSquint, isFierce ? 0.76 : isSprinting ? 0.86 : 1.0, 14);

    this.browL.rotation.z = -this.browFurrow;
    this.browR.rotation.z = this.browFurrow;
    this.browL.position.y = 0.121 - (isFierce ? 0.004 : 0);
    this.browR.position.y = 0.121 - (isFierce ? 0.004 : 0);

    const upperLidAngle = -0.35 + (1 - this.eyeSquint) * 0.52 + blinkClose * 0.78;
    const lowerLidAngle = 0.25 - (1 - this.eyeSquint) * 0.28 - blinkClose * 0.42;
    this.upperLidL.rotation.x = upperLidAngle;
    this.upperLidR.rotation.x = upperLidAngle;
    this.lowerLidL.rotation.x = lowerLidAngle;
    this.lowerLidR.rotation.x = lowerLidAngle;

    // Subtle eyeball micro-tracking toward target yaw/pitch
    const eyeYaw = THREE.MathUtils.clamp(this.lookYawSmooth * 0.22, -0.18, 0.18);
    const eyePitch = THREE.MathUtils.clamp(this.lookPitchSmooth * 0.22, -0.12, 0.12);
    this.eyeGroupL.rotation.y = 0.18 + eyeYaw;
    this.eyeGroupR.rotation.y = -0.18 + eyeYaw;
    this.eyeGroupL.rotation.x = eyePitch;
    this.eyeGroupR.rotation.x = eyePitch;

    const isSwingingBlade =
      (this.comboTimer > 0 && (this.comboSeries === 0 || (this.comboSeries === 2 && this.comboStep === 4))) ||
      this.katanaTimer > 0 ||
      this.finisherTimer > 0 ||
      isParrying;
    const isUnarmed = this.comboTimer > 0 && this.comboSeries === 1;
    const holdKatanaReady = isKatanaReadyNow || isHolstering;
    this.syncWeaponsAndTrail(dt, isSwingingBlade, isUnarmed, holdKatanaReady);

    if (
      this.lastKenjutsuDebugReport &&
      this.lastKenjutsuDebugReport.kW > 0.005 &&
      this.boneUpperArmR &&
      this.boneLowerArmR &&
      this.boneHandR
    ) {
      const noOverwrite =
        this._dbgRightUpperQ.angleTo(this.boneUpperArmR.quaternion) < 1e-4 &&
        this._dbgRightLowerQ.angleTo(this.boneLowerArmR.quaternion) < 1e-4 &&
        this._dbgRightHandQ.angleTo(this.boneHandR.quaternion) < 1e-4;
      this.lastKenjutsuDebugReport.noPostStage3Overwrite = noOverwrite;
      if (!noOverwrite) {
        console.error('[DEBUG_KENJUTSU] Right arm overwritten after Stage 3!');
      }
    }
  }

  private syncWeaponsAndTrail(
    dt: number,
    isSwingingBlade: boolean,
    isUnarmed: boolean,
    holdKatanaReady: boolean
  ) {
    const w = this.activeTrophyWeapon;
    this.batHandGroup.visible = false;
    this.ninjatoHandGroup.visible = false;
    this.rifleHandGroup.visible = false;
    this.knuckleHandGroup.visible = false;
    this.leftKnuckleGroup.visible = false;

    if (w !== null) {
      this.katanaHandGroup.visible = false;
      this.scabbardHilt.visible = true;
      if (w === 'bat') this.batHandGroup.visible = true;
      else if (w === 'ninjato') this.ninjatoHandGroup.visible = true;
      else if (w === 'rifle') this.rifleHandGroup.visible = true;
      else if (w === 'knuckle') {
        this.knuckleHandGroup.visible = true;
        this.leftKnuckleGroup.visible = true;
      }
    } else {
      const holdKatana = !isUnarmed && (isSwingingBlade || holdKatanaReady);
      this.katanaHandGroup.visible = holdKatana;
      this.scabbardHilt.visible = !holdKatana;
    }

    // Katana slash ribbon trail
    this.trailMat.color.setHex(w === 'ninjato' ? 0x38bdf8 : 0xe0f2fe);
    if (isSwingingBlade && (w === null || w === 'ninjato')) {
      this.trailFadeTimer = this.TRAIL_FADE_DURATION;
      this.trailMat.opacity = 0.92;

      this.bladeBaseNode.getWorldPosition(this._trailBase);
      this.bladeTipNode.getWorldPosition(this._trailTip);
      this.group.worldToLocal(this._trailBase);
      this.group.worldToLocal(this._trailTip);

      if (this.trailHistory.length >= this.MAX_TRAIL_SEGMENTS) {
        const recycled = this.trailHistory.pop()!;
        recycled.base.copy(this._trailBase);
        recycled.tip.copy(this._trailTip);
        this.trailHistory.unshift(recycled);
      } else {
        this.trailHistory.unshift({
          base: this._trailBase.clone(),
          tip: this._trailTip.clone(),
        });
      }

      if (this.trailHistory.length >= 2) {
        this.bladeTrailMesh.visible = true;
        const posAttr = this.bladeTrailMesh.geometry.attributes.position as THREE.BufferAttribute;
        const posArr = posAttr.array as Float32Array;
        for (let i = 0; i < this.MAX_TRAIL_SEGMENTS; i++) {
          const pt = this.trailHistory[Math.min(i, this.trailHistory.length - 1)];
          const idx = i * 6;
          posArr[idx] = pt.base.x;
          posArr[idx + 1] = pt.base.y;
          posArr[idx + 2] = pt.base.z;
          posArr[idx + 3] = pt.tip.x;
          posArr[idx + 4] = pt.tip.y;
          posArr[idx + 5] = pt.tip.z;
        }
        posAttr.needsUpdate = true;
      }
    } else if (this.trailFadeTimer > 0 && this.trailHistory.length >= 2) {
      this.trailFadeTimer = Math.max(0, this.trailFadeTimer - dt);
      const ratio = this.trailFadeTimer / this.TRAIL_FADE_DURATION;
      this.trailMat.opacity = 0.92 * ratio;
      this.bladeTrailMesh.visible = ratio > 0.03;
      if (!this.bladeTrailMesh.visible) this.trailHistory.length = 0;
    } else {
      this.bladeTrailMesh.visible = false;
      this.trailHistory.length = 0;
    }
  }

  public dispose() {
    this.mixer?.stopAllAction();
    this.actions.clear();
    if (this.customCrestTexture) {
      this.customCrestTexture.dispose();
      this.customCrestTexture = null;
    }
    this.group.traverse((node) => {
      if ((node as THREE.Mesh).isMesh) {
        const m = node as THREE.Mesh;
        m.geometry?.dispose();
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((mat) => {
          if (mat && mat !== this.heroBodyMat) mat.dispose();
        });
      }
    });
    if (this.heroBodyMat) {
      this.heroBodyMat.dispose();
      this.heroBodyMat = null;
    }
  }
}
