'use client';
import React, { useState } from 'react';
import {
  Activity,
  Thermometer,
  Droplet,
  AlertTriangle,
  CheckCircle2,
  Waves,
  Sprout,
  Wind,
  FlaskConical,
  ChevronDown,
  ChevronUp,
  Sun,
  RefreshCw,
} from 'lucide-react';
import { useAquariumStore } from '../../store/useAquariumStore';
import { useAquariumWeatherStore } from '../../store/useAquariumWeather';
import { TankItem } from '../../lib/supabase/catalogService';
import { getTankDimensionsCm } from '../../lib/simulation/ecosystemEngine';

interface SideStatusPanelProps {
  isCatalogOpen?: boolean;
}

export default function SideStatusPanel({
  isCatalogOpen = false,
}: SideStatusPanelProps) {
  const { tankCapacity, setTankCapacity, ecosystemStatus, tankItems, setClimate } =
    useAquariumStore();
  const {
    liveWeather,
    weatherStatus,
    weatherError,
    weatherLastUpdatedAt,
    outdoorTempOverride,
    targetWaterTemp,
    refreshOutdoorWeather,
    setOutdoorTempOverride,
    setTargetWaterTemp,
  } = useAquariumWeatherStore();
  const [selectedCity, setSelectedCity] = useState(ecosystemStatus.city || 'istanbul');
  const [selectedTimeOfDay, setSelectedTimeOfDay] = useState<'day' | 'night'>(
    ecosystemStatus.timeOfDay || 'day'
  );
  const [manualTempEnabled, setManualTempEnabled] = useState(
    typeof ecosystemStatus.manualWaterTemp === 'number'
  );
  const [manualTempValue, setManualTempValue] = useState(
    ecosystemStatus.manualWaterTemp ?? 25
  );
  const [outdoorOverrideValue, setOutdoorOverrideValue] = useState(
    typeof outdoorTempOverride === 'number'
      ? outdoorTempOverride
      : ecosystemStatus.outdoorTemp ?? 20
  );
  const [errorsExpanded, setErrorsExpanded] = useState(false);

  const handleCityChange = (city: string) => {
    setSelectedCity(city);
    if (setClimate) {
      setClimate(city, selectedTimeOfDay, undefined, manualTempEnabled ? manualTempValue : null);
    }
  };

  const handleTimeChange = (time: 'day' | 'night') => {
    setSelectedTimeOfDay(time);
    if (setClimate) {
      setClimate(selectedCity, time, undefined, manualTempEnabled ? manualTempValue : null);
    }
  };

  const handleToggleManualTemp = () => {
    const next = !manualTempEnabled;
    setManualTempEnabled(next);
    if (setClimate) {
      setClimate(selectedCity, selectedTimeOfDay, undefined, next ? manualTempValue : null);
    }
  };

  const handleManualTempSlider = (val: number) => {
    setManualTempValue(val);
    if (setClimate && manualTempEnabled) {
      setClimate(selectedCity, selectedTimeOfDay, undefined, val);
    }
  };

  const handleToggleOutdoorOverride = () => {
    if (typeof outdoorTempOverride === 'number') {
      setOutdoorTempOverride(null);
      return;
    }

    setOutdoorTempOverride(outdoorOverrideValue);
  };

  const handleOutdoorOverrideSlider = (val: number) => {
    setOutdoorOverrideValue(val);

    if (typeof outdoorTempOverride === 'number') {
      setOutdoorTempOverride(val);
    }
  };

  const handleRefreshWeather = () => {
    void refreshOutdoorWeather({ force: true });
  };

  const isOutdoorOverrideEnabled = typeof outdoorTempOverride === 'number';

  const weatherSourceLabel =
    liveWeather?.source === 'open-meteo'
      ? 'Open-Meteo'
      : liveWeather?.source === 'openweather'
        ? 'OpenWeather'
        : liveWeather?.source === 'weatherapi'
          ? 'WeatherAPI'
          : liveWeather?.source === 'fallback'
            ? 'Yedek Model'
            : 'İklim Modeli';

  const weatherUpdatedLabel = weatherLastUpdatedAt
    ? new Date(weatherLastUpdatedAt).toLocaleTimeString('tr-TR', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null;

  const weatherDotClass =
    weatherStatus === 'success'
      ? 'bg-emerald-400'
      : weatherStatus === 'loading'
        ? 'bg-sky-400 animate-pulse'
        : weatherStatus === 'fallback'
          ? 'bg-amber-400'
          : weatherStatus === 'error'
            ? 'bg-rose-400'
            : 'bg-slate-500';

  const dims = getTankDimensionsCm(tankCapacity);
  const { waterVisuals } = ecosystemStatus;
  const warningCount = ecosystemStatus.warnings.length;
  const safeTankItems: TankItem[] = Array.isArray(tankItems) ? tankItems : [];

  const totalSandKg = safeTankItems
    .filter(
      (item: TankItem) =>
        item.product.category === 'kumlar' &&
        item.product.sub_category !== 'dekor'
    )
    .reduce((sum: number, item: TankItem) => sum + item.quantity, 0);

  const maxSandKg = tankCapacity <= 50 ? 25 : tankCapacity <= 100 ? 50 : 90;

  const getBadgeTone = (isBad: boolean, isWarn: boolean) =>
    isBad
      ? 'text-rose-400 font-bold'
      : isWarn
        ? 'text-amber-300 font-semibold'
        : 'text-emerald-300 font-semibold';

  const spectrumBadge =
    ecosystemStatus.lightSpectrumType === 'uc-renk'
      ? '3-Renk'
      : ecosystemStatus.lightSpectrumType === 'beyaz'
        ? 'Beyaz'
        : ecosystemStatus.lightSpectrumType === 'beyaz-mavi'
          ? 'Mavi-Beyaz'
          : 'Işıksız';

  if (isCatalogOpen) {
    return (
      <div className="bg-slate-900/90 backdrop-blur-xl border border-slate-700/70 rounded-2xl px-3 py-2 shadow-2xl flex items-center justify-between gap-2 overflow-x-auto text-[11px] whitespace-nowrap">
        <div className="flex items-center gap-1.5 shrink-0">
          <Activity className="w-3.5 h-3.5 text-cyan-400" />
          <span className="font-semibold text-slate-200">Su Kimyası</span>
          <div className="bg-slate-800/80 rounded-lg p-0.5 flex items-center gap-0.5 ml-1">
            {[50, 100, 200].map((vol) => (
              <button
                key={vol}
                type="button"
                onClick={() => setTankCapacity(vol)}
                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold transition ${
                  tankCapacity === vol
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-700/70'
                }`}
              >
                {vol}L
              </button>
            ))}
          </div>
        </div>
        <span className="text-slate-400 shrink-0">
          pH{' '}
          <strong
            className={getBadgeTone(
              ecosystemStatus.ph < 6.0 || ecosystemStatus.ph > 8.2,
              ecosystemStatus.ph < 6.4 || ecosystemStatus.ph > 7.8
            )}
          >
            {ecosystemStatus.ph}
          </strong>
        </span>
        <span className="text-slate-400 shrink-0">
          Isı <strong className="text-slate-200">{ecosystemStatus.temperature}°C</strong>
        </span>
        <span className="text-slate-400 shrink-0">
          Dış{' '}
          <strong className="text-amber-300">
            {ecosystemStatus.outdoorTemp ?? 20}°C
          </strong>
          <span className="text-[9px] text-slate-500 ml-1">
            {weatherStatus === 'loading' ? 'güncelleniyor' : weatherSourceLabel}
          </span>
        </span>
        <span className="text-slate-400 shrink-0">
          NH3{' '}
          <strong
            className={getBadgeTone(
              ecosystemStatus.ammonia >= 0.5,
              ecosystemStatus.ammonia >= 0.15
            )}
          >
            {ecosystemStatus.ammonia}
          </strong>
        </span>
        <span className="text-slate-400 shrink-0">
          O2{' '}
          <strong
            className={getBadgeTone(
              ecosystemStatus.oxygen < 4.0,
              ecosystemStatus.oxygen < 5.5
            )}
          >
            {ecosystemStatus.oxygen}
          </strong>
        </span>
        <span className="text-slate-400 shrink-0">
          Bitki{' '}
          <strong className="text-slate-200">
            {ecosystemStatus.currentPlants}/{ecosystemStatus.maxPlants}
          </strong>
          {ecosystemStatus.currentPlants > 0 && (
            <span className="text-emerald-300 ml-1">
              (%{ecosystemStatus.photosynthesisEfficiency})
            </span>
          )}
        </span>
        <span className="text-slate-400 shrink-0">
          Kum{' '}
          <strong className="text-slate-200">
            {totalSandKg}/{maxSandKg}kg
          </strong>
        </span>
        <div className="flex items-center gap-1.5 shrink-0">
          <span
            className="w-2.5 h-2.5 rounded-full border border-white/25"
            style={{ backgroundColor: waterVisuals.color }}
          />
          <span className="text-slate-200 font-medium">{waterVisuals.label}</span>
          {ecosystemStatus.isHealthy ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-slate-900/85 backdrop-blur-xl border border-slate-700/70 rounded-2xl p-3.5 shadow-2xl space-y-2.5 max-h-[80vh] overflow-y-auto overflow-x-hidden">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
          <Activity className="w-3.5 h-3.5 text-cyan-400" />
          <span>Su Kimyası</span>
        </span>
        <div className="bg-slate-800/80 border border-slate-700/60 rounded-xl p-0.5 flex items-center gap-0.5">
          {[50, 100, 200].map((vol) => (
            <button
              key={vol}
              type="button"
              onClick={() => setTankCapacity(vol)}
              className={`px-2 py-1 rounded-lg text-[11px] font-semibold transition ${
                tankCapacity === vol
                  ? 'bg-cyan-500 text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-slate-700/70'
              }`}
            >
              {vol}L
            </button>
          ))}
        </div>
      </div>

      <div className="text-[11px] text-slate-400 flex items-center justify-between bg-slate-800/50 rounded-xl px-2.5 py-1.5">
        <span>Tank Boyutu</span>
        <span className="font-mono text-slate-200">
          {dims.widthCm}×{dims.depthCm}×{dims.heightCm} cm
        </span>
      </div>

      {/* Konum, Gece/Gündüz ve Dış Sıcaklık Kontrolü */}
      <div className="bg-slate-800/60 rounded-xl p-2.5 space-y-2 border border-slate-700/50">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300 font-medium flex items-center gap-1">
            📍 Konum & İklim
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="text-amber-300 font-mono text-[11px] font-bold">
              Dış: {ecosystemStatus.outdoorTemp ?? 20}°C
            </span>
            <button
              type="button"
              onClick={handleRefreshWeather}
              disabled={weatherStatus === 'loading'}
              className="p-1 rounded-lg border border-slate-600/70 bg-slate-900/70 text-slate-300 hover:text-cyan-300 hover:border-cyan-500/50 transition disabled:opacity-50 disabled:cursor-not-allowed"
              title="Canlı hava durumunu yenile"
            >
              <RefreshCw
                className={`w-3 h-3 ${
                  weatherStatus === 'loading' ? 'animate-spin' : ''
                }`}
              />
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 text-[10px] text-slate-400 min-w-0">
          <span className="flex items-center gap-1.5 min-w-0">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${weatherDotClass}`} />
            <span className="truncate">
              Dış Isı: {weatherSourceLabel}
              {weatherUpdatedLabel ? ` • ${weatherUpdatedLabel}` : ''}
            </span>
          </span>
          {isOutdoorOverrideEnabled && (
            <span className="text-rose-300 font-semibold shrink-0">
              Manuel {outdoorTempOverride}°C
            </span>
          )}
        </div>
        {weatherError && (
          <div className="text-[10px] leading-snug text-amber-300/90 bg-amber-950/30 border border-amber-500/20 rounded-lg px-2 py-1 line-clamp-2 break-words">
            {weatherStatus === 'fallback'
              ? 'Canlı hava durumu alınamadı; yedek sıcaklık kullanılıyor.'
              : weatherError}
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <select
            value={selectedCity}
            onChange={(e) => handleCityChange(e.target.value)}
            className="min-w-0 flex-1 bg-slate-900 border border-slate-700 text-slate-200 text-[11px] rounded-lg px-2 py-1 outline-none cursor-pointer"
          >
            <option value="istanbul">İstanbul</option>
            <option value="ankara">Ankara</option>
            <option value="izmir">İzmir</option>
            <option value="antalya">Antalya</option>
            <option value="trabzon">Trabzon</option>
            <option value="diyarbakir">Diyarbakır</option>
            <option value="erzurum">Erzurum</option>
          </select>
          <button
            type="button"
            onClick={() => handleTimeChange(selectedTimeOfDay === 'day' ? 'night' : 'day')}
            className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition shrink-0 ${
              selectedTimeOfDay === 'day'
                ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
            }`}
          >
            {selectedTimeOfDay === 'day' ? '☀️ Gündüz' : '🌙 Gece'}
          </button>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-2 space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-amber-200 font-semibold">
              Hedef Su Sıcaklığı
            </span>
            <div className="flex items-center gap-1">
              <input
                key={targetWaterTemp}
                type="number"
                min={10}
                max={40}
                step={0.5}
                defaultValue={targetWaterTemp.toFixed(1)}
                onBlur={(e) => {
                  if (e.target.value.trim() === '') return;
                  const value = Number(e.target.value);
                  if (Number.isFinite(value)) setTargetWaterTemp(value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                className="w-14 bg-slate-950/80 border border-slate-600/70 rounded-md px-1.5 py-0.5 text-right text-[11px] font-mono font-bold text-amber-300 outline-none focus:border-amber-500/60"
                aria-label="Hedef su sıcaklığı derecesi"
              />
              <span className="text-amber-300 font-mono font-bold text-[10px]">
                °C
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTargetWaterTemp(targetWaterTemp - 0.5)}
              className="w-6 h-6 shrink-0 rounded-md border border-slate-600/70 bg-slate-900/80 text-slate-200 text-xs font-bold hover:border-amber-500/50 hover:text-amber-300 transition"
              aria-label="Hedef su sıcaklığını 0.5°C azalt"
            >
              −
            </button>
            <input
              type="range"
              min={10}
              max={40}
              step={0.5}
              value={targetWaterTemp}
              onChange={(e) => setTargetWaterTemp(Number(e.target.value))}
              className="min-w-0 flex-1 accent-amber-400 cursor-pointer"
              aria-label="Hedef su sıcaklığı"
            />
            <button
              type="button"
              onClick={() => setTargetWaterTemp(targetWaterTemp + 0.5)}
              className="w-6 h-6 shrink-0 rounded-md border border-slate-600/70 bg-slate-900/80 text-slate-200 text-xs font-bold hover:border-amber-500/50 hover:text-amber-300 transition"
              aria-label="Hedef su sıcaklığını 0.5°C artır"
            >
              +
            </button>
          </div>
          <div className="text-[9px] leading-snug text-slate-400">
            Isıtıcı termostat hedefi. Isıtıcı yoksa su, dış ortam + oda
            etkisinde kalır. Manuel su testi açıksa bu değer devre dışı kalır.
          </div>
        </div>

        <div className="pt-1 border-t border-slate-700/50 space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-slate-400">Su Isısı Modu</span>
            <button
              type="button"
              onClick={handleToggleManualTemp}
              className={`px-1.5 py-0.5 rounded font-semibold transition ${
                manualTempEnabled
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'bg-slate-700/70 text-slate-300 hover:bg-slate-600'
              }`}
            >
              {manualTempEnabled ? 'Manuel Test' : 'Otomatik (İklim)'}
            </button>
          </div>
          {manualTempEnabled && (
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={10}
                max={38}
                step={0.5}
                value={manualTempValue}
                onChange={(e) => handleManualTempSlider(Number(e.target.value))}
                className="flex-1 accent-cyan-400 cursor-pointer"
              />
              <span className="text-[11px] font-mono font-bold text-cyan-300 w-11 text-right">
                {manualTempValue}°C
              </span>
            </div>
          )}
        </div>

        <div className="pt-1 border-t border-slate-700/50 space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="text-slate-400">Dış Isı Modu</span>
            <button
              type="button"
              onClick={handleToggleOutdoorOverride}
              className={`px-1.5 py-0.5 rounded font-semibold transition ${
                isOutdoorOverrideEnabled
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'bg-slate-700/70 text-slate-300 hover:bg-slate-600'
              }`}
            >
              {isOutdoorOverrideEnabled ? 'Manuel Dış' : 'Canlı Hava'}
            </button>
          </div>
          {isOutdoorOverrideEnabled && (
            <div className="flex items-center gap-2">
              <input
                type="range"
                min={-20}
                max={50}
                step={0.5}
                value={outdoorOverrideValue}
                onChange={(e) =>
                  handleOutdoorOverrideSlider(Number(e.target.value))
                }
                className="flex-1 accent-rose-400 cursor-pointer"
              />
              <span className="text-[11px] font-mono font-bold text-rose-300 w-11 text-right">
                {outdoorOverrideValue}°C
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-1.5 text-xs">
        <div className="bg-slate-800/60 rounded-xl p-2 flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <Droplet className="w-3.5 h-3.5 text-sky-400" />
            pH
          </span>
          <span
            className={getBadgeTone(
              ecosystemStatus.ph < 6.0 || ecosystemStatus.ph > 8.2,
              ecosystemStatus.ph < 6.4 || ecosystemStatus.ph > 7.8
            )}
          >
            {ecosystemStatus.ph}
          </span>
        </div>
        <div className="bg-slate-800/60 rounded-xl p-2 flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <Thermometer className="w-3.5 h-3.5 text-amber-400" />
            Isı
          </span>
          <span className="text-slate-200 font-semibold">
            {ecosystemStatus.temperature}°C
          </span>
        </div>
        <div className="bg-slate-800/60 rounded-xl p-2 flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <FlaskConical className="w-3.5 h-3.5 text-rose-400" />
            NH3
          </span>
          <span
            className={getBadgeTone(
              ecosystemStatus.ammonia >= 0.5,
              ecosystemStatus.ammonia >= 0.15
            )}
          >
            {ecosystemStatus.ammonia}
          </span>
        </div>
        <div className="bg-slate-800/60 rounded-xl p-2 flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <Wind className="w-3.5 h-3.5 text-cyan-300" />
            O2
          </span>
          <span
            className={getBadgeTone(
              ecosystemStatus.oxygen < 4.0,
              ecosystemStatus.oxygen < 5.5
            )}
          >
            {ecosystemStatus.oxygen} mg/L
          </span>
        </div>
        <div className="bg-slate-800/60 rounded-xl p-2 flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <Sprout className="w-3.5 h-3.5 text-emerald-400" />
            Bitki
          </span>
          <span className="text-slate-200 font-semibold">
            {ecosystemStatus.currentPlants}/{ecosystemStatus.maxPlants}
          </span>
        </div>
        <div className="bg-slate-800/60 rounded-xl p-2 flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <Waves className="w-3.5 h-3.5 text-indigo-300" />
            Kum
          </span>
          <span className="text-slate-200 font-semibold">
            {totalSandKg}/{maxSandKg} kg
          </span>
        </div>
      </div>

      {/* Bitki Fotosentez & Günlük Oksijen Dengesi Kartı */}
      {ecosystemStatus.currentPlants > 0 && (
        <div className="bg-emerald-950/35 border border-emerald-500/30 rounded-xl p-2.5 text-[11px] space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-emerald-300 font-semibold flex items-center gap-1">
              <Sun className="w-3.5 h-3.5 text-amber-300" />
              <span>Fotosentez ({spectrumBadge})</span>
            </span>
            <span className="font-mono font-bold text-emerald-200">
              %{ecosystemStatus.photosynthesisEfficiency}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-300">
            <span>Net Günlük Bitki O2:</span>
            <span
              className={`font-mono font-semibold ${
                ecosystemStatus.plantNetOxygenDelta >= 0
                  ? 'text-emerald-400'
                  : 'text-rose-400'
              }`}
            >
              {ecosystemStatus.plantNetOxygenDelta >= 0 ? '+' : ''}
              {ecosystemStatus.plantNetOxygenDelta.toFixed(2)} mg/L
            </span>
          </div>
        </div>
      )}

      <div className="bg-slate-800/60 rounded-xl p-2.5 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <span
            className="w-3.5 h-3.5 rounded-full border border-white/25 shrink-0"
            style={{ backgroundColor: waterVisuals.color }}
          />
          <div>
            <div className="text-slate-200 font-medium leading-tight">
              {waterVisuals.label}
            </div>
            <div className="text-[10px] text-slate-400">
              Alg: %{ecosystemStatus.algaeLevel} • {ecosystemStatus.ppm} ppm
            </div>
          </div>
        </div>
        {ecosystemStatus.isHealthy ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
        ) : (
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
        )}
      </div>

      {warningCount > 0 && (
        <div className="border border-rose-500/40 bg-rose-950/40 rounded-xl overflow-hidden">
          <button
            type="button"
            onClick={() => setErrorsExpanded((prev) => !prev)}
            className="w-full px-2.5 py-2 flex items-center justify-between text-xs text-rose-200 font-semibold hover:bg-rose-900/30 transition"
          >
            <span className="flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
              <span>Uyarılar ({warningCount})</span>
            </span>
            {errorsExpanded ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
          {errorsExpanded && (
            <div className="px-2.5 pb-2.5 space-y-1 text-[11px] text-rose-100/90">
              {ecosystemStatus.warnings.map((w, idx) => (
                <div key={idx} className="leading-snug">
                  • {w}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}