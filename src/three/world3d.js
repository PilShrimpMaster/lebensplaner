// Geometrie- und Stimmungsdaten der 3D-Stadt. Kartenkoordinaten wie die 2D-Karte (0..400 x 0..300).
import { diffDays, today, ymd } from '../logic/dates.js';
const ymdOf = ms => ymd(new Date(ms));
import { isOverdue } from '../logic/game.js';

export const S = 8; // Kartenpunkte pro Welteinheit
export const w = (x, y) => [(x - 200) / S, (y - 150) / S]; // -> [x, z]

/** Unregelmäßige Küste: Abschnitte, für die ok(x, y) gilt, werden fein unterteilt und wellig nach außen/innen verschoben */
function roughen(pts, ok, step = 7, seed = 1) {
  const out = []; let s = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], L = Math.hypot(x2 - x1, y2 - y1);
    out.push([x1, y1]);
    if (!ok(x1, y1) || !ok(x2, y2)) { s += L; continue; }
    const n = Math.max(1, Math.round(L / step)), nx = (y2 - y1) / L, ny = -(x2 - x1) / L;
    for (let k = 1; k < n; k++) {
      const t = k / n, ss = s + L * t, f = Math.sin(Math.PI * t) ** 0.5; // an den Stützpunkten unverändert
      const d = f * (3.6 * Math.sin(ss * 0.085 + seed) + 2.2 * Math.sin(ss * 0.21 + seed * 2.3) + 1.1 * Math.sin(ss * 0.47 + seed * 0.7));
      out.push([x1 + (x2 - x1) * t + nx * d, y1 + (y2 - y1) * t + ny * d]);
    }
    s += L;
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Ostgrenze der Everglades (Kartenpunkte): geschwungen, damit der Übergang zur Stadt keine gerade Kante ist.
 *  Dieselbe Formel steht im Boden-Shader (shared.jsx, SURF.land). */
export const gladesEdge = y => 99 + 6 * Math.sin(y * 0.045 + 0.7) + 3.5 * Math.sin(y * 0.11 + 2.1) + 2 * Math.sin(y * 0.23);

// Küstenlinien als Punktfolgen (werden zu weichen Kurven). Der Osten (Stadt, Wache, Wohnung, Brücken) bleibt fest,
// der Westen und Süden mit den Everglades ist unregelmäßig mit Buchten und Landzungen.
const MAIN_BASE = [
  [-58, -40], [-40, -78], [-6, -92], [30, -86], [70, -100], [120, -97], [180, -96], [262, -95], [258, -60], [256, 20], [250, 60], [262, 100],
  [252, 150], [244, 195], [256, 240], [246, 280], [238, 326], [170, 336], [124, 340], [92, 330], [58, 346], [20, 332], [-20, 324], [-46, 300],
  [-42, 266], [-66, 232], [-56, 192], [-74, 152], [-60, 112], [-72, 72], [-54, 32], [-70, -4], [-58, -40],
];
export const LAND = {
  mainland: roughen(MAIN_BASE, x => x < 168, 7, 1.3),
  beach: [[341, -122], [331, -108], [334, -60], [338, 20], [346, 80], [352, 130], [346, 196], [356, 204], [366, 150], [366, 90], [358, 30], [354, -60], [351, -108]],
  key: [[300, 244], [306, 234], [322, 230], [338, 238], [342, 252], [332, 264], [312, 266], [302, 258]],
  port: [[192, -110], [260, -110], [260, -86], [192, -86]], // Containerhafen am Nordrand
};
// Everglades: alles westlich der geschwungenen Grenze (reicht über die Küste hinaus; Festland wird zusätzlich geprüft)
export const GLADES = [[-150, -160], ...Array.from({ length: 87 }, (_, i) => { const y = -160 + i * 6; return [gladesEdge(y), y]; }), [-150, 356]];

export const BRIDGES = [
  { from: [248, 112], to: [350, 106], cars: 6 }, // Causeway: Calle Ocho bis zur Uferstraße von Miami Beach
  { from: [248, 224], to: [304, 243], cars: 3 }, // Rickenbacker nach Key Biscayne
  { from: [248, 42], to: [345, 42], cars: 4 },   // Venetian Causeway über die Inselkette
  { from: [248, -14], to: [338, -14], cars: 4 }, // nördlicher Damm nach Miami Beach
  { from: [252, 139], to: [266, 139], cars: 0 },  // Brücke nach Brickell Key
];

// Kleine Inseln in der Biscayne Bay (Villen, Palmen, Stege)
export const ISLANDS = [
  { id: 'bkey', pts: [[264, 129], [279, 124], [293, 133], [291, 146], [276, 154], [265, 147]] }, // Brickell Key: Hochhaus-Insel vor Brickell
  { id: 'fisher', pts: [[300, 162], [312, 157], [326, 160], [330, 170], [318, 178], [302, 175]] },
];

// Everglades: Seen (natürliche, unregelmäßige Umrisse), Wasserläufe (Sloughs) und Wege (Kartenpunkte)
function lake(cx, cy, rx, ry, seed, rot = 0) {
  return Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2, f = 1 + 0.2 * Math.sin(3 * a + seed) + 0.12 * Math.sin(5 * a + seed * 2.1) + 0.06 * Math.sin(8 * a + seed * 0.4);
    const x = Math.cos(a) * rx * f, y = Math.sin(a) * ry * f;
    return [cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)];
  });
}
export const LAKES = [
  lake(22, 57, 16, 10, 1.1, 0.4),
  lake(68, 128, 11, 8, 2.7, -0.6),
  lake(12, 217, 18, 11, 0.4, 0.2),
  lake(60, 267, 9, 7, 4.1, 0.9),
  lake(33, 169, 7, 6, 3.3, 0),
  lake(-30, 140, 9, 14, 5.2, 0.3),
  lake(-12, -40, 12, 7, 0.9, -0.3),
];
// Wasserläufe: Stützpunkte; sie werden geglättet, schlängeln sich (meander) und laufen an den Enden spitz aus
export const CHANNELS = [
  [[52, -76], [40, -56], [24, -48], [2, -42]],
  [[-4, -36], [14, -14], [30, 14], [24, 46]],
  [[34, 64], [46, 86], [58, 104], [66, 122]],
  [[64, 136], [56, 152], [40, 166]],
  [[30, 176], [22, 192], [14, 206]],
  [[18, 228], [32, 248], [54, 262]],
  [[-4, 226], [-16, 252], [-26, 280], [-34, 304]],
  [[62, 276], [70, 298], [66, 322]],
  [[12, 62], [-6, 92], [-22, 118], [-28, 128]],
  [[-30, 154], [-28, 180], [-8, 206]],
];
/** Geheime Hütte am Nordufer des großen Sees im Süden der Everglades, mit Steg in den See */
export const HUT = [5, 198];
export const TRAILS = [
  { pts: [[97, 112], [80, 112], [50, 112], [20, 112], [-10, 112], [-40, 112]], kind: 'road' },   // Tamiami Trail durch die Glades
  { pts: [[8, 113.5], [6, 140], [2, 165], [4, 185], [5, 196]], kind: 'dirt' },                // Pfad von der Straße zur Hütte (kreuzt kein Wasser)
  { pts: [[40, 110.5], [35, 96], [29, 82], [25, 69]], kind: 'board' },                         // Bohlenweg zum Aussichtspunkt am See
];

/** Deterministischer Zufall, damit die Stadt bei jedem Start gleich aussieht */
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function buildContainers() {
  const r = rng(61), out = [], cols = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#e9c46a', '#8338ec', '#f1f5f9'];
  // Containerfelder auf dem Hafengelände: Reihen entlang der Kaimauer, je Stapel 1 bis 4 Container
  for (let row = 0; row < 4; row++) for (let col = 0; col < 9; col++) {
    if (col === 4) continue; // Gasse für die Lkw
    const [x, z] = w(197 + col * 6.6, -97.5 + row * 2.6), n = 1 + Math.floor(r() * 4);
    for (let k = 0; k < n; k++) out.push([x, z, k, cols[Math.floor(r() * cols.length)]]);
  }
  return out;
}

/* ---------- Tageszeit-Stimmung ---------- */
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const KEYS = [ // Stunde, Himmel oben, Himmel unten, Wasser, Sonnenfarbe, Sonnenstärke, Umgebung, Nacht
  [0,  [8, 10, 30],   [46, 28, 90],   [16, 30, 70],   [140, 150, 255], 0.35, 0.55, 1],
  [5,  [14, 14, 50],  [90, 50, 110],  [22, 36, 80],   [180, 150, 255], 0.4,  0.55, 0.9],
  [7,  [120, 185, 235],[255, 205, 180],[40, 165, 190], [255, 210, 160], 1.6,  0.9, 0.15],
  [10, [110, 190, 240],[215, 236, 248],[34, 182, 196], [255, 244, 222], 2.4,  1.05, 0],
  [16, [105, 182, 236],[220, 236, 246],[55, 160, 210], [255, 236, 200], 2.3,  1.0, 0],
  [19, [70, 40, 130], [255, 130, 100],[70, 70, 140],  [255, 150, 90],  1.6,  0.8, 0.35],
  [21, [24, 18, 64],  [150, 60, 130], [26, 36, 84],   [190, 140, 255], 0.5,  0.6, 0.85],
  [24, [8, 10, 30],   [46, 28, 90],   [16, 30, 70],   [140, 150, 255], 0.35, 0.55, 1],
];
export function moodAt(hour) {
  let i = 0; while (i < KEYS.length - 2 && hour >= KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (hour - a[0]) / (b[0] - a[0]);
  return {
    skyTop: hex(mix(a[1], b[1], t)), skyBottom: hex(mix(a[2], b[2], t)), water: hex(mix(a[3], b[3], t)),
    sun: hex(mix(a[4], b[4], t)), sunIntensity: a[5] + (b[5] - a[5]) * t, ambient: a[6] + (b[6] - a[6]) * t,
    night: a[7] + (b[7] - a[7]) * t,
  };
}
/** Sonnenposition: Aufgang im Osten (rechts, über dem Atlantik), Untergang im Westen über den Everglades */
export function sunPos(hour) {
  const t = (hour - 6) / 13; const a = Math.PI * Math.min(1, Math.max(0, t));
  return [Math.cos(a) * 40, Math.max(4, Math.sin(a) * 45), -10];
}

/** Vernachlässigung je Lebensbereich: 0 = alles gut, 1 = Sturm */
export function neglect(cases, log, t = today()) {
  const out = {};
  for (const area of ['schule', 'arbeit', 'privat', 'sport', 'gesundheit', 'freundin', 'freizeit']) {
    const open = cases.filter(c => c.status === 'open' && c.area === area);
    if (!open.length) { out[area] = 0; continue; }
    // Seit wann wartet der Bereich? Letzter Abschluss, aber frühestens seit der ältesten offenen Akte
    const last = log.filter(e => e.area === area && (e.kind === 'case' || e.kind === 'step')).map(e => e.date).sort().pop();
    const firstOpen = open.map(c => c.createdAt ? ymdOf(c.createdAt) : t).sort()[0];
    const since = last && last > firstOpen ? last : firstOpen;
    const days = diffDays(t, since);
    const over = open.filter(c => isOverdue(c, t)).length;
    out[area] = Math.min(1, Math.max(0, (days - 2) / 5) + over * 0.2);
  }
  return out;
}

export function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
