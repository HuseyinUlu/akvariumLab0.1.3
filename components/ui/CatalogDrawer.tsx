'use client';
import React, { useMemo, useState } from 'react';
import { Plus, ThermometerSnowflake, Search, Fish, Sprout, Layers, Wrench, X, LayoutGrid, Shell, Bug, Flame, Sun, Wind, Sparkles, Filter, Package } from 'lucide-react';
import { useAquariumStore, getMinSandDepthCmForPlant } from '../../store/useAquariumStore';
import { Product } from '../../lib/supabase/catalogService';

const CATEGORIES = [
  { id: 'canlilar', label: 'Canlılar', icon: Fish },
  { id: 'bitkiler', label: 'Bitkiler', icon: Sprout },
  { id: 'kumlar', label: 'Taban & Kum', icon: Layers },
  { id: 'malzemeler', label: 'Ekipmanlar', icon: Wrench },
];

const SUB_TABS_BY_CATEGORY: Record<string, Array<{ id: string; label: string }>> = {
  canlilar: [
    { id: 'tumu', label: 'Tümü' },
    { id: 'baliklar', label: 'Balıklar' },
    { id: 'karidesler', label: 'Karidesler' },
    { id: 'salyangozlar', label: 'Salyangozlar' },
  ],
  bitkiler: [
    { id: 'tumu', label: 'Tümü' },
    { id: 'koklu', label: 'Köklü Bitkiler' },
    { id: 'moss', label: 'Moss & Yüzey' },
  ],
  kumlar: [
    { id: 'tumu', label: 'Tümü' },
    { id: 'kum', label: 'İnce Kumlar' },
    { id: 'aktif-toprak', label: 'Aktif Toprak' },
    { id: 'cakil', label: 'Çakıl & Taş' },
  ],
  malzemeler: [
    { id: 'tumu', label: 'Tümü' },
    { id: 'filtreler', label: 'Filtreler' },
    { id: 'isiticilar', label: 'Isıtıcılar' },
    { id: 'aydinlatmalar', label: 'Aydınlatma' },
    { id: 'hava-motorlari', label: 'Hava Motoru' },
    { id: 'hava-taslari', label: 'Hava Taşı' },
    { id: 'yemler', label: 'Yemler' },
  ],
};

function getProductVisual(product: Product) {
  const cat = (product.category || '').toLowerCase();
  const sub = (product.sub_category || '').toLowerCase();
  const slug = (product.slug || '').toLowerCase();
  const name = (product.name || '').toLowerCase();

  if (cat === 'canlilar') {
    if (sub === 'salyangozlar' || slug.includes('salyangoz') || slug.includes('nerite') || slug.includes('ramshorn') || slug.includes('minare') || name.includes('salyangoz')) {
      return { Icon: Shell, label: 'Salyangoz', accent: '#f59e0b' };
    }
    if (sub === 'karidesler' || slug.includes('karides') || name.includes('karides')) {
      return { Icon: Bug, label: 'Karides', accent: '#fb7185' };
    }
    return { Icon: Fish, label: 'Balık', accent: '#38bdf8' };
  }
  if (cat === 'bitkiler') {
    return { Icon: Sprout, label: 'Bitki', accent: '#4ade80' };
  }
  if (cat === 'kumlar') {
    return { Icon: Layers, label: 'Taban', accent: '#d97706' };
  }
  if (sub === 'isiticilar' || slug.includes('isitici') || name.includes('ısıtıcı')) {
    return { Icon: Flame, label: 'Isıtıcı', accent: '#ef4444' };
  }
  if (sub === 'aydinlatmalar' || slug.includes('led') || slug.includes('isik')) {
    return { Icon: Sun, label: 'Aydınlatma', accent: '#facc15' };
  }
  if (sub === 'hava-motorlari' || slug.includes('hava-motor')) {
    return { Icon: Wind, label: 'Hava Motoru', accent: '#60a5fa' };
  }
  if (sub === 'hava-taslari' || slug.includes('hava-tas')) {
    return { Icon: Sparkles, label: 'Hava Taşı', accent: '#a5f3fc' };
  }
  if (sub === 'ic-filtreler' || sub === 'filtreler' || slug.includes('filtre')) {
    return { Icon: Filter, label: 'Filtre', accent: '#34d399' };
  }
  if (sub === 'yemler' || slug.startsWith('yem-') || name.includes('yem')) {
    return { Icon: Package, label: 'Yem', accent: '#eab308' };
  }
  return { Icon: Wrench, label: 'Ekipman', accent: '#94a3b8' };
}

interface CatalogDrawerProps {
  onClose?: () => void;
}

export default function CatalogDrawer({ onClose }: CatalogDrawerProps) {
  const catalog = useAquariumStore((state) => state.catalog);
  const catalogSource = useAquariumStore((state) => state.catalogSource);
  const selectedCategory = useAquariumStore((state) => state.selectedCategory);
  const searchQuery = useAquariumStore((state) => state.searchQuery);
  const ecosystemStatus = useAquariumStore((state) => state.ecosystemStatus);
  const setSelectedCategory = useAquariumStore((state) => state.setSelectedCategory);
  const setSearchQuery = useAquariumStore((state) => state.setSearchQuery);
  const addToTank = useAquariumStore((state) => state.addToTank);

  const [selectedSubTab, setSelectedSubTab] = useState<string>('tumu');
  const currentTemp = ecosystemStatus.temperature;
  const activeSubTabs = SUB_TABS_BY_CATEGORY[selectedCategory] ?? [];

  const handleCategoryChange = (catId: string) => {
    setSelectedCategory(catId);
    setSelectedSubTab('tumu');
  };

  const handleAddProduct = (product: Product) => {
    addToTank(product);
  };

  const filteredProducts = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return catalog.filter((item) => {
      const matchesCat = item.category === selectedCategory;
      if (!matchesCat) return false;
      if (selectedSubTab !== 'tumu') {
        const sub = (item.sub_category || '').toLowerCase();
        const slug = (item.slug || '').toLowerCase();
        const name = (item.name || '').toLowerCase();
        if (selectedCategory === 'canlilar') {
          if (selectedSubTab === 'salyangozlar') {
            const isSnail = sub === 'salyangozlar' || item.category === 'salyangozlar' || slug.includes('salyangoz') || slug.includes('nerite') || slug.includes('elma') || slug.includes('ramshorn') || slug.includes('minare') || name.includes('salyangoz') || name.includes('nerite') || name.includes('elma') || name.includes('ramshorn') || name.includes('minare');
            if (!isSnail) return false;
          } else if (selectedSubTab === 'karidesler') {
            const isShrimp = sub === 'karidesler' || slug.includes('karides') || name.includes('karides');
            if (!isShrimp) return false;
          } else if (selectedSubTab === 'baliklar') {
            const isSnailOrShrimp = sub === 'salyangozlar' || sub === 'karidesler' || slug.includes('salyangoz') || slug.includes('nerite') || slug.includes('ramshorn') || slug.includes('minare') || slug.includes('karides');
            if (isSnailOrShrimp) return false;
          }
        } else if (selectedCategory === 'bitkiler') {
          const isMossOrFloat = slug.includes('moss') || slug.includes('pistia') || slug.includes('salvinia') || name.includes('moss') || name.includes('yüzey');
          if (selectedSubTab === 'moss' && !isMossOrFloat) return false;
          if (selectedSubTab === 'koklu' && isMossOrFloat) return false;
        } else if (selectedCategory === 'kumlar') {
          const isActiveSoil = slug.includes('soil') || slug.includes('aktif') || slug.includes('toprak') || name.includes('aktif') || name.includes('soil') || name.includes('toprak');
          const isGravel = slug.includes('cakil') || slug.includes('tas') || name.includes('çakıl') || name.includes('cakil') || name.includes('taş');
          if (selectedSubTab === 'aktif-toprak' && !isActiveSoil) return false;
          if (selectedSubTab === 'cakil' && !isGravel) return false;
          if (selectedSubTab === 'kum' && (isActiveSoil || isGravel)) return false;
        } else if (selectedCategory === 'malzemeler') {
          if (selectedSubTab === 'filtreler') {
            const isFilter = sub === 'filtreler' || sub === 'ic-filtreler' || slug.includes('filtre') || name.includes('filtre');
            if (!isFilter) return false;
          } else if (selectedSubTab === 'isiticilar') {
            const isHeater = sub === 'isiticilar' || slug.includes('isitici') || name.includes('ısıtıcı');
            if (!isHeater) return false;
          } else if (selectedSubTab === 'aydinlatmalar') {
            const isLight = sub === 'aydinlatmalar' || slug.includes('led') || slug.includes('isik') || name.includes('aydınlatma');
            if (!isLight) return false;
          } else if (selectedSubTab === 'hava-motorlari') {
            const isAirPump = sub === 'hava-motorlari' || slug.includes('hava-motor') || name.includes('hava motor');
            if (!isAirPump) return false;
          } else if (selectedSubTab === 'hava-taslari') {
            const isAirStone = sub === 'hava-taslari' || slug.includes('hava-tas') || name.includes('hava taş');
            if (!isAirStone) return false;
          } else if (selectedSubTab === 'yemler') {
            const isFeed = sub === 'yemler' || slug.startsWith('yem-') || name.toLowerCase().includes('yem');
            if (!isFeed) return false;
          }
        }
      }
      const matchesQuery = !q || item.name.toLowerCase().includes(q) || item.slug.toLowerCase().includes(q) || (item.sub_category || '').toLowerCase().includes(q) || (item.species || '').toLowerCase().includes(q) || (item.variant || '').toLowerCase().includes(q);
      return matchesQuery;
    });
  }, [catalog, selectedCategory, selectedSubTab, searchQuery]);

  return (
    <aside className="w-full h-full bg-slate-900/95 border-r border-slate-800 text-slate-100 flex flex-col backdrop-blur-md">
      <div className="p-4 border-b border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 shrink-0">
              <LayoutGrid className="w-4 h-4" />
            </span>
            <h2 className="text-base font-bold tracking-tight text-white truncate">Akvaryum Kataloğu</h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-sky-950/90 border border-sky-700/60 text-sky-300">
              Su: {currentTemp.toFixed(1)}°C
            </span>
            {onClose && (
              <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition" aria-label="Kataloğu kapat">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="Tür, varyant, kum veya ekipman ara..." className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-800/90 border border-slate-700 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-sky-500" />
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = selectedCategory === cat.id;
            return (
              <button key={cat.id} type="button" onClick={() => handleCategoryChange(cat.id)} className={`flex flex-col items-center justify-center gap-1 py-2 px-1 rounded-lg text-[11px] font-medium transition-colors ${active ? 'bg-cyan-500 text-slate-950 font-semibold shadow-sm' : 'bg-slate-800/70 text-slate-400 hover:text-slate-200 hover:bg-slate-800'}`}>
                <Icon className="w-3.5 h-3.5" />
                <span className="truncate w-full text-center">{cat.label}</span>
              </button>
            );
          })}
        </div>
        {activeSubTabs.length > 0 && (
          <div className="pt-1 space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Alt Kategori</div>
            <div className="flex flex-wrap gap-1.5">
              {activeSubTabs.map((sub) => {
                const active = selectedSubTab === sub.id;
                return (
                  <button key={sub.id} type="button" onClick={() => setSelectedSubTab(sub.id)} className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${active ? 'bg-sky-500/20 border-sky-400 text-sky-200' : 'bg-slate-800/70 border-slate-700/80 text-slate-400 hover:text-slate-200'}`}>
                    {sub.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
        {catalogSource === 'loading' && (
          <div className="text-center py-8 text-xs text-slate-400">Katalog yükleniyor...</div>
        )}
        {catalogSource !== 'loading' && filteredProducts.length === 0 && (
          <div className="text-center py-8 text-xs text-slate-400">Bu kategoride eşleşen ürün bulunamadı.</div>
        )}
        {filteredProducts.map((product) => {
          const isLive = product.category === 'canlilar';
          const minTemp = product.min_temp ?? 20;
          const maxTemp = product.max_temp ?? 28;
          const isTempUnsuitable = isLive && (currentTemp < minTemp || currentTemp > maxTemp);
          const isSandInsufficient = product.category === 'bitkiler' && ecosystemStatus.sandDepthCm < getMinSandDepthCmForPlant(product);
          const isBlocked = isTempUnsuitable || isSandInsufficient;
          let buttonTitle = 'Akvaryuma Ekle';
          let buttonLabel = 'Ekle';
          if (isBlocked) {
            if (isTempUnsuitable) {
              buttonTitle = `Suyu ${minTemp}°C - ${maxTemp}°C aralığında tutmadan ${product.name} ekleyemezsiniz.`;
              buttonLabel = currentTemp < minTemp ? `Min ${minTemp}°C` : `Maks ${maxTemp}°C`;
            } else {
              buttonTitle = `${product.name} için taban kumu yüksekliği yetersiz. En az ${getMinSandDepthCmForPlant(product)} cm kum gerekli.`;
              buttonLabel = 'Kum Gerekli';
            }
          }
          const visual = getProductVisual(product);
          const VisualIcon = visual.Icon;
          const badgeColor = product.color || visual.accent;
          return (
            <div key={product.id} className={`p-3 rounded-xl border transition-all ${isBlocked ? 'bg-slate-900/60 border-rose-900/50' : 'bg-slate-800/60 border-slate-700/70 hover:border-slate-600'}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  {product.image_url ? (
                    <img src={product.image_url} alt={product.name} className="w-9 h-9 rounded-lg object-cover shrink-0 border border-white/15 bg-slate-900" />
                  ) : (
                    <div className="w-9 h-9 rounded-lg shrink-0 border border-white/15 flex items-center justify-center relative" style={{ backgroundColor: `${badgeColor}22`, borderColor: `${badgeColor}66` }} title={visual.label}>
                      <VisualIcon className="w-4 h-4" style={{ color: badgeColor }} />
                    </div>
                  )}
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-white truncate">{product.name}</h3>
                    <p className="text-[11px] text-slate-400">{product.min_volume_lt > 0 ? `Min ${product.min_volume_lt}L • ` : ''}{isLive ? `${minTemp}°C - ${maxTemp}°C` : `${product.price.toFixed(2)} ₺`}</p>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-400 shrink-0">{product.price.toFixed(0)} ₺</span>
              </div>
              <div className="mt-2.5 flex items-center justify-between gap-2">
                {isBlocked ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-300">
                    <ThermometerSnowflake className="w-3.5 h-3.5 shrink-0" />
                    {isTempUnsuitable ? currentTemp < minTemp ? `Min ${minTemp}°C gerekli` : `Maks ${maxTemp}°C aşım` : `Kum yetersiz (${ecosystemStatus.sandDepthCm.toFixed(1)} cm)`}
                  </span>
                ) : (
                  <span className="text-[11px] text-slate-500">{isLive ? `pH ${product.min_ph ?? 6.5}-${product.max_ph ?? 7.5}` : 'Uyumlu'}</span>
                )}
                <button type="button" disabled={isBlocked} onClick={() => handleAddProduct(product)} title={buttonTitle} className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${isBlocked ? 'bg-rose-950/80 border border-rose-500/50 text-rose-200 cursor-not-allowed opacity-85' : 'bg-emerald-600 hover:bg-emerald-500 text-white'}`}>
                  <Plus className="w-3.5 h-3.5" />
                  {buttonLabel}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}