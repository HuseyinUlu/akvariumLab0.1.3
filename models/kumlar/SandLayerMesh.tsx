'use client';

import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import {
  GLASS_THICKNESS_SCENE,
  SubstrateLayerMetrics,
} from '../../lib/simulation/substrateService';
import { SandAppearance } from './sandAppearance';

interface SandLayerMeshProps {
  tankWidth: number;
  tankDepth: number;
  layer: SubstrateLayerMetrics;
  appearance: SandAppearance;
}

function mulberry32(seed: number): () => number {
  let value = seed >>> 0;

  return () => {
    value += 0x6d2b79f5;
    let result = Math.imul(value ^ (value >>> 15), 1 | value);
    result ^= result + Math.imul(result ^ (result >>> 7), 61 | result);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

function createSandDetailTexture(seed: number): THREE.Texture | null {
  if (typeof document === 'undefined') return null;

  const size = 96;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;

  const context = canvas.getContext('2d');
  if (!context) return null;

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, size, size);

  const random = mulberry32(seed);

  for (let i = 0; i < 760; i++) {
    const x = random() * size;
    const y = random() * size;
    const radius = 0.35 + random() * 1.55;
    const tone = random();

    context.globalAlpha = 0.08 + random() * 0.28;
    context.fillStyle = tone > 0.55 ? '#6f675c' : '#ffffff';
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  context.globalAlpha = 1;

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  texture.needsUpdate = true;

  return texture;
}

/**
 * Tek bir kum katmanını temsil eder. Her katman kendi geometry, material ve
 * doku örneğini üretir; hiçbir nesne başka bir katmanla paylaşılmaz.
 */
export default function SandLayerMesh({
  tankWidth,
  tankDepth,
  layer,
  appearance,
}: SandLayerMeshProps) {
  const innerWidth = Math.max(
    0.1,
    tankWidth - GLASS_THICKNESS_SCENE * 2
  );
  const innerDepth = Math.max(
    0.1,
    tankDepth - GLASS_THICKNESS_SCENE * 2
  );
  const height = Math.max(0.005, layer.height);

  const geometry = useMemo(() => {
    const geo = new THREE.BoxGeometry(
      innerWidth,
      height,
      innerDepth,
      32,
      1,
      24
    );
    const position = geo.attributes.position;

    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i);
      if (y <= 0) continue;

      const x = position.getX(i);
      const z = position.getZ(i);
      const primary =
        Math.sin(x * appearance.waveFrequencyA + appearance.phase) *
        Math.cos(z * appearance.waveFrequencyB - appearance.phase) *
        appearance.waveAmplitude;
      const secondary =
        Math.sin(
          x * appearance.waveFrequencyA * 2.35 +
            z * appearance.waveFrequencyB * 1.7 +
            appearance.phase * 1.6
        ) *
        appearance.waveAmplitude *
        0.45;

      // Dalga yalnızca aşağı doğru uygulanır. Böylece katmanın en yüksek
      // noktası her zaman layer.topY olarak kalır ve nesneler kuma gömülmez.
      position.setY(i, y - Math.abs(primary + secondary));
    }

    geo.computeVertexNormals();

    return geo;
  }, [
    innerWidth,
    innerDepth,
    height,
    appearance.waveAmplitude,
    appearance.waveFrequencyA,
    appearance.waveFrequencyB,
    appearance.phase,
  ]);

  useEffect(() => {
    return () => {
      geometry.dispose();
    };
  }, [geometry]);

  const detailTexture = useMemo(
    () => createSandDetailTexture(appearance.textureSeed),
    [appearance.textureSeed]
  );

  useEffect(() => {
    if (!detailTexture) return;

    return () => {
      detailTexture.dispose();
    };
  }, [detailTexture]);

  const centerY = layer.topY - height / 2;

  return (
    <mesh
      geometry={geometry}
      position={[0, centerY, 0]}
      receiveShadow
      castShadow={false}
    >
      <meshStandardMaterial
        color={appearance.baseColor}
        map={detailTexture ?? undefined}
        roughness={appearance.roughness}
        metalness={appearance.metalness}
      />
    </mesh>
  );
}
