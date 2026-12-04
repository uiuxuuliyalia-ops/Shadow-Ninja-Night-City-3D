import * as THREE from 'three';

export interface AncientEastMaterialSet {
  groundCobble: THREE.MeshStandardMaterial;
  axialStone: THREE.MeshStandardMaterial;
  ishigaki: THREE.MeshStandardMaterial;
  cedar: THREE.MeshStandardMaterial;
  plaster: THREE.MeshStandardMaterial;
  roofTile: THREE.MeshStandardMaterial;
  shoji: THREE.MeshStandardMaterial;
  goldBronze: THREE.MeshStandardMaterial;
  copperAlembic: THREE.MeshStandardMaterial;
  forgedIron: THREE.MeshStandardMaterial;
  lacquerBlack: THREE.MeshStandardMaterial;
  crimsonLacquer: THREE.MeshStandardMaterial;
  norenIndigo: THREE.MeshStandardMaterial;
  clanBanner: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  bamboo: THREE.MeshStandardMaterial;
  bambooLeaf: THREE.MeshStandardMaterial;
  reed: THREE.MeshStandardMaterial;
  hay: THREE.MeshStandardMaterial;
  burlap: THREE.MeshStandardMaterial;
  sailCloth: THREE.MeshStandardMaterial;
  netRope: THREE.MeshStandardMaterial;
  zenGravel: THREE.MeshStandardMaterial;
  moss: THREE.MeshStandardMaterial;
  shimenawaRope: THREE.MeshStandardMaterial;
  shidePaper: THREE.MeshStandardMaterial;
  ceramicClay: THREE.MeshStandardMaterial;
  puddle: THREE.MeshStandardMaterial;
  chiCrystal: THREE.MeshStandardMaterial;
  chiWaterGlow: THREE.MeshBasicMaterial;
  redLantern: THREE.MeshStandardMaterial;
  amberFlame: THREE.MeshStandardMaterial;
  emberCore: THREE.MeshBasicMaterial;
  sakuraTrunk: THREE.MeshStandardMaterial;
  sakuraBlossom: THREE.MeshStandardMaterial;
  willowFoliage: THREE.MeshStandardMaterial;
  lotusLeaf: THREE.MeshStandardMaterial;
  lotusPetal: THREE.MeshStandardMaterial;
  koiOrange: THREE.MeshStandardMaterial;
  koiGold: THREE.MeshStandardMaterial;
  koiWhite: THREE.MeshStandardMaterial;
  ravenFeather: THREE.MeshStandardMaterial;
  horseHide: THREE.MeshStandardMaterial;
  horseBarding: THREE.MeshStandardMaterial;
  parchment: THREE.MeshStandardMaterial;
  mapParchment: THREE.MeshStandardMaterial;
  potionRuby: THREE.MeshStandardMaterial;
  potionEmerald: THREE.MeshStandardMaterial;
  mistSheet: THREE.MeshBasicMaterial;
  warmLightCone: THREE.MeshBasicMaterial;
  chiLightCone: THREE.MeshBasicMaterial;
  waterRipple: THREE.MeshBasicMaterial;
  tatamiMat: THREE.MeshStandardMaterial;
  sakeBarrel: THREE.MeshStandardMaterial;
  archeryTarget: THREE.MeshStandardMaterial;
  kakemonoScroll: THREE.MeshStandardMaterial;
  moonDisc: THREE.MeshBasicMaterial;
  moonHalo: THREE.MeshBasicMaterial;
  waterfallFlow: THREE.MeshStandardMaterial;
  lightPoolAmber: THREE.MeshBasicMaterial;
  lightPoolChi: THREE.MeshBasicMaterial;
  npcRobeIndigo: THREE.MeshStandardMaterial;
  npcRobeBurgundy: THREE.MeshStandardMaterial;
  npcRobeMonk: THREE.MeshStandardMaterial;
  npcRobeStraw: THREE.MeshStandardMaterial;
  npcSkin: THREE.MeshStandardMaterial;
  parasolPaper: THREE.MeshStandardMaterial;
  paperLanternWarm: THREE.MeshStandardMaterial;
  mossyStone: THREE.MeshStandardMaterial;
  pineNeedle: THREE.MeshStandardMaterial;
  fernLeaf: THREE.MeshStandardMaterial;
  incenseSmoke: THREE.MeshBasicMaterial;
  causticShimmer: THREE.MeshBasicMaterial;
  vertexArchitecture: THREE.MeshStandardMaterial;
  kambanSignAtlas: THREE.MeshStandardMaterial;
  fusumaMuralAtlas: THREE.MeshStandardMaterial;
  wetPuddleRipple: THREE.MeshBasicMaterial;
  wetAvenueSlate: THREE.MeshStandardMaterial;
  graniteSidewalk: THREE.MeshStandardMaterial;
  litShopBanner: THREE.MeshStandardMaterial;
  roadReflectionStreakAmber: THREE.MeshBasicMaterial;
  roadReflectionStreakRed: THREE.MeshBasicMaterial;
  updateShaders: (timeSec: number) => void;
  dispose: () => void;
}

export function createAncientEastMaterials(maxAnisotropy: number): AncientEastMaterialSet {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const sharedTimeUniform = { value: 0 };

  const regTex = <T extends THREE.Texture>(
    tex: T,
    isColor: boolean,
    repX = 1,
    repY = 1
  ): T => {
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.anisotropy = maxAnisotropy;
    tex.needsUpdate = true;
    textures.push(tex);
    return tex;
  };

  const regMat = <T extends THREE.Material>(mat: T): T => {
    materials.push(mat);
    return mat;
  };

  const applyWindSway = (mat: THREE.MeshStandardMaterial, swayAmp: number, swayFreq: number, cacheKey: string) => {
    mat.customProgramCacheKey = () => cacheKey;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = sharedTimeUniform;
      shader.vertexShader =
        `uniform float uTime;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float phaseSeed = position.x * 0.7 + position.z * 0.9;
          #ifdef USE_INSTANCING
            phaseSeed += instanceMatrix[3][0] * 0.55 + instanceMatrix[3][2] * 0.65;
          #endif
          float swayMask = clamp((transformed.y + 0.35) * 0.5, 0.0, 1.4);
          transformed.x += sin(uTime * ${swayFreq.toFixed(2)} + phaseSeed) * ${swayAmp.toFixed(4)} * swayMask;
          transformed.z += cos(uTime * ${(swayFreq * 0.83).toFixed(2)} + phaseSeed * 1.1) * ${(swayAmp * 0.75).toFixed(4)} * swayMask;`
        );
    };
  };

  // Fast deterministic ImageData pixel-buffer micro-grain (inspired by Neon Drive procedural textures)
  const applyPixelGrain = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    amp: number,
    seedInit: number,
    verticalStretch = false
  ) => {
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    let seed = seedInit >>> 0;
    const nextRand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return ((seed >>> 16) & 0xff) / 255;
    };
    for (let y = 0; y < h; y++) {
      let rowShift = 0;
      if (verticalStretch) {
        rowShift = (nextRand() - 0.5) * amp * 0.45;
      }
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 4;
        const n = (nextRand() - 0.5) * amp + rowShift;
        d[idx] = Math.max(0, Math.min(255, d[idx] + n));
        d[idx + 1] = Math.max(0, Math.min(255, d[idx + 1] + n));
        d[idx + 2] = Math.max(0, Math.min(255, d[idx + 2] + n));
      }
    }
    ctx.putImageData(img, 0, 0);
  };

  const createPuddleRoughnessCanvas = (size: number, puddleCount: number, seedBase: number) => {
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#bcbcbc';
    ctx.fillRect(0, 0, size, size);
    applyPixelGrain(ctx, size, size, 28, seedBase);
    for (let p = 0; p < puddleCount; p++) {
      const px = (size * 0.1) + ((p * 113 + seedBase) % Math.floor(size * 0.8));
      const py = (size * 0.1) + ((p * 167 + seedBase * 3) % Math.floor(size * 0.8));
      const rx = 24 + (p % 4) * 18;
      const ry = 18 + ((p + 2) % 4) * 13;
      const g = ctx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
      g.addColorStop(0, 'rgba(10, 10, 10, 0.96)');
      g.addColorStop(0.58, 'rgba(32, 32, 32, 0.82)');
      g.addColorStop(1, 'rgba(188, 188, 188, 0)');
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, ry / rx);
      ctx.translate(-px, -py);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return c;
  };

  // ---------------------------------------------------------------------------
  // 1. WET COURTYARD COBBLESTONE (Albedo + Bump + Roughness Puddle Map)
  // ---------------------------------------------------------------------------
  const cobbleAlbedo = document.createElement('canvas');
  cobbleAlbedo.width = 512;
  cobbleAlbedo.height = 512;
  const caCtx = cobbleAlbedo.getContext('2d')!;

  const cobbleBump = document.createElement('canvas');
  cobbleBump.width = 512;
  cobbleBump.height = 512;
  const cbCtx = cobbleBump.getContext('2d')!;

  const cobbleRough = document.createElement('canvas');
  cobbleRough.width = 512;
  cobbleRough.height = 512;
  const crCtx = cobbleRough.getContext('2d')!;

  caCtx.fillStyle = '#0d1218';
  caCtx.fillRect(0, 0, 512, 512);
  cbCtx.fillStyle = '#1e1e1e';
  cbCtx.fillRect(0, 0, 512, 512);
  crCtx.fillStyle = '#cfcfcf';
  crCtx.fillRect(0, 0, 512, 512);

  for (let m = 0; m < 220; m++) {
    const mx = Math.random() * 512;
    const my = Math.random() * 512;
    caCtx.fillStyle = m % 2 === 0 ? 'rgba(22, 62, 36, 0.58)' : 'rgba(18, 46, 29, 0.48)';
    caCtx.fillRect(mx, my, 6 + Math.random() * 14, 4 + Math.random() * 10);
  }

  const rows = 16;
  const rowH = 512 / rows;
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    let x = ((r * 37) % 40) - 40;
    let cIdx = 0;
    while (x < 512) {
      const w = 36 + ((r * 19 + cIdx * 23) % 24);
      const h = rowH - 3.5;
      const tone = 30 + ((r * 13 + cIdx * 17) % 18);
      const blueShift = (r + cIdx) % 3 === 0 ? 12 : 8;
      const warmTint = (r * cIdx) % 5 === 0 ? 4 : 0;

      caCtx.fillStyle = `rgb(${tone + warmTint}, ${tone + 4}, ${tone + blueShift})`;
      caCtx.fillRect(x + 2, y + 2, w - 4, h - 1);

      caCtx.fillStyle = `rgba(148, 163, 184, 0.16)`;
      caCtx.fillRect(x + 2, y + 2, w - 4, 2);

      const bVal = 175 + ((r * 29 + cIdx * 11) % 55);
      cbCtx.fillStyle = `rgb(${bVal}, ${bVal}, ${bVal})`;
      cbCtx.fillRect(x + 3, y + 3, w - 6, h - 3);

      for (let g = 0; g < 7; g++) {
        const gx = x + 4 + Math.random() * Math.max(4, w - 10);
        const gy = y + 4 + Math.random() * Math.max(4, h - 8);
        caCtx.fillStyle = g % 2 === 0 ? 'rgba(0,0,0,0.2)' : 'rgba(255,255,255,0.07)';
        caCtx.fillRect(gx, gy, 3, 2);
        cbCtx.fillStyle = g % 2 === 0 ? '#848484' : '#e6e6e6';
        cbCtx.fillRect(gx, gy, 2, 2);
      }

      x += w;
      cIdx++;
    }
  }

  for (let p = 0; p < 14; p++) {
    const px = 40 + ((p * 89) % 432);
    const py = 40 + ((p * 137) % 432);
    const rx = 28 + (p % 4) * 14;
    const ry = 20 + ((p + 2) % 4) * 11;
    const grad = crCtx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    grad.addColorStop(0, 'rgba(12, 12, 12, 0.96)');
    grad.addColorStop(0.64, 'rgba(34, 34, 34, 0.82)');
    grad.addColorStop(1, 'rgba(207, 207, 207, 0)');
    crCtx.save();
    crCtx.translate(px, py);
    crCtx.scale(1, ry / rx);
    crCtx.translate(-px, -py);
    crCtx.fillStyle = grad;
    crCtx.beginPath();
    crCtx.arc(px, py, rx, 0, Math.PI * 2);
    crCtx.fill();
    crCtx.restore();

    const darkGrad = caCtx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    darkGrad.addColorStop(0, 'rgba(6, 12, 20, 0.44)');
    darkGrad.addColorStop(1, 'rgba(6, 12, 20, 0)');
    caCtx.fillStyle = darkGrad;
    caCtx.beginPath();
    caCtx.arc(px, py, rx, 0, Math.PI * 2);
    caCtx.fill();
  }

  applyPixelGrain(caCtx, 512, 512, 16, 1337);
  applyPixelGrain(cbCtx, 512, 512, 22, 4242);

  const groundCobble = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(cobbleAlbedo), true, 22, 22),
      bumpMap: regTex(new THREE.CanvasTexture(cobbleBump), false, 22, 22),
      bumpScale: 0.1,
      roughnessMap: regTex(new THREE.CanvasTexture(cobbleRough), false, 22, 22),
      roughness: 0.86,
      metalness: 0.18,
      envMapIntensity: 1.68,
    })
  );

  // ---------------------------------------------------------------------------
  // 2. DRESSED AXIAL TEMPLE WALKWAY STONE (Pixel-grain + wet puddle sheen)
  // ---------------------------------------------------------------------------
  const axialCvs = document.createElement('canvas');
  axialCvs.width = 512;
  axialCvs.height = 512;
  const axCtx = axialCvs.getContext('2d')!;
  const axialBump = document.createElement('canvas');
  axialBump.width = 512;
  axialBump.height = 512;
  const axbCtx = axialBump.getContext('2d')!;

  axCtx.fillStyle = '#181e28';
  axCtx.fillRect(0, 0, 512, 512);
  axbCtx.fillStyle = '#2b2b2b';
  axbCtx.fillRect(0, 0, 512, 512);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 4; c++) {
      const px = c * 128 + 3;
      const py = r * 64 + 3;
      const tone = 46 + ((r * 7 + c * 11) % 14);
      axCtx.fillStyle = `rgb(${tone}, ${tone + 4}, ${tone + 10})`;
      axCtx.fillRect(px, py, 122, 58);
      axCtx.strokeStyle = 'rgba(203, 213, 225, 0.18)';
      axCtx.strokeRect(px + 2, py + 2, 118, 54);
      const bTone = 190 + ((r * 17 + c * 5) % 45);
      axbCtx.fillStyle = `rgb(${bTone},${bTone},${bTone})`;
      axbCtx.fillRect(px + 2, py + 2, 118, 54);
    }
  }
  applyPixelGrain(axCtx, 512, 512, 18, 7001);
  applyPixelGrain(axbCtx, 512, 512, 24, 7002);
  const axialRough = createPuddleRoughnessCanvas(512, 10, 7003);

  const axialStone = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(axialCvs), true, 1, 1),
      bumpMap: regTex(new THREE.CanvasTexture(axialBump), false, 1, 1),
      bumpScale: 0.07,
      roughnessMap: regTex(new THREE.CanvasTexture(axialRough), false, 1, 1),
      roughness: 0.78,
      metalness: 0.14,
      envMapIntensity: 1.55,
    })
  );

  // ---------------------------------------------------------------------------
  // 3. ISHIGAKI POLYGONAL STONE MASONRY
  // ---------------------------------------------------------------------------
  const ishiCvs = document.createElement('canvas');
  ishiCvs.width = 512;
  ishiCvs.height = 512;
  const isCtx = ishiCvs.getContext('2d')!;
  const ishiBump = document.createElement('canvas');
  ishiBump.width = 512;
  ishiBump.height = 512;
  const isbCtx = ishiBump.getContext('2d')!;

  isCtx.fillStyle = '#131720';
  isCtx.fillRect(0, 0, 512, 512);
  isbCtx.fillStyle = '#1a1a1a';
  isbCtx.fillRect(0, 0, 512, 512);

  for (let r = 0; r < 10; r++) {
    let x = ((r * 29) % 48) - 48;
    const rh = 51.2;
    let c = 0;
    while (x < 512) {
      const rw = 54 + ((r * 31 + c * 17) % 36);
      const shade = 44 + ((r * 19 + c * 23) % 24);
      isCtx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 12})`;
      isCtx.beginPath();
      isCtx.moveTo(x + 3, r * rh + 3);
      isCtx.lineTo(x + rw - 4, r * rh + 2 + ((c % 3) * 2));
      isCtx.lineTo(x + rw - 2, (r + 1) * rh - 3);
      isCtx.lineTo(x + 4, (r + 1) * rh - 4);
      isCtx.closePath();
      isCtx.fill();

      const bh = 180 + ((r * 13 + c * 29) % 60);
      isbCtx.fillStyle = `rgb(${bh},${bh},${bh})`;
      isbCtx.fillRect(x + 4, r * rh + 4, rw - 8, rh - 8);
      x += rw;
      c++;
    }
  }
  const ishiMoss = isCtx.createLinearGradient(0, 320, 0, 512);
  ishiMoss.addColorStop(0, 'rgba(20, 60, 32, 0)');
  ishiMoss.addColorStop(1, 'rgba(20, 60, 32, 0.5)');
  isCtx.fillStyle = ishiMoss;
  isCtx.fillRect(0, 320, 512, 192);

  applyPixelGrain(isCtx, 512, 512, 16, 8101);
  applyPixelGrain(isbCtx, 512, 512, 22, 8102);

  const ishigaki = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(ishiCvs), true, 2, 1),
      bumpMap: regTex(new THREE.CanvasTexture(ishiBump), false, 2, 1),
      bumpScale: 0.1,
      roughness: 0.78,
      metalness: 0.1,
      envMapIntensity: 1.28,
    })
  );

  // ---------------------------------------------------------------------------
  // 4. AGED DARK CEDAR TIMBER (Wood Grain + Bump)
  // ---------------------------------------------------------------------------
  const woodCvs = document.createElement('canvas');
  woodCvs.width = 256;
  woodCvs.height = 256;
  const wCtx = woodCvs.getContext('2d')!;
  const woodBump = document.createElement('canvas');
  woodBump.width = 256;
  woodBump.height = 256;
  const wbCtx = woodBump.getContext('2d')!;

  wCtx.fillStyle = '#3b2416';
  wCtx.fillRect(0, 0, 256, 256);
  wbCtx.fillStyle = '#909090';
  wbCtx.fillRect(0, 0, 256, 256);

  for (let p = 0; p < 8; p++) {
    const px = p * 32;
    const tone = (p % 3) * 6;
    wCtx.fillStyle = `rgb(${54 + tone}, ${32 + tone}, ${20 + tone})`;
    wCtx.fillRect(px + 1, 0, 30, 256);
    wbCtx.fillStyle = '#242424';
    wbCtx.fillRect(px, 0, 2, 256);
  }
  for (let i = 0; i < 180; i++) {
    const gx = Math.random() * 256;
    const gy = Math.random() * 256;
    const gl = 28 + Math.random() * 90;
    wCtx.fillStyle = i % 2 === 0 ? 'rgba(20,10,5,0.34)' : 'rgba(110,72,44,0.22)';
    wCtx.fillRect(gx, gy, 1.5, gl);
    wbCtx.fillStyle = i % 2 === 0 ? '#585858' : '#bababa';
    wbCtx.fillRect(gx, gy, 1.5, gl);
  }
  applyPixelGrain(wCtx, 256, 256, 12, 3301, true);

  const cedar = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(woodCvs), true, 2, 2),
      bumpMap: regTex(new THREE.CanvasTexture(woodBump), false, 2, 2),
      bumpScale: 0.055,
      roughness: 0.68,
      metalness: 0.08,
      envMapIntensity: 1.15,
    })
  );

  // ---------------------------------------------------------------------------
  // 5. WEATHERED LIME PLASTER
  // ---------------------------------------------------------------------------
  const plasCvs = document.createElement('canvas');
  plasCvs.width = 256;
  plasCvs.height = 256;
  const pCtx = plasCvs.getContext('2d')!;
  const plasBump = document.createElement('canvas');
  plasBump.width = 256;
  plasBump.height = 256;
  const pbCtx = plasBump.getContext('2d')!;

  pCtx.fillStyle = '#d6cfc0';
  pCtx.fillRect(0, 0, 256, 256);
  pbCtx.fillStyle = '#9a9a9a';
  pbCtx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 700; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    pCtx.fillStyle = i % 2 === 0 ? 'rgba(120,110,95,0.12)' : 'rgba(255,250,240,0.12)';
    pCtx.fillRect(x, y, 4, 4);
    pbCtx.fillStyle = i % 2 === 0 ? '#7a7a7a' : '#bbbbbb';
    pbCtx.fillRect(x, y, 3, 3);
  }
  const plasShade = pCtx.createLinearGradient(0, 190, 0, 256);
  plasShade.addColorStop(0, 'rgba(42,38,32,0)');
  plasShade.addColorStop(1, 'rgba(42,38,32,0.34)');
  pCtx.fillStyle = plasShade;
  pCtx.fillRect(0, 190, 256, 66);
  applyPixelGrain(pCtx, 256, 256, 11, 5501);

  const plaster = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(plasCvs), true, 1, 1),
      bumpMap: regTex(new THREE.CanvasTexture(plasBump), false, 1, 1),
      bumpScale: 0.06,
      roughness: 0.84,
      metalness: 0.02,
    })
  );

  // ---------------------------------------------------------------------------
  // 6. GLAZED SLATE KAWARA ROOF TILES (Ribbed + Rain Gloss + DoubleSide Eaves)
  // ---------------------------------------------------------------------------
  const tileCvs = document.createElement('canvas');
  tileCvs.width = 256;
  tileCvs.height = 256;
  const tCtx = tileCvs.getContext('2d')!;
  const tileBump = document.createElement('canvas');
  tileBump.width = 256;
  tileBump.height = 256;
  const tbCtx = tileBump.getContext('2d')!;

  tCtx.fillStyle = '#182233';
  tCtx.fillRect(0, 0, 256, 256);
  tbCtx.fillStyle = '#555555';
  tbCtx.fillRect(0, 0, 256, 256);

  for (let col = 0; col < 12; col++) {
    const cx = col * (256 / 12);
    const w = 256 / 12;
    const g = tCtx.createLinearGradient(cx, 0, cx + w, 0);
    g.addColorStop(0, '#0f172a');
    g.addColorStop(0.45, '#334155');
    g.addColorStop(1, '#0f172a');
    tCtx.fillStyle = g;
    tCtx.fillRect(cx, 0, w, 256);

    const bg = tbCtx.createLinearGradient(cx, 0, cx + w, 0);
    bg.addColorStop(0, '#242424');
    bg.addColorStop(0.5, '#f2f2f2');
    bg.addColorStop(1, '#242424');
    tbCtx.fillStyle = bg;
    tbCtx.fillRect(cx, 0, w, 256);
  }
  for (let row = 0; row < 10; row++) {
    const ry = row * (256 / 10);
    tCtx.fillStyle = 'rgba(7, 10, 18, 0.7)';
    tCtx.fillRect(0, ry, 256, 3);
    tbCtx.fillStyle = '#181818';
    tbCtx.fillRect(0, ry, 256, 3);
  }
  applyPixelGrain(tCtx, 256, 256, 10, 6201);

  const roofTile = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(tileCvs), true, 4, 3),
      bumpMap: regTex(new THREE.CanvasTexture(tileBump), false, 4, 3),
      bumpScale: 0.115,
      roughness: 0.2,
      metalness: 0.4,
      envMapIntensity: 1.9,
      side: THREE.DoubleSide,
    })
  );

  // ---------------------------------------------------------------------------
  // 7. SHOJI PAPER SCREENS WITH KUMIKO LATTICE & INTERIOR DEPTH SILHOUETTE
  // ---------------------------------------------------------------------------
  const shojiCvs = document.createElement('canvas');
  shojiCvs.width = 256;
  shojiCvs.height = 256;
  const sCtx = shojiCvs.getContext('2d')!;
  const shojiEmissiveCvs = document.createElement('canvas');
  shojiEmissiveCvs.width = 256;
  shojiEmissiveCvs.height = 256;
  const seCtx = shojiEmissiveCvs.getContext('2d')!;

  const sGrad = sCtx.createRadialGradient(128, 128, 16, 128, 128, 150);
  sGrad.addColorStop(0, '#fef9c3');
  sGrad.addColorStop(0.55, '#fde68a');
  sGrad.addColorStop(1, '#d97706');
  sCtx.fillStyle = sGrad;
  sCtx.fillRect(0, 0, 256, 256);

  const seGrad = seCtx.createRadialGradient(128, 128, 18, 128, 128, 150);
  seGrad.addColorStop(0, '#ffd166');
  seGrad.addColorStop(0.6, '#fb8500');
  seGrad.addColorStop(1, '#78350f');
  seCtx.fillStyle = seGrad;
  seCtx.fillRect(0, 0, 256, 256);

  // Subtle interior bonsai / screen silhouette behind warm rice paper
  sCtx.fillStyle = 'rgba(72, 34, 12, 0.24)';
  sCtx.fillRect(18, 175, 220, 48);
  seCtx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  seCtx.fillRect(18, 175, 220, 48);

  const drawLattice = (ctx: CanvasRenderingContext2D, stroke: string, frameStroke: string) => {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 6;
    for (let x = 0; x <= 256; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 256);
      ctx.stroke();
    }
    for (let y = 0; y <= 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
    }
    ctx.strokeStyle = frameStroke;
    ctx.lineWidth = 14;
    ctx.strokeRect(0, 0, 256, 256);
  };
  drawLattice(sCtx, '#2b180e', '#23130b');
  drawLattice(seCtx, '#000000', '#000000');

  const shoji = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(shojiCvs), true, 1, 1),
      emissiveMap: regTex(new THREE.CanvasTexture(shojiEmissiveCvs), true, 1, 1),
      emissive: 0xffffff,
      emissiveIntensity: 1.12,
      roughness: 0.6,
      metalness: 0.02,
    })
  );

  // ---------------------------------------------------------------------------
  // 8. INDIGO NOREN, CRIMSON CLAN BANNER, HARBOR MAP & FISHING NET TEXTURES
  // ---------------------------------------------------------------------------
  const makeFabricBanner = (bgHex: string, emblemHex: string, isCrane: boolean) => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 192;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, 128, 192);
    ctx.fillStyle = 'rgba(255,255,255,0.045)';
    for (let y = 0; y < 192; y += 4) ctx.fillRect(0, y, 128, 1);

    ctx.strokeStyle = emblemHex;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(64, 82, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = emblemHex;
    if (isCrane) {
      ctx.beginPath();
      ctx.moveTo(64, 54);
      ctx.lineTo(86, 86);
      ctx.lineTo(64, 78);
      ctx.lineTo(42, 86);
      ctx.closePath();
      ctx.fill();
      ctx.fillRect(61, 78, 6, 26);
    } else {
      ctx.fillRect(46, 76, 36, 8);
      ctx.fillRect(60, 56, 8, 48);
    }
    return regMat(
      new THREE.MeshStandardMaterial({
        map: regTex(new THREE.CanvasTexture(c), true, 1, 1),
        roughness: 0.86,
        side: THREE.DoubleSide,
      })
    );
  };

  const norenIndigo = makeFabricBanner('#172c4a', '#e2e8f0', true);
  const clanBanner = makeFabricBanner('#7f1d1d', '#fbbf24', false);

  // Woven fishing net texture with transparent openings
  const netCvs = document.createElement('canvas');
  netCvs.width = 128;
  netCvs.height = 128;
  const nCtx = netCvs.getContext('2d')!;
  nCtx.clearRect(0, 0, 128, 128);
  nCtx.strokeStyle = '#9a7b56';
  nCtx.lineWidth = 3.2;
  for (let i = -128; i <= 256; i += 16) {
    nCtx.beginPath();
    nCtx.moveTo(i, 0);
    nCtx.lineTo(i + 128, 128);
    nCtx.stroke();
    nCtx.beginPath();
    nCtx.moveTo(i, 128);
    nCtx.lineTo(i + 128, 0);
    nCtx.stroke();
  }
  const netRope = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(netCvs), true, 3, 2),
      transparent: true,
      alphaTest: 0.25,
      roughness: 0.92,
      side: THREE.DoubleSide,
    })
  );

  // Tactical Harbor Quarter Map Parchment for War Table
  const mapCvs = document.createElement('canvas');
  mapCvs.width = 256;
  mapCvs.height = 256;
  const mCtx = mapCvs.getContext('2d')!;
  mCtx.fillStyle = '#e7d3ad';
  mCtx.fillRect(0, 0, 256, 256);
  // Canal band
  mCtx.fillStyle = '#5c8d99';
  mCtx.fillRect(0, 148, 256, 36);
  // Axial road + arched bridge
  mCtx.fillStyle = '#a68964';
  mCtx.fillRect(116, 12, 24, 232);
  mCtx.strokeStyle = '#3e2723';
  mCtx.lineWidth = 3;
  mCtx.strokeRect(10, 10, 236, 236);
  // Pagoda & Fortress ink squares
  mCtx.fillStyle = '#7f1d1d';
  mCtx.fillRect(104, 34, 48, 48);
  mCtx.fillRect(36, 76, 38, 28);
  mCtx.fillRect(184, 96, 42, 36);
  // Cyan secret tunnel dashed line
  mCtx.strokeStyle = '#0891b2';
  mCtx.setLineDash([6, 4]);
  mCtx.beginPath();
  mCtx.moveTo(46, 54);
  mCtx.lineTo(128, 166);
  mCtx.stroke();
  const mapParchment = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(mapCvs), true, 1, 1),
      roughness: 0.84,
    })
  );

  // ---------------------------------------------------------------------------
  // 9. MOONLIT RIVER WATER WITH CUSTOM GLSL WAVE & SHIMMER EXTENSION
  // ---------------------------------------------------------------------------
  const waterBumpCvs = document.createElement('canvas');
  waterBumpCvs.width = 512;
  waterBumpCvs.height = 512;
  const wabCtx = waterBumpCvs.getContext('2d')!;
  wabCtx.fillStyle = '#808080';
  wabCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 10) {
    wabCtx.strokeStyle = y % 20 === 0 ? '#bcbcbc' : '#464646';
    wabCtx.lineWidth = 3;
    wabCtx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const dy = Math.sin((x + y * 1.4) * 0.05) * 4;
      if (x === 0) wabCtx.moveTo(x, y + dy);
      else wabCtx.lineTo(x, y + dy);
    }
    wabCtx.stroke();
  }

  const water = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b384a,
      emissive: 0x05212e,
      emissiveIntensity: 0.45,
      bumpMap: regTex(new THREE.CanvasTexture(waterBumpCvs), false, 18, 2.5),
      bumpScale: 0.055,
      roughness: 0.08,
      metalness: 0.84,
      envMapIntensity: 2.0,
      transparent: true,
      opacity: 0.86,
    })
  );
  water.customProgramCacheKey = () => 'ancient_east_water_v2';
  water.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedTimeUniform;
    shader.vertexShader =
      `uniform float uTime;\nvarying vec2 vWaterWorld;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWaterWorld = position.xy;
        float w1 = sin(position.x * 0.38 + uTime * 1.35) * 0.032;
        float w2 = cos(position.y * 0.72 + uTime * 1.05) * 0.024;
        transformed.z += w1 + w2;`
      );
    shader.fragmentShader =
      `uniform float uTime;\nvarying vec2 vWaterWorld;\n` +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float shimmer = sin(vWaterWorld.x * 0.9 + uTime * 2.1) * cos(vWaterWorld.y * 1.7 - uTime * 1.6);
        float moonGlint = smoothstep(0.55, 0.98, shimmer);
        totalEmissiveRadiance += vec3(0.06, 0.16, 0.22) * moonGlint;`
      );
  };

  // ---------------------------------------------------------------------------
  // 10. SAKURA BARK, SEGMENTED BAMBOO, ZEN GRAVEL & ORGANIC FOLIAGE
  // ---------------------------------------------------------------------------
  const barkCvs = document.createElement('canvas');
  barkCvs.width = 256;
  barkCvs.height = 256;
  const bkCtx = barkCvs.getContext('2d')!;
  const barkBump = document.createElement('canvas');
  barkBump.width = 256;
  barkBump.height = 256;
  const bkbCtx = barkBump.getContext('2d')!;

  bkCtx.fillStyle = '#332016';
  bkCtx.fillRect(0, 0, 256, 256);
  bkbCtx.fillStyle = '#808080';
  bkbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 220; i++) {
    const bx = Math.random() * 256;
    const by = Math.random() * 256;
    const bw = 2 + Math.random() * 4;
    const bh = 18 + Math.random() * 52;
    bkCtx.fillStyle = i % 2 === 0 ? 'rgba(18,10,6,0.45)' : 'rgba(92,62,42,0.22)';
    bkCtx.fillRect(bx, by, bw, bh);
    bkbCtx.fillStyle = i % 2 === 0 ? '#323232' : '#d0d0d0';
    bkbCtx.fillRect(bx, by, bw, bh);
  }
  // Horizontal lenticels characteristic of cherry bark
  for (let l = 0; l < 42; l++) {
    const lx = Math.random() * 230;
    const ly = Math.random() * 250;
    bkCtx.fillStyle = 'rgba(128, 86, 62, 0.34)';
    bkCtx.fillRect(lx, ly, 14 + Math.random() * 22, 2);
  }

  const sakuraTrunk = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(barkCvs), true, 1, 2),
      bumpMap: regTex(new THREE.CanvasTexture(barkBump), false, 1, 2),
      bumpScale: 0.075,
      roughness: 0.9,
    })
  );

  // Segmented Bamboo Texture with Raised Internode Joints
  const bamCvs = document.createElement('canvas');
  bamCvs.width = 128;
  bamCvs.height = 256;
  const bmCtx = bamCvs.getContext('2d')!;
  bmCtx.fillStyle = '#689f38';
  bmCtx.fillRect(0, 0, 128, 256);
  for (let y = 32; y < 256; y += 64) {
    bmCtx.fillStyle = '#365314';
    bmCtx.fillRect(0, y, 128, 5);
    bmCtx.fillStyle = '#bef264';
    bmCtx.fillRect(0, y + 5, 128, 3);
  }

  const bamboo = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(bamCvs), true, 1, 2),
      roughness: 0.52,
      metalness: 0.06,
    })
  );
  applyWindSway(bamboo, 0.035, 1.35, 'east_bamboo_sway_v1');

  const bambooLeaf = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b7a2a,
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
  );
  applyWindSway(bambooLeaf, 0.065, 1.85, 'east_bambooleaf_sway_v1');

  const reed = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x4d6b2b,
      roughness: 0.78,
    })
  );
  applyWindSway(reed, 0.075, 2.05, 'east_reed_sway_v1');

  const sakuraBlossom = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xf472b6,
      emissive: 0x831843,
      emissiveIntensity: 0.28,
      roughness: 0.7,
    })
  );
  applyWindSway(sakuraBlossom, 0.032, 1.45, 'east_sakura_sway_v1');

  const willowFoliage = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a6e38,
      roughness: 0.82,
    })
  );
  applyWindSway(willowFoliage, 0.06, 1.55, 'east_willow_sway_v1');

  const zenCvs = document.createElement('canvas');
  zenCvs.width = 256;
  zenCvs.height = 256;
  const zCtx = zenCvs.getContext('2d')!;
  zCtx.fillStyle = '#9ca3af';
  zCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 8) {
    zCtx.fillStyle = '#6b7280';
    zCtx.fillRect(0, y, 256, 2);
    zCtx.fillStyle = '#d1d5db';
    zCtx.fillRect(0, y + 3, 256, 2);
  }
  const zenGravel = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(zenCvs), true, 4, 4),
      bumpMap: regTex(new THREE.CanvasTexture(zenCvs), false, 4, 4),
      bumpScale: 0.055,
      roughness: 0.96,
      metalness: 0.02,
    })
  );

  // ---------------------------------------------------------------------------
  // 11. METALS, LACQUER, WILDLIFE, POTIONS & ATMOSPHERIC VFX MATERIALS
  // ---------------------------------------------------------------------------
  const goldBronze = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xd99b26,
      metalness: 0.9,
      roughness: 0.22,
      envMapIntensity: 1.75,
    })
  );

  const copperAlembic = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xc86d42,
      metalness: 0.88,
      roughness: 0.24,
      envMapIntensity: 1.65,
    })
  );

  const forgedIron = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e242d,
      metalness: 0.85,
      roughness: 0.34,
      envMapIntensity: 1.35,
    })
  );

  const lacquerBlack = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x111318,
      metalness: 0.24,
      roughness: 0.16,
      envMapIntensity: 1.65,
    })
  );

  const crimsonLacquer = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      roughness: 0.28,
      metalness: 0.14,
      envMapIntensity: 1.35,
    })
  );

  const hay = regMat(new THREE.MeshStandardMaterial({ color: 0xc28e18, roughness: 0.96 }));
  const burlap = regMat(new THREE.MeshStandardMaterial({ color: 0x8b6f47, roughness: 0.94 }));
  const sailCloth = regMat(
    new THREE.MeshStandardMaterial({ color: 0xdfd3b4, roughness: 0.88, side: THREE.DoubleSide })
  );
  const moss = regMat(new THREE.MeshStandardMaterial({ color: 0x24552e, roughness: 0.96 }));
  const shimenawaRope = regMat(new THREE.MeshStandardMaterial({ color: 0xa1834c, roughness: 0.95 }));
  const shidePaper = regMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.82, side: THREE.DoubleSide })
  );
  const ceramicClay = regMat(
    new THREE.MeshStandardMaterial({ color: 0x7c3f26, roughness: 0.4, metalness: 0.1 })
  );

  const puddle = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x07111d,
      roughness: 0.04,
      metalness: 0.86,
      envMapIntensity: 2.1,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );

  const chiCrystal = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x00e5ff,
      emissiveIntensity: 1.9,
      roughness: 0.12,
      metalness: 0.35,
    })
  );

  const chiWaterGlow = regMat(
    new THREE.MeshBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.88 })
  );

  const redLantern = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xff5a00,
      emissiveIntensity: 1.6,
      roughness: 0.42,
    })
  );

  const amberFlame = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd166,
      emissive: 0xff9f1c,
      emissiveIntensity: 1.95,
      roughness: 0.28,
    })
  );

  const emberCore = regMat(new THREE.MeshBasicMaterial({ color: 0xfb923c }));

  const lotusLeaf = regMat(
    new THREE.MeshStandardMaterial({ color: 0x1c5c33, roughness: 0.52, side: THREE.DoubleSide })
  );
  const lotusPetal = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xfde2e4,
      emissive: 0xf472b6,
      emissiveIntensity: 0.35,
      roughness: 0.55,
    })
  );

  const koiOrange = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0x7c2d12,
      emissiveIntensity: 0.35,
      roughness: 0.25,
    })
  );
  const koiGold = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0x92400e,
      emissiveIntensity: 0.35,
      metalness: 0.4,
      roughness: 0.2,
    })
  );
  const koiWhite = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0x475569,
      emissiveIntensity: 0.25,
      roughness: 0.25,
    })
  );

  const ravenFeather = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
  );

  const horseHide = regMat(new THREE.MeshStandardMaterial({ color: 0x24160f, roughness: 0.64 }));
  const horseBarding = regMat(
    new THREE.MeshStandardMaterial({ color: 0x881337, metalness: 0.58, roughness: 0.3 })
  );
  const parchment = regMat(new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.88 }));

  const potionRuby = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 1.15,
      roughness: 0.12,
      metalness: 0.2,
    })
  );
  const potionEmerald = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 1.25,
      roughness: 0.12,
      metalness: 0.2,
    })
  );

  // Soft Radial Mist Texture
  const mistCvs = document.createElement('canvas');
  mistCvs.width = 256;
  mistCvs.height = 256;
  const mtCtx = mistCvs.getContext('2d')!;
  const mtGrad = mtCtx.createRadialGradient(128, 128, 8, 128, 128, 126);
  mtGrad.addColorStop(0, 'rgba(130, 175, 210, 0.32)');
  mtGrad.addColorStop(0.55, 'rgba(65, 110, 145, 0.14)');
  mtGrad.addColorStop(1, 'rgba(20, 40, 70, 0)');
  mtCtx.fillStyle = mtGrad;
  mtCtx.fillRect(0, 0, 256, 256);
  const mistSheet = regMat(
    new THREE.MeshBasicMaterial({
      map: regTex(new THREE.CanvasTexture(mistCvs), true, 1, 1),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // Vertical Volumetric Light Cone Texture (Amber & Chi Emerald)
  const makeConeMat = (r: number, g: number, b: number, topA: number) => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, `rgba(${r},${g},${b},${topA})`);
    grad.addColorStop(0.45, `rgba(${r},${g},${b},${topA * 0.42})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 128);
    return regMat(
      new THREE.MeshBasicMaterial({
        map: regTex(new THREE.CanvasTexture(c), true, 1, 1),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
  };
  const warmLightCone = makeConeMat(255, 178, 56, 0.24);
  const chiLightCone = makeConeMat(0, 229, 255, 0.26);

  // Concentric Water Ripple Ring Texture
  const ripCvs = document.createElement('canvas');
  ripCvs.width = 128;
  ripCvs.height = 128;
  const rCtx = ripCvs.getContext('2d')!;
  rCtx.clearRect(0, 0, 128, 128);
  rCtx.strokeStyle = 'rgba(148, 226, 240, 0.42)';
  rCtx.lineWidth = 3;
  rCtx.beginPath();
  rCtx.arc(64, 64, 52, 0, Math.PI * 2);
  rCtx.stroke();
  rCtx.strokeStyle = 'rgba(148, 226, 240, 0.2)';
  rCtx.lineWidth = 2;
  rCtx.beginPath();
  rCtx.arc(64, 64, 34, 0, Math.PI * 2);
  rCtx.stroke();
  const waterRipple = regMat(
    new THREE.MeshBasicMaterial({
      map: regTex(new THREE.CanvasTexture(ripCvs), true, 1, 1),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // ---------------------------------------------------------------------------
  // 12. TATAMI, SAKE BARREL, ARCHERY TARGET, KAKEMONO, MOON, WATERFALL, NPC ROBES
  // ---------------------------------------------------------------------------
  // Woven Tatami Mats with Dark Indigo Borders
  const tatCvs = document.createElement('canvas');
  tatCvs.width = 256;
  tatCvs.height = 256;
  const ttCtx = tatCvs.getContext('2d')!;
  ttCtx.fillStyle = '#a3a067';
  ttCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 3) {
    ttCtx.fillStyle = y % 6 === 0 ? 'rgba(65, 68, 32, 0.22)' : 'rgba(220, 218, 175, 0.16)';
    ttCtx.fillRect(0, y, 256, 1.5);
  }
  ttCtx.strokeStyle = '#172554';
  ttCtx.lineWidth = 10;
  ttCtx.strokeRect(0, 0, 256, 128);
  ttCtx.strokeRect(0, 128, 256, 128);
  const tatamiMat = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(tatCvs), true, 3, 2),
      roughness: 0.88,
    })
  );

  // Straw-Wrapped Komodaru Sake Barrel
  const sakCvs = document.createElement('canvas');
  sakCvs.width = 256;
  sakCvs.height = 256;
  const skCtx = sakCvs.getContext('2d')!;
  skCtx.fillStyle = '#c8a96e';
  skCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 6) {
    skCtx.fillStyle = x % 12 === 0 ? 'rgba(112, 82, 34, 0.35)' : 'rgba(245, 224, 175, 0.25)';
    skCtx.fillRect(x, 0, 3, 256);
  }
  skCtx.fillStyle = '#991b1b';
  skCtx.beginPath();
  skCtx.arc(128, 128, 54, 0, Math.PI * 2);
  skCtx.fill();
  skCtx.fillStyle = '#fef3c7';
  skCtx.fillRect(108, 102, 40, 10);
  skCtx.fillRect(123, 92, 10, 72);
  skCtx.fillRect(106, 134, 44, 10);
  skCtx.fillStyle = '#3f2e18';
  skCtx.fillRect(0, 26, 256, 12);
  skCtx.fillRect(0, 218, 256, 12);
  const sakeBarrel = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(sakCvs), true, 1, 1),
      roughness: 0.92,
    })
  );

  // Concentric Mato Archery Target
  const matoCvs = document.createElement('canvas');
  matoCvs.width = 256;
  matoCvs.height = 256;
  const maCtx = matoCvs.getContext('2d')!;
  maCtx.fillStyle = '#d6be8a';
  maCtx.fillRect(0, 0, 256, 256);
  const ringColors = ['#1e293b', '#f8fafc', '#1e293b', '#f8fafc', '#b91c1c'];
  ringColors.forEach((col, i) => {
    maCtx.fillStyle = col;
    maCtx.beginPath();
    maCtx.arc(128, 128, 114 - i * 21, 0, Math.PI * 2);
    maCtx.fill();
  });
  const archeryTarget = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(matoCvs), true, 1, 1),
      roughness: 0.9,
    })
  );

  // Hanging Kakemono Calligraphy Scroll
  const kakCvs = document.createElement('canvas');
  kakCvs.width = 128;
  kakCvs.height = 256;
  const kkCtx = kakCvs.getContext('2d')!;
  kkCtx.fillStyle = '#78350f';
  kkCtx.fillRect(0, 0, 128, 256);
  kkCtx.fillStyle = '#f5e6c8';
  kkCtx.fillRect(14, 24, 100, 208);
  kkCtx.strokeStyle = '#1e293b';
  kkCtx.lineWidth = 5;
  kkCtx.beginPath();
  kkCtx.moveTo(42, 62);
  kkCtx.lineTo(88, 62);
  kkCtx.moveTo(64, 48);
  kkCtx.lineTo(64, 152);
  kkCtx.moveTo(38, 112);
  kkCtx.lineTo(90, 98);
  kkCtx.stroke();
  kkCtx.fillStyle = '#b91c1c';
  kkCtx.fillRect(76, 184, 18, 18);
  const kakemonoScroll = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(kakCvs), true, 1, 1),
      roughness: 0.85,
    })
  );

  // Full Moon Cratered Disc + Silver-Blue Atmospheric Halo
  const moonCvs = document.createElement('canvas');
  moonCvs.width = 256;
  moonCvs.height = 256;
  const mnCtx = moonCvs.getContext('2d')!;
  const mnGrad = mnCtx.createRadialGradient(128, 128, 20, 128, 128, 122);
  mnGrad.addColorStop(0, '#fffbeb');
  mnGrad.addColorStop(0.75, '#e2e8f0');
  mnGrad.addColorStop(0.95, '#cbd5e1');
  mnGrad.addColorStop(1, 'rgba(203, 213, 225, 0)');
  mnCtx.fillStyle = mnGrad;
  mnCtx.beginPath();
  mnCtx.arc(128, 128, 124, 0, Math.PI * 2);
  mnCtx.fill();
  for (let c = 0; c < 18; c++) {
    const cx = 64 + ((c * 53) % 128);
    const cy = 64 + ((c * 71) % 128);
    mnCtx.fillStyle = 'rgba(100, 116, 139, 0.22)';
    mnCtx.beginPath();
    mnCtx.arc(cx, cy, 8 + (c % 5) * 4, 0, Math.PI * 2);
    mnCtx.fill();
  }
  const moonDisc = regMat(
    new THREE.MeshBasicMaterial({
      map: regTex(new THREE.CanvasTexture(moonCvs), true, 1, 1),
      transparent: true,
      fog: false,
    })
  );

  const haloCvs = document.createElement('canvas');
  haloCvs.width = 256;
  haloCvs.height = 256;
  const hlCtx = haloCvs.getContext('2d')!;
  const hlGrad = hlCtx.createRadialGradient(128, 128, 36, 128, 128, 126);
  hlGrad.addColorStop(0, 'rgba(186, 230, 253, 0.42)');
  hlGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.14)');
  hlGrad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  hlCtx.fillStyle = hlGrad;
  hlCtx.fillRect(0, 0, 256, 256);
  const moonHalo = regMat(
    new THREE.MeshBasicMaterial({
      map: regTex(new THREE.CanvasTexture(haloCvs), true, 1, 1),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    })
  );

  // Cascading Gorge Waterfall Flow with Animated Vertical GLSL Scroll
  const wfCvs = document.createElement('canvas');
  wfCvs.width = 256;
  wfCvs.height = 256;
  const wfCtx = wfCvs.getContext('2d')!;
  wfCtx.fillStyle = '#0c4a6e';
  wfCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    const wx = (i * 29) % 256;
    const wy = (i * 47) % 256;
    wfCtx.fillStyle = i % 2 === 0 ? 'rgba(186, 230, 253, 0.55)' : 'rgba(224, 242, 254, 0.32)';
    wfCtx.fillRect(wx, wy, 4 + (i % 4) * 2, 42 + (i % 5) * 14);
  }
  const waterfallFlow = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(wfCvs), true, 2, 3),
      emissive: 0x38bdf8,
      emissiveIntensity: 0.45,
      transparent: true,
      opacity: 0.84,
      roughness: 0.18,
      side: THREE.DoubleSide,
    })
  );
  waterfallFlow.customProgramCacheKey = () => 'east_waterfall_scroll_v1';
  waterfallFlow.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedTimeUniform;
    shader.fragmentShader =
      `uniform float uTime;\n` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec2 wfUv = vMapUv + vec2(0.0, uTime * 1.45);
          vec4 sampledDiffuseColor = texture2D( map, wfUv );
          diffuseColor *= sampledDiffuseColor;
        #endif`
      );
  };

  // Soft Radial Light Pools on Wet Stone & Canal Water
  const makeLightPoolMat = (r: number, g: number, b: number, a0: number) => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    grad.addColorStop(0, `rgba(${r},${g},${b},${a0})`);
    grad.addColorStop(0.42, `rgba(${r},${g},${b},${a0 * 0.45})`);
    grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    return regMat(
      new THREE.MeshBasicMaterial({
        map: regTex(new THREE.CanvasTexture(c), true, 1, 1),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
  };
  const lightPoolAmber = makeLightPoolMat(255, 168, 46, 0.36);
  const lightPoolChi = makeLightPoolMat(0, 229, 255, 0.34);

  // NPC Robes, Skin & Parasol Materials
  const npcRobeIndigo = regMat(new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 }));
  const npcRobeBurgundy = regMat(new THREE.MeshStandardMaterial({ color: 0x6b1d2f, roughness: 0.85 }));
  const npcRobeMonk = regMat(new THREE.MeshStandardMaterial({ color: 0x9a5b1e, roughness: 0.9 }));
  const npcRobeStraw = regMat(new THREE.MeshStandardMaterial({ color: 0xa1834c, roughness: 0.94 }));
  const npcSkin = regMat(new THREE.MeshStandardMaterial({ color: 0xd9a882, roughness: 0.72 }));
  const parasolPaper = regMat(
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65, side: THREE.DoubleSide })
  );

  // ---------------------------------------------------------------------------
  // PHASE 4 ULTRA-REALISM MATERIALS (Chochin, Mossy Granite, Pines, Ferns, Smoke, Caustics)
  // ---------------------------------------------------------------------------
  // Ribbed Paper Chochin Lantern Texture
  const chCvs = document.createElement('canvas');
  chCvs.width = 128;
  chCvs.height = 128;
  const chCtx = chCvs.getContext('2d')!;
  const chGrad = chCtx.createLinearGradient(0, 0, 0, 128);
  chGrad.addColorStop(0, '#c2410c');
  chGrad.addColorStop(0.5, '#fbbf24');
  chGrad.addColorStop(1, '#c2410c');
  chCtx.fillStyle = chGrad;
  chCtx.fillRect(0, 0, 128, 128);
  chCtx.strokeStyle = 'rgba(41, 18, 8, 0.55)';
  chCtx.lineWidth = 3;
  for (let y = 12; y < 128; y += 14) {
    chCtx.beginPath();
    chCtx.moveTo(0, y);
    chCtx.lineTo(128, y);
    chCtx.stroke();
  }
  chCtx.fillStyle = 'rgba(28, 15, 10, 0.72)';
  chCtx.fillRect(54, 42, 20, 44);
  const paperLanternWarm = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(chCvs), true, 1, 1),
      emissive: 0xff9f1c,
      emissiveMap: regTex(new THREE.CanvasTexture(chCvs), true, 1, 1),
      emissiveIntensity: 1.5,
      roughness: 0.48,
    })
  );

  // Moss-Flecked Carved Granite (Stepping Stones, Cairns & Lantern Plinths)
  const msCvs = document.createElement('canvas');
  msCvs.width = 256;
  msCvs.height = 256;
  const msCtx = msCvs.getContext('2d')!;
  const msBump = document.createElement('canvas');
  msBump.width = 256;
  msBump.height = 256;
  const msbCtx = msBump.getContext('2d')!;
  msCtx.fillStyle = '#334155';
  msCtx.fillRect(0, 0, 256, 256);
  msbCtx.fillStyle = '#888888';
  msbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 480; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const isMoss = i % 5 === 0;
    msCtx.fillStyle = isMoss ? 'rgba(34, 84, 46, 0.65)' : i % 2 === 0 ? 'rgba(15, 23, 42, 0.25)' : 'rgba(148, 163, 184, 0.16)';
    msCtx.fillRect(x, y, isMoss ? 11 : 4, isMoss ? 9 : 4);
    msbCtx.fillStyle = i % 2 === 0 ? '#5c5c5c' : '#c4c4c4';
    msbCtx.fillRect(x, y, 4, 4);
  }
  applyPixelGrain(msCtx, 256, 256, 18, 9101);
  applyPixelGrain(msbCtx, 256, 256, 24, 9102);
  const msRough = createPuddleRoughnessCanvas(256, 5, 9103);
  const mossyStone = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(msCvs), true, 1, 1),
      bumpMap: regTex(new THREE.CanvasTexture(msBump), false, 1, 1),
      bumpScale: 0.085,
      roughnessMap: regTex(new THREE.CanvasTexture(msRough), false, 1, 1),
      roughness: 0.76,
      metalness: 0.1,
      envMapIntensity: 1.35,
    })
  );

  // Sculpted Niwaki Pine Needle Cluster Material
  const pnCvs = document.createElement('canvas');
  pnCvs.width = 128;
  pnCvs.height = 128;
  const pnCtx = pnCvs.getContext('2d')!;
  pnCtx.fillStyle = '#132a1b';
  pnCtx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 240; i++) {
    const x = (i * 37) % 128;
    const y = (i * 61) % 128;
    pnCtx.strokeStyle = i % 3 === 0 ? '#2d5a3b' : i % 2 === 0 ? '#1b4332' : '#0b1d13';
    pnCtx.lineWidth = 2;
    pnCtx.beginPath();
    pnCtx.moveTo(x, y);
    pnCtx.lineTo(x + ((i % 5) - 2) * 5, y - 9);
    pnCtx.stroke();
  }
  const pineNeedle = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(pnCvs), true, 2, 2),
      roughness: 0.88,
      metalness: 0.02,
    })
  );
  applyWindSway(pineNeedle, 0.028, 1.4, 'east_pine_sway_v1');

  // Woodland Fern Frond (Alpha-Cutout)
  const fnCvs = document.createElement('canvas');
  fnCvs.width = 128;
  fnCvs.height = 128;
  const fnCtx = fnCvs.getContext('2d')!;
  fnCtx.clearRect(0, 0, 128, 128);
  fnCtx.strokeStyle = '#3f6212';
  fnCtx.lineWidth = 3;
  fnCtx.beginPath();
  fnCtx.moveTo(64, 124);
  fnCtx.lineTo(64, 10);
  fnCtx.stroke();
  for (let y = 18; y < 114; y += 9) {
    const span = (1 - Math.abs(y - 72) / 76) * 44;
    fnCtx.fillStyle = y % 18 === 0 ? '#4d7c0f' : '#365314';
    fnCtx.beginPath();
    fnCtx.ellipse(64 - span * 0.52, y, span * 0.52, 3.6, -0.25, 0, Math.PI * 2);
    fnCtx.ellipse(64 + span * 0.52, y, span * 0.52, 3.6, 0.25, 0, Math.PI * 2);
    fnCtx.fill();
  }
  const fernLeaf = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(fnCvs), true, 1, 1),
      transparent: true,
      alphaTest: 0.3,
      roughness: 0.82,
      side: THREE.DoubleSide,
    })
  );
  applyWindSway(fernLeaf, 0.055, 2.2, 'east_fern_sway_v1');

  // Soft Rising Incense / Hearth Smoke Wisp
  const smCvs = document.createElement('canvas');
  smCvs.width = 128;
  smCvs.height = 128;
  const smCtx = smCvs.getContext('2d')!;
  const smGrad = smCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
  smGrad.addColorStop(0, 'rgba(203, 213, 225, 0.26)');
  smGrad.addColorStop(0.55, 'rgba(148, 163, 184, 0.11)');
  smGrad.addColorStop(1, 'rgba(148, 163, 184, 0)');
  smCtx.fillStyle = smGrad;
  smCtx.fillRect(0, 0, 128, 128);
  const incenseSmoke = regMat(
    new THREE.MeshBasicMaterial({
      map: regTex(new THREE.CanvasTexture(smCvs), true, 1, 1),
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // Subtle Canal Edge Caustic Shimmer (UV Scroll)
  const csCvs = document.createElement('canvas');
  csCvs.width = 128;
  csCvs.height = 128;
  const csCtx = csCvs.getContext('2d')!;
  csCtx.clearRect(0, 0, 128, 128);
  csCtx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
  csCtx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const cx = (i * 41) % 128;
    const cy = (i * 59) % 128;
    csCtx.beginPath();
    csCtx.ellipse(cx, cy, 18 + (i % 3) * 8, 7 + (i % 2) * 4, i * 0.4, 0, Math.PI * 2);
    csCtx.stroke();
  }
  const causticShimmer = regMat(
    new THREE.MeshBasicMaterial({
      map: regTex(new THREE.CanvasTexture(csCvs), true, 6, 1),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  causticShimmer.customProgramCacheKey = () => 'east_caustic_scroll_v1';
  causticShimmer.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = sharedTimeUniform;
    shader.fragmentShader =
      `uniform float uTime;\n` +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec2 cUv = vMapUv + vec2(uTime * 0.08, sin(uTime * 0.6 + vMapUv.x * 6.0) * 0.04);
          vec4 sampledDiffuseColor = texture2D( map, cUv );
          diffuseColor *= sampledDiffuseColor;
        #endif`
      );
  };

  // ---------------------------------------------------------------------------
  // 13. NEON-DRIVE INSPIRED: VERTEX MICRO-ARCHITECTURE, 755 AD ATLASES & PUDDLE RIPPLES
  // ---------------------------------------------------------------------------
  const vertexArchitecture = regMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      bumpMap: regTex(new THREE.CanvasTexture(woodBump), false, 2, 2),
      bumpScale: 0.035,
      roughness: 0.58,
      metalness: 0.18,
      envMapIntensity: 1.4,
    })
  );

  // High-Resolution 2x2 Illustrated 755 AD Kamban Shopfront Signage Atlas (1024x1024)
  const kambanCvs = document.createElement('canvas');
  kambanCvs.width = 1024;
  kambanCvs.height = 1024;
  const kCtx = kambanCvs.getContext('2d')!;

  const drawKambanTile = (
    ox: number,
    oy: number,
    bgTop: string,
    bgBot: string,
    borderHex: string,
    titleKanji: string,
    subKanji: string,
    drawCrest: (cx: number, cy: number) => void
  ) => {
    const g = kCtx.createLinearGradient(ox, oy, ox, oy + 512);
    g.addColorStop(0, bgTop);
    g.addColorStop(1, bgBot);
    kCtx.fillStyle = g;
    kCtx.fillRect(ox, oy, 512, 512);

    // Subtle wood plank / silk weave lines
    kCtx.fillStyle = 'rgba(255,255,255,0.035)';
    for (let lx = ox + 16; lx < ox + 512; lx += 22) {
      kCtx.fillRect(lx, oy + 18, 2, 476);
    }

    // Double lacquered border & corner rivets
    kCtx.strokeStyle = borderHex;
    kCtx.lineWidth = 14;
    kCtx.strokeRect(ox + 18, oy + 18, 476, 476);
    kCtx.lineWidth = 4;
    kCtx.strokeRect(ox + 34, oy + 34, 444, 444);
    for (const [rx, ry] of [
      [ox + 48, oy + 48],
      [ox + 464, oy + 48],
      [ox + 48, oy + 464],
      [ox + 464, oy + 464],
    ]) {
      kCtx.fillStyle = borderHex;
      kCtx.beginPath();
      kCtx.arc(rx, ry, 7, 0, Math.PI * 2);
      kCtx.fill();
    }

    drawCrest(ox + 256, oy + 128);

    // Vertical traditional calligraphy stacked in center
    kCtx.textAlign = 'center';
    kCtx.textBaseline = 'middle';
    kCtx.fillStyle = '#fef3c7';
    kCtx.font = 'bold 74px "Noto Serif JP", "Yu Mincho", serif';
    const chars = Array.from(titleKanji);
    chars.forEach((ch, idx) => {
      kCtx.fillText(ch, ox + 256, oy + 236 + idx * 78);
    });

    kCtx.fillStyle = 'rgba(253, 230, 138, 0.78)';
    kCtx.font = 'bold 26px "Noto Serif JP", serif';
    kCtx.fillText(subKanji, ox + 114, oy + 320);

    // Red vermilion hanko seal stamp
    kCtx.fillStyle = '#b91c1c';
    kCtx.fillRect(ox + 372, oy + 388, 56, 56);
    kCtx.strokeStyle = '#fef3c7';
    kCtx.lineWidth = 3;
    kCtx.strokeRect(ox + 378, oy + 394, 44, 44);
  };

  // Tile (0,0) top-left in canvas = UV (u: 0..0.5, v: 0.5..1): Drunken Crane Tavern
  drawKambanTile(0, 0, '#172554', '#0f172a', '#d99b26', '醉鶴亭', '名酒', (cx, cy) => {
    kCtx.strokeStyle = '#fbbf24';
    kCtx.lineWidth = 6;
    kCtx.beginPath();
    kCtx.arc(cx, cy, 46, 0, Math.PI * 2);
    kCtx.stroke();
    kCtx.fillStyle = '#fef3c7';
    kCtx.beginPath();
    kCtx.moveTo(cx, cy - 28);
    kCtx.lineTo(cx + 34, cy + 8);
    kCtx.lineTo(cx, cy - 2);
    kCtx.lineTo(cx - 34, cy + 8);
    kCtx.closePath();
    kCtx.fill();
  });

  // Tile (1,0) top-right = UV (u: 0.5..1, v: 0.5..1): Shinobi Iron Forge
  drawKambanTile(512, 0, '#2c1810', '#140c08', '#94a3b8', '黒鉄鍛', '刀匠', (cx, cy) => {
    kCtx.strokeStyle = '#ef4444';
    kCtx.lineWidth = 7;
    kCtx.beginPath();
    kCtx.moveTo(cx - 34, cy + 28);
    kCtx.lineTo(cx + 34, cy - 28);
    kCtx.moveTo(cx - 34, cy - 28);
    kCtx.lineTo(cx + 34, cy + 28);
    kCtx.stroke();
    kCtx.fillStyle = '#cbd5e1';
    kCtx.fillRect(cx - 26, cy - 8, 52, 16);
  });

  // Tile (0,1) bottom-left = UV (u: 0..0.5, v: 0..0.5): Herbalist Hall
  drawKambanTile(0, 512, '#3d2817', '#24160c', '#10b981', '薬草堂', '秘薬', (cx, cy) => {
    kCtx.fillStyle = '#10b981';
    kCtx.beginPath();
    kCtx.arc(cx, cy + 14, 24, 0, Math.PI * 2);
    kCtx.arc(cx, cy - 18, 16, 0, Math.PI * 2);
    kCtx.fill();
    kCtx.strokeStyle = '#fbbf24';
    kCtx.lineWidth = 5;
    kCtx.beginPath();
    kCtx.arc(cx, cy, 44, 0, Math.PI * 2);
    kCtx.stroke();
  });

  // Tile (1,1) bottom-right = UV (u: 0.5..1, v: 0..0.5): Jade River Harbor
  drawKambanTile(512, 512, '#0c2d3e', '#081b26', '#38bdf8', '玉川津', '渡船', (cx, cy) => {
    kCtx.strokeStyle = '#7dd3fc';
    kCtx.lineWidth = 5;
    for (let r = 14; r <= 42; r += 14) {
      kCtx.beginPath();
      kCtx.arc(cx - 20, cy + 16, r, Math.PI, 0);
      kCtx.arc(cx + 20, cy + 16, r, Math.PI, 0);
      kCtx.stroke();
    }
  });
  applyPixelGrain(kCtx, 1024, 1024, 10, 4411);

  const kambanSignAtlas = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(kambanCvs), true, 1, 1),
      bumpMap: regTex(new THREE.CanvasTexture(woodBump), false, 2, 2),
      bumpScale: 0.03,
      roughness: 0.52,
      metalness: 0.14,
      envMapIntensity: 1.35,
    })
  );

  // High-Resolution 2x2 Illustrated 755 AD Fusuma / Byōbu Mural & Edict Atlas (1024x1024)
  const fusCvs = document.createElement('canvas');
  fusCvs.width = 1024;
  fusCvs.height = 1024;
  const fCtx = fusCvs.getContext('2d')!;

  const paintGoldPanel = (ox: number, oy: number) => {
    const pg = fCtx.createLinearGradient(ox, oy, ox + 512, oy + 512);
    pg.addColorStop(0, '#d9b56c');
    pg.addColorStop(0.5, '#ecd291');
    pg.addColorStop(1, '#b88f46');
    fCtx.fillStyle = pg;
    fCtx.fillRect(ox, oy, 512, 512);
    fCtx.strokeStyle = '#3b2416';
    fCtx.lineWidth = 14;
    fCtx.strokeRect(ox + 7, oy + 7, 498, 498);
    // Gold leaf grid seams
    fCtx.strokeStyle = 'rgba(120, 72, 18, 0.18)';
    fCtx.lineWidth = 2;
    for (let g = 128; g < 512; g += 128) {
      fCtx.beginPath();
      fCtx.moveTo(ox + g, oy + 14);
      fCtx.lineTo(ox + g, oy + 498);
      fCtx.moveTo(ox + 14, oy + g);
      fCtx.lineTo(ox + 498, oy + g);
      fCtx.stroke();
    }
  };

  // (0,0) top-left = UV (0..0.5, 0.5..1): Ink Pine & Silver Full Moon over Mist
  paintGoldPanel(0, 0);
  fCtx.fillStyle = '#fffbeb';
  fCtx.beginPath();
  fCtx.arc(380, 120, 56, 0, Math.PI * 2);
  fCtx.fill();
  fCtx.strokeStyle = '#1e293b';
  fCtx.lineWidth = 18;
  fCtx.beginPath();
  fCtx.moveTo(70, 490);
  fCtx.quadraticCurveTo(160, 320, 260, 240);
  fCtx.stroke();
  fCtx.fillStyle = '#1b4332';
  for (const [px, py, rx] of [
    [210, 220, 88],
    [310, 250, 74],
    [130, 270, 68],
  ]) {
    fCtx.beginPath();
    fCtx.ellipse(px, py, rx, 32, -0.1, 0, Math.PI * 2);
    fCtx.fill();
  }

  // (1,0) top-right = UV (0.5..1, 0.5..1): Red-Crowned Cranes over River Waves
  paintGoldPanel(512, 0);
  fCtx.strokeStyle = '#1e3a5f';
  fCtx.lineWidth = 5;
  for (let wy = 360; wy <= 460; wy += 32) {
    fCtx.beginPath();
    for (let wx = 532; wx <= 992; wx += 46) {
      fCtx.arc(wx + 23, wy, 23, Math.PI, 0);
    }
    fCtx.stroke();
  }
  for (const [cx, cy] of [
    [680, 190],
    [840, 130],
  ]) {
    fCtx.fillStyle = '#f8fafc';
    fCtx.beginPath();
    fCtx.ellipse(cx, cy, 42, 18, -0.35, 0, Math.PI * 2);
    fCtx.fill();
    fCtx.fillStyle = '#dc2626';
    fCtx.beginPath();
    fCtx.arc(cx + 38, cy - 18, 7, 0, Math.PI * 2);
    fCtx.fill();
  }

  // (0,1) bottom-left = UV (0..0.5, 0..0.5): Coiled Celestial Ink Dragon & Jade Pearl
  paintGoldPanel(0, 512);
  fCtx.strokeStyle = '#0f172a';
  fCtx.lineWidth = 22;
  fCtx.beginPath();
  fCtx.moveTo(80, 920);
  fCtx.bezierCurveTo(180, 780, 80, 650, 260, 620);
  fCtx.bezierCurveTo(420, 590, 380, 780, 290, 860);
  fCtx.stroke();
  fCtx.fillStyle = '#10b981';
  fCtx.beginPath();
  fCtx.arc(380, 640, 24, 0, Math.PI * 2);
  fCtx.fill();

  // (1,1) bottom-right = UV (0.5..1, 0..0.5): Temple Edict & Bounty Board
  fCtx.fillStyle = '#e7d3ad';
  fCtx.fillRect(512, 512, 512, 512);
  fCtx.strokeStyle = '#2b180e';
  fCtx.lineWidth = 14;
  fCtx.strokeRect(524, 524, 488, 488);
  fCtx.fillStyle = '#1e293b';
  fCtx.font = 'bold 46px "Noto Serif JP", serif';
  fCtx.textAlign = 'center';
  fCtx.fillText('唐天宝十四載', 768, 608);
  fCtx.font = 'bold 34px "Noto Serif JP", serif';
  for (let col = 0; col < 4; col++) {
    const cx = 890 - col * 84;
    const textCol = ['洛陽夜禁令', '影忍賞金千貫', '龍塔守衛嚴', '私渡運河罰'][col];
    Array.from(textCol).forEach((ch, r) => {
      fCtx.fillText(ch, cx, 680 + r * 52);
    });
  }
  fCtx.fillStyle = '#b91c1c';
  fCtx.fillRect(560, 900, 66, 66);
  applyPixelGrain(fCtx, 1024, 1024, 11, 7722);

  const fusumaTex = regTex(new THREE.CanvasTexture(fusCvs), true, 1, 1);
  const fusumaMuralAtlas = regMat(
    new THREE.MeshStandardMaterial({
      map: fusumaTex,
      emissiveMap: fusumaTex,
      emissive: 0xffe4b5,
      emissiveIntensity: 0.22,
      roughness: 0.72,
      metalness: 0.08,
    })
  );

  // Subtle Moonlit Raindrop Puddle Ripple Ring
  const wrCvs = document.createElement('canvas');
  wrCvs.width = 128;
  wrCvs.height = 128;
  const wrCtx = wrCvs.getContext('2d')!;
  wrCtx.clearRect(0, 0, 128, 128);
  wrCtx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
  wrCtx.lineWidth = 3;
  wrCtx.beginPath();
  wrCtx.arc(64, 64, 48, 0, Math.PI * 2);
  wrCtx.stroke();
  wrCtx.strokeStyle = 'rgba(224, 242, 254, 0.28)';
  wrCtx.lineWidth = 2;
  wrCtx.beginPath();
  wrCtx.arc(64, 64, 30, 0, Math.PI * 2);
  wrCtx.stroke();
  const wetPuddleRipple = regMat(
    new THREE.MeshBasicMaterial({
      map: regTex(new THREE.CanvasTexture(wrCvs), true, 1, 1),
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );

  // ---------------------------------------------------------------------------
  // STAGE VIII: WET REFLECTIVE AVENUE SLATE, GRANITE SIDEWALKS, LIT BANNERS
  // ---------------------------------------------------------------------------
  const wetCvs = document.createElement('canvas');
  wetCvs.width = 512;
  wetCvs.height = 512;
  const wetCtx = wetCvs.getContext('2d')!;
  const wetBump = document.createElement('canvas');
  wetBump.width = 512;
  wetBump.height = 512;
  const wetBumpCtx = wetBump.getContext('2d')!;
  const wetRough = document.createElement('canvas');
  wetRough.width = 512;
  wetRough.height = 512;
  const wroCtx = wetRough.getContext('2d')!;

  wetCtx.fillStyle = '#090e17';
  wetCtx.fillRect(0, 0, 512, 512);
  wetBumpCtx.fillStyle = '#202020';
  wetBumpCtx.fillRect(0, 0, 512, 512);
  wroCtx.fillStyle = '#707070';
  wroCtx.fillRect(0, 0, 512, 512);

  // Dressed dark slate avenue slabs (staggered urban road masonry)
  for (let r = 0; r < 16; r++) {
    const sy = r * 32;
    const xShift = (r % 2) * 32;
    for (let c = -1; c < 9; c++) {
      const sx = c * 64 + xShift;
      const shade = 16 + ((r * 11 + (c + 2) * 7) % 12);
      wetCtx.fillStyle = `rgb(${shade}, ${shade + 5}, ${shade + 14})`;
      wetCtx.fillRect(sx + 2, sy + 2, 60, 28);
      wetCtx.fillStyle = 'rgba(148, 163, 184, 0.12)';
      wetCtx.fillRect(sx + 2, sy + 2, 60, 2);

      const bv = 168 + ((r * 13 + (c + 2) * 19) % 46);
      wetBumpCtx.fillStyle = `rgb(${bv}, ${bv}, ${bv})`;
      wetBumpCtx.fillRect(sx + 2, sy + 2, 60, 28);
    }
  }
  // Subtle rain-slick tire/wheel wear sheen tracks & puddles for night-drive reflections
  for (const laneX of [136, 376]) {
    const sheen = wroCtx.createLinearGradient(laneX - 72, 0, laneX + 72, 0);
    sheen.addColorStop(0, 'rgba(112, 112, 112, 0)');
    sheen.addColorStop(0.5, 'rgba(18, 18, 18, 0.88)');
    sheen.addColorStop(1, 'rgba(112, 112, 112, 0)');
    wroCtx.fillStyle = sheen;
    wroCtx.fillRect(laneX - 72, 0, 144, 512);
  }
  for (let p = 0; p < 10; p++) {
    const px = 48 + ((p * 97) % 416);
    const py = 48 + ((p * 151) % 416);
    const rx = 34 + (p % 3) * 18;
    const ry = 26 + ((p + 1) % 3) * 16;
    const g = wroCtx.createRadialGradient(px, py, 2, px, py, Math.max(rx, ry));
    g.addColorStop(0, 'rgba(6, 6, 6, 0.98)');
    g.addColorStop(0.65, 'rgba(22, 22, 22, 0.85)');
    g.addColorStop(1, 'rgba(112, 112, 112, 0)');
    wroCtx.fillStyle = g;
    wroCtx.beginPath();
    wroCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    wroCtx.fill();
  }
  applyPixelGrain(wetCtx, 512, 512, 12, 8811);
  applyPixelGrain(wetBumpCtx, 512, 512, 18, 8812);

  const wetAvenueSlate = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(wetCvs), true, 1, 1),
      bumpMap: regTex(new THREE.CanvasTexture(wetBump), false, 1, 1),
      bumpScale: 0.055,
      roughnessMap: regTex(new THREE.CanvasTexture(wetRough), false, 1, 1),
      roughness: 0.42,
      metalness: 0.28,
      envMapIntensity: 2.05,
    })
  );

  // Raised Granite Sidewalk & Curb Stone (high-contrast matte stone beside wet road)
  const walkCvs = document.createElement('canvas');
  walkCvs.width = 256;
  walkCvs.height = 256;
  const wkCtx = walkCvs.getContext('2d')!;
  wkCtx.fillStyle = '#2d3542';
  wkCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 4; c++) {
      const shade = 52 + ((r * 7 + c * 11) % 14);
      wkCtx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
      wkCtx.fillRect(c * 64 + 2, r * 32 + 2, 60, 28);
      wkCtx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
      wkCtx.strokeRect(c * 64 + 2, r * 32 + 2, 60, 28);
    }
  }
  applyPixelGrain(wkCtx, 256, 256, 16, 9914);
  const graniteSidewalk = regMat(
    new THREE.MeshStandardMaterial({
      map: regTex(new THREE.CanvasTexture(walkCvs), true, 1, 1),
      bumpMap: regTex(new THREE.CanvasTexture(axialBump), false, 1, 1),
      bumpScale: 0.06,
      roughness: 0.86,
      metalness: 0.06,
      envMapIntensity: 1.2,
    })
  );

  // Illuminated Vertical Silk Shop Banner (Kamban / Paper Lantern Signboard)
  const banCvs = document.createElement('canvas');
  banCvs.width = 256;
  banCvs.height = 512;
  const bCtx = banCvs.getContext('2d')!;
  const bgBan = bCtx.createLinearGradient(0, 0, 0, 512);
  bgBan.addColorStop(0, '#991b1b');
  bgBan.addColorStop(0.5, '#d97706');
  bgBan.addColorStop(1, '#7c2d12');
  bCtx.fillStyle = bgBan;
  bCtx.fillRect(0, 0, 256, 512);
  bCtx.strokeStyle = '#fde68a';
  bCtx.lineWidth = 10;
  bCtx.strokeRect(14, 14, 228, 484);
  bCtx.fillStyle = '#fffbeb';
  bCtx.font = 'bold 68px "Noto Serif JP", serif';
  bCtx.textAlign = 'center';
  ['龍', '門', '夜', '市', '酒'].forEach((ch, idx) => {
    bCtx.fillText(ch, 128, 108 + idx * 84);
  });
  const banTex = regTex(new THREE.CanvasTexture(banCvs), true, 1, 1);
  const litShopBanner = regMat(
    new THREE.MeshStandardMaterial({
      map: banTex,
      emissiveMap: banTex,
      emissive: 0xffb703,
      emissiveIntensity: 0.92,
      roughness: 0.55,
      metalness: 0.08,
      side: THREE.DoubleSide,
    })
  );

  // Wet-road specular reflection light streaks beneath lamps & carriages
  const makeStreakMat = (r: number, g: number, b: number, peakAlpha: number) => {
    const sCvs = document.createElement('canvas');
    sCvs.width = 128;
    sCvs.height = 256;
    const sCtx = sCvs.getContext('2d')!;
    const grad = sCtx.createRadialGradient(64, 128, 4, 64, 128, 118);
    grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${peakAlpha})`);
    grad.addColorStop(0.35, `rgba(${r}, ${g}, ${b}, ${peakAlpha * 0.45})`);
    grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 128, 256);
    return regMat(
      new THREE.MeshBasicMaterial({
        map: regTex(new THREE.CanvasTexture(sCvs), true, 1, 1),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
  };
  const roadReflectionStreakAmber = makeStreakMat(255, 180, 56, 0.44);
  const roadReflectionStreakRed = makeStreakMat(248, 86, 66, 0.38);

  return {
    groundCobble,
    axialStone,
    ishigaki,
    cedar,
    plaster,
    roofTile,
    shoji,
    goldBronze,
    copperAlembic,
    forgedIron,
    lacquerBlack,
    crimsonLacquer,
    norenIndigo,
    clanBanner,
    water,
    bamboo,
    bambooLeaf,
    reed,
    hay,
    burlap,
    sailCloth,
    netRope,
    zenGravel,
    moss,
    shimenawaRope,
    shidePaper,
    ceramicClay,
    puddle,
    chiCrystal,
    chiWaterGlow,
    redLantern,
    amberFlame,
    emberCore,
    sakuraTrunk,
    sakuraBlossom,
    willowFoliage,
    lotusLeaf,
    lotusPetal,
    koiOrange,
    koiGold,
    koiWhite,
    ravenFeather,
    horseHide,
    horseBarding,
    parchment,
    mapParchment,
    potionRuby,
    potionEmerald,
    mistSheet,
    warmLightCone,
    chiLightCone,
    waterRipple,
    tatamiMat,
    sakeBarrel,
    archeryTarget,
    kakemonoScroll,
    moonDisc,
    moonHalo,
    waterfallFlow,
    lightPoolAmber,
    lightPoolChi,
    npcRobeIndigo,
    npcRobeBurgundy,
    npcRobeMonk,
    npcRobeStraw,
    npcSkin,
    parasolPaper,
    paperLanternWarm,
    mossyStone,
    pineNeedle,
    fernLeaf,
    incenseSmoke,
    causticShimmer,
    vertexArchitecture,
    kambanSignAtlas,
    fusumaMuralAtlas,
    wetPuddleRipple,
    wetAvenueSlate,
    graniteSidewalk,
    litShopBanner,
    roadReflectionStreakAmber,
    roadReflectionStreakRed,
    updateShaders: (timeSec: number) => {
      sharedTimeUniform.value = timeSec;
    },
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
