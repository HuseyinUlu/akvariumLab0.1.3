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

function createJavaFernRhizomePart(heightMult: number, rhizomeTint: THREE.Color, leafBaseTint: THREE.Color): BuiltPart {
  const segRadial = 10;
  const segLength = 10;
  const halfLen = 0.19 * Math.max(0.7, Math.min(1.15, heightMult));

  return createIndexedGridPart(segRadial, segLength, (u, v, pos, uv, col) => {
    const theta = u * Math.PI * 2;
    const t = v;
    const x = THREE.MathUtils.lerp(-halfLen, halfLen, t);
    const nodeBulge = 1 + 0.18 * Math.sin(t * Math.PI * 7);
    const taper = 0.7 + 0.3 * Math.sin(t * Math.PI);
    const r = 0.032 * nodeBulge * taper * Math.max(0.75, Math.min(1.1, heightMult));

    const y = 0.034 + Math.sin(theta) * r;
    const z = Math.cos(theta) * r * 1.15 + Math.sin(t * Math.PI * 1.2) * 0.024;

    pos.set(x, y, z);
    uv.set(t, u);
    col.copy(rhizomeTint).lerp(leafBaseTint, Math.sin(t * Math.PI) * 0.25);
  });
}

function createJavaFernFrondPart(
  frondIndex: number,
  frondCount: number,
  heightMult: number,
  droop: number,
  baseTint: THREE.Color,
  tipTint: THREE.Color,
  midribTint: THREE.Color
): BuiltPart {
  const tAlong = frondIndex / Math.max(1, frondCount - 1);
  const span = 0.165 * Math.max(0.7, Math.min(1.15, heightMult));
  const anchorX = THREE.MathUtils.lerp(-span, span, tAlong);
  const anchorZ = Math.sin(tAlong * Math.PI * 1.2) * 0.024 + (frondIndex % 2 === 0 ? 0.013 : -0.013);
  const anchorY = 0.05;

  // Yelpaze gibi yayılan doğal açılar (merkez yapraklar dik, uçtakiler dışa kavisli)
  const centerDist = Math.abs(tAlong - 0.5) * 2; // 0: orta dik, 1: iki uç
  const fanTiltDeg = THREE.MathUtils.lerp(14, 54, Math.pow(centerDist, 0.9)) + (frondIndex % 3) * 5;
  const tiltRad = THREE.MathUtils.degToRad(fanTiltDeg) + droop * THREE.MathUtils.lerp(0.16, 0.44, centerDist);

  const sideSign = frondIndex % 2 === 0 ? 1 : -1;
  const yaw =
    (tAlong - 0.5) * 1.75 +
    sideSign * (0.28 + (frondIndex % 3) * 0.16);
  const leafTwist = sideSign * (0.12 + (frondIndex % 4) * 0.05);

  const stipeLen = (0.09 + (frondIndex % 3) * 0.03) * heightMult;
  const bladeLen = THREE.MathUtils.lerp(0.86, 0.54, centerDist * 0.65) * (0.92 + (frondIndex % 3) * 0.07) * heightMult;
  const maxHalfWidth = THREE.MathUtils.lerp(0.072, 0.05, centerDist * 0.5) * heightMult;

  const segU = 7;
  const segV = 14;

  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);

  const frondStartCol = baseTint.clone().lerp(tipTint, (1 - centerDist) * 0.18);
  const frondEndCol = tipTint.clone().lerp(baseTint, centerDist * 0.15);

  return createIndexedGridPart(segU, segV, (u, v, pos, uv, col) => {
    const s = u * 2 - 1; // -1..+1 enine
    const absS = Math.abs(s);

    const stipeRatio = 0.18;
    let reach = 0;
    let lift = 0;
    let halfWidth = 0;

    if (v < stipeRatio) {
      const sv = v / stipeRatio;
      reach = sv * stipeLen;
      lift = Math.sin(sv * Math.PI * 0.5) * stipeLen * 0.25;
      halfWidth = THREE.MathUtils.lerp(0.013, 0.009, sv) * Math.max(0.75, heightMult);
    } else {
      const bv = (v - stipeRatio) / (1 - stipeRatio); // 0..1 yaprak ayası
      reach = stipeLen + bv * bladeLen;

      // Java Fern ince-uzun mızrak profili: tabanda dar başlar, orta kısımda (~0.45) genişler, uçta sivrilir
      const lanceProfile = Math.pow(Math.sin(Math.pow(bv, 0.82) * Math.PI), 0.78);
      halfWidth = Math.max(0.0025, maxHalfWidth * lanceProfile);

      const arch = Math.sin(bv * Math.PI * 0.74) * bladeLen * 0.15;
      const tipDroop = Math.pow(bv, 2.3) * (0.11 + droop * 0.24) * heightMult;
      lift = stipeLen * 0.25 + arch - tipDroop;
    }

    // Java Fern'e özgü belirgin orta damar oluğu, ağsı ikincil damar dokusu ve hafif dalgalı kenar
    const midribGroove = -0.009 * Math.exp(-absS * 10.5) * Math.sin(v * Math.PI);
    const secondaryVeins =
      0.0038 *
      Math.sin(absS * Math.PI * 4.5 - v * 3.6 + frondIndex * 0.5) *
      Math.sin(v * Math.PI) *
      (1 - Math.exp(-absS * 5));
    const marginWave =
      Math.pow(absS, 2.1) *
      Math.sin(v * Math.PI * 6.0 + frondIndex * 1.35) *
      0.01 *
      Math.max(0.5, heightMult);

    const twistAngle = leafTwist * v;
    const rawLateral = s * halfWidth;
    const rawVertical = lift + midribGroove + secondaryVeins + marginWave;

    const lateral = rawLateral * Math.cos(twistAngle) - (midribGroove + marginWave) * Math.sin(twistAngle);
    const yOffset = rawVertical;

    const forward = reach * Math.sin(tiltRad) - yOffset * Math.cos(tiltRad) * 0.25;
    const up = reach * Math.cos(tiltRad) + yOffset * Math.sin(tiltRad) * 0.85;

    const rotX = forward * sinYaw + lateral * cosYaw;
    const rotZ = forward * cosYaw - lateral * sinYaw;

    pos.set(anchorX + rotX, anchorY + up, anchorZ + rotZ);
    uv.set(u, v);

    // Koyu orta damar hattı + yaprak ayası ton geçişi
    const midribMask = Math.exp(-absS * 13.0) * (1 - v * 0.45);
    col.copy(frondStartCol).lerp(frondEndCol, v).lerp(midribTint, midribMask * 0.55);
  });
}

export function createJavaFernGeometry(options: PlantVisualOptions = {}): PlantBuiltAsset {
  const state: PlantLifecycleState = options.state ?? 'living';
  const droop = state === 'living' ? 0.16 : state === 'wilted' ? 0.68 : 1.06;
  const heightMult = state === 'living' ? 1.0 : state === 'wilted' ? 0.74 : 0.46;

  const primaryHex =
    options.colorOverride ??
    (state === 'living' ? '#2e9e4b' : state === 'wilted' ? '#8c8438' : '#483624');

  const baseTint = new THREE.Color(primaryHex);
  const tipTint = baseTint.clone().offsetHSL(
    state === 'living' ? 0.02 : 0,
    state === 'living' ? 0.08 : -0.04,
    state === 'living' ? 0.06 : -0.1
  );
  const midribTint = baseTint.clone().offsetHSL(
    -0.03,
    -0.15,
    state === 'living' ? -0.18 : -0.15
  );
  const rhizomeTint = new THREE.Color(
    state === 'living' ? '#294726' : state === 'wilted' ? '#574e28' : '#382a1d'
  );

  const parts: BuiltPart[] = [];
  parts.push(createJavaFernRhizomePart(heightMult, rhizomeTint, baseTint));

  const frondCount = 17;
  for (let i = 0; i < frondCount; i++) {
    parts.push(createJavaFernFrondPart(i, frondCount, heightMult, droop, baseTint, tipTint, midribTint));
  }

  const geometry = mergeParts(parts);

  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: state === 'living' ? 0.37 : state === 'wilted' ? 0.7 : 0.93,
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