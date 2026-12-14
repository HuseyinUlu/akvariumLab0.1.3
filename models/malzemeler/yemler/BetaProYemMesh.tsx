'use client';

import React, { useMemo } from 'react';
import { YemKutusuConfig, YemKutusuProps, YemKutusuTabani } from './yemKutuBase';

export const BETA_PRO_YEM_CONFIG: YemKutusuConfig = {
  kod: 'yem-beta-pro',
  baslik: 'Beta Renk & Kondisyon Peleti',
  altBaslik: 'Yüzen Mikro Pelet • Beta Türleri',
  proteinEtiketi: '%48 PROTEIN',
  ozetIcerik:
    'Vit A, C, E, B12 • Selenyum, Fosfor • Astaksantin, Omega-3 Yağ Asitleri & Krill Unu',
  formTipi: 'pellet',
  govdeRengi: '#991b1b',
  kapakRengi: '#eab308',
  etiketAnaRengi: '#dc2626',
  etiketVurguRengi: '#fef08a',
  yemRengi: '#ef4444',
  yaricap: 0.044,
  yukseklik: 0.1,
  saydamGovde: true,
};

export default function BetaProYemMesh(props: YemKutusuProps) {
  const peletler = useMemo(() => {
    const items: Array<{ pos: [number, number, number]; scale: number }> = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const rad = 0.009 + (i % 3) * 0.008;
      items.push({
        pos: [Math.cos(a) * rad, 0.082 + (i % 2) * 0.0025, Math.sin(a) * rad],
        scale: 0.9 + (i % 4) * 0.1,
      });
    }
    return items;
  }, []);

  return (
    <YemKutusuTabani config={BETA_PRO_YEM_CONFIG} {...props}>
      {peletler.map((p, idx) => (
        <mesh key={idx} position={p.pos} scale={p.scale}>
          <sphereGeometry args={[0.0055, 12, 12]} />
          <meshStandardMaterial color="#f97316" roughness={0.65} />
        </mesh>
      ))}
    </YemKutusuTabani>
  );
}