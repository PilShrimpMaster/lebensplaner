// Geometrie- und Stimmungsdaten der 3D-Stadt. Kartenkoordinaten wie die 2D-Karte (0..400 x 0..300).
import { diffDays, today, ymd } from '../logic/dates.js';
const ymdOf = ms => ymd(new Date(ms));
import { isOverdue } from '../logic/game.js';

export const S = 8; // Kartenpunkte pro Welteinheit
export const w = (x, y) => [(x - 200) / S, (y - 150) / S]; // -> [x, z]

// Küstenlinien als Punktfolgen (werden zu weichen Kurven)
export const LAND = {
  mainland: [[-50, -70], [40, -94], [262, -95], [258, -60], [256, 20], [250, 60], [262, 100], [252, 150], [244, 195], [256, 240], [246, 280], [238, 326], [170, 336], [60, 336], [-30, 318], [-56, 120]],
  beach: [[330, -160], [334, -60], [338, 20], [346, 80], [352, 130], [346, 196], [356, 204], [366, 150], [366, 90], [358, 30], [354, -60], [350, -160]],
  key: [[300, 244], [306, 234], [322, 230], [338, 238], [342, 252], [332, 264], [312, 266], [302, 258]],
  port: [[268, 118], [306, 118], [306, 134], [268, 134]],
};
export const GLADES = [[-44, -60], [40, -84], [80, -70], [96, -20], [94, 60], [96, 150], [84, 210], [92, 270], [80, 326], [-24, 310], [-48, 120]];

export const BRIDGES = [
  { from: [248, 112], to: [350, 106], cars: 6 }, // Causeway: Calle Ocho bis zur Uferstraße von Miami Beach
  { from: [248, 224], to: [304, 243], cars: 3 }, // Rickenbacker nach Key Biscayne
  { from: [248, 126], to: [269, 126], cars: 0 }, // Hafenbrücke
  { from: [248, 42], to: [345, 42], cars: 4 },   // Venetian Causeway über die Inselkette
  { from: [248, -14], to: [338, -14], cars: 4 }, // nördlicher Damm nach Miami Beach
];

// Kleine Inseln in der Biscayne Bay (Villen, Palmen, Stege)
export const ISLANDS = [
  { id: 'ven1', pts: [[265, 34], [276, 30], [287, 33], [288, 50], [276, 54], [265, 50]] },
  { id: 'ven2', pts: [[292, 33], [302, 29], [313, 33], [314, 50], [302, 55], [292, 50]] },
  { id: 'ven3', pts: [[319, 34], [327, 31], [334, 35], [334, 49], [327, 53], [319, 50]] },
  { id: 'star', pts: [[288, 76], [300, 72], [312, 75], [314, 83], [300, 88], [288, 84]] },
  { id: 'fisher', pts: [[300, 162], [312, 157], [326, 160], [330, 170], [318, 178], [302, 175]] },
];

// Everglades: Seen, Wasserläufe und Wege (Kartenpunkte)
export const LAKES = [
  [[8, 50], [22, 44], [36, 50], [38, 62], [24, 70], [8, 64]],
  [[58, 120], [70, 116], [80, 124], [78, 136], [64, 138], [56, 130]],
  [[-8, 210], [10, 202], [30, 208], [32, 224], [12, 232], [-6, 224]],
  [[50, 262], [62, 258], [70, 266], [64, 276], [52, 274]],
  [[26, 166], [34, 162], [40, 168], [36, 176], [27, 175]],
];
export const CHANNELS = [
  [[60, -66], [48, -40], [40, -10], [30, 20], [24, 46]],
  [[34, 66], [44, 86], [54, 104]],
  [[66, 138], [60, 156], [40, 168]],
  [[30, 174], [22, 190], [14, 204]],
  [[12, 230], [26, 250], [52, 266]],
  [[-4, 224], [-20, 250], [-34, 280], [-40, 300]],
];
export const TRAILS = [
  { pts: [[97, 112], [80, 112], [50, 112], [20, 112], [-20, 112]], kind: 'road' },   // Tamiami Trail durch die Glades
  { pts: [[50, 112], [52, 128], [48, 142]], kind: 'dirt' },                            // Weg zur Hütte
  { pts: [[44, 156], [40, 162], [34, 166]], kind: 'board' },                           // Steg zum kleinen See
  { pts: [[80, 112], [76, 90], [60, 70], [38, 60]], kind: 'dirt' },
  { pts: [[20, 112], [18, 140], [16, 170], [14, 200]], kind: 'dirt' },
  { pts: [[30, 208], [44, 200], [60, 196], [80, 198]], kind: 'board' },
];

/** Deterministischer Zufall, damit die Stadt bei jedem Start gleich aussieht */
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function buildContainers() {
  const r = rng(61), out = [], cols = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#e9c46a', '#8338ec'];
  // Raster ohne Überlappung: 3 Reihen x 3 Spalten, je Stapel 1 bis 3 Container übereinander
  for (let row = 0; row < 3; row++) for (let col = 0; col < 3; col++) {
    const [x, z] = w(274.5 + col * 10.6, 122.5 + row * 4.9), n = 1 + Math.floor(r() * 3);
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
  [7,  [120, 185, 235],[255, 205, 180],[60, 150, 200], [255, 210, 160], 1.6,  0.9, 0.15],
  [10, [110, 190, 240],[215, 236, 248],[58, 168, 216], [255, 244, 222], 2.4,  1.05, 0],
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
  for (const area of ['schule', 'arbeit', 'privat', 'sport', 'gesundheit', 'freundin']) {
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
