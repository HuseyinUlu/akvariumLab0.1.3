/**
 * Konum, Tarih ve Gece/Gündüz Döngüsüne Göre Dış Ortam Sıcaklığı ve Akvaryum Isı Simülatörü
 */

import {
  getWeatherFallback,
  getWeatherSupportedCities,
  resolveWeatherLocation,
} from '../weather/weatherLocations';
import type { LiveWeatherSnapshot } from '../weather/weatherTypes';

export interface WeatherData {
  temp: number;
  dayTemp: number;
  nightTemp: number;
  timeOfDay: TimeOfDay;
  city: string;
  isCached: boolean;
}

export type TimeOfDay = 'day' | 'night';

const liveWeatherCache = new Map<
  string,
  { dayTemp: number; nightTemp: number; isDay: boolean; fetchedAt: number }
>();

let manualOutdoorTempOverride: number | null = null;
let heaterTargetTemperature: number | null = null;

/**
 * Şehir isminden koordinat çözer (Geocoding)
 */
export function resolveLocation(cityName: string): {
  city: string;
  lat: number;
  lon: number;
} {
  const resolved = resolveWeatherLocation(cityName);

  return {
    city: resolved.city,
    lat: resolved.lat,
    lon: resolved.lon,
  };
}

/**
 * Desteklenen tüm şehirleri döndürür
 */
export function getSupportedCities(): string[] {
  return getWeatherSupportedCities();
}

/**
 * /api/weather route'undan gelen canlı sıcaklığı iklim modeline işler.
 * ecosystemEngine, calculateOutdoorTemperature üzerinden bu önbelleği okur.
 */
export function applyLiveWeatherToClimate(
  city: string,
  snapshot: Pick<
    LiveWeatherSnapshot,
    'dayTemp' | 'nightTemp' | 'isDay' | 'fetchedAt'
  >
): void {
  const normalizedCity = city.trim().toLowerCase();

  liveWeatherCache.set(normalizedCity, {
    dayTemp: Number(snapshot.dayTemp.toFixed(1)),
    nightTemp: Number(snapshot.nightTemp.toFixed(1)),
    isDay: snapshot.isDay,
    fetchedAt: snapshot.fetchedAt,
  });
}

/**
 * Kullanıcının manuel dış ortam sıcaklığı override değerini ayarlar.
 * null verilirse canlı/model sıcaklığına geri dönülür.
 */
export function setOutdoorTemperatureOverride(temp: number | null): void {
  manualOutdoorTempOverride =
    typeof temp === 'number' && Number.isFinite(temp)
      ? Math.min(60, Math.max(-50, temp))
      : null;
}

export function getOutdoorTemperatureOverride(): number | null {
  return manualOutdoorTempOverride;
}

/**
 * Isıtıcı termostat hedef sıcaklığını ayarlar.
 * null verilirse modelin varsayılan 25°C hedefi kullanılır.
 */
export function setHeaterTargetTemperature(temp: number | null): void {
  heaterTargetTemperature =
    typeof temp === 'number' && Number.isFinite(temp)
      ? Math.min(40, Math.max(10, temp))
      : null;
}

export function getHeaterTargetTemperature(): number | null {
  return heaterTargetTemperature;
}

/**
 * Şehrin dış ortam sıcaklığını hesaplar.
 * - Manuel override varsa onu kullanır.
 * - Sonra canlı hava durumu önbelleğini kontrol eder.
 * - Önbellekte yoksa şehir bazlı varsayılan kullanır.
 */
export function calculateOutdoorTemperature(
  city: string,
  timeOfDay: TimeOfDay = 'day',
  _monthOverride?: number | null
): number {
  if (manualOutdoorTempOverride !== null) {
    return Number(manualOutdoorTempOverride.toFixed(1));
  }

  const normalizedCity = city.trim().toLowerCase();
  const cached = liveWeatherCache.get(normalizedCity);

  if (cached) {
    return timeOfDay === 'night' ? cached.nightTemp : cached.dayTemp;
  }

  const fallback = getWeatherFallback(normalizedCity, timeOfDay === 'day');
  const dayTemp = fallback.dayTemp;
  const nightTemp = fallback.nightTemp;

  liveWeatherCache.set(normalizedCity, {
    dayTemp,
    nightTemp,
    isDay: timeOfDay === 'day',
    fetchedAt: Date.now(),
  });

  return timeOfDay === 'night' ? nightTemp : dayTemp;
}

/**
 * Dış ortam sıcaklığı ve ısıtıcı verisine göre akvaryum su sıcaklığını hesaplar
 */
export function calculateWaterTemperature(
  outdoorTemp: number,
  heaterWattage: number = 0,
  tankVolume: number = 100,
  targetHeaterTemp: number = 25.0
): number {
  const roomTemp = outdoorTemp + 10.0;
  const effectiveTarget = heaterTargetTemperature ?? targetHeaterTemp;

  if (heaterWattage <= 0) {
    return Number(Math.max(4, Math.min(38, roomTemp)).toFixed(1));
  }

  const heatingPowerRatio = heaterWattage / Math.max(20, tankVolume);
  const maxHeatingLift = heatingPowerRatio * 6.5;

  if (roomTemp >= effectiveTarget) {
    return Number(Math.max(4, Math.min(38, roomTemp)).toFixed(1));
  }

  const achievedTemp = Math.min(effectiveTarget, roomTemp + maxHeatingLift);
  return Number(Math.max(4, Math.min(38, achievedTemp)).toFixed(1));
}

/**
 * Gerçek zamanlı hava durumu verisini doğrudan Open-Meteo üzerinden çeker.
 * Uygulamanın ana akışı /api/weather route'unu kullanır; bu fonksiyon
 * sunucusuz/istemci taraflı yedek kullanım için korunmuştur.
 * - Başarısız olursa null döndürür.
 */
export async function fetchRealTimeWeather(
  city: string
): Promise<{
  temp: number;
  dayTemp: number;
  nightTemp: number;
  timeOfDay: TimeOfDay;
} | null> {
  const normalizedCity = city.trim().toLowerCase();
  const { lat, lon } = resolveLocation(normalizedCity);

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,is_day&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto`;
    const response = await fetch(url, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) return null;

    const data: unknown = await response.json();
    const root =
      data !== null && typeof data === 'object'
        ? (data as Record<string, unknown>)
        : {};
    const current =
      root.current !== null && typeof root.current === 'object'
        ? (root.current as Record<string, unknown>)
        : {};
    const daily =
      root.daily !== null && typeof root.daily === 'object'
        ? (root.daily as Record<string, unknown>)
        : {};

    const currentTemp = Number(current.temperature_2m);
    if (!Number.isFinite(currentTemp)) return null;

    const isDay = Boolean(current.is_day ?? 1);
    const maxList = Array.isArray(daily.temperature_2m_max)
      ? daily.temperature_2m_max
      : [];
    const minList = Array.isArray(daily.temperature_2m_min)
      ? daily.temperature_2m_min
      : [];
    const maxDaily = Number(maxList[0]);
    const minDaily = Number(minList[0]);
    const dayTemp = Number(
      (
        isDay
          ? currentTemp
          : Number.isFinite(maxDaily)
            ? maxDaily
            : currentTemp + 4
      ).toFixed(1)
    );
    const nightTemp = Number(
      (
        !isDay
          ? currentTemp
          : Number.isFinite(minDaily)
            ? minDaily
            : currentTemp - 5
      ).toFixed(1)
    );

    liveWeatherCache.set(normalizedCity, {
      dayTemp,
      nightTemp,
      isDay,
      fetchedAt: Date.now(),
    });

    return {
      temp: Number(currentTemp.toFixed(1)),
      dayTemp,
      nightTemp,
      timeOfDay: isDay ? 'day' : 'night',
    };
  } catch {
    return null;
  }
}
