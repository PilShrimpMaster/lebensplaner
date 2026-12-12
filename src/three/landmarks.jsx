// Bekannte Orte in Miami und deine Wohnung.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { w } from './world3d.js';
import { reservedCenter, WHEEL, CLINIC, beachAt } from './cityplan.js';
import { windowMaterial } from './shared.jsx';

const B0 = 0.6;
const Box = ({ p, s, c, m, ...rest }) => <mesh position={p} material={m} {...rest}><boxGeometry args={s} />{!m && <meshStandardMaterial color={c} />}</mesh>;

function useNightMat(make, night) {
  const m = useMemo(make, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (m.userData.uniforms) m.userData.uniforms.uNight.value = night; }, [m, night]);
  return m;
}

/* ---------- Freedom Tower (Downtown) ---------- */
function FreedomTower({ night }) {
  const [x, z] = reservedCenter('freedom');
  const mat = useNightMat(() => { const m = windowMaterial([3.4, 3.2]); m.color.set('#f1e4c8'); return m; }, night);
  return (
    <group position={[x, B0, z]}>
      <Box p={[0, 0.035, 0]} s={[1.4, 0.07, 1.4]} c="#6fbf73" />
      <Box p={[0, 0.5, 0.1]} s={[1.0, 1.0, 0.9]} m={mat} castShadow />
      <Box p={[0, 1.02, 0.1]} s={[1.04, 0.05, 0.94]} c="#c8553d" />
      <Box p={[0, 2.3, 0]} s={[0.5, 2.6, 0.5]} m={mat} castShadow />
      <Box p={[0, 3.62, 0]} s={[0.56, 0.06, 0.56]} c="#ffffff" />
      <Box p={[0, 3.9, 0]} s={[0.4, 0.5, 0.4]} m={mat} />
      <mesh position={[0, 4.3, 0]}><cylinderGeometry args={[0.16, 0.18, 0.3, 12]} /><meshStandardMaterial color="#f8f1e0" /></mesh>
      <mesh position={[0, 4.45, 0]}><sphereGeometry args={[0.17, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#c8553d" /></mesh>
      <mesh position={[0, 4.7, 0]}><cylinderGeometry args={[0.02, 0.04, 0.2, 6]} /><meshStandardMaterial color="#facc15" emissive="#facc15" emissiveIntensity={night * 2} /></mesh>
    </group>
  );
}

/* ---------- Riesenrad am Bayfront ---------- */
function FerrisWheel({ night }) {
  const [x, z] = w(...WHEEL);
  const wheel = useRef();
  const light = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  useEffect(() => { light.color.set(night > 0.4 ? '#ff3d8b' : '#ffffff').multiplyScalar(0.8 + night * 2); }, [night, light]);
  useFrame((_, dt) => { if (wheel.current) wheel.current.rotation.z += dt * 0.15; });
  const R = 1.0, hub = 1.35;
  return (
    <group position={[x, B0, z]} rotation={[0, Math.PI / 2, 0]}>
      {[-0.28, 0.28].map(oz => (
        <group key={oz} position={[0, 0, oz]}>
          <Box p={[-0.35, hub / 2, 0]} s={[0.05, hub + 0.1, 0.05]} c="#e5e7eb" rotation={[0, 0, -0.25]} />
          <Box p={[0.35, hub / 2, 0]} s={[0.05, hub + 0.1, 0.05]} c="#e5e7eb" rotation={[0, 0, 0.25]} />
        </group>
      ))}
      <Box p={[0, hub, 0]} s={[0.06, 0.06, 0.62]} c="#9ca3af" />
      <group ref={wheel} position={[0, hub, 0]}>
        <mesh material={light}><torusGeometry args={[R, 0.03, 6, 40]} /></mesh>
        {Array.from({ length: 8 }, (_, i) => <Box key={'s' + i} p={[0, 0, 0]} s={[2 * R, 0.02, 0.02]} c="#e5e7eb" rotation={[0, 0, (i * Math.PI) / 8]} />)}
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return <Box key={'g' + i} p={[Math.cos(a) * R, Math.sin(a) * R, 0]} s={[0.12, 0.1, 0.12]} c={['#35e0ff', '#ff3d8b', '#ffd166'][i % 3]} />;
        })}
      </group>
    </group>
  );
}

/* ---------- Domino-Park in Little Havana ---------- */
function DominoPark() {
  const [x, z] = reservedCenter('domino');
  return (
    <group position={[x, B0, z]}>
      <Box p={[0, 0.035, 0]} s={[1.4, 0.07, 1.4]} c="#e7d7c1" />
      {[[-0.4, -0.3], [0.4, -0.3], [-0.4, 0.3], [0.4, 0.3]].map(([a, b], i) => <Box key={i} p={[a, 0.3, b]} s={[0.04, 0.5, 0.04]} c="#ffffff" />)}
      {Array.from({ length: 6 }, (_, i) => <Box key={'r' + i} p={[0, 0.56, -0.3 + i * 0.12]} s={[0.9, 0.03, 0.05]} c="#ffffff" />)}
      {[[-0.18, -0.12], [0.18, -0.12], [-0.18, 0.15], [0.18, 0.15]].map(([a, b], i) => (
        <group key={'t' + i} position={[a, 0.07, b]}>
          <Box p={[0, 0.1, 0]} s={[0.14, 0.02, 0.14]} c="#2a9d8f" />
          <Box p={[0, 0.05, 0]} s={[0.03, 0.1, 0.03]} c="#6b4f32" />
          {[[-0.1, 0], [0.1, 0]].map(([sx, sz], j) => <Box key={j} p={[sx, 0.04, sz]} s={[0.05, 0.06, 0.05]} c="#6b4f32" />)}
        </group>
      ))}
      <Box p={[0, 0.3, -0.62]} s={[1.2, 0.5, 0.06]} c="#ffd166" />
      <Box p={[-0.3, 0.3, -0.585]} s={[0.4, 0.4, 0.02]} c="#e63946" />
      <Box p={[0.25, 0.3, -0.585]} s={[0.35, 0.35, 0.02]} c="#2a9d8f" />
      {/* Kaffee-Fenster */}
      <Box p={[0.5, 0.25, 0.5]} s={[0.3, 0.4, 0.3]} c="#fef3c7" />
      <Box p={[0.5, 0.42, 0.67]} s={[0.34, 0.03, 0.1]} c="#e63946" />
    </group>
  );
}

/* ---------- Rettungsschwimmer-Türme am Strand ---------- */
const HUT = ['#ff3d8b', '#35e0ff', '#ffd166', '#06d6a0', '#b46cff', '#f4a261'];
function LifeguardTowers() {
  const spots = useMemo(() => [-40, 0, 32, 64, 96, 128, 160].map(y => w(beachAt(y, 0.93), y)), []);
  return spots.map(([x, z], i) => (
    <group key={i} position={[x, B0, z]}>
      {[[-0.08, -0.08], [0.08, -0.08], [-0.08, 0.08], [0.08, 0.08]].map(([a, b], j) => <Box key={j} p={[a, 0.12, b]} s={[0.02, 0.24, 0.02]} c="#e5e7eb" />)}
      <Box p={[0, 0.34, 0]} s={[0.26, 0.2, 0.24]} c={HUT[i % HUT.length]} />
      <Box p={[0, 0.46, 0]} s={[0.32, 0.03, 0.3]} c="#ffffff" />
      <Box p={[-0.2, 0.14, 0]} s={[0.24, 0.02, 0.08]} c="#e5e7eb" rotation={[0, 0, -0.9]} />
    </group>
  ));
}

/* ---------- Klinik auf Key Biscayne ---------- */
function Clinic({ night }) {
  const [x, z] = w(...CLINIC);
  const mat = useNightMat(() => { const m = windowMaterial([3.4, 3]); m.color.set('#f8fafc'); return m; }, night);
  return (
    <group position={[x, B0, z]}>
      <Box p={[0, 0.25, 0]} s={[0.6, 0.5, 0.5]} m={mat} castShadow />
      <Box p={[0, 0.51, 0]} s={[0.64, 0.03, 0.54]} c="#35e0ff" />
      <Box p={[0, 0.535, 0]} s={[0.3, 0.02, 0.08]} c="#e63946" />
      <Box p={[0, 0.535, 0]} s={[0.08, 0.02, 0.3]} c="#e63946" />
      <Box p={[0.31, 0.12, 0]} s={[0.02, 0.22, 0.2]} c="#1e3a8a" />
    </group>
  );
}

export function Landmarks({ night }) {
  return (
    <>
      <Clinic night={night} />
      <FreedomTower night={night} />
      <FerrisWheel night={night} />
      <DominoPark />
      <LifeguardTowers />
    </>
  );
}

/* ---------- Deine Wohnung: zweistöckiges Apartmenthaus mit Außentreppe ---------- */
export function HomeApartment({ night }) {
  const [x, z] = reservedCenter('home');
  const wall = useNightMat(() => { const m = windowMaterial([3.4, 2.6]); m.color.set('#f6c1a6'); return m; }, night);
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  useEffect(() => { lamp.color.set('#ffd38a').multiplyScalar(0.4 + night * 2.4); }, [night, lamp]);
  return (
    <group position={[x, B0, z]}>
      <Box p={[0, 0.03, 0]} s={[1.4, 0.06, 1.4]} c="#7cc47f" />
      <Box p={[0.2, 0.031, 0.42]} s={[0.5, 0.065, 0.5]} c="#9ca3af" />
      {/* Haus */}
      <Box p={[-0.15, 0.42, -0.2]} s={[1.0, 0.84, 0.7]} m={wall} castShadow />
      <Box p={[-0.15, 0.43, 0.155]} s={[1.02, 0.03, 0.04]} c="#ffffff" />
      <Box p={[-0.15, 0.86, -0.2]} s={[1.06, 0.05, 0.76]} c="#ffffff" />
      {/* Laubengang oben mit Geländer */}
      <Box p={[-0.15, 0.43, 0.24]} s={[1.0, 0.03, 0.18]} c="#f8fafc" />
      <Box p={[-0.15, 0.53, 0.33]} s={[1.0, 0.02, 0.02]} c="#ffffff" />
      {[-0.6, -0.35, -0.1, 0.15, 0.3].map(px => <Box key={px} p={[px, 0.48, 0.33]} s={[0.015, 0.1, 0.015]} c="#ffffff" />)}
      {/* Außentreppe */}
      <Box p={[0.5, 0.22, 0.24]} s={[0.5, 0.03, 0.16]} c="#f8fafc" rotation={[0, 0, 0.75]} />
      {/* Türen */}
      <Box p={[-0.45, 0.16, 0.152]} s={[0.14, 0.26, 0.01]} c="#1e3a8a" />
      <Box p={[0.05, 0.16, 0.152]} s={[0.14, 0.26, 0.01]} c="#1e3a8a" />
      <Box p={[-0.2, 0.6, 0.152]} s={[0.14, 0.26, 0.01]} c="#1e3a8a" />
      <Box p={[-0.2, 0.76, 0.16]} s={[0.05, 0.03, 0.03]} m={lamp} />
      {/* Auto auf dem Stellplatz */}
      <group position={[0.2, 0.07, 0.42]}>
        <Box p={[0, 0.06, 0]} s={[0.22, 0.1, 0.4]} c="#1f2937" />
        <Box p={[0, 0.14, -0.03]} s={[0.2, 0.08, 0.24]} c="#334155" />
      </group>
    </group>
  );
}
