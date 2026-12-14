import * as THREE from 'three';
import type {
  BuildingData,
  CityBlockMapData,
  RoadSpec,
  SteamVent,
  TrafficVehicle,
} from './CityGenerator';

export type GameMode = 'mission_ch0' | 'free_modern' | 'free_ancient';

export type Chapter0Phase =
  | 'intro_cutscene'
  | 'fall_grapple'
  | 'bullet_parry'
  | 'boss_duel'
  | 'finale_rift'
  | 'complete';

export interface SubtitleCue {
  id: string;
  speaker: string;
  role: 'hero' | 'ally' | 'boss' | 'sensei';
  text: string;
}

export interface WorldCollisionResult {
  pos: THREE.Vector3;
  wallNormal: THREE.Vector3 | null;
  isGrounded: boolean;
  roofY: number | null;
  vaultCandidate: {
    targetPos: THREE.Vector3;
    height: number;
    pushDir: THREE.Vector3;
  } | null;
}

export type InspectSoundKind =
  | 'rift'
  | 'gong'
  | 'mechanism'
  | 'wood_creak'
  | 'scroll'
  | 'harbor_bell'
  | 'anvil_forge'
  | 'well_echo'
  | 'kakehi'
  | 'dummy_strike'
  | 'bath_steam'
  | 'noodle_sizzle'
  | 'biwa_pluck'
  | 'horse_neigh'
  | 'viaduct_wind';

export interface WorldInspectPrompt {
  id: string;
  conceptId: number;
  titleKey: string;
  descKey: string;
  soundKind: InspectSoundKind;
}

export interface PlayableWorld {
  cityGroup: THREE.Group;
  buildings: BuildingData[];
  obstacles: THREE.Box3[];
  vehicles: TrafficVehicle[];
  steams: SteamVent[];
  fans: THREE.Mesh[];
  beacons: THREE.Mesh[];
  roadLinesX: RoadSpec[];
  roadLinesZ: RoadSpec[];
  cityBlocks: CityBlockMapData[];
  citySize: number;

  findBestShadowTraversalAnchor(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    maxDistance?: number
  ): { point: THREE.Vector3; distance: number; normal: THREE.Vector3; side: 'left' | 'right' } | null;

  findZipTarget(
    origin: THREE.Vector3,
    lookDir: THREE.Vector3,
    maxDistance?: number
  ): { point: THREE.Vector3; distance: number; normal: THREE.Vector3; isRoof: boolean; roofY: number } | null;

  resolveCollision(
    pos: THREE.Vector3,
    prevPos?: THREE.Vector3,
    radius?: number,
    height?: number
  ): WorldCollisionResult;

  sampleSurfaceHeight(worldX: number, worldZ: number, refY: number): number;

  update(dt: number, playerPos: THREE.Vector3, playerSpeed: number, nightFactor: number): void;

  updateCoins(dt: number, playerPos: THREE.Vector3): number;

  respawnCoins(): void;

  notifyPedestrianThreat(pos: THREE.Vector3, radius?: number, duration?: number): void;

  getInspectPrompt?(playerPos: THREE.Vector3): WorldInspectPrompt | null;

  triggerInspect?(playerPos: THREE.Vector3): WorldInspectPrompt | null;

  getHorseStablePoints?(): { pos: THREE.Vector3; yaw: number }[];

  getSpawnPoint?(): THREE.Vector3;

  dispose?(): void;
}
