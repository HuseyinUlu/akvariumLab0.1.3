import {
  WEATHER_REQUEST_TIMEOUT_MS,
  WeatherApiResponse,
  WeatherSource,
} from './weatherTypes';

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

function toFiniteNumber(value: unknown): number | null {
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : null;
}

function isWeatherSource(value: unknown): value is WeatherSource {
  return (
    value === 'open-meteo' ||
    value === 'openweather' ||
    value === 'weatherapi' ||
    value === 'fallback'
  );
}

export function parseWeatherResponse(value: unknown): WeatherApiResponse | null {
  if (!isRecord(value)) return null;

  const temperature = toFiniteNumber(value.temperature);
  const dayTemp = toFiniteNumber(value.dayTemp);
  const nightTemp = toFiniteNumber(value.nightTemp);
  const lat = toFiniteNumber(value.lat);
  const lon = toFiniteNumber(value.lon);
  const source = value.source;

  if (
    temperature === null ||
    dayTemp === null ||
    nightTemp === null ||
    lat === null ||
    lon === null ||
    !isWeatherSource(source) ||
    typeof value.city !== 'string' ||
    typeof value.isDay !== 'boolean'
  ) {
    return null;
  }

  const fetchedAt =
    typeof value.fetchedAt === 'string' && !Number.isNaN(Date.parse(value.fetchedAt))
      ? value.fetchedAt
      : new Date().toISOString();

  return {
    ok: value.ok !== false,
    degraded: value.degraded === true || source === 'fallback',
    city: value.city,
    lat,
    lon,
    temperature,
    dayTemp,
    nightTemp,
    isDay: value.isDay,
    source,
    fetchedAt,
    error: typeof value.error === 'string' ? value.error : undefined,
  };
}

export async function requestCityWeather(
  city: string
): Promise<WeatherApiResponse> {
  const url = `/api/weather?city=${encodeURIComponent(city)}&t=${Date.now()}`;

  const response = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(WEATHER_REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Hava durumu servisi HTTP ${response.status} döndürdü.`);
  }

  const payload: unknown = await response.json();
  const parsed = parseWeatherResponse(payload);

  if (!parsed) {
    throw new Error('Hava durumu yanıtı geçersiz veya eksik.');
  }

  return parsed;
}
