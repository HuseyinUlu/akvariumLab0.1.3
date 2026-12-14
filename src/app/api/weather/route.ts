import { NextResponse } from 'next/server';
import {
  getWeatherFallback,
  isDaytimeInTurkey,
  resolveWeatherLocation,
  ResolvedWeatherLocation,
} from '../../../../lib/weather/weatherLocations';
import {
  WeatherApiResponse,
  WeatherSource,
} from '../../../../lib/weather/weatherTypes';

export const dynamic = 'force-dynamic';
export const revalidate = 0;
export const runtime = 'nodejs';

const PROVIDER_TIMEOUT_MS = 7000;

type LiveWeatherSource = Exclude<WeatherSource, 'fallback'>;

interface ProviderResult {
  temperature: number;
  dayTemp: number;
  nightTemp: number;
  isDay: boolean;
}

interface ProviderAttempt {
  source: LiveWeatherSource;
  run: () => Promise<ProviderResult>;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object'
    ? (value as Record<string, unknown>)
    : {};
}

function toFiniteNumber(value: unknown, fallback: number): number {
  const numeric = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function round1(value: number): number {
  return Number(value.toFixed(1));
}

function toErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  return String(error);
}

function resolveConfiguredProvider(): LiveWeatherSource {
  const raw = (process.env.WEATHER_PROVIDER ?? '').trim().toLowerCase();

  if (raw === 'openweather' || raw === 'weatherapi' || raw === 'open-meteo') {
    return raw;
  }

  if (process.env.WEATHER_API_KEY) {
    return 'openweather';
  }

  return 'open-meteo';
}

async function fetchOpenMeteo(
  lat: number,
  lon: number
): Promise<ProviderResult> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', lat.toFixed(4));
  url.searchParams.set('longitude', lon.toFixed(4));
  url.searchParams.set('current', 'temperature_2m,is_day');
  url.searchParams.set('daily', 'temperature_2m_max,temperature_2m_min');
  url.searchParams.set('forecast_days', '1');
  url.searchParams.set('timezone', 'auto');

  const response = await fetch(url.toString(), {
    method: 'GET',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Open-Meteo HTTP ${response.status}`);
  }

  const root = asRecord(await response.json());
  const current = asRecord(root.current);
  const daily = asRecord(root.daily);
  const currentTemp = toFiniteNumber(current.temperature_2m, Number.NaN);

  if (!Number.isFinite(currentTemp)) {
    throw new Error('Open-Meteo yanıtında temperature_2m bulunamadı.');
  }

  const rawIsDay = current.is_day;
  const isDay =
    rawIsDay === undefined ? true : rawIsDay === true || rawIsDay === 1;

  const dailyMaxList = Array.isArray(daily.temperature_2m_max)
    ? daily.temperature_2m_max
    : [];
  const dailyMinList = Array.isArray(daily.temperature_2m_min)
    ? daily.temperature_2m_min
    : [];
  const dailyMax = toFiniteNumber(dailyMaxList[0], currentTemp + 3);
  const dailyMin = toFiniteNumber(dailyMinList[0], currentTemp - 4);

  return {
    temperature: round1(currentTemp),
    dayTemp: round1(isDay ? currentTemp : dailyMax),
    nightTemp: round1(isDay ? dailyMin : currentTemp),
    isDay,
  };
}

async function fetchOpenWeather(
  lat: number,
  lon: number,
  apiKey: string
): Promise<ProviderResult> {
  const url = new URL('https://api.openweathermap.org/data/2.5/weather');
  url.searchParams.set('lat', String(lat));
  url.searchParams.set('lon', String(lon));
  url.searchParams.set('appid', apiKey);
  url.searchParams.set('units', 'metric');
  url.searchParams.set('lang', 'tr');

  const response = await fetch(url.toString(), {
    method: 'GET',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`OpenWeather HTTP ${response.status}`);
  }

  const root = asRecord(await response.json());
  const main = asRecord(root.main);
  const sys = asRecord(root.sys);
  const temperature = toFiniteNumber(main.temp, Number.NaN);

  if (!Number.isFinite(temperature)) {
    throw new Error('OpenWeather yanıtında main.temp bulunamadı.');
  }

  const sunrise = toFiniteNumber(sys.sunrise, Number.NaN);
  const sunset = toFiniteNumber(sys.sunset, Number.NaN);
  const nowSeconds = Math.floor(Date.now() / 1000);
  const isDay =
    Number.isFinite(sunrise) && Number.isFinite(sunset)
      ? nowSeconds >= sunrise && nowSeconds < sunset
      : isDaytimeInTurkey();

  const tempMax = toFiniteNumber(main.temp_max, temperature + 3);
  const tempMin = toFiniteNumber(main.temp_min, temperature - 4);

  return {
    temperature: round1(temperature),
    dayTemp: round1(isDay ? temperature : tempMax),
    nightTemp: round1(isDay ? tempMin : temperature),
    isDay,
  };
}

async function fetchWeatherApi(
  lat: number,
  lon: number,
  apiKey: string
): Promise<ProviderResult> {
  const url = new URL('https://api.weatherapi.com/v1/forecast.json');
  url.searchParams.set('key', apiKey);
  url.searchParams.set('q', `${lat.toFixed(4)},${lon.toFixed(4)}`);
  url.searchParams.set('days', '1');
  url.searchParams.set('aqi', 'no');
  url.searchParams.set('alerts', 'no');

  const response = await fetch(url.toString(), {
    method: 'GET',
    cache: 'no-store',
    headers: {
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(PROVIDER_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`WeatherAPI HTTP ${response.status}`);
  }

  const root = asRecord(await response.json());
  const current = asRecord(root.current);
  const forecast = asRecord(root.forecast);
  const forecastDays = Array.isArray(forecast.forecastday)
    ? forecast.forecastday
    : [];
  const forecastDay = asRecord(forecastDays[0]);
  const dayStats = asRecord(forecastDay.day);
  const temperature = toFiniteNumber(current.temp_c, Number.NaN);

  if (!Number.isFinite(temperature)) {
    throw new Error('WeatherAPI yanıtında current.temp_c bulunamadı.');
  }

  const rawIsDay = current.is_day;
  const isDay = rawIsDay === undefined ? true : rawIsDay === 1 || rawIsDay === true;
  const dailyMax = toFiniteNumber(dayStats.maxtemp_c, temperature + 3);
  const dailyMin = toFiniteNumber(dayStats.mintemp_c, temperature - 4);

  return {
    temperature: round1(temperature),
    dayTemp: round1(isDay ? temperature : dailyMax),
    nightTemp: round1(isDay ? dailyMin : temperature),
    isDay,
  };
}

function buildProviderAttempts(
  lat: number,
  lon: number,
  errors: string[]
): ProviderAttempt[] {
  const provider = resolveConfiguredProvider();
  const apiKey = process.env.WEATHER_API_KEY?.trim();
  const attempts: ProviderAttempt[] = [];

  if (provider === 'open-meteo') {
    attempts.push({
      source: 'open-meteo',
      run: () => fetchOpenMeteo(lat, lon),
    });
    return attempts;
  }

  if (!apiKey) {
    errors.push(
      `${provider} sağlayıcısı seçili ancak WEATHER_API_KEY tanımlı değil.`
    );
  } else if (provider === 'openweather') {
    attempts.push({
      source: 'openweather',
      run: () => fetchOpenWeather(lat, lon, apiKey),
    });
  } else {
    attempts.push({
      source: 'weatherapi',
      run: () => fetchWeatherApi(lat, lon, apiKey),
    });
  }

  attempts.push({
    source: 'open-meteo',
    run: () => fetchOpenMeteo(lat, lon),
  });

  return attempts;
}

async function buildSuccessPayload(
  location: ResolvedWeatherLocation,
  errors: string[]
): Promise<WeatherApiResponse> {
  const attempts = buildProviderAttempts(location.lat, location.lon, errors);

  for (const attempt of attempts) {
    try {
      const result = await attempt.run();

      return {
        ok: true,
        degraded: false,
        city: location.city,
        lat: location.lat,
        lon: location.lon,
        temperature: result.temperature,
        dayTemp: result.dayTemp,
        nightTemp: result.nightTemp,
        isDay: result.isDay,
        source: attempt.source,
        fetchedAt: new Date().toISOString(),
      };
    } catch (error) {
      errors.push(`${attempt.source}: ${toErrorMessage(error)}`);
    }
  }

  return buildFallbackPayload(location, errors);
}

function buildFallbackPayload(
  location: ResolvedWeatherLocation,
  errors: string[]
): WeatherApiResponse {
  const isDay = isDaytimeInTurkey();
  const fallback = getWeatherFallback(location.city, isDay);

  return {
    ok: false,
    degraded: true,
    city: location.city,
    lat: location.lat,
    lon: location.lon,
    temperature: fallback.temperature,
    dayTemp: fallback.dayTemp,
    nightTemp: fallback.nightTemp,
    isDay,
    source: 'fallback',
    fetchedAt: new Date().toISOString(),
    error:
      errors.length > 0
        ? errors.join(' | ')
        : 'Canlı hava durumu alınamadı; yerel iklim varsayılanı kullanıldı.',
  };
}

export async function GET(request: Request): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const location = resolveWeatherLocation(
    searchParams.get('city') ?? 'istanbul'
  );
  const errors: string[] = [];

  let payload: WeatherApiResponse;

  try {
    payload = await buildSuccessPayload(location, errors);
  } catch (error) {
    errors.push(toErrorMessage(error));
    payload = buildFallbackPayload(location, errors);
  }

  return NextResponse.json(payload, {
    status: 200,
    headers: {
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}
