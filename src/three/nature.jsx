// Everglades: Seen, Wasserläufe, Wege, Stege, Riedgras, Zypressen und ein Airboat.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { w, rng, CHANNELS, TRAILS } from './world3d.js';
import { lakePolys, gladesPoly, inPoly, distLine, smoothLine } from './cityplan.js';
import { tmp, tmpColor, geos, Instances, surfaceMaterial } from './shared.jsx';

const GY = 0.785; // Oberkante der Everglades

/** Band entlang einer Linie (Kartenpunkte) als Dreiecksstreifen; Höhe je Punkt */
function ribbon(line, half, yAt) {
  const pos = [], idx = [];
  line.forEach(([x, y], i) => {
    const [a, b] = line[Math.max(0, i - 1)], [c, d] = line[Math.min(line.length - 1, i + 1)];
    const L = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / L, ny = (c - a) / L;
    const [p, q] = w(x + nx * half, y + ny * half), [r, s] = w(x - nx * half, y - ny * half), h = yAt(x, y);
    pos.push(p, h, q, r, h, s);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  // Wicklung so drehen, dass die Oberseite nach oben zeigt
  if (pos.length >= 12) { const ax = pos[3] - pos[0], az = pos[5] - pos[2], bx = pos[6] - pos[0], bz = pos[8] - pos[2]; if (az * bx - ax * bz < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // Normale nach oben erzwingen (Reihenfolge der Ecken ist je nach Richtung verschieden)
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0);
  return g;
}

/** Teilt eine Linie in Stücke, die ganz in den Everglades liegen */
function insideRuns(line, poly) {
  const runs = []; let cur = [];
  for (const p of line) { if (inPoly(poly, p[0], p[1])) cur.push(p); else { if (cur.length > 1) runs.push(cur); cur = []; } }
  if (cur.length > 1) runs.push(cur);
  return runs;
}

function shapeGeo(poly, y, grow = 1) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const sh = new THREE.Shape(poly.map(([x, yy]) => { const [a, b] = w(cx + (x - cx) * grow, cy + (yy - cy) * grow); return new THREE.Vector2(a, -b); }));
  const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g;
}

export function Glades({ mangroves = [] }) {
  const g = geos();
  const data = useMemo(() => {
    const glades = gladesPoly(), lakes = lakePolys();
    const lakeGeos = lakes.map(l => shapeGeo(l, GY + 0.004)), shoreGeos = lakes.map(l => shapeGeo(l, GY + 0.002, 1.14));
    const chanLines = CHANNELS.map(c => smoothLine(c, 8));
    const chanGeos = chanLines.flatMap(line => insideRuns(line, glades).map(run => ribbon(run, 1.5, () => GY + 0.004)));
    const trailLines = TRAILS.map(t => ({ ...t, line: smoothLine(t.pts, 8) }));
    const trailGeos = trailLines.map(t => ({ kind: t.kind, geo: ribbon(t.line, t.kind === 'road' ? 1.3 : t.kind === 'board' ? 0.65 : 0.75, (x, y) => (inPoly(glades, x, y) ? GY + (t.kind === 'board' ? 0.035 : 0.007) : 0.664)) }));
    const posts = [];
    trailLines.filter(t => t.kind === 'board').forEach(t => t.line.forEach(([x, y], i) => { if (i % 2) return; const [a, b] = w(x, y); posts.push([a, b]); }));
    // Riedgras, Zypressen, Seerosen
    const r = rng(77), grass = [], cypress = [], pads = [];
    const free = (x, y, m) => inPoly(glades, x, y) && !lakes.some(l => inPoly(l, x, y)) && chanLines.every(l => distLine(l, x, y) > 2.4 + m) && trailLines.every(t => distLine(t.line, x, y) > 1.8 + m) && Math.hypot(x - 48, y - 150) > 8;
    for (let k = 0; k < 900 && grass.length < 520; k++) {
      const cx = -40 + r() * 136, cy = -80 + r() * 400;
      if (!free(cx, cy, 0)) continue;
      for (let n = 0; n < 4; n++) { const x = cx + (r() - 0.5) * 5, y = cy + (r() - 0.5) * 5; if (free(x, y, 0)) { const [a, b] = w(x, y); grass.push([a, b, 1.3 + r() * 1.2, r() < 0.35 ? '#d8c066' : r() < 0.7 ? '#b3c45a' : '#93ad4f']); } }
    }
    for (let k = 0; k < 400 && cypress.length < 70; k++) { const x = -40 + r() * 136, y = -80 + r() * 400; if (free(x, y, 1)) { const [a, b] = w(x, y); cypress.push([a, b, 0.7 + r() * 0.7]); } }
    lakes.forEach(l => { for (let k = 0; k < 40; k++) { const x = Math.min(...l.map(p => p[0])) + r() * 30, y = Math.min(...l.map(p => p[1])) + r() * 30; if (inPoly(l, x, y) && r() < 0.5) { const [a, b] = w(x, y); pads.push([a, b, 0.05 + r() * 0.05]); } } });
    return { lakeGeos, shoreGeos, chanGeos, trailGeos, posts, grass, cypress, pads };
  }, []);
  const mats = useMemo(() => ({
    water: surfaceMaterial('water', { color: '#3f8088', roughness: 0.3, metalness: 0.15 }),
    shore: surfaceMaterial('marsh', { color: '#5d6b3c' }),
    road: surfaceMaterial('asphalt', { color: '#5c5768' }),
    dirt: surfaceMaterial('sand', { color: '#a88b5c' }),
    board: surfaceMaterial('paving', { color: '#9a7448' }),
    grass: new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }),
    cyp: new THREE.MeshStandardMaterial({ color: '#2f5a3a', flatShading: true }),
    trunk: new THREE.MeshStandardMaterial({ color: '#6b5640' }),
    pad: new THREE.MeshStandardMaterial({ color: '#4d9a4a' }),
    post: new THREE.MeshStandardMaterial({ color: '#6b4f32' }),
  }), []);
  useFrame(({ clock }) => { mats.water.userData.uniforms.uTime.value = clock.elapsedTime; });
  const blade = useMemo(() => new THREE.ConeGeometry(0.05, 0.22, 4).translate(0, 0.11, 0), []);
  const cone = useMemo(() => new THREE.ConeGeometry(0.16, 1, 6).translate(0, 0.5, 0), []);
  const disc = useMemo(() => new THREE.CircleGeometry(1, 8).rotateX(-Math.PI / 2), []);
  const setGrass = useMemo(() => ([x, z, s, c]) => { tmp.position.set(x, GY, z); tmp.rotation.set(0, x * 7, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(s, s, s); tmpColor.set(c); }, []);
  const setCyp = useMemo(() => ([x, z, h]) => { tmp.position.set(x, GY + 0.18, z); tmp.rotation.set(0, 0, 0); tmp.quaternion.identity(); tmp.scale.set(h * 0.8, h, h * 0.8); tmpColor.set('#ffffff'); }, []);
  const setTrunk = useMemo(() => ([x, z, h]) => { tmp.position.set(x, GY, z); tmp.quaternion.identity(); tmp.scale.set(1, 0.2 + h * 0.1, 1); tmpColor.set('#ffffff'); }, []);
  const setPad = useMemo(() => ([x, z, s]) => { tmp.position.set(x, GY + 0.008, z); tmp.quaternion.identity(); tmp.scale.set(s, 1, s); tmpColor.set('#ffffff'); }, []);
  const setPost = useMemo(() => ([x, z]) => { tmp.position.set(x, GY - 0.05, z); tmp.quaternion.identity(); tmp.scale.set(0.03, 0.09, 0.03); tmpColor.set('#ffffff'); }, []);
  return (
    <group>
      {data.shoreGeos.map((geo, i) => <mesh key={'s' + i} geometry={geo} material={mats.shore} />)}
      {data.lakeGeos.map((geo, i) => <mesh key={'l' + i} geometry={geo} material={mats.water} />)}
      {data.chanGeos.map((geo, i) => <mesh key={'c' + i} geometry={geo} material={mats.water} />)}
      {data.trailGeos.map((t, i) => <mesh key={'t' + i} geometry={t.geo} material={mats[t.kind]} receiveShadow />)}
      <Instances items={data.posts} geometry={g.box} material={mats.post} set={setPost} />
      <Instances items={data.grass} geometry={blade} material={mats.grass} set={setGrass} />
      <Instances items={data.cypress} geometry={g.stem} material={mats.trunk} set={setTrunk} />
      <Instances items={data.cypress} geometry={cone} material={mats.cyp} set={setCyp} />
      <Instances items={data.pads} geometry={disc} material={mats.pad} set={setPad} />
      <Mangroves data={mangroves} />
      <Crocodiles />
      <Airboat />
    </group>
  );
}

/** Ein Airboat zieht Kreise auf dem großen See */
function Airboat() {
  const ref = useRef(), fan = useRef();
  const [cx, cz] = w(22, 57);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.35;
    if (ref.current) { ref.current.position.set(cx + Math.cos(t) * 0.9, GY + 0.03, cz + Math.sin(t) * 0.55); ref.current.rotation.y = -t - Math.PI / 2; }
    if (fan.current) fan.current.rotation.x = clock.elapsedTime * 20;
  });
  return (
    <group ref={ref}>
      <mesh><boxGeometry args={[0.36, 0.05, 0.18]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
      <mesh position={[0.02, 0.07, 0]}><boxGeometry args={[0.08, 0.1, 0.08]} /><meshStandardMaterial color="#334155" /></mesh>
      <group position={[-0.15, 0.13, 0]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.08, 0.008, 4, 16]} /><meshStandardMaterial color="#9ca3af" /></mesh>
        <mesh ref={fan}><boxGeometry args={[0.01, 0.14, 0.02]} /><meshStandardMaterial color="#111827" /></mesh>
      </group>
    </group>
  );
}

/** Mangroven: breite, flache Krone auf Stelzwurzeln */
function Mangroves({ data }) {
  const g = geos();
  const roots = useMemo(() => data.flatMap(([x, z, s, , rot]) => [0, 1, 2, 3, 4].map(k => [x, z, s, rot + k * 1.26])), [data]);
  const mats = useMemo(() => ({ crown: new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }), root: new THREE.MeshStandardMaterial({ color: '#5b4632' }) }), []);
  const setCrown = useMemo(() => ([x, z, s, col, rot], i) => { tmp.position.set(x, GY + 0.08 + s * 0.42, z); tmp.rotation.set(0.2 * Math.sin(i), rot + i, 0.15 * Math.cos(i)); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(s * 1.3, s * 0.62, s * 1.1); tmpColor.set(col); }, []);
  const setRoot = useMemo(() => ([x, z, s, a]) => { tmp.position.set(x + Math.cos(a) * s * 0.55, GY - 0.01, z + Math.sin(a) * s * 0.55); tmp.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(0.45, 0.1 + s * 0.42, 0.45); tmpColor.set('#ffffff'); }, []);
  return <><Instances items={roots} geometry={g.stem} material={mats.root} set={setRoot} /><Instances items={data} geometry={g.crown} material={mats.crown} set={setCrown} /></>;
}

/** Kleine Krokodile: einige sonnen sich am Ufer, zwei schwimmen langsam */
function Croc({ swim }) {
  const c = '#4a5a2c', d = '#3a4722', belly = '#8a8f5a';
  return (
    <group position={[0, swim ? -0.02 : 0.02, 0]}>
      <mesh position={[0, 0.02, 0]} castShadow><boxGeometry args={[0.18, 0.04, 0.07]} /><meshStandardMaterial color={c} flatShading /></mesh>
      <mesh position={[0, 0.042, 0]}><boxGeometry args={[0.16, 0.012, 0.04]} /><meshStandardMaterial color={d} /></mesh>
      <mesh position={[0.12, 0.018, 0]}><boxGeometry args={[0.07, 0.03, 0.05]} /><meshStandardMaterial color={c} /></mesh>
      <mesh position={[0.18, 0.012, 0]}><boxGeometry args={[0.07, 0.018, 0.034]} /><meshStandardMaterial color={c} /></mesh>
      {[0.012, -0.012].map(z => <mesh key={z} position={[0.13, 0.04, z]}><sphereGeometry args={[0.008, 6, 4]} /><meshStandardMaterial color="#d9c24a" /></mesh>)}
      <mesh position={[-0.15, 0.015, 0]} rotation={[0, 0, 0]}><boxGeometry args={[0.14, 0.024, 0.036]} /><meshStandardMaterial color={c} /></mesh>
      <mesh position={[-0.25, 0.01, 0]}><boxGeometry args={[0.08, 0.016, 0.018]} /><meshStandardMaterial color={d} /></mesh>
      {!swim && [[0.06, 0.045], [0.06, -0.045], [-0.06, 0.045], [-0.06, -0.045]].map(([x, z]) => <mesh key={x + '' + z} position={[x, 0.006, z]}><boxGeometry args={[0.025, 0.012, 0.03]} /><meshStandardMaterial color={belly} /></mesh>)}
    </group>
  );
}
function Crocodiles() {
  const swimmers = useRef([]);
  const spots = useMemo(() => {
    const out = [];
    lakePolys().forEach((l, n) => {
      const cx = l.reduce((s, p) => s + p[0], 0) / l.length, cy = l.reduce((s, p) => s + p[1], 0) / l.length;
      [0.15, 0.55].forEach((f, k) => {
        const [px, py] = l[Math.floor(f * l.length + n * 3) % l.length];
        const ox = px + (px - cx) * 0.12, oy = py + (py - cy) * 0.12; // knapp außerhalb am Ufer
        const [x, z] = w(ox, oy); out.push({ x, z, rot: Math.atan2(cy - oy, cx - ox) * -1 + (k ? 0.4 : -0.3) });
      });
    });
    return out;
  }, []);
  const lakes = useMemo(() => { const l = lakePolys(); return [l[0], l[2]].map(p => { const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length; return w(cx, cy); }); }, []);
  useFrame(({ clock }) => {
    swimmers.current.forEach((m, i) => {
      if (!m) return; const t = clock.elapsedTime * 0.12 + i * 2; const [cx, cz] = lakes[i];
      m.position.set(cx + Math.cos(t) * 0.55, GY, cz + Math.sin(t) * 0.35); m.rotation.y = -t - Math.PI / 2;
    });
  });
  return (
    <>
      {spots.map((s, i) => <group key={i} position={[s.x, GY, s.z]} rotation={[0, s.rot, 0]} scale={1.8}><Croc /></group>)}
      {lakes.map((_, i) => <group key={'s' + i} ref={el => (swimmers.current[i] = el)} scale={1.8}><Croc swim /></group>)}
    </>
  );
}
