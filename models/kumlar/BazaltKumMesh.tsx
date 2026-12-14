'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';

interface BazaltKumMeshProps {
  tankWidth: number;
  tankDepth: number;
  tankHeight: number;
  totalSandKg: number;
}

export default function BazaltKumMesh({
  tankWidth,
  tankDepth,
  tankHeight,
  totalSandKg,
}: BazaltKumMeshProps) {
  const glassThickness = 0.04;
  const innerW = Math.max(0.1, tankWidth - glassThickness * 2);
  const innerD = Math.max(0.1, tankDepth - glassThickness * 2);

  const sandVolumeScene = Math.max(0, totalSandKg) * 0.65;
  const baseArea = innerW * innerD;
  const sandHeight = Math.min(tankHeight * 0.35, sandVolumeScene / baseArea);

  const geometry = useMemo(() => {
    const h = Math.max(0.01, sandHeight);
    const geo = new THREE.BoxGeometry(innerW, h, innerD, 32, 1, 24);
    const pos = geo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      if (y > 0) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const wave =
          Math.sin(x * 2.5 + 0.4) * Math.cos(z * 2.3) * 0.016 +
          Math.cos(x * 5.2 - z * 4.1) * 0.009;
        pos.setY(i, y + wave);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }, [innerW, innerD, sandHeight]);

  if (totalSandKg <= 0 || sandHeight <= 0.005) {
    return null;
  }

  const bottomInnerY = -tankHeight / 2 + glassThickness;

  return (
    <mesh
      geometry={geometry}
      position={[0, bottomInnerY + sandHeight / 2, 0]}
      receiveShadow
    >
      <meshStandardMaterial
        color="#181c24"
        roughness={0.86}
        metalness={0.08}
      />
    </mesh>
  );
}