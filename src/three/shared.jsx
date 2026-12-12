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

/**
 * Fassade für instanzierte Gebäudeteile (Einheitswürfel bzw. Achteck-Zylinder, Boden bei y = 0):
 * Fenster werden an jeder Wand passend verteilt, ganze Stockwerke von unten, oben bleibt ein Rand frei.
 * o.win = [x0, x1, y0, y1] Fensteröffnung in der Zelle, o.floor = Stockwerkshöhe, o.dens = Fenster je Einheit,
 * o.skip = Erdgeschoss ohne Fenster, o.glass = Glasfarbe, o.frame = Rahmenbreite, o.cyl = Zylinder
 */
export function facadeMaterial(o = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.75, flatShading: true });
  const win = o.win || [0.2, 0.8, 0.22, 0.78];
  m.userData.uniforms = {
    uNight: { value: 0 }, uDens: { value: o.dens ?? 2.6 }, uFloor: { value: o.floor ?? 0.3 }, uTop: { value: o.top ?? 0.06 },
    uSkip: { value: o.skip ?? 0 }, uWin: { value: new THREE.Vector4(...win) }, uFrame: { value: o.frame ?? 0.05 },
    uGlass: { value: new THREE.Color(o.glass || '#2f4a63') }, uFrameMix: { value: o.frameMix ?? 0.85 }, uCyl: { value: o.cyl ? 1 : 0 },
  };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLoc;\nvarying vec3 vLN;\nvarying vec3 vScl;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLoc = position; vLN = normal;
        #ifdef USE_INSTANCING
          vScl = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        #else
          vScl = vec3(1.0);
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLoc; varying vec3 vLN; varying vec3 vScl;
        uniform float uNight, uDens, uFloor, uTop, uSkip, uFrame, uFrameMix, uCyl; uniform vec4 uWin; uniform vec3 uGlass;
        float inBox(vec2 f, vec4 b) { return step(b.x, f.x) * step(f.x, b.y) * step(b.z, f.y) * step(f.y, b.w); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float side = 1.0 - step(0.5, abs(vLN.y));
          float wdt, u;
          if (uCyl > 0.5) { wdt = 3.14159 * vScl.x; u = fract(atan(vLoc.x, vLoc.z) / 6.28318 + 1.0) * wdt; }
          else if (abs(vLN.x) > 0.5) { wdt = vScl.z; u = (vLoc.z + 0.5) * wdt; }
          else { wdt = vScl.x; u = (vLoc.x + 0.5) * wdt; }
          float n = uCyl > 0.5 ? 8.0 * max(1.0, floor(wdt * uDens / 8.0 + 0.5)) : max(1.0, floor(wdt * uDens + 0.35));
          float hgt = vScl.y, v = vLoc.y * hgt;
          float nf = floor((hgt - uTop) / uFloor + 0.02);
          vec2 cell = vec2(u / wdt * n, v / uFloor);
          vec2 f = fract(cell), id = floor(cell);
          float ok = side * step(uSkip, id.y) * step(id.y, nf - 1.0);
          float win = inBox(f, uWin) * ok;
          float fr = max(inBox(f, uWin + vec4(-uFrame, uFrame, -uFrame * 1.3, uFrame * 0.6)) * ok - win, 0.0);
          // Fensterbank unter dem Fenster etwas kräftiger
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.97), fr * uFrameMix);
          float shine = step(0.55, (f.y - uWin.z) / (uWin.w - uWin.z) + 0.35 * (f.x - uWin.x) / (uWin.y - uWin.x));
          diffuseColor.rgb = mix(diffuseColor.rgb, uGlass * (1.0 + 0.35 * shine), win);
          float h = fract(sin(dot(vec3(id, floor(vLoc.x * 7.0 + vLoc.z * 13.0)), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          vec3 wc = mix(vec3(1.0, 0.8, 0.5), vec3(0.65, 0.9, 1.0), step(0.85, h));
          totalEmissiveRadiance += wc * win * step(0.4, h) * uNight * 1.3;
        }`);
  };
  return m;
}

/**
 * Facettiertes Wasser ohne Höhenbewegung: Die Normalen werden pro Fragment aus einem Dreiecksraster
 * und derselben Wellenfunktion wie beim Meer berechnet. So sieht kleines Wasser (Everglades) aus wie das Meer.
 */
export function facetWaterMaterial(color = '#24606d', cell = 1.47, amp = 1) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.28, metalness: 0.12 });
  m.userData.uniforms = { uTime: { value: 0 }, uCell: { value: cell }, uAmp: { value: amp } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vFW = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vFW; uniform float uTime, uCell, uAmp;
      float wv(vec2 q) { return uAmp * (sin(q.x * 0.9 + uTime * 0.8) * 0.05 + cos(q.y * 1.1 - uTime * 0.6) * 0.05 + sin((q.x + q.y) * 2.3 + uTime * 1.3) * 0.02); }`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        {
          vec2 q = vec2(vFW.x, -vFW.z) / uCell, c = floor(q), f = fract(q);
          vec2 a = c, b = c + (f.x + f.y > 1.0 ? vec2(1.0, 1.0) : vec2(1.0, 0.0)), d = c + (f.x + f.y > 1.0 ? vec2(0.0, 1.0) : vec2(0.0, 1.0));
          if (f.x + f.y > 1.0) a = c + vec2(1.0, 0.0);
          vec3 A = vec3(a * uCell, wv(a * uCell)), B = vec3(b * uCell, wv(b * uCell)), D = vec3(d * uCell, wv(d * uCell));
          vec3 nl = normalize(cross(B - A, D - A)); if (nl.z < 0.0) nl = -nl;
          vec3 nw = vec3(nl.x, nl.z, -nl.y); // Ebene: lokal (x, y, Höhe) -> Welt (x, Höhe, -z)
          normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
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
const lin = h => { const c = new THREE.Color(h); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const SURF = {
  // Festland: Gras der Stadt geht über trockenes Präriegras/Kiefernboden in den Sumpf der Everglades über.
  // Grenze = gladesEdge() aus world3d.js (Kartenpunkte: x = P.x * 8 + 200, y = P.y * 8 + 150), mit Rauschen ausgefranst.
  land: `vec2 M = vec2(P.x * 8.0 + 200.0, P.y * 8.0 + 150.0);
    float edge = 99.0 + 6.0 * sin(M.y * 0.045 + 0.7) + 3.5 * sin(M.y * 0.11 + 2.1) + 2.0 * sin(M.y * 0.23);
    float n = pFbm(P * 0.7), n2 = pFbm(P * 0.45 + 7.0), m2 = pFbm(P * 1.6 + 3.0), g = pHash(floor(P * 30.0));
    float d = M.x - edge + (pFbm(P * 0.9 + 11.0) - 0.5) * 16.0;
    vec3 grass = ${lin('#a2c25a')} * (mix(vec3(0.8, 0.9, 0.76), vec3(1.1, 1.06, 0.88), n));
    vec3 dry = mix(${lin('#b9b46a')}, ${lin('#9fae5c')}, n2) * (0.92 + 0.16 * m2);
    vec3 marsh = mix(${lin('#4a7f55')}, ${lin('#a99f5a')}, smoothstep(0.3, 0.78, n2)) * (0.88 + 0.22 * m2);
    marsh = mix(marsh, ${lin('#3d6a5a')}, smoothstep(0.62, 0.8, pFbm(P * 0.3 + 21.0)) * 0.7); // nasse, dunkle Stellen
    vec3 col = mix(marsh, dry, smoothstep(-10.0, 2.0, d));
    col = mix(col, grass, smoothstep(2.0, 12.0, d));
    diffuseColor.rgb = col + 0.05 * (g - 0.5);`,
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
// Low-Poly-Facetten für Landflächen: gleiches Dreiecksraster wie das Meer, aber ruhend (zufällige Höhen je Rasterpunkt)
const FACET = { land: [0.62, 0.3], grass: [0.62, 0.3], sand: [0.62, 0.24], marsh: [0.62, 0.3], paving: [0.7, 0.1], asphalt: [1.6, 0.1] };
export function surfaceMaterial(kind, params = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.95, ...params });
  m.userData.uniforms = { uTime: { value: 0 } };
  const fc = FACET[kind];
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurfP;\nvarying vec3 vSurfN;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        #ifdef USE_INSTANCING
          vSurfP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
          vSurfN = mat3(modelMatrix) * mat3(instanceMatrix) * objectNormal;
        #else
          vSurfP = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vSurfN = mat3(modelMatrix) * objectNormal;
        #endif`);
    let fs = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSurfP;\nvarying vec3 vSurfN;\nuniform float uTime;' + NOISE + (fc ? `
        float fH(vec2 g) { return (pHash(g * 1.37 + vec2(3.1, 7.7)) - 0.5) * ${fc[1].toFixed(3)}; }
        // Dreieck des Rasters an der Stelle P: Eckpunkte (lokal x, y, Höhe) und eine Kennzahl für die Farbe
        void facetTri(vec2 P, out vec3 A, out vec3 B, out vec3 D, out float id) {
          float cs = ${fc[0].toFixed(3)};
          vec2 q = P / cs, c = floor(q), f = fract(q);
          bool up = f.x + f.y > 1.0;
          vec2 a = up ? c + vec2(1.0, 0.0) : c, b = c + vec2(1.0, up ? 1.0 : 0.0), d = c + vec2(0.0, 1.0);
          A = vec3(a * cs, fH(a)); B = vec3(b * cs, fH(b)); D = vec3(d * cs, fH(d));
          id = pHash(c * 3.17 + (up ? 0.5 : 0.0));
        }` : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec2 P = vSurfP.xz; ${SURF[kind]} }` + (fc ? `
        if (vSurfN.y > 0.5) {
          // jede Dreiecksfläche bekommt ihre eigene Helligkeit (wie flach schattierte Low-Poly-Flächen)
          vec3 A, B, D; float id; facetTri(vec2(vSurfP.x, -vSurfP.z), A, B, D, id);
          vec3 nl = normalize(cross(B - A, D - A)); if (nl.z < 0.0) nl = -nl;
          // beleuchtete Flächen warm-gelb, abgewandte kühl-oliv (wie Low-Poly-Landschaften im Abendlicht)
          float sh = clamp(0.5 + 1.9 * dot(nl.xy, vec2(-0.62, 0.78)), 0.0, 1.0);
          diffuseColor.rgb *= (0.95 + 0.1 * id) * mix(vec3(0.66, 0.74, 0.7), vec3(1.2, 1.14, 0.9), sh);
        }` : ''));
    if (fc) fs = fs
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        if (vSurfN.y > 0.5) {
          vec3 A, B, D; float id; facetTri(vec2(vSurfP.x, -vSurfP.z), A, B, D, id);
          vec3 nl = normalize(cross(B - A, D - A)); if (nl.z < 0.0) nl = -nl;
          normal = normalize((viewMatrix * vec4(nl.x, nl.z, -nl.y, 0.0)).xyz);
        }`);
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => 'surf-' + kind;
  return m;
}
