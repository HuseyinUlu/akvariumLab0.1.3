import * as THREE from 'three';
import { SnailModelBundle } from './ElmaSalyangozuMesh';

/**
 * Zebra Nerite Salyangozu (Neritina natalensis / zebra) Anatomik Modeli
 * - Organik, yuvarlak-ovale kubbeli kabuk ve belirgin ağız açıklığı
 * - Net kontrastlı koyu kahve/siyah ve sıcak kehribar zebra şeritleri
 * - Cama tutunan yassı ayak ve zarif duyargalar
 */
export function createNeriteSalyangozuModel(): SnailModelBundle {
  const turns = 1.85;
  const uSteps = 72;
  const vSteps = 28;

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const amberBase = new THREE.Color('#e59824');
  const warmCream = new THREE.Color('#f7c96b');
  const darkZebra = new THREE.Color('#181310');
  const tmpColor = new THREE.Color();

  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    const theta = u * turns * Math.PI * 2;
    const growth = Math.pow(u, 0.68);

    // Nerite kabuğunun genişleyen kubbe kesiti
    const tubeRadius = 0.015 * growth + 0.0012;
    const spiralRadius = 0.0085 * growth;
    const apexLift = (1 - u) * 0.0028;

    for (let j = 0; j <= vSteps; j++) {
      const v = j / vSteps;
      const phi = v * Math.PI * 2;

      // Kabuk ağzına doğru hafif oval genişleme
      const mouthFlare = 1.0 + Math.pow(u, 2.2) * 0.14;
      const localR = spiralRadius + tubeRadius * Math.cos(phi);

      const x = localR * Math.cos(theta) * 1.14 * mouthFlare;
      const z = localR * Math.sin(theta) * 1.06 * mouthFlare;

      // Cam yüzeyine (yerel +Y normaline) düz oturan alt taban
      const domeY = tubeRadius * Math.sin(phi) + apexLift + 0.0068;
      const y = Math.max(0.0018, domeY);

      positions.push(x, y, z);
      uvs.push(u, v);

      // Belirgin, kalın zebra bantları (hem sarmal boyunca hem hafif dalgalı)
      const bandCoord = theta * 3.5 + Math.sin(phi) * 0.35;
      const wave = Math.sin(bandCoord);
      const isDarkBand = wave > -0.06;

      tmpColor.copy(warmCream).lerp(amberBase, 0.45);
      if (isDarkBand) {
        tmpColor.lerp(darkZebra, 0.92);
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

  // Yassı, cama sıkı tutunan ayak yapısı
  const footGeo = new THREE.CapsuleGeometry(0.0072, 0.016, 8, 16);
  footGeo.rotateX(Math.PI / 2);
  footGeo.scale(1.28, 0.3, 1.05);
  footGeo.translate(0, 0.0018, 0.002);

  const headGeo = new THREE.SphereGeometry(0.0052, 12, 10);
  headGeo.scale(1.05, 0.65, 1.2);
  headGeo.translate(0, 0.0036, 0.012);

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

  // İnce duyargalar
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
    const cyl = new THREE.CylinderGeometry(0.00045, 0.0011, len, 8);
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

  addAntenna(0.0038, 0.0042, 0.014, 0.0105, 0.0085, 0.025);
  addAntenna(-0.0038, 0.0042, 0.014, -0.0105, 0.0085, 0.025);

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
    roughness: 0.24,
    metalness: 0.1,
  });

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    roughness: 0.62,
    metalness: 0.02,
  });

  const antennaMaterial = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    roughness: 0.48,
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