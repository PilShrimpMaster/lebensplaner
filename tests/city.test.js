import { describe, it, expect } from 'vitest';
import { buildCity, roadNet, roadGraph } from '../src/three/cityplan.js';

// Gedrehte Rechtecke: { x, z, ux, uz, hx, hz }
const obb = (x, z, ang, hx, hz) => ({ x, z, ux: Math.cos(ang), uz: Math.sin(ang), hx, hz });
function hit(a, b) {
  const dx = b.x - a.x, dz = b.z - a.z;
  if (Math.abs(dx) > a.hx + a.hz + b.hx + b.hz || Math.abs(dz) > a.hx + a.hz + b.hx + b.hz) return false;
  for (const [lx, lz] of [[a.ux, a.uz], [-a.uz, a.ux], [b.ux, b.uz], [-b.uz, b.ux]]) {
    const ra = a.hx * Math.abs(a.ux * lx + a.uz * lz) + a.hz * Math.abs(-a.uz * lx + a.ux * lz);
    const rb = b.hx * Math.abs(b.ux * lx + b.uz * lz) + b.hz * Math.abs(-b.uz * lx + b.ux * lz);
    if (Math.abs(dx * lx + dz * lz) > ra + rb - 1e-4) return false;
  }
  return true;
}

describe('Stadtplan', () => {
  const city = buildCity();
  // Teile werden um die Hochachse gedreht (Drehung p[8]); lokale x-Achse zeigt dann nach (cos, -sin)
  const bases = city.parts.filter(p => ['tw', 'gl', 'gt', 'ct', 'sf', 'hw', 'tc'].includes(p[0]) && p[2] < 0.64)
    .map(p => obb(p[1], p[3], -(p[8] || 0), p[4] / 2, p[6] / 2));
  const streets = city.streets.map(([x, z, len, wd, ang]) => obb(x, z, ang, len / 2, wd / 2));

  it('hat genug Gebäude, Palmen und Bäume', () => {
    expect(bases.length).toBeGreaterThan(500);
    expect(city.palms.length).toBeGreaterThan(150);
    expect(city.trees.length).toBeGreaterThan(200);
  });
  it('kein Gebäude steht auf einer Straße', () => {
    const bad = bases.filter(b => streets.some(s => hit(b, s)));
    expect(bad.length).toBe(0);
  });
  it('keine Gebäude stehen ineinander', () => {
    let overlaps = 0;
    for (let i = 0; i < bases.length; i++) for (let j = i + 1; j < bases.length; j++) if (hit(bases[i], bases[j])) overlaps++;
    // Villen mit Anbau (L-Form) überschneiden sich absichtlich mit dem eigenen Haupthaus
    const villas = city.parts.filter(p => p[0] === 'hip').length;
    expect(overlaps).toBeLessThanOrEqual(villas);
  });
  it('Straßen sind nicht nur ein Raster: viele Richtungen und geschwungene Straßen', () => {
    const dirs = new Set(city.streets.map(s => Math.round((((s[4] % Math.PI) + Math.PI) % Math.PI) / (Math.PI / 12)) % 12));
    expect(dirs.size).toBeGreaterThanOrEqual(10);
    expect(roadNet().edges.some(e => e.pts.length > 4 && !e.major)).toBe(true);
  });
  it('Straßennetz hängt zusammen', () => {
    const g = roadGraph(city), seen = new Set([0]), todo = [0];
    while (todo.length) { const n = todo.pop(); for (const { e } of g.out[n]) for (const m of [g.edges[e].a, g.edges[e].b]) if (!seen.has(m)) { seen.add(m); todo.push(m); } }
    expect(seen.size / g.nodes.length).toBeGreaterThan(0.85);
  });
});
