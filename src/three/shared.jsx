// Gemeinsame Bausteine der 3D-Stadt: Geometrien, Fenster-Material, Instanz-Helfer.
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';

export const tmp = new THREE.Object3D();
export const tmpColor = new THREE.Color();

/* ---------- Geometrien und Materialien (einmal erzeugt, von allen Instanzen geteilt) ---------- */
let GEO;
export function geos() {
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
export function windowMaterial(dens) {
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
          // uDens.x = 0: durchgehende Fensterbänder (wie an der Police Station)
          float fx = uDens.x < 0.01 ? 0.5 : f.x;
          float win = step(0.24, fx) * step(fx, 0.76) * step(0.3, f.y) * step(f.y, 0.78) * side * step(0.5, cell.y);
          vec2 hid = vec2(floor(dot(vWPos.xz, vec2(-n2.y, n2.x)) * max(uDens.x, 3.0)), id.y);
          float h = fract(sin(dot(vec3(hid, floor(dot(vWPos.xz, n2) * 4.0)), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          // Low-Poly-Fenster: dunkles Glas mit hellem Rahmen
          float frame = step(0.17, fx) * step(fx, 0.83) * step(0.23, f.y) * step(f.y, 0.85) * side * step(0.5, cell.y) - win;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97), max(frame, 0.0) * 0.75);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.33, 0.47) + 0.12 * step(0.62, f.y + 0.2 * f.x), win * 0.92);
          vec3 wc = mix(vec3(1.0, 0.78, 0.45), vec3(0.62, 0.9, 1.0), step(0.82, h));
          totalEmissiveRadiance += wc * win * step(0.4, h) * uNight * 1.4;
        }`);
  };
  return m;
}

export function Instances({ items, geometry, material, shadow, set }) {
  const ref = useRef();
  useLayoutEffect(() => {
    const m = ref.current; if (!m) return;
    items.forEach((it, i) => { set(it, i); tmp.updateMatrix(); m.setMatrixAt(i, tmp.matrix); m.setColorAt(i, tmpColor); });
    m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }, [items, set]);
  if (!items.length) return null;
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} castShadow={shadow} receiveShadow frustumCulled={false} />;
}


/* ---------- Prozedurale Oberflächen: Sand, Gras, Sumpf, Asphalt, Gehweg, Wasser (im Shader aus der Weltposition) ---------- */
const NOISE = `
float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pNoise(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(pHash(i), pHash(i + vec2(1.0, 0.0)), u.x), mix(pHash(i + vec2(0.0, 1.0)), pHash(i + vec2(1.0, 1.0)), u.x), u.y); }
float pFbm(vec2 p) { float v = 0.0, a = 0.5; for (int k = 0; k < 4; k++) { v += a * pNoise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }
`;
const SURF = {
  sand: `float n = pFbm(P * 0.9); float g = pHash(floor(P * 36.0));
    diffuseColor.rgb *= 0.86 + 0.22 * n + 0.07 * (g - 0.5);`,
  grass: `float n = pFbm(P * 0.7); float g = pHash(floor(P * 30.0));
    diffuseColor.rgb *= mix(vec3(0.74, 0.88, 0.72), vec3(1.12, 1.1, 0.86), n) + 0.06 * (g - 0.5);`,
  marsh: `float n = pFbm(P * 0.45); float m2 = pFbm(P * 1.6 + 3.0); float g = pHash(floor(P * 28.0));
    vec3 wet = vec3(0.55, 0.68, 0.62), dry = vec3(1.18, 1.12, 0.78);
    diffuseColor.rgb *= mix(wet, dry, smoothstep(0.3, 0.75, n)) * (0.9 + 0.2 * m2) + 0.05 * (g - 0.5);`,
  asphalt: `float n = pFbm(P * 1.4); float g = pHash(floor(P * 60.0));
    diffuseColor.rgb *= 0.88 + 0.16 * n + 0.1 * (g - 0.5);`,
  paving: `vec2 t = fract(P * 9.0); float j = step(0.08, t.x) * step(0.08, t.y);
    diffuseColor.rgb *= (0.86 + 0.14 * j) * (0.94 + 0.08 * pHash(floor(P * 9.0)));`,
  stripes: `float st = step(0.5, fract((P.x + P.y) * 9.0)); diffuseColor.rgb = mix(vec3(0.98), diffuseColor.rgb, st);`,
  water: `float n = pFbm(P * 0.35 + vec2(uTime * 0.03, uTime * 0.02));
    float s = smoothstep(0.6, 0.78, pFbm(P * 1.8 + vec2(-uTime * 0.12, uTime * 0.05)));
    diffuseColor.rgb = diffuseColor.rgb * (0.82 + 0.3 * n) + vec3(0.32, 0.4, 0.45) * s * 0.55;`,
};
export function surfaceMaterial(kind, params = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, ...params });
  m.userData.uniforms = { uTime: { value: 0 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurfP;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vSurfP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vSurfP = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurfP;\nuniform float uTime;' + NOISE)
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 P = vSurfP.xz; ${SURF[kind]} }`);
  };
  m.customProgramCacheKey = () => 'surf-' + kind;
  return m;
}
