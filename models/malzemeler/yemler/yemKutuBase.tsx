'use client';

import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { ThreeEvent, useFrame } from '@react-three/fiber';

export type YemFormTipi =
  | 'pellet'
  | 'granul'
  | 'dip_stick'
  | 'pul'
  | 'tablet'
  | 'mikro_toz';

export type CanliIkonTipi =
  | 'beta'
  | 'lepistes'
  | 'yavru'
  | 'vatoz'
  | 'karides'
  | 'salyangoz'
  | 'helena';

export interface YemKutusuConfig {
  kod: string;
  baslik: string;
  altBaslik: string;
  proteinEtiketi: string;
  ozetIcerik: string;
  gramaj?: string;
  icindekiler?: string;
  canliIkon?: CanliIkonTipi;
  formTipi: YemFormTipi;
  govdeRengi: string;
  kapakRengi: string;
  etiketAnaRengi: string;
  etiketVurguRengi: string;
  yemRengi: string;
  yaricap?: number;
  yukseklik?: number;
  saydamGovde?: boolean;
}

export interface YemKutusuProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  selected?: boolean;
  hovered?: boolean;
  onSelect?: () => void;
  onHoverChange?: (hovered: boolean) => void;
  children?: React.ReactNode;
}

const YEM_KUTU_TEMEL_OLCEK = 3.0;

function drawCanliSiluet(
  ctx: CanvasRenderingContext2D,
  ikon: CanliIkonTipi,
  cx: number,
  cy: number,
  renk: string
) {
  ctx.save();
  ctx.translate(cx, cy);

  // Arkada rozet dairesi
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(0, 0, 86, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = renk;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = renk;
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.5;

  if (ikon === 'beta') {
    // Geniş yelpaze kuyruklu ve yüzgeçli Beta balığı
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.bezierCurveTo(-55, -52, -78, -28, -58, 0);
    ctx.bezierCurveTo(-80, 28, -55, 55, -18, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Gövde
    ctx.beginPath();
    ctx.ellipse(12, 0, 34, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Alt yüzgeç
    ctx.beginPath();
    ctx.moveTo(-5, 13);
    ctx.quadraticCurveTo(10, 46, 26, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (ikon === 'lepistes') {
    // Zarif gövde ve geniş renkli kuyruk
    ctx.beginPath();
    ctx.ellipse(12, 0, 30, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-16, 0);
    ctx.lineTo(-64, -30);
    ctx.quadraticCurveTo(-54, 0, -64, 30);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (ikon === 'yavru') {
    // Minik, sevimli yavru balık
    ctx.beginPath();
    ctx.ellipse(6, 0, 20, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(-13, 0);
    ctx.lineTo(-34, -14);
    ctx.lineTo(-34, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (ikon === 'vatoz') {
    // Yassı karınlı, sırt yüzgeçli vatoz
    ctx.beginPath();
    ctx.moveTo(-54, 14);
    ctx.quadraticCurveTo(-15, -24, 38, -8);
    ctx.lineTo(48, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sırt yelken yüzgeci
    ctx.beginPath();
    ctx.moveTo(-24, -12);
    ctx.lineTo(-10, -42);
    ctx.lineTo(8, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (ikon === 'karides') {
    // Kambur gövde, kuyruk yelpazesi ve antenler
    ctx.beginPath();
    ctx.moveTo(-42, 16);
    ctx.quadraticCurveTo(-8, -32, 34, -6);
    ctx.lineTo(24, 10);
    ctx.quadraticCurveTo(-6, -12, -32, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Antenler
    ctx.beginPath();
    ctx.moveTo(34, -6);
    ctx.quadraticCurveTo(56, -24, 68, -18);
    ctx.moveTo(34, -4);
    ctx.quadraticCurveTo(58, -6, 68, 4);
    ctx.stroke();
  } else {
    // Salyangoz & Helena: spiral kabuk ve gövde
    ctx.beginPath();
    ctx.ellipse(6, 16, 46, 12, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-4, -4, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#fffdf5';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-4, -4, 15, 0, Math.PI * 1.5);
    ctx.stroke();
  }

  // Göz
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(28, -3, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(29.5, -3, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width > maxWidth) {
      if (current) lines.push(current);
      current = word;
      if (lines.length >= maxLines) break;
    } else {
      current = candidate;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function createEtiketTexture(cfg: YemKutusuConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 1024, 512);
  grad.addColorStop(0, '#fffdf5');
  grad.addColorStop(0.55, cfg.etiketVurguRengi);
  grad.addColorStop(1, '#fef3c7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  // Üst ve alt renkli şeritler
  ctx.fillStyle = cfg.etiketAnaRengi;
  ctx.fillRect(0, 0, 1024, 76);
  ctx.fillRect(0, 444, 1024, 68);

  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 76, 1024, 8);

  // Üst bar: marka + gramaj + protein
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(`FISHLAB • ${cfg.kod.toUpperCase()}`, 40, 39);

  const gramajText = cfg.gramaj ?? '100 g';
  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`${gramajText}  |  ${cfg.proteinEtiketi}`, 984, 39);
  ctx.textAlign = 'left';

  // Sol alanda başlık, alt başlık, vitamin/mineral ve içindekiler
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 42px sans-serif';
  const titleLines = wrapTextLines(ctx, cfg.baslik, 720, 1);
  ctx.fillText(titleLines[0] ?? cfg.baslik, 40, 126);

  ctx.fillStyle = cfg.etiketAnaRengi;
  ctx.font = 'bold 25px sans-serif';
  ctx.fillText(cfg.altBaslik, 40, 170);

  // Sağ alanda hedef canlı silüeti
  drawCanliSiluet(ctx, cfg.canliIkon ?? 'beta', 875, 168, cfg.etiketAnaRengi);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(40, 200);
  ctx.lineTo(760, 200);
  ctx.stroke();

  // Vitamin / mineral özeti
  ctx.fillStyle = '#1e293b';
  ctx.font = '600 22px sans-serif';
  const ozetLines = wrapTextLines(ctx, cfg.ozetIcerik, 720, 2);
  ozetLines.forEach((line, idx) => {
    ctx.fillText(line, 40, 232 + idx * 28);
  });

  // İçindekiler bloğu
  const icindekilerText =
    cfg.icindekiler ??
    'Balık unu, karides unu, spirulina, mısır gluteni, buğday unu, balık yağı, maya özütü.';
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('İÇİNDEKİLER:', 40, 304);

  ctx.fillStyle = '#334155';
  ctx.font = '500 21px sans-serif';
  const ingLines = wrapTextLines(ctx, icindekilerText, 944, 3);
  ingLines.forEach((line, idx) => {
    ctx.fillText(line, 40, 332 + idx * 26);
  });

  // Alt bar
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(
    `NET: ${gramajText} • SERİN & KURU YERDE SAKLAYIN`,
    40,
    478
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function createKapakUstuTexture(cfg: YemKutusuConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = cfg.kapakRengi;
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 212, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FISHLAB', 256, 224);

  ctx.font = 'bold 23px sans-serif';
  ctx.fillStyle = '#fef9c3';
  ctx.fillText(`${cfg.gramaj ?? '100 g'} • ${cfg.proteinEtiketi}`, 256, 276);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export function YemKutusuTabani({
  config,
  position = [0, 0, 0],
  rotation = [0, 0, 0],
  scale = 1,
  selected = false,
  hovered = false,
  onSelect,
  onHoverChange,
  children,
}: YemKutusuProps & { config: YemKutusuConfig }) {
  const groupRef = useRef<THREE.Group>(null);
  const r = config.yaricap ?? 0.042;
  const h = config.yukseklik ?? 0.1;

  const baseScaleVec = useMemo<[number, number, number]>(() => {
    if (Array.isArray(scale)) {
      return [
        scale[0] * YEM_KUTU_TEMEL_OLCEK,
        scale[1] * YEM_KUTU_TEMEL_OLCEK,
        scale[2] * YEM_KUTU_TEMEL_OLCEK,
      ];
    }
    const s = scale * YEM_KUTU_TEMEL_OLCEK;
    return [s, s, s];
  }, [scale]);

  const { etiketTex, kapakTex, yivGeometries } = useMemo(() => {
    const eTex = createEtiketTexture(config);
    const kTex = createKapakUstuTexture(config);
    const yivler: THREE.BoxGeometry[] = [];
    const yivAdedi = 32;
    for (let i = 0; i < yivAdedi; i++) {
      yivler.push(new THREE.BoxGeometry(0.004, h * 0.2, 0.006));
    }
    return { etiketTex: eTex, kapakTex: kTex, yivGeometries: yivler };
  }, [config, h]);

  useEffect(() => {
    return () => {
      etiketTex.dispose();
      kapakTex.dispose();
      yivGeometries.forEach((g) => g.dispose());
    };
  }, [etiketTex, kapakTex, yivGeometries]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const carpan = hovered ? 1.06 : selected ? 1.03 : 1.0;
    const t = Math.min(1, delta * 12);
    groupRef.current.scale.set(
      THREE.MathUtils.lerp(groupRef.current.scale.x, baseScaleVec[0] * carpan, t),
      THREE.MathUtils.lerp(groupRef.current.scale.y, baseScaleVec[1] * carpan, t),
      THREE.MathUtils.lerp(groupRef.current.scale.z, baseScaleVec[2] * carpan, t)
    );
  });

  const handlePointerOver = (_e: ThreeEvent<PointerEvent>) => {
    document.body.style.cursor = 'pointer';
    onHoverChange?.(true);
  };

  const handlePointerOut = (_e: ThreeEvent<PointerEvent>) => {
    document.body.style.cursor = 'auto';
    onHoverChange?.(false);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect?.();
  };

  const yivAdedi = yivGeometries.length;
  const kapakY = h * 0.5 + h * 0.09;
  const kapakR = r * 1.055;
  const kapakH = h * 0.2;

  return (
    <group
      ref={groupRef}
      name={`yem-kutusu-${config.kod}`}
      position={position}
      rotation={rotation}
      scale={baseScaleVec}
      onPointerOver={handlePointerOver}
      onPointerOut={handlePointerOut}
      onClick={handleClick}
    >
      <mesh position={[0, 0.005, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.99, r * 1.02, 0.01, 40]} />
        <meshStandardMaterial
          color={config.govdeRengi}
          roughness={0.34}
          metalness={0.08}
        />
      </mesh>

      <mesh position={[0, h * 0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[r * 0.98, r, h, 40]} />
        <meshPhysicalMaterial
          color={config.govdeRengi}
          roughness={config.saydamGovde ? 0.16 : 0.3}
          metalness={0.05}
          transmission={config.saydamGovde ? 0.52 : 0}
          transparent={Boolean(config.saydamGovde)}
          opacity={config.saydamGovde ? 0.9 : 1}
          ior={1.48}
          thickness={0.025}
        />
      </mesh>

      <mesh position={[0, h * 0.44, 0]}>
        <cylinderGeometry args={[r * 0.91, r * 0.92, h * 0.78, 32]} />
        <meshStandardMaterial
          color={config.yemRengi}
          roughness={0.85}
          metalness={0.0}
        />
      </mesh>

      <mesh position={[0, h * 0.5, 0]} rotation={[0, -Math.PI * 0.5, 0]}>
        <cylinderGeometry
          args={[
            r * 1.004,
            r * 1.004,
            h * 0.72,
            40,
            1,
            true,
            -Math.PI * 0.65,
            Math.PI * 1.3,
          ]}
        />
        <meshStandardMaterial
          map={etiketTex}
          roughness={0.4}
          metalness={0.06}
          side={THREE.DoubleSide}
        />
      </mesh>

      <mesh position={[0, h + 0.003, 0]} castShadow>
        <cylinderGeometry args={[r * 0.96, r * 0.99, 0.012, 36]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.5} metalness={0.1} />
      </mesh>

      <mesh position={[0, kapakY + kapakH * 0.5, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[kapakR, kapakR * 1.015, kapakH, 40]} />
        <meshStandardMaterial
          color={config.kapakRengi}
          roughness={0.28}
          metalness={0.12}
        />
      </mesh>

      <mesh
        position={[0, kapakY + kapakH + 0.001, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <circleGeometry args={[kapakR * 0.92, 40]} />
        <meshStandardMaterial map={kapakTex} roughness={0.35} metalness={0.08} />
      </mesh>

      {yivGeometries.map((geo, idx) => {
        const angle = (idx / yivAdedi) * Math.PI * 2;
        const radius = kapakR * 1.01;
        return (
          <mesh
            key={idx}
            geometry={geo}
            position={[
              Math.cos(angle) * radius,
              kapakY + kapakH * 0.5,
              Math.sin(angle) * radius,
            ]}
            rotation={[0, -angle, 0]}
          >
            <meshStandardMaterial
              color={config.etiketAnaRengi}
              roughness={0.4}
              metalness={0.15}
            />
          </mesh>
        );
      })}

      {(selected || hovered) && (
        <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[kapakR * 1.12, kapakR * 1.28, 40]} />
          <meshBasicMaterial
            color={selected ? '#38bdf8' : '#facc15'}
            transparent
            opacity={0.85}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}

      {children}
    </group>
  );
}