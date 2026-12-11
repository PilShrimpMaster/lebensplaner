// Die begehbare 3D-Stadt: stilisiertes Miami als Diorama (React Three Fiber).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { PLACES, AREAS } from '../logic/world.js';
import { LAND, GLADES, BRIDGES, w, buildContainers, moodAt, sunPos } from './world3d.js';
import { buildCity, ROADS, LEAF } from './cityplan.js';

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

/* ---------- Geometrien und Materialien (einmal erzeugt, von allen Instanzen geteilt) ---------- */
let GEO;
function geos() {
  if (GEO) return GEO;
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  let cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 8); cyl.translate(0, 0.5, 0); cyl = cyl.toNonIndexed(); cyl.computeVertexNormals(); // achteckig, flache Seiten für die Fenster
  const hip = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4); hip.rotateY(Math.PI / 4); hip.translate(0, 0.5, 0);
  const tri = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
  const gab = new THREE.ExtrudeGeometry(tri, { depth: 1, bevelEnabled: false }); gab.translate(0, 0, -0.5);
  const flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
  const trunk = new THREE.CylinderGeometry(0.035, 0.06, 1, 5); trunk.translate(0, 0.5, 0);
  const leaf = new THREE.ConeGeometry(0.15, 1, 4); leaf.rotateZ(-Math.PI / 2); leaf.translate(0.5, 0, 0); leaf.scale(1, 0.22, 1); leaf.rotateZ(-0.5);
  const crown = new THREE.IcosahedronGeometry(1, 1);
  const stem = new THREE.CylinderGeometry(0.025, 0.04, 1, 5); stem.translate(0, 0.5, 0);
  GEO = { box, cyl, hip, gab, flat, trunk, leaf, crown, stem };
  return GEO;
}

/** Fenster werden im Shader aus der Weltposition berechnet: gleich große Fenster an jedem Gebäude, nachts beleuchtet */
function windowMaterial(dens) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.7 });
  m.userData.uniforms = { uNight: { value: 0 }, uDens: { value: new THREE.Vector2(...dens) } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          mat4 wm = modelMatrix * instanceMatrix;
        #else
          mat4 wm = modelMatrix;
        #endif
        vWPos = (wm * vec4(transformed, 1.0)).xyz;
        vWN = normalize(mat3(wm) * objectNormal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWN;\nuniform float uNight;\nuniform vec2 uDens;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float side = 1.0 - step(0.45, abs(vWN.y));
          vec2 n2 = normalize(vWN.xz + vec2(1e-4));
          vec2 cell = vec2(dot(vWPos.xz, vec2(-n2.y, n2.x)) * uDens.x, (vWPos.y - 0.66) * uDens.y);
          vec2 f = fract(cell); vec2 id = floor(cell);
          float win = step(0.24, f.x) * step(f.x, 0.76) * step(0.3, f.y) * step(f.y, 0.78) * side * step(0.5, cell.y);
          float h = fract(sin(dot(vec3(id, floor(dot(vWPos.xz, n2) * 4.0)), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.52, 0.68), win * 0.8);
          vec3 wc = mix(vec3(1.0, 0.78, 0.45), vec3(0.62, 0.9, 1.0), step(0.82, h));
          totalEmissiveRadiance += wc * win * step(0.4, h) * uNight * 1.4;
        }`);
  };
  return m;
}

function Instances({ items, geometry, material, shadow, set }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    items.forEach((it, i) => { set(it, i); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); m.setColorAt(i, tmpColor); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [items, set]);
  if (!items.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={shadow} receiveShadow frustumCulled={false} />;
}

const setPart = ([, x, y, z, sx, sy, sz, col, rot = 0]) => { tmp.position.set(x, y, z); tmp.rotation.set(0, rot, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(sx, sy, sz); tmpColor.set(col); };

function Buildings({ parts, night, shadow }) {
  const g = geos();
  const mats = useMemo(() => ({
    tower: windowMaterial([5, 4.2]), house: windowMaterial([3.4, 3]),
    plain: new THREE.MeshStandardMaterial({ roughness: 0.8 }), roof: new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
    neon: new THREE.MeshBasicMaterial({ toneMapped: false }),
  }), []);
  useEffect(() => {
    mats.tower.userData.uniforms.uNight.value = night; mats.house.userData.uniforms.uNight.value = night;
    mats.neon.color.setScalar(0.85 + night * 1.8);
  }, [night, mats]);
  const by = useMemo(() => { const o = {}; for (const p of parts) (o[p[0]] ||= []).push(p); return o; }, [parts]);
  return (
    <>
      <Instances items={by.tw || []} geometry={g.box} material={mats.tower} shadow={shadow} set={setPart} />
      <Instances items={by.tc || []} geometry={g.cyl} material={mats.tower} shadow={shadow} set={setPart} />
      <Instances items={by.hw || []} geometry={g.box} material={mats.house} shadow={shadow} set={setPart} />
      <Instances items={by.bx || []} geometry={g.box} material={mats.plain} shadow={shadow} set={setPart} />
      <Instances items={by.hip || []} geometry={g.hip} material={mats.roof} shadow={shadow} set={setPart} />
      <Instances items={by.gab || []} geometry={g.gab} material={mats.roof} shadow={shadow} set={setPart} />
      <Instances items={by.neon || []} geometry={g.box} material={mats.neon} set={setPart} />
    </>
  );
}

const UP = new THREE.Vector3(0, 1, 0), DIR = new THREE.Vector3();
function Palms({ data, shadow }) {
  const g = geos();
  const mats = useMemo(() => ({ trunk: new THREE.MeshStandardMaterial({ color: '#8a6a45', roughness: 1 }), leaf: new THREE.MeshStandardMaterial({ flatShading: true, side: THREE.DoubleSide }) }), []);
  const fronds = useMemo(() => data.flatMap((p, i) => Array.from({ length: 7 }, (_, k) => [p, i, k])), [data]);
  const top = ([x, z, h, dirA, lean]) => [x + Math.sin(lean) * Math.cos(dirA) * h, 0.62 + Math.cos(lean) * h, z + Math.sin(lean) * Math.sin(dirA) * h];
  const setTrunk = useMemo(() => ([x, z, h, dirA, lean]) => {
    DIR.set(Math.sin(lean) * Math.cos(dirA), Math.cos(lean), Math.sin(lean) * Math.sin(dirA));
    tmp.position.set(x, 0.62, z); tmp.quaternion.setFromUnitVectors(UP, DIR); tmp.scale.set(1, h, 1); tmpColor.set('#ffffff');
  }, []);
  const setFrond = useMemo(() => ([p, i, k]) => {
    const [tx, ty, tz] = top(p);
    tmp.position.set(tx, ty, tz); tmp.rotation.set(0, p[3] + k * (Math.PI * 2 / 7) + (i % 3) * 0.3, (k % 2) * 0.25); tmp.quaternion.setFromEuler(tmp.rotation);
    const L = 0.32 + p[2] * 0.22; tmp.scale.set(L, L, L); tmpColor.set(LEAF[(i + k) % LEAF.length]);
  }, []);
  return (
    <>
      <Instances items={data} geometry={g.trunk} material={mats.trunk} shadow={shadow} set={setTrunk} />
      <Instances items={fronds} geometry={g.leaf} material={mats.leaf} shadow={shadow} set={setFrond} />
    </>
  );
}

function Trees({ data, shadow }) {
  const g = geos();
  const mats = useMemo(() => ({ stem: new THREE.MeshStandardMaterial({ color: '#6b4f32', roughness: 1 }), crown: new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }) }), []);
  const setStem = useMemo(() => ([x, z, s, , base]) => { tmp.position.set(x, base, z); tmp.rotation.set(0, 0, 0); tmp.quaternion.identity(); tmp.scale.set(1 + s, 0.12 + s * 0.8, 1 + s); tmpColor.set('#ffffff'); }, []);
  const setCrown = useMemo(() => ([x, z, s, col, base], i) => {
    tmp.position.set(x, base + 0.12 + s * 0.8 + s * 0.75, z); tmp.rotation.set(0, i, 0); tmp.quaternion.setFromEuler(tmp.rotation);
    tmp.scale.set(s, s * 0.85, s); tmpColor.set(col);
  }, []);
  return (
    <>
      <Instances items={data} geometry={g.stem} material={mats.stem} shadow={shadow} set={setStem} />
      <Instances items={data} geometry={g.crown} material={mats.crown} shadow={shadow} set={setCrown} />
    </>
  );
}

function Streets({ streets, minor, parks }) {
  const g = geos();
  const mats = useMemo(() => ({
    minor: new THREE.MeshStandardMaterial({ color: '#8c8698', roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 }),
    major: new THREE.MeshStandardMaterial({ color: '#5f5a6c', roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 }),
    line: new THREE.MeshBasicMaterial({ color: '#ffd166' }),
    park: new THREE.MeshStandardMaterial({ color: '#6fbf73', roughness: 1 }),
  }), []);
  const lists = useMemo(() => ({ minor: streets.slice(0, minor), major: streets.slice(minor) }), [streets, minor]);
  const setSeg = useMemo(() => y => ([x, z, len, wd, ang]) => { tmp.position.set(x, y, z); tmp.rotation.set(0, -ang, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(len, 1, wd); tmpColor.set('#ffffff'); }, []);
  const setLine = useMemo(() => ([x, z, len, wd, ang]) => { tmp.position.set(x, 0.668, z); tmp.rotation.set(0, -ang, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(len, 1, 0.025); tmpColor.set('#ffffff'); }, []);
  const setPark = useMemo(() => ([x, z, s]) => { tmp.position.set(x, 0.664, z); tmp.rotation.set(0, 0, 0); tmp.quaternion.identity(); tmp.scale.set(s, 1, s); tmpColor.set('#ffffff'); }, []);
  const yMinor = useMemo(() => setSeg(0.66), [setSeg]), yMajor = useMemo(() => setSeg(0.663), [setSeg]);
  return (
    <>
      <Instances items={lists.minor} geometry={g.flat} material={mats.minor} set={yMinor} />
      <Instances items={lists.major} geometry={g.flat} material={mats.major} set={yMajor} />
      <Instances items={lists.major.filter(s => s[3] > 0.3)} geometry={g.flat} material={mats.line} set={setLine} />
      <Instances items={parks} geometry={g.flat} material={mats.park} set={setPark} />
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

const CAR_COLORS = ['#ff3d8b', '#ffffff', '#35e0ff', '#ffd166', '#222222', '#e63946', '#94a3b8', '#06d6a0'];
function Traffic({ night }) {
  const cars = useRef([]);
  // Fahrwege: Brücken und Hauptstraßen, je zwei Spuren in Gegenrichtung
  const list = useMemo(() => {
    const paths = [
      { a: w(...BRIDGES[0].from), b: w(...BRIDGES[0].to), y: 0.6, n: 6, lane: 0.13 },
      { a: w(...BRIDGES[1].from), b: w(...BRIDGES[1].to), y: 0.6, n: 3, lane: 0.13 },
      ...ROADS.map(([x1, y1, x2, y2, wd]) => ({ a: w(x1, y1), b: w(x2, y2), y: 0.7, n: wd > 3 ? 6 : 3, lane: wd / 8 / 4 })),
    ];
    const out = [];
    paths.forEach((p, pi) => { for (let i = 0; i < p.n; i++) out.push({ ...p, dir: i % 2 ? 1 : -1, off: (i / p.n + pi * 0.37) % 1, speed: 0.025 + ((i * 7 + pi) % 5) * 0.006, len: Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) }); });
    return out;
  }, []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    cars.current.forEach((m, i) => {
      const c = list[i]; if (!m || !c) return;
      let q = (t * c.speed * 12 / c.len + c.off) % 1; if (c.dir < 0) q = 1 - q;
      const dx = (c.b[0] - c.a[0]) / c.len, dz = (c.b[1] - c.a[1]) / c.len;
      m.position.set(c.a[0] + (c.b[0] - c.a[0]) * q - dz * c.dir * c.lane, c.y, c.a[1] + (c.b[1] - c.a[1]) * q + dx * c.dir * c.lane);
      m.rotation.y = -Math.atan2(dz, dx);
    });
  });
  return list.map((c, i) => (
    <mesh key={i} ref={el => (cars.current[i] = el)}>
      <boxGeometry args={[0.3, 0.11, 0.14]} />
      <meshStandardMaterial color={CAR_COLORS[i % CAR_COLORS.length]} emissive={c.dir > 0 ? '#ff4040' : '#fff6d0'} emissiveIntensity={night * 1.5} />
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
  const body = useMemo(() => { const m = windowMaterial([4.4, 4]); m.color.set('#e9eef7'); return m; }, []);
  useEffect(() => { body.userData.uniforms.uNight.value = night; }, [night, body]);
  useFrame(({ clock }) => {
    if (!alarm) return; const on = Math.floor(clock.elapsedTime * 3) % 2;
    red.current.emissiveIntensity = on ? 4 : 0.2; blue.current.emissiveIntensity = on ? 0.2 : 4;
  });
  return (
    <group position={[x, 0.5, z]}>
      <mesh position={[0, 2.2, 0]} castShadow material={body}><boxGeometry args={[2.6, 4.4, 2]} /></mesh>
      <mesh position={[0, 0.35, 1.25]} castShadow><boxGeometry args={[1.8, 0.08, 0.5]} /><meshStandardMaterial color="#1b2340" /></mesh>
      {[-0.8, 0.8].map(px => <mesh key={px} position={[px, 0.8, 1.35]}><boxGeometry args={[0.04, 1.6, 0.04]} /><meshStandardMaterial color="#cbd5e1" /></mesh>)}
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
  const [x, z] = w(257, 250);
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
  const city = useMemo(buildCity, []);
  const shadow = quality === 'high';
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
      <Streets streets={city.streets} minor={city.minor} parks={city.parks} />
      <Buildings parts={city.parts} night={m.night} shadow={shadow} />
      <Palms data={city.palms} shadow={shadow} />
      <Trees data={city.trees} shadow={shadow} />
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
      {quality === 'high' && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur luminanceThreshold={1} luminanceSmoothing={0.2} intensity={0.35 + m.night * 0.9} />
          <Vignette offset={0.35} darkness={0.45} />
        </EffectComposer>
      )}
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
