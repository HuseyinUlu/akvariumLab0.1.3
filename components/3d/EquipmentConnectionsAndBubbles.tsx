'use client';

import React, { useMemo, useRef, useEffect } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { PlacedSceneItem, TankBounds } from '@/types/aquarium';
import {
  getAirPumpOutletCount,
  isAirDrivenDevice,
} from '@/lib/simulation/ecosystemEngine';

interface EquipmentConnectionsAndBubblesProps {
  items: PlacedSceneItem[];
  tankBounds: TankBounds;
}

interface BubbleParticle {
  originX: number;
  originY: number;
  originZ: number;
  x: number;
  y: number;
  z: number;
  speed: number;
  wobblePhase: number;
  wobbleFreq: number;
  scale: number;
}

const _dummy = new THREE.Object3D();
const MAX_BUBBLES = 240;

export function EquipmentConnectionsAndBubbles({
  items,
  tankBounds,
}: EquipmentConnectionsAndBubblesProps) {
  const instancedBubblesRef = useRef<THREE.InstancedMesh>(null);

  const { airPumps, airDrivenTargets, motorizedFilters } = useMemo(() => {
    const pumps = items.filter((i) => i.product.sub_category === 'hava-motorlari');
    const airTargets = items.filter((i) => isAirDrivenDevice(i.product));
    const motorized = items.filter((i) => {
      if (isAirDrivenDevice(i.product)) return false;
      const sub = (i.product.sub_category || '').toLowerCase();
      const slug = (i.product.slug || '').toLowerCase();
      return (
        sub === 'filtreler' ||
        sub === 'ic-filtreler' ||
        slug.includes('ic-filtre') ||
        slug.includes('selale') ||
        slug.includes('kafa')
      );
    });
    return {
      airPumps: pumps,
      airDrivenTargets: airTargets,
      motorizedFilters: motorized,
    };
  }, [items]);

  const outletSlots = useMemo(() => {
    const slots: THREE.Vector3[] = [];
    for (const pump of airPumps) {
      const outlets = getAirPumpOutletCount(pump.product);
      const baseX = (pump.position?.[0] ?? -tankBounds.width / 2 - 0.78) + 0.18;
      const baseY = (pump.position?.[1] ?? -tankBounds.height / 2) + 0.14;
      const baseZ = pump.position?.[2] ?? 0;

      if (outlets >= 2) {
        for (let k = 0; k < outlets; k++) {
          const offsetZ = k === 0 ? -0.085 : k === 1 ? 0.085 : (k - 1) * 0.08;
          slots.push(new THREE.Vector3(baseX, baseY, baseZ + offsetZ));
        }
      } else {
        slots.push(new THREE.Vector3(baseX, baseY, baseZ));
      }
    }
    return slots;
  }, [airPumps, tankBounds.width, tankBounds.height]);

  const connectedAirTargets = useMemo(
    () => airDrivenTargets.slice(0, outletSlots.length),
    [airDrivenTargets, outletSlots.length]
  );

  const tubeGeometries = useMemo(() => {
    if (outletSlots.length === 0 || connectedAirTargets.length === 0) return [];

    return connectedAirTargets.map((aerator, idx) => {
      const pumpPos = outletSlots[idx];
      const targetPos = new THREE.Vector3(
        aerator.position?.[0] ?? 0,
        (aerator.position?.[1] ?? tankBounds.substrateTop) + 0.18,
        aerator.position?.[2] ?? 0
      );

      const rimY = tankBounds.height / 2 + 0.08;
      const rimX = -tankBounds.width / 2;

      const curve = new THREE.CatmullRomCurve3([
        pumpPos,
        new THREE.Vector3(pumpPos.x + 0.25, rimY * 0.4, pumpPos.z),
        new THREE.Vector3(rimX, rimY, THREE.MathUtils.lerp(pumpPos.z, targetPos.z, 0.5)),
        new THREE.Vector3(targetPos.x, rimY - 0.15, targetPos.z),
        targetPos,
      ]);

      return new THREE.TubeGeometry(curve, 36, 0.012, 8, false);
    });
  }, [outletSlots, connectedAirTargets, tankBounds]);

  useEffect(() => {
    return () => {
      tubeGeometries.forEach((geo) => geo.dispose());
    };
  }, [tubeGeometries]);

  const hoseMaterial = useMemo(
    () =>
      new THREE.MeshLambertMaterial({
        color: '#cbd5e1',
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    []
  );

  const bubbleParticles = useMemo<BubbleParticle[]>(() => {
    const activeAerators = [...connectedAirTargets, ...motorizedFilters];
    if (activeAerators.length === 0) return [];

    const perSource = Math.floor(MAX_BUBBLES / activeAerators.length);
    const list: BubbleParticle[] = [];

    activeAerators.forEach((src) => {
      const ox = src.position?.[0] ?? 0;
      const isMotorFilter = !isAirDrivenDevice(src.product);
      const oy =
        (src.position?.[1] ?? tankBounds.substrateTop) +
        (isMotorFilter ? 0.72 : 0.25);
      const oz = src.position?.[2] ?? 0;

      for (let i = 0; i < perSource; i++) {
        const startY = THREE.MathUtils.lerp(
          oy,
          Math.max(oy + 0.1, tankBounds.waterTop),
          Math.random()
        );
        list.push({
          originX: ox,
          originY: oy,
          originZ: oz,
          x: ox + (Math.random() - 0.5) * 0.12,
          y: startY,
          z: oz + (Math.random() - 0.5) * 0.12,
          speed: 0.75 + Math.random() * 0.55,
          wobblePhase: Math.random() * Math.PI * 2,
          wobbleFreq: 3.5 + Math.random() * 2.5,
          scale: 0.014 + Math.random() * 0.014,
        });
      }
    });

    return list;
  }, [connectedAirTargets, motorizedFilters, tankBounds]);

  useFrame((state, delta) => {
    const mesh = instancedBubblesRef.current;
    if (!mesh || bubbleParticles.length === 0) return;

    const clampedDelta = Math.min(delta, 0.05);
    const elapsed = state.clock.elapsedTime;
    const waterSurface = tankBounds.waterTop;

    for (let i = 0; i < bubbleParticles.length; i++) {
      const p = bubbleParticles[i];
      p.y += p.speed * clampedDelta;

      if (p.y >= waterSurface) {
        p.y = p.originY;
        p.x = p.originX + (Math.random() - 0.5) * 0.1;
        p.z = p.originZ + (Math.random() - 0.5) * 0.1;
      }

      const wobbleX = Math.sin(elapsed * p.wobbleFreq + p.wobblePhase) * 0.025;
      const wobbleZ = Math.cos(elapsed * p.wobbleFreq + p.wobblePhase) * 0.025;

      _dummy.position.set(p.x + wobbleX, p.y, p.z + wobbleZ);
      _dummy.scale.setScalar(p.scale);
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
    }

    mesh.instanceMatrix.needsUpdate = true;
  });

  useEffect(() => {
    return () => {
      hoseMaterial.dispose();
    };
  }, [hoseMaterial]);

  return (
    <group name="equipment-connections-and-bubbles">
      {tubeGeometries.map((geo, idx) => (
        <mesh
          key={idx}
          geometry={geo}
          material={hoseMaterial}
          raycast={() => null}
        />
      ))}

      {bubbleParticles.length > 0 && (
        <instancedMesh
          ref={instancedBubblesRef}
          args={[undefined, undefined, bubbleParticles.length]}
          frustumCulled={false}
          raycast={() => null}
        >
          <sphereGeometry args={[1, 8, 8]} />
          <meshBasicMaterial
            color="#e0f2fe"
            transparent
            opacity={0.62}
            depthWrite={false}
          />
        </instancedMesh>
      )}
    </group>
  );
}