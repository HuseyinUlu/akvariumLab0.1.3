export interface WeatherCityConfig {
  lat: number;
  lon: number;
  defaultDay: number;
  defaultNight: number;
}

export interface ResolvedWeatherLocation {
  city: string;
  lat: number;
  lon: number;
  config: WeatherCityConfig;
}

export interface WeatherFallback {
  temperature: number;
  dayTemp: number;
  nightTemp: number;
  isDay: boolean;
}

export const WEATHER_CITY_CONFIG: Record<string, WeatherCityConfig> = {
  istanbul: {
    lat: 41.0082,
    lon: 28.9784,
    defaultDay: 20,
    defaultNight: 15,
  },
  ankara: {
    lat: 39.9334,
    lon: 32.8597,
    defaultDay: 18,
    defaultNight: 12,
  },
  izmir: {
    lat: 38.4237,
    lon: 27.1428,
    defaultDay: 22,
    defaultNight: 16,
  },
  antalya: {
    lat: 36.8969,
    lon: 30.7133,
    defaultDay: 25,
    defaultNight: 18,
  },
  hatay: {
    lat: 36.2021,
    lon: 36.1604,
    defaultDay: 24,
    defaultNight: 17,
  },
  trabzon: {
    lat: 41.0027,
    lon: 39.7168,
    defaultDay: 17,
    defaultNight: 11,
  },
  diyarbakir: {
    lat: 37.9144,
    lon: 40.2306,
    defaultDay: 19,
    defaultNight: 13,
  },
  erzurum: {
    lat: 39.9055,
    lon: 41.2658,
    defaultDay: 10,
    defaultNight: 3,
  },
};

const GENERIC_CITY_CONFIG: WeatherCityConfig = {
  lat: 39.0,
  lon: 35.0,
  defaultDay: 20,
  defaultNight: 15,
};

export function normalizeWeatherCity(cityName: string): string {
  return cityName.trim().toLowerCase();
}

export function getWeatherSupportedCities(): string[] {
  return Object.keys(WEATHER_CITY_CONFIG);
}

export function resolveWeatherLocation(cityName: string): ResolvedWeatherLocation {
  const normalized = normalizeWeatherCity(cityName) || 'istanbul';
  const config = WEATHER_CITY_CONFIG[normalized] ?? GENERIC_CITY_CONFIG;

  return {
    city: normalized,
    lat: config.lat,
    lon: config.lon,
    config,
  };
}

export function getWeatherFallback(
  cityName: string,
  isDay: boolean
): WeatherFallback {
  const { config } = resolveWeatherLocation(cityName);
  const dayTemp = config.defaultDay;
  const nightTemp = config.defaultNight;

  return {
    temperature: isDay ? dayTemp : nightTemp,
    dayTemp,
    nightTemp,
    isDay,
  };
}

export function isDaytimeInTurkey(now: Date = new Date()): boolean {
  const hour = Number(
    new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      hourCycle: 'h23',
      timeZone: 'Europe/Istanbul',
    }).format(now)
  );

  if (!Number.isFinite(hour)) return true;

  return hour >= 7 && hour < 20;
}
