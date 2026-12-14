'use client';

import { useMemo } from 'react';
import { Product } from '../../lib/supabase/catalogService';
import {
  calculateSubstrateLayout,
  SandLayerInput,
} from '../../lib/simulation/substrateService';
import SandLayerMesh from './SandLayerMesh';
import { getSandAppearance } from './sandAppearance';

export interface SandLayerItem {
  product: Product;
  quantity: number;
}

export interface KumMeshRouterProps {
  tankWidth: number;
  tankDepth: number;
  tankHeight: number;
  sandLayers: SandLayerItem[];
  onHoverLayer?: (product: Product, x: number, y: number) => void;
  onOutLayer?: () => void;
}

/**
 * Tüm aktif kum katmanlarını alttan yukarıya bağımsız mesh'ler olarak çizer.
 * Her katman kendi rengini, dokusunu, yüzey dalgasını ve yüksekliğini korur.
 */
export default function KumMeshRouter({
  tankWidth,
  tankDepth,
  tankHeight,
  sandLayers,
  onHoverLayer,
  onOutLayer,
}: KumMeshRouterProps) {
  const activeLayers = useMemo(
    () => sandLayers.filter((layer) => layer.quantity > 0),
    [sandLayers]
  );

  const layerInputs = useMemo<SandLayerInput[]>(
    () =>
      activeLayers.map((layer) => ({
        slug: layer.product.slug || '',
        quantity: layer.quantity,
      })),
    [activeLayers]
  );

  const layout = useMemo(
    () =>
      calculateSubstrateLayout({
        tankWidth,
        tankDepth,
        tankHeight,
        layers: layerInputs,
      }),
    [tankWidth, tankDepth, tankHeight, layerInputs]
  );

  const renderedLayers = useMemo(
    () =>
      layout.layers.map((metrics, index) => {
        const source = activeLayers[index];

        return {
          key: `${source.product.id || metrics.slug}-${index}`,
          product: source.product,
          metrics,
          appearance: getSandAppearance(
            source.product.slug || '',
            source.product.color,
            index
          ),
        };
      }),
    [layout, activeLayers]
  );

  if (renderedLayers.length === 0) return null;

  return (
    <group>
      {renderedLayers.map((entry) => (
        <group
          key={entry.key}
          onPointerOver={(event) => {
            event.stopPropagation();
            onHoverLayer?.(entry.product, event.clientX, event.clientY);
          }}
          onPointerOut={(event) => {
            event.stopPropagation();
            onOutLayer?.();
          }}
        >
          <SandLayerMesh
            tankWidth={tankWidth}
            tankDepth={tankDepth}
            layer={entry.metrics}
            appearance={entry.appearance}
          />
        </group>
      ))}
    </group>
  );
}
