'use client';

import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PlacedSceneItem } from '@/types/aquarium';

interface FiltreEkipmanMeshProps {
  item: PlacedSceneItem;
  waterSurfaceY?: number;
  tankHeight?: number;
  isConnected?: boolean;
}

type MotorFilterVariant =
  | 'ic-filtre'
  | 'selale-filtre'
  | 'kafa-motoru'
  | 'pipo-filtre';

function resolveFilterVariant(item: PlacedSceneItem): MotorFilterVariant {
  const slug = (item.product?.slug || '').toLowerCase();
  const name = (item.product?.name || '').toLowerCase();
  const combined = `${slug} ${name}`;

  if (combined.includes('pipo')) return 'pipo-filtre';
  if (
    combined.includes('selale') ||
    combined.includes('şelale') ||
    combined.includes('askı')
  ) {
    return 'selale-filtre';
  }
  if (combined.includes('kafa')) return 'kafa-motoru';
  return 'ic-filtre';
}

export default function FiltreEkipmanMesh({
  item,
  waterSurfaceY = 1.2,
  tankHeight = 3.0,
  isConnected = true,
}: FiltreEkipmanMeshProps) {
  const variant = useMemo(() => resolveFilterVariant(item), [item]);

  const impellerRef = useRef<THREE.Mesh>(null);
  const flowStreamRef = useRef<THREE.Mesh>(null);
  const bubblesRef = useRef<THREE.Points>(null);

  const scaleFactor = useMemo(() => {
    const flow = item.product?.flow_rate_lph || 400;
    if (flow >= 1000) return 1.22;
    if (flow >= 600) return 1.08;
    if (flow <= 250) return 0.88;
    return 1.0;
  }, [item.product?.flow_rate_lph]);

  const bubblePositions = useMemo(() => {
    const count = 28;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = 0.09 + Math.random() * 0.24;
      arr[i * 3 + 1] = 0.28 + (Math.random() - 0.5) * 0.14;
      arr[i * 3 + 2] = (Math.random() - 0.5) * 0.14;
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    if (!isConnected) return;
    const t = clock.getElapsedTime();

    if (impellerRef.current) {
      impellerRef.current.rotation.y = t * 18;
    }

    if (flowStreamRef.current) {
      flowStreamRef.current.position.x = 0.17 + Math.sin(t * 7) * 0.015;
      const mat = flowStreamRef.current.material as THREE.MeshPhysicalMaterial;
      if (mat) {
        mat.opacity = 0.35 + Math.sin(t * 6) * 0.1;
      }
    }

    if (bubblesRef.current) {
      const posAttr = bubblesRef.current.geometry.getAttribute(
        'position'
      ) as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        let x = posAttr.getX(i) + 0.008;
        let y = posAttr.getY(i) + Math.sin(t * 4 + i) * 0.0015;
        if (x > 0.36) {
          x = 0.08;
          y = 0.28 + (Math.random() - 0.5) * 0.12;
        }
        posAttr.setX(i, x);
        posAttr.setY(i, y);
      }
      posAttr.needsUpdate = true;
    }
  });

  const isPipo = variant === 'pipo-filtre';
  const isWaterfall = variant === 'selale-filtre';
  const bodyHeight = isPipo ? 0.42 : 0.64;
  const bodyWidth = isWaterfall ? 0.26 : 0.22;
  const bodyDepth = isWaterfall ? 0.22 : 0.2;

  return (
    <group
      name={`motor-filter-${item.instanceId}`}
      scale={[scaleFactor, scaleFactor, scaleFactor]}
    >
      {/* 1. Vantuzlar & Arka Montaj Bağlantısı */}
      {!isWaterfall && (
        <group position={[0, 0, -bodyDepth * 0.52]}>
          {[-0.16, 0.16].map((vy, i) => (
            <group key={i} position={[0, vy, -0.02]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} castShadow>
                <cylinderGeometry args={[0.042, 0.055, 0.025, 20]} />
                <meshStandardMaterial color="#111827" roughness={0.85} />
              </mesh>
              <mesh position={[0, 0, 0.02]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.016, 0.016, 0.035, 12]} />
                <meshStandardMaterial color="#1f2937" roughness={0.6} />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* 2. Alt Sünger / Filtre Medya Haznesi */}
      <group position={[0, bodyHeight * 0.36, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[bodyWidth, bodyHeight * 0.62, bodyDepth]} />
          <meshPhysicalMaterial
            color={isPipo ? '#1e293b' : '#0f172a'}
            transparent
            opacity={isPipo ? 0.92 : 0.52}
            roughness={0.18}
            metalness={0.05}
            transmission={isPipo ? 0 : 0.45}
            thickness={0.08}
          />
        </mesh>

        <mesh position={[0, -0.02, 0]}>
          <boxGeometry
            args={[bodyWidth * 0.78, bodyHeight * 0.46, bodyDepth * 0.78]}
          />
          <meshStandardMaterial
            color={isPipo ? '#1d4ed8' : '#1e293b'}
            roughness={0.95}
            metalness={0.02}
          />
        </mesh>

        {[-0.05, 0, 0.05].map((sy, idx) => (
          <mesh key={idx} position={[0, sy, bodyDepth * 0.395]}>
            <boxGeometry args={[bodyWidth * 0.72, 0.012, 0.008]} />
            <meshStandardMaterial color="#090d16" roughness={0.8} />
          </mesh>
        ))}

        <mesh position={[0, -bodyHeight * 0.31, 0]} castShadow>
          <boxGeometry args={[bodyWidth * 1.02, 0.03, bodyDepth * 1.02]} />
          <meshStandardMaterial color="#0b1120" roughness={0.5} metalness={0.2} />
        </mesh>
      </group>

      {/* 3. Orta Kilit Mandalları */}
      {[-bodyWidth * 0.52, bodyWidth * 0.52].map((lx, idx) => (
        <mesh key={idx} position={[lx, bodyHeight * 0.66, 0]} castShadow>
          <boxGeometry args={[0.022, 0.09, bodyDepth * 0.45]} />
          <meshStandardMaterial color="#06b6d4" roughness={0.35} metalness={0.25} />
        </mesh>
      ))}

      {/* 4. Üst Motor Kafası */}
      <group position={[0, bodyHeight * 0.82, 0]}>
        <mesh castShadow receiveShadow>
          <boxGeometry
            args={[bodyWidth * 1.06, bodyHeight * 0.32, bodyDepth * 1.06]}
          />
          <meshStandardMaterial
            color="#111827"
            roughness={0.32}
            metalness={0.35}
          />
        </mesh>

        <mesh position={[0, bodyHeight * 0.175, 0]} castShadow>
          <cylinderGeometry args={[0.045, 0.052, 0.025, 20]} />
          <meshStandardMaterial color="#0284c7" roughness={0.3} metalness={0.3} />
        </mesh>

        <mesh
          ref={impellerRef}
          position={[0, bodyHeight * 0.02, bodyDepth * 0.535]}
        >
          <cylinderGeometry args={[0.032, 0.032, 0.015, 6]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0284c7"
            emissiveIntensity={0.4}
            roughness={0.25}
          />
        </mesh>
      </group>

      {/* 5. Temiz Su Çıkış Nozulu / Şelale Ağzı */}
      <group position={[bodyWidth * 0.54, bodyHeight * 0.84, 0]}>
        <mesh rotation={[0, 0, -Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.036, 0.044, 0.11, 18]} />
          <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.3} />
        </mesh>
        <mesh position={[0.055, 0, 0]} rotation={[0, 0, -Math.PI / 2]}>
          <cylinderGeometry
            args={[isWaterfall ? 0.065 : 0.046, 0.036, 0.04, 18]}
          />
          <meshStandardMaterial color="#0f172a" roughness={0.3} metalness={0.35} />
        </mesh>
      </group>

      {/* 6. Temiz Su Akış Demeti & İnce Kabarcık Efekti */}
      {isConnected && (
        <>
          <mesh
            ref={flowStreamRef}
            position={[bodyWidth * 0.54 + 0.14, bodyHeight * 0.83, 0]}
            rotation={[0, 0, -Math.PI / 2]}
          >
            <coneGeometry args={[0.048, 0.22, 16, 1, true]} />
            <meshPhysicalMaterial
              color="#7dd3fc"
              transparent
              opacity={0.38}
              roughness={0.08}
              transmission={0.6}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>

          <points ref={bubblesRef}>
            <bufferGeometry>
              <bufferAttribute
                attach="attributes-position"
                args={[bubblePositions, 3]}
              />
            </bufferGeometry>
            <pointsMaterial
              size={0.016}
              color="#e0f2fe"
              transparent
              opacity={0.75}
              depthWrite={false}
            />
          </points>
        </>
      )}

      {/* 7. Elektrik Kablosu */}
      <mesh
        position={[
          0,
          Math.max(
            bodyHeight * 0.95,
            (waterSurfaceY + tankHeight * 0.12) * 0.35
          ),
          -bodyDepth * 0.25,
        ]}
      >
        <cylinderGeometry args={[0.008, 0.008, 0.45, 8]} />
        <meshStandardMaterial color="#090d16" roughness={0.7} />
      </mesh>
    </group>
  );
}