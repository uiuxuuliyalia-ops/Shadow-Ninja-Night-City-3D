import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Remaps BoxGeometry UVs into uniform world-space tiling so large stone plazas,
 * bridges, steps, and retaining embankments never stretch their masonry textures.
 */
export function applyWorldBoxUvs(
  geo: THREE.BufferGeometry,
  w: number,
  h: number,
  d: number,
  tileSize = 3.2
): THREE.BufferGeometry {
  const posAttr = geo.getAttribute('position') as THREE.BufferAttribute | undefined;
  const normAttr = geo.getAttribute('normal') as THREE.BufferAttribute | undefined;
  const uvAttr = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!posAttr || !normAttr || !uvAttr) return geo;

  for (let i = 0; i < posAttr.count; i++) {
    const nx = Math.abs(normAttr.getX(i));
    const ny = Math.abs(normAttr.getY(i));
    const x = posAttr.getX(i) + w * 0.5;
    const y = posAttr.getY(i) + h * 0.5;
    const z = posAttr.getZ(i) + d * 0.5;

    if (ny >= 0.7) {
      uvAttr.setXY(i, x / tileSize, z / tileSize);
    } else if (nx >= 0.7) {
      uvAttr.setXY(i, z / tileSize, y / tileSize);
    } else {
      uvAttr.setXY(i, x / tileSize, y / tileSize);
    }
  }
  uvAttr.needsUpdate = true;
  return geo;
}

/**
 * Remaps [0..1] UVs onto a specific sub-rectangle of an illustrated 2x2 or NxN atlas.
 */
export function setUvRect(
  geo: THREE.BufferGeometry,
  u0: number,
  v0: number,
  u1: number,
  v1: number
): THREE.BufferGeometry {
  const uvAttr = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
  if (!uvAttr) return geo;
  for (let i = 0; i < uvAttr.count; i++) {
    const u = uvAttr.getX(i);
    const v = uvAttr.getY(i);
    uvAttr.setXY(i, THREE.MathUtils.lerp(u0, u1, u), THREE.MathUtils.lerp(v0, v1, v));
  }
  uvAttr.needsUpdate = true;
  return geo;
}

const _scratchColor = new THREE.Color();

function applyVertexColor(geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const nonIndexed = geo.index ? geo.toNonIndexed() : geo;
  if (nonIndexed !== geo) geo.dispose();

  const count = nonIndexed.getAttribute('position').count;
  const colors = new Float32Array(count * 3);
  _scratchColor.setHex(hex);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = _scratchColor.r;
    colors[i * 3 + 1] = _scratchColor.g;
    colors[i * 3 + 2] = _scratchColor.b;
  }
  nonIndexed.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (!nonIndexed.getAttribute('normal')) {
    nonIndexed.computeVertexNormals();
  }
  return nonIndexed;
}

export function createPartBox(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  colorHex: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rx !== 0) g.rotateX(rx);
  if (ry !== 0) g.rotateY(ry);
  if (rz !== 0) g.rotateZ(rz);
  g.translate(x, y, z);
  return applyVertexColor(g, colorHex);
}

export function createPartCyl(
  rt: number,
  rb: number,
  h: number,
  seg: number,
  x: number,
  y: number,
  z: number,
  colorHex: number,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  if (rx !== 0) g.rotateX(rx);
  if (ry !== 0) g.rotateY(ry);
  if (rz !== 0) g.rotateZ(rz);
  g.translate(x, y, z);
  return applyVertexColor(g, colorHex);
}

export function mergeVertexColoredParts(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    return applyVertexColor(new THREE.BoxGeometry(0.1, 0.1, 0.1), 0xffffff);
  }
  merged.computeBoundingSphere();
  return merged;
}

/**
 * Multi-stepped 755 AD Kumimono (Masugumi) under-eave bracket cluster:
 * Daito cedar bearing block + stepped crimson Hijiki cross-arms + Makito blocks + bronze cap pin.
 * 11 sculpted architectural sub-parts merged into a single instanced-ready geometry.
 */
export function createKumimonoClusterGeo(): THREE.BufferGeometry {
  const darkCedar = 0x3b2416;
  const richCedar = 0x523420;
  const crimson = 0x991b1b;
  const gold = 0xd99b26;

  const parts: THREE.BufferGeometry[] = [
    // Lower Daito bearing block
    createPartBox(0.46, 0.2, 0.46, 0, -0.34, 0, darkCedar),
    // Lower cross Hijiki arm (X & Z)
    createPartBox(0.92, 0.16, 0.24, 0, -0.18, 0, crimson),
    createPartBox(0.24, 0.16, 0.92, 0, -0.18, 0, crimson),
    // 4 Makito small bearing blocks atop lower arm
    createPartBox(0.2, 0.14, 0.2, -0.34, -0.04, 0, richCedar),
    createPartBox(0.2, 0.14, 0.2, 0.34, -0.04, 0, richCedar),
    createPartBox(0.2, 0.14, 0.2, 0, -0.04, -0.34, richCedar),
    createPartBox(0.2, 0.14, 0.2, 0, -0.04, 0.34, richCedar),
    // Upper cantilevered eave beam & gold ornamental cap pin
    createPartBox(1.16, 0.16, 0.28, 0, 0.1, 0, darkCedar),
    createPartBox(0.28, 0.16, 1.16, 0, 0.1, 0, darkCedar),
    createPartBox(0.32, 0.12, 0.32, 0, 0.22, 0, gold),
  ];
  return mergeVertexColoredParts(parts);
}

/**
 * Carved timber Ranma transom lattice screen with Kumiko muntins and central bronze crest.
 */
export function createRanmaLatticeGeo(width = 3.2, height = 0.62): THREE.BufferGeometry {
  const frameCol = 0x2f1c11;
  const slatCol = 0x5c3a24;
  const crestCol = 0xc98a22;

  const parts: THREE.BufferGeometry[] = [
    // Outer frame (top, bottom, left, right)
    createPartBox(width, 0.08, 0.12, 0, height * 0.5 - 0.04, 0, frameCol),
    createPartBox(width, 0.08, 0.12, 0, -height * 0.5 + 0.04, 0, frameCol),
    createPartBox(0.1, height, 0.12, -width * 0.5 + 0.05, 0, 0, frameCol),
    createPartBox(0.1, height, 0.12, width * 0.5 - 0.05, 0, 0, frameCol),
    // Horizontal inner rail
    createPartBox(width - 0.16, 0.045, 0.07, 0, 0, 0, slatCol),
  ];

  const cols = Math.max(4, Math.round(width / 0.45));
  for (let i = 1; i < cols; i++) {
    const x = -width * 0.5 + (i / cols) * width;
    parts.push(createPartBox(0.045, height - 0.1, 0.07, x, 0, 0, slatCol));
  }

  // Central carved lotus/diamond medallion
  parts.push(createPartBox(0.28, 0.28, 0.09, 0, 0, 0, crestCol, 0, 0, Math.PI / 4));
  return mergeVertexColoredParts(parts);
}

/**
 * Heavy 755 AD Fortress Gate leaf with recessed cedar planks, forged iron straps, and boss rivets.
 */
export function createFortressGateLeafGeo(w = 0.48, h = 7.0, d = 2.6): THREE.BufferGeometry {
  const timberDark = 0x301d12;
  const timberMid = 0x452a1b;
  const iron = 0x1e242d;
  const bronze = 0xb47b1e;

  const parts: THREE.BufferGeometry[] = [
    createPartBox(w, h, d, 0, 0, 0, timberDark),
  ];

  // Vertical plank ribs
  for (let pz = -d * 0.36; pz <= d * 0.36 + 0.05; pz += d * 0.24) {
    parts.push(createPartBox(w + 0.05, h - 0.18, 0.14, 0, 0, pz, timberMid));
  }

  // 3 Forged-iron reinforcement bands + boss rivets on both sides
  for (const ry of [-h * 0.34, 0, h * 0.34]) {
    parts.push(createPartBox(w + 0.08, 0.28, d + 0.04, 0, ry, 0, iron));
    for (let rz = -d * 0.38; rz <= d * 0.38 + 0.05; rz += d * 0.25) {
      parts.push(createPartCyl(0.06, 0.075, w + 0.14, 6, 0, ry, rz, bronze, 0, 0, Math.PI / 2));
    }
  }

  return mergeVertexColoredParts(parts);
}
