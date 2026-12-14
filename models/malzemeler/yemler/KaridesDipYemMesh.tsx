'use client';

import React from 'react';
import { YemKutusuConfig, YemKutusuProps, YemKutusuTabani } from './yemKutuBase';

export const KARIDES_DIP_YEM_CONFIG: YemKutusuConfig = {
  kod: 'yem-karides-dip',
  baslik: 'Karides Mineral & Kabuk Dip Yemi',
  altBaslik: 'Batan Mini Stick • Karides Türleri',
  proteinEtiketi: '%38 PROTEIN',
  ozetIcerik:
    'Vit C, D3, B1, B6 • Kalsiyum, Magnezyum, Bakır • Isırgan Otu, Astaksantin & Dut Yaprağı',
  formTipi: 'dip_stick',
  govdeRengi: '#14532d',
  kapakRengi: '#1e293b',
  etiketAnaRengi: '#15803d',
  etiketVurguRengi: '#dcfce7',
  yemRengi: '#166534',
  yaricap: 0.045,
  yukseklik: 0.1,
  saydamGovde: true,
};

export default function KaridesDipYemMesh(props: YemKutusuProps) {
  return (
    <YemKutusuTabani config={KARIDES_DIP_YEM_CONFIG} {...props}>
      <mesh position={[-0.011, 0.085, 0.006]} rotation={[0.1, 0.5, 1.35]}>
        <cylinderGeometry args={[0.0034, 0.0034, 0.028, 12]} />
        <meshStandardMaterial color="#22c55e" roughness={0.8} />
      </mesh>
      <mesh position={[0.012, 0.086, -0.007]} rotation={[-0.1, -0.3, 1.48]}>
        <cylinderGeometry args={[0.0034, 0.0034, 0.028, 12]} />
        <meshStandardMaterial color="#15803d" roughness={0.8} />
      </mesh>
    </YemKutusuTabani>
  );
}