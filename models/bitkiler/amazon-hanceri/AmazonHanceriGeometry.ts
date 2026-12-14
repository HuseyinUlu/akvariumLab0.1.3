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

function createCrownPart(heightMult: number, baseTint: THREE.Color, tipTint: THREE.Color): BuiltPart {
  const segR = 12;
  const segH = 4;
  const crownHeight = 0.085 * Math.max(0.65, Math.min(1.15, heightMult));

  return createIndexedGridPart(segR, segH, (u, v, pos, uv, col) => {
    const theta = u * Math.PI * 2;
    const t = v; // 0: taban (y >= 0.004), 1: taç üstü
    const radius = THREE.MathUtils.lerp(0.055, 0.115, Math.pow(t, 0.72)) * (1 + 0.06 * Math.sin(theta * 5));
    const y = 0.006 + t * crownHeight;

    pos.set(Math.cos(theta) * radius, y, Math.sin(theta) * radius);
    uv.set(u, v * 0.2);
    col.copy(baseTint).lerp(tipTint, t * 0.45);
  });
}

function createRosetteLeafPart(
  leafIndex: number,
  leafCount: number,
  state: PlantLifecycleState,
  heightMult: number,
  droop: number,
  baseTint: THREE.Color,
  tipTint: THREE.Color
): BuiltPart {
  // Altın açı dağılımı: 18 yaprakta içten dışa katmanlı rozet dizilimi
  const layerT = leafIndex / Math.max(1, leafCount - 1); // 0: iç genç, 1: dış olgun
  const azimuth = leafIndex * 2.3999632 + (leafIndex % 3) * 0.08;

  // Açılar: iç (20°-35°), orta (38°-58°), dış (62°-82°) + yaşlanma/sarkma payı
  const baseTiltDeg =
    layerT < 0.34
      ? THREE.MathUtils.lerp(20, 35, layerT / 0.34)
      : layerT < 0.72
      ? THREE.MathUtils.lerp(38, 58, (layerT - 0.34) / 0.38)
      : THREE.MathUtils.lerp(62, 82, (layerT - 0.72) / 0.28);

  const tiltRad = THREE.MathUtils.degToRad(baseTiltDeg) + droop * THREE.MathUtils.lerp(0.18, 0.48, layerT);

  const petioleLen = THREE.MathUtils.lerp(0.08, 0.22, layerT) * heightMult;
  const bladeLen = THREE.MathUtils.lerp(0.56, 1.08, Math.pow(layerT, 0.85)) * heightMult;
  const maxBladeHalfWidth = THREE.MathUtils.lerp(0.055, 0.115, Math.pow(layerT, 0.8)) * heightMult;

  const crownOriginY = THREE.MathUtils.lerp(0.055, 0.022, layerT) * Math.max(0.7, heightMult);
  const crownOriginR = THREE.MathUtils.lerp(0.025, 0.082, layerT);

  const segU = 8; // enine (orta damar + yan damarlar + kenar dalgası)
  const segV = 14; // boyuna (sap + daralan taban + geniş orta + sivri kıvrımlı uç)

  const cosA = Math.cos(azimuth);
  const sinA = Math.sin(azimuth);

  const leafYoungFactor = 1 - layerT;
  const leafStartCol = baseTint.clone().lerp(tipTint, layerT * 0.45);
  const leafEndCol = tipTint.clone().lerp(baseTint, leafYoungFactor * 0.25);

  return createIndexedGridPart(segU, segV, (u, v, pos, uv, col) => {
    const s = u * 2 - 1; // -1 (sol kenar) .. 0 (orta damar) .. +1 (sağ kenar)
    const absS = Math.abs(s);

    // 0..0.22: sap (petiole), 0.22..1.0: mızrak yaprak ayası (blade)
    const petioleRatio = 0.22;
    let radialDist = 0;
    let localLift = 0;
    let halfWidth = 0;

    if (v < petioleRatio) {
      const pv = v / petioleRatio;
      radialDist = pv * petioleLen;
      // Sap oluklu/dar kavisli yükselir
      localLift = Math.sin(pv * Math.PI * 0.5) * petioleLen * 0.32;
      halfWidth = THREE.MathUtils.lerp(0.022, 0.016, pv) * Math.max(0.75, heightMult);
    } else {
      const bv = (v - petioleRatio) / (1 - petioleRatio); // 0: yaprak tabanı, 1: sivri uç
      radialDist = petioleLen + bv * bladeLen;

      // Mızrak/şerit zarfı: tabanda daralır, ~0.42'de en geniş, uçta sivrilir
      const widthEnvelope = Math.pow(Math.sin(Math.pow(bv, 0.78) * Math.PI), 0.85);
      halfWidth = Math.max(0.003, maxBladeHalfWidth * widthEnvelope);

      // Yaprak boyunca doğal kavis ve uçta sivrilip hafif aşağı kıvrılma
      const arch = Math.sin(bv * Math.PI * 0.72) * bladeLen * 0.16;
      const tipDroop = Math.pow(bv, 2.35) * (0.14 + droop * 0.26) * heightMult;
      localLift = petioleLen * 0.32 + arch - tipDroop;
    }

    // Orta damar (midrib) oluğu + paralel yan damar kabartıları + kenar dalgalanması
    const midribGroove = -0.014 * Math.exp(-absS * 9.5) * Math.sin(v * Math.PI);
    const lateralVeins =
      0.0045 *
      Math.sin(absS * Math.PI * 5 + v * 2.2) *
      Math.sin(v * Math.PI) *
      (1 - Math.exp(-absS * 6));
    const edgeRipple =
      Math.pow(absS, 2.2) *
      Math.sin(v * Math.PI * 4.5 + leafIndex * 1.1) *
      0.012 *
      Math.max(0.5, heightMult);

    const lateralOffset = s * halfWidth;
    const verticalOffset = localLift + midribGroove + lateralVeins + edgeRipple;

    // Eğim açısına göre ileri/yukarı projeksiyon
    const localForward = crownOriginR + radialDist * Math.sin(tiltRad) - verticalOffset * Math.cos(tiltRad) * 0.35;
    const localY = crownOriginY + radialDist * Math.cos(tiltRad) + verticalOffset * Math.sin(tiltRad) * 0.85;

    const worldX = localForward * cosA - lateralOffset * sinA;
    const worldZ = localForward * sinA + lateralOffset * cosA;
    const worldY = Math.max(0.004, localY);

    pos.set(worldX, worldY, worldZ);
    uv.set(u, v);

    // Damar hattında hafif açık ton vurgusu
    const veinHighlight = Math.exp(-absS * 12) * 0.12;
    col.copy(leafStartCol).lerp(leafEndCol, v).offsetHSL(0, 0, veinHighlight);
  });
}

export function createAmazonHanceriGeometry(options: PlantVisualOptions = {}): PlantBuiltAsset {
  const state: PlantLifecycleState = options.state ?? 'living';
  const droop = state === 'living' ? 0.18 : state === 'wilted' ? 0.72 : 1.08;
  const heightMult = state === 'living' ? 1.0 : state === 'wilted' ? 0.74 : 0.46;

  const primaryHex =
    options.colorOverride ??
    (state === 'living' ? '#36b358' : state === 'wilted' ? '#928d3c' : '#4d3b28');

  const baseTint = new THREE.Color(primaryHex);
  const tipTint = baseTint.clone().offsetHSL(
    state === 'living' ? -0.02 : 0,
    state === 'living' ? 0.08 : -0.05,
    state === 'living' ? -0.09 : -0.14
  );

  const parts: BuiltPart[] = [];
  parts.push(createCrownPart(heightMult, baseTint, tipTint));

  const leafCount = 18;
  for (let i = 0; i < leafCount; i++) {
    parts.push(createRosetteLeafPart(i, leafCount, state, heightMult, droop, baseTint, tipTint));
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