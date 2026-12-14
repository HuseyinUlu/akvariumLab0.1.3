'use client';
import React, { useEffect, useRef, useState } from 'react';
import { ThreeEvent, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import {
  PlacedEquipment,
  PlacedSceneItem,
  TankBounds,
} from '../../types/aquarium';
import { useAquariumStore } from '../../store/useAquariumStore';
import { EquipmentConnectionsAndBubbles } from './EquipmentConnectionsAndBubbles';
import BeyazIsikMesh from '../../models/malzemeler/aydinlatma/BeyazIsikMesh';
import BeyazMaviIsikMesh from '../../models/malzemeler/aydinlatma/BeyazMaviIsikMesh';
import UcRenkIsikMesh from '../../models/malzemeler/aydinlatma/UcRenkIsikMesh';
import FiltreEkipmanMesh from '../../models/malzemeler/ekipman/FiltreEkipmanMesh';
import HavaMotoruMesh from '../../models/malzemeler/ekipman/HavaMotoruMesh';
import HavaTasiMesh from '../../models/malzemeler/ekipman/HavaTasiMesh';
import IsiticiMesh from '../../models/malzemeler/isiticilar/IsiticiMesh';
import { HoveredObjectInfo } from './SceneHoverTooltip';
import {
  getAirPumpOutletCount,
  isAirDrivenDevice,
  isHeaterItem,
} from '../../lib/simulation/ecosystemEngine';

interface DraggableEquipmentProps {
  placedEquipments: PlacedEquipment[];
  tankBounds: TankBounds;
  onDragStateChange: (dragging: boolean) => void;
  onHoverObject?: (info: HoveredObjectInfo | null) => void;
}

const ZERO_VEC3: [number, number, number] = [0, 0, 0];

function getSafeTuple3(
  val: [number, number, number] | undefined | null,
  fallback: [number, number, number] = ZERO_VEC3
): [number, number, number] {
  if (
    Array.isArray(val) &&
    val.length === 3 &&
    val.every((n) => typeof n === 'number' && Number.isFinite(n))
  ) {
    return [val[0], val[1], val[2]];
  }
  return fallback;
}

function getEquipmentScaleFactor(item: PlacedEquipment): number {
  const flow = item.product?.flow_rate_lph || 400;
  if (flow >= 1000) return 1.22;
  if (flow >= 600) return 1.08;
  if (flow <= 250) return 0.88;
  return 1.0;
}

export function DraggableEquipment({
  placedEquipments,
  tankBounds,
  onDragStateChange,
  onHoverObject,
}: DraggableEquipmentProps) {
  const selectedEquipmentId = useAquariumStore(
    (state) => state.selectedEquipmentId
  );
  const selectEquipment = useAquariumStore((state) => state.selectEquipment);
  const updateEquipmentTransform = useAquariumStore(
    (state) => state.updateEquipmentTransform
  );
  const lightHours = useAquariumStore((state) => state.lightHours);
  const { camera, gl } = useThree();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const draggingIdRef = useRef<string | null>(null);
  const activeItemRef = useRef<PlacedEquipment | null>(null);
  const dragPlaneRef = useRef(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0));
  const dragOffsetRef = useRef(new THREE.Vector3());
  const raycasterRef = useRef(new THREE.Raycaster());
  const pointerNdcRef = useRef(new THREE.Vector2());
  const intersectPointRef = useRef(new THREE.Vector3());

  const safeItems = Array.isArray(placedEquipments) ? placedEquipments : [];
  const { width, height, depth, waterTop, substrateTop, minX, maxX, minZ, maxZ } =
    tankBounds;

  const getSubCategory = (item: PlacedEquipment): string =>
    (item.product?.sub_category || '').toLowerCase();

  const isLightingEquipment = (item: PlacedEquipment): boolean => {
    const sub = getSubCategory(item);
    const slug = (item.product?.slug || '').toLowerCase();
    return sub === 'aydinlatmalar' || sub === 'isiklar' || slug.startsWith('led-');
  };

  const isAirPumpEquipment = (item: PlacedEquipment): boolean => {
    const sub = getSubCategory(item);
    return sub === 'hava-motorlari' || sub === 'hava-motoru';
  };

  const isMotorizedFilterEquipment = (item: PlacedEquipment): boolean => {
    if (item.product && isHeaterItem(item.product)) return false;
    const sub = getSubCategory(item);
    const slug = (item.product?.slug || '').toLowerCase();
    return (
      sub === 'motorlu-filtreler' ||
      sub === 'motorlu-filtre' ||
      sub === 'filtreler' ||
      sub === 'ic-filtreler' ||
      sub === 'kafa-motorlari' ||
      slug.includes('filtre') ||
      slug.includes('kafa-motoru')
    );
  };

  const clampInternalPosition = (
    item: PlacedEquipment,
    pos: [number, number, number]
  ): [number, number, number] => {
    const scaleFactor = getEquipmentScaleFactor(item);
    const radius = (item.footprintRadius || 0.18) * scaleFactor + 0.08;
    const safeMinX = minX + radius;
    const safeMaxX = maxX - radius;
    const safeMinZ = minZ + radius;
    const safeMaxZ = maxZ - radius;

    const cx =
      safeMinX <= safeMaxX
        ? THREE.MathUtils.clamp(pos[0], safeMinX, safeMaxX)
        : 0;
    const cz =
      safeMinZ <= safeMaxZ
        ? THREE.MathUtils.clamp(pos[2], safeMinZ, safeMaxZ)
        : 0;
    const cy = THREE.MathUtils.clamp(
      pos[1],
      substrateTop,
      Math.max(substrateTop + 0.1, waterTop - 0.25)
    );

    return [cx, cy, cz];
  };

  const totalAirOutlets = safeItems
    .filter((i) => i.product && isAirPumpEquipment(i))
    .reduce((sum, i) => sum + getAirPumpOutletCount(i.product), 0);

  const connectedAirInstanceIds = new Set<string>();
  let remainingOutlets = totalAirOutlets;
  for (const eq of safeItems) {
    if (eq.product && isAirDrivenDevice(eq.product)) {
      if (remainingOutlets > 0) {
        connectedAirInstanceIds.add(eq.instanceId);
        remainingOutlets -= 1;
      }
    }
  }

  const toPlacedEquipment = (item: PlacedEquipment): PlacedEquipment => {
    const rawPos = getSafeTuple3(item.position, [0, substrateTop, 0]);
    const rotY = typeof item.rotationY === 'number' ? item.rotationY : 0;
    const zone: PlacedEquipment['zone'] =
      item.zone === 'external' ||
      item.zone === 'internal-wall' ||
      item.zone === 'internal'
        ? item.zone
        : isAirPumpEquipment(item)
          ? 'external'
          : isMotorizedFilterEquipment(item)
            ? 'internal-wall'
            : 'internal';
    const pos =
      zone === 'external' ? rawPos : clampInternalPosition(item, rawPos);
    return {
      ...item,
      productId: item.productId || item.product?.id || item.instanceId,
      zone,
      position: pos,
      rotationY: rotY,
      rotation: getSafeTuple3(item.rotation, [0, rotY, 0]),
      footprintRadius:
        typeof item.footprintRadius === 'number' ? item.footprintRadius : 0.18,
      hoseMeters: typeof item.hoseMeters === 'number' ? item.hoseMeters : 0,
    };
  };

  const toSceneItem = (rawItem: PlacedEquipment): PlacedSceneItem => {
    const eq = toPlacedEquipment(rawItem);
    return {
      instanceId: eq.instanceId,
      catalogId: eq.productId,
      catalogItem: eq.product,
      product: eq.product,
      category: eq.product?.category,
      quantity: 1,
      position: eq.position,
      rotation: eq.rotation,
    };
  };

  const toSceneItems = (items: PlacedEquipment[]): PlacedSceneItem[] =>
    items.map(toSceneItem);

  const stopDragging = () => {
    draggingIdRef.current = null;
    activeItemRef.current = null;
    setDraggingId(null);
    onDragStateChange(false);
    document.body.style.cursor = 'auto';
  };

  useEffect(() => {
    if (!draggingId) return;
    const handleWindowPointerMove = (e: PointerEvent) => {
      const currentDraggingId = draggingIdRef.current;
      const currentItem = activeItemRef.current;
      if (!currentDraggingId || !currentItem) return;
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
      const currentPos = getSafeTuple3(currentItem.position, [
        0,
        substrateTop,
        0,
      ]);

      if (isAirPumpEquipment(currentItem)) {
        const clampedX = Math.max(
          -width / 2 - 1.25,
          Math.min(-width / 2 - 0.35, targetX)
        );
        const clampedZ = Math.max(-depth / 2, Math.min(depth / 2, targetZ));
        updateEquipmentTransform(currentDraggingId, [
          clampedX,
          -height / 2,
          clampedZ,
        ]);
        return;
      }

      const [clampedX, clampedY, clampedZ] = clampInternalPosition(currentItem, [
        targetX,
        currentPos[1],
        targetZ,
      ]);
      updateEquipmentTransform(currentDraggingId, [
        clampedX,
        clampedY,
        clampedZ,
      ]);
    };

    const handleWindowPointerUp = () => {
      stopDragging();
    };

    window.addEventListener('pointermove', handleWindowPointerMove);
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);
    return () => {
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerUp);
    };
  }, [
    draggingId,
    camera,
    gl,
    width,
    height,
    depth,
    minX,
    maxX,
    minZ,
    maxZ,
    substrateTop,
    waterTop,
    updateEquipmentTransform,
  ]);

  useEffect(() => {
    return () => {
      document.body.style.cursor = 'auto';
    };
  }, []);

  const handlePointerDown = (
    e: ThreeEvent<PointerEvent>,
    item: PlacedEquipment
  ) => {
    e.stopPropagation();
    selectEquipment(item.instanceId);
    if (isLightingEquipment(item)) return;
    const pos = getSafeTuple3(item.position, [0, substrateTop, 0]);
    const currentVec = new THREE.Vector3(pos[0], pos[1], pos[2]);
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
    draggingIdRef.current = item.instanceId;
    activeItemRef.current = item;
    setDraggingId(item.instanceId);
    onDragStateChange(true);
    document.body.style.cursor = 'grabbing';
  };

  const renderEquipmentModel = (
    item: PlacedEquipment,
    lightSlotIndex: number
  ) => {
    const sub = getSubCategory(item);
    const normalizedItem = toPlacedEquipment(item);
    const sceneItem = toSceneItem(normalizedItem);
    if (isLightingEquipment(normalizedItem)) {
      const spectrum = (
        normalizedItem.product?.light_spectrum || 'beyaz'
      ).toLowerCase();
      const commonProps = {
        lengthCm: normalizedItem.product?.length_cm || 50,
        tankWidth: width,
        tankHeight: height,
        kelvin: normalizedItem.product?.kelvin || 6500,
        lumen: normalizedItem.product?.lumen || 1200,
        lightHours: typeof lightHours === 'number' ? lightHours : 8,
        slotIndex: lightSlotIndex,
      };
      if (
        spectrum === 'uc-renk' ||
        spectrum === '3-renk' ||
        spectrum === 'rgb'
      ) {
        return <UcRenkIsikMesh {...commonProps} />;
      }
      if (spectrum === 'beyaz-mavi' || spectrum === 'mavi') {
        return <BeyazMaviIsikMesh {...commonProps} />;
      }
      return <BeyazIsikMesh {...commonProps} />;
    }
    if (isAirPumpEquipment(normalizedItem)) {
      return <HavaMotoruMesh item={normalizedItem} isActive={true} />;
    }
    if (isMotorizedFilterEquipment(normalizedItem)) {
      const airDriven = normalizedItem.product
        ? isAirDrivenDevice(normalizedItem.product)
        : false;
      const isConnected =
        !airDriven || connectedAirInstanceIds.has(normalizedItem.instanceId);
      return (
        <FiltreEkipmanMesh
          item={sceneItem}
          waterSurfaceY={waterTop}
          tankHeight={height}
          isConnected={isConnected}
        />
      );
    }
    if (sub === 'hava-taslari' || sub === 'hava-tasi') {
      return <HavaTasiMesh item={normalizedItem} />;
    }
    const slug = (normalizedItem.product?.slug || '').toLowerCase();
    const name = (normalizedItem.product?.name || '').toLowerCase();
    if (
      sub === 'isiticilar' ||
      sub === 'isitici' ||
      slug.includes('isitici') ||
      name.includes('ısıtıcı')
    ) {
      const match = name.match(/(\d+)\s*w/i) || slug.match(/(\d+)w/i);
      const wattage = match ? parseInt(match[1], 10) : 100;
      return (
        <IsiticiMesh
          wattage={wattage}
          isSelected={selectedEquipmentId === normalizedItem.instanceId}
        />
      );
    }
    return null;
  };

  let lightCounter = 0;

  return (
    <group name="draggable-equipments-group">
      {safeItems.map((rawItem) => {
        if (!rawItem || !rawItem.instanceId) return null;
        const item = toPlacedEquipment(rawItem);
        const isSelected = selectedEquipmentId === item.instanceId;
        const isLight = isLightingEquipment(item);
        const lightSlotIndex = isLight ? lightCounter++ : 0;
        const renderPos: [number, number, number] = isLight
          ? ZERO_VEC3
          : getSafeTuple3(item.position, [0, substrateTop, 0]);
        const renderRot = getSafeTuple3(item.rotation, [
          0,
          item.rotationY,
          0,
        ]);
        return (
          <group
            key={item.instanceId}
            position={renderPos}
            rotation={renderRot}
            onPointerDown={(e) => handlePointerDown(e, item)}
            onPointerOver={(e) => {
              e.stopPropagation();
              if (!isLight && !draggingIdRef.current) {
                document.body.style.cursor = 'grab';
              }
              if (item.product) {
                onHoverObject?.({
                  product: item.product,
                  x: e.clientX,
                  y: e.clientY,
                });
              }
            }}
            onPointerOut={() => {
              if (!draggingIdRef.current) {
                document.body.style.cursor = 'auto';
              }
              onHoverObject?.(null);
            }}
          >
            {renderEquipmentModel(item, lightSlotIndex)}
            {isSelected && !isLight && (
              <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <ringGeometry args={[0.24, 0.3, 32]} />
                <meshBasicMaterial color="#38bdf8" side={THREE.DoubleSide} />
              </mesh>
            )}
          </group>
        );
      })}
      <EquipmentConnectionsAndBubbles
        items={toSceneItems(safeItems)}
        tankBounds={tankBounds}
      />
    </group>
  );
}

export default DraggableEquipment;