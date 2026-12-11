// Die begehbare 3D-Stadt: stilisiertes Miami als Diorama (React Three Fiber).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { PLACES, AREAS } from '../logic/world.js';
import { LAND, GLADES, BRIDGES, ROADS, w, buildBuildings, buildPalms, buildMangroves, buildContainers, moodAt, sunPos } from './world3d.js';

const tmp = new THREE.Object3D();
const tmpColor = new THREE.Color();

function shapeFrom(points) {
  const s = new THREE.Shape();
  const pts = points.map(([x, y]) => { const [wx, wz] = w(x, y); return new THREE.Vector2(wx, -wz); });
  s.moveTo(pts[0].x, pts[0].y);
  s.splineThru(pts.slice(1));
  s.closePath();
  return s;
}

function Land({ points, color, height = 0.5, y = 0 }) {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(shapeFrom(points), { depth: height, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.25, bevelSegments: 2, curveSegments: 24 });
    g.rotateX(-Math.PI / 2);
    return g;
  }, [points, height]);
  return <mesh geometry={geo} position={[0, y, 0]} receiveShadow><meshStandardMaterial color={color} roughness={0.95} /></mesh>;
}

function windowTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let y = 4; y < 124; y += 10) for (let x = 4; x < 60; x += 10) if (r() > 0.45) { g.fillStyle = r() > 0.8 ? '#9fe8ff' : '#ffd38a'; g.fillRect(x, y, 6, 6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter;
  return t;
}

function Buildings({ data, night }) {
  const ref = useRef(); const neon = useRef();
  const tex = useMemo(windowTexture, []);
  const deco = useMemo(() => data.filter(b => b[6] === 'deco'), [data]);
  useLayoutEffect(() => {
    data.forEach(([x, z, wd, h, d, col], i) => {
      tmp.position.set(x, 0.5 + h / 2, z); tmp.scale.set(wd, h, d); tmp.rotation.set(0, 0, 0); tmp.updateMatrix();
      ref.current.setMatrixAt(i, tmp.matrix); ref.current.setColorAt(i, tmpColor.set(col));
    });
    ref.current.instanceMatrix.needsUpdate = true; ref.current.instanceColor.needsUpdate = true;
    deco.forEach(([x, z, wd, h, d], i) => {
      tmp.position.set(x, 0.5 + h + 0.04, z); tmp.scale.set(wd + 0.06, 0.08, d + 0.06); tmp.updateMatrix();
      neon.current.setMatrixAt(i, tmp.matrix); neon.current.setColorAt(i, tmpColor.set(i % 2 ? '#ff3d8b' : '#35e0ff'));
    });
    neon.current.instanceMatrix.needsUpdate = true; neon.current.instanceColor.needsUpdate = true;
  }, [data, deco]);
  return (
    <>
      <instancedMesh ref={ref} args={[null, null, data.length]} castShadow receiveShadow>
        <boxGeometry />
        <meshStandardMaterial roughness={0.7} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.05 + night * 1.1} />
      </instancedMesh>
      <instancedMesh ref={neon} args={[null, null, deco.length]}>
        <boxGeometry />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.4 + night * 2.2} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

function Palms({ data, kind = 'palm' }) {
  const trunk = useRef(), crown = useRef();
  useLayoutEffect(() => {
    data.forEach(([x, z, s], i) => {
      if (kind === 'palm') {
        tmp.position.set(x, 0.5 + 0.6 * s, z); tmp.scale.set(s, s, s); tmp.rotation.set(0.08, i, 0.05); tmp.updateMatrix(); trunk.current.setMatrixAt(i, tmp.matrix);
        tmp.position.set(x, 0.5 + 1.25 * s, z); tmp.scale.set(s, s * 0.5, s); tmp.updateMatrix(); crown.current.setMatrixAt(i, tmp.matrix);
      } else {
        tmp.position.set(x, 0.55 + 0.25 * s, z); tmp.scale.set(s, s * 0.7, s); tmp.rotation.set(0, i, 0); tmp.updateMatrix(); crown.current.setMatrixAt(i, tmp.matrix);
      }
    });
    if (trunk.current) trunk.current.instanceMatrix.needsUpdate = true;
    crown.current.instanceMatrix.needsUpdate = true;
  }, [data, kind]);
  return (
    <>
      {kind === 'palm' && <instancedMesh ref={trunk} args={[null, null, data.length]} castShadow><cylinderGeometry args={[0.05, 0.08, 1.2, 5]} /><meshStandardMaterial color="#8a6a45" /></instancedMesh>}
      <instancedMesh ref={crown} args={[null, null, data.length]} castShadow>
        {kind === 'palm' ? <coneGeometry args={[0.6, 0.6, 7]} /> : <icosahedronGeometry args={[0.6, 0]} />}
        <meshStandardMaterial color={kind === 'palm' ? '#2fa36b' : '#2d5e3e'} flatShading />
      </instancedMesh>
    </>
  );
}

function Containers({ data }) {
  const ref = useRef();
  useLayoutEffect(() => {
    data.forEach(([x, z, stack, col], i) => { tmp.position.set(x, 0.75 + stack * 0.45, z); tmp.scale.set(1.2, 0.45, 0.5); tmp.rotation.set(0, 0, 0); tmp.updateMatrix(); ref.current.setMatrixAt(i, tmp.matrix); ref.current.setColorAt(i, tmpColor.set(col)); });
    ref.current.instanceMatrix.needsUpdate = true; ref.current.instanceColor.needsUpdate = true;
  }, [data]);
  return <instancedMesh ref={ref} args={[null, null, data.length]} castShadow><boxGeometry /><meshStandardMaterial roughness={0.6} /></instancedMesh>;
}

function Bridge({ from, to }) {
  const [x1, z1] = w(...from), [x2, z2] = w(...to);
  const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(z2 - z1, x2 - x1);
  return (
    <group position={[(x1 + x2) / 2, 0.45, (z1 + z2) / 2]} rotation={[0, -ang, 0]}>
      <mesh castShadow receiveShadow><boxGeometry args={[len, 0.12, 0.6]} /><meshStandardMaterial color="#d9d4e6" /></mesh>
      {Array.from({ length: Math.floor(len / 1.6) }, (_, i) => <mesh key={i} position={[-len / 2 + 0.8 + i * 1.6, -0.35, 0]}><boxGeometry args={[0.12, 0.6, 0.12]} /><meshStandardMaterial color="#b8b2c8" /></mesh>)}
    </group>
  );
}

function Roads() {
  return ROADS.map(([a, b, c, d], i) => {
    const [x1, z1] = w(a, b), [x2, z2] = w(c, d);
    const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(z2 - z1, x2 - x1);
    return <mesh key={i} position={[(x1 + x2) / 2, 0.66, (z1 + z2) / 2]} rotation={[-Math.PI / 2, 0, -ang]} receiveShadow><planeGeometry args={[len, i === 0 ? 0.42 : 0.26]} /><meshStandardMaterial color="#8c8698" roughness={1} /></mesh>;
  });
}

function Traffic({ night }) {
  const cars = useRef([]);
  const [x1, z1] = w(...BRIDGES[0].from), [x2, z2] = w(...BRIDGES[0].to);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    cars.current.forEach((m, i) => {
      if (!m) return;
      const dir = i % 2 ? 1 : -1; let p = ((t * 0.06 + i / 6) % 1); if (dir < 0) p = 1 - p;
      m.position.set(x1 + (x2 - x1) * p, 0.6, z1 + (z2 - z1) * p + dir * 0.13);
      m.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    });
  });
  return Array.from({ length: 6 }, (_, i) => (
    <mesh key={i} ref={el => (cars.current[i] = el)}>
      <boxGeometry args={[0.4, 0.16, 0.2]} />
      <meshStandardMaterial color={['#ff3d8b', '#ffffff', '#35e0ff', '#ffd166', '#222', '#e63946'][i]} emissive={i % 2 ? '#ff4040' : '#fff6d0'} emissiveIntensity={night * 1.5} />
    </mesh>
  ));
}

function Boats() {
  const refs = useRef([]);
  const paths = useMemo(() => [{ c: w(290, 180), r: 2.8, s: 0.12 }, { c: w(280, 60), r: 2, s: -0.09 }, { c: w(300, 215), r: 1.6, s: 0.15 }], []);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return; const p = paths[i]; const a = clock.elapsedTime * p.s + i * 2;
      m.position.set(p.c[0] + Math.cos(a) * p.r, 0.12 + Math.sin(clock.elapsedTime * 2 + i) * 0.03, p.c[1] + Math.sin(a) * p.r);
      m.rotation.y = -a - (p.s > 0 ? Math.PI / 2 : -Math.PI / 2);
    });
  });
  return paths.map((_, i) => (
    <group key={i} ref={el => (refs.current[i] = el)}>
      <mesh castShadow><boxGeometry args={[0.7, 0.16, 0.26]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position={[-0.08, 0.14, 0]}><boxGeometry args={[0.28, 0.14, 0.2]} /><meshStandardMaterial color="#35e0ff" /></mesh>
    </group>
  ));
}

function Headquarters({ alarm, night }) {
  const [x, z] = w(PLACES[0].x, PLACES[0].y);
  const red = useRef(), blue = useRef();
  useFrame(({ clock }) => {
    if (!alarm) return; const on = Math.floor(clock.elapsedTime * 3) % 2;
    red.current.emissiveIntensity = on ? 4 : 0.2; blue.current.emissiveIntensity = on ? 0.2 : 4;
  });
  return (
    <group position={[x, 0.5, z]}>
      <mesh position={[0, 2.2, 0]} castShadow><boxGeometry args={[2.6, 4.4, 2]} /><meshStandardMaterial color="#e9eef7" roughness={0.5} /></mesh>
      <mesh position={[0, 4.6, 0]}><boxGeometry args={[2.7, 0.35, 2.1]} /><meshStandardMaterial color="#35e0ff" emissive="#35e0ff" emissiveIntensity={0.6 + night * 2.5} toneMapped={false} /></mesh>
      <mesh position={[0, 0.6, 1.02]}><boxGeometry args={[1, 1.2, 0.05]} /><meshStandardMaterial color="#1b2340" /></mesh>
      <mesh position={[0.9, 5, 0]}><boxGeometry args={[0.06, 0.8, 0.06]} /><meshStandardMaterial color="#888" /></mesh>
      {alarm && <>
        <mesh position={[-0.5, 4.95, 0.9]}><sphereGeometry args={[0.16, 8, 8]} /><meshStandardMaterial ref={red} color="#ff2a2a" emissive="#ff2a2a" toneMapped={false} /></mesh>
        <mesh position={[0.5, 4.95, 0.9]}><sphereGeometry args={[0.16, 8, 8]} /><meshStandardMaterial ref={blue} color="#2a6bff" emissive="#2a6bff" toneMapped={false} /></mesh>
      </>}
    </group>
  );
}

function Lighthouse({ night }) {
  const beam = useRef();
  const [x, z] = w(334, 250);
  useFrame((_, dt) => { if (beam.current) beam.current.rotation.y += dt * 0.8; });
  return (
    <group position={[x, 0.5, z]}>
      <mesh position={[0, 1.1, 0]} castShadow><cylinderGeometry args={[0.22, 0.35, 2.2, 10]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position={[0, 1.4, 0]}><cylinderGeometry args={[0.3, 0.3, 0.25, 10]} /><meshStandardMaterial color="#e63946" /></mesh>
      <mesh position={[0, 2.35, 0]}><sphereGeometry args={[0.2, 10, 10]} /><meshStandardMaterial color="#fff6c0" emissive="#fff3a0" emissiveIntensity={0.5 + night * 3} toneMapped={false} /></mesh>
      {night > 0.3 && (
        <group ref={beam} position={[0, 2.35, 0]}>
          <mesh rotation={[0, 0, Math.PI / 2]} position={[3, 0, 0]}><coneGeometry args={[0.7, 6, 16, 1, true]} /><meshBasicMaterial color="#fff6c0" transparent opacity={0.18 * night} depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} /></mesh>
        </group>
      )}
    </group>
  );
}

function Hut({ glow }) {
  const [x, z] = w(PLACES[6].x, PLACES[6].y);
  return (
    <group position={[x, 0.5, z]}>
      {[[-0.5, -0.4], [0.5, -0.4], [-0.5, 0.4], [0.5, 0.4]].map(([a, b], i) => <mesh key={i} position={[a, 0.25, b]}><cylinderGeometry args={[0.05, 0.05, 0.6, 5]} /><meshStandardMaterial color="#5b4630" /></mesh>)}
      <mesh position={[0, 0.85, 0]} castShadow><boxGeometry args={[1.4, 0.6, 1.1]} /><meshStandardMaterial color="#7a5a3a" /></mesh>
      <mesh position={[0, 1.4, 0]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[1.05, 0.6, 4]} /><meshStandardMaterial color="#4a3b2a" /></mesh>
      <mesh position={[0.5, 0.95, 0.56]}><boxGeometry args={[0.25, 0.2, 0.02]} /><meshStandardMaterial color="#ffb347" emissive="#ffb347" emissiveIntensity={glow ? 2.5 : 0} toneMapped={false} /></mesh>
    </group>
  );
}

function Cranes() {
  return [[278, 118], [296, 118]].map(([cx, cy], i) => {
    const [x, z] = w(cx, cy);
    return (
      <group key={i} position={[x, 0.5, z]}>
        <mesh position={[0, 1.4, 0]}><boxGeometry args={[0.15, 2.8, 0.15]} /><meshStandardMaterial color="#e63946" /></mesh>
        <mesh position={[0.4, 2.8, 0]}><boxGeometry args={[2, 0.12, 0.12]} /><meshStandardMaterial color="#e63946" /></mesh>
      </group>
    );
  });
}

function Marina() {
  const [x, z] = w(230, 248);
  return (
    <group position={[x, 0.42, z]}>
      {[0, 1, 2].map(i => <mesh key={i} position={[0.6, 0, -0.8 + i * 0.8]}><boxGeometry args={[2.2, 0.06, 0.18]} /><meshStandardMaterial color="#a07850" /></mesh>)}
      {[0, 1, 2, 3, 4].map(i => <mesh key={i} position={[0.2 + (i % 3) * 0.7, 0.05, -0.45 + Math.floor(i / 3) * 0.8]}><boxGeometry args={[0.5, 0.12, 0.2]} /><meshStandardMaterial color="#ffffff" /></mesh>)}
    </group>
  );
}

function Storm({ pos, level }) {
  const rain = useRef();
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry(); const n = 160, p = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 5; p[i * 3 + 1] = Math.random() * 5; p[i * 3 + 2] = (Math.random() - 0.5) * 4; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); return g;
  }, []);
  useFrame((_, dt) => {
    if (!rain.current) return; const a = rain.current.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) { let y = a.getY(i) - dt * 9; if (y < 0) y += 5; a.setY(i, y); }
    a.needsUpdate = true;
  });
  const cloud = useMemo(() => [[0, 0, 0, 1.3], [1.2, 0.1, 0.3, 1], [-1.1, -0.1, 0.2, 1.05], [0.4, 0.3, -0.7, 0.9], [-0.5, 0.25, 0.8, 0.85]], []);
  return (
    <group position={[pos[0], 0, pos[1]]}>
      <group position={[0, 6.5, 0]}>
        {cloud.map(([x, y, z, r], i) => <mesh key={i} position={[x, y, z]}><sphereGeometry args={[r, 10, 8]} /><meshStandardMaterial color="#5a5f73" transparent opacity={0.55 + level * 0.4} flatShading /></mesh>)}
      </group>
      {level > 0.45 && <points ref={rain} geometry={geo} position={[0, 1, 0]}><pointsMaterial color="#9ec9ff" size={0.08} transparent opacity={0.8} /></points>}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.66, 0]}><circleGeometry args={[3.2, 24]} /><meshBasicMaterial color="#000" transparent opacity={0.22 * level} depthWrite={false} /></mesh>
    </group>
  );
}

export const labelHeight = (place, active) => (active ? (place.id === 'hq' ? 6.4 : 3.2) + 1.5 : place.id === 'hq' ? 5.8 : 2.2);

/** Projiziert die Ortsnamen jedes Bild auf den Bildschirm (ein gemeinsames DOM-Overlay statt vieler Portale) */
function LabelProjector({ labels, stats }) {
  const { camera, size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    PLACES.forEach((p, i) => {
      const el = labels.current[i]; if (!el) return;
      const [x, z] = w(p.x, p.y);
      v.set(x, labelHeight(p, stats[p.id].due > 0), z).project(camera);
      const hidden = v.z > 1;
      el.style.transform = `translate(-50%, -50%) translate(${(v.x * 0.5 + 0.5) * size.width}px, ${(-v.y * 0.5 + 0.5) * size.height}px)`;
      el.style.visibility = hidden ? 'hidden' : 'visible';
      el.style.zIndex = String(Math.round((1 - v.z) * 10000));
    });
  });
  return null;
}

function Marker({ place, stat, selected, onSelect }) {
  const ref = useRef();
  const [x, z] = w(place.x, place.y);
  const color = place.area ? AREAS[place.area].color : place.id === 'glades' ? '#7ed957' : '#ffe066';
  const active = stat.due > 0;
  const top = place.id === 'hq' ? 6.4 : 3.2;
  useFrame(({ clock }) => {
    if (!ref.current) return;
    ref.current.position.y = top + Math.sin(clock.elapsedTime * 2 + x) * 0.18;
    ref.current.rotation.y = clock.elapsedTime * 1.2;
  });
  const select = e => { e.stopPropagation(); onSelect(place.id); };
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.6, 0]} onClick={select} visible={false}><cylinderGeometry args={[1.4, 1.4, 3, 8]} /><meshBasicMaterial /></mesh>
      {active && (
        <mesh ref={ref} onClick={select} scale={stat.over ? 1.25 : 1}>
          <octahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial color={color} emissive={color} emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
      )}
    </group>
  );
}

function CameraRig({ focus, controls }) {
  const { camera, size } = useThree();
  const goal = useRef(null);
  const first = useRef(true);
  // Im Hochformat sieht die Kamera weniger Breite: dann weiter weg, damit ganz Miami ins Bild passt
  const k = Math.min(1.55, Math.max(1, 1.2 / (size.width / size.height)));
  useEffect(() => {
    if (!focus) goal.current = { t: new THREE.Vector3(1 + (k - 1) * 9, 0, 2), p: new THREE.Vector3(1 + (k - 1) * 9, 30 * k, 26 * k) };
    else { const [x, z] = w(focus.x, focus.y); goal.current = { t: new THREE.Vector3(x, 0.5, z), p: new THREE.Vector3(x + 3, 12 * k, z + 11 * k) }; }
    if (first.current && controls.current) { first.current = false; camera.position.copy(goal.current.p); controls.current.target.copy(goal.current.t); controls.current.update(); goal.current = null; }
  }, [focus, k, camera, controls]);
  useFrame((_, dt) => {
    const g = goal.current, c = controls.current; if (!g || !c) return;
    const k = 1 - Math.pow(0.02, dt);
    c.target.lerp(g.t, k); camera.position.lerp(g.p, k); c.update();
    if (c.target.distanceTo(g.t) < 0.05 && camera.position.distanceTo(g.p) < 0.1) goal.current = null;
  });
  return null;
}

function Scene({ hour, stats, selected, onSelect, storms, alarm, glow, quality, labels }) {
  const m = moodAt(hour);
  const sun = sunPos(hour);
  const controls = useRef();
  const buildings = useMemo(buildBuildings, []);
  const palms = useMemo(buildPalms, []);
  const mangroves = useMemo(buildMangroves, []);
  const containers = useMemo(buildContainers, []);
  const focus = selected ? PLACES.find(p => p.id === selected) : null;
  const { scene } = useThree();
  useEffect(() => { scene.fog = new THREE.Fog(m.skyBottom, 70, 140); }, [scene, m.skyBottom]);

  return (
    <>
      <hemisphereLight args={['#ffffff', '#5a4d70', m.ambient]} />
      <ambientLight intensity={0.25 + m.night * 0.35} color={m.night > 0.5 ? '#8f87ff' : '#ffffff'} />
      <directionalLight position={sun} intensity={m.sunIntensity} color={m.sun} castShadow={quality === 'high'}
        shadow-mapSize={[1024, 1024]} shadow-camera-left={-30} shadow-camera-right={30} shadow-camera-top={30} shadow-camera-bottom={-30} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]} receiveShadow onClick={() => onSelect(null)}>
        <planeGeometry args={[220, 220]} />
        <meshStandardMaterial color={m.water} roughness={0.25} metalness={0.2} emissive="#3b1d6e" emissiveIntensity={m.night * 0.45} />
      </mesh>
      <Land points={LAND.mainland} color="#d8c7a6" />
      <Land points={GLADES} color="#4b8a57" height={0.08} y={0.55} />
      <Land points={LAND.beach} color="#f3dfae" />
      <Land points={LAND.key} color="#efdcae" />
      <Land points={LAND.port} color="#a9a4b6" height={0.4} />
      {BRIDGES.map((b, i) => <Bridge key={i} {...b} />)}
      <Roads />
      <Buildings data={buildings} night={m.night} />
      <Palms data={palms} />
      <Palms data={mangroves} kind="mangrove" />
      <Containers data={containers} />
      <Cranes />
      <Marina />
      <Headquarters alarm={alarm} night={m.night} />
      <Lighthouse night={m.night} />
      <Hut glow={glow} />
      <Traffic night={m.night} />
      <Boats />
      {storms.map(s => <Storm key={s.id} pos={s.pos} level={s.level} />)}
      {PLACES.map(p => <Marker key={p.id} place={p} stat={stats[p.id]} selected={selected === p.id} onSelect={onSelect} />)}
      <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.08} minDistance={8} maxDistance={95}
        minPolarAngle={0.25} maxPolarAngle={1.2} screenSpacePanning={false} />
      <CameraRig focus={focus} controls={controls} />
      <LabelProjector labels={labels} stats={stats} />
    </>
  );
}

export default function City3D({ stats, selected, onSelect, storms, alarm, glow, quality = 'auto', hourOverride }) {
  const [hour, setHour] = useState(() => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; });
  useEffect(() => { const id = setInterval(() => { const d = new Date(); setHour(d.getHours() + d.getMinutes() / 60); }, 60000); return () => clearInterval(id); }, []);
  const urlHour = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('stunde') : null; // nur zum Testen
  const h = hourOverride ?? (urlHour != null ? Number(urlHour) : hour);
  const m = moodAt(h);
  const mobile = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const q = quality === 'auto' ? (mobile ? 'low' : 'high') : quality;
  const labels = useRef([]);
  return (
    <div className="city3d" style={{ background: `linear-gradient(180deg, ${m.skyTop} 0%, ${m.skyBottom} 100%)` }}>
      <Canvas shadows={q === 'high' ? { type: THREE.PCFShadowMap } : false} dpr={q === 'high' ? [1, 2] : [1, 1.5]} camera={{ position: [0, 30, 30], fov: 42, near: 0.5, far: 300 }}
        gl={{ antialias: q === 'high', alpha: true, powerPreference: q === 'high' ? 'high-performance' : 'low-power' }}
        onPointerMissed={() => onSelect(null)}>
        <Scene hour={h} stats={stats} selected={selected} onSelect={onSelect} storms={storms} alarm={alarm} glow={glow} quality={q} labels={labels} />
      </Canvas>
      <div className="city-labels">
        {PLACES.map((p, i) => {
          const st = stats[p.id]; const color = p.area ? AREAS[p.area].color : p.id === 'glades' ? '#7ed957' : '#ffe066';
          return (
            <button key={p.id} ref={el => (labels.current[i] = el)} className={'city-label' + (selected === p.id ? ' on' : '') + (st.over ? ' alert' : '')} style={{ '--c': color, visibility: 'hidden' }} onClick={() => onSelect(p.id)}>
              <b>{p.name}</b>
              <span>{st.due ? `${st.due} fällig` : st.open ? `${st.open} offen` : p.sub}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
