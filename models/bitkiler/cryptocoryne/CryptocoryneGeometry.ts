import * as THREE from 'three';
import { PlantBuiltAsset, PlantLifecycleState, PlantVisualOptions } from '../anubias/AnubiasGeometry';

interface BuiltPart {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  count: number;
}

function createIndexedGridPart(
  segmentsU: number,
  segmentsV: number,
  evalPoint: (u: number, v: number, targetPos: THREE.Vector3, targetUv: THREE.Vector2, targetColor: THREE.Color) => void
): BuiltPart {
  const cols = segmentsU + 1;
  const rows = segmentsV + 1;
  const vertexCount = cols * rows;

  const gridPos = new Float32Array(vertexCount * 3);
  const gridUv = new Float32Array(vertexCount * 2);
  const gridCol = new Float32Array(vertexCount * 3);

  const p = new THREE.Vector3();
  const uv = new THREE.Vector2();
  const col = new THREE.Color();

  for (let iv = 0; iv < rows; iv++) {
    const v = iv / segmentsV;
    for (let iu = 0; iu < cols; iu++) {
      const u = iu / segmentsU;
      const idx = iv * cols + iu;
      evalPoint(u, v, p, uv, col);
      gridPos[idx * 3] = p.x;
      gridPos[idx * 3 + 1] = Math.max(0.004, p.y);
      gridPos[idx * 3 + 2] = p.z;
      gridUv[idx * 2] = uv.x;
      gridUv[idx * 2 + 1] = uv.y;
      gridCol[idx * 3] = col.r;
      gridCol[idx * 3 + 1] = col.g;
      gridCol[idx * 3 + 2] = col.b;
    }
  }

  const triCount = segmentsU * segmentsV * 2;
  const outVertCount = triCount * 3;
  const positions = new Float32Array(outVertCount * 3);
  const normals = new Float32Array(outVertCount * 3);
  const uvs = new Float32Array(outVertCount * 2);
  const colors = new Float32Array(outVertCount * 3);

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const cb = new THREE.Vector3();
  const ab = new THREE.Vector3();

  let ptr = 0;
  const pushTri = (i0: number, i1: number, i2: number) => {
    a.fromArray(gridPos, i0 * 3);
    b.fromArray(gridPos, i1 * 3);
    c.fromArray(gridPos, i2 * 3);

    cb.subVectors(c, b);
    ab.subVectors(a, b);
    cb.cross(ab);
    if (cb.lengthSq() > 1e-10) {
      cb.normalize();
    } else {
      cb.set(0, 1, 0);
    }

    const triIndices = [i0, i1, i2];
    for (let k = 0; k < 3; k++) {
      const vi = triIndices[k];
      positions[ptr * 3] = gridPos[vi * 3];
      positions[ptr * 3 + 1] = gridPos[vi * 3 + 1];
      positions[ptr * 3 + 2] = gridPos[vi * 3 + 2];

      normals[ptr * 3] = cb.x;
      normals[ptr * 3 + 1] = cb.y;
      normals[ptr * 3 + 2] = cb.z;

      uvs[ptr * 2] = gridUv[vi * 2];
      uvs[ptr * 2 + 1] = gridUv[vi * 2 + 1];

      colors[ptr * 3] = gridCol[vi * 3];
      colors[ptr * 3 + 1] = gridCol[vi * 3 + 1];
      colors[ptr * 3 + 2] = gridCol[vi * 3 + 2];
      ptr++;
    }
  };

  for (let iv = 0; iv < segmentsV; iv++) {
    for (let iu = 0; iu < segmentsU; iu++) {
      const i0 = iv * cols + iu;
      const i1 = i0 + 1;
      const i2 = (iv + 1) * cols + iu;
      const i3 = i2 + 1;
      pushTri(i0, i2, i1);
      pushTri(i1, i2, i3);
    }
  }

  return { positions, normals, uvs, colors, count: outVertCount };
}

function mergeParts(parts: BuiltPart[]): THREE.BufferGeometry {
  let totalVerts = 0;
  for (const part of parts) totalVerts += part.count;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const colors = new Float32Array(totalVerts * 3);

  let offset = 0;
  for (const part of parts) {
    positions.set(part.positions, offset * 3);
    normals.set(part.normals, offset * 3);
    uvs.set(part.uvs, offset * 2);
    colors.set(part.colors, offset * 3);
    offset += part.count;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeBoundingSphere();
  return geometry;
}

function createCryptoCrownPart(heightMult: number, baseTint: THREE.Color, tipTint: THREE.Color): BuiltPart {
  const segR = 10;
  const segH = 3;
  const crownH = 0.065 * Math.max(0.7, Math.min(1.15, heightMult));

  return createIndexedGridPart(segR, segH, (u, v, pos, uv, col) => {
    const theta = u * Math.PI * 2;
    const t = v;
    const radius = THREE.MathUtils.lerp(0.036, 0.085, Math.pow(t, 0.75)) * (1 + 0.05 * Math.sin(theta * 4));
    const y = 0.005 + t * crownH;

    pos.set(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
    uv.set(u, v * 0.2);
    col.copy(baseTint).lerp(tipTint, t * 0.4);
  });
}

function createCryptoLeafPart(
  leafIndex: number,
  leafCount: number,
  heightMult: number,
  droop: number,
  baseTint: THREE.Color,
  tipTint: THREE.Color
): BuiltPart {
  const layerT = leafIndex / Math.max(1, leafCount - 1); // 0: iç dik, 1: dış kavisli
  const azimuth = leafIndex * 2.3999632 + (leafIndex % 2) * 0.14;

  const baseTiltDeg =
    layerT < 0.35
      ? THREE.MathUtils.lerp(18, 34, layerT / 0.35)
      : layerT < 0.75
      ? THREE.MathUtils.lerp(36, 58, (layerT - 0.35) / 0.4)
      : THREE.MathUtils.lerp(60, 78, (layerT - 0.75) / 0.25);

  const tiltRad = THREE.MathUtils.degToRad(baseTiltDeg) + droop * THREE.MathUtils.lerp(0.15, 0.42, layerT);

  const petioleLen = THREE.MathUtils.lerp(0.09, 0.22, layerT) * heightMult;
  const bladeLen = THREE.MathUtils.lerp(0.32, 0.64, Math.pow(layerT, 0.85)) * heightMult;
  const maxHalfWidth = THREE.MathUtils.lerp(0.048, 0.092, Math.pow(layerT, 0.8)) * heightMult;

  const crownOriginY = THREE.MathUtils.lerp(0.042, 0.018, layerT) * Math.max(0.7, heightMult);
  const crownOriginR = THREE.MathUtils.lerp(0.018, 0.062, layerT);

  const segU = 8;
  const segV = 13;

  const cosA = Math.cos(azimuth);
  const sinA = Math.sin(azimuth);

  const leafStartCol = baseTint.clone().lerp(tipTint, layerT * 0.35);
  const leafEndCol = tipTint.clone().lerp(baseTint, (1 - layerT) * 0.2);

  return createIndexedGridPart(segU, segV, (u, v, pos, uv, col) => {
    const s = u * 2 - 1;
    const absS = Math.abs(s);

    const petioleRatio = 0.28;
    let reach = 0;
    let lift = 0;
    let halfWidth = 0;

    if (v < petioleRatio) {
      const pv = v / petioleRatio;
      reach = pv * petioleLen;
      lift = Math.sin(pv * Math.PI * 0.5) * petioleLen * 0.38;
      halfWidth = THREE.MathUtils.lerp(0.014, 0.01, pv) * Math.max(0.75, heightMult);
    } else {
      const bv = (v - petioleRatio) / (1 - petioleRatio);
      reach = petioleLen + bv * bladeLen;

      // Mızrak-eliptik yaprak ayası: ~0.45'te geniş, uçta sivrilir
      const bladeProfile = Math.pow(Math.sin(Math.pow(bv, 0.8) * Math.PI), 0.78);
      halfWidth = Math.max(0.0025, maxHalfWidth * bladeProfile);

      const arch = Math.sin(bv * Math.PI * 0.74) * bladeLen * 0.15;
      const tipDroop = Math.pow(bv, 2.2) * (0.08 + droop * 0.2) * heightMult;
      lift = petioleLen * 0.38 + arch - tipDroop;
    }

    // Orta damar oluğu + Cryptocoryne kabarcıklı/dalgalı (bullate/undulate) doku + kenar dalgası
    const midribGroove = -0.008 * Math.exp(-absS * 9.5) * Math.sin(v * Math.PI);
    const bullateRelief =
      0.006 *
      Math.sin(absS * Math.PI * 4.5 + leafIndex * 0.7) *
      Math.sin(v * Math.PI * 6.5) *
      Math.sin(v * Math.PI) *
      Math.max(0.55, heightMult);
    const edgeUndulation =
      Math.pow(absS, 2.2) *
      Math.sin(v * Math.PI * 5.5 + leafIndex * 1.4) *
      0.011 *
      Math.max(0.5, heightMult);

    const lateral = s * halfWidth;
    const verticalOffset = lift + midribGroove + bullateRelief + edgeUndulation;

    const localForward = crownOriginR + reach * Math.sin(tiltRad) - verticalOffset * Math.cos(tiltRad) * 0.3;
    const localY = crownOriginY + reach * Math.cos(tiltRad) + verticalOffset * Math.sin(tiltRad) * 0.85;

    const worldX = localForward * cosA - lateral * sinA;
    const worldZ = localForward * sinA + lateral * cosA;
    const worldY = Math.max(0.004, localY);

    pos.set(worldX, worldY, worldZ);
    uv.set(u, v);

    const veinHighlight = Math.exp(-absS * 11) * 0.11;
    col.copy(leafStartCol).lerp(leafEndCol, v).offsetHSL(0, 0, veinHighlight);
  });
}

export function createCryptocoryneGeometry(options: PlantVisualOptions = {}): PlantBuiltAsset {
  const state: PlantLifecycleState = options.state ?? 'living';
  const droop = state === 'living' ? 0.15 : state === 'wilted' ? 0.68 : 1.04;
  const heightMult = state === 'living' ? 1.0 : state === 'wilted' ? 0.74 : 0.48;

  const primaryHex =
    options.colorOverride ??
    (state === 'living' ? '#2c964e' : state === 'wilted' ? '#8c843a' : '#493725');

  const baseTint = new THREE.Color(primaryHex);
  const tipTint = baseTint.clone().offsetHSL(
    state === 'living' ? -0.02 : 0,
    state === 'living' ? 0.07 : -0.04,
    state === 'living' ? -0.08 : -0.12
  );

  const parts: BuiltPart[] = [];
  parts.push(createCryptoCrownPart(heightMult, baseTint, tipTint));

  const leafCount = 16;
  for (let i = 0; i < leafCount; i++) {
    parts.push(createCryptoLeafPart(i, leafCount, heightMult, droop, baseTint, tipTint));
  }

  const geometry = mergeParts(parts);

  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: state === 'living' ? 0.38 : state === 'wilted' ? 0.7 : 0.93,
    metalness: 0.02,
    side: THREE.DoubleSide,
    transparent: state === 'dead',
    opacity: state === 'dead' ? 0.74 : 1.0,
  });

  return {
    geometry,
    material,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}