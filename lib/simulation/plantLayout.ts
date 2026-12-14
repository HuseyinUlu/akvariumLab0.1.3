import { Product } from '../supabase/catalogService';

/**
 * Bitki yerleşimi için ortak ölçüler.
 *
 * `footprint` değerleri, canlı (living) bitki modelinin taban noktasından
 * itibaren yatay en uzak noktasıdır (sahne birimi). Cam taşmasını engellemek
 * için tam yarıçap kullanılır; bitkilerin gövdelerinin birbirine girmemesi
 * için bunun %70'i (`spacing`) kullanılır.
 *
 * Modeller büyütülürse buradaki değerler de güncellenmelidir.
 */
export type PlantLayoutKind =
  | 'amazon-hanceri'
  | 'anubias-barteri'
  | 'cryptocoryne'
  | 'java-fern'
  | 'java-moss'
  | 'ludwigia'
  | 'tilki-kuyrugu'
  | 'vallisneria'
  | 'anubias';

export interface PlantIdentity {
  slug?: string | null;
  name?: string | null;
  species?: string | null;
}

const PLANT_FOOTPRINT_RADII: Record<PlantLayoutKind, number> = {
  'amazon-hanceri': 1.87,
  'anubias-barteri': 0.76,
  cryptocoryne: 1.23,
  'java-fern': 1.17,
  'java-moss': 0.57,
  ludwigia: 0.31,
  'tilki-kuyrugu': 0.28,
  vallisneria: 1.47,
  anubias: 0.78,
};

/** Yerleşimde bitki gövdelerinin birbirine girmesini engelleyen oran. */
const PLANT_SPACING_FACTOR = 0.7;

/** Cam ile bitki arasında bırakılan güvenlik payı (sahne birimi). */
const GLASS_MARGIN = 0.03;

export function getPlantLayoutKind(product: PlantIdentity): PlantLayoutKind {
  const text = `${product.slug || ''} ${product.name || ''} ${product.species || ''}`.toLowerCase();

  if (text.includes('amazon') || text.includes('hancer') || text.includes('hançer')) {
    return 'amazon-hanceri';
  }
  if (text.includes('barteri')) {
    return 'anubias-barteri';
  }
  if (text.includes('crypto')) {
    return 'cryptocoryne';
  }
  if (text.includes('fern') || text.includes('egrelti') || text.includes('eğrelti')) {
    return 'java-fern';
  }
  if (text.includes('moss') || text.includes('yosun')) {
    return 'java-moss';
  }
  if (text.includes('ludwigia') || text.includes('kirmizi') || text.includes('kırmızı')) {
    return 'ludwigia';
  }
  if (
    text.includes('tilki') ||
    text.includes('kuyrugu') ||
    text.includes('kuyruğu') ||
    text.includes('lepistes')
  ) {
    return 'tilki-kuyrugu';
  }
  if (text.includes('vallisneria') || text.includes('saz')) {
    return 'vallisneria';
  }

  return 'anubias';
}

/** Bitkinin cam kenarına taşmaması için kullanılan tam yatay yarıçap. */
export function getPlantFootprintRadius(product: PlantIdentity): number {
  return PLANT_FOOTPRINT_RADII[getPlantLayoutKind(product)];
}

/** Çakışma kontrolünde kullanılan, gövdeleri ayıran daha dar yarıçap. */
export function getPlantSpacingRadius(product: PlantIdentity): number {
  return getPlantFootprintRadius(product) * PLANT_SPACING_FACTOR;
}

/**
 * Tankın iç yarı genişliğine/derinliğine sığmayan büyük modelleri (amazon
 * hançeri, vallisneria gibi) camdan taşmayacak şekilde küçültmek için
 * kullanılacak ölçek üst sınırı. 1'den büyük değer döndürmez.
 */
export function getPlantFitScale(
  product: PlantIdentity,
  halfWidth: number,
  halfDepth: number,
  margin = GLASS_MARGIN
): number {
  const footprint = getPlantFootprintRadius(product);
  if (footprint <= 0.0001) return 1;

  const available = Math.min(halfWidth, halfDepth) - margin;
  if (available <= 0.05) return 0.35;

  return Math.max(0.35, Math.min(1, available / footprint));
}

export interface PlantObstacle {
  x: number;
  z: number;
  radius: number;
}

export interface PlantSpot {
  x: number;
  z: number;
  clearance: number;
}

const GOLDEN_STEP_A = 0.7548776662466927;
const GOLDEN_STEP_B = 0.5698402909980532;

function clampToRange(value: number, min: number, max: number): number {
  if (min > max) return (min + max) / 2;
  return Math.max(min, Math.min(max, value));
}

/** Yarıçap tanktan büyükse cam sınırı içinde kalacak şekilde daraltılır. */
function clampFootprint(
  footprintRadius: number,
  halfWidth: number,
  halfDepth: number,
  margin: number
): number {
  const maxX = Math.max(0, halfWidth - margin);
  const maxZ = Math.max(0, halfDepth - margin);
  return Math.max(0, Math.min(footprintRadius, maxX, maxZ));
}

/**
 * Altın oranlı düşük ayrık dizilimle boş bir taban noktası arar.
 * Tüm adaylar doluysa en geniş boşluğa sahip noktayı döndürür.
 */
export function findOpenPlantSpot({
  halfWidth,
  halfDepth,
  footprintRadius,
  spacingRadius,
  obstacles,
  margin = GLASS_MARGIN,
  gap = 0.06,
  attempts = 280,
}: {
  halfWidth: number;
  halfDepth: number;
  footprintRadius: number;
  spacingRadius: number;
  obstacles: PlantObstacle[];
  margin?: number;
  gap?: number;
  attempts?: number;
}): PlantSpot {
  const foot = clampFootprint(footprintRadius, halfWidth, halfDepth, margin);
  const minX = -halfWidth + foot + margin;
  const maxX = halfWidth - foot - margin;
  const minZ = -halfDepth + foot + margin;
  const maxZ = halfDepth - foot - margin;

  const xRange = Math.max(0, maxX - minX);
  const zRange = Math.max(0, maxZ - minZ);
  const centerX = xRange > 0 ? (minX + maxX) / 2 : 0;
  const centerZ = zRange > 0 ? (minZ + maxZ) / 2 : 0;

  const clearanceAt = (x: number, z: number): number => {
    let clearance = Number.POSITIVE_INFINITY;
    for (const obstacle of obstacles) {
      const distance = Math.hypot(x - obstacle.x, z - obstacle.z);
      clearance = Math.min(
        clearance,
        distance - spacingRadius - obstacle.radius - gap
      );
    }
    return clearance;
  };

  if (xRange <= 0.0001 && zRange <= 0.0001) {
    return { x: centerX, z: centerZ, clearance: clearanceAt(centerX, centerZ) };
  }

  let best: PlantSpot = {
    x: centerX,
    z: centerZ,
    clearance: clearanceAt(centerX, centerZ),
  };

  for (let i = 0; i < attempts; i++) {
    const u = (0.5 + i * GOLDEN_STEP_A) % 1;
    const v = (0.5 + i * GOLDEN_STEP_B + 0.31) % 1;
    const x = xRange > 0 ? minX + u * xRange : centerX;
    const z = zRange > 0 ? minZ + v * zRange : centerZ;
    const clearance = clearanceAt(x, z);

    if (clearance >= 0) {
      return { x, z, clearance };
    }
    if (clearance > best.clearance) {
      best = { x, z, clearance };
    }
  }

  return best;
}

/**
 * Sürükleme sırasında bitkiyi diğer bitkilerden dışarı iter ve cam sınırları
 * içinde tutar. Birkaç gevşetme turuyla üst üste binmeleri çözer.
 */
export function resolvePlantOverlap({
  x,
  z,
  footprintRadius,
  spacingRadius,
  halfWidth,
  halfDepth,
  obstacles,
  margin = GLASS_MARGIN,
  gap = 0.06,
  iterations = 12,
}: {
  x: number;
  z: number;
  footprintRadius: number;
  spacingRadius: number;
  halfWidth: number;
  halfDepth: number;
  obstacles: PlantObstacle[];
  margin?: number;
  gap?: number;
  iterations?: number;
}): { x: number; z: number } {
  const foot = clampFootprint(footprintRadius, halfWidth, halfDepth, margin);
  const minX = -halfWidth + foot + margin;
  const maxX = halfWidth - foot - margin;
  const minZ = -halfDepth + foot + margin;
  const maxZ = halfDepth - foot - margin;

  let px = clampToRange(x, minX, maxX);
  let pz = clampToRange(z, minZ, maxZ);

  for (let iteration = 0; iteration < iterations; iteration++) {
    let moved = false;

    for (const obstacle of obstacles) {
      let dx = px - obstacle.x;
      let dz = pz - obstacle.z;
      let distance = Math.hypot(dx, dz);
      const minDistance = spacingRadius + obstacle.radius + gap;

      if (distance >= minDistance) continue;

      if (distance < 0.0001) {
        const angle = iteration * 2.3999632;
        dx = Math.cos(angle);
        dz = Math.sin(angle);
        distance = 1;
      }

      const push = minDistance - distance;
      px += (dx / distance) * push;
      pz += (dz / distance) * push;
      moved = true;
    }

    px = clampToRange(px, minX, maxX);
    pz = clampToRange(pz, minZ, maxZ);

    if (!moved) break;
  }

  return { x: px, z: pz };
}

/** Ürünü tanımlamak için gereken en küçük alan (Product ile uyumludur). */
export type PlantProductIdentity = Pick<Product, 'slug' | 'name' | 'species'>;
