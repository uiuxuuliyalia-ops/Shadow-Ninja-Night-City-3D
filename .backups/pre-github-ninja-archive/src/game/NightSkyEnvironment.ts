import * as THREE from 'three';

export interface GlobalSkyAndStars {
  group: THREE.Group;
  update: (
    cameraPos: THREE.Vector3,
    skyColor: THREE.Color,
    horizonColor: THREE.Color,
    nightFactor: number
  ) => void;
  dispose: () => void;
}

/**
 * Generates an equirectangular procedural nocturnal reflection environment map
 * inspired by night-horizon studio bounce lighting: deep moonlit indigo zenith,
 * cool silver-blue moonlight lobe, warm amber lantern rim strips at the horizon,
 * and dark wet-stone ground bounce below.
 */
export function createNightReflectionEnvMap(pmremGen: THREE.PMREMGenerator): THREE.WebGLRenderTarget {
  const w = 512;
  const h = 256;
  const cvs = document.createElement('canvas');
  cvs.width = w;
  cvs.height = h;
  const ctx = cvs.getContext('2d')!;

  // Base vertical atmospheric gradient: zenith -> horizon -> wet ground bounce
  const vGrad = ctx.createLinearGradient(0, 0, 0, h);
  vGrad.addColorStop(0.0, '#040916');
  vGrad.addColorStop(0.28, '#0b1630');
  vGrad.addColorStop(0.47, '#1b2b4a');
  vGrad.addColorStop(0.51, '#3e2718');
  vGrad.addColorStop(0.56, '#141a26');
  vGrad.addColorStop(1.0, '#05080f');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, w, h);

  // Moonlight upper-sky specular lobe (adds crisp silver-blue sheen on roof tiles & water)
  const moonLobe = ctx.createRadialGradient(w * 0.62, h * 0.24, 4, w * 0.62, h * 0.24, w * 0.24);
  moonLobe.addColorStop(0, 'rgba(224, 242, 254, 0.55)');
  moonLobe.addColorStop(0.35, 'rgba(125, 211, 252, 0.22)');
  moonLobe.addColorStop(1, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = moonLobe;
  ctx.fillRect(0, 0, w, h);

  // Warm amber lantern horizon rim strips (wraps left/right edges cleanly for metal/puddles)
  const drawAmberBank = (cx: number, cy: number, rx: number, ry: number, alpha: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
    g.addColorStop(0, `rgba(255, 183, 77, ${alpha})`);
    g.addColorStop(0.45, `rgba(217, 119, 6, ${alpha * 0.42})`);
    g.addColorStop(1, 'rgba(217, 119, 6, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawAmberBank(w * 0.14, h * 0.51, 92, 24, 0.44);
  drawAmberBank(w * 0.48, h * 0.50, 74, 20, 0.32);
  drawAmberBank(w * 0.84, h * 0.51, 88, 22, 0.42);

  // Subtle jade/cyan chi reflection tint on lower-horizon water bounce
  const jadeLobe = ctx.createRadialGradient(w * 0.3, h * 0.58, 4, w * 0.3, h * 0.58, 110);
  jadeLobe.addColorStop(0, 'rgba(56, 189, 248, 0.16)');
  jadeLobe.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = jadeLobe;
  ctx.fillRect(0, h * 0.35, w, h * 0.45);

  const envTex = new THREE.CanvasTexture(cvs);
  envTex.colorSpace = THREE.SRGBColorSpace;
  envTex.mapping = THREE.EquirectangularReflectionMapping;
  envTex.needsUpdate = true;

  const rt = pmremGen.fromEquirectangular(envTex);
  envTex.dispose();
  return rt;
}

/**
 * Global camera-tracking gradient sky dome and multi-tinted starfield.
 * Replaces flat solid background fills with atmospheric sky-to-horizon depth
 * and crisp stars across dusk/night cycles and 755 AD Ancient East.
 */
export function createGlobalSkyAndStars(): GlobalSkyAndStars {
  const group = new THREE.Group();

  const uTopColor = { value: new THREE.Color(0x060b19) };
  const uHorizonColor = { value: new THREE.Color(0x13203b) };
  const uBottomColor = { value: new THREE.Color(0x04070e) };

  const skyGeo = new THREE.SphereGeometry(760, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    uniforms: {
      uTopColor,
      uHorizonColor,
      uBottomColor,
    },
    vertexShader: `
      varying vec3 vWorldDir;
      void main() {
        vWorldDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uBottomColor;
      varying vec3 vWorldDir;
      void main() {
        float h = vWorldDir.y;
        float upMix = smoothstep(0.0, 0.62, max(h, 0.0));
        float downMix = smoothstep(0.0, 0.35, max(-h, 0.0));
        vec3 col = mix(uHorizonColor, uTopColor, pow(upMix, 0.78));
        col = mix(col, uBottomColor, downMix);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });

  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -2;
  group.add(skyMesh);

  // 780 multi-tinted nocturnal stars on upper celestial shell
  const starCount = 780;
  const starPositions = new Float32Array(starCount * 3);
  const starColors = new Float32Array(starCount * 3);
  const tintPalette = [
    new THREE.Color(0xffffff),
    new THREE.Color(0xdbeafe),
    new THREE.Color(0xfef3c7),
    new THREE.Color(0xbae6fd),
    new THREE.Color(0xfde68a),
  ];

  for (let i = 0; i < starCount; i++) {
    // Deterministic Fibonacci-like distribution above horizon
    const u = ((i * 0.61803398875) % 1) * Math.PI * 2;
    const elev = 0.04 + Math.pow(((i * 0.38196601125) % 1), 0.72) * 0.94; // sin(phi)
    const cosPhi = Math.sqrt(Math.max(0, 1 - elev * elev));
    const r = 690 + (i % 7) * 4;
    starPositions[i * 3] = Math.cos(u) * cosPhi * r;
    starPositions[i * 3 + 1] = elev * r;
    starPositions[i * 3 + 2] = Math.sin(u) * cosPhi * r;

    const c = tintPalette[i % tintPalette.length];
    const bright = 0.45 + ((i * 19) % 11) * 0.055;
    starColors[i * 3] = c.r * bright;
    starColors[i * 3 + 1] = c.g * bright;
    starColors[i * 3 + 2] = c.b * bright;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));

  const starMat = new THREE.PointsMaterial({
    size: 2.2,
    vertexColors: true,
    transparent: true,
    opacity: 0.9,
    sizeAttenuation: false,
    fog: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.frustumCulled = false;
  starPoints.renderOrder = -1;
  group.add(starPoints);

  const scratchDark = new THREE.Color(0x03060d);

  return {
    group,
    update: (
      cameraPos: THREE.Vector3,
      skyColor: THREE.Color,
      horizonColor: THREE.Color,
      nightFactor: number
    ) => {
      group.position.copy(cameraPos);
      uTopColor.value.copy(skyColor).lerp(scratchDark, 0.22 * nightFactor);
      uHorizonColor.value.copy(horizonColor);
      uBottomColor.value.copy(horizonColor).multiplyScalar(0.35);

      const starAlpha = THREE.MathUtils.clamp((nightFactor - 0.35) / 0.55, 0, 1) * 0.92;
      starMat.opacity = starAlpha;
      starPoints.visible = starAlpha > 0.02;
    },
    dispose: () => {
      skyGeo.dispose();
      skyMat.dispose();
      starGeo.dispose();
      starMat.dispose();
    },
  };
}
