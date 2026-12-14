'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';

interface AktifKaridesTopragiMeshProps {
  tankWidth: number;
  tankDepth: number;
  tankHeight: number;
  totalSandKg: number;
}

export default function AktifKaridesTopragiMesh({
  tankWidth,
  tankDepth,
  tankHeight,
  totalSandKg,
}: AktifKaridesTopragiMeshProps) {
  const glassThickness = 0.04;
  const innerW = Math.max(0.1, tankWidth - glassThickness * 2);
  const innerD = Math.max(0.1, tankDepth - glassThickness * 2);

  const sandVolumeScene = Math.max(0, totalSandKg) * 0.8;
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
          Math.sin(x * 2.1) * Math.cos(z * 1.8) * 0.024 +
          Math.cos(x * 6.0 + z * 5.0) * 0.014;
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
        color="#3b281c"
        roughness={0.9}
        metalness={0.02}
      />
    </mesh>
  );
}