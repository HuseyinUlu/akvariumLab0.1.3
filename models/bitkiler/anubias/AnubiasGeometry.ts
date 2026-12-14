import * as THREE from 'three';

export type PlantLifecycleState = 'living' | 'wilted' | 'dead';

export interface PlantVisualOptions {
  state?: PlantLifecycleState;
  health?: number;
  lightMatch?: number;
  colorOverride?: string | null;
}

export interface PlantBuiltAsset {
  geometry: THREE.BufferGeometry;
  material: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function mergeBufferGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let totalVerts = 0;
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position.count;
  }
  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  let offset = 0;
  for (const g of nonIndexed) {
    const pos = g.attributes.position.array as Float32Array;
    const norm = g.attributes.normal.array as Float32Array;
    const uv = g.attributes.uv ? (g.attributes.uv.array as Float32Array) : new Float32Array(g.attributes.position.count * 2);
    positions.set(pos, offset * 3);
    normals.set(norm, offset * 3);
    uvs.set(uv, offset * 2);
    offset += g.attributes.position.count;
    g.dispose();
  }
  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

export function createAnubiasGeometry(options: PlantVisualOptions = {}): PlantBuiltAsset {
  const state: PlantLifecycleState = options.state ?? 'living';
  const parts: THREE.BufferGeometry[] = [];

  const droop = state === 'living' ? 0.08 : state === 'wilted' ? 0.58 : 0.92;
  const leafScale = state === 'living' ? 1.0 : state === 'wilted' ? 0.78 : 0.56;

  // Yatay rizom gövde (tabanı Y = 0)
  const rhizome = new THREE.CapsuleGeometry(0.055, 0.34, 6, 12);
  rhizome.rotateZ(Math.PI / 2);
  rhizome.scale(1, state === 'dead' ? 0.65 : 1, 1);
  rhizome.translate(0, 0.055, 0);
  parts.push(rhizome);

  // Kalın kalp/mızrak formunda yapraklar
  const leafAngles = [0.2, 1.1, 2.0, 2.9, 3.8, 4.7, 5.5];
  leafAngles.forEach((ang, idx) => {
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(Math.cos(ang) * 0.08, 0.06, Math.sin(ang) * 0.08),
      new THREE.Vector3(Math.cos(ang) * 0.22, 0.24 * (1 - droop * 0.6), Math.sin(ang) * 0.22),
      new THREE.Vector3(Math.cos(ang) * 0.34, (0.36 - droop * 0.24) * leafScale, Math.sin(ang) * 0.34),
    ]);
    const petiole = new THREE.TubeGeometry(stemCurve, 10, 0.016 * leafScale, 6, false);
    parts.push(petiole);

    const blade = new THREE.SphereGeometry(0.14 * leafScale, 12, 10);
    blade.scale(1.25, 0.14, 0.85);
    blade.rotateZ(-droop * 0.85);
    blade.rotateY(-ang + (idx % 2 === 0 ? 0.2 : -0.2));
    blade.translate(
      Math.cos(ang) * 0.38,
      Math.max(0.03, (0.38 - droop * 0.25) * leafScale),
      Math.sin(ang) * 0.38
    );
    parts.push(blade);
  });

  const geometry = mergeBufferGeometries(parts);
  parts.forEach((p) => p.dispose());

  const colorHex =
    options.colorOverride ??
    (state === 'living' ? '#228b22' : state === 'wilted' ? '#6b7e3b' : '#4a3728');

  const material = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: state === 'living' ? 0.45 : state === 'wilted' ? 0.72 : 0.94,
    metalness: 0.04,
    transparent: state === 'dead',
    opacity: state === 'dead' ? 0.78 : 1.0,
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