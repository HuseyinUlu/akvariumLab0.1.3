import * as THREE from 'three';
import { PlantBuiltAsset, PlantLifecycleState, PlantVisualOptions } from '../anubias/AnubiasGeometry';

interface BuiltPart {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  count: number;
}

interface MossStrandSpec {
  originX: number;
  originZ: number;
  originY: number;
  azimuth: number;
  length: number;
  maxHalfWidth: number;
  riseBias: number;
  lean: number;
  twist: number;
  phase: number;
  hueShift: number;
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

/** Deterministik bir rastgelelik kaynağı: model her yüklendiğinde aynı görünür. */
function mulberry32(seed: number): () => number {
  let value = seed >>> 0;

  return () => {
    value += 0x6d2b79f5;
    let result = Math.imul(value ^ (value >>> 15), 1 | value);
    result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Java Moss'un taban boyunca yayılan ince rizoid/sürünücü gövdeleri.
 */
function createJavaMossRunnerPart(
  azimuth: number,
  radius: number,
  heightMult: number,
  runnerTint: THREE.Color
): BuiltPart {
  const segU = 6;
  const segV = 10;
  const safeHeight = Math.max(0.65, Math.min(1.15, heightMult));

  return createIndexedGridPart(segU, segV, (u, v, pos, uv, col) => {
    const theta = u * Math.PI * 2;
    const t = v;
    const tubeRadius = (0.014 + Math.sin(t * Math.PI) * 0.005) * safeHeight * 0.7;
    const distance = radius * t;
    const wobble = Math.sin(t * Math.PI * 2.6 + azimuth) * 0.018;

    const centerX = Math.cos(azimuth) * distance + Math.cos(azimuth + 1.3) * wobble;
    const centerZ = Math.sin(azimuth) * distance + Math.sin(azimuth + 1.3) * wobble;
    const centerY = 0.012 + Math.sin(t * Math.PI) * 0.012 + (1 - t) * 0.004;

    pos.set(
      centerX + Math.cos(theta) * tubeRadius,
      centerY + Math.sin(theta) * tubeRadius * 0.65,
      centerZ + Math.sin(theta) * tubeRadius
    );
    uv.set(u, v);
    col.copy(runnerTint).offsetHSL(0, 0, Math.sin(t * Math.PI) * 0.05);
  });
}

/**
 * Tek bir minik Java Moss yaprakçığı. Yaprak kısa, mızrak biçimli ve hafif
 * kıvrıktır; çok sayıda yaprakçık bir araya gelerek yastık/çalı görünümü kurar.
 */
function createJavaMossStrandPart(
  spec: MossStrandSpec,
  droop: number,
  baseTint: THREE.Color,
  tipTint: THREE.Color
): BuiltPart {
  const segU = 3;
  const segV = 6;
  const cosA = Math.cos(spec.azimuth);
  const sinA = Math.sin(spec.azimuth);

  const startCol = baseTint.clone().offsetHSL(spec.hueShift, -0.03, -0.06);
  const endCol = tipTint.clone().offsetHSL(spec.hueShift, 0.02, 0.03);

  return createIndexedGridPart(segU, segV, (u, v, pos, uv, col) => {
    const s = u * 2 - 1;
    const absS = Math.abs(s);

    // Küçük mızrak profili: tabanda çok dar, ortada hafif geniş, uçta sivri.
    const lanceolate = Math.pow(Math.sin(Math.pow(v, 0.72) * Math.PI), 0.58);
    const halfWidth = Math.max(0.0012, spec.maxHalfWidth * lanceolate);

    // Yaprak önce yükselir, sonra dışa doğru kıvrılır. droop arttıkça yatar.
    const rise =
      Math.sin(v * Math.PI * (0.44 + spec.riseBias * 0.2)) *
      spec.length *
      (0.82 - droop * 0.3);
    const lean =
      Math.pow(v, 1.3) *
      spec.length *
      (0.2 + spec.lean * 0.42 + droop * 0.34);
    const ripple =
      Math.sin(v * Math.PI * 2.2 + spec.phase) * 0.009 * v * (1 + droop * 0.4);

    const lateral = s * halfWidth;
    const cup = Math.pow(absS, 1.6) * 0.0034 * (1 - v * 0.35);
    const side = lateral * Math.cos(spec.twist) - cup * Math.sin(spec.twist);
    const vertical = lateral * Math.sin(spec.twist) + cup * Math.cos(spec.twist);

    const outward = lean + ripple;

    pos.set(
      spec.originX + cosA * outward - sinA * side,
      spec.originY + rise + vertical,
      spec.originZ + sinA * outward + cosA * side
    );
    uv.set(u, v);

    col.copy(startCol).lerp(endCol, Math.pow(v, 0.8));
    // Hafif koyu orta damar, yaprakçıklara derinlik verir.
    col.offsetHSL(0, 0.02, -0.04 * Math.exp(-absS * 8));
  });
}

export function createJavaMossGeometry(options: PlantVisualOptions = {}): PlantBuiltAsset {
  const state: PlantLifecycleState = options.state ?? 'living';
  const droop = state === 'living' ? 0.12 : state === 'wilted' ? 0.62 : 1.0;
  const heightMult = state === 'living' ? 1.0 : state === 'wilted' ? 0.78 : 0.5;

  const primaryHex =
    options.colorOverride ??
    (state === 'living' ? '#2f8f3f' : state === 'wilted' ? '#7d7a35' : '#443225');

  const baseTint = new THREE.Color(primaryHex);
  const tipTint = baseTint.clone().offsetHSL(
    state === 'living' ? 0.025 : 0,
    state === 'living' ? 0.1 : -0.03,
    state === 'living' ? 0.09 : -0.09
  );
  const runnerTint = new THREE.Color(
    state === 'living' ? '#3f5a2b' : state === 'wilted' ? '#5d5127' : '#33261c'
  );

  const random = mulberry32(0x4a415641);
  const parts: BuiltPart[] = [];

  // Taban boyunca yayılan sürünücü gövdeler.
  const runnerCount = 5;
  for (let i = 0; i < runnerCount; i++) {
    const azimuth = i * 1.2566 + 0.4;
    const radius = (0.18 + (i % 3) * 0.035) * Math.max(0.7, heightMult);
    parts.push(createJavaMossRunnerPart(azimuth, radius, heightMult, runnerTint));
  }

  // Birbirine yakın kümeler hâlinde minik yaprakçıklar.
  const clusterCount = 24;
  const strands: MossStrandSpec[] = [];

  for (let cluster = 0; cluster < clusterCount; cluster++) {
    const clusterAngle = cluster * 2.3999632 + (cluster % 2) * 0.17;
    const clusterRadius = Math.pow(random(), 0.72) * 0.25;
    const centerX = Math.cos(clusterAngle) * clusterRadius;
    const centerZ = Math.sin(clusterAngle) * clusterRadius;
    const centerY =
      (0.018 + (1 - clusterRadius / 0.26) * 0.055 + random() * 0.02) *
      Math.max(0.7, Math.min(1.12, heightMult));

    const perCluster = 5 + (cluster % 3);
    for (let leaf = 0; leaf < perCluster; leaf++) {
      const azimuth =
        clusterAngle + leaf * 1.7 + random() * 0.9 + (leaf % 2) * Math.PI;
      const localRadius = random() * 0.035;
      const leafLength =
        (0.09 + random() * 0.1) * (0.94 + (leaf % 3) * 0.05) * heightMult;

      strands.push({
        originX: centerX + Math.cos(azimuth) * localRadius,
        originZ: centerZ + Math.sin(azimuth) * localRadius,
        originY: centerY + random() * 0.012,
        azimuth,
        length: leafLength,
        maxHalfWidth: (0.009 + random() * 0.008) * Math.max(0.72, heightMult),
        riseBias: random() * 0.16,
        lean: 0.2 + random() * 0.85,
        twist: (random() * 2 - 1) * 0.45,
        phase: random() * Math.PI * 2,
        hueShift: (random() * 2 - 1) * 0.018,
      });
    }
  }

  // Dış çepere doğru yatık, daha uzun sürgünler: yastık görünümünü tamamlar.
  const fringeCount = 36;
  for (let i = 0; i < fringeCount; i++) {
    const azimuth = i * 2.3999632 + 0.9;
    const radius = 0.2 + random() * 0.09;
    const originX = Math.cos(azimuth) * radius;
    const originZ = Math.sin(azimuth) * radius;
    const originY = (0.02 + random() * 0.03) * Math.max(0.72, heightMult);

    strands.push({
      originX,
      originZ,
      originY,
      azimuth,
      length: (0.1 + random() * 0.09) * heightMult,
      maxHalfWidth: (0.008 + random() * 0.006) * Math.max(0.72, heightMult),
      riseBias: random() * 0.08,
      lean: 0.75 + random() * 0.7,
      twist: (random() * 2 - 1) * 0.5,
      phase: random() * Math.PI * 2,
      hueShift: (random() * 2 - 1) * 0.02,
    });
  }

  for (const spec of strands) {
    parts.push(createJavaMossStrandPart(spec, droop, baseTint, tipTint));
  }

  const geometry = mergeParts(parts);

  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: state === 'living' ? 0.52 : state === 'wilted' ? 0.76 : 0.94,
    metalness: 0.02,
    side: THREE.DoubleSide,
    transparent: state === 'dead',
    opacity: state === 'dead' ? 0.72 : 1.0,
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
