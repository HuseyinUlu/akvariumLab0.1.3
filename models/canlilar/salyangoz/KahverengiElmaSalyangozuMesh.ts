import * as THREE from 'three';
import { SnailModelBundle } from './ElmaSalyangozuMesh';

/**
 * Kahverengi Elma Salyangozu (Pomacea bridgesii - Wild/Chestnut) Anatomik Modeli
 * - Kestane kahverengi tonlarında, koyu sarmal bantlı kabuk
 * - Koyu benekli gri-kahverengi kaslı tutunma ayağı ve duyargalar
 */
export function createKahverengiElmaSalyangozuModel(): SnailModelBundle {
  const turns = 3.2;
  const uSteps = 64;
  const vSteps = 26;

  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const chestnutBase = new THREE.Color('#78350f');
  const darkBand = new THREE.Color('#291509');
  const warmHighlight = new THREE.Color('#b45309');
  const tmpColor = new THREE.Color();

  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    const theta = u * turns * Math.PI * 2;
    const growth = Math.pow(u, 0.87);

    const tubeRadius = 0.016 * growth + 0.0015;
    const spiralRadius = 0.014 * growth;
    const spireLift = (1 - u) * 0.017;

    for (let j = 0; j <= vSteps; j++) {
      const v = j / vSteps;
      const phi = v * Math.PI * 2;

      const localR = spiralRadius + tubeRadius * Math.cos(phi);
      const x = localR * Math.cos(theta);
      const z = localR * Math.sin(theta);
      const y = tubeRadius * Math.sin(phi) + spireLift + 0.0115;

      positions.push(x, y, z);
      uvs.push(u, v);

      // Koyu sarmal bantlar ve doğal kabuk geçişleri
      const spiralStripe = Math.sin(phi * 3.0 + theta * 0.45) * 0.5 + 0.5;
      const growthRidge = Math.max(0, Math.sin(theta * 12.0) * 0.16);
      tmpColor
        .copy(chestnutBase)
        .lerp(darkBand, spiralStripe * 0.55 + growthRidge);
      if (Math.sin(phi) > 0.76) {
        tmpColor.lerp(warmHighlight, 0.22);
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

  // Geniş tutunma tabanı + baş bölgesi (+Z ileri)
  const footGeo = new THREE.CapsuleGeometry(0.0088, 0.025, 8, 16);
  footGeo.rotateX(Math.PI / 2);
  footGeo.scale(1.3, 0.42, 1.16);
  footGeo.translate(0, 0.0025, 0.004);

  const headGeo = new THREE.SphereGeometry(0.0076, 12, 10);
  headGeo.scale(1.06, 0.76, 1.25);
  headGeo.translate(0, 0.0056, 0.0175);

  const nonIdxFoot = footGeo.toNonIndexed();
  const nonIdxHead = headGeo.toNonIndexed();
  const totalBodyVerts =
    nonIdxFoot.attributes.position.count + nonIdxHead.attributes.position.count;
  const bodyPos = new Float32Array(totalBodyVerts * 3);
  const bodyNorm = new Float32Array(totalBodyVerts * 3);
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

  // Uzun ön duyargalar + göz sapları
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

  addAntenna(0.0045, 0.007, 0.021, 0.0135, 0.0135, 0.036, 0.0014);
  addAntenna(-0.0045, 0.007, 0.021, -0.0135, 0.0135, 0.036, 0.0014);
  addAntenna(0.0065, 0.0075, 0.019, 0.0112, 0.0115, 0.0275, 0.0012);
  addAntenna(-0.0065, 0.0075, 0.019, -0.0112, 0.0115, 0.0275, 0.0012);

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
    roughness: 0.34,
    metalness: 0.06,
  });

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color: '#57534e',
    roughness: 0.72,
    metalness: 0.02,
  });

  const antennaMaterial = new THREE.MeshStandardMaterial({
    color: '#78716c',
    roughness: 0.58,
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