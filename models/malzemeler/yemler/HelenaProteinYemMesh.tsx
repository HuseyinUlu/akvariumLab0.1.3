'use client';

import React from 'react';
import { YemKutusuConfig, YemKutusuProps, YemKutusuTabani } from './yemKutuBase';

export const HELENA_PROTEIN_YEM_CONFIG: YemKutusuConfig = {
  kod: 'yem-helena-protein',
  baslik: 'Etçil Dip Canlısı Protein Granülü',
  altBaslik: 'Yüksek Proteinli Batan Granül • Helena',
  proteinEtiketi: '%50 PROTEIN',
  ozetIcerik:
    'Vit A, B12, E • Demir, Çinko • Balık & Kabuklu Unu, Taurin & Hayvansal Protein',
  formTipi: 'granul',
  govdeRengi: '#881337',
  kapakRengi: '#0f172a',
  etiketAnaRengi: '#9f1239',
  etiketVurguRengi: '#ffe4e6',
  yemRengi: '#7f1d1d',
  yaricap: 0.043,
  yukseklik: 0.1,
  saydamGovde: true,
};

export default function HelenaProteinYemMesh(props: YemKutusuProps) {
  return (
    <YemKutusuTabani config={HELENA_PROTEIN_YEM_CONFIG} {...props}>
      <mesh position={[-0.01, 0.082, 0.005]}>
        <sphereGeometry args={[0.006, 12, 12]} />
        <meshStandardMaterial color="#7f1d1d" roughness={0.72} />
      </mesh>
      <mesh position={[0.011, 0.083, -0.006]}>
        <sphereGeometry args={[0.0055, 12, 12]} />
        <meshStandardMaterial color="#450a0a" roughness={0.75} />
      </mesh>
    </YemKutusuTabani>
  );
}