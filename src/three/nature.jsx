// Everglades: Seen, Wasserläufe, Wege, Stege und Pflanzen der typischen Lebensräume, ein Airboat, Reiher, Krokodile.
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { w, TRAILS } from './world3d.js';
import { lakePolys, inPoly, smoothLine, channelLines, buildCity } from './cityplan.js';
import { tmp, tmpColor, geos, Instances, surfaceMaterial, facetWaterMaterial } from './shared.jsx';

const GY = 0.65; // Oberkante des Festlands (die Everglades liegen jetzt auf gleicher Höhe wie die Stadt)

/** Band entlang einer Linie (Kartenpunkte); halbe Breite je Punkt (Zahl oder 3. Wert des Punkts) */
function ribbon(line, half, y, extra = 0) {
  const pos = [], idx = [];
  line.forEach((pt, i) => {
    const [x, yy] = pt, hw = (typeof half === 'number' ? half : pt[2]) + extra;
    const [a, b] = line[Math.max(0, i - 1)], [c, d] = line[Math.min(line.length - 1, i + 1)];
    const L = Math.hypot(c - a, d - b) || 1, nx = -(d - b) / L, ny = (c - a) / L;
    const [p, q] = w(x + nx * hw, yy + ny * hw), [r, s] = w(x - nx * hw, yy - ny * hw);
    pos.push(p, y, q, r, y, s);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  });
  // Wicklung so drehen, dass die Oberseite nach oben zeigt
  if (pos.length >= 12) { const ax = pos[3] - pos[0], az = pos[5] - pos[2], bx = pos[6] - pos[0], bz = pos[8] - pos[2]; if (az * bx - ax * bz < 0) for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}

function shapeGeo(poly, y, grow = 1) {
  const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
  const sh = new THREE.Shape(poly.map(([x, yy]) => { const [a, b] = w(cx + (x - cx) * grow, cy + (yy - cy) * grow); return new THREE.Vector2(a, -b); }));
  const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); return g;
}
const off = (m, f = -1) => { m.polygonOffset = true; m.polygonOffsetFactor = f; m.polygonOffsetUnits = f * 2; return m; };

export function Glades({ mangroves = [], shadow = false, lite = false }) {
  const g = geos();
  const flora = useMemo(() => buildCity().flora, []);
  const data = useMemo(() => {
    const lakes = [...lakePolys(), ...flora.ponds];
    const lakeGeos = lakes.map(l => shapeGeo(l, GY + 0.006)), shoreGeos = lakes.map(l => shapeGeo(l, GY + 0.003, 1.16));
    const chans = channelLines();
    const chanGeos = chans.map(c => ribbon(c, null, GY + 0.006)), bankGeos = chans.map(c => ribbon(c, null, GY + 0.003, 0.9));
    const trailLines = TRAILS.map(t => ({ ...t, line: smoothLine(t.pts, 8) }));
    const trailGeos = trailLines.map(t => ({ kind: t.kind, geo: ribbon(t.line, t.kind === 'road' ? 1.3 : t.kind === 'board' ? 0.65 : 0.75, GY + (t.kind === 'board' ? 0.035 : 0.012)) }));
    const posts = [];
    trailLines.filter(t => t.kind === 'board').forEach(t => t.line.forEach(([x, y], i) => { if (i % 2) return; const [a, b] = w(x, y); posts.push([a, b]); }));
    // Bäume in Teile zerlegen (je Teil eine instanzierte Form)
    const cypTiers = flora.cypress.flatMap(([x, z, h, c]) => [[x, z, h, c, 0.42, 0.25], [x, z, h, c, 0.62, 0.19], [x, z, h, c, 0.8, 0.12]]);
    const oakCrowns = flora.oaks.flatMap(([x, z, s, k, a], i) => [[x, z, s, k, a, 0], [x + Math.cos(a) * s * 0.7, z + Math.sin(a) * s * 0.7, s * 0.8, k, a, 1], [x - Math.cos(a + 0.8) * s * 0.6, z - Math.sin(a + 0.8) * s * 0.6, s * 0.7, k, a, 2]]);
    const moss = flora.oaks.filter(o => o[3] === 'oak').flatMap(([x, z, s, , a]) => [0, 2.1, 4.2].map(k => [x + Math.cos(a + k) * s * 0.75, z + Math.sin(a + k) * s * 0.75, s]));
    const pineCrowns = flora.pines.flatMap(([x, z, h, a]) => [[x, z, h, 0], [x + Math.cos(a) * 0.08, z + Math.sin(a) * 0.08, h, 1], [x - Math.cos(a + 1) * 0.07, z - Math.sin(a + 1) * 0.07, h, 2]]);
    const fans = flora.palmetto.flatMap(([x, z, s, a, c]) => [0, 1, 2, 3, 4, 5].map(k => [x, z, s, a + k * 1.05, c, k]));
    return { lakeGeos, shoreGeos, chanGeos, bankGeos, trailGeos, posts, cypTiers, oakCrowns, moss, pineCrowns, fans };
  }, [flora]);
  const mats = useMemo(() => ({
    water: lite ? off(new THREE.MeshLambertMaterial({ color: '#2a5f6e' }), -2) : off(facetWaterMaterial('#2a5f6e', 0.8, 3), -2),
    shore: off(surfaceMaterial('marsh', { color: '#6b6a40' })),
    road: off(surfaceMaterial('asphalt', { color: '#5c5768' }), -3),
    dirt: off(surfaceMaterial('sand', { color: '#a88b5c' }), -3),
    board: surfaceMaterial('paving', { color: '#9a7448' }),
    plant: new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1, side: THREE.DoubleSide }),
    bark: new THREE.MeshStandardMaterial({ roughness: 1 }),
    moss: new THREE.MeshStandardMaterial({ color: '#a7b39b', flatShading: true, roughness: 1 }),
    pad: new THREE.MeshStandardMaterial({ roughness: 0.8 }),
    post: new THREE.MeshStandardMaterial({ color: '#6b4f32' }),
    white: new THREE.MeshStandardMaterial({ color: '#fbfbf7', roughness: 0.7 }),
    leg: new THREE.MeshStandardMaterial({ color: '#2b2b2b' }),
    spike: new THREE.MeshStandardMaterial({ color: '#7d5fd0', roughness: 0.8 }),
  }), [lite]);
  // Stilles Wasser: keine Wellenbewegung (uTime bleibt 0, nur die Facetten glitzern)
  const G = useMemo(() => ({
    blade: new THREE.ConeGeometry(0.05, 0.22, 4).translate(0, 0.11, 0),
    cone: new THREE.ConeGeometry(1, 1, 7).translate(0, 0.5, 0),
    down: new THREE.ConeGeometry(1, 1, 5).rotateX(Math.PI).translate(0, -0.5, 0),
    fan: new THREE.CircleGeometry(1, 7, -0.55, 1.1).rotateX(-Math.PI / 2),
    disc: new THREE.CircleGeometry(1, 8).rotateX(-Math.PI / 2),
    body: new THREE.SphereGeometry(1, 6, 4),
  }), []);
  const S_ = useMemo(() => ({
    grass: ([x, z, s, c]) => { tmp.position.set(x, GY, z); tmp.rotation.set((x * 13 % 1) * 0.3, x * 7, (z * 11 % 1) * 0.3); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(s, s, s); tmpColor.set(c); },
    cypTrunk: ([x, z, h]) => { tmp.position.set(x, GY, z); tmp.quaternion.identity(); tmp.scale.set(1.4, h * 0.9, 1.4); tmpColor.set('#7a6a58'); },
    cypTier: ([x, z, h, c, at, rr]) => { tmp.position.set(x, GY + h * at, z); tmp.rotation.set(0, x * 5, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(h * rr, h * 0.3, h * rr); tmpColor.set(c); },
    oakTrunk: ([x, z, s, k]) => { tmp.position.set(x, GY, z); tmp.quaternion.identity(); tmp.scale.set(2.2 + s * 2, 0.28 + s * 0.4, 2.2 + s * 2); tmpColor.set(k === 'gumbo' ? '#b8664b' : '#5b4632'); },
    oakCrown: ([x, z, s, k, a, j]) => { tmp.position.set(x, GY + 0.36 + s * 0.55 - j * 0.05, z); tmp.rotation.set(0.2 * j, a + j, 0.1); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(s * 1.25, s * 0.62, s * 1.1); tmpColor.set(k === 'gumbo' ? ['#6a9a48', '#5f8f42', '#73a24f'][j] : ['#3f6e3a', '#4a7a3c', '#35603a'][j]); },
    moss: ([x, z, s]) => { tmp.position.set(x, GY + 0.36 + s * 0.3, z); tmp.quaternion.identity(); tmp.scale.set(0.035, 0.14 + s * 0.2, 0.035); tmpColor.set('#ffffff'); },
    shrub: ([x, z, s, c]) => { tmp.position.set(x, GY + s * 0.4, z); tmp.rotation.set(0, x * 3, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(s * 1.3, s * 0.8, s * 1.2); tmpColor.set(c); },
    pineTrunk: ([x, z, h]) => { tmp.position.set(x, GY, z); tmp.quaternion.identity(); tmp.scale.set(0.8, h, 0.8); tmpColor.set('#7b5a3c'); },
    pineCrown: ([x, z, h, j]) => { tmp.position.set(x, GY + h * (0.9 + j * 0.05) - j * 0.1, z); tmp.rotation.set(0.3 * j, x * 9 + j, 0); tmp.quaternion.setFromEuler(tmp.rotation); const s = 0.17 - j * 0.03; tmp.scale.set(s * 1.4, s * 0.55, s * 1.2); tmpColor.set(['#2f5a35', '#3a6b3c', '#335f37'][j]); },
    fan: ([x, z, s, a, c, k]) => { tmp.position.set(x, GY + 0.015, z); tmp.rotation.set(0, a, 0.45 + (k % 3) * 0.25); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.setScalar(s * 0.13); tmpColor.set(c).offsetHSL(0, 0, (k % 2) * 0.04); },
    pick: ([x, z, s, a]) => { tmp.position.set(x, GY, z); tmp.rotation.set(0, a, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(0.05 * s, 0.13 * s, 0.05 * s); tmpColor.set('#3f8a3c'); },
    spike: ([x, z, s]) => { tmp.position.set(x + 0.01, GY + 0.11 * s, z); tmp.quaternion.identity(); tmp.scale.set(0.012 * s, 0.07 * s, 0.012 * s); tmpColor.set('#ffffff'); },
    pad: ([x, z, s, fl]) => { tmp.position.set(x, GY + 0.009, z); tmp.quaternion.identity(); tmp.scale.set(s, 1, s); tmpColor.set(fl ? '#5aa24f' : '#4d9a4a'); },
    flower: ([x, z, s]) => { tmp.position.set(x + s * 0.3, GY + 0.014, z); tmp.quaternion.identity(); tmp.scale.set(0.018, 0.012, 0.018); tmpColor.set('#ffffff'); },
    egBody: ([x, z, a]) => { tmp.position.set(x, GY + 0.1, z); tmp.rotation.set(0, a, 0.35); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(0.05, 0.026, 0.024); tmpColor.set('#ffffff'); },
    egNeck: ([x, z, a]) => { tmp.position.set(x + Math.cos(a) * 0.035, GY + 0.11, z - Math.sin(a) * 0.035); tmp.rotation.set(0, a, -0.25); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(0.25, 0.08, 0.25); tmpColor.set('#ffffff'); },
    egLeg: ([x, z]) => { tmp.position.set(x, GY, z); tmp.quaternion.identity(); tmp.scale.set(0.12, 0.085, 0.12); tmpColor.set('#ffffff'); },
    post: ([x, z]) => { tmp.position.set(x, GY - 0.05, z); tmp.quaternion.identity(); tmp.scale.set(0.03, 0.09, 0.03); tmpColor.set('#ffffff'); },
  }), []);
  const f = flora, d = data;
  return (
    <group>
      {d.shoreGeos.map((geo, i) => <mesh key={'s' + i} geometry={geo} material={mats.shore} receiveShadow />)}
      {d.bankGeos.map((geo, i) => <mesh key={'b' + i} geometry={geo} material={mats.shore} receiveShadow />)}
      {d.lakeGeos.map((geo, i) => <mesh key={'l' + i} geometry={geo} material={mats.water} />)}
      {d.chanGeos.map((geo, i) => <mesh key={'c' + i} geometry={geo} material={mats.water} />)}
      {d.trailGeos.map((t, i) => <mesh key={'t' + i} geometry={t.geo} material={mats[t.kind]} receiveShadow />)}
      <Instances items={d.posts} geometry={g.box} material={mats.post} set={S_.post} />
      <Instances items={f.grass} geometry={G.blade} material={mats.plant} set={S_.grass} />
      <Instances items={f.cypress} geometry={g.stem} material={mats.bark} set={S_.cypTrunk} shadow={shadow} />
      <Instances items={d.cypTiers} geometry={G.cone} material={mats.plant} set={S_.cypTier} shadow={shadow} />
      <Instances items={f.oaks} geometry={g.stem} material={mats.bark} set={S_.oakTrunk} shadow={shadow} />
      <Instances items={d.oakCrowns} geometry={g.crown} material={mats.plant} set={S_.oakCrown} shadow={shadow} />
      <Instances items={d.moss} geometry={G.down} material={mats.moss} set={S_.moss} />
      <Instances items={f.shrubs} geometry={g.crown} material={mats.plant} set={S_.shrub} />
      <Instances items={f.pines} geometry={g.stem} material={mats.bark} set={S_.pineTrunk} shadow={shadow} />
      <Instances items={d.pineCrowns} geometry={g.crown} material={mats.plant} set={S_.pineCrown} shadow={shadow} />
      <Instances items={d.fans} geometry={G.fan} material={mats.leaf} set={S_.fan} />
      <Instances items={f.pickerel} geometry={G.cone} material={mats.plant} set={S_.pick} />
      <Instances items={f.pickerel} geometry={G.cone} material={mats.spike} set={S_.spike} />
      <Instances items={f.pads} geometry={G.disc} material={mats.pad} set={S_.pad} />
      <Instances items={f.pads.filter(p => p[3])} geometry={G.body} material={mats.white} set={S_.flower} />
      {!lite && <>
        <Instances items={f.egrets} geometry={G.body} material={mats.white} set={S_.egBody} />
        <Instances items={f.egrets} geometry={g.stem} material={mats.white} set={S_.egNeck} />
        <Instances items={f.egrets} geometry={g.stem} material={mats.leg} set={S_.egLeg} />
      </>}
      <Mangroves data={mangroves} />
      {!lite && <><Crocodiles /><Airboat /><FlyingEgrets /></>}
    </group>
  );
}

/** Ein paar Silberreiher fliegen langsame Kreise über den Sümpfen */
function FlyingEgrets() {
  const birds = useRef([]);
  const list = useMemo(() => [[20, 120, 9, 0], [10, 230, 12, 2], [60, 40, 8, 4]].map(([x, y, r, p]) => ({ c: w(x, y), r: r / 8, p })), []);
  useFrame(({ clock }) => {
    birds.current.forEach((b, i) => {
      if (!b) return; const L = list[i], t = clock.elapsedTime * 0.25 + L.p;
      b.position.set(L.c[0] + Math.cos(t) * L.r, 2.1 + Math.sin(t * 2) * 0.1, L.c[1] + Math.sin(t) * L.r); b.rotation.y = -t;
      const fl = Math.sin(clock.elapsedTime * 5 + i) * 0.5; b.children[1].rotation.z = fl; b.children[2].rotation.z = -fl;
    });
  });
  return list.map((_, i) => (
    <group key={i} ref={el => (birds.current[i] = el)}>
      <mesh scale={[0.03, 0.03, 0.09]}><sphereGeometry args={[1, 6, 4]} /><meshStandardMaterial color="#fbfbf7" /></mesh>
      <mesh position={[0.08, 0, 0]}><boxGeometry args={[0.16, 0.006, 0.06]} /><meshStandardMaterial color="#fbfbf7" /></mesh>
      <mesh position={[-0.08, 0, 0]}><boxGeometry args={[0.16, 0.006, 0.06]} /><meshStandardMaterial color="#fbfbf7" /></mesh>
    </group>
  ));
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
