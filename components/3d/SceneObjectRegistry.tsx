'use client';
import React, { useMemo, useRef, useLayoutEffect, useState, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame, useThree, ThreeEvent } from '@react-three/fiber';
import { PlacedSceneItem, TankBounds } from '../../types/aquarium';
import {
  buildAnatomicalBettaAssets,
  BettaSex,
} from '../../models/baliklar/beta/betaAnatomyBuilder';
import {
  buildAnatomicalGuppyAssets,
  GuppySex,
} from '../../models/baliklar/lepistes/lepistesAnatomyBuilder';
import {
  buildAnatomicalPlecoAssets,
  PlecoVariant,
} from '../../models/baliklar/vatoz/vatozAnatomyBuilder';
import {
  buildAnatomicalShrimpAssets,
  ShrimpVariant,
} from '../../models/canlilar/karides/karidesAnatomyBuilder';
import {
  buildSnailGeometries,
  SnailSpeciesType,
} from '../../models/canlilar/salyangoz/salyangozAnatomyBuilder';
import { createAmazonHanceriGeometry } from '../../models/bitkiler/amazon-hanceri/AmazonHanceriGeometry';
import { createAnubiasBarteriGeometry } from '../../models/bitkiler/anubias/AnubiasBarteriGeometry';
import { createAnubiasGeometry } from '../../models/bitkiler/anubias/AnubiasGeometry';
import { createCryptocoryneGeometry } from '../../models/bitkiler/cryptocoryne/CryptocoryneGeometry';
import { createJavaFernGeometry } from '../../models/bitkiler/java-fern/JavaFernGeometry';
import { createJavaMossGeometry } from '../../models/bitkiler/java-moss/JavaMossGeometry';
import { createLudwigiaGeometry } from '../../models/bitkiler/ludwigia/LudwigiaGeometry';
import { createTilkiKuyruguGeometry } from '../../models/bitkiler/tilki-kuyrugu/TilkiKuyruguGeometry';
import { createVallisneriaGeometry } from '../../models/bitkiler/vallisneria/VallisneriaGeometry';
import { useAquariumStore } from '../../store/useAquariumStore';
import {
  getPlantFootprintRadius,
  getPlantSpacingRadius,
  resolvePlantOverlap,
  PlantObstacle,
} from '../../lib/simulation/plantLayout';
import { HoveredObjectInfo } from './SceneHoverTooltip';

interface SceneObjectRegistryProps {
  items: PlacedSceneItem[];
  plants: PlacedSceneItem[];
  tankBounds: TankBounds;
  onHoverObject?: (info: HoveredObjectInfo | null) => void;
  onDragStateChange?: (isDragging: boolean) => void;
}

type FishAssets =
  | ReturnType<typeof buildAnatomicalBettaAssets>
  | ReturnType<typeof buildAnatomicalGuppyAssets>
  | ReturnType<typeof buildAnatomicalPlecoAssets>;

type BuiltBundle =
  | {
      kind: 'fish';
      assets: FishAssets;
      baseScale: number;
      swimMode: 'mid' | 'bottom';
    }
  | {
      kind: 'shrimp';
      assets: ReturnType<typeof buildAnatomicalShrimpAssets>;
      baseScale: number;
    }
  | {
      kind: 'snail';
      geo: ReturnType<typeof buildSnailGeometries>;
      baseScale: number;
    }
  | {
      kind: 'plant';
      geo: THREE.BufferGeometry;
      material: THREE.Material;
      baseScale: number;
      boundingRadius: number;
    };

type RawPlantResult =
  | THREE.BufferGeometry
  | {
      geometry?: THREE.BufferGeometry;
      geo?: THREE.BufferGeometry;
      material?: THREE.Material;
      color?: string;
    };

const assetCache = new Map<string, BuiltBundle>();

function normalizePlantAsset(
  raw: RawPlantResult,
  fallbackColor: string
): { geometry: THREE.BufferGeometry; material: THREE.Material } {
  if (raw instanceof THREE.BufferGeometry) {
    return {
      geometry: raw,
      material: new THREE.MeshStandardMaterial({
        color: fallbackColor,
        roughness: 0.55,
        metalness: 0.05,
        side: THREE.DoubleSide,
      }),
    };
  }

  const candidateGeo = raw?.geometry || raw?.geo;
  const geometry =
    candidateGeo instanceof THREE.BufferGeometry
      ? candidateGeo
      : new THREE.BufferGeometry();

  const material =
    raw?.material instanceof THREE.Material
      ? raw.material
      : new THREE.MeshStandardMaterial({
          color: raw?.color || fallbackColor,
          roughness: 0.55,
          metalness: 0.05,
          side: THREE.DoubleSide,
        });

  return { geometry, material };
}

function attachGentleSwayShader(
  material: THREE.Material,
  timeUniform: { value: number },
  baseYUniform: { value: number },
  phaseSeed: number
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = timeUniform;
    shader.uniforms.uBaseY = baseYUniform;
    shader.uniforms.uPhase = { value: phaseSeed };

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uBaseY;
      uniform float uPhase;
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec4 swayWorldCheck = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        swayWorldCheck = instanceMatrix * swayWorldCheck;
      #endif
      swayWorldCheck = modelMatrix * swayWorldCheck;
      float heightFactor = clamp((swayWorldCheck.y - uBaseY) / 0.35, 0.0, 1.0);
      float swayWave = sin(uTime * 1.45 + uPhase + swayWorldCheck.y * 9.0 + swayWorldCheck.x * 4.0);
      float swayCross = cos(uTime * 1.1 + uPhase * 1.3 + swayWorldCheck.z * 5.0);
      transformed.x += swayWave * 0.011 * heightFactor;
      transformed.z += swayCross * 0.007 * heightFactor;
      `
    );
  };
  material.customProgramCacheKey = () => `gentle-plant-sway-${phaseSeed.toFixed(2)}`;
  material.needsUpdate = true;
}

function resolvePlantGeometryAndStyle(
  slug: string,
  name: string,
  species: string,
  overrideColor?: string
): {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  baseScale: number;
  boundingRadius: number;
} {
  const text = `${slug} ${name} ${species}`.toLowerCase();

  let raw: RawPlantResult;
  let defaultColor: string;
  const baseScale = 1.0;

  if (text.includes('amazon') || text.includes('hancer') || text.includes('hançer')) {
    raw = createAmazonHanceriGeometry() as unknown as RawPlantResult;
    defaultColor = '#16a34a';
  } else if (text.includes('barteri')) {
    raw = createAnubiasBarteriGeometry() as unknown as RawPlantResult;
    defaultColor = '#15803d';
  } else if (text.includes('crypto')) {
    raw = createCryptocoryneGeometry() as unknown as RawPlantResult;
    defaultColor = '#4d7c0f';
  } else if (text.includes('fern') || text.includes('egrelti') || text.includes('eğrelti')) {
    raw = createJavaFernGeometry() as unknown as RawPlantResult;
    defaultColor = '#22c55e';
  } else if (text.includes('moss') || text.includes('yosun')) {
    raw = createJavaMossGeometry() as unknown as RawPlantResult;
    defaultColor = '#15803d';
  } else if (text.includes('ludwigia') || text.includes('kirmizi') || text.includes('kırmızı')) {
    raw = createLudwigiaGeometry() as unknown as RawPlantResult;
    defaultColor = '#dc2626';
  } else if (
    text.includes('tilki') ||
    text.includes('kuyrugu') ||
    text.includes('kuyruğu') ||
    text.includes('lepistes')
  ) {
    raw = createTilkiKuyruguGeometry() as unknown as RawPlantResult;
    defaultColor = '#16a34a';
  } else if (text.includes('vallisneria') || text.includes('saz')) {
    raw = createVallisneriaGeometry() as unknown as RawPlantResult;
    defaultColor = '#22c55e';
  } else {
    raw = createAnubiasGeometry() as unknown as RawPlantResult;
    defaultColor = '#22c55e';
  }

  // Sürükleme sınırı ve bitki yerleşimi modelin gerçek yatay erişimini
  // kullanmalı; sabit küçük değerler büyük bitkilerin camdan taşmasına
  // neden oluyordu.
  const boundingRadius = getPlantFootprintRadius({ slug, name, species });

  const { geometry, material } = normalizePlantAsset(
    raw,
    overrideColor ?? defaultColor
  );

  return {
    geometry,
    material,
    baseScale,
    boundingRadius,
  };
}

function getOrBuildBundle(item: PlacedSceneItem): BuiltBundle {
  const p = item.product;
  const slug = (p.slug || '').toLowerCase();
  const species = (p.species || '').toLowerCase();
  const variant = (p.variant || '').toLowerCase();
  const safeColor = p.color ?? undefined;

  if (p.category === 'bitkiler') {
    const key = `plant-model:${slug || p.name || species || 'anubias'}:${safeColor ?? 'default'}`;
    if (!assetCache.has(key)) {
      const resolved = resolvePlantGeometryAndStyle(
        p.slug || '',
        p.name || '',
        p.species || '',
        safeColor
      );
      assetCache.set(key, {
        kind: 'plant',
        geo: resolved.geometry,
        material: resolved.material,
        baseScale: resolved.baseScale,
        boundingRadius: resolved.boundingRadius,
      });
    }
    return assetCache.get(key)!;
  }

  if (species === 'beta' || slug.includes('beta')) {
    const sex: BettaSex =
      variant === 'disi' || slug.includes('disi') ? 'disi' : 'erkek';
    const key = `betta:${sex}`;
    if (!assetCache.has(key)) {
      assetCache.set(key, {
        kind: 'fish',
        assets: buildAnatomicalBettaAssets(sex),
        baseScale: sex === 'disi' ? 0.44 : 0.56,
        swimMode: 'mid',
      });
    }
    return assetCache.get(key)!;
  }

  if (species === 'lepistes' || slug.includes('lepistes')) {
    const sex: GuppySex =
      variant === 'disi' || slug.includes('disi') ? 'disi' : 'erkek';
    const key = `guppy:${sex}`;
    if (!assetCache.has(key)) {
      assetCache.set(key, {
        kind: 'fish',
        assets: buildAnatomicalGuppyAssets(sex),
        baseScale: 0.46,
        swimMode: 'mid',
      });
    }
    return assetCache.get(key)!;
  }

  if (species === 'vatoz' || slug.includes('vatoz')) {
    const plecoVariant: PlecoVariant =
      slug.includes('leopar') || variant === 'leopar' ? 'leopar' : 'cuce';
    const key = `pleco:${plecoVariant}`;
    if (!assetCache.has(key)) {
      assetCache.set(key, {
        kind: 'fish',
        assets: buildAnatomicalPlecoAssets(plecoVariant),
        baseScale: 0.68,
        swimMode: 'bottom',
      });
    }
    return assetCache.get(key)!;
  }

  if (species === 'karides' || slug.includes('karides')) {
    let shrimpVariant: ShrimpVariant = 'neocaridina';
    if (slug.includes('rilli') || variant === 'rilli') {
      shrimpVariant = 'rilli';
    } else if (slug.includes('amano') || variant === 'amano') {
      shrimpVariant = 'amano';
    }
    const key = `shrimp:${shrimpVariant}`;
    if (!assetCache.has(key)) {
      assetCache.set(key, {
        kind: 'shrimp',
        assets: buildAnatomicalShrimpAssets(shrimpVariant),
        baseScale: 0.36,
      });
    }
    return assetCache.get(key)!;
  }

  const snailSpecies: SnailSpeciesType =
    slug.includes('nerite') || variant === 'nerite' ? 'nerite' : 'elma';
  const key = `snail:${snailSpecies}`;
  if (!assetCache.has(key)) {
    assetCache.set(key, {
      kind: 'snail',
      geo: buildSnailGeometries(snailSpecies),
      baseScale: 4.0,
    });
  }
  return assetCache.get(key)!;
}

function FishGroupRenderer({
  groupKey,
  item,
  bundle,
  tankBounds,
  onHoverObject,
}: {
  groupKey: string;
  item: PlacedSceneItem;
  bundle: Extract<BuiltBundle, { kind: 'fish' }>;
  tankBounds: TankBounds;
  onHoverObject?: (info: HoveredObjectInfo | null) => void;
}) {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const finRef = useRef<THREE.InstancedMesh>(null);
  const eyeRef = useRef<THREE.InstancedMesh>(null);
  const count = Math.max(1, item.quantity);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(
    () => new THREE.Color(item.product.color ?? '#38bdf8'),
    [item.product.color]
  );
  const ecosystemStatus = useAquariumStore((state) => state.ecosystemStatus);

  const randomUnitsRef = useRef<
    Array<{ ux: number; uy: number; uz: number; phase: number; speed: number }>
  >([]);
  while (randomUnitsRef.current.length < count) {
    randomUnitsRef.current.push({
      ux: Math.random() * 2 - 1,
      uy: Math.random(),
      uz: Math.random() * 2 - 1,
      phase: Math.random() * Math.PI * 2,
      speed: 0.6 + Math.random() * 0.45,
    });
  }

  const seeds = useMemo(() => {
    const spanX = Math.max(0.3, (tankBounds.maxX - tankBounds.minX) * 0.4);
    const spanZ = Math.max(0.3, (tankBounds.maxZ - tankBounds.minZ) * 0.4);
    return Array.from({ length: count }, (_, idx) => {
      const u = randomUnitsRef.current[idx];
      const rx = u.ux * spanX;
      const rz = u.uz * spanZ;
      const baseY =
        bundle.swimMode === 'bottom'
          ? tankBounds.substrateTop + 0.04 + u.uy * 0.05
          : THREE.MathUtils.lerp(
              tankBounds.substrateTop + 0.25,
              tankBounds.waterTop - 0.25,
              u.uy
            );
      return {
        x: rx,
        y: baseY,
        z: rz,
        phase: u.phase,
        speed: u.speed,
      };
    });
  }, [count, bundle.swimMode, tankBounds]);

  useLayoutEffect(() => {
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      dummy.position.set(s.x, s.y, s.z);
      dummy.rotation.set(0, s.phase, 0);
      dummy.scale.setScalar(bundle.baseScale * (item.scale ?? 1));
      dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(i, dummy.matrix);
      bodyRef.current?.setColorAt(i, color);
      if ('finGeometry' in bundle.assets && finRef.current) {
        finRef.current.setMatrixAt(i, dummy.matrix);
        finRef.current.setColorAt(i, color);
      }
      if ('eyeGeometry' in bundle.assets && eyeRef.current) {
        eyeRef.current.setMatrixAt(i, dummy.matrix);
      }
    }
    if (bodyRef.current) {
      bodyRef.current.instanceMatrix.needsUpdate = true;
      if (bodyRef.current.instanceColor)
        bodyRef.current.instanceColor.needsUpdate = true;
    }
    if (finRef.current) {
      finRef.current.instanceMatrix.needsUpdate = true;
      if (finRef.current.instanceColor)
        finRef.current.instanceColor.needsUpdate = true;
    }
    if (eyeRef.current) {
      eyeRef.current.instanceMatrix.needsUpdate = true;
    }
  }, [count, seeds, dummy, color, bundle, item.scale]);

  const fishStates = useRef<
    Array<{
      state: 'alive' | 'flipping' | 'dead';
      flipProgress: number;
      currentRotZ: number;
      currentY: number;
      currentX: number;
    }>
  >([]);

  if (fishStates.current.length !== count) {
    fishStates.current = Array.from({ length: count }, (_, i) => ({
      state: 'alive',
      flipProgress: 0,
      currentRotZ: 0,
      currentY: seeds[i]?.y ?? 0,
      currentX: seeds[i]?.x ?? 0,
    }));
  }

  const temp = ecosystemStatus.temperature;
  const isTankTempLethal = temp < 20 || temp > 30;
  const isSpeciesTempOutOfRange =
    (item.product.min_temp != null && temp < item.product.min_temp) ||
    (item.product.max_temp != null && temp > item.product.max_temp);
  const isCriticalWater =
    ecosystemStatus.waterVisuals.isLethal ||
    ecosystemStatus.ammonia >= 1.0 ||
    ecosystemStatus.nitrite >= 2.0 ||
    ecosystemStatus.oxygen <= 3.2 ||
    isTankTempLethal ||
    isSpeciesTempOutOfRange;

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const allDead =
      isCriticalWater && fishStates.current.every((fs) => fs.state === 'dead');
    if (!allDead) {
      bundle.assets.updateShaderTime(t);
    }
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const fs = fishStates.current[i];
      let posX = s.x;
      let posY = s.y;
      let rotX = 0;
      let rotY = 0;
      let rotZ = 0;
      if (isCriticalWater) {
        if (fs.state === 'alive') {
          fs.state = 'flipping';
        }
        if (fs.state === 'flipping') {
          fs.flipProgress = Math.min(1, fs.flipProgress + delta * 0.85);
          fs.currentRotZ = THREE.MathUtils.lerp(0, Math.PI, fs.flipProgress);
          const targetSurfaceY = tankBounds.waterTop - 0.035;
          fs.currentY = THREE.MathUtils.lerp(s.y, targetSurfaceY, fs.flipProgress);
          fs.currentX = THREE.MathUtils.lerp(fs.currentX || s.x, s.x, delta * 0.5);
          if (fs.flipProgress >= 0.999) {
            fs.state = 'dead';
            fs.currentRotZ = Math.PI;
            fs.currentY = targetSurfaceY;
          }
          posX = fs.currentX;
          posY = fs.currentY;
          rotY = s.phase;
          rotZ = fs.currentRotZ;
        } else {
          posY = fs.currentY;
          posX = fs.currentX;
          rotZ = Math.PI;
          rotY = s.phase;
          rotX = 0;
        }
      } else {
        if (fs.state !== 'alive') {
          fs.flipProgress = Math.max(0, fs.flipProgress - delta * 0.8);
          if (fs.flipProgress <= 0.01) {
            fs.state = 'alive';
            fs.currentRotZ = 0;
          }
        }
        const bobY =
          bundle.swimMode === 'bottom'
            ? tankBounds.substrateTop + 0.03
            : s.y + Math.sin(t * s.speed * 1.8 + s.phase) * 0.08;
        const swayX =
          bundle.swimMode === 'bottom'
            ? s.x + Math.sin(t * 0.45 + s.phase) * 0.18
            : s.x + Math.cos(t * s.speed * 0.6 + s.phase) * 0.25;
        const yaw =
          bundle.swimMode === 'bottom'
            ? Math.sin(t * 0.45 + s.phase) * 0.5
            : Math.atan2(
                -Math.sin(t * s.speed * 0.6 + s.phase),
                Math.cos(t * s.speed * 0.6 + s.phase)
              );
        posX = THREE.MathUtils.clamp(
          swayX,
          tankBounds.minX + 0.25,
          tankBounds.maxX - 0.25
        );
        posY = THREE.MathUtils.clamp(
          bobY,
          tankBounds.substrateTop + 0.02,
          tankBounds.waterTop - 0.15
        );
        fs.currentX = posX;
        fs.currentY = posY;
        rotY = yaw;
        rotZ = fs.currentRotZ;
      }
      dummy.position.set(
        posX,
        posY,
        THREE.MathUtils.clamp(
          s.z,
          tankBounds.minZ + 0.25,
          tankBounds.maxZ - 0.25
        )
      );
      dummy.rotation.set(rotX, rotY, rotZ);
      dummy.scale.setScalar(bundle.baseScale * (item.scale ?? 1));
      dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(i, dummy.matrix);
      finRef.current?.setMatrixAt(i, dummy.matrix);
      eyeRef.current?.setMatrixAt(i, dummy.matrix);
    }
    if (bodyRef.current) bodyRef.current.instanceMatrix.needsUpdate = true;
    if (finRef.current) finRef.current.instanceMatrix.needsUpdate = true;
    if (eyeRef.current) eyeRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <group
      key={groupKey}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHoverObject?.({
          product: item.product,
          x: e.clientX,
          y: e.clientY,
        });
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onHoverObject?.(null);
      }}
    >
      <instancedMesh
        ref={bodyRef}
        args={[bundle.assets.bodyGeometry, bundle.assets.bodyMaterial, count]}
      />
      {'finGeometry' in bundle.assets && 'finMaterial' in bundle.assets && (
        <instancedMesh
          ref={finRef}
          args={[bundle.assets.finGeometry, bundle.assets.finMaterial, count]}
        />
      )}
      {'eyeGeometry' in bundle.assets && 'eyeMaterial' in bundle.assets && (
        <instancedMesh
          ref={eyeRef}
          args={[bundle.assets.eyeGeometry, bundle.assets.eyeMaterial, count]}
        />
      )}
    </group>
  );
}

function ShrimpGroupRenderer({
  groupKey,
  item,
  bundle,
  tankBounds,
  onHoverObject,
}: {
  groupKey: string;
  item: PlacedSceneItem;
  bundle: Extract<BuiltBundle, { kind: 'shrimp' }>;
  tankBounds: TankBounds;
  onHoverObject?: (info: HoveredObjectInfo | null) => void;
}) {
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const appRef = useRef<THREE.InstancedMesh>(null);
  const eyeRef = useRef<THREE.InstancedMesh>(null);
  const count = Math.max(1, item.quantity);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(
    () => new THREE.Color(item.product.color ?? '#ef4444'),
    [item.product.color]
  );

  useLayoutEffect(() => {
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.22;
      const px = THREE.MathUtils.clamp(
        (item.position?.[0] ?? 0) + spread,
        tankBounds.minX + 0.25,
        tankBounds.maxX - 0.25
      );
      const pz = THREE.MathUtils.clamp(
        (item.position?.[2] ?? 0) + ((i % 2) * 2 - 1) * 0.16,
        tankBounds.minZ + 0.25,
        tankBounds.maxZ - 0.25
      );
      dummy.position.set(px, tankBounds.substrateTop + 0.015, pz);
      dummy.rotation.set(0, i * 0.9, 0);
      dummy.scale.setScalar(bundle.baseScale * (item.scale ?? 1));
      dummy.updateMatrix();
      bodyRef.current?.setMatrixAt(i, dummy.matrix);
      bodyRef.current?.setColorAt(i, color);
      appRef.current?.setMatrixAt(i, dummy.matrix);
      eyeRef.current?.setMatrixAt(i, dummy.matrix);
    }
    if (bodyRef.current) {
      bodyRef.current.instanceMatrix.needsUpdate = true;
      if (bodyRef.current.instanceColor)
        bodyRef.current.instanceColor.needsUpdate = true;
    }
    if (appRef.current) appRef.current.instanceMatrix.needsUpdate = true;
    if (eyeRef.current) eyeRef.current.instanceMatrix.needsUpdate = true;
  }, [
    count,
    item.position,
    item.scale,
    dummy,
    color,
    bundle.baseScale,
    tankBounds,
  ]);

  useFrame(({ clock }) => {
    bundle.assets.updateShaderTime(clock.getElapsedTime());
  });

  return (
    <group
      key={groupKey}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHoverObject?.({
          product: item.product,
          x: e.clientX,
          y: e.clientY,
        });
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onHoverObject?.(null);
      }}
    >
      <instancedMesh
        ref={bodyRef}
        args={[bundle.assets.bodyGeometry, bundle.assets.bodyMaterial, count]}
      />
      <instancedMesh
        ref={appRef}
        args={[
          bundle.assets.appendageGeometry,
          bundle.assets.appendageMaterial,
          count,
        ]}
      />
      <instancedMesh
        ref={eyeRef}
        args={[bundle.assets.eyeGeometry, bundle.assets.eyeMaterial, count]}
      />
    </group>
  );
}

function SnailGroupRenderer({
  groupKey,
  item,
  bundle,
  tankBounds,
  onHoverObject,
}: {
  groupKey: string;
  item: PlacedSceneItem;
  bundle: Extract<BuiltBundle, { kind: 'snail' }>;
  tankBounds: TankBounds;
  onHoverObject?: (info: HoveredObjectInfo | null) => void;
}) {
  const shellRef = useRef<THREE.InstancedMesh>(null);
  const footRef = useRef<THREE.InstancedMesh>(null);
  const count = Math.max(1, item.quantity);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const shellTint = useMemo(() => new THREE.Color('#ffffff'), []);

  const snailGeoBundle = bundle.geo as unknown as {
    shellGeometry?: THREE.BufferGeometry;
    footGeometry?: THREE.BufferGeometry;
    bodyGeometry?: THREE.BufferGeometry;
    geometry?: THREE.BufferGeometry;
  };
  const shellGeo =
    snailGeoBundle.shellGeometry ||
    snailGeoBundle.geometry ||
    new THREE.SphereGeometry(0.06, 12, 12);
  const footGeo =
    snailGeoBundle.footGeometry ||
    snailGeoBundle.bodyGeometry ||
    new THREE.BoxGeometry(0.08, 0.02, 0.18);

  const shellMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.35,
        metalness: 0.1,
      }),
    []
  );

  const footMat = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#fef3c7',
        roughness: 0.65,
      }),
    []
  );

  useLayoutEffect(() => {
    for (let i = 0; i < count; i++) {
      const spread = (i - (count - 1) / 2) * 0.32;
      const px = THREE.MathUtils.clamp(
        (item.position?.[0] ?? 0.35) + spread,
        tankBounds.minX + 0.28,
        tankBounds.maxX - 0.28
      );
      const pz = THREE.MathUtils.clamp(
        (item.position?.[2] ?? 0.25) + ((i % 3) - 1) * 0.22,
        tankBounds.minZ + 0.28,
        tankBounds.maxZ - 0.28
      );
      dummy.position.set(px, tankBounds.substrateTop + 0.032, pz);
      dummy.rotation.set(0, i * 1.2, 0);
      dummy.scale.setScalar(bundle.baseScale * (item.scale ?? 1));
      dummy.updateMatrix();
      shellRef.current?.setMatrixAt(i, dummy.matrix);
      shellRef.current?.setColorAt(i, shellTint);
      footRef.current?.setMatrixAt(i, dummy.matrix);
    }
    if (shellRef.current) {
      shellRef.current.instanceMatrix.needsUpdate = true;
      if (shellRef.current.instanceColor)
        shellRef.current.instanceColor.needsUpdate = true;
    }
    if (footRef.current) footRef.current.instanceMatrix.needsUpdate = true;
  }, [
    count,
    item.position,
    item.scale,
    dummy,
    shellTint,
    bundle.baseScale,
    tankBounds,
  ]);

  return (
    <group
      key={groupKey}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHoverObject?.({
          product: item.product,
          x: e.clientX,
          y: e.clientY,
        });
      }}
      onPointerOut={(e) => {
        e.stopPropagation();
        onHoverObject?.(null);
      }}
    >
      <instancedMesh ref={shellRef} args={[shellGeo, shellMat, count]} />
      <instancedMesh ref={footRef} args={[footGeo, footMat, count]} />
    </group>
  );
}

const BUBBLES_PER_PLANT = 3;

function PlantGroupRenderer({
  groupKey,
  item,
  bundle,
  tankBounds,
  onHoverObject,
  onDragStateChange,
}: {
  groupKey: string;
  item: PlacedSceneItem;
  bundle: Extract<BuiltBundle, { kind: 'plant' }>;
  tankBounds: TankBounds;
  onHoverObject?: (info: HoveredObjectInfo | null) => void;
  onDragStateChange?: (isDragging: boolean) => void;
}) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const bubbleMeshRef = useRef<THREE.InstancedMesh>(null);
  const count = Math.max(1, item.quantity);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const bubbleDummy = useMemo(() => new THREE.Object3D(), []);
  const color = useMemo(
    () => new THREE.Color(item.product.color ?? '#ffffff'),
    [item.product.color]
  );

  const timeUniformRef = useRef({ value: 0 });
  const baseYUniformRef = useRef({ value: tankBounds.substrateTop });
  baseYUniformRef.current.value = tankBounds.substrateTop;

  const phaseSeed = useMemo(() => {
    const str = `${groupKey}:${item.product.slug || item.product.name}`;
    let h = 0;
    for (let i = 0; i < str.length; i++) {
      h = (h * 31 + str.charCodeAt(i)) % 997;
    }
    return (h % 100) * 0.1;
  }, [groupKey, item.product.slug, item.product.name]);

  const plantMaterial = useMemo(() => {
    const cloned = bundle.material.clone();
    attachGentleSwayShader(
      cloned,
      timeUniformRef.current,
      baseYUniformRef.current,
      phaseSeed
    );
    return cloned;
  }, [bundle.material, phaseSeed]);

  useEffect(() => {
    return () => {
      plantMaterial.dispose();
    };
  }, [plantMaterial]);

  const bubbleGeo = useMemo(() => new THREE.SphereGeometry(0.0085, 8, 8), []);
  const bubbleMat = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: '#e0f2fe',
        transparent: true,
        opacity: 0.42,
        roughness: 0.08,
        metalness: 0.0,
        ior: 1.333,
        depthWrite: false,
      }),
    []
  );

  useEffect(() => {
    return () => {
      bubbleGeo.dispose();
      bubbleMat.dispose();
    };
  }, [bubbleGeo, bubbleMat]);

  const totalBubbles = count * BUBBLES_PER_PLANT;
  const bubbleSeeds = useMemo(
    () =>
      Array.from({ length: totalBubbles }, (_, idx) => {
        const plantIdx = Math.floor(idx / BUBBLES_PER_PLANT);
        const subIdx = idx % BUBBLES_PER_PLANT;
        return {
          plantIdx,
          offsetX: (((idx * 37) % 11) - 5) * 0.011,
          offsetZ: (((idx * 53) % 11) - 5) * 0.011,
          speed: 0.075 + ((subIdx * 19 + plantIdx * 7) % 10) * 0.006,
          cycleOffset: ((idx * 0.37) % 1),
          driftPhase: idx * 1.4,
          scaleFactor: 0.65 + ((idx * 13) % 6) * 0.1,
        };
      }),
    [totalBubbles]
  );

  const setIsDraggingEquipment = useAquariumStore(
    (state) => state.setIsDraggingEquipment
  );
  const updatePlantTransform = useAquariumStore(
    (state) => state.updatePlantTransform
  );
  const { camera, gl } = useThree();
  const [isDraggingPlant, setIsDraggingPlant] = useState(false);
  const isDraggingPlantRef = useRef(false);
  const dragPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const dragOffsetRef = useRef(new THREE.Vector3());
  const raycasterRef = useRef(new THREE.Raycaster());
  const pointerNdcRef = useRef(new THREE.Vector2());
  const intersectPointRef = useRef(new THREE.Vector3());
  const plantObstaclesRef = useRef<PlantObstacle[]>([]);

  const [dragPosition, setDragPosition] = useState<[number, number] | null>(
    null
  );
  const dragPositionRef = useRef<[number, number] | null>(null);
  const plantPositionsRef = useRef<Array<[number, number]>>([]);
  const activeInstanceRef = useRef<number | null>(null);

  const scaleVal = bundle.baseScale * (item.scale ?? 1);
  const footprintRadius = getPlantFootprintRadius(item.product) * scaleVal;
  const spacingRadius = getPlantSpacingRadius(item.product) * scaleVal;
  const halfWidth = Math.max(0.05, (tankBounds.maxX - tankBounds.minX) / 2);
  const halfDepth = Math.max(0.05, (tankBounds.maxZ - tankBounds.minZ) / 2);

  const clampInsideGlass = (x: number, z: number): [number, number] => {
    const resolved = resolvePlantOverlap({
      x,
      z,
      footprintRadius,
      spacingRadius,
      halfWidth,
      halfDepth,
      obstacles: plantObstaclesRef.current,
    });
    return [resolved.x, resolved.z];
  };

  useLayoutEffect(() => {
    const nextPositions: Array<[number, number]> = [];
    const rotationY = item.rotation?.[1] ?? 0;

    for (let i = 0; i < count; i++) {
      // Sahne bitkileri tek tek yerleştirildiği için `count` normalde 1'dir.
      // Yine de eski çoklu örnek davranışı korunur.
      const spreadX = count > 1 ? i * 0.28 : 0;
      const spreadZ = count > 1 ? ((i % 2) * 2 - 1) * 0.25 : 0;
      const baseX = (item.position?.[0] ?? 0) + spreadX;
      const baseZ = (item.position?.[2] ?? 0) + spreadZ;
      const isActive = activeInstanceRef.current === i;
      const rawX = dragPosition && isActive ? dragPosition[0] : baseX;
      const rawZ = dragPosition && isActive ? dragPosition[1] : baseZ;
      const [px, pz] = clampInsideGlass(rawX, rawZ);
      nextPositions.push([px, pz]);

      dummy.position.set(px, tankBounds.substrateTop, pz);
      dummy.rotation.set(0, rotationY + i * (count > 1 ? 0.75 : 0), 0);
      dummy.scale.setScalar(scaleVal);
      dummy.updateMatrix();
      meshRef.current?.setMatrixAt(i, dummy.matrix);
      meshRef.current?.setColorAt(i, color);
    }
    plantPositionsRef.current = nextPositions;
    if (meshRef.current) {
      meshRef.current.instanceMatrix.needsUpdate = true;
      if (meshRef.current.instanceColor)
        meshRef.current.instanceColor.needsUpdate = true;
    }
  }, [
    count,
    item.position,
    item.rotation,
    dragPosition,
    scaleVal,
    dummy,
    color,
    tankBounds,
    footprintRadius,
    spacingRadius,
    halfWidth,
    halfDepth,
  ]);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    timeUniformRef.current.value = t;

    if (!bubbleMeshRef.current) return;
    const startY = tankBounds.substrateTop + 0.04;
    const maxBubbleY = Math.max(startY + 0.08, tankBounds.waterTop - 0.02);
    const travelHeight = maxBubbleY - startY;

    for (let i = 0; i < totalBubbles; i++) {
      const b = bubbleSeeds[i];
      const pos = plantPositionsRef.current[b.plantIdx] ?? [0, 0];
      const progress = (t * b.speed + b.cycleOffset) % 1;
      const by = startY + progress * travelHeight;
      const bx = pos[0] + b.offsetX + Math.sin(t * 1.6 + b.driftPhase) * 0.008;
      const bz = pos[1] + b.offsetZ + Math.cos(t * 1.4 + b.driftPhase) * 0.008;
      const edgeFade = Math.sin(progress * Math.PI);
      const s = b.scaleFactor * Math.max(0.05, edgeFade);

      bubbleDummy.position.set(bx, by, bz);
      bubbleDummy.scale.setScalar(s);
      bubbleDummy.updateMatrix();
      bubbleMeshRef.current.setMatrixAt(i, bubbleDummy.matrix);
    }
    bubbleMeshRef.current.instanceMatrix.needsUpdate = true;
  });

  useEffect(() => {
    if (!isDraggingPlant) return;

    const handleMove = (e: PointerEvent) => {
      const instIdx = activeInstanceRef.current;
      if (instIdx === null) return;
      const rect = gl.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      pointerNdcRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdcRef.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycasterRef.current.setFromCamera(pointerNdcRef.current, camera);

      if (
        !raycasterRef.current.ray.intersectPlane(
          dragPlaneRef.current,
          intersectPointRef.current
        )
      ) {
        return;
      }

      const targetX = intersectPointRef.current.x + dragOffsetRef.current.x;
      const targetZ = intersectPointRef.current.z + dragOffsetRef.current.z;
      const [clampedX, clampedZ] = clampInsideGlass(targetX, targetZ);

      dragPositionRef.current = [clampedX, clampedZ];
      setDragPosition([clampedX, clampedZ]);
    };

    const handleUp = () => {
      const released = dragPositionRef.current;
      if (released) {
        updatePlantTransform(item.instanceId, [
          released[0],
          tankBounds.substrateTop,
          released[1],
        ]);
      }
      dragPositionRef.current = null;
      setDragPosition(null);
      activeInstanceRef.current = null;
      isDraggingPlantRef.current = false;
      setIsDraggingPlant(false);
      setIsDraggingEquipment(false);
      onDragStateChange?.(false);
      document.body.style.cursor = 'auto';
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [
    isDraggingPlant,
    camera,
    gl,
    setIsDraggingEquipment,
    onDragStateChange,
    footprintRadius,
    spacingRadius,
    halfWidth,
    halfDepth,
    tankBounds,
    item.instanceId,
    updatePlantTransform,
  ]);

  const handlePointerDown = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();

    // Diğer bitkiler sürükleme boyunca engel olarak kullanılır; böylece
    // bırakıldığında üst üste binme oluşmaz.
    const state = useAquariumStore.getState();
    plantObstaclesRef.current = state.placedPlants
      .filter((plant) => plant.instanceId !== item.instanceId)
      .map((plant) => ({
        x: plant.position[0],
        z: plant.position[2],
        radius: getPlantSpacingRadius(plant.product) * plant.scale,
      }));

    const instIdx = typeof e.instanceId === 'number' ? e.instanceId : 0;
    const baseX = (item.position?.[0] ?? 0) + (count > 1 ? instIdx * 0.28 : 0);
    const baseZ =
      (item.position?.[2] ?? 0) +
      (count > 1 ? ((instIdx % 2) * 2 - 1) * 0.25 : 0);
    const [cx, cz] = clampInsideGlass(baseX, baseZ);
    dragPositionRef.current = [cx, cz];

    const currentVec = new THREE.Vector3(cx, tankBounds.substrateTop, cz);
    dragPlaneRef.current.setFromNormalAndCoplanarPoint(
      new THREE.Vector3(0, 1, 0),
      currentVec
    );
    const hit = new THREE.Vector3();
    if (e.ray.intersectPlane(dragPlaneRef.current, hit)) {
      dragOffsetRef.current.subVectors(currentVec, hit);
    } else {
      dragOffsetRef.current.set(0, 0, 0);
    }

    activeInstanceRef.current = instIdx;
    isDraggingPlantRef.current = true;
    setIsDraggingPlant(true);
    setIsDraggingEquipment(true);
    onDragStateChange?.(true);
    document.body.style.cursor = 'grabbing';
  };

  return (
    <group key={groupKey}>
      <instancedMesh
        ref={meshRef}
        args={[bundle.geo, plantMaterial, count]}
        onPointerDown={handlePointerDown}
        onPointerOver={(e) => {
          e.stopPropagation();
          if (!isDraggingPlantRef.current) {
            document.body.style.cursor = 'grab';
          }
          onHoverObject?.({
            product: item.product,
            x: e.clientX,
            y: e.clientY,
          });
        }}
        onPointerOut={(e) => {
          e.stopPropagation();
          if (!isDraggingPlantRef.current) {
            document.body.style.cursor = 'auto';
          }
          onHoverObject?.(null);
        }}
      />
      <instancedMesh
        ref={bubbleMeshRef}
        args={[bubbleGeo, bubbleMat, totalBubbles]}
        raycast={() => null}
      />
    </group>
  );
}

export default function SceneObjectRegistry({
  items,
  plants,
  tankBounds,
  onHoverObject,
  onDragStateChange,
}: SceneObjectRegistryProps) {
  const sceneItems = useMemo(
    () => items.filter((item) => item.product.category === 'canlilar'),
    [items]
  );

  return (
    <group name="scene-object-registry">
      {sceneItems.map((item) => {
        const bundle = getOrBuildBundle(item);
        const key = `${item.instanceId}__${item.quantity}`;
        if (bundle.kind === 'fish') {
          return (
            <FishGroupRenderer
              key={key}
              groupKey={key}
              item={item}
              bundle={bundle}
              tankBounds={tankBounds}
              onHoverObject={onHoverObject}
            />
          );
        }
        if (bundle.kind === 'shrimp') {
          return (
            <ShrimpGroupRenderer
              key={key}
              groupKey={key}
              item={item}
              bundle={bundle}
              tankBounds={tankBounds}
              onHoverObject={onHoverObject}
            />
          );
        }
        if (bundle.kind === 'snail') {
          return (
            <SnailGroupRenderer
              key={key}
              groupKey={key}
              item={item}
              bundle={bundle}
              tankBounds={tankBounds}
              onHoverObject={onHoverObject}
            />
          );
        }
        return (
          <PlantGroupRenderer
            key={key}
            groupKey={key}
            item={item}
            bundle={bundle}
            tankBounds={tankBounds}
            onHoverObject={onHoverObject}
            onDragStateChange={onDragStateChange}
          />
        );
      })}

      {plants.map((item) => {
        const bundle = getOrBuildBundle(item);
        if (bundle.kind !== 'plant') return null;
        return (
          <PlantGroupRenderer
            key={item.instanceId}
            groupKey={item.instanceId}
            item={item}
            bundle={bundle}
            tankBounds={tankBounds}
            onHoverObject={onHoverObject}
            onDragStateChange={onDragStateChange}
          />
        );
      })}
    </group>
  );
}