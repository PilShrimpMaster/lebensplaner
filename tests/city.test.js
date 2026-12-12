import { describe, it, expect } from 'vitest';
import { buildCity } from '../src/three/cityplan.js';

// Grundflächen der Gebäude (unterster Baukörper je Gebäude) und Straßen als Rechtecke
const rect = (x, z, w, d, m = 0) => [x - w / 2 + m, z - d / 2 + m, x + w / 2 - m, z + d / 2 - m];
const hit = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];

describe('Stadtplan', () => {
  const city = buildCity();
  const bases = city.parts.filter(p => (['tw', 'gl', 'gt', 'ct', 'sf', 'hw', 'tc'].includes(p[0])) && p[2] < 0.64).map(p => rect(p[1], p[3], p[4], p[6]));
  const streets = city.streets.filter(s => Math.abs(Math.sin(s[4])) < 1e-6 || Math.abs(Math.cos(s[4])) < 1e-6)
    .map(([x, z, len, wd, ang]) => (Math.abs(Math.cos(ang)) > 0.5 ? rect(x, z, len, wd) : rect(x, z, wd, len)));

  it('hat genug Gebäude, Palmen und Bäume', () => {
    expect(bases.length).toBeGreaterThan(300);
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
    const villas = city.parts.filter(p => p[0] === 'hip' && Math.abs(p[4] - 0.42) < 1e-6).length;
    expect(overlaps).toBeLessThanOrEqual(villas);
  });
});
