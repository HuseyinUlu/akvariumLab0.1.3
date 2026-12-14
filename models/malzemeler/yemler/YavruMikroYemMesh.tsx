'use client';

import React, { useMemo } from 'react';
import { YemKutusuConfig, YemKutusuProps, YemKutusuTabani } from './yemKutuBase';

export const YAVRU_MIKRO_YEM_CONFIG: YemKutusuConfig = {
  kod: 'yem-yavru-mikro',
  baslik: 'Mikro Yavru Gelişim Tozu',
  altBaslik: 'Ekstra İnce Mikro Toz • Yavru Balıklar',
  proteinEtiketi: '%52 PROTEIN',
  ozetIcerik:
    'Yüksek Vit C, E, B-Kompleks • Kalsiyum, Fosfor • Artemia Özütü, Beta-Glukan & Omega-3',
  formTipi: 'mikro_toz',
  govdeRengi: '#ec4899',
  kapakRengi: '#f8fafc',
  etiketAnaRengi: '#db2777',
  etiketVurguRengi: '#fbcfe8',
  yemRengi: '#f59e0b',
  yaricap: 0.041,
  yukseklik: 0.098,
  saydamGovde: true,
};

export default function YavruMikroYemMesh(props: YemKutusuProps) {
  const tozTaneleri = useMemo(() => {
    const items: Array<[number, number, number]> = [];
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const rad = 0.005 + (i % 4) * 0.0075;
      items.push([Math.cos(a) * rad, 0.079, Math.sin(a) * rad]);
    }
    return items;
  }, []);

  return (
    <YemKutusuTabani config={YAVRU_MIKRO_YEM_CONFIG} {...props}>
      {tozTaneleri.map((pos, idx) => (
        <mesh key={idx} position={pos}>
          <sphereGeometry args={[0.0028, 8, 8]} />
          <meshStandardMaterial color="#fbbf24" roughness={0.9} />
        </mesh>
      ))}
    </YemKutusuTabani>
  );
}