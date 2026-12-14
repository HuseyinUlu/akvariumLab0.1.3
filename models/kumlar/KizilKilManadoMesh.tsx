'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';

interface KizilKilManadoMeshProps {
  tankWidth: number;
  tankDepth: number;
  tankHeight: number;
  totalSandKg: number;
}

export default function KizilKilManadoMesh({
  tankWidth,
  tankDepth,
  tankHeight,
  totalSandKg,
}: KizilKilManadoMeshProps) {
  const glassThickness = 0.04;
  const innerW = Math.max(0.1, tankWidth - glassThickness * 2);
  const innerD = Math.max(0.1, tankDepth - glassThickness * 2);

  const sandVolumeScene = Math.max(0, totalSandKg) * 0.85;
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
          Math.sin(x * 1.9 + 0.3) * Math.cos(z * 2.1) * 0.022 +
          Math.sin(x * 5.5 + z * 4.5) * 0.012;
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
        color="#9a3412"
        roughness={0.94}
        metalness={0.02}
      />
    </mesh>
  );
}