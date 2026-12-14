export type WeatherSource =
  | 'open-meteo'
  | 'openweather'
  | 'weatherapi'
  | 'fallback';

export type WeatherStatus =
  | 'idle'
  | 'loading'
  | 'success'
  | 'fallback'
  | 'error';

export interface WeatherApiResponse {
  ok: boolean;
  degraded: boolean;
  city: string;
  lat: number;
  lon: number;
  temperature: number;
  dayTemp: number;
  nightTemp: number;
  isDay: boolean;
  source: WeatherSource;
  fetchedAt: string;
  error?: string;
}

export interface LiveWeatherSnapshot {
  city: string;
  temperature: number;
  dayTemp: number;
  nightTemp: number;
  isDay: boolean;
  source: WeatherSource;
  fetchedAt: number;
  error?: string;
}

export const WEATHER_REFRESH_INTERVAL_MS = 12 * 60 * 1000;
export const WEATHER_REQUEST_TIMEOUT_MS = 8000;
