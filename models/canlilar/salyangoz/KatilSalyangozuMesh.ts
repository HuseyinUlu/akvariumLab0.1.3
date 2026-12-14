import * as THREE from 'three';
import { SnailModelBundle } from './ElmaSalyangozuMesh';

/**
 * Katil Salyangoz (Anentome helena / Assassin Snail) Anatomik Modeli
 * - Konik, sivri uçlu ve sarmal kabuk (koyu kahve/siyah ve sarı-bal şeritli)
 * - Uzun hortumsu (siphon/proboscis) baş yapısı ve zarif duyargalar
 */
export function createKatilSalyangozuModel(): SnailModelBundle {
  const turns = 4.2;
  const uSteps = 76;
  const vSteps = 22;

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const darkShell = new THREE.Color('#23170f');
  const caramelBand = new THREE.Color('#d97706');
  const brightStripe = new THREE.Color('#fbbf24');
  const tmpColor = new THREE.Color();

  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    // u=0 sivri konik tepe (apex), u=1 genişleyen kabuk ağzı
    const coneProfile = Math.pow(u, 1.35);
    const theta = u * turns * Math.PI * 2;

    const tubeRadius = 0.0115 * coneProfile + 0.001;
    const spiralOffset = 0.0055 * coneProfile;
    // Sivri koni ekseni boyunca uzanan gövde (yerel +Z eksenine yatık)
    const axialZ = (u - 0.52) * 0.036;

    for (let j = 0; j <= vSteps; j++) {
      const v = j / vSteps;
      const phi = v * Math.PI * 2;

      const x =
        (spiralOffset * Math.cos(theta) + tubeRadius * Math.cos(phi)) * 0.95;
      const y =
        Math.max(0.002, tubeRadius * Math.sin(phi) + 0.0085 * coneProfile + 0.003);
      const z = axialZ + spiralOffset * Math.sin(theta) * 0.45;

      positions.push(x, y, z);
      uvs.push(u, v);

      // Helena kabuğuna özgü sarmal koyu/açık şeritler
      const stripeWave = Math.sin(theta * 2.0 + phi * 1.0);
      if (stripeWave > 0.25) {
        tmpColor.copy(caramelBand).lerp(brightStripe, 0.45);
      } else {
        tmpColor.copy(darkShell);
      }

      colors.push(tmpColor.r, tmpColor.g, tmpColor.b);
    }
  }

  for (let i = 0; i < uSteps; i++) {
    for (let j = 0; j < vSteps; j++) {
      const a = i * (vSteps + 1) + j;
      const b = (i + 1) * (vSteps + 1) + j;
      const c = (i + 1) * (vSteps + 1) + (j + 1);
      const d = i * (vSteps + 1) + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const shellGeometry = new THREE.BufferGeometry();
  shellGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(positions, 3)
  );
  shellGeometry.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(colors, 3)
  );
  shellGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  shellGeometry.setIndex(indices);
  shellGeometry.computeVertexNormals();

  // Dar/orta tutunma ayağı + öne uzanan hortumsu ağız ucu (+Z ileri)
  const footGeo = new THREE.CapsuleGeometry(0.0055, 0.018, 8, 14);
  footGeo.rotateX(Math.PI / 2);
  footGeo.scale(1.05, 0.34, 1.15);
  footGeo.translate(0, 0.002, 0.006);

  const snoutGeo = new THREE.CylinderGeometry(0.0022, 0.0044, 0.011, 10);
  snoutGeo.rotateX(Math.PI / 2);
  snoutGeo.translate(0, 0.0042, 0.02);

  const nonIdxFoot = footGeo.toNonIndexed();
  const nonIdxSnout = snoutGeo.toNonIndexed();
  const totalVerts =
    nonIdxFoot.attributes.position.count + nonIdxSnout.attributes.position.count;
  const bodyPos = new Float32Array(totalVerts * 3);
  const bodyNorm = new Float32Array(totalVerts * 3);
  bodyPos.set(nonIdxFoot.attributes.position.array as Float32Array, 0);
  bodyPos.set(
    nonIdxSnout.attributes.position.array as Float32Array,
    nonIdxFoot.attributes.position.count * 3
  );
  bodyNorm.set(nonIdxFoot.attributes.normal.array as Float32Array, 0);
  bodyNorm.set(
    nonIdxSnout.attributes.normal.array as Float32Array,
    nonIdxFoot.attributes.normal.count * 3
  );

  const bodyGeometry = new THREE.BufferGeometry();
  bodyGeometry.setAttribute('position', new THREE.BufferAttribute(bodyPos, 3));
  bodyGeometry.setAttribute('normal', new THREE.BufferAttribute(bodyNorm, 3));

  // İki ince ön duyarga
  const antPositions: number[] = [];
  const antNormals: number[] = [];
  const addAntenna = (
    xStart: number,
    yStart: number,
    zStart: number,
    xEnd: number,
    yEnd: number,
    zEnd: number
  ) => {
    const start = new THREE.Vector3(xStart, yStart, zStart);
    const end = new THREE.Vector3(xEnd, yEnd, zEnd);
    const len = start.distanceTo(end);
    const cyl = new THREE.CylinderGeometry(0.0004, 0.001, len, 8);
    cyl.rotateX(Math.PI / 2);
    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    const lookMat = new THREE.Matrix4().lookAt(
      end,
      start,
      new THREE.Vector3(0, 1, 0)
    );
    cyl.applyMatrix4(lookMat);
    cyl.translate(mid.x, mid.y, mid.z);

    const nonIdx = cyl.toNonIndexed();
    const pArr = nonIdx.attributes.position.array as Float32Array;
    const nArr = nonIdx.attributes.normal.array as Float32Array;
    for (let k = 0; k < pArr.length; k++) {
      antPositions.push(pArr[k]);
      antNormals.push(nArr[k]);
    }
  };

  addAntenna(0.0032, 0.0052, 0.017, 0.009, 0.0095, 0.028);
  addAntenna(-0.0032, 0.0052, 0.017, -0.009, 0.0095, 0.028);

  const antennaGeometry = new THREE.BufferGeometry();
  antennaGeometry.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(antPositions, 3)
  );
  antennaGeometry.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(antNormals, 3)
  );

  const shellMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.3,
    metalness: 0.08,
  });

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: '#d6d3d1',
    roughness: 0.65,
    metalness: 0.02,
  });

  const antennaMaterial = new THREE.MeshStandardMaterial({
    color: '#e7e5e4',
    roughness: 0.5,
  });

  return {
    shellGeometry,
    shellMaterial,
    bodyGeometry,
    bodyMaterial,
    antennaGeometry,
    antennaMaterial,
  };
}