import * as THREE from 'three';
import { TankItem, CompatibilityRule } from '../supabase/catalogService';
import { PlacedSceneItem, TankBounds } from '../../types/aquarium';
import {
  calculateOutdoorTemperature,
  calculateWaterTemperature,
  TimeOfDay,
} from './climateService';
import {
  calculateSubstrateLayout,
  SandLayerInput,
} from './substrateService';

export interface WaterVisualState {
  phase: 'clean' | 'moderate' | 'algae' | 'tannin' | 'critical';
  waterPhase: 1 | 2 | 3;
  phaseBlend: number;
  color: string;
  opacity: number;
  roughness: number;
  label: string;
  isLethal: boolean;
  clarity: number;
  tintLabel: string;
}

export interface EcosystemStatus {
  ph: number;
  temperature: number;
  outdoorTemp?: number;
  timeOfDay?: 'day' | 'night';
  city?: string;
  monthOverride?: number | null;
  manualWaterTemp?: number | null;
  bioLoad: number;
  ammonia: number;
  nitrite: number;
  nitrate: number;
  oxygen: number;
  co2: number;
  ppm: number;
  tdsPpm: number;
  gh: number;
  kh: number;
  totalLumens: number;
  lightHours: number;
  lumenPerLiter: number;
  algaeLevel: number;
  totalSandKg: number;
  sandDepthCm: number;
  totalAirPumpOutlets: number;
  totalAirDrivenDevices: number;
  connectedAirDrivenDevices: number;
  disconnectedAirDrivenDevices: number;
  photosynthesisEfficiency: number; // % cinsinden fotosentez seviyesi (0 - 150)
  lightSpectrumType: 'none' | 'beyaz' | 'beyaz-mavi' | 'uc-renk';
  plantNetOxygenDelta: number; // Bitkilerin günlük ortalama net O2 katkısı (+/- mg/L)
  waterVisuals: WaterVisualState;
  warnings: string[];
  positiveNotes: string[];
  isHealthy: boolean;
  maxPlants: number;
  currentPlants: number;
}

export interface TankDimensionsCm {
  width: number;
  depth: number;
  height: number;
  widthCm: number;
  depthCm: number;
  heightCm: number;
  sceneWidth: number;
  sceneHeight: number;
  sceneDepth: number;
}

export function getTankDimensionsCm(tankCapacity: number): TankDimensionsCm {
  if (tankCapacity === 200) {
    return {
      width: 100,
      depth: 40,
      height: 50,
      widthCm: 100,
      depthCm: 40,
      heightCm: 50,
      sceneWidth: 10.0,
      sceneHeight: 5.0,
      sceneDepth: 4.0,
    };
  }
  if (tankCapacity === 100) {
    return {
      width: 80,
      depth: 35,
      height: 40,
      widthCm: 80,
      depthCm: 35,
      heightCm: 40,
      sceneWidth: 8.0,
      sceneHeight: 4.0,
      sceneDepth: 3.5,
    };
  }
  return {
    width: 50,
    depth: 30,
    height: 35,
    widthCm: 50,
    depthCm: 30,
    heightCm: 35,
    sceneWidth: 5.0,
    sceneHeight: 3.5,
    sceneDepth: 3.0,
  };
}

/**
 * Tank kapasitesine göre izin verilen maksimum bitki sayısı:
 * 50L -> 7 bitki
 * 100L -> 15 bitki
 * 200L -> 30 bitki
 */
export function getMaxPlantsForTank(tankCapacity: number): number {
  if (tankCapacity <= 50) return 7;
  if (tankCapacity <= 100) return 15;
  if (tankCapacity <= 200) return 30;
  return Math.floor(tankCapacity * 0.15);
}

export interface TankZones {
  maxSandKg: number;
  totalSandKg: number;
  sandVolumeLt: number;
  sandHeightRatio: number;
  sandHeight: number;
  sandTopY: number;
  usableWaterHeight: number;
  zones: {
    dip: [number, number];
    orta: [number, number];
    ust: [number, number];
  };
}

export function calculateTankZones(
  tankVolume: number,
  totalSandKg: number,
  tankBottomY: number,
  waterSurfaceY: number
): TankZones {
  const maxSandKg = Math.floor((tankVolume * 0.25) / 0.65);
  const clampedSandKg = Math.max(0, totalSandKg);
  const sandVolumeLt = clampedSandKg * 0.65;
  const sandHeightRatio =
    tankVolume > 0 ? Math.min(sandVolumeLt / tankVolume, 0.3) : 0;
  const totalWaterHeight = waterSurfaceY - tankBottomY;
  const sandHeight = totalWaterHeight * sandHeightRatio;
  const sandTopY = tankBottomY + sandHeight;
  const usableWaterHeight = Math.max(0.1, waterSurfaceY - sandTopY);

  return {
    maxSandKg,
    totalSandKg: clampedSandKg,
    sandVolumeLt,
    sandHeightRatio,
    sandHeight,
    sandTopY,
    usableWaterHeight,
    zones: {
      dip: [sandTopY + 0.08, sandTopY + usableWaterHeight * 0.33],
      orta: [sandTopY + usableWaterHeight * 0.33, sandTopY + usableWaterHeight * 0.66],
      ust: [sandTopY + usableWaterHeight * 0.66, waterSurfaceY - 0.08],
    },
  };
}

export function calculateTankBounds(
  tankCapacity: number,
  totalSandKg = 0,
  sandLayers?: SandLayerInput[]
): TankBounds {
  const dims = getTankDimensionsCm(tankCapacity);
  const width = dims.sceneWidth;
  const height = dims.sceneHeight;
  const depth = dims.sceneDepth;
  const glassThickness = 0.04;
  const innerW = Math.max(0.2, width - glassThickness * 2);
  const innerD = Math.max(0.2, depth - glassThickness * 2);
  const waterTop = height / 2 - 0.15;

  const layerInputs: SandLayerInput[] =
    sandLayers && sandLayers.length > 0
      ? sandLayers
      : [{ slug: '', quantity: Math.max(0, totalSandKg) }];

  const substrateLayout = calculateSubstrateLayout({
    tankWidth: width,
    tankDepth: depth,
    tankHeight: height,
    layers: layerInputs,
    glassThickness,
  });
  const substrateTop = substrateLayout.substrateTop;

  return {
    width,
    height,
    depth,
    waterLevel: waterTop,
    glassThickness,
    minX: -innerW / 2,
    maxX: innerW / 2,
    minY: -height / 2 + glassThickness,
    maxY: height / 2,
    minZ: -innerD / 2,
    maxZ: innerD / 2,
    substrateTop,
    waterTop,
  };
}

export function isSpongeFilterProduct(product: TankItem['product']): boolean {
  const slug = (product.slug || '').toLowerCase();
  const name = (product.name || '').toLowerCase();
  return (
    product.needs_air_pump === true ||
    slug.includes('pipo') ||
    slug.includes('sunger') ||
    slug.includes('sponge') ||
    name.includes('pipo') ||
    name.includes('sünger') ||
    name.includes('sunger')
  );
}

export function isAirDrivenDevice(product: TankItem['product']): boolean {
  const sub = (product.sub_category || '').toLowerCase();
  const slug = (product.slug || '').toLowerCase();
  const name = (product.name || '').toLowerCase();
  return (
    product.needs_air_pump === true ||
    sub === 'hava-taslari' ||
    sub === 'hava-tasi' ||
    slug.includes('hava-tasi') ||
    slug.includes('difuzor') ||
    name.includes('hava taşı') ||
    name.includes('difüzör') ||
    isSpongeFilterProduct(product)
  );
}

export function getAirPumpOutletCount(product: TankItem['product']): number {
  const raw = Number((product as any).outlet_count ?? (product as any).outlets ?? 0);
  if (raw > 0) return raw;
  const slug = (product.slug || '').toLowerCase();
  const name = (product.name || '').toLowerCase();
  if (
    slug.includes('cift') ||
    slug.includes('ikili') ||
    slug.includes('2-cikis') ||
    slug.includes('8w') ||
    name.includes('çift') ||
    name.includes('ikili')
  ) {
    return 2;
  }
  return 1;
}

export function isHeaterItem(product: TankItem['product']): boolean {
  const sub = (product.sub_category || '').toLowerCase();
  const slug = (product.slug || '').toLowerCase();
  const name = (product.name || '').toLowerCase();
  return (
    sub === 'isiticilar' ||
    sub === 'isitici' ||
    slug.includes('isitici') ||
    name.includes('ısıtıcı') ||
    name.includes('isitici')
  );
}

export function findValidPlacement(
  product: TankItem['product'],
  existingItems: PlacedSceneItem[],
  bounds: TankBounds
): [number, number, number] {
  const randX = (margin = 0.35) =>
    (Math.random() * 2 - 1) * Math.max(0.2, bounds.width / 2 - margin);
  const randZ = (margin = 0.35) =>
    (Math.random() * 2 - 1) * Math.max(0.2, bounds.depth / 2 - margin);

  if (product.sub_category === 'hava-motorlari') {
    const pumpIndex = existingItems.filter(
      (i) => i.product.sub_category === 'hava-motorlari'
    ).length;
    const x = -bounds.width / 2 - 0.78;
    const startZ = bounds.depth / 2 - 0.55;
    const stepZ = Math.max(0.75, (bounds.depth - 0.85) / 3);
    const z = startZ - Math.min(3, pumpIndex) * stepZ;
    return [x, -bounds.height / 2, z];
  }

  if (product.sub_category === 'aydinlatmalar') {
    return [0, bounds.height / 2, 0];
  }

  if (
    product.category === 'kumlar' ||
    product.category === 'bitkiler' ||
    product.sub_category === 'hava-taslari' ||
    isSpongeFilterProduct(product)
  ) {
    return [randX(0.45), bounds.substrateTop, randZ(0.45)];
  }

  if (
    isHeaterItem(product) ||
    product.sub_category === 'filtreler' ||
    product.sub_category === 'ic-filtreler'
  ) {
    if (!isSpongeFilterProduct(product)) {
      return [
        bounds.maxX - 0.25,
        Math.max(bounds.substrateTop + 0.1, bounds.waterTop - 1.05),
        bounds.minZ + 0.15,
      ];
    }
  }

  const usableH = Math.max(0.4, bounds.waterTop - bounds.substrateTop);
  let y = bounds.substrateTop + usableH * 0.5;
  if (product.swim_zone === 'dip') {
    y = bounds.substrateTop + 0.12 + Math.random() * (usableH * 0.2);
  } else if (product.swim_zone === 'ust') {
    y = bounds.substrateTop + usableH * (0.68 + Math.random() * 0.22);
  } else {
    y = bounds.substrateTop + usableH * (0.32 + Math.random() * 0.36);
  }
  return [randX(0.4), y, randZ(0.4)];
}

/**
 * Tanktaki aktif aydınlatma ürününe göre spektrum tipini ve fotosentez çarpanını belirler.
 */
function resolveLightPhotosynthesisFactor(tankItems: TankItem[]): {
  spectrumType: 'none' | 'beyaz' | 'beyaz-mavi' | 'uc-renk';
  spectrumMultiplier: number;
  spectrumLabel: string;
} {
  const lightItem = tankItems.find((item) => {
    if (item.quantity <= 0) return false;
    const sub = (item.product.sub_category || '').toLowerCase();
    const slug = (item.product.slug || '').toLowerCase();
    const name = (item.product.name || '').toLowerCase();
    return (
      sub === 'aydinlatmalar' ||
      sub === 'isiklar' ||
      slug.startsWith('led-') ||
      name.includes('aydınlatma') ||
      (item.product.lumen || 0) > 0
    );
  });

  if (!lightItem) {
    return {
      spectrumType: 'none',
      spectrumMultiplier: 0.35,
      spectrumLabel: 'Armatür Yok (Ortam Işığı)',
    };
  }

  const p = lightItem.product;
  const spec = (p.light_spectrum || '').toLowerCase();
  const slug = (p.slug || '').toLowerCase();
  const name = (p.name || '').toLowerCase();
  const combined = `${spec} ${slug} ${name}`;

  if (
    combined.includes('uc-renk') ||
    combined.includes('3-renk') ||
    combined.includes('üç renk') ||
    combined.includes('full-spectrum') ||
    combined.includes('rgb') ||
    combined.includes('wrgb')
  ) {
    return {
      spectrumType: 'uc-renk',
      spectrumMultiplier: 1.35,
      spectrumLabel: 'Üç Renk / Full Spectrum (Yüksek Klorofil Verimi)',
    };
  }

  if (
    combined.includes('mavi') ||
    combined.includes('marine') ||
    (p.kelvin && p.kelvin >= 10000)
  ) {
    return {
      spectrumType: 'beyaz-mavi',
      spectrumMultiplier: 0.75,
      spectrumLabel: 'Beyaz-Mavi Spektrum (Düşük Kırmızı Dalga Boyu)',
    };
  }

  return {
    spectrumType: 'beyaz',
    spectrumMultiplier: 1.0,
    spectrumLabel: 'Gün Işığı / Beyaz Spektrum (Dengeli)',
  };
}

function computeBlendedWaterVisuals(params: {
  ammonia: number;
  nitrite: number;
  nitrate: number;
  oxygen: number;
  algaeLevel: number;
  tanninScore: number;
  temperature: number;
  warnings: string[];
}): WaterVisualState {
  const { ammonia, nitrite, nitrate, oxygen, algaeLevel, tanninScore, temperature } = params;

  const pollutionFactor = Math.min(
    1,
    Math.max(
      ammonia / 0.8,
      nitrite / 1.5,
      nitrate / 40.0,
      oxygen < 4.5 ? (4.5 - oxygen) / 2.5 : 0
    )
  );

  let coldFactor = 0;
  let hotFactor = 0;
  let tempTargetColor: THREE.Color | null = null;
  if (temperature < 15) {
    const t = Math.min(1, (15 - temperature) / 10);
    coldFactor = 0.65 + t * 0.35;
    tempTargetColor = new THREE.Color('#2563eb').lerp(new THREE.Color('#1e3a8a'), t);
  } else if (temperature < 20) {
    const t = (20 - temperature) / 5;
    coldFactor = 0.25 + t * 0.38;
    tempTargetColor = new THREE.Color('#7dd3fc').lerp(new THREE.Color('#38bdf8'), t);
  } else if (temperature > 35) {
    const t = Math.min(1, (temperature - 35) / 8);
    hotFactor = 0.78 + t * 0.22;
    tempTargetColor = new THREE.Color('#dc2626').lerp(new THREE.Color('#7f1d1d'), t);
  } else if (temperature > 30) {
    const t = (temperature - 30) / 5;
    hotFactor = 0.35 + t * 0.42;
    tempTargetColor = new THREE.Color('#f87171').lerp(new THREE.Color('#ef4444'), t);
  }

  let algaeFactor = 0;
  let algaeTargetColor: THREE.Color | null = null;
  if (algaeLevel >= 50) {
    const t = Math.min(1, (algaeLevel - 50) / 50);
    algaeFactor = 0.72 + t * 0.28;
    algaeTargetColor = new THREE.Color('#16a34a').lerp(new THREE.Color('#14532d'), t);
  } else if (algaeLevel >= 25) {
    const t = (algaeLevel - 25) / 25;
    algaeFactor = 0.45 + t * 0.25;
    algaeTargetColor = new THREE.Color('#4ade80').lerp(new THREE.Color('#16a34a'), t);
  } else if (algaeLevel >= 10) {
    const t = (algaeLevel - 10) / 15;
    algaeFactor = 0.2 + t * 0.24;
    algaeTargetColor = new THREE.Color('#bbf7d0').lerp(new THREE.Color('#4ade80'), t);
  }

  const tanninFactor = Math.min(1, tanninScore / 10);

  const isLethal =
    ammonia >= 1.0 ||
    nitrite >= 2.0 ||
    oxygen <= 3.2 ||
    temperature < 20 ||
    temperature > 30;

  const baseClearColor = new THREE.Color('#0284c7');
  const yellowColor = new THREE.Color('#facc15');
  const darkYellowColor = new THREE.Color('#a16207');
  const finalColor = baseClearColor.clone();

  if (tempTargetColor && coldFactor > 0) {
    finalColor.lerp(tempTargetColor, Math.min(0.88, coldFactor * 0.88));
  }
  if (tempTargetColor && hotFactor > 0) {
    finalColor.lerp(tempTargetColor, Math.min(0.88, hotFactor * 0.88));
  }
  if (pollutionFactor > 0.08) {
    const pollutionColor = yellowColor
      .clone()
      .lerp(darkYellowColor, Math.min(1, pollutionFactor * 1.15));
    finalColor.lerp(pollutionColor, Math.min(0.82, pollutionFactor * 0.85));
  }
  if (algaeTargetColor && algaeFactor > 0) {
    finalColor.lerp(algaeTargetColor, Math.min(0.86, algaeFactor * 0.88));
  }
  if (tanninFactor > 0.1) {
    finalColor.lerp(new THREE.Color('#b45309'), tanninFactor * 0.55);
  }

  let waterPhase: 1 | 2 | 3 = 1;
  let phaseBlend = 0;
  const maxStress = Math.max(pollutionFactor, hotFactor, coldFactor, algaeFactor);

  if (
    ammonia >= 1.0 ||
    nitrite >= 2.0 ||
    oxygen <= 3.2 ||
    temperature < 15 ||
    temperature > 35 ||
    algaeLevel >= 50 ||
    maxStress >= 0.68
  ) {
    waterPhase = 3;
    phaseBlend = Math.min(1, Math.max(0, (maxStress - 0.65) / 0.35));
  } else if (
    maxStress >= 0.2 ||
    temperature < 20 ||
    temperature > 30 ||
    algaeLevel >= 10
  ) {
    waterPhase = 2;
    phaseBlend = Math.min(1, Math.max(0.15, (maxStress - 0.15) / 0.5));
  } else {
    waterPhase = 1;
    phaseBlend = Math.min(1, maxStress / 0.2);
  }

  const hexColor = `#${finalColor.getHexString()}`;
  const visualIntensity = Math.max(
    pollutionFactor * 0.85,
    algaeFactor * 0.85,
    hotFactor * 0.85,
    coldFactor * 0.75,
    tanninFactor * 0.45
  );
  const opacity = Number(Math.min(0.3, 0.055 + visualIntensity * 0.24).toFixed(3));
  const roughness = Number(Math.min(0.32, 0.06 + visualIntensity * 0.18).toFixed(2));
  const clarity = Number(Math.max(0.22, 1 - visualIntensity * 0.8).toFixed(2));

  let phase: WaterVisualState['phase'] = 'clean';
  let label = 'Kristal Berrak';
  let tintLabel = 'Berrak Mavi';

  if (waterPhase === 3) {
    phase = 'critical';
    if (temperature > 35) {
      label = 'Kritik Aşırı Sıcaklık';
      tintLabel = 'Koyu Kırmızı (>35°C)';
    } else if (temperature < 15) {
      label = 'Kritik Soğuk Su';
      tintLabel = 'Koyu Mavi (<15°C)';
    } else if (algaeLevel >= 50 && pollutionFactor < 0.6) {
      label = 'Yoğun Alg Patlaması';
      tintLabel = 'Koyu Yeşil (>%50 Alg)';
    } else {
      label = isLethal ? 'Kritik Toksisite / Ölümcül' : 'Yüksek Tehlike';
      tintLabel = hotFactor > pollutionFactor ? 'Kırmızı / Aşırı Sıcak' : 'Koyu Sarı / Ağır Kirli';
    }
  } else if (waterPhase === 2) {
    phase =
      algaeFactor >= Math.max(pollutionFactor, hotFactor, coldFactor) && algaeLevel >= 10
        ? 'algae'
        : 'moderate';
    if (hotFactor > 0) {
      label = 'Yüksek Sıcaklık Uyarısı';
      tintLabel = 'Kırmızı (30-35°C)';
    } else if (coldFactor > 0) {
      label = 'Soğuk Su Uyarısı';
      tintLabel = 'Açık Mavi (15-20°C)';
    } else if (algaeLevel >= 25) {
      label = 'Orta-Yüksek Alg Yükü';
      tintLabel = 'Koyu Yeşil (%25-%50 Alg)';
    } else if (algaeLevel >= 10) {
      label = 'Hafif Alg Oluşumu';
      tintLabel = 'Açık Yeşil (%10-%25 Alg)';
    } else {
      label = 'Orta Derece Bozuk';
      tintLabel = 'Sarımsı / Organik Yük';
    }
  }

  return {
    phase,
    waterPhase,
    phaseBlend,
    color: hexColor,
    opacity,
    roughness,
    label,
    isLethal,
    clarity,
    tintLabel,
  };
}

export function evaluateEcosystem(
  tankCapacity: number,
  tankItems: TankItem[],
  compatibilityRules: CompatibilityRule[],
  lightHours: number,
  climateOptions?: {
    city?: string;
    date?: Date;
    timeOfDay?: TimeOfDay;
    monthOverride?: number | null;
    manualWaterTemp?: number | null;
  }
): EcosystemStatus {
  const safeVolume = Math.max(10, tankCapacity);
  const warnings: string[] = [];
  const positiveNotes: string[] = [];

  const city = climateOptions?.city || 'istanbul';
  const date = climateOptions?.date || new Date();
  const timeOfDay = climateOptions?.timeOfDay || 'day';
  const monthOverride = climateOptions?.monthOverride ?? null;
  const manualWaterTemp = climateOptions?.manualWaterTemp ?? null;
  const outdoorTemp = calculateOutdoorTemperature(city, timeOfDay, monthOverride);

  // Akvaryumdaki toplam ısıtıcı gücünü tespit et (Watt)
  let totalHeaterWatts = 0;
  for (const item of tankItems) {
    const slug = (item.product.slug || '').toLowerCase();
    const name = (item.product.name || '').toLowerCase();
    if (isHeaterItem(item.product)) {
      const match = name.match(/(\d+)\s*w/i) || slug.match(/(\d+)w/i);
      const wattage =
        item.product.watt > 0 ? item.product.watt : match ? parseInt(match[1], 10) : 100;
      totalHeaterWatts += wattage * item.quantity;
    }
  }

  const computedWaterTemp = calculateWaterTemperature(outdoorTemp, totalHeaterWatts, safeVolume, 25.0);
  const waterTemp =
    typeof manualWaterTemp === 'number' && Number.isFinite(manualWaterTemp)
      ? Number(manualWaterTemp.toFixed(1))
      : computedWaterTemp;

  const sandItems = tankItems.filter(
    (i) => i.product.category === 'kumlar' && i.product.sub_category !== 'dekor'
  );
  const totalSandKg = sandItems.reduce((sum, i) => sum + i.quantity, 0);
  const sandLayers: SandLayerInput[] = sandItems.map((item) => ({
    slug: item.product.slug || '',
    quantity: item.quantity,
  }));

  const currentPlants = tankItems
    .filter((i) => i.product.category === 'bitkiler')
    .reduce((sum, i) => sum + i.quantity, 0);

  const maxPlants = getMaxPlantsForTank(safeVolume);
  const sandBounds = calculateTankBounds(safeVolume, totalSandKg, sandLayers);
  const sandDepthCm = Number(
    Math.min(
      12,
      Math.max(0, (sandBounds.substrateTop - sandBounds.minY) * 10)
    ).toFixed(1)
  );

  let bioLoad = 0;
  let rawAmmonia = 0.02;
  let rawNitrite = 0.01;
  let rawNitrate = 5.0;
  let rawOxygen = 7.2;
  let rawCo2 = 12.0;
  let ppm = 140;
  let gh = 7.0;
  let kh = 5.0;
  let ph = 7.2;
  let totalLumens = 0;
  let tanninScore = 0;

  // Işık rengine (spektrum) göre fotosentez verimi analizi
  const { spectrumType, spectrumMultiplier } = resolveLightPhotosynthesisFactor(tankItems);
  const clampedLightHours = Math.min(24, Math.max(0, lightHours));
  const darkHours = 24 - clampedLightHours;
  // 8 saat standart referans aydınlatma süresi; spektrum çarpanıyla birleşerek fotosentez seviyesini belirler
  const hoursEfficiency = Math.min(1.35, clampedLightHours / 8);
  const photosynthesisLevel =
    currentPlants > 0
      ? Number(Math.min(150, hoursEfficiency * spectrumMultiplier * 100).toFixed(0))
      : 0;

  let plantNetOxygenDelta = 0;

  // Önce tüm hava motorlarının toplam çıkış kapasitesini (outlet_count) hesapla
  let totalAirPumpOutlets = 0;
  for (const item of tankItems) {
    const qty = Math.max(0, item.quantity);
    if (qty > 0 && item.product.sub_category === 'hava-motorlari') {
      totalAirPumpOutlets += getAirPumpOutletCount(item.product) * qty;
    }
  }

  let filterReduction = 0;
  let remainingAirOutlets = totalAirPumpOutlets;
  let totalAirDrivenDevices = 0;
  let connectedAirDrivenDevices = 0;

  for (const item of tankItems) {
    const qty = Math.max(0, item.quantity);
    if (qty === 0) continue;
    const p = item.product;
    const airDriven = isAirDrivenDevice(p);
    let effectiveQty = qty;

    if (airDriven) {
      totalAirDrivenDevices += qty;
      const connectedQty = Math.min(qty, Math.max(0, remainingAirOutlets));
      remainingAirOutlets -= connectedQty;
      connectedAirDrivenDevices += connectedQty;
      effectiveQty = connectedQty;
    }

    if (p.category === 'bitkiler') {
      // Bitkiler için günlük ışık saatine ve spektruma bağlı ortalama O2 üretim/tüketim hesabı
      const baseHourlyPhotosynthesisO2 = Math.max(0.035, (p.o2_rate || 0.35) / 8);
      const hourlyRespirationO2 = baseHourlyPhotosynthesisO2 * 0.42; // Gece solunum tüketimi

      const dailyProducedO2 =
        baseHourlyPhotosynthesisO2 * clampedLightHours * spectrumMultiplier;
      const dailyRespiredO2 = hourlyRespirationO2 * darkHours;
      // 24 saatlik döngüde ortalama çözünmüş oksijen değişimi (hacim ölçekli)
      const volumeScale = 50 / safeVolume;
      const itemNetO2 = (dailyProducedO2 - dailyRespiredO2) * qty * volumeScale;

      plantNetOxygenDelta += itemNetO2;
      rawOxygen += itemNetO2;

      // Fotosentez aktifken CO2 ve nitrat emilimi artar, karanlıkta CO2 salınır
      const photoRatio = (clampedLightHours / 8) * spectrumMultiplier;
      const basePlantCo2 = p.co2_rate !== 0 ? p.co2_rate : -0.45;
      rawCo2 += basePlantCo2 * qty * (photoRatio - (darkHours / 24) * 0.35);

      const baseNitrateUptake = p.nitrate_rate < 0 ? p.nitrate_rate : -0.65;
      rawNitrate += baseNitrateUptake * qty * Math.max(0.2, photoRatio);
      rawAmmonia += (p.ammonia_rate || -0.015) * qty * Math.max(0.25, photoRatio);
    } else {
      rawOxygen += (p.o2_rate || 0) * effectiveQty;
      rawCo2 += (p.co2_rate || 0) * qty;
      rawAmmonia += (p.ammonia_rate || 0) * qty;
      rawNitrate += (p.nitrate_rate || 0) * qty;
    }

    bioLoad += (p.bio_load || 0) * qty;
    rawNitrite += (p.nitrite_rate || 0) * qty;
    ppm += (p.ppm_impact || 0) * qty;
    gh += (p.gh_impact || 0) * qty;
    kh += (p.kh_impact || 0) * qty;
    ph += (p.ph_impact || 0) * qty;
    totalLumens += (p.lumen || 0) * qty;
    tanninScore += Math.max(0, p.tannin_rate || 0) * qty;

    const isFilterProduct =
      p.sub_category === 'filtreler' ||
      p.sub_category === 'ic-filtreler' ||
      (p.filtration_power || 0) > 0;
    if (isFilterProduct && (!airDriven || effectiveQty > 0)) {
      filterReduction = Math.max(filterReduction, p.filtration_power || 0.65);
    }

    if (p.min_volume_lt && p.min_volume_lt > safeVolume) {
      warnings.push(
        `${p.name} için önerilen minimum hacim ${p.min_volume_lt}L (Mevcut: ${safeVolume}L).`
      );
    }

    if (p.category === 'canlilar') {
      const minTemp = p.min_temp ?? 20;
      const maxTemp = p.max_temp ?? 30;
      if (waterTemp < minTemp) {
        warnings.push(
          `Düşük Sıcaklık Uyarısı: ${p.name} için su sıcaklığı yetersiz (${waterTemp}°C). Uygun aralık: ${minTemp}°C - ${maxTemp}°C. Isıtıcı eklemelisiniz!`
        );
      } else if (waterTemp > maxTemp) {
        warnings.push(
          `Aşırı Sıcaklık Uyarısı: ${p.name} için su sıcaklığı çok yüksek (${waterTemp}°C). Uygun aralık: ${minTemp}°C - ${maxTemp}°C.`
        );
      }
    }
  }

  // Bitki & Işık Fotosentez Uyarıları
  if (currentPlants > 0 && totalSandKg <= 0) {
    warnings.push('Bitkilerin kök tutabilmesi için akvaryuma taban kumu eklemelisiniz!');
  }
  if (currentPlants > maxPlants) {
    warnings.push(
      `Bitki kapasitesi aşıldı: ${safeVolume}L tank için maksimum ${maxPlants} bitki eklenebilir (Mevcut: ${currentPlants}).`
    );
  }
  if (currentPlants > 0 && clampedLightHours <= 3) {
    warnings.push(
      `Yetersiz Işık Süresi (${clampedLightHours} saat/gün): Bitkiler fotosentezden çok solunum yaparak oksijen tüketiyor (${plantNetOxygenDelta.toFixed(2)} mg/L O2).`
    );
  } else if (currentPlants > 0 && spectrumType === 'none') {
    warnings.push(
      'Akvaryumda bitki var ancak LED aydınlatma yok; fotosentez seviyesi çok düşük (%35).'
    );
  }

  const disconnectedAirDrivenDevices = Math.max(
    0,
    totalAirDrivenDevices - connectedAirDrivenDevices
  );
  if (totalAirDrivenDevices > 0 && totalAirPumpOutlets === 0) {
    warnings.push(
      `${totalAirDrivenDevices} adet hava cihazı/pipo filtre için hava motoru yok! Hiçbiri bağlı sayılmıyor ve çalışmıyor.`
    );
  } else if (disconnectedAirDrivenDevices > 0) {
    warnings.push(
      `Hava Motoru Çıkış Sınırı Aşıldı: Toplam ${totalAirPumpOutlets} çıkışa karşılık ${totalAirDrivenDevices} adet hava cihazı/filtre ekli. Fazla ${disconnectedAirDrivenDevices} adet cihaz bağlı sayılmıyor ve çalışmıyor!`
    );
  }

  if (waterTemp < 15) {
    warnings.push(`Kritik Soğuk Su (${waterTemp}°C): 15°C altı canlılar için ölümcüldür, güçlü ısıtıcı ekleyin!`);
  } else if (waterTemp < 20) {
    warnings.push(`Soğuk Su Uyarısı (${waterTemp}°C): Sıcaklık 20°C altında, tropik türler zarar görebilir.`);
  } else if (waterTemp > 35) {
    warnings.push(`Kritik Aşırı Sıcaklık (${waterTemp}°C): 35°C üstü ölümcüldür, suyu acilen soğutun!`);
  } else if (waterTemp > 30) {
    warnings.push(`Aşırı Sıcaklık Uyarısı (${waterTemp}°C): Sıcaklık 30°C üzerinde, oksijen düşer ve balıklar stres/ölüm riski yaşar.`);
  }

  const ammonia = Number(
    Math.max(0, (rawAmmonia * (1 - filterReduction * 0.7)) / (safeVolume / 50)).toFixed(2)
  );
  const nitrite = Number(
    Math.max(0, (rawNitrite * (1 - filterReduction * 0.65)) / (safeVolume / 50)).toFixed(2)
  );
  const nitrate = Number(Math.max(0, rawNitrate / (safeVolume / 50)).toFixed(1));
  const oxygen = Number(Math.min(12, Math.max(1.5, rawOxygen)).toFixed(1));
  const co2 = Number(Math.min(60, Math.max(2, rawCo2)).toFixed(1));

  const lumenPerLiter = Number((totalLumens / safeVolume).toFixed(1));
  const lightFactor = Math.min(1.5, clampedLightHours / 8);
  const plantAlgaeSuppression = currentPlants * (1.6 + (photosynthesisLevel / 100) * 1.1);
  const algaeLevel = Number(
    Math.min(
      100,
      Math.max(
        0,
        lumenPerLiter * 1.4 * lightFactor + nitrate * 0.35 - plantAlgaeSuppression
      )
    ).toFixed(1)
  );

  for (let i = 0; i < tankItems.length; i++) {
    for (let j = i + 1; j < tankItems.length; j++) {
      const a = tankItems[i].product.slug;
      const b = tankItems[j].product.slug;
      const matched = compatibilityRules.find(
        (r) =>
          (r.item_a_slug === a && r.item_b_slug === b) ||
          (r.item_a_slug === b && r.item_b_slug === a)
      );
      if (matched && matched.status !== 'uyumlu') {
        warnings.push(matched.reason);
      }
    }
  }

  if (ammonia >= 0.25) {
    warnings.push(`Amonyak seviyesi yükseldi (${ammonia.toFixed(2)} mg/L).`);
  }
  if (nitrite >= 0.25) {
    warnings.push(`Nitrit seviyesi yükseldi (${nitrite.toFixed(2)} mg/L).`);
  }
  if (oxygen < 4.5) {
    warnings.push(`Çözünmüş oksijen düşük (${oxygen.toFixed(1)} mg/L).`);
  }

  if (warnings.length === 0 && tankItems.length > 0) {
    positiveNotes.push('Su kimyası, fotosentez ve ekipman dengesi kararlı.');
  }

  const waterVisuals = computeBlendedWaterVisuals({
    ammonia,
    nitrite,
    nitrate,
    oxygen,
    algaeLevel,
    tanninScore,
    temperature: waterTemp,
    warnings,
  });

  return {
    ph: Number(Math.min(9.0, Math.max(5.5, ph)).toFixed(2)),
    temperature: waterTemp,
    outdoorTemp,
    timeOfDay,
    city,
    monthOverride,
    manualWaterTemp,
    bioLoad,
    ammonia,
    nitrite,
    nitrate,
    oxygen,
    co2,
    ppm: Math.round(ppm),
    tdsPpm: Math.round(ppm),
    gh: Number(Math.max(1, gh).toFixed(1)),
    kh: Number(Math.max(1, kh).toFixed(1)),
    totalLumens,
    lightHours: clampedLightHours,
    lumenPerLiter,
    algaeLevel,
    totalSandKg,
    sandDepthCm,
    totalAirPumpOutlets,
    totalAirDrivenDevices,
    connectedAirDrivenDevices,
    disconnectedAirDrivenDevices,
    photosynthesisEfficiency: photosynthesisLevel,
    lightSpectrumType: spectrumType,
    plantNetOxygenDelta: Number(plantNetOxygenDelta.toFixed(2)),
    waterVisuals,
    warnings,
    positiveNotes,
    isHealthy: warnings.length === 0 && !waterVisuals.isLethal,
    maxPlants,
    currentPlants,
  };
}