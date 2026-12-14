import * as THREE from 'three';
import { PlantBuiltAsset, PlantLifecycleState, PlantVisualOptions } from '../anubias/AnubiasGeometry';

interface BuiltPart {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  colors: Float32Array;
  count: number;
}

interface HornwortStemSpec {
  baseX: number;
  baseZ: number;
  driftX: number;
  driftZ: number;
  length: number;
  whorlCount: number;
  leavesPerWhorl: number;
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

function evalHornwortStemPoint(
  spec: HornwortStemSpec,
  t: number,
  droop: number,
  out: THREE.Vector3
): THREE.Vector3 {
  const waveX = Math.sin(t * Math.PI * 2.1 + spec.phase) * 0.035 * t;
  const waveZ = Math.cos(t * Math.PI * 1.8 + spec.phase) * 0.032 * t;
  const x = spec.baseX + spec.driftX * Math.pow(t, 1.3) * (1 + droop * 0.6) + waveX;
  const z = spec.baseZ + spec.driftZ * Math.pow(t, 1.3) * (1 + droop * 0.6) + waveZ;
  const y = 0.005 + t * spec.length * (1 - droop * 0.16 * t);
  return out.set(x, y, z);
}

function createHornwortStemPart(
  spec: HornwortStemSpec,
  droop: number,
  stemBaseTint: THREE.Color,
  stemTipTint: THREE.Color
): BuiltPart {
  const segRadial = 7;
  const segHeight = 14;
  const pt = new THREE.Vector3();

  return createIndexedGridPart(segRadial, segHeight, (u, v, pos, uv, col) => {
    const theta = u * Math.PI * 2;
    const t = v;
    evalHornwortStemPoint(spec, t, droop, pt);

    const nodeBulge = 1 + 0.16 * Math.pow(Math.abs(Math.sin(t * Math.PI * spec.whorlCount)), 3);
    const radius = THREE.MathUtils.lerp(0.011, 0.005, t) * nodeBulge;

    pos.set(pt.x + Math.cos(theta) * radius, pt.y, pt.z + Math.sin(theta) * radius);
    uv.set(u, v);
    col.copy(stemBaseTint).lerp(stemTipTint, t);
  });
}

function createWhorlNeedleSprayPart(
  anchor: THREE.Vector3,
  azimuth: number,
  heightT: number,
  heightMult: number,
  droop: number,
  baseTint: THREE.Color,
  tipTint: THREE.Color,
  seed: number
): BuiltPart {
  // Tepe sürgünleri daha sıkı/dik, alt halkalar daha açık kuyruk formunda yayılır
  const tipCrowding = Math.pow(heightT, 1.4);
  const spreadScale = THREE.MathUtils.lerp(1.08, 0.68, tipCrowding) * Math.max(0.65, heightMult);
  const sprayLen = THREE.MathUtils.lerp(0.145, 0.095, tipCrowding) * spreadScale;
  const maxSprayHalfWidth = THREE.MathUtils.lerp(0.042, 0.028, tipCrowding) * spreadScale;

  const tiltDeg = THREE.MathUtils.lerp(56, 28, tipCrowding) + droop * 14 + ((seed % 3) - 1) * 4;
  const tiltRad = THREE.MathUtils.degToRad(tiltDeg);

  const segU = 5;
  const segV = 7;

  const cosA = Math.cos(azimuth);
  const sinA = Math.sin(azimuth);

  const sprayColStart = baseTint.clone().lerp(tipTint, heightT * 0.45);
  const sprayColEnd = tipTint.clone().offsetHSL(0.01, 0.04, heightT * 0.06);

  return createIndexedGridPart(segU, segV, (u, v, pos, uv, col) => {
    const s = u * 2 - 1; // -1..+1 demet genişliği
    const absS = Math.abs(s);

    // Ceratophyllum demersum iğnemsi / çatallı yaprakçık tarak profili
    const prongComb = 0.42 + 0.58 * Math.pow(Math.abs(Math.sin(s * Math.PI * 2.5 + seed * 0.4)), 0.65);
    const taperEnvelope = Math.sin(Math.pow(v, 0.78) * Math.PI * 0.92 + 0.08);
    const lateral = s * maxSprayHalfWidth * taperEnvelope * prongComb;

    const reach = v * sprayLen;
    const archLift =
      Math.sin(v * Math.PI * 0.72) * sprayLen * 0.16 -
      Math.pow(v, 2.2) * (0.025 + droop * 0.07) * spreadScale;
    const prongCurl =
      absS * 0.014 * Math.pow(v, 1.3) * Math.sin(s * Math.PI * 3 + v * 4 + seed) * spreadScale;

    const forward = reach * Math.sin(tiltRad);
    const up = reach * Math.cos(tiltRad) + archLift + prongCurl;

    const rotX = forward * cosA - lateral * sinA;
    const rotZ = forward * sinA + lateral * cosA;

    pos.set(anchor.x + rotX, anchor.y + up, anchor.z + rotZ);
    uv.set(u, v);

    const tipFactor = Math.min(1, v * 0.85 + (1 - prongComb) * 0.15);
    col.copy(sprayColStart).lerp(sprayColEnd, tipFactor);
  });
}

export function createTilkiKuyruguGeometry(options: PlantVisualOptions = {}): PlantBuiltAsset {
  const state: PlantLifecycleState = options.state ?? 'living';
  const droop = state === 'living' ? 0.14 : state === 'wilted' ? 0.64 : 1.02;
  const heightMult = state === 'living' ? 1.0 : state === 'wilted' ? 0.76 : 0.48;

  const primaryHex =
    options.colorOverride ??
    (state === 'living' ? '#369c46' : state === 'wilted' ? '#8c863a' : '#4a3825');

  const baseTint = new THREE.Color(primaryHex);
  const tipTint = baseTint.clone().offsetHSL(
    state === 'living' ? 0.025 : 0,
    state === 'living' ? 0.09 : -0.04,
    state === 'living' ? 0.09 : -0.1
  );
  const stemBaseTint = baseTint.clone().offsetHSL(-0.01, -0.08, -0.12);
  const stemTipTint = tipTint.clone().offsetHSL(0, -0.04, -0.04);

  const stems: HornwortStemSpec[] = [
    {
      baseX: -0.05,
      baseZ: -0.03,
      driftX: -0.07,
      driftZ: -0.04,
      length: 1.08 * heightMult,
      whorlCount: 13,
      leavesPerWhorl: 6,
      phase: 0.3,
    },
    {
      baseX: 0.052,
      baseZ: -0.025,
      driftX: 0.075,
      driftZ: -0.035,
      length: 0.98 * heightMult,
      whorlCount: 12,
      leavesPerWhorl: 6,
      phase: 1.7,
    },
    {
      baseX: -0.02,
      baseZ: 0.055,
      driftX: -0.04,
      driftZ: 0.075,
      length: 0.88 * heightMult,
      whorlCount: 11,
      leavesPerWhorl: 5,
      phase: 3.1,
    },
    {
      baseX: 0.042,
      baseZ: 0.048,
      driftX: 0.065,
      driftZ: 0.06,
      length: 0.74 * heightMult,
      whorlCount: 10,
      leavesPerWhorl: 5,
      phase: 4.5,
    },
  ];

  const parts: BuiltPart[] = [];
  const nodePos = new THREE.Vector3();

  for (let sIdx = 0; sIdx < stems.length; sIdx++) {
    const spec = stems[sIdx];
    parts.push(createHornwortStemPart(spec, droop, stemBaseTint, stemTipTint));

    for (let w = 1; w <= spec.whorlCount; w++) {
      const heightT = w / (spec.whorlCount + 0.25);
      evalHornwortStemPoint(spec, heightT, droop, nodePos);
      const twistOffset = spec.phase + w * 0.65 + sIdx * 0.4;

      for (let k = 0; k < spec.leavesPerWhorl; k++) {
        const azimuth = twistOffset + (k / spec.leavesPerWhorl) * Math.PI * 2;
        parts.push(
          createWhorlNeedleSprayPart(
            nodePos,
            azimuth,
            heightT,
            heightMult,
            droop,
            baseTint,
            tipTint,
            sIdx * 100 + w * 10 + k
          )
        );
      }
    }
  }

  const geometry = mergeParts(parts);

  const material = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    vertexColors: true,
    roughness: state === 'living' ? 0.42 : state === 'wilted' ? 0.72 : 0.94,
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