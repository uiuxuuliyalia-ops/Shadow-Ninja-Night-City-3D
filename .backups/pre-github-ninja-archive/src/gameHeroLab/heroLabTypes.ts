import type { EnemyWeaponType } from '../types/pgf';
import type { HeroVersion, OutfitMode, SuitType } from '../game/NinjaModel';

export type HeroLabMoveMode =
  | 'idle'
  | 'walk'
  | 'run'
  | 'sprint'
  | 'crouch_idle'
  | 'crouch_walk'
  | 'slide'
  | 'air';

export type HeroLabCameraPreset = 'game' | 'close';

export type HeroLabActionType =
  | 'combo_next'
  | 'combo_step'
  | 'stance_chudan'
  | 'stance_jodan'
  | 'stance_gedan'
  | 'parry'
  | 'finisher_1'
  | 'finisher_2'
  | 'dodge_back'
  | 'dodge_left'
  | 'dodge_right'
  | 'shuriken'
  | 'hit';

export interface HeroLabActionRequest {
  type: HeroLabActionType;
  step?: number;
  seq: number;
}

export interface HeroLabControlState {
  heroVersion: HeroVersion;
  suitType: SuitType;
  outfitMode: OutfitMode;
  activeWeapon: EnemyWeaponType | null;
  speedMultiplier: number;
  cameraPreset: HeroLabCameraPreset;
  moveMode: HeroLabMoveMode;
  katanaDrawn: boolean;
  isParryingHold: boolean;
  armFlexTestActive: boolean;
  lastComboStep: number;
  actionRequest: HeroLabActionRequest | null;
}

export interface HeroLabTelemetry {
  mocapReady: boolean;
  activeVersion: HeroVersion;
  isAttacking: boolean;
  comboStep: number;
  speedMps: number;
  rightElbowDeg: number;
  leftElbowDeg: number;
}
