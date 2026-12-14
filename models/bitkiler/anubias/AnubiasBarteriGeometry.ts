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

function createRhizomePart(heightMult: number, baseTint: THREE.Color, tipTint: THREE.Color): BuiltPart {
  const segRadial = 10;
  const segLength = 10;
  const rhizomeHalfLen = 0.22 * Math.max(0.7, Math.min(1.15, heightMult));

  return createIndexedGridPart(segRadial, segLength, (u, v, pos, uv, col) => {
    const theta = u * Math.PI * 2;
    const t = v; // 0..1 rizom ekseni boyunca
    const x = THREE.MathUtils.lerp(-rhizomeHalfLen, rhizomeHalfLen, t);
    const nodeBulge = 1 + 0.14 * Math.sin(t * Math.PI * 5);
    const taper = 0.72 + 0.28 * Math.sin(t * Math.PI);
    const r = 0.042 * nodeBulge * taper * Math.max(0.75, Math.min(1.1, heightMult));

    const y = 0.044 + Math.sin(theta) * r;
    const z = Math.cos(theta) * r * 1.15 + Math.sin(t * Math.PI) * 0.025;

    pos.set(x, y, z);
    uv.set(t, u);
    col.copy(baseTint).lerp(tipTint, 0.55);
  });
}

function createBarteriLeafPart(
  leafIndex: number,
  leafCount: number,
  heightMult: number,
  droop: number,
  baseTint: THREE.Color,
  tipTint: THREE.Color
): BuiltPart {
  const tAlong = leafIndex / Math.max(1, leafCount - 1);
  const rhizomeSpan = 0.19 * Math.max(0.7, Math.min(1.15, heightMult));
  const anchorX = THREE.MathUtils.lerp(-rhizomeSpan, rhizomeSpan, tAlong);
  const anchorZ = Math.sin(tAlong * Math.PI) * 0.025 + ((leafIndex % 2 === 0 ? 1 : -1) * 0.018);
  const anchorY = 0.068;

  const sideSign = leafIndex % 2 === 0 ? 1 : -1;
  const yaw = sideSign * (0.45 + ((leafIndex * 0.61) % 0.7)) + (tAlong - 0.5) * 0.45;
  const tilt = THREE.MathUtils.degToRad(26 + ((leafIndex % 3) * 11)) + droop * 0.35;

  const petioleLen = (0.14 + (leafIndex % 3) * 0.045) * heightMult;
  const bladeLen = (0.34 + (leafIndex % 4) * 0.065) * heightMult;
  const maxHalfWidth = (0.095 + (leafIndex % 3) * 0.022) * heightMult;

  const segU = 8;
  const segV = 12;

  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);

  const leafColStart = baseTint.clone().lerp(tipTint, (1 - tAlong) * 0.25);
  const leafColEnd = tipTint.clone().lerp(baseTint, tAlong * 0.2);

  return createIndexedGridPart(segU, segV, (u, v, pos, uv, col) => {
    const s = u * 2 - 1; // -1..+1 enine
    const absS = Math.abs(s);

    const petioleRatio = 0.28;
    let reach = 0;
    let lift = 0;
    let halfWidth = 0;

    if (v < petioleRatio) {
      const pv = v / petioleRatio;
      reach = pv * petioleLen;
      lift = Math.sin(pv * Math.PI * 0.5) * petioleLen * 0.55;
      halfWidth = THREE.MathUtils.lerp(0.016, 0.012, pv) * Math.max(0.75, heightMult);
    } else {
      const bv = (v - petioleRatio) / (1 - petioleRatio); // 0..1 yaprak ayası
      reach = petioleLen + bv * bladeLen;

      // Kalın oval-mızrak form: tabanda yumuşak kavis, ~0.48'de geniş, uçta kısa sivri uca daralır
      const ovalProfile = Math.pow(Math.sin(Math.pow(bv, 0.85) * Math.PI), 0.72);
      halfWidth = Math.max(0.004, maxHalfWidth * ovalProfile);

      const arch = Math.sin(bv * Math.PI * 0.78) * bladeLen * 0.14;
      const tipDroop = Math.pow(bv, 2.2) * (0.07 + droop * 0.18) * heightMult;
      lift = petioleLen * 0.55 + arch - tipDroop;
    }

    // Derimsi yaprakta orta damar oluğu, yan damar kabartıları ve hafif kenar dalgası
    const midribGroove = -0.008 * Math.exp(-absS * 9) * Math.sin(v * Math.PI);
    const veinBump =
      0.0035 *
      Math.cos(absS * Math.PI * 4 - v * 2.4) *
      Math.sin(v * Math.PI) *
      (1 - Math.exp(-absS * 5));
    const edgeWave =
      Math.pow(absS, 2.4) *
      Math.sin(v * Math.PI * 4 + leafIndex * 1.3) *
      0.009 *
      Math.max(0.5, heightMult);

    const lateral = s * halfWidth;
    const yOffset = lift + midribGroove + veinBump + edgeWave;

    const forward = reach * Math.sin(tilt);
    const up = reach * Math.cos(tilt) + yOffset * 0.65;

    const rotX = forward * sinYaw + lateral * cosYaw;
    const rotZ = forward * cosYaw - lateral * sinYaw;

    pos.set(anchorX + rotX, anchorY + up, anchorZ + rotZ);
    uv.set(u, v);

    const veinTint = Math.exp(-absS * 11) * 0.1;
    col.copy(leafColStart).lerp(leafColEnd, v).offsetHSL(0, 0, veinTint);
  });
}

export function createAnubiasBarteriGeometry(options: PlantVisualOptions = {}): PlantBuiltAsset {
  const state: PlantLifecycleState = options.state ?? 'living';
  const droop = state === 'living' ? 0.14 : state === 'wilted' ? 0.65 : 1.02;
  const heightMult = state === 'living' ? 1.0 : state === 'wilted' ? 0.75 : 0.48;

  const primaryHex =
    options.colorOverride ??
    (state === 'living' ? '#248a46' : state === 'wilted' ? '#858038' : '#463625');

  const baseTint = new THREE.Color(primaryHex);
  const tipTint = baseTint.clone().offsetHSL(
    state === 'living' ? -0.02 : 0,
    state === 'living' ? 0.06 : -0.04,
    state === 'living' ? -0.08 : -0.12
  );

  const parts: BuiltPart[] = [];
  parts.push(createRhizomePart(heightMult, baseTint, tipTint));

  const leafCount = 9;
  for (let i = 0; i < leafCount; i++) {
    parts.push(createBarteriLeafPart(i, leafCount, heightMult, droop, baseTint, tipTint));
  }

  const geometry = mergeParts(parts);

  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: state === 'living' ? 0.36 : state === 'wilted' ? 0.68 : 0.92,
    metalness: 0.03,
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