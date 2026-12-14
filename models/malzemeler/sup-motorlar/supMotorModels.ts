export interface MotorModelDefinition {
  modelKey: string;
  label: string;
  meshComponent:
    | 'internal-filter'
    | 'sponge-filter'
    | 'air-pump'
    | 'air-stone'
    | 'led-light'
    | 'generic';
  defaultPlacementZone:
    | 'outside_left'
    | 'substrate'
    | 'glass_wall'
    | 'top_rim';
  hasMotorAnimation: boolean;
  hasBubbleEffect: boolean;
  hasLightBeam: boolean;
  defaultColor: string;
  defaultAccentColor: string;
}

export const MOTOR_MODELS: Record<string, MotorModelDefinition> = {
  'internal-filter-compact': {
    modelKey: 'internal-filter-compact',
    label: 'Kompakt İç Filtre Modeli',
    meshComponent: 'internal-filter',
    defaultPlacementZone: 'glass_wall',
    hasMotorAnimation: true,
    hasBubbleEffect: true,
    hasLightBeam: false,
    defaultColor: '#0f172a',
    defaultAccentColor: '#38bdf8',
  },
  'internal-filter-dual': {
    modelKey: 'internal-filter-dual',
    label: 'Çift Hazneli İç Filtre Modeli',
    meshComponent: 'internal-filter',
    defaultPlacementZone: 'glass_wall',
    hasMotorAnimation: true,
    hasBubbleEffect: true,
    hasLightBeam: false,
    defaultColor: '#111827',
    defaultAccentColor: '#06b6d4',
  },
  'internal-filter-waterfall': {
    modelKey: 'internal-filter-waterfall',
    label: 'Şelale Çıkışlı İç Filtre Modeli',
    meshComponent: 'internal-filter',
    defaultPlacementZone: 'glass_wall',
    hasMotorAnimation: true,
    hasBubbleEffect: true,
    hasLightBeam: false,
    defaultColor: '#0f172a',
    defaultAccentColor: '#22d3ee',
  },
  'internal-filter-large': {
    modelKey: 'internal-filter-large',
    label: 'Uzun Gövde İç Filtre Modeli',
    meshComponent: 'internal-filter',
    defaultPlacementZone: 'glass_wall',
    hasMotorAnimation: true,
    hasBubbleEffect: true,
    hasLightBeam: false,
    defaultColor: '#111827',
    defaultAccentColor: '#0284c7',
  },
  'internal-filter-head-pump': {
    modelKey: 'internal-filter-head-pump',
    label: 'Kafa Motorlu İç Filtre Modeli',
    meshComponent: 'internal-filter',
    defaultPlacementZone: 'glass_wall',
    hasMotorAnimation: true,
    hasBubbleEffect: true,
    hasLightBeam: false,
    defaultColor: '#090d16',
    defaultAccentColor: '#38bdf8',
  },
  'internal-filter-carbon': {
    modelKey: 'internal-filter-carbon',
    label: 'Karbon Kartuşlu İç Filtre Modeli',
    meshComponent: 'internal-filter',
    defaultPlacementZone: 'glass_wall',
    hasMotorAnimation: true,
    hasBubbleEffect: true,
    hasLightBeam: false,
    defaultColor: '#0f172a',
    defaultAccentColor: '#10b981',
  },
  'sponge-filter-corner': {
    modelKey: 'sponge-filter-corner',
    label: 'Köşe Pipo Filtre Modeli',
    meshComponent: 'sponge-filter',
    defaultPlacementZone: 'substrate',
    hasMotorAnimation: false,
    hasBubbleEffect: true,
    hasLightBeam: false,
    defaultColor: '#1e293b',
    defaultAccentColor: '#38bdf8',
  },
  'air-pump-unit': {
    modelKey: 'air-pump-unit',
    label: 'Hava Motoru Modeli',
    meshComponent: 'air-pump',
    defaultPlacementZone: 'outside_left',
    hasMotorAnimation: true,
    hasBubbleEffect: false,
    hasLightBeam: false,
    defaultColor: '#1e293b',
    defaultAccentColor: '#22d3ee',
  },
  'air-stone-diffuser': {
    modelKey: 'air-stone-diffuser',
    label: 'Hava Taşı Modeli',
    meshComponent: 'air-stone',
    defaultPlacementZone: 'substrate',
    hasMotorAnimation: false,
    hasBubbleEffect: true,
    hasLightBeam: false,
    defaultColor: '#e2e8f0',
    defaultAccentColor: '#7dd3fc',
  },
  'led-bar-light': {
    modelKey: 'led-bar-light',
    label: 'LED Aydınlatma Modeli',
    meshComponent: 'led-light',
    defaultPlacementZone: 'top_rim',
    hasMotorAnimation: false,
    hasBubbleEffect: false,
    hasLightBeam: true,
    defaultColor: '#1e293b',
    defaultAccentColor: '#fef08a',
  },
};

export function resolveMotorModel(row: Record<string, any>): MotorModelDefinition {
  const explicitKey = String(
    row.model_key ?? row.model_type ?? row.model_preset ?? ''
  )
    .trim()
    .toLowerCase();

  if (explicitKey && MOTOR_MODELS[explicitKey]) {
    return MOTOR_MODELS[explicitKey];
  }

  const slug = String(row.slug ?? '').toLowerCase();
  const sub = String(row.sub_category ?? '').toLowerCase();

  if (sub === 'ic-filtreler' || slug.includes('ic-filtre')) {
    if (slug.includes('600') || slug.includes('cift')) {
      return MOTOR_MODELS['internal-filter-dual'];
    }
    if (slug.includes('800') || slug.includes('selale')) {
      return MOTOR_MODELS['internal-filter-waterfall'];
    }
    if (slug.includes('1000') || slug.includes('buyuk')) {
      return MOTOR_MODELS['internal-filter-large'];
    }
    if (slug.includes('1200') || slug.includes('kafa')) {
      return MOTOR_MODELS['internal-filter-head-pump'];
    }
    if (slug.includes('450') || slug.includes('karbon')) {
      return MOTOR_MODELS['internal-filter-carbon'];
    }
    return MOTOR_MODELS['internal-filter-compact'];
  }

  if (sub === 'hava-motorlari' || slug.includes('hava-motoru')) {
    return MOTOR_MODELS['air-pump-unit'];
  }
  if (
    sub === 'hava-taslari' ||
    slug.includes('hava-tasi') ||
    slug.includes('difuzor')
  ) {
    return MOTOR_MODELS['air-stone-diffuser'];
  }
  if (sub === 'filtreler' || slug.includes('pipo')) {
    return MOTOR_MODELS['sponge-filter-corner'];
  }
  if (
    sub === 'aydinlatmalar' ||
    slug.startsWith('led-') ||
    Number(row.lumen ?? 0) > 0
  ) {
    return MOTOR_MODELS['led-bar-light'];
  }

  return {
    modelKey: 'generic-equipment',
    label: 'Genel Model',
    meshComponent: 'generic',
    defaultPlacementZone: 'substrate',
    hasMotorAnimation: false,
    hasBubbleEffect: false,
    hasLightBeam: false,
    defaultColor: '#334155',
    defaultAccentColor: '#94a3b8',
  };
}