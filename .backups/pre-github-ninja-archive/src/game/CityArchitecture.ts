import * as THREE from 'three';

export type BuildingArchetypeId =
  | 'prewar_limestone'
  | 'red_brick_tenement'
  | 'brownstone_rowhouse'
  | 'brutalist_concrete'
  | 'precast_waffle'
  | 'ceramic_tile_highrise'
  | 'art_deco_spire'
  | 'beaux_arts_civic'
  | 'cast_iron_loft'
  | 'brick_warehouse'
  | 'cold_storage_factory'
  | 'midcentury_ribbon'
  | 'granite_postmodern'
  | 'terracotta_midrise'
  | 'panel_housing_block'
  | 'soho_fire_escape_loft'
  | 'neo_tokyo_mixed'
  | 'hospital_annex'
  | 'freight_terminal'
  | 'landmark_obsidian_tower'
  | 'copper_mansard_hotel'
  | 'ochre_stucco_apartments'
  | 'gothic_stone_loft'
  | 'clinker_purple_brewery'
  | 'buff_roman_brick_block'
  | 'blue_curtain_diagrid'
  | 'sage_stucco_courtyard'
  | 'burgundy_shuttered_townhouse'
  | 'asymmetric_stairwell_tower'
  | 'charcoal_corrugated_hangar'
  | 'cream_travertine_gallery'
  | 'emerald_glaze_deco'
  | 'rust_steel_loft'
  | 'slate_modern_condo';

export type MaterialFamily =
  | 'brick_red'
  | 'brick_dark'
  | 'stone_pale'
  | 'stone_warm'
  | 'concrete'
  | 'metal_glass'
  | 'stucco_painted'
  | 'industrial';

export type WindowPattern =
  | 'paired_sash'
  | 'arched_tall'
  | 'chicago_tripartite'
  | 'ribbon_horizontal'
  | 'porthole_mixed'
  | 'shuttered_euro'
  | 'bay_protruding'
  | 'staircore_split'
  | 'industrial_clerestory'
  | 'loggia_balcony'
  | 'curtain_diagrid'
  | 'gothic_lancet';

export type RoofStyle =
  | 'flat_watertower'
  | 'flat_chimney'
  | 'mansard'
  | 'flat_mechanical'
  | 'flat_hvac'
  | 'flat_tankhouse'
  | 'deco_crown'
  | 'dome_cupola'
  | 'pitched_gable'
  | 'sawtooth'
  | 'barrel_vault'
  | 'helipad'
  | 'pyramid_crown'
  | 'hipped_overhang'
  | 'flat_aerials'
  | 'pagoda_eaves'
  | 'pitched_truss'
  | 'terrace_spire';

export type BlankWallStyle =
  | 'brick_blank'
  | 'concrete_blank'
  | 'limestone_blank'
  | 'corrugated_blank'
  | 'stucco_blank'
  | 'granite_blank';

export interface BuildingArchetypeSpec {
  id: BuildingArchetypeId;
  legacyType: 'glass' | 'brick' | 'deco' | 'tower';
  materialFamily: MaterialFamily;
  windowPattern: WindowPattern;
  tileMeters: number;
  roofStyle: RoofStyle;
  blankWallStyle?: BlankWallStyle;
  hasBeltCornices: boolean;
  corniceColor: number;
  corniceIntervalFloors: number;
  hasFireEscape: boolean;
  hasStorefront: boolean;
  hasWallACUnits: boolean;
  minHeight: number;
  maxHeight: number;
}

export interface CityArchitectureAssets {
  archetypes: Record<BuildingArchetypeId, BuildingArchetypeSpec>;
  facadeMaterials: Record<BuildingArchetypeId, THREE.MeshStandardMaterial>;
  blankWallMaterials: Record<BlankWallStyle, THREE.MeshStandardMaterial>;
  storefrontStyles: {
    mat: THREE.MeshStandardMaterial;
    awningColor: number;
    hasCanopy: boolean;
  }[];
  roofMaterials: {
    tarGravel: THREE.MeshStandardMaterial;
    slateTile: THREE.MeshStandardMaterial;
    copperPatina: THREE.MeshStandardMaterial;
    terracottaClay: THREE.MeshStandardMaterial;
    corrugatedRoof: THREE.MeshStandardMaterial;
    concreteDeck: THREE.MeshStandardMaterial;
  };
  dispose: () => void;
}

export const ARCHETYPE_SPECS: Record<BuildingArchetypeId, BuildingArchetypeSpec> = {
  prewar_limestone: {
    id: 'prewar_limestone',
    legacyType: 'brick',
    materialFamily: 'stone_pale',
    windowPattern: 'paired_sash',
    tileMeters: 18,
    roofStyle: 'flat_watertower',
    blankWallStyle: 'limestone_blank',
    hasBeltCornices: true,
    corniceColor: 0x73706a,
    corniceIntervalFloors: 4,
    hasFireEscape: true,
    hasStorefront: true,
    hasWallACUnits: true,
    minHeight: 32,
    maxHeight: 54,
  },
  red_brick_tenement: {
    id: 'red_brick_tenement',
    legacyType: 'brick',
    materialFamily: 'brick_red',
    windowPattern: 'paired_sash',
    tileMeters: 16,
    roofStyle: 'flat_chimney',
    blankWallStyle: 'brick_blank',
    hasBeltCornices: true,
    corniceColor: 0x5c534a,
    corniceIntervalFloors: 3,
    hasFireEscape: true,
    hasStorefront: true,
    hasWallACUnits: true,
    minHeight: 18,
    maxHeight: 30,
  },
  brownstone_rowhouse: {
    id: 'brownstone_rowhouse',
    legacyType: 'brick',
    materialFamily: 'stone_warm',
    windowPattern: 'bay_protruding',
    tileMeters: 14,
    roofStyle: 'mansard',
    blankWallStyle: 'brick_blank',
    hasBeltCornices: true,
    corniceColor: 0x4b382d,
    corniceIntervalFloors: 3,
    hasFireEscape: false,
    hasStorefront: false,
    hasWallACUnits: true,
    minHeight: 14,
    maxHeight: 22,
  },
  brutalist_concrete: {
    id: 'brutalist_concrete',
    legacyType: 'deco',
    materialFamily: 'concrete',
    windowPattern: 'industrial_clerestory',
    tileMeters: 20,
    roofStyle: 'flat_mechanical',
    blankWallStyle: 'concrete_blank',
    hasBeltCornices: true,
    corniceColor: 0x52575d,
    corniceIntervalFloors: 5,
    hasFireEscape: false,
    hasStorefront: false,
    hasWallACUnits: false,
    minHeight: 44,
    maxHeight: 74,
  },
  precast_waffle: {
    id: 'precast_waffle',
    legacyType: 'deco',
    materialFamily: 'concrete',
    windowPattern: 'chicago_tripartite',
    tileMeters: 19,
    roofStyle: 'flat_hvac',
    blankWallStyle: 'concrete_blank',
    hasBeltCornices: false,
    corniceColor: 0x8b8982,
    corniceIntervalFloors: 6,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 42,
    maxHeight: 70,
  },
  ceramic_tile_highrise: {
    id: 'ceramic_tile_highrise',
    legacyType: 'deco',
    materialFamily: 'stucco_painted',
    windowPattern: 'loggia_balcony',
    tileMeters: 18,
    roofStyle: 'flat_tankhouse',
    blankWallStyle: 'stucco_blank',
    hasBeltCornices: true,
    corniceColor: 0x7b786c,
    corniceIntervalFloors: 5,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: true,
    minHeight: 54,
    maxHeight: 84,
  },
  art_deco_spire: {
    id: 'art_deco_spire',
    legacyType: 'deco',
    materialFamily: 'stone_warm',
    windowPattern: 'gothic_lancet',
    tileMeters: 20,
    roofStyle: 'deco_crown',
    blankWallStyle: 'limestone_blank',
    hasBeltCornices: true,
    corniceColor: 0x8d8272,
    corniceIntervalFloors: 6,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 76,
    maxHeight: 122,
  },
  beaux_arts_civic: {
    id: 'beaux_arts_civic',
    legacyType: 'deco',
    materialFamily: 'stone_pale',
    windowPattern: 'arched_tall',
    tileMeters: 18,
    roofStyle: 'dome_cupola',
    blankWallStyle: 'limestone_blank',
    hasBeltCornices: true,
    corniceColor: 0x9c9588,
    corniceIntervalFloors: 3,
    hasFireEscape: false,
    hasStorefront: false,
    hasWallACUnits: false,
    minHeight: 20,
    maxHeight: 34,
  },
  cast_iron_loft: {
    id: 'cast_iron_loft',
    legacyType: 'brick',
    materialFamily: 'metal_glass',
    windowPattern: 'chicago_tripartite',
    tileMeters: 17,
    roofStyle: 'pitched_gable',
    blankWallStyle: 'brick_blank',
    hasBeltCornices: true,
    corniceColor: 0x475569,
    corniceIntervalFloors: 4,
    hasFireEscape: true,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 24,
    maxHeight: 38,
  },
  brick_warehouse: {
    id: 'brick_warehouse',
    legacyType: 'brick',
    materialFamily: 'brick_dark',
    windowPattern: 'arched_tall',
    tileMeters: 16,
    roofStyle: 'sawtooth',
    blankWallStyle: 'brick_blank',
    hasBeltCornices: true,
    corniceColor: 0x3b2f2a,
    corniceIntervalFloors: 4,
    hasFireEscape: true,
    hasStorefront: false,
    hasWallACUnits: false,
    minHeight: 15,
    maxHeight: 26,
  },
  cold_storage_factory: {
    id: 'cold_storage_factory',
    legacyType: 'brick',
    materialFamily: 'industrial',
    windowPattern: 'industrial_clerestory',
    tileMeters: 18,
    roofStyle: 'barrel_vault',
    blankWallStyle: 'corrugated_blank',
    hasBeltCornices: false,
    corniceColor: 0x475569,
    corniceIntervalFloors: 5,
    hasFireEscape: false,
    hasStorefront: false,
    hasWallACUnits: false,
    minHeight: 16,
    maxHeight: 28,
  },
  midcentury_ribbon: {
    id: 'midcentury_ribbon',
    legacyType: 'glass',
    materialFamily: 'metal_glass',
    windowPattern: 'ribbon_horizontal',
    tileMeters: 20,
    roofStyle: 'helipad',
    blankWallStyle: 'concrete_blank',
    hasBeltCornices: false,
    corniceColor: 0x64748b,
    corniceIntervalFloors: 6,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 56,
    maxHeight: 94,
  },
  granite_postmodern: {
    id: 'granite_postmodern',
    legacyType: 'glass',
    materialFamily: 'stone_warm',
    windowPattern: 'curtain_diagrid',
    tileMeters: 20,
    roofStyle: 'pyramid_crown',
    blankWallStyle: 'granite_blank',
    hasBeltCornices: true,
    corniceColor: 0x6b5b59,
    corniceIntervalFloors: 6,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 66,
    maxHeight: 104,
  },
  terracotta_midrise: {
    id: 'terracotta_midrise',
    legacyType: 'brick',
    materialFamily: 'brick_red',
    windowPattern: 'arched_tall',
    tileMeters: 17,
    roofStyle: 'hipped_overhang',
    blankWallStyle: 'brick_blank',
    hasBeltCornices: true,
    corniceColor: 0x8c5a3c,
    corniceIntervalFloors: 4,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: true,
    minHeight: 30,
    maxHeight: 48,
  },
  panel_housing_block: {
    id: 'panel_housing_block',
    legacyType: 'deco',
    materialFamily: 'concrete',
    windowPattern: 'loggia_balcony',
    tileMeters: 18,
    roofStyle: 'flat_aerials',
    blankWallStyle: 'concrete_blank',
    hasBeltCornices: false,
    corniceColor: 0x6b7280,
    corniceIntervalFloors: 5,
    hasFireEscape: false,
    hasStorefront: false,
    hasWallACUnits: true,
    minHeight: 28,
    maxHeight: 44,
  },
  soho_fire_escape_loft: {
    id: 'soho_fire_escape_loft',
    legacyType: 'brick',
    materialFamily: 'stone_warm',
    windowPattern: 'chicago_tripartite',
    tileMeters: 16,
    roofStyle: 'flat_watertower',
    blankWallStyle: 'brick_blank',
    hasBeltCornices: true,
    corniceColor: 0x614e3a,
    corniceIntervalFloors: 4,
    hasFireEscape: true,
    hasStorefront: true,
    hasWallACUnits: true,
    minHeight: 22,
    maxHeight: 36,
  },
  neo_tokyo_mixed: {
    id: 'neo_tokyo_mixed',
    legacyType: 'deco',
    materialFamily: 'metal_glass',
    windowPattern: 'staircore_split',
    tileMeters: 16,
    roofStyle: 'pagoda_eaves',
    blankWallStyle: 'concrete_blank',
    hasBeltCornices: true,
    corniceColor: 0x3f2e24,
    corniceIntervalFloors: 3,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: true,
    minHeight: 14,
    maxHeight: 28,
  },
  hospital_annex: {
    id: 'hospital_annex',
    legacyType: 'glass',
    materialFamily: 'concrete',
    windowPattern: 'ribbon_horizontal',
    tileMeters: 18,
    roofStyle: 'helipad',
    blankWallStyle: 'concrete_blank',
    hasBeltCornices: true,
    corniceColor: 0x9ca3af,
    corniceIntervalFloors: 5,
    hasFireEscape: false,
    hasStorefront: false,
    hasWallACUnits: false,
    minHeight: 34,
    maxHeight: 54,
  },
  freight_terminal: {
    id: 'freight_terminal',
    legacyType: 'brick',
    materialFamily: 'industrial',
    windowPattern: 'porthole_mixed',
    tileMeters: 18,
    roofStyle: 'pitched_truss',
    blankWallStyle: 'corrugated_blank',
    hasBeltCornices: false,
    corniceColor: 0x475569,
    corniceIntervalFloors: 5,
    hasFireEscape: false,
    hasStorefront: false,
    hasWallACUnits: false,
    minHeight: 18,
    maxHeight: 32,
  },
  landmark_obsidian_tower: {
    id: 'landmark_obsidian_tower',
    legacyType: 'tower',
    materialFamily: 'metal_glass',
    windowPattern: 'curtain_diagrid',
    tileMeters: 22,
    roofStyle: 'terrace_spire',
    blankWallStyle: 'concrete_blank',
    hasBeltCornices: true,
    corniceColor: 0x334155,
    corniceIntervalFloors: 7,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 96,
    maxHeight: 142,
  },
  copper_mansard_hotel: {
    id: 'copper_mansard_hotel',
    legacyType: 'deco',
    materialFamily: 'stone_pale',
    windowPattern: 'shuttered_euro',
    tileMeters: 17,
    roofStyle: 'mansard',
    blankWallStyle: 'limestone_blank',
    hasBeltCornices: true,
    corniceColor: 0x4b6b61,
    corniceIntervalFloors: 4,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 24,
    maxHeight: 42,
  },
  ochre_stucco_apartments: {
    id: 'ochre_stucco_apartments',
    legacyType: 'brick',
    materialFamily: 'stucco_painted',
    windowPattern: 'shuttered_euro',
    tileMeters: 15,
    roofStyle: 'hipped_overhang',
    blankWallStyle: 'stucco_blank',
    hasBeltCornices: true,
    corniceColor: 0x7c5328,
    corniceIntervalFloors: 3,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: true,
    minHeight: 16,
    maxHeight: 32,
  },
  gothic_stone_loft: {
    id: 'gothic_stone_loft',
    legacyType: 'deco',
    materialFamily: 'stone_pale',
    windowPattern: 'gothic_lancet',
    tileMeters: 19,
    roofStyle: 'pitched_gable',
    blankWallStyle: 'limestone_blank',
    hasBeltCornices: true,
    corniceColor: 0x5c6066,
    corniceIntervalFloors: 5,
    hasFireEscape: false,
    hasStorefront: false,
    hasWallACUnits: false,
    minHeight: 30,
    maxHeight: 58,
  },
  clinker_purple_brewery: {
    id: 'clinker_purple_brewery',
    legacyType: 'brick',
    materialFamily: 'brick_dark',
    windowPattern: 'porthole_mixed',
    tileMeters: 16,
    roofStyle: 'sawtooth',
    blankWallStyle: 'brick_blank',
    hasBeltCornices: true,
    corniceColor: 0x2f2027,
    corniceIntervalFloors: 4,
    hasFireEscape: true,
    hasStorefront: false,
    hasWallACUnits: false,
    minHeight: 16,
    maxHeight: 29,
  },
  buff_roman_brick_block: {
    id: 'buff_roman_brick_block',
    legacyType: 'brick',
    materialFamily: 'stone_warm',
    windowPattern: 'chicago_tripartite',
    tileMeters: 17,
    roofStyle: 'flat_watertower',
    blankWallStyle: 'limestone_blank',
    hasBeltCornices: true,
    corniceColor: 0x8f7a5c,
    corniceIntervalFloors: 4,
    hasFireEscape: true,
    hasStorefront: true,
    hasWallACUnits: true,
    minHeight: 26,
    maxHeight: 46,
  },
  blue_curtain_diagrid: {
    id: 'blue_curtain_diagrid',
    legacyType: 'glass',
    materialFamily: 'metal_glass',
    windowPattern: 'curtain_diagrid',
    tileMeters: 21,
    roofStyle: 'helipad',
    blankWallStyle: 'concrete_blank',
    hasBeltCornices: false,
    corniceColor: 0x334155,
    corniceIntervalFloors: 6,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 62,
    maxHeight: 108,
  },
  sage_stucco_courtyard: {
    id: 'sage_stucco_courtyard',
    legacyType: 'brick',
    materialFamily: 'stucco_painted',
    windowPattern: 'bay_protruding',
    tileMeters: 16,
    roofStyle: 'terrace_spire',
    blankWallStyle: 'stucco_blank',
    hasBeltCornices: true,
    corniceColor: 0x526152,
    corniceIntervalFloors: 4,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: true,
    minHeight: 22,
    maxHeight: 38,
  },
  burgundy_shuttered_townhouse: {
    id: 'burgundy_shuttered_townhouse',
    legacyType: 'brick',
    materialFamily: 'brick_red',
    windowPattern: 'shuttered_euro',
    tileMeters: 14,
    roofStyle: 'mansard',
    blankWallStyle: 'brick_blank',
    hasBeltCornices: true,
    corniceColor: 0x451a24,
    corniceIntervalFloors: 3,
    hasFireEscape: false,
    hasStorefront: false,
    hasWallACUnits: false,
    minHeight: 15,
    maxHeight: 26,
  },
  asymmetric_stairwell_tower: {
    id: 'asymmetric_stairwell_tower',
    legacyType: 'deco',
    materialFamily: 'concrete',
    windowPattern: 'staircore_split',
    tileMeters: 18,
    roofStyle: 'flat_mechanical',
    blankWallStyle: 'concrete_blank',
    hasBeltCornices: false,
    corniceColor: 0x3b424d,
    corniceIntervalFloors: 5,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 38,
    maxHeight: 68,
  },
  charcoal_corrugated_hangar: {
    id: 'charcoal_corrugated_hangar',
    legacyType: 'brick',
    materialFamily: 'industrial',
    windowPattern: 'industrial_clerestory',
    tileMeters: 18,
    roofStyle: 'barrel_vault',
    blankWallStyle: 'corrugated_blank',
    hasBeltCornices: false,
    corniceColor: 0x334155,
    corniceIntervalFloors: 5,
    hasFireEscape: false,
    hasStorefront: false,
    hasWallACUnits: false,
    minHeight: 15,
    maxHeight: 26,
  },
  cream_travertine_gallery: {
    id: 'cream_travertine_gallery',
    legacyType: 'deco',
    materialFamily: 'stone_pale',
    windowPattern: 'loggia_balcony',
    tileMeters: 20,
    roofStyle: 'pyramid_crown',
    blankWallStyle: 'limestone_blank',
    hasBeltCornices: true,
    corniceColor: 0xa69b86,
    corniceIntervalFloors: 5,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 48,
    maxHeight: 82,
  },
  emerald_glaze_deco: {
    id: 'emerald_glaze_deco',
    legacyType: 'tower',
    materialFamily: 'metal_glass',
    windowPattern: 'gothic_lancet',
    tileMeters: 20,
    roofStyle: 'deco_crown',
    blankWallStyle: 'granite_blank',
    hasBeltCornices: true,
    corniceColor: 0x1e4d45,
    corniceIntervalFloors: 6,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 68,
    maxHeight: 112,
  },
  rust_steel_loft: {
    id: 'rust_steel_loft',
    legacyType: 'brick',
    materialFamily: 'industrial',
    windowPattern: 'porthole_mixed',
    tileMeters: 17,
    roofStyle: 'pitched_truss',
    blankWallStyle: 'corrugated_blank',
    hasBeltCornices: true,
    corniceColor: 0x5c301c,
    corniceIntervalFloors: 4,
    hasFireEscape: true,
    hasStorefront: false,
    hasWallACUnits: false,
    minHeight: 18,
    maxHeight: 34,
  },
  slate_modern_condo: {
    id: 'slate_modern_condo',
    legacyType: 'deco',
    materialFamily: 'concrete',
    windowPattern: 'staircore_split',
    tileMeters: 17,
    roofStyle: 'flat_tankhouse',
    blankWallStyle: 'concrete_blank',
    hasBeltCornices: true,
    corniceColor: 0x475569,
    corniceIntervalFloors: 5,
    hasFireEscape: false,
    hasStorefront: true,
    hasWallACUnits: false,
    minHeight: 40,
    maxHeight: 72,
  },
};

function seededHash(a: number, b: number, c = 0): number {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
}

interface CanvasTriple {
  c: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  bc: HTMLCanvasElement;
  bCtx: CanvasRenderingContext2D;
  ec: HTMLCanvasElement;
  emCtx: CanvasRenderingContext2D;
  rc: HTMLCanvasElement;
  rCtx: CanvasRenderingContext2D;
}

function makeCanvasTriple(size = 512): CanvasTriple {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;

  const bc = document.createElement('canvas');
  bc.width = size;
  bc.height = size;
  const bCtx = bc.getContext('2d')!;
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, size, size);

  const ec = document.createElement('canvas');
  ec.width = size;
  ec.height = size;
  const emCtx = ec.getContext('2d')!;
  emCtx.fillStyle = '#000000';
  emCtx.fillRect(0, 0, size, size);

  const rc = document.createElement('canvas');
  rc.width = size;
  rc.height = size;
  const rCtx = rc.getContext('2d')!;
  rCtx.fillStyle = '#e8e8e8';
  rCtx.fillRect(0, 0, size, size);

  return { c, ctx, bc, bCtx, ec, emCtx, rc, rCtx };
}

function paintBrickMasonry(
  ctx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  baseHex: string,
  altHex1: string,
  altHex2: string,
  mortarHex: string,
  courseH = 8,
  brickW = 18
) {
  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#585858';
  bCtx.fillRect(0, 0, 512, 512);

  let row = 0;
  for (let y = 0; y < 512; y += courseH) {
    const stagger = (row % 2) * (brickW * 0.5);
    let col = 0;
    for (let x = -brickW; x < 512 + brickW; x += brickW) {
      const h = seededHash(col, row, 3);
      ctx.fillStyle = h > 0.72 ? altHex1 : h < 0.25 ? altHex2 : baseHex;
      ctx.fillRect(x + 1 + stagger, y + 1, brickW - 2, courseH - 2);
      const bVal = 155 + Math.floor(h * 35);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x + 1 + stagger, y + 1, brickW - 2, courseH - 2);
      col++;
    }
    row++;
  }
}

function paintStoneOrConcreteBlocks(
  ctx: CanvasRenderingContext2D,
  bCtx: CanvasRenderingContext2D,
  baseHex: string,
  altHex: string,
  seamHex: string,
  blockW: number,
  blockH: number,
  staggered = false,
  noiseDots = 1800
) {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#a8a8a8';
  bCtx.fillRect(0, 0, 512, 512);

  let row = 0;
  for (let y = 0; y < 512; y += blockH) {
    const stagger = staggered && row % 2 === 1 ? blockW * 0.5 : 0;
    let col = 0;
    for (let x = -blockW; x < 512 + blockW; x += blockW) {
      const h = seededHash(col, row, 11);
      if (h > 0.55) {
        ctx.fillStyle = altHex;
        ctx.fillRect(x + stagger + 1, y + 1, blockW - 2, blockH - 2);
      }
      const bVal = 152 + Math.floor(h * 26);
      bCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
      bCtx.fillRect(x + stagger + 1, y + 1, blockW - 2, blockH - 2);
      col++;
    }
    row++;
  }

  // Mortar / concrete expansion seams
  ctx.fillStyle = seamHex;
  bCtx.fillStyle = '#505050';
  for (let y = 0; y < 512; y += blockH) {
    ctx.fillRect(0, y, 512, 2);
    bCtx.fillRect(0, y, 512, 2);
  }
  row = 0;
  for (let y = 0; y < 512; y += blockH) {
    const stagger = staggered && row % 2 === 1 ? blockW * 0.5 : 0;
    for (let x = -blockW; x < 512 + blockW; x += blockW) {
      ctx.fillRect(x + stagger, y, 2, blockH);
      bCtx.fillRect(x + stagger, y, 2, blockH);
    }
    row++;
  }

  // Natural mineral / concrete weathering speckle
  for (let i = 0; i < noiseDots; i++) {
    const nx = seededHash(i, 1, 7) * 512;
    const ny = seededHash(i, 2, 9) * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)';
    ctx.fillRect(nx, ny, 2, 2);
  }
}

function paintWeatheringStreak(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  alpha = 0.22
) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, `rgba(12, 14, 18, ${alpha})`);
  grad.addColorStop(1, 'rgba(12, 14, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

function fillWindowGlass(
  t: CanvasTriple,
  gx: number,
  gy: number,
  gw: number,
  gh: number,
  lit: boolean,
  warmth: 'warm' | 'cool' | 'dim' | 'amber',
  curtain = false
) {
  const { ctx, emCtx, rCtx } = t;
  rCtx.fillStyle = lit ? '#222222' : '#141414';
  rCtx.fillRect(gx, gy, gw, gh);
  if (lit) {
    const grad = ctx.createLinearGradient(gx, gy, gx, gy + gh);
    if (warmth === 'warm') {
      grad.addColorStop(0, '#fef08a');
      grad.addColorStop(0.55, '#eab308');
      grad.addColorStop(1, '#78350f');
      emCtx.fillStyle = '#facc15';
    } else if (warmth === 'amber') {
      grad.addColorStop(0, '#fed7aa');
      grad.addColorStop(0.6, '#ea580c');
      grad.addColorStop(1, '#431407');
      emCtx.fillStyle = '#fb923c';
    } else if (warmth === 'cool') {
      grad.addColorStop(0, '#e0f2fe');
      grad.addColorStop(0.6, '#7dd3fc');
      grad.addColorStop(1, '#1e3a5f');
      emCtx.fillStyle = '#bae6fd';
    } else {
      grad.addColorStop(0, '#cbd5e1');
      grad.addColorStop(0.6, '#64748b');
      grad.addColorStop(1, '#1e293b');
      emCtx.fillStyle = '#64748b';
    }
    ctx.fillStyle = grad;
    ctx.fillRect(gx, gy, gw, gh);
    emCtx.fillRect(gx + 1, gy + 1, Math.max(2, gw - 2), Math.max(2, gh * 0.72));
  } else {
    const grad = ctx.createLinearGradient(gx, gy, gx, gy + gh);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.5, '#0f172a');
    grad.addColorStop(1, '#070b12');
    ctx.fillStyle = grad;
    ctx.fillRect(gx, gy, gw, gh);
    if (curtain) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.fillRect(gx, gy, gw, gh * 0.44);
    }
    ctx.fillStyle = 'rgba(186, 230, 253, 0.16)';
    ctx.fillRect(gx + 1, gy + 1, gw * 0.34, Math.max(2, gh - 2));
  }
}

function drawRecessedSashWindow(
  t: CanvasTriple,
  x: number,
  y: number,
  w: number,
  h: number,
  options: {
    lit: boolean;
    warmth: 'warm' | 'cool' | 'dim' | 'amber';
    lintelColor?: string;
    sillColor?: string;
    frameColor?: string;
    panesX?: number;
    panesY?: number;
    hasAC?: boolean;
    arched?: boolean;
    curtain?: boolean;
    seed?: number;
  }
) {
  const { ctx, bCtx, emCtx } = t;
  const lintel = options.lintelColor ?? '#9ca3af';
  const sill = options.sillColor ?? '#6b7280';
  const frame = options.frameColor ?? '#1f2937';
  const panesX = options.panesX ?? 2;
  const panesY = options.panesY ?? 2;

  if (options.arched) {
    ctx.fillStyle = lintel;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + w * 0.45, w * 0.56, Math.PI, 0);
    ctx.fill();
    bCtx.fillStyle = '#e4e4e4';
    bCtx.beginPath();
    bCtx.arc(x + w / 2, y + w * 0.45, w * 0.56, Math.PI, 0);
    bCtx.fill();
  } else {
    ctx.fillStyle = lintel;
    ctx.fillRect(x - 3, y - 5, w + 6, 5);
    bCtx.fillStyle = '#dcdcdc';
    bCtx.fillRect(x - 3, y - 5, w + 6, 5);
  }

  ctx.fillStyle = sill;
  ctx.fillRect(x - 4, y + h, w + 8, 5);
  bCtx.fillStyle = '#ebebeb';
  bCtx.fillRect(x - 4, y + h, w + 8, 5);
  paintWeatheringStreak(ctx, x - 2, y + h + 5, w + 4, 14, 0.2);

  ctx.fillStyle = '#0f1318';
  ctx.fillRect(x - 2, y - 1, w + 4, h + 2);
  bCtx.fillStyle = '#202020';
  bCtx.fillRect(x, y, w, h);

  ctx.fillStyle = frame;
  ctx.fillRect(x, y, w, h);

  const gx = x + 3;
  const gy = y + 3;
  const gw = Math.max(4, w - 6);
  const gh = Math.max(4, h - 6);

  fillWindowGlass(t, gx, gy, gw, gh, options.lit, options.warmth, options.curtain);

  ctx.fillStyle = frame;
  emCtx.fillStyle = '#000000';
  t.rCtx.fillStyle = '#dcdcdc';
  for (let px = 1; px < panesX; px++) {
    const mx = gx + (gw * px) / panesX - 1;
    ctx.fillRect(mx, gy, 2.5, gh);
    emCtx.fillRect(mx, gy, 2.5, gh);
    t.rCtx.fillRect(mx, gy, 2.5, gh);
  }
  for (let py = 1; py < panesY; py++) {
    const my = gy + (gh * py) / panesY - 1;
    ctx.fillRect(gx, my, gw, 2.5);
    emCtx.fillRect(gx, my, gw, 2.5);
    t.rCtx.fillRect(gx, my, gw, 2.5);
  }

  if (options.hasAC) {
    const acW = Math.min(gw * 0.65, 16);
    const acH = Math.min(gh * 0.34, 11);
    const acX = gx + (gw - acW) * 0.5;
    const acY = gy + gh - acH + 1;
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(acX, acY, acW, acH);
    ctx.fillStyle = '#334155';
    ctx.fillRect(acX + 2, acY + 2, acW - 4, acH - 4);
    bCtx.fillStyle = '#ffffff';
    bCtx.fillRect(acX, acY, acW, acH);
    emCtx.fillStyle = '#000000';
    emCtx.fillRect(acX, acY, acW, acH);
    t.rCtx.fillStyle = '#b4b4b4';
    t.rCtx.fillRect(acX, acY, acW, acH);
  }
}

function drawPalladianArchWindow(
  t: CanvasTriple,
  x: number,
  y: number,
  w: number,
  h: number,
  options: {
    lit: boolean;
    warmth: 'warm' | 'cool' | 'dim' | 'amber';
    archivoltColor: string;
    keystoneColor: string;
    frameColor: string;
    pointed?: boolean;
  }
) {
  const { ctx, bCtx, emCtx } = t;
  const r = w * 0.5;
  const archCenterY = y + r;

  // Carved stone archivolt surround
  ctx.fillStyle = options.archivoltColor;
  bCtx.fillStyle = '#e5e5e5';
  if (options.pointed) {
    ctx.beginPath();
    ctx.moveTo(x - 4, archCenterY + 2);
    ctx.quadraticCurveTo(x + w * 0.08, y - 8, x + w * 0.5, y - 10);
    ctx.quadraticCurveTo(x + w * 0.92, y - 8, x + w + 4, archCenterY + 2);
    ctx.lineTo(x + w + 4, y + h);
    ctx.lineTo(x - 4, y + h);
    ctx.closePath();
    ctx.fill();
    bCtx.beginPath();
    bCtx.moveTo(x - 4, archCenterY + 2);
    bCtx.quadraticCurveTo(x + w * 0.08, y - 8, x + w * 0.5, y - 10);
    bCtx.quadraticCurveTo(x + w * 0.92, y - 8, x + w + 4, archCenterY + 2);
    bCtx.lineTo(x + w + 4, y + h);
    bCtx.lineTo(x - 4, y + h);
    bCtx.closePath();
    bCtx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(x + r, archCenterY, r + 4, Math.PI, 0);
    ctx.lineTo(x + w + 4, y + h);
    ctx.lineTo(x - 4, y + h);
    ctx.closePath();
    ctx.fill();
    bCtx.beginPath();
    bCtx.arc(x + r, archCenterY, r + 4, Math.PI, 0);
    bCtx.lineTo(x + w + 4, y + h);
    bCtx.lineTo(x - 4, y + h);
    bCtx.closePath();
    bCtx.fill();
  }

  // Sill & keystone
  ctx.fillStyle = options.keystoneColor;
  ctx.fillRect(x + r - 4, y - 7, 8, 9);
  ctx.fillRect(x - 5, y + h, w + 10, 5);
  paintWeatheringStreak(ctx, x - 3, y + h + 5, w + 6, 12, 0.2);

  // Dark inner glass recess clipped to arch shape
  ctx.save();
  ctx.beginPath();
  if (options.pointed) {
    ctx.moveTo(x + 2, archCenterY);
    ctx.quadraticCurveTo(x + w * 0.14, y - 2, x + r, y - 4);
    ctx.quadraticCurveTo(x + w * 0.86, y - 2, x + w - 2, archCenterY);
  } else {
    ctx.arc(x + r, archCenterY, r - 2, Math.PI, 0);
  }
  ctx.lineTo(x + w - 2, y + h - 2);
  ctx.lineTo(x + 2, y + h - 2);
  ctx.closePath();
  ctx.clip();

  fillWindowGlass(t, x + 2, y - 4, w - 4, h + 2, options.lit, options.warmth, !options.lit);

  // Tracery bars & vertical lancet mullion
  ctx.fillStyle = options.frameColor;
  emCtx.fillStyle = '#000000';
  ctx.fillRect(x + r - 1.5, y - 4, 3, h + 4);
  emCtx.fillRect(x + r - 1.5, y - 4, 3, h + 4);
  ctx.fillRect(x, archCenterY, w, 3);
  emCtx.fillRect(x, archCenterY, w, 3);
  ctx.fillRect(x, archCenterY + (y + h - archCenterY) * 0.5, w, 2);
  emCtx.fillRect(x, archCenterY + (y + h - archCenterY) * 0.5, w, 2);
  ctx.restore();

  bCtx.fillStyle = '#1f1f1f';
  bCtx.fillRect(x + 2, archCenterY, w - 4, h - r);
}

function drawChicagoTripartiteWindow(
  t: CanvasTriple,
  x: number,
  y: number,
  w: number,
  h: number,
  options: {
    lit: boolean;
    warmth: 'warm' | 'cool' | 'dim' | 'amber';
    lintelColor: string;
    sillColor: string;
    frameColor: string;
  }
) {
  const { ctx, bCtx, emCtx } = t;
  // Unified wide stone lintel + sill
  ctx.fillStyle = options.lintelColor;
  ctx.fillRect(x - 3, y - 5, w + 6, 5);
  ctx.fillStyle = options.sillColor;
  ctx.fillRect(x - 4, y + h, w + 8, 5);
  bCtx.fillStyle = '#e2e2e2';
  bCtx.fillRect(x - 3, y - 5, w + 6, 5);
  bCtx.fillRect(x - 4, y + h, w + 8, 5);
  paintWeatheringStreak(ctx, x - 2, y + h + 5, w + 4, 12, 0.18);

  // Frame shell
  ctx.fillStyle = options.frameColor;
  ctx.fillRect(x, y, w, h);
  bCtx.fillStyle = '#242424';
  bCtx.fillRect(x + 2, y + 2, w - 4, h - 4);

  const sideW = Math.max(8, Math.floor(w * 0.21));
  const centerW = w - sideW * 2 - 10;
  const gxL = x + 3;
  const gxC = gxL + sideW + 2;
  const gxR = gxC + centerW + 2;
  const gy = y + 3;
  const gh = h - 6;

  // Left narrow double-hung sash, wide center fixed picture glass, right narrow sash
  fillWindowGlass(t, gxL, gy, sideW, gh, options.lit, options.warmth, !options.lit);
  fillWindowGlass(t, gxC, gy, centerW, gh, options.lit, options.warmth, false);
  fillWindowGlass(t, gxR, gy, sideW, gh, options.lit, options.warmth, !options.lit);

  // Transom & sash crossbars
  ctx.fillStyle = options.frameColor;
  emCtx.fillStyle = '#000000';
  ctx.fillRect(gxL, gy + gh * 0.48, sideW, 2.5);
  ctx.fillRect(gxR, gy + gh * 0.48, sideW, 2.5);
  ctx.fillRect(gxC, gy + gh * 0.24, centerW, 2);
  emCtx.fillRect(gxL, gy + gh * 0.48, sideW, 2.5);
  emCtx.fillRect(gxR, gy + gh * 0.48, sideW, 2.5);
  emCtx.fillRect(gxC, gy + gh * 0.24, centerW, 2);
}

function drawCircularPortholeWindow(
  t: CanvasTriple,
  cx: number,
  cy: number,
  radius: number,
  options: {
    lit: boolean;
    warmth: 'warm' | 'cool' | 'dim' | 'amber';
    ringColor: string;
    frameColor: string;
  }
) {
  const { ctx, bCtx, emCtx } = t;
  // Outer carved brick/steel collar
  ctx.fillStyle = options.ringColor;
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
  ctx.fill();
  bCtx.fillStyle = '#e8e8e8';
  bCtx.beginPath();
  bCtx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
  bCtx.fill();

  // Inner ring
  ctx.fillStyle = options.frameColor;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();
  bCtx.fillStyle = '#202020';
  bCtx.beginPath();
  bCtx.arc(cx, cy, radius - 2, 0, Math.PI * 2);
  bCtx.fill();

  // Circular glass
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(3, radius - 3), 0, Math.PI * 2);
  ctx.clip();
  fillWindowGlass(
    t,
    cx - radius,
    cy - radius,
    radius * 2,
    radius * 2,
    options.lit,
    options.warmth,
    false
  );
  ctx.restore();

  if (options.lit) {
    emCtx.fillStyle = options.warmth === 'warm' ? '#facc15' : options.warmth === 'amber' ? '#fb923c' : '#bae6fd';
    emCtx.beginPath();
    emCtx.arc(cx, cy, Math.max(2, radius - 4), 0, Math.PI * 2);
    emCtx.fill();
  }

  // Cross steel mullions
  ctx.fillStyle = options.frameColor;
  ctx.fillRect(cx - 1.5, cy - radius, 3, radius * 2);
  ctx.fillRect(cx - radius, cy - 1.5, radius * 2, 3);
  emCtx.fillStyle = '#000000';
  emCtx.fillRect(cx - 1.5, cy - radius, 3, radius * 2);
  emCtx.fillRect(cx - radius, cy - 1.5, radius * 2, 3);
  paintWeatheringStreak(ctx, cx - radius, cy + radius, radius * 2, 10, 0.16);
}

function drawShutteredEuroWindow(
  t: CanvasTriple,
  x: number,
  y: number,
  w: number,
  h: number,
  options: {
    lit: boolean;
    warmth: 'warm' | 'cool' | 'dim' | 'amber';
    shutterColor: string;
    shutterSlatColor: string;
    lintelColor: string;
    frameColor: string;
    hasPlanter?: boolean;
  }
) {
  const { ctx, bCtx, emCtx } = t;
  const shutterW = Math.max(8, Math.floor(w * 0.34));

  // Left & Right louvered wooden shutters flanking the window
  for (const sx of [x - shutterW - 2, x + w + 2]) {
    ctx.fillStyle = options.shutterColor;
    ctx.fillRect(sx, y, shutterW, h);
    bCtx.fillStyle = '#d4d4d4';
    bCtx.fillRect(sx, y, shutterW, h);
    ctx.fillStyle = options.shutterSlatColor;
    for (let ly = y + 4; ly < y + h - 4; ly += 5) {
      ctx.fillRect(sx + 2, ly, shutterW - 4, 2);
    }
  }

  // Central French casement window
  drawRecessedSashWindow(t, x, y, w, h, {
    lit: options.lit,
    warmth: options.warmth,
    lintelColor: options.lintelColor,
    sillColor: options.lintelColor,
    frameColor: options.frameColor,
    panesX: 2,
    panesY: 3,
    curtain: !options.lit,
  });

  // Wrought-iron Juliet balcony rail + optional terracotta flower planter
  ctx.fillStyle = '#111827';
  emCtx.fillStyle = '#000000';
  const railY = y + h * 0.68;
  ctx.fillRect(x - 2, railY, w + 4, 2.5);
  emCtx.fillRect(x - 2, railY, w + 4, 2.5);
  for (let bx = x; bx <= x + w; bx += 6) {
    ctx.fillRect(bx, railY, 1.5, h * 0.32);
    emCtx.fillRect(bx, railY, 1.5, h * 0.32);
  }
  if (options.hasPlanter) {
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(x + 2, y + h - 5, w - 4, 6);
    ctx.fillStyle = '#3f6212';
    ctx.fillRect(x + 3, y + h - 8, w - 6, 4);
  }
}

function drawProtrudingBayWindow(
  t: CanvasTriple,
  x: number,
  y: number,
  w: number,
  h: number,
  options: {
    lit: boolean;
    warmth: 'warm' | 'cool' | 'dim' | 'amber';
    bayBodyColor: string;
    bayShadeColor: string;
    frameColor: string;
  }
) {
  const { ctx, bCtx, emCtx } = t;
  // Projecting 3-sided oriel bay shell with raised bump relief & side bevel shadows
  ctx.fillStyle = options.bayBodyColor;
  ctx.fillRect(x - 3, y - 4, w + 6, h + 8);
  bCtx.fillStyle = '#f2f2f2';
  bCtx.fillRect(x - 3, y - 4, w + 6, h + 8);

  // Side chamfer shadow strips
  ctx.fillStyle = options.bayShadeColor;
  ctx.fillRect(x - 3, y - 4, 8, h + 8);
  ctx.fillRect(x + w - 5, y - 4, 8, h + 8);

  // Top cornice cap & lower corbel
  ctx.fillStyle = options.bayShadeColor;
  ctx.fillRect(x - 5, y - 6, w + 10, 4);
  ctx.fillRect(x - 5, y + h + 2, w + 10, 4);

  const sidePaneW = Math.max(6, Math.floor(w * 0.22));
  const frontPaneW = w - sidePaneW * 2 - 6;
  const gy = y + 3;
  const gh = h - 6;

  fillWindowGlass(t, x + 2, gy, sidePaneW, gh, options.lit, options.warmth, true);
  fillWindowGlass(t, x + sidePaneW + 4, gy, frontPaneW, gh, options.lit, options.warmth, !options.lit);
  fillWindowGlass(t, x + w - sidePaneW - 2, gy, sidePaneW, gh, options.lit, options.warmth, true);

  ctx.fillStyle = options.frameColor;
  emCtx.fillStyle = '#000000';
  ctx.fillRect(x + 2, gy + gh * 0.5, w - 4, 2.5);
  emCtx.fillRect(x + 2, gy + gh * 0.5, w - 4, 2.5);
}

export function createCityArchitectureAssets(maxAnisotropy: number): CityArchitectureAssets {
  const disposableTextures: THREE.Texture[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const configColorTex = (canvas: HTMLCanvasElement) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    disposableTextures.push(tex);
    return tex;
  };

  const configDataTex = (canvas: HTMLCanvasElement) => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    disposableTextures.push(tex);
    return tex;
  };

  const buildMaterialFromTriple = (
    t: CanvasTriple,
    roughness: number,
    metalness: number,
    bumpScale: number,
    emissiveIntensity: number
  ) => {
    const mat = new THREE.MeshStandardMaterial({
      map: configColorTex(t.c),
      bumpMap: configDataTex(t.bc),
      bumpScale,
      roughnessMap: configDataTex(t.rc),
      emissive: 0xffffff,
      emissiveMap: configColorTex(t.ec),
      emissiveIntensity,
      roughness,
      metalness,
    });
    disposableMaterials.push(mat);
    return mat;
  };

  const facadeMaterials = {} as Record<BuildingArchetypeId, THREE.MeshStandardMaterial>;

  // 1. Pre-War Limestone Apartment (Classic Prototype NYC wide piers + paired sash windows)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#78746c', '#858077', '#54514b', 64, 32, true, 2200);
    const cols = 4; // 4 wide pairs -> huge masonry wall piers!
    const rows = 5;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      // Heavy stone belt course between stories
      t.ctx.fillStyle = '#5e5a53';
      t.ctx.fillRect(0, r * rh, 512, 9);
      t.bCtx.fillStyle = '#e0e0e0';
      t.bCtx.fillRect(0, r * rh, 512, 9);
      paintWeatheringStreak(t.ctx, 0, r * rh + 9, 512, 10, 0.14);

      for (let c = 0; c < cols; c++) {
        const pairX = c * cw + 22;
        const ww = 34;
        const wh = rh - 28;
        const wy = r * rh + 16;
        for (let p = 0; p < 2; p++) {
          const wx = pairX + p * (ww + 14);
          const h = seededHash(c * 2 + p, r, 101);
          drawRecessedSashWindow(t, wx, wy, ww, wh, {
            lit: h > 0.64,
            warmth: h > 0.84 ? 'warm' : 'amber',
            lintelColor: '#9c968b',
            sillColor: '#8d877d',
            frameColor: '#1f2937',
            panesX: 2,
            panesY: 3,
            curtain: h < 0.35,
            hasAC: h > 0.25 && h < 0.33,
          });
        }
      }
    }
    facadeMaterials.prewar_limestone = buildMaterialFromTriple(t, 0.84, 0.06, 0.28, 0.55);
  }

  // 2. Red Brick Tenement Walk-Up (deep Prototype soot-stained dark red brick)
  {
    const t = makeCanvasTriple();
    paintBrickMasonry(t.ctx, t.bCtx, '#522119', '#5e261c', '#3a1610', '#2d221f', 8, 20);
    const cols = 5;
    const rows = 5;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#382a24';
      t.ctx.fillRect(0, r * rh, 512, 7);
      paintWeatheringStreak(t.ctx, 0, r * rh + 7, 512, 16, 0.24);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 28;
        const wy = r * rh + 16;
        const ww = cw - 56;
        const wh = rh - 26;
        const h = seededHash(c, r, 202);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.58,
          warmth: h > 0.78 ? 'warm' : 'amber',
          lintelColor: '#7d7874',
          sillColor: '#5c5550',
          frameColor: '#141210',
          panesX: 2,
          panesY: 2,
          curtain: h < 0.42,
          hasAC: h > 0.15 && h < 0.28,
        });
      }
    }
    facadeMaterials.red_brick_tenement = buildMaterialFromTriple(t, 0.9, 0.05, 0.38, 0.56);
  }

  // 3. Brownstone Rowhouse Cluster (Protruding stone bay windows + carved cornices)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#4c3226', '#593a2c', '#332018', 64, 28, true, 1800);
    const cols = 3;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#332119';
      t.ctx.fillRect(0, r * rh, 512, 10);
      t.bCtx.fillStyle = '#dcdcdc';
      t.bCtx.fillRect(0, r * rh, 512, 10);
      paintWeatheringStreak(t.ctx, 0, r * rh + 10, 512, 14, 0.2);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 28;
        const wy = r * rh + 22;
        const ww = cw - 56;
        const wh = rh - 34;
        const h = seededHash(c, r, 303);
        drawProtrudingBayWindow(t, wx, wy, ww, wh, {
          lit: h > 0.52,
          warmth: 'warm',
          bayBodyColor: '#694737',
          bayShadeColor: '#3f291e',
          frameColor: '#171412',
        });
      }
    }
    facadeMaterials.brownstone_rowhouse = buildMaterialFromTriple(t, 0.88, 0.04, 0.36, 0.54);
  }

  // 4. Brutalist Concrete Tower (thick vertical fins + deep narrow recessed slots)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#5d6268', '#686e75', '#3d4147', 64, 64, false, 3000);
    const cols = 6;
    const rows = 5;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let c = 0; c < cols; c++) {
      // Heavy protruding concrete rib
      t.ctx.fillStyle = '#71777e';
      t.ctx.fillRect(c * cw, 0, 22, 512);
      t.bCtx.fillStyle = '#ececec';
      t.bCtx.fillRect(c * cw, 0, 22, 512);
    }
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#484d52';
      t.ctx.fillRect(0, r * rh, 512, 18);
      paintWeatheringStreak(t.ctx, 0, r * rh + 18, 512, 18, 0.25);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 30;
        const wy = r * rh + 24;
        const ww = cw - 38;
        const wh = rh - 34;
        const h = seededHash(c, r, 404);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.68,
          warmth: h > 0.85 ? 'cool' : 'dim',
          lintelColor: '#484d52',
          sillColor: '#52575d',
          frameColor: '#0f172a',
          panesX: 1,
          panesY: 2,
        });
      }
    }
    facadeMaterials.brutalist_concrete = buildMaterialFromTriple(t, 0.9, 0.08, 0.34, 0.45);
  }

  // 5. Precast Waffle-Panel Office (off-white concrete panels with square punched bays)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#b0ada4', '#a3a097', '#6c6a64', 64, 48, false, 1500);
    const cols = 6;
    const rows = 5;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 20;
        const wy = r * rh + 24;
        const ww = cw - 40;
        const wh = rh - 44;
        const h = seededHash(c, r, 505);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.55,
          warmth: h > 0.78 ? 'cool' : 'warm',
          lintelColor: '#8d8a82',
          sillColor: '#75726b',
          frameColor: '#1e293b',
          panesX: 2,
          panesY: 1,
        });
      }
    }
    facadeMaterials.precast_waffle = buildMaterialFromTriple(t, 0.78, 0.08, 0.28, 0.52);
  }

  // 6. Ceramic-Tiled Residential High-Rise (grid facade tiles + wide wall spans + AC sleeves)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#8b9384', '#7f8778', '#52584d', 16, 16, false, 900);
    const cols = 5;
    const rows = 6;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#5a6054';
      t.ctx.fillRect(0, r * rh, 512, 8);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 22;
        const wy = r * rh + 16;
        const ww = cw - 44;
        const wh = rh - 26;
        const h = seededHash(c, r, 606);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.58,
          warmth: h > 0.8 ? 'warm' : 'cool',
          lintelColor: '#6f7769',
          sillColor: '#5c6356',
          frameColor: '#27272a',
          panesX: 2,
          panesY: 2,
          hasAC: h > 0.2 && h < 0.34,
          curtain: h < 0.35,
        });
      }
    }
    facadeMaterials.ceramic_tile_highrise = buildMaterialFromTriple(t, 0.52, 0.14, 0.24, 0.55);
  }

  // 7. Art-Deco Stepped Limestone Spire (vertical fluted stone piers + bronze spandrels)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#9f9687', '#948b7c', '#635c50', 64, 32, false, 1400);
    const cols = 6;
    const rows = 5;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let c = 0; c < cols; c++) {
      t.ctx.fillStyle = '#aba192';
      t.ctx.fillRect(c * cw, 0, 24, 512);
      t.ctx.fillStyle = '#6f675b';
      t.ctx.fillRect(c * cw + 10, 0, 4, 512);
      t.bCtx.fillStyle = '#ececec';
      t.bCtx.fillRect(c * cw, 0, 24, 512);
    }
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#3f3526';
      t.ctx.fillRect(0, r * rh, 512, 16);
      t.ctx.fillStyle = '#a16207';
      t.ctx.fillRect(0, r * rh + 6, 512, 3);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 28;
        const wy = r * rh + 18;
        const ww = cw - 34;
        const wh = rh - 24;
        const h = seededHash(c, r, 707);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.54,
          warmth: h > 0.72 ? 'warm' : 'amber',
          lintelColor: '#3f3526',
          sillColor: '#574a37',
          frameColor: '#1c1917',
          panesX: 2,
          panesY: 3,
        });
      }
    }
    facadeMaterials.art_deco_spire = buildMaterialFromTriple(t, 0.68, 0.22, 0.3, 0.62);
  }

  // 8. Beaux-Arts Corner Bank / Civic Hall (rusticated pale granite + tall Palladian arched windows)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#aba9a1', '#9e9c94', '#6d6b64', 48, 24, true, 1600);
    const cols = 3;
    const rows = 3;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#7b7971';
      t.ctx.fillRect(0, r * rh, 512, 12);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 38;
        const wy = r * rh + 32;
        const ww = cw - 76;
        const wh = rh - 44;
        const h = seededHash(c, r, 808);
        drawPalladianArchWindow(t, wx, wy, ww, wh, {
          lit: h > 0.48,
          warmth: 'warm',
          archivoltColor: '#c9c6bd',
          keystoneColor: '#8d8b83',
          frameColor: '#1f2937',
        });
      }
    }
    facadeMaterials.beaux_arts_civic = buildMaterialFromTriple(t, 0.8, 0.08, 0.32, 0.52);
  }

  // 9. Gilded-Age Cast-Iron Loft (broad Chicago tripartite gallery bays)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#475569', '#3f4c5e', '#1e293b', 64, 32, false, 1200);
    const cols = 3;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let c = 0; c < cols; c++) {
      t.ctx.fillStyle = '#64748b';
      t.ctx.fillRect(c * cw, 0, 22, 512);
      t.bCtx.fillStyle = '#eaeaea';
      t.bCtx.fillRect(c * cw, 0, 22, 512);
    }
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#334155';
      t.ctx.fillRect(0, r * rh, 512, 14);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 28;
        const wy = r * rh + 20;
        const ww = cw - 36;
        const wh = rh - 28;
        const h = seededHash(c, r, 909);
        drawChicagoTripartiteWindow(t, wx, wy, ww, wh, {
          lit: h > 0.54,
          warmth: h > 0.78 ? 'warm' : 'amber',
          lintelColor: '#64748b',
          sillColor: '#475569',
          frameColor: '#0f172a',
        });
      }
    }
    facadeMaterials.cast_iron_loft = buildMaterialFromTriple(t, 0.56, 0.35, 0.28, 0.55);
  }

  // 10. Turn-of-Century Brick Warehouse (dark soot-aged industrial brick + small arched panes)
  {
    const t = makeCanvasTriple();
    paintBrickMasonry(t.ctx, t.bCtx, '#3f211b', '#4b271f', '#2c1612', '#1e1716', 8, 18);
    const cols = 4;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let c = 0; c < cols; c++) {
      // Wide soot-darkened brick pilaster
      t.ctx.fillStyle = '#331a15';
      t.ctx.fillRect(c * cw, 0, 24, 512);
      t.bCtx.fillStyle = '#d4d4d4';
      t.bCtx.fillRect(c * cw, 0, 24, 512);
    }
    for (let r = 0; r < rows; r++) {
      paintWeatheringStreak(t.ctx, 0, r * rh, 512, 18, 0.26);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 42;
        const wy = r * rh + 34;
        const ww = cw - 68;
        const wh = rh - 62;
        const h = seededHash(c, r, 1010);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.72,
          warmth: 'dim',
          lintelColor: '#2e2725',
          sillColor: '#453b38',
          frameColor: '#0b0f17',
          panesX: 3,
          panesY: 2,
          arched: true,
        });
      }
    }
    facadeMaterials.brick_warehouse = buildMaterialFromTriple(t, 0.94, 0.05, 0.38, 0.36);
  }

  // 11. Industrial Cold-Storage / Factory (corrugated steel + concrete + sparse clerestory bays)
  {
    const t = makeCanvasTriple();
    t.ctx.fillStyle = '#475569';
    t.ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 8) {
      t.ctx.fillStyle = x % 16 === 0 ? '#3b4758' : '#58667a';
      t.ctx.fillRect(x, 0, 4, 512);
      t.bCtx.fillStyle = x % 16 === 0 ? '#707070' : '#c0c0c0';
      t.bCtx.fillRect(x, 0, 4, 512);
    }
    const cols = 4;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      // Heavy steel girder
      t.ctx.fillStyle = '#27313f';
      t.ctx.fillRect(0, r * rh, 512, 22);
      paintWeatheringStreak(t.ctx, 0, r * rh + 22, 512, 24, 0.22);
      for (let c = 0; c < cols; c++) {
        if (r === 1 || r === 3) {
          const wx = c * cw + 24;
          const wy = r * rh + 30;
          const ww = cw - 48;
          const wh = 34;
          const h = seededHash(c, r, 1111);
          drawRecessedSashWindow(t, wx, wy, ww, wh, {
            lit: h > 0.65,
            warmth: 'cool',
            lintelColor: '#1e293b',
            sillColor: '#334155',
            frameColor: '#0f172a',
            panesX: 4,
            panesY: 1,
          });
        }
      }
    }
    facadeMaterials.cold_storage_factory = buildMaterialFromTriple(t, 0.62, 0.52, 0.3, 0.42);
  }

  // 12. Mid-Century Curtain & Spandrel Slab (thick horizontal precast concrete bands + strip windows)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#7c858e', '#707880', '#4f565d', 64, 32, false, 1000);
    const rows = 6;
    const rh = 512 / rows;
    const cols = 8;
    const cw = 512 / cols;
    for (let r = 0; r < rows; r++) {
      // Thick precast horizontal spandrel
      t.ctx.fillStyle = '#8b939c';
      t.ctx.fillRect(0, r * rh, 512, rh * 0.48);
      t.bCtx.fillStyle = '#dcdcdc';
      t.bCtx.fillRect(0, r * rh, 512, rh * 0.48);
      paintWeatheringStreak(t.ctx, 0, r * rh + rh * 0.48, 512, 8, 0.16);

      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 4;
        const wy = r * rh + rh * 0.48;
        const ww = cw - 8;
        const wh = rh * 0.52 - 4;
        const h = seededHash(c, r, 1212);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.58,
          warmth: h > 0.8 ? 'cool' : 'warm',
          lintelColor: '#64748b',
          sillColor: '#6b7280',
          frameColor: '#0f172a',
          panesX: 2,
          panesY: 1,
        });
      }
    }
    facadeMaterials.midcentury_ribbon = buildMaterialFromTriple(t, 0.46, 0.38, 0.22, 0.58);
  }

  // 13. 90s Granite Corporate Postmodern
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#6c5a57', '#5d4c49', '#3f3432', 48, 32, false, 2400);
    const cols = 5;
    const rows = 5;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#4e403e';
      t.ctx.fillRect(0, r * rh, 512, 12);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 20;
        const wy = r * rh + 20;
        const ww = cw - 40;
        const wh = rh - 34;
        const h = seededHash(c, r, 1313);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.52,
          warmth: h > 0.72 ? 'cool' : 'warm',
          lintelColor: '#7b6865',
          sillColor: '#524341',
          frameColor: '#111827',
          panesX: 2,
          panesY: 1,
        });
      }
    }
    facadeMaterials.granite_postmodern = buildMaterialFromTriple(t, 0.36, 0.22, 0.24, 0.62);
  }

  // 14. Terracotta & Mosaic Mid-Rise
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#9f6a46', '#8f5d3b', '#633c23', 32, 24, true, 1400);
    const cols = 4;
    const rows = 5;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#b47c56';
      t.ctx.fillRect(0, r * rh, 512, 10);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 26;
        const wy = r * rh + 18;
        const ww = cw - 52;
        const wh = rh - 28;
        const h = seededHash(c, r, 1414);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.54,
          warmth: 'warm',
          lintelColor: '#c28d68',
          sillColor: '#7a4d30',
          frameColor: '#29170e',
          panesX: 2,
          panesY: 2,
          arched: r === 0,
          hasAC: h > 0.18 && h < 0.27,
        });
      }
    }
    facadeMaterials.terracotta_midrise = buildMaterialFromTriple(t, 0.78, 0.08, 0.3, 0.58);
  }

  // 15. Panelized Concrete Housing Block (large precast concrete panels + recessed loggia balconies)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#878b8e', '#7b7f82', '#4c5054', 128, 85, false, 2000);
    const cols = 4;
    const rows = 6;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const isBalcony = c === 1 || c === 2;
        if (isBalcony) {
          // Recessed shadowed loggia balcony with rail
          const bx = c * cw + 14;
          const by = r * rh + 12;
          const bw = cw - 28;
          const bh = rh - 20;
          t.ctx.fillStyle = '#24292e';
          t.ctx.fillRect(bx, by, bw, bh);
          t.bCtx.fillStyle = '#202020';
          t.bCtx.fillRect(bx, by, bw, bh);
          const h = seededHash(c, r, 1515);
          drawRecessedSashWindow(t, bx + 8, by + 4, bw - 16, bh * 0.72, {
            lit: h > 0.58,
            warmth: 'warm',
            lintelColor: '#6b7280',
            sillColor: '#4b5563',
            frameColor: '#111827',
            panesX: 2,
            panesY: 2,
          });
          // Balcony concrete guard slab
          t.ctx.fillStyle = '#9ca3af';
          t.ctx.fillRect(bx - 2, by + bh * 0.62, bw + 4, bh * 0.38);
          t.bCtx.fillStyle = '#e6e6e6';
          t.bCtx.fillRect(bx - 2, by + bh * 0.62, bw + 4, bh * 0.38);
        } else {
          const wx = c * cw + 34;
          const wy = r * rh + 18;
          const ww = cw - 68;
          const wh = rh - 32;
          const h = seededHash(c, r, 1516);
          drawRecessedSashWindow(t, wx, wy, ww, wh, {
            lit: h > 0.55,
            warmth: h > 0.8 ? 'cool' : 'warm',
            lintelColor: '#6b7280',
            sillColor: '#525860',
            frameColor: '#1f2937',
            panesX: 2,
            panesY: 2,
            hasAC: h > 0.25 && h < 0.34,
          });
        }
      }
    }
    facadeMaterials.panel_housing_block = buildMaterialFromTriple(t, 0.86, 0.06, 0.32, 0.54);
  }

  // 16. SoHo Fire-Escape Corner Lofts (weathered dark ochre-brown brick + tall 3-pane windows)
  {
    const t = makeCanvasTriple();
    paintBrickMasonry(t.ctx, t.bCtx, '#725331', '#805e38', '#5a4024', '#3a2b1b', 8, 18);
    const cols = 4;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#483522';
      t.ctx.fillRect(0, r * rh, 512, 8);
      paintWeatheringStreak(t.ctx, 0, r * rh + 8, 512, 14, 0.22);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 24;
        const wy = r * rh + 18;
        const ww = cw - 48;
        const wh = rh - 28;
        const h = seededHash(c, r, 1616);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.52,
          warmth: h > 0.75 ? 'warm' : 'amber',
          lintelColor: '#8d8477',
          sillColor: '#665f59',
          frameColor: '#161311',
          panesX: 3,
          panesY: 3,
          curtain: h < 0.35,
        });
      }
    }
    facadeMaterials.soho_fire_escape_loft = buildMaterialFromTriple(t, 0.86, 0.06, 0.35, 0.54);
  }

  // 17. Neo-Tokyo Mixed Tile & Timber Mid-Rise
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#2d333d', '#242932', '#171b22', 32, 32, false, 900);
    const cols = 4;
    const rows = 5;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#3b2416';
      t.ctx.fillRect(0, r * rh, 512, 12);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 22;
        const wy = r * rh + 20;
        const ww = cw - 44;
        const wh = rh - 30;
        const h = seededHash(c, r, 1717);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.42,
          warmth: h > 0.65 ? 'warm' : 'amber',
          lintelColor: '#452919',
          sillColor: '#361f13',
          frameColor: '#29170e',
          panesX: 2,
          panesY: 3,
          hasAC: h > 0.12 && h < 0.25,
        });
      }
    }
    facadeMaterials.neo_tokyo_mixed = buildMaterialFromTriple(t, 0.72, 0.14, 0.28, 0.72);
  }

  // 18. Hospital / Institutional Annex
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#c4c7c9', '#b8bcbf', '#858a8e', 64, 32, false, 800);
    const cols = 6;
    const rows = 5;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      // Concrete sun-breaker hood over floor bays
      t.ctx.fillStyle = '#9aa0a6';
      t.ctx.fillRect(0, r * rh + 6, 512, 10);
      t.bCtx.fillStyle = '#eeeeee';
      t.bCtx.fillRect(0, r * rh + 6, 512, 10);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 14;
        const wy = r * rh + 20;
        const ww = cw - 28;
        const wh = rh - 32;
        const h = seededHash(c, r, 1818);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.35,
          warmth: 'cool',
          lintelColor: '#8d9399',
          sillColor: '#767b80',
          frameColor: '#1e293b',
          panesX: 2,
          panesY: 1,
        });
      }
    }
    facadeMaterials.hospital_annex = buildMaterialFromTriple(t, 0.66, 0.12, 0.26, 0.64);
  }

  // 19. Waterfront Grain / Freight Terminal (concrete buttresses + industrial circular portholes & casements)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#686b6e', '#5d6063', '#3b3e42', 64, 64, false, 2600);
    const cols = 4;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let c = 0; c < cols; c++) {
      t.ctx.fillStyle = '#75797d';
      t.ctx.fillRect(c * cw, 0, 28, 512);
      t.bCtx.fillStyle = '#e4e4e4';
      t.bCtx.fillRect(c * cw, 0, 28, 512);
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const h = seededHash(c, r, 1919);
        if (r === 0 || r === 2) {
          drawCircularPortholeWindow(t, c * cw + cw * 0.58, r * rh + rh * 0.5, 22, {
            lit: h > 0.62,
            warmth: 'amber',
            ringColor: '#484b4f',
            frameColor: '#0f172a',
          });
        } else if ((r + c) % 2 === 0) {
          drawRecessedSashWindow(t, c * cw + 44, r * rh + 34, cw - 68, rh - 60, {
            lit: h > 0.68,
            warmth: 'dim',
            lintelColor: '#484b4f',
            sillColor: '#484b4f',
            frameColor: '#0f172a',
            panesX: 3,
            panesY: 2,
          });
        }
      }
    }
    facadeMaterials.freight_terminal = buildMaterialFromTriple(t, 0.9, 0.12, 0.34, 0.36);
  }

  // 20. Landmark Obsidian & Steel Tapered Tower (dark mullions + diagonal steel cross-bracing)
  {
    const t = makeCanvasTriple();
    t.ctx.fillStyle = '#0d1524';
    t.ctx.fillRect(0, 0, 512, 512);
    const cols = 6;
    const rows = 6;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let c = 0; c < cols; c++) {
      t.ctx.fillStyle = '#334155';
      t.ctx.fillRect(c * cw, 0, 14, 512);
      t.bCtx.fillStyle = '#dadada';
      t.bCtx.fillRect(c * cw, 0, 14, 512);
    }
    for (let r = 0; r < rows; r++) {
      const isMechFloor = r === 0;
      if (isMechFloor) {
        t.ctx.fillStyle = '#27303d';
        t.ctx.fillRect(0, r * rh, 512, rh);
        t.ctx.fillStyle = '#141a23';
        for (let lx = 0; lx < 512; lx += 8) {
          t.ctx.fillRect(lx, r * rh + 12, 4, rh - 24);
        }
        t.bCtx.fillStyle = '#cfcfcf';
        t.bCtx.fillRect(0, r * rh, 512, rh);
      } else {
        t.ctx.fillStyle = '#1e293b';
        t.ctx.fillRect(0, r * rh, 512, 12);
        for (let c = 0; c < cols; c++) {
          const wx = c * cw + 16;
          const wy = r * rh + 14;
          const ww = cw - 20;
          const wh = rh - 18;
          const h = seededHash(c, r, 2020);
          drawRecessedSashWindow(t, wx, wy, ww, wh, {
            lit: h > 0.56,
            warmth: h > 0.8 ? 'cool' : 'warm',
            lintelColor: '#334155',
            sillColor: '#1e293b',
            frameColor: '#090d16',
            panesX: 2,
            panesY: 1,
          });
        }
      }
    }
    // Structural exterior steel X-diagrid trusses
    t.ctx.strokeStyle = '#334155';
    t.ctx.lineWidth = 10;
    t.emCtx.strokeStyle = '#000000';
    t.emCtx.lineWidth = 10;
    t.ctx.beginPath();
    t.ctx.moveTo(0, rh);
    t.ctx.lineTo(512, 512);
    t.ctx.moveTo(512, rh);
    t.ctx.lineTo(0, 512);
    t.ctx.stroke();
    t.emCtx.beginPath();
    t.emCtx.moveTo(0, rh);
    t.emCtx.lineTo(512, 512);
    t.emCtx.moveTo(512, rh);
    t.emCtx.lineTo(0, 512);
    t.emCtx.stroke();
    facadeMaterials.landmark_obsidian_tower = buildMaterialFromTriple(t, 0.24, 0.65, 0.24, 0.65);
  }

  // 21. Copper-Trimmed Parisian Mansard Hotel (pale limestone + teal-slate shutters + iron Juliet rails)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#bcb6aa', '#b0aa9e', '#857f73', 64, 32, true, 1200);
    const cols = 3;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#9b9589';
      t.ctx.fillRect(0, r * rh, 512, 8);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 52;
        const wy = r * rh + 18;
        const ww = cw - 104;
        const wh = rh - 28;
        const h = seededHash(c, r, 2121);
        drawShutteredEuroWindow(t, wx, wy, ww, wh, {
          lit: h > 0.48,
          warmth: 'warm',
          shutterColor: '#35544d',
          shutterSlatColor: '#223833',
          lintelColor: '#cfcac0',
          frameColor: '#1f2937',
          hasPlanter: r % 2 === 1,
        });
      }
    }
    facadeMaterials.copper_mansard_hotel = buildMaterialFromTriple(t, 0.76, 0.08, 0.3, 0.56);
  }

  // 22. Ochre Stucco Mediterranean Apartments (warm ochre plaster + olive wooden shutters + flower boxes)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#b58445', '#a67639', '#8a602b', 128, 64, false, 2400);
    const cols = 3;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#8c5d26';
      t.ctx.fillRect(0, r * rh, 512, 6);
      paintWeatheringStreak(t.ctx, 0, r * rh + 6, 512, 12, 0.14);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 52;
        const wy = r * rh + 18;
        const ww = cw - 104;
        const wh = rh - 30;
        const h = seededHash(c, r, 2222);
        drawShutteredEuroWindow(t, wx, wy, ww, wh, {
          lit: h > 0.52,
          warmth: 'amber',
          shutterColor: '#485934',
          shutterSlatColor: '#2d3920',
          lintelColor: '#d4b483',
          frameColor: '#3b2416',
          hasPlanter: true,
        });
      }
    }
    facadeMaterials.ochre_stucco_apartments = buildMaterialFromTriple(t, 0.88, 0.04, 0.3, 0.55);
  }

  // 23. Gothic Stone Cathedral Loft (cool ashlar grey stone + tall pointed lancet windows + stone buttresses)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#6c7278', '#5e646a', '#3f444a', 48, 28, true, 2200);
    const cols = 3;
    const rows = 3;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let c = 0; c < cols; c++) {
      t.ctx.fillStyle = '#7e858c';
      t.ctx.fillRect(c * cw, 0, 22, 512);
      t.bCtx.fillStyle = '#e6e6e6';
      t.bCtx.fillRect(c * cw, 0, 22, 512);
    }
    for (let r = 0; r < rows; r++) {
      paintWeatheringStreak(t.ctx, 0, r * rh, 512, 20, 0.24);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 42;
        const wy = r * rh + 28;
        const ww = cw - 72;
        const wh = rh - 40;
        const h = seededHash(c, r, 2323);
        drawPalladianArchWindow(t, wx, wy, ww, wh, {
          lit: h > 0.58,
          warmth: h > 0.8 ? 'amber' : 'warm',
          archivoltColor: '#90979e',
          keystoneColor: '#81888f',
          frameColor: '#111827',
          pointed: true,
        });
      }
    }
    facadeMaterials.gothic_stone_loft = buildMaterialFromTriple(t, 0.88, 0.08, 0.36, 0.52);
  }

  // 24. Clinker Plum-Charcoal Brewery (dark clinker brick + circular oculus portholes + factory arches)
  {
    const t = makeCanvasTriple();
    paintBrickMasonry(t.ctx, t.bCtx, '#3a222b', '#472a35', '#28161d', '#1c1417', 8, 18);
    const cols = 4;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      paintWeatheringStreak(t.ctx, 0, r * rh, 512, 16, 0.22);
      for (let c = 0; c < cols; c++) {
        const h = seededHash(c, r, 2424);
        if ((r + c) % 2 === 0) {
          drawCircularPortholeWindow(t, c * cw + cw * 0.5, r * rh + rh * 0.5, 24, {
            lit: h > 0.56,
            warmth: 'amber',
            ringColor: '#6d545e',
            frameColor: '#140c10',
          });
        } else {
          drawPalladianArchWindow(t, c * cw + 26, r * rh + 22, cw - 52, rh - 34, {
            lit: h > 0.62,
            warmth: 'dim',
            archivoltColor: '#543843',
            keystoneColor: '#6d545e',
            frameColor: '#110b0e',
          });
        }
      }
    }
    facadeMaterials.clinker_purple_brewery = buildMaterialFromTriple(t, 0.92, 0.06, 0.38, 0.44);
  }

  // 25. Buff Roman Brick Block (warm sandstone/tan brick + wide Chicago tripartite picture windows)
  {
    const t = makeCanvasTriple();
    paintBrickMasonry(t.ctx, t.bCtx, '#9c8663', '#ab946f', '#826e4e', '#594b36', 7, 24);
    const cols = 3;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#7c694a';
      t.ctx.fillRect(0, r * rh, 512, 9);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 18;
        const wy = r * rh + 20;
        const ww = cw - 36;
        const wh = rh - 30;
        const h = seededHash(c, r, 2525);
        drawChicagoTripartiteWindow(t, wx, wy, ww, wh, {
          lit: h > 0.52,
          warmth: h > 0.78 ? 'warm' : 'cool',
          lintelColor: '#baa682',
          sillColor: '#8d795a',
          frameColor: '#262018',
        });
      }
    }
    facadeMaterials.buff_roman_brick_block = buildMaterialFromTriple(t, 0.86, 0.05, 0.34, 0.56);
  }

  // 26. Steel-Blue Curtain Diagrid Highrise (metallic blue curtain glass + steel structural diamond bracing)
  {
    const t = makeCanvasTriple();
    t.ctx.fillStyle = '#17304a';
    t.ctx.fillRect(0, 0, 512, 512);
    const cols = 6;
    const rows = 6;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#334e68';
      t.ctx.fillRect(0, r * rh, 512, 10);
      for (let c = 0; c < cols; c++) {
        const h = seededHash(c, r, 2626);
        fillWindowGlass(t, c * cw + 4, r * rh + 12, cw - 8, rh - 14, h > 0.5, h > 0.75 ? 'warm' : 'cool', false);
      }
    }
    // Bold silver-slate diamond diagrid over curtain glass
    t.ctx.strokeStyle = '#64748b';
    t.ctx.lineWidth = 9;
    t.emCtx.strokeStyle = '#000000';
    t.emCtx.lineWidth = 9;
    for (let i = -1; i <= 2; i++) {
      t.ctx.beginPath();
      t.ctx.moveTo(i * 256, 0);
      t.ctx.lineTo(i * 256 + 256, 512);
      t.ctx.moveTo(i * 256 + 256, 0);
      t.ctx.lineTo(i * 256, 512);
      t.ctx.stroke();
      t.emCtx.beginPath();
      t.emCtx.moveTo(i * 256, 0);
      t.emCtx.lineTo(i * 256 + 256, 512);
      t.emCtx.moveTo(i * 256 + 256, 0);
      t.emCtx.lineTo(i * 256, 512);
      t.emCtx.stroke();
    }
    facadeMaterials.blue_curtain_diagrid = buildMaterialFromTriple(t, 0.26, 0.62, 0.24, 0.62);
  }

  // 27. Sage Stucco Courtyard Mid-Rise (muted sage green plaster + white-trimmed protruding bays)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#6c7c6a', '#5f6f5e', '#465445', 128, 64, false, 1600);
    const cols = 3;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#4c594b';
      t.ctx.fillRect(0, r * rh, 512, 8);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 28;
        const wy = r * rh + 22;
        const ww = cw - 56;
        const wh = rh - 34;
        const h = seededHash(c, r, 2727);
        drawProtrudingBayWindow(t, wx, wy, ww, wh, {
          lit: h > 0.5,
          warmth: 'warm',
          bayBodyColor: '#c2c7bc',
          bayShadeColor: '#7d8578',
          frameColor: '#1f2937',
        });
      }
    }
    facadeMaterials.sage_stucco_courtyard = buildMaterialFromTriple(t, 0.84, 0.05, 0.32, 0.56);
  }

  // 28. Burgundy Shuttered Townhouse (deep wine-brick + cream lintels + charcoal-navy shutters)
  {
    const t = makeCanvasTriple();
    paintBrickMasonry(t.ctx, t.bCtx, '#5e232e', '#6d2936', '#461821', '#2b181b', 8, 18);
    const cols = 3;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#40161f';
      t.ctx.fillRect(0, r * rh, 512, 8);
      paintWeatheringStreak(t.ctx, 0, r * rh + 8, 512, 14, 0.18);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 52;
        const wy = r * rh + 18;
        const ww = cw - 104;
        const wh = rh - 28;
        const h = seededHash(c, r, 2828);
        drawShutteredEuroWindow(t, wx, wy, ww, wh, {
          lit: h > 0.5,
          warmth: 'warm',
          shutterColor: '#1e293b',
          shutterSlatColor: '#0f172a',
          lintelColor: '#cfc5b4',
          frameColor: '#1c1917',
          hasPlanter: r === 1 || r === 3,
        });
      }
    }
    facadeMaterials.burgundy_shuttered_townhouse = buildMaterialFromTriple(t, 0.88, 0.04, 0.36, 0.55);
  }

  // 29. Asymmetric Stairwell Concrete Tower (breaks grid symmetry! Full-height glass stair shaft + offset bands)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#555b63', '#494f57', '#32373d', 96, 64, false, 2400);
    // Left vertical glazed stairwell shaft
    t.ctx.fillStyle = '#242930';
    t.ctx.fillRect(28, 0, 96, 512);
    const rows = 6;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      const hStair = seededHash(0, r, 2929);
      fillWindowGlass(t, 36, r * rh + 6, 80, rh - 10, hStair > 0.38, 'cool', false);
      // Diagonal stair stringer shadow visible inside stairwell glass
      t.ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      t.ctx.fillRect(36, r * rh + rh * 0.45, 80, 7);

      // Right side: staggered horizontal apartment windows with solid blank concrete pier between
      const shift = (r % 2) * 34;
      const wx = 178 + shift;
      const ww = 165;
      const h1 = seededHash(1, r, 2929);
      drawRecessedSashWindow(t, wx, r * rh + 18, ww, rh - 34, {
        lit: h1 > 0.54,
        warmth: h1 > 0.78 ? 'warm' : 'amber',
        lintelColor: '#6d7580',
        sillColor: '#434952',
        frameColor: '#0f172a',
        panesX: 3,
        panesY: 1,
      });

      const h2 = seededHash(2, r, 2929);
      drawRecessedSashWindow(t, 410 - (r % 2) * 26, r * rh + 20, 62, rh - 38, {
        lit: h2 > 0.58,
        warmth: 'warm',
        lintelColor: '#6d7580',
        sillColor: '#434952',
        frameColor: '#0f172a',
        panesX: 1,
        panesY: 2,
      });
    }
    facadeMaterials.asymmetric_stairwell_tower = buildMaterialFromTriple(t, 0.84, 0.1, 0.32, 0.58);
  }

  // 30. Charcoal Corrugated Hangar (dark gunmetal vertical ribs + high industrial clerestory grilles + yellow stripe)
  {
    const t = makeCanvasTriple();
    t.ctx.fillStyle = '#272c33';
    t.ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 8) {
      t.ctx.fillStyle = x % 16 === 0 ? '#1d2127' : '#323842';
      t.ctx.fillRect(x, 0, 4, 512);
      t.bCtx.fillStyle = x % 16 === 0 ? '#606060' : '#c6c6c6';
      t.bCtx.fillRect(x, 0, 4, 512);
    }
    // Industrial amber safety band
    t.ctx.fillStyle = '#b45309';
    t.ctx.fillRect(0, 240, 512, 16);
    const rows = 3;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < 2; c++) {
        const wx = c * 256 + 32;
        const wy = r * rh + 32;
        const h = seededHash(c, r, 3030);
        drawRecessedSashWindow(t, wx, wy, 192, 42, {
          lit: h > 0.58,
          warmth: 'amber',
          lintelColor: '#181c22',
          sillColor: '#3f4752',
          frameColor: '#0b0f17',
          panesX: 6,
          panesY: 1,
        });
      }
    }
    facadeMaterials.charcoal_corrugated_hangar = buildMaterialFromTriple(t, 0.56, 0.58, 0.32, 0.48);
  }

  // 31. Cream Travertine Gallery (bright warm travertine + deep-set recessed bronze loggia colonnades)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#cfc7b6', '#c4bca9', '#948d7c', 64, 42, true, 1000);
    const cols = 3;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#b0a794';
      t.ctx.fillRect(0, r * rh, 512, 12);
      for (let c = 0; c < cols; c++) {
        const bx = c * cw + 18;
        const by = r * rh + 16;
        const bw = cw - 36;
        const bh = rh - 22;
        // Deep recessed loggia shadow
        t.ctx.fillStyle = '#332e26';
        t.ctx.fillRect(bx, by, bw, bh);
        t.bCtx.fillStyle = '#202020';
        t.bCtx.fillRect(bx, by, bw, bh);
        const h = seededHash(c, r, 3131);
        drawRecessedSashWindow(t, bx + 10, by + 6, bw - 20, bh - 18, {
          lit: h > 0.45,
          warmth: 'warm',
          lintelColor: '#5c5345',
          sillColor: '#8c8372',
          frameColor: '#292218',
          panesX: 2,
          panesY: 2,
        });
        // Bronze balustrade across lower third
        t.ctx.fillStyle = '#785a32';
        t.ctx.fillRect(bx - 2, by + bh - 16, bw + 4, 14);
        t.emCtx.fillStyle = '#000000';
        t.emCtx.fillRect(bx - 2, by + bh - 16, bw + 4, 14);
      }
    }
    facadeMaterials.cream_travertine_gallery = buildMaterialFromTriple(t, 0.68, 0.14, 0.28, 0.56);
  }

  // 32. Emerald Glazed Art-Deco Tower (deep teal-emerald ceramic piers + gold chevrons + fluted lancets)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#1e4d45', '#173f38', '#0d2622', 48, 32, false, 900);
    const cols = 5;
    const rows = 5;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let c = 0; c < cols; c++) {
      t.ctx.fillStyle = '#276359';
      t.ctx.fillRect(c * cw, 0, 22, 512);
      t.bCtx.fillStyle = '#eaeaea';
      t.bCtx.fillRect(c * cw, 0, 22, 512);
    }
    for (let r = 0; r < rows; r++) {
      t.ctx.fillStyle = '#b48a3e';
      t.ctx.fillRect(0, r * rh, 512, 12);
      for (let c = 0; c < cols; c++) {
        const wx = c * cw + 26;
        const wy = r * rh + 16;
        const ww = cw - 32;
        const wh = rh - 22;
        const h = seededHash(c, r, 3232);
        drawPalladianArchWindow(t, wx, wy, ww, wh, {
          lit: h > 0.5,
          warmth: h > 0.72 ? 'warm' : 'amber',
          archivoltColor: '#c49b4d',
          keystoneColor: '#8c6927',
          frameColor: '#111827',
          pointed: true,
        });
      }
    }
    facadeMaterials.emerald_glaze_deco = buildMaterialFromTriple(t, 0.42, 0.34, 0.3, 0.64);
  }

  // 33. Weathered Corten Rust-Steel Loft (rusted iron plates + rivets + circular steel portholes)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#703820', '#5e2d18', '#3b1b0d', 128, 64, false, 3200);
    const cols = 4;
    const rows = 4;
    const cw = 512 / cols;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      paintWeatheringStreak(t.ctx, 0, r * rh, 512, 22, 0.25);
      for (let c = 0; c < cols; c++) {
        const h = seededHash(c, r, 3333);
        if (r === 1 || r === 3) {
          drawCircularPortholeWindow(t, c * cw + cw * 0.5, r * rh + rh * 0.5, 23, {
            lit: h > 0.56,
            warmth: 'warm',
            ringColor: '#472516',
            frameColor: '#0f172a',
          });
        } else {
          drawRecessedSashWindow(t, c * cw + 24, r * rh + 22, cw - 48, rh - 36, {
            lit: h > 0.6,
            warmth: 'amber',
            lintelColor: '#3b1b0d',
            sillColor: '#4a2413',
            frameColor: '#140c08',
            panesX: 3,
            panesY: 3,
          });
        }
      }
    }
    facadeMaterials.rust_steel_loft = buildMaterialFromTriple(t, 0.86, 0.26, 0.36, 0.48);
  }

  // 34. Slate Modern Condo (charcoal precast concrete + warm cedar wood spandrels + corner-wrap staggered glass)
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#3c434d', '#323841', '#1e2228', 96, 64, false, 1400);
    const rows = 5;
    const rh = 512 / rows;
    for (let r = 0; r < rows; r++) {
      // Warm cedar wood accent soffit strip
      t.ctx.fillStyle = '#85522d';
      t.ctx.fillRect(0, r * rh, 512, 12);
      const offset = (r % 2) * 32;
      for (let c = 0; c < 3; c++) {
        const wx = ((c * 170 + offset) % 440) + 18;
        const ww = c === 1 ? 132 : 84;
        const wy = r * rh + 18;
        const wh = rh - 26;
        const h = seededHash(c, r, 3434);
        drawRecessedSashWindow(t, wx, wy, ww, wh, {
          lit: h > 0.48,
          warmth: h > 0.72 ? 'warm' : 'cool',
          lintelColor: '#252a31',
          sillColor: '#525b66',
          frameColor: '#0f172a',
          panesX: c === 1 ? 3 : 2,
          panesY: 1,
        });
      }
    }
    facadeMaterials.slate_modern_condo = buildMaterialFromTriple(t, 0.62, 0.16, 0.26, 0.6);
  }

  // Blank / Party Walls for selected building faces (eliminates 4-identical-window-sides repetition!)
  const blankWallMaterials = {} as Record<BlankWallStyle, THREE.MeshStandardMaterial>;
  {
    const t = makeCanvasTriple();
    paintBrickMasonry(t.ctx, t.bCtx, '#4b2017', '#56251b', '#35140e', '#2a1d19', 8, 18);
    // Faint faded mural / ghost sign on brick party wall
    t.ctx.fillStyle = 'rgba(205, 190, 164, 0.12)';
    t.ctx.fillRect(80, 90, 352, 140);
    t.ctx.strokeStyle = 'rgba(205, 190, 164, 0.16)';
    t.ctx.lineWidth = 6;
    t.ctx.strokeRect(92, 102, 328, 116);
    paintWeatheringStreak(t.ctx, 0, 0, 512, 120, 0.34);
    blankWallMaterials.brick_blank = buildMaterialFromTriple(t, 0.94, 0.04, 0.38, 0);
  }
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#565a60', '#4c5056', '#33373c', 64, 48, false, 3000);
    paintWeatheringStreak(t.ctx, 0, 0, 512, 95, 0.28);
    blankWallMaterials.concrete_blank = buildMaterialFromTriple(t, 0.92, 0.06, 0.32, 0);
  }
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#7d7971', '#706c64', '#504c45', 64, 32, true, 1800);
    paintWeatheringStreak(t.ctx, 0, 0, 512, 60, 0.18);
    blankWallMaterials.limestone_blank = buildMaterialFromTriple(t, 0.86, 0.06, 0.28, 0);
  }
  {
    const t = makeCanvasTriple();
    t.ctx.fillStyle = '#475569';
    t.ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 8) {
      t.ctx.fillStyle = x % 16 === 0 ? '#394557' : '#566478';
      t.ctx.fillRect(x, 0, 4, 512);
      t.bCtx.fillStyle = x % 16 === 0 ? '#686868' : '#c4c4c4';
      t.bCtx.fillRect(x, 0, 4, 512);
    }
    paintWeatheringStreak(t.ctx, 0, 0, 512, 80, 0.22);
    blankWallMaterials.corrugated_blank = buildMaterialFromTriple(t, 0.62, 0.52, 0.3, 0);
  }
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#8d8372', '#807666', '#61584a', 128, 64, false, 2200);
    paintWeatheringStreak(t.ctx, 0, 0, 512, 75, 0.2);
    blankWallMaterials.stucco_blank = buildMaterialFromTriple(t, 0.9, 0.04, 0.28, 0);
  }
  {
    const t = makeCanvasTriple();
    paintStoneOrConcreteBlocks(t.ctx, t.bCtx, '#5e504d', '#524542', '#382f2d', 48, 32, true, 2400);
    paintWeatheringStreak(t.ctx, 0, 0, 512, 75, 0.2);
    blankWallMaterials.granite_blank = buildMaterialFromTriple(t, 0.52, 0.2, 0.26, 0);
  }

  // Diverse Realistic Street-Level Storefronts & Loading Docks
  const storeConfigs = [
    {
      bg: '#2b241d',
      pier: '#52473b',
      frame: '#14532d',
      pane1: '#fde68a',
      pane2: '#fef3c7',
      signBg: '#166534',
      signText: '#f8fafc',
      label: 'DELI & GROCERY',
      awningColor: 0x166534,
      hasCanopy: true,
      loadingBay: false,
    },
    {
      bg: '#26292e',
      pier: '#6b7280',
      frame: '#7f1d1d',
      pane1: '#fef08a',
      pane2: '#e2e8f0',
      signBg: '#991b1b',
      signText: '#fef08a',
      label: 'HARDWARE & TOOLS',
      awningColor: 0x991b1b,
      hasCanopy: true,
      loadingBay: false,
    },
    {
      bg: '#3f3b36',
      pier: '#78716c',
      frame: '#44403c',
      pane1: '#bae6fd',
      pane2: '#fef3c7',
      signBg: '#1f2937',
      signText: '#e5e7eb',
      label: 'METRO BANK & TRUST',
      awningColor: 0x334155,
      hasCanopy: false,
      loadingBay: false,
    },
    {
      bg: '#383029',
      pier: '#5c2d1f',
      frame: '#1c1917',
      pane1: '#fed7aa',
      pane2: '#fde68a',
      signBg: '#7c2d12',
      signText: '#fef3c7',
      label: 'CORNER DINER',
      awningColor: 0x9a3412,
      hasCanopy: true,
      loadingBay: false,
    },
    {
      bg: '#272b30',
      pier: '#4b5563',
      frame: '#1e293b',
      pane1: '#374151',
      pane2: '#374151',
      signBg: '#ca8a04',
      signText: '#111827',
      label: 'LOADING BAY DOCK',
      awningColor: 0x475569,
      hasCanopy: false,
      loadingBay: true,
    },
    {
      bg: '#1c1917',
      pier: '#292524',
      frame: '#b91c1c',
      pane1: '#fde68a',
      pane2: '#fb923c',
      signBg: '#991b1b',
      signText: '#fef08a',
      label: 'RAMEN ラーメン',
      awningColor: 0xb91c1c,
      hasCanopy: true,
      loadingBay: false,
    },
  ];

  const storefrontStyles = storeConfigs.map((cfg) => {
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

    const rc = document.createElement('canvas');
    rc.width = 512;
    rc.height = 128;
    const rCtx = rc.getContext('2d')!;
    rCtx.fillStyle = '#dcdcdc';
    rCtx.fillRect(0, 0, 512, 128);

    ctx.fillStyle = cfg.bg;
    ctx.fillRect(0, 0, 512, 128);

    // Masonry piers separating shop bays
    for (let i = 0; i < 4; i++) {
      const bayX = 18 + i * 124;
      const bayW = 94;
      ctx.fillStyle = cfg.pier;
      ctx.fillRect(bayX - 18, 0, 18, 128);

      if (cfg.loadingBay) {
        // Corrugated steel roll-up shutter doors
        ctx.fillStyle = '#334155';
        ctx.fillRect(bayX, 34, bayW, 92);
        rCtx.fillStyle = '#969696';
        rCtx.fillRect(bayX, 34, bayW, 92);
        ctx.fillStyle = '#1e293b';
        for (let y = 38; y < 126; y += 7) {
          ctx.fillRect(bayX + 2, y, bayW - 4, 2);
        }
      } else {
        const y = 34;
        const h = 84;
        ctx.fillStyle = cfg.frame;
        ctx.fillRect(bayX - 3, y - 3, bayW + 6, h + 6);
        const col = i === 2 ? '#1e293b' : i % 2 === 0 ? cfg.pane1 : cfg.pane2;
        ctx.fillStyle = col;
        ctx.fillRect(bayX, y, bayW, h);
        rCtx.fillStyle = '#181818';
        rCtx.fillRect(bayX, y, bayW, h);
        if (i !== 2) {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
          ctx.fillRect(bayX, y + h * 0.62, bayW, h * 0.38);
          emCtx.fillStyle = col;
          emCtx.fillRect(bayX + 2, y + 2, bayW - 4, h * 0.58);
        }
      }
    }
    ctx.fillStyle = cfg.pier;
    ctx.fillRect(496, 0, 16, 128);

    ctx.fillStyle = cfg.signBg;
    ctx.fillRect(14, 4, 484, 24);
    rCtx.fillStyle = '#2e2e2e';
    rCtx.fillRect(14, 4, 484, 24);
    ctx.fillStyle = cfg.signText;
    ctx.font = 'bold 17px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.label, 256, 16);

    if (!cfg.loadingBay) {
      emCtx.fillStyle = cfg.signBg;
      emCtx.fillRect(14, 4, 484, 24);
      emCtx.fillStyle = cfg.signText;
      emCtx.font = 'bold 17px sans-serif';
      emCtx.textAlign = 'center';
      emCtx.textBaseline = 'middle';
      emCtx.fillText(cfg.label, 256, 16);
    }

    const mat = new THREE.MeshStandardMaterial({
      map: configColorTex(c),
      roughnessMap: configDataTex(rc),
      emissive: 0xffffff,
      emissiveMap: configColorTex(ec),
      emissiveIntensity: cfg.loadingBay ? 0.1 : 0.72,
      roughness: 0.85,
      metalness: 0.22,
    });
    disposableMaterials.push(mat);

    return { mat, awningColor: cfg.awningColor, hasCanopy: cfg.hasCanopy };
  });

  // Diverse Roof Materials (Tar gravel with damp puddles, Slate shingle, Copper patina, Terracotta clay, Corrugated roof, Concrete deck)
  const makeRoofMat = (
    baseHex: string,
    lineHex: string,
    roughness: number,
    metalness: number,
    gridStep = 128,
    hasPuddles = false
  ) => {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    const rc = document.createElement('canvas');
    rc.width = 256;
    rc.height = 256;
    const rCtx = rc.getContext('2d')!;
    rCtx.fillStyle = '#e0e0e0';
    rCtx.fillRect(0, 0, 256, 256);

    for (let i = 0; i < 2000; i++) {
      const x = seededHash(i, 1, 31) * 256;
      const y = seededHash(i, 2, 37) * 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.strokeStyle = lineHex;
    ctx.lineWidth = 2;
    for (let y = 0; y < 256; y += gridStep) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    for (let x = 0; x < 256; x += gridStep) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    if (hasPuddles) {
      for (let p = 0; p < 7; p++) {
        const px = seededHash(p, 9, 41) * 256;
        const py = seededHash(p, 11, 53) * 256;
        const rad = 18 + seededHash(p, 13, 61) * 28;
        const grad = rCtx.createRadialGradient(px, py, 2, px, py, rad);
        grad.addColorStop(0, 'rgba(22, 22, 22, 0.92)');
        grad.addColorStop(0.65, 'rgba(48, 48, 48, 0.65)');
        grad.addColorStop(1, 'rgba(220, 220, 220, 0)');
        rCtx.fillStyle = grad;
        rCtx.beginPath();
        rCtx.arc(px, py, rad, 0, Math.PI * 2);
        rCtx.fill();
      }
    }
    const tex = configColorTex(c);
    tex.repeat.set(3, 3);
    const rTex = hasPuddles ? configDataTex(rc) : undefined;
    if (rTex) rTex.repeat.set(3, 3);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughnessMap: rTex,
      roughness,
      metalness,
    });
    disposableMaterials.push(mat);
    return mat;
  };

  const roofMaterials = {
    tarGravel: makeRoofMat('#262930', '#111318', 0.94, 0.12, 64, true),
    slateTile: makeRoofMat('#2c353f', '#1a2026', 0.78, 0.14, 16),
    copperPatina: makeRoofMat('#3f6e62', '#26473f', 0.48, 0.45, 32),
    terracottaClay: makeRoofMat('#8b482e', '#592c1b', 0.84, 0.05, 16),
    corrugatedRoof: makeRoofMat('#4b5563', '#27303b', 0.56, 0.55, 12),
    concreteDeck: makeRoofMat('#6b7075', '#4b4f54', 0.88, 0.10, 64, true),
  };

  return {
    archetypes: ARCHETYPE_SPECS,
    facadeMaterials,
    blankWallMaterials,
    storefrontStyles,
    roofMaterials,
    dispose: () => {
      disposableTextures.forEach((t) => t.dispose());
      disposableMaterials.forEach((m) => m.dispose());
    },
  };
}
