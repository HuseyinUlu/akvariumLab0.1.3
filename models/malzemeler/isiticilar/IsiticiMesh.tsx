'use client';

import React, { useMemo } from 'react';
import * as THREE from 'three';

interface IsiticiMeshProps {
  wattage?: number;
  isSelected?: boolean;
}

/**
 * 50W, 100W, 150W, 200W, 300W Akvaryum Isıtıcı Modeli
 * Cam tüp, ısıtıcı rezistans sargısı, kauçuk koruyucu uç ve termostat ayar düğmesi içerir.
 */
export default function IsiticiMesh({
  wattage = 100,
  isSelected = false,
}: IsiticiMeshProps) {
  // Wattaj değerine göre ısıtıcı boyutu ölçeklenir
  const { tubeHeight, tubeRadius } = useMemo(() => {
    switch (wattage) {
      case 50:
        return { tubeHeight: 0.65, tubeRadius: 0.045 };
      case 150:
        return { tubeHeight: 0.95, tubeRadius: 0.05 };
      case 200:
        return { tubeHeight: 1.15, tubeRadius: 0.055 };
      case 300:
        return { tubeHeight: 1.35, tubeRadius: 0.06 };
      case 100:
      default:
        return { tubeHeight: 0.8, tubeRadius: 0.048 };
    }
  }, [wattage]);

  return (
    <group>
      {/* Üst Ayar Başlığı ve Vantuz Tutucu (Siyah Plastik/Kauçuk) */}
      <mesh position={[0, tubeHeight / 2 + 0.07, 0]}>
        <cylinderGeometry args={[tubeRadius * 1.15, tubeRadius * 1.05, 0.14, 16]} />
        <meshStandardMaterial
          color={isSelected ? '#38bdf8' : '#1e293b'}
          roughness={0.4}
          metalness={0.2}
        />
      </mesh>

      {/* Üst Termostat Sıcaklık Ayar Kadranı (Kırmızı Detay) */}
      <mesh position={[0, tubeHeight / 2 + 0.14, 0]}>
        <cylinderGeometry args={[tubeRadius * 0.95, tubeRadius * 0.95, 0.04, 16]} />
        <meshStandardMaterial color="#ef4444" roughness={0.3} metalness={0.1} />
      </mesh>

      {/* Şeffaf Kuvars Cam Muhafaza Tüpü */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[tubeRadius, tubeRadius, tubeHeight, 18]} />
        <meshPhysicalMaterial
          color="#f8fafc"
          transparent
          opacity={0.35}
          roughness={0.05}
          metalness={0.05}
          transmission={0.9}
          ior={1.46}
        />
      </mesh>

      {/* İç Seramik Çekirdek ve Isıtıcı Rezistans Teli */}
      <mesh position={[0, -tubeHeight * 0.1, 0]}>
        <cylinderGeometry args={[tubeRadius * 0.65, tubeRadius * 0.65, tubeHeight * 0.72, 14]} />
        <meshStandardMaterial
          color="#d97706"
          emissive="#b45309"
          emissiveIntensity={0.65}
          roughness={0.6}
        />
      </mesh>

      {/* Alt Koruyucu Kauçuk Uç Kapak */}
      <mesh position={[0, -tubeHeight / 2 - 0.025, 0]}>
        <cylinderGeometry args={[tubeRadius * 1.05, tubeRadius * 0.8, 0.05, 16]} />
        <meshStandardMaterial color="#0f172a" roughness={0.8} />
      </mesh>
    </group>
  );
}
