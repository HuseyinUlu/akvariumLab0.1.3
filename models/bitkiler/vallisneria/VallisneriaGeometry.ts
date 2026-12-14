import * as THREE from 'three';
import { PlantBuiltAsset, PlantLifecycleState, PlantVisualOptions } from '../anubias/AnubiasGeometry';

interface BuiltPart {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  count: number;
}

interface RibbonSpec {
  originX: number;
  originZ: number;
  originY: number;
  azimuth: number;
  length: number;
  maxHalfWidth: number;
  leanDeg: number;
  twistRad: number;
  waveFreq: number;
  waveAmp: number;
  phase: number;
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

function createVallisneriaBasePart(
  heightMult: number,
  baseTint: THREE.Color,
  tipTint: THREE.Color
): BuiltPart {
  const segR = 10;
  const segH = 3;
  const baseH = 0.045 * Math.max(0.7, Math.min(1.15, heightMult));

  return createIndexedGridPart(segR, segH, (u, v, pos, uv, col) => {
    const theta = u * Math.PI * 2;
    const t = v;
    const radius = THREE.MathUtils.lerp(0.032, 0.068, Math.pow(t, 0.7)) * (1 + 0.06 * Math.sin(theta * 5));
    const y = 0.005 + t * baseH;

    pos.set(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
    uv.set(u, v * 0.15);
    col.copy(baseTint).lerp(tipTint, t * 0.35);
  });
}

function createVallisneriaRibbonPart(
  spec: RibbonSpec,
  droop: number,
  baseTint: THREE.Color,
  tipTint: THREE.Color
): BuiltPart {
  const segU = 5;
  const segV = 16;

  const cosA = Math.cos(spec.azimuth);
  const sinA = Math.sin(spec.azimuth);
  const leanRad = THREE.MathUtils.degToRad(spec.leanDeg) + droop * 0.28;

  const startCol = baseTint.clone().offsetHSL(0, -0.04, -0.06);
  const endCol = tipTint.clone().offsetHSL(0.015, 0.05, 0.04);

  return createIndexedGridPart(segU, segV, (u, v, pos, uv, col) => {
    const s = u * 2 - 1; // -1..+1 şerit eni
    const absS = Math.abs(s);

    // Vallisneria şerit profili: neredeyse sabit dar genişlik, sadece uçta yumuşak daralma
    const tipTaper = v < 0.8 ? 1.0 : Math.max(0.08, Math.cos(((v - 0.8) / 0.2) * Math.PI * 0.46));
    const baseFlare = 0.88 + 0.12 * Math.sin(Math.min(1, v * 4) * Math.PI * 0.5);
    const halfWidth = Math.max(0.002, spec.maxHalfWidth * baseFlare * tipTaper);

    // Uzun šerit yukarı yükselir, üst kısımda doğal akıntıyla kavislenir ve yataya yaklaşır
    const archCurve = Math.sin(v * Math.PI * 0.52) * spec.length * 0.86;
    const surfaceBend = Math.pow(v, 2.35) * (0.14 + droop * 0.24) * spec.length;
    const upDist = Math.max(0, archCurve - surfaceBend);

    const outDist =
      v * spec.length * Math.sin(leanRad) +
      Math.pow(v, 1.85) * (0.16 + droop * 0.26) * spec.length;

    const lateralWave =
      Math.sin(v * Math.PI * spec.waveFreq + spec.phase) * spec.waveAmp * Math.pow(v, 0.85);

    // Boyuna ince damar oluğu ve hafif oluklu kesit
    const ribGroove = -0.0022 * Math.exp(-absS * 10) * Math.sin(v * Math.PI);
    const cupSection = Math.pow(absS, 1.7) * 0.0025;

    const rawLat = s * halfWidth;
    const rawVert = ribGroove + cupSection;

    // Şerit boyunca doğal burgulu burulma (spiral/undulate ribbon twist)
    const twist = spec.twistRad * Math.pow(v, 1.25);
    const cosT = Math.cos(twist);
    const sinT = Math.sin(twist);

    const twistedLat = rawLat * cosT - rawVert * sinT + lateralWave;
    const twistedVert = rawLat * sinT + rawVert * cosT;

    const localForward = outDist - twistedVert * Math.cos(leanRad) * 0.25;
    const localY = spec.originY + upDist + twistedVert * Math.sin(leanRad) * 0.85 + twistedVert * 0.45;

    const worldX = spec.originX + localForward * cosA - twistedLat * sinA;
    const worldZ = spec.originZ + localForward * sinA + twistedLat * cosA;

    pos.set(worldX, Math.max(0.004, localY), worldZ);
    uv.set(u, v);

    const veinTint = Math.exp(-absS * 12) * 0.07;
    col.copy(startCol).lerp(endCol, v).offsetHSL(0, 0, veinTint);
  });
}

export function createVallisneriaGeometry(options: PlantVisualOptions = {}): PlantBuiltAsset {
  const state: PlantLifecycleState = options.state ?? 'living';
  const droop = state === 'living' ? 0.14 : state === 'wilted' ? 0.65 : 1.04;
  const heightMult = state === 'living' ? 1.0 : state === 'wilted' ? 0.76 : 0.48;

  const primaryHex =
    options.colorOverride ??
    (state === 'living' ? '#339c49' : state === 'wilted' ? '#8c863a' : '#4a3825');

  const baseTint = new THREE.Color(primaryHex);
  const tipTint = baseTint.clone().offsetHSL(
    state === 'living' ? 0.02 : 0,
    state === 'living' ? 0.08 : -0.04,
    state === 'living' ? 0.08 : -0.09
  );

  const ribbonCount = 15;
  const ribbons: RibbonSpec[] = [];

  for (let i = 0; i < ribbonCount; i++) {
    const t = i / Math.max(1, ribbonCount - 1); // 0: iç/kısa yapraklar, 1: dış/uzun şeritler
    const azimuth = i * 2.3999632 + (i % 2) * 0.12;
    const radiusOffset = THREE.MathUtils.lerp(0.012, 0.052, Math.pow(t, 0.75));
    const originX = Math.cos(azimuth) * radiusOffset;
    const originZ = Math.sin(azimuth) * radiusOffset;
    const originY = THREE.MathUtils.lerp(0.036, 0.016, t) * Math.max(0.7, heightMult);

    const length =
      THREE.MathUtils.lerp(0.68, 1.38, Math.pow(t, 0.85)) *
      (0.92 + (i % 3) * 0.06) *
      heightMult;
    const maxHalfWidth =
      THREE.MathUtils.lerp(0.016, 0.025, t) *
      (0.92 + (i % 2) * 0.12) *
      Math.max(0.7, heightMult);
    const leanDeg = THREE.MathUtils.lerp(8, 34, Math.pow(t, 0.9)) + ((i % 3) - 1) * 4;
    const twistRad = ((i % 2 === 0 ? 1 : -1) * (0.45 + (i % 4) * 0.25)) * t;
    const waveFreq = 1.6 + (i % 3) * 0.45;
    const waveAmp = THREE.MathUtils.lerp(0.018, 0.055, t) * Math.max(0.6, heightMult);

    ribbons.push({
      originX,
      originZ,
      originY,
      azimuth,
      length,
      maxHalfWidth,
      leanDeg,
      twistRad,
      waveFreq,
      waveAmp,
      phase: i * 0.85,
    });
  }

  const parts: BuiltPart[] = [createVallisneriaBasePart(heightMult, baseTint, tipTint)];
  for (const spec of ribbons) {
    parts.push(createVallisneriaRibbonPart(spec, droop, baseTint, tipTint));
  }

  const geometry = mergeParts(parts);

  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: state === 'living' ? 0.36 : state === 'wilted' ? 0.7 : 0.93,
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