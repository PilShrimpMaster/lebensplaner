// Bekannte Bauwerke für das Miami-Gefühl: Miami Tower, Arena am Bayfront, Kunstmuseum mit hängenden Gärten,
// Wynwood mit bunten Wandbildern, Vizcaya mit Gärten, Ballpark in Little Havana, Metromover und Stiltsville.
// Alle Formen sind eigene, vereinfachte Low-Poly-Modelle (keine Logos, keine Schriftzüge der echten Orte).
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { w, rng } from './world3d.js';
import { reservedCenter } from './cityplan.js';
import { geos, windowMaterial } from './shared.jsx';

const B0 = 0.6;
const Box = ({ p, s, c, m, ...rest }) => <mesh position={p} material={m} {...rest}><boxGeometry args={s} />{!m && <meshStandardMaterial color={c} flatShading />}</mesh>;
function useNight(make, night) {
  const m = useMemo(make, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (m.userData.uniforms) m.userData.uniforms.uNight.value = night; }, [m, night]);
  return m;
}
const glow = () => new THREE.MeshBasicMaterial({ toneMapped: false });

/* ---------- Miami Tower: Turm mit D-förmigem Grundriss (halbrund zur Bucht), oben drei gestufte Halbrund-Etagen,
 * deren runde Fassaden nachts in wechselnden Farben leuchten. Darunter ein breiter Parkhaus-Sockel. ---------- */
function dShape(R, back) {
  const s = new THREE.Shape();
  s.moveTo(-back, -R); s.lineTo(0, -R); s.absarc(0, 0, R, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-back, R); s.lineTo(-back, -R);
  return s;
}
function dGeo(R, back, h) { const g = new THREE.ExtrudeGeometry(dShape(R, back), { depth: h, bevelEnabled: false, curveSegments: 10 }); g.rotateX(-Math.PI / 2); return g; }
function MiamiTower({ night, lite }) {
  const [x, z] = reservedCenter('mtower');
  const body = useNight(() => { const m = windowMaterial([3.4, 5.6]); m.color.set('#eef2f6'); return m; }, night);
  const garage = useNight(() => { const m = windowMaterial([4, 2.2]); m.color.set('#d9d6cf'); return m; }, night);
  const crown = useMemo(() => [glow(), glow(), glow()], []);
  useFrame(({ clock }) => {
    const t = lite ? 0 : clock.elapsedTime * 0.1, on = night > 0.3;
    crown.forEach((m, i) => m.color.setHSL((t + i * 0.12) % 1, on ? 0.85 : 0.05, on ? 0.55 : 0.93).multiplyScalar(on ? 1.8 : 1));
  });
  const R = 0.36, BACK = 0.34, H = 3.1, TH = 0.34;
  const G = useMemo(() => ({
    body: dGeo(R, BACK, H),
    tiers: [0, 1, 2].map(i => ({ shell: dGeo(R - i * 0.1, BACK, TH), glowR: R - i * 0.1 })),
  }), []);
  return (
    <group position={[x, B0, z]}>
      <Box p={[0, 0.03, 0]} s={[1.3, 0.06, 1.3]} c="#cfcac1" receiveShadow />
      <Box p={[-0.1, 0.33, 0]} s={[1.1, 0.6, 1.1]} m={garage} castShadow />
      <Box p={[-0.1, 0.645, 0]} s={[1.12, 0.03, 1.12]} c="#f5f5f4" />
      {/* Turm (halbrund nach Osten zur Bucht) */}
      <mesh geometry={G.body} position={[0.05, 0.66, 0]} material={body} castShadow />
      {G.tiers.map((t, i) => {
        const y = 0.66 + H + i * TH;
        return (
          <group key={i} position={[0.05, y, 0]}>
            <mesh geometry={t.shell} castShadow><meshStandardMaterial color="#f8fafc" flatShading /></mesh>
            <mesh position={[0, TH - 0.07, 0]} material={crown[i]}><cylinderGeometry args={[t.glowR + 0.005, t.glowR + 0.005, 0.07, 24, 1, true, 0, Math.PI]} /></mesh>
          </group>
        );
      })}
      <mesh position={[-0.15, 0.66 + H + 3 * TH + 0.12, 0]}><boxGeometry args={[0.01, 0.24, 0.01]} /><meshStandardMaterial color="#9ca3af" /></mesh>
    </group>
  );
}

/* ---------- Arena am Bayfront: runde Halle mit flacher Kuppel und Lichtring ---------- */
function Arena({ night }) {
  const [x, z] = reservedCenter('arena');
  const ring = useMemo(glow, []);
  useEffect(() => { ring.color.set(night > 0.3 ? '#ff3d8b' : '#e2e8f0').multiplyScalar(night > 0.3 ? 2 : 1); }, [night, ring]);
  return (
    <group position={[x, B0, z]}>
      <Box p={[0, 0.03, 0]} s={[1.3, 0.06, 1.3]} c="#cfd4da" receiveShadow />
      <mesh position={[0, 0.2, 0]} castShadow><cylinderGeometry args={[0.58, 0.62, 0.3, 20]} /><meshStandardMaterial color="#f1f5f9" flatShading /></mesh>
      <mesh position={[0, 0.2, 0]}><cylinderGeometry args={[0.625, 0.625, 0.08, 20, 1, true]} /><meshStandardMaterial color="#1e3a5f" flatShading side={THREE.DoubleSide} /></mesh>
      <mesh position={[0, 0.35, 0]} scale={[1, 0.32, 1]} castShadow><sphereGeometry args={[0.58, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#e5e7eb" flatShading /></mesh>
      <mesh position={[0, 0.36, 0]} rotation={[-Math.PI / 2, 0, 0]} material={ring}><torusGeometry args={[0.6, 0.018, 4, 32]} /></mesh>
      <mesh position={[0, 0.54, 0]}><cylinderGeometry args={[0.16, 0.18, 0.04, 12]} /><meshStandardMaterial color="#94a3b8" flatShading /></mesh>
    </group>
  );
}

/* ---------- Kunstmuseum an der Bucht: großes, flaches Dach auf schlanken Stützen mit hängenden Gärten ---------- */
function Museum({ night }) {
  const [x, z] = reservedCenter('museum');
  const glass = useNight(() => { const m = windowMaterial([6, 3]); m.color.set('#cbd5e1'); return m; }, night);
  const plants = useMemo(() => { const r = rng(808), out = []; for (let i = 0; i < 16; i++) out.push([-0.55 + (i % 8) * 0.157, i < 8 ? -0.4 : 0.4, 0.14 + r() * 0.16]); return out; }, []);
  return (
    <group position={[x, B0, z]}>
      <Box p={[0, 0.05, 0]} s={[1.3, 0.1, 1.0]} c="#e7e5e4" receiveShadow />
      <Box p={[0, 0.25, 0]} s={[0.8, 0.3, 0.55]} m={glass} castShadow />
      <Box p={[0, 0.58, 0]} s={[1.3, 0.04, 1.0]} c="#f5f5f4" castShadow />
      {[-0.58, -0.2, 0.2, 0.58].flatMap(px => [-0.44, 0.44].map(pz => <Box key={px + ',' + pz} p={[px, 0.34, pz]} s={[0.025, 0.48, 0.025]} c="#e7e5e4" />))}
      {plants.map(([px, pz, h], i) => <mesh key={i} position={[px, 0.56 - h / 2, pz]}><cylinderGeometry args={[0.035, 0.03, h, 6]} /><meshStandardMaterial color={i % 3 ? '#4d8b3e' : '#6aa84f'} flatShading /></mesh>)}
      <Box p={[0, 0.11, 0.48]} s={[1.0, 0.02, 0.06]} c="#a8a29e" />
    </group>
  );
}

/* ---------- Wynwood: niedrige Lagerhallen mit bunten Wandbildern ---------- */
function muralTexture(seed) {
  const r = rng(seed), c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d');
  const pal = ['#ff3d8b', '#35e0ff', '#ffd166', '#8338ec', '#06d6a0', '#ff6b35', '#3a86ff', '#f72585', '#fef08a'];
  g.fillStyle = pal[Math.floor(r() * pal.length)]; g.fillRect(0, 0, 256, 96);
  for (let i = 0; i < 9; i++) { g.fillStyle = pal[Math.floor(r() * pal.length)]; g.beginPath(); g.arc(r() * 256, r() * 96, 10 + r() * 34, 0, Math.PI * 2); g.fill(); }
  for (let i = 0; i < 6; i++) { g.strokeStyle = pal[Math.floor(r() * pal.length)]; g.lineWidth = 4 + r() * 8; g.beginPath(); g.moveTo(r() * 256, r() * 96); g.bezierCurveTo(r() * 256, r() * 96, r() * 256, r() * 96, r() * 256, r() * 96); g.stroke(); }
  for (let i = 0; i < 4; i++) { g.fillStyle = pal[Math.floor(r() * pal.length)]; g.save(); g.translate(r() * 256, r() * 96); g.rotate(r() * 3); g.fillRect(-20, -6, 40 + r() * 30, 12); g.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function Wynwood() {
  const [x, z] = reservedCenter('wynwood');
  const halls = useMemo(() => [[-1.12, -0.25, 1.0, 0.24, 0.62], [-0.65, 0.33, 0.62, 0.3, 0.5], [0.45, -0.3, 0.9, 0.28, 0.55], [1.0, 0.3, 0.8, 0.22, 0.55]].map(([px, pz, sx, sy, sz], i) => {
    const m = new THREE.MeshStandardMaterial({ map: muralTexture(90 + i * 7), roughness: 0.9 }), top = new THREE.MeshStandardMaterial({ color: '#9ca3af', roughness: 1 });
    return { px, pz, sx, sy, sz, mats: [m, m, top, top, m, m] };
  }), []);
  return (
    <group position={[x, B0, z]}>
      <Box p={[0, 0.03, 0]} s={[3.05, 0.06, 1.3]} c="#9b9893" receiveShadow />
      {halls.map((h, i) => <mesh key={i} position={[h.px, 0.06 + h.sy / 2, h.pz]} material={h.mats} castShadow><boxGeometry args={[h.sx, h.sy, h.sz]} /></mesh>)}
      {[[-0.1, 0.35], [0.15, 0.4], [-0.15, -0.45]].map(([px, pz], i) => <Box key={i} p={[px, 0.12, pz]} s={[0.18, 0.12, 0.09]} c={['#ffd166', '#35e0ff', '#ff8fab'][i]} />)}
    </group>
  );
}

/* ---------- Vizcaya: Villa mit Ecktürmen, Ziegeldächern, Gartenparterre und Steinbarke in der Bucht ---------- */
function Vizcaya() {
  const [x, z] = reservedCenter('vizcaya');
  const g = geos();
  const roof = <meshStandardMaterial color="#c2603e" flatShading />;
  const [bx, bz] = w(251, 203);
  return (
    <group>
      <group position={[x, B0, z]}>
        <Box p={[0, 0.03, 0]} s={[1.3, 0.06, 1.3]} c="#7fb069" receiveShadow />
        <Box p={[0.25, 0.25, 0]} s={[0.62, 0.38, 0.62]} c="#f3e7cf" castShadow />
        <mesh geometry={g.hip} position={[0.25, 0.44, 0]} scale={[0.66, 0.16, 0.66]}>{roof}</mesh>
        <Box p={[0.25, 0.27, 0]} s={[0.3, 0.42, 0.3]} c="#7fb069" />
        {[[-0.06, -0.31], [-0.06, 0.31], [0.56, -0.31], [0.56, 0.31]].map(([px, pz]) => (
          <group key={px + ',' + pz} position={[px, 0, pz]}>
            <Box p={[0, 0.27, 0]} s={[0.16, 0.48, 0.16]} c="#efe0c2" castShadow />
            <mesh geometry={g.hip} position={[0, 0.51, 0]} scale={[0.18, 0.12, 0.18]}>{roof}</mesh>
          </group>
        ))}
        {/* Parterre: Hecken in Mustern und ein Brunnen */}
        {[-0.32, -0.5].flatMap(px => [-0.4, -0.13, 0.13, 0.4].map(pz => <Box key={px + ',' + pz} p={[px, 0.09, pz]} s={[0.14, 0.05, 0.2]} c="#2f6b3a" />))}
        <mesh position={[-0.41, 0.09, 0]}><cylinderGeometry args={[0.07, 0.08, 0.05, 10]} /><meshStandardMaterial color="#e7e5e4" /></mesh>
        <mesh position={[-0.41, 0.12, 0]}><cylinderGeometry args={[0.05, 0.05, 0.01, 10]} /><meshStandardMaterial color="#5fa8d3" /></mesh>
      </group>
      <group position={[bx, 0.2, bz]}>
        <Box p={[0, 0.06, 0]} s={[0.24, 0.16, 0.9]} c="#d6cfc0" castShadow />
        {[-0.3, 0, 0.3].map(pz => <Box key={pz} p={[0, 0.2, pz]} s={[0.12, 0.12, 0.08]} c="#e7e0d0" />)}
      </group>
    </group>
  );
}

/* ---------- Ballpark in Little Havana: Stadion mit weißem, mehrteiligem Schiebedach ---------- */
function Ballpark({ night }) {
  const [x, z] = reservedCenter('ballpark');
  const band = useMemo(glow, []);
  useEffect(() => { band.color.set(night > 0.3 ? '#35e0ff' : '#38bdf8').multiplyScalar(night > 0.3 ? 1.6 : 0.8); }, [night, band]);
  return (
    <group position={[x, B0, z]}>
      <Box p={[0, 0.03, 0]} s={[3.05, 0.06, 1.3]} c="#d4d0c8" receiveShadow />
      <mesh position={[0, 0.2, 0]} scale={[1.32, 1, 0.56]} castShadow><cylinderGeometry args={[1, 1, 0.3, 24]} /><meshStandardMaterial color="#f8fafc" flatShading /></mesh>
      <mesh position={[0, 0.26, 0]} scale={[1.325, 1, 0.565]} material={band}><cylinderGeometry args={[1, 1, 0.05, 24, 1, true]} /></mesh>
      {[-0.75, -0.25, 0.25, 0.75].map((px, i) => <Box key={px} p={[px, 0.4 + (i % 2) * 0.02, 0]} s={[0.5, 0.06, 0.95 - Math.abs(px) * 0.25]} c={i % 2 ? '#e5e7eb' : '#f1f5f9'} castShadow />)}
      {[-1.2, 1.2].map(px => <Box key={px} p={[px, 0.5, 0]} s={[0.04, 0.6, 0.04]} c="#cbd5e1" />)}
    </group>
  );
}

/* ---------- Metromover: aufgeständerte Bahnschleife durch Downtown mit fahrendem Zug ---------- */
const LOOP = [[206, 84], [234, 84], [234, 126], [206, 126]];
function Metromover({ lite }) {
  const g = geos();
  const train = useRef();
  const DECK = B0 + 0.78;
  const { segs, pillars, total } = useMemo(() => {
    const segs = [], pillars = []; let total = 0;
    LOOP.forEach((a, i) => {
      const b = LOOP[(i + 1) % LOOP.length], [ax, az] = w(...a), [bx, bz] = w(...b), len = Math.hypot(bx - ax, bz - az);
      segs.push({ ax, az, bx, bz, len, start: total }); total += len;
      for (let t = 0; t < len; t += 0.65) pillars.push([ax + (bx - ax) * t / len, az + (bz - az) * t / len]);
    });
    return { segs, pillars, total };
  }, []);
  const posAt = d => { d = ((d % total) + total) % total; const s = segs.find(q => d >= q.start && d < q.start + q.len) || segs[0]; const t = (d - s.start) / s.len; return [s.ax + (s.bx - s.ax) * t, s.az + (s.bz - s.az) * t, Math.atan2(-(s.bz - s.az), s.bx - s.ax)]; };
  useFrame(({ clock }) => {
    if (!train.current) return;
    const d = lite ? 2 : clock.elapsedTime * 0.45;
    train.current.children.forEach((car, i) => { const [px, pz, a] = posAt(d - i * 0.36); car.position.set(px, DECK + 0.08, pz); car.rotation.y = a; });
  });
  return (
    <group>
      {segs.map((s, i) => <mesh key={i} position={[(s.ax + s.bx) / 2, DECK, (s.az + s.bz) / 2]} rotation={[0, Math.atan2(-(s.bz - s.az), s.bx - s.ax), 0]} castShadow><boxGeometry args={[s.len + 0.12, 0.06, 0.12]} /><meshStandardMaterial color="#e2e8f0" flatShading /></mesh>)}
      {pillars.map(([px, pz], i) => <mesh key={i} geometry={g.box} position={[px, B0, pz]} scale={[0.05, DECK - B0, 0.05]}><meshStandardMaterial color="#cbd5e1" /></mesh>)}
      <group ref={train}>
        {[0, 1].map(i => (
          <group key={i}>
            <Box p={[0, 0, 0]} s={[0.32, 0.11, 0.1]} c="#f8fafc" castShadow />
            <Box p={[0, 0.015, 0]} s={[0.33, 0.035, 0.105]} c="#1e3a8a" />
            <Box p={[0, -0.035, 0]} s={[0.3, 0.012, 0.102]} c="#0ea5e9" />
          </group>
        ))}
      </group>
    </group>
  );
}

/* ---------- Stiltsville: Holzhäuser auf Pfählen draußen in der Bucht ---------- */
function Stiltsville() {
  const g = geos();
  const houses = [[322, 286, '#f9a8d4', 0.2], [336, 292, '#7dd3fc', -0.3], [328, 302, '#fde68a', 0.5], [345, 284, '#a7f3d0', 0.1], [314, 298, '#fdba74', -0.2]];
  return houses.map(([mx, my, col, rot], i) => {
    const [x, z] = w(mx, my);
    return (
      <group key={i} position={[x, 0.2, z]} rotation={[0, rot, 0]}>
        {[[-0.16, -0.12], [0.16, -0.12], [-0.16, 0.12], [0.16, 0.12]].map(([px, pz]) => <mesh key={px + ',' + pz} geometry={g.box} position={[px, -0.1, pz]} scale={[0.03, 0.42, 0.03]}><meshStandardMaterial color="#5b4632" /></mesh>)}
        <Box p={[0, 0.33, 0]} s={[0.5, 0.025, 0.38]} c="#a47148" castShadow />
        <Box p={[-0.04, 0.44, 0]} s={[0.32, 0.2, 0.26]} c={col} castShadow />
        <mesh geometry={g.hip} position={[-0.04, 0.54, 0]} scale={[0.36, 0.1, 0.3]}><meshStandardMaterial color="#64748b" flatShading /></mesh>
      </group>
    );
  });
}

export function Miami({ night, lite }) {
  return (
    <>
      <MiamiTower night={night} lite={lite} />
      <Arena night={night} />
      <Museum night={night} />
      <Wynwood />
      <Vizcaya />
      <Ballpark night={night} />
      <Metromover lite={lite} />
      <Stiltsville />
    </>
  );
}
