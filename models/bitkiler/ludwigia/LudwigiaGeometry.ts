import * as THREE from 'three';
import { PlantBuiltAsset, PlantLifecycleState, PlantVisualOptions } from '../anubias/AnubiasGeometry';

interface BuiltPart {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  count: number;
}

interface StemSpec {
  baseX: number;
  baseZ: number;
  leanX: number;
  leanZ: number;
  height: number;
  nodeCount: number;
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

function evalStemPoint(spec: StemSpec, t: number, droop: number, out: THREE.Vector3): THREE.Vector3 {
  const curveX =
    spec.baseX +
    spec.leanX * Math.pow(t, 1.35) * (1 + droop * 0.55) +
    Math.sin(t * Math.PI * 1.4 + spec.phase) * 0.028 * t;
  const curveZ =
    spec.baseZ +
    spec.leanZ * Math.pow(t, 1.35) * (1 + droop * 0.55) +
    Math.cos(t * Math.PI * 1.3 + spec.phase) * 0.026 * t;
  const y = 0.005 + t * spec.height * (1 - droop * 0.14 * t);
  return out.set(curveX, y, curveZ);
}

function createLudwigiaStemPart(
  spec: StemSpec,
  droop: number,
  stemBaseTint: THREE.Color,
  stemTopTint: THREE.Color
): BuiltPart {
  const segRadial = 8;
  const segHeight = 12;
  const stemCenter = new THREE.Vector3();

  return createIndexedGridPart(segRadial, segHeight, (u, v, pos, uv, col) => {
    const theta = u * Math.PI * 2;
    const t = v;
    evalStemPoint(spec, t, droop, stemCenter);

    // Boğum şişkinliği ve yukarı doğru incelen gövde kesiti
    const nodeBulge = 1 + 0.18 * Math.pow(Math.abs(Math.sin(t * Math.PI * spec.nodeCount)), 3);
    const radius = THREE.MathUtils.lerp(0.017, 0.0085, t) * nodeBulge;

    pos.set(
      stemCenter.x + Math.cos(theta) * radius,
      stemCenter.y,
      stemCenter.z + Math.sin(theta) * radius
    );
    uv.set(u, v);
    col.copy(stemBaseTint).lerp(stemTopTint, Math.pow(t, 1.2));
  });
}

function createLudwigiaLeafPart(
  anchor: THREE.Vector3,
  azimuth: number,
  heightT: number,
  heightMult: number,
  droop: number,
  baseLeafTint: THREE.Color,
  topLeafTint: THREE.Color
): BuiltPart {
  // Alt yapraklar daha büyük ve yatay, tepe genç yapraklar daha küçük ve yukarı kalkık
  const sizeScale = THREE.MathUtils.lerp(1.08, 0.48, Math.pow(heightT, 1.25)) * Math.max(0.65, heightMult);
  const petioleLen = 0.028 * sizeScale;
  const bladeLen = 0.165 * sizeScale;
  const maxHalfWidth = 0.056 * sizeScale;

  const baseTiltDeg = THREE.MathUtils.lerp(66, 26, Math.pow(heightT, 1.1));
  const tiltRad = THREE.MathUtils.degToRad(baseTiltDeg) + droop * THREE.MathUtils.lerp(0.32, 0.14, heightT);

  const segU = 6;
  const segV = 9;

  const cosA = Math.cos(azimuth);
  const sinA = Math.sin(azimuth);

  // Işığa yaklaştıkça üst yapraklar yeşilden kızıl-bakır tonuna geçer
  const redFactor = Math.pow(heightT, 1.35);
  const leafStartCol = baseLeafTint.clone().lerp(topLeafTint, redFactor * 0.72);
  const leafEndCol = baseLeafTint.clone().lerp(topLeafTint, Math.min(1, redFactor * 0.95 + 0.12));

  return createIndexedGridPart(segU, segV, (u, v, pos, uv, col) => {
    const s = u * 2 - 1; // -1..+1 enine
    const absS = Math.abs(s);

    const petioleRatio = 0.18;
    let reach = 0;
    let lift = 0;
    let halfWidth = 0;

    if (v < petioleRatio) {
      const pv = v / petioleRatio;
      reach = pv * petioleLen;
      lift = Math.sin(pv * Math.PI * 0.5) * petioleLen * 0.35;
      halfWidth = THREE.MathUtils.lerp(0.008, 0.006, pv) * sizeScale;
    } else {
      const bv = (v - petioleRatio) / (1 - petioleRatio);
      reach = petioleLen + bv * bladeLen;

      // Kaşık / oval-mızrak yaprak ayası (~0.52'de en geniş, uçta yuvarlak-sivri kapanır)
      const spoonProfile = Math.pow(Math.sin(Math.pow(bv, 0.88) * Math.PI), 0.68);
      halfWidth = Math.max(0.002, maxHalfWidth * spoonProfile);

      const arch = Math.sin(bv * Math.PI * 0.78) * bladeLen * 0.16;
      const tipDroop = Math.pow(bv, 2.2) * (0.025 + droop * 0.08) * sizeScale;
      lift = petioleLen * 0.35 + arch - tipDroop;
    }

    // Orta damar oluğu + hafif içbükey kaşık çukuru + kenar dalgası
    const midribGroove = -0.005 * Math.exp(-absS * 9.5) * Math.sin(v * Math.PI);
    const cupLift = Math.pow(absS, 1.8) * 0.007 * Math.sin(v * Math.PI) * sizeScale;
    const edgeRipple = Math.pow(absS, 2.3) * Math.sin(v * Math.PI * 3.2) * 0.0035 * sizeScale;

    const lateral = s * halfWidth;
    const yOffset = lift + midribGroove + cupLift + edgeRipple;

    const forward = reach * Math.sin(tiltRad) - yOffset * Math.cos(tiltRad) * 0.28;
    const up = reach * Math.cos(tiltRad) + yOffset * Math.sin(tiltRad) * 0.85;

    const rotX = forward * cosA - lateral * sinA;
    const rotZ = forward * sinA + lateral * cosA;

    pos.set(anchor.x + rotX, anchor.y + up, anchor.z + rotZ);
    uv.set(u, v);

    const veinTint = Math.exp(-absS * 11) * 0.09;
    col.copy(leafStartCol).lerp(leafEndCol, v).offsetHSL(0, 0, veinTint);
  });
}

export function createLudwigiaGeometry(options: PlantVisualOptions = {}): PlantBuiltAsset {
  const state: PlantLifecycleState = options.state ?? 'living';
  const droop = state === 'living' ? 0.14 : state === 'wilted' ? 0.66 : 1.05;
  const heightMult = state === 'living' ? 1.0 : state === 'wilted' ? 0.74 : 0.46;

  const baseHex =
    options.colorOverride ??
    (state === 'living' ? '#3d8f44' : state === 'wilted' ? '#8c7d38' : '#4a3726');

  const baseLeafTint = new THREE.Color(baseHex);
  const topLeafTint = options.colorOverride
    ? baseLeafTint.clone().offsetHSL(-0.04, 0.1, 0.05)
    : new THREE.Color(
        state === 'living' ? '#b84232' : state === 'wilted' ? '#9e5d34' : '#573626'
      );

  const stemBaseTint = baseLeafTint.clone().offsetHSL(0, -0.1, -0.1);
  const stemTopTint = topLeafTint.clone().offsetHSL(0, -0.05, -0.06);

  const stems: StemSpec[] = [
    { baseX: -0.045, baseZ: -0.03, leanX: -0.055, leanZ: -0.04, height: 1.06 * heightMult, nodeCount: 8, phase: 0.2 },
    { baseX: 0.05, baseZ: -0.025, leanX: 0.065, leanZ: -0.035, height: 0.94 * heightMult, nodeCount: 7, phase: 1.6 },
    { baseX: -0.015, baseZ: 0.052, leanX: -0.025, leanZ: 0.065, height: 0.84 * heightMult, nodeCount: 7, phase: 3.1 },
    { baseX: 0.04, baseZ: 0.045, leanX: 0.055, leanZ: 0.055, height: 0.68 * heightMult, nodeCount: 6, phase: 4.5 },
  ];

  const parts: BuiltPart[] = [];
  const nodePos = new THREE.Vector3();

  for (let sIdx = 0; sIdx < stems.length; sIdx++) {
    const spec = stems[sIdx];
    parts.push(createLudwigiaStemPart(spec, droop, stemBaseTint, stemTopTint));

    // Her boğumdan karşılıklı çiftler (decussate: her katmanda 90° dönüş)
    for (let n = 1; n <= spec.nodeCount; n++) {
      const heightT = n / (spec.nodeCount + 0.35);
      evalStemPoint(spec, heightT, droop, nodePos);
      const baseAzimuth = spec.phase + n * (Math.PI * 0.5) + sIdx * 0.35;

      parts.push(
        createLudwigiaLeafPart(nodePos, baseAzimuth, heightT, heightMult, droop, baseLeafTint, topLeafTint)
      );
      parts.push(
        createLudwigiaLeafPart(nodePos, baseAzimuth + Math.PI, heightT, heightMult, droop, baseLeafTint, topLeafTint)
      );
    }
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