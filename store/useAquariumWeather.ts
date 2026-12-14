'use client';

import { create } from 'zustand';
import {
  applyLiveWeatherToClimate,
  setHeaterTargetTemperature,
  setOutdoorTemperatureOverride,
} from '../lib/simulation/climateService';
import { evaluateEcosystem } from '../lib/simulation/ecosystemEngine';
import { requestCityWeather } from '../lib/weather/weatherClient';
import {
  LiveWeatherSnapshot,
  WEATHER_REFRESH_INTERVAL_MS,
  WeatherStatus,
} from '../lib/weather/weatherTypes';
import { useAquariumStore } from './useAquariumStore';

interface RefreshWeatherOptions {
  city?: string;
  force?: boolean;
}

interface AquariumWeatherState {
  liveWeather: LiveWeatherSnapshot | null;
  weatherStatus: WeatherStatus;
  weatherError: string | null;
  weatherLastUpdatedAt: number | null;
  outdoorTempOverride: number | null;
  targetWaterTemp: number;
  refreshOutdoorWeather: (options?: RefreshWeatherOptions) => Promise<void>;
  startWeatherAutoRefresh: () => void;
  stopWeatherAutoRefresh: () => void;
  setOutdoorTempOverride: (temperature: number | null) => void;
  setTargetWaterTemp: (temperature: number) => void;
}

let refreshTimer: number | null = null;
let unsubscribeCityWatcher: (() => void) | null = null;
let weatherRequestId = 0;

function reevaluateAquariumEcosystem(): void {
  const aquarium = useAquariumStore.getState();

  useAquariumStore.setState({
    ecosystemStatus: evaluateEcosystem(
      aquarium.tankCapacity,
      aquarium.tankItems,
      aquarium.compatibilityRules,
      aquarium.lightHours,
      {
        city: aquarium.city,
        timeOfDay: aquarium.timeOfDay,
        monthOverride: aquarium.monthOverride,
        manualWaterTemp: aquarium.manualWaterTemp,
      }
    ),
  });
}

export const useAquariumWeatherStore = create<AquariumWeatherState>((set, get) => ({
  liveWeather: null,
  weatherStatus: 'idle',
  weatherError: null,
  weatherLastUpdatedAt: null,
  outdoorTempOverride: null,
  targetWaterTemp: 25,

  refreshOutdoorWeather: async (options) => {
    if (typeof window === 'undefined') return;

    if (get().weatherStatus === 'loading' && !options?.force) return;

    const aquarium = useAquariumStore.getState();
    const requestedCity = (options?.city ?? aquarium.city).trim().toLowerCase();
    const targetCity = aquarium.supportedCities.includes(requestedCity)
      ? requestedCity
      : aquarium.city;

    const requestId = weatherRequestId + 1;
    weatherRequestId = requestId;

    set({ weatherStatus: 'loading', weatherError: null });

    try {
      const data = await requestCityWeather(targetCity);

      if (weatherRequestId !== requestId) return;
      if (useAquariumStore.getState().city !== targetCity) return;

      const parsedFetchedAt = Date.parse(data.fetchedAt);
      const fetchedAt = Number.isFinite(parsedFetchedAt)
        ? parsedFetchedAt
        : Date.now();

      applyLiveWeatherToClimate(targetCity, {
        dayTemp: data.dayTemp,
        nightTemp: data.nightTemp,
        isDay: data.isDay,
        fetchedAt,
      });

      const snapshot: LiveWeatherSnapshot = {
        city: targetCity,
        temperature: data.temperature,
        dayTemp: data.dayTemp,
        nightTemp: data.nightTemp,
        isDay: data.isDay,
        source: data.source,
        fetchedAt,
        error: data.error,
      };

      set({
        liveWeather: snapshot,
        weatherStatus: data.source === 'fallback' ? 'fallback' : 'success',
        weatherError:
          data.source === 'fallback'
            ? data.error ??
              'Canlı hava durumu alınamadı; yedek sıcaklık kullanılıyor.'
            : null,
        weatherLastUpdatedAt: fetchedAt,
      });

      reevaluateAquariumEcosystem();
    } catch (error) {
      if (weatherRequestId !== requestId) return;
      if (useAquariumStore.getState().city !== targetCity) return;

      set({
        weatherStatus: 'error',
        weatherError:
          error instanceof Error
            ? error.message
            : 'Hava durumu alınamadı; mevcut sıcaklık modeli korunuyor.',
      });
    }
  },

  startWeatherAutoRefresh: () => {
    if (typeof window === 'undefined') return;

    if (refreshTimer === null) {
      refreshTimer = window.setInterval(() => {
        void get().refreshOutdoorWeather();
      }, WEATHER_REFRESH_INTERVAL_MS);
    }

    if (!unsubscribeCityWatcher) {
      let lastCity = useAquariumStore.getState().city;

      unsubscribeCityWatcher = useAquariumStore.subscribe((state) => {
        if (state.city === lastCity) return;

        lastCity = state.city;
        set({
          liveWeather: null,
          weatherLastUpdatedAt: null,
          weatherError: null,
        });
        void get().refreshOutdoorWeather({ city: state.city, force: true });
      });
    }

    void get().refreshOutdoorWeather({ force: true });
  },

  stopWeatherAutoRefresh: () => {
    if (typeof window !== 'undefined' && refreshTimer !== null) {
      window.clearInterval(refreshTimer);
    }

    refreshTimer = null;

    if (unsubscribeCityWatcher) {
      unsubscribeCityWatcher();
      unsubscribeCityWatcher = null;
    }
  },

  setOutdoorTempOverride: (temperature) => {
    const normalized =
      typeof temperature === 'number' && Number.isFinite(temperature)
        ? Math.min(60, Math.max(-50, temperature))
        : null;

    setOutdoorTemperatureOverride(normalized);
    set({ outdoorTempOverride: normalized });
    reevaluateAquariumEcosystem();
  },

  setTargetWaterTemp: (temperature) => {
    const normalized = Math.min(40, Math.max(10, temperature));

    setHeaterTargetTemperature(normalized);
    set({ targetWaterTemp: normalized });
    reevaluateAquariumEcosystem();
  },
}));
