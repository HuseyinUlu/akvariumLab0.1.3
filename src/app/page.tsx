'use client';
import { useEffect, useState } from 'react';
import { Fish, ShoppingCart, AlertTriangle, Sun, X } from 'lucide-react';
import { useAquariumStore, isLightProduct } from '../../store/useAquariumStore';
import { useAquariumWeatherStore } from '../../store/useAquariumWeather';
import AquariumScene from '../../components/3d/AquariumScene';
import SearchBar from '../../components/ui/SearchBar';
import CatalogDrawer from '../../components/ui/CatalogDrawer';
import SideStatusPanel from '../../components/ui/SideStatusPanel';
import ShoppingCartPanel from '../../components/ui/ShoppingCartPanel';

export default function HomePage() {
  const loadCatalog = useAquariumStore((state) => state.loadCatalog);
  const tankItems = useAquariumStore((state) => state.tankItems);
  const ecosystemStatus = useAquariumStore((state) => state.ecosystemStatus);
  const lightHours = useAquariumStore((state) => state.lightHours);
  const setLightHours = useAquariumStore((state) => state.setLightHours);
  const actionError = useAquariumStore((state) => state.actionError);
  const clearActionError = useAquariumStore((state) => state.clearActionError);
  const startWeatherAutoRefresh = useAquariumWeatherStore(
    (state) => state.startWeatherAutoRefresh
  );
  const stopWeatherAutoRefresh = useAquariumWeatherStore(
    (state) => state.stopWeatherAutoRefresh
  );

  const [fps, setFps] = useState(60);
  const [isCatalogOpen, setIsCatalogOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    startWeatherAutoRefresh();

    return () => {
      stopWeatherAutoRefresh();
    };
  }, [startWeatherAutoRefresh, stopWeatherAutoRefresh]);

  useEffect(() => {
    if (!actionError) return;
    const timer = setTimeout(() => {
      clearActionError();
    }, 4500);
    return () => clearTimeout(timer);
  }, [actionError, clearActionError]);

  const totalItemsCount = tankItems.reduce(
    (acc, item) => acc + item.quantity,
    0
  );
  const totalPrice = tankItems.reduce(
    (acc, item) => acc + item.product.price * item.quantity,
    0
  );
  const hasLightAdded = tankItems.some(
    (item) =>
      (item.product.lumen > 0 || isLightProduct(item.product)) &&
      item.quantity > 0
  );
  const warnings = ecosystemStatus.warnings;

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#060d18] select-none flex"
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        backgroundColor: '#060d18',
      }}
    >
      {/* 1. Sol Katalog Paneli (Masaüstünde solda sabit, Mobilde alttan/tam ekran sheet) */}
      {isCatalogOpen && (
        <aside className="fixed top-0 left-0 bottom-0 z-30 pointer-events-auto md:w-[38vw] md:min-w-[380px] md:max-w-[540px] w-full max-md:h-full">
          <CatalogDrawer onClose={() => setIsCatalogOpen(false)} />
        </aside>
      )}
      {/* 2. Sağ Sahne ve Kontroller: Masaüstünde katalog açılınca sahne otomatik sağa kayar */}
      <div
        className={`relative flex-1 h-full min-w-0 overflow-hidden transition-all duration-300 ${
          isCatalogOpen ? 'md:ml-[min(540px,max(38vw,380px))]' : ''
        }`}
      >
        <div className="absolute inset-0 z-0">
          <AquariumScene onFpsUpdate={setFps} />
        </div>
        {/* Sol Üst Logo, FPS & Katalog Butonu */}
        <div className="fixed top-3 left-4 z-20 flex items-center gap-2.5 pointer-events-auto transition-all duration-300">
          <div className="bg-slate-900/80 backdrop-blur-xl border border-slate-700/70 rounded-2xl px-3.5 py-2 shadow-2xl flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="font-extrabold tracking-tight text-sm text-white">
              akvariumLab <span className="text-[11px] font-semibold text-cyan-400">0.1.0</span>
            </span>
            <span className="text-[11px] text-slate-400 font-mono">
              {fps} FPS
            </span>
          </div>
          {!isCatalogOpen && (
            <button
              type="button"
              onClick={() => setIsCatalogOpen(true)}
              className="group relative overflow-hidden bg-gradient-to-r from-cyan-500 via-sky-500 to-teal-400 hover:from-cyan-400 hover:via-sky-400 hover:to-teal-300 text-slate-950 font-extrabold text-xs px-4 py-2 rounded-2xl shadow-[0_0_25px_rgba(6,182,212,0.45)] border border-white/30 flex items-center gap-2 transition-all duration-200 hover:scale-[1.03] active:scale-[0.98]"
            >
              <span className="inline-flex items-center justify-center w-5 h-5 rounded-lg bg-slate-950/15 group-hover:bg-slate-950/20 transition-colors">
                <Fish className="w-3.5 h-3.5" />
              </span>
              <span className="tracking-wide">Katalog</span>
            </button>
          )}
        </div>
        {/* İşlem Engelleme / Sıcaklık Uyarı Toast Bildirimi */}
        {actionError && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[min(92vw,540px)] pointer-events-auto">
            <div className="bg-amber-950/95 backdrop-blur-xl border border-amber-400/70 text-amber-100 rounded-2xl px-4 py-3 shadow-2xl flex items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs font-medium leading-snug">{actionError}</div>
              </div>
              <button
                type="button"
                onClick={clearActionError}
                className="text-amber-300 hover:text-white transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
        {/* Ekosistem Uyarıları */}
        {!actionError && warnings.length > 0 && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 w-[min(92vw,520px)] pointer-events-auto">
            <div className="bg-rose-950/90 backdrop-blur-xl border border-rose-500/60 text-rose-100 rounded-2xl px-4 py-2.5 shadow-2xl flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="text-xs leading-snug space-y-1">
                {warnings.slice(0, 2).map((w, i) => (
                  <div key={i}>{w}</div>
                ))}
              </div>
            </div>
          </div>
        )}
        {/* Sağ Üst Sepet Butonu */}
        <div className="fixed top-3 right-4 z-20 flex items-center gap-2 pointer-events-auto">
          {!isCatalogOpen && (
            <button
              type="button"
              onClick={() => setIsCartOpen((prev) => !prev)}
              className="bg-slate-900/85 hover:bg-slate-800 backdrop-blur-xl border border-slate-700/70 text-white font-semibold text-xs px-3.5 py-2.5 rounded-xl shadow-xl flex items-center gap-2 transition"
            >
              <ShoppingCart className="w-4 h-4 text-cyan-400" />
              <span>Sepet ({totalItemsCount})</span>
              <span className="text-cyan-300 font-bold">
                {totalPrice.toFixed(2)} ₺
              </span>
            </button>
          )}
        </div>
        {/* Su Kimyası Paneli: Katalog kapalıyken sağ üstte dikey, açıkken altta tek şeritte */}
        <div
          className={`fixed z-20 pointer-events-auto transition-all duration-300 ${
            isCatalogOpen
              ? 'bottom-3 left-3 md:left-[calc(min(540px,max(38vw,380px))+16px)] right-40'
              : 'top-16 right-4 w-80'
          }`}
        >
          <SideStatusPanel isCatalogOpen={isCatalogOpen} />
        </div>
        {/* Katalog Açıkken Sepet Sağ Altta */}
        {isCatalogOpen && (
          <div className="fixed bottom-3 right-4 z-30 pointer-events-auto">
            <button
              type="button"
              onClick={() => setIsCartOpen((prev) => !prev)}
              className="bg-slate-900/90 hover:bg-slate-800 backdrop-blur-xl border border-slate-700/80 text-white font-semibold text-xs px-3.5 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 transition"
            >
              <ShoppingCart className="w-4 h-4 text-cyan-400" />
              <span>Sepet ({totalItemsCount})</span>
              <span className="text-cyan-300 font-bold">
                {totalPrice.toFixed(2)} ₺
              </span>
            </button>
          </div>
        )}
        {/* Aydınlatma Süresi Kontrolü */}
        {hasLightAdded && (
          <div
            className={`fixed z-20 w-64 bg-slate-900/88 backdrop-blur-xl border border-amber-400/40 rounded-2xl p-3 shadow-2xl pointer-events-auto ${
              isCatalogOpen ? 'top-16 right-4' : 'bottom-20 right-4'
            }`}
          >
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="flex items-center gap-1.5 font-semibold text-amber-300">
                <Sun className="w-3.5 h-3.5" />
                <span>Işık Süresi</span>
              </span>
              <span className="font-mono font-bold text-white">
                {lightHours} saat/gün
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={16}
              step={1}
              value={lightHours}
              onChange={(e) => setLightHours(Number(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>
        )}
        {/* Arama Çubuğu: Katalog açılınca gizlenir */}
        {!isCatalogOpen && (
          <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(92vw,520px)] pointer-events-auto">
            <SearchBar isCatalogOpen={isCatalogOpen} />
          </div>
        )}
        {/* Sepet Çekmecesi */}
        {isCartOpen && (
          <div
            className={`fixed right-4 z-40 w-[min(92vw,380px)] pointer-events-auto ${
              isCatalogOpen ? 'bottom-16' : 'top-16'
            }`}
          >
            <ShoppingCartPanel onClose={() => setIsCartOpen(false)} />
          </div>
        )}
      </div>
    </main>
  );
}