import { supabase } from './client';
import {
  MotorModelDefinition,
  resolveMotorModel,
} from '@/models/malzemeler/sup-motorlar/supMotorModels';
export interface CatalogCategory {
  id: number;
  name: string;
  slug: string;
  parent_slug: string | null;
  target_table: string | null;
}
export interface Product {
  id: string;
  slug: string;
  name: string;
  description?: string | null;
  category: string;
  sub_category: string | null;
  species: string | null;
  variant: string | null;
  price: number;
  min_temp: number | null;
  max_temp: number | null;
  min_ph: number | null;
  max_ph: number | null;
  min_volume_lt: number;
  bio_load: number;
  volume_per_unit_lt: number;
  temperament: string | null;
  swim_zone: 'dip' | 'orta' | 'ust' | null;
  length_cm: number;
  color: string | null;
  fin_color: string | null;
  ammonia_rate: number;
  nitrite_rate: number;
  nitrate_rate: number;
  o2_rate: number;
  co2_rate: number;
  gh_impact: number;
  kh_impact: number;
  ph_impact: number;
  ppm_impact: number;
  tannin_rate: number;
  algae_control_rate: number;
  lumen: number;
  kelvin: number;
  light_spectrum: string | null;
  watt: number;
  outlet_count: number;
  flow_rate_lph: number;
  filtration_power: number;
  shrimp_safe: boolean | null;
  needs_air_pump: boolean;
  placement_zone:
    | 'outside_left'
    | 'substrate'
    | 'glass_wall'
    | 'top_rim'
    | string
    | null;
  image_url: string | null;
  model_spec?: MotorModelDefinition;
}
export interface CompatibilityRule {
  id: string;
  item_a_slug: string;
  item_b_slug: string;
  status: 'uyumlu' | 'uyumsuz' | 'dikkat';
  reason: string;
}
export interface TankItem {
  product: Product;
  quantity: number;
}
export interface YemProduct {
  id: string;
  slug: string;
  name: string;
  feed_type: string | null;
  target_species: string[];
  target_variants: string[];
  protein_percent: number | null;
  vitamins: string | null;
  minerals: string | null;
  ingredients: string | null;
  feeding_note: string | null;
  box_color: string | null;
  cap_color: string | null;
  label_color: string | null;
  price: number;
  malzeme_id: string | null;
}
export interface CatalogFetchResult {
  products: Product[];
  yemler: YemProduct[];
  categories: CatalogCategory[];
  rules: CompatibilityRule[];
  source: 'supabase' | 'error';
  errorMessage?: string;
}
interface TableDefaults {
  category: string;
  subCategory: string | null;
  needsAirPump?: boolean;
  placementZone?: string | null;
}
function normalizeCategory(
  rawCat: unknown,
  fallbackCategory: string
): string {
  const c = String(rawCat ?? '').trim().toLowerCase();
  if (!c) return fallbackCategory;
  if (
    [
      'canlilar',
      'balik',
      'baliklar',
      'canli',
      'salyangoz',
      'salyangozlar',
      'karides',
      'karidesler',
      'omurgasiz',
      'omurgasizlar',
    ].includes(c)
  ) {
    return 'canlilar';
  }
  if (['bitkiler', 'bitki'].includes(c)) return 'bitkiler';
  if (['kumlar', 'kum', 'taban'].includes(c)) return 'kumlar';
  if (
    ['malzemeler', 'malzeme', 'ekipman', 'ekipmanlar', 'filtre'].includes(c)
  ) {
    return 'malzemeler';
  }
  return c;
}
function normalizeSubCategory(
  row: Record<string, any>,
  fallbackSubCategory: string | null
): string | null {
  const rawSub = String(row.sub_category ?? fallbackSubCategory ?? '')
    .trim()
    .toLowerCase();
  const slug = String(row.slug ?? '').toLowerCase();
  const name = String(row.name ?? '').toLowerCase();
  const needsAirPump = Boolean(row.needs_air_pump ?? false);
  if (rawSub === 'ic-filtreler' || rawSub === 'ic-filtre') {
    return 'ic-filtreler';
  }
  if (rawSub === 'hava-motorlari' || rawSub === 'hava-motoru') {
    return 'hava-motorlari';
  }
  if (rawSub === 'hava-taslari' || rawSub === 'hava-tasi') {
    return 'hava-taslari';
  }
  if (
    rawSub === 'aydinlatmalar' ||
    rawSub === 'aydinlatma' ||
    rawSub === 'isiklar'
  ) {
    return 'aydinlatmalar';
  }
  if (rawSub === 'baliklar' || rawSub === 'balik') {
    return 'baliklar';
  }
  if (rawSub === 'karidesler' || rawSub === 'karides') {
    return 'karidesler';
  }
  if (
    rawSub === 'salyangozlar' ||
    rawSub === 'salyangoz' ||
    slug.includes('salyangoz') ||
    slug.includes('nerite') ||
    slug.includes('ramshorn') ||
    slug.includes('minare') ||
    name.includes('salyangoz') ||
    name.includes('nerite') ||
    name.includes('ramshorn') ||
    name.includes('minare')
  ) {
    return 'salyangozlar';
  }
  if (
    rawSub === 'isiticilar' ||
    rawSub === 'isitici' ||
    slug.includes('isitici') ||
    name.includes('ısıtıcı') ||
    name.includes('isitici')
  ) {
    return 'isiticilar';
  }
  if (
    rawSub === 'filtreler' &&
    !needsAirPump &&
    !slug.includes('pipo') &&
    !slug.includes('sunger') &&
    !name.includes('pipo') &&
    (slug.includes('ic-filtre') ||
      slug.includes('selale') ||
      slug.includes('kafa') ||
      name.includes('iç filtre') ||
      name.includes('ic filtre'))
  ) {
    return 'ic-filtreler';
  }
  return rawSub || fallbackSubCategory;
}
function mapRowToProduct(
  row: Record<string, any>,
  defaults: TableDefaults,
  tablePrefix: string
): Product {
  const modelSpec = resolveMotorModel(row);
  const slug = String(row.slug ?? row.id ?? '').trim();
  const rawId = String(row.id ?? slug).trim();
  const normalizedSub = normalizeSubCategory(row, defaults.subCategory);
  const lowerSlug = slug.toLowerCase();
  const lowerName = String(row.name ?? slug).toLowerCase();
  let parsedWatt = Number(row.watt ?? 0);
  if (parsedWatt <= 0 && normalizedSub === 'isiticilar') {
    const wMatch = lowerName.match(/(\d+)\s*w/i) || lowerSlug.match(/(\d+)w/i);
    parsedWatt = wMatch ? parseInt(wMatch[1], 10) : 100;
  }
  let parsedOutlets = Number(row.outlet_count ?? 0);
  if (parsedOutlets <= 0 && normalizedSub === 'hava-motorlari') {
    parsedOutlets =
      lowerSlug.includes('cift') ||
      lowerSlug.includes('ikili') ||
      lowerSlug.includes('2-cikis') ||
      lowerSlug.includes('8w') ||
      lowerName.includes('çift') ||
      lowerName.includes('ikili')
        ? 2
        : 1;
  }
  const defaultZone =
    normalizedSub === 'isiticilar'
      ? 'glass_wall'
      : defaults.placementZone ?? modelSpec.defaultPlacementZone;
  return {
    id: `${tablePrefix}:${rawId || slug}`,
    slug,
    name: String(row.name ?? slug),
    description: row.description ? String(row.description) : null,
    category: normalizeCategory(row.category, defaults.category),
    sub_category: normalizedSub,
    species: row.species ? String(row.species) : null,
    variant: row.variant ? String(row.variant) : null,
    price: Number(row.price ?? 0),
    min_temp:
      row.min_temp !== null && row.min_temp !== undefined
        ? Number(row.min_temp)
        : null,
    max_temp:
      row.max_temp !== null && row.max_temp !== undefined
        ? Number(row.max_temp)
        : null,
    min_ph:
      row.min_ph !== null && row.min_ph !== undefined
        ? Number(row.min_ph)
        : null,
    max_ph:
      row.max_ph !== null && row.max_ph !== undefined
        ? Number(row.max_ph)
        : null,
    min_volume_lt: Number(row.min_volume_lt ?? 0),
    bio_load: Number(row.bio_load ?? 0),
    volume_per_unit_lt: Number(row.volume_per_unit_lt ?? 0),
    temperament: row.temperament ? String(row.temperament) : null,
    swim_zone: (row.swim_zone as Product['swim_zone']) ?? null,
    length_cm: Number(row.length_cm ?? 0),
    color: row.color ? String(row.color) : modelSpec.defaultColor,
    fin_color: row.fin_color
      ? String(row.fin_color)
      : modelSpec.defaultAccentColor,
    ammonia_rate: Number(row.ammonia_rate ?? 0),
    nitrite_rate: Number(row.nitrite_rate ?? 0),
    nitrate_rate: Number(row.nitrate_rate ?? 0),
    o2_rate: Number(row.o2_rate ?? 0),
    co2_rate: Number(row.co2_rate ?? 0),
    gh_impact: Number(row.gh_impact ?? 0),
    kh_impact: Number(row.kh_impact ?? 0),
    ph_impact: Number(row.ph_impact ?? 0),
    ppm_impact: Number(row.ppm_impact ?? 0),
    tannin_rate: Number(row.tannin_rate ?? 0),
    algae_control_rate: Number(row.algae_control_rate ?? 0),
    lumen: Number(row.lumen ?? 0),
    kelvin: Number(row.kelvin ?? 0),
    light_spectrum: row.light_spectrum ? String(row.light_spectrum) : null,
    watt: parsedWatt,
    outlet_count: parsedOutlets,
    flow_rate_lph: Number(row.flow_rate_lph ?? 0),
    filtration_power: Number(row.filtration_power ?? 0),
    shrimp_safe:
      row.shrimp_safe === null || row.shrimp_safe === undefined
        ? null
        : Boolean(row.shrimp_safe),
    needs_air_pump: Boolean(
      row.needs_air_pump ?? defaults.needsAirPump ?? false
    ),
    placement_zone: row.placement_zone
      ? String(row.placement_zone)
      : defaultZone,
    image_url: row.image_url ? String(row.image_url) : null,
    model_spec: modelSpec,
  };
}
function normalizeStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.map((v) => String(v).trim().toLowerCase()).filter(Boolean);
  }
  if (typeof val === 'string') {
    return val
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
  }
  return [];
}
export async function fetchCatalogWithStatus(): Promise<CatalogFetchResult> {
  try {
    if (!supabase) {
      return {
        products: [],
        yemler: [],
        categories: [],
        rules: [],
        source: 'error',
        errorMessage: 'Supabase istemcisi yapılandırılmamış.',
      };
    }
    const [
      baliklarRes,
      karideslerRes,
      salyangozlarRes,
      bitkilerRes,
      kumlarRes,
      aydinlatmalarRes,
      filtrelerRes,
      havaMotorlariRes,
      havaTaslariRes,
      supMotorlarRes,
      isiticilarRes,
      malzemelerRes,
      yemlerRes,
      catalogItemsRes,
      categoriesRes,
      rulesRes,
    ] = await Promise.all([
      supabase.from('baliklar').select('*'),
      supabase.from('karidesler').select('*'),
      supabase.from('salyangozlar').select('*'),
      supabase.from('bitkiler').select('*'),
      supabase.from('kumlar').select('*'),
      supabase.from('aydinlatmalar').select('*'),
      supabase.from('filtreler').select('*'),
      supabase.from('hava_motorlari').select('*'),
      supabase.from('hava_taslari').select('*'),
      supabase.from('sup_motorlar').select('*'),
      supabase.from('isiticilar').select('*'),
      supabase.from('malzemeler').select('*'),
      supabase.from('yemler').select('*'),
      supabase.from('catalog_items').select('*'),
      supabase.from('catalog_categories').select('*'),
      supabase.from('compatibility_rules').select('*'),
    ]);
    const tableSources: Array<{
      name: string;
      res: typeof baliklarRes;
      defaults: TableDefaults;
    }> = [
      {
        name: 'baliklar',
        res: baliklarRes,
        defaults: { category: 'canlilar', subCategory: 'baliklar' },
      },
      {
        name: 'karidesler',
        res: karideslerRes,
        defaults: { category: 'canlilar', subCategory: 'karidesler' },
      },
      {
        name: 'salyangozlar',
        res: salyangozlarRes,
        defaults: { category: 'canlilar', subCategory: 'salyangozlar' },
      },
      {
        name: 'bitkiler',
        res: bitkilerRes,
        defaults: { category: 'bitkiler', subCategory: 'bitkiler' },
      },
      {
        name: 'kumlar',
        res: kumlarRes,
        defaults: {
          category: 'kumlar',
          subCategory: 'kumlar',
          placementZone: 'substrate',
        },
      },
      {
        name: 'aydinlatmalar',
        res: aydinlatmalarRes,
        defaults: {
          category: 'malzemeler',
          subCategory: 'aydinlatmalar',
          placementZone: 'top_rim',
        },
      },
      {
        name: 'filtreler',
        res: filtrelerRes,
        defaults: { category: 'malzemeler', subCategory: 'filtreler' },
      },
      {
        name: 'hava_motorlari',
        res: havaMotorlariRes,
        defaults: {
          category: 'malzemeler',
          subCategory: 'hava-motorlari',
          placementZone: 'outside_left',
        },
      },
      {
        name: 'hava_taslari',
        res: havaTaslariRes,
        defaults: {
          category: 'malzemeler',
          subCategory: 'hava-taslari',
          needsAirPump: true,
          placementZone: 'substrate',
        },
      },
      {
        name: 'sup_motorlar',
        res: supMotorlarRes,
        defaults: {
          category: 'malzemeler',
          subCategory: 'ic-filtreler',
          placementZone: 'glass_wall',
        },
      },
      {
        name: 'isiticilar',
        res: isiticilarRes,
        defaults: {
          category: 'malzemeler',
          subCategory: 'isiticilar',
          placementZone: 'glass_wall',
        },
      },
      {
        name: 'malzemeler',
        res: malzemelerRes,
        defaults: { category: 'malzemeler', subCategory: null },
      },
      {
        name: 'catalog_items',
        res: catalogItemsRes,
        defaults: { category: 'malzemeler', subCategory: null },
      },
    ];
    const diagnostics: string[] = [];
    const byKey = new Map<string, Product>();
    for (const src of tableSources) {
      if (src.res.error) {
        diagnostics.push(`${src.name}: HATA (${src.res.error.message})`);
        continue;
      }
      const rows = (src.res.data ?? []) as Record<string, any>[];
      diagnostics.push(`${src.name}: ${rows.length} satır`);
      for (const row of rows) {
        const mapped = mapRowToProduct(row, src.defaults, src.name);
        const key = mapped.slug
          ? `${mapped.category}:${mapped.sub_category ?? ''}:${mapped.slug}:${mapped.variant ?? ''}`
          : mapped.id;
        if (!byKey.has(key)) {
          byKey.set(key, mapped);
        }
      }
    }
    console.info('[Supabase Katalog Özeti]:', diagnostics.join(' | '));
    const mergedProducts = Array.from(byKey.values());
    const yemler: YemProduct[] = (yemlerRes.error ? [] : yemlerRes.data ?? []).map(
      (y: Record<string, any>) => ({
        id: String(y.id ?? y.slug ?? ''),
        slug: String(y.slug ?? '').trim(),
        name: String(y.name ?? y.slug ?? ''),
        feed_type: y.feed_type ? String(y.feed_type) : null,
        target_species: normalizeStringArray(y.target_species),
        target_variants: normalizeStringArray(y.target_variants),
        protein_percent:
          y.protein_percent !== null && y.protein_percent !== undefined
            ? Number(y.protein_percent)
            : null,
        vitamins: y.vitamins ? String(y.vitamins) : null,
        minerals: y.minerals ? String(y.minerals) : null,
        ingredients: y.ingredients ? String(y.ingredients) : null,
        feeding_note: y.feeding_note ? String(y.feeding_note) : null,
        box_color: y.box_color ? String(y.box_color) : null,
        cap_color: y.cap_color ? String(y.cap_color) : null,
        label_color: y.label_color ? String(y.label_color) : null,
        price: Number(y.price ?? 0),
        malzeme_id: y.malzeme_id ? String(y.malzeme_id) : null,
      })
    );
    if (yemlerRes.error) {
      diagnostics.push(`yemler: HATA (${yemlerRes.error.message})`);
    } else {
      diagnostics.push(`yemler: ${yemler.length} satır`);
      for (const y of yemler) {
        const yemProduct = mapRowToProduct(
          {
            id: y.id || y.slug,
            slug: y.slug,
            name: y.name,
            description: y.feeding_note || y.ingredients || null,
            category: 'malzemeler',
            sub_category: 'yemler',
            species: y.target_species.join(', ') || null,
            variant: y.feed_type || null,
            price: y.price,
            color: y.box_color || '#eab308',
            fin_color: y.cap_color || '#ca8a04',
          },
          { category: 'malzemeler', subCategory: 'yemler' },
          'yemler'
        );
        const key = yemProduct.slug
          ? `${yemProduct.category}:${yemProduct.sub_category ?? ''}:${yemProduct.slug}:${yemProduct.variant ?? ''}`
          : yemProduct.id;
        if (!byKey.has(key)) {
          byKey.set(key, yemProduct);
          mergedProducts.push(yemProduct);
        }
      }
    }
    if (mergedProducts.length === 0) {
      return {
        products: [],
        yemler,
        categories: [],
        rules: [],
        source: 'error',
        errorMessage: diagnostics.join(' | '),
      };
    }
    const categories: CatalogCategory[] = (categoriesRes.data ?? []).map(
      (c: Record<string, any>) => ({
        id: Number(c.id),
        name: String(c.name),
        slug: String(c.slug),
        parent_slug: c.parent_slug ? String(c.parent_slug) : null,
        target_table: c.target_table ? String(c.target_table) : null,
      })
    );
    const rules: CompatibilityRule[] = (rulesRes.data ?? []).map(
      (r: Record<string, any>) => ({
        id: String(r.id),
        item_a_slug: String(r.item_a_slug),
        item_b_slug: String(r.item_b_slug),
        status: r.status as CompatibilityRule['status'],
        reason: String(r.reason),
      })
    );
    return {
      products: mergedProducts,
      yemler,
      categories,
      rules,
      source: 'supabase',
    };
  } catch (err: any) {
    return {
      products: [],
      yemler: [],
      categories: [],
      rules: [],
      source: 'error',
      errorMessage: err?.message || 'Bilinmeyen Supabase bağlantı hatası',
    };
  }
}
export async function fetchCatalog(): Promise<Product[]> {
  const res = await fetchCatalogWithStatus();
  if (res.errorMessage) {
    console.error('[Supabase Katalog Uyarısı]:', res.errorMessage);
  }
  return res.products;
}