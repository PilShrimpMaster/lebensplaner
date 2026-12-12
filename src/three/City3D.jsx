// Die begehbare 3D-Stadt: stilisiertes Miami als Diorama (React Three Fiber).
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { EffectComposer, Bloom, Vignette } from '@react-three/postprocessing';
import * as THREE from 'three';
import { PLACES, AREAS } from '../logic/world.js';
import { LAND, GLADES, BRIDGES, ISLANDS, HUT, w, rng, buildContainers, moodAt, sunPos } from './world3d.js';
import { buildCity, LEAF, makeDriveRules, coastPolys, trafficLights, roadMarks, busStops, lampSpots, beachRuns, coastRuns, roadGraph, docks } from './cityplan.js';
import { Glades } from './nature.jsx';
import { Miami } from './miami.jsx';

import { Icon } from '../components/ui.jsx';
import { tmp, tmpColor, geos, windowMaterial, facadeMaterial, Instances, surfaceMaterial } from './shared.jsx';
import { Extras, Drive, ParkedBoat, Motorboat, Sailboat } from './extras.jsx';
import { Landmarks, HomeApartment } from './landmarks.jsx';

function shapeFrom(points) {
  const s = new THREE.Shape();
  const pts = points.map(([x, y]) => { const [wx, wz] = w(x, y); return new THREE.Vector2(wx, -wz); });
  s.moveTo(pts[0].x, pts[0].y);
  s.splineThru(pts.slice(1));
  s.closePath();
  return s;
}

const SURF_CACHE = {};
const EARTH = new THREE.MeshStandardMaterial({ color: '#cdbf9f', roughness: 1, flatShading: true });
const surf = (kind, color) => SURF_CACHE[kind + color] || (SURF_CACHE[kind + color] = surfaceMaterial(kind, { color }));
const CONCRETE = new THREE.MeshStandardMaterial({ color: '#9aa0a6', roughness: 0.95, flatShading: true });
function Land({ points, color, height = 0.5, y = 0, kind = 'sand', side = EARTH, bevel = true }) {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(shapeFrom(points), bevel ? { depth: height, bevelEnabled: true, bevelThickness: 0.15, bevelSize: 0.25, bevelSegments: 2, curveSegments: 24 } : { depth: height, bevelEnabled: false, curveSegments: 24 });
    g.rotateX(-Math.PI / 2);
    return g;
  }, [points, height, bevel]);
  return <mesh geometry={geo} position={[0, y, 0]} receiveShadow castShadow material={[surf(kind, color), side]} />;
}

const PART_EULER = new THREE.Euler(0, 0, 0, 'YXZ');
const setPart = ([, x, y, z, sx, sy, sz, col, rot = 0, tilt = 0]) => { tmp.position.set(x, y, z); tmp.quaternion.setFromEuler(PART_EULER.set(tilt, rot, 0, 'YXZ')); tmp.scale.set(sx, sy, sz); tmpColor.set(col); };

function Buildings({ parts, night, shadow }) {
  const g = geos();
  const mats = useMemo(() => ({
    tower: facadeMaterial({ dens: 3.2, win: [0.2, 0.8, 0.22, 0.8] }),
    glass: facadeMaterial({ dens: 4.4, win: [0.07, 0.93, 0.1, 0.94], frame: 0, glass: '#5d93bd', top: 0.04 }),
    round: facadeMaterial({ dens: 4.4, win: [0.07, 0.93, 0.1, 0.94], frame: 0, glass: '#5d93bd', top: 0.04, cyl: true }),
    teal: facadeMaterial({ dens: 4.4, win: [0.06, 0.94, 0.12, 0.94], frame: 0, glass: '#5fb8bf', top: 0.03 }),
    tealRound: facadeMaterial({ dens: 4.4, win: [0.06, 0.94, 0.12, 0.94], frame: 0, glass: '#6cc3c6', top: 0.03, cyl: true }),
    house: facadeMaterial({ dens: 2.4, win: [0.26, 0.74, 0.24, 0.76] }),
    ind: facadeMaterial({ dens: 3.2, floor: 0.34, top: 0.04, win: [0.12, 0.88, 0.66, 0.88], frame: 0.02, glass: '#486a86' }),
    shop: facadeMaterial({ dens: 2.1, floor: 0.24, top: 0, win: [0.07, 0.93, 0.08, 0.88], frame: 0.035, glass: '#3b5a75' }),
    plain: new THREE.MeshStandardMaterial({ roughness: 0.8, flatShading: true }), roof: new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
    neon: new THREE.MeshBasicMaterial({ toneMapped: false }),
    awning: surfaceMaterial('stripes', { roughness: 0.8 }),
  }), []);
  useEffect(() => {
    for (const k of ['tower', 'glass', 'round', 'teal', 'tealRound', 'house', 'shop', 'ind']) mats[k].userData.uniforms.uNight.value = night;
    mats.neon.color.setScalar(0.85 + night * 1.8);
  }, [night, mats]);
  const by = useMemo(() => { const o = {}; for (const p of parts) (o[p[0]] ||= []).push(p); return o; }, [parts]);
  return (
    <>
      <Instances items={by.tw || []} geometry={g.box} material={mats.tower} shadow={shadow} set={setPart} />
      <Instances items={by.tc || []} geometry={g.cyl} material={mats.round} shadow={shadow} set={setPart} />
      <Instances items={by.gl || []} geometry={g.box} material={mats.glass} shadow={shadow} set={setPart} />
      <Instances items={by.gt || []} geometry={g.box} material={mats.teal} shadow={shadow} set={setPart} />
      <Instances items={by.ct || []} geometry={g.cyl} material={mats.tealRound} shadow={shadow} set={setPart} />
      <Instances items={by.sf || []} geometry={g.box} material={mats.shop} shadow={shadow} set={setPart} />
      <Instances items={by.iw || []} geometry={g.box} material={mats.ind} shadow={shadow} set={setPart} />
      <Instances items={by.cy || []} geometry={g.cyl} material={mats.plain} shadow={shadow} set={setPart} />
      <Instances items={by.hw || []} geometry={g.box} material={mats.house} shadow={shadow} set={setPart} />
      <Instances items={by.bx || []} geometry={g.box} material={mats.plain} shadow={shadow} set={setPart} />
      <Instances items={by.hip || []} geometry={g.hip} material={mats.roof} shadow={shadow} set={setPart} />
      <Instances items={by.gab || []} geometry={g.gab} material={mats.roof} shadow={shadow} set={setPart} />
      <Instances items={by.neon || []} geometry={g.box} material={mats.neon} set={setPart} />
      <Instances items={by.aw || []} geometry={g.box} material={mats.awning} shadow={shadow} set={setPart} />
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
  // Zwei kleinere Kugeln je Baum: Krone aus mehreren Facetten-Bällen wie im Low-Poly-Stil
  const extra = useMemo(() => data.flatMap((d, i) => [[d, i, 0], [d, i, 1]]), [data]);
  const setExtra = useMemo(() => ([[x, z, s, col, base], i, k]) => {
    const a = i * 2.3 + k * Math.PI, r = s * 0.62;
    tmp.position.set(x + Math.cos(a) * r, base + 0.12 + s * 0.8 + s * (k ? 0.45 : 1.2), z + Math.sin(a) * r);
    tmp.rotation.set(i, k, 0); tmp.quaternion.setFromEuler(tmp.rotation);
    const f = k ? 0.62 : 0.55; tmp.scale.set(s * f, s * f, s * f); tmpColor.set(col).offsetHSL(0, 0, k ? -0.04 : 0.05);
  }, []);
  return (
    <>
      <Instances items={data} geometry={g.stem} material={mats.stem} shadow={shadow} set={setStem} />
      <Instances items={data} geometry={g.crown} material={mats.crown} shadow={shadow} set={setCrown} />
      <Instances items={extra} geometry={g.crown} material={mats.crown} shadow={shadow} set={setExtra} />
    </>
  );
}

function Streets({ city }) {
  const g = geos();
  const disc = useMemo(() => { const d = new THREE.CircleGeometry(1, 14); d.rotateX(-Math.PI / 2); return d; }, []);
  const mats = useMemo(() => ({
    minor: surfaceMaterial('asphalt', { color: '#5d606b', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    major: surfaceMaterial('asphalt', { color: '#4b4e59', polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    walk: surfaceMaterial('paving', { color: '#d9d6de', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    line: new THREE.MeshBasicMaterial({ color: '#f4f4f4', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }),
    park: surfaceMaterial('grass', { color: '#6fbf73', polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
  }), []);
  const lists = useMemo(() => {
    const st = city.streets, walks = city.walks;
    return {
      minor: st.slice(0, city.minor), major: st.slice(city.minor),
      jMinor: city.joints.filter(j => !j[3]), jMajor: city.joints.filter(j => j[3]),
      walkSeg: walks.filter(w2 => !w2[5]), walkDisc: walks.filter(w2 => w2[5]),
      marks: roadMarks(city),
    };
  }, [city]);
  const setSeg = useMemo(() => y => ([x, z, len, wd, ang]) => { tmp.position.set(x, y, z); tmp.rotation.set(0, -ang, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(len, 1, wd); tmpColor.set('#ffffff'); }, []);
  const setDisc = useMemo(() => y => ([x, z, r]) => { tmp.position.set(x, y, z); tmp.quaternion.identity(); tmp.scale.set(r, 1, r); tmpColor.set('#ffffff'); }, []);
  const setWalkDisc = useMemo(() => ([x, z, , wd]) => { tmp.position.set(x, 0.6525, z); tmp.quaternion.identity(); tmp.scale.set(wd / 2, 1, wd / 2); tmpColor.set('#ffffff'); }, []);
  const setPark = useMemo(() => ([x, z, sx, sz, ang]) => { tmp.position.set(x, 0.654, z); tmp.rotation.set(0, ang, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(sx, 1, sz); tmpColor.set('#ffffff'); }, []);
  return (
    <>
      <Instances items={lists.walkSeg} geometry={g.flat} material={mats.walk} set={setSeg(0.6525)} />
      <Instances items={lists.walkDisc} geometry={disc} material={mats.walk} set={setWalkDisc} />
      <Instances items={lists.minor} geometry={g.flat} material={mats.minor} set={setSeg(0.656)} />
      <Instances items={lists.jMinor} geometry={disc} material={mats.minor} set={setDisc(0.656)} />
      <Instances items={lists.major} geometry={g.flat} material={mats.major} set={setSeg(0.658)} />
      <Instances items={lists.jMajor} geometry={disc} material={mats.major} set={setDisc(0.658)} />
      <Instances items={lists.marks.dashes} geometry={g.flat} material={mats.line} set={setSeg(0.6605)} />
      <Instances items={lists.marks.zebra} geometry={g.flat} material={mats.line} set={setSeg(0.6605)} />
      <Instances items={city.parks} geometry={g.flat} material={mats.park} set={setPark} />
    </>
  );
}

/** Grasbüschel, Felsen und runde Büsche (Low-Poly) */
function GroundDeco({ city, lite, shadow }) {
  const g = useMemo(() => {
    // Büschel aus fünf schmalen, leicht geneigten Halmen
    const pos = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + i, ox = Math.cos(a) * 0.25, oz = Math.sin(a) * 0.25, h = 0.7 + (i % 3) * 0.2, lean = 0.25;
      const tx = ox + Math.cos(a) * lean, tz = oz + Math.sin(a) * lean, px = -Math.sin(a) * 0.09, pz = Math.cos(a) * 0.09;
      pos.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, tx, h, tz);
    }
    const tuft = new THREE.BufferGeometry(); tuft.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tuft.computeVertexNormals();
    const rock = new THREE.IcosahedronGeometry(1, 0); rock.scale(1.3, 0.7, 1); rock.translate(0, 0.25, 0);
    const bush = new THREE.IcosahedronGeometry(1, 1); bush.scale(1, 0.75, 1);
    return { tuft, rock, bush };
  }, []);
  const mats = useMemo(() => ({
    tuft: new THREE.MeshStandardMaterial({ color: '#3f5f2c', roughness: 1, side: THREE.DoubleSide }),
    rock: new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true }),
    bush: new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }),
  }), []);
  const setTuft = useMemo(() => ([x, z, s, a]) => { tmp.position.set(x, 0.65, z); tmp.rotation.set(0, a, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(s, s * 1.4, s); tmpColor.set('#ffffff'); }, []);
  const setRock = useMemo(() => ([x, z, s, a, c]) => { tmp.position.set(x, 0.62, z); tmp.rotation.set(0.2, a, 0.1); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(s, s, s); tmpColor.set(c); }, []);
  const setBush = useMemo(() => ([x, z, s, c]) => { tmp.position.set(x, 0.65 + s * 0.45, z); tmp.rotation.set(0, x * 7, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(s, s, s); tmpColor.set(c); }, []);
  return (
    <>
      {!lite && <Instances items={city.tufts} geometry={g.tuft} material={mats.tuft} set={setTuft} />}
      <Instances items={city.rocks} geometry={g.rock} material={mats.rock} set={setRock} shadow={shadow} />
      <Instances items={city.bushes} geometry={g.bush} material={mats.bush} set={setBush} shadow={shadow} />
    </>
  );
}

/** Meer im Low-Poly-Stil: facettierte, langsam wogende Wellen */
function Water({ color, night, onClick, lite }) {
  const mat = useMemo(() => {
    // Sparsamer Modus: matte, flache Wasserfläche ohne Wellen und ohne Sonnenspiegelung
    if (lite) { const m = new THREE.MeshLambertMaterial({ emissive: '#3b1d6e' }); m.userData.uniforms = { uTime: { value: 0 } }; return m; }
    const m = new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.1, flatShading: true, emissive: '#3b1d6e' });
    m.userData.uniforms = { uTime: { value: 0 } };
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, m.userData.uniforms);
      // Die Fläche bleibt flach (Boote tauchen nicht unter); nur die Lichtberechnung nutzt die Wellenform,
      // dadurch bleiben die facettierten Wellen und das Glitzern der Sonne sichtbar.
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vWaveView;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          vec2 q = position.xy;
          vec3 wavePos = transformed;
          wavePos.z += sin(q.x * 0.9 + uTime * 0.8) * 0.05 + cos(q.y * 1.1 - uTime * 0.6) * 0.05 + sin((q.x + q.y) * 2.3 + uTime * 1.3) * 0.02;
          vWaveView = (modelViewMatrix * vec4(wavePos, 1.0)).xyz;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWaveView;')
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          normal = normalize(cross(dFdx(vWaveView), dFdy(vWaveView)));`);
    };
    return m;
  }, [lite]);
  const geo = useMemo(() => new THREE.PlaneGeometry(220, 220, lite ? 1 : 150, lite ? 1 : 150), [lite]);
  useEffect(() => { mat.color.set(color); mat.emissiveIntensity = night * 0.45; }, [mat, color, night]);
  useFrame(({ clock }) => { if (!lite) mat.userData.uniforms.uTime.value = clock.elapsedTime; });
  return <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.2, 0]} receiveShadow onClick={onClick} material={mat} geometry={geo} />;
}

/** Flache Strände: Sand läuft vom Ufer schräg unter die Wasseroberfläche */
function BeachSlopes() {
  const geo = useMemo(() => {
    const pos = [], col = [], idx = [];
    const rows = [[-3.2, 0.656, '#f3e2b4'], [0.4, 0.654, '#f0dcab'], [2.8, 0.575, '#ecd49c'], [9, 0.26, '#d9bb7c'], [17, 0.06, '#b99a63']]; // deckt die Uferkante ab, damit der Strand flach ins Wasser läuft // Abstand (Kartenpunkte), Höhe, Farbe
    const c = new THREE.Color();
    for (const run of beachRuns()) {
      const base = pos.length / 3, n = run.length;
      run.forEach(([x, y, nx, ny], i) => {
        const fade = Math.min(1, i / 5, (n - 1 - i) / 5); // an den Enden sanft auslaufen
        for (const [d, h, cc] of rows) {
          // An den Enden wird der Strand schmaler, bleibt aber in der Höhe am Wasser (sonst schwebt der Rand)
          const dd = d > 1 ? 0.4 + (d - 0.4) * (0.08 + 0.92 * fade) : d;
          const [wx, wz] = w(x + nx * dd, y + ny * dd);
          pos.push(wx, h, wz); c.set(cc); col.push(c.r, c.g, c.b);
        }
      });
      const R = rows.length;
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < R - 1; k++) {
        const a = base + i * R + k, b = a + 1, d = a + R, e = d + 1;
        idx.push(a, d, b, b, d, e);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    // Dreiecke mit nach unten zeigender Normale umdrehen
    const P = g.attributes.position, I = g.index.array, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let t = 0; t < I.length; t += 3) {
      A.fromBufferAttribute(P, I[t]); B.fromBufferAttribute(P, I[t + 1]); C.fromBufferAttribute(P, I[t + 2]);
      if (B.sub(A).cross(C.sub(A)).y < 0) { const tmpI = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = tmpI; }
    }
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => surfaceMaterial('sand', { color: '#ffffff', vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 }), []);
  return <mesh geometry={geo} material={mat} receiveShadow />;
}

/** Ufer ohne Strand: Kaimauer mit Promenade und Brüstung (Stadt), Steinschüttung, Mangroven-Schlick. Die Böschungen
 *  decken die steile Kante des Landsockels ab, damit Land und Wasser weicher und abwechslungsreicher ineinander übergehen. */
const COAST_ROWS = {
  wall: [[-0.8, 0.662, '#d9d5cc'], [2.1, 0.662, '#cfcac0'], [2.1, 0.705, '#f4f4f2'], [2.4, 0.705, '#f4f4f2'], [2.4, 0.66, '#b9b3a8'], [2.42, 0.15, '#8f8a80']],
  rocks: [[-1.6, 0.657, '#8fae5c'], [0.5, 0.653, '#9fb070'], [2.4, 0.57, '#b1a895'], [4.6, 0.4, '#99917f'], [7, 0.24, '#827b6e'], [9.2, 0.1, '#6a655c']],
  mangrove: [[-1.6, 0.657, '#7b8a4c'], [0.5, 0.653, '#7d8650'], [3.2, 0.53, '#8a7d55'], [7, 0.34, '#7a6f4c'], [10.5, 0.18, '#5f6448'], [13.5, 0.07, '#4c5a48']],
};
function CoastSlopes() {
  const geo = useMemo(() => {
    const pos = [], col = [], idx = [], c = new THREE.Color();
    for (const run of coastRuns()) {
      const rows = COAST_ROWS[run.type], R = rows.length, base = pos.length / 3, n = run.pts.length, wall = run.type === 'wall';
      run.pts.forEach(([x, y, nx, ny, s], i) => {
        const v = wall ? 1 : 0.75 + 0.35 * Math.sin(s * 0.13) + 0.2 * Math.sin(s * 0.41 + 1); // Breite schwankt: mal flach, mal steiler
        for (const [d, h, cc] of rows) {
          const dd = d > 1.5 && !wall ? 1.5 + (d - 1.5) * v : d;
          const [wx, wz] = w(x + nx * dd, y + ny * dd);
          pos.push(wx, h + (wall || d < 1 ? 0 : 0.015 * Math.sin(s * 0.7 + d)), wz);
          c.set(cc).offsetHSL(0, 0, wall ? 0 : 0.03 * Math.sin(s * 0.9 + d * 2)); col.push(c.r, c.g, c.b);
        }
      });
      for (let i = 0; i < n - 1; i++) for (let k = 0; k < R - 1; k++) { const a = base + i * R + k, b = a + 1, d = a + R, e = d + 1; idx.push(a, d, b, b, d, e); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    g.computeVertexNormals();
    const P = g.attributes.position, I = g.index.array, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
    for (let t = 0; t < I.length; t += 3) { A.fromBufferAttribute(P, I[t]); B.fromBufferAttribute(P, I[t + 1]); C.fromBufferAttribute(P, I[t + 2]); if (B.sub(A).cross(C.sub(A)).y < -1e-6) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; } }
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => surfaceMaterial('sand', { color: '#ffffff', vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }), []);
  return <mesh geometry={geo} material={mat} receiveShadow />;
}

/** Steine an den Küsten (wie bei einem Diorama) */
function CoastRocks() {
  const data = useMemo(() => {
    const r = rng(303), out = [];
    for (const poly of coastPolys()) for (let i = 0; i < poly.length; i += 3) {
      if (r() < 0.45) continue;
      const [x, y] = poly[i], [nx, ny] = poly[(i + 1) % poly.length], len = Math.hypot(nx - x, ny - y) || 1;
      const ox = (ny - y) / len, oy = -(nx - x) / len; // nach außen (je nach Umlaufsinn), Abstand klein
      const [wx, wz] = w(x + ox * 1.6 * (r() < 0.5 ? 1 : -1), y + oy * 1.6 * (r() < 0.5 ? 1 : -1));
      out.push([wx, wz, 0.08 + r() * 0.12, r() * 6, r() < 0.5 ? '#b9b2a6' : '#a59d90']);
    }
    return out;
  }, []);
  const geo = useMemo(() => new THREE.DodecahedronGeometry(1, 0), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ flatShading: true, roughness: 1 }), []);
  const set = useMemo(() => ([x, z, s, rot, c]) => { tmp.position.set(x, 0.28, z); tmp.rotation.set(rot, rot * 2, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(s * 1.3, s, s); tmpColor.set(c); }, []);
  return <Instances items={data} geometry={geo} material={mat} set={set} />;
}

/** Straßenmöbel: Ampeln an großen Kreuzungen, Bänke, Hydranten und Bushaltestellen */
function Props() {
  const g = geos();
  const d = useMemo(() => {
    const lights = [], benches = [], hydrants = [], stops = [];
    const city = buildCity();
    lights.push(...trafficLights(city));
    lampSpots(buildCity()).forEach(([x, z], i) => {
      if (i % 4 === 1) benches.push([x + 0.12, z, (i * 1.7) % Math.PI]);
      if (i % 6 === 3) hydrants.push([x - 0.1, z + 0.05]);
    });
    stops.push(...busStops(city));
    return { lights, benches, hydrants, stops };
  }, []);
  const mats = useMemo(() => ({
    pole: new THREE.MeshStandardMaterial({ color: '#3f4652' }), box: new THREE.MeshStandardMaterial({ color: '#1f242c' }),
    red: new THREE.MeshBasicMaterial({ color: '#ff4d4d', toneMapped: false }), green: new THREE.MeshBasicMaterial({ color: '#3cff8a', toneMapped: false }),
    wood: new THREE.MeshStandardMaterial({ color: '#a0703f' }), hyd: new THREE.MeshStandardMaterial({ color: '#e5484d' }),
    glass: new THREE.MeshStandardMaterial({ color: '#9fd3ef', transparent: true, opacity: 0.55 }), roof: new THREE.MeshStandardMaterial({ color: '#2563eb' }),
  }), []);
  const S = (fn) => fn; // nur zur Lesbarkeit
  const setPole = useMemo(() => S(([x, z]) => { tmp.position.set(x, 0.6, z); tmp.rotation.set(0, 0, 0); tmp.quaternion.identity(); tmp.scale.set(0.02, 0.36, 0.02); tmpColor.set('#ffffff'); }), []);
  const setHead = useMemo(() => ([x, z]) => { tmp.position.set(x, 0.92, z); tmp.quaternion.identity(); tmp.scale.set(0.045, 0.11, 0.045); tmpColor.set('#ffffff'); }, []);
  const setLamp = useMemo(() => y => ([x, z], i) => { tmp.position.set(x + 0.024, y, z); tmp.quaternion.identity(); tmp.scale.set(0.01, 0.024, 0.024); tmpColor.set('#ffffff'); }, []);
  const setBench = useMemo(() => ([x, z, a]) => { tmp.position.set(x, 0.66, z); tmp.rotation.set(0, a, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(0.12, 0.03, 0.04); tmpColor.set('#ffffff'); }, []);
  const setHyd = useMemo(() => ([x, z]) => { tmp.position.set(x, 0.66, z); tmp.quaternion.identity(); tmp.scale.set(0.025, 0.05, 0.025); tmpColor.set('#ffffff'); }, []);
  const setStopRoof = useMemo(() => ([x, z, a]) => { tmp.position.set(x, 0.82, z); tmp.rotation.set(0, a, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(0.26, 0.02, 0.1); tmpColor.set('#ffffff'); }, []);
  const setStopBack = useMemo(() => ([x, z, a]) => { tmp.position.set(x - Math.sin(a) * 0.04, 0.66, z - Math.cos(a) * 0.04); tmp.rotation.set(0, a, 0); tmp.quaternion.setFromEuler(tmp.rotation); tmp.scale.set(0.24, 0.16, 0.012); tmpColor.set('#ffffff'); }, []);
  const red = useMemo(() => d.lights.filter((_, i) => i % 2 === 0), [d]), green = useMemo(() => d.lights.filter((_, i) => i % 2 === 1), [d]);
  return (
    <>
      <Instances items={d.lights} geometry={g.box} material={mats.pole} set={setPole} />
      <Instances items={d.lights} geometry={g.box} material={mats.box} set={setHead} />
      <Instances items={red} geometry={g.box} material={mats.red} set={setLamp(1.0)} />
      <Instances items={green} geometry={g.box} material={mats.green} set={setLamp(0.94)} />
      <Instances items={d.benches} geometry={g.box} material={mats.wood} set={setBench} />
      <Instances items={d.hydrants} geometry={g.box} material={mats.hyd} set={setHyd} />
      <Instances items={d.stops} geometry={g.box} material={mats.roof} set={setStopRoof} />
      <Instances items={d.stops} geometry={g.box} material={mats.glass} set={setStopBack} />
    </>
  );
}

/** Wellblech-Textur für Container: senkrechte Sicken, Rahmen und Türbeschläge (wird mit der Farbe je Container multipliziert) */
let CONTAINER_TEX;
function containerTexture() {
  if (CONTAINER_TEX) return CONTAINER_TEX;
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 256, 64);
  for (let x = 6; x < 250; x += 6) { g.fillStyle = '#ffffff'; g.fillRect(x, 4, 2, 56); g.fillStyle = '#b8b8b8'; g.fillRect(x + 3, 4, 2, 56); }
  g.strokeStyle = '#8a8a8a'; g.lineWidth = 4; g.strokeRect(2, 2, 252, 60);
  g.fillStyle = '#9a9a9a'; for (const x of [24, 36, 212, 224]) g.fillRect(x, 8, 2, 48); // Verriegelungsstangen
  g.fillStyle = '#ffffff'; g.fillRect(100, 22, 56, 14); // Kennzeichnungsfeld
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; CONTAINER_TEX = t; return t;
}
export const CONTAINER = [0.62, 0.19, 0.24]; // gleiche Größe im Hafen und auf dem Schiff
function Containers({ data, y0 = 0.68 }) {
  const ref = useRef();
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ map: containerTexture(), roughness: 0.65 }), []);
  useLayoutEffect(() => {
    data.forEach(([x, z, stack, col, rot = 0], i) => { tmp.position.set(x, y0 + CONTAINER[1] / 2 + stack * (CONTAINER[1] + 0.006), z); tmp.scale.set(...CONTAINER); tmp.rotation.set(0, rot, 0); tmp.updateMatrix(); ref.current.setMatrixAt(i, tmp.matrix); ref.current.setColorAt(i, tmpColor.set(col)); });
    ref.current.instanceMatrix.needsUpdate = true; ref.current.instanceColor.needsUpdate = true;
  }, [data, y0]);
  return <instancedMesh ref={ref} args={[null, mat, data.length]} castShadow receiveShadow><boxGeometry /></instancedMesh>;
}

/** Brücke im Low-Poly-Stil: Fahrbahn mit Markierung, Gehwege, Geländer mit Pfosten, Pfeiler mit Querträgern, Laternen */
const BRIDGE_MATS = {};
function bridgeMats() {
  if (BRIDGE_MATS.deck) return BRIDGE_MATS;
  Object.assign(BRIDGE_MATS, {
    deck: new THREE.MeshStandardMaterial({ color: '#d8d3c8', roughness: 0.9, flatShading: true }),
    girder: new THREE.MeshStandardMaterial({ color: '#c3bdb0', roughness: 0.9, flatShading: true }),
    road: surfaceMaterial('asphalt', { color: '#4b4e59', polygonOffset: true, polygonOffsetFactor: -1 }),
    walk: new THREE.MeshStandardMaterial({ color: '#e6e2da', roughness: 0.9 }),
    rail: new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.6 }),
    pier: new THREE.MeshStandardMaterial({ color: '#cfc9bc', roughness: 1, flatShading: true }),
    line: new THREE.MeshBasicMaterial({ color: '#f4f4f4' }),
    lamp: new THREE.MeshStandardMaterial({ color: '#3f4652' }),
  });
  return BRIDGE_MATS;
}
function Bridge({ from, to }) {
  const [x1, z1] = w(...from), [x2, z2] = w(...to);
  const len = Math.hypot(x2 - x1, z2 - z1), ang = Math.atan2(z2 - z1, x2 - x1);
  const g = geos(), M = bridgeMats();
  const W = 0.6, TOP = 0.66;
  const d = useMemo(() => {
    const posts = [], dashes = [], piers = [], lamps = [];
    for (let t = -len / 2 + 0.05; t <= len / 2 - 0.05; t += 0.22) for (const sd of [-1, 1]) posts.push([t, sd * (W / 2 - 0.018)]);
    for (let t = -len / 2 + 0.3; t < len / 2 - 0.2; t += 0.32) dashes.push(t);
    const n = Math.max(1, Math.round(len / 1.9));
    for (let k = 1; k < n; k++) piers.push(-len / 2 + (k * len) / n);
    for (let t = -len / 2 + 0.9, k = 0; t < len / 2 - 0.5; t += 1.6, k++) lamps.push([t, k % 2 ? 1 : -1]);
    return { posts, dashes, piers, lamps };
  }, [len]);
  const setPost = useMemo(() => ([t, zz]) => { tmp.position.set(t, TOP + 0.02, zz); tmp.quaternion.identity(); tmp.scale.set(0.014, 0.075, 0.014); tmpColor.set('#ffffff'); }, []);
  const setDash = useMemo(() => t => { tmp.position.set(t, TOP + 0.003, 0); tmp.quaternion.identity(); tmp.scale.set(0.16, 0.002, 0.018); tmpColor.set('#ffffff'); }, []);
  const pierItems = useMemo(() => d.piers.flatMap(t => [[t, -0.19, 'col'], [t, 0.19, 'col'], [t, 0, 'cap']]), [d.piers]);
  const setPier = useMemo(() => ([t, zz, k]) => {
    if (k === 'cap') { tmp.position.set(t, 0.5, 0); tmp.scale.set(0.16, 0.06, W + 0.06); }
    else { tmp.position.set(t, 0.05, zz); tmp.scale.set(0.11, 0.46, 0.11); }
    tmp.quaternion.identity(); tmpColor.set('#ffffff');
  }, []);
  return (
    <group position={[(x1 + x2) / 2, 0, (z1 + z2) / 2]} rotation={[0, -ang, 0]}>
      <mesh position={[0, TOP - 0.07, 0]} castShadow receiveShadow material={M.deck}><boxGeometry args={[len, 0.07, W]} /></mesh>
      <mesh position={[0, TOP - 0.13, 0]} material={M.girder}><boxGeometry args={[len, 0.06, W - 0.14]} /></mesh>
      <mesh position={[0, TOP - 0.001, 0]} receiveShadow material={M.road}><boxGeometry args={[len, 0.004, W - 0.16]} /></mesh>
      {[-1, 1].map(sd => <group key={sd}>
        <mesh position={[0, TOP + 0.008, sd * (W / 2 - 0.04)]} material={M.walk}><boxGeometry args={[len, 0.018, 0.08]} /></mesh>
        <mesh position={[0, TOP + 0.095, sd * (W / 2 - 0.018)]} material={M.rail}><boxGeometry args={[len, 0.012, 0.018]} /></mesh>
        <mesh position={[0, TOP + 0.055, sd * (W / 2 - 0.018)]} material={M.rail}><boxGeometry args={[len, 0.007, 0.01]} /></mesh>
      </group>)}
      <Instances items={d.posts} geometry={g.box} material={M.rail} set={setPost} />
      <Instances items={d.dashes} geometry={g.box} material={M.line} set={setDash} />
      <Instances items={pierItems} geometry={g.box} material={M.pier} shadow set={setPier} />
      {d.lamps.map(([t, sd], i) => <group key={i} position={[t, TOP, sd * (W / 2 - 0.02)]}>
        <mesh position={[0, 0.17, 0]} material={M.lamp}><boxGeometry args={[0.018, 0.34, 0.018]} /></mesh>
        <mesh position={[0, 0.34, -sd * 0.05]} material={M.lamp}><boxGeometry args={[0.014, 0.014, 0.1]} /></mesh>
        <mesh position={[0, 0.33, -sd * 0.1]}><boxGeometry args={[0.04, 0.02, 0.05]} /><meshStandardMaterial color="#fff6d0" emissive="#ffe8a3" emissiveIntensity={0.3} /></mesh>
      </group>)}
    </group>
  );
}

const CAR_COLORS = ['#ff3d8b', '#ffffff', '#35e0ff', '#ffd166', '#222222', '#e63946', '#94a3b8', '#06d6a0'];
/** Einfaches, erkennbares Auto: Karosserie, Kabine mit Scheiben, Räder, Lichter (Front zeigt nach +x) */
const WHEEL_GEO = new THREE.CylinderGeometry(0.032, 0.032, 0.025, 10).rotateX(Math.PI / 2);
function Car({ color, night, kind }) {
  const van = kind === 'van';
  return (
    <group position={[0, -0.04, 0]}>
      <mesh position={[0, 0.05, 0]} castShadow><boxGeometry args={[0.3, 0.06, 0.14]} /><meshStandardMaterial color={color} /></mesh>
      <mesh position={[van ? -0.03 : -0.02, 0.105, 0]}><boxGeometry args={[van ? 0.22 : 0.16, 0.06, 0.124]} /><meshStandardMaterial color={color} /></mesh>
      <mesh position={[van ? 0.081 : 0.061, 0.105, 0]}><boxGeometry args={[0.004, 0.046, 0.11]} /><meshStandardMaterial color="#1e293b" /></mesh>
      <mesh position={[van ? -0.03 : -0.02, 0.108, 0.063]}><boxGeometry args={[van ? 0.19 : 0.13, 0.036, 0.003]} /><meshStandardMaterial color="#1e293b" /></mesh>
      <mesh position={[van ? -0.03 : -0.02, 0.108, -0.063]}><boxGeometry args={[van ? 0.19 : 0.13, 0.036, 0.003]} /><meshStandardMaterial color="#1e293b" /></mesh>
      {[[0.09, 0.07], [0.09, -0.07], [-0.09, 0.07], [-0.09, -0.07]].map(([x, z]) => <mesh key={x + '' + z} geometry={WHEEL_GEO} position={[x, 0.032, z]}><meshStandardMaterial color="#111827" /></mesh>)}
      <mesh position={[0.151, 0.055, 0]}><boxGeometry args={[0.004, 0.02, 0.11]} /><meshStandardMaterial color="#fff6d0" emissive="#fff6d0" emissiveIntensity={0.2 + night * 2} /></mesh>
      <mesh position={[-0.151, 0.055, 0]}><boxGeometry args={[0.004, 0.02, 0.11]} /><meshStandardMaterial color="#ef4444" emissive="#ff3030" emissiveIntensity={0.2 + night * 2} /></mesh>
    </group>
  );
}

/** Linienbus: lang, hell mit Fensterband */
function Bus({ color, night }) {
  return (
    <group position={[0, -0.04, 0]}>
      <mesh position={[0, 0.1, 0]} castShadow><boxGeometry args={[0.56, 0.15, 0.15]} /><meshStandardMaterial color={color} flatShading /></mesh>
      <mesh position={[0, 0.182, 0]}><boxGeometry args={[0.54, 0.014, 0.14]} /><meshStandardMaterial color="#f1f5f9" /></mesh>
      <mesh position={[0, 0.125, 0.0755]}><boxGeometry args={[0.48, 0.05, 0.003]} /><meshStandardMaterial color="#1e293b" /></mesh>
      <mesh position={[0, 0.125, -0.0755]}><boxGeometry args={[0.48, 0.05, 0.003]} /><meshStandardMaterial color="#1e293b" /></mesh>
      <mesh position={[0.2805, 0.13, 0]}><boxGeometry args={[0.003, 0.07, 0.13]} /><meshStandardMaterial color="#1e293b" /></mesh>
      {[[0.18, 0.07], [0.18, -0.07], [-0.18, 0.07], [-0.18, -0.07]].map(([x, z]) => <mesh key={x + '' + z} geometry={WHEEL_GEO} position={[x, 0.032, z]}><meshStandardMaterial color="#111827" /></mesh>)}
      <mesh position={[0.281, 0.05, 0]}><boxGeometry args={[0.004, 0.02, 0.12]} /><meshStandardMaterial color="#fff6d0" emissive="#fff6d0" emissiveIntensity={0.2 + night * 2} /></mesh>
    </group>
  );
}

/** Verkehr im ganzen Straßennetz: Autos fahren von Kreuzung zu Kreuzung und biegen zufällig ab (keine Sprünge) */
function Traffic({ night }) {
  const refs = useRef([]);
  const graph = useMemo(() => roadGraph(buildCity()), []);
  const cars = useMemo(() => {
    const r = rng(77), out = [];
    const majors = graph.edges.map((e, i) => i).filter(i => graph.edges[i].lane > 0.08 || graph.edges[i].bridge);
    for (let k = 0; k < 90; k++) {
      const e = k % 3 === 2 ? Math.floor(r() * graph.edges.length) : majors[Math.floor(r() * majors.length)];
      const kind = k % 11 === 4 ? 'bus' : k % 9 === 2 ? 'truck' : k % 5 === 3 ? 'van' : 'car';
      out.push({ e, dir: r() < 0.5 ? 1 : -1, s: r() * graph.edges[e].len, speed: (kind === 'bus' || kind === 'truck' ? 0.32 : 0.4) + r() * 0.25, kind, r: rng(500 + k), blend: [0, 0], ang: null });
    }
    return out;
  }, [graph]);
  // Punkt auf einer Kante (Abstand s ab Start in Fahrtrichtung) mit Spurversatz nach rechts
  const at = (E, dir, s, o) => {
    const P = dir > 0 ? E.pts : [...E.pts].reverse();
    let rest = s;
    for (let i = 1; i < P.length; i++) {
      const dx = P[i][0] - P[i - 1][0], dz = P[i][1] - P[i - 1][1], L = Math.hypot(dx, dz) || 1e-6;
      if (rest <= L || i === P.length - 1) { const t = Math.min(1, rest / L), ux = dx / L, uz = dz / L; o.x = P[i - 1][0] + dx * t - uz * E.lane; o.z = P[i - 1][1] + dz * t + ux * E.lane; o.ang = -Math.atan2(uz, ux); return o; }
      rest -= L;
    }
    return o;
  };
  const tmpP = useMemo(() => ({ x: 0, z: 0, ang: 0 }), []), tmpQ = useMemo(() => ({ x: 0, z: 0, ang: 0 }), []);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.1);
    cars.forEach((c, i) => {
      const m = refs.current[i]; if (!m) return;
      c.s += c.speed * dt;
      let E = graph.edges[c.e];
      while (c.s > E.len) {
        // Ende der Kante: an der Kreuzung eine neue Kante wählen (Wenden nur in Sackgassen)
        at(E, c.dir, E.len, tmpQ);
        const end = c.dir > 0 ? E.b : E.a, opts = graph.out[end].filter(o => o.e !== c.e);
        const pick = opts.length ? opts[Math.floor(c.r() * opts.length)] : { e: c.e, dir: -c.dir };
        c.s -= E.len; c.e = pick.e; c.dir = pick.dir; E = graph.edges[c.e];
        at(E, c.dir, 0, tmpP);
        c.blend = [tmpQ.x - tmpP.x, tmpQ.z - tmpP.z];
      }
      at(E, c.dir, c.s, tmpP);
      const f = Math.max(0, 1 - c.s / 0.3); // Spurwechsel an der Kreuzung weich überblenden
      m.position.set(tmpP.x + c.blend[0] * f, E.y, tmpP.z + c.blend[1] * f);
      if (c.ang === null) c.ang = tmpP.ang;
      let d = tmpP.ang - c.ang; d = Math.atan2(Math.sin(d), Math.cos(d));
      c.ang += d * Math.min(1, dt * 8);
      m.rotation.y = c.ang;
    });
  });
  return cars.map((c, i) => (
    <group key={i} ref={el => (refs.current[i] = el)}>
      {c.kind === 'bus' ? <Bus color={i % 2 ? '#f5b82e' : '#e8eef5'} night={night} />
        : c.kind === 'truck' ? <Truck color={CAR_COLORS[i % CAR_COLORS.length]} night={night} />
        : <Car color={CAR_COLORS[i % CAR_COLORS.length]} night={night} kind={c.kind} />}
    </group>
  ));
}

/** Lastwagen: Fahrerhaus und Kofferaufbau */
function Truck({ color, night }) {
  return (
    <group position={[0, -0.04, 0]}>
      <mesh position={[0.14, 0.085, 0]} castShadow><boxGeometry args={[0.11, 0.11, 0.14]} /><meshStandardMaterial color={color} flatShading /></mesh>
      <mesh position={[0.196, 0.11, 0]}><boxGeometry args={[0.004, 0.05, 0.12]} /><meshStandardMaterial color="#1e293b" /></mesh>
      <mesh position={[-0.07, 0.12, 0]} castShadow><boxGeometry args={[0.3, 0.17, 0.15]} /><meshStandardMaterial color="#f1f5f9" flatShading /></mesh>
      <mesh position={[0, 0.04, 0]}><boxGeometry args={[0.42, 0.03, 0.12]} /><meshStandardMaterial color="#374151" /></mesh>
      {[[0.14, 0.07], [0.14, -0.07], [-0.12, 0.07], [-0.12, -0.07], [-0.18, 0.07], [-0.18, -0.07]].map(([x, z]) => <mesh key={x + '' + z} geometry={WHEEL_GEO} position={[x, 0.032, z]}><meshStandardMaterial color="#111827" /></mesh>)}
      <mesh position={[0.197, 0.055, 0]}><boxGeometry args={[0.004, 0.02, 0.12]} /><meshStandardMaterial color="#fff6d0" emissive="#fff6d0" emissiveIntensity={0.2 + night * 2} /></mesh>
    </group>
  );
}

function Boats() {
  const refs = useRef([]);
  const paths = useMemo(() => [{ c: w(284, 200), r: 2.4, s: 0.12 }, { c: w(292, 56), r: 1.8, s: -0.09 }, { c: w(300, 214), r: 1.4, s: 0.15 }], []);
  useFrame(({ clock }) => {
    refs.current.forEach((m, i) => {
      if (!m) return; const p = paths[i]; const a = clock.elapsedTime * p.s + i * 2;
      m.position.set(p.c[0] + Math.cos(a) * p.r, HULL_Y + Math.sin(clock.elapsedTime * 2 + i) * 0.012, p.c[1] + Math.sin(a) * p.r);
      m.rotation.y = -a - (p.s > 0 ? Math.PI / 2 : -Math.PI / 2);
    });
  });
  return paths.map((_, i) => (
    <group key={i} ref={el => (refs.current[i] = el)}>
      <group>{i === 1 ? <Sailboat /> : <Motorboat scale={0.75} stripe={i ? '#be123c' : '#0e7490'} />}</group>
    </group>
  ));
}

/** Miami Metro Police Station: weißer Wohnturm-Stil auf breitem Sockel, Marina davor */
/** Schriftzug „Miami Metro Police Station“ als Textur (Schild vor der Wache und Schrift am Gebäude) */
function stationTexture(plate) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  if (plate) { g.fillStyle = '#f8fafc'; g.fillRect(0, 0, 1024, 256); g.fillStyle = '#1e3a8a'; g.fillRect(0, 200, 1024, 56); }
  else g.clearRect(0, 0, 1024, 256);
  g.textAlign = 'center'; g.fillStyle = plate ? '#1e293b' : '#1f2a44';
  g.font = '700 104px "Helvetica Neue", Arial, sans-serif'; g.fillText('MIAMI METRO', 512, plate ? 108 : 120);
  g.font = '600 62px "Helvetica Neue", Arial, sans-serif'; g.fillText('POLICE STATION', 512, plate ? 182 : 200);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

function Headquarters({ night }) {
  const [x, z] = w(PLACES[0].x, PLACES[0].y);
  const mats = useMemo(() => {
    const tower = windowMaterial([0, 4.6]); tower.color.set('#f4f6f8');
    const podium = windowMaterial([0, 3.2]); podium.color.set('#eef1f4');
    return {
      tower, podium, sign: new THREE.MeshBasicMaterial({ color: '#35e0ff', toneMapped: false }), lamp: new THREE.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false }),
      plate: new THREE.MeshStandardMaterial({ map: stationTexture(true) }),
      letters: new THREE.MeshStandardMaterial({ map: stationTexture(false), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
    };
  }, []);
  useEffect(() => {
    mats.tower.userData.uniforms.uNight.value = night; mats.podium.userData.uniforms.uNight.value = night;
    mats.sign.color.set('#35e0ff').multiplyScalar(0.8 + night * 2.2); mats.lamp.color.set('#fff3c4').multiplyScalar(0.5 + night * 2.5);
  }, [night, mats]);
  return (
    <group position={[x, 0.6, z]}>
      {/* Sockel: drei Etagen mit Fensterbändern, Front zum Wasser (Osten) */}
      <mesh position={[0, 0.5, 0]} castShadow receiveShadow material={mats.podium}><boxGeometry args={[1.6, 1.0, 3.2]} /></mesh>
      <mesh position={[0, 1.02, 0]}><boxGeometry args={[1.66, 0.05, 3.26]} /><meshStandardMaterial color="#ffffff" /></mesh>
      {[-1.1, -0.35, 0.35, 1.1].map(pz => <mesh key={pz} position={[0.81, 0.5, pz]}><boxGeometry args={[0.04, 1.0, 0.06]} /><meshStandardMaterial color="#ffffff" /></mesh>)}
      <mesh position={[0.82, 0.93, 0]} material={mats.sign}><boxGeometry args={[0.02, 0.07, 2.4]} /></mesh>
      {/* Schriftzug an der Wasserseite des Sockels */}
      <mesh position={[0.832, 0.74, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.letters}><planeGeometry args={[2.0, 0.5]} /></mesh>
      {/* Steinsockel-Schild vor der Wache, zum Wasser gerichtet */}
      <group position={[1.32, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
        <mesh position={[0, 0.05, 0]} castShadow receiveShadow><boxGeometry args={[1.06, 0.1, 0.2]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
        <mesh position={[0, 0.2, 0]} castShadow><boxGeometry args={[0.96, 0.24, 0.08]} /><meshStandardMaterial color="#e2e8f0" /></mesh>
        <mesh position={[0, 0.2, 0.0415]} material={mats.plate}><planeGeometry args={[0.92, 0.23]} /></mesh>
        <mesh position={[0, 0.2, -0.0415]} rotation={[0, Math.PI, 0]} material={mats.plate}><planeGeometry args={[0.92, 0.23]} /></mesh>
        {[-0.38, 0.38].map(px => <mesh key={px} position={[px, 0.13, 0.16]}><boxGeometry args={[0.16, 0.06, 0.12]} /><meshStandardMaterial color="#4d7c4a" /></mesh>)}
        {[-0.3, 0.3].map(px => <mesh key={'l' + px} position={[px, 0.12, 0.13]} material={mats.lamp}><boxGeometry args={[0.03, 0.03, 0.03]} /></mesh>)}
      </group>
      {/* Turm */}
      <mesh position={[-0.05, 1.0 + 2.3, 0.1]} castShadow material={mats.tower}><boxGeometry args={[0.85, 4.6, 1.1]} /></mesh>
      <mesh position={[0.39, 3.3, 0.1]}><boxGeometry args={[0.08, 4.6, 0.26]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position={[-0.05, 5.64, 0.1]}><boxGeometry args={[0.89, 0.08, 1.14]} /><meshStandardMaterial color="#ffffff" /></mesh>
      <mesh position={[-0.12, 5.84, 0.1]}><boxGeometry args={[0.42, 0.3, 0.4]} /><meshStandardMaterial color="#e5e7eb" /></mesh>
      <mesh position={[0.18, 6.1, 0.35]}><boxGeometry args={[0.03, 0.5, 0.03]} /><meshStandardMaterial color="#9ca3af" /></mesh>
      {/* Eingang zur Stadtseite */}
      <mesh position={[-0.82, 0.2, 0]}><boxGeometry args={[0.05, 0.4, 0.6]} /><meshStandardMaterial color="#1b2340" /></mesh>
      <mesh position={[-0.95, 0.42, 0]}><boxGeometry args={[0.3, 0.04, 0.8]} /><meshStandardMaterial color="#ffffff" /></mesh>
    </group>
  );
}

/** Marina vor der Police Station mit Steg und Booten */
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

/** Kleine Holzhütte auf Stelzen am großen See, Steg in den See und ein kleines Boot */
function Hut({ glow }) {
  const [x, z] = w(...HUT);
  const wood = '#7a5a3a', dark = '#5b4630', plank = '#9a7448';
  const D0 = 0.36, D1 = 1.42; // Steg von der Hütte (Süden) bis in den See
  return (
    <group position={[x, 0.65, z]}>
      {[[-0.2, -0.16], [0.2, -0.16], [-0.2, 0.16], [0.2, 0.16]].map(([a, b], i) => <mesh key={i} position={[a, 0.07, b]}><cylinderGeometry args={[0.018, 0.02, 0.16, 5]} /><meshStandardMaterial color={dark} /></mesh>)}
      <mesh position={[0, 0.15, 0.04]} receiveShadow><boxGeometry args={[0.52, 0.025, 0.5]} /><meshStandardMaterial color={plank} /></mesh>
      <mesh position={[0, 0.27, -0.03]} castShadow><boxGeometry args={[0.42, 0.22, 0.34]} /><meshStandardMaterial color={wood} flatShading /></mesh>
      <mesh position={[0, 0.45, -0.03]} rotation={[0, Math.PI / 4, 0]} castShadow><coneGeometry args={[0.34, 0.18, 4]} /><meshStandardMaterial color="#4a3b2a" flatShading /></mesh>
      <mesh position={[0.1, 0.28, 0.141]}><boxGeometry args={[0.09, 0.07, 0.01]} /><meshStandardMaterial color="#ffb347" emissive="#ffb347" emissiveIntensity={glow ? 2.5 : 0.2} toneMapped={false} /></mesh>
      <mesh position={[-0.09, 0.24, 0.141]}><boxGeometry args={[0.08, 0.16, 0.01]} /><meshStandardMaterial color="#3b2a1c" /></mesh>
      {/* Steg */}
      <mesh position={[-0.09, 0.12, (D0 + D1) / 2]} receiveShadow castShadow><boxGeometry args={[0.13, 0.02, D1 - D0]} /><meshStandardMaterial color={plank} /></mesh>
      {Array.from({ length: 6 }, (_, i) => D0 + 0.1 + i * (D1 - D0 - 0.15) / 5).flatMap(t => [-0.15, -0.03].map(px => <mesh key={t + ',' + px} position={[px, 0.03, t]}><boxGeometry args={[0.02, 0.18, 0.02]} /><meshStandardMaterial color={dark} /></mesh>))}
      {/* kleines Boot am Stegende */}
      <group position={[0.06, 0.015, D1 - 0.22]} rotation={[0, Math.PI / 2 + 0.08, 0]}>
        <mesh><boxGeometry args={[0.32, 0.05, 0.11]} /><meshStandardMaterial color="#e5e7eb" flatShading /></mesh>
        <mesh position={[0.17, 0, 0]} rotation={[0, Math.PI / 4, 0]}><boxGeometry args={[0.078, 0.05, 0.078]} /><meshStandardMaterial color="#e5e7eb" flatShading /></mesh>
        <mesh position={[0, 0.026, 0]}><boxGeometry args={[0.26, 0.004, 0.08]} /><meshStandardMaterial color="#64748b" /></mesh>
        <mesh position={[-0.17, 0.04, 0]}><boxGeometry args={[0.04, 0.06, 0.04]} /><meshStandardMaterial color="#1f2937" /></mesh>
      </group>
    </group>
  );
}

/** Balken zwischen zwei Punkten (für Kräne) */
const BEAM_UP = new THREE.Vector3(0, 1, 0);
function Beam({ a, b, t = 0.05, m }) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(BEAM_UP, d.normalize());
  return <mesh position={A.clone().add(B).multiplyScalar(0.5)} quaternion={q} material={m} castShadow><boxGeometry args={[t, L, t]} /></mesh>;
}
/** Containerbrücken an der Kaimauer: Portal auf Schienen, Ausleger über das Schiff, A-Bock mit Abspannungen, Laufkatze mit Seilen */
const QUAY_Y = 0.68;
function Cranes() {
  const M = useMemo(() => ({ red: new THREE.MeshStandardMaterial({ color: '#e5484d', flatShading: true }), dark: new THREE.MeshStandardMaterial({ color: '#3f4652' }), white: new THREE.MeshStandardMaterial({ color: '#f4f6f8', flatShading: true }), rail: new THREE.MeshStandardMaterial({ color: '#6b7280' }) }), []);
  const H = 1.1, SEA = -0.34, LAND_ = 0.34, X = 0.3, BOOM = H + 0.06, TIP = -1.75, BACK = 0.75, APEX = 1.75;
  return (
    <>
      {[-0.34, 0.34].map(zz => { const [x0, z0] = w(198, -106.5), [x1] = w(254, -106.5); return <mesh key={zz} position={[(x0 + x1) / 2, QUAY_Y + 0.006, z0 + zz]} material={M.rail}><boxGeometry args={[x1 - x0, 0.012, 0.03]} /></mesh>; })}
      {[206, 226, 246].map((cx, i) => {
        const [x, z] = w(cx, -106.5), ty = -1.0 + i * 0.3;
        return (
          <group key={i} position={[x, QUAY_Y, z]}>
            {/* Fahrwerk und Beine */}
            {[-X, X].map(a => <mesh key={'s' + a} position={[a, 0.04, 0]} material={M.dark}><boxGeometry args={[0.1, 0.08, 0.8]} /></mesh>)}
            {[-X, X].flatMap(a => [SEA, LAND_].map(b => <mesh key={a + ',' + b} position={[a, 0.08 + (H - 0.08) / 2, b]} material={M.red} castShadow><boxGeometry args={[0.07, H - 0.08, 0.07]} /></mesh>))}
            {[-X, X].map(a => <mesh key={'m' + a} position={[a, 0.55, 0]} material={M.red}><boxGeometry args={[0.05, 0.05, LAND_ - SEA]} /></mesh>)}
            {[SEA, LAND_].map(b => <mesh key={'q' + b} position={[0, H - 0.02, b]} material={M.red}><boxGeometry args={[2 * X + 0.07, 0.07, 0.07]} /></mesh>)}
            {/* Ausleger: zwei Träger liegen auf dem Portal */}
            {[-X, X].map(a => <mesh key={'b' + a} position={[a, BOOM + 0.035, (TIP + BACK) / 2]} material={M.red} castShadow><boxGeometry args={[0.06, 0.07, BACK - TIP]} /></mesh>)}
            {[TIP + 0.03, 0, BACK - 0.03].map(b => <mesh key={'c' + b} position={[0, BOOM + 0.035, b]} material={M.red}><boxGeometry args={[2 * X, 0.05, 0.05]} /></mesh>)}
            {/* A-Bock und Abspannseile */}
            {[-X, X].map(a => <group key={'a' + a}>
              <Beam a={[a, BOOM + 0.07, SEA]} b={[a, APEX, 0.05]} m={M.red} t={0.05} />
              <Beam a={[a, BOOM + 0.07, LAND_]} b={[a, APEX, 0.05]} m={M.red} t={0.05} />
              <Beam a={[a, APEX, 0.05]} b={[a, BOOM + 0.07, TIP + 0.05]} m={M.dark} t={0.012} />
              <Beam a={[a, APEX, 0.05]} b={[a, BOOM + 0.07, BACK - 0.05]} m={M.dark} t={0.012} />
            </group>)}
            <mesh position={[0, APEX + 0.02, 0.05]} material={M.red}><boxGeometry args={[2 * X + 0.05, 0.05, 0.06]} /></mesh>
            {/* Maschinenhaus auf dem Ausleger hinten, Kabine unter der Laufkatze */}
            <mesh position={[0, BOOM + 0.07 + 0.1, BACK - 0.2]} material={M.white} castShadow><boxGeometry args={[2 * X + 0.06, 0.2, 0.3]} /></mesh>
            <mesh position={[0, BOOM - 0.04, ty]} material={M.dark}><boxGeometry args={[0.24, 0.08, 0.16]} /></mesh>
            <mesh position={[0.18, BOOM - 0.1, ty]} material={M.white}><boxGeometry args={[0.1, 0.09, 0.1]} /></mesh>
            {[-0.06, 0.06].map(o => <mesh key={o} position={[o, BOOM - 0.08 - 0.3, ty]} material={M.dark}><boxGeometry args={[0.006, 0.6, 0.006]} /></mesh>)}
            <mesh position={[0, BOOM - 0.7, ty]} material={M.dark}><boxGeometry args={[0.24, 0.03, 0.1]} /></mesh>
          </group>
        );
      })}
    </>
  );
}

/** Containerschiff am Kai: Rumpf mit spitzem Bug, rotes Unterwasserschiff, Brücke am Heck, Container in Originalgröße */
function shipShape(L, B) {
  const s = new THREE.Shape();
  s.moveTo(-L / 2, -B / 2); s.lineTo(L / 2 - 0.7, -B / 2); s.quadraticCurveTo(L / 2 - 0.1, -B / 2, L / 2, 0); s.quadraticCurveTo(L / 2 - 0.1, B / 2, L / 2 - 0.7, B / 2);
  s.lineTo(-L / 2, B / 2); s.quadraticCurveTo(-L / 2 - 0.12, 0, -L / 2, -B / 2);
  return s;
}
function CargoShip() {
  const [x, z] = w(226, -117.5);
  const L = 4.6, B = 0.86, DECK = 0.5;
  const geo = useMemo(() => {
    const hull = new THREE.ExtrudeGeometry(shipShape(L, B), { depth: DECK - 0.08, bevelEnabled: false }); hull.rotateX(-Math.PI / 2); hull.translate(0, 0.08, 0);
    const bottom = new THREE.ExtrudeGeometry(shipShape(L + 0.012, B + 0.012), { depth: 0.18, bevelEnabled: false }); bottom.rotateX(-Math.PI / 2); bottom.translate(0, 0.07, 0);
    const deck = new THREE.ShapeGeometry(shipShape(L - 0.04, B - 0.04)); deck.rotateX(-Math.PI / 2); deck.translate(0, DECK + 0.002, 0);
    return { hull, bottom, deck };
  }, []);
  const boxes = useMemo(() => {
    const r = rng(808), out = [], cols = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#e9c46a', '#f1f5f9', '#8338ec'];
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const n = 1 + Math.floor(r() * 3); for (let k = 0; k < n; k++) out.push([-1.1 + i * 0.66, -0.26 + j * 0.26, k, cols[Math.floor(r() * cols.length)]]); }
    return out.map(([bx, bz, k, c]) => [x + bx, z + bz, k, c]);
  }, [x, z]);
  return (
    <>
      <group position={[x, 0, z]}>
        <mesh geometry={geo.hull} castShadow><meshStandardMaterial color="#1f3b5c" flatShading /></mesh>
        <mesh geometry={geo.bottom}><meshStandardMaterial color="#b83b33" flatShading /></mesh>
        <mesh geometry={geo.deck} receiveShadow><meshStandardMaterial color="#6b7280" /></mesh>
        <mesh position={[0.6, DECK - 0.1, B / 2 + 0.003]}><planeGeometry args={[1.2, 0.05]} /><meshStandardMaterial color="#f8fafc" /></mesh>
        {/* Back mit Reling am Bug */}
        <mesh position={[L / 2 - 0.45, DECK + 0.05, 0]}><boxGeometry args={[0.5, 0.1, B - 0.12]} /><meshStandardMaterial color="#1f3b5c" flatShading /></mesh>
        {/* Brückenhaus am Heck */}
        <mesh position={[-L / 2 + 0.38, DECK + 0.28, 0]} castShadow><boxGeometry args={[0.4, 0.56, B - 0.14]} /><meshStandardMaterial color="#f4f6f8" flatShading /></mesh>
        <mesh position={[-L / 2 + 0.38, DECK + 0.6, 0]} castShadow><boxGeometry args={[0.36, 0.1, B + 0.06]} /><meshStandardMaterial color="#f4f6f8" flatShading /></mesh>
        <mesh position={[-L / 2 + 0.585, DECK + 0.6, 0]}><boxGeometry args={[0.01, 0.05, B + 0.04]} /><meshStandardMaterial color="#1e293b" /></mesh>
        {[0.16, 0.3, 0.44].map(yy => <mesh key={yy} position={[-L / 2 + 0.585, DECK + yy, 0]}><boxGeometry args={[0.01, 0.025, B - 0.2]} /><meshStandardMaterial color="#334155" /></mesh>)}
        <mesh position={[-L / 2 + 0.22, DECK + 0.78, 0]}><boxGeometry args={[0.14, 0.24, 0.18]} /><meshStandardMaterial color="#e5484d" flatShading /></mesh>
        <mesh position={[-L / 2 + 0.22, DECK + 0.91, 0]}><boxGeometry args={[0.145, 0.03, 0.185]} /><meshStandardMaterial color="#111827" /></mesh>
        <mesh position={[-L / 2 + 0.4, DECK + 0.78, 0]}><boxGeometry args={[0.012, 0.25, 0.012]} /><meshStandardMaterial color="#cbd5e1" /></mesh>
      </group>
      <Containers data={boxes} y0={DECK} />
    </>
  );
}

/** Holzstege: Rampe vom Ufer, Steg auf Pfählen, Fingerstege, Poller; Boote liegen in den Lücken dazwischen */
const DECK_Y = 0.32, HULL_Y = 0.17; // Steg-Oberkante, Rumpfunterkante (Wasser bei 0.2)
function Docks() {
  const g = geos();
  const M = useMemo(() => ({ wood: new THREE.MeshStandardMaterial({ color: '#a27b52', roughness: 0.9, flatShading: true }), pile: new THREE.MeshStandardMaterial({ color: '#6b5138', roughness: 1 }) }), []);
  const data = useMemo(() => {
    const boards = [], piles = [], boats = [];
    for (const d of docks()) {
      // Steg hinaus aufs Wasser
      boards.push([d.x + (0.25 + d.len) / 2, DECK_Y - 0.035, d.z, d.len - 0.25, 0.035, 0.16]);
      for (let t = 0.3; t <= d.len; t += 0.4) for (const sd of [-1, 1]) piles.push([d.x + t, d.z + sd * 0.075]);
      for (const [t, l, side] of d.fingers) for (const sd of side ? [side] : [-1, 1]) {
        boards.push([d.x + t, DECK_Y - 0.035, d.z + sd * (0.08 + l / 2), 0.1, 0.035, l]);
        piles.push([d.x + t, d.z + sd * (0.08 + l)], [d.x + t, d.z + sd * (0.08 + l * 0.5)]);
      }
      // Boote in den Lücken zwischen den Fingerstegen, Bug zum Wasser hin quer zum Steg
      const ts = d.fingers.map(f => f[0]);
      for (let i = 0; i < ts.length - 1; i++) for (const sd of d.fingers[i][2] ? [d.fingers[i][2]] : [-1, 1]) {
        const k = boats.length;
        boats.push({ x: d.x + (ts[i] + ts[i + 1]) / 2, z: d.z + sd * 0.5, h: sd > 0 ? -Math.PI / 2 : Math.PI / 2, sail: d.id === 'home' && k % 2 === 0, scale: 0.5 + (k % 3) * 0.06, stripe: k % 2 ? '#1e3a8a' : '#0e7490' });
      }
      if (d.id === 'hq') boats.push({ x: d.x + d.len + 0.42, z: d.z, h: 0, scale: 0.62, stripe: '#be123c' });
    }
    return { boards, piles, boats };
  }, []);
  const setBoard = useMemo(() => ([x, y, z, sx, sy, sz]) => { tmp.position.set(x, y, z); tmp.quaternion.identity(); tmp.scale.set(sx, sy, sz); tmpColor.set('#ffffff'); }, []);
  const setPile = useMemo(() => ([x, z]) => { tmp.position.set(x, 0.1, z); tmp.quaternion.identity(); tmp.scale.set(0.035, DECK_Y - 0.08, 0.035); tmpColor.set('#ffffff'); }, []);
  return (
    <>
      <Instances items={data.boards} geometry={g.box} material={M.wood} shadow set={setBoard} />
      <Instances items={data.piles} geometry={g.box} material={M.pile} set={setPile} />
      {docks().map(d => (
        // Rampe vom Ufer hinunter auf den Steg
        <mesh key={d.id} position={[d.x - 0.12, (0.655 + DECK_Y) / 2 - 0.02, d.z]} rotation={[0, 0, -Math.atan2(0.655 - DECK_Y, 0.74)]} material={M.wood} castShadow>
          <boxGeometry args={[0.82, 0.035, 0.18]} />
        </mesh>
      ))}
      {data.boats.map((b, i) => (
        <group key={i} position={[b.x, HULL_Y, b.z]} rotation={[0, b.h, 0]}>
          {b.sail ? <Sailboat color={i % 3 ? '#ffffff' : '#e0f2fe'} /> : <Motorboat scale={b.scale} stripe={b.stripe} />}
        </group>
      ))}
    </>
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

/** Ein paar Low-Poly-Schönwetterwolken ziehen langsam von West nach Ost */
function FairClouds({ night }) {
  const ref = useRef();
  const list = useMemo(() => { const r = rng(404); return Array.from({ length: 8 }, (_, i) => ({ x: -40 + r() * 80, z: i % 2 ? -34 - r() * 10 : 34 + r() * 10, y: 9 + r() * 4, s: 0.6 + r() * 0.6, v: 0.12 + r() * 0.1, puffs: Array.from({ length: 4 + Math.floor(r() * 3) }, (_, k) => [(k - 2) * 0.9 + r() * 0.4, r() * 0.4, (r() - 0.5) * 0.9, 0.7 + r() * 0.6]) })); }, []);
  const geo = useMemo(() => new THREE.IcosahedronGeometry(1, 0), []);
  const mat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#ffffff', flatShading: true, roughness: 1, transparent: true, opacity: 0.92 }), []);
  useEffect(() => { mat.color.set(night > 0.5 ? '#6b6f8f' : '#ffffff'); mat.opacity = 0.92 - night * 0.4; }, [night, mat]);
  useFrame((_, dt) => { ref.current?.children.forEach((g, i) => { g.position.x += list[i].v * dt; if (g.position.x > 45) g.position.x = -45; }); });
  return (
    <group ref={ref}>
      {list.map((c, i) => <group key={i} position={[c.x, c.y, c.z]} scale={c.s}>{c.puffs.map(([x, y, z, r], k) => <mesh key={k} geometry={geo} material={mat} position={[x, y, z]} scale={[r * 1.2, r * 0.75, r]} />)}</group>)}
    </group>
  );
}

/** Namen stehen immer direkt über ihrem Gebäude, egal ob Aufgaben fällig sind */
export const labelHeight = place => ({ hq: 6.6, beach: 3.35, glades: 1.45 })[place.id] ?? 2.2;

/** Projiziert die Ortsnamen jedes Bild auf den Bildschirm (ein gemeinsames DOM-Overlay statt vieler Portale) */
function LabelProjector({ labels, stats }) {
  const { camera, size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    PLACES.forEach((p, i) => {
      const el = labels.current[i]; if (!el) return;
      const [x, z] = w(p.x, p.y);
      v.set(x, labelHeight(p), z).project(camera);
      const hidden = v.z > 1;
      el.style.transform = `translate(-50%, -50%) translate(${(v.x * 0.5 + 0.5) * size.width}px, ${(-v.y * 0.5 + 0.5) * size.height}px)`;
      el.style.visibility = hidden ? 'hidden' : 'visible';
      el.style.zIndex = String(Math.round((1 - v.z) * 10000));
    });
  });
  return null;
}

function Marker({ place, stat, selected, onSelect }) {
  const [x, z] = w(place.x, place.y);
  const select = e => { e.stopPropagation(); onSelect(place.id); };
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 1.6, 0]} onClick={select} visible={false}><cylinderGeometry args={[1.4, 1.4, 3, 8]} /><meshBasicMaterial /></mesh>
    </group>
  );
}

/** Mit WASD (oder Pfeiltasten) über die Karte schieben, Q/E dreht die Ansicht. Nicht beim Fahren und nicht beim Tippen. */
function MapKeys({ controls, drive, goal }) {
  const { camera } = useThree();
  const held = useRef({});
  useEffect(() => {
    if (drive) return;
    const typing = e => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); };
    const MAP = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyQ: 'q', KeyE: 'e' };
    const down = e => { const k = MAP[e.code]; if (!k || typing(e) || e.metaKey || e.ctrlKey || e.altKey) return; held.current[k] = true; e.preventDefault(); };
    const up = e => { const k = MAP[e.code]; if (k) held.current[k] = false; };
    const clear = () => { held.current = {}; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', clear);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear); clear(); };
  }, [drive]);
  const fwd = useMemo(() => new THREE.Vector3(), []), right = useMemo(() => new THREE.Vector3(), []), move = useMemo(() => new THREE.Vector3(), []);
  useFrame((_, dtRaw) => {
    const c = controls.current, h = held.current; if (!c || drive) return;
    const dt = Math.min(dtRaw, 0.1);
    const fb = (h.f ? 1 : 0) - (h.b ? 1 : 0), lr = (h.r ? 1 : 0) - (h.l ? 1 : 0), rot = (h.e ? 1 : 0) - (h.q ? 1 : 0);
    if (!fb && !lr && !rot) return;
    goal.current = null; // eigene Bewegung beendet eine laufende Kamerafahrt
    if (rot) { // um den Blickpunkt drehen
      const off = camera.position.clone().sub(c.target);
      off.applyAxisAngle(UP, -rot * dt * 1.2); camera.position.copy(c.target).add(off);
    }
    if (fb || lr) {
      camera.getWorldDirection(fwd); fwd.y = 0; fwd.normalize(); right.crossVectors(fwd, UP).normalize();
      const speed = 0.9 * camera.position.distanceTo(c.target) + 2;
      move.copy(fwd).multiplyScalar(fb).addScaledVector(right, lr).normalize().multiplyScalar(speed * dt);
      // nicht über den Kartenrand hinaus
      const tx = THREE.MathUtils.clamp(c.target.x + move.x, -34, 24), tz = THREE.MathUtils.clamp(c.target.z + move.z, -34, 26);
      move.set(tx - c.target.x, 0, tz - c.target.z);
      c.target.add(move); camera.position.add(move);
    }
    c.update();
  });
  return null;
}

function CameraRig({ focus, controls, drive, goal }) {
  const { camera, size } = useThree();
  const first = useRef(true);
  // Im Hochformat sieht die Kamera weniger Breite: dann weiter weg, damit ganz Miami ins Bild passt
  const k = Math.min(1.55, Math.max(1, 1.2 / (size.width / size.height)));
  useEffect(() => {
    if (drive) { goal.current = null; return; }
    // Nur zum Prüfen: ?blick=kartenX,kartenY,abstand,höhe,winkel setzt die Kamera fest
    const b = typeof location !== 'undefined' && new URLSearchParams(location.search).get('blick');
    if (b && first.current && controls.current) {
      const [mx, my, d, h, a] = b.split(',').map(Number), [x, z] = w(mx, my), r = (a * Math.PI) / 180;
      first.current = false; camera.position.set(x + Math.sin(r) * d, h, z + Math.cos(r) * d); controls.current.target.set(x, 0.6, z); controls.current.update(); goal.current = null; return;
    }
    if (!focus) goal.current = { t: new THREE.Vector3(1 + (k - 1) * 9, 0, 2), p: new THREE.Vector3(1 + (k - 1) * 9, 30 * k, 26 * k) };
    else {
      const [x, z] = w(focus.x, focus.y);
      // Die Police Station wie auf dem Foto vom Wasser aus zeigen
      goal.current = focus.id === 'hq'
        ? { t: new THREE.Vector3(x, 2.6, z), p: new THREE.Vector3(x + 8.5 * k, 4.4 * k, z + 4.5 * k) }
        : { t: new THREE.Vector3(x, 0.5, z), p: new THREE.Vector3(x + 3, 12 * k, z + 11 * k) };
    }
    if (first.current && controls.current) { first.current = false; camera.position.copy(goal.current.p); controls.current.target.copy(goal.current.t); controls.current.update(); goal.current = null; }
  }, [focus, k, camera, controls, drive]);
  useFrame((_, dt) => {
    const g = goal.current, c = controls.current; if (!g || !c) return;
    const k = 1 - Math.pow(0.02, dt);
    c.target.lerp(g.t, k); camera.position.lerp(g.p, k); c.update();
    if (c.target.distanceTo(g.t) < 0.05 && camera.position.distanceTo(g.p) < 0.1) goal.current = null;
  });
  return null;
}

function Scene({ hour, stats, selected, onSelect, storms, alarm, glow, quality, labels, unlocked, drive, keys, onNear }) {
  const m = moodAt(hour);
  const sun = sunPos(hour);
  const controls = useRef();
  const camGoal = useRef(null);
  const city = useMemo(buildCity, []);
  const rules = useMemo(() => makeDriveRules(city), [city]);
  const shadow = quality === 'high';
  const lite = quality === 'low'; // „3D sparsam“: keine Autos, Tiere, fahrenden Boote, Wolken und keine Spiegelungen im Wasser
  const containers = useMemo(buildContainers, []);
  const focus = selected ? PLACES.find(p => p.id === selected) : null;
  const { scene } = useThree();
  useEffect(() => { scene.fog = new THREE.Fog(m.skyBottom, 70, 140); }, [scene, m.skyBottom]);

  return (
    <>
      <hemisphereLight args={['#fff8ec', '#8a7a62', m.ambient]} />
      <ambientLight intensity={0.25 + m.night * 0.35} color={m.night > 0.5 ? '#8f87ff' : '#ffffff'} />
      <directionalLight position={sun} intensity={m.sunIntensity} color={m.sun} castShadow={quality === 'high'}
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-36} shadow-camera-right={36} shadow-camera-top={36} shadow-camera-bottom={-36} shadow-bias={-0.0004} shadow-normalBias={0.02} />
      <Water key={lite ? 'lite' : 'full'} color={m.water} night={m.night} onClick={() => onSelect(null)} lite={lite} />
      <Land points={LAND.mainland} color="#ffffff" kind="land" height={0.65} bevel={false} />
      {ISLANDS.map(i => <Land key={i.id} points={[...i.pts, i.pts[0]]} color={i.id === 'fisher' ? '#9ed36a' : i.id === 'bkey' ? '#c9c4b8' : '#a7d86f'} kind={i.id === 'bkey' ? 'paving' : 'grass'} height={0.65} bevel={false} />)}
      <Glades mangroves={city.mangroves} shadow={shadow} lite={lite} />
      <Land points={LAND.beach} color="#f1dca6" height={0.65} bevel={false} />
      <Land points={LAND.key} color="#eedaa6" height={0.65} bevel={false} />
      <BeachSlopes />
      <CoastSlopes />
      <Land points={LAND.port} color="#b9b6ae" kind="paving" height={0.48} y={0.2} side={CONCRETE} bevel={false} />
      {BRIDGES.map((b, i) => <Bridge key={i} {...b} />)}
      <Streets city={city} />
      <Props />
      <CoastRocks />
      <Buildings parts={city.parts} night={m.night} shadow={shadow} />
      <Palms data={city.palms} shadow={shadow} />
      <Trees data={city.trees} shadow={shadow} />
      <GroundDeco city={city} lite={lite} shadow={shadow} />
      <Containers data={containers} />
      <Cranes />
      <CargoShip />
      <Headquarters night={m.night} />
      <Docks />
      <Landmarks night={m.night} />
      {!lite && <FairClouds night={m.night} />}
      <Miami night={m.night} lite={lite} />
      <HomeApartment night={m.night} />
      <Lighthouse night={m.night} />
      <Hut glow={glow} />
      {!lite && <Traffic night={m.night} />}
      {!lite && <Boats />}
      {storms.map(s => <Storm key={s.id} pos={s.pos} level={s.level} />)}
      {PLACES.map(p => <Marker key={p.id} place={p} stat={stats[p.id]} selected={selected === p.id} onSelect={onSelect} />)}
      <OrbitControls ref={controls} makeDefault enabled={!drive} enableDamping dampingFactor={0.08} minDistance={8} maxDistance={95}
        minPolarAngle={0.25} maxPolarAngle={1.2} screenSpacePanning={false} />
      <CameraRig focus={focus} controls={controls} drive={drive} goal={camGoal} />
      <MapKeys controls={controls} drive={drive} goal={camGoal} />
      <Extras unlocked={unlocked} night={m.night} />
      {drive !== 'boat' && <ParkedBoat />}
      {drive && <Drive mode={drive} keys={keys} rules={rules} onNear={onNear} night={m.night} />}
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

const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
function Pad({ keys, k, children, label }) {
  const set = v => e => { e.preventDefault(); keys.current[k] = v; };
  return <button className="pad" aria-label={label} onPointerDown={set(true)} onPointerUp={set(false)} onPointerLeave={set(false)} onPointerCancel={set(false)} onContextMenu={e => e.preventDefault()}>{children}</button>;
}

export default function City3D({ stats, selected, onSelect, storms, alarm, glow, quality = 'auto', hourOverride, unlocked = new Set(), drive = null, onExitDrive }) {
  const keys = useRef({});
  const [near, setNear] = useState(null);
  useEffect(() => {
    if (!drive) { setNear(null); return; }
    const down = v => e => { const k = KEYMAP[e.code]; if (k) { keys.current[k] = v; e.preventDefault(); } if (v && e.code === 'Escape') onExitDrive && onExitDrive(); };
    const d = down(true), u = down(false);
    window.addEventListener('keydown', d); window.addEventListener('keyup', u);
    return () => { window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); keys.current = {}; };
  }, [drive, onExitDrive]);
  const [hour, setHour] = useState(() => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; });
  useEffect(() => { const id = setInterval(() => { const d = new Date(); setHour(d.getHours() + d.getMinutes() / 60); }, 60000); return () => clearInterval(id); }, []);
  const urlHour = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('stunde') : null; // nur zum Testen
  const h = hourOverride ?? (urlHour != null ? Number(urlHour) : hour);
  const m = moodAt(h);
  const mobile = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  const urlMode = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('modus') : null; // nur zum Testen
  const q = urlMode || (quality === 'auto' ? (mobile ? 'low' : 'high') : quality);
  const labels = useRef([]);
  return (
    <div className="city3d" style={{ background: `linear-gradient(180deg, ${m.skyTop} 0%, ${m.skyBottom} 100%)` }}>
      <Canvas shadows={q === 'high' ? { type: THREE.PCFSoftShadowMap } : false} dpr={q === 'high' ? [1, 2] : [1, 1.5]} camera={{ position: [0, 30, 30], fov: 42, near: 0.5, far: 300 }}
        gl={{ antialias: q === 'high', alpha: true, powerPreference: q === 'high' ? 'high-performance' : 'low-power' }}
        onPointerMissed={() => onSelect(null)}>
        <Scene hour={h} stats={stats} selected={selected} onSelect={onSelect} storms={storms} alarm={alarm} glow={glow} quality={q} labels={labels} unlocked={unlocked} drive={drive} keys={keys} onNear={setNear} />
      </Canvas>
      {drive && (
        <div className="drive-ui">
          <button className="btn sm drive-exit" onClick={onExitDrive}><Icon name="LogOut" size={16} /> Aussteigen</button>
          {near && <button className="btn primary sm drive-near" onClick={() => onSelect(near)}>{PLACES.find(p => p.id === near).name}: Akten ansehen</button>}
          <div className="pads left"><Pad keys={keys} k="left" label="Links">◀</Pad><Pad keys={keys} k="right" label="Rechts">▶</Pad></div>
          <div className="pads right"><Pad keys={keys} k="down" label="Bremsen">▼</Pad><Pad keys={keys} k="up" label="Gas">▲</Pad></div>
        </div>
      )}
      <div className={'city-labels' + (drive ? ' driving' : '')}>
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
