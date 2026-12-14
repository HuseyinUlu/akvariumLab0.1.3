import * as THREE from 'three';
import { SnailModelBundle } from './ElmaSalyangozuMesh';

/**
 * Beyaz Elma Salyangozu (Pomacea diffusa - Ivory / White) Anatomik Modeli
 * - Fildişi/beyaz tonlarda yüksek sarmal kule kabuk ve ince büyüme çizgileri
 * - Açık krem-beyaz kayma ayağı ve uzun ön duyargalar
 */
export function createBeyazElmaSalyangozuModel(): SnailModelBundle {
  const turns = 3.15;
  const uSteps = 64;
  const vSteps = 26;

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const ivoryBase = new THREE.Color('#f8fafc');
  const softPearl = new THREE.Color('#e2e8f0');
  const warmHighlight = new THREE.Color('#ffffff');
  const tmpColor = new THREE.Color();

  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    const theta = u * turns * Math.PI * 2;
    const growth = Math.pow(u, 0.86);

    const tubeRadius = 0.0155 * growth + 0.0014;
    const spiralRadius = 0.0135 * growth;
    const spireLift = (1 - u) * 0.0165;

    for (let j = 0; j <= vSteps; j++) {
      const v = j / vSteps;
      const phi = v * Math.PI * 2;

      const localR = spiralRadius + tubeRadius * Math.cos(phi);
      const x = localR * Math.cos(theta);
      const z = localR * Math.sin(theta);
      const y = tubeRadius * Math.sin(phi) + spireLift + 0.011;

      positions.push(x, y, z);
      uvs.push(u, v);

      const subtleRing = Math.sin(theta * 12.0) * 0.5 + 0.5;
      tmpColor.copy(ivoryBase).lerp(softPearl, subtleRing * 0.25);
      if (Math.sin(phi) > 0.7) {
        tmpColor.lerp(warmHighlight, 0.35);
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

  // Geniş kayma tabanı + baş bölgesi (+Z ileri)
  const footGeo = new THREE.CapsuleGeometry(0.0085, 0.025, 8, 16);
  footGeo.rotateX(Math.PI / 2);
  footGeo.scale(1.28, 0.42, 1.15);
  footGeo.translate(0, 0.0025, 0.004);

  const headGeo = new THREE.SphereGeometry(0.0075, 12, 10);
  headGeo.scale(1.05, 0.75, 1.25);
  headGeo.translate(0, 0.0055, 0.017);

  const nonIdxFoot = footGeo.toNonIndexed();
  const nonIdxHead = headGeo.toNonIndexed();
  const totalVerts =
    nonIdxFoot.attributes.position.count + nonIdxHead.attributes.position.count;
  const bodyPos = new Float32Array(totalVerts * 3);
  const bodyNorm = new Float32Array(totalVerts * 3);
  bodyPos.set(nonIdxFoot.attributes.position.array as Float32Array, 0);
  bodyPos.set(
    nonIdxHead.attributes.position.array as Float32Array,
    nonIdxFoot.attributes.position.count * 3
  );
  bodyNorm.set(nonIdxFoot.attributes.normal.array as Float32Array, 0);
  bodyNorm.set(
    nonIdxHead.attributes.normal.array as Float32Array,
    nonIdxFoot.attributes.normal.count * 3
  );

  const bodyGeometry = new THREE.BufferGeometry();
  bodyGeometry.setAttribute('position', new THREE.BufferAttribute(bodyPos, 3));
  bodyGeometry.setAttribute('normal', new THREE.BufferAttribute(bodyNorm, 3));

  // İki uzun ön duyarga + iki kısa göz sapı
  const antPositions: number[] = [];
  const antNormals: number[] = [];
  const addAntenna = (
    xStart: number,
    yStart: number,
    zStart: number,
    xEnd: number,
    yEnd: number,
    zEnd: number,
    radius: number
  ) => {
    const start = new THREE.Vector3(xStart, yStart, zStart);
    const end = new THREE.Vector3(xEnd, yEnd, zEnd);
    const len = start.distanceTo(end);
    const cyl = new THREE.CylinderGeometry(radius * 0.45, radius, len, 8);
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

  addAntenna(0.0045, 0.007, 0.021, 0.013, 0.0135, 0.035, 0.0014);
  addAntenna(-0.0045, 0.007, 0.021, -0.013, 0.0135, 0.035, 0.0014);
  addAntenna(0.0065, 0.0075, 0.019, 0.011, 0.0115, 0.027, 0.0012);
  addAntenna(-0.0065, 0.0075, 0.019, -0.011, 0.0115, 0.027, 0.0012);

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
    roughness: 0.28,
    metalness: 0.06,
  });

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: '#f1f5f9',
    roughness: 0.65,
    metalness: 0.02,
  });

  const antennaMaterial = new THREE.MeshStandardMaterial({
    color: '#ffffff',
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