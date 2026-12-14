'use client';
import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, ContactShadows, Environment, Lightformer } from '@react-three/drei';
import * as THREE from 'three';
import {
  useAquariumStore,
  isLightProduct,
} from '../../store/useAquariumStore';
import { calculateTankBounds } from '../../lib/simulation/ecosystemEngine';
import { SandLayerInput } from '../../lib/simulation/substrateService';
import { PlacedSceneItem } from '../../types/aquarium';
import StudioEnvironment from './StudioEnvironment';
import SceneObjectRegistry from './SceneObjectRegistry';
import KumMeshRouter from '../../models/kumlar/KumMeshRouter';
import DraggableEquipment from './DraggableEquipment';
import BeyazIsikMesh from '../../models/malzemeler/aydinlatma/BeyazIsikMesh';
import BeyazMaviIsikMesh from '../../models/malzemeler/aydinlatma/BeyazMaviIsikMesh';
import UcRenkIsikMesh from '../../models/malzemeler/aydinlatma/UcRenkIsikMesh';
import SceneHoverTooltip, { HoveredObjectInfo } from './SceneHoverTooltip';

interface AquariumSceneProps {
  onFpsUpdate?: (fps: number) => void;
  onSelectEquipment?: () => void;
}

function AquariumTankContent({
  onFpsUpdate,
  onHoverObject,
  isMobile = false,
}: {
  onFpsUpdate?: (fps: number) => void;
  onHoverObject?: (info: HoveredObjectInfo | null) => void;
  isMobile?: boolean;
}) {
  const tankCapacity = useAquariumStore((state) => state.tankCapacity);
  const tankItems = useAquariumStore((state) => state.tankItems);
  const placedEquipments = useAquariumStore((state) => state.placedEquipments);
  const placedPlants = useAquariumStore((state) => state.placedPlants);
  const ecosystemStatus = useAquariumStore((state) => state.ecosystemStatus);
  const lightHours = useAquariumStore((state) => state.lightHours);
  const selectEquipment = useAquariumStore((state) => state.selectEquipment);
  const selectPlant = useAquariumStore((state) => state.selectPlant);
  const [isDraggingAny, setIsDraggingAny] = useState(false);

  const waterSurfaceGroupRef = useRef<THREE.Group>(null);
  const waterSurfaceMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
  const waterVolumeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const particlesRef = useRef<THREE.Points>(null);
  const fpsCounter = useRef({ frames: 0, lastTime: performance.now() });
  const targetWaterColorRef = useRef(new THREE.Color('#0284c7'));
  const targetSurfaceColorRef = useRef(new THREE.Color('#38bdf8'));

  const sandItems = useMemo(
    () =>
      tankItems.filter(
        (item) =>
          item.product.category === 'kumlar' && item.product.sub_category !== 'dekor'
      ),
    [tankItems]
  );

  const totalSandKg = useMemo(
    () => sandItems.reduce((sum, item) => sum + item.quantity, 0),
    [sandItems]
  );

  const sandLayerInputs = useMemo<SandLayerInput[]>(
    () =>
      sandItems.map((item) => ({
        slug: item.product.slug || '',
        quantity: item.quantity,
      })),
    [sandItems]
  );

  const tankBounds = useMemo(
    () => calculateTankBounds(tankCapacity, totalSandKg, sandLayerInputs),
    [tankCapacity, totalSandKg, sandLayerInputs]
  );

  const { width, height, depth, waterTop, substrateTop, glassThickness } =
    tankBounds;

  const nonEquipmentItems = useMemo<PlacedSceneItem[]>(
    () =>
      tankItems
        .filter((item) => item.product.category === 'canlilar')
        .map((item) => ({
          instanceId: item.product.id,
          catalogId: item.product.id,
          catalogItem: item.product,
          product: item.product,
          category: item.product.category,
          quantity: item.quantity,
        })),
    [tankItems]
  );

  /**
   * Bitkiler mağaza içinde her biri ayrı bir örnek (instance) olarak
   * tutulur. Sahne bu listeyi doğrudan kullanır; böylece her bitki kendi
   * konumunda belirir, birbirinin içine girmez ve camdan taşmaz.
   */
  const plantItems = useMemo<PlacedSceneItem[]>(
    () =>
      placedPlants.map((plant) => ({
        instanceId: plant.instanceId,
        catalogId: plant.productId,
        catalogItem: plant.product,
        product: plant.product,
        category: plant.product.category,
        quantity: 1,
        position: plant.position,
        rotation: [0, plant.rotationY, 0] as [number, number, number],
        scale: plant.scale,
      })),
    [placedPlants]
  );

  const hasLightFixture = useMemo(
    () =>
      tankItems.some(
        (item) => item.quantity > 0 && isLightProduct(item.product)
      ),
    [tankItems]
  );

  const lightIntensityFactor = useMemo(() => {
    if (lightHours <= 0) return 0.35;
    const base = hasLightFixture ? 1.35 : 0.85;
    return Math.min(1.65, base * (0.65 + (lightHours / 8) * 0.45));
  }, [hasLightFixture, lightHours]);

  const waterHeight = Math.max(0.2, waterTop - substrateTop);
  const waterCenterY = substrateTop + waterHeight / 2;

  const particlePositions = useMemo(() => {
    const count = 90;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * (width - 0.25);
      arr[i * 3 + 1] =
        substrateTop + 0.08 + Math.random() * Math.max(0.2, waterHeight - 0.16);
      arr[i * 3 + 2] = (Math.random() - 0.5) * (depth - 0.25);
    }
    return arr;
  }, [width, depth, substrateTop, waterHeight]);

  useFrame(({ clock }, delta) => {
    const t = clock.getElapsedTime();
    const lerpSpeed = Math.min(1, delta * 2.5);
    if (onFpsUpdate) {
      fpsCounter.current.frames += 1;
      const now = performance.now();
      if (now - fpsCounter.current.lastTime >= 1000) {
        onFpsUpdate(
          Math.round(
            (fpsCounter.current.frames * 1000) /
              (now - fpsCounter.current.lastTime)
          )
        );
        fpsCounter.current.frames = 0;
        fpsCounter.current.lastTime = now;
      }
    }
    if (waterSurfaceGroupRef.current) {
      waterSurfaceGroupRef.current.position.y =
        waterTop + Math.sin(t * 1.8) * 0.006;
    }
    if (particlesRef.current) {
      particlesRef.current.rotation.y = Math.sin(t * 0.15) * 0.03;
    }

    targetWaterColorRef.current.set(ecosystemStatus.waterVisuals.color || '#0284c7');
    if (waterVolumeMatRef.current) {
      waterVolumeMatRef.current.color.lerp(targetWaterColorRef.current, lerpSpeed);
      const targetOpacity =
        ecosystemStatus.waterVisuals.waterPhase === 1
          ? 0.055
          : Math.min(0.32, Math.max(0.14, ecosystemStatus.waterVisuals.opacity));
      waterVolumeMatRef.current.opacity = THREE.MathUtils.lerp(
        waterVolumeMatRef.current.opacity,
        targetOpacity,
        lerpSpeed
      );
    }
    if (waterSurfaceMatRef.current) {
      if (ecosystemStatus.waterVisuals.waterPhase === 1) {
        targetSurfaceColorRef.current.set('#38bdf8');
      } else {
        targetSurfaceColorRef.current.copy(targetWaterColorRef.current);
      }
      waterSurfaceMatRef.current.color.lerp(targetSurfaceColorRef.current, lerpSpeed);
    }
  });

  const shadowExtent = Math.max(width, depth) * 0.65;

  return (
    <>
      <Environment
        frames={1}
        resolution={isMobile ? 128 : 256}
        environmentIntensity={hasLightFixture ? 0.95 : 0.65}
      >
        <Lightformer
          form="rect"
          intensity={2.2}
          position={[0, 6, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[12, 8, 1]}
          color="#ffffff"
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          position={[-6, 3, 4]}
          rotation={[0, Math.PI / 3, 0]}
          scale={[8, 4, 1]}
          color="#e0f2fe"
        />
        <Lightformer
          form="rect"
          intensity={0.9}
          position={[6, 2, -4]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[8, 4, 1]}
          color="#f8fafc"
        />
      </Environment>

      <StudioEnvironment
        tankWidth={width}
        tankHeight={height}
        tankDepth={depth}
      />

      <ambientLight
        intensity={0.62 + lightIntensityFactor * 0.3}
        color="#f0f9ff"
      />
      <directionalLight
        position={[width * 0.45, height * 1.6, depth * 0.85]}
        intensity={1.5 * lightIntensityFactor}
        color="#ffffff"
        castShadow={!isMobile}
        shadow-mapSize-width={isMobile ? 512 : 1024}
        shadow-mapSize-height={isMobile ? 512 : 1024}
        shadow-camera-near={0.2}
        shadow-camera-far={height * 4 + 6}
        shadow-camera-left={-shadowExtent}
        shadow-camera-right={shadowExtent}
        shadow-camera-top={shadowExtent}
        shadow-camera-bottom={-shadowExtent}
        shadow-bias={-0.0005}
      />
      <directionalLight
        position={[-width * 0.6, height * 0.4, depth * 1.4]}
        intensity={0.95 * lightIntensityFactor}
        color="#e0f7ff"
      />
      <pointLight
        position={[0, waterTop - 0.05, 0]}
        intensity={1.3 * lightIntensityFactor}
        distance={Math.max(width, height) * 2.6}
        decay={1.4}
        color={hasLightFixture ? '#ffffff' : '#bae6fd'}
      />

      <group
        position={[0, 0, 0]}
        onPointerMissed={() => {
          if (!isDraggingAny) {
            selectEquipment(null);
            selectPlant(null);
          }
        }}
      >
        <mesh position={[0, 0, -depth / 2 - 0.01]} raycast={() => null}>
          <planeGeometry args={[width - 0.02, height - 0.02]} />
          <meshStandardMaterial
            color="#0b192c"
            roughness={0.85}
            metalness={0.05}
          />
        </mesh>

        <KumMeshRouter
          tankWidth={width}
          tankDepth={depth}
          tankHeight={height}
          sandLayers={sandItems}
          onHoverLayer={(product, x, y) =>
            onHoverObject?.({ product, x, y })
          }
          onOutLayer={() => onHoverObject?.(null)}
        />

        <group
          ref={waterSurfaceGroupRef}
          position={[0, waterTop, 0]}
          raycast={() => null}
        >
          <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={() => null}>
            <planeGeometry
              args={[
                width - glassThickness * 2,
                depth - glassThickness * 2,
                24,
                24,
              ]}
            />
            <meshPhysicalMaterial
              ref={waterSurfaceMatRef}
              color="#38bdf8"
              transparent
              opacity={0.32}
              roughness={0.05}
              metalness={0.1}
              ior={1.333}
              reflectivity={0.95}
              clearcoat={1}
              clearcoatRoughness={0.03}
              side={THREE.DoubleSide}
              depthWrite={false}
            />
          </mesh>
        </group>

        <mesh position={[0, waterCenterY, 0]} raycast={() => null}>
          <boxGeometry
            args={[
              width - glassThickness * 2.1,
              waterHeight,
              depth - glassThickness * 2.1,
            ]}
          />
          <meshStandardMaterial
            ref={waterVolumeMatRef}
            color={ecosystemStatus.waterVisuals.color || '#0284c7'}
            transparent
            opacity={0.055}
            roughness={0.06}
            depthWrite={false}
            side={THREE.BackSide}
          />
        </mesh>

        <points ref={particlesRef} raycast={() => null}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              args={[particlePositions, 3]}
            />
          </bufferGeometry>
          <pointsMaterial
            size={0.022}
            color="#ffffff"
            transparent
            opacity={Math.min(0.65, 0.25 + ecosystemStatus.ppm / 1800)}
            depthWrite={false}
          />
        </points>

        <SceneObjectRegistry
          items={nonEquipmentItems}
          plants={plantItems}
          tankBounds={tankBounds}
          onHoverObject={onHoverObject}
          onDragStateChange={setIsDraggingAny}
        />

        <DraggableEquipment
          placedEquipments={placedEquipments}
          tankBounds={tankBounds}
          onDragStateChange={setIsDraggingAny}
          onHoverObject={onHoverObject}
        />

        {tankItems
          .filter((item) => item.quantity > 0 && isLightProduct(item.product))
          .map((item, idx) => {
            const p = item.product;
            const slug = (p.slug || '').toLowerCase();
            const kelvin = p.kelvin || 6500;
            const lumen = p.lumen || 1200;
            const lengthCm = p.length_cm || Math.round(width * 10);
            const handleLightHover = (e: any) => {
              e.stopPropagation();
              onHoverObject?.({
                product: p,
                x: e.clientX,
                y: e.clientY,
              });
            };
            const handleLightOut = () => onHoverObject?.(null);

            if (slug.includes('uc-renk') || slug.includes('full-spectrum') || slug.includes('rgb')) {
              return (
                <group key={item.product.id || idx} onPointerOver={handleLightHover} onPointerOut={handleLightOut}>
                  <UcRenkIsikMesh
                    lengthCm={lengthCm}
                    tankWidth={width}
                    tankHeight={height}
                    kelvin={kelvin}
                    lumen={lumen}
                    lightHours={lightHours}
                    slotIndex={idx}
                  />
                </group>
              );
            }
            if (slug.includes('mavi') || slug.includes('marine')) {
              return (
                <group key={item.product.id || idx} onPointerOver={handleLightHover} onPointerOut={handleLightOut}>
                  <BeyazMaviIsikMesh
                    lengthCm={lengthCm}
                    tankWidth={width}
                    tankHeight={height}
                    kelvin={kelvin}
                    lumen={lumen}
                    lightHours={lightHours}
                    slotIndex={idx}
                  />
                </group>
              );
            }
            return (
              <group key={item.product.id || idx} onPointerOver={handleLightHover} onPointerOut={handleLightOut}>
                <BeyazIsikMesh
                  lengthCm={lengthCm}
                  tankWidth={width}
                  tankHeight={height}
                  kelvin={kelvin}
                  lumen={lumen}
                  lightHours={lightHours}
                  slotIndex={idx}
                />
              </group>
            );
          })}

        <TankGlassStructure
          width={width}
          height={height}
          depth={depth}
          glassThickness={glassThickness}
          algaeLevel={ecosystemStatus.algaeLevel}
        />
      </group>

      <ContactShadows
        position={[0, -height / 2 - 0.002, 0]}
        opacity={0.42}
        scale={Math.max(width, depth) * 2.3}
        blur={2.0}
        far={height * 1.4}
        frames={1}
      />

      <OrbitControls
        makeDefault
        enabled={!isDraggingAny}
        target={[0, 0, 0]}
        minDistance={Math.max(width, depth) * 0.65}
        maxDistance={Math.max(width, depth) * 3.2}
        maxPolarAngle={Math.PI / 2 - 0.02}
        enableDamping
        dampingFactor={0.06}
      />
    </>
  );
}

interface TankGlassStructureProps {
  width: number;
  height: number;
  depth: number;
  glassThickness: number;
  algaeLevel: number;
}

function TankGlassStructure({
  width,
  height,
  depth,
  glassThickness,
  algaeLevel,
}: TankGlassStructureProps) {
  const glassMaterial = useMemo(() => {
    const baseColor = new THREE.Color('#f0fbff');
    const greenTint = new THREE.Color('#84a970');
    baseColor.lerp(greenTint, Math.min(0.45, (algaeLevel / 100) * 0.45));
    return new THREE.MeshPhysicalMaterial({
      color: baseColor,
      transparent: true,
      opacity: 0.1 + (algaeLevel / 100) * 0.12,
      roughness: 0.03 + (algaeLevel / 100) * 0.25,
      metalness: 0.02,
      ior: 1.52,
      reflectivity: 0.92,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
  }, [algaeLevel]);

  const siliconeMaterial = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        color: '#1b2428',
        roughness: 0.6,
        metalness: 0.1,
      }),
    []
  );

  const seamSize = Math.max(0.02, glassThickness * 0.65);

  return (
    <group raycast={() => null}>
      <mesh
        position={[0, -height / 2 + glassThickness / 2, 0]}
        receiveShadow
      >
        <boxGeometry args={[width, glassThickness, depth]} />
        <meshStandardMaterial color="#1a262b" roughness={0.4} />
      </mesh>
      <mesh
        position={[0, 0, depth / 2 - glassThickness / 2]}
        material={glassMaterial}
      >
        <boxGeometry args={[width, height, glassThickness]} />
      </mesh>
      <mesh
        position={[0, 0, -depth / 2 + glassThickness / 2]}
        material={glassMaterial}
      >
        <boxGeometry args={[width, height, glassThickness]} />
      </mesh>
      <mesh
        position={[-width / 2 + glassThickness / 2, 0, 0]}
        material={glassMaterial}
      >
        <boxGeometry
          args={[glassThickness, height, depth - glassThickness * 2]}
        />
      </mesh>
      <mesh
        position={[width / 2 - glassThickness / 2, 0, 0]}
        material={glassMaterial}
      >
        <boxGeometry
          args={[glassThickness, height, depth - glassThickness * 2]}
        />
      </mesh>
      {[
        [-width / 2 + seamSize, 0, depth / 2 - seamSize],
        [width / 2 - seamSize, 0, depth / 2 - seamSize],
        [-width / 2 + seamSize, 0, -depth / 2 + seamSize],
        [width / 2 - seamSize, 0, -depth / 2 + seamSize],
      ].map(([x, y, z], idx) => (
        <mesh key={idx} position={[x, y, z]} material={siliconeMaterial}>
          <boxGeometry args={[seamSize, height, seamSize]} />
        </mesh>
      ))}
    </group>
  );
}

export function AquariumScene({
  onFpsUpdate,
  onSelectEquipment,
}: AquariumSceneProps) {
  const [hoveredInfo, setHoveredInfo] = useState<HoveredObjectInfo | null>(null);
  const selectedEquipmentId = useAquariumStore(
    (state) => state.selectedEquipmentId
  );

  const isMobile = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.innerWidth < 768 ||
      ('maxTouchPoints' in navigator &&
        navigator.maxTouchPoints > 1 &&
        window.innerWidth < 1024)
    );
  }, []);

  React.useEffect(() => {
    if (selectedEquipmentId && onSelectEquipment) {
      onSelectEquipment();
    }
  }, [selectedEquipmentId, onSelectEquipment]);

  return (
    <div className="w-full h-full relative">
      <Canvas
        shadows={!isMobile}
        dpr={isMobile ? [1, 1.25] : [1, 2]}
        camera={{ position: [0, 2.4, 9.8], fov: 42, near: 0.05, far: 80 }}
        gl={{
          antialias: !isMobile,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.12,
        }}
        onPointerLeave={() => setHoveredInfo(null)}
      >
        <AquariumTankContent
          onFpsUpdate={onFpsUpdate}
          onHoverObject={setHoveredInfo}
          isMobile={isMobile}
        />
      </Canvas>
      <SceneHoverTooltip info={hoveredInfo} />
    </div>
  );
}

export default AquariumScene;