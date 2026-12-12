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

/* ---------- Freizeit an der Promenade von Miami Beach: Holzdeck, Beachvolleyball, Kioske, Bänke ---------- */
function Leisure({ night }) {
  const at = (x, y) => w(x, y);
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  useEffect(() => { lamp.color.set('#fff3c4').multiplyScalar(0.5 + night * 2.4); }, [night, lamp]);
  const [dx, dz] = at(WHEEL[0] - 0.5, WHEEL[1]);
  const [vx, vz] = at(344.5, -88.5);
  const kiosks = [[338.6, -93, '#ff8fab', '#ffd166'], [338.6, -87, '#35e0ff', '#ffffff'], [338.6, -106, '#ffd166', '#e63946']];
  const benches = [-110, -104, -96, -90, -84].map(y => at(336.9, y));
  return (
    <group>
      {/* Holzdeck unter dem Riesenrad, verbunden mit der Uferstraße */}
      <Box p={[dx, B0 + 0.06, dz]} s={[0.95, 0.03, 2.3]} c="#b08a5a" receiveShadow />
      <Box p={[dx - 0.62, B0 + 0.06, dz]} s={[0.4, 0.028, 0.5]} c="#b08a5a" receiveShadow />
      {[-1.1, 1.1].map(o => <Box key={o} p={[dx + 0.42, B0 + 0.12, dz + o * 0.95]} s={[0.04, 0.1, 0.04]} c="#7a5a3a" />)}
      {/* Beachvolleyball-Feld */}
      <group position={[vx, B0 + 0.055, vz]}>
        <Box p={[0, 0, 0]} s={[0.46, 0.012, 0.86]} c="#f6e3b0" receiveShadow />
        {[[0, -0.42, 0.46, 0.012], [0, 0.42, 0.46, 0.012], [-0.225, 0, 0.012, 0.86], [0.225, 0, 0.012, 0.86]].map(([x, z, sx, sz], i) => <Box key={i} p={[x, 0.008, z]} s={[sx, 0.004, sz]} c="#1d4ed8" />)}
        {[-0.26, 0.26].map(x => <Box key={x} p={[x, 0.1, 0]} s={[0.015, 0.2, 0.015]} c="#e5e7eb" />)}
        <Box p={[0, 0.16, 0]} s={[0.52, 0.06, 0.004]} c="#f8fafc" />
        <mesh position={[0.1, 0.05, 0.2]}><sphereGeometry args={[0.025, 8, 6]} /><meshStandardMaterial color="#facc15" /></mesh>
      </group>
      {/* Kioske mit gestreiftem Dach */}
      {kiosks.map(([x, y, c1, c2], i) => { const [kx, kz] = at(x, y); return (
        <group key={i} position={[kx, B0 + 0.05, kz]}>
          <Box p={[0, 0.1, 0]} s={[0.24, 0.2, 0.2]} c="#ffffff" castShadow />
          <Box p={[-0.121, 0.11, 0]} s={[0.004, 0.08, 0.15]} c="#1f2937" />
          <Box p={[-0.04, 0.24, 0]} s={[0.36, 0.025, 0.26]} c={c1} rotation={[0, 0, 0.18]} castShadow />
          <Box p={[-0.04, 0.255, 0]} s={[0.36, 0.006, 0.08]} c={c2} rotation={[0, 0, 0.18]} />
          <Box p={[0.02, 0.32, 0]} s={[0.12, 0.05, 0.01]} c={c1} m={i === 1 ? lamp : undefined} />
          {[-0.08, 0.08].map(o => <Box key={o} p={[-0.2, 0.04, o]} s={[0.05, 0.08, 0.05]} c="#94a3b8" />)}
        </group>
      ); })}
      {/* Bänke und Laternen an der Promenade */}
      {benches.map(([bx, bz], i) => (
        <group key={i} position={[bx, B0 + 0.05, bz]}>
          <Box p={[0, 0.04, 0]} s={[0.05, 0.015, 0.16]} c="#8b5e3c" />
          <Box p={[0.025, 0.07, 0]} s={[0.01, 0.05, 0.16]} c="#8b5e3c" />
          <Box p={[0, 0.25, 0.14]} s={[0.015, 0.5, 0.015]} c="#334155" />
          <Box p={[0, 0.5, 0.14]} s={[0.05, 0.03, 0.05]} c="#fff3c4" m={lamp} />
        </group>
      ))}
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
      <Leisure night={night} />
      <DominoPark />
      <LifeguardTowers />
      <GirlfriendHouse night={night} />
      <Stadium night={night} />
    </>
  );
}

/* ---------- Fußballplatz (Sport) mit Tribüne und Flutlicht ---------- */
function Stadium({ night }) {
  const [x, z] = reservedCenter('stadium');
  const W = 2.5, D = 1.12, line = '#f8fafc', Y = 0.072;
  const L = ({ p, s }) => <Box p={[p[0], Y, p[1]]} s={[s[0], 0.004, s[1]]} c={line} />;
  // etwas gestaucht und nach Süden versetzt, damit die Tribüne nicht auf die Straße ragt
  return (
    <group position={[x, B0, z + 0.1]} scale={[1, 1, 0.86]}>
      <Box p={[0, 0.03, 0]} s={[3.1, 0.06, 1.48]} c="#5aa95e" receiveShadow />
      {Array.from({ length: 10 }, (_, k) => <Box key={k} p={[-W / 2 + W / 20 + k * W / 10, 0.066, 0.12]} s={[W / 10, 0.006, D]} c={k % 2 ? '#3f9a4a' : '#4caf56'} />)}
      <L p={[0, 0.12 - D / 2]} s={[W, 0.018]} /><L p={[0, 0.12 + D / 2]} s={[W, 0.018]} />
      <L p={[-W / 2, 0.12]} s={[0.018, D]} /><L p={[W / 2, 0.12]} s={[0.018, D]} /><L p={[0, 0.12]} s={[0.018, D]} />
      <mesh position={[0, Y + 0.001, 0.12]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.16, 0.178, 32]} /><meshBasicMaterial color={line} /></mesh>
      {[-1, 1].map(sd => <group key={sd}>
        <L p={[sd * (W / 2 - 0.2), 0.12 - 0.3]} s={[0.4, 0.016]} /><L p={[sd * (W / 2 - 0.2), 0.12 + 0.3]} s={[0.4, 0.016]} /><L p={[sd * (W / 2 - 0.4), 0.12]} s={[0.016, 0.6]} />
        <Box p={[sd * (W / 2 + 0.03), 0.13, 0.12 - 0.13]} s={[0.012, 0.13, 0.012]} c="#ffffff" />
        <Box p={[sd * (W / 2 + 0.03), 0.13, 0.12 + 0.13]} s={[0.012, 0.13, 0.012]} c="#ffffff" />
        <Box p={[sd * (W / 2 + 0.03), 0.195, 0.12]} s={[0.012, 0.012, 0.27]} c="#ffffff" />
        <Box p={[sd * (W / 2 + 0.07), 0.13, 0.12]} s={[0.06, 0.12, 0.26]} c="#e5e7eb" />
      </group>)}
      {/* Tribüne an der Nordseite */}
      {[0, 1, 2].map(k => <Box key={k} p={[0, 0.07 + k * 0.06, -0.6 - k * 0.05]} s={[2.6, 0.06 + k * 0.06, 0.08]} c={k % 2 ? '#e11d48' : '#2563eb'} castShadow />)}
      <Box p={[0, 0.3, -0.75]} s={[2.7, 0.03, 0.28]} c="#e5e7eb" />
      {/* Flutlichtmasten */}
      {[[-1.45, -0.6], [1.45, -0.6], [-1.45, 0.75], [1.45, 0.75]].map(([px, pz]) => <group key={px + '' + pz}>
        <Box p={[px, 0.45, pz]} s={[0.03, 0.9, 0.03]} c="#94a3b8" />
        <mesh position={[px, 0.92, pz]}><boxGeometry args={[0.16, 0.08, 0.04]} /><meshBasicMaterial color={night > 0.3 ? '#fffbe6' : '#cbd5e1'} toneMapped={false} /></mesh>
      </group>)}
    </group>
  );
}

/* ---------- Haus deiner Freundin (nach Fotos): rosa Bungalow im spanischen Stil ---------- */
/** Dreieckiger Giebelkörper: Spannweite d (quer), Höhe h, Länge L entlang x */
function prismGeo(d, h, L) {
  const sh = new THREE.Shape(); sh.moveTo(-d / 2, 0); sh.lineTo(d / 2, 0); sh.lineTo(0, h); sh.lineTo(-d / 2, 0);
  const g = new THREE.ExtrudeGeometry(sh, { depth: L, bevelEnabled: false }); g.translate(0, 0, -L / 2); g.rotateY(Math.PI / 2); return g;
}
/** Satteldach aus zwei Ziegelflächen, First entlang x */
function TileRoof({ p, L, d, h, rotY = 0, wall }) {
  const half = d / 2 + 0.05, slope = Math.hypot(half, h), ang = Math.atan2(h, half);
  const fill = useMemo(() => prismGeo(d, h, L), [d, h, L]);
  return (
    <group position={p} rotation={[0, rotY, 0]}>
      <mesh geometry={fill}><meshStandardMaterial color={wall} /></mesh>
      {[-1, 1].map(sd => (
        <mesh key={sd} position={[0, h / 2 + 0.012, sd * half / 2]} rotation={[sd * ang, 0, 0]} castShadow>
          <boxGeometry args={[L + 0.08, 0.025, slope]} /><meshStandardMaterial color="#b4533a" flatShading />
        </mesh>
      ))}
      <mesh position={[0, h + 0.014, 0]}><boxGeometry args={[L + 0.08, 0.02, 0.03]} /><meshStandardMaterial color="#9a4330" /></mesh>
    </group>
  );
}
function GirlfriendHouse({ night }) {
  const [x, z] = reservedCenter('freundin');
  const wall = '#f3aca2', green = '#7fa88a';
  const glass = useMemo(() => new THREE.MeshStandardMaterial({ color: '#1f2937', emissive: '#ffcf7a', emissiveIntensity: 0 }), []);
  useEffect(() => { glass.emissiveIntensity = night * 0.9; }, [night, glass]);
  return (
    <group position={[x, B0, z]}>
      <Box p={[0, 0.03, 0]} s={[1.4, 0.06, 1.4]} c="#6cc070" receiveShadow />
      <Box p={[-0.56, 0.065, 0.1]} s={[0.24, 0.012, 1.2]} c="#cfd2d6" />
      {/* Hauptteil mit flachem Satteldach */}
      <Box p={[0.1, 0.15, -0.15]} s={[0.8, 0.3, 0.6]} c={wall} castShadow />
      <TileRoof p={[0.1, 0.3, -0.15]} L={0.8} d={0.6} h={0.14} wall={wall} />
      {/* Giebel-Vorbau mit großem Bogenfenster */}
      <Box p={[-0.175, 0.17, 0.01]} s={[0.45, 0.34, 0.62]} c={wall} castShadow />
      <TileRoof p={[-0.175, 0.34, 0.01]} L={0.62} d={0.45} h={0.17} rotY={Math.PI / 2} wall={wall} />
      <Box p={[-0.43, 0.32, 0.12]} s={[0.08, 0.62, 0.1]} c={wall} />
      <Box p={[-0.175, 0.15, 0.322]} s={[0.3, 0.24, 0.004]} c="#d4a017" />
      <Box p={[-0.175, 0.15, 0.324]} s={[0.28, 0.22, 0.004]} c="#1e40af" />
      <Box p={[-0.175, 0.15, 0.326]} s={[0.25, 0.2, 0.004]} c={green} />
      <mesh position={[-0.175, 0.255, 0.322]}><circleGeometry args={[0.15, 18, 0, Math.PI]} /><meshStandardMaterial color="#d4a017" /></mesh>
      <mesh position={[-0.175, 0.255, 0.324]}><circleGeometry args={[0.14, 18, 0, Math.PI]} /><meshStandardMaterial color="#1e40af" /></mesh>
      <mesh position={[-0.175, 0.255, 0.326]}><circleGeometry args={[0.125, 18, 0, Math.PI]} /><meshStandardMaterial color={green} /></mesh>
      <mesh position={[-0.175, 0.255, 0.328]} material={glass}><circleGeometry args={[0.105, 18, 0, Math.PI]} /></mesh>
      <mesh position={[-0.175, 0.15, 0.328]} material={glass}><boxGeometry args={[0.21, 0.17, 0.004]} /></mesh>
      {[-0.25, -0.1].map(px => <Box key={px} p={[px, 0.15, 0.331]} s={[0.012, 0.2, 0.004]} c={green} />)}
      {/* Tür, Fenster und Hofmauer mit grünem Tor */}
      <Box p={[0.27, 0.1, 0.152]} s={[0.09, 0.19, 0.006]} c={green} />
      <Box p={[0.42, 0.14, 0.152]} s={[0.1, 0.1, 0.006]} c={green} />
      <Box p={[0.42, 0.14, 0.156]} s={[0.08, 0.08, 0.004]} m={glass} />
      <Box p={[0.12, 0.06, 0.33]} s={[0.18, 0.12, 0.04]} c={wall} />
      <Box p={[0.43, 0.06, 0.33]} s={[0.16, 0.12, 0.04]} c={wall} />
      <Box p={[0.49, 0.06, 0.24]} s={[0.04, 0.12, 0.18]} c={wall} />
      <Box p={[0.06, 0.06, 0.24]} s={[0.04, 0.12, 0.18]} c={wall} />
      <Box p={[0.28, 0.06, 0.33]} s={[0.14, 0.11, 0.012]} c={green} />
      {[0.1, 0.4, 0.47].map(px => <group key={px} position={[px, 0.12, 0.33]}>
        <mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.018, 0.013, 0.035, 8]} /><meshStandardMaterial color="#2bb3a3" /></mesh>
        <mesh position={[0, 0.055, 0]}><sphereGeometry args={[0.025, 8, 6]} /><meshStandardMaterial color={px === 0.4 ? '#e11d48' : '#3f8f3a'} /></mesh>
      </group>)}
      {/* Blumenbeet mit Ziegelkante, Korbsessel */}
      <Box p={[-0.175, 0.07, 0.4]} s={[0.46, 0.025, 0.1]} c="#a2553f" />
      {[-0.36, -0.29, -0.22, -0.15, -0.08, -0.01].map((px, k) => <mesh key={px} position={[px, 0.1, 0.4]}><sphereGeometry args={[0.028, 7, 5]} /><meshStandardMaterial color={k % 2 ? '#ef4444' : '#3f8f3a'} /></mesh>)}
      {[0.16, 0.4].map(px => <Box key={px} p={[px, 0.09, 0.4]} s={[0.06, 0.06, 0.06]} c="#3b2f2a" />)}
      {/* Straßenlaterne und Wetterfahne */}
      <Box p={[0.6, 0.3, 0.62]} s={[0.025, 0.6, 0.025]} c="#3f4a5a" />
      <mesh position={[0.6, 0.63, 0.62]}><sphereGeometry args={[0.04, 10, 8]} /><meshBasicMaterial color={night > 0.3 ? '#ffe2a0' : '#e5e7eb'} toneMapped={false} /></mesh>
      <Box p={[0.2, 0.52, -0.15]} s={[0.008, 0.12, 0.008]} c="#475569" />
      <Box p={[0.2, 0.58, -0.15]} s={[0.07, 0.015, 0.006]} c="#475569" />
    </group>
  );
}

/* ---------- Deine Wohnung ---------- */
/* Instanzierte Kleinteile (Geländerschlaufen, Stützen, Türen, Büsche) */
function Parts({ items, geo, color, emissive }) {
  const ref = useRef();
  useEffect(() => {
    const o = new THREE.Object3D();
    items.forEach(([p, sc, rot], k) => { o.position.set(...p); o.scale.set(...sc); o.rotation.set(...(rot || [0, 0, 0])); o.updateMatrix(); ref.current.setMatrixAt(k, o.matrix); });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [items]);
  return <instancedMesh ref={ref} args={[geo, null, items.length]} castShadow><meshStandardMaterial color={color} emissive={emissive || '#000000'} /></instancedMesh>;
}

const BOXG = new THREE.BoxGeometry(1, 1, 1);
const LOOPG = new THREE.TorusGeometry(1, 0.16, 5, 14);
const BALLG = new THREE.SphereGeometry(1, 10, 8);

/** Ein zweistöckiger Flügel: Länge entlang x, offener Laubengang auf der +z-Seite. Liefert Teile in Weltkoordinaten der Anlage. */
function wing(out, cx, cz, L, D, rotY) {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  const at = (x, y, z) => [cx + x * c + z * s, y, cz - x * s + z * c];
  const F = 0.24, front = D / 2;
  out.walls.push([at(0, F, 0), [L, 2 * F, D], [0, rotY, 0]]);
  out.white.push([at(0, F + 0.005, front + 0.085), [L, 0.025, 0.17], [0, rotY, 0]]);            // Laubengang
  out.white.push([at(0, 2 * F + 0.015, 0.07), [L + 0.05, 0.03, D + 0.2], [0, rotY, 0]]);       // Flachdach mit Überstand
  out.white.push([at(0, F + 0.11, front + 0.165), [L, 0.012, 0.012], [0, rotY, 0]]);           // Handlauf
  out.teal.push([at(0, 2 * F - 0.005, front + 0.172), [L + 0.04, 0.022, 0.008], [0, rotY, 0]]); // Akzentband
  for (let x = -L / 2 + 0.03; x <= L / 2 - 0.02; x += 0.06) out.loops.push([at(x, F + 0.065, front + 0.165), [0.028, 0.04, 0.03], [0, rotY, 0]]);
  for (let x = -L / 2 + 0.12; x < L / 2; x += 0.42) for (const [y, h] of [[F / 2, F], [F * 1.5 + 0.01, F - 0.02]]) {
    for (const t of [-0.22, 0.22]) out.white.push([at(x + t * h * 0.5, y, front + 0.16), [0.014, h, 0.014], [0, rotY, t]]); // V-Stützen
  }
  for (let x = -L / 2 + 0.16; x < L / 2 - 0.08; x += 0.3) for (const y of [0.08, F + 0.09]) {
    out.doors.push([at(x, y, front + 0.003), [0.075, 0.15, 0.006], [0, rotY, 0]]);
    out.lamps.push([at(x + 0.08, y + 0.11, front + 0.006), [0.03, 0.02, 0.01], [0, rotY, 0]]);
  }
}

/* ---------- Deine Wohnung (nach deinen Fotos: weiße Anlage am Wasser in Coconut Grove) ---------- */
export function HomeApartment({ night }) {
  const [x, z] = reservedCenter('home');
  const wall = useNightMat(() => { const m = windowMaterial([3.6, 2.6]); m.color.set('#f4f6f2'); return m; }, night);
  const tower = useNightMat(() => { const m = windowMaterial([5.2, 4.0]); m.color.set('#ffffff'); return m; }, night);
  const parts = useMemo(() => {
    const out = { walls: [], white: [], teal: [], loops: [], doors: [], lamps: [] };
    wing(out, 0.15, 0.25, 2.1, 0.34, Math.PI / 2);   // langer Flügel, Laubengang zum Wasser
    wing(out, -0.62, 1.36, 1.05, 0.3, Math.PI);      // kurzer Flügel im Süden, Laubengang zum Hof
    const bushes = [[0.6, 0.0], [0.6, 0.55], [0.58, 1.2], [-0.25, -0.75], [-1.0, 1.05], [-0.2, 1.0], [-1.1, -0.2], [-0.6, -0.6]]
      .map(([bx, bz], k) => [[bx, 0.1, bz], [0.11 + (k % 3) * 0.02, 0.09, 0.11 + (k % 2) * 0.02]]);
    const loungers = [0, 1, 2, 3].map(k => [[1.0, 0.09, -0.92 + k * 0.17], [0.18, 0.025, 0.07]]);
    const balconies = [];
    for (let f = 1; f < 12; f++) for (const bx of [-0.85, -0.5, -0.15, 0.1]) balconies.push([[bx, f * 0.25 + 0.02, -0.93], [0.22, 0.02, 0.1]], [[bx, f * 0.25 + 0.07, -0.88], [0.22, 0.07, 0.008]]);
    const fence = [];
    for (let fz = -1.55; fz <= 1.6; fz += 0.22) fence.push([[1.2, 0.18, fz], [0.012, 0.14, 0.012]]);
    return { ...out, bushes, loungers, balconies, fence };
  }, []);
  return (
    <group position={[x, B0, z]}>
      {/* Rasen bis zur Kaimauer */}
      <Box p={[0, 0.03, 0]} s={[2.5, 0.06, 3.25]} c="#6cc070" receiveShadow />
      {/* Kaimauer am Wasser */}
      <Box p={[1.22, -0.1, 0]} s={[0.1, 0.36, 3.25]} c="#d9dde2" />
      <Box p={[1.22, 0.1, 0]} s={[0.12, 0.03, 3.25]} c="#eef0f2" />
      <Parts items={parts.fence} geo={BOXG} color="#f1f5f9" />
      <Box p={[1.2, 0.24, 0]} s={[0.01, 0.01, 3.15]} c="#f1f5f9" />
      {/* geschwungene Wege */}
      {[[-0.45, 0.07, 0.2, 0.9, 0.5], [-0.75, 0.07, -0.35, 0.7, -0.6], [-0.15, 0.07, 0.75, 0.5, 1.1], [0.8, 0.07, 0.45, 0.8, 0], [0.05, 0.07, -0.87, 1.4, 1.57]].map(([px, py, pz, len, rot], k) => (
        <Box key={k} p={[px, py, pz]} s={[0.07, 0.012, len]} c="#f3f1ea" rotation={[0, rot, 0]} />
      ))}
      {/* Pool mit Liegen */}
      <Box p={[0.82, 0.065, -0.62]} s={[0.56, 0.02, 0.82]} c="#eef0f2" />
      <Box p={[0.74, 0.076, -0.62]} s={[0.3, 0.01, 0.6]} c="#3fd0e6" />
      <Parts items={parts.loungers} geo={BOXG} color="#ffffff" />
      <Box p={[0.85, 0.15, -1.2]} s={[0.28, 0.18, 0.2]} c="#f8fafc" />
      {/* Flügel der Anlage */}
      {parts.walls.map(([p, sc, rot], k) => <mesh key={k} position={p} scale={sc} rotation={rot} material={wall} geometry={BOXG} castShadow />)}
      <Parts items={parts.white} geo={BOXG} color="#ffffff" />
      <Parts items={parts.teal} geo={BOXG} color="#3cc8b4" />
      <Parts items={parts.loops} geo={LOOPG} color="#ffffff" />
      <Parts items={parts.doors} geo={BOXG} color="#4a7fd0" />
      <Parts items={parts.lamps} geo={BOXG} color="#ffe2a0" emissive={night > 0.3 ? '#ffc861' : '#000000'} />
      <Parts items={parts.bushes} geo={BALLG} color="#3f8f3a" />
      {/* Nachbar-Hochhaus mit türkisem Dach */}
      <mesh position={[-0.4, 1.5, -1.25]} material={tower} castShadow><boxGeometry args={[1.25, 3.0, 0.6]} /></mesh>
      <Box p={[-0.4, 3.04, -1.25]} s={[1.32, 0.09, 0.66]} c="#43c6ac" />
      <Box p={[0.235, 1.5, -0.97]} s={[0.04, 3.0, 0.07]} c="#43c6ac" />
      <Box p={[-0.4, 2.93, -0.945]} s={[1.27, 0.06, 0.02]} c="#43c6ac" />
      <Parts items={parts.balconies} geo={BOXG} color="#ffffff" />
    </group>
  );
}
