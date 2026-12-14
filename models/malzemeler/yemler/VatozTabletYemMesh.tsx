'use client';

import React from 'react';
import { YemKutusuConfig, YemKutusuProps, YemKutusuTabani } from './yemKutuBase';

export const VATOZ_TABLET_YEM_CONFIG: YemKutusuConfig = {
  kod: 'yem-vatoz-tablet',
  baslik: 'Bitkisel & Selülozlu Vatoz Tableti',
  altBaslik: 'Batan Wafer Tablet • Vatoz Türleri',
  proteinEtiketi: '%34 PROTEIN',
  ozetIcerik:
    'Vit A, D3, E • Demir, Çinko, Kalsiyum • Doğal Ahşap Selülozu, Spirulina (%15) & Kabak Lifi',
  formTipi: 'tablet',
  govdeRengi: '#5c2d0c',
  kapakRengi: '#4d7c0f',
  etiketAnaRengi: '#3f6212',
  etiketVurguRengi: '#ecfccb',
  yemRengi: '#365314',
  yaricap: 0.046,
  yukseklik: 0.102,
  saydamGovde: true,
};

export default function VatozTabletYemMesh(props: YemKutusuProps) {
  return (
    <YemKutusuTabani config={VATOZ_TABLET_YEM_CONFIG} {...props}>
      <mesh position={[-0.013, 0.084, 0.007]} rotation={[0.15, 0.3, 0.1]}>
        <cylinderGeometry args={[0.014, 0.014, 0.0055, 24]} />
        <meshStandardMaterial color="#274e13" roughness={0.85} />
      </mesh>
      <mesh position={[0.014, 0.086, -0.008]} rotation={[-0.12, -0.4, -0.08]}>
        <cylinderGeometry args={[0.014, 0.014, 0.0055, 24]} />
        <meshStandardMaterial color="#4d7c0f" roughness={0.82} />
      </mesh>
    </YemKutusuTabani>
  );
}