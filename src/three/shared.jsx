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
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.52, 0.68), win * 0.8);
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

