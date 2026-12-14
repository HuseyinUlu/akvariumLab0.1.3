'use client';

import React, { useMemo } from 'react';
import { YemKutusuConfig, YemKutusuProps, YemKutusuTabani } from './yemKutuBase';

export const LEPISTES_PUL_YEM_CONFIG: YemKutusuConfig = {
  kod: 'yem-lepistes-pul',
  baslik: 'Tropikal Renk & Canlılık Pul Yemi',
  altBaslik: 'Yavaş Batan İnce Pul • Yetişkin Lepistes',
  proteinEtiketi: '%42 PROTEIN',
  ozetIcerik:
    'Vit A, D3, E, C • Fosfor, Magnezyum • Spirulina (%8), Karotenoid & Sarımsak Özütü',
  formTipi: 'pul',
  govdeRengi: '#eab308',
  kapakRengi: '#f97316',
  etiketAnaRengi: '#ca8a04',
  etiketVurguRengi: '#fef9c3',
  yemRengi: '#ca8a04',
  yaricap: 0.047,
  yukseklik: 0.105,
  saydamGovde: true,
};

export default function LepistesPulYemMesh(props: YemKutusuProps) {
  const pullar = useMemo(() => {
    const items: Array<{
      pos: [number, number, number];
      rot: [number, number, number];
      color: string;
    }> = [];
    const renkler = ['#facc15', '#fb923c', '#4ade80', '#ef4444'];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const rad = 0.007 + (i % 3) * 0.009;
      items.push({
        pos: [Math.cos(a) * rad, 0.086 + (i % 2) * 0.002, Math.sin(a) * rad],
        rot: [0.2 * (i % 3), a, 0.15 * (i % 2)],
        color: renkler[i % renkler.length],
      });
    }
    return items;
  }, []);

  return (
    <YemKutusuTabani config={LEPISTES_PUL_YEM_CONFIG} {...props}>
      {pullar.map((fl, idx) => (
        <mesh key={idx} position={fl.pos} rotation={fl.rot}>
          <boxGeometry args={[0.011, 0.0015, 0.0085]} />
          <meshStandardMaterial color={fl.color} roughness={0.75} />
        </mesh>
      ))}
    </YemKutusuTabani>
  );
}