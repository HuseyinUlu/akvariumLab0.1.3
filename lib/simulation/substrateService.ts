/**
 * Katmanlı kum / taban yönetimi.
 *
 * Tüm kum katmanları tek bir kaynaktan hesaplanır:
 * - Her katman kendi kg değerine ve kum tipine göre yükseklik üretir.
 * - Katmanlar alttan yukarıya doğru sırayla istiflenir.
 * - En üstteki katmanın üst yüzeyi "aktif taban" (substrateTop) kabul edilir.
 * - Hiç kum yoksa aktif taban doğrudan cam taban olur.
 */

export interface SandLayerInput {
  slug: string;
  quantity: number;
}

export interface SubstrateLayerMetrics {
  slug: string;
  quantityKg: number;
  density: number;
  height: number;
  bottomY: number;
  topY: number;
}

export interface SubstrateLayout {
  layers: SubstrateLayerMetrics[];
  innerWidth: number;
  innerDepth: number;
  baseArea: number;
  bottomInnerY: number;
  totalHeight: number;
  substrateTop: number;
  hasSand: boolean;
}

export const GLASS_THICKNESS_SCENE = 0.04;
export const MAX_SUBSTRATE_HEIGHT_RATIO = 0.35;

/**
 * 1 kg kumun sahne birimi cinsinden hacim katsayısı.
 * Sahne ölçeğinde 1 birim = 10 cm olduğu için 1 birim³ = 1 litre kabul edilir.
 */
export function getSandDensityFactor(slug: string): number {
  const normalized = (slug || '').toLowerCase();

  if (
    normalized.includes('manado') ||
    normalized.includes('kizil-kil') ||
    normalized.includes('kızıl-kil') ||
    normalized.includes('kirmizi-kil') ||
    normalized.includes('kırmızı-kil')
  ) {
    return 0.85;
  }
  if (
    normalized.includes('aktif') ||
    normalized.includes('soil') ||
    normalized.includes('toprak') ||
    normalized.includes('torf')
  ) {
    return 0.8;
  }
  if (normalized.includes('mercan') || normalized.includes('aragonit')) {
    return 0.75;
  }
  if (normalized.includes('hagen')) {
    return 0.7;
  }
  if (normalized.includes('volkan') || normalized.includes('lav')) {
    return 0.72;
  }

  return 0.65;
}

export interface CalculateSubstrateLayoutParams {
  tankWidth: number;
  tankDepth: number;
  tankHeight: number;
  layers: SandLayerInput[];
  glassThickness?: number;
  maxHeightRatio?: number;
}

/**
 * Kum katmanlarını alttan yukarıya istifler ve aktif taban yüksekliğini döndürür.
 * Hiç geçerli katman yoksa substrateTop cam taban seviyesine eşitlenir.
 */
export function calculateSubstrateLayout({
  tankWidth,
  tankDepth,
  tankHeight,
  layers,
  glassThickness = GLASS_THICKNESS_SCENE,
  maxHeightRatio = MAX_SUBSTRATE_HEIGHT_RATIO,
}: CalculateSubstrateLayoutParams): SubstrateLayout {
  const innerWidth = Math.max(0.1, tankWidth - glassThickness * 2);
  const innerDepth = Math.max(0.1, tankDepth - glassThickness * 2);
  const baseArea = Math.max(0.001, innerWidth * innerDepth);
  const bottomInnerY = -tankHeight / 2 + glassThickness;

  const validLayers = layers.filter(
    (layer) => Number.isFinite(layer.quantity) && layer.quantity > 0
  );

  const rawLayers = validLayers.map((layer) => {
    const density = getSandDensityFactor(layer.slug);

    return {
      slug: layer.slug,
      quantityKg: layer.quantity,
      density,
      rawHeight: (layer.quantity * density) / baseArea,
    };
  });

  const totalRawHeight = rawLayers.reduce(
    (sum, layer) => sum + layer.rawHeight,
    0
  );
  const maxHeight = Math.max(0, tankHeight * maxHeightRatio);
  const scale =
    totalRawHeight > maxHeight && totalRawHeight > 0
      ? maxHeight / totalRawHeight
      : 1;

  let cumulativeHeight = 0;
  const layerMetrics: SubstrateLayerMetrics[] = rawLayers.map((layer) => {
    const height = Math.max(0, layer.rawHeight * scale);
    const bottomY = bottomInnerY + cumulativeHeight;
    const topY = bottomY + height;

    cumulativeHeight += height;

    return {
      slug: layer.slug,
      quantityKg: layer.quantityKg,
      density: layer.density,
      height,
      bottomY,
      topY,
    };
  });

  const totalHeight = cumulativeHeight;
  const hasSand = layerMetrics.length > 0 && totalHeight > 0.0001;
  const substrateTop = hasSand ? bottomInnerY + totalHeight : bottomInnerY;

  return {
    layers: layerMetrics,
    innerWidth,
    innerDepth,
    baseArea,
    bottomInnerY,
    totalHeight,
    substrateTop,
    hasSand,
  };
}
