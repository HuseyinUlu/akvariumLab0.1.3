'use client';

import React from 'react';
import { Product, YemProduct } from '../../lib/supabase/catalogService';

export interface HoveredObjectInfo {
  product?: Product;
  yem?: YemProduct;
  x: number;
  y: number;
}

interface SceneHoverTooltipProps {
  info: HoveredObjectInfo | null;
}

/**
 * 3D sahnede herhangi bir canlı, bitki, kum, ekipman veya yem kutusunun üzerine gelindiğinde
 * imleci takip eden ve kategoriye göre renklendirilmiş bilgi kartı.
 */
export default function SceneHoverTooltip({ info }: SceneHoverTooltipProps) {
  if (!info) return null;

  const { product, yem, x, y } = info;

  // Ekran sınırlarından ve alttaki akvaryum durum barından taşmayı önle
  const left = Math.min(window.innerWidth - 280, Math.max(16, x + 14));
  const top = Math.min(window.innerHeight - 310, Math.max(16, y - 20));

  if (yem) {
    return (
      <div
        className="fixed pointer-events-none z-[100] transition-transform duration-75 ease-out select-none"
        style={{
          left: `${left}px`,
          top: `${top}px`,
        }}
      >
        <div className="bg-slate-950/95 backdrop-blur-md border border-amber-400/60 rounded-xl p-3 shadow-2xl text-slate-100 w-64 animate-in fade-in zoom-in-95 duration-100">
          <div className="flex items-center justify-between gap-1.5 mb-1">
            <span className="font-bold text-xs text-white truncate">{yem.name}</span>
            <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 font-semibold shrink-0">
              {yem.feed_type || 'Yem'}
            </span>
          </div>

          {yem.target_species.length > 0 && (
            <div className="text-[10px] text-slate-300 mb-2 capitalize">
              <span className="text-slate-400">Türler:</span>{' '}
              {yem.target_species.join(', ')}
            </div>
          )}

          <div className="bg-slate-900/80 rounded-lg p-2 mb-2 border border-slate-800 space-y-1 text-[10px]">
            {yem.protein_percent !== null && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Protein:</span>
                <span className="text-emerald-400 font-semibold">%{yem.protein_percent}</span>
              </div>
            )}
            {yem.vitamins && (
              <div>
                <span className="text-slate-400">Vitaminler:</span>{' '}
                <span className="text-amber-200">{yem.vitamins}</span>
              </div>
            )}
            {yem.minerals && (
              <div>
                <span className="text-slate-400">Mineraller:</span>{' '}
                <span className="text-sky-200">{yem.minerals}</span>
              </div>
            )}
            {yem.ingredients && (
              <div>
                <span className="text-slate-400">İçerik:</span>{' '}
                <span className="text-slate-200">{yem.ingredients}</span>
              </div>
            )}
            {yem.feeding_note && (
              <div className="pt-1 border-t border-slate-800/80 text-slate-300 italic">
                {yem.feeding_note}
              </div>
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-800">
            <span className="text-slate-400">Fiyat:</span>
            <span className="font-bold text-amber-400">{yem.price.toFixed(2)} ₺</span>
          </div>
        </div>
      </div>
    );
  }

  if (!product) return null;

  const sub = (product.sub_category || '').toLowerCase();
  const slug = (product.slug || '').toLowerCase();
  const isHeater = sub === 'isiticilar' || sub === 'isitici' || slug.includes('isitici');

  const theme =
    product.category === 'canlilar'
      ? {
          border: 'border-rose-500/60',
          badge: 'bg-rose-500/20 text-rose-300',
          price: 'text-rose-400',
        }
      : product.category === 'bitkiler'
        ? {
            border: 'border-emerald-500/60',
            badge: 'bg-emerald-500/20 text-emerald-300',
            price: 'text-emerald-400',
          }
        : isHeater
          ? {
              border: 'border-red-500/60',
              badge: 'bg-red-500/20 text-red-300',
              price: 'text-red-400',
            }
          : product.category === 'kumlar'
            ? {
                border: 'border-orange-500/55',
                badge: 'bg-orange-500/20 text-orange-300',
                price: 'text-orange-400',
              }
            : {
                border: 'border-cyan-500/50',
                badge: 'bg-cyan-500/20 text-cyan-300',
                price: 'text-cyan-400',
              };

  return (
    <div
      className="fixed pointer-events-none z-[100] transition-transform duration-75 ease-out select-none"
      style={{
        left: `${left}px`,
        top: `${top}px`,
      }}
    >
      <div
        className={`bg-slate-950/95 backdrop-blur-md border ${theme.border} rounded-xl p-3 shadow-2xl text-slate-100 w-64 animate-in fade-in zoom-in-95 duration-100`}
      >
        <div className="flex items-center justify-between gap-1 mb-1">
          <span className="font-bold text-xs text-white truncate">{product.name}</span>
          <span
            className={`text-[9px] uppercase px-1.5 py-0.5 rounded font-semibold shrink-0 ${theme.badge}`}
          >
            {isHeater ? 'Isıtıcı' : product.category}
          </span>
        </div>

        {(product.sub_category || product.species) && (
          <div className="text-[10px] text-slate-400 capitalize mb-2">
            {product.species || product.sub_category?.replace('-', ' ')}
            {product.variant ? ` • ${product.variant}` : ''}
          </div>
        )}

        {product.category === 'canlilar' && (
          <div className="grid grid-cols-2 gap-1.5 text-[10px] bg-slate-900/80 rounded-lg p-2 mb-2 border border-slate-800">
            <div>
              <span className="text-slate-400">İdeal Isı:</span>{' '}
              <span className="text-rose-300 font-semibold">
                {product.min_temp ?? 22}-{product.max_temp ?? 28}°C
              </span>
            </div>
            <div>
              <span className="text-slate-400">pH:</span>{' '}
              <span className="text-pink-300 font-semibold">
                {product.min_ph ?? 6.5}-{product.max_ph ?? 7.5}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Bölge:</span>{' '}
              <span className="text-sky-300 font-semibold capitalize">
                {product.swim_zone ?? 'Orta'}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Min Hacim:</span>{' '}
              <span className="text-slate-200 font-semibold">
                {product.min_volume_lt || 10}L
              </span>
            </div>
            {product.length_cm > 0 && (
              <div>
                <span className="text-slate-400">Boy:</span>{' '}
                <span className="text-slate-200 font-semibold">{product.length_cm} cm</span>
              </div>
            )}
            {product.temperament && (
              <div>
                <span className="text-slate-400">Mizaç:</span>{' '}
                <span className="text-amber-200 font-semibold capitalize">
                  {product.temperament}
                </span>
              </div>
            )}
          </div>
        )}

        {product.category === 'bitkiler' && (
          <div className="grid grid-cols-2 gap-1.5 text-[10px] bg-slate-900/80 rounded-lg p-2 mb-2 border border-slate-800">
            <div>
              <span className="text-slate-400">O2 Katkısı:</span>{' '}
              <span className="text-emerald-300 font-semibold">+{product.o2_rate}</span>
            </div>
            <div>
              <span className="text-slate-400">Nitrat Em.:</span>{' '}
              <span className="text-teal-300 font-semibold">{product.nitrate_rate}</span>
            </div>
            <div>
              <span className="text-slate-400">Min Hacim:</span>{' '}
              <span className="text-slate-200 font-semibold">
                {product.min_volume_lt || 10}L
              </span>
            </div>
            <div>
              <span className="text-slate-400">Yosun Knt.:</span>{' '}
              <span className="text-lime-300 font-semibold">{product.algae_control_rate}</span>
            </div>
          </div>
        )}

        {product.category === 'malzemeler' && (
          <div className="text-[10px] bg-slate-900/80 rounded-lg p-2 mb-2 border border-slate-800 space-y-1">
            {product.watt > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-400">Güç:</span>
                <span className="text-red-300 font-semibold">{product.watt} W</span>
              </div>
            )}
            {product.flow_rate_lph > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-400">Debi:</span>
                <span className="text-cyan-300 font-semibold">{product.flow_rate_lph} L/sa</span>
              </div>
            )}
            {product.filtration_power > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-400">Filtre Gücü:</span>
                <span className="text-emerald-400 font-semibold">
                  %{Math.round(product.filtration_power * 100)}
                </span>
              </div>
            )}
            {product.lumen > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-400">Işık Gücü:</span>
                <span className="text-amber-300 font-semibold">
                  {product.lumen} lm {product.kelvin > 0 ? `• ${product.kelvin}K` : ''}
                </span>
              </div>
            )}
            {product.outlet_count > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-400">Çıkış Sayısı:</span>
                <span className="text-sky-300 font-semibold">{product.outlet_count} Çıkış</span>
              </div>
            )}
            {product.min_volume_lt > 0 && (
              <div className="flex justify-between">
                <span className="text-slate-400">Önerilen Hacim:</span>
                <span className="text-slate-200 font-semibold">{product.min_volume_lt}L+</span>
              </div>
            )}
          </div>
        )}

        {product.category === 'kumlar' && (
          <div className="grid grid-cols-2 gap-1.5 text-[10px] bg-slate-900/80 rounded-lg p-2 mb-2 border border-slate-800">
            <div>
              <span className="text-slate-400">pH Etkisi:</span>{' '}
              <span className="text-orange-300 font-semibold">{product.ph_impact}</span>
            </div>
            <div>
              <span className="text-slate-400">PPM Etkisi:</span>{' '}
              <span className="text-amber-300 font-semibold">{product.ppm_impact}</span>
            </div>
            <div>
              <span className="text-slate-400">GH / KH:</span>{' '}
              <span className="text-slate-200 font-semibold">
                {product.gh_impact} / {product.kh_impact}
              </span>
            </div>
            <div>
              <span className="text-slate-400">Tanen:</span>{' '}
              <span className="text-amber-200 font-semibold">{product.tannin_rate}</span>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-800">
          <span className="text-slate-400">Fiyat:</span>
          <span className={`font-bold ${theme.price}`}>{product.price.toFixed(2)} ₺</span>
        </div>
      </div>
    </div>
  );
}
