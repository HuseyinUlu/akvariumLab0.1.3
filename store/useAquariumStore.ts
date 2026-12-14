import { create } from 'zustand';
import {
  Product,
  TankItem,
  CompatibilityRule,
  YemProduct,
  CatalogCategory,
  fetchCatalogWithStatus,
} from '../lib/supabase/catalogService';
import {
  EcosystemStatus,
  evaluateEcosystem,
  getMaxPlantsForTank,
  getTankDimensionsCm,
  calculateTankBounds,
} from '../lib/simulation/ecosystemEngine';
import {
  PlacedEquipment,
} from '../types/aquarium';
import {
  TimeOfDay,
  getSupportedCities,
} from '../lib/simulation/climateService';
import {
  findOpenPlantSpot,
  getPlantFitScale,
  getPlantFootprintRadius,
  getPlantSpacingRadius,
  resolvePlantOverlap,
  PlantObstacle,
} from '../lib/simulation/plantLayout';

export type { PlacedEquipment, TimeOfDay };

export interface PlacedPlant {
  instanceId: string;
  productId: string;
  product: Product;
  position: [number, number, number];
  rotationY: number;
  scale: number;
}

/* ------------------------------------------------------------------ */
/* Yardımcı fonksiyonlar                                               */
/* ------------------------------------------------------------------ */

/** Aydınlatma ürün kontrolü */
export function isLightProduct(product: Product): boolean {
  const sub = (product.sub_category || '').toLowerCase().trim();
  const slug = (product.slug || '').toLowerCase().trim();
  const name = (product.name || '').toLowerCase().trim();
  return (
    sub === 'aydinlatmalar' ||
    sub === 'isiklar' ||
    slug.startsWith('led-') ||
    slug.includes('aydinlatma') ||
    name.includes('aydınlatma') ||
    name.includes('led') ||
    (typeof product.lumen === 'number' && product.lumen > 0)
  );
}

/** Bitkinin ihtiyaç duyduğu minimum taban kumu yüksekliği (cm) */
export function getMinSandDepthCmForPlant(product: Product): number {
  const name = (product.name || '').toLowerCase();
  const sub = (product.sub_category || '').toLowerCase();
  let baseDepth = 2;
  if (name.includes('vallisneria') || name.includes('saz')) baseDepth = 4;
  if (name.includes('amazon') || name.includes('hancer')) baseDepth = 5;
  if (name.includes('ludwigia')) baseDepth = 3;
  if (name.includes('cryptocoryne')) baseDepth = 3;
  if (name.includes('anubias') || name.includes('barteri')) baseDepth = 2;
  if (name.includes('java-fern') || name.includes('eğrelti') || name.includes('egrelti')) baseDepth = 3;
  if (name.includes('java-moss') || name.includes('yosun')) baseDepth = 1;
  if (name.includes('tilki') || name.includes('kuyrugu')) baseDepth = 2;
  if (sub.includes('kum')) baseDepth = 3;
  return Math.max(baseDepth, 1);
}

/** Tanktaki kum miktarı toplamı (kg) */
function calculateTotalSandKg(tankItems: TankItem[]): number {
  return tankItems
    .filter((i) => i.product.category === 'kumlar' && i.product.sub_category !== 'dekor')
    .reduce((acc, i) => acc + i.quantity, 0);
}

/** Bitki sayısı */
function countPlants(tankItems: TankItem[]): number {
  return tankItems
    .filter((i) => i.product.category === 'bitkiler')
    .reduce((acc, i) => acc + i.quantity, 0);
}

/** Hortum metre toplamı */
function sumHoseMeters(placedEquipments: PlacedEquipment[]): number {
  if (!placedEquipments) return 0;
  return placedEquipments.reduce((sum, eq) => sum + (eq.hoseMeters || 0), 0);
}

/** Tank hacmine göre maksimum kum (kg) */
function getMaxSandKgForTank(tankCapacity: number): number {
  if (tankCapacity <= 50) return 20;
  if (tankCapacity <= 100) return 40;
  if (tankCapacity <= 200) return 80;
  return Math.floor(tankCapacity * 0.4);
}

/**
 * Tanktaki canlılara göre gerekli yem slug'larını hesaplar.
 */
function computeNeededFeedSlugs(tankItems: TankItem[]): string[] {
  const neededSlugs = new Set<string>();
  for (const item of tankItems) {
    if (item.quantity <= 0 || item.product.category !== 'canlilar') continue;
    const slug = (item.product.slug || '').toLowerCase();
    const species = (item.product.species || '').toLowerCase();
    const name = (item.product.name || '').toLowerCase();

    if (species.includes('beta') || slug.includes('beta') || name.includes('beta')) {
      neededSlugs.add('yem-beta-pro');
    } else if (species.includes('lepistes') || slug.includes('lepistes') || name.includes('lepistes')) {
      neededSlugs.add('yem-lepistes-pul');
    } else if (species.includes('vatoz') || slug.includes('vatoz') || name.includes('vatoz')) {
      neededSlugs.add('yem-vatoz-tablet');
    } else if (species.includes('karides') || slug.includes('karides') || name.includes('karides')) {
      neededSlugs.add('yem-karides-dip');
    } else if (species.includes('helena') || slug.includes('helena') || name.includes('helena')) {
      neededSlugs.add('yem-helena-protein');
    } else if (
      species.includes('salyangoz') ||
      slug.includes('salyangoz') ||
      slug.includes('nerite') ||
      name.includes('salyangoz')
    ) {
      neededSlugs.add('yem-salyangoz-kalsiyum');
    } else {
      neededSlugs.add('yem-yavru-mikro');
    }
  }
  return Array.from(neededSlugs);
}

/**
 * Tezgah üstü yem kutularını hesaplar: tanktaki yem ürünlerini
 * katalog yem listesiyle eşleştirir.
 */
export function computeActiveCounterFeeds(
  tankItems: TankItem[],
  yemler: YemProduct[]
): YemProduct[] {
  if (!yemler || yemler.length === 0) return [];
  const activeSlugs = new Set<string>();
  for (const item of tankItems) {
    if (item.quantity > 0 && item.product.sub_category === 'yemler') {
      const slug = (item.product.slug || '').toLowerCase();
      if (slug) activeSlugs.add(slug);
    }
  }
  return yemler.filter((y) => activeSlugs.has((y.slug || '').toLowerCase()));
}

/* ------------------------------------------------------------------ */
/* Yerleşim senkronizasyonu                                            */
/* ------------------------------------------------------------------ */

function syncPlacedEquipments(
  currentEquipments: PlacedEquipment[],
  tankItems: TankItem[],
  tankCapacity: number
): PlacedEquipment[] {
  const dims = getTankDimensionsCm(tankCapacity);
  const bounds = calculateTankBounds(tankCapacity);
  const placed = [...currentEquipments];

  const airPumps = tankItems.filter(
    (i) => i.quantity > 0 && i.product.sub_category === 'hava-motorlari'
  );

  for (let i = 0; i < airPumps.length; i++) {
    const pump = airPumps[i];
    const x = -dims.width / 2 - 0.78;
    const startZ = dims.depth / 2 - 0.55;
    const stepZ = Math.max(0.75, (dims.depth - 0.85) / 3);
    const z = startZ - Math.min(3, i) * stepZ;

    const newEq: PlacedEquipment = {
      instanceId: `pump-${pump.product.id}-${i}`,
      productId: pump.product.id,
      product: pump.product,
      zone: 'internal',
      position: [x, -dims.height / 2, z],
      rotationY: 0,
      footprintRadius: 0.18,
      hoseMeters: 1.5,
    };

    const existingIdx = placed.findIndex((e) => e.productId === pump.product.id);
    if (existingIdx >= 0) {
      placed[existingIdx] = { ...newEq, instanceId: placed[existingIdx].instanceId };
    } else {
      placed.push(newEq);
    }
  }

  // Tanktaki kum miktarına göre taban yüksekliğini güncelle
  return placed;
}

/**
 * Bitkileri tank kapasitesine ve kum derinliğine göre yerleştirir.
 * Mevcut bitki konumları korunur; yeni bitkiler için boş nokta aranır.
 */
function syncPlacedPlants(
  currentPlants: PlacedPlant[],
  tankItems: TankItem[],
  tankCapacity: number
): PlacedPlant[] {
  const dims = getTankDimensionsCm(tankCapacity);
  const bounds = calculateTankBounds(tankCapacity);

  const totalSandKg = calculateTotalSandKg(tankItems);
  const sandBounds = calculateTankBounds(tankCapacity, totalSandKg);
  const sandY = sandBounds.substrateTop;

  const halfWidth = Math.max(0.05, (bounds.maxX - bounds.minX) / 2);
  const halfDepth = Math.max(0.05, (bounds.maxZ - bounds.minZ) / 2);
  const margin = 0.03;

  // Hedef: tankItems'taki bitki listesi (sıra korunur)
  const targetPlants: Product[] = [];
  for (const item of tankItems) {
    if (item.quantity > 0 && item.product.category === 'bitkiler') {
      for (let i = 0; i < item.quantity; i++) targetPlants.push(item.product);
    }
  }

  // Mevcut yerleşimi ürüne göre indeksle (aynı üründen olanlar sırayla eşleşir)
  const existingByProduct = new Map<string, PlacedPlant[]>();
  for (const p of currentPlants) {
    const list = existingByProduct.get(p.productId) || [];
    list.push(p);
    existingByProduct.set(p.productId, list);
  }

  const result: PlacedPlant[] = [];
  const obstacles: PlantObstacle[] = [];
  let nextInstanceId = 1;

  for (const product of targetPlants) {
    const list = existingByProduct.get(product.id);
    let reused: PlacedPlant | undefined;
    if (list && list.length > 0) {
      reused = list.shift();
    }

    const spacingRadius = getPlantSpacingRadius(product);
    const footprintRadius = getPlantFootprintRadius(product);

    if (reused) {
      // Mevcut konumu koru; engel olarak ekle
      result.push(reused);
      obstacles.push({
        x: reused.position[0],
        z: reused.position[2],
        radius: spacingRadius * reused.scale,
      });
      continue;
    }

    // Yeni bitki: boş nokta bul, sonra çakışmayı çöz
    const spot = findOpenPlantSpot({
      halfWidth,
      halfDepth,
      footprintRadius,
      spacingRadius,
      obstacles,
      margin,
      gap: 0.06,
      attempts: 280,
    });

    const resolved = resolvePlantOverlap({
      x: spot.x,
      z: spot.z,
      footprintRadius,
      spacingRadius,
      halfWidth,
      halfDepth,
      obstacles,
      margin,
      gap: 0.06,
      iterations: 12,
    });

    const scale = getPlantFitScale(product, halfWidth, halfDepth) || 1;
    const placed: PlacedPlant = {
      instanceId: `plant-${nextInstanceId++}`,
      productId: product.id,
      product,
      position: [resolved.x, sandY, resolved.z],
      rotationY: 0,
      scale,
    };

    result.push(placed);
    obstacles.push({ x: resolved.x, z: resolved.z, radius: spacingRadius * scale });
  }

  return result;
}

/* ------------------------------------------------------------------ */
/* Store tanımı                                                        */
/* ------------------------------------------------------------------ */

interface AquariumState {
  tankCapacity: number;
  tankItems: TankItem[];
  placedEquipments: PlacedEquipment[];
  placedPlants: PlacedPlant[];
  totalHoseMeters: number;
  lightHours: number;
  catalog: Product[];
  yemler: YemProduct[];
  categories: CatalogCategory[];
  compatibilityRules: CompatibilityRule[];
  catalogSource: 'loading' | 'supabase' | 'error';
  selectedCategory: string;
  searchQuery: string;
  ecosystemStatus: EcosystemStatus;
  actionError: string | null;
  city: string;
  supportedCities: string[];
  timeOfDay: TimeOfDay;
  monthOverride: number | null;
  manualWaterTemp: number | null;
  selectedEquipmentId: string | null;
  selectedPlantId: string | null;
  isDraggingEquipment: boolean;
}

interface AquariumActions {
  addToTank: (product: Product) => void;
  decrementFromTank: (productId: string) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromTank: (productId: string) => void;
  setTankCapacity: (capacity: number) => void;
  setLightHours: (hours: number) => void;
  setClimate: (
    city: string,
    timeOfDay: TimeOfDay,
    monthOverride?: number,
    manualWaterTemp?: number | null
  ) => void;
  loadCatalog: () => Promise<void>;
  clearActionError: () => void;
  setIsDraggingEquipment: (dragging: boolean) => void;
  setSearchQuery: (query: string) => void;
  setSelectedCategory: (category: string) => void;
  selectEquipment: (instanceId: string | null) => void;
  selectPlant: (instanceId: string | null) => void;
  updateEquipmentTransform: (
    instanceId: string,
    position: [number, number, number]
  ) => void;
  updatePlantTransform: (
    instanceId: string,
    position: [number, number, number]
  ) => void;
}

export type AquariumStore = AquariumState & AquariumActions;

/**
 * Yeniden değerlendirme yardımcısı: mevcut state ile ekosistemi günceller.
 */
function buildEcosystemStatus(state: AquariumState): EcosystemStatus {
  return evaluateEcosystem(
    state.tankCapacity,
    state.tankItems,
    state.compatibilityRules,
    state.lightHours,
    {
      city: state.city,
      timeOfDay: state.timeOfDay,
      monthOverride: state.monthOverride,
      manualWaterTemp: state.manualWaterTemp,
    }
  );
}

/**
 * Tank değişikliğinden sonra yerleşimleri senkronize eden partial döndürür.
 */
function syncLayout(state: AquariumState, tankItems: TankItem[]) {
  const placedPlants = syncPlacedPlants(state.placedPlants, tankItems, state.tankCapacity);
  const placedEquipments = syncPlacedEquipments(
    state.placedEquipments,
    tankItems,
    state.tankCapacity
  );
  return {
    tankItems,
    placedPlants,
    placedEquipments,
    totalHoseMeters: sumHoseMeters(placedEquipments),
  };
}

const initialEcosystemStatus = evaluateEcosystem(50, [], [], 12, { city: 'istanbul' });

/**
 * Akvaryum store — modül seviyesinde bir kez oluşturulur.
 * Zustand v4 curried deseni: `create<T>()(...)`.
 */
export const useAquariumStore = create<AquariumStore>()((set, get) => ({
  // ------------------------- State -------------------------
  tankCapacity: 50,
  tankItems: [],
  placedEquipments: [],
  placedPlants: [],
  totalHoseMeters: 0,
  lightHours: 12,
  catalog: [],
  yemler: [],
  categories: [],
  compatibilityRules: [],
  catalogSource: 'loading',
  selectedCategory: 'canlilar',
  searchQuery: '',
  ecosystemStatus: initialEcosystemStatus,
  actionError: null,
  city: 'istanbul',
  supportedCities: getSupportedCities(),
  timeOfDay: 'day' as TimeOfDay,
  monthOverride: null,
  manualWaterTemp: null,
  selectedEquipmentId: null,
  selectedPlantId: null,
  isDraggingEquipment: false,

  // ------------------------- Actions -------------------------

  addToTank: (product) => {
    const state = get();

    // Aydınlatma: en fazla 1 armatür
    if (isLightProduct(product)) {
      const currentLights = state.tankItems
        .filter((i) => isLightProduct(i.product))
        .reduce((acc, i) => acc + i.quantity, 0);
      if (currentLights >= 1) {
        set({
          actionError:
            'Akvaryuma en fazla 1 adet aydınlatma armatürü ekleyebilirsiniz.',
        });
        return;
      }
    }

    // Kum limiti
    if (product.category === 'kumlar' && product.sub_category !== 'dekor') {
      const currentSandKg = calculateTotalSandKg(state.tankItems);
      const maxSandKg = getMaxSandKgForTank(state.tankCapacity);
      if (currentSandKg + 1 > maxSandKg) {
        set({
          actionError: `${state.tankCapacity}L tank için maksimum ${maxSandKg} kg kum ekleyebilirsiniz.`,
        });
        return;
      }
    }

    // Bitki kuralları
    if (product.category === 'bitkiler') {
      const currentSandKg = calculateTotalSandKg(state.tankItems);
      if (currentSandKg <= 0) {
        set({
          actionError:
            'Taban kumu eklemeden bitki ekleyemezsiniz! Önce Taban & Dekor sekmesinden kum ekleyin.',
        });
        return;
      }
      const sandDepthCm = state.ecosystemStatus.sandDepthCm;
      const minSandDepth = getMinSandDepthCmForPlant(product);
      if (sandDepthCm < minSandDepth) {
        set({
          actionError: `${product.name} için taban kumu yüksekliği yetersiz (${sandDepthCm.toFixed(1)} cm). En az ${minSandDepth} cm taban kumu gerekli.`,
        });
        return;
      }
      const currentPlants = countPlants(state.tankItems);
      const maxPlants = getMaxPlantsForTank(state.tankCapacity);
      if (currentPlants >= maxPlants) {
        set({
          actionError: `${state.tankCapacity}L akvaryum için maksimum ${maxPlants} adet bitki ekleyebilirsiniz.`,
        });
        return;
      }
    }

    // Canlı su sıcaklığı kontrolü
    if (product.category === 'canlilar') {
      const waterTemp = state.ecosystemStatus.temperature;
      const minTemp = product.min_temp ?? 20;
      const maxTemp = product.max_temp ?? 28;
      if (waterTemp < minTemp || waterTemp > maxTemp) {
        set({
          actionError: `Su sıcaklığı ${product.name} için uygun değil (${waterTemp.toFixed(1)}°C). Uygun aralık: ${minTemp}°C - ${maxTemp}°C.`,
        });
        return;
      }
    }

    // Ürünü tanka ekle
    const existing = state.tankItems.find((i) => i.product.id === product.id);
    let nextTankItems: TankItem[] = existing
      ? state.tankItems.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + 1 } : i
        )
      : [...state.tankItems, { product, quantity: 1 }];

    // Otomatik yem: canlı eklendiğinde uygun yemleri de tanka ekle
    if (product.category === 'canlilar') {
      const neededSlugs = computeNeededFeedSlugs(nextTankItems);
      const existingYemSlugs = new Set(
        nextTankItems
          .filter((i) => i.product.sub_category === 'yemler')
          .map((i) => (i.product.slug || '').toLowerCase())
      );

      for (const slug of neededSlugs) {
        if (existingYemSlugs.has(slug)) continue;
        const yemProduct = state.catalog.find(
          (p) =>
            p.sub_category === 'yemler' &&
            (p.slug || '').toLowerCase() === slug
        );
        if (yemProduct) {
          nextTankItems = [...nextTankItems, { product: yemProduct, quantity: 1 }];
        }
      }
    }

    set({
      ...syncLayout(state, nextTankItems),
      actionError: null,
      ecosystemStatus: buildEcosystemStatus({ ...state, tankItems: nextTankItems }),
    });
  },

  decrementFromTank: (productId) => {
    const state = get();
    const existing = state.tankItems.find((i) => i.product.id === productId);
    if (!existing) return;

    const nextTankItems =
      existing.quantity > 1
        ? state.tankItems.map((i) =>
            i.product.id === productId ? { ...i, quantity: i.quantity - 1 } : i
          )
        : state.tankItems.filter((i) => i.product.id !== productId);

    set({
      ...syncLayout(state, nextTankItems),
      actionError: null,
      ecosystemStatus: buildEcosystemStatus({ ...state, tankItems: nextTankItems }),
    });
  },

  updateQuantity: (productId, quantity) => {
    const state = get();
    if (quantity <= 0) {
      get().removeFromTank(productId);
      return;
    }
    const nextTankItems = state.tankItems.map((i) =>
      i.product.id === productId ? { ...i, quantity } : i
    );
    set({
      ...syncLayout(state, nextTankItems),
      actionError: null,
      ecosystemStatus: buildEcosystemStatus({ ...state, tankItems: nextTankItems }),
    });
  },

  removeFromTank: (productId) => {
    const state = get();
    const nextTankItems = state.tankItems.filter((i) => i.product.id !== productId);
    set({
      ...syncLayout(state, nextTankItems),
      actionError: null,
      ecosystemStatus: buildEcosystemStatus({ ...state, tankItems: nextTankItems }),
    });
  },

  setTankCapacity: (capacity) => {
    const state = get();
    const placedPlants = syncPlacedPlants(state.placedPlants, state.tankItems, capacity);
    const placedEquipments = syncPlacedEquipments(
      state.placedEquipments,
      state.tankItems,
      capacity
    );
    set({
      tankCapacity: capacity,
      placedPlants,
      placedEquipments,
      totalHoseMeters: sumHoseMeters(placedEquipments),
      actionError: null,
      ecosystemStatus: buildEcosystemStatus({ ...state, tankCapacity: capacity }),
    });
  },

  setLightHours: (hours) => {
    const state = get();
    const clamped = Math.min(16, Math.max(0, hours));
    set({
      lightHours: clamped,
      ecosystemStatus: buildEcosystemStatus({ ...state, lightHours: clamped }),
    });
  },

  setClimate: (city, timeOfDay, monthOverride, manualWaterTemp) => {
    const state = get();
    set({
      city,
      timeOfDay,
      monthOverride: monthOverride !== undefined ? monthOverride : state.monthOverride,
      manualWaterTemp: manualWaterTemp !== undefined ? manualWaterTemp : state.manualWaterTemp,
      ecosystemStatus: buildEcosystemStatus({
        ...state,
        city,
        timeOfDay,
        monthOverride: monthOverride !== undefined ? monthOverride : state.monthOverride,
        manualWaterTemp: manualWaterTemp !== undefined ? manualWaterTemp : state.manualWaterTemp,
      }),
    });
  },

  loadCatalog: async () => {
    const state = get();
    const res = await fetchCatalogWithStatus();
    if (res.source === 'error' && res.errorMessage) {
      console.error('[Supabase Hatası]:', res.errorMessage);
    }

    // Tanktaki ürünleri katalogla eşitle (stok güncellemeleri)
    const syncedTankItems = state.tankItems.map((item) => {
      const updatedProduct = res.products.find(
        (p) => p.id === item.product.id || p.slug === item.product.slug
      );
      return updatedProduct ? { ...item, product: updatedProduct } : item;
    });

    const nextState: AquariumState = {
      ...state,
      catalog: res.products,
      yemler: res.yemler,
      categories: res.categories,
      compatibilityRules: res.rules,
      catalogSource: res.source,
      tankItems: syncedTankItems,
    };

    const placedPlants = syncPlacedPlants(
      state.placedPlants,
      syncedTankItems,
      state.tankCapacity
    );
    const placedEquipments = syncPlacedEquipments(
      state.placedEquipments,
      syncedTankItems,
      state.tankCapacity
    );

    set({
      catalog: res.products,
      yemler: res.yemler,
      categories: res.categories,
      compatibilityRules: res.rules,
      catalogSource: res.source,
      tankItems: syncedTankItems,
      placedPlants,
      placedEquipments,
      totalHoseMeters: sumHoseMeters(placedEquipments),
      ecosystemStatus: buildEcosystemStatus(nextState),
    });
  },

  clearActionError: () => set({ actionError: null }),

  setIsDraggingEquipment: (dragging) => set({ isDraggingEquipment: dragging }),

  setSearchQuery: (query) => set({ searchQuery: query }),

  setSelectedCategory: (category) => set({ selectedCategory: category }),

  selectEquipment: (instanceId) =>
    set((state) => ({
      selectedEquipmentId: instanceId,
      selectedPlantId: instanceId ? null : state.selectedPlantId,
    })),

  selectPlant: (instanceId) =>
    set((state) => ({
      selectedPlantId: instanceId,
      selectedEquipmentId: instanceId ? null : state.selectedEquipmentId,
    })),

  updateEquipmentTransform: (instanceId, position) =>
    set((state) => ({
      placedEquipments: state.placedEquipments.map((eq) =>
        eq.instanceId === instanceId ? { ...eq, position } : eq
      ),
    })),

  updatePlantTransform: (instanceId, position) =>
    set((state) => ({
      placedPlants: state.placedPlants.map((plant) =>
        plant.instanceId === instanceId ? { ...plant, position } : plant
      ),
    })),
}));