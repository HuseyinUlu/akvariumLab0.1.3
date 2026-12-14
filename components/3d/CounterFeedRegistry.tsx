'use client';

import React, { useMemo, useState } from 'react';
import { ThreeEvent } from '@react-three/fiber';
import { TankBounds } from '../../types/aquarium';
import { YemProduct } from '../../lib/supabase/catalogService';
import {
  useAquariumStore,
  computeActiveCounterFeeds,
} from '../../store/useAquariumStore';
import { HoveredObjectInfo } from './SceneHoverTooltip';
import {
  BetaProYemMesh,
  LepistesPulYemMesh,
  YavruMikroYemMesh,
  VatozTabletYemMesh,
  KaridesDipYemMesh,
  SalyangozKalsiyumYemMesh,
  HelenaProteinYemMesh,
  YemKutusuProps,
} from '../../models/malzemeler/yemler';

interface CounterFeedRegistryProps {
  tankBounds: TankBounds;
  onHoverObject?: (info: HoveredObjectInfo | null) => void;
}

const YEM_MESH_MAP: Record<string, React.ComponentType<YemKutusuProps>> = {
  'yem-beta-pro': BetaProYemMesh,
  'yem-lepistes-pul': LepistesPulYemMesh,
  'yem-yavru-mikro': YavruMikroYemMesh,
  'yem-vatoz-tablet': VatozTabletYemMesh,
  'yem-karides-dip': KaridesDipYemMesh,
  'yem-salyangoz-kalsiyum': SalyangozKalsiyumYemMesh,
  'yem-helena-protein': HelenaProteinYemMesh,
};

export default function CounterFeedRegistry({
  tankBounds,
  onHoverObject,
}: CounterFeedRegistryProps) {
  const tankItems = useAquariumStore((state) => state.tankItems);
  const yemler = useAquariumStore((state) => state.yemler);
  const [hoveredSlug, setHoveredSlug] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const activeFeeds = useMemo(
    () => computeActiveCounterFeeds(tankItems, yemler),
    [tankItems, yemler]
  );

  const slottedFeeds = useMemo(() => {
    const startX = tankBounds.maxX + 0.28;
    const baseY = tankBounds.minY - 0.02;
    const baseZ = tankBounds.maxZ - 0.14;
    const colSpacing = 0.28;
    const rowSpacing = 0.28;
    const maxPerRow = 3;

    return activeFeeds.map((yem, idx) => {
      const col = idx % maxPerRow;
      const row = Math.floor(idx / maxPerRow);
      const pos: [number, number, number] = [
        startX + col * colSpacing,
        baseY,
        baseZ - row * rowSpacing,
      ];
      return { yem, pos };
    });
  }, [activeFeeds, tankBounds]);

  if (slottedFeeds.length === 0) return null;

  return (
    <group name="counter-feed-boxes">
      {slottedFeeds.map(({ yem, pos }) => {
        const MeshComponent = YEM_MESH_MAP[yem.slug] || BetaProYemMesh;
        return (
          <group
            key={yem.slug}
            position={pos}
            onPointerOver={(e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation();
              setHoveredSlug(yem.slug);
              document.body.style.cursor = 'pointer';
              onHoverObject?.({
                yem,
                x: e.clientX ?? e.nativeEvent?.clientX ?? 0,
                y: e.clientY ?? e.nativeEvent?.clientY ?? 0,
              });
            }}
            onPointerMove={(e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation();
              onHoverObject?.({
                yem,
                x: e.clientX ?? e.nativeEvent?.clientX ?? 0,
                y: e.clientY ?? e.nativeEvent?.clientY ?? 0,
              });
            }}
            onPointerOut={(e: ThreeEvent<PointerEvent>) => {
              e.stopPropagation();
              document.body.style.cursor = 'auto';
              setHoveredSlug((prev) => (prev === yem.slug ? null : prev));
              onHoverObject?.(null);
            }}
            onClick={(e: ThreeEvent<MouseEvent>) => {
              e.stopPropagation();
              setSelectedSlug((prev) => (prev === yem.slug ? null : yem.slug));
            }}
          >
            <MeshComponent
              position={[0, 0, 0]}
            />
          </group>
        );
      })}
    </group>
  );
}
