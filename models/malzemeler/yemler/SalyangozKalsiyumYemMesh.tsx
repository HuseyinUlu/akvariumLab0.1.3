'use client';

import React from 'react';
import { YemKutusuConfig, YemKutusuProps, YemKutusuTabani } from './yemKutuBase';

export const SALYANGOZ_KALSIYUM_YEM_CONFIG: YemKutusuConfig = {
  kod: 'yem-salyangoz-kalsiyum',
  baslik: 'Kalsiyum & Yosun Salyangoz Tableti',
  altBaslik: 'Yüksek Kalsiyumlu Disk • Elma & Nerite',
  proteinEtiketi: '%30 PROTEIN',
  ozetIcerik:
    'Vit D3, E • Kalsiyum Karbonat, Manganez, Kalsiyum • Spirulina & Kabuk Koruyucu Kompleks',
  formTipi: 'tablet',
  govdeRengi: '#4d7c0f',
  kapakRengi: '#fef3c7',
  etiketAnaRengi: '#65a30d',
  etiketVurguRengi: '#f7fee7',
  yemRengi: '#d9f99d',
  yaricap: 0.044,
  yukseklik: 0.098,
  saydamGovde: true,
};

export default function SalyangozKalsiyumYemMesh(props: YemKutusuProps) {
  return (
    <YemKutusuTabani config={SALYANGOZ_KALSIYUM_YEM_CONFIG} {...props}>
      <mesh position={[0, 0.081, 0]} rotation={[0.08, 0.2, -0.05]}>
        <cylinderGeometry args={[0.016, 0.016, 0.006, 24]} />
        <meshStandardMaterial color="#bef264" roughness={0.85} />
      </mesh>
    </YemKutusuTabani>
  );
}