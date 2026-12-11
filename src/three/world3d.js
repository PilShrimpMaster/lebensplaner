// Geometrie- und Stimmungsdaten der 3D-Stadt. Kartenkoordinaten wie die 2D-Karte (0..400 x 0..300).
import { diffDays, today, ymd } from '../logic/dates.js';
const ymdOf = ms => ymd(new Date(ms));
import { isOverdue } from '../logic/game.js';

export const S = 8; // Kartenpunkte pro Welteinheit
export const w = (x, y) => [(x - 200) / S, (y - 150) / S]; // -> [x, z]

// Küstenlinien als Punktfolgen (werden zu weichen Kurven)
export const LAND = {
  mainland: [[-160, -160], [262, -160], [258, -60], [256, 20], [250, 60], [262, 100], [252, 150], [244, 195], [256, 240], [246, 280], [240, 340], [236, 460], [-160, 460]],
  beach: [[330, -160], [334, -60], [338, 20], [346, 80], [352, 130], [346, 196], [356, 204], [366, 150], [366, 90], [358, 30], [354, -60], [350, -160]],
  key: [[300, 244], [306, 234], [322, 230], [338, 238], [342, 252], [332, 264], [312, 266], [302, 258]],
  port: [[268, 118], [306, 118], [306, 134], [268, 134]],
};
export const GLADES = [[-160, 30], [30, 58], [70, 60], [92, 90], [96, 150], [84, 210], [92, 270], [70, 400], [-160, 440]];

export const BRIDGES = [
  { from: [244, 82], to: [340, 76] },   // Causeway nach Miami Beach
  { from: [250, 224], to: [306, 244] }, // Rickenbacker nach Key Biscayne
  { from: [252, 126], to: [268, 126] }, // Hafenbrücke
];

/** Deterministischer Zufall, damit die Stadt bei jedem Start gleich aussieht */
export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const DOWNTOWN = ['#c9d4e8', '#9fb3cf', '#d8e0ee', '#8aa0c0', '#b7c6de'];
const DECO = ['#ffd1dc', '#b9f3e4', '#ffe7a8', '#cfe8ff', '#f7c6ff', '#fff3e0'];
const HAVANA = ['#ffb4a2', '#ffd166', '#06d6a0', '#8ecae6', '#f4a261', '#e9c46a'];
const GABLES = ['#e8b48a', '#f2d0a9', '#d99a6c', '#f5e1c8'];
const GROVE = ['#f1f5f9', '#e2e8f0', '#fde68a', '#bae6fd'];

// Ränder der Insel Miami Beach je Kartenhöhe (für Gebäude und Palmen)
const lerpEdge = (pts, y) => { for (let i = 0; i < pts.length - 1; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[i + 1]; if (y >= y1 && y <= y2) return x1 + (x2 - x1) * (y - y1) / (y2 - y1); } return pts[pts.length - 1][0]; };
const BEACH_W = [[330, -160], [334, -60], [334, -40], [338, 20], [346, 80], [352, 130], [346, 196]];
const BEACH_E = [[350, -160], [354, -60], [352, -40], [358, 30], [366, 90], [366, 150], [356, 204]];
export const beachAt = (y, f) => { const a = lerpEdge(BEACH_W, y), b = lerpEdge(BEACH_E, y); return a + (b - a) * f; };

/** Gebäude je Bezirk: [x, z, breite, höhe, tiefe, farbe] */
export function buildBuildings() {
  const out = [];
  // Freiflächen um Sonderbauten (Hauptwache, Marina, Hütte), damit nichts sie verdeckt
  const KEEP_OUT = [[215, 78, 16], [230, 248, 12], [48, 150, 12]];
  const free = (mx, my) => KEEP_OUT.every(([kx, ky, kr]) => Math.hypot(mx - kx, my - ky) > kr);
  const add = (cx, cy, n, spread, hMin, hMax, colors, seed, size = [0.9, 1.6]) => {
    const r = rng(seed);
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * spread;
      const mx = cx + Math.cos(a) * d, my = cy + Math.sin(a) * d * 0.8;
      if (!free(mx, my)) continue;
      const [x, z] = w(mx, my);
      const wd = size[0] + r() * (size[1] - size[0]);
      const h = hMin + Math.pow(r(), 1.6) * (hMax - hMin) * (1 - d / spread * 0.6);
      out.push([x, z, wd, h, wd * (0.8 + r() * 0.4), colors[Math.floor(r() * colors.length)]]);
    }
  };
  add(230, 100, 40, 24, 1.5, 8.5, DOWNTOWN, 11, [0.9, 1.7]);  // Downtown / Brickell
  add(232, 130, 14, 16, 1.2, 5, DOWNTOWN, 12);                // Brickell Süd
  add(150, 112, 26, 26, 0.5, 1.2, HAVANA, 21, [0.7, 1.1]);    // Little Havana
  add(118, 200, 18, 24, 0.6, 1.8, GABLES, 31, [0.9, 1.5]);    // Coral Gables
  add(206, 236, 12, 16, 0.6, 2.5, GROVE, 41, [0.8, 1.3]);     // Coconut Grove
  // Vorstadt: kleine Häuser über das Festland verteilt
  const sub = rng(71);
  for (let i = 0; i < 260 && out.length < 400; i++) {
    const mx = 100 + sub() * 140, my = 20 + sub() * 270;
    const busy = [[230, 100, 30], [150, 112, 30], [118, 200, 28], [206, 236, 20]].some(([kx, ky, kr]) => Math.hypot(mx - kx, my - ky) < kr);
    if (busy || !free(mx, my) || mx > 236 + (my > 150 ? 0 : 6)) continue;
    const [x, z] = w(mx, my); out.push([x, z, 0.55, 0.35 + sub() * 0.3, 0.5, ['#f5ede0', '#e8dccb', '#f2e3d5', '#dfe7ef'][Math.floor(sub() * 4)]]);
  }
  // Miami Beach: Art-déco-Reihe entlang der Insel
  const r = rng(51);
  for (let y = 10; y < 190; y += 9) {
    const [wx, wz] = w(beachAt(y, 0.36), y);
    out.push([wx, wz, 1 + r() * 0.5, 0.8 + r() * 1.6, 0.9 + r() * 0.4, DECO[Math.floor(r() * DECO.length)], 'deco']);
  }
  return out;
}

export function buildPalms() {
  const r = rng(77), out = [];
  for (let y = 4; y < 188; y += 5.5) { const yy = y + r() * 2; const [x, z] = w(beachAt(yy, 0.8), yy); out.push([x, z, 0.8 + r() * 0.5]); }
  for (let i = 0; i < 18; i++) { const [x, z] = w(228 + r() * 26, 160 + r() * 90); out.push([x, z, 0.7 + r() * 0.4]); }
  for (let i = 0; i < 10; i++) { const [x, z] = w(305 + r() * 32, 238 + r() * 22); out.push([x, z, 0.7 + r() * 0.4]); }
  return out;
}

export function buildMangroves() {
  const r = rng(91), out = [];
  for (let i = 0; i < 140; i++) {
    const x = -30 + r() * 120, y = 50 + r() * 290;
    if (x > 30 + (y < 150 ? (y - 50) * 0.6 : 60)) continue;
    const [wx, wz] = w(x, y); out.push([wx, wz, 0.5 + r() * 0.9]);
  }
  return out;
}

export function buildContainers() {
  const r = rng(61), out = [], cols = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#e9c46a', '#8338ec'];
  for (let i = 0; i < 26; i++) { const [x, z] = w(272 + (i % 9) * 3.6, 121 + Math.floor(i / 9) * 4.2); out.push([x, z, Math.floor(r() * 3), cols[Math.floor(r() * cols.length)]]); }
  return out;
}

/* ---------- Tageszeit-Stimmung ---------- */
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hex = c => '#' + c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const KEYS = [ // Stunde, Himmel oben, Himmel unten, Wasser, Sonnenfarbe, Sonnenstärke, Umgebung, Nacht
  [0,  [8, 10, 30],   [46, 28, 90],   [16, 30, 70],   [140, 150, 255], 0.35, 0.55, 1],
  [5,  [14, 14, 50],  [90, 50, 110],  [22, 36, 80],   [180, 150, 255], 0.4,  0.55, 0.9],
  [7,  [90, 170, 230],[255, 180, 170],[40, 110, 160], [255, 200, 150], 1.4,  0.7, 0.2],
  [10, [60, 160, 230],[180, 225, 245],[30, 130, 180], [255, 245, 230], 2.2,  0.9, 0],
  [16, [50, 140, 220],[200, 230, 245],[30, 120, 170], [255, 240, 210], 2.0,  0.85, 0],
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
  for (const area of ['schule', 'arbeit', 'privat', 'sport', 'gesundheit']) {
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

/** Straßen: [x1, y1, x2, y2] in Kartenkoordinaten */
export const ROADS = [
  [178, -20, 178, 320],            // Nord-Süd-Autobahn
  [100, 112, 246, 112],            // Calle Ocho
  [96, 200, 244, 200],
  [120, 60, 250, 60],
  [214, 150, 214, 300],
  [130, 150, 250, 150],
  
];
