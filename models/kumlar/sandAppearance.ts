import * as THREE from 'three';

export interface SandAppearance {
  baseColor: string;
  roughness: number;
  metalness: number;
  waveAmplitude: number;
  waveFrequencyA: number;
  waveFrequencyB: number;
  phase: number;
  textureSeed: number;
}

interface KnownSandStyle {
  keywords: string[];
  baseColor: string;
  roughness: number;
  metalness: number;
}

const KNOWN_SAND_STYLES: KnownSandStyle[] = [
  {
    keywords: ['beyaz-silis', 'silis', 'white'],
    baseColor: '#e8dfca',
    roughness: 0.92,
    metalness: 0.02,
  },
  {
    keywords: ['bazalt', 'basalt'],
    baseColor: '#181c24',
    roughness: 0.86,
    metalness: 0.08,
  },
  {
    keywords: ['hagen'],
    baseColor: '#101318',
    roughness: 0.56,
    metalness: 0.16,
  },
  {
    keywords: ['manado', 'kizil-kil', 'kızıl-kil', 'kirmizi-kil', 'kırmızı-kil'],
    baseColor: '#9a3412',
    roughness: 0.94,
    metalness: 0.02,
  },
  {
    keywords: ['aktif', 'soil', 'toprak', 'torf'],
    baseColor: '#3b281c',
    roughness: 0.9,
    metalness: 0.02,
  },
  {
    keywords: ['mercan', 'aragonit'],
    baseColor: '#f5ecd5',
    roughness: 0.85,
    metalness: 0.04,
  },
  {
    keywords: ['dere'],
    baseColor: '#9c9488',
    roughness: 0.89,
    metalness: 0.03,
  },
  {
    keywords: ['siyah', 'black'],
    baseColor: '#11151c',
    roughness: 0.84,
    metalness: 0.1,
  },
  {
    keywords: ['beyaz', 'white'],
    baseColor: '#f2ede2',
    roughness: 0.9,
    metalness: 0.02,
  },
  {
    keywords: ['kirmizi', 'kırmızı', 'red'],
    baseColor: '#b91c1c',
    roughness: 0.9,
    metalness: 0.02,
  },
  {
    keywords: ['yesil', 'yeşil', 'green'],
    baseColor: '#3f6b4a',
    roughness: 0.88,
    metalness: 0.03,
  },
  {
    keywords: ['gri', 'grey', 'gray'],
    baseColor: '#7c8288',
    roughness: 0.87,
    metalness: 0.05,
  },
  {
    keywords: ['altin', 'altın', 'bej', 'gold'],
    baseColor: '#cdb891',
    roughness: 0.86,
    metalness: 0.05,
  },
  {
    keywords: ['volkan', 'lav', 'lava'],
    baseColor: '#2b2b2f',
    roughness: 0.8,
    metalness: 0.09,
  },
];

function hashString(value: string): number {
  let hash = 2166136261;

  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  return hash >>> 0;
}

function isHexColor(value: string | null | undefined): value is string {
  return (
    typeof value === 'string' &&
    /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim())
  );
}

/**
 * Aynı renk ailesindeki katmanların bile birbirinden ayırt edilebilmesi için
 * deterministik ve çok küçük bir ton/açıklık kayması uygular.
 */
function varyColor(baseColor: string, seed: number): string {
  const color = new THREE.Color(baseColor);
  const hsl = { h: 0, s: 0, l: 0 };
  color.getHSL(hsl);

  const hueShift = (((seed >>> 4) % 37) - 18) / 720;
  const lightnessShift = (((seed >>> 13) % 13) - 6) / 200;
  const nextHue = (hsl.h + hueShift + 1) % 1;
  const nextLightness = Math.min(0.94, Math.max(0.05, hsl.l + lightnessShift));

  color.setHSL(nextHue, hsl.s, nextLightness);

  return `#${color.getHexString()}`;
}

function hashPaletteColor(seed: number): string {
  const hue = (seed % 1000) / 1000;
  const saturation = 0.24 + ((seed >>> 10) % 26) / 100;
  const lightness = 0.3 + ((seed >>> 18) % 30) / 100;
  const color = new THREE.Color();

  color.setHSL(hue, saturation, lightness);

  return `#${color.getHexString()}`;
}

/**
 * Her kum katmanı için bağımsız renk, yüzey ve dalga profili üretir.
 * Bilinmeyen / yeni kum türleri bile slug ve katman sırasına göre
 * deterministik olarak farklı renk alır.
 */
export function getSandAppearance(
  slug: string,
  productColor: string | null | undefined,
  layerIndex: number
): SandAppearance {
  const normalizedSlug = (slug || '').toLowerCase().trim();
  const seed = hashString(`${normalizedSlug}|${layerIndex}|${productColor ?? ''}`);
  const knownStyle = KNOWN_SAND_STYLES.find((style) =>
    style.keywords.some((keyword) => normalizedSlug.includes(keyword))
  );

  let baseColor: string;

  if (knownStyle) {
    baseColor = varyColor(knownStyle.baseColor, seed);
  } else if (isHexColor(productColor)) {
    baseColor = varyColor(productColor, seed);
  } else {
    baseColor = hashPaletteColor(seed);
  }

  const roughness = knownStyle
    ? knownStyle.roughness
    : Math.min(0.97, 0.78 + ((seed >>> 7) % 18) / 100);
  const metalness = knownStyle
    ? knownStyle.metalness
    : Math.min(0.08, 0.01 + ((seed >>> 11) % 7) / 100);

  const waveAmplitude = 0.008 + ((seed >>> 3) % 12) / 1000;
  const waveFrequencyA = 1.7 + ((seed >>> 9) % 90) / 100;
  const waveFrequencyB = 1.6 + ((seed >>> 15) % 80) / 100;
  const phase = (seed % 628) / 100;

  return {
    baseColor,
    roughness,
    metalness,
    waveAmplitude,
    waveFrequencyA,
    waveFrequencyB,
    phase,
    textureSeed: seed,
  };
}
