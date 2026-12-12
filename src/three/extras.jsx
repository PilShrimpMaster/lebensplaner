// Freischaltbare Teile der Stadt und der Fahrmodus (Roller und Boot).
import { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { PLACES } from '../logic/world.js';
import { w } from './world3d.js';
import { beachAt, reservedCenter, TRACK, buildCity, lampSpots, homeBerth } from './cityplan.js';
import { tmp, tmpColor, geos, windowMaterial, facadeMaterial, Instances } from './shared.jsx';

const B0 = 0.6;

/* ---------- Straßenlaternen ---------- */
function Lamps({ night }) {
  const g = geos();
  const data = useMemo(() => lampSpots(buildCity()), []);
  const mats = useMemo(() => ({ pole: new THREE.MeshStandardMaterial({ color: '#4b5563' }), head: new THREE.MeshBasicMaterial({ color: '#ffd38a', toneMapped: false }) }), []);
  useEffect(() => { mats.head.color.set('#ffd38a').multiplyScalar(0.6 + night * 2.4); }, [night, mats]);
  const setPole = useMemo(() => ([x, z]) => { tmp.position.set(x, B0, z); tmp.quaternion.identity(); tmp.scale.set(0.035, 0.6, 0.035); tmpColor.set('#ffffff'); }, []);
  const setHead = useMemo(() => ([x, z]) => { tmp.position.set(x, B0 + 0.6, z); tmp.quaternion.identity(); tmp.scale.set(0.09, 0.05, 0.09); tmpColor.set('#ffffff'); }, []);
  return <><Instances items={data} geometry={g.box} material={mats.pole} set={setPole} /><Instances items={data} geometry={g.box} material={mats.head} set={setHead} /></>;
}

/* ---------- Strandschirme ---------- */
const UMB = ['#ff3d8b', '#35e0ff', '#ffd166', '#06d6a0', '#ffffff', '#f4a261'];
function Umbrellas() {
  const g = geos();
  const data = useMemo(() => { const out = []; let i = 0; for (let y = -60; y < 186; y += 4.2) { const [x, z] = w(beachAt(y, 0.7), y + 1); out.push([x, z, UMB[i++ % UMB.length]]); } return out; }, []);
  const mats = useMemo(() => ({ pole: new THREE.MeshStandardMaterial({ color: '#e5e7eb' }), top: new THREE.MeshStandardMaterial({ flatShading: true }), cone: new THREE.ConeGeometry(0.2, 0.1, 8) }), []);
  const setPole = useMemo(() => ([x, z]) => { tmp.position.set(x, B0, z); tmp.quaternion.identity(); tmp.scale.set(0.015, 0.28, 0.015); tmpColor.set('#ffffff'); }, []);
  const setTop = useMemo(() => ([x, z, c]) => { tmp.position.set(x, B0 + 0.3, z); tmp.quaternion.identity(); tmp.scale.set(1, 1, 1); tmpColor.set(c); }, []);
  const setTowel = useMemo(() => ([x, z, c]) => { tmp.position.set(x + 0.12, B0 + 0.06, z + 0.05); tmp.quaternion.identity(); tmp.scale.set(0.1, 0.01, 0.2); tmpColor.set(c); }, []);
  return <><Instances items={data} geometry={g.box} material={mats.pole} set={setPole} /><Instances items={data} geometry={mats.cone} material={mats.top} set={setTop} /><Instances items={data} geometry={g.box} material={mats.top} set={setTowel} /></>;
}

/* ---------- Volle Marina ---------- */
function MarinaBoats() {
  const [x, z] = w(257, 250);
  const boats = [[1.6, -0.85], [0.55, -0.05], [1.25, -0.05], [1.6, 0.75], [0.9, 0.75]];
  return (
    <group position={[x, 0.42, z]}>
      {boats.map(([bx, bz], i) => (
        <group key={i} position={[bx, -0.12, bz + 0.2]}>
          {i % 2 === 0 ? <Sailboat color={i % 3 ? '#ffffff' : '#e0f2fe'} /> : <Motorboat color="#ffffff" stripe={i % 3 ? '#1e3a8a' : '#0891b2'} scale={0.55} />}
        </group>
      ))}
    </group>
  );
}

/* ---------- Laufbahn ---------- */
function Track() {
  const [x, z] = w(...TRACK);
  return (
    <group position={[x, 0.665, z]} scale={[1.15, 1, 1]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.55, 0.75, 40]} /><meshStandardMaterial color="#d9534f" /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.002, 0]}><circleGeometry args={[0.55, 40]} /><meshStandardMaterial color="#6fbf73" /></mesh>
    </group>
  );
}

/* ---------- Hubschrauber auf der Wache ---------- */
function Heli() {
  const [x, z] = w(PLACES[0].x, PLACES[0].y);
  const rotor = useRef();
  useFrame((_, dt) => { if (rotor.current) rotor.current.rotation.y += dt * 9; });
  return (
    <group position={[x, 1.65, z - 1.1]}>
      <mesh position={[0, 0.005, 0]}><cylinderGeometry args={[0.5, 0.5, 0.02, 24]} /><meshStandardMaterial color="#334155" /></mesh>
      <mesh position={[-0.12, 0.02, 0]}><boxGeometry args={[0.05, 0.01, 0.4]} /><meshStandardMaterial color="#ffd166" /></mesh>
      <mesh position={[0.12, 0.02, 0]}><boxGeometry args={[0.05, 0.01, 0.4]} /><meshStandardMaterial color="#ffd166" /></mesh>
      <mesh position={[0, 0.02, 0]}><boxGeometry args={[0.24, 0.01, 0.05]} /><meshStandardMaterial color="#ffd166" /></mesh>
      <group position={[0, 0.16, 0]} rotation={[0, 0.6, 0]}>
        <mesh><boxGeometry args={[0.42, 0.2, 0.2]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
        <mesh position={[0.18, 0.02, 0]}><boxGeometry args={[0.1, 0.14, 0.16]} /><meshStandardMaterial color="#9fe8ff" /></mesh>
        <mesh position={[-0.38, 0.04, 0]}><boxGeometry args={[0.4, 0.05, 0.05]} /><meshStandardMaterial color="#1e3a8a" /></mesh>
        <group ref={rotor} position={[0, 0.14, 0]}>
          <mesh><boxGeometry args={[0.9, 0.01, 0.05]} /><meshStandardMaterial color="#111827" /></mesh>
          <mesh><boxGeometry args={[0.05, 0.01, 0.9]} /><meshStandardMaterial color="#111827" /></mesh>
        </group>
      </group>
    </group>
  );
}

/* ---------- Baustellen, Campusturm, Wolkenkratzer ---------- */
function Construction({ k, tall }) {
  const [x, z] = reservedCenter(k);
  return (
    <group position={[x, B0, z]}>
      <mesh position={[0, 0.04, 0]}><boxGeometry args={[1.3, 0.08, 1.3]} /><meshStandardMaterial color="#c2a878" /></mesh>
      {[[0, -0.66, 1.32, 0.04], [0, 0.66, 1.32, 0.04], [-0.66, 0, 0.04, 1.32], [0.66, 0, 0.04, 1.32]].map(([a, b, sx, sz], i) => <mesh key={i} position={[a, 0.18, b]}><boxGeometry args={[sx, 0.2, sz]} /><meshStandardMaterial color="#f97316" /></mesh>)}
      <mesh position={[-0.1, (tall ? 1.6 : 0.5) / 2 + 0.08, 0.1]}><boxGeometry args={[0.5, tall ? 1.6 : 0.5, 0.5]} /><meshStandardMaterial color="#9ca3af" wireframe /></mesh>
      <mesh position={[0.45, (tall ? 3.4 : 1.8) / 2, -0.4]}><boxGeometry args={[0.07, tall ? 3.4 : 1.8, 0.07]} /><meshStandardMaterial color="#facc15" /></mesh>
      <mesh position={[0.15, tall ? 3.4 : 1.8, -0.4]}><boxGeometry args={[1.4, 0.06, 0.06]} /><meshStandardMaterial color="#facc15" /></mesh>
    </group>
  );
}
function Campus({ night }) {
  const [x, z] = reservedCenter('campus');
  const mat = useMemo(() => { const m = windowMaterial([3.4, 3]); m.color.set('#f2d0a9'); return m; }, []);
  useEffect(() => { mat.userData.uniforms.uNight.value = night; }, [night, mat]);
  return (
    <group position={[x, B0, z]}>
      <mesh position={[0, 0.035, 0]}><boxGeometry args={[1.4, 0.07, 1.4]} /><meshStandardMaterial color="#6fbf73" /></mesh>
      <mesh position={[-0.2, 0.35, 0.15]} material={mat}><boxGeometry args={[0.9, 0.7, 0.6]} /></mesh>
      <mesh position={[0.3, 1.2, -0.3]} material={mat}><boxGeometry args={[0.36, 2.4, 0.36]} /></mesh>
      <mesh position={[0.3, 2.62, -0.3]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[0.3, 0.45, 4]} /><meshStandardMaterial color="#c8553d" flatShading /></mesh>
      <mesh position={[0.3, 2.1, -0.11]}><cylinderGeometry args={[0.12, 0.12, 0.02, 20]} /><meshStandardMaterial color="#fff7ed" emissive="#fff3c4" emissiveIntensity={night * 1.5} /></mesh>
      <mesh position={[-0.2, 0.8, 0.15]} rotation={[0, Math.PI / 4, 0]}><coneGeometry args={[0.6, 0.3, 4]} /><meshStandardMaterial color="#c8553d" flatShading /></mesh>
    </group>
  );
}
function Skyline({ night }) {
  const [x, z] = reservedCenter('skyline');
  const g = geos();
  const mats = useMemo(() => ({
    glass: facadeMaterial({ dens: 4.4, win: [0.07, 0.93, 0.1, 0.94], frame: 0, glass: '#5d93bd', top: 0.04 }),
    plain: new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.8 }),
  }), []);
  useEffect(() => { mats.glass.userData.uniforms.uNight.value = night; }, [night, mats]);
  // Stufenturm aus Glas mit weißen Bändern und Dachterrassen
  const tiers = useMemo(() => [[0, 0.3, 1.2, '#f4f6f8', 'sf'], [0.34, 6.0, 1.1, '#f4f6f8', 'gl'], [6.4, 3.6, 0.85, '#f4f6f8', 'gl'], [10.06, 2.1, 0.6, '#f4f6f8', 'gl']], []);
  const glassItems = useMemo(() => tiers.filter(t => t[4] === 'gl'), [tiers]);
  const trims = useMemo(() => [[0.3, 0.04, 1.3], [6.34, 0.1, 1.16], [10.0, 0.08, 0.9], [12.16, 0.1, 0.66], [12.26, 0.2, 0.3]], []);
  const setT = useMemo(() => ([y, h, d, c]) => { tmp.position.set(0, y, 0); tmp.quaternion.identity(); tmp.scale.set(d, h, d); tmpColor.set(c); }, []);
  const setTrim = useMemo(() => ([y, h, d]) => { tmp.position.set(0, y, 0); tmp.quaternion.identity(); tmp.scale.set(d, h, d); tmpColor.set('#ffffff'); }, []);
  return (
    <group position={[x, B0, z]}>
      <Instances items={glassItems} geometry={g.box} material={mats.glass} shadow set={setT} />
      <Instances items={trims} geometry={g.box} material={mats.plain} shadow set={setTrim} />
      <mesh position={[0, 0.15, 0]}><boxGeometry args={[1.2, 0.3, 1.2]} /><meshStandardMaterial color="#3b5a75" /></mesh>
      <mesh position={[0, 13.4, 0]}><cylinderGeometry args={[0.02, 0.05, 2, 6]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
      <mesh position={[0, 14.45, 0]}><sphereGeometry args={[0.07, 8, 8]} /><meshBasicMaterial color="#ff2a2a" toneMapped={false} /></mesh>
    </group>
  );
}

/* ---------- Pier mit Lichterkette ---------- */
function Pier({ night }) {
  const y = 110, x0 = beachAt(y, 1) - 1;
  const [a, z] = w(x0, y), len = 3.6;
  const bulbs = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  useEffect(() => { bulbs.color.set('#fff3b0').multiplyScalar(0.7 + night * 2.2); }, [night, bulbs]);
  return (
    <group position={[a + len / 2, 0.5, z]}>
      <mesh castShadow><boxGeometry args={[len, 0.08, 0.36]} /><meshStandardMaterial color="#a07850" /></mesh>
      {Array.from({ length: 9 }, (_, i) => <mesh key={'p' + i} position={[-len / 2 + 0.2 + i * 0.42, -0.25, 0]}><boxGeometry args={[0.05, 0.5, 0.4]} /><meshStandardMaterial color="#7a5a3a" /></mesh>)}
      {Array.from({ length: 18 }, (_, i) => <mesh key={'b' + i} position={[-len / 2 + 0.1 + (i >> 1) * 0.42, 0.14, (i % 2 ? 1 : -1) * 0.17]} material={bulbs}><sphereGeometry args={[0.035, 6, 6]} /></mesh>)}
      <mesh position={[len / 2 - 0.25, 0.25, 0]}><boxGeometry args={[0.4, 0.4, 0.34]} /><meshStandardMaterial color="#ffd1dc" /></mesh>
    </group>
  );
}


export function Extras({ unlocked, night }) {
  const u = id => unlocked.has(id);
  return (
    <>
      {u('lamps') && <Lamps night={night} />}
      {u('umbrellas') && <Umbrellas />}
      {u('track') && <Track />}
      {u('heli') && <Heli />}
      {u('campus') ? <Campus night={night} /> : <Construction k="campus" />}
      {u('skyline') ? <Skyline night={night} /> : <Construction k="skyline" tall />}
      {u('pier') && <Pier night={night} />}
    </>
  );
}

/* ---------- Einfache, aber erkennbare Boote ---------- */
export function Motorboat({ color = '#ffffff', stripe = '#1e3a8a', scale = 0.7 }) {
  const p = useMemo(() => ({ hull: hullGeo(1, 0.13), stripe: hullGeo(1.006, 0.012) }), []);
  return (
    <group scale={scale}>
      <mesh geometry={p.hull} castShadow><meshStandardMaterial color={color} /></mesh>
      <mesh geometry={p.stripe} position={[0, 0.03, 0]}><meshStandardMaterial color={stripe} /></mesh>
      <mesh position={[-0.05, 0.19, 0]}><boxGeometry args={[0.36, 0.1, 0.24]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      <mesh position={[0.15, 0.2, 0]} rotation={[0, 0, 0.6]}><boxGeometry args={[0.005, 0.12, 0.22]} /><meshStandardMaterial color="#1e293b" /></mesh>
      <mesh position={[-0.05, 0.2, 0.121]}><boxGeometry args={[0.26, 0.04, 0.003]} /><meshStandardMaterial color="#1e293b" /></mesh>
      <mesh position={[-0.05, 0.2, -0.121]}><boxGeometry args={[0.26, 0.04, 0.003]} /><meshStandardMaterial color="#1e293b" /></mesh>
      <mesh position={[-0.49, 0.11, 0]}><boxGeometry args={[0.06, 0.1, 0.06]} /><meshStandardMaterial color="#334155" /></mesh>
    </group>
  );
}
export function Sailboat({ color = '#ffffff' }) {
  const p = useMemo(() => {
    const hull = hullGeo(0.6, 0.08);
    const sail = new THREE.BufferGeometry(); sail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, -0.24, 0, 0, 0, 0.6, 0], 3)); sail.computeVertexNormals();
    const jib = new THREE.BufferGeometry(); jib.setAttribute('position', new THREE.Float32BufferAttribute([0.02, 0, 0, 0.26, 0, 0, 0.02, 0.5, 0], 3)); jib.computeVertexNormals();
    return { hull, sail, jib };
  }, []);
  return (
    <group>
      <mesh geometry={p.hull} castShadow><meshStandardMaterial color={color} /></mesh>
      <mesh position={[-0.06, 0.12, 0]}><boxGeometry args={[0.14, 0.06, 0.1]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
      <mesh position={[0.02, 0.4, 0]}><boxGeometry args={[0.012, 0.66, 0.012]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
      <mesh geometry={p.sail} position={[0.02, 0.12, 0]}><meshStandardMaterial color="#fafafa" side={THREE.DoubleSide} /></mesh>
      <mesh geometry={p.jib} position={[0.02, 0.12, 0]}><meshStandardMaterial color="#f1f5f9" side={THREE.DoubleSide} /></mesh>
    </group>
  );
}

/* ---------- Dein Boot (nach Foto): weißes Mittelkonsolen-Boot mit schwarzem T-Top ---------- */
function hullGeo(scale, depth) {
  const sh = new THREE.Shape();
  sh.moveTo(-0.46 * scale, -0.16 * scale); sh.lineTo(0.18 * scale, -0.16 * scale); sh.quadraticCurveTo(0.42 * scale, -0.12 * scale, 0.52 * scale, 0);
  sh.quadraticCurveTo(0.42 * scale, 0.12 * scale, 0.18 * scale, 0.16 * scale); sh.lineTo(-0.46 * scale, 0.16 * scale); sh.lineTo(-0.46 * scale, -0.16 * scale);
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g;
}
function nameTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 512, 128);
  x.fillStyle = '#1f2937'; x.textAlign = 'center'; x.font = 'italic 600 58px Georgia, serif'; x.fillText('SLICE of LIFE', 256, 70);
  x.font = '600 22px Georgia, serif'; x.fillText('M I A M I    F L O R I D A', 256, 108);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function SliceBoat({ lightOn }) {
  const p = useMemo(() => ({ hull: hullGeo(1, 0.15), navy: hullGeo(1.006, 0.012), orange: hullGeo(1.006, 0.01), rail: hullGeo(1.012, 0.012), deck: hullGeo(0.9, 0.01), name: nameTexture() }), []);
  const steel = '#d1d5db';
  return (
    <group position={[0, -0.04, 0]}>
      <mesh geometry={p.hull} castShadow><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh geometry={p.navy} position={[0, 0.028, 0]}><meshStandardMaterial color="#1e3a8a" /></mesh>
      <mesh geometry={p.orange} position={[0, 0.042, 0]}><meshStandardMaterial color="#f59e0b" /></mesh>
      <mesh geometry={p.rail} position={[0, 0.146, 0]}><meshStandardMaterial color="#111827" /></mesh>
      <mesh geometry={p.deck} position={[0, 0.12, 0]}><meshStandardMaterial color="#f1f5f9" /></mesh>
      {/* Name auf beiden Seiten */}
      {[1, -1].map(sd => <mesh key={sd} position={[-0.08, 0.09, sd * 0.1615]} rotation={[0, sd > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[0.3, 0.075]} /><meshBasicMaterial map={p.name} toneMapped={false} /></mesh>)}
      {[1, -1].map(sd => <mesh key={'s' + sd} position={[-0.32, 0.1, sd * 0.1615]} rotation={[0, sd > 0 ? 0 : Math.PI, 0]}><planeGeometry args={[0.08, 0.02]} /><meshBasicMaterial color="#2563eb" /></mesh>)}
      {/* Mittelkonsole, Sitze, Bugreling */}
      <mesh position={[0.02, 0.2, 0]}><boxGeometry args={[0.13, 0.12, 0.13]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position={[0.09, 0.28, 0]} rotation={[0, 0, 0.5]}><boxGeometry args={[0.005, 0.07, 0.12]} /><meshStandardMaterial color="#93c5fd" transparent opacity={0.6} /></mesh>
      <mesh position={[-0.14, 0.18, 0]}><boxGeometry args={[0.1, 0.08, 0.16]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      <mesh position={[-0.19, 0.24, 0]}><boxGeometry args={[0.02, 0.08, 0.16]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      <mesh position={[0.26, 0.2, 0.13]}><boxGeometry args={[0.36, 0.006, 0.006]} /><meshStandardMaterial color={steel} /></mesh>
      <mesh position={[0.26, 0.2, -0.13]}><boxGeometry args={[0.36, 0.006, 0.006]} /><meshStandardMaterial color={steel} /></mesh>
      {/* T-Top mit schwarzem Sonnendach und Radar */}
      {[[0.07, 0.07], [0.07, -0.07], [-0.07, 0.07], [-0.07, -0.07]].map(([px, pz]) => <mesh key={px + '' + pz} position={[px, 0.31, pz]}><boxGeometry args={[0.008, 0.36, 0.008]} /><meshStandardMaterial color={steel} /></mesh>)}
      <mesh position={[0.0, 0.495, 0]} castShadow><boxGeometry args={[0.34, 0.018, 0.24]} /><meshStandardMaterial color="#111827" /></mesh>
      <mesh position={[0.02, 0.52, 0]}><cylinderGeometry args={[0.035, 0.035, 0.025, 12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      <mesh position={[-0.04, 0.6, 0.04]}><boxGeometry args={[0.004, 0.16, 0.004]} /><meshStandardMaterial color={steel} /></mesh>
      {/* Zwei Außenborder am Heck */}
      {[0.06, -0.06].map(pz => <group key={pz} position={[-0.5, 0.13, pz]}>
        <mesh><boxGeometry args={[0.07, 0.09, 0.06]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        <mesh position={[0.005, -0.1, 0]}><boxGeometry args={[0.03, 0.12, 0.025]} /><meshStandardMaterial color="#9ca3af" /></mesh>
      </group>)}
      <mesh position={[0.5, 0.16, 0]}><sphereGeometry args={[0.012, 6, 6]} /><meshBasicMaterial color={lightOn ? '#fff6c0' : '#d1d5db'} toneMapped={false} /></mesh>
    </group>
  );
}

/* ---------- Fahrmodus ---------- */
/** Dein Boot im gleichen Maßstab wie die übrigen Boote im Hafen */
const BOAT_S = 0.58;
const START = { scooter: { at: [234, 100], h: Math.PI / 2 }, get boat() { return { at: homeBerth(), h: 0 }; } };
/** Dein Boot liegt am Steg vor deiner Wohnung, solange du nicht damit fährst */
export function ParkedBoat() {
  const [x, z] = w(...START.boat.at);
  return <group position={[x, 0.21, z]} scale={BOAT_S}><SliceBoat lightOn={false} /></group>;
}
export function Drive({ mode, keys, rules, onNear, night }) {
  const ref = useRef(), lean = useRef();
  const st = useRef(null), near = useRef(null);
  const { camera, gl } = useThree();
  // Kamera beim Fahren drehen: mit der Maus/dem Finger ziehen oder Q/E; Doppelklick stellt sie wieder hinter das Fahrzeug
  const cam = useRef({ yaw: 0, pitch: 0, keys: {} });
  useEffect(() => {
    const el = gl.domElement; let drag = null;
    const down = e => { drag = { x: e.clientX, y: e.clientY, id: e.pointerId }; };
    const move = e => { if (!drag || e.pointerId !== drag.id) return; cam.current.yaw -= (e.clientX - drag.x) * 0.008; cam.current.pitch = Math.max(-0.5, Math.min(0.9, cam.current.pitch + (e.clientY - drag.y) * 0.005)); drag.x = e.clientX; drag.y = e.clientY; };
    const up = () => { drag = null; };
    const reset = () => { cam.current.yaw = 0; cam.current.pitch = 0; };
    const kd = e => { if (e.code === 'KeyQ' || e.code === 'KeyE') cam.current.keys[e.code] = e.type === 'keydown'; };
    el.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); el.addEventListener('dblclick', reset);
    window.addEventListener('keydown', kd); window.addEventListener('keyup', kd);
    return () => { el.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); el.removeEventListener('dblclick', reset); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', kd); };
  }, [gl]);
  useEffect(() => {
    const s = START[mode]; const [x, z] = w(...s.at);
    cam.current.yaw = 0; cam.current.pitch = 0;
    st.current = { x, z, h: s.h, v: 0, bob: 0 };
    camera.position.set(x, 3, z + 3.5);
  }, [mode, camera]);
  useFrame(({ clock }, dt0) => {
    const s = st.current, k = keys.current; if (!s || !ref.current) return;
    const dt = Math.min(dt0, 0.05), boat = mode === 'boat';
    const maxV = boat ? 4.2 : 3.4;
    const acc = (k.up ? 1 : 0) - (k.down ? 1 : 0);
    s.v += acc * (boat ? 2.6 : 4) * dt;
    if (!acc) s.v *= Math.pow(boat ? 0.5 : 0.25, dt);
    s.v = Math.max(-1.2, Math.min(maxV, s.v));
    const turn = (k.left ? 1 : 0) - (k.right ? 1 : 0);
    s.h += turn * dt * (boat ? 1.5 : 2.4) * Math.min(1, Math.abs(s.v) / 1 + (boat ? 0.3 : 0)) * (s.v < 0 ? -1 : 1);
    const nx = s.x + Math.cos(s.h) * s.v * dt, nz = s.z - Math.sin(s.h) * s.v * dt;
    const L = boat ? 0.95 * BOAT_S : 0.18, W = boat ? 0.32 * BOAT_S : 0.07;
    if (rules.fits(nx, nz, s.h, L, W, boat)) { s.x = nx; s.z = nz; }
    // An Hauswänden und Ufern entlanggleiten statt abprallen
    else if (rules.fits(nx, s.z, s.h, L, W, boat)) { s.x = nx; s.v *= 0.9; }
    else if (rules.fits(s.x, nz, s.h, L, W, boat)) { s.z = nz; s.v *= 0.9; }
    else s.v *= -0.2;
    s.gy = s.gy == null ? rules.groundY(s.x, s.z) : s.gy + (rules.groundY(s.x, s.z) - s.gy) * Math.min(1, dt * 8);
    const y = boat ? 0.21 + Math.sin(clock.elapsedTime * 2.2) * 0.008 : s.gy;
    ref.current.position.set(s.x, y, s.z);
    ref.current.rotation.y = s.h;
    if (lean.current) lean.current.rotation.x = boat ? Math.sin(clock.elapsedTime * 1.7) * 0.04 : -turn * Math.min(1, s.v / 2) * 0.25;
    // Verfolgerkamera
    const C = cam.current; C.yaw += ((C.keys.KeyE ? 1 : 0) - (C.keys.KeyQ ? 1 : 0)) * dt * 1.8;
    const back = boat ? 2.3 : 1.5, up = (boat ? 1.25 : 0.85) * (1 + C.pitch), ch = s.h + C.yaw;
    const f = 1 - Math.pow(0.004, dt);
    camera.position.lerp(new THREE.Vector3(s.x - Math.cos(ch) * back, y + up, s.z + Math.sin(ch) * back), f);
    const ahead = (boat ? 1.2 : 0.9) * Math.cos(C.yaw); camera.lookAt(s.x + Math.cos(s.h) * ahead, y + (boat ? 0.2 : 0.15), s.z - Math.sin(s.h) * ahead);
    // Nähe zu einem Ort melden
    let best = null, bd = boat ? 4 : 2.6;
    for (const p of PLACES) { const [px, pz] = w(p.x, p.y); const d = Math.hypot(px - s.x, pz - s.z); if (d < bd) { bd = d; best = p.id; } }
    if (best !== near.current) { near.current = best; onNear(best); }
  });
  const lightOn = night > 0.3;
  return (
    <group ref={ref}>
      <group ref={lean} scale={mode === 'scooter' ? 0.5 : BOAT_S}>
        {mode === 'scooter' ? (
          <>
            <mesh position={[0, 0.1, 0]} castShadow><boxGeometry args={[0.34, 0.08, 0.1]} /><meshStandardMaterial color="#ff3d8b" /></mesh>
            <mesh position={[-0.06, 0.18, 0]}><boxGeometry args={[0.14, 0.05, 0.09]} /><meshStandardMaterial color="#111827" /></mesh>
            <mesh position={[0.15, 0.2, 0]}><boxGeometry args={[0.03, 0.2, 0.03]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
            <mesh position={[0.15, 0.3, 0]}><boxGeometry args={[0.03, 0.03, 0.16]} /><meshStandardMaterial color="#111827" /></mesh>
            <mesh position={[0.17, 0.22, 0]}><boxGeometry args={[0.02, 0.04, 0.05]} /><meshBasicMaterial color={lightOn ? '#fff6c0' : '#d1d5db'} toneMapped={false} /></mesh>
            {[0.13, -0.13].map(px => <mesh key={px} position={[px, 0.05, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.05, 0.05, 0.04, 10]} /><meshStandardMaterial color="#111827" /></mesh>)}
            <mesh position={[-0.05, 0.3, 0]}><boxGeometry args={[0.07, 0.16, 0.08]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
            <mesh position={[-0.05, 0.42, 0]}><sphereGeometry args={[0.045, 10, 8]} /><meshStandardMaterial color="#35e0ff" /></mesh>
          </>
        ) : <SliceBoat lightOn={lightOn} />}
      </group>
    </group>
  );
}
