import * as THREE from 'three';

export type SnailSpeciesType = 'elma' | 'nerite' | 'ramshorn' | 'minare';

export interface SnailAnatomyGeometries {
  shellGeometry: THREE.BufferGeometry;
  bodyGeometry: THREE.BufferGeometry;
}

export function resolveSnailSpecies(
  slug?: string | null,
  species?: string | null,
  variant?: string | null,
  name?: string | null
): SnailSpeciesType {
  const combined = `${slug ?? ''} ${species ?? ''} ${variant ?? ''} ${name ?? ''}`
    .toLowerCase()
    .trim();

  if (
    combined.includes('nerite') ||
    combined.includes('zebra') ||
    combined.includes('boynuz')
  ) {
    return 'nerite';
  }

  if (
    combined.includes('ramshorn') ||
    combined.includes('koç') ||
    combined.includes('koc') ||
    combined.includes('tekerlek')
  ) {
    return 'ramshorn';
  }

  if (
    combined.includes('minare') ||
    combined.includes('trumpet') ||
    combined.includes('malaysian') ||
    combined.includes('koni') ||
    combined.includes('sivri')
  ) {
    return 'minare';
  }

  return 'elma';
}

export function buildSnailGeometries(
  species: SnailSpeciesType = 'elma'
): SnailAnatomyGeometries {
  // 1. KABUK GEOMETRİSİ (Tür bazlı sarmal, kule yüksekliği ve vertex renk deseni)
  const uSteps = species === 'minare' ? 68 : 56;
  const vSteps = 24;
  const positions: number[] = [];
  const colors: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const baseColor = new THREE.Color();
  const stripeColor = new THREE.Color();
  const tmpColor = new THREE.Color();

  let turns = 2.8;
  let growthPow = 0.85;
  let tubeBase = 0.014;
  let spiralBase = 0.012;
  let spireBase = 0.011;
  let yLift = 0.008;

  switch (species) {
    case 'nerite':
      turns = 2.1;
      growthPow = 0.72;
      tubeBase = 0.011;
      spiralBase = 0.008;
      spireBase = 0.004;
      yLift = 0.008;
      baseColor.set('#d97706');
      stripeColor.set('#18181b');
      break;

    case 'ramshorn':
      // Planorbid / tekerlek formunda yatay düzlemde sıkı sarmal kabuk
      turns = 3.2;
      growthPow = 0.78;
      tubeBase = 0.0115;
      spiralBase = 0.011;
      spireBase = 0.0015;
      yLift = 0.012;
      baseColor.set('#dc2626');
      stripeColor.set('#7f1d1d');
      break;

    case 'minare':
      // Konik / sivri kule formunda uzayan kabuk
      turns = 4.4;
      growthPow = 0.92;
      tubeBase = 0.0105;
      spiralBase = 0.0065;
      spireBase = 0.032;
      yLift = 0.007;
      baseColor.set('#a8a29e');
      stripeColor.set('#44403c');
      break;

    case 'elma':
    default:
      turns = 2.8;
      growthPow = 0.85;
      tubeBase = 0.014;
      spiralBase = 0.012;
      spireBase = 0.011;
      yLift = 0.008;
      baseColor.set('#f59e0b');
      stripeColor.set('#b45309');
      break;
  }

  for (let i = 0; i <= uSteps; i++) {
    const u = i / uSteps;
    const theta = u * turns * Math.PI * 2;
    const growth = Math.pow(u, growthPow);
    const tubeRadius = tubeBase * growth + 0.0015;
    const spiralRadius = spiralBase * growth;

    const spireOffset =
      species === 'minare'
        ? (1 - u) * spireBase - (1 - growth) * 0.006
        : (1 - u) * spireBase;

    for (let j = 0; j <= vSteps; j++) {
      const v = j / vSteps;
      const phi = v * Math.PI * 2;
      const localR = spiralRadius + tubeRadius * Math.cos(phi);

      const x = localR * Math.cos(theta);
      const z = localR * Math.sin(theta);
      const y = tubeRadius * Math.sin(phi) + spireOffset + yLift;

      positions.push(x, y, z);
      uvs.push(u, v);

      if (species === 'nerite') {
        const stripeWave = Math.sin(theta * 5.0 + Math.sin(phi * 2.0) * 0.9);
        const factor = stripeWave > 0.05 ? 1.0 : 0.0;
        tmpColor.copy(baseColor).lerp(stripeColor, factor);
      } else if (species === 'ramshorn') {
        const band = (Math.sin(theta * 4.0 + phi) + 1) * 0.22;
        tmpColor.copy(baseColor).lerp(stripeColor, band);
      } else if (species === 'minare') {
        const speckWave =
          Math.sin(theta * 6.0) * 0.5 + Math.cos(u * 26.0 + phi * 2.0) * 0.5;
        const factor = speckWave > 0.25 ? 0.85 : 0.15;
        tmpColor.copy(baseColor).lerp(stripeColor, factor);
      } else {
        const band = (Math.sin(theta * 3.0) + 1) * 0.12;
        tmpColor.copy(baseColor).lerp(stripeColor, band);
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
  shellGeometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shellGeometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  shellGeometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  shellGeometry.setIndex(indices);
  shellGeometry.computeVertexNormals();

  // 2. AYAK / GÖVDE GEOMETRİSİ
  const footRadius =
    species === 'nerite'
      ? 0.006
      : species === 'ramshorn'
        ? 0.0055
        : species === 'minare'
          ? 0.005
          : 0.0075;

  const footLength =
    species === 'nerite'
      ? 0.014
      : species === 'ramshorn'
        ? 0.016
        : species === 'minare'
          ? 0.024
          : 0.022;

  const bodyGeo = new THREE.CapsuleGeometry(footRadius, footLength, 8, 14);
  bodyGeo.rotateX(Math.PI / 2);
  bodyGeo.scale(1.15, 0.45, 1.0);
  bodyGeo.translate(0, 0.002, 0.002);

  return {
    shellGeometry,
    bodyGeometry: bodyGeo,
  };
}